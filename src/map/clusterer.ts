import { MapPoint } from '../types/map';

export interface ClusterNode {
  isCluster: true;
  id: string;
  lat: number;
  lng: number;
  count: number;
  collectedCount: number;
  colors: string[];
  points: MapPoint[];
}

export interface SinglePinNode {
  isCluster: false;
  point: MapPoint;
}

export type RenderNode = ClusterNode | SinglePinNode;

/**
 * Fast deterministic grid clusterer in L.CRS.Simple world space.
 * At zoom z, 1 world unit == 2^z CSS pixels.
 * Avoids WGS84 projection limits (lat in [-256, 0]) and finishes < 2ms for 6,131 markers.
 */
export function clusterMapPoints(
  points: MapPoint[],
  zoom: number,
  enabled: boolean,
  isMobile: boolean,
  collected: Set<string>,
  selectedUid: string | null,
): RenderNode[] {
  // Do not cluster at high zoom (Z15-Z16 => z >= 7), when disabled, or when very few pins are active
  if (!enabled || zoom >= 7 || points.length <= 45) {
    return points.map((point) => ({ isCluster: false, point }));
  }

  // Pixel cell size tuned for mobile thumb clarity vs desktop density
  const cellPx = isMobile
    ? zoom <= 3
      ? 54
      : zoom <= 4
        ? 48
        : zoom <= 5
          ? 42
          : 34
    : zoom <= 3
      ? 44
      : zoom <= 4
        ? 38
        : zoom <= 5
          ? 32
          : 26;

  const scale = Math.pow(2, zoom);
  const cellWorld = cellPx / scale;

  const buckets = new Map<string, MapPoint[]>();
  const passthrough: RenderNode[] = [];

  for (const p of points) {
    // Keep currently selected point and curated/garage-code pins crisp if count is small,
    // or always keep the selected pin unclustered so user never loses sight of it!
    if (p.uid === selectedUid) {
      passthrough.push({ isCluster: false, point: p });
      continue;
    }

    const gx = Math.floor(p.lng / cellWorld);
    const gy = Math.floor(-p.lat / cellWorld);
    const key = `${gx}:${gy}`;
    let arr = buckets.get(key);
    if (!arr) {
      arr = [];
      buckets.set(key, arr);
    }
    arr.push(p);
  }

  const out: RenderNode[] = [];

  for (const [key, arr] of buckets) {
    if (arr.length === 1) {
      out.push({ isCluster: false, point: arr[0] });
    } else if (arr.length === 2 && zoom >= 6) {
      // At Z14 let pairs show individually
      out.push({ isCluster: false, point: arr[0] });
      out.push({ isCluster: false, point: arr[1] });
    } else {
      let sumLat = 0;
      let sumLng = 0;
      let collectedCount = 0;
      const colorCounts = new Map<string, number>();

      for (const item of arr) {
        sumLat += item.lat;
        sumLng += item.lng;
        if (collected.has(item.uid)) collectedCount++;
        colorCounts.set(item.color, (colorCounts.get(item.color) ?? 0) + 1);
      }

      const topColors = Array.from(colorCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([c]) => c);

      out.push({
        isCluster: true,
        id: `cl_${zoom}_${key}`,
        lat: sumLat / arr.length,
        lng: sumLng / arr.length,
        count: arr.length,
        collectedCount,
        colors: topColors,
        points: arr,
      });
    }
  }

  for (const s of passthrough) {
    out.push(s);
  }

  return out;
}
