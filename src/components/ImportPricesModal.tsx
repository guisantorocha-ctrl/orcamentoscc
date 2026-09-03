import { useState, useRef, useCallback, useMemo } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { Equipment } from '@/types/equipment';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Info, Download,
  Tag, ShoppingCart, Layers
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface ImportPricesModalProps {
  open: boolean;
  equipments: Equipment[];
  onClose: () => void;
  onImport: (updates: Array<{ name: string; code?: string; prices?: Partial<Equipment['prices']>; salePrice?: number; stock?: number; itemType?: Equipment['itemType'] }>) => void;
  onSaveRows?: (rows: Array<{ code?: string; name: string; daily?: number; weekly?: number; biweekly?: number; monthly?: number; sale?: number; stock?: number; cost?: number; rowType?: 'rental' | 'sale' | 'mixed' }>) => Promise<{ ok: boolean; error?: string; count?: number } | void> | void;
}

interface ParsedRow {
  code?: string;
  name: string;
  daily?: number;
  weekly?: number;
  biweekly?: number;
  monthly?: number;
  sale?: number;
  cost?: number;
  stock?: number;
}


type ImportMode = 'rental' | 'sale' | 'mixed';

const RENTAL_ALIASES: Record<string, keyof Pick<ParsedRow, 'daily' | 'weekly' | 'biweekly' | 'monthly'>> = {
  'diaria': 'daily', 'dia': 'daily', 'daily': 'daily', 'diario': 'daily',
  'semana': 'weekly', 'semanal': 'weekly', 'week': 'weekly', 'weekly': 'weekly',
  'quinzena': 'biweekly', 'quinzenal': 'biweekly', '15 dias': 'biweekly', '15dias': 'biweekly', 'biweekly': 'biweekly',
  'mensal': 'monthly', 'mes': 'monthly', 'month': 'monthly', 'monthly': 'monthly',
};

const SALE_ALIASES = [
  'venda', 'preco venda', 'preco de venda', 'valor venda', 'valor de venda',
  'sale', 'sale price', 'saleprice', 'price', 'preco', 'valor',
];

const NAME_ALIASES = ['nome', 'equipamento', 'produto', 'item', 'descricao', 'name', 'equipment'];
const CODE_ALIASES = ['codigo', 'cod', 'code', 'ref', 'referencia'];

function normalizeHeader(h: string): string {
  return String(h ?? '').toLowerCase().trim()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, '').trim();
}

function parsePrice(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 ? raw : undefined;
  const text = String(raw).trim().replace(/[R$\s]/g, '');
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

function parseCasaDoConstrutorReport(raw: unknown[][]): ParsedRow[] {
  const result: ParsedRow[] = [];
  const seen = new Set<string>();
  const dataStart = raw.findIndex(row => {
    const values = row || [];
    return String(values[3] ?? '').trim() !== '' && String(values[6] ?? '').trim() !== '';
  });

  if (dataStart < 0) return result;

  for (const row of raw.slice(dataStart)) {
    const code = String(row[3] ?? '').trim();
    const name = String(row[6] ?? '').trim();
    if (!name && !code) continue;
    if (/^(total|totais|soma)/i.test(name)) break;
    if (!name || !code) continue;

    const key = code || name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const sale = parsePrice(row[22]);
    const stock = parsePrice(row[15]);
    const cost = parsePrice(row[18]);
    if (sale === undefined && stock === undefined && cost === undefined) continue;

    result.push({ code, name, sale, stock, cost });
  }

  return result;
}

function parseRows(rows: Record<string, unknown>[]): ParsedRow[] {
  if (!rows.length) return [];
  const headers = Object.keys(rows[0]);

  const codeCol = headers.find(h => CODE_ALIASES.includes(normalizeHeader(h)));
  const nameCol = headers.find(h => NAME_ALIASES.includes(normalizeHeader(h)));

  const rentalCols: Array<[string, keyof Pick<ParsedRow, 'daily' | 'weekly' | 'biweekly' | 'monthly'>]> = [];
  let saleCol: string | undefined;
  headers.forEach(h => {
    const norm = normalizeHeader(h);
    if (RENTAL_ALIASES[norm]) rentalCols.push([h, RENTAL_ALIASES[norm]]);
    else if (SALE_ALIASES.includes(norm)) saleCol = saleCol || h;
  });

  const seen = new Set<string>();
  const result: ParsedRow[] = [];

  for (const row of rows) {
    const code = codeCol ? String(row[codeCol] ?? '').trim() : undefined;
    const name = nameCol ? String(row[nameCol] ?? '').trim() : '';
    if (!name && !code) continue;

    const key = code || name.toLowerCase();
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);

    const parsed: ParsedRow = { code: code || undefined, name: name || code || '' };
    rentalCols.forEach(([col, k]) => {
      const v = parsePrice(row[col]);
      if (v !== undefined) parsed[k] = v;
    });
    if (saleCol) {
      const v = parsePrice(row[saleCol]);
      if (v !== undefined) parsed.sale = v;
    }
    result.push(parsed);
  }
  return result.filter(r => r.name !== '' || r.code);
}

function findMatch(row: ParsedRow, equipments: Equipment[]): Equipment | undefined {
  if (row.code) {
    const byCode = equipments.find(eq =>
      eq.code && eq.code.trim().toLowerCase() === row.code!.trim().toLowerCase()
    );
    if (byCode) return byCode;
  }
  return equipments.find(eq =>
    eq.name.toLowerCase().trim() === row.name.toLowerCase().trim()
  );
}

function downloadRentalTemplate() {
  const data = [
    { Codigo: '20.01.34.03.02', Nome: 'Andaime Tubular', Diaria: 15, Semana: 80, Quinzena: 140, Mensal: 220 },
    { Codigo: '20.01.27.01.01', Nome: 'Betoneira 400L', Diaria: 120, Semana: 650, Quinzena: 1100, Mensal: 1800 },
  ];
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Locacao');
  XLSX.writeFile(wb, 'modelo_precos_locacao.xlsx');
}

function downloadSaleTemplate() {
  const data = [
    { Codigo: 'V001', Nome: 'Furadeira de Impacto', Venda: 450 },
    { Codigo: 'V002', Nome: 'Serra Mármore', Venda: 380 },
  ];
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Venda');
  XLSX.writeFile(wb, 'modelo_precos_venda.xlsx');
}

function downloadMixedTemplate() {
  const data = [
    { Codigo: 'LOC01', Nome: 'Andaime Tubular', Diaria: 15, Semana: 80, Quinzena: 140, Mensal: 220, Venda: 0 },
    { Codigo: 'V001', Nome: 'Furadeira de Impacto', Diaria: 0, Semana: 0, Quinzena: 0, Mensal: 0, Venda: 450 },
  ];
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Misto');
  XLSX.writeFile(wb, 'modelo_precos_misto.xlsx');
}

export function ImportPricesModal({ open, equipments, onClose, onImport, onSaveRows }: ImportPricesModalProps) {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [mode, setMode] = useState<ImportMode>('rental');
  const [detectedFormat, setDetectedFormat] = useState('');

  const reset = () => { setParsed([]); setFileName(''); setError(''); setDetectedFormat(''); };

  const processFile = useCallback((file: File) => {
    setError('');
    setParsed([]);
    setFileName(file.name);

    const ext = file.name.split('.').pop()?.toLowerCase();

    const finish = (rows: ParsedRow[], format = '') => {
      if (!rows.length) {
        setError('Nenhum dado encontrado. Confira se há colunas: Codigo, Nome e valores de Locação (Diária/Semana/Quinzena/Mensal) ou Venda.');
        return;
      }
      setParsed(rows);
      setDetectedFormat(format);
    };

    if (ext === 'csv') {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: result => finish(parseRows(result.data as Record<string, unknown>[])),
        error: () => setError('Erro ao ler o arquivo CSV.'),
      });
    } else if (['xlsx', 'xls', 'ods'].includes(ext ?? '')) {
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const wb = XLSX.read(e.target?.result, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const raw = XLSX.utils.sheet_to_json(ws, { header: 1 }) as unknown[][];

          let headerRowIdx = -1;
          for (let i = 0; i < Math.min(raw.length, 30); i++) {
            const row = raw[i] as any[];
            const normalized = (row || []).map(c => normalizeHeader(String(c ?? '')));
            if (normalized.some(c => CODE_ALIASES.includes(c)) || normalized.some(c => NAME_ALIASES.includes(c))) {
              headerRowIdx = i;
              break;
            }
          }

          if (headerRowIdx === -1) {
            const reportRows = parseCasaDoConstrutorReport(raw);
            if (reportRows.length) {
              finish(reportRows, 'Relatório de preços e estoque — código na coluna D, descrição na coluna G e venda na coluna W');
            } else {
              setError('Cabeçalho não encontrado. Use o modelo da tela ou um relatório com código, descrição e valor de venda.');
            }
            return;
          }

          const headers = ((raw[headerRowIdx] as any[]) || []).map(c => String(c ?? '').trim());
          const dataRows = raw.slice(headerRowIdx + 1).map(row => {
            const obj: Record<string, unknown> = {};
            headers.forEach((h, i) => { if (h) obj[h] = (row as unknown[])[i]; });
            return obj;
          });
          finish(parseRows(dataRows));
        } catch {
          setError('Erro ao ler o arquivo. Verifique se é um Excel válido.');
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      setError('Formato não suportado. Use: .xlsx, .xls, .csv ou .ods');
    }
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  // Filter rows by current mode for preview/apply
  const visibleRows = useMemo(() => {
    if (mode === 'sale') return parsed.filter(r => r.sale !== undefined);
    if (mode === 'rental') return parsed.filter(r => r.daily !== undefined || r.weekly !== undefined || r.biweekly !== undefined || r.monthly !== undefined);
    return parsed;
  }, [parsed, mode]);

  const stats = useMemo(() => {
    const matched = visibleRows.filter(r => findMatch(r, equipments));
    const matchedByCode = matched.filter(r => r.code && equipments.some(eq => eq.code && eq.code.trim().toLowerCase() === r.code!.trim().toLowerCase())).length;
    const rentalCount = parsed.filter(r => r.daily !== undefined || r.weekly !== undefined || r.biweekly !== undefined || r.monthly !== undefined).length;
    const saleCount = parsed.filter(r => r.sale !== undefined).length;
    return { matched: matched.length, matchedByCode, rentalCount, saleCount };
  }, [visibleRows, parsed, equipments]);

  const handleApply = async () => {
    const updates = visibleRows
      .filter(row => findMatch(row, equipments))
      .map(row => {
        const u: { name: string; code?: string; prices?: Partial<Equipment['prices']>; salePrice?: number; stock?: number; itemType?: Equipment['itemType'] } = {
          name: row.name,
          code: row.code,
          itemType: mode === 'sale' ? 'sale' : mode === 'rental' ? 'rental' : undefined,
        };
        if (mode !== 'sale') {
          const prices: Partial<Equipment['prices']> = {};
          if (row.daily !== undefined) prices.daily = row.daily;
          if (row.weekly !== undefined) prices.weekly = row.weekly;
          if (row.biweekly !== undefined) prices.biweekly = row.biweekly;
          if (row.monthly !== undefined) prices.monthly = row.monthly;
          if (Object.keys(prices).length) u.prices = prices;
        }
        if (mode !== 'rental' && row.sale !== undefined) {
          u.salePrice = row.sale;
        }
        if (row.stock !== undefined) u.stock = row.stock;
        return u;
      })
      .filter(u => u.prices || u.salePrice !== undefined || u.stock !== undefined);

    if (updates.length) onImport(updates);

    let savedCount = 0;
    if (onSaveRows) {
      const res = await onSaveRows(parsed.map(r => ({
        code: r.code, name: r.name,
        daily: r.daily, weekly: r.weekly, biweekly: r.biweekly, monthly: r.monthly,
        sale: r.sale, stock: r.stock, cost: r.cost,
        rowType: mode,
      })));
      if (res && res.ok === false) {
        toast({ title: 'Erro ao salvar planilha', description: res.error || 'Não foi possível salvar.', variant: 'destructive' });
        return;
      }
      savedCount = (res && 'count' in res && res.count) || parsed.length;
    }

    toast({
      title: 'Planilha importada!',
      description: `${savedCount} item(ns) salvos · ${updates.length} preço(s) aplicado(s) no catálogo.`,
    });
    reset();
    onClose();
  };

  const modeConfig = {
    rental: { label: 'Locação', icon: Tag, color: 'text-blue-400', tplFn: downloadRentalTemplate, tplLabel: 'Modelo de Locação' },
    sale: { label: 'Venda', icon: ShoppingCart, color: 'text-emerald-400', tplFn: downloadSaleTemplate, tplLabel: 'Modelo de Venda' },
    mixed: { label: 'Misto', icon: Layers, color: 'text-primary', tplFn: downloadMixedTemplate, tplLabel: 'Modelo Misto' },
  } as const;

  const current = modeConfig[mode];

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl bg-card border-border max-h-[92vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            Importar Planilha de Preços
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto flex-1 min-h-0 pr-1">
          {/* MODE TABS */}
          <Tabs value={mode} onValueChange={(v) => { setMode(v as ImportMode); }} className="w-full">
            <TabsList className="grid grid-cols-3 w-full h-12 bg-muted/40 p-1">
              {(['rental', 'sale', 'mixed'] as ImportMode[]).map(m => {
                const c = modeConfig[m];
                const Icon = c.icon;
                return (
                  <TabsTrigger key={m} value={m} className={cn(
                    "h-10 gap-2 font-bold uppercase tracking-wider text-xs",
                    "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                  )}>
                    <Icon className="w-4 h-4" />
                    {c.label}
                  </TabsTrigger>
                );
              })}
            </TabsList>

            {/* Description per mode */}
            <div className="mt-3">
              <TabsContent value="rental" className="mt-0">
                <Alert className="bg-blue-500/5 border-blue-500/30">
                  <Info className="w-4 h-4 text-blue-400" />
                  <AlertDescription className="text-sm">
                    <strong className="text-foreground">Importar preços de Locação.</strong> A planilha deve ter colunas: <code className="text-xs">Codigo</code>, <code className="text-xs">Nome</code>, <code className="text-xs">Diária</code>, <code className="text-xs">Semana</code>, <code className="text-xs">Quinzena</code>, <code className="text-xs">Mensal</code>.
                  </AlertDescription>
                </Alert>
              </TabsContent>
              <TabsContent value="sale" className="mt-0">
                <Alert className="bg-emerald-500/5 border-emerald-500/30">
                  <Info className="w-4 h-4 text-emerald-400" />
                  <AlertDescription className="text-sm">
                    <strong className="text-foreground">Importar preços de Venda.</strong> Esta tabela é independente da locação. Use <code className="text-xs">Codigo</code>, <code className="text-xs">Nome</code> e <code className="text-xs">Venda</code>; relatórios Casa do Construtor sem cabeçalho também são reconhecidos.
                  </AlertDescription>
                </Alert>
              </TabsContent>
              <TabsContent value="mixed" className="mt-0">
                <Alert className="bg-primary/5 border-primary/30">
                  <Info className="w-4 h-4 text-primary" />
                  <AlertDescription className="text-sm">
                    <strong className="text-foreground">Importar Locação + Venda juntos.</strong> Cada linha pode conter períodos de locação e/ou um valor de venda. Itens com valor zero são ignorados.
                  </AlertDescription>
                </Alert>
              </TabsContent>
            </div>
          </Tabs>

          {/* Template download */}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" className="gap-2" onClick={current.tplFn}>
              <Download className="w-4 h-4" />
              Baixar {current.tplLabel}
            </Button>
            <span className="text-xs text-muted-foreground">
              Tem dúvida do formato? Baixe o modelo, preencha e suba aqui.
            </span>
          </div>

          {/* Drop zone */}
          <div
            className={cn(
              "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all",
              isDragging ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50 bg-secondary/50'
            )}
            onClick={() => fileRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <Upload className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="font-semibold text-foreground">
              {fileName || 'Arraste o arquivo aqui ou clique para selecionar'}
            </p>
            <p className="text-sm text-muted-foreground mt-1">.xlsx, .xls, .csv, .ods</p>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,.ods"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="w-4 h-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {detectedFormat && (
            <Alert className="bg-primary/5 border-primary/30">
              <Info className="w-4 h-4 text-primary" />
              <AlertDescription className="text-sm">Formato reconhecido: {detectedFormat}. O campo <strong>Venda</strong> será aplicado somente como preço de venda; o estoque será atualizado nos itens encontrados.</AlertDescription>
            </Alert>
          )}

          {/* Stats summary */}
          {parsed.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 p-3">
                <div className="flex items-center gap-2 text-blue-400 text-[10px] font-bold uppercase tracking-wider">
                  <Tag className="w-3 h-3" /> Locação
                </div>
                <div className="text-xl font-black mt-1">{stats.rentalCount}</div>
                <div className="text-[10px] text-muted-foreground">itens com período</div>
              </div>
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3">
                <div className="flex items-center gap-2 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
                  <ShoppingCart className="w-3 h-3" /> Venda
                </div>
                <div className="text-xl font-black mt-1">{stats.saleCount}</div>
                <div className="text-[10px] text-muted-foreground">itens com valor de venda</div>
              </div>
              <div className="rounded-lg bg-primary/10 border border-primary/20 p-3">
                <div className="flex items-center gap-2 text-primary text-[10px] font-bold uppercase tracking-wider">
                  <CheckCircle2 className="w-3 h-3" /> Match
                </div>
                <div className="text-xl font-black mt-1">{stats.matched}</div>
                <div className="text-[10px] text-muted-foreground">
                  no catálogo {stats.matchedByCode > 0 && `(${stats.matchedByCode} por código)`}
                </div>
              </div>
            </div>
          )}

          {/* Preview */}
          {visibleRows.length > 0 && (
            <div>
              <Label className="text-muted-foreground text-xs uppercase tracking-wider">
                Prévia — {visibleRows.length} item(ns) no modo "{current.label}"
              </Label>
              <div className="rounded-lg border border-border overflow-hidden mt-2">
                <div className="overflow-x-auto max-h-72">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0">
                      <tr className="bg-secondary text-muted-foreground text-xs uppercase">
                        <th className="text-left px-3 py-2 font-semibold">Código</th>
                        <th className="text-left px-3 py-2 font-semibold">Nome</th>
                        {mode !== 'sale' && (
                          <>
                            <th className="text-right px-3 py-2 font-semibold text-blue-400">Diária</th>
                            <th className="text-right px-3 py-2 font-semibold text-blue-400">Semana</th>
                            <th className="text-right px-3 py-2 font-semibold text-blue-400">Quinzena</th>
                            <th className="text-right px-3 py-2 font-semibold text-blue-400">Mensal</th>
                          </>
                        )}
                        {mode !== 'rental' && (
                          <>
                            <th className="text-right px-3 py-2 font-semibold text-emerald-400">Venda</th>
                            <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Estoque</th>
                            <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Custo</th>
                          </>
                        )}
                        <th className="text-center px-3 py-2 font-semibold">Match</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map((row, i) => {
                        const match = findMatch(row, equipments);
                        const matchByCode = match && row.code && match.code?.toLowerCase() === row.code.toLowerCase();
                        return (
                          <tr key={i} className="border-t border-border/50 hover:bg-secondary/40">
                            <td className="px-3 py-2 text-muted-foreground font-mono text-xs">{row.code || '-'}</td>
                            <td className="px-3 py-2 font-medium">{row.name}</td>
                            {mode !== 'sale' && (
                              <>
                                <td className="px-3 py-2 text-right text-blue-300">{row.daily !== undefined ? `R$ ${row.daily.toFixed(2)}` : '-'}</td>
                                <td className="px-3 py-2 text-right text-blue-300">{row.weekly !== undefined ? `R$ ${row.weekly.toFixed(2)}` : '-'}</td>
                                <td className="px-3 py-2 text-right text-blue-300">{row.biweekly !== undefined ? `R$ ${row.biweekly.toFixed(2)}` : '-'}</td>
                                <td className="px-3 py-2 text-right text-blue-300">{row.monthly !== undefined ? `R$ ${row.monthly.toFixed(2)}` : '-'}</td>
                              </>
                            )}
                            {mode !== 'rental' && (
                              <>
                                <td className="px-3 py-2 text-right text-emerald-300 font-semibold">
                                  {row.sale !== undefined ? `R$ ${row.sale.toFixed(2)}` : '-'}
                                </td>
                                <td className="px-3 py-2 text-right text-muted-foreground">{row.stock !== undefined ? row.stock : '-'}</td>
                                <td className="px-3 py-2 text-right text-muted-foreground">{row.cost !== undefined ? `R$ ${row.cost.toFixed(2)}` : '-'}</td>
                              </>
                            )}
                            <td className="px-3 py-2 text-center">
                              {match ? (
                                <div className="flex items-center justify-center gap-1">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                  {matchByCode && <span className="text-[10px] text-muted-foreground">cod</span>}
                                </div>
                              ) : (
                                <AlertCircle className="w-4 h-4 text-muted-foreground mx-auto opacity-40" />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 shrink-0 pt-3 border-t border-border/50">
          <Button variant="secondary" onClick={() => { reset(); onClose(); }}>Cancelar</Button>
          <Button
            disabled={visibleRows.length === 0}
            onClick={handleApply}
            className="bg-primary text-primary-foreground font-semibold gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {stats.matched > 0
              ? `Salvar e atualizar ${stats.matched} equipamento(s)`
              : `Salvar ${visibleRows.length} item(ns)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
