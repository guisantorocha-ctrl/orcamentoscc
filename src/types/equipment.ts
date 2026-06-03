export interface EquipmentPrices {
  daily: number;
  weekly: number;
  biweekly: number;
  monthly: number;
}

export type ItemType = 'rental' | 'sale';

export interface Equipment {
  id: string;
  code?: string; // e.g. "20.01.34.03.02"
  name: string;
  description: string;
  category: string;
  image: string | null; // base64 or URL
  prices: EquipmentPrices;
  salePrice?: number; // used when itemType === 'sale'
  itemType: ItemType;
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

export type BgRemovalMethod = 'removebg' | 'gemini' | 'gemini-flash';

export interface StoreSettings {
  storeName: string;
  whatsappNumber: string;
  logoUrl?: string;
  currency: string;
  messageTemplate?: string;
  saleMessageTemplate?: string;
  globalDiscount?: number; // 0-100, applied to all equipment prices
  quoteTemplate?: string;
  saleQuoteTemplate?: string;
  themeColors?: ThemeColors;
  bgRemovalMethod?: BgRemovalMethod;
  cardStyle?: 'modern' | 'compact' | 'minimal' | 'large' | 'small';
}

export const DEFAULT_MESSAGE_TEMPLATE = `*{nome}*
{descricao}

{precos}

*{loja}*`;

export const DEFAULT_SALE_MESSAGE_TEMPLATE = `*{nome}*
{descricao}

🏷️ *VENDA*
{precos}

*{loja}*`;

export const DEFAULT_QUOTE_TEMPLATE = `*ORÇAMENTO — {loja}*

{itens}
*Total: {total}*

*{loja}*`;

export const DEFAULT_SALE_QUOTE_TEMPLATE = `*ORÇAMENTO DE VENDA — {loja}*

{itens}
*Total: {total}*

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
