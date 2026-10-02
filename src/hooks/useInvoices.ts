import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export type InvoiceStatus = 'pendente' | 'pago' | 'vencido' | 'cancelado';
export type PaymentMethod = 'pix' | 'boleto' | 'dinheiro' | 'cartao' | 'transferencia' | 'outro';

export interface InvoiceRecord {
  id: string;
  invoice_number: string;
  contract_id: string | null;
  quote_id: string | null;
  client_id: string | null;
  client_snapshot: any;
  description: string | null;
  amount: number;
  due_date: string | null;
  paid_at: string | null;
  payment_method: PaymentMethod | null;
  status: InvoiceStatus;
  notes: string | null;
  boleto_line: string | null;
  boleto_url: string | null;
  period_start: string | null;
  period_end: string | null;
  created_at: string;
  updated_at: string;
}

export interface DamageChargeRecord {
  id: string;
  return_id: string | null;
  return_item_id: string | null;
  contract_id: string | null;
  equipment_id: string | null;
  description: string | null;
  amount: number;
  invoice_id: string | null;
  created_at: string;
}

export interface CreateInvoicePayload {
  contract_id?: string | null;
  quote_id?: string | null;
  client_id?: string | null;
  client_snapshot?: any;
  description?: string;
  amount: number;
  due_date?: string | null;
  payment_method?: PaymentMethod | null;
  notes?: string;
  boleto_line?: string | null;
  boleto_url?: string | null;
  period_start?: string | null;
  period_end?: string | null;
}

const client = supabase as any;

export function useInvoices() {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [damageCharges, setDamageCharges] = useState<DamageChargeRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      // Mark overdue first
      await client.rpc('mark_overdue_invoices');
    } catch { /* ignore */ }

    const [{ data: inv }, { data: dmg }] = await Promise.all([
      client.from('invoices').select('*').order('created_at', { ascending: false }),
      client.from('damage_charges').select('*').order('created_at', { ascending: false }),
    ]);
    setInvoices((inv as InvoiceRecord[]) ?? []);
    setDamageCharges((dmg as DamageChargeRecord[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    refresh();
  }, [user, refresh]);

  const createInvoice = async (payload: CreateInvoicePayload) => {
    const { data: numData, error: numErr } = await client.rpc('next_doc_number', { _prefix: 'FAT' });
    if (numErr) throw numErr;
    const number = numData as string;

    const { data, error } = await client
      .from('invoices')
      .insert({
        invoice_number: number,
        contract_id: payload.contract_id ?? null,
        quote_id: payload.quote_id ?? null,
        client_id: payload.client_id ?? null,
        client_snapshot: payload.client_snapshot ?? null,
        description: payload.description ?? null,
        amount: payload.amount,
        due_date: payload.due_date ?? null,
        payment_method: payload.payment_method ?? null,
        notes: payload.notes ?? null,
        boleto_line: payload.boleto_line ?? null,
        boleto_url: payload.boleto_url ?? null,
        period_start: payload.period_start ?? null,
        period_end: payload.period_end ?? null,
        status: 'pendente',
        created_by: user?.id ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    await refresh();
    return data as InvoiceRecord;
  };

  const markPaid = async (id: string, payment_method?: PaymentMethod) => {
    const { error } = await client
      .from('invoices')
      .update({
        status: 'pago',
        paid_at: new Date().toISOString(),
        ...(payment_method ? { payment_method } : {}),
      })
      .eq('id', id);
    if (error) throw error;
    await refresh();
  };

  const cancelInvoice = async (id: string) => {
    const { error } = await client.from('invoices').update({ status: 'cancelado' }).eq('id', id);
    if (error) throw error;
    await refresh();
  };

  const deleteInvoice = async (id: string) => {
    const { error } = await client.from('invoices').delete().eq('id', id);
    if (error) throw error;
    await refresh();
  };

  const addDamageCharge = async (payload: Omit<DamageChargeRecord, 'id' | 'created_at' | 'invoice_id'> & { invoice_id?: string | null }) => {
    const { data, error } = await client.from('damage_charges').insert(payload).select().single();
    if (error) throw error;
    await refresh();
    return data as DamageChargeRecord;
  };

  const linkDamageToInvoice = async (damageId: string, invoiceId: string) => {
    const { error } = await client.from('damage_charges').update({ invoice_id: invoiceId }).eq('id', damageId);
    if (error) throw error;
    await refresh();
  };

  return {
    invoices,
    damageCharges,
    loading,
    refresh,
    createInvoice,
    markPaid,
    cancelInvoice,
    deleteInvoice,
    addDamageCharge,
    linkDamageToInvoice,
  };
}
