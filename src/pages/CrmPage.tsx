import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  useCrmLeads, useCrmInteractions, CrmLead, LeadStatus, LeadSegment, StoreUnit,
  InteractionType, STORE_UNIT_LABEL, LEAD_STATUS_LABEL, LEAD_SEGMENT_LABEL, INTERACTION_TYPE_LABEL,
} from '@/hooks/useCrmLeads';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { WorkLocationPicker } from '@/components/WorkLocationPicker';
import { NotificationsBell } from '@/components/NotificationsBell';
import {
  ArrowLeft, Plus, Search, Target, Phone, Mail, MapPin, Trash2, Pencil,
  MessageCircle, CalendarClock, Building2, History, Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CrmLeadsMap } from '@/components/crm/CrmLeadsMap';
import { CrmPipeline } from '@/components/crm/CrmPipeline';
import { CrmAgenda } from '@/components/crm/CrmAgenda';
import { CrmProspectAgent } from '@/components/crm/CrmProspectAgent';
import { OFFICIAL_STAGES, isOverdue, pipelineStatus, validContact } from '@/lib/crmFlow';

const STATUS_COLOR: Record<LeadStatus, string> = {
  novo: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  em_prospeccao: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  orcamento_enviado: 'bg-violet-500/10 text-violet-400 border-violet-500/30',
  convertido: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  perdido: 'bg-destructive/10 text-destructive border-destructive/30',
  primeiro_contato_pendente: 'bg-secondary text-secondary-foreground border-border',
  primeiro_contato_realizado: 'bg-secondary text-secondary-foreground border-border',
  qualificado: 'bg-primary/10 text-primary border-primary/30',
  em_negociacao: 'bg-primary/10 text-primary border-primary/30',
  aguardando_retorno: 'bg-secondary text-secondary-foreground border-border',
  inativo: 'bg-muted text-muted-foreground border-border',
};

interface FormState {
  unit: StoreUnit;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  segment: LeadSegment;
  status: LeadStatus;
  address: string;
  city: string;
  neighborhood: string;
  lat: number | null;
  lng: number | null;
  notes: string;
  nextContactAt: string;
}

const emptyForm: FormState = {
  unit: 'pontal_do_parana',
  companyName: '', contactName: '', phone: '', email: '',
  segment: 'construtora', status: 'novo',
  address: '', city: '', neighborhood: '', lat: null, lng: null,
  notes: '', nextContactAt: '',
};

function leadToForm(l: CrmLead): FormState {
  return {
    unit: l.unit,
    companyName: l.companyName, contactName: l.contactName ?? '',
    phone: l.phone ?? '', email: l.email ?? '',
    segment: l.segment, status: l.status,
    address: l.address ?? '', city: l.city ?? '', neighborhood: l.neighborhood ?? '',
    lat: l.lat ?? null, lng: l.lng ?? null,
    notes: l.notes ?? '', nextContactAt: l.nextContactAt ?? '',
  };
}

function waLink(phone?: string) {
  if (!phone) return null;
  const d = phone.replace(/\D/g, '');
  if (!d) return null;
  const full = d.length <= 11 ? `55${d}` : d;
  return `https://wa.me/${full}`;
}

export default function CrmPage() {
  const [initialParams] = useSearchParams();
  const { toast } = useToast();
  const { leads, isLoaded, addLead, updateLead, deleteLead, refreshLeads } = useCrmLeads();

  const [search, setSearch] = useState(initialParams.get('search') ?? '');
  const [statusFilter, setStatusFilter] = useState<'all' | LeadStatus>('all');
  const [unitFilter, setUnitFilter] = useState<'all' | StoreUnit>('all');
  const [segmentFilter, setSegmentFilter] = useState<'all' | LeadSegment>('all');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(initialParams.get('lead'));
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<'list' | 'map' | 'pipeline' | 'agenda' | 'agent'>(initialParams.has('search') ? 'list' : 'agent');

  const detailLead = leads.find(l => l.id === detailId) ?? null;

  const filtered = useMemo(() => leads.filter(l => {
    if (statusFilter !== 'all' && pipelineStatus(l.status) !== statusFilter) return false;
    if (unitFilter !== 'all' && l.unit !== unitFilter) return false;
    if (segmentFilter !== 'all' && l.segment !== segmentFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return [l.companyName, l.contactName, l.phone, l.email, l.city, l.neighborhood]
      .filter(Boolean).some(v => String(v).toLowerCase().includes(q));
  }), [leads, search, statusFilter, unitFilter, segmentFilter]);

  const counts = useMemo(() => {
    const c = Object.fromEntries(OFFICIAL_STAGES.map(s => [s, 0])) as Record<LeadStatus, number>;
    leads.forEach(l => { c[pipelineStatus(l.status)] += 1; });
    return c;
  }, [leads]);

  const openNew = () => { setEditId(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (l: CrmLead) => { setEditId(l.id); setForm(leadToForm(l)); setShowForm(true); };
  const moveLead = async (id: string, status: LeadStatus) => {
    const ok = Boolean(await updateLead(id, { status }));
    toast({ title: ok ? 'Etapa atualizada' : 'Não foi possível atualizar a etapa', variant: ok ? 'default' : 'destructive' });
    return ok;
  };
  const reschedule = async (id: string, date: string) => {
    const ok = Boolean(await updateLead(id, { nextContactAt: date }));
    toast({ title: ok ? 'Contato reagendado' : 'Não foi possível reagendar', variant: ok ? 'default' : 'destructive' });
    return ok;
  };

  const save = async () => {
    if (!form.companyName.trim()) {
      toast({ title: 'Informe o nome da empresa', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const payload = {
      unit: form.unit,
      companyName: form.companyName.trim(),
      contactName: form.contactName || undefined,
      phone: form.phone || undefined,
      email: form.email || undefined,
      segment: form.segment,
      status: form.status,
      address: form.address || undefined,
      city: form.city || undefined,
      neighborhood: form.neighborhood || undefined,
      lat: form.lat, lng: form.lng,
      notes: form.notes || undefined,
      nextContactAt: form.nextContactAt || null,
    };
    const result = editId ? await updateLead(editId, payload) : await addLead(payload);
    setSaving(false);
    if (result) {
      toast({ title: editId ? 'Lead atualizado' : 'Lead cadastrado' });
      setShowForm(false);
    } else {
      toast({ title: 'Erro ao salvar o lead', variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="max-w-[1800px] mx-auto px-3 sm:px-4 lg:px-8 h-14 flex items-center gap-2">
          <Link to="/">
            <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold">
              <ArrowLeft className="w-4 h-4" /> <span className="hidden sm:inline">Voltar</span>
            </Button>
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <Target className="w-5 h-5 text-primary flex-shrink-0" />
            <h1 className="font-black uppercase tracking-tighter text-sm sm:text-base truncate">
              CRM Comercial — Prospecção
            </h1>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <NotificationsBell />
            <Button size="sm" className="gap-1.5 font-bold" onClick={openNew}>
              <Plus className="w-4 h-4" /> <span className="hidden sm:inline">Novo Lead</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-[1800px] mx-auto px-3 sm:px-4 lg:px-8 py-6 space-y-5">
        {/* Status summary */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {OFFICIAL_STAGES.map(s => (
            <Button
              variant="outline"
              aria-pressed={statusFilter === s}
              key={s}
              onClick={() => setStatusFilter(statusFilter === s ? 'all' : s)}
              className={cn(
                'rounded-lg border p-3 h-auto min-h-20 flex-col items-start gap-1 whitespace-normal text-left transition-colors',
                statusFilter === s ? 'border-primary bg-primary/10' : 'border-border bg-card hover:border-primary/40',
              )}
            >
              <p className="text-2xl font-black">{counts[s]}</p>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground font-bold">
                {LEAD_STATUS_LABEL[s]}
              </p>
            </Button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por empresa, contato, cidade..."
              className="pl-9"
            />
          </div>
          <Select value={unitFilter} onValueChange={v => setUnitFilter(v as any)}>
            <SelectTrigger className="sm:w-48"><SelectValue placeholder="Unidade" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as unidades</SelectItem>
              {(Object.keys(STORE_UNIT_LABEL) as StoreUnit[]).map(u => (
                <SelectItem key={u} value={u}>{STORE_UNIT_LABEL[u]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={segmentFilter} onValueChange={v => setSegmentFilter(v as any)}>
            <SelectTrigger className="sm:w-44"><SelectValue placeholder="Segmento" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os segmentos</SelectItem>
              {(Object.keys(LEAD_SEGMENT_LABEL) as LeadSegment[]).map(s => (
                <SelectItem key={s} value={s}>{LEAD_SEGMENT_LABEL[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-border pb-2">
          {(['agent', 'list', 'map', 'pipeline', 'agenda'] as const).map(v => (
            <Button key={v} size="sm" variant={view === v ? 'default' : 'ghost'} className="font-bold" onClick={() => setView(v)}>
              {{ agent: 'Agente IA', list: 'Lista', map: 'Mapa', pipeline: 'Pipeline', agenda: 'Agenda' }[v]}
            </Button>
          ))}
        </div>

        {/* Lead list */}
        {view === 'agent' && isLoaded ? (
          <CrmProspectAgent leads={leads} onAdd={addLead} onUpdate={updateLead} onOpen={setDetailId} />
        ) : view === 'pipeline' && isLoaded ? (
          <CrmPipeline leads={filtered} onOpen={setDetailId} onMove={moveLead} />
        ) : view === 'agenda' && isLoaded ? (
          <CrmAgenda leads={filtered} onOpen={setDetailId} onReschedule={reschedule} />
        ) : view === 'map' && isLoaded ? (
          <CrmLeadsMap leads={filtered} onOpen={setDetailId} />
        ) : !isLoaded ? (
          <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Target className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-bold">Nenhum lead encontrado</p>
            <p className="text-sm">Cadastre a primeira empresa para iniciar a prospecção.</p>
          </div>
        ) : (
          <div className="grid gap-2">
            {filtered.map(l => {
              const overdue = isOverdue(l);
              return (
                <div
                  key={l.id}
                  className="rounded-xl border border-border bg-card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 hover:border-primary/40 transition-colors cursor-pointer"
                  onClick={() => setDetailId(l.id)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-black truncate">{l.companyName}</p>
                      {l.aiScore != null && <Badge variant={l.aiScore >= 75 ? 'default' : 'secondary'}>IA: {l.aiScore}/100</Badge>}
                      <Badge variant="outline" className={cn('text-[10px] font-bold', STATUS_COLOR[l.status])}>
                        {LEAD_STATUS_LABEL[l.status]}
                      </Badge>
                      {overdue && (
                        <Badge variant="outline" className="text-[10px] font-bold bg-destructive/10 text-destructive border-destructive/30">
                          Contato vencido
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1"><Building2 className="w-3 h-3" />{LEAD_SEGMENT_LABEL[l.segment]}</span>
                      <span>{STORE_UNIT_LABEL[l.unit]}</span>
                      {l.city && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{l.city}{l.neighborhood ? ` — ${l.neighborhood}` : ''}</span>}
                      {l.nextContactAt && (
                        <span className={cn('flex items-center gap-1', overdue && 'text-destructive font-bold')}>
                          <CalendarClock className="w-3 h-3" />
                          Próximo contato: {new Date(l.nextContactAt + 'T12:00:00').toLocaleDateString('pt-BR')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                    {waLink(l.phone) && (
                      <a href={waLink(l.phone) ?? undefined} target="_blank" rel="noreferrer">
                        <Button variant="ghost" size="icon" title="Abrir WhatsApp">
                          <MessageCircle className="w-4 h-4 text-emerald-400" />
                        </Button>
                      </a>
                    )}
                    <Button variant="ghost" size="icon" title="Editar" onClick={() => openEdit(l)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Excluir" onClick={() => setDeleteId(l.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Form dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editId ? 'Editar Lead' : 'Novo Lead'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Empresa *</Label>
                <Input value={form.companyName} onChange={e => setForm(f => ({ ...f, companyName: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Contato</Label>
                <Input value={form.contactName} onChange={e => setForm(f => ({ ...f, contactName: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Telefone / WhatsApp</Label>
                <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="(41) 99999-9999" />
              </div>
              <div className="space-y-1.5">
                <Label>E-mail</Label>
                <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Unidade</Label>
                <Select value={form.unit} onValueChange={v => setForm(f => ({ ...f, unit: v as StoreUnit }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(STORE_UNIT_LABEL) as StoreUnit[]).map(u => (
                      <SelectItem key={u} value={u}>{STORE_UNIT_LABEL[u]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Segmento</Label>
                <Select value={form.segment} onValueChange={v => setForm(f => ({ ...f, segment: v as LeadSegment }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(LEAD_SEGMENT_LABEL) as LeadSegment[]).map(s => (
                      <SelectItem key={s} value={s}>{LEAD_SEGMENT_LABEL[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={pipelineStatus(form.status)} onValueChange={v => setForm(f => ({ ...f, status: v as LeadStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {OFFICIAL_STAGES.map(s => (
                      <SelectItem key={s} value={s}>{LEAD_STATUS_LABEL[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Próximo contato</Label>
                <Input type="date" value={form.nextContactAt} onChange={e => setForm(f => ({ ...f, nextContactAt: e.target.value }))} />
              </div>
            </div>

            <WorkLocationPicker
              address={form.address}
              lat={form.lat}
              lng={form.lng}
              onChange={v => setForm(f => ({ ...f, address: v.address, lat: v.lat, lng: v.lng }))}
            />

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Cidade</Label>
                <Input value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Bairro</Label>
                <Input value={form.neighborhood} onChange={e => setForm(f => ({ ...f, neighborhood: e.target.value }))} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Observações</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={3} />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
              <Button onClick={save} disabled={saving} className="font-bold">
                {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail dialog with interactions */}
      <Dialog open={!!detailId} onOpenChange={o => !o && setDetailId(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {detailLead && <LeadDetail key={detailLead.id} lead={detailLead} onSaved={refreshLeads} onEdit={() => { setDetailId(null); openEdit(detailLead); }} />}
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={o => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir lead?</AlertDialogTitle>
            <AlertDialogDescription>
              O histórico de interações também será removido. Essa ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={async () => { if (deleteId) await deleteLead(deleteId); setDeleteId(null); }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function LeadDetail({ lead, onEdit, onSaved }: { lead: CrmLead; onEdit: () => void; onSaved: () => Promise<void> }) {
  const { toast } = useToast();
  const { interactions, addInteraction } = useCrmInteractions(lead.id);
  const [type, setType] = useState<InteractionType>('ligacao');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState('');
  const [nextContact, setNextContact] = useState('');
  const [saving, setSaving] = useState(false);

  const saveInteraction = async () => {
    if (!validContact(summary, result)) {
      toast({ title: 'Informe o resumo e o resultado do contato', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const ok = await addInteraction({ type, summary: summary.trim(), result: result.trim(), nextContactAt: nextContact || null });
    setSaving(false);
    if (ok) {
      setSummary(''); setResult(''); setNextContact('');
      await onSaved();
      toast({ title: 'Interação registrada' });
    } else {
      toast({ title: 'Erro ao registrar interação', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 flex-wrap">
          {lead.companyName}
          <Badge variant="outline" className={cn('text-[10px] font-bold', STATUS_COLOR[lead.status])}>
            {LEAD_STATUS_LABEL[lead.status]}
          </Badge>
        </DialogTitle>
      </DialogHeader>

      <div className="grid sm:grid-cols-2 gap-2 text-sm">
        {lead.contactName && <p className="flex items-center gap-2"><Building2 className="w-4 h-4 text-muted-foreground" />{lead.contactName}</p>}
        {lead.phone && (
          <p className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-muted-foreground" />{lead.phone}
            {waLink(lead.phone) && (
              <a href={waLink(lead.phone) ?? undefined} target="_blank" rel="noreferrer">
                <Button variant="ghost" size="icon" className="h-6 w-6"><MessageCircle className="w-3.5 h-3.5 text-emerald-400" /></Button>
              </a>
            )}
          </p>
        )}
        {lead.email && <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-muted-foreground" />{lead.email}</p>}
        {lead.address && <p className="flex items-center gap-2 sm:col-span-2"><MapPin className="w-4 h-4 text-muted-foreground" />{lead.address}</p>}
        <p className="text-muted-foreground">{STORE_UNIT_LABEL[lead.unit]} · {LEAD_SEGMENT_LABEL[lead.segment]}</p>
      </div>

      {lead.notes && (
        <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm whitespace-pre-wrap">{lead.notes}</div>
      )}

      {lead.aiScore != null && <div className="border-l-2 border-primary pl-3 space-y-1"><p className="font-bold text-sm">Prioridade IA: {lead.aiScore}/100</p><p className="text-sm whitespace-pre-wrap">{lead.aiReason}</p><p className="text-xs text-muted-foreground">Estimativa comercial; demanda não confirmada.</p></div>}

      <Button variant="secondary" size="sm" onClick={onEdit} className="gap-2">
        <Pencil className="w-3.5 h-3.5" /> Editar cadastro
      </Button>

      {/* New interaction */}
      <div className="rounded-xl border border-border p-3 space-y-3">
        <p className="font-bold text-sm flex items-center gap-2"><History className="w-4 h-4 text-primary" /> Registrar interação</p>
        <div className="grid sm:grid-cols-2 gap-2">
          <Select value={type} onValueChange={v => setType(v as InteractionType)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(INTERACTION_TYPE_LABEL) as InteractionType[]).map(t => (
                <SelectItem key={t} value={t}>{INTERACTION_TYPE_LABEL[t]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="date" value={nextContact} onChange={e => setNextContact(e.target.value)} title="Próximo contato" />
        </div>
        <Textarea value={summary} onChange={e => setSummary(e.target.value)} rows={2} placeholder="Resumo do contato..." />
        <Label htmlFor="crm-contact-result">Resultado do contato *</Label>
        <Input id="crm-contact-result" value={result} onChange={e => setResult(e.target.value)} placeholder="Ex.: solicitou orçamento, pediu retorno..." />
        <div className="flex justify-end">
          <Button size="sm" onClick={saveInteraction} disabled={saving} className="font-bold">
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Registrar
          </Button>
        </div>
      </div>

      {/* Timeline */}
      <div className="space-y-2">
        <p className="font-bold text-sm text-muted-foreground uppercase tracking-wide">Histórico</p>
        {interactions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma interação registrada ainda.</p>
        ) : (
          <div className="space-y-2">
            {interactions.map(i => (
              <div key={i.id} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                  <Badge variant="outline" className="text-[10px] font-bold">{INTERACTION_TYPE_LABEL[i.type]}</Badge>
                  <span>{new Date(i.createdAt).toLocaleString('pt-BR')}</span>
                  {i.nextContactAt && (
                    <span className="flex items-center gap-1">
                      <CalendarClock className="w-3 h-3" />
                      Próximo: {new Date(i.nextContactAt + 'T12:00:00').toLocaleDateString('pt-BR')}
                    </span>
                  )}
                </div>
                <p className="text-sm mt-1 whitespace-pre-wrap">{i.summary}</p>
                {i.result && <p className="text-sm mt-2"><strong>Resultado:</strong> {i.result}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
