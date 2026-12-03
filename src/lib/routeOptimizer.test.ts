import { describe, it, expect } from 'vitest';
import { optimizeRoute, routeDistanceKm, mapsLegs } from './routeOptimizer';

const origin = { lat: 0, lng: 0 };
const s = (id: string, lng: number) => ({ id, lat: 0, lng });

describe('optimizeRoute', () => {
  it('visits stops in order of proximity along a line', () => {
    const r = optimizeRoute(origin, [s('c', 3), s('a', 1), s('d', 4), s('b', 2)]);
    expect(r.map(x => x.id)).toEqual(['a', 'b', 'c', 'd']);
  });
  it('never makes the route longer than the given order', () => {
    const stops = [s('a', 5), s('b', -2), s('c', 3), s('d', -4), s('e', 1)];
    expect(routeDistanceKm(origin, optimizeRoute(origin, stops))).toBeLessThanOrEqual(routeDistanceKm(origin, stops));
  });
  it('splits long routes into Maps legs of up to 10 stops', () => {
    const stops = Array.from({ length: 12 }, (_, i) => s(String(i), i + 1));
    expect(mapsLegs(origin, stops)).toHaveLength(2);
  });
});
