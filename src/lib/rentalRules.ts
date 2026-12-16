import Decimal from 'decimal.js';
import type { PricePeriodKey } from '@/types/equipment';
import { addDays, format, parseISO, differenceInCalendarDays } from 'date-fns';

export const PERIOD_DAYS: Record<PricePeriodKey, number> = { daily: 1, weekly: 7, biweekly: 15, monthly: 30 };
export const localToday = () => format(new Date(), 'yyyy-MM-dd');
export function rentalEnd(start: string, period: PricePeriodKey): string {
  return start ? format(addDays(parseISO(start), PERIOD_DAYS[period]), 'yyyy-MM-dd') : '';
}
export function overdueDays(end: string | null, returned: string): number {
  return end && returned ? Math.max(0, differenceInCalendarDays(parseISO(returned), parseISO(end))) : 0;
}
export function lateCharge(item: { equipment_snapshot?: { prices?: { daily?: number | null } }; unit_price: number; period: string | null; discount_percent?: number }, qty: number, days: number): number {
  if (item.period === 'venda' || qty <= 0 || days <= 0) return 0;
  const daily = item.equipment_snapshot?.prices?.daily;
  const rate = daily != null ? new Decimal(daily) : new Decimal(item.unit_price).div(PERIOD_DAYS[item.period as PricePeriodKey] || 30);
  return rate.times(qty).times(days).times(Decimal.max(0, new Decimal(1).minus(new Decimal(item.discount_percent || 0).div(100)))).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}
export function remainingQuantity(qty: number, returned: number): number { return Math.max(0, Number(qty) - Number(returned)); }
