import { Lang, MapPoint } from '../types/map';

export const RANDOM_EVENT_CAT_ID = 10279;
export const EASTER_EGG_CAT_ID = 10362;

export interface RandomEventGroup {
  key: string;
  title: string;
  points: MapPoint[];
}

export function normalizeEventTitleKey(title: string): string {
  return title.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function buildCategoryPointGroups(
  points: MapPoint[],
  catId: number,
  lang: Lang,
): RandomEventGroup[] {
  const byKey = new Map<string, { title: string; points: MapPoint[] }>();

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.kind !== 'marker' || p.catId !== catId) continue;
    const title = (lang === 'ru' ? p.titleRu : p.titleEn).trim();
    if (!title) continue;
    const key = normalizeEventTitleKey(title);
    let bucket = byKey.get(key);
    if (!bucket) {
      bucket = { title, points: [] };
      byKey.set(key, bucket);
    }
    bucket.points.push(p);
  }

  const groups: RandomEventGroup[] = [];
  for (const [key, bucket] of byKey.entries()) {
    // Original core points first, then deterministic spatial order
    bucket.points.sort((a, b) => {
      if (Boolean(a.isCore) !== Boolean(b.isCore)) return a.isCore ? -1 : 1;
      if (a.wy !== b.wy) return b.wy - a.wy;
      return a.wx - b.wx;
    });
    groups.push({ key, title: bucket.title, points: bucket.points });
  }

  groups.sort((a, b) => {
    if (b.points.length !== a.points.length) return b.points.length - a.points.length;
    return a.title.localeCompare(b.title, lang === 'ru' ? 'ru' : 'en');
  });

  return groups;
}

export function buildRandomEventGroups(
  points: MapPoint[],
  lang: Lang,
): RandomEventGroup[] {
  return buildCategoryPointGroups(points, RANDOM_EVENT_CAT_ID, lang);
}

export function buildEasterEggGroups(
  points: MapPoint[],
  lang: Lang,
): RandomEventGroup[] {
  return buildCategoryPointGroups(points, EASTER_EGG_CAT_ID, lang);
}
