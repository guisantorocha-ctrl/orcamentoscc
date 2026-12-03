export interface Point { lat: number; lng: number }
export interface Stop extends Point { id: string }

/** Great-circle distance in km. */
export function distanceKm(a: Point, b: Point): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function routeDistanceKm(origin: Point | null, stops: Point[]): number {
  let total = 0, prev: Point | null = origin;
  for (const s of stops) { if (prev) total += distanceKm(prev, s); prev = s; }
  return total;
}

/** Nearest-neighbour start, improved with 2-opt. Open route (no return to origin). */
export function optimizeRoute<T extends Stop>(origin: Point | null, stops: T[]): T[] {
  if (stops.length < 3 && !origin) return [...stops];
  const left = [...stops];
  const route: T[] = [];
  let cur: Point | null = origin;
  while (left.length) {
    let best = 0;
    if (cur) {
      let bestD = Infinity;
      left.forEach((s, i) => { const d = distanceKm(cur!, s); if (d < bestD) { bestD = d; best = i; } });
    }
    const [next] = left.splice(best, 1);
    route.push(next); cur = next;
  }
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < route.length - 1; i++) {
      for (let k = i + 1; k < route.length; k++) {
        const cand = [...route.slice(0, i), ...route.slice(i, k + 1).reverse(), ...route.slice(k + 1)];
        if (routeDistanceKm(origin, cand) + 1e-9 < routeDistanceKm(origin, route)) { route.splice(0, route.length, ...cand); improved = true; }
      }
    }
  }
  return route;
}

/** Google Maps directions link; Maps accepts up to 9 waypoints in a URL, so longer routes split into legs. */
export function mapsLegs(origin: Point | null, stops: Point[], perLeg = 9): string[] {
  const fmt = (p: Point) => `${p.lat},${p.lng}`;
  const legs: string[] = [];
  let start = origin;
  for (let i = 0; i < stops.length; i += perLeg + 1) {
    const chunk = stops.slice(i, i + perLeg + 1);
    const dest = chunk[chunk.length - 1];
    const way = chunk.slice(0, -1);
    const p = new URLSearchParams({ api: '1', destination: fmt(dest), travelmode: 'driving' });
    if (start) p.set('origin', fmt(start));
    if (way.length) p.set('waypoints', way.map(fmt).join('|'));
    legs.push(`https://www.google.com/maps/dir/?${p.toString()}`);
    start = dest;
  }
  return legs;
}
