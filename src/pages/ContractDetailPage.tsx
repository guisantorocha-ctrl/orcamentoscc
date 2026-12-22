import { invoiceCollectionMessage, isInvoiceCollectible } from '@/lib/storeDocuments';
import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useContracts, ContractItemRecord } from '@/hooks/useContracts';
import { useInvoices, PaymentMethod, InvoiceRecord } from '@/hooks/useInvoices';
import { ContractPDFModal } from '@/components/ContractPDFModal';
import ReturnModal from '@/components/ReturnModal';
import { RenewContractDialog } from '@/components/contracts/RenewContractDialog';
import { ContractOperationsPanel } from '@/components/contracts/ContractOperationsPanel';
import { ContractSignatureSection } from '@/components/contracts/ContractSignatureSection';
import { formatCurrency, cn } from '@/lib/utils';
import { daysToEnd, dueLabel, dueMessage, waLink } from '@/lib/contractFlow';
import { ArrowLeft, Check, FileText, Receipt, MessageCircle, RefreshCw, PackageCheck, Loader2 } from 'lucide-react';

const METHODS: Record<PaymentMethod, string> = {
  pix: 'PIX', boleto: 'Boleto', dinheiro: 'Dinheiro', cartao: 'Cartão', transferencia: 'Transferência', outro: 'Outro',
};
const fmtDate = (d?: string | null) => (d ? new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('pt-BR') : '—');

export default function ContractDetailPage() {
  const { data: settings } = useStoreConfiguration();
  const { id } = useParams();
  const { toast } = useToast();
  const { contracts, loading, getItems, updateStatus, renewContract, reload } = useContracts();
  const { invoices, createInvoice, markPaid, refresh } = useInvoices();
  const contract = contracts.find(c => c.id === id) || null;
  const [items, setItems] = useState<ContractItemRecord[]>([]);
  const [pdf, setPdf] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [ret, setRet] = useState(false);
  const [invOpen, setInvOpen] = useState(false);
  const [payInv, setPayInv] = useState<InvoiceRecord | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('pix');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ amount: '', due: '', method: 'pix' as PaymentMethod, line: '', url: '', ps: '', pe: '', desc: '' });

  useEffect(() => { if (id) getItems(id).then(setItems); }, [id, getItems]);

  const myInv = useMemo(() => invoices.filter(i => i.contract_id === id && i.status !== 'cancelado'), [invoices, id]);
  const hasInvoice = myInv.length > 0;
  const allPaid = hasInvoice && myInv.every(i => i.status === 'pago');
  const days = contract ? daysToEnd(contract) : null;
  const closed = contract?.status !== 'ativo';

  if (loading && !contract) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>;
  if (!contract) return <div className="p-8 text-center">Contrato não encontrado. <Link to="/contratos" className="text-primary underline">Voltar</Link></div>;

  const steps = [
    { label: 'Orçamento', done: !!contract.quote_id || true, note: contract.quote_id ? 'Aprovado' : 'Direto' },
    { label: 'Contrato', done: true },
    { label: 'Fatura', done: hasInvoice },
    { label: 'Pago', done: allPaid },
    { label: 'Em uso', done: allPaid || closed },
    { label: 'Vencimento', done: closed || (days !== null && days <= 0) },
    { label: 'Devolvido', done: contract.status === 'finalizado' },
    { label: 'Encerrado', done: closed },
  ];
  const current = steps.findIndex(s => !s.done);

  function openInvoice(prefill?: { amount: number; ps?: string; pe?: string; desc?: string; due?: string }) {
    if (!contract) return;
    setForm({
      amount: String((prefill?.amount ?? Number(contract.total)).toFixed(2)),
      due: prefill?.due || contract.start_date || new Date().toISOString().slice(0, 10),
      method: (contract.payment_method as PaymentMethod) in METHODS ? (contract.payment_method as PaymentMethod) : 'pix',
      line: '', url: '',
      ps: prefill?.ps ?? contract.start_date ?? '', pe: prefill?.pe ?? contract.end_date ?? '',
      desc: prefill?.desc ?? `Locação — contrato ${contract.number}`,
    });
    setInvOpen(true);
  }

  async function saveInvoice() {
    if (!contract) return;
    setBusy(true);
    try {
      await createInvoice({
        contract_id: contract.id, quote_id: contract.quote_id ?? null, client_id: contract.client_id,
        client_snapshot: contract.client_snapshot, description: form.desc, amount: Number(form.amount) || 0,
        due_date: form.due || null, payment_method: form.method,
        boleto_line: form.method === 'boleto' ? form.line || null : null,
        boleto_url: form.method === 'boleto' ? form.url || null : null,
        period_start: form.ps || null, period_end: form.pe || null,
      });
      toast({ title: 'Fatura emitida' });
      setInvOpen(false);
    } catch (e: any) {
      toast({ title: 'Erro ao emitir fatura', description: e.message, variant: 'destructive' });
    } finally { setBusy(false); }
  }

  async function confirmPay() {
    if (!payInv) return;
    await markPaid(payInv.id, payMethod);
    toast({ title: 'Pagamento registrado' });
    setPayInv(null);
  }

  function sendBoleto(inv: InvoiceRecord) {
    if (!contract) return;
    if (!settings || !isInvoiceCollectible(inv)) return;
    const txt = invoiceCollectionMessage(inv, settings);
    window.open(waLink(contract.client_snapshot?.phone, txt), '_blank');
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-3">
          <Link to="/contratos"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
          <div className="min-w-0">
            <h1 className="text-lg font-black uppercase tracking-tight truncate">{contract.number}</h1>
            <p className="text-xs text-muted-foreground truncate">{contract.client_snapshot?.name || 'Sem cliente'}</p>
          </div>
          <Button size="sm" variant="outline" className="ml-auto gap-1" onClick={() => setPdf(true)}><FileText className="w-4 h-4" />Documento</Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        {/* Linha do tempo */}
        <Card className="p-4 overflow-x-auto">
          <ol className="flex items-start gap-1 min-w-[640px]">
            {steps.map((s, i) => (
              <li key={s.label} className="flex-1 flex flex-col items-center text-center gap-1">
                <div className={cn('w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border',
                  s.done ? 'bg-primary text-primary-foreground border-primary'
                    : i === current ? 'border-primary text-primary' : 'border-border text-muted-foreground')}>
                  {s.done ? <Check className="w-4 h-4" /> : i + 1}
                </div>
                <span className={cn('text-[11px] font-semibold', i === current && 'text-primary')}>{s.label}</span>
              </li>
            ))}
          </ol>
        </Card>

        {/* Próximo passo */}
        {!closed && (
          <Card className="p-4 space-y-3 border-primary/40">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Próximo passo</p>
            <div className="flex flex-wrap gap-2">
              {!hasInvoice && <Button className="gap-1" onClick={() => openInvoice()}><Receipt className="w-4 h-4" />Emitir fatura</Button>}
              {hasInvoice && !allPaid && myInv.filter(i => i.status !== 'pago').map(i => (
                <Button key={i.id} className="gap-1" onClick={() => { setPayMethod(i.payment_method || 'pix'); setPayInv(i); }}>
                  <Check className="w-4 h-4" />Registrar pagamento {i.invoice_number}
                </Button>
              ))}
              <Button variant="outline" className="gap-1" onClick={() => window.open(waLink(contract.client_snapshot?.phone, dueMessage(contract, settings)), '_blank')}>
                <MessageCircle className="w-4 h-4" />Avisar vencimento
              </Button>
              <Button variant="outline" className="gap-1" disabled={busy} onClick={()=>setRenewOpen(true)}><RefreshCw className="w-4 h-4" />Renovar</Button>
              <Button variant="secondary" className="gap-1" onClick={() => setRet(true)}><PackageCheck className="w-4 h-4" />Registrar devolução</Button>
            </div>
            <p className={cn('text-sm font-semibold', days !== null && days < 0 ? 'text-destructive' : days !== null && days <= 7 ? 'text-primary' : '')}>
              {dueLabel(days)}{contract.renewal_count ? ` · renovado ${contract.renewal_count}x` : ''}
            </p>
          </Card>
        )}

        <ContractOperationsPanel contract={contract} items={items} onChanged={()=>{reload();getItems(contract.id).then(setItems);}} />
        <ContractSignatureSection contractId={contract.id} phone={contract.client_snapshot?.phone} onSigned={reload} />

        <div className="grid md:grid-cols-2 gap-4">
          <Card className="p-4 space-y-1 text-sm">
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Contrato</p>
            <p><strong>Status:</strong> {contract.status}</p>
            <p><strong>Período:</strong> {fmtDate(contract.start_date)} até {fmtDate(contract.end_date)}</p>
            <p><strong>Obra:</strong> {contract.work_name || '—'} {contract.work_address && `· ${contract.work_address}`}</p>
            <p><strong>Total:</strong> {formatCurrency(Number(contract.total))}</p>
          </Card>
          <Card className="p-4 text-sm">
            <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Equipamentos</p>
            {items.length === 0 ? <p className="text-muted-foreground">Nenhum item.</p> : items.map(it => (
              <div key={it.id} className="flex justify-between gap-2 py-1 border-b border-border last:border-0">
                <span className="truncate">{it.qty}x {it.equipment_snapshot?.name || 'Item'} <span className="text-muted-foreground">({it.period})</span></span>
                <span className="font-semibold">{formatCurrency(Number(it.subtotal))}</span>
              </div>
            ))}
          </Card>
        </div>

        <Card className="p-4 text-sm">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Faturas</p>
            <Button size="sm" variant="ghost" className="gap-1" onClick={() => openInvoice()}><Receipt className="w-4 h-4" />Nova</Button>
          </div>
          {myInv.length === 0 ? <p className="text-muted-foreground">Nenhuma fatura emitida.</p> : myInv.map(i => (
            <div key={i.id} className="flex flex-wrap items-center gap-2 py-2 border-b border-border last:border-0">
              <span className="font-mono font-bold">{i.invoice_number}</span>
              <Badge variant={i.status === 'pago' ? 'default' : i.status === 'vencido' ? 'destructive' : 'secondary'}>{i.status}</Badge>
              <span className="text-muted-foreground">venc. {fmtDate(i.due_date)}</span>
              <span className="ml-auto font-semibold">{formatCurrency(Number(i.amount))}</span>
              {isInvoiceCollectible(i) && <Button size="sm" variant="ghost" disabled={!settings} className="gap-1" onClick={() => sendBoleto(i)}><MessageCircle className="w-4 h-4" />Enviar</Button>}
              {i.status !== 'pago' && <Button size="sm" variant="outline" onClick={() => { setPayMethod(i.payment_method || 'pix'); setPayInv(i); }}>Dar baixa</Button>}
            </div>
          ))}
        </Card>
      </main>

      {renewOpen && <RenewContractDialog contract={contract} onClose={()=>setRenewOpen(false)} onSaved={()=>{reload();refresh();}}/>}
      <ContractPDFModal contract={pdf ? contract : null} onClose={() => setPdf(false)} />

      {ret && (
        <ReturnModal contract={contract as any} open={ret}
          onOpenChange={(v) => { setRet(v); if (!v) { reload(); refresh(); } }}
          onSaved={() => { reload(); refresh(); }} />
      )}

      <Dialog open={invOpen} onOpenChange={setInvOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Emitir fatura</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div><Label>Descrição</Label><Input value={form.desc} onChange={e => setForm({ ...form, desc: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Valor (R$)</Label><Input type="number" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} /></div>
              <div><Label>Vencimento</Label><Input type="date" value={form.due} onChange={e => setForm({ ...form, due: e.target.value })} /></div>
              <div><Label>Período de</Label><Input type="date" value={form.ps} onChange={e => setForm({ ...form, ps: e.target.value })} /></div>
              <div><Label>até</Label><Input type="date" value={form.pe} onChange={e => setForm({ ...form, pe: e.target.value })} /></div>
            </div>
            <div><Label>Forma de pagamento</Label>
              <Select value={form.method} onValueChange={v => setForm({ ...form, method: v as PaymentMethod })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(METHODS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {form.method === 'boleto' && <>
              <div><Label>Linha digitável do boleto</Label><Input value={form.line} onChange={e => setForm({ ...form, line: e.target.value })} /></div>
              <div><Label>Link do boleto (opcional)</Label><Input value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} /></div>
            </>}
          </div>
          <DialogFooter><Button disabled={busy} onClick={saveInvoice}>Emitir fatura</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!payInv} onOpenChange={o => !o && setPayInv(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registrar pagamento {payInv?.invoice_number}</DialogTitle></DialogHeader>
          <p className="text-sm">Valor: <strong>{formatCurrency(Number(payInv?.amount || 0))}</strong></p>
          <Select value={payMethod} onValueChange={v => setPayMethod(v as PaymentMethod)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(METHODS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
          </Select>
          <DialogFooter><Button onClick={confirmPay}>Confirmar baixa</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
