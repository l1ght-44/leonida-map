import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isLocalProxy } from '../config/assets';
import {
  createEmptyProfile,
  materializeProfile,
  mergeProfiles,
  summarizeProfile,
} from '../shared/crdt';
import { CustomPin, Lang, MapPoint } from '../types/map';
import {
  BeaconPayload,
  ConnectedDevice,
  GistLiveState,
  GistSyncConfig,
  ProfileSummary,
  SyncProfileData,
} from '../types/sync';
import {
  fetchGistConditional,
  GIST_CONFIG_EVENT,
  GIST_KEY,
  GIST_LIVE_FILENAME,
  GIST_PROFILE_FILENAME,
  GistHttpError,
  isGistConfigured,
  loadGistConfig,
  normalizeGistId,
  patchGistFiles,
  saveGistLastSyncAt,
} from './gistSync';
import { loadCollectedSet, loadCustomPins, loadPointNotes } from './storage';

const STORAGE_KEYS = {
  PROFILES: 'leonida_crdt_profiles_v1',
  ACTIVE_PROFILE: 'leonida_active_profile_v1',
  CLIENT_ID: 'leonida_client_id_v1',
  LAST_BEACON_ID: 'leonida_last_beacon_id_v1',
};

const GIST_POLL_INTERVAL_MS = 6000;
const GIST_HEARTBEAT_INTERVAL_MS = 90000;
const GIST_PRESENCE_MIN_GAP_MS = 20000;
const GIST_PRESENCE_TTL_MS = 240000;
const GIST_BEACON_MAX_AGE_MS = 120000;

function getOrCreateClientId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.CLIENT_ID);
    if (existing) return existing;
    const id = `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(STORAGE_KEYS.CLIENT_ID, id);
    return id;
  } catch {
    return `c_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function loadLocalProfiles(): Record<string, SyncProfileData> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROFILES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
        if (!parsed.default) {
          parsed.default = createEmptyProfile('default', 'Основной', 0);
        }
        return parsed;
      }
    }
  } catch {
    // fallback to migration
  }

  // Seamless migration from legacy localStorage keys
  const legacyCollected = loadCollectedSet();
  const legacyPins = loadCustomPins();
  const legacyNotes = loadPointNotes();

  const def = createEmptyProfile('default', 'Основной', 1000);
  for (const uid of legacyCollected) {
    def.collected[uid] = { v: true, t: 1000 };
  }
  for (const pin of legacyPins) {
    def.customPins[pin.id] = { v: pin, t: pin.createdAt || 1000 };
  }
  for (const key of Object.keys(legacyNotes)) {
    def.notes[key] = { v: legacyNotes[key], t: 1000 };
  }

  const map = { default: def };
  saveLocalProfiles(map);
  return map;
}

function saveLocalProfiles(profiles: Record<string, SyncProfileData>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(profiles));
  } catch {
    // ignore quota errors
  }
}

function loadActiveProfileId(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_PROFILE) || 'default';
  } catch {
    return 'default';
  }
}

function saveActiveProfileId(id: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE, id);
  } catch {
    // ignore
  }
}

export type SyncStatus = 'paired' | 'online' | 'offline';
export type SyncTransport = 'local' | 'gist' | 'offline';

export interface LeonidaSyncApi {
  clientId: string;
  collected: Set<string>;
  customPins: CustomPin[];
  notes: Record<string, string>;
  hidden: Set<string>;
  activeProfileId: string;
  activeProfileName: string;
  activeProfile: SyncProfileData;
  profilesMap: Record<string, SyncProfileData>;
  profilesList: ProfileSummary[];
  syncStatus: SyncStatus;
  syncTransport: SyncTransport;
  gistError: string | null;
  gistRateRemaining: number | null;
  connectedClients: number;
  connectedDevices: ConnectedDevice[];
  lastSyncedAt: number | null;
  incomingBeacon: BeaconPayload | null;
  dismissBeacon: () => void;
  toggleCollected: (uid: string) => void;
  setCollectedMany: (uids: string[], value: boolean) => void;
  hidePoint: (uid: string) => void;
  restorePoint: (uid: string) => void;
  restoreAllHidden: () => void;
  addOrUpdateCustomPin: (pin: CustomPin) => void;
  deleteCustomPin: (id: string) => void;
  setNote: (uid: string, text: string) => void;
  importBulk: (data: {
    collected: string[];
    customPins?: CustomPin[];
    notes?: Record<string, string>;
    hidden?: string[];
  }) => void;
  applyMergedProfile: (profile: SyncProfileData, pushToServer?: boolean) => void;
  resetCurrentProfile: () => void;
  switchProfile: (id: string) => void;
  createProfile: (name: string) => Promise<void>;
  renameProfile: (id: string, name: string) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  sendPointBeacon: (pt: MapPoint, lang: Lang) => Promise<number>;
  forceSyncNow: () => Promise<void>;
}

export function useLeonidaSync(isMobile: boolean): LeonidaSyncApi {
  const clientIdRef = useRef<string>(getOrCreateClientId());
  const deviceType: 'pc' | 'mobile' = isMobile ? 'mobile' : 'pc';

  const [profilesMap, setProfilesMap] = useState<Record<string, SyncProfileData>>(() =>
    loadLocalProfiles(),
  );
  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    const id = loadActiveProfileId();
    return id;
  });
  const [serverSummaries, setServerSummaries] = useState<ProfileSummary[] | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [gistConfig, setGistConfig] = useState<GistSyncConfig>(() => loadGistConfig());
  const [gistConnected, setGistConnected] = useState(false);
  const [gistError, setGistError] = useState<string | null>(null);
  const [gistRateRemaining, setGistRateRemaining] = useState<number | null>(null);
  const [connectedDevices, setConnectedDevices] = useState<ConnectedDevice[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [incomingBeacon, setIncomingBeacon] = useState<BeaconPayload | null>(null);

  const profilesRef = useRef(profilesMap);
  profilesRef.current = profilesMap;

  const activeIdRef = useRef(activeProfileId);
  activeIdRef.current = activeProfileId;

  const gistConfigRef = useRef(gistConfig);
  gistConfigRef.current = gistConfig;

  const gistEtagRef = useRef<string | null>(null);
  const gistLiveRef = useRef<GistLiveState>({ presence: {}, beacon: null });
  const gistPollInFlightRef = useRef(false);
  const gistPushInFlightRef = useRef(false);
  const gistPushQueuedRef = useRef<string | null>(null);
  const gistAuthFailedRef = useRef(false);
  const gistBackoffUntilRef = useRef(0);
  const gistLastPresencePushRef = useRef(0);
  const lastSeenBeaconIdRef = useRef<string | null>(
    (() => {
      try {
        return sessionStorage.getItem(STORAGE_KEYS.LAST_BEACON_ID);
      } catch {
        return null;
      }
    })(),
  );

  const clockOffsetRef = useRef(0);
  const lastStampRef = useRef(0);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyProfileRef = useRef<string | null>(null);

  const gistAutoEnabled =
    !isLocalProxy &&
    isGistConfigured(gistConfig) &&
    gistConfig.enabled &&
    gistConfig.autoSync !== false;

  // Listen to Gist config updates from ProgressModal or another tab
  // Only react when token, gistId, enabled, or autoSync actually changed (never on lastSyncAt!)
  useEffect(() => {
    const reload = (ev?: Event) => {
      if (ev instanceof StorageEvent && ev.key && ev.key !== GIST_KEY) {
        return;
      }
      const prev = gistConfigRef.current;
      const next = loadGistConfig();
      const changed =
        prev.token.trim() !== next.token.trim() ||
        normalizeGistId(prev.gistId) !== normalizeGistId(next.gistId) ||
        Boolean(prev.enabled) !== Boolean(next.enabled) ||
        (prev.autoSync !== false) !== (next.autoSync !== false);
      if (!changed) return;

      gistAuthFailedRef.current = false;
      gistBackoffUntilRef.current = 0;
      gistEtagRef.current = null;
      setGistError(null);
      setGistConfig(next);
    };
    window.addEventListener(GIST_CONFIG_EVENT, reload);
    window.addEventListener('storage', reload);
    return () => {
      window.removeEventListener(GIST_CONFIG_EVENT, reload);
      window.removeEventListener('storage', reload);
    };
  }, []);

  const stampedNow = useCallback(() => {
    const raw = Math.round(Date.now() + clockOffsetRef.current);
    const mono = raw > lastStampRef.current ? raw : lastStampRef.current + 1;
    lastStampRef.current = mono;
    return mono;
  }, []);

  const updateClockOffset = useCallback((serverNow?: number) => {
    if (typeof serverNow === 'number' && Number.isFinite(serverNow)) {
      clockOffsetRef.current = serverNow - Date.now();
    }
  }, []);

  const activeProfile = useMemo(() => {
    return (
      profilesMap[activeProfileId] ||
      profilesMap.default ||
      createEmptyProfile('default', 'Основной', 0)
    );
  }, [profilesMap, activeProfileId]);

  const materialized = useMemo(() => materializeProfile(activeProfile), [activeProfile]);

  const profilesList = useMemo<ProfileSummary[]>(() => {
    const byId = new Map<string, ProfileSummary>();
    for (const p of Object.values(profilesMap)) {
      byId.set(p.id, summarizeProfile(p));
    }
    if (serverSummaries) {
      for (const s of serverSummaries) {
        const local = byId.get(s.id);
        if (!local || s.updatedAt >= local.updatedAt) {
          byId.set(s.id, s);
        }
      }
    }
    return Array.from(byId.values()).sort((a, b) => {
      if (a.id === 'default') return -1;
      if (b.id === 'default') return 1;
      return b.updatedAt - a.updatedAt;
    });
  }, [profilesMap, serverSummaries]);

  const applyGistLiveState = useCallback(
    (live: GistLiveState | null) => {
      const now = Date.now();
      const myId = clientIdRef.current;
      const mergedPresence = { ...(live?.presence || {}) };
      const activeList: ConnectedDevice[] = [];
      let selfIncluded = false;

      for (const entry of Object.values(mergedPresence)) {
        if (!entry || typeof entry.lastSeen !== 'number') continue;
        if (now - entry.lastSeen <= GIST_PRESENCE_TTL_MS) {
          activeList.push({ id: entry.id, device: entry.device });
          if (entry.id === myId) selfIncluded = true;
        }
      }
      if (!selfIncluded) {
        activeList.push({ id: myId, device: deviceType });
      }
      setConnectedDevices(activeList);

      if (live) {
        gistLiveRef.current = {
          presence: mergedPresence,
          beacon: live.beacon ?? null,
        };
      }

      const beacon = live?.beacon;
      if (
        beacon &&
        beacon.id &&
        beacon.senderId !== myId &&
        beacon.id !== lastSeenBeaconIdRef.current &&
        Math.abs(now - beacon.sentAt) <= GIST_BEACON_MAX_AGE_MS
      ) {
        lastSeenBeaconIdRef.current = beacon.id;
        try {
          sessionStorage.setItem(STORAGE_KEYS.LAST_BEACON_ID, beacon.id);
        } catch {
          // ignore
        }
        setIncomingBeacon(beacon);
      }
    },
    [deviceType],
  );

  const buildNextGistLive = useCallback(
    (overrideBeacon?: BeaconPayload | null): GistLiveState => {
      const now = Date.now();
      const myId = clientIdRef.current;
      const nextPresence: GistLiveState['presence'] = {};
      for (const [k, entry] of Object.entries(gistLiveRef.current.presence || {})) {
        if (entry && now - entry.lastSeen <= GIST_PRESENCE_TTL_MS * 1.5) {
          nextPresence[k] = entry;
        }
      }
      nextPresence[myId] = {
        id: myId,
        device: deviceType,
        lastSeen: now,
      };

      const existingBeacon = gistLiveRef.current.beacon ?? null;
      const nextBeacon =
        overrideBeacon !== undefined
          ? overrideBeacon
          : existingBeacon && Math.abs(now - existingBeacon.sentAt) <= GIST_BEACON_MAX_AGE_MS
            ? existingBeacon
            : null;

      return {
        presence: nextPresence,
        beacon: nextBeacon,
      };
    },
    [deviceType],
  );

  const handleGistError = useCallback((err: unknown) => {
    const gErr = err as GistHttpError;
    if (gErr?.isPermissionError || gErr?.status === 401 || gErr?.status === 404) {
      gistAuthFailedRef.current = true;
      setGistConnected(false);
      setGistError(gErr.message);
      return;
    }
    if (gErr?.isRateLimit || gErr?.status === 403 || gErr?.status === 429) {
      const waitMs = gErr?.retryAfterMs ?? 60000;
      gistBackoffUntilRef.current = Date.now() + waitMs;
      setGistError(gErr.message);
      return;
    }
    if (gErr?.message) {
      setGistError(gErr.message);
    }
  }, []);

  const pushGistPresence = useCallback(
    async (overrideBeacon?: BeaconPayload | null, force = false): Promise<boolean> => {
      const cfg = gistConfigRef.current;
      if (isLocalProxy || !isGistConfigured(cfg) || !cfg.enabled || gistAuthFailedRef.current) {
        return false;
      }
      if (!force && Date.now() < gistBackoffUntilRef.current) {
        return false;
      }
      // Cooldown automatic heartbeats to avoid GitHub secondary rate limits
      if (
        !force &&
        overrideBeacon === undefined &&
        Date.now() - gistLastPresencePushRef.current < GIST_PRESENCE_MIN_GAP_MS
      ) {
        return false;
      }
      try {
        const nextLive = buildNextGistLive(overrideBeacon);
        const res = await patchGistFiles(cfg.token, cfg.gistId, {
          [GIST_LIVE_FILENAME]: JSON.stringify(nextLive),
        });
        gistLastPresencePushRef.current = Date.now();
        if (res.rateRemaining !== null) setGistRateRemaining(res.rateRemaining);
        gistEtagRef.current = res.etag || null;
        gistLiveRef.current = nextLive;
        applyGistLiveState(nextLive);
        setGistConnected(true);
        setGistError(null);
        return true;
      } catch (err) {
        handleGistError(err);
        return false;
      }
    },
    [applyGistLiveState, buildNextGistLive, handleGistError],
  );

  const pushProfileToGist = useCallback(
    async (profileId: string): Promise<boolean> => {
      const cfg = gistConfigRef.current;
      if (isLocalProxy || !isGistConfigured(cfg) || !cfg.enabled || gistAuthFailedRef.current) {
        return false;
      }
      if (Date.now() < gistBackoffUntilRef.current) {
        return false;
      }
      if (gistPushInFlightRef.current) {
        gistPushQueuedRef.current = profileId;
        return false;
      }

      gistPushInFlightRef.current = true;
      dirtyProfileRef.current = null;

      try {
        let localProfile = profilesRef.current[profileId];
        if (!localProfile) return false;

        // Conditional pre-check: 304 Not Modified costs 0 GitHub rate limit
        const check = await fetchGistConditional(cfg.token, cfg.gistId, gistEtagRef.current);
        if (check.etag) gistEtagRef.current = check.etag;
        if (check.rateRemaining !== null) setGistRateRemaining(check.rateRemaining);

        if (!check.notModified) {
          if (check.liveState) applyGistLiveState(check.liveState);
          if (check.profile) {
            const targetId = check.profile.id || profileId;
            if (targetId === profileId) {
              const merged = mergeProfiles(localProfile, check.profile);
              if (merged.changed) {
                localProfile = merged.profile;
                setProfilesMap((prev) => {
                  const next = { ...prev, [profileId]: merged.profile };
                  profilesRef.current = next;
                  saveLocalProfiles(next);
                  return next;
                });
              }
            }
          }
        }

        const nextLive = buildNextGistLive();
        const patched = await patchGistFiles(cfg.token, cfg.gistId, {
          [GIST_PROFILE_FILENAME]: JSON.stringify(localProfile),
          [GIST_LIVE_FILENAME]: JSON.stringify(nextLive),
        });
        gistLastPresencePushRef.current = Date.now();
        if (patched.rateRemaining !== null) setGistRateRemaining(patched.rateRemaining);
        gistEtagRef.current = patched.etag || null;
        gistLiveRef.current = nextLive;
        applyGistLiveState(nextLive);

        const now = Date.now();
        setLastSyncedAt(now);
        setGistConnected(true);
        setGistError(null);
        saveGistLastSyncAt(now);
        return true;
      } catch (err) {
        handleGistError(err);
        return false;
      } finally {
        gistPushInFlightRef.current = false;
        const queued = gistPushQueuedRef.current;
        if (queued && !gistAuthFailedRef.current && Date.now() >= gistBackoffUntilRef.current) {
          gistPushQueuedRef.current = null;
          void pushProfileToGist(queued);
        }
      }
    },
    [applyGistLiveState, buildNextGistLive, handleGistError],
  );

  const pollGistOnce = useCallback(
    async (forceFull = false): Promise<boolean> => {
      const cfg = gistConfigRef.current;
      if (
        isLocalProxy ||
        !isGistConfigured(cfg) ||
        !cfg.enabled ||
        gistAuthFailedRef.current ||
        gistPollInFlightRef.current
      ) {
        return false;
      }
      if (!forceFull && Date.now() < gistBackoffUntilRef.current) {
        return false;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setGistConnected(false);
        return false;
      }

      gistPollInFlightRef.current = true;
      try {
        const res = await fetchGistConditional(
          cfg.token,
          cfg.gistId,
          forceFull ? null : gistEtagRef.current,
        );
        if (res.etag) gistEtagRef.current = res.etag;
        if (res.rateRemaining !== null) setGistRateRemaining(res.rateRemaining);
        setGistConnected(true);
        if (Date.now() >= gistBackoffUntilRef.current) {
          setGistError(null);
        }

        if (res.notModified) {
          // Still refresh active device pruning against current wall clock
          applyGistLiveState(gistLiveRef.current);
          return false;
        }

        if (res.liveState) {
          applyGistLiveState(res.liveState);
        } else {
          applyGistLiveState(gistLiveRef.current);
        }

        let remoteNeedsLocal = false;
        const pid = activeIdRef.current;
        const local =
          profilesRef.current[pid] ||
          createEmptyProfile(pid, res.profile?.name || 'Основной', 0);

        if (res.profile) {
          const remoteId = res.profile.id || pid;
          const targetLocal =
            profilesRef.current[remoteId] ||
            createEmptyProfile(remoteId, res.profile.name || 'Основной', 0);
          const localMerged = mergeProfiles(targetLocal, res.profile);
          if (localMerged.changed) {
            setProfilesMap((prev) => {
              const next = { ...prev, [remoteId]: localMerged.profile };
              profilesRef.current = next;
              saveLocalProfiles(next);
              return next;
            });
          }
          if (remoteId === pid) {
            remoteNeedsLocal = mergeProfiles(res.profile, local).changed;
          }
        } else {
          remoteNeedsLocal = true;
        }

        const now = Date.now();
        setLastSyncedAt(now);
        saveGistLastSyncAt(now);

        if (remoteNeedsLocal) {
          return await pushProfileToGist(pid);
        }
        return false;
      } catch (err) {
        handleGistError(err);
        return false;
      } finally {
        gistPollInFlightRef.current = false;
      }
    },
    [applyGistLiveState, handleGistError, pushProfileToGist],
  );

  const pushProfileImmediate = useCallback(
    async (profileId: string) => {
      if (!isLocalProxy) {
        await pushProfileToGist(profileId);
        return;
      }
      const profile = profilesRef.current[profileId];
      if (!profile) return;
      dirtyProfileRef.current = null;

      try {
        const res = await fetch('/api/sync/push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId: clientIdRef.current,
            profile,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        updateClockOffset(data.serverNow);
        if (Array.isArray(data.profiles)) {
          setServerSummaries(data.profiles);
        }
        if (data.profile) {
          setProfilesMap((prev) => {
            const current = prev[data.profile.id] || createEmptyProfile(data.profile.id, data.profile.name, 0);
            const { profile: merged, changed } = mergeProfiles(current, data.profile);
            if (!changed) return prev;
            const next = { ...prev, [data.profile.id]: merged };
            saveLocalProfiles(next);
            return next;
          });
        }
        setLastSyncedAt(Date.now());
      } catch {
        // Offline — localStorage retains mutations until reconnect
      }
    },
    [pushProfileToGist, updateClockOffset],
  );

  const schedulePush = useCallback(
    (profileId: string) => {
      dirtyProfileRef.current = profileId;
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      const delayMs = isLocalProxy ? 180 : 650;
      pushTimerRef.current = setTimeout(() => {
        pushTimerRef.current = null;
        void pushProfileImmediate(profileId);
      }, delayMs);
    },
    [pushProfileImmediate],
  );

  const pullAndReconcile = useCallback(
    async (profileId: string) => {
      if (!isLocalProxy) return;
      try {
        const res = await fetch(`/api/sync/state?profile=${encodeURIComponent(profileId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        updateClockOffset(data.serverNow);
        if (Array.isArray(data.profiles)) {
          setServerSummaries(data.profiles);
        }

        const remote: SyncProfileData | undefined = data.profile;
        if (!remote) return;

        const local =
          profilesRef.current[profileId] ||
          createEmptyProfile(profileId, remote.name || 'Основной', 0);

        const localMerged = mergeProfiles(local, remote);
        const remoteNeedsLocal = mergeProfiles(remote, local).changed;

        if (localMerged.changed) {
          setProfilesMap((prev) => {
            const next = { ...prev, [profileId]: localMerged.profile };
            saveLocalProfiles(next);
            return next;
          });
        }

        if (remoteNeedsLocal) {
          await pushProfileImmediate(profileId);
        } else {
          setLastSyncedAt(Date.now());
        }
      } catch {
        // offline
      }
    },
    [pushProfileImmediate, updateClockOffset],
  );

  // Connect live SSE channel (local dev / LAN server only)
  useEffect(() => {
    if (!isLocalProxy) return;
    const clientId = clientIdRef.current;
    const url = `/api/sync/stream?clientId=${encodeURIComponent(clientId)}&device=${deviceType}`;
    const es = new EventSource(url);

    es.onopen = () => {
      setSseConnected(true);
      void pullAndReconcile(activeIdRef.current);
    };

    es.onerror = () => {
      setSseConnected(false);
    };

    es.addEventListener('hello', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        updateClockOffset(data.serverNow);
        if (Array.isArray(data.devices)) setConnectedDevices(data.devices);
        if (Array.isArray(data.profiles)) setServerSummaries(data.profiles);
        setSseConnected(true);
      } catch {
        // ignore
      }
    });

    es.addEventListener('presence', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        if (Array.isArray(data.devices)) setConnectedDevices(data.devices);
      } catch {
        // ignore
      }
    });

    es.addEventListener('sync', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        updateClockOffset(data.serverNow);
        if (Array.isArray(data.profiles)) setServerSummaries(data.profiles);
        if (data.sourceClientId === clientId) return;
        const remote: SyncProfileData | undefined = data.profile;
        if (!remote) return;

        setProfilesMap((prev) => {
          const cur = prev[remote.id] || createEmptyProfile(remote.id, remote.name, 0);
          const { profile: merged, changed } = mergeProfiles(cur, remote);
          if (!changed) return prev;
          const next = { ...prev, [remote.id]: merged };
          saveLocalProfiles(next);
          return next;
        });
        setLastSyncedAt(Date.now());
      } catch {
        // ignore
      }
    });

    es.addEventListener('profiles', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data);
        updateClockOffset(data.serverNow);
        if (Array.isArray(data.profiles)) setServerSummaries(data.profiles);
        if (data.action === 'delete' && data.profileId) {
          if (data.profileId === 'default' && data.activeProfile) {
            setProfilesMap((prev) => {
              const next = { ...prev, default: data.activeProfile };
              saveLocalProfiles(next);
              return next;
            });
          } else {
            setProfilesMap((prev) => {
              const next = { ...prev };
              delete next[data.profileId];
              saveLocalProfiles(next);
              return next;
            });
            if (activeIdRef.current === data.profileId) {
              setActiveProfileId('default');
              saveActiveProfileId('default');
            }
          }
        } else if (data.activeProfile) {
          setProfilesMap((prev) => {
            const next = { ...prev, [data.activeProfile.id]: data.activeProfile };
            saveLocalProfiles(next);
            return next;
          });
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('beacon', (ev: MessageEvent) => {
      try {
        const beacon: BeaconPayload = JSON.parse(ev.data);
        if (beacon.senderId !== clientId) {
          setIncomingBeacon(beacon);
        }
      } catch {
        // ignore
      }
    });

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void pullAndReconcile(activeIdRef.current);
      } else if (dirtyProfileRef.current) {
        void pushProfileImmediate(dirtyProfileRef.current);
      }
    };

    const onOnline = () => {
      void pullAndReconcile(activeIdRef.current);
    };

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);

    return () => {
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      es.close();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [deviceType, pullAndReconcile, pushProfileImmediate, updateClockOffset]);

  // Live Auto-Gist polling (ETag / 304 Not Modified) + presence heartbeat on GitHub Pages
  useEffect(() => {
    if (!gistAutoEnabled) {
      if (!isLocalProxy) {
        setGistConnected(false);
        setConnectedDevices([]);
      }
      return;
    }

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

    const bootstrap = async () => {
      // First pull remote profile & presence; only send a separate presence PATCH if profile wasn't just pushed
      const alreadyPushed = await pollGistOnce(true);
      if (!cancelled && !alreadyPushed && !gistAuthFailedRef.current) {
        await pushGistPresence();
      }
    };
    void bootstrap();

    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pollGistOnce(false);
      }
    }, GIST_POLL_INTERVAL_MS);

    heartbeatTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pushGistPresence();
      }
    }, GIST_HEARTBEAT_INTERVAL_MS);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void pollGistOnce(false);
      } else if (dirtyProfileRef.current) {
        void pushProfileToGist(dirtyProfileRef.current);
      }
    };

    const onOnline = () => {
      gistAuthFailedRef.current = false;
      gistBackoffUntilRef.current = 0;
      void pollGistOnce(false);
    };

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [gistAutoEnabled, pollGistOnce, pushGistPresence, pushProfileToGist]);

  // Mutate active profile helper
  const mutateActive = useCallback(
    (updater: (p: SyncProfileData, t: number) => SyncProfileData) => {
      const pid = activeIdRef.current;
      const t = stampedNow();
      setProfilesMap((prev) => {
        const base = prev[pid] || createEmptyProfile(pid, 'Основной', t);
        const updated = updater(base, t);
        const next = { ...prev, [pid]: updated };
        profilesRef.current = next;
        saveLocalProfiles(next);
        return next;
      });
      schedulePush(pid);
    },
    [schedulePush, stampedNow],
  );

  const toggleCollected = useCallback(
    (uid: string) => {
      mutateActive((p, t) => {
        const prevVal = Boolean(p.collected[uid]?.v);
        return {
          ...p,
          updatedAt: t,
          collected: {
            ...p.collected,
            [uid]: { v: !prevVal, t },
          },
        };
      });
    },
    [mutateActive],
  );

  const setCollectedMany = useCallback(
    (uids: string[], value: boolean) => {
      if (uids.length === 0) return;
      mutateActive((p, t) => {
        const nextCol = { ...p.collected };
        for (const uid of uids) {
          nextCol[uid] = { v: value, t };
        }
        return {
          ...p,
          updatedAt: t,
          collected: nextCol,
        };
      });
    },
    [mutateActive],
  );

  const addOrUpdateCustomPin = useCallback(
    (pin: CustomPin) => {
      mutateActive((p, t) => ({
        ...p,
        updatedAt: t,
        customPins: {
          ...p.customPins,
          [pin.id]: { v: pin, t },
        },
      }));
    },
    [mutateActive],
  );

  const deleteCustomPin = useCallback(
    (id: string) => {
      mutateActive((p, t) => ({
        ...p,
        updatedAt: t,
        customPins: {
          ...p.customPins,
          [id]: { v: null, t },
        },
      }));
    },
    [mutateActive],
  );

  const setNote = useCallback(
    (uid: string, text: string) => {
      mutateActive((p, t) => ({
        ...p,
        updatedAt: t,
        notes: {
          ...p.notes,
          [uid]: { v: text.trim() ? text : '', t },
        },
      }));
    },
    [mutateActive],
  );

  const hidePoint = useCallback(
    (uid: string) => {
      mutateActive((p, t) => ({
        ...p,
        updatedAt: t,
        hidden: {
          ...(p.hidden || {}),
          [uid]: { v: true, t },
        },
      }));
    },
    [mutateActive],
  );

  const restorePoint = useCallback(
    (uid: string) => {
      mutateActive((p, t) => ({
        ...p,
        updatedAt: t,
        hidden: {
          ...(p.hidden || {}),
          [uid]: { v: false, t },
        },
      }));
    },
    [mutateActive],
  );

  const restoreAllHidden = useCallback(() => {
    mutateActive((p, t) => {
      const nextHidden = { ...(p.hidden || {}) };
      for (const uid of Object.keys(nextHidden)) {
        if (nextHidden[uid]?.v) {
          nextHidden[uid] = { v: false, t };
        }
      }
      return {
        ...p,
        updatedAt: t,
        hidden: nextHidden,
      };
    });
  }, [mutateActive]);

  const importBulk = useCallback(
    (data: {
      collected: string[];
      customPins?: CustomPin[];
      notes?: Record<string, string>;
      hidden?: string[];
    }) => {
      mutateActive((p, t) => {
        const nextCol = { ...p.collected };
        for (const uid of data.collected) {
          nextCol[uid] = { v: true, t };
        }
        const nextPins = { ...p.customPins };
        if (data.customPins) {
          for (const pin of data.customPins) {
            nextPins[pin.id] = { v: pin, t };
          }
        }
        const nextNotes = { ...p.notes };
        if (data.notes) {
          for (const key of Object.keys(data.notes)) {
            nextNotes[key] = { v: data.notes[key], t };
          }
        }
        const nextHidden = { ...(p.hidden || {}) };
        if (data.hidden) {
          for (const uid of data.hidden) {
            nextHidden[uid] = { v: true, t };
          }
        }
        return {
          ...p,
          updatedAt: t,
          collected: nextCol,
          customPins: nextPins,
          notes: nextNotes,
          hidden: nextHidden,
        };
      });
    },
    [mutateActive],
  );

  const applyMergedProfile = useCallback(
    (incoming: SyncProfileData, pushToServer = true) => {
      const pid = incoming.id || activeIdRef.current;
      setProfilesMap((prev) => {
        const base = prev[pid] || createEmptyProfile(pid, incoming.name || 'Основной', 0);
        const { profile: merged } = mergeProfiles(base, incoming);
        const next = { ...prev, [pid]: merged };
        profilesRef.current = next;
        saveLocalProfiles(next);
        return next;
      });
      if (pushToServer) {
        schedulePush(pid);
      }
    },
    [schedulePush],
  );

  const resetCurrentProfile = useCallback(() => {
    mutateActive((p, t) => {
      const nextCol = { ...p.collected };
      for (const uid of Object.keys(nextCol)) {
        if (nextCol[uid]?.v) {
          nextCol[uid] = { v: false, t };
        }
      }
      return {
        ...p,
        updatedAt: t,
        collected: nextCol,
      };
    });
  }, [mutateActive]);

  const switchProfile = useCallback(
    (id: string) => {
      setActiveProfileId(id);
      activeIdRef.current = id;
      saveActiveProfileId(id);
      void pullAndReconcile(id);
    },
    [pullAndReconcile],
  );

  const createProfile = useCallback(
    async (name: string) => {
      const cleanName = name.trim() || 'Новый профиль';
      const id = `p_${Date.now().toString(36)}`;
      const localProfile = createEmptyProfile(id, cleanName, stampedNow());
      setProfilesMap((prev) => {
        const next = { ...prev, [id]: localProfile };
        profilesRef.current = next;
        saveLocalProfiles(next);
        return next;
      });
      setActiveProfileId(id);
      activeIdRef.current = id;
      saveActiveProfileId(id);

      try {
        const res = await fetch('/api/sync/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'create', profileId: id, name: cleanName }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.profiles)) setServerSummaries(data.profiles);
        }
      } catch {
        // offline
      }
    },
    [stampedNow],
  );

  const renameProfile = useCallback(
    async (id: string, name: string) => {
      const cleanName = name.trim();
      if (!cleanName) return;
      const t = stampedNow();
      setProfilesMap((prev) => {
        const cur = prev[id];
        if (!cur) return prev;
        const next = { ...prev, [id]: { ...cur, name: cleanName, updatedAt: t } };
        profilesRef.current = next;
        saveLocalProfiles(next);
        return next;
      });

      try {
        const res = await fetch('/api/sync/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'rename', profileId: id, name: cleanName }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.profiles)) setServerSummaries(data.profiles);
        }
      } catch {
        // offline
      }
    },
    [stampedNow],
  );

  const deleteProfile = useCallback(async (id: string) => {
    if (id === 'default') return;
    setProfilesMap((prev) => {
      const next = { ...prev };
      delete next[id];
      profilesRef.current = next;
      saveLocalProfiles(next);
      return next;
    });
    if (activeIdRef.current === id) {
      setActiveProfileId('default');
      activeIdRef.current = 'default';
      saveActiveProfileId('default');
    }

    try {
      const res = await fetch('/api/sync/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', profileId: id }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.profiles)) setServerSummaries(data.profiles);
      }
    } catch {
      // offline
    }
  }, []);

  const sendPointBeacon = useCallback(
    async (pt: MapPoint, lang: Lang): Promise<number> => {
      const title = lang === 'ru' ? pt.titleRu : pt.titleEn;

      if (isLocalProxy) {
        try {
          const res = await fetch('/api/sync/beacon', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              senderId: clientIdRef.current,
              senderDevice: deviceType,
              pointUid: pt.uid,
              title,
              lat: pt.lat,
              lng: pt.lng,
            }),
          });
          if (!res.ok) return 0;
          const data = await res.json();
          return Number(data.delivered || 0);
        } catch {
          return 0;
        }
      }

      // Cloud GitHub Gist live beacon
      const beacon: BeaconPayload = {
        id: `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: clientIdRef.current,
        senderDevice: deviceType,
        pointUid: pt.uid,
        title,
        lat: pt.lat,
        lng: pt.lng,
        sentAt: Date.now(),
      };
      const ok = await pushGistPresence(beacon, true);
      return ok ? Math.max(1, connectedDevices.length - 1) : 0;
    },
    [connectedDevices.length, deviceType, pushGistPresence],
  );

  const forceSyncNow = useCallback(async () => {
    if (isLocalProxy) {
      await pullAndReconcile(activeIdRef.current);
      return;
    }
    gistAuthFailedRef.current = false;
    gistBackoffUntilRef.current = 0;
    await pollGistOnce(true);
  }, [pollGistOnce, pullAndReconcile]);

  const connectedClients = connectedDevices.length;
  const isConnected = isLocalProxy ? sseConnected : gistConnected;
  const syncTransport: SyncTransport = isLocalProxy
    ? sseConnected
      ? 'local'
      : 'offline'
    : gistConnected
      ? 'gist'
      : 'offline';
  const syncStatus: SyncStatus = !isConnected
    ? 'offline'
    : connectedClients >= 2
      ? 'paired'
      : 'online';

  return {
    clientId: clientIdRef.current,
    collected: materialized.collected,
    customPins: materialized.customPins,
    notes: materialized.notes,
    hidden: materialized.hidden,
    activeProfileId: activeProfile.id,
    activeProfileName: activeProfile.name,
    activeProfile,
    profilesMap,
    profilesList,
    syncStatus,
    syncTransport,
    gistError,
    gistRateRemaining,
    connectedClients,
    connectedDevices,
    lastSyncedAt,
    incomingBeacon,
    dismissBeacon: () => setIncomingBeacon(null),
    toggleCollected,
    setCollectedMany,
    hidePoint,
    restorePoint,
    restoreAllHidden,
    addOrUpdateCustomPin,
    deleteCustomPin,
    setNote,
    importBulk,
    applyMergedProfile,
    resetCurrentProfile,
    switchProfile,
    createProfile,
    renameProfile,
    deleteProfile,
    sendPointBeacon,
    forceSyncNow,
  };
}
