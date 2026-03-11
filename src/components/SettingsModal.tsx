import { StoreSettings, DEFAULT_MESSAGE_TEMPLATE, DEFAULT_QUOTE_TEMPLATE } from '@/types/equipment';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useState } from 'react';
import { Settings, MessageCircle, RotateCcw, Tag, ClipboardList } from 'lucide-react';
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

export function SettingsModal({ open, settings, onClose, onSave }: SettingsModalProps) {
  const [form, setForm] = useState(settings);

  // sync when settings change externally (e.g. modal reopens)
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

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogContent className="max-w-lg bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Settings className="w-5 h-5 text-primary" />
            Configurações da Loja
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Tabs defaultValue="geral">
            <TabsList className="w-full grid grid-cols-4">
              <TabsTrigger value="geral" className="gap-1 text-xs">
                <Settings className="w-3 h-3" />
                Geral
              </TabsTrigger>
              <TabsTrigger value="desconto" className="gap-1 text-xs">
                <Tag className="w-3 h-3" />
                Desconto
              </TabsTrigger>
              <TabsTrigger value="mensagem" className="gap-1 text-xs">
                <MessageCircle className="w-3 h-3" />
                Msg. Avulsa
              </TabsTrigger>
              <TabsTrigger value="orcamento" className="gap-1 text-xs">
                <ClipboardList className="w-3 h-3" />
                Orçamento
              </TabsTrigger>
            </TabsList>

            {/* Aba Geral */}
            <TabsContent value="geral" className="space-y-4 mt-4">
              <div>
                <Label className="text-muted-foreground">Nome da Loja</Label>
                <Input
                  value={form.storeName}
                  onChange={e => setForm(f => ({ ...f, storeName: e.target.value }))}
                  placeholder="Ex: Locadora ABC"
                  className="mt-1 bg-secondary border-border"
                />
              </div>
              <div>
                <Label className="text-muted-foreground">WhatsApp da Loja</Label>
                <Input
                  value={form.whatsappNumber}
                  onChange={e => setForm(f => ({ ...f, whatsappNumber: e.target.value }))}
                  placeholder="5511999999999"
                  className="mt-1 bg-secondary border-border font-mono"
                />
                <p className="text-xs text-muted-foreground mt-1">Código do país + DDD + número (sem espaços)</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Símbolo da Moeda</Label>
                <Input
                  value={form.currency}
                  onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}
                  placeholder="R$"
                  className="mt-1 bg-secondary border-border w-24"
                  maxLength={4}
                />
              </div>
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
                    <span className="text-sm text-primary font-semibold">🏷️ Desconto ativo</span>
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
                💡 No WhatsApp: <code className="bg-secondary px-1 rounded">*texto*</code> = negrito, <code className="bg-secondary px-1 rounded">~texto~</code> = tachado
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
                💡 No WhatsApp: <code className="bg-secondary px-1 rounded">*texto*</code> = negrito, <code className="bg-secondary px-1 rounded">~texto~</code> = tachado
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
