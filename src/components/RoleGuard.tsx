import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useUserRole, ModuleKey } from '@/hooks/useUserRole';
import { Loader2, ShieldOff, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';

interface Props {
  module: ModuleKey;
  children: ReactNode;
}

export function RoleGuard({ module, children }: Props) {
  const { loading, canAccess, roles, reload } = useUserRole();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-primary">
        <Loader2 className="w-10 h-10 animate-spin" />
      </div>
    );
  }

  if (!canAccess(module)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6 text-center gap-4">
        <ShieldOff className="w-12 h-12 text-red-500" />
        <h1 className="text-xl font-black uppercase tracking-tight">Acesso restrito</h1>
        <p className="text-sm text-muted-foreground max-w-sm">
          {roles.length === 0
            ? 'Não foi possível carregar suas permissões. Tente novamente.'
            : 'Seu perfil não tem permissão para acessar este módulo. Fale com o administrador.'}
        </p>
        <div className="flex gap-2">
          <Button variant="default" size="sm" onClick={() => reload()}>
            <RefreshCw className="w-4 h-4 mr-2" /> Tentar novamente
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link to="/">Voltar ao início</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
