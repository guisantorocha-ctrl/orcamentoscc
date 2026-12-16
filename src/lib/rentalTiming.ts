import { overdueDays } from './rentalRules';
import { isRentalTiming, type RentalTiming } from '../../supabase/functions/_shared/rentalTiming';
export { isRentalTiming, rentalTimingText, type RentalTiming } from '../../supabase/functions/_shared/rentalTiming';
export function brazilTime(now = new Date()): string {
  return now.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}
export function timedOverdueDays(contract: { end_date: string | null; rental_timing?: RentalTiming | null }, date: string, time: string): number {
  if (!contract.rental_timing) return overdueDays(contract.end_date, date);
  if (!isRentalTiming(contract.rental_timing)) throw new Error('As condições de horário do contrato são inválidas. Recarregue o contrato.');
  if (!contract.end_date || !date || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return 0;
  // Civil Brasília dates: use UTC only as a neutral arithmetic axis, independent of the device timezone.
  const deadline = Date.parse(`${contract.end_date}T${contract.rental_timing.reference_time}:00Z`) + contract.rental_timing.tolerance_minutes * 60000;
  const returned = Date.parse(`${date}T${time}:00Z`);
  return Math.max(0, Math.ceil((returned - deadline) / 86400000));
}
