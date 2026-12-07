import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { AppRole } from '@/hooks/useUserRole';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Loader2, UserCog, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { NotificationsBell } from '@/components/NotificationsBell';

interface UserRow {
  id: string;
  email: string;
  created_at: string;
  roles: string[];
}

const ALL_ROLES: AppRole[] = ['admin', 'vendedor', 'financeiro', 'operacional', 'motorista'];

const ROLE_STYLE: Record<AppRole, string> = {
  admin: 'bg-primary/20 text-primary border-primary/40',
  vendedor: 'bg-blue-500/20 text-blue-400 border-blue-500/40',
  financeiro: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
  operacional: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
  motorista: 'bg-sky-500/20 text-sky-400 border-sky-500/40',
};

export default function UsersPage() {
  const { user: current } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as any).rpc('admin_list_users');
    if (error) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
      setUsers([]);
    } else {
      setUsers((data ?? []) as UserRow[]);
    }
    setLoading(false);
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const toggleRole = async (userId: string, role: AppRole, has: boolean) => {
    if (role === 'motorista' && !has && !confirm('O perfil motorista é exclusivo. Os demais acessos desta conta serão removidos. Continuar?')) return;
    const key = `${userId}:${role}`;
    setBusyKey(key);
    const { error } = await (supabase as any).rpc('admin_set_user_role', {
      _user_id: userId,
      _role: role,
      _grant: !has,
    });
    setBusyKey(null);
    if (error) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
      return;
    }
    toast({ title: has ? 'Papel removido' : 'Papel concedido' });
    load();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/">
              <Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button>
            </Link>
            <div className="flex items-center gap-2">
              <UserCog className="w-5 h-5 text-primary" />
              <div>
                <h1 className="text-lg font-black uppercase tracking-tight">Usuários & Permissões</h1>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Gerencie os papéis de acesso
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <Button variant="ghost" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        <Card className="p-4 text-xs text-muted-foreground bg-muted/20">
          <p>
            Cada usuário pode ter um ou mais papéis. O admin vê e faz tudo.
            Os demais perfis só acessam seus módulos:
            <span className="text-blue-400"> vendedor</span> (clientes, orçamentos),
            <span className="text-emerald-400"> financeiro</span> (faturas, dashboard),
            <span className="text-amber-400"> operacional</span> (devoluções),
            <span className="text-sky-400"> motorista</span> (apenas o app do motorista, sem contratos, clientes ou faturas).
            O catálogo é visível para a equipe, exceto motoristas. O perfil motorista é exclusivo; ao concedê-lo, os outros papéis da conta são removidos.
          </p>
        </Card>

        {users.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            Nenhum usuário encontrado.
          </Card>
        ) : (
          <div className="space-y-3">
            {users.map((u) => (
              <Card key={u.id} className="p-4">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold truncate">{u.email}</p>
                      {u.id === current?.id && (
                        <Badge variant="secondary" className="text-[9px] uppercase">Você</Badge>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">
                      Cadastrado em {format(new Date(u.created_at), 'dd/MM/yyyy')}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {u.roles.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Sem papéis atribuídos</span>
                      ) : (
                        u.roles.map((r) => (
                          <span
                            key={r}
                            className={`text-[10px] px-2 py-0.5 rounded border uppercase font-bold ${
                              ROLE_STYLE[r as AppRole] || 'bg-muted text-foreground'
                            }`}
                          >
                            {r}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3 md:min-w-[420px]">
                    {ALL_ROLES.map((role) => {
                      const has = u.roles.includes(role);
                      const key = `${u.id}:${role}`;
                      const busy = busyKey === key;
                      return (
                        <label
                          key={role}
                          className="flex items-center gap-2 text-xs bg-muted/30 rounded-md px-2 py-1.5 cursor-pointer hover:bg-muted/50 transition-colors"
                        >
                          <Checkbox
                            checked={has}
                            disabled={busy}
                            onCheckedChange={() => toggleRole(u.id, role, has)}
                          />
                          <span className="uppercase font-bold tracking-wide">{role}</span>
                          {busy && <Loader2 className="w-3 h-3 animate-spin ml-auto" />}
                        </label>
                      );
                    })}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
