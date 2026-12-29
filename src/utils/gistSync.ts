import { mergeProfiles } from '../shared/crdt';
import { GistLiveState, GistSyncConfig, SyncProfileData } from '../types/sync';

export const GIST_KEY = 'leonida_gist_config_v1';
const GIST_LAST_SYNC_KEY = 'leonida_gist_last_sync_v1';
export const GIST_PROFILE_FILENAME = 'leonida-sync.json';
export const GIST_LIVE_FILENAME = 'leonida-live.json';
export const GIST_CONFIG_EVENT = 'leonida-gist-config-changed';

export interface GistHttpError extends Error {
  status?: number;
  retryAfterMs?: number;
  isPermissionError?: boolean;
  isRateLimit?: boolean;
}

function makeGistError(
  message: string,
  opts?: {
    status?: number;
    retryAfterMs?: number;
    isPermissionError?: boolean;
    isRateLimit?: boolean;
  },
): GistHttpError {
  const err = new Error(message) as GistHttpError;
  err.status = opts?.status;
  err.retryAfterMs = opts?.retryAfterMs;
  err.isPermissionError = opts?.isPermissionError;
  err.isRateLimit = opts?.isRateLimit;
  return err;
}

async function buildGistResponseError(res: Response, fallbackPrefix: string): Promise<GistHttpError> {
  const status = res.status;
  let apiMessage = '';
  try {
    const body = await res.json();
    if (body && typeof body.message === 'string') {
      apiMessage = body.message;
    }
  } catch {
    // ignore non-JSON body
  }

  const remHeader = res.headers.get('x-ratelimit-remaining');
  const resetHeader = res.headers.get('x-ratelimit-reset');
  const retryAfterHeader = res.headers.get('retry-after');
  const scopesHeader = res.headers.get('x-oauth-scopes');
  const msgLower = apiMessage.toLowerCase();

  let retryAfterMs: number | undefined;
  if (retryAfterHeader) {
    const sec = Number(retryAfterHeader);
    if (Number.isFinite(sec) && sec > 0) {
      retryAfterMs = sec * 1000;
    }
  }

  if (status === 401) {
    return makeGistError(
      '401: Неверный или просроченный GitHub Token. Создайте новый токен с правом записи в Gist.',
      { status, isPermissionError: true },
    );
  }

  if (status === 404) {
    return makeGistError(
      '404: Gist не найден или недоступен для этого токена. Проверьте Gist ID и права токена.',
      { status, isPermissionError: true },
    );
  }

  if (status === 403 || status === 429) {
    const isSecondary =
      msgLower.includes('secondary rate limit') ||
      msgLower.includes('abuse detection') ||
      status === 429;
    const isPrimary =
      remHeader === '0' || msgLower.includes('api rate limit exceeded');

    if (isSecondary) {
      const waitSec = Math.ceil((retryAfterMs ?? 60000) / 1000);
      return makeGistError(
        `403: Временный лимит GitHub на частые изменения (повтор через ~${waitSec} сек).`,
        {
          status,
          retryAfterMs: retryAfterMs ?? 60000,
          isRateLimit: true,
        },
      );
    }

    if (isPrimary) {
      let resetText = '';
      if (resetHeader && Number.isFinite(Number(resetHeader))) {
        const resetMs = Number(resetHeader) * 1000;
        const waitMs = Math.max(30000, resetMs - Date.now());
        retryAfterMs = Math.min(waitMs, 60 * 60 * 1000);
        resetText = ` (сброс в ${new Date(resetMs).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })})`;
      }
      return makeGistError(
        `403: Исчерпан лимит запросов GitHub API${resetText}.`,
        { status, retryAfterMs: retryAfterMs ?? 60000, isRateLimit: true },
      );
    }

    // Missing write scope on Fine-grained or Classic PAT
    const looksLikePermission =
      msgLower.includes('resource not accessible') ||
      msgLower.includes('must have') ||
      msgLower.includes('scope') ||
      msgLower.includes('not authorized') ||
      (scopesHeader !== null && !scopesHeader.includes('gist'));

    if (looksLikePermission || status === 403) {
      const detail = apiMessage ? ` [${apiMessage}]` : '';
      return makeGistError(
        `403: Нет прав на изменение Gist${detail}. Для Fine-grained токена (github_pat_…) включите Account permissions → Gists → Read and write. Для Classic токена (ghp_…) отметьте галочку gist.`,
        { status, isPermissionError: true },
      );
    }
  }

  return makeGistError(
    `${fallbackPrefix} (${status})${apiMessage ? `: ${apiMessage}` : ''}`,
    { status },
  );
}

export function normalizeGistId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  // Allow pasting full URL like https://gist.github.com/user/abcd1234...
  const urlMatch = trimmed.match(/gist\.github\.com\/(?:[^/]+\/)?([a-f0-9]{20,})/i);
  if (urlMatch) return urlMatch[1];
  return trimmed.replace(/^\/+|\/+$/g, '');
}

export function loadGistConfig(): GistSyncConfig {
  try {
    const raw = localStorage.getItem(GIST_KEY);
    const lastRaw = localStorage.getItem(GIST_LAST_SYNC_KEY);
    const lastSyncAt = lastRaw && Number.isFinite(Number(lastRaw)) ? Number(lastRaw) : undefined;
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        enabled: false,
        autoSync: true,
        token: '',
        gistId: '',
        ...parsed,
        lastSyncAt: lastSyncAt ?? parsed.lastSyncAt,
      };
    }
  } catch {
    // ignore
  }
  return { enabled: false, autoSync: true, token: '', gistId: '' };
}

export function saveGistLastSyncAt(ts: number): void {
  try {
    localStorage.setItem(GIST_LAST_SYNC_KEY, String(ts));
  } catch {
    // ignore
  }
}

export function saveGistConfig(cfg: GistSyncConfig, silent = false): void {
  try {
    // Never store volatile lastSyncAt inside GIST_KEY to prevent cross-tab storage event loops
    const { lastSyncAt, ...persisted } = cfg;
    localStorage.setItem(GIST_KEY, JSON.stringify(persisted));
    if (typeof lastSyncAt === 'number') {
      saveGistLastSyncAt(lastSyncAt);
    }
    if (!silent && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(GIST_CONFIG_EVENT));
    }
  } catch {
    // ignore
  }
}

export function isGistConfigured(cfg: GistSyncConfig): boolean {
  return cfg.token.trim().length >= 16 && normalizeGistId(cfg.gistId).length >= 20;
}

function authHeaders(token: string, extra?: Record<string, string>): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    ...extra,
  };
}

async function readGistFileContent(fileEntry: {
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}): Promise<string | null> {
  if (!fileEntry) return null;
  if (fileEntry.truncated && fileEntry.raw_url) {
    const rawRes = await fetch(fileEntry.raw_url, { cache: 'no-store' });
    if (rawRes.ok) return rawRes.text();
  }
  return typeof fileEntry.content === 'string' ? fileEntry.content : null;
}

export interface GistConditionalResult {
  notModified: boolean;
  etag: string | null;
  profile: SyncProfileData | null;
  liveState: GistLiveState | null;
  rateRemaining: number | null;
}

export async function fetchGistConditional(
  token: string,
  gistId: string,
  etag?: string | null,
): Promise<GistConditionalResult> {
  const cleanId = normalizeGistId(gistId);
  const headers = authHeaders(token, etag ? { 'If-None-Match': etag } : undefined);

  const res = await fetch(`https://api.github.com/gists/${cleanId}`, {
    method: 'GET',
    headers,
    cache: 'no-store',
  });

  const nextEtag = res.headers.get('etag') || etag || null;
  const remHeader = res.headers.get('x-ratelimit-remaining');
  const rateRemaining = remHeader !== null ? Number(remHeader) : null;

  if (res.status === 304) {
    return {
      notModified: true,
      etag: nextEtag,
      profile: null,
      liveState: null,
      rateRemaining,
    };
  }

  if (!res.ok) {
    throw await buildGistResponseError(res, 'Не удалось прочитать Gist');
  }

  const gistData = await res.json();
  const files = gistData?.files || {};

  let profile: SyncProfileData | null = null;
  const profileRaw = await readGistFileContent(files[GIST_PROFILE_FILENAME]);
  if (profileRaw) {
    try {
      const parsed = JSON.parse(profileRaw);
      if (parsed && typeof parsed === 'object') {
        profile = parsed as SyncProfileData;
      }
    } catch {
      // ignore malformed remote profile
    }
  }

  let liveState: GistLiveState | null = null;
  const liveRaw = await readGistFileContent(files[GIST_LIVE_FILENAME]);
  if (liveRaw) {
    try {
      const parsed = JSON.parse(liveRaw);
      if (parsed && typeof parsed === 'object') {
        liveState = {
          presence:
            parsed.presence && typeof parsed.presence === 'object' ? parsed.presence : {},
          beacon: parsed.beacon ?? null,
        };
      }
    } catch {
      // ignore malformed live state
    }
  }

  return {
    notModified: false,
    etag: nextEtag,
    profile,
    liveState,
    rateRemaining,
  };
}

export interface GistPatchResult {
  etag: string | null;
  rateRemaining: number | null;
}

export async function patchGistFiles(
  token: string,
  gistId: string,
  files: Record<string, string>,
): Promise<GistPatchResult> {
  const cleanId = normalizeGistId(gistId);
  const payloadFiles: Record<string, { content: string }> = {};
  for (const [name, content] of Object.entries(files)) {
    payloadFiles[name] = { content };
  }

  const res = await fetch(`https://api.github.com/gists/${cleanId}`, {
    method: 'PATCH',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ files: payloadFiles }),
  });

  if (!res.ok) {
    throw await buildGistResponseError(res, 'Не удалось обновить Gist');
  }

  const remHeader = res.headers.get('x-ratelimit-remaining');
  return {
    etag: res.headers.get('etag') || null,
    rateRemaining: remHeader !== null ? Number(remHeader) : null,
  };
}

export async function createPrivateGist(
  token: string,
  profile: SyncProfileData,
  initialLive?: GistLiveState,
): Promise<string> {
  const files: Record<string, { content: string }> = {
    [GIST_PROFILE_FILENAME]: {
      content: JSON.stringify(profile),
    },
  };
  if (initialLive) {
    files[GIST_LIVE_FILENAME] = {
      content: JSON.stringify(initialLive),
    };
  }

  const res = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      public: false,
      description: 'Leonida GTA 6 Map Sync',
      files,
    }),
  });

  if (!res.ok) {
    throw await buildGistResponseError(res, 'Не удалось создать Gist');
  }
  const data = await res.json();
  if (!data?.id) {
    throw makeGistError('GitHub не вернул Gist ID');
  }
  return String(data.id);
}

export async function syncWithGist(
  token: string,
  gistId: string,
  localProfile: SyncProfileData,
  initialLive?: GistLiveState,
): Promise<{ profile: SyncProfileData; liveState: GistLiveState | null; etag: string | null }> {
  const fetched = await fetchGistConditional(token, gistId, null);
  let merged = localProfile;
  if (fetched.profile) {
    merged = mergeProfiles(localProfile, fetched.profile).profile;
  }

  const filesToPatch: Record<string, string> = {
    [GIST_PROFILE_FILENAME]: JSON.stringify(merged),
  };

  let nextLive: GistLiveState | null = fetched.liveState;
  if (initialLive) {
    const mergedPresence = {
      ...(fetched.liveState?.presence || {}),
      ...initialLive.presence,
    };
    nextLive = {
      presence: mergedPresence,
      beacon: fetched.liveState?.beacon ?? null,
    };
    filesToPatch[GIST_LIVE_FILENAME] = JSON.stringify(nextLive);
  }

  const patched = await patchGistFiles(token, gistId, filesToPatch);

  return {
    profile: merged,
    liveState: nextLive,
    etag: patched.etag ?? fetched.etag,
  };
}
