import { Link, useLocation } from 'react-router-dom';
import { Lock, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUserRole } from '@/hooks/useUserRole';
import { useOrganization } from '@/hooks/useOrganization';

const FREE_PATHS = ['/plano', '/plataforma', '/conta'];

export function SubscriptionGate({ children }: { children: React.ReactNode }) {
  const { org, access, isPlatformAdmin } = useOrganization();
  const { isDriverOnly } = useUserRole();
  const { pathname } = useLocation();
  if (!org || !access || isPlatformAdmin || FREE_PATHS.includes(pathname)) return <>{children}</>;

  if (access.state === 'blocked') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background">
        <div className="max-w-md text-center space-y-4 border border-border rounded-xl p-8 bg-card">
          <Lock className="w-10 h-10 mx-auto text-primary" />
          <h1 className="text-xl font-black uppercase">Acesso suspenso</h1>
          <p className="text-sm text-muted-foreground">
            {org.status === 'trial' ? 'O período de teste grátis terminou.' : 'A mensalidade do sistema está em aberto.'} Seus dados continuam guardados. Faça o pagamento para voltar a usar.
          </p>
          {isDriverOnly ? <p className="text-sm text-muted-foreground">Fale com o responsável da locadora.</p> : <Link to="/plano"><Button className="w-full">Ver plano e pagar com Pix</Button></Link>}
        </div>
      </div>
    );
  }
  return (
    <>
      {access.state === 'warning' && !isDriverOnly && (
        <Link to="/plano" className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold bg-primary/15 text-primary border-b border-primary/30">
          <AlertTriangle className="w-4 h-4" />
          {org.status === 'trial'
            ? `Teste grátis: ${Math.max(access.daysLeft, 0)} dia(s) restante(s). Toque para assinar.`
            : access.daysLeft < 0 ? 'Mensalidade vencida. Pague para evitar o bloqueio.' : `Mensalidade vence em ${access.daysLeft} dia(s).`}
        </Link>
      )}
      {children}
    </>
  );
}
