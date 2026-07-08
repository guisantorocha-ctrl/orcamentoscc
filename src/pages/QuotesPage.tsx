import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuotes, QuoteStatus, QuoteRecord } from '@/hooks/useQuotes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { formatCurrency } from '@/lib/utils';
import {
  ArrowLeft, Search, FileText, Send, CheckCircle2, XCircle,
  Trash2, FileSignature, ClipboardList,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { NotificationsBell } from '@/components/NotificationsBell';

const STATUS_LABEL: Record<QuoteStatus, string> = {
  rascunho: 'Rascunho',
  enviado: 'Enviado',
  aprovado: 'Aprovado',
  recusado: 'Recusado',
  expirado: 'Expirado',
};

const STATUS_COLOR: Record<QuoteStatus, string> = {
  rascunho: 'bg-muted text-muted-foreground border-border',
  enviado: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  aprovado: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  recusado: 'bg-destructive/10 text-destructive border-destructive/30',
  expirado: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
};

const STATUS_FILTERS: (QuoteStatus | 'all')[] = ['all', 'rascunho', 'enviado', 'aprovado', 'recusado', 'expirado'];

export default function QuotesPage() {
  const { quotes, loading, updateStatus, softDelete, generateContract } = useQuotes();
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<QuoteStatus | 'all'>('all');
  const [toDelete, setToDelete] = useState<QuoteRecord | null>(null);

  const filtered = useMemo(() => {
    return quotes.filter((q) => {
      if (filter !== 'all' && q.status !== filter) return false;
      if (!search) return true;
      const s = search.toLowerCase();
      const clientName = (q.client_snapshot?.name || '').toLowerCase();
      return q.number.toLowerCase().includes(s) || clientName.includes(s);
    });
  }, [quotes, filter, search]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: quotes.length };
    for (const q of quotes) c[q.status] = (c[q.status] || 0) + 1;
    return c;
  }, [quotes]);

  async function handleGenerateContract(q: QuoteRecord) {
    const c = await generateContract(q);
    if (c) {
      toast({ title: 'Contrato gerado', description: `Número ${(c as any).number}` });
    } else {
      toast({ title: 'Erro ao gerar contrato', variant: 'destructive' });
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Toaster />
      <header className="border-b border-border bg-card/50 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link to="/">
            <Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button>
          </Link>
          <ClipboardList className="w-5 h-5 text-primary" />
          <h1 className="text-lg font-extrabold uppercase tracking-tight">Orçamentos</h1>
          <Badge variant="secondary" className="ml-1">{quotes.length}</Badge>
          <div className="ml-auto"><NotificationsBell /></div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por número ou cliente..."
              className="pl-9 bg-card border-border"
            />
          </div>
        </div>

        <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
          <TabsList className="bg-card border border-border flex-wrap h-auto">
            {STATUS_FILTERS.map((s) => (
              <TabsTrigger key={s} value={s} className="text-xs gap-1.5">
                {s === 'all' ? 'Todos' : STATUS_LABEL[s as QuoteStatus]}
                <span className="text-[10px] opacity-70">({counts[s] || 0})</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-12">Carregando…</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-border rounded-xl">
            <FileText className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              {quotes.length === 0
                ? 'Nenhum orçamento ainda. Monte um na tela inicial e clique em "Salvar orçamento".'
                : 'Nenhum orçamento neste filtro.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((q) => (
              <div key={q.id} className="bg-card border border-border rounded-lg p-4 hover:border-primary/40 transition-colors">
                <div className="flex items-start gap-4 flex-wrap">
                  <div className="flex-1 min-w-[200px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-bold text-primary">{q.number}</span>
                      <Badge className={cn('border', STATUS_COLOR[q.status])}>{STATUS_LABEL[q.status]}</Badge>
                    </div>
                    <p className="text-sm font-semibold mt-1 truncate">
                      {q.client_snapshot?.name || 'Sem cliente'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(q.created_at).toLocaleDateString('pt-BR')} ·
                      {' '}validade {q.validity_days}d
                      {q.work_name ? ` · ${q.work_name}` : ''}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[10px] text-muted-foreground uppercase">Total</p>
                    <p className="text-lg font-extrabold" style={{ fontFamily: 'Barlow Condensed, sans-serif' }}>
                      {formatCurrency(q.total, 'R$')}
                    </p>
                  </div>

                  <div className="flex gap-1.5 flex-wrap">
                    {q.status === 'rascunho' && (
                      <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => updateStatus(q.id, 'enviado')}>
                        <Send className="w-3.5 h-3.5" /> Marcar enviado
                      </Button>
                    )}
                    {q.status === 'enviado' && (
                      <>
                        <Button size="sm" variant="outline" className="gap-1.5 text-xs border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                          onClick={() => updateStatus(q.id, 'aprovado')}>
                          <CheckCircle2 className="w-3.5 h-3.5" /> Aprovar
                        </Button>
                        <Button size="sm" variant="outline" className="gap-1.5 text-xs border-destructive/40 text-destructive hover:bg-destructive/10"
                          onClick={() => updateStatus(q.id, 'recusado')}>
                          <XCircle className="w-3.5 h-3.5" /> Recusar
                        </Button>
                      </>
                    )}
                    {q.status === 'aprovado' && (
                      <Button size="sm" className="gap-1.5 text-xs bg-primary text-primary-foreground"
                        onClick={() => handleGenerateContract(q)}>
                        <FileSignature className="w-3.5 h-3.5" /> Gerar contrato
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => setToDelete(q)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir orçamento {toDelete?.number}?</AlertDialogTitle>
            <AlertDialogDescription>O orçamento será movido para a lixeira.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={async () => { if (toDelete) { await softDelete(toDelete.id); setToDelete(null); } }}
            >Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
