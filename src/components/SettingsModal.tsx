import { StoreSettings, DEFAULT_MESSAGE_TEMPLATE, DEFAULT_QUOTE_TEMPLATE, ThemeColors, BgRemovalMethod } from '@/types/equipment';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useState } from 'react';
import { Settings, MessageCircle, RotateCcw, Tag, ClipboardList, Palette } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { PRICE_PERIODS } from '@/types/equipment';

interface SettingsModalProps {
  open: boolean;
  settings: StoreSettings;
  onClose: () => void;
  onSave: (data: Partial<StoreSettings>) => void;
}

const TEMPLATE_VARS = [
  { key: '{nome}', desc: 'Nome do equipamento' },
  { key: '{descricao}', desc: 'Descrição' },
  { key: '{precos}', desc: 'Bloco de preços por período' },
  { key: '{desconto}', desc: 'Linha de oferta (só aparece se houver desconto)' },
  { key: '{disponivel}', desc: 'Disponível / Sob consulta' },
  { key: '{loja}', desc: 'Nome da loja' },
  { key: '{unidade}', desc: 'Unidade (un, módulo...)' },
];

const QUOTE_TEMPLATE_VARS = [
  { key: '{loja}', desc: 'Nome da loja' },
  { key: '{itens}', desc: 'Lista de equipamentos com preços' },
  { key: '{desconto}', desc: 'Linha de desconto (só aparece se houver)' },
  { key: '{total}', desc: 'Valor total do orçamento' },
];

const SAMPLE_PRICES = { daily: 120, weekly: 650, biweekly: 1100, monthly: 1800 };

// Default CSS variable values (HSL without hsl())
const CSS_DEFAULTS: Required<ThemeColors> = {
  primary: '25 95% 53%',
  background: '220 13% 10%',
  card: '220 13% 14%',
  priceDaily: '142 71% 45%',
  priceWeekly: '204 94% 51%',
  priceBiweekly: '262 83% 58%',
  priceMonthly: '25 95% 53%',
};

/** Convert HSL string "H S% L%" → hex for color input */
function hslToHex(hsl: string): string {
  try {
    const [h, s, l] = hsl.split(' ').map(v => parseFloat(v));
    const sNorm = s / 100;
    const lNorm = l / 100;
    const a = sNorm * Math.min(lNorm, 1 - lNorm);
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const color = lNorm - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  } catch {
    return '#f97316';
  }
}

/** Convert hex "#RRGGBB" → HSL string "H S% L%" */
function hexToHsl(hex: string): string {
  try {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }
    return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
  } catch {
    return '25 95% 53%';
  }
}

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (hsl: string) => void;
  defaultValue: string;
}

function ColorField({ label, value, onChange, defaultValue }: ColorFieldProps) {
  const hex = hslToHex(value || defaultValue);
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <div
          className="w-5 h-5 rounded border border-border flex-shrink-0"
          style={{ background: `hsl(${value || defaultValue})` }}
        />
        <Label className="text-muted-foreground text-xs truncate">{label}</Label>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <input
          type="color"
          value={hex}
          onChange={e => onChange(hexToHsl(e.target.value))}
          className="w-8 h-8 rounded cursor-pointer border border-border bg-transparent p-0.5"
          title={label}
        />
        <button
          type="button"
          onClick={() => onChange(defaultValue)}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title="Restaurar padrão"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

export function SettingsModal({ open, settings, onClose, onSave }: SettingsModalProps) {
  const [form, setForm] = useState(settings);

  const handleOpen = (isOpen: boolean) => {
    if (isOpen) setForm(settings);
    else onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    onClose();
  };

  const handleRestoreTemplate = () => {
    setForm(f => ({ ...f, messageTemplate: DEFAULT_MESSAGE_TEMPLATE }));
  };

  const handleRestoreQuoteTemplate = () => {
    setForm(f => ({ ...f, quoteTemplate: DEFAULT_QUOTE_TEMPLATE }));
  };

  const globalDiscount = form.globalDiscount ?? 0;
  const discounted = (p: number) => p * (1 - globalDiscount / 100);

  const colors = form.themeColors ?? {};
  const setColor = (key: keyof ThemeColors, value: string) => {
    setForm(f => ({ ...f, themeColors: { ...f.themeColors, [key]: value } }));
  };

  const handleResetAllColors = () => {
    setForm(f => ({ ...f, themeColors: {} }));
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogContent className="max-w-2xl bg-card border-white/5 rounded-3xl p-0 overflow-hidden shadow-2xl">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="text-2xl font-black italic uppercase tracking-tight text-foreground flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Settings className="w-6 h-6" />
            </div>
            Ajustes do Sistema
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="px-6 pb-6">
          <Tabs defaultValue="geral" className="w-full">
            <TabsList className="w-full h-12 bg-muted/30 p-1 rounded-2xl border border-white/5 mb-6">
              <TabsTrigger value="geral" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all">
                <Settings className="w-3.5 h-3.5" />
                Geral
              </TabsTrigger>
              <TabsTrigger value="aparencia" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all">
                <Palette className="w-3.5 h-3.5" />
                Cores
              </TabsTrigger>
              <TabsTrigger value="desconto" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all">
                <Tag className="w-3.5 h-3.5" />
                Oferta
              </TabsTrigger>
              <TabsTrigger value="mensagem" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all">
                <MessageCircle className="w-3.5 h-3.5" />
                Textos
              </TabsTrigger>
              <TabsTrigger value="orcamento" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all">
                <ClipboardList className="w-3.5 h-3.5" />
                Layout
              </TabsTrigger>
            </TabsList>

            {/* Aba Geral */}
            <TabsContent value="geral" className="space-y-6 mt-0">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Nome da Empresa</Label>
                  <Input
                    value={form.storeName}
                    onChange={e => setForm(f => ({ ...f, storeName: e.target.value }))}
                    placeholder="Ex: Locadora Prime"
                    className="h-11 bg-muted/30 border-white/5 font-bold focus:ring-primary/20 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">WhatsApp Oficial</Label>
                  <Input
                    value={form.whatsappNumber}
                    onChange={e => setForm(f => ({ ...f, whatsappNumber: e.target.value }))}
                    placeholder="5511999999999"
                    className="h-11 bg-muted/30 border-white/5 font-mono focus:ring-primary/20 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Símbolo Monetário</Label>
                  <Input
                    value={form.currency}
                    onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}
                    placeholder="R$"
                    className="h-11 bg-muted/30 border-white/5 font-bold focus:ring-primary/20 rounded-xl"
                    maxLength={4}
                  />
                </div>
              </div>

              <div className="space-y-3 pt-6 border-t border-white/5">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 block">Processamento de Imagem (IA)</Label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {([
                    { value: 'removebg' as BgRemovalMethod, label: 'Remove.bg', desc: 'API Dedicada' },
                    { value: 'gemini' as BgRemovalMethod, label: 'Gemini Pro', desc: 'Máxima Qualidade' },
                    { value: 'gemini-flash' as BgRemovalMethod, label: 'Gemini Flash', desc: 'Máxima Velocidade' },
                  ]).map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, bgRemovalMethod: opt.value }))}
                      className={`relative flex flex-col p-4 rounded-2xl border-2 text-left transition-all ${
                        (form.bgRemovalMethod ?? 'removebg') === opt.value
                          ? 'border-primary bg-primary/5 shadow-glow'
                          : 'border-white/5 bg-muted/20 hover:border-white/20'
                      }`}
                    >
                      <p className="font-black italic uppercase tracking-tighter text-sm">{opt.label}</p>
                      <p className="text-[10px] font-bold text-muted-foreground mt-1 uppercase tracking-tight opacity-60">{opt.desc}</p>
                      {(form.bgRemovalMethod ?? 'removebg') === opt.value && (
                        <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary shadow-glow" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </TabsContent>

            {/* Aba Aparência */}
            <TabsContent value="aparencia" className="space-y-6 mt-0">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Interface do Sistema</p>
                  <div className="space-y-3 p-4 bg-muted/20 rounded-2xl border border-white/5">
                    <ColorField label="Cor Identidade" value={colors.primary ?? CSS_DEFAULTS.primary} onChange={v => setColor('primary', v)} defaultValue={CSS_DEFAULTS.primary} />
                    <div className="h-px bg-white/5 my-1" />
                    <ColorField label="Cor de Fundo" value={colors.background ?? CSS_DEFAULTS.background} onChange={v => setColor('background', v)} defaultValue={CSS_DEFAULTS.background} />
                    <div className="h-px bg-white/5 my-1" />
                    <ColorField label="Cor dos Cards" value={colors.card ?? CSS_DEFAULTS.card} onChange={v => setColor('card', v)} defaultValue={CSS_DEFAULTS.card} />
                  </div>
                </div>

                <div className="space-y-4">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Tags de Precificação</p>
                  <div className="space-y-3 p-4 bg-muted/20 rounded-2xl border border-white/5">
                    <ColorField label="Período: Dia" value={colors.priceDaily ?? CSS_DEFAULTS.priceDaily} onChange={v => setColor('priceDaily', v)} defaultValue={CSS_DEFAULTS.priceDaily} />
                    <div className="h-px bg-white/5 my-1" />
                    <ColorField label="Período: Semana" value={colors.priceWeekly ?? CSS_DEFAULTS.priceWeekly} onChange={v => setColor('priceWeekly', v)} defaultValue={CSS_DEFAULTS.priceWeekly} />
                    <div className="h-px bg-white/5 my-1" />
                    <ColorField label="Período: Quinzena" value={colors.priceBiweekly ?? CSS_DEFAULTS.priceBiweekly} onChange={v => setColor('priceBiweekly', v)} defaultValue={CSS_DEFAULTS.priceBiweekly} />
                    <div className="h-px bg-white/5 my-1" />
                    <ColorField label="Período: Mensal" value={colors.priceMonthly ?? CSS_DEFAULTS.priceMonthly} onChange={v => setColor('priceMonthly', v)} defaultValue={CSS_DEFAULTS.priceMonthly} />
                  </div>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                className="w-full h-11 font-bold text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-all rounded-xl border border-dashed border-white/10"
                onClick={handleResetAllColors}
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Resetar para o Design Original
              </Button>
            </TabsContent>

            {/* Aba Desconto Global */}
            <TabsContent value="desconto" className="space-y-4 mt-4">
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 space-y-1">
                <p className="text-xs font-semibold text-primary flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  Desconto fixo para todos os equipamentos
                </p>
                <p className="text-xs text-muted-foreground">
                  Quando ativo, os preços exibidos nos cards e nos modais de envio já refletem o desconto — sem precisar configurar por equipamento.
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-muted-foreground">Percentual de desconto global</Label>
                <div className="flex items-center gap-3">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={globalDiscount === 0 ? '' : globalDiscount}
                    onChange={e => {
                      const v = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                      setForm(f => ({ ...f, globalDiscount: v }));
                    }}
                    placeholder="0"
                    className="bg-secondary border-border w-24 text-center font-mono text-lg font-bold"
                  />
                  <span className="text-xl font-bold text-muted-foreground">%</span>
                  {globalDiscount > 0 && (
                    <span className="text-sm text-primary font-semibold">Desconto ativo</span>
                  )}
                </div>
                {globalDiscount > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-muted-foreground hover:text-foreground gap-1"
                    onClick={() => setForm(f => ({ ...f, globalDiscount: 0 }))}
                  >
                    <RotateCcw className="w-3 h-3" />
                    Remover desconto
                  </Button>
                )}
              </div>

              {/* Preview */}
              <div className="bg-secondary border border-border rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground mb-1">Prévia dos preços (exemplo)</p>
                {PRICE_PERIODS.map(p => (
                  <div key={p.key} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{p.label}:</span>
                    <span className="flex items-center gap-2">
                      {globalDiscount > 0 && (
                        <span className="line-through text-muted-foreground">
                          {formatCurrency(SAMPLE_PRICES[p.key], form.currency)}
                        </span>
                      )}
                      <span className="font-bold text-foreground">
                        {formatCurrency(discounted(SAMPLE_PRICES[p.key]), form.currency)}
                      </span>
                      {globalDiscount > 0 && (
                        <span className="text-primary text-[10px] font-semibold">−{globalDiscount}%</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </TabsContent>

            {/* Aba Mensagem Avulsa */}
            <TabsContent value="mensagem" className="space-y-3 mt-4">
              <div className="flex items-center justify-between">
                <Label className="text-muted-foreground">Template da mensagem avulsa</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                  onClick={handleRestoreTemplate}
                >
                  <RotateCcw className="w-3 h-3" />
                  Restaurar padrão
                </Button>
              </div>
              <Textarea
                value={form.messageTemplate ?? DEFAULT_MESSAGE_TEMPLATE}
                onChange={e => setForm(f => ({ ...f, messageTemplate: e.target.value }))}
                className="bg-secondary border-border font-mono text-xs min-h-[180px] resize-y leading-relaxed"
                placeholder={DEFAULT_MESSAGE_TEMPLATE}
              />
              <div className="bg-secondary/60 border border-border/50 rounded-lg p-3 space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground mb-2">Variáveis disponíveis:</p>
                {TEMPLATE_VARS.map(v => (
                  <div key={v.key} className="flex items-start gap-2 text-xs">
                    <code className="text-primary font-mono bg-primary/10 px-1.5 py-0.5 rounded text-[10px] flex-shrink-0">{v.key}</code>
                    <span className="text-muted-foreground">{v.desc}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                No WhatsApp: <code className="bg-secondary px-1 rounded">*texto*</code> = negrito, <code className="bg-secondary px-1 rounded">~texto~</code> = tachado
              </p>
            </TabsContent>

            {/* Aba Template Orçamento */}
            <TabsContent value="orcamento" className="space-y-3 mt-4">
              <div className="flex items-center justify-between">
                <Label className="text-muted-foreground">Template do orçamento</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                  onClick={handleRestoreQuoteTemplate}
                >
                  <RotateCcw className="w-3 h-3" />
                  Restaurar padrão
                </Button>
              </div>
              <Textarea
                value={form.quoteTemplate ?? DEFAULT_QUOTE_TEMPLATE}
                onChange={e => setForm(f => ({ ...f, quoteTemplate: e.target.value }))}
                className="bg-secondary border-border font-mono text-xs min-h-[180px] resize-y leading-relaxed"
                placeholder={DEFAULT_QUOTE_TEMPLATE}
              />
              <div className="bg-secondary/60 border border-border/50 rounded-lg p-3 space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground mb-2">Variáveis disponíveis:</p>
                {QUOTE_TEMPLATE_VARS.map(v => (
                  <div key={v.key} className="flex items-start gap-2 text-xs">
                    <code className="text-primary font-mono bg-primary/10 px-1.5 py-0.5 rounded text-[10px] flex-shrink-0">{v.key}</code>
                    <span className="text-muted-foreground">{v.desc}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                No WhatsApp: <code className="bg-secondary px-1 rounded">*texto*</code> = negrito, <code className="bg-secondary px-1 rounded">~texto~</code> = tachado
              </p>
            </TabsContent>
          </Tabs>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" className="bg-primary text-primary-foreground font-semibold">Salvar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
