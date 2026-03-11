import { useState, useEffect, useCallback } from 'react';
import { Equipment, StoreSettings } from '@/types/equipment';
import { supabase } from '@/integrations/supabase/client';

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Locadora de Equipamentos',
  whatsappNumber: '',
  currency: 'R$',
};

// Map DB row → Equipment
function rowToEquipment(row: Record<string, unknown>): Equipment {
  return {
    id: row.id as string,
    name: row.name as string,
    description: (row.description as string) ?? '',
    category: (row.category as string) ?? '',
    image: (row.image as string | null) ?? null,
    unit: (row.unit as string) ?? 'un',
    available: (row.available as boolean) ?? true,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    prices: {
      daily: Number(row.price_daily) ?? 0,
      weekly: Number(row.price_weekly) ?? 0,
      biweekly: Number(row.price_biweekly) ?? 0,
      monthly: Number(row.price_monthly) ?? 0,
    },
  };
}

// Map Equipment → DB insert/update object
function equipmentToRow(eq: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>) {
  return {
    name: eq.name,
    description: eq.description,
    category: eq.category,
    image: eq.image,
    unit: eq.unit,
    available: eq.available,
    price_daily: eq.prices.daily,
    price_weekly: eq.prices.weekly,
    price_biweekly: eq.prices.biweekly,
    price_monthly: eq.prices.monthly,
    updated_at: new Date().toISOString(),
  };
}

// Map DB row → StoreSettings
function rowToSettings(row: Record<string, unknown>): StoreSettings {
  return {
    storeName: (row.store_name as string) ?? DEFAULT_SETTINGS.storeName,
    whatsappNumber: (row.whatsapp_number as string) ?? '',
    currency: (row.currency as string) ?? 'R$',
    messageTemplate: (row.message_template as string) ?? undefined,
    globalDiscount: Number(row.global_discount) ?? 0,
    logoUrl: (row.logo_url as string) ?? undefined,
    quoteTemplate: (row.quote_template as string) ?? undefined,
  };
}

export function useEquipment() {
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    async function load() {
      const [{ data: eqData }, { data: settData }] = await Promise.all([
        supabase.from('equipments').select('*').order('created_at'),
        supabase.from('store_settings').select('*').limit(1),
      ]);

      if (eqData) {
        setEquipments(eqData.map(rowToEquipment));
      }

      if (settData && settData.length > 0) {
        setSettings(rowToSettings(settData[0] as Record<string, unknown>));
        setSettingsId(settData[0].id as string);
      }

      setIsLoaded(true);
    }
    load();
  }, []);

  const addEquipment = useCallback(async (eq: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>) => {
    const { data, error } = await supabase
      .from('equipments')
      .insert([equipmentToRow(eq)])
      .select()
      .single();

    if (!error && data) {
      const newEq = rowToEquipment(data as Record<string, unknown>);
      setEquipments(prev => [...prev, newEq]);
      return newEq;
    }
    return null;
  }, []);

  const updateEquipment = useCallback(async (id: string, data: Partial<Equipment>) => {
    const updateObj: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (data.name !== undefined) updateObj.name = data.name;
    if (data.description !== undefined) updateObj.description = data.description;
    if (data.category !== undefined) updateObj.category = data.category;
    if (data.image !== undefined) updateObj.image = data.image;
    if (data.unit !== undefined) updateObj.unit = data.unit;
    if (data.available !== undefined) updateObj.available = data.available;
    if (data.prices) {
      if (data.prices.daily !== undefined) updateObj.price_daily = data.prices.daily;
      if (data.prices.weekly !== undefined) updateObj.price_weekly = data.prices.weekly;
      if (data.prices.biweekly !== undefined) updateObj.price_biweekly = data.prices.biweekly;
      if (data.prices.monthly !== undefined) updateObj.price_monthly = data.prices.monthly;
    }

    const { data: updated, error } = await supabase
      .from('equipments')
      .update(updateObj)
      .eq('id', id)
      .select()
      .single();

    if (!error && updated) {
      const eq = rowToEquipment(updated as Record<string, unknown>);
      setEquipments(prev => prev.map(e => e.id === id ? eq : e));
    }
  }, []);

  const deleteEquipment = useCallback(async (id: string) => {
    const { error } = await supabase.from('equipments').delete().eq('id', id);
    if (!error) {
      setEquipments(prev => prev.filter(e => e.id !== id));
    }
  }, []);

  const updateSettings = useCallback(async (data: Partial<StoreSettings>) => {
    const merged = { ...settings, ...data };
    const row = {
      store_name: merged.storeName,
      whatsapp_number: merged.whatsappNumber,
      currency: merged.currency,
      message_template: merged.messageTemplate ?? null,
      global_discount: merged.globalDiscount ?? 0,
      logo_url: merged.logoUrl ?? null,
      quote_template: merged.quoteTemplate ?? null,
    };

    if (settingsId) {
      await supabase.from('store_settings').update(row).eq('id', settingsId);
    } else {
      const { data: inserted } = await supabase.from('store_settings').insert([row]).select().single();
      if (inserted) setSettingsId(inserted.id as string);
    }
    setSettings(merged);
  }, [settings, settingsId]);

  const bulkUpdatePrices = useCallback(async (updates: Array<{ name: string; prices: Partial<Equipment['prices']> }>) => {
    const promises = updates.map(u =>
      supabase.from('equipments').update({
        ...(u.prices.daily !== undefined && { price_daily: u.prices.daily }),
        ...(u.prices.weekly !== undefined && { price_weekly: u.prices.weekly }),
        ...(u.prices.biweekly !== undefined && { price_biweekly: u.prices.biweekly }),
        ...(u.prices.monthly !== undefined && { price_monthly: u.prices.monthly }),
        updated_at: new Date().toISOString(),
      }).ilike('name', u.name.trim())
    );
    await Promise.all(promises);

    // Refresh
    const { data } = await supabase.from('equipments').select('*').order('created_at');
    if (data) setEquipments(data.map(rowToEquipment));
  }, []);

  const importEquipments = useCallback(async (newEquipments: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>[]) => {
    // Clear existing and insert new
    await supabase.from('equipments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    const rows = newEquipments.map(equipmentToRow);
    const { data } = await supabase.from('equipments').insert(rows).select();
    if (data) setEquipments(data.map(rowToEquipment));
  }, []);

  const saveEquipments = useCallback(async (newEquipments: Equipment[]) => {
    // Replace all
    await supabase.from('equipments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    const rows = newEquipments.map(eq => ({
      ...equipmentToRow(eq),
      created_at: eq.createdAt,
    }));
    const { data } = await supabase.from('equipments').insert(rows).select();
    if (data) setEquipments(data.map(rowToEquipment));
  }, []);

  return {
    equipments,
    settings,
    isLoaded,
    addEquipment,
    updateEquipment,
    deleteEquipment,
    updateSettings,
    bulkUpdatePrices,
    importEquipments,
    saveEquipments,
  };
}
