export type OrgStatus = 'trial' | 'active' | 'past_due' | 'blocked';
export interface OrgLike { status: OrgStatus | string; trial_ends_at: string; paid_until: string | null }
export type Access = { state: 'ok' | 'warning' | 'blocked'; daysLeft: number };

export const GRACE_DAYS = 5;
export const PLANS = [
  { key: 'basico', label: 'Básico', features: ['Catálogo e orçamentos', 'Contratos e faturas', 'Até 2 usuários'] },
  { key: 'profissional', label: 'Profissional', features: ['Tudo do Básico', 'CRM e agenda', 'Até 5 usuários'] },
  { key: 'completo', label: 'Completo', features: ['Tudo do Profissional', 'Agente IA e mapa', 'Usuários ilimitados'] },
] as const;
export type PlanKey = typeof PLANS[number]['key'];

const DAY = 86400000;

export function accessFor(org: OrgLike, now = new Date()): Access {
  if (org.status === 'blocked') return { state: 'blocked', daysLeft: 0 };
  if (org.status === 'trial') {
    const d = Math.ceil((new Date(org.trial_ends_at).getTime() - now.getTime()) / DAY);
    return { state: d < 0 ? 'blocked' : d <= 3 ? 'warning' : 'ok', daysLeft: d };
  }
  if (!org.paid_until) return { state: 'blocked', daysLeft: 0 };
  const end = new Date(org.paid_until + 'T23:59:59').getTime();
  const d = Math.ceil((end - now.getTime()) / DAY);
  if (d < -GRACE_DAYS) return { state: 'blocked', daysLeft: d };
  return { state: d <= GRACE_DAYS ? 'warning' : 'ok', daysLeft: d };
}
