import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Search } from 'lucide-react';
import { useEquipment } from '@/hooks/useEquipment';
import { Equipment, SALE_BILLING_UNITS } from '@/types/equipment';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';

type Tab = 'rental' | 'sale' | 'all';
type PriceKey = 'daily' | 'weekly' | 'biweekly' | 'monthly';
const PERIODS: { key: PriceKey; label: string }[] = [
  { key: 'daily', label: 'Diária' },
  { key: 'weekly', label: 'Semana' },
  { key: 'biweekly', label: 'Quinzena' },
  { key: 'monthly', label: 'Mensal' },
];

function MoneyCell({ value, onSave }: { value: number; onSave: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const n = Math.max(0, Number(draft.replace(/\./g, '').replace(',', '.')) || 0);
    setDraft(null);
    if (n !== value) onSave(n);
  };
  return (
    <Input
      inputMode="decimal"
      className="h-8 w-24 text-right tabular-nums"
      value={draft ?? (value || 0).toFixed(2).replace('.', ',')}
      onFocus={e => { setDraft((value || 0).toFixed(2).replace('.', ',')); e.target.select(); }}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setDraft(null); }}
    />
  );
}

function QtyCell({ value, onSave }: { value: number; onSave: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const n = Math.max(0, Math.floor(Number(draft) || 0));
    setDraft(null);
    if (n !== value) onSave(n);
  };
  return (
    <div className="flex items-center gap-1">
      <Button type="button" size="icon" variant="outline" className="h-8 w-8" aria-label="Diminuir quantidade"
        disabled={value <= 0} onClick={() => onSave(Math.max(0, value - 1))}><Minus className="w-3 h-3" /></Button>
      <Input
        inputMode="numeric"
        aria-label="Quantidade"
        className={cn('h-8 w-14 text-center tabular-nums', value === 0 && 'border-destructive text-destructive')}
        value={draft ?? String(value)}
        onFocus={e => { setDraft(String(value)); e.target.select(); }}
        onChange={e => setDraft(e.target.value.replace(/\D/g, ''))}
        onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
      />
      <Button type="button" size="icon" variant="outline" className="h-8 w-8" aria-label="Aumentar quantidade"
        onClick={() => onSave(value + 1)}><Plus className="w-3 h-3" /></Button>
    </div>
  );
}

export default function PriceListPage() {
  const { equipments, updateEquipment, isLoaded } = useEquipment();
  const [tab, setTab] = useState<Tab>('rental');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const categories = useMemo(() => [...new Set(equipments.map(e => e.category).filter(Boolean))].sort(), [equipments]);

  const rows = useMemo(() => {
    const q = search.toLowerCase();
    return equipments
      .filter(e => tab === 'all' || (tab === 'sale' ? e.itemType === 'sale' : e.itemType !== 'sale'))
      .filter(e => !category || e.category === category)
      .filter(e => !q || e.name.toLowerCase().includes(q) || (e.code ?? '').toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [equipments, tab, search, category]);

  const save = async (eq: Equipment, data: Partial<Equipment>) => {
    await updateEquipment(eq.id, data);
    toast({ title: 'Salvo', description: eq.name });
  };

  const totalQty = rows.reduce((s, e) => s + (e.stockQuantity ?? 0), 0);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/60 sticky top-0 z-20 backdrop-blur">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex items-center gap-3">
          <Link to="/"><Button variant="ghost" size="icon" aria-label="Voltar"><ArrowLeft className="w-4 h-4" /></Button></Link>
          <div>
            <h1 className="text-lg font-black text-foreground">Tabela de Preços e Estoque</h1>
            <p className="text-xs text-muted-foreground">Edite valores e quantidades direto na lista. Salva ao sair do campo.</p>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-4 py-4 space-y-4">
        <div className="flex flex-wrap gap-2 items-center">
          {([['rental', 'Locação'], ['sale', 'Venda'], ['all', 'Todos']] as const).map(([id, label]) => (
            <Button key={id} size="sm" variant={tab === id ? 'default' : 'outline'} onClick={() => setTab(id)}>{label}</Button>
          ))}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar por nome ou código" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
            value={category} onChange={e => setCategory(e.target.value)} aria-label="Categoria">
            <option value="">Todas as categorias</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <p className="text-xs text-muted-foreground">{rows.length} itens · {totalQty} unidades no total</p>

        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase">
              <tr>
                <th className="text-left p-2">Código</th>
                <th className="text-left p-2">Item</th>
                <th className="text-left p-2">Categoria</th>
                {tab === 'all' && <th className="text-left p-2">Tipo</th>}
                <th className="text-left p-2">Quantidade</th>
                {tab !== 'sale' && PERIODS.map(p => <th key={p.key} className="text-right p-2">{p.label}</th>)}
                {tab !== 'rental' && <><th className="text-left p-2">Cobrança</th><th className="text-right p-2">Preço venda</th></>}
              </tr>
            </thead>
            <tbody>
              {!isLoaded && <tr><td colSpan={12} className="p-6 text-center text-muted-foreground">Carregando…</td></tr>}
              {isLoaded && rows.length === 0 && <tr><td colSpan={12} className="p-6 text-center text-muted-foreground">Nenhum item encontrado.</td></tr>}
              {rows.map(eq => {
                const isSale = eq.itemType === 'sale';
                return (
                  <tr key={eq.id} className="border-t border-border hover:bg-muted/30">
                    <td className="p-2 text-xs text-muted-foreground whitespace-nowrap">{eq.code || '—'}</td>
                    <td className="p-2 font-semibold text-foreground min-w-[180px]">{eq.name}</td>
                    <td className="p-2 text-xs text-muted-foreground">{eq.category || '—'}</td>
                    {tab === 'all' && (
                      <td className="p-2"><span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full', isSale ? 'bg-accent text-accent-foreground' : 'bg-primary/15 text-primary')}>{isSale ? 'Venda' : 'Locação'}</span></td>
                    )}
                    <td className="p-2"><QtyCell value={eq.stockQuantity ?? 0} onSave={v => save(eq, { stockQuantity: v })} /></td>
                    {tab !== 'sale' && PERIODS.map(p => (
                      <td key={p.key} className="p-2 text-right">
                        {isSale ? <span className="text-muted-foreground">—</span> :
                          <MoneyCell value={eq.prices[p.key]} onSave={v => save(eq, { prices: { ...eq.prices, [p.key]: v } })} />}
                      </td>
                    ))}
                    {tab !== 'rental' && (
                      <>
                        <td className="p-2">
                          {isSale ? (
                            <select className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"
                              value={eq.unit || 'un'} aria-label="Forma de cobrança"
                              onChange={e => save(eq, { unit: e.target.value })}>
                              {SALE_BILLING_UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                            </select>
                          ) : <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className="p-2 text-right">
                          {isSale ? <MoneyCell value={eq.salePrice ?? 0} onSave={v => save(eq, { salePrice: v })} /> : <span className="text-muted-foreground">—</span>}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
