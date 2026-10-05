import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ArrowLeft, FilePlus2, FileText, Loader2, ListChecks } from 'lucide-react';
import { useContracts, ContractRecord, ContractStatus } from '@/hooks/useContracts';
import { useInvoices } from '@/hooks/useInvoices';
import { ContractPDFModal } from '@/components/ContractPDFModal';
import { formatCurrency } from '@/lib/utils';
import { daysToEnd, dueLabel } from '@/lib/contractFlow';

const STATUS: { key: ContractStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'Todos' }, { key: 'ativo', label: 'Ativos' },
  { key: 'finalizado', label: 'Finalizados' }, { key: 'cancelado', label: 'Cancelados' },
];

export default function ContractsPage() {
  const { contracts, loading, updateStatus } = useContracts();
  const { invoices } = useInvoices();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<ContractStatus | 'all'>('all');
  const [open, setOpen] = useState<ContractRecord | null>(null);

  const list = useMemo(() => contracts.filter(c =>
    (status === 'all' || c.status === status) &&
    `${c.number} ${c.client_snapshot?.name || ''} ${c.work_name || ''}`.toLowerCase().includes(q.toLowerCase()),
  ), [contracts, q, status]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 glass border-b border-border">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
            <h1 className="text-lg font-black uppercase tracking-tight">Contratos</h1>
          </div>
          <Link to="/contratos/novo"><Button className="gap-2"><FilePlus2 className="w-4 h-4" />Emitir contrato</Button></Link>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input placeholder="Buscar por número, cliente ou obra" value={q} onChange={e => setQ(e.target.value)} />
          <div className="flex gap-1">
            {STATUS.map(s => (
              <Button key={s.key} size="sm" variant={status === s.key ? 'default' : 'outline'} onClick={() => setStatus(s.key)}>{s.label}</Button>
            ))}
          </div>
        </div>
        {loading ? (
          <div className="py-16 flex justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : list.length === 0 ? (
          <p className="text-center text-muted-foreground py-16">Nenhum contrato encontrado.</p>
        ) : list.map(c => {
          const d = daysToEnd(c);
          const inv = invoices.filter(i => i.contract_id === c.id && i.status !== 'cancelado');
          const pay = inv.length === 0 ? 'Sem fatura' : inv.every(i => i.status === 'pago') ? 'Pago' : inv.some(i => i.status === 'vencido') ? 'Fatura vencida' : 'Aguardando pagamento';
          return (
          <Card key={c.id} className="card-equipment p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <Link to={`/contratos/${c.id}`} className="min-w-0 flex-1">
              <div className="font-black">{c.number} <span className="text-xs uppercase text-muted-foreground ml-2">{c.status}</span></div>
              <div className="text-sm truncate">{c.client_snapshot?.name || 'Sem cliente'} {c.work_name && `· ${c.work_name}`}</div>
              <div className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString('pt-BR')} · {formatCurrency(Number(c.total))}</div>
              {c.status === 'ativo' && (
                <div className="text-xs mt-1 flex gap-2 flex-wrap">
                  <span className={pay === 'Pago' ? 'text-primary font-semibold' : 'text-muted-foreground'}>{pay}</span>
                  <span className={d !== null && d < 0 ? 'text-destructive font-semibold' : d !== null && d <= 7 ? 'text-primary font-semibold' : 'text-muted-foreground'}>· {dueLabel(d)}</span>
                </div>
              )}
            </Link>
            <div className="flex gap-2 flex-wrap">
              <Link to={`/contratos/${c.id}`}><Button size="sm" className="gap-1"><ListChecks className="w-4 h-4" />Acompanhar</Button></Link>
              <Button size="sm" variant="outline" className="gap-1" onClick={() => setOpen(c)}><FileText className="w-4 h-4" />Documento</Button>
              {c.status === 'ativo' && <>
                <Button size="sm" variant="ghost" onClick={() => updateStatus(c.id, 'cancelado')}>Cancelar</Button>
              </>}
            </div>
          </Card>
        ); })}
      </main>
      <ContractPDFModal contract={open} onClose={() => setOpen(null)} />
    </div>
  );
}
