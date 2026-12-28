import { mergeProfiles } from '../shared/crdt';
import { GistSyncConfig, SyncProfileData } from '../types/sync';

const GIST_KEY = 'leonida_gist_config_v1';
const GIST_FILENAME = 'leonida-sync.json';

export function loadGistConfig(): GistSyncConfig {
  try {
    const raw = localStorage.getItem(GIST_KEY);
    if (raw) {
      return {
        enabled: false,
        token: '',
        gistId: '',
        ...JSON.parse(raw),
      };
    }
  } catch {
    // ignore
  }
  return { enabled: false, token: '', gistId: '' };
}

export function saveGistConfig(cfg: GistSyncConfig): void {
  try {
    localStorage.setItem(GIST_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export async function createPrivateGist(
  token: string,
  profile: SyncProfileData,
): Promise<string> {
  const res = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.trim()}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      public: false,
      description: 'Leonida GTA 6 Map Sync',
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(profile),
        },
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`GitHub Gist error (${res.status})`);
  }
  const data = await res.json();
  if (!data?.id) {
    throw new Error('GitHub did not return Gist ID');
  }
  return String(data.id);
}

export async function syncWithGist(
  token: string,
  gistId: string,
  localProfile: SyncProfileData,
): Promise<SyncProfileData> {
  const headers = {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };

  const getRes = await fetch(`https://api.github.com/gists/${gistId.trim()}`, {
    headers,
    cache: 'no-store',
  });
  if (!getRes.ok) {
    throw new Error(`Не удалось получить Gist (${getRes.status})`);
  }

  const gistData = await getRes.json();
  const fileEntry = gistData?.files?.[GIST_FILENAME];
  let merged = localProfile;

  if (fileEntry?.content) {
    const remoteProfile: SyncProfileData = JSON.parse(fileEntry.content);
    if (remoteProfile && typeof remoteProfile === 'object') {
      merged = mergeProfiles(localProfile, remoteProfile).profile;
    }
  }

  const patchRes = await fetch(`https://api.github.com/gists/${gistId.trim()}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(merged),
        },
      },
    }),
  });
  if (!patchRes.ok) {
    throw new Error(`Не удалось обновить Gist (${patchRes.status})`);
  }

  return merged;
}
