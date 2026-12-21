import Decimal from 'decimal.js';
import { distanceKm, type Point } from './routeOptimizer';
import { CONTRACT_TERM_VARIABLES, normalizeContractTermsConfiguration } from '../../supabase/functions/_shared/contractTerms';
import type { ContractTermsConfiguration } from '../../supabase/functions/_shared/contractTerms';

export type { ContractTermsConfiguration } from '../../supabase/functions/_shared/contractTerms';

export interface CompanyProfile {
  legalName?: string;
  cnpj?: string;
  stateRegistration?: string;
  email?: string;
  phone?: string;
  zip?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  depotLat?: string;
  depotLng?: string;
}

export interface PaymentPreferences {
  pixType?: '' | 'cnpj' | 'cpf' | 'email' | 'phone' | 'random';
  pixKey?: string;
  pixName?: string;
  pixCity?: string;
  bank?: string;
  agency?: string;
  account?: string;
  accountType?: string;
  holder?: string;
  holderDocument?: string;
}

export function validateCompanyProfile(profile: CompanyProfile): string | null {
  if (profile.cnpj && profile.cnpj.replace(/\D/g, '').length !== 14) return 'Informe um CNPJ com 14 dígitos.';
  if (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) return 'Informe um e-mail válido.';
  if (profile.state && !/^[A-Z]{2}$/.test(profile.state)) return 'Informe a UF com duas letras.';
  const lat = profile.depotLat?.trim() || '';
  const lng = profile.depotLng?.trim() || '';
  if (Boolean(lat) !== Boolean(lng)) return 'Preencha a latitude e a longitude do depósito juntas.';
  if (lat && (!Number.isFinite(Number(lat)) || Math.abs(Number(lat)) > 90 || !Number.isFinite(Number(lng)) || Math.abs(Number(lng)) > 180)) return 'As coordenadas do depósito são inválidas.';
  return null;
}

export function validatePaymentPreferences(payment: PaymentPreferences): string | null {
  if (!payment.pixKey?.trim()) {
    if (payment.pixType || payment.pixName?.trim() || payment.pixCity?.trim()) return 'Preencha a chave Pix ou limpe os dados Pix para desativar essa opção.';
    return null;
  }
  if (!payment.pixType || !payment.pixName?.trim() || !payment.pixCity?.trim()) return 'Para configurar o Pix, informe o tipo, a chave, o titular e a cidade.';
  const key = payment.pixKey.trim();
  if (payment.pixType === 'cnpj' && !/^\d{14}$/.test(key)) return 'A chave Pix CNPJ deve conter 14 dígitos, sem pontuação.';
  if (payment.pixType === 'cpf' && !/^\d{11}$/.test(key)) return 'A chave Pix CPF deve conter 11 dígitos, sem pontuação.';
  if (payment.pixType === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key)) return 'Informe um e-mail válido para a chave Pix.';
  if (payment.pixType === 'phone' && !/^\+[1-9]\d{7,14}$/.test(key)) return 'Use o telefone Pix no formato internacional: +5541999999999.';
  if (payment.pixType === 'random' && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) return 'Informe a chave aleatória completa fornecida pelo banco.';
  if (key.length > 77) return 'A chave Pix excede o limite de 77 caracteres.';
  return null;
}

export interface RentalRules {
  returnCutoff?: string;
  toleranceMinutes?: string;
  lateFinePercent?: string;
  monthlyInterestPercent?: string;
  cleaningFee?: string;
  depositAmount?: string;
}

export function validateContractTerms(config: ContractTermsConfiguration): string | null {
  const normalized = normalizeContractTermsConfiguration(config);
  const clauses = config.clauses === undefined ? normalized.clauses : config.clauses;
  if (!Array.isArray(clauses) || clauses.length < 1 || clauses.length > 30) return 'Mantenha entre 1 e 30 cláusulas no modelo.';
  if (clauses.some(clause => typeof clause !== 'string' || clause.trim().length < 3 || clause.length > 5000)) return 'Cada cláusula deve ter entre 3 e 5.000 caracteres.';
  if (clauses.reduce((total, clause) => total + clause.length, 0) > 30000) return 'O conjunto de cláusulas excede o limite de 30.000 caracteres.';
  const promissory = config.promissoryTemplate === undefined ? normalized.promissoryTemplate : config.promissoryTemplate.trim();
  if (promissory.length < 3 || promissory.length > 5000) return 'O texto da promissória deve ter entre 3 e 5.000 caracteres.';
  if (!promissory.includes('{loja}') || !promissory.includes('{total}')) return 'A promissória precisa manter as variáveis {loja} e {total}.';
  const allowed = new Set<string>(CONTRACT_TERM_VARIABLES);
  for (const text of [...clauses, promissory]) {
    for (const match of text.matchAll(/\{([^{}]+)\}/g)) {
      if (!allowed.has(match[1])) return `A variável {${match[1]}} não é suportada.`;
    }
  }
  return null;
}

export function validateRentalRules(rules: RentalRules): string | null {
  if (rules.returnCutoff && !/^([01]\d|2[0-3]):[0-5]\d$/.test(rules.returnCutoff)) return 'Informe o horário limite no formato HH:MM.';
  if (rules.toleranceMinutes && (!/^\d+$/.test(rules.toleranceMinutes) || Number(rules.toleranceMinutes) > 2147483647)) return 'A tolerância deve ser em minutos inteiros e não negativos.';
  for (const key of ['lateFinePercent', 'monthlyInterestPercent', 'cleaningFee', 'depositAmount'] as const) {
    const value = rules[key];
    if (!value) continue;
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(value) || !Number.isFinite(Number(value.replace(',', '.')))) return 'Informe valores não negativos, com até duas casas decimais.';
    if ((key === 'lateFinePercent' || key === 'monthlyInterestPercent') && Number(value.replace(',', '.')) > 100) return 'Os percentuais devem estar entre 0 e 100.';
  }
  return null;
}

export const DEFAULT_TIME_WINDOWS = ['Manhã (08h–12h)', 'Tarde (13h–17h)', 'Horário comercial', 'Urgente'];

export interface LogisticsSettings {
  deliveryPerKm?: string;
  pickupPerKm?: string;
  defaultDeliveryFee?: string;
  defaultPickupFee?: string;
  timeWindows?: string[];
  defaultTimeWindow?: string;
  defaultInstructions?: string;
  requireReceiverDocument?: boolean;
  requireSignature?: boolean;
  requireCheckinGps?: boolean;
  requireCompletionGps?: boolean;
  minimumPhotos?: string;
}

export interface DriverRequirements {
  requireReceiverDocument: boolean;
  requireSignature: boolean;
  requireCheckinGps: boolean;
  requireCompletionGps: boolean;
  minimumPhotos: number;
}

export function normalizeLogisticsSettings(settings?: LogisticsSettings | null): Required<LogisticsSettings> {
  const supplied = settings?.timeWindows?.map(value => value.trim()).filter(Boolean) ?? [];
  const timeWindows = supplied.length ? supplied : [...DEFAULT_TIME_WINDOWS];
  const defaultTimeWindow = settings?.defaultTimeWindow && timeWindows.includes(settings.defaultTimeWindow)
    ? settings.defaultTimeWindow
    : timeWindows[0];
  return {
    deliveryPerKm: settings?.deliveryPerKm ?? '',
    pickupPerKm: settings?.pickupPerKm ?? '',
    defaultDeliveryFee: settings?.defaultDeliveryFee ?? '',
    defaultPickupFee: settings?.defaultPickupFee ?? '',
    timeWindows,
    defaultTimeWindow,
    defaultInstructions: settings?.defaultInstructions ?? '',
    requireReceiverDocument: settings?.requireReceiverDocument ?? false,
    requireSignature: settings?.requireSignature ?? true,
    requireCheckinGps: settings?.requireCheckinGps ?? false,
    requireCompletionGps: settings?.requireCompletionGps ?? false,
    minimumPhotos: settings?.minimumPhotos ?? '0',
  };
}

export function normalizeDriverRequirements(requirements?: Partial<DriverRequirements> | null): DriverRequirements {
  return {
    requireReceiverDocument: requirements?.requireReceiverDocument ?? false,
    requireSignature: requirements?.requireSignature ?? true,
    requireCheckinGps: requirements?.requireCheckinGps ?? false,
    requireCompletionGps: requirements?.requireCompletionGps ?? false,
    minimumPhotos: Math.min(12, Math.max(0, Number(requirements?.minimumPhotos) || 0)),
  };
}

export function validateLogisticsSettings(settings: LogisticsSettings): string | null {
  for (const [key, label] of [['defaultDeliveryFee', 'entrega'], ['defaultPickupFee', 'retirada'], ['deliveryPerKm', 'entrega por km'], ['pickupPerKm', 'retirada por km']] as const) {
    const value = settings[key];
    if (value && (!/^\d+(?:[.,]\d{1,2})?$/.test(value) || !Number.isFinite(Number(value.replace(',', '.'))))) return `Informe um valor de ${label} não negativo, com até duas casas decimais.`;
  }
  const windows = settings.timeWindows ?? [];
  if (windows.length < 1 || windows.length > 8) return 'Mantenha entre 1 e 8 opções de horário.';
  if (windows.some(value => value.trim().length < 3 || value.length > 80)) return 'Cada horário deve ter entre 3 e 80 caracteres.';
  if (new Set(windows.map(value => value.trim().toLocaleLowerCase('pt-BR'))).size !== windows.length) return 'Remova os horários duplicados.';
  if (!settings.defaultTimeWindow || !windows.includes(settings.defaultTimeWindow)) return 'Escolha um horário padrão entre as opções configuradas.';
  if ((settings.defaultInstructions?.length ?? 0) > 1000) return 'As instruções padrão devem ter no máximo 1.000 caracteres.';
  const photos = settings.minimumPhotos ?? '0';
  if (!/^\d+$/.test(photos) || Number(photos) > 12) return 'A quantidade mínima de fotos deve ser um número inteiro entre 0 e 12.';
  return null;
}

export function depotPoint(profile?: CompanyProfile | null): Point | null {
  if (!profile?.depotLat?.trim() || !profile?.depotLng?.trim() || validateCompanyProfile(profile)) return null;
  return { lat: Number(profile.depotLat), lng: Number(profile.depotLng) };
}

/** One-way straight-line estimate, never a road distance or an automatic charge. */
export function freightSuggestion(profile: CompanyProfile | undefined, work: { lat: number | null; lng: number | null }, settings?: LogisticsSettings) {
  const origin = depotPoint(profile);
  if (!origin || work.lat == null || work.lng == null || !Number.isFinite(work.lat) || !Number.isFinite(work.lng) || Math.abs(work.lat) > 90 || Math.abs(work.lng) > 180) return null;
  const km = distanceKm(origin, { lat: work.lat, lng: work.lng });
  const config = normalizeLogisticsSettings(settings);
  const cost = (base: string, rate: string) => new Decimal(base.replace(',', '.') || '0').plus(new Decimal(rate.replace(',', '.') || '0').times(km)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
  return { km, delivery: cost(config.defaultDeliveryFee, config.deliveryPerKm), pickup: cost(config.defaultPickupFee, config.pickupPerKm) };
}
