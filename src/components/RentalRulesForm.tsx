import { useEffect, useState } from 'react';
import { Save, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import type { StoreSettings } from '@/types/equipment';
import type { RentalRules } from '@/lib/storeConfiguration';

export function RentalRulesForm({ settings, save, saving, onDirtyChange }: {
  settings: StoreSettings; save: (patch: Partial<StoreSettings>) => Promise<unknown>;
  saving: boolean; onDirtyChange: (dirty: boolean) => void;
}) {
  const [rules, setRules] = useState<RentalRules>(settings.rentalRules ?? {});
  const { toast } = useToast();
  const dirty = JSON.stringify(rules) !== JSON.stringify(settings.rentalRules ?? {});
  useEffect(() => {
    onDirtyChange(dirty);
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); onDirtyChange(false); };
  }, [dirty, onDirtyChange]);
  const field = (key: keyof RentalRules, label: string, type = 'text') => <div className="space-y-2 min-w-0">
    <Label htmlFor={`rule-${key}`}>{label}</Label>
    <Input id={`rule-${key}`} type={type} inputMode={type === 'time' ? undefined : key === 'toleranceMinutes' ? 'numeric' : 'decimal'} value={rules[key] ?? ''} maxLength={20} onChange={e => setRules(previous => ({ ...previous, [key]: e.target.value }))} />
  </div>;
  return <form className="space-y-6" onSubmit={async e => {
    e.preventDefault();
    try { await save({ rentalRules: rules }); toast({ title: 'Regras salvas', description: 'A tolerância será usada nos novos contratos. Contratos existentes não mudam.' }); }
    catch (error) { toast({ variant: 'destructive', title: 'Não foi possível salvar', description: error instanceof Error ? error.message : 'Tente novamente.' }); }
  }}>
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">A tolerância é congelada nos novos contratos e aplicada na devolução, usando o horário de emissão como referência. Contratos anteriores mantêm o cálculo por dia. Multa, juros, limpeza e caução continuam sendo sugestões, sem cobrança automática.</div>
    <fieldset disabled={saving} className="space-y-6">
      <div className="space-y-4"><h3 className="font-semibold">Devolução</h3><div className="grid sm:grid-cols-2 gap-4">{field('toleranceMinutes', 'Tolerância de devolução (minutos)')}</div><p className="text-xs text-muted-foreground">Referência: horário de emissão do contrato, mesmo quando a saída ocorrer depois. Deixe em branco para tolerância zero. A alteração vale somente para os próximos contratos, inclusive os gerados de orçamentos.</p></div>
      <div className="space-y-4 border-t border-border pt-6"><h3 className="font-semibold">Encargos financeiros sugeridos</h3><div className="grid sm:grid-cols-2 gap-4">{field('lateFinePercent', 'Multa por atraso (%)')}{field('monthlyInterestPercent', 'Juros de mora ao mês (%)')}</div><p className="text-xs text-muted-foreground">Não são somados automaticamente às faturas ou às diárias excedentes.</p></div>
      <div className="space-y-4 border-t border-border pt-6"><h3 className="font-semibold">Limpeza e caução</h3><div className="grid sm:grid-cols-2 gap-4">{field('cleaningFee', 'Taxa de limpeza sugerida (R$)')}{field('depositAmount', 'Caução sugerida (R$)')}</div><p className="text-xs text-muted-foreground">Nenhuma taxa é cobrada e nenhuma caução é exigida automaticamente. Deixe em branco quando não utilizar.</p></div>
    </fieldset>
    <div className="border-t border-border pt-5 flex flex-wrap justify-between items-center gap-3"><p className="text-xs text-muted-foreground">{dirty ? 'Há alterações não salvas nesta seção.' : 'Sugestões salvas da sua loja.'}</p><Button type="submit" disabled={saving || !dirty} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar regras de locação</Button></div>
  </form>;
}
