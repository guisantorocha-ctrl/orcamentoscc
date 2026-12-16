export interface RentalTiming {
  mode: 'emission';
  issued_at: string;
  reference_time: string;
  tolerance_minutes: number;
  timezone: 'America/Sao_Paulo';
}
export function isRentalTiming(value: unknown): value is RentalTiming {
  const t = value as RentalTiming;
  return !!t && t.mode === 'emission' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.reference_time) &&
    Number.isInteger(t.tolerance_minutes) && t.tolerance_minutes >= 0 && t.timezone === 'America/Sao_Paulo';
}
export function rentalTimingText(value: unknown): string | null {
  if (!isRentalTiming(value)) return null;
  return `Devolução prevista no último dia do período às ${value.reference_time} (horário de Brasília), usando o horário de emissão do contrato como referência. Tolerância: ${value.tolerance_minutes} minuto(s). Após a tolerância, cada período de 24 horas iniciado conta como uma diária excedente.`;
}
