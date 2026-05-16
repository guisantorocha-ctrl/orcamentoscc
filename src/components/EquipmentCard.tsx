import { Equipment, PRICE_PERIODS } from '@/types/equipment';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Pencil, Trash2, MessageCircle, Package, ClipboardList, GripVertical, CheckCircle2 } from 'lucide-react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence } from 'framer-motion';

interface EquipmentCardProps {
  equipment: Equipment;
  currency: string;
  globalDiscount?: number; // 0-100
  onEdit: (eq: Equipment) => void;
  onDelete: (id: string) => void;
  onWhatsApp: (eq: Equipment) => void;
  onAddToQuote: (eq: Equipment) => void;
  inQuote?: boolean;
  isDraggable?: boolean;
}

export function EquipmentCard({
  equipment, currency, globalDiscount = 0,
  onEdit, onDelete, onWhatsApp, onAddToQuote, inQuote, isDraggable = false,
}: EquipmentCardProps) {
  const discounted = (price: number) => price * (1 - globalDiscount / 100);
  const hasDiscount = globalDiscount > 0;

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } = (useSortable as any)({ id: equipment.id, disabled: !isDraggable });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="card-equipment rounded-xl overflow-hidden flex flex-col"
    >
      {/* Image area */}
      <div className="relative h-44 bg-secondary flex items-center justify-center overflow-hidden">
        {equipment.image ? (
          <img
            src={equipment.image}
            alt={equipment.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Package className="w-12 h-12 opacity-30" />
            <span className="text-xs opacity-50">Sem imagem</span>
          </div>
        )}
        {!equipment.available && (
          <div className="absolute inset-0 bg-background/70 flex items-center justify-center">
            <span className="text-destructive font-bold text-sm uppercase tracking-widest">Indisponível</span>
          </div>
        )}
        <div className="absolute top-2 left-2 flex items-center gap-1">
          <Badge variant="secondary" className="text-xs bg-background/80 border border-border/50 text-muted-foreground">
            {equipment.category}
          </Badge>
          {hasDiscount && (
            <Badge className="text-[10px] bg-primary text-primary-foreground border-0 px-1.5 py-0.5">
              −{globalDiscount}%
            </Badge>
          )}
        </div>
        {inQuote && (
          <div className="absolute top-2 right-2">
            <Badge className="text-[10px] bg-primary text-primary-foreground border-0 px-1.5 py-0.5">
              No orçamento
            </Badge>
          </div>
        )}
        {/* Drag handle — only shown when drag is enabled */}
        {isDraggable && (
          <div
            {...attributes}
            {...listeners}
            className="absolute bottom-2 right-2 p-1.5 rounded-md bg-background/70 border border-border/50 text-muted-foreground cursor-grab active:cursor-grabbing hover:text-foreground transition-colors touch-none"
            title="Arrastar para reordenar"
          >
            <GripVertical className="w-4 h-4" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col gap-3 flex-1">
        <div>
          <h3 className="text-lg font-bold leading-tight text-foreground">{equipment.name}</h3>
          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{equipment.description}</p>
        </div>

        {/* Price grid */}
        <div className="grid grid-cols-2 gap-2 mt-auto">
          {PRICE_PERIODS.map(period => {
            const original = equipment.prices[period.key];
            const final = discounted(original);
            return (
              <div key={period.key} className={`price-tag ${period.colorClass}`}>
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">{period.label}</div>
                {hasDiscount ? (
                  <>
                    <div className="text-[10px] line-through opacity-50 leading-none mt-0.5">
                      {formatCurrency(original, currency)}
                    </div>
                    <div className="text-sm font-bold">
                      {formatCurrency(final, currency)}
                    </div>
                  </>
                ) : (
                  <div className="text-sm font-bold mt-0.5">
                    {formatCurrency(original, currency)}
                  </div>
                )}
                <div className="text-[10px] opacity-60">/{equipment.unit}</div>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-1 border-t border-border/50">
          <Button
            size="sm"
            className="flex-1 btn-whatsapp font-semibold"
            onClick={() => onWhatsApp(equipment)}
          >
            <MessageCircle className="w-4 h-4 mr-1.5" />
            WhatsApp
          </Button>
          <Button
            size="sm"
            variant={inQuote ? 'default' : 'secondary'}
            onClick={() => onAddToQuote(equipment)}
            className={`px-3 ${inQuote ? 'bg-primary/20 text-primary border border-primary/40 hover:bg-primary/30' : ''}`}
            title="Adicionar ao orçamento"
          >
            <ClipboardList className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onEdit(equipment)}
            className="px-3"
          >
            <Pencil className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => onDelete(equipment.id)}
            className="px-3"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
