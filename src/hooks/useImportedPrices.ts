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
  priceSaleVal: number;
  stockQuantity?: number;
  costPrice?: number;
  rowType: 'rental' | 'sale' | 'mixed';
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
    priceSaleVal: Number(row.price_sale) || 0,
    stockQuantity: row.stock_quantity == null ? undefined : Number(row.stock_quantity),
    costPrice: row.cost_price == null ? undefined : Number(row.cost_price),
    rowType: row.row_type === 'sale' ? 'sale' : row.row_type === 'mixed' ? 'mixed' : 'rental',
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

  const saveImportedRows = useCallback(async (rows: Array<{ code?: string; name: string; daily?: number; weekly?: number; biweekly?: number; monthly?: number; sale?: number; stock?: number; cost?: number; rowType?: 'rental' | 'sale' | 'mixed' }>) => {
    if (!user) return { ok: false as const, error: 'Usuário não autenticado' };
    if (!rows.length) return { ok: false as const, error: 'Nenhuma linha para salvar' };

    const dbRows = rows.map(r => ({
      code: r.code || null,
      name: r.name,
      price_daily: r.daily ?? 0,
      price_weekly: r.weekly ?? 0,
      price_biweekly: r.biweekly ?? 0,
      price_monthly: r.monthly ?? 0,
      price_sale: r.sale ?? 0,
      stock_quantity: r.stock ?? null,
      cost_price: r.cost ?? null,
      row_type: r.rowType ?? 'rental',
      user_id: user.id,
    }));

    // Insert FIRST — only purge the previous batch after we know the new one is safe.
    const { data, error: insertErr } = await supabase
      .from('imported_price_rows')
      .insert(dbRows)
      .select();

    if (insertErr || !data) {
      console.error('Erro ao salvar planilha:', insertErr);
      return { ok: false as const, error: insertErr?.message || 'Falha ao salvar planilha' };
    }

    const newIds = data.map(r => r.id as string);
    const { error: delErr } = await supabase
      .from('imported_price_rows')
      .delete()
      .eq('user_id', user.id)
      .not('id', 'in', `(${newIds.join(',')})`);

    if (delErr) console.warn('Falha ao limpar importação anterior:', delErr.message);

    setImportedRows(data.map(r => rowToImported(r as Record<string, unknown>)));
    return { ok: true as const, count: data.length };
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
