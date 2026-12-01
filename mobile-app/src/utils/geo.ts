// Geo helpers for the transporteur's delivery route.
// Distances are straight-line (haversine) — good enough to rank and sequence nearby stops.

export type LatLng = { lat: number; lng: number };

const R_KM = 6371; // Earth radius in km
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance between two points, in kilometres. */
export const haversineKm = (a: LatLng, b: LatLng): number => {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.sqrt(h));
};

/** Human-friendly distance: metres under 1 km, one decimal under 10 km, else rounded. */
export const formatKm = (km: number): string => {
  if (km < 1)  return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
};

/**
 * Greedy nearest-neighbour route ordering (a classic TSP heuristic).
 * Starting from `start`, repeatedly hop to the closest unvisited point.
 * Returns the visiting order (indices into `points`) and the total path length.
 */
export const optimizeRoute = (
  start: LatLng,
  points: LatLng[],
): { order: number[]; totalKm: number } => {
  const n = points.length;
  const visited = new Array(n).fill(false);
  const order: number[] = [];
  let current = start;
  let totalKm = 0;

  for (let step = 0; step < n; step++) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      if (visited[i]) continue;
      const d = haversineKm(current, points[i]);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best === -1) break;
    visited[best] = true;
    order.push(best);
    totalKm += bestD;
    current = points[best];
  }

  return { order, totalKm };
};
