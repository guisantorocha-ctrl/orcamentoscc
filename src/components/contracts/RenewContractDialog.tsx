import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useContracts, type ContractRecord } from '@/hooks/useContracts';
import { PRICE_PERIODS, type PricePeriodKey } from '@/types/equipment';
import { rentalEnd } from '@/lib/rentalRules';
import { toast } from '@/hooks/use-toast';
export function RenewContractDialog({contract,onClose,onSaved}:{contract:ContractRecord;onClose:()=>void;onSaved:()=>void}) {
  const [period,setPeriod] = useState<PricePeriodKey>((contract.billing_period || 'monthly') as PricePeriodKey);
  const [invoice,setInvoice] = useState(true);
  const [busy,setBusy] = useState(false);
  const {renewContract} = useContracts();
  const end = contract.end_date ? rentalEnd(contract.end_date,period) : '';
  async function save() {
    setBusy(true);
    try { await renewContract(contract,period,invoice); toast({title:'Contrato renovado',description:invoice?'Fatura de renovação emitida.':'Renovação registrada sem fatura.'}); onSaved(); onClose(); }
    catch(e) { toast({title:'Não foi possível renovar',description:e instanceof Error?e.message:String((e as {message?:string})?.message || e),variant:'destructive'}); }
    finally {setBusy(false);}
  }
  return <Dialog open onOpenChange={o=>!o&&onClose()}><DialogContent><DialogHeader><DialogTitle>Renovar {contract.number}</DialogTitle></DialogHeader>
    <p className="text-sm text-muted-foreground">{contract.client_snapshot?.name}</p>
    <Label>Novo período</Label><Select value={period} onValueChange={v=>setPeriod(v as PricePeriodKey)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{PRICE_PERIODS.map(p=><SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}</SelectContent></Select>
    <p className="text-sm">Novo vencimento: <strong>{end ? new Date(end+'T00:00:00').toLocaleDateString('pt-BR') : 'Sem data prevista'}</strong></p>
    <Label className="flex items-center gap-2"><Checkbox checked={invoice} onCheckedChange={v=>setInvoice(v===true)}/>Emitir fatura de renovação</Label>
    <DialogFooter><Button variant="outline" onClick={onClose} disabled={busy}>Cancelar</Button><Button onClick={save} disabled={busy||!end}>{busy?'Renovando…':'Confirmar renovação'}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
