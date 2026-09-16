import { useState, useRef, useEffect, useMemo } from 'react';
import { Package, Sparkles, Loader2 } from 'lucide-react';
import { Equipment, BgRemovalMethod } from '@/types/equipment';
import { PRICE_PERIODS, SALE_BILLING_UNITS } from '@/types/equipment';
import { ImportedPriceRow } from '@/hooks/useImportedPrices';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ImagePlus, X, Pencil, FileSpreadsheet } from 'lucide-react';
import { ImageEditorModal } from '@/components/ImageEditorModal';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

type AiSize = 'small' | 'medium' | 'large';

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
  stockQuantity: 1,
  sortOrder: 0,
  itemType: 'rental' as 'rental' | 'sale',
  salePrice: 0,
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
  const [aiSize, setAiSize] = useState<AiSize>('medium');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiManufacturer, setAiManufacturer] = useState('');
  const [aiModel, setAiModel] = useState('');
  const [aiTechSpecs, setAiTechSpecs] = useState('');
  const [aiProductUrl, setAiProductUrl] = useState('');
  const [aiSourceUrl, setAiSourceUrl] = useState<string | null>(null);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setForm(equipment ? { ...EMPTY_FORM, ...equipment } : EMPTY_FORM);
      setShowSuggestions(false);
    }
  }, [open, equipment]);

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
    return importedPrices.filter(r => {
      const matchesType = form.itemType === 'sale'
        ? (r.rowType === 'sale' || r.rowType === 'mixed') && r.priceSaleVal > 0
        : (r.rowType === 'rental' || r.rowType === 'mixed');
      return matchesType && (r.name.toLowerCase().includes(q) || (r.code && r.code.toLowerCase().includes(q)));
    }).slice(0, 8);
  }, [form.name, form.itemType, importedPrices, isEdit]);

  const catalogSuggestions = useMemo(() => {
    if (!form.name.trim() || isEdit || !existingEquipments.length) return [];
    const q = form.name.toLowerCase().trim();
    return existingEquipments.filter(eq =>
      (form.itemType === 'sale' ? eq.itemType === 'sale' : eq.itemType !== 'sale') &&
      (eq.name.toLowerCase().includes(q) || (eq.code && eq.code.toLowerCase().includes(q)))
    ).slice(0, 8);
  }, [form.name, form.itemType, existingEquipments, isEdit]);

  const hasSuggestions = spreadsheetSuggestions.length > 0 || catalogSuggestions.length > 0;

  useEffect(() => {
    if (spreadsheetSuggestions.length > 0) setSuggestionTab('spreadsheet');
    else if (catalogSuggestions.length > 0) setSuggestionTab('catalog');
  }, [spreadsheetSuggestions.length, catalogSuggestions.length]);

  const applySuggestion = (row: ImportedPriceRow) => {
    setForm(f => ({
      ...f,
      name: row.name,
      code: row.code || f.code,
      salePrice: f.itemType === 'sale' ? (row.priceSaleVal || f.salePrice) : f.salePrice,
      stockQuantity: row.stockQuantity ?? f.stockQuantity,
      prices: f.itemType === 'sale' ? f.prices : {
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
      salePrice: f.itemType === 'sale' ? (eq.salePrice || f.salePrice) : f.salePrice,
      prices: f.itemType === 'sale' ? f.prices : {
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

  const generateDescription = async () => {
    if (!form.name.trim()) {
      toast({
        variant: 'destructive',
        title: 'Informe o nome',
        description: 'Preencha o nome do equipamento antes de gerar a descrição com IA.',
      });
      return;
    }
    setAiLoading(true);
    setAiSourceUrl(null);
    setAiWarnings([]);
    try {
      const { data, error } = await supabase.functions.invoke('generate-description', {
        body: {
          name: form.name.trim(),
          category: form.category.trim(),
          size: aiSize,
          manufacturer: aiManufacturer.trim(),
          model: aiModel.trim(),
          technicalSpecs: aiTechSpecs.trim(),
          productUrl: aiProductUrl.trim(),
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const description = String(data?.description || '').trim();
      if (!description) throw new Error('A IA não retornou texto.');
      setForm(f => ({ ...f, description }));
      setAiSourceUrl(data?.sourceUrl ?? null);
      setAiWarnings(Array.isArray(data?.warnings) ? data.warnings : []);
      toast({
        title: 'Descrição gerada',
        description: data?.sourceUrl ? 'Baseada na página oficial do fabricante.' : 'Revise — sem fonte oficial encontrada.',
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao gerar descrição',
        description: err?.message || 'Tente novamente em instantes.',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      const isSale = form.itemType === 'sale';
      await onSave({
        ...form,
        code: form.code?.trim() || undefined,
        image: form.image ?? null,
        // Locação e Venda são tabelas separadas: zera o conjunto que não se aplica.
        salePrice: isSale ? (form.salePrice ?? 0) : 0,
        prices: isSale
          ? { daily: 0, weekly: 0, biweekly: 0, monthly: 0 }
          : form.prices,
      });
      onClose();
      setForm(EMPTY_FORM);
    } catch (error) {
      console.error("Error submitting form:", error);
    }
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
      <DialogContent className="max-w-2xl bg-card border-white/5 rounded-3xl p-0 overflow-hidden shadow-2xl">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="text-2xl font-black italic uppercase tracking-tight text-foreground flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Package className="w-6 h-6" />
            </div>
            {isEdit ? 'Editar Equipamento' : 'Novo Equipamento'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-5 space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
                Visual do Item
              </Label>
              <div
                className="group relative h-56 rounded-2xl border-2 border-dashed border-white/5 bg-muted/30 flex items-center justify-center cursor-pointer hover:border-primary/40 hover:bg-muted/50 transition-all overflow-hidden"
                onClick={() => !form.image && fileRef.current?.click()}
              >
                {form.image ? (
                  <>
                    <img src={form.image} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 opacity-0 group-hover:opacity-100 transition-all duration-300 backdrop-blur-sm">
                      <Button
                        type="button"
                        size="sm"
                        className="bg-primary font-bold rounded-full h-8"
                        onClick={e => { e.stopPropagation(); handleEditExisting(); }}
                      >
                        <Pencil className="w-3.5 h-3.5 mr-1.5" /> Editar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="font-bold rounded-full h-8"
                        onClick={e => { e.stopPropagation(); fileRef.current?.click(); }}
                      >
                        <ImagePlus className="w-3.5 h-3.5 mr-1.5" /> Trocar
                      </Button>
                    </div>
                    <button
                      type="button"
                      className="absolute top-3 right-3 bg-destructive/90 hover:bg-destructive rounded-full p-1.5 text-white shadow-lg transition-transform hover:rotate-90"
                      onClick={e => { e.stopPropagation(); setForm(f => ({ ...f, image: null })); }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-3 text-muted-foreground/40 group-hover:text-primary/60 transition-colors">
                    <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center border border-white/5 group-hover:border-primary/20 shadow-inner">
                      <ImagePlus className="w-8 h-8" />
                    </div>
                    <div className="text-center">
                      <span className="text-[11px] font-black uppercase tracking-widest block">Adicionar Foto</span>
                      <span className="text-[9px] font-bold opacity-60 block mt-1">IA Remove Fundo</span>
                    </div>
                  </div>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
            </div>

            <div className="md:col-span-7 space-y-4">
              <div className="relative" ref={suggestionsRef}>
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
                  Identificação *
                </Label>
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
                  placeholder="Ex: Andaime Tubular 1.0m"
                  className="mt-1 h-11 bg-muted/40 border-white/5 font-bold focus:ring-primary/20 rounded-xl"
                  required
                  autoComplete="off"
                />
                {showSuggestions && hasSuggestions && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-2 bg-card border border-white/5 rounded-2xl shadow-2xl overflow-hidden max-h-72 overflow-y-auto backdrop-blur-xl">
                    <div className="flex border-b border-white/5 bg-muted/50 p-1 gap-1">
                      {spreadsheetSuggestions.length > 0 && (
                        <button
                          type="button"
                          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all rounded-lg ${
                            suggestionTab === 'spreadsheet' ? 'text-primary bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground'
                          }`}
                          onClick={() => setSuggestionTab('spreadsheet')}
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          Planilha
                        </button>
                      )}
                      {catalogSuggestions.length > 0 && (
                        <button
                          type="button"
                          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all rounded-lg ${
                            suggestionTab === 'catalog' ? 'text-primary bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground'
                          }`}
                          onClick={() => setSuggestionTab('catalog')}
                        >
                          <Package className="w-3.5 h-3.5" />
                          Catálogo
                        </button>
                      )}
                    </div>
                    <div className="p-1">
                      {suggestionTab === 'spreadsheet' && spreadsheetSuggestions.map((row, i) => (
                        <button
                          key={`sp-${row.id || i}`}
                          type="button"
                          className="w-full text-left p-3 hover:bg-muted/50 transition-all rounded-xl flex items-center justify-between gap-3 group"
                          onClick={() => applySuggestion(row)}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate group-hover:text-primary transition-colors">{row.name}</p>
                            {row.code && <p className="text-[10px] text-muted-foreground font-mono mt-0.5 italic">{row.code}</p>}
                          </div>
                          <div className="text-[10px] font-black text-primary bg-primary/5 px-2 py-1 rounded-md border border-primary/10 whitespace-nowrap">
                            {form.itemType === 'sale'
                              ? `Venda R$ ${row.priceSaleVal.toFixed(2)}`
                              : `Diária R$ ${row.priceDailyVal.toFixed(2)}`}
                          </div>
                        </button>
                      ))}
                      {suggestionTab === 'catalog' && catalogSuggestions.map((eq) => (
                        <button
                          key={`cat-${eq.id}`}
                          type="button"
                          className="w-full text-left p-3 hover:bg-muted/50 transition-all rounded-xl flex items-center justify-between gap-3 group"
                          onClick={() => applyCatalogSuggestion(eq)}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate group-hover:text-primary transition-colors">{eq.name}</p>
                            {eq.code && <p className="text-[10px] text-muted-foreground font-mono mt-0.5 italic">{eq.code}</p>}
                          </div>
                          <div className="text-[10px] font-black text-primary bg-primary/5 px-2 py-1 rounded-md border border-primary/10 whitespace-nowrap">
                            R$ {eq.prices.daily.toFixed(2)}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Código</Label>
                  <Input
                    value={form.code}
                    onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
                    placeholder="20.01..."
                    className="h-10 bg-muted/40 border-white/5 font-mono text-xs focus:ring-primary/20 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
                    {form.itemType === 'sale' ? 'Forma de cobrança' : 'Unidade'}
                  </Label>
                  {form.itemType === 'sale' ? (
                    <select
                      value={SALE_BILLING_UNITS.some(u => u.value === form.unit) ? form.unit : 'un'}
                      onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                      className="h-10 w-full bg-muted/40 border border-white/5 font-bold focus:ring-primary/20 rounded-xl px-3 text-sm"
                    >
                      {SALE_BILLING_UNITS.map(u => (
                        <option key={u.value} value={u.value}>{u.label}</option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      value={form.unit}
                      onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}
                      placeholder="un, m2..."
                      className="h-10 bg-muted/40 border-white/5 font-bold focus:ring-primary/20 rounded-xl"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Categoria</Label>
                  <Input
                    value={form.category}
                    onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                    placeholder="Ex: Andaimes"
                    className="h-10 bg-muted/40 border-white/5 font-bold focus:ring-primary/20 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Estoque (qtd.)</Label>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    value={form.stockQuantity}
                    onChange={e => setForm(f => ({ ...f, stockQuantity: Math.max(0, parseInt(e.target.value) || 0) }))}
                    placeholder="1"
                    className="h-10 bg-muted/40 border-white/5 font-bold focus:ring-primary/20 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Switch
                  checked={form.available}
                  onCheckedChange={v => setForm(f => ({ ...f, available: v }))}
                  className="data-[state=checked]:bg-primary h-5 w-9"
                />
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 cursor-pointer">Disponível para locação</Label>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Descrição</Label>
                  <div className="flex items-center gap-1.5">
                    <div className="flex bg-muted/40 border border-white/5 rounded-lg p-0.5">
                      {([
                        { id: 'small', label: 'Curta' },
                        { id: 'medium', label: 'Média' },
                        { id: 'large', label: 'Longa' },
                      ] as { id: AiSize; label: string }[]).map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAiSize(opt.id)}
                          className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-widest rounded-md transition-all ${
                            aiSize === opt.id
                              ? 'bg-primary text-primary-foreground shadow-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={generateDescription}
                      disabled={aiLoading || !form.name.trim()}
                      className="h-7 gap-1.5 px-2.5 text-[10px] font-black uppercase tracking-widest bg-primary/15 text-primary border border-primary/30 hover:bg-primary hover:text-primary-foreground rounded-lg"
                      title="Gerar descrição com IA"
                    >
                      {aiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                      {aiLoading ? 'Gerando' : 'IA'}
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="text-[9px] text-muted-foreground/60 italic">
                    A IA usa apenas especificações técnicas do fabricante.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAiPanelOpen(o => !o)}
                    className="text-[9px] font-black uppercase tracking-widest text-primary/80 hover:text-primary transition-colors"
                  >
                    {aiPanelOpen ? '− Fechar specs' : '+ Specs do fabricante'}
                  </button>
                </div>

                {aiPanelOpen && (
                  <div className="space-y-2 p-2.5 bg-muted/30 border border-primary/20 rounded-xl">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/70">Fabricante</Label>
                        <Input
                          value={aiManufacturer}
                          onChange={e => setAiManufacturer(e.target.value)}
                          placeholder="Ex: Bosch, Makita, CSM..."
                          className="h-8 bg-background/50 border-white/5 text-xs rounded-lg"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/70">Modelo</Label>
                        <Input
                          value={aiModel}
                          onChange={e => setAiModel(e.target.value)}
                          placeholder="Ex: GSH 27 VC"
                          className="h-8 bg-background/50 border-white/5 text-xs rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/70">
                        URL do produto no site do fabricante (opcional, máxima precisão)
                      </Label>
                      <Input
                        type="url"
                        value={aiProductUrl}
                        onChange={e => setAiProductUrl(e.target.value)}
                        placeholder="https://www.bosch.com.br/produtos/..."
                        className="h-8 bg-background/50 border-white/5 text-xs rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/70">
                        Especificações técnicas (cole do datasheet/manual do fabricante)
                      </Label>
                      <Textarea
                        value={aiTechSpecs}
                        onChange={e => setAiTechSpecs(e.target.value)}
                        placeholder="Ex: Potência 2000W, energia de impacto 65J, peso 30kg, aplicações em concreto e asfalto..."
                        rows={3}
                        className="bg-background/50 border-white/5 text-xs rounded-lg resize-none"
                      />
                    </div>
                  </div>
                )}

                <Textarea
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Características técnicas... ou clique em IA para gerar com base nas specs do fabricante"
                  className="mt-1 bg-muted/40 border-white/5 font-medium focus:ring-primary/20 rounded-xl resize-none"
                  rows={aiSize === 'large' ? 4 : aiSize === 'medium' ? 3 : 2}
                />

                {(aiSourceUrl || aiWarnings.length > 0) && (
                  <div className="mt-1.5 space-y-1">
                    {aiSourceUrl && (
                      <p className="text-[9px] text-muted-foreground/80">
                        Fonte usada:{' '}
                        <a href={aiSourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all">
                          {aiSourceUrl}
                        </a>
                      </p>
                    )}
                    {aiWarnings.map((w, i) => (
                      <p key={i} className="text-[9px] text-amber-400/90 font-medium">⚠ {w}</p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-white/5">
            <div className="space-y-3">
              <div>
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Tipo de cadastro</Label>
                <p className="text-xs text-muted-foreground mt-1">Escolha uma tabela. Os valores de locação e venda ficam separados.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {([{ id: 'rental', label: 'Locação', description: 'Diária, semana, quinzena e mensal' }, { id: 'sale', label: 'Venda', description: 'Um único preço de venda' }] as const).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setForm(f => ({
                      ...f,
                      itemType: opt.id,
                      unit: opt.id === 'sale'
                        ? (SALE_BILLING_UNITS.some(u => u.value === f.unit) ? f.unit : 'un')
                        : f.unit,
                    }))}
                    className={`text-left p-4 rounded-2xl border transition-all ${form.itemType === opt.id ? 'border-primary bg-primary/10 shadow-sm' : 'border-white/5 bg-muted/30 hover:border-primary/30'}`}
                  >
                    <span className="block text-xs font-black uppercase tracking-widest">{opt.label}</span>
                    <span className="block text-[10px] text-muted-foreground mt-1">{opt.description}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 block">
                {form.itemType === 'sale' ? 'Tabela de Preço de Venda (R$)' : 'Tabela de Preços de Locação (R$)'}
              </Label>
            </div>

            {form.itemType === 'sale' ? (
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 block">
                    Forma de cobrança
                  </Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {SALE_BILLING_UNITS.map(u => {
                      const active = ((SALE_BILLING_UNITS.some(x => x.value === form.unit) ? form.unit : 'un')) === u.value;
                      return (
                        <button
                          key={u.value}
                          type="button"
                          onClick={() => setForm(f => ({ ...f, unit: u.value }))}
                          aria-pressed={active}
                          className={`p-3 rounded-xl border text-left transition-all active:scale-95 ${active ? 'border-primary bg-primary/10 shadow-sm' : 'border-white/5 bg-muted/30 hover:border-primary/30'}`}
                        >
                          <div className={`text-sm font-black ${active ? 'text-primary' : 'text-foreground'}`}>{u.suffix}</div>
                          <div className="text-[10px] font-bold text-muted-foreground/70 leading-tight">{u.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 bg-muted/30 rounded-2xl border border-white/5 max-w-xs">
                  <div className="text-[9px] font-black uppercase tracking-widest inline-flex px-2 py-0.5 rounded-md bg-primary/15 text-primary mb-2">
                    Venda por {(SALE_BILLING_UNITS.find(u => u.value === form.unit)?.suffix ?? form.unit) || 'un'}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.salePrice || ''}
                      onChange={e => setForm(f => ({ ...f, salePrice: parseFloat(e.target.value.replace(',', '.')) || 0 }))}
                      placeholder="0,00"
                      className="h-10 bg-transparent border-0 font-black focus:ring-0 text-lg p-0"
                    />
                    <span className="text-xs font-black text-muted-foreground whitespace-nowrap">
                      /{(SALE_BILLING_UNITS.find(u => u.value === form.unit)?.suffix ?? form.unit) || 'un'}
                    </span>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground/70 font-medium">
                  Ex.: escovas cobradas por centímetro de cerda, pedras diamantadas por milímetro.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {PRICE_PERIODS.map(period => (
                  <div key={period.key} className="space-y-2 p-3 bg-muted/30 rounded-2xl border border-white/5">
                    <div className={`text-[9px] font-black uppercase tracking-widest inline-flex px-2 py-0.5 rounded-md ${period.colorClass}`}>
                      {period.label}
                    </div>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.prices[period.key] || ''}
                      onChange={e => handlePrice(period.key, e.target.value)}
                      placeholder="0,00"
                      className="h-10 bg-transparent border-0 font-black focus:ring-0 text-lg p-0"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/5">
            <Button type="button" variant="ghost" onClick={onClose} className="font-bold uppercase tracking-widest text-[10px]">
              Cancelar
            </Button>
            <Button type="submit" className="bg-primary text-primary-foreground font-black uppercase tracking-tighter px-10 h-12 shadow-glow hover:scale-105 active:scale-95 transition-all rounded-xl">
              {isEdit ? 'Salvar Alterações' : 'Criar Equipamento'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    </>
  );
}
