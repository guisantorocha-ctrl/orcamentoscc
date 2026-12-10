import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useInvoices, InvoiceStatus, PaymentMethod, CreateInvoicePayload } from '@/hooks/useInvoices';
import { useQuotes } from '@/hooks/useQuotes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Toaster } from '@/components/ui/toaster';
import { toast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/utils';
import {
  ArrowLeft, Plus, DollarSign, CheckCircle2, XCircle, Trash2, Loader2, AlertTriangle, FileText,
} from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { NotificationsBell } from '@/components/NotificationsBell';
import { InvoiceDocumentModal } from '@/components/InvoiceDocumentModal';
import { useStoreConfiguration } from '@/hooks/useStoreConfiguration';
import type { InvoiceRecord } from '@/hooks/useInvoices';

const STATUS_LABEL: Record<InvoiceStatus, string> = {
  pendente: 'Pendente',
  pago: 'Pago',
  vencido: 'Vencido',
  cancelado: 'Cancelado',
};

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  pendente: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  pago: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
  vencido: 'bg-red-500/15 text-red-500 border-red-500/30',
  cancelado: 'bg-muted text-muted-foreground border-border',
};

const METHOD_LABEL: Record<PaymentMethod, string> = {
  pix: 'PIX',
  boleto: 'Boleto',
  dinheiro: 'Dinheiro',
  cartao: 'Cartão',
  transferencia: 'Transferência',
  outro: 'Outro',
};

export default function FinancePage() {
  const {
    invoices, damageCharges, loading,
    createInvoice, markPaid, cancelInvoice, deleteInvoice,
  } = useInvoices();
  const { quotes } = useQuotes();
  const { data: storeSettings, isPending: settingsPending, isError: settingsError, refetch: reloadSettings } = useStoreConfiguration();
  const [documentInvoice, setDocumentInvoice] = useState<InvoiceRecord | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('pix');

  // Form state
  const [form, setForm] = useState<CreateInvoicePayload>({
    amount: 0,
    description: '',
    due_date: '',
    payment_method: 'pix',
    notes: '',
    quote_id: null,
    client_id: null,
  });

  const filtered = useMemo(() => {
    return invoices.filter(i => {
      if (statusFilter !== 'all' && i.status !== statusFilter) return false;
      if (search) {
        const s = search.toLowerCase();
        const name = (i.client_snapshot?.name ?? '').toLowerCase();
        return i.invoice_number.toLowerCase().includes(s) || name.includes(s) || (i.description ?? '').toLowerCase().includes(s);
      }
      return true;
    });
  }, [invoices, statusFilter, search]);

  const totals = useMemo(() => {
    const acc = { pendente: 0, pago: 0, vencido: 0, cancelado: 0 };
    invoices.forEach(i => { acc[i.status] += Number(i.amount || 0); });
    return acc;
  }, [invoices]);

  const unlinkedDamages = damageCharges.filter(d => !d.invoice_id);

  const handleCreate = async () => {
    if (!form.amount || form.amount <= 0) {
      toast({ title: 'Valor obrigatório', description: 'Informe o valor da fatura.', variant: 'destructive' });
      return;
    }
    try {
      // If a quote is selected, snapshot the client info
      let snapshot: any = null;
      let clientId: string | null = form.client_id ?? null;
      if (form.quote_id) {
        const q = quotes.find(x => x.id === form.quote_id);
        if (q) {
          snapshot = q.client_snapshot;
          clientId = q.client_id;
        }
      }
      await createInvoice({
        ...form,
        client_id: clientId,
        client_snapshot: snapshot,
        due_date: form.due_date || null,
      });
      toast({ title: 'Fatura criada', description: 'Nova fatura registrada com sucesso.' });
      setShowCreate(false);
      setForm({ amount: 0, description: '', due_date: '', payment_method: 'pix', notes: '', quote_id: null, client_id: null });
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message ?? 'Falha ao criar fatura.', variant: 'destructive' });
    }
  };

  const handlePay = async () => {
    if (!payingId) return;
    try {
      await markPaid(payingId, payMethod);
      toast({ title: 'Pagamento registrado', description: `Fatura marcada como paga (${METHOD_LABEL[payMethod]}).` });
      setPayingId(null);
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/50 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link to="/">
              <Button variant="ghost" size="sm" className="gap-2">
                <ArrowLeft className="w-4 h-4" /> Voltar
              </Button>
            </Link>
            <div>
              <h1 className="text-lg font-black tracking-tight flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-primary" /> Financeiro
              </h1>
              <p className="text-xs text-muted-foreground">Faturas, cobranças e avarias</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <Button onClick={() => setShowCreate(true)} className="gap-2">
              <Plus className="w-4 h-4" /> Nova Fatura
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {settingsError && <div role="alert" className="rounded-xl border border-border p-4 flex flex-wrap gap-3 items-center"><p>Não foi possível carregar os dados de recebimento da loja.</p><Button variant="outline" onClick={() => reloadSettings()}>Recarregar dados da loja</Button></div>}
        {/* Totals */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {(['pendente', 'pago', 'vencido', 'cancelado'] as InvoiceStatus[]).map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(statusFilter === s ? 'all' : s)}
              className={`rounded-xl border p-4 text-left transition-all ${
                statusFilter === s ? 'ring-2 ring-primary' : ''
              } ${STATUS_STYLES[s]}`}
            >
              <div className="text-xs font-bold uppercase opacity-80">{STATUS_LABEL[s]}</div>
              <div className="text-xl font-black mt-1">{formatCurrency(totals[s])}</div>
            </button>
          ))}
        </div>

        {/* Damage charges alert */}
        {unlinkedDamages.length > 0 && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
            <div className="flex-1">
              <div className="font-bold text-amber-500">
                {unlinkedDamages.length} custo(s) de avaria pendente(s) de cobrança
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Total: {formatCurrency(unlinkedDamages.reduce((s, d) => s + Number(d.amount || 0), 0))}
              </div>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="Buscar por número, cliente ou descrição..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="max-w-md"
          />
          <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {(['pendente', 'pago', 'vencido', 'cancelado'] as InvoiceStatus[]).map(s => (
                <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* List */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-muted-foreground">
              <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
              Nenhuma fatura encontrada.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {filtered.map(inv => (
                <div key={inv.id} className="p-4 flex flex-col md:flex-row md:items-center gap-3 hover:bg-muted/30">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-primary">{inv.invoice_number}</span>
                      <Badge className={STATUS_STYLES[inv.status]}>{STATUS_LABEL[inv.status]}</Badge>
                      {inv.payment_method && (
                        <Badge variant="outline" className="text-xs">{METHOD_LABEL[inv.payment_method]}</Badge>
                      )}
                    </div>
                    <div className="text-sm mt-1 truncate">
                      {inv.client_snapshot?.name ?? inv.description ?? '—'}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {inv.due_date && <>Venc: {new Date(inv.due_date + 'T00:00:00').toLocaleDateString('pt-BR')} · </>}
                      Criada: {new Date(inv.created_at).toLocaleDateString('pt-BR')}
                      {inv.paid_at && <> · Pago: {new Date(inv.paid_at).toLocaleDateString('pt-BR')}</>}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-lg font-black tabular-nums">{formatCurrency(Number(inv.amount))}</div>
                    <Button size="sm" variant="outline" disabled={settingsPending || !storeSettings} onClick={() => setDocumentInvoice(inv)} aria-label={`Abrir fatura ${inv.invoice_number}`}><FileText className="w-3.5 h-3.5 mr-1" />Fatura / cobrança</Button>
                    {inv.status === 'pendente' || inv.status === 'vencido' ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1"
                          onClick={() => { setPayingId(inv.id); setPayMethod(inv.payment_method ?? 'pix'); }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Pagar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="gap-1 text-muted-foreground"
                          onClick={() => cancelInvoice(inv.id)}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </Button>
                      </>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => setDeleteId(inv.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Create dialog */}
      {documentInvoice && storeSettings && <InvoiceDocumentModal invoice={documentInvoice} settings={storeSettings} onClose={() => setDocumentInvoice(null)} />}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nova Fatura</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-muted-foreground">Orçamento vinculado (opcional)</label>
              <Select value={form.quote_id ?? 'none'} onValueChange={v => setForm(f => ({ ...f, quote_id: v === 'none' ? null : v }))}>
                <SelectTrigger><SelectValue placeholder="Selecionar..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {quotes.slice(0, 50).map(q => (
                    <SelectItem key={q.id} value={q.id}>
                      {q.number} — {q.client_snapshot?.name ?? 'sem cliente'} ({formatCurrency(Number(q.total))})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-bold text-muted-foreground">Descrição</label>
              <Input value={form.description ?? ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Ex: Locação de andaimes - Obra X" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-muted-foreground">Valor (R$)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.amount || ''}
                  onChange={e => setForm(f => ({ ...f, amount: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-muted-foreground">Vencimento</label>
                <Input type="date" value={form.due_date ?? ''} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-muted-foreground">Forma de pagamento</label>
              <Select value={form.payment_method ?? 'pix'} onValueChange={(v: PaymentMethod) => setForm(f => ({ ...f, payment_method: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map(m => (
                    <SelectItem key={m} value={m}>{METHOD_LABEL[m]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-bold text-muted-foreground">Observações</label>
              <Textarea value={form.notes ?? ''} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowCreate(false)}>Cancelar</Button>
            <Button onClick={handleCreate}>Criar Fatura</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pay dialog */}
      <Dialog open={!!payingId} onOpenChange={o => !o && setPayingId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Registrar Pagamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-xs font-bold text-muted-foreground">Forma de pagamento</label>
            <Select value={payMethod} onValueChange={(v: PaymentMethod) => setPayMethod(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map(m => (
                  <SelectItem key={m} value={m}>{METHOD_LABEL[m]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPayingId(null)}>Cancelar</Button>
            <Button onClick={handlePay} className="gap-2">
              <CheckCircle2 className="w-4 h-4" /> Confirmar Pagamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={o => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir fatura?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (deleteId) await deleteInvoice(deleteId);
                setDeleteId(null);
              }}
              className="bg-destructive text-destructive-foreground"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Toaster />
    </div>
  );
}
