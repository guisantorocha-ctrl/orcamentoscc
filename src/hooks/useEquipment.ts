import { useState, useEffect, useCallback } from 'react';
import { Equipment, StoreSettings, ThemeColors } from '@/types/equipment';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

type EquipmentRuntimeCache = {
  userId: string;
  equipments: Equipment[];
  settings: StoreSettings;
  settingsId: string | null;
};

let runtimeCache: EquipmentRuntimeCache | null = null;

export function invalidateEquipmentSettingsCache() {
  runtimeCache = null;
}

function getRuntimeCache(userId?: string | null) {
  if (!runtimeCache) return null;
  if (userId && runtimeCache.userId !== userId) return null;
  return runtimeCache;
}

function setRuntimeCache(userId: string | undefined, data: Omit<EquipmentRuntimeCache, 'userId'>) {
  if (!userId) return;
  runtimeCache = { userId, ...data };
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Locadora de Equipamentos',
  whatsappNumber: '',
  currency: 'R$',
  globalDiscount: 0,
  applyDiscountToSale: false,
  bgRemovalMethod: 'removebg',
  cardStyle: 'modern',
};

function defaultSettingsRow(userId: string) {
  return {
    user_id: userId,
    store_name: DEFAULT_SETTINGS.storeName,
    whatsapp_number: DEFAULT_SETTINGS.whatsappNumber,
    currency: DEFAULT_SETTINGS.currency,
    global_discount: DEFAULT_SETTINGS.globalDiscount ?? 0,
    bg_removal_method: DEFAULT_SETTINGS.bgRemovalMethod ?? 'removebg',
    card_style: DEFAULT_SETTINGS.cardStyle ?? 'modern',
    apply_discount_to_sale: DEFAULT_SETTINGS.applyDiscountToSale ?? false,
  };
}

// Map DB row → Equipment
function rowToEquipment(row: Record<string, unknown>): Equipment {
  return {
    id: row.id as string,
    code: (row.code as string) ?? undefined,
    name: row.name as string,
    description: (row.description as string) ?? '',
    category: (row.category as string) ?? '',
    image: (row.image as string | null) ?? null,
    unit: (row.unit as string) ?? 'un',
    available: (row.available as boolean) ?? true,
    stockQuantity: Number(row.stock_quantity ?? 1),
    sortOrder: (row.sort_order as number) ?? 0,
    itemType: ((row.item_type as string) === 'sale' ? 'sale' : 'rental'),
    salePrice: Number(row.sale_price) || 0,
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
    code: eq.code ?? null,
    name: eq.name,
    description: eq.description,
    category: eq.category,
    image: eq.image,
    unit: eq.unit,
    available: eq.available,
    stock_quantity: eq.stockQuantity ?? 1,
    sort_order: eq.sortOrder ?? 0,
    item_type: eq.itemType ?? 'rental',
    sale_price: eq.salePrice ?? 0,
    price_daily: eq.prices.daily,
    price_weekly: eq.prices.weekly,
    price_biweekly: eq.prices.biweekly,
    price_monthly: eq.prices.monthly,
    updated_at: new Date().toISOString(),
  };
}

// Map DB row → StoreSettings
export function rowToSettings(row: Record<string, unknown>): StoreSettings {
  const discount = Number(row.global_discount);
  return {
    storeName: (row.store_name as string) ?? DEFAULT_SETTINGS.storeName,
    operationalMessages: (row.operational_messages as StoreSettings['operationalMessages']) ?? {},
    companyProfile: (row.company_profile as StoreSettings['companyProfile']) ?? {},
    contractTermsConfig: (row.contract_terms as StoreSettings['contractTermsConfig']) ?? {},
    rentalRules: (row.rental_rules as StoreSettings['rentalRules']) ?? {},
    logisticsSettings: (row.logistics_settings as StoreSettings['logisticsSettings']) ?? {},
    paymentPreferences: (row.payment_preferences as StoreSettings['paymentPreferences']) ?? {},
    whatsappNumber: (row.whatsapp_number as string) ?? '',
    currency: (row.currency as string) ?? 'R$',
    messageTemplate: (row.message_template as string) ?? undefined,
    saleMessageTemplate: (row.sale_message_template as string) ?? undefined,
    globalDiscount: Number.isFinite(discount) ? discount : 0,
    applyDiscountToSale: (row.apply_discount_to_sale as boolean) ?? false,
    logoUrl: (row.logo_url as string) ?? undefined,
    quoteTemplate: (row.quote_template as string) ?? undefined,
    saleQuoteTemplate: (row.sale_quote_template as string) ?? undefined,
    themeColors: (row.theme_colors as ThemeColors) ?? undefined,
    bgRemovalMethod: (row.bg_removal_method as string as StoreSettings['bgRemovalMethod']) ?? 'removebg',
    cardStyle: (row.card_style as string as StoreSettings['cardStyle']) ?? 'modern',
  };
}

// Apply ThemeColors to CSS variables
export function applyThemeColors(colors?: ThemeColors) {
  if (!colors) return;
  const root = document.documentElement;
  if (colors.primary) root.style.setProperty('--primary', colors.primary);
  if (colors.background) root.style.setProperty('--background', colors.background);
  if (colors.card) {
    root.style.setProperty('--card', colors.card);
    root.style.setProperty('--popover', colors.card);
  }
  if (colors.priceDaily) root.style.setProperty('--price-daily', colors.priceDaily);
  if (colors.priceWeekly) root.style.setProperty('--price-weekly', colors.priceWeekly);
  if (colors.priceBiweekly) root.style.setProperty('--price-biweekly', colors.priceBiweekly);
  if (colors.priceMonthly) root.style.setProperty('--price-monthly', colors.priceMonthly);
}

export function useEquipment() {
  const { user, loading: authLoading } = useAuth();
  const cached = getRuntimeCache(user?.id);
  const [equipments, setEquipments] = useState<Equipment[]>(() => cached?.equipments ?? []);
  const [settings, setSettings] = useState<StoreSettings>(() => cached?.settings ?? DEFAULT_SETTINGS);
  const [settingsId, setSettingsId] = useState<string | null>(() => cached?.settingsId ?? null);
  const [isLoaded, setIsLoaded] = useState(() => Boolean(cached));
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    if (authLoading) return;

    if (!user) {
      setEquipments([]);
      setSettings(DEFAULT_SETTINGS);
      setSettingsId(null);
      setIsLoaded(true);
      return;
    }

    const cachedForUser = getRuntimeCache(user.id);
    if (cachedForUser) {
      setEquipments(cachedForUser.equipments);
      setSettings(cachedForUser.settings);
      setSettingsId(cachedForUser.settingsId);
      applyThemeColors(cachedForUser.settings.themeColors);
      setIsLoaded(true);
      return;
    }

    try {
      const [{ data: eqData, error: eqError }, { data: settData, error: settError }] = await Promise.all([
        supabase.from('equipments').select('*').order('sort_order').order('created_at'),
        supabase.from('store_settings').select('*').eq('user_id', user.id).limit(1),
      ]);

      if (eqError) throw eqError;
      if (settError) throw settError;

      const nextEquipments = eqData ? eqData.map(rowToEquipment) : [];
      let nextSettings = DEFAULT_SETTINGS;
      let nextSettingsId: string | null = null;

      if (eqData) {
        setEquipments(nextEquipments);
      }

      if (settData && settData.length > 0) {
        const s = rowToSettings(settData[0] as Record<string, unknown>);
        nextSettings = s;
        nextSettingsId = settData[0].id as string;
        setSettings(s);
        setSettingsId(nextSettingsId);
        applyThemeColors(s.themeColors);
      } else if (settData && settData.length === 0) {
        const { data: inserted, error: insertError } = await supabase
          .from('store_settings')
          .insert([defaultSettingsRow(user.id) as any])
          .select()
          .single();
        if (insertError) throw insertError;
        if (inserted) {
          nextSettings = rowToSettings(inserted as Record<string, unknown>);
          nextSettingsId = inserted.id as string;
          setSettings(nextSettings);
          setSettingsId(nextSettingsId);
        }
      }

      setRuntimeCache(user.id, {
        equipments: nextEquipments,
        settings: nextSettings,
        settingsId: nextSettingsId,
      });
    } catch (error: any) {
      console.error('Error loading equipment data:', error);
    } finally {
      setIsLoaded(true);
    }
  }, [authLoading, user]);

  useEffect(() => {
    load();
  }, [load]);

  const addEquipment = useCallback(async (eq: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>) => {
    try {
      // Assign next sort_order
      const maxOrder = equipments.reduce((m, e) => Math.max(m, e.sortOrder ?? 0), 0);
      const row = { ...equipmentToRow(eq), sort_order: maxOrder + 1, user_id: user.id };
      const { data, error } = await supabase
        .from('equipments')
        .insert([row])
        .select()
        .single();

      if (error) throw error;

      if (data) {
        const newEq = rowToEquipment(data as Record<string, unknown>);
        setEquipments(prev => {
          const next = [...prev, newEq];
          setRuntimeCache(user?.id, { equipments: next, settings, settingsId });
          return next;
        });
        return newEq;
      }
    } catch (error: any) {
      console.error('Error adding equipment:', error);
    }
    return null;
  }, [equipments, settings, settingsId, user]);

  const updateEquipment = useCallback(async (id: string, data: Partial<Equipment>) => {
    try {
      const updateObj: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (data.name !== undefined) updateObj.name = data.name;
      if (data.code !== undefined) updateObj.code = data.code || null;
      if (data.description !== undefined) updateObj.description = data.description;
      if (data.category !== undefined) updateObj.category = data.category;
      if (data.image !== undefined) updateObj.image = data.image;
      if (data.unit !== undefined) updateObj.unit = data.unit;
      if (data.available !== undefined) updateObj.available = data.available;
      if (data.stockQuantity !== undefined) updateObj.stock_quantity = data.stockQuantity;
      if (data.itemType !== undefined) updateObj.item_type = data.itemType;
      if (data.salePrice !== undefined) updateObj.sale_price = data.salePrice;
      if (data.prices) {
        if (data.prices.daily !== undefined) updateObj.price_daily = data.prices.daily;
        if (data.prices.weekly !== undefined) updateObj.price_weekly = data.prices.weekly;
        if (data.prices.biweekly !== undefined) updateObj.price_biweekly = data.prices.biweekly;
        if (data.prices.monthly !== undefined) updateObj.price_monthly = data.prices.monthly;
      }

      const { data: updated, error } = await supabase
        .from('equipments')
        .update(updateObj as any)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;

      if (updated) {
        const eq = rowToEquipment(updated as Record<string, unknown>);
        setEquipments(prev => {
          const next = prev.map(e => e.id === id ? eq : e);
          setRuntimeCache(user?.id, { equipments: next, settings, settingsId });
          return next;
        });
      }
    } catch (error: any) {
      console.error('Error updating equipment:', error);
    }
  }, [settings, settingsId, user]);

  const deleteEquipment = useCallback(async (id: string) => {
    try {
      const { error } = await supabase.from('equipments').delete().eq('id', id);
      if (error) throw error;
      setEquipments(prev => {
        const next = prev.filter(e => e.id !== id);
        setRuntimeCache(user?.id, { equipments: next, settings, settingsId });
        return next;
      });
    } catch (error: any) {
      console.error('Error deleting equipment:', error);
    }
  }, [settings, settingsId, user]);

  const updateSettings = useCallback(async (data: Partial<StoreSettings>) => {
    if (!user) return;
    
    // Optimistic update
    const previousSettings = settings;
    const merged = { ...settings, ...data };
    setSettings(merged);
    setRuntimeCache(user.id, { equipments, settings: merged, settingsId });
    applyThemeColors(merged.themeColors);
    
    setIsSaving(true);
    try {
      const row: Record<string, any> = {
        store_name: merged.storeName,
        whatsapp_number: merged.whatsappNumber,
        currency: merged.currency,
        message_template: merged.messageTemplate ?? null,
        sale_message_template: merged.saleMessageTemplate ?? null,
        global_discount: merged.globalDiscount ?? 0,
        apply_discount_to_sale: merged.applyDiscountToSale ?? false,
        logo_url: merged.logoUrl ?? null,
        quote_template: merged.quoteTemplate ?? null,
        sale_quote_template: merged.saleQuoteTemplate ?? null,
        theme_colors: merged.themeColors ?? null,
        bg_removal_method: merged.bgRemovalMethod ?? 'removebg',
        card_style: merged.cardStyle ?? 'modern',
      };

      if (settingsId) {
        const { data: updated, error } = await supabase
          .from('store_settings')
          .update(row as any)
          .eq('id', settingsId)
          .select()
          .single();
        if (error) throw error;
        if (updated) {
          const s = rowToSettings(updated as Record<string, unknown>);
          setSettings(s);
          setSettingsId(updated.id as string);
          setRuntimeCache(user.id, { equipments, settings: s, settingsId: updated.id as string });
          applyThemeColors(s.themeColors);
        }
      } else {
        const { data: inserted, error } = await supabase
          .from('store_settings')
          .upsert([{ ...row, user_id: user.id }], { onConflict: 'user_id' })
          .select()
          .single();
        if (error) throw error;
        if (inserted) {
          const s = rowToSettings(inserted as Record<string, unknown>);
          setSettings(s);
          setSettingsId(inserted.id as string);
          setRuntimeCache(user.id, { equipments, settings: s, settingsId: inserted.id as string });
        }
      }
    } catch (error: any) {
      console.error('Error updating settings:', error);
      // Rollback on error
      setSettings(previousSettings);
      setRuntimeCache(user.id, { equipments, settings: previousSettings, settingsId });
      applyThemeColors(previousSettings.themeColors);
      throw error;
    } finally {
      setIsSaving(false);
    }
  }, [settings, settingsId, user]);

  const reorderEquipments = useCallback(async (orderedIds: string[]) => {
    try {
      // Optimistically update local state
      const idToIndex = new Map(orderedIds.map((id, i) => [id, i]));
      setEquipments(prev => {
        const reordered = [...prev].sort((a, b) => {
          const ai = idToIndex.get(a.id) ?? 0;
          const bi = idToIndex.get(b.id) ?? 0;
          return ai - bi;
        });
        const next = reordered.map((eq, i) => ({ ...eq, sortOrder: i }));
        setRuntimeCache(user?.id, { equipments: next, settings, settingsId });
        return next;
      });

      // Persist to DB
      const updates = orderedIds.map((id, i) =>
        supabase.from('equipments').update({ sort_order: i, updated_at: new Date().toISOString() }).eq('id', id)
      );
      const results = await Promise.all(updates);
      const errors = results.filter(r => r.error).map(r => r.error);
      if (errors.length > 0) throw errors[0];
    } catch (error: any) {
      console.error('Error reordering equipments:', error);
      // Rollback or refresh could be implemented here
    }
  }, [settings, settingsId, user]);

  const bulkUpdatePrices = useCallback(async (updates: Array<{ name: string; code?: string; prices?: Partial<Equipment['prices']>; salePrice?: number; stock?: number; itemType?: Equipment['itemType'] }>) => {
    const promises = updates.map(u => {
      const pricePayload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (u.prices?.daily !== undefined) pricePayload.price_daily = u.prices.daily;
      if (u.prices?.weekly !== undefined) pricePayload.price_weekly = u.prices.weekly;
      if (u.prices?.biweekly !== undefined) pricePayload.price_biweekly = u.prices.biweekly;
      if (u.prices?.monthly !== undefined) pricePayload.price_monthly = u.prices.monthly;
      if (u.salePrice !== undefined) pricePayload.sale_price = u.salePrice;
      if (u.stock !== undefined) pricePayload.stock_quantity = Math.max(0, Math.floor(u.stock));
      if (u.itemType !== undefined) pricePayload.item_type = u.itemType;

      // Only price fields? skip if nothing to update besides timestamp
      if (Object.keys(pricePayload).length === 1) return Promise.resolve({ error: null });

      // Match by code first (exact), fallback to name (ilike)
      if (u.code) {
        return supabase.from('equipments').update(pricePayload as any).eq('code', u.code.trim());
      }
      return supabase.from('equipments').update(pricePayload as any).ilike('name', u.name.trim());
    });
    await Promise.all(promises);

    // Refresh
    const { data } = await supabase.from('equipments').select('*').order('sort_order').order('created_at');
    if (data) {
      const next = data.map(rowToEquipment);
      setEquipments(next);
      setRuntimeCache(user?.id, { equipments: next, settings, settingsId });
    }
  }, [settings, settingsId, user]);

  const importEquipments = useCallback(async (newEquipments: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>[]) => {
    // Instead of deleting all (which would delete other users' additions in a shared DB),
    // we just insert the new ones. If duplication logic is needed, upsert by 'code' could be used.
    const rows = newEquipments.map((eq, i) => ({ ...equipmentToRow(eq), sort_order: i, user_id: user.id }));
    const { data, error } = await supabase.from('equipments').insert(rows).select();
    if (error) throw error;
    if (data) setEquipments(prev => {
      const next = [...prev, ...data.map(rowToEquipment)];
      setRuntimeCache(user?.id, { equipments: next, settings, settingsId });
      return next;
    });
  }, [settings, settingsId, user]);

  const saveEquipments = useCallback(async (newEquipments: Equipment[]) => {
    // Warning: Full save usually overwrites. In a shared context, we should be careful.
    // For now, we'll just upsert to avoid deleting what others might have added.
    const rows = newEquipments.map((eq, i) => ({
      ...equipmentToRow(eq),
      id: eq.id,
      sort_order: i,
      user_id: user.id,
    }));
    const { data, error } = await supabase.from('equipments').upsert(rows).select();
    if (error) throw error;
    if (data) {
      const next = data.map(rowToEquipment);
      setEquipments(next);
      setRuntimeCache(user?.id, { equipments: next, settings, settingsId });
    }
  }, [settings, settingsId, user]);

  return {
    equipments,
    settings,
    isLoaded,
    addEquipment,
    updateEquipment,
    deleteEquipment,
    updateSettings,
    reorderEquipments,
    bulkUpdatePrices,
    importEquipments,
    saveEquipments,
    refreshData: load,
    isSaving,
  };
}
