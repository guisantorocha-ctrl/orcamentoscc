import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { invalidateEquipmentSettingsCache, rowToSettings } from '@/hooks/useEquipment';
import { StoreSettings } from '@/types/equipment';
import { validateCompanyProfile, validateContractTerms, validateLogisticsSettings, validatePaymentPreferences, validateRentalRules } from '@/lib/storeConfiguration';
import { validateOperationalMessages } from '@/lib/operationalMessages';
import type { Database } from '@/integrations/supabase/types';

type SettingsUpdate = Database['public']['Tables']['store_settings']['Update'];

export function useStoreConfiguration() {
  const { user } = useAuth();
  const client = useQueryClient();
  const key = ['store-configuration', user?.id];
  const query = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('store_settings').select('*').eq('user_id', user!.id).maybeSingle();
      if (error) throw error;
      return rowToSettings((data ?? {}) as Record<string, unknown>);
    },
  });
  const mutation = useMutation({
    mutationFn: async (patch: Partial<StoreSettings>) => {
      if (!user) throw new Error('Entre novamente para salvar as configurações.');
      const validation = (patch.operationalMessages && validateOperationalMessages(patch.operationalMessages)) || (patch.companyProfile && validateCompanyProfile(patch.companyProfile)) || (patch.paymentPreferences && validatePaymentPreferences(patch.paymentPreferences)) || (patch.rentalRules && validateRentalRules(patch.rentalRules)) || (patch.contractTermsConfig && validateContractTerms(patch.contractTermsConfig)) || (patch.logisticsSettings && validateLogisticsSettings(patch.logisticsSettings));
      if (validation) throw new Error(validation);
      const row: SettingsUpdate = {};
      const fields = {
        operationalMessages: 'operational_messages', storeName: 'store_name', whatsappNumber: 'whatsapp_number', logoUrl: 'logo_url', currency: 'currency',
        messageTemplate: 'message_template', saleMessageTemplate: 'sale_message_template',
        quoteTemplate: 'quote_template', saleQuoteTemplate: 'sale_quote_template', globalDiscount: 'global_discount',
        applyDiscountToSale: 'apply_discount_to_sale', themeColors: 'theme_colors', bgRemovalMethod: 'bg_removal_method',
        cardStyle: 'card_style', companyProfile: 'company_profile', paymentPreferences: 'payment_preferences', rentalRules: 'rental_rules', contractTermsConfig: 'contract_terms', logisticsSettings: 'logistics_settings',
      } as const;
      for (const [field, column] of Object.entries(fields)) {
        if (field in patch) (row as Record<string, unknown>)[column] = patch[field as keyof StoreSettings] ?? null;
      }
      const { data: existing, error: lookupError } = await supabase.from('store_settings').select('id').eq('user_id', user.id).maybeSingle();
      if (lookupError) throw lookupError;
      const result = existing
        ? await supabase.from('store_settings').update(row).eq('id', existing.id).eq('user_id', user.id).select('*').single()
        : await supabase.from('store_settings').insert({ ...row, user_id: user.id }).select('*').single();
      const { data, error } = result;
      if (error) throw error;
      return rowToSettings(data as Record<string, unknown>);
    },
    onSuccess: settings => {
      invalidateEquipmentSettingsCache();
      client.setQueryData(key, settings);
    },
  });
  return { ...query, save: mutation.mutateAsync, saving: mutation.isPending };
}