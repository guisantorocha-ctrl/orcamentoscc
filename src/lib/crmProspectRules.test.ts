import { expect, it } from 'vitest';
import { searchSegments, searchPageSize, deduplicatePlaces, balanceSegments } from '../../supabase/functions/_shared/prospect-rules';
it('inclui todos os seis segmentos na prospecção geral', () => {
  expect(searchSegments('all')).toEqual(['construtora', 'condominio', 'imobiliaria', 'industria', 'prefeitura', 'outro']);
  expect(searchSegments('industria')).toEqual(['industria']);
});
it('representa todos os segmentos antes de preencher vagas extras', () => {
  const groups = searchSegments('all').map(segment => Array.from({ length: 4 }, (_, i) => ({ id: `${segment}-${i}`, segment })));
  const results = deduplicatePlaces(balanceSegments(groups));
  expect(results).toHaveLength(20);
  expect(new Set(results.map(p => p.segment)).size).toBe(6);
  expect(results.slice(0, 6).map(p => p.segment)).toEqual(searchSegments('all'));
});
it('limita resultados e remove empresas repetidas entre segmentos', () => {
  expect(searchPageSize('all')).toBe(4);
  expect(searchPageSize('construtora')).toBe(20);
  expect(deduplicatePlaces([{ id: 'a' }, { id: 'a' }, { id: 'b' }])).toEqual([{ id: 'a' }, { id: 'b' }]);
  expect(deduplicatePlaces(Array.from({ length: 24 }, (_, i) => ({ id: String(i) })))).toHaveLength(20);
});