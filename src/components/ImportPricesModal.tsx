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
  onImport: (updates: Array<{ name: string; prices: Partial<Equipment['prices']> }>) => void;
}

interface ParsedRow {
  name: string;
  daily?: number;
  weekly?: number;
  biweekly?: number;
  monthly?: number;
}

const COLUMN_ALIASES: Record<string, keyof Equipment['prices']> = {
  'diária': 'daily', 'diaria': 'daily', 'dia': 'daily', 'daily': 'daily', 'd': 'daily',
  'semana': 'weekly', 'semanal': 'weekly', 'week': 'weekly', 'weekly': 'weekly', 's': 'weekly',
  'quinzena': 'biweekly', 'quinzenal': 'biweekly', '15 dias': 'biweekly', '15dias': 'biweekly', 'biweekly': 'biweekly',
  'mensal': 'monthly', 'mês': 'monthly', 'mes': 'monthly', 'month': 'monthly', 'monthly': 'monthly', 'm': 'monthly',
};

const NAME_ALIASES = ['nome', 'equipamento', 'produto', 'item', 'descrição', 'descricao', 'name', 'equipment'];

function normalizeHeader(h: string): string {
  return h.toLowerCase().trim().replace(/[^\w\sÀ-ÿ]/g, '');
}

function parseRows(rows: Record<string, unknown>[]): ParsedRow[] {
  if (!rows.length) return [];

  const headers = Object.keys(rows[0]);
  const nameCol = headers.find(h => NAME_ALIASES.includes(normalizeHeader(h)));
  const colMap: Record<string, keyof Equipment['prices']> = {};
  headers.forEach(h => {
    const norm = normalizeHeader(h);
    if (COLUMN_ALIASES[norm]) colMap[h] = COLUMN_ALIASES[norm];
  });

  return rows
    .map(row => {
      const name = nameCol ? String(row[nameCol] ?? '').trim() : '';
      if (!name) return null;

      const parsed: ParsedRow = { name };
      Object.entries(colMap).forEach(([col, priceKey]) => {
        const raw = row[col];
        const val = parseFloat(String(raw ?? '').replace(/[R$\s]/g, '').replace(',', '.'));
        if (!isNaN(val) && val >= 0) parsed[priceKey] = val;
      });
      return parsed;
    })
    .filter((r): r is ParsedRow => r !== null && r.name !== '');
}

function downloadTemplate() {
  const data = [
    { Nome: 'Andaime Tubular', Diária: 15, Semana: 80, Quinzena: 140, Mensal: 220 },
    { Nome: 'Betoneira 400L', Diária: 120, Semana: 650, Quinzena: 1100, Mensal: 1800 },
    { Nome: 'Compactador de Solo', Diária: 180, Semana: 950, Quinzena: 1600, Mensal: 2600 },
  ];
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Equipamentos');
  XLSX.writeFile(wb, 'modelo_precos.xlsx');
}

export function ImportPricesModal({ open, equipments, onClose, onImport }: ImportPricesModalProps) {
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
            setError('Nenhum dado encontrado. Verifique se o arquivo tem colunas: Nome, Diária, Semana, Quinzena, Mensal.');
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
          const data = XLSX.utils.sheet_to_json(ws) as Record<string, unknown>[];
          const rows = parseRows(data);
          if (!rows.length) {
            setError('Nenhum dado encontrado. Verifique se o arquivo tem colunas: Nome, Diária, Semana, Quinzena, Mensal.');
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

  const matchedCount = parsed.filter(row =>
    equipments.some(eq => eq.name.toLowerCase().trim() === row.name.toLowerCase().trim())
  ).length;

  const handleApply = () => {
    const updates = parsed.map(row => ({
      name: row.name,
      prices: {
        ...(row.daily !== undefined && { daily: row.daily }),
        ...(row.weekly !== undefined && { weekly: row.weekly }),
        ...(row.biweekly !== undefined && { biweekly: row.biweekly }),
        ...(row.monthly !== undefined && { monthly: row.monthly }),
      },
    }));
    onImport(updates);
    toast({
      title: 'Preços atualizados!',
      description: `${matchedCount} equipamento(s) atualizado(s) com sucesso.`,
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
              O arquivo deve ter colunas: <strong className="text-foreground">Nome</strong>, <strong className="text-foreground">Diária</strong>, <strong className="text-foreground">Semana</strong>, <strong className="text-foreground">Quinzena</strong>, <strong className="text-foreground">Mensal</strong>. A correspondência é feita pelo nome do equipamento.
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
                <span className="text-xs text-[hsl(var(--price-daily))] font-semibold">
                  {matchedCount} correspondência(s) encontrada(s) no catálogo
                </span>
              </div>
              <div className="rounded-lg border border-border overflow-hidden">
                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-secondary text-muted-foreground text-xs uppercase">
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
                        const isMatch = equipments.some(eq => eq.name.toLowerCase().trim() === row.name.toLowerCase().trim());
                        return (
                          <tr key={i} className="border-t border-border/50 hover:bg-secondary/40">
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
                              {isMatch
                                ? <CheckCircle2 className="w-4 h-4 text-[hsl(var(--price-daily))] mx-auto" />
                                : <AlertCircle className="w-4 h-4 text-muted-foreground mx-auto opacity-40" />
                              }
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
            disabled={parsed.length === 0 || matchedCount === 0}
            onClick={handleApply}
            className="bg-primary text-primary-foreground font-semibold gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            Atualizar {matchedCount > 0 ? `${matchedCount} equipamento(s)` : 'preços'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
