import { StoreSettings, DEFAULT_MESSAGE_TEMPLATE, DEFAULT_QUOTE_TEMPLATE, DEFAULT_SALE_MESSAGE_TEMPLATE, DEFAULT_SALE_QUOTE_TEMPLATE, ThemeColors, BgRemovalMethod } from '@/types/equipment';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { useState } from 'react';
import { Settings, MessageCircle, RotateCcw, Tag, ClipboardList, Palette, LayoutGrid, User, Mail, Lock, ShieldCheck, ImagePlus, X } from 'lucide-react';
import { useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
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

const CSS_DEFAULTS: Required<ThemeColors> = {
  primary: '25 95% 53%',
  background: '220 13% 10%',
  card: '220 13% 14%',
  priceDaily: '142 71% 45%',
  priceWeekly: '204 94% 51%',
  priceBiweekly: '262 83% 58%',
  priceMonthly: '25 95% 53%',
};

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
    <div className="flex items-center justify-between gap-3 group">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div
          className="w-6 h-6 rounded-lg border border-white/10 shadow-sm flex-shrink-0 transition-transform group-hover:scale-110"
          style={{ background: `hsl(${value || defaultValue})` }}
        />
        <Label className="text-[11px] font-bold text-muted-foreground group-hover:text-foreground transition-colors truncate uppercase tracking-tight">{label}</Label>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <input
          type="color"
          value={hex}
          onChange={e => onChange(hexToHsl(e.target.value))}
          className="w-8 h-8 rounded-lg cursor-pointer border border-white/10 bg-muted/30 p-1"
          title={label}
        />
        <button
          type="button"
          onClick={() => onChange(defaultValue)}
          className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-all"
          title="Restaurar padrão"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

const SAMPLE_EQUIPMENT_NAME = 'Andaime Fachadeiro 1,00m';
const SAMPLE_EQUIPMENT_DESC = 'Módulo de andaime tubular galvanizado, altura 1,00m.';
const SAMPLE_UNIT = 'un';

function renderItemPreview(template: string, isSale: boolean, currency: string, storeName: string): string {
  const price = (v: number) => `${currency} ${v.toFixed(2).replace('.', ',')}`;
  const precos = isSale
    ? ` *Valor de venda: ${price(2450)}*`
    : PRICE_PERIODS.map(p => ` *${p.label}: ${price(SAMPLE_PRICES[p.key])}*`).join('\n');
  return template
    .replace('{nome}', SAMPLE_EQUIPMENT_NAME)
    .replace('{descricao}', SAMPLE_EQUIPMENT_DESC)
    .replace('{precos}', precos)
    .replace('{desconto}', '')
    .replace('{disponivel}', 'Disponível')
    .replace('{loja}', storeName || 'Sua Loja')
    .replace('{unidade}', SAMPLE_UNIT);
}

function renderQuotePreview(template: string, isSale: boolean, currency: string, storeName: string): string {
  const price = (v: number) => `${currency} ${v.toFixed(2).replace('.', ',')}`;
  const itens = isSale
    ? `*Betoneira 400L*\n Venda × 1 = *${price(4200)}*\n\n*Furadeira Bosch*\n Venda × 2 = *${price(1580)}*`
    : `💰 *LOCAÇÃO*\n\n*Andaime Fachadeiro*\n Semana × 10 = *${price(650)}*\n\n*Betoneira 400L*\n Diária × 3 = *${price(360)}*`;
  return template
    .replace('{loja}', storeName || 'Sua Loja')
    .replace('{itens}', itens)
    .replace('{desconto}', '')
    .replace('{total}', isSale ? price(5780) : price(1010));
}

interface PreviewBoxProps { text: string }
function PreviewBox({ text }: PreviewBoxProps) {
  return (
    <div className="mt-2 p-3 bg-[#0b141a] border border-emerald-500/20 rounded-2xl">
      <p className="text-[9px] font-black uppercase tracking-widest text-emerald-500/70 mb-2">Prévia no WhatsApp</p>
      <pre className="whitespace-pre-wrap text-xs text-emerald-50/90 font-sans leading-relaxed">{text || '—'}</pre>
    </div>
  );
}

export function SettingsModal({ open, settings, onClose, onSave }: SettingsModalProps) {
  const [form, setForm] = useState(settings);
  const [tab, setTab] = useState('geral');
  const fileRef = useRef<HTMLInputElement>(null);
  const [newPassword, setNewPassword] = useState('');
  const [loadingPass, setLoadingPass] = useState(false);
  const { toast } = useToast();
  const [userEmail, setUserEmail] = useState('');

  const loadUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.email) setUserEmail(user.email);
  };

  const handleOpen = (isOpen: boolean) => {
    if (isOpen) {
      setForm(settings);
      loadUser();
    }
    else onClose();
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      toast({ variant: 'destructive', title: 'Senha muito curta', description: 'A senha deve ter pelo menos 6 caracteres.' });
      return;
    }
    setLoadingPass(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setLoadingPass(false);
    if (error) {
      toast({ variant: 'destructive', title: 'Erro ao atualizar', description: error.message });
    } else {
      toast({ title: 'Senha atualizada!', description: 'Sua senha de acesso foi alterada com sucesso.' });
      setNewPassword('');
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      setForm(f => ({ ...f, logoUrl: ev.target?.result as string }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoadingPass(true); // Reuse loading state for general saving too if needed, or just let it be
      await onSave(form);
      toast({ title: 'Configurações salvas!', description: 'As alterações foram aplicadas com sucesso.' });
      onClose();
    } catch (error) {
      console.error("Error saving settings:", error);
      toast({ variant: 'destructive', title: 'Erro ao salvar', description: 'Não foi possível salvar as configurações.' });
    } finally {
      setLoadingPass(false);
    }
  };

  const handleRestoreTemplate = () => {
    setForm(f => ({ ...f, messageTemplate: DEFAULT_MESSAGE_TEMPLATE }));
  };

  const handleRestoreSaleTemplate = () => {
    setForm(f => ({ ...f, saleMessageTemplate: DEFAULT_SALE_MESSAGE_TEMPLATE }));
  };

  const handleRestoreQuoteTemplate = () => {
    setForm(f => ({ ...f, quoteTemplate: DEFAULT_QUOTE_TEMPLATE }));
  };

  const handleRestoreSaleQuoteTemplate = () => {
    setForm(f => ({ ...f, saleQuoteTemplate: DEFAULT_SALE_QUOTE_TEMPLATE }));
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
      <DialogContent className="max-w-2xl bg-card border-white/5 rounded-3xl p-0 overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
        <DialogHeader className="p-6 pb-2 shrink-0">
          <DialogTitle className="text-2xl font-black italic uppercase tracking-tight text-foreground flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Settings className="w-6 h-6" />
            </div>
            Ajustes do Sistema
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="px-6 pb-6 overflow-y-auto custom-scrollbar flex-1 min-h-0">
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <TabsList className="w-full h-12 bg-muted/30 p-1 rounded-2xl border border-white/5 mb-6 overflow-x-auto overflow-y-hidden scrollbar-hide flex-nowrap">
              <TabsTrigger value="geral" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all whitespace-nowrap">
                <Settings className="w-3.5 h-3.5" />
                Geral
              </TabsTrigger>
              <TabsTrigger value="conta" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all whitespace-nowrap">
                <User className="w-3.5 h-3.5" />
                Conta
              </TabsTrigger>
              <TabsTrigger value="layout" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all whitespace-nowrap">
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </TabsTrigger>
              <TabsTrigger value="aparencia" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all whitespace-nowrap">
                <Palette className="w-3.5 h-3.5" />
                Cores
              </TabsTrigger>
              <TabsTrigger value="desconto" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all whitespace-nowrap">
                <Tag className="w-3.5 h-3.5" />
                Oferta
              </TabsTrigger>
              <TabsTrigger value="mensagem" className="flex-1 rounded-xl gap-2 font-black uppercase tracking-widest text-[10px] data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all whitespace-nowrap">
                <MessageCircle className="w-3.5 h-3.5" />
                Textos
              </TabsTrigger>
            </TabsList>

            <TabsContent value="geral" className="space-y-6 mt-0">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="space-y-2 shrink-0">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Logo da Empresa</Label>
                  <div 
                    className="w-32 h-32 rounded-2xl border-2 border-dashed border-white/5 bg-muted/30 flex items-center justify-center cursor-pointer hover:border-primary/40 hover:bg-muted/50 transition-all overflow-hidden relative group"
                    onClick={() => fileRef.current?.click()}
                  >
                    {form.logoUrl ? (
                      <>
                        <img src={form.logoUrl} alt="Logo" className="w-full h-full object-contain p-2" />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center">
                          <ImagePlus className="w-6 h-6 text-white" />
                        </div>
                        <button
                          type="button"
                          className="absolute top-1 right-1 bg-destructive/90 hover:bg-destructive rounded-full p-1 text-white shadow-lg z-10"
                          onClick={(e) => {
                            e.stopPropagation();
                            setForm(f => ({ ...f, logoUrl: undefined }));
                          }}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-muted-foreground/40">
                        <ImagePlus className="w-8 h-8" />
                        <span className="text-[8px] font-black uppercase">Upload</span>
                      </div>
                    )}
                  </div>
                  <input 
                    type="file" 
                    ref={fileRef} 
                    className="hidden" 
                    accept="image/*" 
                    onChange={handleLogoChange} 
                  />
                </div>

                <div className="flex-1 grid grid-cols-2 gap-4">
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

            <TabsContent value="conta" className="space-y-6 mt-0">
              <div className="space-y-6">
                <div className="p-4 bg-muted/20 rounded-2xl border border-white/5 space-y-4">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                    <Mail className="w-3 h-3" /> E-mail de Acesso
                  </p>
                  <div className="flex items-center gap-3">
                    <Input
                      value={userEmail}
                      readOnly
                      disabled
                      className="h-11 bg-muted/10 border-white/5 font-bold opacity-60 rounded-xl cursor-not-allowed"
                    />
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 shadow-sm" title="E-mail verificado">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-muted/20 rounded-2xl border border-white/5 space-y-4">
                  <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                    <Lock className="w-3 h-3" /> Alterar Senha
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Input
                      type="password"
                      placeholder="Nova senha (min. 6 caracteres)"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      className="h-11 bg-card border-white/5 font-bold focus:ring-primary/20 rounded-xl flex-1"
                    />
                    <Button 
                      onClick={handleUpdatePassword}
                      disabled={loadingPass}
                      className="h-11 bg-primary text-primary-foreground font-black uppercase italic px-6 rounded-xl shrink-0"
                    >
                      {loadingPass ? 'Atualizando...' : 'Atualizar'}
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>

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

            <TabsContent value="desconto" className="space-y-6 mt-0">
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 space-y-2">
                <p className="text-xs font-black text-primary uppercase tracking-widest flex items-center gap-2">
                  <Tag className="w-4 h-4" />
                  Regra de Desconto Global
                </p>
                <p className="text-[11px] font-medium text-muted-foreground/80 leading-relaxed">
                  Aplique um desconto automático em todo o catálogo. Os preços serão recalculados e exibidos com o novo valor final para o cliente.
                </p>
              </div>
              <div className="flex items-center gap-6 p-6 bg-muted/20 rounded-2xl border border-white/5">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">Percentual (%)</Label>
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
                      className="h-14 bg-card border-white/10 w-28 text-center font-black text-2xl focus:ring-primary/20 rounded-xl"
                    />
                    <span className="text-2xl font-black text-muted-foreground/40">%</span>
                  </div>
                </div>
                <div className="flex-1 space-y-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 text-center">Simulação de Impacto</p>
                  <div className="grid grid-cols-2 gap-2">
                    {PRICE_PERIODS.slice(0, 2).map(p => (
                      <div key={p.key} className="p-2 bg-card/40 rounded-xl border border-white/5 text-center">
                        <p className="text-[9px] font-bold text-muted-foreground uppercase">{p.label}</p>
                        <p className="text-xs font-black text-primary">{formatCurrency(discounted(SAMPLE_PRICES[p.key]), form.currency)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {globalDiscount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full h-10 font-bold text-[10px] uppercase tracking-widest text-destructive hover:text-destructive hover:bg-destructive/5 gap-2"
                  onClick={() => setForm(f => ({ ...f, globalDiscount: 0 }))}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Zerar Desconto Global
                </Button>
              )}

              <div className="flex items-start justify-between gap-4 p-5 bg-muted/20 rounded-2xl border border-white/5">
                <div className="space-y-1 flex-1">
                  <Label htmlFor="apply-discount-sale" className="text-[11px] font-black uppercase tracking-widest text-muted-foreground/80">
                    Aplicar desconto em itens de venda
                  </Label>
                  <p className="text-[10px] text-muted-foreground/60 leading-relaxed">
                    Por padrão, o desconto vale apenas para locação. Ative para aplicar também nos itens de venda (ex.: escovas, pedras diamantadas).
                  </p>
                </div>
                <Switch
                  id="apply-discount-sale"
                  checked={form.applyDiscountToSale ?? false}
                  onCheckedChange={(checked) => setForm(f => ({ ...f, applyDiscountToSale: checked }))}
                />
              </div>
            </TabsContent>

            <TabsContent value="layout" className="space-y-6 mt-0">
              <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4 space-y-2">
                <p className="text-xs font-black text-primary uppercase tracking-widest flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4" />
                  Estilo Visual dos Cards
                </p>
                <p className="text-[11px] font-medium text-muted-foreground/80 leading-relaxed">
                  Escolha como os equipamentos serão exibidos no seu catálogo principal.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { id: 'modern', label: 'Moderno', desc: 'Layout padrão, visual rico' },
                  { id: 'compact', label: 'Compacto', desc: 'Lista horizontal otimizada' },
                  { id: 'minimal', label: 'Minimalista', desc: 'Grid limpa sem bordas' },
                ].map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, cardStyle: style.id as any }))}
                    className={`flex flex-col p-4 rounded-2xl border-2 text-left transition-all ${
                      (form.cardStyle || 'modern') === style.id
                        ? 'border-primary bg-primary/5 shadow-glow'
                        : 'border-white/5 bg-muted/20 hover:border-white/20'
                    }`}
                  >
                    <p className="font-black italic uppercase tracking-tighter text-sm">{style.label}</p>
                    <p className="text-[10px] font-bold text-muted-foreground mt-1 uppercase tracking-tight opacity-60">{style.desc}</p>
                    {(form.cardStyle || 'modern') === style.id && (
                      <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary shadow-glow" />
                    )}
                  </button>
                ))}
              </div>

              <div className="pt-6 border-t border-white/5 space-y-4">
                <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 block">Layout do Orçamento</Label>
                <Button 
                  type="button" 
                  variant="outline" 
                  className="w-full justify-start h-12 bg-muted/20 border-white/5 rounded-xl font-bold text-sm gap-3"
                  onClick={() => setTab('mensagem')}
                >
                  <ClipboardList className="w-5 h-5 text-primary" />
                  Configurar Texto do Orçamento (WhatsApp)
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="mensagem" className="space-y-8 mt-0">
              {/* Item Individual — Locação */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
                    Item Individual — Locação
                  </Label>
                  <Button type="button" variant="ghost"
                    className="h-8 px-3 font-bold text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground gap-2"
                    onClick={handleRestoreTemplate}>
                    <RotateCcw className="w-3.5 h-3.5" /> Resetar
                  </Button>
                </div>
                <Textarea
                  value={form.messageTemplate ?? DEFAULT_MESSAGE_TEMPLATE}
                  onChange={e => setForm(f => ({ ...f, messageTemplate: e.target.value }))}
                  className="bg-muted/30 border-white/5 font-mono text-xs min-h-[160px] rounded-2xl p-4 leading-relaxed focus:ring-primary/20"
                />
                <div className="flex flex-wrap gap-2">
                  {TEMPLATE_VARS.map(v => (
                    <div key={v.key} className="px-2 py-1 bg-muted/50 rounded-lg border border-white/5 flex flex-col items-center group cursor-default">
                      <code className="text-[10px] font-black text-primary uppercase tracking-tight">{v.key}</code>
                      <span className="text-[8px] font-bold text-muted-foreground/40 uppercase hidden group-hover:block">{v.desc}</span>
                    </div>
                  ))}
                </div>
                <PreviewBox text={renderItemPreview(form.messageTemplate ?? DEFAULT_MESSAGE_TEMPLATE, false, form.currency, form.storeName)} />
              </div>

              {/* Item Individual — Venda */}
              <div className="space-y-3 pt-6 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-green-500/80">
                    Item Individual — Venda
                  </Label>
                  <Button type="button" variant="ghost"
                    className="h-8 px-3 font-bold text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground gap-2"
                    onClick={handleRestoreSaleTemplate}>
                    <RotateCcw className="w-3.5 h-3.5" /> Resetar
                  </Button>
                </div>
                <Textarea
                  value={form.saleMessageTemplate ?? DEFAULT_SALE_MESSAGE_TEMPLATE}
                  onChange={e => setForm(f => ({ ...f, saleMessageTemplate: e.target.value }))}
                  className="bg-muted/30 border-white/5 font-mono text-xs min-h-[160px] rounded-2xl p-4 leading-relaxed focus:ring-primary/20"
                />
                <div className="flex flex-wrap gap-2">
                  {TEMPLATE_VARS.filter(v => v.key !== '{desconto}' && v.key !== '{disponivel}').map(v => (
                    <div key={v.key} className="px-2 py-1 bg-muted/50 rounded-lg border border-white/5 flex flex-col items-center group cursor-default">
                      <code className="text-[10px] font-black text-green-500 uppercase tracking-tight">{v.key}</code>
                      <span className="text-[8px] font-bold text-muted-foreground/40 uppercase hidden group-hover:block">{v.desc}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground/60 italic">
                  {'{precos}'} é substituído por "Valor de venda: R$ X,XX"
                </p>
                <PreviewBox text={renderItemPreview(form.saleMessageTemplate ?? DEFAULT_SALE_MESSAGE_TEMPLATE, true, form.currency, form.storeName)} />
              </div>

              {/* Orçamento — Locação / Misto */}
              <div className="space-y-3 pt-6 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60">
                    Orçamento — Locação / Misto
                  </Label>
                  <Button type="button" variant="ghost"
                    className="h-8 px-3 font-bold text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground gap-2"
                    onClick={handleRestoreQuoteTemplate}>
                    <RotateCcw className="w-3.5 h-3.5" /> Resetar
                  </Button>
                </div>
                <Textarea
                  value={form.quoteTemplate ?? DEFAULT_QUOTE_TEMPLATE}
                  onChange={e => setForm(f => ({ ...f, quoteTemplate: e.target.value }))}
                  className="bg-muted/30 border-white/5 font-mono text-xs min-h-[160px] rounded-2xl p-4 leading-relaxed focus:ring-primary/20"
                />
                <div className="flex flex-wrap gap-2">
                  {QUOTE_TEMPLATE_VARS.map(v => (
                    <div key={v.key} className="px-2 py-1 bg-muted/50 rounded-lg border border-white/5 flex flex-col items-center group cursor-default">
                      <code className="text-[10px] font-black text-primary uppercase tracking-tight">{v.key}</code>
                      <span className="text-[8px] font-bold text-muted-foreground/40 uppercase hidden group-hover:block">{v.desc}</span>
                    </div>
                  ))}
                </div>
                <PreviewBox text={renderQuotePreview(form.quoteTemplate ?? DEFAULT_QUOTE_TEMPLATE, false, form.currency, form.storeName)} />
              </div>

              {/* Orçamento — Apenas Venda */}
              <div className="space-y-3 pt-6 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-green-500/80">
                    Orçamento — Apenas Venda
                  </Label>
                  <Button type="button" variant="ghost"
                    className="h-8 px-3 font-bold text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground gap-2"
                    onClick={handleRestoreSaleQuoteTemplate}>
                    <RotateCcw className="w-3.5 h-3.5" /> Resetar
                  </Button>
                </div>
                <Textarea
                  value={form.saleQuoteTemplate ?? DEFAULT_SALE_QUOTE_TEMPLATE}
                  onChange={e => setForm(f => ({ ...f, saleQuoteTemplate: e.target.value }))}
                  className="bg-muted/30 border-white/5 font-mono text-xs min-h-[160px] rounded-2xl p-4 leading-relaxed focus:ring-primary/20"
                />
                <div className="flex flex-wrap gap-2">
                  {QUOTE_TEMPLATE_VARS.map(v => (
                    <div key={v.key} className="px-2 py-1 bg-muted/50 rounded-lg border border-white/5 flex flex-col items-center group cursor-default">
                      <code className="text-[10px] font-black text-green-500 uppercase tracking-tight">{v.key}</code>
                      <span className="text-[8px] font-bold text-muted-foreground/40 uppercase hidden group-hover:block">{v.desc}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-muted-foreground/60 italic">
                  Usado automaticamente quando todos os itens do orçamento são de Venda.
                </p>
                <PreviewBox text={renderQuotePreview(form.saleQuoteTemplate ?? DEFAULT_SALE_QUOTE_TEMPLATE, true, form.currency, form.storeName)} />
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex items-center justify-end gap-3 pt-6 mt-6 border-t border-white/5">
            <Button type="button" variant="ghost" onClick={onClose} className="font-bold uppercase tracking-widest text-[10px]">
              Cancelar
            </Button>
            <Button type="submit" className="bg-primary text-primary-foreground font-black uppercase tracking-tighter px-12 h-12 shadow-glow hover:scale-105 active:scale-95 transition-all rounded-xl">
              Salvar Configurações
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
