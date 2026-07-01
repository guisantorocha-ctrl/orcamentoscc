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
  subtotal: number;
  sort_order: number;
}

export interface ReturnRecord {
  id: string;
  contract_id: string;
  return_date: string;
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
    return (data as any) || [];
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
    responsible?: string;
    observations?: string;
    status: ReturnStatus;
    items: NewReturnItem[];
  }): Promise<ReturnRecord | null> => {
    if (!user) return null;
    const damage_total = params.items.reduce((s, i) => s + (i.damage_cost || 0), 0);
    const { data: ret, error } = await supabase
      .from('returns')
      .insert({
        user_id: user.id,
        contract_id: params.contract_id,
        return_date: params.return_date,
        responsible: params.responsible ?? null,
        observations: params.observations ?? null,
        status: params.status,
        damage_total,
      } as any)
      .select('*')
      .single();
    if (error || !ret) return null;

    const retRow = ret as any as ReturnRecord;

    // Upload photos and build items
    const rows: any[] = [];
    for (const it of params.items) {
      const paths: string[] = [];
      if (it.photoFiles && it.photoFiles.length) {
        for (const f of it.photoFiles) {
          const p = await uploadPhoto(retRow.id, f);
          if (p) paths.push(p);
        }
      }
      rows.push({
        return_id: retRow.id,
        contract_item_id: it.contract_item_id,
        equipment_id: it.equipment_id,
        equipment_name: it.equipment_name,
        qty_returned: it.qty_returned,
        condition: it.condition,
        damage_cost: it.damage_cost || 0,
        damage_description: it.damage_description ?? null,
        photos: paths,
      });
    }
    if (rows.length) await supabase.from('return_items').insert(rows as any);

    // If total return, close contract to release stock reservations
    if (params.status === 'total') {
      await supabase
        .from('contracts')
        .update({ status: 'finalizado', finalized_at: new Date().toISOString() } as any)
        .eq('id', params.contract_id);
    }

    await load();
    return retRow;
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
