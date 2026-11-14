import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Check, CheckCheck, Clock, ExternalLink, Package, Plus, Search, Send, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { Equipment } from '@/types/equipment';
import { saleBillingPhrase } from '@/types/equipment';

interface Conversation { id: string; contact_name: string; phone: string; last_message_at: string; last_message_preview: string | null; client_id: string | null; }
interface Message { id: string; direction: string; kind: string; body: string; media_url: string | null; status: string; created_at: string; }
interface ClientLite { id: string; name: string; phone: string; }

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const digits = (p: string) => {
  const d = p.replace(/\D/g, '');
  if (!d) return '';
  if (d.length <= 9) return `5541${d}`;
  if (d.length <= 11) return `55${d}`;
  return d;
};

export function equipmentMessage(eq: Equipment): string {
  const lines = [`*${eq.name}*${eq.code ? ` (${eq.code})` : ''}`];
  if (eq.description) lines.push('', eq.description.trim());
  lines.push('');
  if (eq.itemType === 'sale') {
    lines.push(`*VENDA* — ${brl(eq.salePrice ?? 0)} (${saleBillingPhrase(eq.unit)})`);
  } else {
    lines.push('*LOCAÇÃO*');
    if (eq.prices.daily) lines.push(`Diária: ${brl(eq.prices.daily)}`);
    if (eq.prices.weekly) lines.push(`Semana: ${brl(eq.prices.weekly)}`);
    if (eq.prices.biweekly) lines.push(`Quinzena: ${brl(eq.prices.biweekly)}`);
    if (eq.prices.monthly) lines.push(`Mensal: ${brl(eq.prices.monthly)}`);
  }
  return lines.join('\n');
}

const StatusIcon = ({ s }: { s: string }) =>
  s === 'pending' ? <Clock className="w-3 h-3" /> :
  s === 'failed' ? <AlertCircle className="w-3 h-3 text-destructive" /> :
  s === 'read' ? <CheckCheck className="w-3 h-3 text-primary" /> :
  s === 'delivered' ? <CheckCheck className="w-3 h-3" /> : <Check className="w-3 h-3" />;

interface Props { open: boolean; onOpenChange: (o: boolean) => void; equipments: Equipment[]; clients: ClientLite[]; }

export function WhatsAppInboxPanel({ open, onOpenChange, equipments, clients }: Props) {
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [catSearch, setCatSearch] = useState('');
  const [convSearch, setConvSearch] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newName, setNewName] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [mobileTab, setMobileTab] = useState<'chat' | 'catalog'>('chat');
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: conversations = [] } = useQuery({
    queryKey: ['wa-conversations'], enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from('whatsapp_conversations').select('*').order('last_message_at', { ascending: false });
      if (error) throw error; return data as Conversation[];
    },
  });
  const { data: messages = [] } = useQuery({
    queryKey: ['wa-messages', activeId], enabled: !!activeId,
    queryFn: async () => {
      const { data, error } = await supabase.from('whatsapp_messages').select('*').eq('conversation_id', activeId!).order('created_at');
      if (error) throw error; return data as Message[];
    },
  });
  useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length, activeId]);

  const active = conversations.find(c => c.id === activeId) ?? null;
  const filteredConvs = conversations.filter(c => `${c.contact_name} ${c.phone}`.toLowerCase().includes(convSearch.toLowerCase()));
  const filteredEq = useMemo(() => {
    const q = catSearch.toLowerCase();
    return equipments.filter(e => `${e.name} ${e.code ?? ''} ${e.category}`.toLowerCase().includes(q)).slice(0, 60);
  }, [equipments, catSearch]);

  const startConversation = async (phone: string, name: string, clientId?: string) => {
    const p = digits(phone);
    if (p.length < 12) { toast.error('Telefone inválido'); return; }
    const existing = conversations.find(c => c.phone === p);
    if (existing) { setActiveId(existing.id); setShowNew(false); return; }
    const { data, error } = await supabase.from('whatsapp_conversations')
      .insert({ phone: p, contact_name: name || p, client_id: clientId ?? null }).select().single();
    if (error) { toast.error('Não foi possível criar a conversa'); return; }
    await qc.invalidateQueries({ queryKey: ['wa-conversations'] });
    setActiveId(data.id); setShowNew(false); setNewPhone(''); setNewName('');
  };

  const send = async (body: string, kind: 'text' | 'equipment' | 'image' = 'text', extra: { media_url?: string | null; equipment_id?: string } = {}) => {
    if (!active || !body.trim()) return;
    // Mensagem fica "pendente" até a integração WhatsApp Business ser conectada para envio automático.
    const { error } = await supabase.from('whatsapp_messages').insert({
      conversation_id: active.id, body, kind, media_url: extra.media_url ?? null, equipment_id: extra.equipment_id ?? null,
    });
    if (error) { toast.error('Falha ao registrar mensagem'); return; }
    await supabase.from('whatsapp_conversations').update({ last_message_at: new Date().toISOString(), last_message_preview: body.slice(0, 80) }).eq('id', active.id);
    qc.invalidateQueries({ queryKey: ['wa-messages', active.id] });
    qc.invalidateQueries({ queryKey: ['wa-conversations'] });
  };

  const sendEquipment = async (eq: Equipment) => {
    if (!active) { toast.error('Abra uma conversa primeiro'); return; }
    const img = eq.image && eq.image.startsWith('http') ? eq.image : null;
    await send(equipmentMessage(eq), 'equipment', { media_url: img, equipment_id: eq.id });
    setMobileTab('chat');
    toast.success(`${eq.name} adicionado à conversa`);
  };

  const openInWhatsApp = () => {
    if (!active) return;
    const lastPending = [...messages].reverse().find(m => m.direction === 'out');
    const url = `https://wa.me/${active.phone}${lastPending ? `?text=${encodeURIComponent(lastPending.body)}` : ''}`;
    window.open(url, '_blank');
  };

  const conversationList = (
    <div className="flex flex-col h-full">
      <div className="p-3 space-y-2 border-b border-border">
        <div className="relative"><Search className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" />
          <Input value={convSearch} onChange={e => setConvSearch(e.target.value)} placeholder="Buscar conversa" className="pl-8 h-9" /></div>
        <Button size="sm" variant="outline" className="w-full" onClick={() => setShowNew(v => !v)}><Plus className="w-4 h-4 mr-1" />Nova conversa</Button>
        {showNew && (
          <div className="space-y-2 rounded-md border border-border p-2">
            <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Nome" className="h-8" />
            <Input value={newPhone} onChange={e => setNewPhone(e.target.value)} placeholder="Telefone (41) 9..." className="h-8" />
            <Button size="sm" className="w-full" onClick={() => startConversation(newPhone, newName)}>Iniciar</Button>
            {clients.filter(c => c.phone).length > 0 && (
              <div className="max-h-40 overflow-y-auto space-y-1 pt-1">
                <p className="text-xs text-muted-foreground">Ou escolha um cliente:</p>
                {clients.filter(c => c.phone).slice(0, 30).map(c => (
                  <button key={c.id} onClick={() => startConversation(c.phone, c.name, c.id)} className="w-full text-left text-xs px-2 py-1 rounded hover:bg-muted">
                    {c.name} <span className="text-muted-foreground">{c.phone}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="flex-1 overflow-y-auto">
        {filteredConvs.length === 0 && <p className="text-sm text-muted-foreground p-4 text-center">Nenhuma conversa ainda.</p>}
        {filteredConvs.map(c => (
          <button key={c.id} onClick={() => setActiveId(c.id)} className={`w-full text-left px-3 py-2.5 border-b border-border/50 hover:bg-muted/50 ${c.id === activeId ? 'bg-muted' : ''}`}>
            <div className="text-sm font-medium truncate">{c.contact_name}</div>
            <div className="text-xs text-muted-foreground truncate">{c.last_message_preview ?? `+${c.phone}`}</div>
          </button>
        ))}
      </div>
    </div>
  );

  const chat = active ? (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border">
        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setActiveId(null)}><ArrowLeft className="w-4 h-4" /></Button>
        <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{active.contact_name}</div><div className="text-xs text-muted-foreground">+{active.phone}</div></div>
        <Button size="sm" variant="outline" onClick={openInWhatsApp} title="Abrir no WhatsApp"><ExternalLink className="w-4 h-4" /></Button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-muted/20">
        {messages.map(m => (
          <div key={m.id} className={`flex ${m.direction === 'out' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap ${m.direction === 'out' ? 'bg-primary/15 border border-primary/30' : 'bg-card border border-border'}`}>
              {m.media_url && <img src={m.media_url} alt="" className="rounded mb-2 max-h-40 object-contain" loading="lazy" />}
              {m.body}
              <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-muted-foreground">
                {new Date(m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                {m.direction === 'out' && <StatusIcon s={m.status} />}
              </div>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="p-2 border-t border-border flex gap-2 items-end">
        <Textarea value={text} onChange={e => setText(e.target.value)} rows={2} placeholder="Digite uma mensagem"
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); setText(''); } }} className="resize-none min-h-0" />
        <Button size="icon" onClick={() => { send(text); setText(''); }} disabled={!text.trim()}><Send className="w-4 h-4" /></Button>
      </div>
    </div>
  ) : conversationList;

  const catalog = (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-border">
        <div className="relative"><Search className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" />
          <Input value={catSearch} onChange={e => setCatSearch(e.target.value)} placeholder="Buscar equipamento" className="pl-8 h-9" /></div>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {filteredEq.map(eq => (
          <div key={eq.id} className="flex gap-2 items-center rounded-md border border-border p-2 bg-card">
            {eq.image ? <img src={eq.image} alt="" className="w-12 h-12 rounded object-contain bg-muted" loading="lazy" /> : <div className="w-12 h-12 rounded bg-muted flex items-center justify-center"><Package className="w-5 h-5 text-muted-foreground" /></div>}
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{eq.name}</div>
              <div className="text-xs text-muted-foreground">{eq.itemType === 'sale' ? `Venda ${brl(eq.salePrice ?? 0)}` : `Diária ${brl(eq.prices.daily)}`}</div>
            </div>
            <Button size="sm" variant="secondary" disabled={!active} onClick={() => sendEquipment(eq)} title={active ? 'Enviar na conversa' : 'Abra uma conversa'}><Send className="w-3.5 h-3.5" /></Button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-[900px] p-0 flex flex-col gap-0">
        <SheetHeader className="px-4 py-3 border-b border-border">
          <SheetTitle>Atendimento WhatsApp</SheetTitle>
          <p className="text-xs text-muted-foreground">Envio automático será ativado ao conectar o WhatsApp Business. Até lá, mensagens ficam pendentes e podem ser abertas no WhatsApp.</p>
        </SheetHeader>
        <div className="md:hidden flex border-b border-border">
          {(['chat', 'catalog'] as const).map(t => (
            <button key={t} onClick={() => setMobileTab(t)} className={`flex-1 py-2 text-sm ${mobileTab === t ? 'border-b-2 border-primary font-medium' : 'text-muted-foreground'}`}>{t === 'chat' ? 'Conversa' : 'Catálogo'}</button>
          ))}
        </div>
        <div className="flex-1 min-h-0 grid md:grid-cols-[1fr_320px]">
          <div className={`min-h-0 md:border-r border-border ${mobileTab === 'chat' ? 'block' : 'hidden md:block'}`}>{chat}</div>
          <div className={`min-h-0 ${mobileTab === 'catalog' ? 'block' : 'hidden md:block'}`}>{catalog}</div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
