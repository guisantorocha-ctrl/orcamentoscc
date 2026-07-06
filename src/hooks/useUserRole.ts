import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export type AppRole = 'admin' | 'vendedor' | 'financeiro' | 'operacional';

export type ModuleKey =
  | 'catalog'
  | 'clients'
  | 'quotes'
  | 'returns'
  | 'finance'
  | 'dashboard'
  | 'users';

// Access matrix: admin sees everything; other roles are scoped to their area.
const ACCESS: Record<ModuleKey, AppRole[]> = {
  catalog:   ['admin', 'vendedor', 'financeiro', 'operacional'],
  clients:   ['admin', 'vendedor'],
  quotes:    ['admin', 'vendedor'],
  returns:   ['admin', 'operacional'],
  finance:   ['admin', 'financeiro'],
  dashboard: ['admin', 'financeiro'],
  users:     ['admin'],
};

export function useUserRole() {
  const { user } = useAuth();
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setRoles([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);
    setRoles((data ?? []).map((r: any) => r.role as AppRole));
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const isAdmin = roles.includes('admin');
  const hasRole = (r: AppRole) => roles.includes(r);
  const canAccess = (mod: ModuleKey) =>
    isAdmin || ACCESS[mod].some((r) => roles.includes(r));

  return { roles, loading, isAdmin, hasRole, canAccess, reload: load };
}
