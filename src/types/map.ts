export type Lang = 'ru' | 'en';
export type MapTheme = 'noir' | 'night' | 'day';

export interface RawCategory {
  id: number;
  en: string;
  ru: string;
  color: string;
  rect: [number, number, number, number];
}

export interface RawGroup {
  id: number;
  en: string;
  ru: string;
  color: string;
  categories: RawCategory[];
}

export interface RawRegion {
  en: string;
  ru: string;
  lat: number;
  lng: number;
  tier: 1 | 2;
}

export type RawMarkerTuple = [
  number, // 0: id
  number, // 1: catId
  number, // 2: lat
  number, // 3: lng
  string, // 4: titleEn
  string, // 5: titleRu
  string, // 6: descEn
  string, // 7: descRu
  string, // 8: vehicleSlug
];

export interface RawMapData {
  version: string;
  atlas: { url: string; w: number; h: number };
  groups: RawGroup[];
  regions: RawRegion[];
  markers: RawMarkerTuple[];
}

export interface ExtraMarkersData {
  version: string;
  newGroups: RawGroup[];
  appendCategories: { groupId: number; category: RawCategory }[];
  markers: RawMarkerTuple[];
}

export interface RawVehicle {
  id: string;
  pin?: string;
  mapMarkerId?: number;
  name: string;
  nameRu: string;
  slug: string;
  img: string;
  section: string;
  kind: string;
  collectionEn?: string;
  collectionRu?: string;
  vclass?: string;
  proto?: string;
  protoRu?: string;
  speed?: number;
  accel?: number;
  hand?: number;
  offroad?: number;
  tracker?: string;
  trackerEn?: string;
  trackerRu?: string;
  reg?: string;
  sell?: string;
  whereEn?: string;
  whereRu?: string;
  descEn?: string;
  descRu?: string;
  code?: string;
  missable?: boolean;
  lat: number;
  lng: number;
  wx?: number;
  wy?: number;
  districtRu?: string;
  curated?: boolean;
}

export interface RawGarageCode {
  code: string;
  lat: number;
  lng: number;
  pin: string;
  titleEn: string;
  titleRu: string;
  tracker?: string;
  whereEn: string;
  whereRu: string;
}

export interface RawVehiclesCatalog {
  curated: RawVehicle[];
  standouts: RawVehicle[];
  codes: RawGarageCode[];
}

export type PointKind = 'marker' | 'curated' | 'code' | 'custom';

export interface MapPoint {
  uid: string;
  kind: PointKind;
  rawId: number | string;
  catId: number;
  groupId: number;
  lat: number;
  lng: number;
  wx: number;
  wy: number;
  wz?: number;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
  whereRu?: string;
  whereEn?: string;
  catRu: string;
  catEn: string;
  color: string;
  rect: [number, number, number, number] | null;
  badgeLabel?: string;
  img?: string;
  code?: string;
  vehicle?: RawVehicle;
  isCore?: boolean;
  isNight: boolean;
  isMissable: boolean;
  searchText: string;
}

export interface CustomPin {
  id: string;
  lat: number;
  lng: number;
  title: string;
  note: string;
  color: string;
  createdAt: number;
}

export interface CategoryMeta extends RawCategory {
  groupId: number;
  groupRu: string;
  groupEn: string;
  count: number;
}

export interface GroupMeta {
  id: number;
  ru: string;
  en: string;
  color: string;
  totalCount: number;
  categories: CategoryMeta[];
}

export interface CatalogVehicleEntry {
  pointUid: string;
  vehicle: RawVehicle;
  imgUrl?: string;
  isCurated: boolean;
}

export interface GarageCodeEntry {
  pointUid: string;
  raw: RawGarageCode;
  imgUrl?: string;
}

export interface NormalizedDataset {
  version: string;
  atlasWidth: number;
  atlasHeight: number;
  groups: GroupMeta[];
  categoryMap: Map<number, CategoryMeta>;
  regions: RawRegion[];
  points: MapPoint[];
  pointByUid: Map<string, MapPoint>;
  catalogVehicles: CatalogVehicleEntry[];
  garageCodes: GarageCodeEntry[];
  curatedCount: number;
  codesCount: number;
  allCategoryIds: number[];
}

export interface FilterState {
  enabledCats: Set<number>;
  showCurated: boolean;
  showCodes: boolean;
  showCustom: boolean;
  hideCollected: boolean;
  onlyNight: boolean;
  onlyMissable: boolean;
  hideAllTemp: boolean;
  clustering: boolean;
  showRegions: boolean;
  activePresets: Set<string>;
}

export interface ScaleOverlayState {
  gtaV: boolean;
  gtaIV: boolean;
  opacity: number;
  gtaVCenter: [number, number];
  gtaIVCenter: [number, number];
}
