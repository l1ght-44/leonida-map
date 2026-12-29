export const isLocalProxy =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.startsWith('192.168.') ||
      window.location.hostname.startsWith('10.')));

const DATA_ORIGIN =
  isLocalProxy && typeof window !== 'undefined'
    ? `${window.location.origin}/cdn-data`
    : 'https://6i6.lol';

const TILES_BASE =
  isLocalProxy && typeof window !== 'undefined'
    ? `${window.location.origin}/cdn-tiles`
    : 'https://map-tiles.b-cdn.net/assets/gtavi';

export const ASSETS = {
  mapDataJson: `${DATA_ORIGIN}/gta6/map-data.json`,
  vehiclesJson: `${DATA_ORIGIN}/gta6/vehicles-catalog.json`,
  extraMarkersJson: './extra-markers.json',
  atlasWebp: `${DATA_ORIGIN}/gta6/atlas.webp`,
  baseNightWebp: `${DATA_ORIGIN}/gta6/base-night.webp`,
  baseDayWebp: `${DATA_ORIGIN}/gta6/base-day.webp`,
  compareGtaVWebp: `${DATA_ORIGIN}/gta6/compare-gtav.webp`,
  compareGtaIVWebp: `${DATA_ORIGIN}/gta6/compare-gtaiv.webp`,
  pmtilesNight: `${TILES_BASE}/night_v4.pmtiles`,
  pmtilesDay: `${TILES_BASE}/day_v4.pmtiles`,
};

export function resolveAssetPath(relPath?: string | null): string | undefined {
  if (!relPath) return undefined;
  if (relPath.startsWith('http://') || relPath.startsWith('https://')) {
    return isLocalProxy ? relPath.replace('https://6i6.lol', DATA_ORIGIN) : relPath;
  }
  const clean = relPath.startsWith('/') ? relPath : `/${relPath}`;
  return `${DATA_ORIGIN}${clean}`;
}
