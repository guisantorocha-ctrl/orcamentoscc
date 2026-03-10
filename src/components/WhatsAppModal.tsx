import { useState } from 'react';
import { Equipment, PRICE_PERIODS } from '@/types/equipment';
import { StoreSettings } from '@/types/equipment';
import { formatCurrency } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MessageCircle, Copy, Check, Package } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface WhatsAppModalProps {
  open: boolean;
  equipment: Equipment | null;
  settings: StoreSettings;
  onClose: () => void;
}

function buildMessage(equipment: Equipment, settings: StoreSettings): string {
  const lines = [
    `🏗️ *${equipment.name}*`,
    equipment.description ? `📋 ${equipment.description}` : '',
    ``,
    `💰 *Valores de Locação:*`,
    ...PRICE_PERIODS.map(p =>
      `  • ${p.label}: *${formatCurrency(equipment.prices[p.key], settings.currency)}/${equipment.unit}*`
    ),
    ``,
    `✅ Disponibilidade: ${equipment.available ? 'Disponível' : 'Sob consulta'}`,
    ``,
    `📞 Entre em contato para reservar!`,
    settings.storeName ? `🏪 ${settings.storeName}` : '',
  ].filter(l => l !== undefined && l !== null);

  return lines.join('\n');
}

export function WhatsAppModal({ open, equipment, settings, onClose }: WhatsAppModalProps) {
  const { toast } = useToast();
  const [phone, setPhone] = useState(settings.whatsappNumber);
  const [copied, setCopied] = useState(false);

  if (!equipment) return null;

  const message = buildMessage(equipment, settings);
  const encodedMsg = encodeURIComponent(message);
  const cleanPhone = phone.replace(/\D/g, '');
  const waUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodedMsg}`
    : `https://wa.me/?text=${encodedMsg}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: 'Mensagem copiada!', description: 'Cole no WhatsApp ou onde precisar.' });
    } catch {
      toast({ title: 'Erro ao copiar', variant: 'destructive' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-[#25D366]" />
            Enviar via WhatsApp
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Equipment preview */}
          <div className="flex gap-3 p-3 bg-secondary rounded-lg border border-border/50">
            <div className="w-16 h-16 rounded-md bg-background flex items-center justify-center flex-shrink-0 overflow-hidden">
              {equipment.image ? (
                <img src={equipment.image} alt="" className="w-full h-full object-cover rounded-md" />
              ) : (
                <Package className="w-7 h-7 text-muted-foreground opacity-40" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm leading-tight">{equipment.name}</p>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{equipment.description}</p>
              <div className="flex gap-1 mt-1.5 flex-wrap">
                {PRICE_PERIODS.map(p => (
                  <span key={p.key} className={`price-tag ${p.colorClass} text-[10px] px-1.5 py-0.5 rounded`}>
                    {p.short}: {formatCurrency(equipment.prices[p.key], settings.currency)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Message preview */}
          <div>
            <Label className="text-muted-foreground text-xs mb-1.5 block">Prévia da mensagem</Label>
            <div className="bg-[#0b1014] rounded-lg p-3 text-sm font-mono text-[#e9e9e9] whitespace-pre-wrap leading-relaxed border border-[#25D366]/20 max-h-48 overflow-y-auto text-xs">
              {message}
            </div>
          </div>

          {/* Phone number */}
          <div>
            <Label className="text-muted-foreground text-xs mb-1.5 block">
              Número do WhatsApp da loja (com DDD)
            </Label>
            <Input
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="Ex: 5511999999999"
              className="bg-secondary border-border font-mono"
            />
            <p className="text-xs text-muted-foreground mt-1">Com código do país. Ex: 55 + DDD + número</p>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1 gap-2"
              onClick={handleCopy}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado!' : 'Copiar mensagem'}
            </Button>
            <a href={waUrl} target="_blank" rel="noopener noreferrer" className="flex-1">
              <Button className="w-full btn-whatsapp gap-2 font-semibold">
                <MessageCircle className="w-4 h-4" />
                Abrir WhatsApp
              </Button>
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
