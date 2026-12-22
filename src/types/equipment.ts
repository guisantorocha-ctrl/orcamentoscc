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
  stockQuantity: number;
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
  operationalMessages?: import('@/lib/operationalMessages').OperationalMessages;
  companyProfile?: import('@/lib/storeConfiguration').CompanyProfile;
  contractTermsConfig?: import('@/lib/storeConfiguration').ContractTermsConfiguration;
  rentalRules?: import('@/lib/storeConfiguration').RentalRules;
  logisticsSettings?: import('@/lib/storeConfiguration').LogisticsSettings;
  paymentPreferences?: import('@/lib/storeConfiguration').PaymentPreferences;
  storeName: string;
  whatsappNumber: string;
  logoUrl?: string;
  currency: string;
  messageTemplate?: string;
  saleMessageTemplate?: string;
  globalDiscount?: number; // 0-100, applied to all equipment prices
  applyDiscountToSale?: boolean; // when false (default), sale items never receive the global discount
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

export type PersonType = 'pf' | 'pj';
export type ClientAnalysisStatus = 'pendente' | 'em_analise' | 'aprovado' | 'reprovado';
export type ClientDocType = 'contrato_social' | 'cnh' | 'rg' | 'cpf' | 'comprovante_endereco' | 'outro' | 'selfie_doc' | 'cartao_cnpj' | 'doc_socio' | 'selfie_socio';

export interface ClientAddress {
  zip?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
}

export interface Client {
  id: string;
  name: string;          // PF: full name | PJ: short label (kept for backward compat with quotes/whatsapp)
  phone: string;         // ex: 5511999999999
  company?: string;      // legacy
  email?: string;
  personType: PersonType;
  // PF
  cpf?: string;
  rg?: string;
  birthDate?: string;
  // PJ
  legalName?: string;
  tradeName?: string;
  cnpj?: string;
  stateRegistration?: string;
  contactPerson?: string;
  contactPersonCpf?: string;
  // Address
  address: ClientAddress;
  // Analysis
  analysisStatus: ClientAnalysisStatus;
  internalNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ClientDocument {
  id: string;
  clientId: string;
  docType: ClientDocType;
  fileName: string;
  storagePath: string;
  fileSize?: number;
  mimeType?: string;
  notes?: string;
  createdAt: string;
}

export interface ClientAnalysisEntry {
  id: string;
  clientId: string;
  previousStatus?: ClientAnalysisStatus | null;
  newStatus: ClientAnalysisStatus;
  notes?: string;
  createdAt: string;
}

export const CLIENT_STATUS_LABEL: Record<ClientAnalysisStatus, string> = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  aprovado: 'Aprovado',
  reprovado: 'Reprovado',
};

export const CLIENT_DOC_LABEL: Record<ClientDocType, string> = {
  contrato_social: 'Contrato Social',
  cnh: 'CNH',
  rg: 'RG',
  cpf: 'CPF',
  comprovante_endereco: 'Comprovante de Endereço',
  outro: 'Outro',
  selfie_doc: 'Selfie com documento',
  cartao_cnpj: 'Cartão CNPJ',
  doc_socio: 'Documento do sócio',
  selfie_socio: 'Selfie do sócio com documento',
};


// Formas de cobrança disponíveis para itens de VENDA
export const SALE_BILLING_UNITS = [
  { value: 'un', label: 'Por unidade', suffix: 'un' },
  { value: 'mm', label: 'Por milímetro', suffix: 'mm' },
  { value: 'cm', label: 'Por centímetro', suffix: 'cm' },
  { value: 'm', label: 'Por metro', suffix: 'm' },
] as const;

export type SaleBillingUnit = typeof SALE_BILLING_UNITS[number]['value'];

// Frase usada nas mensagens de WhatsApp para indicar a base de cobrança de um item de VENDA
export function saleBillingPhrase(unit?: string): string {
  switch ((unit ?? 'un').toLowerCase()) {
    case 'mm':
      return 'valor cobrado por milímetro';
    case 'cm':
      return 'valor cobrado por centímetro';
    case 'm':
      return 'valor cobrado por metro';
    default:
      return 'valor por unidade';
  }
}

export const PRICE_PERIODS = [
  { key: 'daily' as const, label: 'Diária', short: 'Diária', colorClass: 'price-tag-daily' },
  { key: 'weekly' as const, label: 'Semana', short: 'Semana', colorClass: 'price-tag-weekly' },
  { key: 'biweekly' as const, label: 'Quinzena', short: 'Quinzena', colorClass: 'price-tag-biweekly' },
  { key: 'monthly' as const, label: 'Mensal', short: 'Mensal', colorClass: 'price-tag-monthly' },
];
