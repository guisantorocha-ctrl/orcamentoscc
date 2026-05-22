import { useState, useRef, useCallback } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { Equipment } from '@/types/equipment';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Info, Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface ImportPricesModalProps {
  open: boolean;
  equipments: Equipment[];
  onClose: () => void;
  onImport: (updates: Array<{ name: string; code?: string; prices: Partial<Equipment['prices']> }>) => void;
  onSaveRows?: (rows: Array<{ code?: string; name: string; daily?: number; weekly?: number; biweekly?: number; monthly?: number }>) => Promise<{ ok: boolean; error?: string; count?: number } | void> | void;
}

interface ParsedRow {
  code?: string;
  name: string;
  daily?: number;
  weekly?: number;
  biweekly?: number;
  monthly?: number;
}

const COLUMN_ALIASES: Record<string, keyof Equipment['prices']> = {
  'diária': 'daily', 'diaria': 'daily', 'dia': 'daily', 'daily': 'daily', 'diário': 'daily', 'diario': 'daily',
  'semana': 'weekly', 'semanal': 'weekly', 'week': 'weekly', 'weekly': 'weekly',
  'quinzena': 'biweekly', 'quinzenal': 'biweekly', '15 dias': 'biweekly', '15dias': 'biweekly', 'biweekly': 'biweekly',
  'mensal': 'monthly', 'mês': 'monthly', 'mes': 'monthly', 'month': 'monthly', 'monthly': 'monthly',
};

const NAME_ALIASES = ['nome', 'equipamento', 'produto', 'item', 'descrição', 'descricao', 'name', 'equipment', 'descricao'];
const CODE_ALIASES = ['codigo', 'código', 'cod', 'code', 'ref', 'referencia', 'referência'];

function normalizeHeader(h: string): string {
  return String(h ?? '').toLowerCase().trim()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // remove accents
    .replace(/[^\w\s]/g, '').trim();
}

function parsePrice(raw: unknown): number | undefined {
  const str = String(raw ?? '').replace(/[R$\s.]/g, '').replace(',', '.');
  const val = parseFloat(str);
  return (!isNaN(val) && val >= 0) ? val : undefined;
}

/**
 * Parses raw rows from XLS/CSV.
 * Supports the Casa do Construtor report format:
 *   columns: CODIGO | DESCRICAO | DIARIO | SEMANAL | QUINZENA | MENSAL
 * Also supports generic formats with any column naming.
 * Deduplicates by code (first occurrence wins).
 */
function parseRows(rows: Record<string, unknown>[]): ParsedRow[] {
  if (!rows.length) return [];

  const headers = Object.keys(rows[0]);

  // Find columns
  const codeCol = headers.find(h => CODE_ALIASES.includes(normalizeHeader(h)));
  const nameCol = headers.find(h => NAME_ALIASES.includes(normalizeHeader(h)));

  const colMap: Record<string, keyof Equipment['prices']> = {};
  headers.forEach(h => {
    const norm = normalizeHeader(h);
    if (COLUMN_ALIASES[norm]) colMap[h] = COLUMN_ALIASES[norm];
  });

  const seenCodes = new Set<string>();
  const result: ParsedRow[] = [];

  for (const row of rows) {
    const code = codeCol ? String(row[codeCol] ?? '').trim() : undefined;
    const name = nameCol ? String(row[nameCol] ?? '').trim() : '';

    if (!name && !code) continue;

    // Deduplicate by code (same item listed multiple times = multiple units)
    const dedupeKey = code || name.toLowerCase();
    if (dedupeKey && seenCodes.has(dedupeKey)) continue;
    if (dedupeKey) seenCodes.add(dedupeKey);

    const parsed: ParsedRow = { code: code || undefined, name: name || code || '' };
    Object.entries(colMap).forEach(([col, priceKey]) => {
      const val = parsePrice(row[col]);
      if (val !== undefined) parsed[priceKey] = val;
    });

    result.push(parsed);
  }

  return result.filter(r => r.name !== '' || r.code);
}

/** Match a parsed row to an equipment: by code first, then by name */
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

function downloadTemplate() {
  const data = [
    { Codigo: '20.01.34.03.02', Nome: 'Andaime Tubular', Diária: 15, Semana: 80, Quinzena: 140, Mensal: 220 },
    { Codigo: '20.01.27.01.01', Nome: 'Betoneira 400L', Diária: 120, Semana: 650, Quinzena: 1100, Mensal: 1800 },
    { Codigo: '20.01.90.01.02', Nome: 'Compactador de Solo', Diária: 180, Semana: 950, Quinzena: 1600, Mensal: 2600 },
  ];
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Equipamentos');
  XLSX.writeFile(wb, 'modelo_precos.xlsx');
}

export function ImportPricesModal({ open, equipments, onClose, onImport, onSaveRows }: ImportPricesModalProps) {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const processFile = useCallback((file: File) => {
    setError('');
    setParsed([]);
    setFileName(file.name);

    const ext = file.name.split('.').pop()?.toLowerCase();

    if (ext === 'csv') {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: result => {
          const rows = parseRows(result.data as Record<string, unknown>[]);
          if (!rows.length) {
            setError('Nenhum dado encontrado. Verifique se o arquivo tem colunas: Codigo, Nome, Diária, Semana, Quinzena, Mensal.');
            return;
          }
          setParsed(rows);
        },
        error: () => setError('Erro ao ler o arquivo CSV.'),
      });
    } else if (['xlsx', 'xls', 'ods'].includes(ext ?? '')) {
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const wb = XLSX.read(e.target?.result, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          // Use header: 1 raw then convert to handle merged cells and header rows
          const raw = XLSX.utils.sheet_to_json(ws, { header: 1 }) as unknown[][];

          // Find the header row (contains CODIGO or DESCRICAO or NOME)
          let headerRowIdx = -1;
          for (let i = 0; i < Math.min(raw.length, 30); i++) {
            const row = raw[i] as any[];
            const normalized = (row || []).map(c => normalizeHeader(String(c ?? '')));
            if (
              normalized.some(c => CODE_ALIASES.includes(c)) ||
              normalized.some(c => NAME_ALIASES.includes(c))
            ) {
              headerRowIdx = i;
              break;
            }
          }

          if (headerRowIdx === -1) {
            setError('Cabeçalho não encontrado. Certifique-se que a planilha tem colunas: Codigo, Descricao/Nome, Diário, Semanal, Quinzena, Mensal.');
            return;
          }

          const headers = ((raw[headerRowIdx] as any[]) || []).map(c => String(c ?? '').trim());
          const dataRows = raw.slice(headerRowIdx + 1).map(row => {
            const obj: Record<string, unknown> = {};
            headers.forEach((h, i) => { if (h) obj[h] = (row as unknown[])[i]; });
            return obj;
          });

          const rows = parseRows(dataRows);
          if (!rows.length) {
            setError('Nenhum dado encontrado após o cabeçalho.');
            return;
          }
          setParsed(rows);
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

  const matchedRows = parsed.filter(row => findMatch(row, equipments));
  const matchedCount = matchedRows.length;
  const byCodeCount = parsed.filter(row => {
    if (!row.code) return false;
    return equipments.some(eq => eq.code && eq.code.trim().toLowerCase() === row.code!.trim().toLowerCase());
  }).length;

  const handleApply = async () => {
    const updates = parsed
      .filter(row => findMatch(row, equipments))
      .map(row => ({
        name: row.name,
        code: row.code,
        prices: {
          ...(row.daily !== undefined && { daily: row.daily }),
          ...(row.weekly !== undefined && { weekly: row.weekly }),
          ...(row.biweekly !== undefined && { biweekly: row.biweekly }),
          ...(row.monthly !== undefined && { monthly: row.monthly }),
        },
      }));

    if (updates.length) onImport(updates);

    // ALWAYS persist the full spreadsheet, even when nothing matched the catalog.
    // The saved rows feed autocomplete and survive until the next import replaces them.
    let savedCount = 0;
    if (onSaveRows) {
      const res = await onSaveRows(parsed.map(r => ({
        code: r.code,
        name: r.name,
        daily: r.daily,
        weekly: r.weekly,
        biweekly: r.biweekly,
        monthly: r.monthly,
      })));
      if (res && res.ok === false) {
        toast({
          title: 'Erro ao salvar planilha',
          description: res.error || 'Não foi possível salvar os itens importados.',
          variant: 'destructive',
        });
        return;
      }
      savedCount = (res && 'count' in res && res.count) || parsed.length;
    }

    toast({
      title: 'Planilha importada!',
      description: `${savedCount} item(ns) salvos · ${matchedCount} preço(s) atualizado(s) no catálogo.`,
    });
    setParsed([]);
    setFileName('');
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            Importar Preços da Planilha
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Info */}
          <Alert className="bg-secondary border-primary/30">
            <Info className="w-4 h-4 text-primary" />
            <AlertDescription className="text-sm text-muted-foreground">
              Suporta o relatório padrão da locadora. A correspondência é feita primeiro pelo <strong className="text-foreground">Código</strong> e, como fallback, pelo <strong className="text-foreground">Nome</strong> do equipamento.
            </AlertDescription>
          </Alert>

          {/* Template download */}
          <Button variant="secondary" size="sm" className="gap-2" onClick={downloadTemplate}>
            <Download className="w-4 h-4" />
            Baixar modelo de planilha
          </Button>

          {/* Drop zone */}
          <div
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
              isDragging ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50 bg-secondary/50'
            }`}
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

          {/* Preview */}
          {parsed.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-muted-foreground">
                  Prévia — {parsed.length} item(ns) encontrado(s)
                </Label>
                <div className="text-right">
                  <span className="text-xs text-[hsl(var(--price-daily))] font-semibold block">
                    {matchedCount} correspondência(s) no catálogo
                  </span>
                  {byCodeCount > 0 && (
                    <span className="text-xs text-muted-foreground">
                      {byCodeCount} por código · {matchedCount - byCodeCount} por nome
                    </span>
                  )}
                </div>
              </div>
              <div className="rounded-lg border border-border overflow-hidden">
                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-secondary text-muted-foreground text-xs uppercase">
                        <th className="text-left px-3 py-2 font-semibold">Código</th>
                        <th className="text-left px-3 py-2 font-semibold">Nome</th>
                        <th className="text-right px-3 py-2 font-semibold">Diária</th>
                        <th className="text-right px-3 py-2 font-semibold">Semana</th>
                        <th className="text-right px-3 py-2 font-semibold">Quinzena</th>
                        <th className="text-right px-3 py-2 font-semibold">Mensal</th>
                        <th className="text-center px-3 py-2 font-semibold">Match</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.map((row, i) => {
                        const match = findMatch(row, equipments);
                        const matchByCode = match && row.code && match.code?.toLowerCase() === row.code.toLowerCase();
                        return (
                          <tr key={i} className="border-t border-border/50 hover:bg-secondary/40">
                            <td className="px-3 py-2 text-muted-foreground font-mono text-xs">{row.code || '-'}</td>
                            <td className="px-3 py-2 font-medium">{row.name}</td>
                            <td className="px-3 py-2 text-right text-[hsl(var(--price-daily))]">
                              {row.daily !== undefined ? `R$ ${row.daily.toFixed(2)}` : '-'}
                            </td>
                            <td className="px-3 py-2 text-right text-[hsl(var(--price-weekly))]">
                              {row.weekly !== undefined ? `R$ ${row.weekly.toFixed(2)}` : '-'}
                            </td>
                            <td className="px-3 py-2 text-right text-[hsl(var(--price-biweekly))]">
                              {row.biweekly !== undefined ? `R$ ${row.biweekly.toFixed(2)}` : '-'}
                            </td>
                            <td className="px-3 py-2 text-right text-[hsl(var(--price-monthly))]">
                              {row.monthly !== undefined ? `R$ ${row.monthly.toFixed(2)}` : '-'}
                            </td>
                            <td className="px-3 py-2 text-center">
                              {match ? (
                                <div className="flex items-center justify-center gap-1">
                                  <CheckCircle2 className="w-4 h-4 text-[hsl(var(--price-daily))]" />
                                  {matchByCode && (
                                    <span className="text-[10px] text-muted-foreground">cod</span>
                                  )}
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

        <DialogFooter className="gap-2">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button
            disabled={parsed.length === 0}
            onClick={handleApply}
            className="bg-primary text-primary-foreground font-semibold gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            {matchedCount > 0 ? `Salvar e atualizar ${matchedCount} equipamento(s)` : `Salvar ${parsed.length} item(ns)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
