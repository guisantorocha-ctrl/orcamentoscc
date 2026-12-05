import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
export type Asset = Tables<'equipment_assets'>;
export type Allocation = Tables<'contract_asset_allocations'>;
export type Operation = Tables<'contract_operations'>;
export function useRentalOperations(contractId?: string) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [maintenance, setMaintenance] = useState<Tables<'equipment_maintenance'>[]>([]);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [a,l,m,o] = await Promise.all([
        supabase.from('equipment_assets').select('*').order('asset_code'),
        supabase.from('contract_asset_allocations').select('*').is('returned_at',null),
        supabase.from('equipment_maintenance').select('*').eq('status','aberta').order('created_at',{ascending:false}),
        contractId ? supabase.from('contract_operations').select('*').eq('contract_id',contractId).order('created_at',{ascending:false}) : Promise.resolve({data:[],error:null}),
      ]);
      for (const result of [a,l,m,o]) if (result.error) throw result.error;
      setAssets(a.data || []); setAllocations(l.data || []); setMaintenance(m.data || []); setOperations(o.data || []);
    } finally { setLoading(false); }
  }, [contractId]);
  useEffect(() => { reload().catch(console.error); },[reload]);
  const assignAsset = async (itemId: string, assetId: string) => {
    const {error} = await supabase.from('contract_asset_allocations').insert({contract_item_id:itemId,asset_id:assetId});
    if(error) throw error; await reload();
  };
  return {assets,allocations,operations,maintenance,loading,reload,assignAsset};
}
