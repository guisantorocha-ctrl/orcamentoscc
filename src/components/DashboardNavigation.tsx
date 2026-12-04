import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Building2, ClipboardList, CreditCard, DollarSign, FileSpreadsheet, LogOut, Menu, MessageCircle, Package, PackageCheck, Plus, Settings, Tag, Target, Truck, UserCog, Users, X, type LucideIcon } from 'lucide-react';
import { useUserRole } from '@/hooks/useUserRole';
import { useOrganization } from '@/hooks/useOrganization';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { AnimatePresence, motion } from 'framer-motion';

interface Props {
  onNewItem: () => void;
  onImport: () => void;
  onInbox: () => void;
  onSettings: () => void;
}

interface Entry {
  label: string;
  icon: LucideIcon;
  href?: string;
  action?: () => void;
  visible?: boolean;
}

export function DashboardNavigation({ onNewItem, onImport, onInbox, onSettings }: Props) {
  const { canAccess, isAdmin } = useUserRole();
  const { isPlatformAdmin } = useOrganization();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopValue, setDesktopValue] = useState('');
  const [hoverEntry, setHoverEntry] = useState('');
  const groups: { label: string; icon: LucideIcon; entries: Entry[] }[] = [
    { label: 'Comercial', icon: Users, entries: [
      { label: 'Clientes', icon: Users, href: '/clientes', visible: canAccess('clients') },
      { label: 'CRM e prospecção', icon: Target, href: '/crm', visible: canAccess('crm') },
      { label: 'Orçamentos', icon: ClipboardList, href: '/orcamentos', visible: canAccess('quotes') },
      { label: 'Atendimento WhatsApp', icon: MessageCircle, action: onInbox },
    ] },
    { label: 'Locação', icon: PackageCheck, entries: [
      { label: 'Emitir contrato', icon: Plus, href: '/contratos/novo', visible: canAccess('quotes') },
      { label: 'Contratos', icon: ClipboardList, href: '/contratos', visible: canAccess('quotes') },
      { label: 'Devoluções', icon: PackageCheck, href: '/devolucoes', visible: canAccess('returns') },
      { label: 'Rota do motorista', icon: Truck, href: '/rotas', visible: canAccess('returns') },
    ] },
    { label: 'Catálogo', icon: Package, entries: [
      { label: 'Cadastrar item', icon: Plus, action: onNewItem },
      { label: 'Preços e quantidades', icon: Tag, href: '/precos' },
      { label: 'Importar planilha', icon: FileSpreadsheet, action: onImport },
    ] },
    { label: 'Financeiro', icon: DollarSign, entries: [
      { label: 'Faturas e pagamentos', icon: DollarSign, href: '/financeiro', visible: canAccess('finance') },
    ] },
    { label: 'Gestão', icon: Settings, entries: [
      { label: 'Dashboard de indicadores', icon: BarChart3, href: '/dashboard', visible: canAccess('dashboard') },
      { label: 'Usuários', icon: UserCog, href: '/usuarios', visible: isAdmin },
      { label: 'Configurações', icon: Settings, action: onSettings },
      { label: 'Meu plano', icon: CreditCard, href: '/plano' },
      { label: 'Plataforma', icon: Building2, href: '/plataforma', visible: isPlatformAdmin },
      { label: 'Minha conta', icon: LogOut, href: '/conta' },
    ] },
  ].map(group => ({ ...group, entries: group.entries.filter(entry => entry.visible !== false) }))
    .filter(group => group.entries.length > 0);

  const closeMenus = () => { setMobileOpen(false); setDesktopValue(''); };
  const renderEntry = (entry: Entry, desktop = false) => {
    const Icon = entry.icon;
    const content = <><Icon className="h-4 w-4 shrink-0 text-muted-foreground" /><span>{entry.label}</span></>;
    const classes = desktop
      ? 'flex h-auto w-full justify-start gap-3 rounded-xl bg-transparent px-3 py-2.5 text-sm font-medium text-white/80 hover:bg-transparent hover:text-white focus-visible:bg-white/10'
      : 'flex w-full justify-start gap-3 rounded-md px-3 py-3 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent';
    if (entry.href) {
      const link = <Link to={entry.href} onClick={closeMenus} className={classes}>{content}</Link>;
      return <div key={entry.label} role={desktop ? 'menuitem' : undefined}>{link}</div>;
    }
    return <Button key={entry.label} variant="ghost" className={classes} onClick={() => { closeMenus(); entry.action?.(); }}>{content}</Button>;
  };

  return (
    <nav aria-label="Setores da loja" className="border-t border-border">
      <div className="mx-auto max-w-[1800px] px-3 sm:px-4 lg:px-8">
        <div className="hidden md:flex justify-center py-2" onMouseLeave={() => setDesktopValue('')} onKeyDown={e => { if (e.key === 'Escape') setDesktopValue(''); }}>
          <div role="menubar" aria-label="Menu de setores" className="relative flex items-center gap-1 rounded-full border border-white/10 bg-black/60 p-1.5 shadow-lg backdrop-blur-xl">
            {groups.map(group => {
              const open = desktopValue === group.label;
              return <div key={group.label} className="relative" onMouseEnter={() => setDesktopValue(group.label)}>
                <button type="button" aria-haspopup="true" aria-expanded={open} onClick={() => setDesktopValue(open ? '' : group.label)} onFocus={() => setDesktopValue(group.label)}
                  className={`relative z-10 flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${open ? 'text-white' : 'text-white/60 hover:text-white'}`}>
                  {open && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-white/10 ring-1 ring-white/10" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                  <group.icon className="h-4 w-4 text-primary" />{group.label}
                </button>
                <AnimatePresence>
                  {open && <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.15 }}
                    className="absolute left-0 top-full z-50 pt-2">
                    <div role="menu" className="w-72 rounded-2xl border border-white/10 bg-neutral-900/95 p-2 shadow-2xl backdrop-blur-xl" onMouseLeave={() => setHoverEntry('')}>
                      {group.entries.map(entry => <div key={entry.label} className="relative" onMouseEnter={() => setHoverEntry(entry.label)}>
                        {hoverEntry === entry.label && <motion.span layoutId={`entry-${group.label}`} className="absolute inset-0 rounded-xl bg-white/[0.07]" transition={{ type: 'spring', stiffness: 500, damping: 35 }} />}
                        <div className="relative">{renderEntry(entry, true)}</div>
                      </div>)}
                    </div>
                  </motion.div>}
                </AnimatePresence>
              </div>;
            })}
          </div>
        </div>
        <div className="md:hidden">
          <div className="flex justify-center py-2">
            <Button variant="ghost" className="h-10 gap-2 rounded-full border border-white/10 bg-black/60 px-5 text-white shadow-lg backdrop-blur-xl hover:bg-black/70 hover:text-white" aria-expanded={mobileOpen} aria-controls="mobile-sector-menu" onClick={() => setMobileOpen(open => !open)}>
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}Setores
            </Button>
          </div>
          {mobileOpen && <div id="mobile-sector-menu" className="mb-2 max-h-[65dvh] overflow-y-auto rounded-2xl border border-white/10 bg-neutral-900/95 px-3 shadow-2xl">
            <Accordion type="single" collapsible>
              {groups.map(group => <AccordionItem key={group.label} value={group.label}>
                <AccordionTrigger className="py-3 text-sm hover:no-underline"><span className="flex items-center gap-2"><group.icon className="h-4 w-4 text-primary" />{group.label}</span></AccordionTrigger>
                <AccordionContent className="pb-2">{group.entries.map(entry => renderEntry(entry))}</AccordionContent>
              </AccordionItem>)}
            </Accordion>
          </div>}
        </div>
      </div>
    </nav>
  );
}