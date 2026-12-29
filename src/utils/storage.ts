import { CustomPin, Lang, MapTheme } from '../types/map';

const KEYS = {
  COLLECTED: 'leonida_collected_v1',
  CUSTOM_PINS: 'leonida_custom_pins_v1',
  NOTES: 'leonida_point_notes_v1',
  SETTINGS: 'leonida_settings_v1',
};

export interface PersistedSettings {
  lang: Lang;
  theme: MapTheme;
  clustering: boolean;
  hideCollected: boolean;
  showRegions: boolean;
  mobileTopOffset: number;
  topMenuHidden?: boolean;
  sideMenuHidden?: boolean;
  mobileTopHidden?: boolean;
  mobileSideHidden?: boolean;
}

export function loadCollectedSet(): Set<string> {
  try {
    const raw = localStorage.getItem(KEYS.COLLECTED);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.map(String));
  } catch {
    // ignore corrupted data
  }
  return new Set();
}

export function saveCollectedSet(set: Set<string>): void {
  try {
    localStorage.setItem(KEYS.COLLECTED, JSON.stringify(Array.from(set)));
  } catch {
    // ignore quota error
  }
}

export function loadCustomPins(): CustomPin[] {
  try {
    const raw = localStorage.getItem(KEYS.CUSTOM_PINS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomPins(pins: CustomPin[]): void {
  try {
    localStorage.setItem(KEYS.CUSTOM_PINS, JSON.stringify(pins));
  } catch {
    // ignore
  }
}

export function loadPointNotes(): Record<string, string> {
  try {
    const raw = localStorage.getItem(KEYS.NOTES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function savePointNotes(notes: Record<string, string>): void {
  try {
    localStorage.setItem(KEYS.NOTES, JSON.stringify(notes));
  } catch {
    // ignore
  }
}

export function loadSettings(): PersistedSettings {
  const fallback: PersistedSettings = {
    lang: 'ru',
    theme: 'noir',
    clustering: true,
    hideCollected: false,
    showRegions: true,
    mobileTopOffset: 38,
    mobileTopHidden: false,
    mobileSideHidden: false,
  };
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function saveSettings(settings: PersistedSettings): void {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  collected: string[];
  customPins: CustomPin[];
  notes: Record<string, string>;
  hidden?: string[];
}

export function exportBackupJson(
  collected: Set<string>,
  customPins: CustomPin[],
  notes: Record<string, string>,
  hidden?: Set<string>,
): string {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    collected: Array.from(collected),
    customPins,
    notes,
    hidden: hidden ? Array.from(hidden) : [],
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Accepts both our BackupPayload format and external 6i6.lol backup files
 * (arrays of IDs, `{ collected: [...] }`, `{ completed: {...} }`, etc.)
 */
export function parseImportedBackup(jsonText: string): {
  collected: string[];
  customPins?: CustomPin[];
  notes?: Record<string, string>;
  hidden?: string[];
} {
  const data = JSON.parse(jsonText);

  if (Array.isArray(data)) {
    return { collected: data.map(String) };
  }

  if (data && typeof data === 'object') {
    let collected: string[] = [];

    if (Array.isArray(data.collected)) {
      collected = data.collected.map(String);
    } else if (data.collected && typeof data.collected === 'object') {
      collected = Object.keys(data.collected).filter((k) => Boolean(data.collected[k]));
    } else if (Array.isArray(data.items)) {
      collected = data.items.map(String);
    } else if (data.found && typeof data.found === 'object') {
      collected = Array.isArray(data.found)
        ? data.found.map(String)
        : Object.keys(data.found).filter((k) => Boolean(data.found[k]));
    } else {
      // Check if top-level keys look like m_*, v_*, c_*
      const directKeys = Object.keys(data).filter(
        (k) => /^(m_|v_|c_|u_)/.test(k) && Boolean(data[k]),
      );
      if (directKeys.length > 0) {
        collected = directKeys;
      }
    }

    const customPins = Array.isArray(data.customPins) ? data.customPins : undefined;
    const notes =
      data.notes && typeof data.notes === 'object' && !Array.isArray(data.notes)
        ? data.notes
        : undefined;
    const hidden = Array.isArray(data.hidden) ? data.hidden.map(String) : undefined;

    return { collected, customPins, notes, hidden };
  }

  throw new Error('Неподдерживаемый формат JSON');
}
