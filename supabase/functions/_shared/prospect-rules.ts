export const SEGMENTS = ['construtora', 'condominio', 'imobiliaria', 'industria', 'prefeitura', 'outro'] as const;
export type ProspectSegment = typeof SEGMENTS[number];
export function searchSegments(segment: ProspectSegment | 'all'): ProspectSegment[] {
  return segment === 'all' ? [...SEGMENTS] : [segment];
}
export function searchPageSize(segment: ProspectSegment | 'all') {
  return segment === 'all' ? 4 : 20;
}
export function deduplicatePlaces<T extends { id: string }>(places: T[]): T[] {
  const seen = new Set<string>();
  return places.filter(p => {
    if (seen.has(p.id)) return false;
    seen.add(p.id); return true;
  }).slice(0, 20);
}
export function balanceSegments<T>(groups: T[][]): T[] {
  return Array.from({ length: Math.max(0, ...groups.map(g => g.length)) }, (_, i) => groups.flatMap(g => i < g.length ? [g[i]] : [])).flat();
}