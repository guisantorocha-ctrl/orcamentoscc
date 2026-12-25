import { createContext, createElement, ReactNode, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { isDriverOnly as driverOnly } from '@/lib/driverRules';

export type AppRole = 'admin' | 'vendedor' | 'financeiro' | 'operacional' | 'motorista';

export type ModuleKey =
  | 'catalog'
  | 'clients'
  | 'quotes'
  | 'returns'
  | 'finance'
  | 'dashboard'
  | 'reports'
  | 'crm'
  | 'users'
  | 'pickups'
  | 'driver';

// Access matrix: admin sees everything; other roles are scoped to their area.
const ACCESS: Record<ModuleKey, AppRole[]> = {
  catalog:   ['admin', 'vendedor', 'financeiro', 'operacional'],
  clients:   ['admin', 'vendedor'],
  quotes:    ['admin', 'vendedor'],
  returns:   ['admin', 'operacional'],
  finance:   ['admin', 'financeiro'],
  dashboard: ['admin', 'financeiro'],
  reports:   ['admin', 'financeiro', 'vendedor'],
  crm:       ['admin', 'vendedor'],
  users:     ['admin'],
  pickups:   ['admin', 'vendedor', 'operacional'],
  driver:    ['motorista'],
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

type UserRoleContextValue = {
  roles: AppRole[];
  loading: boolean;
  isAdmin: boolean;
  hasRole: (role: AppRole) => boolean;
  canAccess: (module: ModuleKey) => boolean;
  isDriverOnly: boolean;
  reload: () => Promise<void>;
};

const UserRoleContext = createContext<UserRoleContextValue | null>(null);

export function UserRoleProvider({ children }: { children: ReactNode }) {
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
  const isDriverOnly = driverOnly(roles);
  const hasRole = (r: AppRole) => roles.includes(r);
  const canAccess = (mod: ModuleKey) =>
    isAdmin || ACCESS[mod].some((r) => roles.includes(r));

  const value: UserRoleContextValue = {
    roles,
    loading: loading || authLoading,
    isAdmin,
    hasRole,
    canAccess,
    isDriverOnly,
    reload: () => load(true),
  };

  return createElement(UserRoleContext.Provider, { value }, children);
}

export function useUserRole() {
  const context = useContext(UserRoleContext);
  if (!context) throw new Error('useUserRole deve ser usado dentro de UserRoleProvider');
  return context;
}
