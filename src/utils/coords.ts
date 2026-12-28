/**
 * Coordinate conversions between Leaflet CRS.Simple [lat, lng]
 * and GTA 6 in-game RAGE meters (wx, wy).
 *
 * Map span: lat in [-256, 0], lng in [0, 256] => 24,576 x 24,576 meters (96 m / unit).
 */
export function latLngToRage(lat: number, lng: number): { wx: number; wy: number } {
  return {
    wx: Math.round((96 * lng - 15872) * 10) / 10,
    wy: Math.round((96 * lat + 13312) * 10) / 10,
  };
}

export function rageToLatLng(wx: number, wy: number): { lat: number; lng: number } {
  return {
    lng: (wx + 15872) / 96,
    lat: (wy - 13312) / 96,
  };
}

export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const dx = (bLng - aLng) * 96;
  const dy = (bLat - aLat) * 96;
  return Math.hypot(dx, dy);
}

export function formatDistance(meters: number, lang: 'ru' | 'en'): string {
  if (meters < 1000) {
    return `${Math.round(meters)} ${lang === 'ru' ? 'м' : 'm'}`;
  }
  return `${(meters / 1000).toFixed(2)} ${lang === 'ru' ? 'км' : 'km'}`;
}

export const MAP_CONSTANTS = {
  MIN_ZOOM: 2, // UI Z10
  MAX_ZOOM: 8, // UI Z16
  UI_ZOOM_OFFSET: 8,
  INITIAL_CENTER: [-132, 160] as [number, number],
  INITIAL_ZOOM: 4, // UI Z12
  BASE_BOUNDS: [
    [-256, 0],
    [0, 256],
  ] as [[number, number], [number, number]],
  MAX_BOUNDS: [
    [-272, -16],
    [16, 272],
  ] as [[number, number], [number, number]],
  GTAV_SIZE: { w: 79.941, h: 117.711 },
  GTAIV_SIZE: { w: 54.72, h: 35.341 },
};
