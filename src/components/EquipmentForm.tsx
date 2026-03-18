import { useState, useRef, useEffect } from 'react';
import { Equipment } from '@/types/equipment';
import { PRICE_PERIODS } from '@/types/equipment';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ImagePlus, X, Pencil } from 'lucide-react';
import { ImageEditorModal } from '@/components/ImageEditorModal';

interface EquipmentFormProps {
  open: boolean;
  equipment?: Equipment | null;
  onClose: () => void;
  onSave: (data: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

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

export function EquipmentForm({ open, equipment, onClose, onSave }: EquipmentFormProps) {
  const isEdit = !!equipment;
  const [form, setForm] = useState<typeof EMPTY_FORM>(() => equipment
    ? { ...EMPTY_FORM, ...equipment }
    : EMPTY_FORM
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Sync form state when modal opens or equipment changes (fix: edit form was showing empty)
  useEffect(() => {
    if (open) {
      setForm(equipment ? { ...EMPTY_FORM, ...equipment } : EMPTY_FORM);
    }
  }, [open, equipment]);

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
    // Reset input so the same file can be selected again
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
                  {/* Overlay controls */}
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
            <div className="col-span-2">
              <Label className="text-muted-foreground">Nome do Equipamento *</Label>
              <Input
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Ex: Andaime Tubular"
                className="mt-1 bg-secondary border-border"
                required
              />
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
