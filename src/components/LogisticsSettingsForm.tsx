import { useEffect, useState } from 'react';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { normalizeLogisticsSettings, type LogisticsSettings } from '@/lib/storeConfiguration';
import type { StoreSettings } from '@/types/equipment';

export function LogisticsSettingsForm({ settings, save, saving, onDirtyChange }: {
  settings: StoreSettings;
  save: (patch: Partial<StoreSettings>) => Promise<unknown>;
  saving: boolean;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [logistics, setLogistics] = useState<Required<LogisticsSettings>>(() => normalizeLogisticsSettings(settings.logisticsSettings));
  const { toast } = useToast();
  const dirty = JSON.stringify(logistics) !== JSON.stringify(normalizeLogisticsSettings(settings.logisticsSettings));
  const patch = <K extends keyof LogisticsSettings>(key: K, value: Required<LogisticsSettings>[K]) => setLogistics(previous => ({ ...previous, [key]: value }));

  useEffect(() => {
    onDirtyChange(dirty);
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); onDirtyChange(false); };
  }, [dirty, onDirtyChange]);

  const updateWindow = (index: number, value: string) => {
    const previousDefault = logistics.timeWindows[index];
    const timeWindows = logistics.timeWindows.map((item, position) => position === index ? value : item);
    setLogistics(previous => ({ ...previous, timeWindows, defaultTimeWindow: previous.defaultTimeWindow === previousDefault ? value : previous.defaultTimeWindow }));
  };
  const removeWindow = (index: number) => {
    if (logistics.timeWindows.length === 1) return;
    const removed = logistics.timeWindows[index];
    const timeWindows = logistics.timeWindows.filter((_, position) => position !== index);
    setLogistics(previous => ({ ...previous, timeWindows, defaultTimeWindow: previous.defaultTimeWindow === removed ? timeWindows[0] : previous.defaultTimeWindow }));
  };
  const requirement = (key: 'requireReceiverDocument' | 'requireSignature' | 'requireCheckinGps' | 'requireCompletionGps', title: string, description: string) => <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-4">
    <div className="space-y-1"><Label htmlFor={`logistics-${key}`} className="font-medium">{title}</Label><p id={`logistics-${key}-description`} className="text-xs text-muted-foreground">{description}</p></div>
    <Switch id={`logistics-${key}`} aria-describedby={`logistics-${key}-description`} checked={logistics[key]} onCheckedChange={value => patch(key, value)} />
  </div>;

  return <form className="space-y-6" onSubmit={async event => {
    event.preventDefault();
    try {
      await save({ logisticsSettings: logistics });
      toast({ title: 'Logística salva', description: 'As sugestões e exigências serão usadas nos próximos contratos e ordens.' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Não foi possível salvar', description: error instanceof Error ? error.message : 'Tente novamente.' });
    }
  }}>
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">Os valores de frete são apenas sugestões editáveis. As exigências do motorista são congeladas em cada nova ordem; contratos e ordens já emitidos não mudam.</div>
    <fieldset disabled={saving} className="space-y-6">
      <div className="space-y-4"><h3 className="font-semibold">Sugestões de frete</h3><div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2"><Label htmlFor="logistics-delivery-fee">Taxa base de entrega (R$)</Label><Input id="logistics-delivery-fee" inputMode="decimal" maxLength={20} value={logistics.defaultDeliveryFee} onChange={event => patch('defaultDeliveryFee', event.target.value)} placeholder="Ex.: 80,00" /></div>
        <div className="space-y-2"><Label htmlFor="logistics-pickup-fee">Taxa base de retirada (R$)</Label><Input id="logistics-pickup-fee" inputMode="decimal" maxLength={20} value={logistics.defaultPickupFee} onChange={event => patch('defaultPickupFee', event.target.value)} placeholder="Ex.: 80,00" /></div>
        <div className="space-y-2"><Label htmlFor="logistics-delivery-km">Entrega por km (R$)</Label><Input id="logistics-delivery-km" inputMode="decimal" maxLength={20} value={logistics.deliveryPerKm} onChange={event => patch('deliveryPerKm', event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="logistics-pickup-km">Retirada por km (R$)</Label><Input id="logistics-pickup-km" inputMode="decimal" maxLength={20} value={logistics.pickupPerKm} onChange={event => patch('pickupPerKm', event.target.value)} /></div>
      </div><p className="text-xs text-muted-foreground">Sugestão = taxa base + distância estimada de ida × valor por km. A distância é em linha reta, não pelas ruas; a equipe deve conferir e pode alterar os valores antes de emitir. Sem localização, não há sugestão automática.</p></div>

      <div className="space-y-4 border-t border-border pt-6"><h3 className="font-semibold">Horários e instruções</h3>
        <div className="space-y-3">{logistics.timeWindows.map((timeWindow, index) => <div key={index} className="flex items-end gap-2"><div className="flex-1 space-y-2"><Label htmlFor={`logistics-window-${index}`}>Horário {index + 1}</Label><Input id={`logistics-window-${index}`} maxLength={80} value={timeWindow} onChange={event => updateWindow(index, event.target.value)} /></div><Button type="button" variant="ghost" size="icon" aria-label={`Remover horário ${index + 1}`} disabled={logistics.timeWindows.length === 1} onClick={() => removeWindow(index)}><Trash2 className="h-4 w-4 text-destructive" /></Button></div>)}</div>
        <Button type="button" variant="outline" size="sm" className="gap-2" disabled={logistics.timeWindows.length >= 8} onClick={() => patch('timeWindows', [...logistics.timeWindows, ''])}><Plus className="h-4 w-4" />Adicionar horário</Button>
        <div className="space-y-2"><Label htmlFor="logistics-default-window">Horário padrão da solicitação</Label><select id="logistics-default-window" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={logistics.defaultTimeWindow} onChange={event => patch('defaultTimeWindow', event.target.value)}>{logistics.timeWindows.map((timeWindow, index) => <option key={`${timeWindow}-${index}`} value={timeWindow}>{timeWindow || `Horário ${index + 1} (sem nome)`}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="logistics-default-instructions">Instruções padrão para o motorista</Label><Textarea id="logistics-default-instructions" rows={3} maxLength={1000} value={logistics.defaultInstructions} onChange={event => patch('defaultInstructions', event.target.value)} placeholder="Ex.: confirmar a portaria antes de sair e fotografar os acessórios" /><p className="text-xs text-muted-foreground">Usadas quando a nova solicitação não recebe uma instrução específica.</p></div>
      </div>

      <div className="space-y-4 border-t border-border pt-6"><div><h3 className="font-semibold">Comprovação pelo motorista</h3><p className="text-xs text-muted-foreground mt-1">O nome do responsável continua obrigatório em todas as ordens.</p></div><div className="grid gap-3">
        {requirement('requireReceiverDocument', 'Exigir RG ou CPF do responsável', 'O motorista precisa informar o documento de quem acompanhou a operação.')}
        {requirement('requireSignature', 'Exigir assinatura do responsável', 'Mantém o comportamento atual. Desative somente se a assinatura não for necessária.')}
        {requirement('requireCheckinGps', 'Exigir GPS na chegada', 'Sem permissão de localização, o motorista não poderá registrar a chegada.')}
        {requirement('requireCompletionGps', 'Exigir GPS na conclusão', 'Sem permissão de localização, o motorista não poderá concluir a ordem.')}
        <div className="space-y-2 rounded-xl border border-border p-4"><Label htmlFor="logistics-minimum-photos">Quantidade mínima de fotos</Label><Input id="logistics-minimum-photos" type="number" min={0} max={12} step={1} value={logistics.minimumPhotos} onChange={event => patch('minimumPhotos', event.target.value)} /><p className="text-xs text-muted-foreground">De 0 a 12 fotos por ordem. Zero mantém as fotos opcionais.</p></div>
      </div></div>
    </fieldset>
    <div className="border-t border-border pt-5 flex flex-wrap justify-between items-center gap-3"><p className="text-xs text-muted-foreground">{dirty ? 'Há alterações não salvas nesta seção.' : 'Configurações salvas da sua loja.'}</p><Button type="submit" disabled={saving || !dirty} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Salvar logística e frete</Button></div>
  </form>;
}
