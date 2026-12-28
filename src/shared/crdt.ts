import { CustomPin } from '../types/map';
import { ItemStamp, ProfileSummary, SyncProfileData } from '../types/sync';

export function createEmptyProfile(
  id = 'default',
  name = 'Основной',
  now = Date.now(),
): SyncProfileData {
  return {
    id,
    name,
    updatedAt: now,
    collected: {},
    customPins: {},
    notes: {},
  };
}

function stableTieBreak(a: unknown, b: unknown): boolean {
  const sa = JSON.stringify(a ?? null);
  const sb = JSON.stringify(b ?? null);
  return sb > sa;
}

export function mergeStampMaps<T>(
  a: Record<string, ItemStamp<T>>,
  b: Record<string, ItemStamp<T>>,
): { merged: Record<string, ItemStamp<T>>; changed: boolean } {
  const merged: Record<string, ItemStamp<T>> = { ...a };
  let changed = false;

  for (const key of Object.keys(b)) {
    const incoming = b[key];
    if (!incoming || typeof incoming.t !== 'number') continue;
    const current = merged[key];
    if (!current || incoming.t > current.t) {
      merged[key] = incoming;
      changed = true;
    } else if (incoming.t === current.t && stableTieBreak(current.v, incoming.v)) {
      merged[key] = incoming;
      changed = true;
    }
  }

  return { merged, changed };
}

export function mergeProfiles(
  base: SyncProfileData,
  incoming: SyncProfileData,
): { profile: SyncProfileData; changed: boolean } {
  const col = mergeStampMaps(base.collected || {}, incoming.collected || {});
  const pins = mergeStampMaps(base.customPins || {}, incoming.customPins || {});
  const nts = mergeStampMaps(base.notes || {}, incoming.notes || {});

  let name = base.name;
  let metaChanged = false;
  if (incoming.name && incoming.updatedAt > base.updatedAt && incoming.name !== base.name) {
    name = incoming.name;
    metaChanged = true;
  }

  const updatedAt = Math.max(base.updatedAt || 0, incoming.updatedAt || 0);
  const changed = col.changed || pins.changed || nts.changed || metaChanged;

  return {
    profile: {
      id: base.id,
      name,
      updatedAt,
      collected: col.merged,
      customPins: pins.merged,
      notes: nts.merged,
    },
    changed,
  };
}

export function summarizeProfile(p: SyncProfileData): ProfileSummary {
  let collectedCount = 0;
  for (const k of Object.keys(p.collected || {})) {
    if (p.collected[k]?.v) collectedCount++;
  }

  let customPinsCount = 0;
  for (const k of Object.keys(p.customPins || {})) {
    if (p.customPins[k]?.v) customPinsCount++;
  }

  return {
    id: p.id,
    name: p.name,
    collectedCount,
    customPinsCount,
    updatedAt: p.updatedAt || 0,
  };
}

export function materializeProfile(p: SyncProfileData): {
  collected: Set<string>;
  customPins: CustomPin[];
  notes: Record<string, string>;
} {
  const collected = new Set<string>();
  for (const k of Object.keys(p.collected || {})) {
    if (p.collected[k]?.v) collected.add(k);
  }

  const customPins: CustomPin[] = [];
  for (const k of Object.keys(p.customPins || {})) {
    const val = p.customPins[k]?.v;
    if (val) customPins.push(val);
  }
  customPins.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const notes: Record<string, string> = {};
  for (const k of Object.keys(p.notes || {})) {
    const val = p.notes[k]?.v;
    if (typeof val === 'string' && val.trim().length > 0) {
      notes[k] = val;
    }
  }

  return { collected, customPins, notes };
}
