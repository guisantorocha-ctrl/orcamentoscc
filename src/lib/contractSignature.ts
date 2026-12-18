import { supabase } from '@/integrations/supabase/client';
export {
  buildContractTerms,
  contractTerms,
  CONTRACT_TERM_VARIABLES,
  DEFAULT_CONTRACT_CLAUSES,
  DEFAULT_PROMISSORY_TEMPLATE,
  normalizeContractTermsConfiguration,
} from '../../supabase/functions/_shared/contractTerms';
export type {
  ContractTermsConfiguration,
  ContractTermsContext,
  ResolvedContractTerms,
} from '../../supabase/functions/_shared/contractTerms';
export interface SignatureEvidence {
  signature_data?: string | null; signer_name?: string | null; signer_doc?: string | null;
  signed_at?: string | null; signature_method?: string | null; signer_selfie_path?: string | null;
  signer_ip?: string | null; signer_user_agent?: string | null; signed_content_hash?: string | null;
  sign_token?: string | null; sign_token_expires_at?: string | null; signed_snapshot?: SignatureSnapshot | null;
}
export interface SignatureSnapshot {
  store: { storeName: string; whatsappNumber: string; logoUrl?: string };
  contract: { number: string; client_snapshot: { name?: string; legalName?: string; cpf?: string; cnpj?: string; phone?: string; email?: string; address?: Record<string,string> }; start_date: string; end_date: string; work_name: string; work_address: string; work_contact: string; work_phone: string; work_lat?: number; work_lng?: number; total: number; items_total: number; delivery_cost: number; pickup_cost: number; interest_rate: number; payment_method: string; observations: string; created_at: string; rental_timing?: import("@/lib/rentalTiming").RentalTiming | null };
  items: { id: string; equipment_snapshot: { name: string; code?: string; unit?: string }; period: string; qty: number; unit_price: number; subtotal: number; discount_percent: number }[];
  terms: string[];
  promissory: string;
}
export async function signatureRequest<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('contract-sign', { body });
  if (error) {
    let message = 'Não foi possível acessar a assinatura. Tente novamente.';
    try { const response = await error.context?.json(); if (response?.error) message = response.error; } catch { /* network error */ }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}
export const signatureDate = (date: string) => new Date(date).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
