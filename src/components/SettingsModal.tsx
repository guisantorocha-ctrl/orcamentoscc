import { StoreSettings, DEFAULT_MESSAGE_TEMPLATE } from '@/types/equipment';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useState } from 'react';
import { Settings, MessageCircle, RotateCcw } from 'lucide-react';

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

export function SettingsModal({ open, settings, onClose, onSave }: SettingsModalProps) {
  const [form, setForm] = useState(settings);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    onClose();
  };

  const handleRestoreTemplate = () => {
    setForm(f => ({ ...f, messageTemplate: DEFAULT_MESSAGE_TEMPLATE }));
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Settings className="w-5 h-5 text-primary" />
            Configurações da Loja
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Tabs defaultValue="geral">
            <TabsList className="w-full">
              <TabsTrigger value="geral" className="flex-1 gap-1.5">
                <Settings className="w-3.5 h-3.5" />
                Geral
              </TabsTrigger>
              <TabsTrigger value="mensagem" className="flex-1 gap-1.5">
                <MessageCircle className="w-3.5 h-3.5" />
                Mensagem WhatsApp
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

            {/* Aba Mensagem */}
            <TabsContent value="mensagem" className="space-y-3 mt-4">
              <div className="flex items-center justify-between">
                <Label className="text-muted-foreground">Template da mensagem</Label>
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
                className="bg-secondary border-border font-mono text-xs min-h-[200px] resize-y leading-relaxed"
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
