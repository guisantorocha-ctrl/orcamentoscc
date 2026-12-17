import { describe, expect, it } from 'vitest';
import { timedOverdueDays, brazilTime, brazilToday, rentalTimingText, type RentalTiming } from './rentalTiming';
import { lateCharge } from './rentalRules';
const timing: RentalTiming = { mode: 'emission', reference_time: '16:00', tolerance_minutes: 60, issued_at: '2026-12-01T19:00:00Z', timezone: 'America/Sao_Paulo' };
const contract = { end_date: '2026-12-15', rental_timing: timing };
describe('tolerância congelada na emissão', () => {
  it.each([['2026-12-15', '16:59', 0], ['2026-12-15', '17:00', 0], ['2026-12-15', '17:01', 1], ['2026-12-16', '17:00', 1], ['2026-12-16', '17:01', 2]])('calcula %s %s', (day, hour, expected) => expect(timedOverdueDays(contract, day, hour)).toBe(expected));
  it('preserva contrato antigo por data', () => expect(timedOverdueDays({ end_date: '2026-12-15' }, '2026-12-16', '00:01')).toBe(1));
  it('aplica zero de tolerância', () => expect(timedOverdueDays({ ...contract, rental_timing: { ...timing, tolerance_minutes: 0 } }, '2026-12-15', '16:01')).toBe(1));
  it('atravessa meia-noite dentro da tolerância', () => expect(timedOverdueDays({ ...contract, rental_timing: { ...timing, reference_time: '23:30' } }, '2026-12-16', '00:30')).toBe(0));
  it('usa nova data de renovação mantendo horário e tolerância', () => expect(timedOverdueDays({ ...contract, end_date: '2027-01-14' }, '2027-01-14', '17:00')).toBe(0));
  it('usa horário de Brasília independentemente do dispositivo', () => expect(brazilTime(new Date('2026-12-15T19:00:00Z'))).toBe('16:00'));
  it('cobra somente unidades devolvidas com preço congelado', () => expect(lateCharge({ unit_price: 500, period: 'monthly', discount_percent: 10, equipment_snapshot: { prices: { daily: 50 } } }, 2, timedOverdueDays(contract, '2026-12-15', '17:01'))).toBe(90));
  it('usa preço diário proporcional quando não há diária salva', () => expect(lateCharge({ unit_price: 300, period: 'monthly', discount_percent: 10 }, 2, timedOverdueDays(contract, '2026-12-15', '17:01'))).toBe(18));
  it('mantém data de Brasília antes da meia-noite local', () => expect(brazilToday(new Date('2026-12-16T02:30:00Z'))).toBe('2026-12-15'));
  it('não inventa condições para cópia anterior', () => expect(rentalTimingText(null)).toBeNull());
});
