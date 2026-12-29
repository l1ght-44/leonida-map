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
  ProfileSummary,
  SyncProfileData,
} from '../types/sync';
import { loadCollectedSet, loadCustomPins, loadPointNotes } from './storage';

const STORAGE_KEYS = {
  PROFILES: 'leonida_crdt_profiles_v1',
  ACTIVE_PROFILE: 'leonida_active_profile_v1',
  CLIENT_ID: 'leonida_client_id_v1',
};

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
  connectedClients: number;
  connectedDevices: ConnectedDevice[];
  lastSyncedAt: number | null;
  incomingBeacon: BeaconPayload | null;
  dismissBeacon: () => void;
  toggleCollected: (uid: string) => void;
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
  const [connectedDevices, setConnectedDevices] = useState<ConnectedDevice[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [incomingBeacon, setIncomingBeacon] = useState<BeaconPayload | null>(null);

  const profilesRef = useRef(profilesMap);
  profilesRef.current = profilesMap;

  const activeIdRef = useRef(activeProfileId);
  activeIdRef.current = activeProfileId;

  const clockOffsetRef = useRef(0);
  const lastStampRef = useRef(0);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyProfileRef = useRef<string | null>(null);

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

  const pushProfileImmediate = useCallback(
    async (profileId: string) => {
      if (!isLocalProxy) return;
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
    [updateClockOffset],
  );

  const schedulePush = useCallback(
    (profileId: string) => {
      dirtyProfileRef.current = profileId;
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      pushTimerRef.current = setTimeout(() => {
        pushTimerRef.current = null;
        void pushProfileImmediate(profileId);
      }, 180);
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
      try {
        const res = await fetch('/api/sync/beacon', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderId: clientIdRef.current,
            senderDevice: deviceType,
            pointUid: pt.uid,
            title: lang === 'ru' ? pt.titleRu : pt.titleEn,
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
    },
    [deviceType],
  );

  const forceSyncNow = useCallback(async () => {
    await pullAndReconcile(activeIdRef.current);
  }, [pullAndReconcile]);

  const connectedClients = connectedDevices.length;
  const syncStatus: SyncStatus = !sseConnected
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
    connectedClients,
    connectedDevices,
    lastSyncedAt,
    incomingBeacon,
    dismissBeacon: () => setIncomingBeacon(null),
    toggleCollected,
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
