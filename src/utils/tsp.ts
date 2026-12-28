import { MapPoint } from '../types/map';
import { distanceMeters } from './coords';

export interface TspRouteResult {
  ordered: MapPoint[];
  totalMeters: number;
}

/**
 * Nearest-Neighbor + 2-Opt local search TSP solver.
 * Completely unlocked for personal use (no 15-stop paywall limit).
 */
export function buildOptimalRoute(
  candidates: MapPoint[],
  startLat: number,
  startLng: number,
  maxStops: number,
): TspRouteResult {
  if (candidates.length === 0) {
    return { ordered: [], totalMeters: 0 };
  }

  // Pick up to maxStops closest candidates around current map center / start point if pool is huge
  let pool = candidates;
  if (pool.length > maxStops) {
    pool = [...candidates]
      .sort(
        (a, b) =>
          distanceMeters(startLat, startLng, a.lat, a.lng) -
          distanceMeters(startLat, startLng, b.lat, b.lng),
      )
      .slice(0, maxStops);
  }

  const n = pool.length;
  const used = new Uint8Array(n);
  const routeIdx: number[] = [];

  // Start at point closest to (startLat, startLng)
  let currentIdx = 0;
  let bestStartDist = Infinity;
  for (let i = 0; i < n; i++) {
    const d = distanceMeters(startLat, startLng, pool[i].lat, pool[i].lng);
    if (d < bestStartDist) {
      bestStartDist = d;
      currentIdx = i;
    }
  }

  used[currentIdx] = 1;
  routeIdx.push(currentIdx);

  for (let step = 1; step < n; step++) {
    const cur = pool[currentIdx];
    let nextIdx = -1;
    let bestD = Infinity;
    for (let j = 0; j < n; j++) {
      if (used[j]) continue;
      const d = distanceMeters(cur.lat, cur.lng, pool[j].lat, pool[j].lng);
      if (d < bestD) {
        bestD = d;
        nextIdx = j;
      }
    }
    if (nextIdx === -1) break;
    used[nextIdx] = 1;
    routeIdx.push(nextIdx);
    currentIdx = nextIdx;
  }

  // 2-Opt refinement (fast bounded passes for snappy UI even at 300-500 stops)
  if (routeIdx.length >= 4 && routeIdx.length <= 450) {
    const dist = (i: number, j: number) =>
      distanceMeters(pool[routeIdx[i]].lat, pool[routeIdx[i]].lng, pool[routeIdx[j]].lat, pool[routeIdx[j]].lng);

    let improved = true;
    let passes = 0;
    const maxPasses = routeIdx.length > 200 ? 12 : 30;

    while (improved && passes < maxPasses) {
      improved = false;
      passes++;
      for (let i = 0; i < routeIdx.length - 2; i++) {
        for (let k = i + 2; k < routeIdx.length - 1; k++) {
          const dBefore = dist(i, i + 1) + dist(k, k + 1);
          const dAfter = dist(i, k) + dist(i + 1, k + 1);
          if (dAfter + 0.5 < dBefore) {
            // Reverse segment [i+1 .. k]
            let l = i + 1;
            let r = k;
            while (l < r) {
              const tmp = routeIdx[l];
              routeIdx[l] = routeIdx[r];
              routeIdx[r] = tmp;
              l++;
              r--;
            }
            improved = true;
          }
        }
      }
    }
  }

  const ordered = routeIdx.map((idx) => pool[idx]);
  let totalMeters = 0;
  for (let i = 1; i < ordered.length; i++) {
    totalMeters += distanceMeters(
      ordered[i - 1].lat,
      ordered[i - 1].lng,
      ordered[i].lat,
      ordered[i].lng,
    );
  }

  return { ordered, totalMeters };
}
