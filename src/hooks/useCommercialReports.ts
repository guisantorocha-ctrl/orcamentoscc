import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { useUserRole } from './useUserRole';
import type { Report, RecoveryPage, RecoveryClient } from '@/lib/commercialReports';

export async function fetchRecovery(days: number, search: string, offset: number, limit = 25): Promise<RecoveryPage> {
  const { data, error } = await supabase.rpc('recovery_clients', { _days: days, _search: search, _offset: offset, _limit: limit });
  if (error) throw error;
  return data as unknown as RecoveryPage;
}
export async function fetchRecoveryExport(days: number, search: string) {
  const rows: RecoveryClient[] = [];
  for (;;) {
    const page = await fetchRecovery(days, search, rows.length, 100);
    rows.push(...page.rows);
    if (rows.length >= page.total) return rows;
    if (!page.rows.length) throw new Error('A lista mudou durante a exportação. Atualize e tente novamente.');
  }
}
export function useCommercialReports(days: number, inactiveDays: number, search: string, page: number) {
  const { user } = useAuth();
  const { roles, canAccess } = useUserRole();
  const report = useQuery({
    queryKey: ['commercial-report', user?.id, roles, days], enabled: !!user && canAccess('reports'),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('commercial_report', { _days: days });
      if (error) throw error;
      return data as unknown as Report;
    }, staleTime: 60000, refetchOnMount: true,
  });
  const recovery = useQuery({
    queryKey: ['recovery-clients', user?.id, roles, inactiveDays, search, page],
    enabled: !!user && canAccess('crm'),
    queryFn: () => fetchRecovery(inactiveDays, search, page * 25), staleTime: 60000, refetchOnMount: true,
  });
  return { report, recovery };
}