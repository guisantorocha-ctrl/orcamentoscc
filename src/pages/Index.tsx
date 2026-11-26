import { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import { useEquipment } from '@/hooks/useEquipment';
import { useClients } from '@/hooks/useClients';
import { useImportedPrices } from '@/hooks/useImportedPrices';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { Link } from 'react-router-dom';
import { Equipment, QuoteItem, StoreSettings } from '@/types/equipment';
import { EquipmentCard } from '@/components/EquipmentCard';
import { CategorySidebar } from '@/components/CategorySidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Plus, Search, FileSpreadsheet, Settings, Package, Users, ClipboardList, GripVertical, Filter, Loader2, Sparkles,
  LayoutGrid, List, Grid3X3, LogOut, ShoppingCart, Tag, Layers, PackageCheck, DollarSign, BarChart3, UserCog, Target
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Toaster } from '@/components/ui/toaster';
import { toast } from '@/hooks/use-toast';
import { formatCurrency, cn } from '@/lib/utils';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { motion, AnimatePresence } from 'framer-motion';

// Lazy-loaded modals → menor bundle inicial e boot mais rápido
const EquipmentForm = lazy(() => import('@/components/EquipmentForm').then(m => ({ default: m.EquipmentForm })));
const WhatsAppModal = lazy(() => import('@/components/WhatsAppModal').then(m => ({ default: m.WhatsAppModal })));
const ImportPricesModal = lazy(() => import('@/components/ImportPricesModal').then(m => ({ default: m.ImportPricesModal })));
const SettingsModal = lazy(() => import('@/components/SettingsModal').then(m => ({ default: m.SettingsModal })));
const ClientsModal = lazy(() => import('@/components/ClientsModal').then(m => ({ default: m.ClientsModal })));
const QuoteModal = lazy(() => import('@/components/QuoteModal').then(m => ({ default: m.QuoteModal })));
import { NotificationsBell } from '@/components/NotificationsBell';
import { WhatsAppInboxPanel } from '@/components/whatsapp/WhatsAppInboxPanel';
import { MessageCircle, CreditCard, Building2 } from 'lucide-react';
import { useOrganization } from '@/hooks/useOrganization';

const mainPageState = {
  search: '',
  categoryFilter: '',
  typeFilter: 'all' as 'all' | 'rental' | 'sale',
  scrollY: 0,
};

export default function Index() {
  const { signOut } = useAuth();
  const { canAccess, isAdmin } = useUserRole();
  const { isPlatformAdmin } = useOrganization();
  const {
    equipments, settings, isLoaded,
    addEquipment, updateEquipment, deleteEquipment,
    updateSettings, bulkUpdatePrices, reorderEquipments,
  } = useEquipment();

  const { clients, addClient, updateClient, deleteClient } = useClients();
  const { importedRows, saveImportedRows } = useImportedPrices();

  const [showInbox, setShowInbox] = useState(false);
  const [search, setSearch] = useState(mainPageState.search);
  const [categoryFilter, setCategoryFilter] = useState(mainPageState.categoryFilter);
  const [typeFilter, setTypeFilter] = useState<'all' | 'rental' | 'sale'>(mainPageState.typeFilter);
  const [showForm, setShowForm] = useState(false);
  const [editEquipment, setEditEquipment] = useState<Equipment | null>(null);
  const [whatsAppEq, setWhatsAppEq] = useState<Equipment | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showClients, setShowClients] = useState(false);
  const [showQuote, setShowQuote] = useState(false);
  const [quoteItems, setQuoteItems] = useState<QuoteItem[]>([]);

  const isFiltered = !!(search || categoryFilter || typeFilter !== 'all');
  const isDragDisabled = !!search; // disable drag only on text search, not category tabs

  useEffect(() => {
    mainPageState.search = search;
    mainPageState.categoryFilter = categoryFilter;
    mainPageState.typeFilter = typeFilter;
  }, [search, categoryFilter, typeFilter]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => window.scrollTo(0, mainPageState.scrollY));
    return () => {
      cancelAnimationFrame(frame);
      mainPageState.scrollY = window.scrollY;
    };
  }, []);

  const rentalCount = useMemo(() => equipments.filter(e => e.itemType !== 'sale').length, [equipments]);
  const saleCount = useMemo(() => equipments.filter(e => e.itemType === 'sale').length, [equipments]);

  const categories = useMemo(() => {
    const cats = [...new Set(equipments.map(e => e.category).filter(Boolean))];
    return cats.sort();
  }, [equipments]);

  const filtered = useMemo(() => {
    return equipments.filter(eq => {
      const matchType = typeFilter === 'all' || (typeFilter === 'sale' ? eq.itemType === 'sale' : eq.itemType !== 'sale');
      const matchSearch = !search ||
        eq.name.toLowerCase().includes(search.toLowerCase()) ||
        eq.description.toLowerCase().includes(search.toLowerCase()) ||
        eq.category.toLowerCase().includes(search.toLowerCase());
      const matchCat = !categoryFilter || eq.category === categoryFilter;
      return matchType && matchSearch && matchCat;
    });
  }, [equipments, search, categoryFilter, typeFilter]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = filtered.findIndex(e => e.id === active.id);
    const newIndex = filtered.findIndex(e => e.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    // Reorder within the visible (filtered) subset
    const reorderedFiltered = [...filtered];
    const [moved] = reorderedFiltered.splice(oldIndex, 1);
    reorderedFiltered.splice(newIndex, 0, moved);

    // Reconstruct full list: replace filtered items in their original slots
    const filteredIdSet = new Set(filtered.map(e => e.id));
    let fi = 0;
    const result = equipments.map(eq =>
      filteredIdSet.has(eq.id) ? reorderedFiltered[fi++] : eq
    );
    reorderEquipments(result.map(e => e.id));
  };

  const handleEdit = (eq: Equipment) => {
    setEditEquipment(eq);
    setShowForm(true);
  };

  const handleSave = async (data: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>) => {
    try {
      if (editEquipment) {
        await updateEquipment(editEquipment.id, data);
      } else {
        const created = await addEquipment(data);
        if (!created) {
          toast({
            variant: 'destructive',
            title: 'Não foi possível salvar',
            description: 'O item não foi cadastrado. Tente novamente.',
          });
          return;
        }
        // Garante que o novo item fique visível (limpa busca/filtros que o esconderiam)
        setSearch('');
        setCategoryFilter(null);
        setTypeFilter(created.itemType === 'sale' ? 'sale' : 'rental');
        toast({ title: 'Item cadastrado', description: created.name });
      }
      setEditEquipment(null);
      setShowForm(false);
    } catch (error) {
      console.error("Error saving equipment:", error);
      toast({
        variant: 'destructive',
        title: 'Erro ao salvar',
        description: 'Verifique os dados e tente novamente.',
      });
    }
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditEquipment(null);
  };

  const handleAddToQuote = (eq: Equipment) => {
    setQuoteItems(prev => {
      const existing = prev.find(i => i.equipment.id === eq.id);
      if (existing) {
        return prev.map(i => i.equipment.id === eq.id ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, {
        id: crypto.randomUUID(),
        equipment: eq,
        period: 'daily',
        qty: 1,
      }];
    });
    setShowQuote(true);
  };

  const handleUpdateQuoteItem = (id: string, patch: Partial<Pick<QuoteItem, 'period' | 'qty'>>) => {
    setQuoteItems(prev => prev.map(i => i.id === id ? { ...i, ...patch } : i));
  };

  const handleRemoveQuoteItem = (id: string) => {
    setQuoteItems(prev => prev.filter(i => i.id !== id));
  };

  const quoteTotal = useMemo(
    () => quoteItems.reduce((sum, item) => {
      const isSale = item.equipment.itemType === 'sale';
      const discount = isSale && !settings.applyDiscountToSale ? 0 : (settings.globalDiscount ?? 0);
      const unitPrice = isSale
        ? (item.equipment.salePrice ?? 0)
        : item.equipment.prices[item.period];
      const discountedPrice = unitPrice * (1 - discount / 100);
      return sum + discountedPrice * item.qty;
    }, 0),
    [quoteItems, settings.globalDiscount, settings.applyDiscountToSale],
  );

  const quoteEquipmentIds = useMemo(() => new Set(quoteItems.map(i => i.equipment.id)), [quoteItems]);

  return (
    <div className="min-h-screen bg-background">
      <CategorySidebar 
        categories={categories}
        selectedCategory={categoryFilter}
        onSelectCategory={setCategoryFilter}
      />
      {/* Header — two-tier: actions on top, nav links below */}
      <header className="sticky top-0 z-[70] w-full glass border-b border-white/5">
        {/* Top bar: brand + actions */}
        <div className="max-w-[1800px] mx-auto px-3 sm:px-4 lg:px-8 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 shadow-glow overflow-hidden relative group"
              style={{ background: settings.logoUrl ? 'transparent' : 'var(--gradient-brand)' }}>
              {settings.logoUrl ? (
                <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-contain" />
              ) : (
                <>
                  <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <Package className="w-5 h-5 text-primary-foreground relative z-10" />
                </>
              )}
            </div>
            <h1 className="text-base sm:text-lg font-black leading-none tracking-tight text-foreground uppercase italic truncate">
              {settings.storeName || "EquipLoca"}
            </h1>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowImport(true)}
              className="text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              title="Importar Planilha"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            </Button>

            <Button variant="ghost" size="icon" onClick={() => setShowInbox(true)} title="Atendimento WhatsApp" className="text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
              <MessageCircle className="w-4 h-4 text-primary" />
            </Button>
            <WhatsAppInboxPanel open={showInbox} onOpenChange={setShowInbox} equipments={equipments} clients={clients} />

            <NotificationsBell />

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowSettings(true)}
              className="text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              title="Configurações"
            >
              <Settings className="w-4 h-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              asChild
              className="text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors rounded-xl"
              title="Minha Conta"
            >
              <Link to="/conta"><LogOut className="w-4 h-4" /></Link>
            </Button>

            <div className="w-px h-6 bg-border/50 mx-0.5 hidden sm:block" />

            <Button
              size="sm"
              className="gap-1.5 font-black uppercase tracking-tighter bg-primary text-primary-foreground shadow-glow hover:scale-105 active:scale-95 transition-all"
              onClick={() => { setEditEquipment(null); setShowForm(true); }}
            >
              <Plus className="w-4 h-4 stroke-[3px]" />
              <span className="hidden sm:inline">Novo Item</span>
            </Button>
          </div>
        </div>

        {/* Nav bar: module links */}
        <div className="border-t border-white/5">
          <nav className="max-w-[1800px] mx-auto px-3 sm:px-4 lg:px-8 flex items-center gap-1 overflow-x-auto scrollbar-hide h-11">
            {canAccess('clients') && (
              <Link to="/clientes">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                  <Users className="w-4 h-4" />
                  <span>Clientes</span>
                  {clients.length > 0 && (
                    <span className="bg-primary/15 text-primary text-[10px] font-black rounded-full min-w-[18px] h-[18px] px-1 flex items-center justify-center">
                      {clients.length}
                    </span>
                  )}
                </Button>
              </Link>
            )}
            <Link to="/precos">
              <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                <DollarSign className="w-4 h-4" />
                <span>Tabela de Preços</span>
              </Button>
            </Link>
            <Link to="/plano">
              <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                <CreditCard className="w-4 h-4" />
                <span>Meu plano</span>
              </Button>
            </Link>
            {isPlatformAdmin && (
              <Link to="/plataforma">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                  <Building2 className="w-4 h-4" />
                  <span>Plataforma</span>
                </Button>
              </Link>
            )}
            {canAccess('crm') && (
              <Link to="/crm">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                  <Target className="w-4 h-4" />
                  <span>CRM</span>
                </Button>
              </Link>
            )}
            {canAccess('quotes') && (
              <Link to="/orcamentos">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                  <ClipboardList className="w-4 h-4" />
                  <span>Orçamentos</span>
                </Button>
              </Link>
            )}
            {canAccess('quotes') && (
              <Link to="/contratos">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                  <ClipboardList className="w-4 h-4" />
                  <span>Contratos</span>
                </Button>
              </Link>
            )}
            {canAccess('quotes') && (
              <Link to="/contratos/novo">
                <Button size="sm" className="gap-2 font-bold px-3 whitespace-nowrap">
                  <ClipboardList className="w-4 h-4" />
                  <span>Emitir contrato</span>
                </Button>
              </Link>
            )}
            {canAccess('returns') && (
              <Link to="/devolucoes">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                  <PackageCheck className="w-4 h-4" />
                  <span>Devoluções</span>
                </Button>
              </Link>
            )}
            {canAccess('finance') && (
              <Link to="/financeiro">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                  <DollarSign className="w-4 h-4" />
                  <span>Financeiro</span>
                </Button>
              </Link>
            )}
            {canAccess('dashboard') && (
              <Link to="/dashboard">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                  <BarChart3 className="w-4 h-4" />
                  <span>Dashboard</span>
                </Button>
              </Link>
            )}
            {isAdmin && (
              <Link to="/usuarios">
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground font-bold px-3 whitespace-nowrap">
                  <UserCog className="w-4 h-4" />
                  <span>Usuários</span>
                </Button>
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Toolbar */}
      <div className="max-w-[1800px] mx-auto px-3 sm:px-4 lg:px-8 pt-6 sm:pt-8 pb-4 space-y-6">
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="flex flex-col items-center gap-4"
        >
          <div className="flex flex-col sm:flex-row w-full max-w-3xl gap-2 mx-auto">
            <div className="relative flex-1 group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground transition-colors group-focus-within:text-primary" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Pesquisar por nome, código ou categoria..."
                className="pl-12 h-14 bg-muted/40 border-white/5 focus-visible:ring-primary/30 transition-all rounded-2xl shadow-inner text-base sm:text-lg"
              />
              <AnimatePresence>
                {search && (
                  <motion.button
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    onClick={() => setSearch('')}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <Plus className="w-5 h-5 rotate-45" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <div className="flex bg-muted/30 p-1 rounded-2xl border border-white/5 shadow-inner shrink-0 h-14 self-center sm:self-auto max-w-full overflow-x-auto scrollbar-hide">
              {[
                { id: 'large', icon: Plus, label: 'Aumentar' },
                { id: 'small', icon: Search, label: 'Diminuir' },
                { id: 'modern', icon: Grid3X3, label: 'Moderno' },
                { id: 'compact', icon: List, label: 'Compacto' },
                { id: 'minimal', icon: LayoutGrid, label: 'Mínimo' },
              ].map((style) => (
                <Button
                  key={style.id}
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    const currentStyle = settings.cardStyle || 'modern';
                    let newStyle: StoreSettings['cardStyle'] = currentStyle;
                    
                    if (style.id === 'large') {
                      if (currentStyle === 'small') newStyle = 'minimal';
                      else if (currentStyle === 'minimal') newStyle = 'modern';
                      else if (currentStyle === 'modern') newStyle = 'compact';
                      else if (currentStyle === 'compact') newStyle = 'large';
                    } else if (style.id === 'small') {
                      if (currentStyle === 'large') newStyle = 'compact';
                      else if (currentStyle === 'compact') newStyle = 'modern';
                      else if (currentStyle === 'modern') newStyle = 'minimal';
                      else if (currentStyle === 'minimal') newStyle = 'small';
                    } else {
                      newStyle = style.id as StoreSettings['cardStyle'];
                    }
                    
                    updateSettings({ cardStyle: newStyle });
                  }}
                  className={cn(
                    "w-12 h-full rounded-xl transition-all",
                    (settings.cardStyle || 'modern') === style.id 
                      ? "bg-primary text-primary-foreground shadow-glow" 
                      : "text-muted-foreground hover:bg-white/5"
                  )}
                  title={style.label}
                >
                  <style.icon className="w-5 h-5" />
                </Button>
              ))}
            </div>
          </div>

          {/* Type filter buttons: Locação | Venda | Todos */}
          <div className="flex bg-muted/30 p-1 rounded-2xl border border-white/5 shadow-inner">
            {([
              { id: 'rental' as const, label: 'Locação', icon: Tag, count: rentalCount, color: 'text-blue-400' },
              { id: 'sale' as const, label: 'Venda', icon: ShoppingCart, count: saleCount, color: 'text-emerald-400' },
              { id: 'all' as const, label: 'Todos', icon: Layers, count: equipments.length, color: 'text-primary' },
            ]).map(opt => {
              const active = typeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setTypeFilter(opt.id)}
                  className={cn(
                    "flex items-center gap-2 px-4 h-10 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all",
                    active
                      ? "bg-primary text-primary-foreground shadow-glow"
                      : `${opt.color} hover:bg-white/5`
                  )}
                >
                  <opt.icon className="w-3.5 h-3.5" />
                  {opt.label}
                  <span className={cn(
                    "px-1.5 py-0.5 rounded-md text-[9px]",
                    active ? "bg-primary-foreground/20" : "bg-white/5"
                  )}>
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>

          {categoryFilter && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 mt-4 px-4 py-2 bg-primary/10 border border-primary/20 rounded-full"
            >
              <Filter className="w-4 h-4 text-primary" />
              <span className="text-sm font-bold text-primary">Categoria: {categoryFilter}</span>
              <button 
                onClick={() => setCategoryFilter('')}
                className="hover:text-primary transition-colors ml-1"
              >
                <Plus className="w-4 h-4 rotate-45" />
              </button>
            </motion.div>
          )}
        </motion.div>

        {/* Drag hint */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            {!isDragDisabled && equipments.length > 1 && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest"
              >
                <GripVertical className="w-3.5 h-3.5" />
                Arraste para reordenar
              </motion.div>
            )}
            {isDragDisabled && equipments.length > 1 && (
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground/30 uppercase tracking-widest">
                <Search className="w-3.5 h-3.5" />
                Busca ativa (reordenar desativado)
              </div>
            )}
          </div>
          
          {filtered.length > 0 && (
            <div className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest">
              Mostrando {filtered.length} de {equipments.length} itens
            </div>
          )}
        </div>
      </div>

      {/* Grid */}
      <main className="max-w-[1800px] mx-auto px-3 sm:px-4 lg:px-8 pb-32">
        <AnimatePresence mode="popLayout">
          {filtered.length === 0 ? (
            <motion.div 
              key="empty"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="text-center py-24 flex flex-col items-center justify-center"
            >
              <div className="relative mb-6">
                <Package className="w-24 h-24 text-muted-foreground/10" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Sparkles className="w-8 h-8 text-primary/40 animate-pulse" />
                </div>
              </div>
              <h3 className="text-xl font-black text-foreground uppercase italic tracking-tight mb-2">
                {search || categoryFilter ? 'Nenhum resultado' : 'Catálogo Vazio'}
              </h3>
              <p className="text-muted-foreground text-sm max-w-xs mx-auto mb-8 font-medium">
                {search || categoryFilter 
                  ? 'Não encontramos itens que correspondam aos filtros aplicados.' 
                  : 'Comece adicionando itens ao seu catálogo para gerenciar preços e orçamentos.'}
              </p>
              {!search && !categoryFilter && (
                <Button
                  className="bg-primary text-primary-foreground gap-2 font-black uppercase tracking-tighter px-8 h-12 shadow-glow rounded-xl hover:scale-105 active:scale-95 transition-all"
                  onClick={() => setShowForm(true)}
                >
                  <Plus className="w-5 h-5 stroke-[3px]" />
                  Criar Primeiro Item
                </Button>
              )}
            </motion.div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={filtered.map(e => e.id)}
                strategy={rectSortingStrategy}
              >
                <div className={cn(
                  "grid gap-6",
                  settings.cardStyle === 'large'
                    ? "grid-cols-1 xl:grid-cols-2"
                    : settings.cardStyle === 'compact' 
                    ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3" 
                    : settings.cardStyle === 'small'
                    ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 2xl:grid-cols-8"
                    : settings.cardStyle === 'minimal'
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6"
                )}>

                  {filtered.map(eq => (
                    <EquipmentCard
                      key={eq.id}
                      equipment={eq}
                      currency={settings.currency}
                      globalDiscount={
                        eq.itemType === 'sale' && !settings.applyDiscountToSale
                          ? 0
                          : (settings.globalDiscount ?? 0)
                      }
                      onEdit={handleEdit}
                      onDelete={id => setDeleteId(id)}
                      onWhatsApp={setWhatsAppEq}
                      onAddToQuote={handleAddToQuote}
                      inQuote={quoteEquipmentIds.has(eq.id)}
                      isDraggable={!isDragDisabled}
                      styleMode={
                        settings.cardStyle === 'large' ? 'modern' : 
                        settings.cardStyle === 'small' ? 'minimal' : 
                        settings.cardStyle === 'minimal' ? 'minimal' :
                        (settings.cardStyle || 'modern') as StoreSettings['cardStyle']
                      }
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </AnimatePresence>
      </main>

      {/* Floating quote bar */}
      <AnimatePresence>
        {quoteItems.length > 0 && (
          <motion.div 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-6 pointer-events-none"
          >
            <div
              className="max-w-2xl mx-auto glass-card rounded-2xl p-2.5 flex items-center gap-4 pointer-events-auto border-primary/20"
            >
              <div className="flex items-center gap-3 flex-1 pl-2">
                <div className="w-11 h-11 rounded-xl bg-primary shadow-glow flex items-center justify-center flex-shrink-0">
                  <ClipboardList className="w-6 h-6 text-primary-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black italic uppercase tracking-tighter text-foreground leading-none">
                    {quoteItems.length} {quoteItems.length === 1 ? 'item selecionado' : 'itens selecionados'}
                  </p>
                  <p className="text-[11px] font-bold text-muted-foreground mt-1 uppercase tracking-widest">
                    Subtotal: <span className="text-primary">{formatCurrency(quoteTotal, settings.currency)}</span>
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-11 px-4 font-bold text-muted-foreground hover:text-foreground hover:bg-white/5 transition-all"
                  onClick={() => setQuoteItems([])}
                >
                  Limpar
                </Button>
                <Button
                  size="sm"
                  className="h-11 px-6 bg-primary text-primary-foreground font-black uppercase tracking-tighter shadow-glow hover:scale-105 active:scale-95 transition-all rounded-xl gap-2"
                  onClick={() => setShowQuote(true)}
                >
                  Ver Orçamento
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals (lazy carregados sob demanda) */}
      <Suspense fallback={null}>
        {showForm && (
          <EquipmentForm
            open={showForm}
            equipment={editEquipment}
            onClose={handleCloseForm}
            onSave={handleSave}
            importedPrices={importedRows}
            existingEquipments={equipments}
            bgRemovalMethod={settings.bgRemovalMethod}
          />
        )}

        {whatsAppEq && (
          <WhatsAppModal
            open={!!whatsAppEq}
            equipment={whatsAppEq}
            settings={settings}
            clients={clients}
            onAddClient={addClient}
            onClose={() => setWhatsAppEq(null)}
          />
        )}

        {showQuote && (
          <QuoteModal
            open={showQuote}
            items={quoteItems}
            settings={settings}
            clients={clients}
            onClose={() => setShowQuote(false)}
            onRemoveItem={handleRemoveQuoteItem}
            onUpdateItem={handleUpdateQuoteItem}
            onClear={() => setQuoteItems([])}
            onAddClient={addClient}
          />
        )}

        {showImport && (
          <ImportPricesModal
            open={showImport}
            equipments={equipments}
            onClose={() => setShowImport(false)}
            onImport={bulkUpdatePrices}
            onSaveRows={saveImportedRows}
          />
        )}

        {showSettings && (
          <SettingsModal
            open={showSettings}
            settings={settings}
            onClose={() => setShowSettings(false)}
            onSave={updateSettings}
          />
        )}

        {showClients && (
          <ClientsModal
            open={showClients}
            clients={clients}
            onClose={() => setShowClients(false)}
            onAdd={addClient}
            onUpdate={updateClient}
            onDelete={deleteClient}
          />
        )}
      </Suspense>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir equipamento?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-secondary border-border">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={() => { if (deleteId) deleteEquipment(deleteId); setDeleteId(null); }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Toaster />
    </div>
  );
}
