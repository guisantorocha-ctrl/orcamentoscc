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

// Module-level cache so roles survive navigation and transient network errors.
let cachedUserId: string | null = null;
let cachedRoles: AppRole[] | null = null;
let inFlight: Promise<AppRole[]> | null = null;

async function fetchRoles(userId: string, attempt = 0): Promise<AppRole[]> {
  const { data, error } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);

  if (error) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      return fetchRoles(userId, attempt + 1);
    }
    throw error;
  }
  return (data ?? []).map((r: any) => r.role as AppRole);
}

export function useUserRole() {
  const { user, loading: authLoading } = useAuth();
  const sameUser = !!user && cachedUserId === user.id;
  const [roles, setRoles] = useState<AppRole[]>(sameUser && cachedRoles ? cachedRoles : []);
  const [loading, setLoading] = useState(!(sameUser && cachedRoles));

  const load = useCallback(async (force = false) => {
    if (!user) {
      if (!authLoading) {
        cachedUserId = null;
        cachedRoles = null;
        setRoles([]);
        setLoading(false);
      }
      return;
    }

    if (!force && cachedUserId === user.id && cachedRoles) {
      setRoles(cachedRoles);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      if (!inFlight || force) {
        inFlight = fetchRoles(user.id);
      }
      const result = await inFlight;
      cachedUserId = user.id;
      cachedRoles = result;
      setRoles(result);
    } catch {
      // Keep previous roles on transient failure instead of locking the user out.
      if (cachedUserId === user.id && cachedRoles) setRoles(cachedRoles);
    } finally {
      inFlight = null;
      setLoading(false);
    }
  }, [user, authLoading]);

  useEffect(() => { load(); }, [load]);

  const isAdmin = roles.includes('admin');
  const hasRole = (r: AppRole) => roles.includes(r);
  const canAccess = (mod: ModuleKey) =>
    isAdmin || ACCESS[mod].some((r) => roles.includes(r));

  return {
    roles,
    loading: loading || authLoading,
    isAdmin,
    hasRole,
    canAccess,
    reload: () => load(true),
  };
}
