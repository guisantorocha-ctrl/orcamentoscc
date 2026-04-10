import { useState, useRef, useEffect, useMemo } from 'react';
import { Package } from 'lucide-react';
import { Equipment, BgRemovalMethod } from '@/types/equipment';
import { PRICE_PERIODS } from '@/types/equipment';
import { ImportedPriceRow } from '@/hooks/useImportedPrices';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ImagePlus, X, Pencil, FileSpreadsheet } from 'lucide-react';
import { ImageEditorModal } from '@/components/ImageEditorModal';

interface EquipmentFormProps {
  open: boolean;
  equipment?: Equipment | null;
  onClose: () => void;
  onSave: (data: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>) => void;
  importedPrices?: ImportedPriceRow[];
  existingEquipments?: Equipment[];
  bgRemovalMethod?: BgRemovalMethod;
}

type SuggestionTab = 'spreadsheet' | 'catalog';

const EMPTY_FORM = {
  name: '',
  description: '',
  category: '',
  code: '',
  unit: 'un',
  image: null as string | null,
  available: true,
  sortOrder: 0,
  prices: { daily: 0, weekly: 0, biweekly: 0, monthly: 0 },
};

export function EquipmentForm({ open, equipment, onClose, onSave, importedPrices = [], existingEquipments = [], bgRemovalMethod }: EquipmentFormProps) {
  const isEdit = !!equipment;
  const [form, setForm] = useState<typeof EMPTY_FORM>(() => equipment
    ? { ...EMPTY_FORM, ...equipment }
    : EMPTY_FORM
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionTab, setSuggestionTab] = useState<SuggestionTab>('spreadsheet');
  const fileRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setForm(equipment ? { ...EMPTY_FORM, ...equipment } : EMPTY_FORM);
      setShowSuggestions(false);
    }
  }, [open, equipment]);

  // Close suggestions on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const spreadsheetSuggestions = useMemo(() => {
    if (!form.name.trim() || isEdit || !importedPrices.length) return [];
    const q = form.name.toLowerCase().trim();
    return importedPrices.filter(r =>
      r.name.toLowerCase().includes(q) || (r.code && r.code.toLowerCase().includes(q))
    ).slice(0, 8);
  }, [form.name, importedPrices, isEdit]);

  const catalogSuggestions = useMemo(() => {
    if (!form.name.trim() || isEdit || !existingEquipments.length) return [];
    const q = form.name.toLowerCase().trim();
    return existingEquipments.filter(eq =>
      eq.name.toLowerCase().includes(q) || (eq.code && eq.code.toLowerCase().includes(q))
    ).slice(0, 8);
  }, [form.name, existingEquipments, isEdit]);

  const hasSuggestions = spreadsheetSuggestions.length > 0 || catalogSuggestions.length > 0;

  // Auto-select tab based on available results
  useEffect(() => {
    if (spreadsheetSuggestions.length > 0) setSuggestionTab('spreadsheet');
    else if (catalogSuggestions.length > 0) setSuggestionTab('catalog');
  }, [spreadsheetSuggestions.length, catalogSuggestions.length]);

  const applySuggestion = (row: ImportedPriceRow) => {
    setForm(f => ({
      ...f,
      name: row.name,
      code: row.code || f.code,
      prices: {
        daily: row.priceDailyVal || f.prices.daily,
        weekly: row.priceWeeklyVal || f.prices.weekly,
        biweekly: row.priceBiweeklyVal || f.prices.biweekly,
        monthly: row.priceMonthlyVal || f.prices.monthly,
      },
    }));
    setShowSuggestions(false);
  };

  const applyCatalogSuggestion = (eq: Equipment) => {
    setForm(f => ({
      ...f,
      name: eq.name,
      code: eq.code || f.code,
      description: eq.description || f.description,
      category: eq.category || f.category,
      unit: eq.unit || f.unit,
      prices: {
        daily: eq.prices.daily || f.prices.daily,
        weekly: eq.prices.weekly || f.prices.weekly,
        biweekly: eq.prices.biweekly || f.prices.biweekly,
        monthly: eq.prices.monthly || f.prices.monthly,
      },
    }));
    setShowSuggestions(false);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const base64 = ev.target?.result as string;
      setPendingImage(base64);
      setEditorOpen(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleEditorConfirm = (editedBase64: string) => {
    setForm(f => ({ ...f, image: editedBase64 }));
    setPendingImage(null);
  };

  const handleEditExisting = () => {
    if (form.image) {
      setPendingImage(form.image);
      setEditorOpen(true);
    }
  };

  const handlePrice = (key: keyof typeof form.prices, value: string) => {
    const num = parseFloat(value.replace(',', '.')) || 0;
    setForm(f => ({ ...f, prices: { ...f.prices, [key]: num } }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({ ...form, code: form.code.trim() || undefined, image: form.image ?? null });
    onClose();
    setForm(EMPTY_FORM);
  };

  return (
    <>
    {pendingImage && (
      <ImageEditorModal
        open={editorOpen}
        imageBase64={pendingImage}
        onClose={() => { setEditorOpen(false); setPendingImage(null); }}
        onConfirm={handleEditorConfirm}
        bgRemovalMethod={bgRemovalMethod}
      />
    )}
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            {isEdit ? 'Editar Equipamento' : 'Novo Equipamento'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Image upload */}
          <div>
            <Label className="text-muted-foreground mb-2 block">Foto do Equipamento</Label>
            <div
              className="relative h-36 rounded-lg border-2 border-dashed border-border bg-secondary flex items-center justify-center cursor-pointer hover:border-primary/50 transition-colors overflow-hidden"
              onClick={() => !form.image && fileRef.current?.click()}
            >
              {form.image ? (
                <>
                  <img src={form.image} alt="" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      className="flex items-center gap-1 bg-primary text-primary-foreground text-xs font-semibold px-3 py-1.5 rounded-full"
                      onClick={e => { e.stopPropagation(); handleEditExisting(); }}
                    >
                      <Pencil className="w-3 h-3" /> Editar
                    </button>
                    <button
                      type="button"
                      className="flex items-center gap-1 bg-secondary text-secondary-foreground text-xs font-semibold px-3 py-1.5 rounded-full"
                      onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}
                    >
                      <ImagePlus className="w-3 h-3" /> Trocar
                    </button>
                  </div>
                  <button
                    type="button"
                    className="absolute top-2 right-2 bg-destructive rounded-full p-1 text-destructive-foreground"
                    onClick={e => { e.stopPropagation(); setForm(f => ({ ...f, image: null })); }}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <ImagePlus className="w-8 h-8" />
                  <span className="text-sm">Clique para adicionar foto</span>
                  <span className="text-xs opacity-60">Fundo removido automaticamente</span>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 relative" ref={suggestionsRef}>
              <Label className="text-muted-foreground">Nome do Equipamento *</Label>
              <Input
                value={form.name}
                onChange={e => {
                  setForm(f => ({ ...f, name: e.target.value }));
                  if (!isEdit && e.target.value.trim().length >= 2) setShowSuggestions(true);
                  else setShowSuggestions(false);
                }}
                onFocus={() => {
                  if (!isEdit && form.name.trim().length >= 2 && hasSuggestions) setShowSuggestions(true);
                }}
                placeholder="Ex: Andaime Tubular"
                className="mt-1 bg-secondary border-border"
                required
                autoComplete="off"
              />
              {/* Autocomplete suggestions */}
              {showSuggestions && hasSuggestions && (
                <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-lg overflow-hidden max-h-64 overflow-y-auto">
                  {/* Tab buttons */}
                  <div className="flex border-b border-border bg-secondary">
                    {spreadsheetSuggestions.length > 0 && (
                      <button
                        type="button"
                        className={`flex-1 flex items-center justify-center gap-1 px-3 py-2 text-[11px] font-semibold transition-colors ${
                          suggestionTab === 'spreadsheet' ? 'text-primary border-b-2 border-primary bg-card' : 'text-muted-foreground hover:text-foreground'
                        }`}
                        onClick={() => setSuggestionTab('spreadsheet')}
                      >
                        <FileSpreadsheet className="w-3 h-3" />
                        Planilha ({spreadsheetSuggestions.length})
                      </button>
                    )}
                    {catalogSuggestions.length > 0 && (
                      <button
                        type="button"
                        className={`flex-1 flex items-center justify-center gap-1 px-3 py-2 text-[11px] font-semibold transition-colors ${
                          suggestionTab === 'catalog' ? 'text-primary border-b-2 border-primary bg-card' : 'text-muted-foreground hover:text-foreground'
                        }`}
                        onClick={() => setSuggestionTab('catalog')}
                      >
                        <Package className="w-3 h-3" />
                        Cadastrados ({catalogSuggestions.length})
                      </button>
                    )}
                  </div>

                  {/* Spreadsheet suggestions */}
                  {suggestionTab === 'spreadsheet' && spreadsheetSuggestions.map((row, i) => (
                    <button
                      key={`sp-${row.id || i}`}
                      type="button"
                      className="w-full text-left px-3 py-2 hover:bg-secondary/60 transition-colors border-t border-border/30 flex items-center justify-between gap-2"
                      onClick={() => applySuggestion(row)}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{row.name}</p>
                        {row.code && (
                          <p className="text-[10px] text-muted-foreground font-mono">{row.code}</p>
                        )}
                      </div>
                      <div className="text-[10px] text-muted-foreground whitespace-nowrap">
                        R$ {row.priceDailyVal.toFixed(2)}/dia
                      </div>
                    </button>
                  ))}

                  {/* Catalog suggestions */}
                  {suggestionTab === 'catalog' && catalogSuggestions.map((eq) => (
                    <button
                      key={`cat-${eq.id}`}
                      type="button"
                      className="w-full text-left px-3 py-2 hover:bg-secondary/60 transition-colors border-t border-border/30 flex items-center justify-between gap-2"
                      onClick={() => applyCatalogSuggestion(eq)}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{eq.name}</p>
                        {eq.code && (
                          <p className="text-[10px] text-muted-foreground font-mono">{eq.code}</p>
                        )}
                      </div>
                      <div className="text-[10px] text-muted-foreground whitespace-nowrap">
                        R$ {eq.prices.daily.toFixed(2)}/dia
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <Label className="text-muted-foreground">Código</Label>
              <Input
                value={form.code}
                onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
                placeholder="Ex: 20.01.34.03.02"
                className="mt-1 bg-secondary border-border font-mono text-sm"
              />
            </div>
            <div>
              <Label className="text-muted-foreground">Categoria</Label>
              <Input
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                placeholder="Ex: Andaimes"
                className="mt-1 bg-secondary border-border"
              />
            </div>
            <div>
              <Label className="text-muted-foreground">Unidade</Label>
              <Input
                value={form.unit}
                onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                placeholder="un, módulo, m²..."
                className="mt-1 bg-secondary border-border"
              />
            </div>
            <div className="col-span-2">
              <Label className="text-muted-foreground">Descrição</Label>
              <Textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Descreva o equipamento, capacidade, características..."
                className="mt-1 bg-secondary border-border resize-none"
                rows={3}
              />
            </div>
          </div>

          {/* Prices */}
          <div>
            <Label className="text-muted-foreground block mb-2">Valores de Locação (R$)</Label>
            <div className="grid grid-cols-2 gap-3">
              {PRICE_PERIODS.map(period => (
                <div key={period.key}>
                  <Label className={`text-xs font-semibold price-tag ${period.colorClass} px-2 py-0.5 rounded mb-1 inline-block`}>
                    {period.label}
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.prices[period.key] || ''}
                    onChange={e => handlePrice(period.key, e.target.value)}
                    placeholder="0,00"
                    className="bg-secondary border-border"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Switch
              checked={form.available}
              onCheckedChange={v => setForm(f => ({ ...f, available: v }))}
            />
            <Label className="text-muted-foreground">Disponível para locação</Label>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" className="bg-primary text-primary-foreground font-semibold">
              {isEdit ? 'Salvar Alterações' : 'Cadastrar Equipamento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    </>
  );
}
