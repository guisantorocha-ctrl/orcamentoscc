import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Building2, ClipboardList, CreditCard, DollarSign, FileSpreadsheet, LogOut, Menu, MessageCircle, Package, PackageCheck, Plus, Settings, Tag, Target, Truck, UserCog, Users, X, type LucideIcon } from 'lucide-react';
import { useUserRole } from '@/hooks/useUserRole';
import { useOrganization } from '@/hooks/useOrganization';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger } from '@/components/ui/navigation-menu';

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
    const classes = 'flex w-full justify-start gap-3 rounded-md px-3 py-3 text-sm font-medium text-foreground hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent';
    if (entry.href) {
      const link = <Link to={entry.href} onClick={closeMenus} className={classes}>{content}</Link>;
      return desktop ? <NavigationMenuLink key={entry.label} asChild>{link}</NavigationMenuLink> : <div key={entry.label}>{link}</div>;
    }
    return <Button key={entry.label} variant="ghost" className={classes} onClick={() => { closeMenus(); entry.action?.(); }}>{content}</Button>;
  };

  return (
    <nav aria-label="Setores da loja" className="border-t border-border">
      <div className="mx-auto max-w-[1800px] px-3 sm:px-4 lg:px-8">
        <NavigationMenu aria-label="Menu de setores" value={desktopValue} onValueChange={setDesktopValue} className="hidden md:flex py-1" delayDuration={150}>
          <NavigationMenuList>
            {groups.map(group => <NavigationMenuItem key={group.label} value={group.label}>
              <NavigationMenuTrigger className="gap-2 bg-transparent px-3 font-semibold"><group.icon className="h-4 w-4 text-primary" />{group.label}</NavigationMenuTrigger>
              <NavigationMenuContent><div className="w-72 p-2">{group.entries.map(entry => renderEntry(entry, true))}</div></NavigationMenuContent>
            </NavigationMenuItem>)}
          </NavigationMenuList>
        </NavigationMenu>
        <div className="md:hidden">
          <Button variant="ghost" className="my-1 w-full justify-between" aria-expanded={mobileOpen} aria-controls="mobile-sector-menu" onClick={() => setMobileOpen(open => !open)}>
            <span className="flex items-center gap-2"><Menu className="h-4 w-4" />Setores</span>
            {mobileOpen ? <X className="h-4 w-4" /> : <span className="text-xs text-muted-foreground">Menu</span>}
          </Button>
          {mobileOpen && <div id="mobile-sector-menu" className="max-h-[65dvh] overflow-y-auto pb-2">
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