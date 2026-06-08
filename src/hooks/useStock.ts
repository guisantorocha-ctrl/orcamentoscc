import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface AvailabilityInput {
  equipmentId: string;
  startDate?: string | null;
  endDate?: string | null;
  excludeContractId?: string | null;
}

export interface AvailabilityResult {
  reserved: number;
  loading: boolean;
}

export function useReservedQty({ equipmentId, startDate, endDate, excludeContractId }: AvailabilityInput): AvailabilityResult {
  const [reserved, setReserved] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!equipmentId) return;
    setLoading(true);
    supabase
      .rpc('equipment_reserved_qty', {
        _equipment_id: equipmentId,
        _start: startDate || null,
        _end: endDate || null,
        _exclude_contract: excludeContractId || null,
      })
      .then(({ data }) => {
        if (!cancelled) setReserved(Number(data) || 0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [equipmentId, startDate, endDate, excludeContractId]);

  return { reserved, loading };
}

/** Batch fetch reserved qty for multiple equipments in one window. */
export function useReservedMap(
  equipmentIds: string[],
  startDate?: string | null,
  endDate?: string | null,
  excludeContractId?: string | null,
) {
  const [map, setMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (equipmentIds.length === 0) { setMap({}); return; }
    setLoading(true);
    const results = await Promise.all(
      equipmentIds.map(id =>
        supabase.rpc('equipment_reserved_qty', {
          _equipment_id: id,
          _start: startDate || null,
          _end: endDate || null,
          _exclude_contract: excludeContractId || null,
        }).then(({ data }) => [id, Number(data) || 0] as const)
      )
    );
    setMap(Object.fromEntries(results));
    setLoading(false);
  }, [equipmentIds.join(','), startDate, endDate, excludeContractId]);

  useEffect(() => { refresh(); }, [refresh]);

  return { reservedMap: map, loading, refresh };
}
