import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { QuoteItem, Client } from '@/types/equipment';

export type QuoteStatus = 'rascunho' | 'enviado' | 'aprovado' | 'recusado' | 'expirado';

export interface QuoteRecord {
  id: string;
  number: string;
  client_id: string | null;
  client_snapshot: any;
  work_name: string | null;
  work_address: string | null;
  start_date: string | null;
  end_date: string | null;
  delivery_cost: number;
  pickup_cost: number;
  moving_parts_cost: number;
  discount_percent: number;
  items_total: number;
  total: number;
  payment_method: string | null;
  validity_days: number;
  observations: string | null;
  status: QuoteStatus;
  sent_at: string | null;
  approved_at: string | null;
  refused_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuoteItemRecord {
  id: string;
  quote_id: string;
  equipment_id: string | null;
  equipment_snapshot: any;
  period: string | null;
  qty: number;
  unit_price: number;
  subtotal: number;
  sort_order: number;
}

export interface SaveQuotePayload {
  client: Client | null;
  items: QuoteItem[];
  discountPercent: number;
  applyDiscountToSale?: boolean;
  deliveryCost?: number;
  pickupCost?: number;
  movingPartsCost?: number;
  workName?: string;
  workAddress?: string;
  startDate?: string;
  endDate?: string;
  paymentMethod?: string;
  validityDays?: number;
  observations?: string;
}

function unitPriceFor(item: QuoteItem): number {
  return item.equipment.itemType === 'sale'
    ? item.equipment.salePrice ?? 0
    : item.equipment.prices[item.period];
}

export function useQuotes() {
  const { user } = useAuth();
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setQuotes([]); setLoading(false); return; }
    setLoading(true);
    const { data, error } = await supabase
      .from('quotes')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    if (!error && data) setQuotes(data as any);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const saveQuote = useCallback(async (payload: SaveQuotePayload): Promise<QuoteRecord | null> => {
    if (!user) return null;
    // Itens de venda só recebem desconto quando applyDiscountToSale está ativo
    const pctFor = (i: QuoteItem) =>
      i.equipment.itemType === 'sale' && !payload.applyDiscountToSale ? 0 : (payload.discountPercent || 0);
    const d = (p: number, i: QuoteItem) => p * (1 - pctFor(i) / 100);
    const itemsTotal = payload.items.reduce((s, i) => s + d(unitPriceFor(i), i) * i.qty, 0);
    const extras = (payload.deliveryCost || 0) + (payload.pickupCost || 0) + (payload.movingPartsCost || 0);
    const total = itemsTotal + extras;

    const { data: numberData, error: numErr } = await supabase.rpc('next_doc_number', { _prefix: 'ORC' });
    if (numErr || !numberData) return null;

    const { data: quoteRow, error: qErr } = await supabase
      .from('quotes')
      .insert({
        user_id: user.id,
        number: numberData as string,
        client_id: payload.client?.id ?? null,
        client_snapshot: payload.client as any,
        work_name: payload.workName ?? null,
        work_address: payload.workAddress ?? null,
        start_date: payload.startDate ?? null,
        end_date: payload.endDate ?? null,
        delivery_cost: payload.deliveryCost ?? 0,
        pickup_cost: payload.pickupCost ?? 0,
        moving_parts_cost: payload.movingPartsCost ?? 0,
        discount_percent: payload.discountPercent ?? 0,
        items_total: itemsTotal,
        total,
        payment_method: payload.paymentMethod ?? null,
        validity_days: payload.validityDays ?? 7,
        observations: payload.observations ?? null,
        status: 'rascunho',
      } as any)
      .select('*')
      .single();
    if (qErr || !quoteRow) return null;

    const itemRows = payload.items.map((it, idx) => {
      const unit = unitPriceFor(it);
      return {
        quote_id: (quoteRow as any).id,
        equipment_id: it.equipment.id,
        equipment_snapshot: it.equipment as any,
        period: it.equipment.itemType === 'sale' ? 'venda' : it.period,
        qty: it.qty,
        unit_price: unit,
        subtotal: d(unit, it) * it.qty,
        sort_order: idx,
      };
    });
    if (itemRows.length) {
      await supabase.from('quote_items').insert(itemRows as any);
    }
    await load();
    return quoteRow as any;
  }, [user, load]);

  const updateStatus = useCallback(async (id: string, status: QuoteStatus) => {
    const patch: any = { status };
    if (status === 'enviado') patch.sent_at = new Date().toISOString();
    if (status === 'aprovado') patch.approved_at = new Date().toISOString();
    if (status === 'recusado') patch.refused_at = new Date().toISOString();
    await supabase.from('quotes').update(patch).eq('id', id);
    await load();
  }, [load]);

  const softDelete = useCallback(async (id: string) => {
    await supabase.from('quotes').update({ deleted_at: new Date().toISOString() } as any).eq('id', id);
    await load();
  }, [load]);

  const getItems = useCallback(async (quoteId: string): Promise<QuoteItemRecord[]> => {
    const { data } = await supabase
      .from('quote_items')
      .select('*')
      .eq('quote_id', quoteId)
      .order('sort_order');
    return (data as any) || [];
  }, []);

  const generateContract = useCallback(async (quote: QuoteRecord) => {
    if (!user) return null;
    const { data: numberData, error: numErr } = await supabase.rpc('next_doc_number', { _prefix: 'CTR' });
    if (numErr || !numberData) return null;
    const qa = quote as any;
    const { data: contract, error } = await supabase
      .from('contracts')
      .insert({
        user_id: user.id,
        number: numberData as string,
        quote_id: quote.id,
        client_id: quote.client_id,
        client_snapshot: quote.client_snapshot,
        work_name: qa.work_name ?? null,
        work_address: qa.work_address ?? null,
        work_contact: qa.work_contact ?? null,
        work_phone: qa.work_phone ?? null,
        start_date: quote.start_date,
        end_date: quote.end_date,
        payment_method: quote.payment_method,
        discount_percent: Number(quote.discount_percent || 0),
        delivery_cost: Number(quote.delivery_cost || 0),
        pickup_cost: Number(quote.pickup_cost || 0) + Number(quote.moving_parts_cost || 0),
        items_total: Number(quote.items_total || 0),
        total: quote.total,
        observations: quote.observations,
        status: 'ativo',
      } as any)
      .select('*')
      .single();
    if (error || !contract) return null;

    // Copy quote items into contract_items so equipment becomes reserved
    const items = await getItems(quote.id);
    if (items.length > 0) {
      const rows = items.map((it) => ({
        contract_id: (contract as any).id,
        equipment_id: it.equipment_id,
        equipment_snapshot: it.equipment_snapshot,
        period: it.period,
        qty: it.qty,
        unit_price: it.unit_price,
        discount_percent: it.unit_price * it.qty > 0
          ? Math.max(0, Math.round((1 - it.subtotal / (it.unit_price * it.qty)) * 10000) / 100)
          : 0,
        subtotal: it.subtotal,
        sort_order: it.sort_order,
      }));
      await supabase.from('contract_items').insert(rows as any);
    }
    return contract;
  }, [user, getItems]);

  return { quotes, loading, saveQuote, updateStatus, softDelete, getItems, generateContract, reload: load };
}
