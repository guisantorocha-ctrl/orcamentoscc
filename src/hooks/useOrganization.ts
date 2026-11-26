// @ts-ignore
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { accessFor } from '@/lib/subscription';

export interface Organization {
  id: string; name: string; cnpj: string | null; owner_id: string; plan: string; status: string;
  trial_ends_at: string; paid_until: string | null; payment_notified_at: string | null; created_at: string;
}
export interface PlatformSettings { pix_key: string | null; pix_name: string | null; pix_city: string | null; prices: Record<string, number> }

export function useOrganization() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['my-org', user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const [{ data: mem }, { data: padmin }, { data: settings }] = await Promise.all([
        supabase.from('organization_members').select('org_id, role').eq('user_id', user!.id).maybeSingle(),
        supabase.from('platform_admins').select('user_id').eq('user_id', user!.id).maybeSingle(),
        supabase.from('platform_settings').select('pix_key,pix_name,pix_city,prices').eq('id', 1).maybeSingle(),
      ]);
      let org: Organization | null = null;
      if (mem) {
        const { data } = await supabase.from('organizations').select('*').eq('id', mem.org_id).maybeSingle();
        org = data as Organization | null;
      }
      return { org, role: (mem?.role as string) || null, isPlatformAdmin: !!padmin, settings: settings as unknown as PlatformSettings | null };
    },
  });
  const d = q.data;
  return {
    loading: q.isLoading,
    org: d?.org ?? null,
    isOwner: d?.role === 'owner',
    isPlatformAdmin: !!d?.isPlatformAdmin,
    settings: d?.settings ?? null,
    access: d?.org ? accessFor(d.org) : null,
    refresh: () => qc.invalidateQueries({ queryKey: ['my-org'] }),
  };
}
