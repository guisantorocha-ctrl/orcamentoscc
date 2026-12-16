import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export type ReturnItemCondition = 'ok' | 'avaria_leve' | 'avaria_grave' | 'extraviado';
export type ReturnStatus = 'parcial' | 'total' | 'cancelada';

export interface ContractRecord {
  id: string;
  number: string;
  client_id: string | null;
  client_snapshot: any;
  start_date: string | null;
  end_date: string | null;
  rental_timing?: import("@/lib/rentalTiming").RentalTiming | null;
  total: number;
  status: 'ativo' | 'finalizado' | 'cancelado';
  finalized_at: string | null;
  observations: string | null;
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

export interface ReturnRecord {
  id: string;
  contract_id: string;
  return_date: string;
  returned_at?: string | null;
  responsible: string | null;
  status: ReturnStatus;
  observations: string | null;
  damage_total: number;
  created_at: string;
}

export interface ReturnItemRecord {
  id: string;
  return_id: string;
  contract_item_id: string | null;
  equipment_id: string | null;
  equipment_name: string;
  qty_returned: number;
  condition: ReturnItemCondition;
  damage_cost: number;
  damage_description: string | null;
  photos: string[];
}

export interface NewReturnItem {
  contract_item_id: string | null;
  equipment_id: string | null;
  equipment_name: string;
  qty_returned: number;
  condition: ReturnItemCondition;
  damage_cost: number;
  damage_description?: string;
  photoFiles?: File[];
  asset_ids?: string[];
}

export function useReturns() {
  const { user } = useAuth();
  const [contracts, setContracts] = useState<ContractRecord[]>([]);
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setContracts([]); setReturns([]); setLoading(false); return; }
    setLoading(true);
    const [c, r] = await Promise.all([
      supabase.from('contracts').select('*').is('deleted_at', null).order('created_at', { ascending: false }),
      supabase.from('returns').select('*').order('created_at', { ascending: false }),
    ]);
    if (c.data) setContracts(c.data as any);
    if (r.data) setReturns(r.data as any);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const getContractItems = useCallback(async (contractId: string): Promise<ContractItemRecord[]> => {
    const { data } = await supabase
      .from('contract_items')
      .select('*')
      .eq('contract_id', contractId)
      .order('sort_order');
    if (!data?.length) return [];
    const { data: returned, error } = await supabase.from('return_items').select('contract_item_id,qty_returned,returns!inner(status)').in('contract_item_id',data.map(i=>i.id)).neq('returns.status','cancelada');
    if (error) throw error;
    return data.filter(i=>i.period!=='venda').map(i=>({ ...i, qty: Math.max(0,Number(i.qty)-(returned || []).filter(r=>r.contract_item_id===i.id).reduce((sum,r)=>sum+Number(r.qty_returned),0)) })).filter(i=>i.qty>0) as unknown as ContractItemRecord[];
  }, []);

  const getReturnItems = useCallback(async (returnId: string): Promise<ReturnItemRecord[]> => {
    const { data } = await supabase
      .from('return_items')
      .select('*')
      .eq('return_id', returnId);
    return (data as any) || [];
  }, []);

  const uploadPhoto = useCallback(async (returnId: string, file: File): Promise<string | null> => {
    if (!user) return null;
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${user.id}/${returnId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from('return-photos').upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });
    if (error) return null;
    return path;
  }, [user]);

  const getPhotoSignedUrl = useCallback(async (path: string): Promise<string | null> => {
    const { data } = await supabase.storage.from('return-photos').createSignedUrl(path, 60 * 60);
    return data?.signedUrl ?? null;
  }, []);

  const registerReturn = useCallback(async (params: {
    contract_id: string;
    return_date: string;
    return_time?: string;
    responsible?: string;
    observations?: string;
    status: ReturnStatus;
    items: NewReturnItem[];
    charge_late?: boolean;
    invoice_id?: string;
  }): Promise<ReturnRecord | null> => {
    if (!user) return null;
    const id = crypto.randomUUID();
    const uploaded: string[] = [];
    try {
      const rows = [];
      for (const it of params.items) {
        const photos = [];
        for (const file of it.photoFiles || []) {
          const path = await uploadPhoto(id,file);
          if (!path) throw new Error('Não foi possível enviar a foto da vistoria.');
          uploaded.push(path); photos.push(path);
        }
        rows.push({...it,photoFiles:undefined,photos});
      }
      const { error } = await supabase.rpc('register_timed_rental_return', { _id:id,_contract:params.contract_id,_date:params.return_date,_responsible:params.responsible || '',_observations:params.observations || '',_items:rows as any,_charge:params.charge_late || false,_invoice:params.invoice_id || undefined,_returned_at:params.return_time ? `${params.return_date}T${params.return_time}:00` : undefined });
      if (error) throw error;
      const {data,error:readError} = await supabase.from('returns').select('*').eq('id',id).single();
      if(readError) throw readError;
      await load(); return data as unknown as ReturnRecord;
    } catch(error) {
      // Only remove uploads when the transaction did not persist.
      const {data} = await supabase.from('returns').select('id').eq('id',id).maybeSingle();
      if(!data && uploaded.length) await supabase.storage.from('return-photos').remove(uploaded);
      throw error;
    }
  }, [user, uploadPhoto, load]);

  const cancelReturn = useCallback(async (id: string) => {
    await supabase.from('returns').update({ status: 'cancelada' } as any).eq('id', id);
    await load();
  }, [load]);

  return {
    contracts,
    returns,
    loading,
    getContractItems,
    getReturnItems,
    registerReturn,
    cancelReturn,
    uploadPhoto,
    getPhotoSignedUrl,
    reload: load,
  };
}
