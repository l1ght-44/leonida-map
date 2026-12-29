import { mergeProfiles } from '../shared/crdt';
import { GistLiveState, GistSyncConfig, SyncProfileData } from '../types/sync';

const GIST_KEY = 'leonida_gist_config_v1';
export const GIST_PROFILE_FILENAME = 'leonida-sync.json';
export const GIST_LIVE_FILENAME = 'leonida-live.json';
export const GIST_CONFIG_EVENT = 'leonida-gist-config-changed';

export interface GistHttpError extends Error {
  status?: number;
}

function makeGistError(message: string, status?: number): GistHttpError {
  const err = new Error(message) as GistHttpError;
  err.status = status;
  return err;
}

export function loadGistConfig(): GistSyncConfig {
  try {
    const raw = localStorage.getItem(GIST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        enabled: false,
        autoSync: true,
        token: '',
        gistId: '',
        ...parsed,
      };
    }
  } catch {
    // ignore
  }
  return { enabled: false, autoSync: true, token: '', gistId: '' };
}

export function saveGistConfig(cfg: GistSyncConfig, silent = false): void {
  try {
    localStorage.setItem(GIST_KEY, JSON.stringify(cfg));
    if (!silent && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(GIST_CONFIG_EVENT));
    }
  } catch {
    // ignore
  }
}

export function isGistConfigured(cfg: GistSyncConfig): boolean {
  return cfg.token.trim().length >= 16 && cfg.gistId.trim().length >= 20;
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
  const headers = authHeaders(token, etag ? { 'If-None-Match': etag } : undefined);

  const res = await fetch(`https://api.github.com/gists/${gistId.trim()}`, {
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
    throw makeGistError(`GitHub Gist error (${res.status})`, res.status);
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
  const payloadFiles: Record<string, { content: string }> = {};
  for (const [name, content] of Object.entries(files)) {
    payloadFiles[name] = { content };
  }

  const res = await fetch(`https://api.github.com/gists/${gistId.trim()}`, {
    method: 'PATCH',
    headers: authHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ files: payloadFiles }),
  });

  if (!res.ok) {
    throw makeGistError(`Не удалось обновить Gist (${res.status})`, res.status);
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
    throw makeGistError(`GitHub Gist error (${res.status})`, res.status);
  }
  const data = await res.json();
  if (!data?.id) {
    throw makeGistError('GitHub did not return Gist ID');
  }
  return String(data.id);
}

export async function syncWithGist(
  token: string,
  gistId: string,
  localProfile: SyncProfileData,
): Promise<SyncProfileData> {
  const fetched = await fetchGistConditional(token, gistId, null);
  let merged = localProfile;
  if (fetched.profile) {
    merged = mergeProfiles(localProfile, fetched.profile).profile;
  }

  await patchGistFiles(token, gistId, {
    [GIST_PROFILE_FILENAME]: JSON.stringify(merged),
  });

  return merged;
}
