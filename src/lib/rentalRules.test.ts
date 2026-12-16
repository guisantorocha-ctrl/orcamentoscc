import { describe, expect, it } from 'vitest';
import { rentalEnd, overdueDays, lateCharge, remainingQuantity } from './rentalRules';
describe('prazos e devoluções', () => {
  it.each([['daily','2026-12-06'],['weekly','2026-12-12'],['biweekly','2026-12-20'],['monthly','2027-01-04']] as const)('preenche vencimento %s', (period,end) => expect(rentalEnd('2026-12-05',period)).toBe(end));
  it('não cobra atraso na data prevista', () => expect(overdueDays('2026-12-05','2026-12-05')).toBe(0));
  it('conta dois dias de atraso', () => expect(overdueDays('2026-12-05','2026-12-07')).toBe(2));
  it('cobra só unidades devolvidas com diária líquida congelada', () => expect(lateCharge({equipment_snapshot:{prices:{daily:50}},unit_price:500,period:'monthly',discount_percent:10},2,3)).toBe(270));
  it('não cobra venda', () => expect(lateCharge({unit_price:100,period:'venda'},2,3)).toBe(0));
  it('arredonda meio centavo como a cobrança', () => expect(lateCharge({equipment_snapshot:{prices:{daily:0.15}},unit_price:1,period:'daily',discount_percent:90},1,1)).toBe(0.02));
  it('abate devoluções anteriores', () => expect(remainingQuantity(5,2)).toBe(3));
});
