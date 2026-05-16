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
  styleMode?: 'modern' | 'compact' | 'minimal';
}

export function EquipmentCard({
  equipment, currency, globalDiscount = 0,
  onEdit, onDelete, onWhatsApp, onAddToQuote, inQuote, isDraggable = false,
  styleMode = 'modern',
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
    <motion.div
      ref={setNodeRef}
      style={style}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      layout
      className="card-equipment group rounded-2xl overflow-hidden flex flex-col h-full"
    >
      {/* Image area */}
      <div className="relative h-48 bg-muted flex items-center justify-center overflow-hidden">
        {equipment.image ? (
          <img
            src={equipment.image}
            alt={equipment.name}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground/40">
            <Package className="w-16 h-16" />
            <span className="text-[10px] font-medium uppercase tracking-tighter">Sem imagem</span>
          </div>
        )}
        
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />

        {!equipment.available && (
          <div className="absolute inset-0 bg-background/80 backdrop-blur-[2px] flex items-center justify-center">
            <Badge variant="destructive" className="font-bold px-3 py-1 text-[10px] uppercase tracking-widest shadow-lg">
              Indisponível
            </Badge>
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-col gap-2">
          <Badge variant="secondary" className="glass text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border-white/10">
            {equipment.category}
          </Badge>
          {hasDiscount && (
            <motion.div
              initial={{ x: -10, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              className="bg-primary text-primary-foreground text-[10px] font-black rounded-md px-2 py-0.5 shadow-glow inline-flex items-center"
            >
              −{globalDiscount}% OFF
            </motion.div>
          )}
        </div>

        <AnimatePresence>
          {inQuote && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="absolute top-3 right-3"
            >
              <Badge className="bg-emerald-500 text-white border-0 px-2 py-1 shadow-lg flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span className="text-[10px] font-bold uppercase tracking-tighter">No orçamento</span>
              </Badge>
            </motion.div>
          )}
        </AnimatePresence>

        {isDraggable && (
          <div
            {...attributes}
            {...listeners}
            className="absolute bottom-3 right-3 p-2 rounded-xl glass border-white/10 text-white/70 cursor-grab active:cursor-grabbing hover:text-white hover:bg-white/20 transition-all touch-none shadow-xl"
            title="Arrastar para reordenar"
          >
            <GripVertical className="w-4 h-4" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col gap-4 flex-1">
        <div className="space-y-1.5">
          <h3 className="text-xl font-bold leading-none text-foreground tracking-tight group-hover:text-primary transition-colors">
            {equipment.name}
          </h3>
          <p className="text-xs text-muted-foreground/80 leading-relaxed line-clamp-2 min-h-[32px]">
            {equipment.description || "Nenhuma descrição informada."}
          </p>
        </div>

        {/* Price grid */}
        <div className="grid grid-cols-2 gap-2 mt-auto">
          {PRICE_PERIODS.map(period => {
            const original = equipment.prices[period.key];
            const final = discounted(original);
            return (
              <div key={period.key} className={`price-tag flex flex-col items-center justify-center ${period.colorClass}`}>
                <span className="text-[9px] font-bold uppercase tracking-[0.1em] opacity-70 mb-1">{period.label}</span>
                <div className="flex flex-col items-center">
                  {hasDiscount ? (
                    <>
                      <span className="text-[10px] line-through opacity-40 leading-none">
                        {formatCurrency(original, currency)}
                      </span>
                      <span className="text-sm font-black tracking-tight">
                        {formatCurrency(final, currency)}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm font-black tracking-tight">
                      {formatCurrency(original, currency)}
                    </span>
                  )}
                </div>
                <span className="text-[9px] font-medium opacity-50 mt-0.5">/{equipment.unit}</span>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-3 border-t border-border/40">
          <Button
            size="sm"
            className="flex-1 btn-whatsapp font-bold h-9 shadow-sm"
            onClick={() => onWhatsApp(equipment)}
          >
            <MessageCircle className="w-4 h-4 mr-2" />
            WhatsApp
          </Button>
          
          <div className="flex gap-1.5">
            <Button
              size="icon"
              variant={inQuote ? 'default' : 'secondary'}
              onClick={() => onAddToQuote(equipment)}
              className={`h-9 w-9 rounded-xl transition-all ${
                inQuote 
                  ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/30' 
                  : 'bg-muted/50 border border-border/50 hover:bg-muted hover:border-primary/30'
              }`}
              title={inQuote ? "Remover do orçamento" : "Adicionar ao orçamento"}
            >
              <ClipboardList className="w-4 h-4" />
            </Button>
            
            <Button
              size="icon"
              variant="secondary"
              onClick={() => onEdit(equipment)}
              className="h-9 w-9 rounded-xl bg-muted/50 border border-border/50 hover:bg-muted hover:border-primary/30 transition-all"
            >
              <Pencil className="w-4 h-4" />
            </Button>
            
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onDelete(equipment.id)}
              className="h-9 w-9 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
