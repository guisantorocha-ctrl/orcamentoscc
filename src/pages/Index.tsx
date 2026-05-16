import { useState, useMemo } from 'react';
import { useEquipment } from '@/hooks/useEquipment';
import { useClients } from '@/hooks/useClients';
import { useImportedPrices } from '@/hooks/useImportedPrices';
import { Equipment, QuoteItem } from '@/types/equipment';
import { EquipmentCard } from '@/components/EquipmentCard';
import { EquipmentForm } from '@/components/EquipmentForm';
import { WhatsAppModal } from '@/components/WhatsAppModal';
import { ImportPricesModal } from '@/components/ImportPricesModal';
import { SettingsModal } from '@/components/SettingsModal';
import { ClientsModal } from '@/components/ClientsModal';
import { QuoteModal } from '@/components/QuoteModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Plus, Search, FileSpreadsheet, Settings, Package, Users, ClipboardList, GripVertical, Filter, Loader2, Sparkles,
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
import { formatCurrency } from '@/lib/utils';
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

export default function Index() {
  const {
    equipments, settings, isLoaded,
    addEquipment, updateEquipment, deleteEquipment,
    updateSettings, bulkUpdatePrices, reorderEquipments,
  } = useEquipment();

  const { clients, addClient, updateClient, deleteClient } = useClients();
  const { importedRows, saveImportedRows } = useImportedPrices();

  const [search, setSearch] = useState('');
  const [showCategories, setShowCategories] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editEquipment, setEditEquipment] = useState<Equipment | null>(null);
  const [whatsAppEq, setWhatsAppEq] = useState<Equipment | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showClients, setShowClients] = useState(false);
  const [showQuote, setShowQuote] = useState(false);
  const [quoteItems, setQuoteItems] = useState<QuoteItem[]>([]);

  const isFiltered = !!(search || categoryFilter);
  const isDragDisabled = !!search; // disable drag only on text search, not category tabs

  const categories = useMemo(() => {
    const cats = [...new Set(equipments.map(e => e.category).filter(Boolean))];
    return cats.sort();
  }, [equipments]);

  const filtered = useMemo(() => {
    return equipments.filter(eq => {
      const matchSearch = !search ||
        eq.name.toLowerCase().includes(search.toLowerCase()) ||
        eq.description.toLowerCase().includes(search.toLowerCase()) ||
        eq.category.toLowerCase().includes(search.toLowerCase());
      const matchCat = !categoryFilter || eq.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [equipments, search, categoryFilter]);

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

  const handleSave = (data: Omit<Equipment, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (editEquipment) {
      updateEquipment(editEquipment.id, data);
    } else {
      addEquipment(data);
    }
    setEditEquipment(null);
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
    () => quoteItems.reduce((sum, item) => sum + item.equipment.prices[item.period] * item.qty, 0),
    [quoteItems],
  );

  const quoteEquipmentIds = useMemo(() => new Set(quoteItems.map(i => i.equipment.id)), [quoteItems]);

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <div className="relative">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
          <div className="absolute inset-0 blur-xl bg-primary/20 rounded-full animate-pulse" />
        </div>
        <div className="text-muted-foreground font-medium animate-pulse tracking-wide uppercase text-[10px]">
          Iniciando sistema...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: 'var(--gradient-brand)' }}>
              <Package className="w-5 h-5 text-[hsl(var(--primary-foreground))]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-extrabold leading-none truncate">
                {settings.storeName}
              </h1>
              <p className="text-[11px] text-muted-foreground leading-none mt-0.5 hidden sm:block">
                Sistema de Preços
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <Button
              variant="secondary"
              size="sm"
              className="gap-2 hidden sm:flex"
              onClick={() => setShowImport(true)}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span className="hidden md:inline">Importar Planilha</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground hover:text-foreground"
              onClick={() => setShowClients(true)}
            >
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Clientes</span>
              {clients.length > 0 && (
                <span className="bg-primary text-primary-foreground text-[10px] font-bold rounded-full px-1.5 py-0.5 leading-none">
                  {clients.length}
                </span>
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowSettings(true)}
              className="text-muted-foreground hover:text-foreground"
            >
              <Settings className="w-4 h-4" />
            </Button>
            <Button
              size="sm"
              className="gap-2 font-semibold bg-primary text-primary-foreground"
              onClick={() => { setEditEquipment(null); setShowForm(true); }}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Novo Equipamento</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Toolbar */}
      <div className="max-w-7xl mx-auto px-4 py-4 space-y-3">
        <div className="flex gap-2 items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar equipamentos..."
              className="pl-9 bg-secondary border-border"
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="gap-1 sm:hidden"
            onClick={() => setShowImport(true)}
          >
            <FileSpreadsheet className="w-4 h-4" />
          </Button>
        </div>

        {/* Category filters */}
        {categories.length > 0 && (
          <div className="space-y-2">
            <button
              onClick={() => setShowCategories(prev => !prev)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-secondary text-muted-foreground hover:text-foreground transition-all"
            >
              <Filter className="w-4 h-4" />
              Categorias
              {categoryFilter && (
                <span className="bg-primary text-primary-foreground text-[10px] font-bold rounded-full px-1.5 py-0.5 leading-none">
                  {categoryFilter}
                </span>
              )}
            </button>
            {showCategories && (
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => setCategoryFilter('')}
                  className={`px-3 py-1 rounded-full text-sm font-medium transition-all ${
                    !categoryFilter
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Todos ({equipments.length})
                </button>
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat === categoryFilter ? '' : cat)}
                    className={`px-3 py-1 rounded-full text-sm font-medium transition-all ${
                      categoryFilter === cat
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {cat} ({equipments.filter(e => e.category === cat).length})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Drag hint */}
        {!isDragDisabled && equipments.length > 1 && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground/60">
            <GripVertical className="w-3.5 h-3.5" />
            Arraste pelo ícone nos cards para reordenar
          </div>
        )}
        {isDragDisabled && equipments.length > 1 && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground/50">
            <GripVertical className="w-3.5 h-3.5" />
            Limpe a busca para poder reordenar
          </div>
        )}
      </div>

      {/* Grid */}
      <main className="max-w-7xl mx-auto px-4 pb-28">
        {filtered.length === 0 ? (
          <div className="text-center py-20">
            <Package className="w-16 h-16 mx-auto text-muted-foreground opacity-20 mb-4" />
            <p className="text-muted-foreground text-lg font-semibold">
              {search || categoryFilter ? 'Nenhum equipamento encontrado' : 'Nenhum equipamento cadastrado'}
            </p>
            {!search && !categoryFilter && (
              <Button
                className="mt-4 bg-primary text-primary-foreground gap-2 font-semibold"
                onClick={() => setShowForm(true)}
              >
                <Plus className="w-4 h-4" />
                Cadastrar primeiro equipamento
              </Button>
            )}
          </div>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filtered.map(eq => (
                  <EquipmentCard
                    key={eq.id}
                    equipment={eq}
                    currency={settings.currency}
                    globalDiscount={settings.globalDiscount ?? 0}
                    onEdit={handleEdit}
                    onDelete={id => setDeleteId(id)}
                    onWhatsApp={setWhatsAppEq}
                    onAddToQuote={handleAddToQuote}
                    inQuote={quoteEquipmentIds.has(eq.id)}
                    isDraggable={!isDragDisabled}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </main>

      {/* Floating quote bar */}
      {quoteItems.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-4 pointer-events-none">
          <div
            className="max-w-lg mx-auto bg-card border border-primary/40 rounded-2xl shadow-2xl px-4 py-3 flex items-center gap-3 pointer-events-auto"
            style={{ boxShadow: 'var(--shadow-glow), var(--shadow-card)' }}
          >
            <div className="w-9 h-9 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center flex-shrink-0">
              <ClipboardList className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold leading-none">
                {quoteItems.length} {quoteItems.length === 1 ? 'item' : 'itens'} no orçamento
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Total: <span className="font-semibold text-foreground">{formatCurrency(quoteTotal, settings.currency)}</span>
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="flex-shrink-0 text-muted-foreground"
              onClick={() => setQuoteItems([])}
            >
              Limpar
            </Button>
            <Button
              size="sm"
              className="flex-shrink-0 bg-primary text-primary-foreground font-semibold gap-2"
              onClick={() => setShowQuote(true)}
            >
              <ClipboardList className="w-4 h-4" />
              Ver Orçamento
            </Button>
          </div>
        </div>
      )}

      {/* Modals */}
      <EquipmentForm
        open={showForm}
        equipment={editEquipment}
        onClose={handleCloseForm}
        onSave={handleSave}
        importedPrices={importedRows}
        existingEquipments={equipments}
        bgRemovalMethod={settings.bgRemovalMethod}
      />

      <WhatsAppModal
        open={!!whatsAppEq}
        equipment={whatsAppEq}
        settings={settings}
        clients={clients}
        onAddClient={addClient}
        onClose={() => setWhatsAppEq(null)}
      />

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

      <ImportPricesModal
        open={showImport}
        equipments={equipments}
        onClose={() => setShowImport(false)}
        onImport={bulkUpdatePrices}
        onSaveRows={saveImportedRows}
      />

      <SettingsModal
        open={showSettings}
        settings={settings}
        onClose={() => setShowSettings(false)}
        onSave={updateSettings}
      />

      <ClientsModal
        open={showClients}
        clients={clients}
        onClose={() => setShowClients(false)}
        onAdd={addClient}
        onUpdate={updateClient}
        onDelete={deleteClient}
      />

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
