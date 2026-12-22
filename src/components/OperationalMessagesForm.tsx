import { useEffect, useState } from 'react';
import { Loader2, RotateCcw, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { MESSAGE_DEFINITIONS, normalizeOperationalMessages, operationalMessage } from '@/lib/operationalMessages';
import type { StoreSettings } from '@/types/equipment';

export function OperationalMessagesForm({ settings, save, saving, onDirtyChange }: { settings: StoreSettings; save: (patch: Partial<StoreSettings>) => Promise<unknown>; saving: boolean; onDirtyChange: (dirty: boolean) => void }) {
  const [config, setConfig] = useState(() => normalizeOperationalMessages(settings.operationalMessages));
  const { toast } = useToast();
  const dirty = JSON.stringify(config) !== JSON.stringify(normalizeOperationalMessages(settings.operationalMessages));
  useEffect(() => {
    onDirtyChange(dirty);
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); onDirtyChange(false); };
  }, [dirty, onDirtyChange]);
  const example = { cliente: 'Cliente exemplo', contrato: 'CT-001', fatura: 'FT-001', valor: 'R$ 250,00', vencimento: '30/12/2026', descricao: 'Locação de equipamentos', ordem: 'OR-001', data: '30/12/2026', horario: 'Manhã (08h–12h)', obra: 'Obra exemplo', endereco: 'Rua Exemplo, 100', itens: '1x Betoneira' };
  return <form className="space-y-6" onSubmit={async e => {
    e.preventDefault();
    try { await save({ operationalMessages: config }); toast({ title: 'Mensagens e lembretes salvos' }); }
    catch (error) { toast({ title: 'Não foi possível salvar', description: error instanceof Error ? error.message : 'Tente novamente.', variant: 'destructive' }); }
  }}>
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">Os avisos aparecem no sistema. A equipe confere e envia a mensagem pelo WhatsApp; não há disparos automáticos. Os modelos de orçamento e os documentos já emitidos permanecem iguais.</div>
    <fieldset disabled={saving} className="space-y-6">
      <div className="space-y-4"><h3 className="font-semibold">Antecedência dos avisos</h3><div className="grid sm:grid-cols-2 gap-4">{([['contractLeadDays', 'Avisar contratos com antecedência (dias)'], ['invoiceLeadDays', 'Avisar faturas com antecedência (dias)']] as const).map(([key, label]) => <div key={key} className="space-y-2"><Label htmlFor={`messages-${key}`}>{label}</Label><Input id={`messages-${key}`} type="number" min={0} max={30} step={1} value={Number.isNaN(config[key]) ? '' : config[key]} onChange={e => setConfig(c => ({ ...c, [key]: e.target.value === '' ? NaN : Number(e.target.value) }))} /></div>)}</div><p className="text-xs text-muted-foreground">De 0 a 30 dias. Zero avisa somente no vencimento. Os atrasados continuam visíveis. O sino, a Central do Dia e os contratos a vencer usam essa antecedência, em datas de Brasília.</p></div>
      {MESSAGE_DEFINITIONS.map(def => <div key={def.key} className="space-y-3 border-t border-border pt-6"><div className="flex flex-wrap items-center justify-between gap-2"><Label htmlFor={`message-${def.key}`} className="font-semibold">{def.label}</Label><Button type="button" size="sm" variant="ghost" className="gap-1" aria-label={`Restaurar padrão de ${def.label}`} onClick={() => { if (window.confirm(`Restaurar o modelo padrão de ${def.label}? Salve para aplicar.`)) setConfig(c => ({ ...c, templates: { ...c.templates, [def.key]: def.template } })); }}><RotateCcw className="h-3 w-3" />Restaurar padrão</Button></div><Textarea id={`message-${def.key}`} rows={4} maxLength={3000} value={config.templates[def.key]} onChange={e => setConfig(c => ({ ...c, templates: { ...c.templates, [def.key]: e.target.value } }))} /><p className="text-xs text-muted-foreground break-words">Variáveis: {def.variables.map(v => `{${v}}`).join(' · ')}</p><div className="rounded-lg border border-border bg-muted/30 p-3"><p className="text-xs font-semibold mb-2">Prévia com dados de exemplo</p><p className="text-sm whitespace-pre-wrap break-words">{operationalMessage(def.key, { ...settings, operationalMessages: config }, example)}</p></div></div>)}
    </fieldset>
    <div className="border-t border-border pt-5 flex flex-wrap justify-between items-center gap-3"><p className="text-xs text-muted-foreground">{dirty ? 'Há alterações não salvas nesta seção.' : 'Configurações salvas da sua loja.'}</p><Button type="submit" disabled={saving || !dirty} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar mensagens e lembretes</Button></div>
  </form>;
}
