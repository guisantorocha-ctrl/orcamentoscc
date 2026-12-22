import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { formatCurrency } from '@/lib/utils';
import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { normalizeOperationalMessages } from '@/lib/operationalMessages';
import { invoiceCollectionMessage } from '@/lib/storeDocuments';
import { reminderRows } from '@/lib/reminderData';
import { reminderCutoff, daysToEnd, dueLabel, dueMessage, waLink, returnReminderMessage, invoiceChargeMessage } from '@/lib/contractFlow';
import { CalendarClock, PackageOpen, PhoneCall, Receipt, Wrench, MessageCircle } from 'lucide-react';

const db = supabase as any;
async function fetchDaily(contractLeadDays: number, invoiceLeadDays: number) {
  const today = reminderCutoff(0);
  const [contracts, invoices, leads, maintenance] = await Promise.all([
    reminderRows<any>((offset, end) => db.from('contracts').select('id, number, end_date, client_snapshot, status').eq('status', 'ativo').is('deleted_at', null).lte('end_date', reminderCutoff(contractLeadDays)).order('end_date').order('id').range(offset, end)),
    reminderRows<any>((offset, end) => db.from('invoices').select('*').in('status', ['pendente', 'vencido']).lte('due_date', reminderCutoff(invoiceLeadDays)).order('due_date').order('id').range(offset, end)),
    reminderRows<any>((offset, end) => db.from('crm_leads').select('id, company_name, contact_name, phone, next_contact_at, status').lte('next_contact_at', today).not('status', 'in', '(convertido,perdido,inativo)').order('next_contact_at').order('id').range(offset, end)),
    reminderRows<any>((offset, end) => db.from('equipment_maintenance').select('id, qty, reason, created_at, equipments(name)').eq('status', 'aberta').order('created_at').order('id').range(offset, end)),
  ]);
  return { contracts, invoices, leads, maintenance };
}

function WaBtn({ phone, text }: { phone?: string | null; text: string }) {
  if (!phone || !text) return <span className="text-[10px] text-muted-foreground">sem telefone</span>;
  return (
    <Button asChild size="sm" variant="outline" className="h-7 px-2 gap-1">
      <a href={waLink(phone, text)} target="_blank" rel="noreferrer"><MessageCircle className="w-3.5 h-3.5" />WhatsApp</a>
    </Button>
  );
}

function Section({ icon: Icon, title, count, children, empty }: any) {
  return (
    <Card className="p-3 space-y-2">
      <div className="flex items-center gap-2"><Icon className="w-4 h-4 text-primary" /><h3 className="font-semibold text-sm flex-1">{title}</h3><Badge variant={count ? 'default' : 'secondary'}>{count}</Badge></div>
      {count ? <ul className="space-y-2 max-h-64 overflow-y-auto">{children}</ul> : <p className="text-xs text-muted-foreground">{empty}</p>}
    </Card>
  );
}

export function DailyCenter() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: settings, isError: settingsError } = useStoreConfiguration();
  const reminders = normalizeOperationalMessages(settings?.operationalMessages);
  const { data, isError, isPending } = useQuery({ queryKey: ['daily-center', user?.id, reminders.contractLeadDays, reminders.invoiceLeadDays], queryFn: () => fetchDaily(reminders.contractLeadDays, reminders.invoiceLeadDays), enabled: !!user && !!settings, staleTime: 60_000 });
  const d = data ?? { contracts: [], invoices: [], leads: [], maintenance: [] };
  const returnsToday = d.contracts.filter((c: any) => (daysToEnd(c) ?? 99) <= 0);
  const expiring = d.contracts.filter((c: any) => (daysToEnd(c) ?? -1) > 0);

  const finishMaintenance = async (id: string) => {
    const { error } = await db.from('equipment_maintenance').update({ status: 'concluida', completed_at: new Date().toISOString() }).eq('id', id);
    if (error) return toast.error('Não foi possível concluir a manutenção');
    toast.success('Equipamento liberado para locação');
    qc.invalidateQueries({ queryKey: ['daily-center'] });
  };

  const row = (key: string, to: string, title: string, sub: string, action: React.ReactNode) => (
    <li key={key} className="flex items-center gap-2 text-sm border-b border-border/50 pb-2 last:border-0">
      <Link to={to} className="flex-1 min-w-0 hover:underline"><p className="truncate font-medium">{title}</p><p className="text-xs text-muted-foreground truncate">{sub}</p></Link>
      {action}
    </li>
  );

  return (
    <section className="space-y-2">
      <h2 className="font-bold text-lg">Central do Dia</h2>
      {(isError || settingsError) && <p role="alert" className="text-sm text-destructive">Não foi possível carregar os lembretes. Atualize a página.</p>}
      {isPending && !settingsError && <p role="status" className="text-sm text-muted-foreground">Carregando lembretes...</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Section icon={PackageOpen} title="Devoluções de hoje / atrasadas" count={returnsToday.length} empty="Nenhuma devolução prevista.">
          {returnsToday.map((c: any) => row(c.id, `/contratos/${c.id}`, `${c.number} · ${c.client_snapshot?.name ?? ''}`, dueLabel(daysToEnd(c)),
            <WaBtn phone={c.client_snapshot?.phone} text={returnReminderMessage(c.client_snapshot?.name, c.number, c.end_date, settings)} />))}
        </Section>
        <Section icon={CalendarClock} title={`Vencendo em até ${reminders.contractLeadDays} dia(s)`} count={expiring.length} empty="Nenhum contrato vencendo.">
          {expiring.map((c: any) => row(c.id, `/contratos/${c.id}`, `${c.number} · ${c.client_snapshot?.name ?? ''}`, dueLabel(daysToEnd(c)),
            <WaBtn phone={c.client_snapshot?.phone} text={dueMessage(c, settings)} />))}
        </Section>
        <Section icon={PhoneCall} title="Follow-ups do CRM" count={d.leads.length} empty="Sem contatos agendados.">
          {d.leads.map((l: any) => row(l.id, '/crm', l.company_name, `${l.contact_name ?? ''} · ${new Date(l.next_contact_at + 'T00:00:00').toLocaleDateString('pt-BR')}`,
            <WaBtn phone={l.phone} text={`Olá ${l.contact_name || ''}, tudo bem? Aqui é da locadora, retomando nosso contato.`} />))}
        </Section>
        <Section icon={Receipt} title="Faturas a cobrar" count={d.invoices.length} empty="Nenhuma fatura em aberto.">
          {d.invoices.map((i: any) => row(i.id, i.contract_id ? `/contratos/${i.contract_id}` : '/financeiro', `${i.invoice_number} · ${formatCurrency(Number(i.amount))}`, `${i.client_snapshot?.name ?? ''} · ${i.status}`,
            <WaBtn phone={i.client_snapshot?.phone} text={settings ? invoiceCollectionMessage(i, settings) : ''} />))}
        </Section>
        <Section icon={Wrench} title="Em manutenção" count={d.maintenance.length} empty="Nenhum equipamento em manutenção.">
          {d.maintenance.map((m: any) => (
            <li key={m.id} className="flex items-center gap-2 text-sm border-b border-border/50 pb-2 last:border-0">
              <div className="flex-1 min-w-0"><p className="truncate font-medium">{m.qty}× {m.equipments?.name ?? 'Equipamento'}</p><p className="text-xs text-muted-foreground truncate">{m.reason}</p></div>
              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => finishMaintenance(m.id)}>Concluir</Button>
            </li>
          ))}
        </Section>
      </div>
    </section>
  );
}
