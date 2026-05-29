import { Equipment, PRICE_PERIODS } from '@/types/equipment';
import { formatCurrency, cn } from '@/lib/utils';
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
  styleMode?: 'modern' | 'compact' | 'minimal' | 'large' | 'small';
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

  const commonImage = (
    <div className={cn(
      "relative bg-muted flex items-center justify-center overflow-hidden",
      styleMode === 'compact' ? "h-32" : "h-48"
    )}>
      {equipment.image ? (
        <img
          src={equipment.image}
          alt={equipment.name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="flex flex-col items-center gap-2 text-muted-foreground/40">
          <Package className={styleMode === 'compact' ? "w-10 h-10" : "w-16 h-16"} />
          <span className="text-[10px] font-medium uppercase tracking-tighter">Sem imagem</span>
        </div>
      )}
      
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity pointer-events-none" />

      {!equipment.available && (
        <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
          <Badge variant="destructive" className="font-bold px-3 py-1 text-[10px] uppercase tracking-widest shadow-lg">
            Indisponível
          </Badge>
        </div>
      )}

      <div className="absolute top-3 left-3 flex flex-col gap-2">
        <Badge variant="secondary" className="glass text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border-white/10">
          {equipment.category}
        </Badge>
        {equipment.itemType === 'sale' && (
          <div className="bg-emerald-500 text-white text-[10px] font-black rounded-md px-2 py-0.5 shadow-lg inline-flex items-center tracking-widest uppercase">
            Venda
          </div>
        )}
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
  );

  const isSale = equipment.itemType === 'sale';

  const saleBlock = (isCompact = false) => {
    const original = equipment.salePrice ?? 0;
    const final = discounted(original);
    return (
      <div className={cn(
        "mt-auto price-tag flex flex-col items-center justify-center bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-lg",
        isCompact ? "py-2" : "py-3"
      )}>
        <span className={cn("font-bold uppercase tracking-[0.15em] opacity-70 mb-0.5", isCompact ? "text-[8px]" : "text-[10px]")}>
          Venda
        </span>
        {hasDiscount ? (
          <>
            <span className={cn("line-through opacity-40 leading-none", isCompact ? "text-[9px]" : "text-[11px]")}>
              {formatCurrency(original, currency)}
            </span>
            <span className={cn("font-black tracking-tight", isCompact ? "text-sm" : "text-xl")}>
              {formatCurrency(final, currency)}
            </span>
          </>
        ) : (
          <span className={cn("font-black tracking-tight", isCompact ? "text-sm" : "text-xl")}>
            {formatCurrency(original, currency)}
          </span>
        )}
        <span className="text-[9px] font-medium opacity-60 mt-0.5">/{equipment.unit}</span>
      </div>
    );
  };

  const priceGrid = (isCompact = false) => {
    if (isSale) return saleBlock(isCompact);
    return (
      <div className={cn("grid gap-2 mt-auto", isCompact ? "grid-cols-2 sm:grid-cols-2" : "grid-cols-2")}>
        {PRICE_PERIODS.map(period => {
          const original = equipment.prices[period.key];
          const final = discounted(original);
          return (
            <div key={period.key} className={cn("price-tag flex flex-col items-center justify-center", period.colorClass, isCompact && "py-1 px-1")}>
              <span className={cn("font-bold uppercase tracking-[0.1em] opacity-70 mb-0.5", isCompact ? "text-[7px]" : "text-[9px]")}>{period.short}</span>
              <div className="flex flex-col items-center">
                {hasDiscount ? (
                  <>
                    <span className={cn("line-through opacity-40 leading-none", isCompact ? "text-[8px]" : "text-[10px]")}>
                      {formatCurrency(original, currency)}
                    </span>
                    <span className={cn("font-black tracking-tight", isCompact ? "text-[10px]" : "text-sm")}>
                      {formatCurrency(final, currency)}
                    </span>
                  </>
                ) : (
                  <span className={cn("font-black tracking-tight", isCompact ? "text-[10px]" : "text-sm")}>
                    {formatCurrency(original, currency)}
                  </span>
                )}
              </div>
              {!isCompact && <span className="text-[9px] font-medium opacity-50 mt-0.5">/{equipment.unit}</span>}
            </div>
          );
        })}
      </div>
    );
  };

  const actions = (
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
          className={cn(
            "h-9 w-9 rounded-xl transition-all",
            inQuote 
              ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/30' 
              : 'bg-muted/50 border border-border/50 hover:bg-muted hover:border-primary/30'
          )}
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
  );

  if (styleMode === 'minimal') {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="glass-card group rounded-2xl overflow-hidden flex flex-col h-full border-none shadow-premium relative animate-fade-in"
      >
        {commonImage}
        <div className="p-4 flex flex-col gap-3 flex-1">
          <h3 className="text-lg font-bold leading-none text-foreground tracking-tight line-clamp-1">{equipment.name}</h3>
          {priceGrid(true)}
          <div className="flex gap-2 mt-auto">
            <Button size="sm" variant="secondary" className="flex-1 h-8 text-[10px] font-bold" onClick={() => onWhatsApp(equipment)}>WHATSAPP</Button>
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => onEdit(equipment)}><Pencil className="w-3.5 h-3.5" /></Button>
          </div>
        </div>
      </div>
    );
  }

  if (styleMode === 'compact') {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="group rounded-2xl border border-white/5 bg-secondary/30 hover:bg-secondary/50 transition-colors flex flex-row h-32 overflow-hidden animate-fade-in"
      >
        <div className="w-32 h-full flex-shrink-0 relative">
          {equipment.image ? (
            <img src={equipment.image} className="w-full h-full object-cover" alt={equipment.name} loading="lazy" decoding="async" />
          ) : (
            <div className="w-full h-full bg-muted flex items-center justify-center"><Package className="w-8 h-8 opacity-20" /></div>
          )}
          {inQuote && (
            <div className="absolute inset-0 bg-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            </div>
          )}
        </div>
        <div className="flex-1 p-3 flex flex-col justify-between min-w-0">
          <div className="flex justify-between items-start gap-2">
            <h3 className="font-bold text-sm truncate">{equipment.name}</h3>
            <div className="flex gap-1 shrink-0">
              <button onClick={() => onEdit(equipment)} className="p-1 hover:text-primary transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
              <button onClick={() => onAddToQuote(equipment)} className={cn("p-1 transition-colors", inQuote ? "text-emerald-500" : "hover:text-primary")}><ClipboardList className="w-3.5 h-3.5" /></button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
            {PRICE_PERIODS.slice(0, 2).map(p => (
              <div key={p.key} className="flex items-center justify-between text-[10px]">
                <span className="opacity-50">{p.short}:</span>
                <span className="font-bold">{formatCurrency(discounted(equipment.prices[p.key]), currency)}</span>
              </div>
            ))}
            {PRICE_PERIODS.slice(2, 4).map(p => (
              <div key={p.key} className="flex items-center justify-between text-[10px]">
                <span className="opacity-50">{p.short}:</span>
                <span className="font-bold">{formatCurrency(discounted(equipment.prices[p.key]), currency)}</span>
              </div>
            ))}
          </div>
          <Button size="sm" className="h-7 w-full text-[10px] mt-1 btn-whatsapp" onClick={() => onWhatsApp(equipment)}>WhatsApp</Button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="card-equipment group rounded-2xl overflow-hidden flex flex-col h-full animate-fade-in"
    >
      {commonImage}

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

        {priceGrid()}
        {actions}
      </div>
    </div>
  );
}
