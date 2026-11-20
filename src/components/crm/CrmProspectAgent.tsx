import { useEffect, useRef, useState } from 'react';
import { Bot, Search, Square, MapPin, Plus, ExternalLink, Loader2, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { CrmLeadsMap } from './CrmLeadsMap';
import { matchProspect, priorityLabel, prospectToLead, type Prospect } from '@/lib/crmProspection';
import { CrmLead, LeadInput, LeadSegment, StoreUnit, STORE_UNIT_LABEL, LEAD_SEGMENT_LABEL } from '@/hooks/useCrmLeads';
import { useToast } from '@/hooks/use-toast';

interface Props {
  leads: CrmLead[];
  onAdd: (input: LeadInput) => Promise<CrmLead | null>;
  onUpdate: (id: string, input: Partial<CrmLead>) => Promise<CrmLead | null>;
  onOpen: (id: string) => void;
}

export function CrmProspectAgent({ leads, onAdd, onUpdate, onOpen }: Props) {
  const { toast } = useToast();
  const [unit, setUnit] = useState<StoreUnit>('pontal_do_parana');
  const [segment, setSegment] = useState<LeadSegment | 'all'>('all');
  const [focus, setFocus] = useState('');
  const [results, setResults] = useState<Prospect[]>([]);
  const [resultSegment, setResultSegment] = useState<LeadSegment>('construtora');
  const [resultUnit, setResultUnit] = useState<StoreUnit>('pontal_do_parana');
  const [source, setSource] = useState<'discover' | 'rank'>('discover');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [map, setMap] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [priority, setPriority] = useState('all');
  const abortRef = useRef<AbortController | null>(null);
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});
  useEffect(() => () => abortRef.current?.abort(), []);

  const run = async (action: 'discover' | 'rank') => {
    if (busy) return;
    setBusy(true); setError(''); setStatus('Preparando análise...');
    const controller = new AbortController(); abortRef.current = controller;
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error('Entre na sua conta para prospectar.');
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/crm-prospect-agent`, {
        method: 'POST', signal: controller.signal,
        headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, city: STORE_UNIT_LABEL[unit], segment, focus }),
      });
      const receive = (event: { error?: string; results?: Prospect[]; status?: string }) => {
        if (event.error) throw new Error(event.error);
        if (event.status) setStatus(event.status);
        if (event.results) {
          setResults(event.results); setResultSegment(segment === 'all' ? 'outro' : segment); setResultUnit(unit); setSelected(null); setPriority('all');
          setSource(action);
          setStatus(`${event.results.length} empresas analisadas`);
        }
      };
      if (!res.ok || res.headers.get('Content-Type')?.includes('application/json')) {
        const event = await res.json();
        if (!res.ok) throw new Error(event.error ?? `Falha na análise (${res.status}).`);
        receive(event);
      } else {
        const reader = res.body?.getReader();
        if (!reader) throw new Error('Resposta vazia do agente.');
        const decoder = new TextDecoder(); let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline = buffer.indexOf('\n');
          while (newline >= 0) {
            const line = buffer.slice(0, newline).trim(); buffer = buffer.slice(newline + 1);
            if (line) receive(JSON.parse(line));
            newline = buffer.indexOf('\n');
          }
        }
        if (buffer.trim()) receive(JSON.parse(buffer));
      }
    } catch (e) {
      setError(controller.signal.aborted ? 'Análise interrompida.' : e instanceof Error ? e.message : 'Não foi possível analisar os leads.');
      setStatus('');
    } finally { setBusy(false); abortRef.current = null; }
  };

  const save = async (p: Prospect) => {
    if (saving) return;
    setSaving(p.id);
    try {
      const existing = leads.find(l => l.id === p.leadId) ?? matchProspect(p, leads);
      const rating = { aiScore: p.score, aiReason: `${p.reason}${p.equipment.length ? `\nEquipamentos sugeridos: ${p.equipment.join(', ')}` : ''}` };
      const lead = existing ? await onUpdate(existing.id, rating) : await onAdd({
        companyName: p.companyName, unit: resultUnit, segment: p.segment ?? resultSegment, status: 'novo',
        address: p.address, city: STORE_UNIT_LABEL[resultUnit], lat: p.lat, lng: p.lng,
        phone: p.phone ?? undefined, googlePlaceId: p.id, ...rating,
      });
      if (!lead) throw new Error('Não foi possível salvar. Verifique se a empresa já foi cadastrada.');
      setResults(prev => prev.map(r => r.id === p.id ? { ...r, leadId: lead.id } : r));
      toast({ title: existing ? 'Prioridade atualizada no CRM' : 'Empresa adicionada ao CRM' });
    } catch (e) { toast({ title: e instanceof Error ? e.message : 'Erro ao salvar', variant: 'destructive' }); }
    finally { setSaving(null); }
  };
  const visible = results.filter(p => priority === 'all' || (priority === 'high' && p.score >= 75));
  const mapLeads = visible.map(p => ({ ...prospectToLead(p, resultSegment), unit: resultUnit }));
  const selectOnMap = (id: string) => {
    setSelected(id); itemRefs.current[id]?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
  };

  return <section className="space-y-5" aria-label="Agente de prospecção">
    <div className="flex items-center gap-3"><Bot className="h-6 w-6 text-primary" /><h2 className="text-xl font-bold">Agente comercial IA</h2></div>
    <div className="grid gap-3 md:grid-cols-[200px_200px_minmax(0,1fr)]">
      <div className="space-y-2"><Label>Cidade / unidade</Label><Select value={unit} onValueChange={v => setUnit(v as StoreUnit)} disabled={busy}><SelectTrigger aria-label="Cidade da prospecção"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(STORE_UNIT_LABEL).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label>Segmento prioritário</Label><Select value={segment} onValueChange={v => setSegment(v as LeadSegment | 'all')} disabled={busy}><SelectTrigger aria-label="Segmento da prospecção"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todos os segmentos</SelectItem>{Object.entries(LEAD_SEGMENT_LABEL).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label htmlFor="agent-focus">Perfil comercial desejado</Label><Input id="agent-focus" value={focus} maxLength={300} onChange={e => setFocus(e.target.value)} disabled={busy} placeholder="Ex.: reforma de condomínios, construção civil" /></div>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={() => void run('discover')} disabled={busy}><Search className="h-4 w-4" />Buscar novas empresas</Button>
      <Button variant="outline" onClick={() => void run('rank')} disabled={busy}><Target className="h-4 w-4" />Analisar leads cadastrados</Button>
      {busy && <Button variant="ghost" onClick={() => abortRef.current?.abort()}><Square className="h-4 w-4" />Parar</Button>}
      <Button variant={map ? 'secondary' : 'outline'} className="sm:ml-auto" onClick={() => setMap(v => !v)} aria-pressed={map}><MapPin className="h-4 w-4" />{map ? 'Ocultar mapa' : 'Mostrar no mapa'}</Button>
    </div>
    {status && <p role="status" className="flex gap-2 items-center text-sm text-muted-foreground">{busy && <Loader2 className="h-4 w-4 animate-spin" />}{status}</p>}
    {error && <p role="alert" className="text-sm text-destructive border-l-2 border-destructive pl-3 break-words">{error}</p>}
    {results.length > 0 && <div className="flex flex-wrap items-center gap-3"><Badge variant="secondary">{results.length} empresas</Badge><Badge variant="outline">{results.filter(p => p.score >= 75).length} prioritárias</Badge><Select value={priority} onValueChange={setPriority}><SelectTrigger className="w-52" aria-label="Filtrar prioridade"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas as prioridades</SelectItem><SelectItem value="high">Somente alta prioridade</SelectItem></SelectContent></Select></div>}
    <div className={map ? 'grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]' : 'space-y-3'}>
      {map && <CrmLeadsMap leads={mapLeads} onOpen={selectOnMap} priorityMode />}
      <div className={map ? 'space-y-3 xl:max-h-[70vh] xl:overflow-y-auto min-w-0' : 'grid gap-3 lg:grid-cols-2'}>
        {!results.length && !busy && !error && <p className="py-10 text-muted-foreground text-sm">Nenhuma empresa analisada nesta busca.</p>}
        {results.length > 0 && !visible.length && <p className="py-10 text-muted-foreground text-sm">Nenhuma empresa com alta prioridade.</p>}
        {visible.map(p => {
          const lead = leads.find(l => l.id === p.leadId) ?? matchProspect(p, leads);
          return <article key={p.id} ref={el => { itemRefs.current[p.id] = el; }} className={`border rounded-lg p-4 min-w-0 space-y-3 bg-card ${selected === p.id ? 'border-primary ring-1 ring-primary' : 'border-border'}`}>
            <div className="flex items-start justify-between gap-3"><h3 className="font-bold break-words min-w-0">{p.companyName}</h3><span className="font-bold text-primary shrink-0">{p.score}/100</span></div>
            <div className="flex flex-wrap gap-2"><Badge variant={p.score >= 75 ? 'default' : 'secondary'}>{priorityLabel(p.score)}</Badge>{p.segment && <Badge variant="outline">{LEAD_SEGMENT_LABEL[p.segment]}</Badge>}{lead && <Badge variant="outline">Já no CRM</Badge>}</div>
            <p className="text-xs text-muted-foreground break-words">{p.address || 'Endereço não informado'}</p>
            <p className="text-sm break-words">{p.reason}</p>
            {p.equipment.length > 0 && <div className="flex flex-wrap gap-1">{p.equipment.map(name => <Badge key={name} variant="outline" className="whitespace-normal">{name}</Badge>)}</div>}
            {p.phone && <p className="text-xs text-muted-foreground">{p.phone}</p>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={lead ? 'outline' : 'default'} disabled={Boolean(saving)} onClick={() => void save(p)}>{saving === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{lead ? 'Salvar prioridade' : 'Adicionar ao CRM'}</Button>
              {lead && <Button size="sm" variant="ghost" onClick={() => onOpen(lead.id)}>Abrir ficha</Button>}
              {p.website && /^https?:\/\//i.test(p.website) && <a href={p.website} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="ghost"><ExternalLink className="h-4 w-4" />Site</Button></a>}
            </div>
          </article>;
        })}
      </div>
    </div>
    <p className="text-xs text-muted-foreground">Fonte: {source === 'discover' ? 'Google Maps' : 'Cadastros do CRM'} · Prioridade estimada por Lovable AI; demanda não confirmada.</p>
  </section>;
}