import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import type { StoreSettings } from '@/types/equipment';
import { validateContractTerms } from '@/lib/storeConfiguration';
import {
  buildContractTerms,
  CONTRACT_TERM_VARIABLES,
  DEFAULT_CONTRACT_CLAUSES,
  DEFAULT_PROMISSORY_TEMPLATE,
  normalizeContractTermsConfiguration,
} from '@/lib/contractSignature';

export function ContractTermsForm({ settings, save, saving, onDirtyChange }: {
  settings: StoreSettings;
  save: (patch: Partial<StoreSettings>) => Promise<unknown>;
  saving: boolean;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const initial = normalizeContractTermsConfiguration(settings.contractTermsConfig);
  const [clauses, setClauses] = useState<string[]>(initial.clauses);
  const [promissoryTemplate, setPromissoryTemplate] = useState(initial.promissoryTemplate);
  const { toast } = useToast();
  const draft = { clauses, promissoryTemplate };
  const dirty = JSON.stringify(draft) !== JSON.stringify(normalizeContractTermsConfiguration(settings.contractTermsConfig));

  useEffect(() => {
    onDirtyChange(dirty);
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); onDirtyChange(false); };
  }, [dirty, onDirtyChange]);

  const preview = useMemo(() => buildContractTerms(draft, {
    phone: settings.whatsappNumber,
    storeName: settings.storeName,
    rental: true,
    interest: Number(settings.rentalRules?.monthlyInterestPercent?.replace(',', '.') || 1),
    total: 1234.56,
    number: 'CTR-EXEMPLO',
  }), [clauses, promissoryTemplate, settings]);

  const update = (index: number, value: string) => setClauses(previous => previous.map((clause, i) => i === index ? value : clause));
  const move = (index: number, direction: -1 | 1) => setClauses(previous => {
    const next = [...previous];
    const [clause] = next.splice(index, 1);
    next.splice(index + direction, 0, clause);
    return next;
  });
  const restore = () => {
    if (dirty && !window.confirm('Substituir as alterações atuais pelo modelo padrão?')) return;
    setClauses([...DEFAULT_CONTRACT_CLAUSES]);
    setPromissoryTemplate(DEFAULT_PROMISSORY_TEMPLATE);
  };

  return <form className="space-y-6" onSubmit={async event => {
    event.preventDefault();
    const validation = validateContractTerms(draft);
    if (validation) { toast({ variant: 'destructive', title: 'Revise os termos', description: validation }); return; }
    try {
      await save({ contractTermsConfig: { clauses: clauses.map(clause => clause.trim()), promissoryTemplate: promissoryTemplate.trim() } });
      toast({ title: 'Contratos e termos salvos', description: 'O modelo será copiado para os próximos contratos. Documentos existentes não mudam.' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Não foi possível salvar', description: error instanceof Error ? error.message : 'Tente novamente.' });
    }
  }}>
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">Personalize o modelo usado nos próximos contratos e links de assinatura. A cópia é congelada na emissão; contratos anteriores e versões assinadas permanecem preservados. Revise alterações jurídicas com um profissional de sua confiança.</div>
    <fieldset disabled={saving} className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Cláusulas de locação</h3><p className="text-xs text-muted-foreground mt-1">Edite, reordene, inclua ou remova cláusulas. Contratos somente de venda não exibem esta lista.</p></div><Button type="button" variant="outline" size="sm" onClick={restore} className="gap-2"><RotateCcw className="h-4 w-4" />Restaurar modelo padrão</Button></div>
        {clauses.map((clause, index) => <div key={index} className="rounded-xl border border-border p-3 space-y-2">
          <div className="flex items-center justify-between gap-2"><Label htmlFor={`contract-clause-${index}`}>Cláusula {index + 1}</Label><div className="flex gap-1">
            <Button type="button" variant="ghost" size="icon" aria-label={`Mover cláusula ${index + 1} para cima`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp className="h-4 w-4" /></Button>
            <Button type="button" variant="ghost" size="icon" aria-label={`Mover cláusula ${index + 1} para baixo`} disabled={index === clauses.length - 1} onClick={() => move(index, 1)}><ArrowDown className="h-4 w-4" /></Button>
            <Button type="button" variant="ghost" size="icon" aria-label={`Remover cláusula ${index + 1}`} disabled={clauses.length === 1} onClick={() => setClauses(previous => previous.filter((_, i) => i !== index))}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div></div>
          <Textarea id={`contract-clause-${index}`} value={clause} onChange={event => update(index, event.target.value)} rows={Math.min(9, Math.max(3, Math.ceil(clause.length / 110)))} maxLength={5000} />
        </div>)}
        <Button type="button" variant="outline" onClick={() => setClauses(previous => [...previous, ''])} className="gap-2"><Plus className="h-4 w-4" />Adicionar cláusula</Button>
      </div>
      <div className="space-y-3 border-t border-border pt-6"><Label htmlFor="promissory-template">Texto da nota promissória</Label><Textarea id="promissory-template" rows={4} maxLength={5000} value={promissoryTemplate} onChange={event => setPromissoryTemplate(event.target.value)} /><p className="text-xs text-muted-foreground">Mantenha {'{loja}'} e {'{total}'} para identificar a favorecida e o valor.</p></div>
      <div className="rounded-xl bg-muted/50 p-4 text-sm"><p className="font-medium mb-2">Variáveis automáticas</p><div className="flex flex-wrap gap-2">{CONTRACT_TERM_VARIABLES.map(variable => <code key={variable} className="rounded-md border border-border bg-background px-2 py-1 text-xs">{`{${variable}}`}</code>)}</div><p className="text-xs text-muted-foreground mt-2">Ao emitir, elas são substituídas pelos dados reais da loja e do contrato.</p></div>
      <details className="rounded-xl border border-border p-4"><summary className="cursor-pointer font-medium">Ver prévia com dados de exemplo</summary><div className="mt-4 space-y-3 text-sm leading-relaxed">{preview.terms.map((term, index) => <p key={index}>{term}</p>)}<div className="border-t border-border pt-4"><p className="font-semibold">Nota promissória</p><p className="mt-2">{preview.promissory}</p></div></div></details>
    </fieldset>
    <div className="border-t border-border pt-5 flex flex-wrap justify-between items-center gap-3"><p className="text-xs text-muted-foreground">{dirty ? 'Há alterações não salvas nesta seção.' : 'Modelo salvo da sua loja.'}</p><Button type="submit" disabled={saving || !dirty} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar contratos e termos</Button></div>
  </form>;
}
