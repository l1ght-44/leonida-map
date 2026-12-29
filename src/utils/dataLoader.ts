import { ASSETS, resolveAssetPath } from '../config/assets';
import {
  canonicalizeEasterEggRu,
  canonicalizeRandomEventRu,
} from '../data/randomEventCanonical';
import {
  CatalogVehicleEntry,
  CategoryMeta,
  CustomPin,
  ExtraMarkersData,
  GarageCodeEntry,
  GroupMeta,
  MapPoint,
  NormalizedDataset,
  RawMapData,
  RawVehicle,
  RawVehiclesCatalog,
} from '../types/map';
import { latLngToRage } from './coords';

const CODE_SLUG_MAP: Record<string, string> = {
  '092319': 'spiderweb-coquette',
  '1010': '1010-cheetah',
  '92665': 'vanessas-growler',
  '8554013': 'andrew-nodes-thrax',
  '7304': 'beast-chino',
  '5270': 'gold-rope-infernus',
  '2727': 'vamos',
  '120113': 'emancipator-stallion',
  '360782': 'applesauce-bobcat',
  '6156': 'nancys-crawler',
};

const MISSABLE_REGEX =
  /(?:missable|пропускаем|только в главе|only in chapter|chapter \d only|пропадает после|глава [1-5]|do not kill|не убива)/i;

const NIGHT_REGEX = /(?:00:00|22:00|23:00|01:00|02:00|03:00|04:00|ночью|at night|night only|midnight|полночь)/i;

const HEIGHT_Z_REGEX = /height Z:\s*(-?\d+(?:\.\d+)?)m/i;

export const SPECIAL_CAT_CURATED = -101;
export const SPECIAL_CAT_CODES = -102;
export const SPECIAL_CAT_CUSTOM = -103;

function stripMarkdown(text: string): string {
  return text.replace(/\*\*/g, '').trim();
}

const GENERIC_CATEGORY_PREFIX_RE =
  /^(?:Случайные события|Случайное событие|Пасхалки|Пасхалка Вайс-Сити|Пасхалка|Сейфы|Сейф|Жёлтый ящик с добычей|Жёлтый ящик|Контейнер SCOOP|Контейнер Scoop|Ящик Scoop|Спрятанный пакет|Скрытая посылка|Вертолётная площадка|Фрагмент метеорита|Метеорит|Парковка|Дорогие часы|Часы|Парашют|Random Event|Random Events|Easter Egg|Easter Eggs|Yellow Loot Box|Yellow Box|SCOOP Container|Safe|Safes|Hidden Package|Helipad|Meteorite|Watch|Parachute)\s*(?::|—|–|-)\s*/i;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function capitalizeTitle(rawTitle: string): string {
  const t = rawTitle.trim();
  if (!t) return t;
  // Handle optional leading bracket tag like "[+Макс. Фокус] описание"
  const bracketMatch = /^(\[[^\]]+\]\s*)(.+)$/.exec(t);
  if (bracketMatch) {
    const rest = bracketMatch[2].replace(
      /^([^a-zA-Zа-яёА-ЯЁ0-9]*)([a-zа-яё])/,
      (_, pre, ch) => pre + ch.toUpperCase(),
    );
    return `${bracketMatch[1]}${rest}`;
  }
  return t.replace(
    /^([^a-zA-Zа-яёА-ЯЁ0-9]*)([a-zа-яё])/,
    (_, pre, ch) => pre + ch.toUpperCase(),
  );
}

function stripCategoryPrefix(rawTitle: string, catName?: string): string {
  const title = rawTitle.trim();
  if (!title) return title;

  // 1. Exact category name followed by separator (: / - / — / –)
  if (catName) {
    const cleanCat = catName.trim();
    if (cleanCat.length >= 2) {
      const catRe = new RegExp(`^${escapeRegex(cleanCat)}\\s*(?::|—|–|-)\\s*`, 'i');
      const strippedByCat = title.replace(catRe, '').trim();
      if (strippedByCat.length >= 2 && strippedByCat !== title) {
        return capitalizeTitle(strippedByCat);
      }
    }
  }

  // 2. Common singular/plural/alias category prefixes
  const strippedGeneric = title.replace(GENERIC_CATEGORY_PREFIX_RE, '').trim();
  if (strippedGeneric.length >= 2 && strippedGeneric !== title) {
    return capitalizeTitle(strippedGeneric);
  }

  return capitalizeTitle(title);
}

export async function loadLeonidaDataset(): Promise<NormalizedDataset> {
  const [mapRes, vehRes, extraData] = await Promise.all([
    fetch(ASSETS.mapDataJson),
    fetch(ASSETS.vehiclesJson),
    fetch(ASSETS.extraMarkersJson)
      .then((r) => (r.ok ? (r.json() as Promise<ExtraMarkersData>) : null))
      .catch(() => null),
  ]);

  if (!mapRes.ok) {
    throw new Error(`Не удалось загрузить данные карты (${mapRes.status})`);
  }
  if (!vehRes.ok) {
    throw new Error(`Не удалось загрузить каталог транспорта (${vehRes.status})`);
  }

  const rawMap: RawMapData = await mapRes.json();
  const rawVeh: RawVehiclesCatalog = await vehRes.json();

  // Merge supplementary static extra-markers.json (works on both localhost & GitHub Pages)
  const mergedGroups = rawMap.groups.map((g) => ({
    ...g,
    categories: [...g.categories],
  }));
  let mergedMarkers = rawMap.markers;
  const extraMarkerIds = new Set<number>();

  if (extraData && Array.isArray(extraData.markers)) {
    const existingGroupIds = new Set(mergedGroups.map((g) => g.id));
    if (Array.isArray(extraData.newGroups) && extraData.newGroups.length > 0) {
      const insertAfterIdx = mergedGroups.findIndex((g) => g.id === 99003);
      const insertAt = insertAfterIdx >= 0 ? insertAfterIdx + 1 : 0;
      const toInsert = extraData.newGroups
        .filter((g) => !existingGroupIds.has(g.id))
        .map((g) => ({ ...g, categories: [...g.categories] }));
      mergedGroups.splice(insertAt, 0, ...toInsert);
      for (const g of toInsert) existingGroupIds.add(g.id);
    }

    if (Array.isArray(extraData.appendCategories)) {
      const groupById = new Map(mergedGroups.map((g) => [g.id, g]));
      for (const ac of extraData.appendCategories) {
        const grp = groupById.get(ac.groupId);
        if (grp && !grp.categories.some((c) => c.id === ac.category.id)) {
          grp.categories.push(ac.category);
        }
      }
    }

    const existingMarkerIds = new Set(rawMap.markers.map((m) => m[0]));
    const extraFiltered = extraData.markers.filter((m) => !existingMarkerIds.has(m[0]));
    if (extraFiltered.length > 0) {
      for (const em of extraFiltered) extraMarkerIds.add(em[0]);
      mergedMarkers = [...rawMap.markers, ...extraFiltered];
    }
  }

  const vehicleBySlug = new Map<string, RawVehicle>();
  const standoutByMarkerId = new Map<number, RawVehicle>();
  const vehicleByCode = new Map<string, RawVehicle>();

  for (const v of rawVeh.curated) {
    if (v.slug) vehicleBySlug.set(v.slug, v);
    if (v.code) vehicleByCode.set(v.code, v);
  }
  for (const v of rawVeh.standouts) {
    if (v.slug && !vehicleBySlug.has(v.slug)) vehicleBySlug.set(v.slug, v);
    if (v.mapMarkerId) standoutByMarkerId.set(v.mapMarkerId, v);
    if (v.code && !vehicleByCode.has(v.code)) vehicleByCode.set(v.code, v);
  }

  // Count markers per category first
  const catCounts = new Map<number, number>();
  for (const m of mergedMarkers) {
    catCounts.set(m[1], (catCounts.get(m[1]) ?? 0) + 1);
  }

  const categoryMap = new Map<number, CategoryMeta>();
  const groups: GroupMeta[] = [];
  const allCategoryIds: number[] = [];

  for (const g of mergedGroups) {
    let groupTotal = 0;
    const cats: CategoryMeta[] = [];
    const groupColor = g.color.startsWith('#') ? g.color : `#${g.color}`;

    for (const c of g.categories) {
      const count = catCounts.get(c.id) ?? 0;
      groupTotal += count;
      const catColor = c.color.startsWith('#') ? c.color : `#${c.color}`;
      const meta: CategoryMeta = {
        ...c,
        color: catColor,
        groupId: g.id,
        groupRu: g.ru,
        groupEn: g.en,
        count,
      };
      cats.push(meta);
      categoryMap.set(c.id, meta);
      allCategoryIds.push(c.id);
    }

    groups.push({
      id: g.id,
      ru: g.ru,
      en: g.en,
      color: groupColor,
      totalCount: groupTotal,
      categories: cats,
    });
  }

  const points: MapPoint[] = [];
  const pointByUid = new Map<string, MapPoint>();

  // 1. Standard + extra merged markers
  for (const m of mergedMarkers) {
    const [id, catId, lat, lng, titleEn, titleRu, descEn, descRu, vehicleSlug] = m;
    const cat = categoryMap.get(catId);
    const linkedVeh =
      (vehicleSlug ? vehicleBySlug.get(vehicleSlug) : undefined) ??
      standoutByMarkerId.get(id);

    const imgPath = vehicleSlug
      ? `/gta6/vehicles/${vehicleSlug}.webp`
      : linkedVeh?.img || undefined;

    const { wx, wy } = latLngToRage(lat, lng);
    const zMatch = HEIGHT_Z_REGEX.exec(descEn);
    const wz = zMatch ? parseFloat(zMatch[1]) : undefined;

    const cleanDescRu = stripMarkdown(descRu || descEn || '');
    const cleanDescEn = stripMarkdown(descEn || descRu || '');
    const combinedText = `${titleRu} ${titleEn} ${cleanDescRu} ${cleanDescEn}`;

    const isMissable =
      catId === 29144 || Boolean(linkedVeh?.missable) || MISSABLE_REGEX.test(combinedText);
    const isNight = NIGHT_REGEX.test(combinedText);

    let cleanTitleRu = stripCategoryPrefix(titleRu || titleEn, cat?.ru);
    const cleanTitleEn = stripCategoryPrefix(titleEn || titleRu, cat?.en);
    let finalDescRu = cleanDescRu;

    if (catId === 10279) {
      const canon = canonicalizeRandomEventRu(cleanTitleRu, finalDescRu);
      cleanTitleRu = capitalizeTitle(canon.titleRu);
      finalDescRu = canon.descRu;
    } else if (catId === 10362) {
      const canon = canonicalizeEasterEggRu(cleanTitleRu, finalDescRu);
      cleanTitleRu = capitalizeTitle(canon.titleRu);
      finalDescRu = canon.descRu;
    }

    const uid = `m_${id}`;
    const pt: MapPoint = {
      uid,
      kind: 'marker',
      rawId: id,
      catId,
      groupId: cat?.groupId ?? 0,
      lat,
      lng,
      wx,
      wy,
      wz,
      titleRu: cleanTitleRu,
      titleEn: cleanTitleEn,
      descRu: finalDescRu,
      descEn: cleanDescEn,
      catRu: cat?.ru ?? 'Метка',
      catEn: cat?.en ?? 'Marker',
      color: cat?.color ?? '#4c8dff',
      rect: cat?.rect ?? null,
      img: resolveAssetPath(imgPath),
      code: linkedVeh?.code || undefined,
      vehicle: linkedVeh,
      isCore: !extraMarkerIds.has(id),
      isNight,
      isMissable,
      searchText: `${cleanTitleRu} ${cleanTitleEn} ${cat?.ru ?? ''} ${cat?.en ?? ''} ${linkedVeh?.proto ?? ''} ${linkedVeh?.code ?? ''} ${finalDescRu.slice(0, 160)}`.toLowerCase(),
    };

    points.push(pt);
    pointByUid.set(uid, pt);
  }

  // Unify titleEn, descRu & descEn across multi-spawn dynamic Random Events (10279)
  // and multi-spawn Easter Eggs (10362) so every point in the same group shares one title and best description.
  const groupByCatAndTitle = new Map<string, MapPoint[]>();
  for (const pt of points) {
    if (pt.kind !== 'marker' || (pt.catId !== 10279 && pt.catId !== 10362)) continue;
    const key = `${pt.catId}|${pt.titleRu.trim().replace(/\s+/g, ' ').toLowerCase()}`;
    if (!key) continue;
    let list = groupByCatAndTitle.get(key);
    if (!list) {
      list = [];
      groupByCatAndTitle.set(key, list);
    }
    list.push(pt);
  }

  const isStubDesc = (d: string) =>
    !d || d.length < 18 || /^Район:/i.test(d) || /^Случайная встреча:.*\(точка \d+\)\.?$/i.test(d);

  const isGenericEn = (t: string) => /^(?:Random Events|Easter Eggs) #/i.test(t);

  for (const groupPts of groupByCatAndTitle.values()) {
    if (groupPts.length < 2) continue;

    // Pick best Russian & English descriptions (prefer original isCore markers with full walkthroughs)
    const pickBest = (getter: (p: MapPoint) => string): string => {
      let bestCore = '';
      let bestAny = '';
      for (const p of groupPts) {
        const txt = getter(p).trim();
        if (!txt) continue;
        if (p.isCore && !isStubDesc(txt) && txt.length > bestCore.length) {
          bestCore = txt;
        }
        if (!isStubDesc(txt) && txt.length > bestAny.length) {
          bestAny = txt;
        }
      }
      if (bestCore) return bestCore;
      if (bestAny) return bestAny;
      for (const p of groupPts) {
        const txt = getter(p).trim();
        if (txt.length > bestAny.length) bestAny = txt;
      }
      return bestAny;
    };

    const canonicalDescRu = pickBest((p) => p.descRu);
    const canonicalDescEn = pickBest((p) => p.descEn);

    // Pick canonical EN title (prefer non-"Random Events #..." / "Easter Eggs #..." core title)
    let canonicalTitleEn = groupPts[0].titleEn;
    for (const p of groupPts) {
      if (p.isCore && p.titleEn && !isGenericEn(p.titleEn)) {
        canonicalTitleEn = p.titleEn;
        break;
      }
    }
    if (isGenericEn(canonicalTitleEn)) {
      const cleanEn = groupPts.find((p) => p.titleEn && !isGenericEn(p.titleEn));
      if (cleanEn) canonicalTitleEn = cleanEn.titleEn;
    }

    const canonicalTitleRu = capitalizeTitle(groupPts[0].titleRu);
    canonicalTitleEn = capitalizeTitle(canonicalTitleEn);
    for (const p of groupPts) {
      p.titleRu = canonicalTitleRu;
      p.titleEn = canonicalTitleEn;
      if (canonicalDescRu) p.descRu = canonicalDescRu;
      if (canonicalDescEn) p.descEn = canonicalDescEn;
      p.searchText = `${p.titleRu} ${p.titleEn} ${p.catRu} ${p.catEn} ${p.vehicle?.proto ?? ''} ${p.vehicle?.code ?? ''} ${p.descRu.slice(0, 160)}`.toLowerCase();
    }
  }

  // 2. Curated Top-45 Vehicles (v_*)
  for (const v of rawVeh.curated) {
    const uid = `v_${v.id}`;
    const { wx, wy } =
      typeof v.wx === 'number' && typeof v.wy === 'number'
        ? { wx: v.wx, wy: v.wy }
        : latLngToRage(v.lat, v.lng);

    const borderColor =
      v.kind === 'moto' || v.kind === 'bike'
        ? '#00f0ff'
        : v.tracker === 'yellow'
          ? '#ffb703'
          : v.tracker === 'red'
            ? '#ff2a6d'
            : '#38bdf8';

    const descRu = stripMarkdown(v.descRu || v.whereRu || '');
    const descEn = stripMarkdown(v.descEn || v.whereEn || '');
    const combined = `${v.nameRu} ${v.name} ${descRu} ${descEn}`;

    const pt: MapPoint = {
      uid,
      kind: 'curated',
      rawId: v.id,
      catId: SPECIAL_CAT_CURATED,
      groupId: SPECIAL_CAT_CURATED,
      lat: v.lat,
      lng: v.lng,
      wx,
      wy,
      titleRu: capitalizeTitle(v.nameRu || v.name),
      titleEn: capitalizeTitle(v.name || v.nameRu),
      descRu,
      descEn,
      whereRu: v.whereRu,
      whereEn: v.whereEn,
      catRu: v.collectionRu || 'Топ-45 Авто/Мото',
      catEn: v.collectionEn || 'Curated Vehicle',
      color: borderColor,
      rect: [672, 960, 96, 96],
      badgeLabel: v.pin ? `#${v.pin}` : 'TOP',
      img: resolveAssetPath(v.img),
      code: v.code || undefined,
      vehicle: v,
      isCore: true,
      isNight: NIGHT_REGEX.test(combined),
      isMissable: Boolean(v.missable) || MISSABLE_REGEX.test(combined),
      searchText: `${v.nameRu} ${v.name} ${v.proto ?? ''} ${v.protoRu ?? ''} ${v.vclass ?? ''} ${v.districtRu ?? ''} ${v.code ?? ''} ${v.collectionRu ?? ''} топ авто`.toLowerCase(),
    };

    points.push(pt);
    pointByUid.set(uid, pt);
  }

  // 3. Secret Garage Codes (c_*)
  for (const c of rawVeh.codes) {
    const uid = `c_${c.code}`;
    const { wx, wy } = latLngToRage(c.lat, c.lng);
    const slug = CODE_SLUG_MAP[c.code];
    const linkedVeh = vehicleByCode.get(c.code) ?? (slug ? vehicleBySlug.get(slug) : undefined);
    const imgPath = slug ? `/gta6/vehicles/${slug}.webp` : linkedVeh?.img;

    const pt: MapPoint = {
      uid,
      kind: 'code',
      rawId: c.code,
      catId: SPECIAL_CAT_CODES,
      groupId: SPECIAL_CAT_CODES,
      lat: c.lat,
      lng: c.lng,
      wx,
      wy,
      titleRu: capitalizeTitle(c.titleRu || c.titleEn),
      titleEn: capitalizeTitle(c.titleEn || c.titleRu),
      descRu: linkedVeh?.descRu ? stripMarkdown(linkedVeh.descRu) : c.whereRu,
      descEn: linkedVeh?.descEn ? stripMarkdown(linkedVeh.descEn) : c.whereEn,
      whereRu: c.whereRu,
      whereEn: c.whereEn,
      catRu: `Код гаража · ${c.code}`,
      catEn: `Garage Code · ${c.code}`,
      color: '#a855f7',
      rect: [384, 1452, 96, 96],
      badgeLabel: `#${c.pin}`,
      img: resolveAssetPath(imgPath),
      code: c.code,
      vehicle: linkedVeh,
      isCore: true,
      isNight: false,
      isMissable: Boolean(linkedVeh?.missable),
      searchText: `${c.titleRu} ${c.titleEn} ${c.code} ${c.whereRu} ${c.whereEn} код гаража сейф`.toLowerCase(),
    };

    points.push(pt);
    pointByUid.set(uid, pt);
  }

  const markerUidBySlug = new Map<string, string>();
  for (const m of rawMap.markers) {
    if (m[8] && !markerUidBySlug.has(m[8])) {
      markerUidBySlug.set(m[8], `m_${m[0]}`);
    }
  }

  const catalogVehicles: CatalogVehicleEntry[] = [];
  for (const v of rawVeh.curated) {
    catalogVehicles.push({
      pointUid: `v_${v.id}`,
      vehicle: v,
      imgUrl: resolveAssetPath(v.img),
      isCurated: true,
    });
  }
  for (const v of rawVeh.standouts) {
    let pointUid = v.mapMarkerId ? `m_${v.mapMarkerId}` : '';
    if (!pointUid || !pointByUid.has(pointUid)) {
      const slugMatch = v.slug ? markerUidBySlug.get(v.slug) : undefined;
      pointUid = slugMatch || `v_${v.id}`;
    }
    // If fallback pointUid isn't in pointByUid, create a virtual point reference
    if (!pointByUid.has(pointUid)) {
      const { wx, wy } =
        typeof v.wx === 'number' && typeof v.wy === 'number'
          ? { wx: v.wx, wy: v.wy }
          : latLngToRage(v.lat, v.lng);
      const virtualPt: MapPoint = {
        uid: pointUid,
        kind: 'curated',
        rawId: v.id,
        catId: SPECIAL_CAT_CURATED,
        groupId: SPECIAL_CAT_CURATED,
        lat: v.lat,
        lng: v.lng,
        wx,
        wy,
        titleRu: v.nameRu || v.name,
        titleEn: v.name || v.nameRu,
        descRu: stripMarkdown(v.descRu || v.whereRu || ''),
        descEn: stripMarkdown(v.descEn || v.whereEn || ''),
        whereRu: v.whereRu,
        whereEn: v.whereEn,
        catRu: v.collectionRu || 'Примечательный транспорт',
        catEn: v.collectionEn || 'Standout Vehicle',
        color: '#ffd43b',
        rect: [672, 960, 96, 96],
        badgeLabel: v.pin ? `#${v.pin}` : 'AUTO',
        img: resolveAssetPath(v.img),
        code: v.code || undefined,
        vehicle: v,
        isCore: true,
        isNight: false,
        isMissable: Boolean(v.missable),
        searchText: `${v.nameRu} ${v.name} ${v.proto ?? ''} ${v.vclass ?? ''} ${v.code ?? ''}`.toLowerCase(),
      };
      pointByUid.set(pointUid, virtualPt);
    }

    catalogVehicles.push({
      pointUid,
      vehicle: v,
      imgUrl: resolveAssetPath(v.img || (v.slug ? `/gta6/vehicles/${v.slug}.webp` : undefined)),
      isCurated: false,
    });
  }

  const garageCodes: GarageCodeEntry[] = rawVeh.codes.map((c) => {
    const slug = CODE_SLUG_MAP[c.code];
    const linkedVeh = vehicleByCode.get(c.code) ?? (slug ? vehicleBySlug.get(slug) : undefined);
    const imgPath = slug ? `/gta6/vehicles/${slug}.webp` : linkedVeh?.img;
    return {
      pointUid: `c_${c.code}`,
      raw: c,
      imgUrl: resolveAssetPath(imgPath),
    };
  });

  return {
    version: rawMap.version,
    atlasWidth: rawMap.atlas.w,
    atlasHeight: rawMap.atlas.h,
    groups,
    categoryMap,
    regions: rawMap.regions,
    points,
    pointByUid,
    catalogVehicles,
    garageCodes,
    curatedCount: rawVeh.curated.length,
    codesCount: rawVeh.codes.length,
    allCategoryIds,
  };
}

export function customPinToMapPoint(pin: CustomPin): MapPoint {
  const { wx, wy } = latLngToRage(pin.lat, pin.lng);
  return {
    uid: `u_${pin.id}`,
    kind: 'custom',
    rawId: pin.id,
    catId: SPECIAL_CAT_CUSTOM,
    groupId: SPECIAL_CAT_CUSTOM,
    lat: pin.lat,
    lng: pin.lng,
    wx,
    wy,
    titleRu: capitalizeTitle(pin.title),
    titleEn: capitalizeTitle(pin.title),
    descRu: pin.note || 'Личная заметка на карте',
    descEn: pin.note || 'Personal map pin',
    catRu: 'Моя метка',
    catEn: 'My Pin',
    color: pin.color || '#10b981',
    rect: null,
    badgeLabel: '★',
    isCore: false,
    isNight: false,
    isMissable: false,
    searchText: `${pin.title} ${pin.note} моя метка личная`.toLowerCase(),
  };
}
