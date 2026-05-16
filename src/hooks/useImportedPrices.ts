import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export interface ImportedPriceRow {
  id: string;
  code?: string;
  name: string;
  priceDailyVal: number;
  priceWeeklyVal: number;
  priceBiweeklyVal: number;
  priceMonthlyVal: number;
}

function rowToImported(row: Record<string, unknown>): ImportedPriceRow {
  return {
    id: row.id as string,
    code: (row.code as string) || undefined,
    name: row.name as string,
    priceDailyVal: Number(row.price_daily) || 0,
    priceWeeklyVal: Number(row.price_weekly) || 0,
    priceBiweeklyVal: Number(row.price_biweekly) || 0,
    priceMonthlyVal: Number(row.price_monthly) || 0,
  };
}

export function useImportedPrices() {
  const [importedRows, setImportedRows] = useState<ImportedPriceRow[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    if (!user) {
      setImportedRows([]);
      return;
    }
    supabase.from('imported_price_rows').select('*').eq('user_id', user.id).then(({ data }) => {
      if (data) setImportedRows(data.map(r => rowToImported(r as Record<string, unknown>)));
      setIsLoaded(true);
    });
  }, [user]);

  const saveImportedRows = useCallback(async (rows: Array<{ code?: string; name: string; daily?: number; weekly?: number; biweekly?: number; monthly?: number }>) => {
    if (!user) return;
    // Clear old data (RLS handles only user's rows)
    await supabase.from('imported_price_rows').delete().eq('user_id', user.id);
    
    if (!rows.length) {
      setImportedRows([]);
      return;
    }

    const dbRows = rows.map(r => ({
      code: r.code || null,
      name: r.name,
      price_daily: r.daily ?? 0,
      price_weekly: r.weekly ?? 0,
      price_biweekly: r.biweekly ?? 0,
      price_monthly: r.monthly ?? 0,
      user_id: user.id
    }));

    const { data } = await supabase.from('imported_price_rows').insert(dbRows).select();
    if (data) setImportedRows(data.map(r => rowToImported(r as Record<string, unknown>)));
  }, [user]);

  const findByName = useCallback((query: string): ImportedPriceRow[] => {
    if (!query.trim()) return [];
    const q = query.toLowerCase().trim();
    return importedRows.filter(r =>
      r.name.toLowerCase().includes(q) || (r.code && r.code.toLowerCase().includes(q))
    );
  }, [importedRows]);

  const findByCode = useCallback((code: string): ImportedPriceRow | undefined => {
    if (!code.trim()) return undefined;
    return importedRows.find(r => r.code && r.code.trim().toLowerCase() === code.trim().toLowerCase());
  }, [importedRows]);

  return { importedRows, isLoaded, saveImportedRows, findByName, findByCode };
}
