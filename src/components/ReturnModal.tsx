import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/utils';
import { Checkbox } from '@/components/ui/checkbox';
import { useInvoices } from '@/hooks/useInvoices';
import { useRentalOperations } from '@/hooks/useRentalOperations';
import { brazilToday, brazilTime, timedOverdueDays, rentalTimingText } from '@/lib/rentalTiming';
import { lateCharge, localToday } from '@/lib/rentalRules';
import {
  useReturns, ContractRecord, ContractItemRecord, ReturnItemCondition, NewReturnItem,
} from '@/hooks/useReturns';
import { Camera, X, Loader2, PackageCheck, AlertTriangle } from 'lucide-react';

interface Props {
  contract: ContractRecord;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved?: () => void;
}

const CONDITION_LABEL: Record<ReturnItemCondition, string> = {
  ok: 'OK',
  avaria_leve: 'Avaria leve',
  avaria_grave: 'Avaria grave',
  extraviado: 'Extraviado',
};

const CONDITION_COLOR: Record<ReturnItemCondition, string> = {
  ok: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  avaria_leve: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  avaria_grave: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
  extraviado: 'bg-destructive/10 text-destructive border-destructive/30',
};

interface Row {
  contract_item_id: string;
  equipment_id: string | null;
  equipment_name: string;
  qty_max: number;
  qty_returned: number;
  condition: ReturnItemCondition;
  damage_cost: number;
  damage_description: string;
  photoFiles: File[];
  asset_ids: string[];
}

export default function ReturnModal({ contract, open, onOpenChange, onSaved }: Props) {
  const { toast } = useToast();
  const { getContractItems, registerReturn } = useReturns();
  const { invoices } = useInvoices();
  const { assets, allocations } = useRentalOperations(contract.id);
  const [chargeLate, setChargeLate] = useState(false);
  const [invoiceId, setInvoiceId] = useState('new');
  const [items, setItems] = useState<ContractItemRecord[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [responsible, setResponsible] = useState('');
  const [observations, setObservations] = useState('');
  const [returnTime, setReturnTime] = useState(() => brazilTime());
  const [returnDate, setReturnDate] = useState(() => localToday());
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    getContractItems(contract.id).then((its) => {
      setItems(its);
      setRows(its.map((it) => ({
        contract_item_id: it.id,
        equipment_id: it.equipment_id,
        equipment_name: (it.equipment_snapshot?.name as string) || 'Equipamento',
        qty_max: Number(it.qty) || 0,
        qty_returned: Number(it.qty) || 0,
        condition: 'ok',
        damage_cost: 0,
        damage_description: '',
        photoFiles: [],
        asset_ids: [],
      })));
      setLoading(false);
    }).catch(e=>{ setLoading(false); toast({title:'Erro ao carregar itens',description:e.message,variant:'destructive'}); });
    setChargeLate(false); setInvoiceId('new');
    setResponsible('');
    setObservations('');
    setReturnDate(contract.rental_timing ? brazilToday() : localToday());
    setReturnTime(brazilTime());
  }, [open, contract.id, getContractItems]);

  const totals = useMemo(() => {
    const totalReturned = rows.reduce((s, r) => s + (r.qty_returned || 0), 0);
    const totalExpected = rows.reduce((s, r) => s + r.qty_max, 0);
    const damage = rows.reduce((s, r) => s + (r.damage_cost || 0), 0);
    const isTotal = totalReturned >= totalExpected && rows.every((r) => r.qty_returned >= r.qty_max);
    return { totalReturned, totalExpected, damage, isTotal };
  }, [rows]);

  const daysLate = timedOverdueDays(contract, returnDate, returnTime);
  const lateTotal = rows.reduce((sum,row) => { const item = items.find(i=>i.id===row.contract_item_id); return sum + (item ? lateCharge(item,row.qty_returned,daysLate) : 0); },0);
  const openInvoices = invoices.filter(i=>i.contract_id===contract.id && ['pendente','vencido'].includes(i.status));

  function updateRow(idx: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }

  function addPhotos(idx: number, files: FileList | null) {
    if (!files) return;
    const arr = Array.from(files).slice(0, 5);
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, photoFiles: [...r.photoFiles, ...arr].slice(0, 8) } : r)));
  }

  function removePhoto(rowIdx: number, photoIdx: number) {
    setRows((prev) => prev.map((r, i) => (i === rowIdx
      ? { ...r, photoFiles: r.photoFiles.filter((_, k) => k !== photoIdx) }
      : r)));
  }

  async function handleSave() {
    if (!returnDate || (contract.rental_timing && !/^([01]\d|2[0-3]):[0-5]\d$/.test(returnTime))) { toast({ title: 'Informe a data e o horário de devolução', variant: 'destructive' }); return; }
    if (rows.length === 0) {
      toast({ title: 'Nada para devolver', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const payload: NewReturnItem[] = rows
      .filter((r) => r.qty_returned > 0)
      .map((r) => ({
        contract_item_id: r.contract_item_id,
        equipment_id: r.equipment_id,
        equipment_name: r.equipment_name,
        qty_returned: r.qty_returned,
        condition: r.condition,
        damage_cost: r.damage_cost || 0,
        damage_description: r.damage_description || undefined,
        photoFiles: r.photoFiles,
        asset_ids: r.asset_ids,
      }));

    if (payload.length === 0) {
      toast({ title: 'Informe a quantidade devolvida em pelo menos 1 item', variant: 'destructive' });
      setSaving(false);
      return;
    }

    try {
    const result = await registerReturn({
      contract_id: contract.id,
      return_date: returnDate,
      return_time: contract.rental_timing ? returnTime : undefined,
      responsible: responsible || undefined,
      observations: observations || undefined,
      status: totals.isTotal ? 'total' : 'parcial',
      items: payload,
      charge_late: chargeLate,
      invoice_id: invoiceId === 'new' ? undefined : invoiceId,
    });
    setSaving(false);
    if (result) {
      toast({
        title: totals.isTotal ? 'Devolução total registrada' : 'Devolução parcial registrada',
        description: totals.isTotal ? 'Contrato finalizado e estoque liberado.' : 'Contrato permanece ativo.',
      });
      onSaved?.();
      onOpenChange(false);
    } else {
      toast({ title: 'Erro ao registrar devolução', variant: 'destructive' });
    }
    } catch(e) { toast({title:'Não foi possível devolver',description:(e as {message?:string}).message,variant:'destructive'}); } finally {setSaving(false);}
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-primary" />
            Registrar Devolução — {contract.number}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label htmlFor="return-date" className="text-xs">Data da devolução</Label>
              <Input id="return-date" type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
            </div>
            {contract.rental_timing && <div><Label htmlFor="return-time" className="text-xs">Horário da devolução (Brasília)</Label><Input id="return-time" type="time" value={returnTime} onChange={e => setReturnTime(e.target.value)} /></div>}
            <div className={contract.rental_timing ? '' : 'sm:col-span-2'}>
              <Label className="text-xs">Responsável / Vistoriador</Label>
              <Input value={responsible} onChange={(e) => setResponsible(e.target.value)} placeholder="Nome de quem recebeu" />
            </div>
          </div>

          {contract.rental_timing ? <p className="text-sm text-muted-foreground">{rentalTimingText(contract.rental_timing)}</p> : <p className="text-xs text-muted-foreground">Contrato anterior: atraso calculado por dia, sem tolerância por horário.</p>}
          {loading ? (
            <div className="py-8 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Carregando itens do contrato…
            </div>
          ) : rows.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              Este contrato não possui itens registrados.
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((r, idx) => (
                <div key={r.contract_item_id} className="border border-border rounded-lg p-3 bg-card/60 space-y-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm truncate">{r.equipment_name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Contratado: {r.qty_max} un.
                      </p>
                    </div>
                    <Badge className={`border ${CONDITION_COLOR[r.condition]}`}>
                      {CONDITION_LABEL[r.condition]}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <Label className="text-[10px]">Qtd. devolvida</Label>
                      <Input
                        type="number"
                        min={0}
                        max={r.qty_max}
                        value={r.qty_returned}
                        onChange={(e) => updateRow(idx, { qty_returned: Math.min(r.qty_max, Math.max(0, Number(e.target.value) || 0)) })}
                      />
                    </div>
                    <div>
                      <Label className="text-[10px]">Condição</Label>
                      <Select
                        value={r.condition}
                        onValueChange={(v) => updateRow(idx, { condition: v as ReturnItemCondition })}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {(Object.keys(CONDITION_LABEL) as ReturnItemCondition[]).map((c) => (
                            <SelectItem key={c} value={c}>{CONDITION_LABEL[c]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-2 sm:col-span-2">
                      <Label className="text-[10px]">Custo de avaria (R$)</Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={r.damage_cost}
                        onChange={(e) => updateRow(idx, { damage_cost: Math.max(0, Number(e.target.value) || 0) })}
                        disabled={r.condition === 'ok'}
                      />
                    </div>
                  </div>

                  {allocations.some(l=>l.contract_item_id===r.contract_item_id) && <div className="flex flex-wrap gap-3">{allocations.filter(l=>l.contract_item_id===r.contract_item_id).map(l=><Label key={l.asset_id} className="flex items-center gap-2 text-sm"><Checkbox checked={r.asset_ids.includes(l.asset_id)} onCheckedChange={v=>updateRow(idx,{asset_ids:v===true?[...r.asset_ids,l.asset_id]:r.asset_ids.filter(id=>id!==l.asset_id)})}/>{assets.find(a=>a.id===l.asset_id)?.asset_code || 'Patrimônio'}</Label>)}</div>}

                  {r.condition !== 'ok' && (
                    <>
                      <div>
                        <Label className="text-[10px]">Descrição da avaria</Label>
                        <Textarea
                          rows={2}
                          value={r.damage_description}
                          onChange={(e) => updateRow(idx, { damage_description: e.target.value })}
                          placeholder="Ex.: carcaça trincada, cabo cortado…"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px] flex items-center gap-1">
                          <Camera className="w-3 h-3" /> Fotos da vistoria
                        </Label>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {r.photoFiles.map((f, i) => (
                            <div key={i} className="relative w-16 h-16 rounded border border-border overflow-hidden bg-muted">
                              <img src={URL.createObjectURL(f)} alt="" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => removePhoto(idx, i)}
                                className="absolute top-0 right-0 bg-black/70 text-white rounded-bl p-0.5"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                          <label className="w-16 h-16 border border-dashed border-border rounded flex items-center justify-center cursor-pointer hover:border-primary/50">
                            <Camera className="w-4 h-4 text-muted-foreground" />
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={(e) => { addPhotos(idx, e.target.files); e.target.value = ''; }}
                            />
                          </label>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          {daysLate > 0 && <div className="border border-destructive/30 bg-destructive/5 rounded-lg p-3 space-y-3">
            <p className="font-semibold text-sm">Atraso: {daysLate} dia(s) · Diárias excedentes: {formatCurrency(lateTotal)}</p>
            <Label className="flex items-center gap-2"><Checkbox checked={chargeLate} onCheckedChange={v=>setChargeLate(v===true)}/>Adicionar diárias excedentes à fatura</Label>
            {chargeLate && <Select value={invoiceId} onValueChange={setInvoiceId}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="new">Emitir nova fatura de atraso</SelectItem>{openInvoices.map(i=><SelectItem key={i.id} value={i.id}>{i.invoice_number} · {formatCurrency(Number(i.amount))}</SelectItem>)}</SelectContent></Select>}
          </div>}
          <div>
            <Label className="text-xs">Observações gerais</Label>
            <Textarea rows={2} value={observations} onChange={(e) => setObservations(e.target.value)} />
          </div>

          <div className="rounded-lg bg-muted/40 border border-border p-3 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <span className="text-muted-foreground">Devolvido: </span>
              <span className="font-bold">{totals.totalReturned}/{totals.totalExpected}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Avarias: </span>
              <span className="font-bold text-destructive">{formatCurrency(totals.damage, 'R$')}</span>
            </div>
            <Badge className={totals.isTotal
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 border'
              : 'bg-amber-500/10 text-amber-400 border-amber-500/30 border'}>
              {totals.isTotal ? 'Devolução TOTAL — encerrará o contrato' : 'Devolução PARCIAL — contrato continua ativo'}
            </Badge>
          </div>

          {totals.isTotal && (
            <div className="flex items-start gap-2 text-xs text-amber-400 bg-amber-500/5 border border-amber-500/20 rounded p-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              Ao salvar, o contrato será marcado como <b>finalizado</b> e o estoque reservado voltará a ficar disponível.
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving || loading} className="bg-primary text-primary-foreground">
            {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Salvando…</> : 'Registrar devolução'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
