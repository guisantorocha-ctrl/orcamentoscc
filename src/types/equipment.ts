export interface EquipmentPrices {
  daily: number;
  weekly: number;
  biweekly: number;
  monthly: number;
}

export interface Equipment {
  id: string;
  name: string;
  description: string;
  category: string;
  image: string | null; // base64 or URL
  prices: EquipmentPrices;
  unit: string; // "un", "dia", etc.
  available: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ThemeColors {
  primary?: string;       // HSL string e.g. "25 95% 53%"
  background?: string;
  card?: string;
  priceDaily?: string;
  priceWeekly?: string;
  priceBiweekly?: string;
  priceMonthly?: string;
}

export interface StoreSettings {
  storeName: string;
  whatsappNumber: string;
  logoUrl?: string;
  currency: string;
  messageTemplate?: string;
  globalDiscount?: number; // 0-100, applied to all equipment prices
  quoteTemplate?: string;
  themeColors?: ThemeColors;
}

export const DEFAULT_MESSAGE_TEMPLATE = `*{nome}*
{descricao}

{desconto}*Valores de Locação:*
{precos}

Disponibilidade: {disponivel}
Para mais informações ou reservas, entre em contato.
*{loja}*`;

export const DEFAULT_QUOTE_TEMPLATE = `*ORÇAMENTO — {loja}*

{itens}
{desconto}*Total: {total}*

Orçamento válido por 3 dias úteis.
Para confirmar, entre em contato.
*{loja}*`;

export type PricePeriodKey = 'daily' | 'weekly' | 'biweekly' | 'monthly';

export interface QuotePDFData {
  // Cliente
  clientName: string;
  clientAddress: string;
  clientPhone: string;
  clientEmail: string;
  clientContact: string;
  // Obra
  workName: string;
  workContact: string;
  workPhone: string;
  workAddress: string;
  startDate: string;
  endDate: string;
  // Comercial
  deliveryCost: number;
  pickupCost: number;
  movingPartsCost: number;
  paymentMethod: string;
  validityDays: number;
  observations: string;
}

export interface QuoteItem {
  id: string; // unique per cart entry
  equipment: Equipment;
  period: PricePeriodKey;
  qty: number;
}

export interface Client {
  id: string;
  name: string;
  phone: string; // ex: 5511999999999
  company?: string;
  createdAt: string;
}

export const PRICE_PERIODS = [
  { key: 'daily' as const, label: 'Diária', short: 'Diária', colorClass: 'price-tag-daily' },
  { key: 'weekly' as const, label: 'Semana', short: 'Semana', colorClass: 'price-tag-weekly' },
  { key: 'biweekly' as const, label: 'Quinzena', short: 'Quinzena', colorClass: 'price-tag-biweekly' },
  { key: 'monthly' as const, label: 'Mensal', short: 'Mensal', colorClass: 'price-tag-monthly' },
];
