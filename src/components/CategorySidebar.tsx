import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from './ui/button';
import { Filter, ChevronRight, LayoutGrid, Package } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CategorySidebarProps {
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

export function CategorySidebar({ categories, selectedCategory, onSelectCategory }: CategorySidebarProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <>
      {/* Hover/tap trigger area - vertical strip on the left */}
      <button
        type="button"
        aria-label="Abrir categorias"
        className="fixed left-0 top-0 bottom-0 w-6 z-[60] bg-transparent"
        onMouseEnter={() => setIsHovered(true)}
        onClick={() => setIsHovered(true)}
      />

      {/* Mobile backdrop */}
      <AnimatePresence>
        {isHovered && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsHovered(false)}
            className="fixed inset-0 bg-background/40 backdrop-blur-sm z-[60] md:hidden"
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={{ x: '-100%' }}
        animate={{ x: isHovered ? 0 : '-100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="fixed left-0 top-0 bottom-0 w-[85vw] max-w-xs sm:w-72 bg-background/90 backdrop-blur-2xl border-r border-white/5 z-[61] shadow-2xl flex flex-col"
      >
        <div className="p-6 flex flex-col h-full">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Filter className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-black uppercase italic tracking-tight text-foreground">
                Categorias
              </h2>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                Filtrar Equipamentos
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
            <Button
              variant={!selectedCategory ? 'default' : 'ghost'}
              onClick={() => {
                onSelectCategory('');
                setIsHovered(false);
              }}
              className={cn(
                "w-full justify-start gap-3 h-12 font-bold transition-all rounded-xl",
                !selectedCategory 
                  ? "shadow-glow scale-[1.02]" 
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5"
              )}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Todos os Itens</span>
            </Button>

            {categories.map((cat) => (
              <Button
                key={cat}
                variant={selectedCategory === cat ? 'default' : 'ghost'}
                onClick={() => {
                  onSelectCategory(cat === selectedCategory ? '' : cat);
                  setIsHovered(false);
                }}
                className={cn(
                  "w-full justify-start gap-3 h-12 font-bold transition-all rounded-xl",
                  selectedCategory === cat 
                    ? "shadow-glow scale-[1.02]" 
                    : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                )}
              >
                <Package className="w-4 h-4 opacity-50" />
                <span className="truncate">{cat}</span>
                {selectedCategory === cat && (
                  <motion.div
                    layoutId="active-cat"
                    className="ml-auto"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </motion.div>
                )}
              </Button>
            ))}
          </div>

          <div className="mt-auto pt-6 border-t border-white/5">
            <p className="text-[10px] font-medium text-muted-foreground/40 uppercase tracking-widest text-center">
              Deslize para o lado para fechar
            </p>
          </div>
        </div>
      </motion.aside>

      {/* Visual hint when sidebar is closed */}
      <AnimatePresence>
        {!isHovered && (
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="fixed left-0 top-1/2 -translate-y-1/2 z-[55] pointer-events-none"
          >
            <div className="bg-primary/20 backdrop-blur-sm border border-primary/20 p-2 rounded-r-lg shadow-glow">
              <ChevronRight className="w-4 h-4 text-primary animate-pulse" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Backdrop for closing when clicking outside if we wanted, 
          but user asked for hover, so we'll stick to that. */}
    </>
  );
}
