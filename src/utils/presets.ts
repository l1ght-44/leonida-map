import { FilterState, NormalizedDataset } from '../types/map';

export interface PresetDef {
  id: string;
  ru: string;
  en: string;
  accent?: string;
}

export const PRESETS: PresetDef[] = [
  { id: 'essentials', ru: '★ Главное', en: '★ Essentials', accent: '#f59e0b' },
  { id: 'exclusives', ru: 'Топ-45 Авто/Мото', en: 'Top-45 Vehicles', accent: '#38bdf8' },
  { id: 'events', ru: 'События (204)', en: 'Events (204)', accent: '#ef4444' },
  { id: 'eggs', ru: 'Пасхалки (83)', en: 'Easter Eggs (83)', accent: '#f8fafc' },
  { id: 'interiors', ru: 'Помещения (1 304)', en: 'Interiors (1,304)', accent: '#ec4899' },
  { id: 'cards', ru: 'Карточки', en: 'Cards', accent: '#74c0fc' },
  { id: 'collectibles', ru: 'Коллекционки', en: 'Collectibles', accent: '#69db7c' },
  { id: 'vehicles', ru: 'Все Авто (274)', en: 'All Vehicles (274)', accent: '#ffd43b' },
  { id: 'stunts', ru: 'Трюки (397)', en: 'Stunts (397)', accent: '#b197fc' },
  { id: 'robberies', ru: 'Ограбления', en: 'Robberies', accent: '#ffaa3b' },
  { id: 'all', ru: 'Всё (6 131)', en: 'All (6,131)', accent: '#10b981' },
  { id: 'none', ru: 'Скрыть всё', en: 'Hide All' },
];

interface PresetPayload {
  cats: number[];
  showCurated: boolean;
  showCodes: boolean;
}

function getPresetPayload(presetId: string, dataset: NormalizedDataset): PresetPayload {
  const cats: number[] = [];
  let showCurated = false;
  let showCodes = false;

  switch (presetId) {
    case 'essentials':
      cats.push(10279, 10362, 10374, 10280);
      showCurated = true;
      showCodes = true;
      break;

    case 'exclusives':
      showCurated = true;
      showCodes = true;
      break;

    case 'events':
      cats.push(10279);
      break;

    case 'eggs':
      cats.push(10362);
      break;

    case 'interiors':
      cats.push(99101, 99102, 99103, 99104);
      break;

    case 'cards':
      for (const g of dataset.groups) {
        const gEn = g.en.toLowerCase();
        if (gEn.includes('trading cards') || gEn.includes('collectible cards')) {
          g.categories.forEach((c) => cats.push(c.id));
        } else {
          for (const c of g.categories) {
            if (/jack of hearts|nine1nine|flamingos|ed universe|ratface/i.test(c.en)) {
              cats.push(c.id);
            }
          }
        }
      }
      break;

    case 'collectibles':
      for (const g of dataset.groups) {
        if (/collectible|waink|ahol|treasure|exploration/i.test(g.en)) {
          g.categories.forEach((c) => cats.push(c.id));
        }
      }
      break;

    case 'vehicles':
      for (const g of dataset.groups) {
        if (/standout vehicles/i.test(g.en)) {
          g.categories.forEach((c) => cats.push(c.id));
        }
      }
      [29092, 29096, 29097, 29186].forEach((id) => {
        if (dataset.categoryMap.has(id)) cats.push(id);
      });
      showCurated = true;
      showCodes = true;
      break;

    case 'stunts':
      for (const g of dataset.groups) {
        if (/stunts/i.test(g.en)) {
          g.categories.forEach((c) => cats.push(c.id));
        }
      }
      break;

    case 'robberies':
      for (const g of dataset.groups) {
        if (/robberies|illegal operations/i.test(g.en)) {
          g.categories.forEach((c) => cats.push(c.id));
        }
      }
      cats.push(10366);
      break;

    case 'all':
      dataset.allCategoryIds.forEach((id) => cats.push(id));
      showCurated = true;
      showCodes = true;
      break;

    case 'none':
    default:
      break;
  }

  return { cats, showCurated, showCodes };
}

/**
 * Multi-select preset toggler:
 * - 'none' clears all presets and categories
 * - 'all' selects all categories (or clears if already active)
 * - Regular presets toggle on/off and compute the union of all active presets
 */
export function applyPresetToFilter(
  presetId: string,
  dataset: NormalizedDataset,
  prev: FilterState,
): FilterState {
  if (presetId === 'none') {
    return {
      ...prev,
      enabledCats: new Set<number>(),
      showCurated: false,
      showCodes: false,
      hideAllTemp: false,
      activePresets: new Set<string>(),
    };
  }

  if (presetId === 'all') {
    if (prev.activePresets.has('all')) {
      return {
        ...prev,
        enabledCats: new Set<number>(),
        showCurated: false,
        showCodes: false,
        hideAllTemp: false,
        activePresets: new Set<string>(),
      };
    }
    return {
      ...prev,
      enabledCats: new Set<number>(dataset.allCategoryIds),
      showCurated: true,
      showCodes: true,
      hideAllTemp: false,
      activePresets: new Set<string>(['all']),
    };
  }

  const nextPresets = new Set<string>(prev.activePresets);
  if (nextPresets.has('all')) {
    nextPresets.clear();
    nextPresets.add(presetId);
  } else if (nextPresets.has(presetId)) {
    nextPresets.delete(presetId);
  } else {
    nextPresets.add(presetId);
  }

  const nextCats = new Set<number>();
  let showCurated = false;
  let showCodes = false;

  for (const pid of nextPresets) {
    const payload = getPresetPayload(pid, dataset);
    for (const cid of payload.cats) {
      nextCats.add(cid);
    }
    if (payload.showCurated) showCurated = true;
    if (payload.showCodes) showCodes = true;
  }

  return {
    ...prev,
    enabledCats: nextCats,
    showCurated,
    showCodes,
    hideAllTemp: false,
    activePresets: nextPresets,
  };
}

export function createInitialFilterState(): FilterState {
  return {
    enabledCats: new Set<number>([10279, 10362, 10374, 10280]),
    showCurated: true,
    showCodes: true,
    showCustom: true,
    hideCollected: false,
    onlyNight: false,
    onlyMissable: false,
    hideAllTemp: false,
    clustering: true,
    showRegions: true,
    activePresets: new Set<string>(['essentials']),
  };
}
