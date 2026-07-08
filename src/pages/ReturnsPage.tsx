import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toaster } from '@/components/ui/toaster';
import { formatCurrency, cn } from '@/lib/utils';
import { useReturns, ContractRecord, ReturnStatus, ReturnItemRecord } from '@/hooks/useReturns';
import ReturnModal from '@/components/ReturnModal';
import {
  ArrowLeft, Search, PackageCheck, FileSignature, ImageIcon, ChevronDown, ChevronUp,
} from 'lucide-react';
import { NotificationsBell } from '@/components/NotificationsBell';

type Filter = 'ativos' | 'finalizados' | 'todos';

const STATUS_COLOR: Record<string, string> = {
  ativo: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  finalizado: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  cancelado: 'bg-destructive/10 text-destructive border-destructive/30',
};

const RET_STATUS_COLOR: Record<ReturnStatus, string> = {
  parcial: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  total: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  cancelada: 'bg-destructive/10 text-destructive border-destructive/30',
};

export default function ReturnsPage() {
  const { contracts, returns, loading, getReturnItems, getPhotoSignedUrl } = useReturns();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('ativos');
  const [active, setActive] = useState<ContractRecord | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [items, setItems] = useState<Record<string, ReturnItemRecord[]>>({});

  const filtered = useMemo(() => {
    return contracts.filter((c) => {
      if (filter === 'ativos' && c.status !== 'ativo') return false;
      if (filter === 'finalizados' && c.status !== 'finalizado') return false;
      if (!search) return true;
      const s = search.toLowerCase();
      return (
        c.number.toLowerCase().includes(s) ||
        (c.client_snapshot?.name || '').toLowerCase().includes(s)
      );
    });
  }, [contracts, filter, search]);

  const returnsByContract = useMemo(() => {
    const map: Record<string, typeof returns> = {};
    for (const r of returns) {
      (map[r.contract_id] = map[r.contract_id] || []).push(r);
    }
    return map;
  }, [returns]);

  async function toggleExpand(returnId: string) {
    if (expanded === returnId) { setExpanded(null); return; }
    setExpanded(returnId);
    if (!items[returnId]) {
      const its = await getReturnItems(returnId);
      // resolve photo signed urls per item
      const resolved: ReturnItemRecord[] = [];
      for (const it of its) {
        const urls: string[] = [];
        for (const p of it.photos || []) {
          const url = await getPhotoSignedUrl(p);
          if (url) urls.push(url);
        }
        resolved.push({ ...it, photos: urls });
      }
      setItems((prev) => ({ ...prev, [returnId]: resolved }));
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
          <PackageCheck className="w-5 h-5 text-primary" />
          <h1 className="text-lg font-extrabold uppercase tracking-tight">Devoluções & Vistoria</h1>
          <Badge variant="secondary" className="ml-1">{contracts.length}</Badge>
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
              placeholder="Buscar por contrato ou cliente..."
              className="pl-9 bg-card border-border"
            />
          </div>
        </div>

        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList className="bg-card border border-border">
            <TabsTrigger value="ativos" className="text-xs">Ativos ({contracts.filter((c) => c.status === 'ativo').length})</TabsTrigger>
            <TabsTrigger value="finalizados" className="text-xs">Finalizados ({contracts.filter((c) => c.status === 'finalizado').length})</TabsTrigger>
            <TabsTrigger value="todos" className="text-xs">Todos ({contracts.length})</TabsTrigger>
          </TabsList>
        </Tabs>

        {loading ? (
          <p className="text-sm text-muted-foreground text-center py-12">Carregando…</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-border rounded-xl">
            <FileSignature className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              Nenhum contrato neste filtro. Aprove um orçamento e gere um contrato para começar.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => {
              const rets = returnsByContract[c.id] || [];
              return (
                <div key={c.id} className="bg-card border border-border rounded-lg overflow-hidden">
                  <div className="p-4 flex items-start gap-4 flex-wrap">
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-bold text-primary">{c.number}</span>
                        <Badge className={cn('border', STATUS_COLOR[c.status])}>{c.status}</Badge>
                      </div>
                      <p className="text-sm font-semibold mt-1 truncate">
                        {c.client_snapshot?.name || 'Sem cliente'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {c.start_date && c.end_date
                          ? `${new Date(c.start_date).toLocaleDateString('pt-BR')} → ${new Date(c.end_date).toLocaleDateString('pt-BR')}`
                          : 'Sem período definido'}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-[10px] text-muted-foreground uppercase">Total</p>
                      <p className="text-lg font-extrabold" style={{ fontFamily: 'Barlow Condensed, sans-serif' }}>
                        {formatCurrency(c.total, 'R$')}
                      </p>
                    </div>

                    <div className="flex gap-1.5">
                      {c.status === 'ativo' && (
                        <Button
                          size="sm"
                          className="gap-1.5 text-xs bg-primary text-primary-foreground"
                          onClick={() => setActive(c)}
                        >
                          <PackageCheck className="w-3.5 h-3.5" /> Registrar devolução
                        </Button>
                      )}
                    </div>
                  </div>

                  {rets.length > 0 && (
                    <div className="border-t border-border bg-muted/20 p-3 space-y-2">
                      <p className="text-[10px] uppercase text-muted-foreground font-bold">
                        Devoluções ({rets.length})
                      </p>
                      {rets.map((r) => (
                        <div key={r.id} className="bg-card/70 border border-border rounded p-2 text-xs">
                          <button
                            type="button"
                            className="w-full flex items-center justify-between gap-2"
                            onClick={() => toggleExpand(r.id)}
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span>{new Date(r.return_date).toLocaleDateString('pt-BR')}</span>
                              <Badge className={cn('border text-[10px]', RET_STATUS_COLOR[r.status])}>
                                {r.status}
                              </Badge>
                              {r.responsible && <span className="text-muted-foreground">· {r.responsible}</span>}
                              {r.damage_total > 0 && (
                                <span className="text-destructive font-semibold">
                                  Avarias: {formatCurrency(r.damage_total, 'R$')}
                                </span>
                              )}
                            </div>
                            {expanded === r.id
                              ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                              : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
                          </button>

                          {expanded === r.id && (
                            <div className="mt-2 space-y-2 border-t border-border pt-2">
                              {(items[r.id] || []).map((it) => (
                                <div key={it.id} className="flex items-start gap-2 flex-wrap">
                                  <div className="flex-1 min-w-[150px]">
                                    <p className="font-semibold">{it.equipment_name}</p>
                                    <p className="text-muted-foreground">
                                      Devolvido: {it.qty_returned} · Condição: {it.condition}
                                    </p>
                                    {it.damage_description && (
                                      <p className="text-destructive text-[11px] mt-0.5">
                                        {it.damage_description}
                                      </p>
                                    )}
                                  </div>
                                  {it.photos?.length > 0 && (
                                    <div className="flex gap-1 flex-wrap">
                                      {it.photos.map((url, i) => (
                                        <a key={i} href={url} target="_blank" rel="noreferrer"
                                          className="w-12 h-12 rounded border border-border overflow-hidden block bg-muted">
                                          <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                  {(!it.photos || it.photos.length === 0) && it.condition !== 'ok' && (
                                    <div className="flex items-center gap-1 text-muted-foreground text-[11px]">
                                      <ImageIcon className="w-3 h-3" /> Sem fotos
                                    </div>
                                  )}
                                </div>
                              ))}
                              {r.observations && (
                                <p className="text-muted-foreground italic text-[11px] pt-1 border-t border-border">
                                  {r.observations}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {active && (
        <ReturnModal
          contract={active}
          open={!!active}
          onOpenChange={(v) => !v && setActive(null)}
        />
      )}
    </div>
  );
}
