import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { Client, Equipment, PricePeriodKey } from '@/types/equipment';

export type ContractStatus = 'ativo' | 'finalizado' | 'cancelado';

export interface ContractRecord {
  id: string;
  number: string;
  client_id: string | null;
  client_snapshot: any;
  work_name: string | null;
  work_contact: string | null;
  work_phone: string | null;
  work_address: string | null;
  work_lat: number | null;
  work_lng: number | null;
  start_date: string | null;
  end_date: string | null;
  billing_period: string | null;
  payment_method: string | null;
  discount_percent: number;
  delivery_cost: number;
  pickup_cost: number;
  interest_rate: number;
  items_total: number;
  total: number;
  observations: string | null;
  status: ContractStatus;
  quote_id?: string | null;
  renewal_count?: number;
  finalized_at?: string | null;
  created_at: string;
}

export interface ContractItemRecord {
  id: string;
  contract_id: string;
  equipment_id: string | null;
  equipment_snapshot: any;
  period: string | null;
  qty: number;
  unit_price: number;
  discount_percent: number;
  subtotal: number;
  sort_order: number;
}

export interface ContractCartItem {
  id: string;
  equipment: Equipment;
  period: PricePeriodKey;
  qty: number;
  discountPercent: number;
}

export interface CreateContractPayload {
  client: Client | null;
  items: ContractCartItem[];
  workName?: string;
  workContact?: string;
  workPhone?: string;
  workAddress?: string;
  workLat?: number | null;
  workLng?: number | null;
  startDate?: string;
  endDate?: string;
  billingPeriod?: string;
  paymentMethod?: string;
  discountPercent?: number;
  deliveryCost?: number;
  pickupCost?: number;
  interestRate?: number;
  observations?: string;
}

export function unitPriceOf(item: ContractCartItem): number {
  return item.equipment.itemType === 'sale'
    ? item.equipment.salePrice ?? 0
    : item.equipment.prices[item.period] ?? 0;
}

export function itemNetTotal(item: ContractCartItem, generalDiscount = 0): number {
  const pct = Math.min(100, Math.max(0, (item.discountPercent || 0) + (generalDiscount || 0)));
  return unitPriceOf(item) * item.qty * (1 - pct / 100);
}

export function contractTotals(items: ContractCartItem[], opts: {
  generalDiscount?: number; deliveryCost?: number; pickupCost?: number;
} = {}) {
  const general = opts.generalDiscount || 0;
  const rentalTotal = items
    .filter(i => i.equipment.itemType !== 'sale')
    .reduce((s, i) => s + itemNetTotal(i, general), 0);
  const saleTotal = items
    .filter(i => i.equipment.itemType === 'sale')
    .reduce((s, i) => s + itemNetTotal(i, general), 0);
  const extras = (opts.deliveryCost || 0) + (opts.pickupCost || 0);
  return { rentalTotal, saleTotal, itemsTotal: rentalTotal + saleTotal, extras, total: rentalTotal + saleTotal + extras };
}

export function useContracts() {
  const { user } = useAuth();
  const [contracts, setContracts] = useState<ContractRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setContracts([]); setLoading(false); return; }
    setLoading(true);
    const { data } = await supabase
      .from('contracts')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    setContracts((data as any) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const createContract = useCallback(async (p: CreateContractPayload): Promise<ContractRecord | null> => {
    if (!user) return null;
    const totals = contractTotals(p.items, {
      generalDiscount: p.discountPercent,
      deliveryCost: p.deliveryCost,
      pickupCost: p.pickupCost,
    });

    const { data: numberData, error: numErr } = await supabase.rpc('next_doc_number', { _prefix: 'CTR' });
    if (numErr || !numberData) return null;

    const { data: contract, error } = await supabase
      .from('contracts')
      .insert({
        user_id: user.id,
        number: numberData as string,
        client_id: p.client?.id ?? null,
        client_snapshot: p.client as any,
        work_name: p.workName ?? null,
        work_contact: p.workContact ?? null,
        work_phone: p.workPhone ?? null,
        work_address: p.workAddress ?? null,
        work_lat: p.workLat ?? null,
        work_lng: p.workLng ?? null,
        start_date: p.startDate || null,
        end_date: p.endDate || null,
        billing_period: p.billingPeriod ?? null,
        payment_method: p.paymentMethod ?? null,
        discount_percent: p.discountPercent ?? 0,
        delivery_cost: p.deliveryCost ?? 0,
        pickup_cost: p.pickupCost ?? 0,
        interest_rate: p.interestRate ?? 1,
        items_total: totals.itemsTotal,
        total: totals.total,
        observations: p.observations ?? null,
        status: 'ativo',
      } as any)
      .select('*')
      .single();
    if (error || !contract) {
      console.error('Erro ao criar contrato', error);
      return null;
    }

    if (p.items.length) {
      const rows = p.items.map((it, idx) => ({
        contract_id: (contract as any).id,
        equipment_id: it.equipment.id,
        equipment_snapshot: it.equipment as any,
        period: it.equipment.itemType === 'sale' ? 'venda' : it.period,
        qty: it.qty,
        unit_price: unitPriceOf(it),
        discount_percent: (it.discountPercent || 0) + (p.discountPercent || 0),
        subtotal: itemNetTotal(it, p.discountPercent || 0),
        sort_order: idx,
      }));
      const { error: itemsErr } = await supabase.from('contract_items').insert(rows as any);
      if (itemsErr) console.error('Erro ao salvar itens do contrato', itemsErr);
    }

    await load();
    return contract as any;
  }, [user, load]);

  const getItems = useCallback(async (contractId: string): Promise<ContractItemRecord[]> => {
    const { data } = await supabase
      .from('contract_items')
      .select('*')
      .eq('contract_id', contractId)
      .order('sort_order');
    return (data as any) ?? [];
  }, []);

  const updateStatus = useCallback(async (id: string, status: ContractStatus) => {
    const patch: any = { status };
    if (status === 'finalizado') patch.finalized_at = new Date().toISOString();
    if (status === 'cancelado') patch.canceled_at = new Date().toISOString();
    await supabase.from('contracts').update(patch).eq('id', id);
    await load();
  }, [load]);

  /** Estende o contrato pelo mesmo prazo original. Retorna o novo período e o valor da locação. */
  const renewContract = useCallback(async (c: ContractRecord) => {
    if (!c.start_date || !c.end_date) throw new Error('Contrato sem período definido.');
    const start = new Date(c.start_date + 'T00:00:00');
    const end = new Date(c.end_date + 'T00:00:00');
    const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
    const newStart = new Date(end.getTime() + 86400000);
    const newEnd = new Date(end.getTime() + days * 86400000);
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    const items = await getItems(c.id);
    const rentalAmount = items
      .filter(i => i.period !== 'venda')
      .reduce((s, i) => s + Number(i.subtotal || 0), 0);
    const { error } = await supabase
      .from('contracts')
      .update({ end_date: iso(newEnd), renewal_count: (c.renewal_count || 0) + 1 } as any)
      .eq('id', c.id);
    if (error) throw error;
    await load();
    return { periodStart: iso(newStart), periodEnd: iso(newEnd), rentalAmount };
  }, [getItems, load]);

  const softDelete = useCallback(async (id: string) => {
    await supabase.from('contracts').update({ deleted_at: new Date().toISOString() } as any).eq('id', id);
    await load();
  }, [load]);

  return { contracts, loading, createContract, getItems, updateStatus, renewContract, softDelete, reload: load };
}
