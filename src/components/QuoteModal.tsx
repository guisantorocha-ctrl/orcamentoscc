import { useState, useMemo, useEffect } from "react";
import { QuoteItem, PRICE_PERIODS, Client, StoreSettings, DEFAULT_QUOTE_TEMPLATE, DEFAULT_SALE_QUOTE_TEMPLATE, saleBillingPhrase } from "@/types/equipment";
import { formatCurrency } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ClipboardList,
  MessageCircle,
  Copy,
  Check,
  Trash2,
  Tag,
  Search,
  Phone,
  Building2,
  ChevronDown,
  UserPlus,
  Package,
  ImageDown,
  Share2,
  FileText,
  Save,
} from "lucide-react";
import { useQuotes } from "@/hooks/useQuotes";
import { useReservedMap } from "@/hooks/useStock";
import { useToast } from "@/hooks/use-toast";
import { QuotePDFModal } from "@/components/QuotePDFModal";

interface QuoteModalProps {
  open: boolean;
  items: QuoteItem[];
  settings: StoreSettings;
  clients: Client[];
  onClose: () => void;
  onRemoveItem: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<Pick<QuoteItem, "period" | "qty">>) => void;
  onClear: () => void;
  onAddClient: (data: import("@/hooks/useClients").ClientInput) => Promise<Client | null> | Client;
}

function formatPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length === 13) return `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  return phone;
}

function itemUnitPrice(item: QuoteItem): number {
  return item.equipment.itemType === "sale"
    ? item.equipment.salePrice ?? 0
    : item.equipment.prices[item.period];
}

function buildQuoteMessage(items: QuoteItem[], settings: StoreSettings, discount: number): string {
  const rentalItems = items.filter((i) => i.equipment.itemType !== "sale");
  const saleItems = items.filter((i) => i.equipment.itemType === "sale");
  const allSale = rentalItems.length === 0 && saleItems.length > 0;
  const template = allSale
    ? (settings.saleQuoteTemplate || DEFAULT_SALE_QUOTE_TEMPLATE)
    : (settings.quoteTemplate || DEFAULT_QUOTE_TEMPLATE);
  // Itens de venda só recebem desconto se a opção estiver ativada nas configurações
  const itemDiscount = (item: QuoteItem) =>
    item.equipment.itemType === "sale" && !settings.applyDiscountToSale ? 0 : discount;
  const dItem = (item: QuoteItem, price: number) => price * (1 - itemDiscount(item) / 100);



  const renderRental = (item: QuoteItem) => {
    const period = PRICE_PERIODS.find((p) => p.key === item.period)!;
    const subtotal = dItem(item, item.equipment.prices[item.period]) * item.qty;
    return `*${item.equipment.name}*\n ${period.label} × ${item.qty} = *${formatCurrency(subtotal, settings.currency)}*`;
  };

  const renderSale = (item: QuoteItem) => {
    const subtotal = dItem(item, item.equipment.salePrice ?? 0) * item.qty;
    return `*${item.equipment.name}*\n Venda (${saleBillingPhrase(item.equipment.unit)}) × ${item.qty} = *${formatCurrency(subtotal, settings.currency)}*`;
  };

  const sections: string[] = [];
  if (rentalItems.length > 0) {
    sections.push(`💰 *LOCAÇÃO*\n\n${rentalItems.map(renderRental).join("\n\n")}`);
  }
  if (saleItems.length > 0) {
    sections.push(`🏷️ *VENDA*\n\n${saleItems.map(renderSale).join("\n\n")}`);
  }
  const itensBlock = sections.join("\n\n━━━━━━━━━━━━━━\n\n");

  const total = items.reduce((sum, item) => sum + dItem(item, itemUnitPrice(item)) * item.qty, 0);

  const anyDiscounted = items.some((item) => itemDiscount(item) > 0);
  const descontoLine = anyDiscounted ? `🏷️ *${discount}% de desconto aplicado${settings.applyDiscountToSale ? " em todos os itens" : " nos itens de locação"}*` : "";

  return template
    .replace("{loja}", settings.storeName || "")
    .replace("{itens}", itensBlock)
    .replace("{desconto}", descontoLine)
    .replace("{total}", formatCurrency(total, settings.currency));
}

// Convert base64 to File for Web Share API
function base64ToFile(base64: string, filename: string): File | null {
  try {
    const [header, data] = base64.split(",");
    const mimeMatch = header.match(/:(.*?);/);
    if (!mimeMatch || !data) return null;
    const mime = mimeMatch[1];
    const extension = mime.split("/")[1] || "jpg";
    const finalFilename = filename.includes(".") ? filename : `${filename}.${extension}`;
    const byteStr = atob(data);
    const arr = new Uint8Array(byteStr.length);
    for (let i = 0; i < byteStr.length; i++) arr[i] = byteStr.charCodeAt(i);
    return new File([arr], finalFilename, { type: mime });
  } catch {
    return null;
  }
}

export function QuoteModal({
  open,
  items,
  settings,
  clients,
  onClose,
  onRemoveItem,
  onUpdateItem,
  onClear,
  onAddClient,
}: QuoteModalProps) {
  const { toast } = useToast();
  const [discount, setDiscount] = useState(settings.globalDiscount ?? 0);
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [manualPhone, setManualPhone] = useState(settings.whatsappNumber || "");
  const [useManual, setUseManual] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showAddClient, setShowAddClient] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [showPDFModal, setShowPDFModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const { saveQuote } = useQuotes();

  const rentalEquipmentIds = useMemo(
    () => Array.from(new Set(items.filter(i => i.equipment.itemType !== 'sale').map(i => i.equipment.id))),
    [items]
  );
  const { reservedMap } = useReservedMap(rentalEquipmentIds, startDate || null, endDate || null);

  const handleSave = async () => {
    if (items.length === 0) return;
    setSaving(true);
    const rec = await saveQuote({
      client: selectedClient,
      items,
      discountPercent: discount,
      applyDiscountToSale: settings.applyDiscountToSale ?? false,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
    setSaving(false);
    if (rec) {
      toast({ title: "Orçamento salvo!", description: `Número ${rec.number}` });
    } else {
      toast({ title: "Erro ao salvar orçamento", variant: "destructive" });
    }
  };

  // Sync discount with global settings when modal opens
  useEffect(() => {
    if (open) setDiscount(settings.globalDiscount ?? 0);
  }, [open, settings.globalDiscount]);

  // Itens de venda só recebem desconto se a opção estiver ativada nas configurações
  const discountForItem = (item: QuoteItem) =>
    item.equipment.itemType === "sale" && !settings.applyDiscountToSale ? 0 : discount;
  const d = (price: number) => price * (1 - discount / 100);
  const dItem = (item: QuoteItem, price: number) => price * (1 - discountForItem(item) / 100);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + dItem(item, itemUnitPrice(item)) * item.qty, 0),
    [items, discount, settings.applyDiscountToSale],
  );

  const message = useMemo(() => buildQuoteMessage(items, settings, discount), [items, settings, discount]);

  const filteredClients = useMemo(
    () =>
      clients.filter(
        (c) =>
          !search ||
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.phone.includes(search) ||
          (c.company ?? "").toLowerCase().includes(search.toLowerCase()),
      ),
    [clients, search],
  );

  const activePhone = useManual ? manualPhone.replace(/\D/g, "") : (selectedClient?.phone ?? "");

  const encodedMsg = encodeURIComponent(message);
  const waUrl = activePhone ? `https://wa.me/${activePhone}?text=${encodedMsg}` : `https://wa.me/?text=${encodedMsg}`;

  // Items that have images (base64 only — URL images can be linked)
  const itemsWithImages = items.filter((i) => i.equipment.image?.startsWith("data:"));
  const hasImages = itemsWithImages.length > 0;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "Orçamento copiado!", description: "Cole no WhatsApp ou onde precisar." });
    } catch {
      toast({ title: "Erro ao copiar", variant: "destructive" });
    }
  };

  const handleShareWithImages = async () => {
    const files: File[] = [];
    for (const item of itemsWithImages) {
      const img = item.equipment.image!;
      const file = base64ToFile(img, `${item.equipment.name.replace(/\s+/g, "_")}`);
      if (file) files.push(file);
    }
    if (files.length === 0) {
      toast({ title: "Nenhuma imagem disponível", variant: "destructive" });
      return;
    }
    const shareData = { files, text: message };
    if (!navigator.canShare || !navigator.canShare(shareData)) {
      toast({
        title: "Compartilhamento não suportado",
        description: 'Use "Baixar imagens" e anexe manualmente no WhatsApp.',
        variant: "destructive",
      });
      return;
    }
    try {
      await navigator.share(shareData);
    } catch (e: unknown) {
      if (e instanceof Error && e.name !== "AbortError") {
        toast({ title: "Erro ao compartilhar", variant: "destructive" });
      }
    }
  };

  const handleDownloadImages = () => {
    let count = 0;
    for (const item of itemsWithImages) {
      const img = item.equipment.image!;
      const a = document.createElement("a");
      a.href = img;
      const mime = img.split(";")[0].split(":")[1] || "image/jpeg";
      const ext = mime.split("/")[1] || "jpg";
      a.download = `${item.equipment.name.replace(/\s+/g, "_")}.${ext}`;
      a.click();
      count++;
    }
    if (count > 0) {
      toast({ title: `${count} imagem(ns) salva(s)!`, description: "Anexe manualmente no WhatsApp." });
    }
  };

  const handleQuickAdd = async () => {
    if (!newName.trim() || !newPhone.trim()) {
      toast({ title: "Preencha nome e telefone", variant: "destructive" });
      return;
    }
    const c = await onAddClient({
      name: newName.trim(),
      phone: newPhone.replace(/\D/g, ""),
      company: newCompany.trim() || undefined,
    });
    if (c) setSelectedClient(c);
    setUseManual(false);
    setShowAddClient(false);
    setNewName("");
    setNewPhone("");
    setNewCompany("");
    toast({ title: "Cliente adicionado e selecionado!" });
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-primary" />
            Montar Orçamento
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Items list */}
          {items.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <Package className="w-10 h-10 mx-auto opacity-20 mb-2" />
              <p className="text-sm">
                Nenhum equipamento adicionado.
                <br />
                Use o botão "+ Orçamento" nos cards.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item) => {
                const isSale = item.equipment.itemType === "sale";
                const unitPrice = itemUnitPrice(item);
                const subtotal = dItem(item, unitPrice) * item.qty;
                const stock = item.equipment.stockQuantity ?? 1;
                const reserved = reservedMap[item.equipment.id] ?? 0;
                const available = Math.max(0, stock - reserved);
                const overbook = !isSale && item.qty > available;
                return (
                  <div key={item.id} className="bg-secondary border border-border rounded-lg p-3">
                    <div className="flex items-start gap-3">
                      {/* Thumbnail */}
                      <div className="w-10 h-10 rounded-md bg-background flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {item.equipment.image ? (
                          <img src={item.equipment.image} alt="" className="w-full h-full object-cover rounded-md" />
                        ) : (
                          <Package className="w-5 h-5 text-muted-foreground opacity-40" />
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm leading-tight truncate">{item.equipment.name}</p>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              isSale ? "bg-emerald-500/20 text-emerald-400" : "bg-primary/20 text-primary"
                            }`}
                          >
                            {isSale ? "VENDA" : "LOCAÇÃO"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          {isSale ? (
                            <span className="h-7 inline-flex items-center px-2 text-xs bg-background border border-border rounded font-mono">
                              {formatCurrency(item.equipment.salePrice ?? 0, settings.currency)}
                            </span>
                          ) : (
                            <Select
                              value={item.period}
                              onValueChange={(v) => onUpdateItem(item.id, { period: v as QuoteItem["period"] })}
                            >
                              <SelectTrigger className="h-7 text-xs bg-background border-border w-28 px-2">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-popover border-border">
                                {PRICE_PERIODS.map((p) => (
                                  <SelectItem key={p.key} value={p.key} className="text-xs">
                                    {p.label} ({formatCurrency(item.equipment.prices[p.key], settings.currency)})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}

                          {/* Qty */}
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => onUpdateItem(item.id, { qty: Math.max(1, item.qty - 1) })}
                              className="w-6 h-6 rounded bg-background border border-border text-muted-foreground hover:text-foreground flex items-center justify-center text-sm font-bold"
                            >
                              −
                            </button>
                            <span className="text-sm font-mono font-semibold w-6 text-center">{item.qty}</span>
                            <button
                              onClick={() => onUpdateItem(item.id, { qty: item.qty + 1 })}
                              className="w-6 h-6 rounded bg-background border border-border text-muted-foreground hover:text-foreground flex items-center justify-center text-sm font-bold"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Subtotal + remove */}
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        {discountForItem(item) > 0 && (
                          <span className="text-[10px] line-through text-muted-foreground">
                            {formatCurrency(unitPrice * item.qty, settings.currency)}
                          </span>
                        )}
                        <span className="text-sm font-bold text-foreground">
                          {formatCurrency(subtotal, settings.currency)}
                        </span>
                        <button
                          onClick={() => onRemoveItem(item.id)}
                          className="text-destructive hover:text-destructive/70 transition-colors mt-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {!isSale && (
                      <div className="mt-2 flex items-center justify-between text-[10px] gap-2">
                        <span className="text-muted-foreground">
                          Estoque: <span className="font-mono font-bold text-foreground">{stock}</span>
                          {" · "}Reservado: <span className="font-mono">{reserved}</span>
                          {" · "}Disponível: <span className={`font-mono font-bold ${available > 0 ? 'text-emerald-400' : 'text-destructive'}`}>{available}</span>
                        </span>
                        {overbook && (
                          <span className="px-1.5 py-0.5 rounded bg-destructive/20 text-destructive font-bold uppercase tracking-wider">
                            ⚠ Acima do disponível
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Período da locação (para checar disponibilidade) */}
              <div className="bg-secondary border border-border rounded-lg p-3 space-y-2">
                <Label className="text-xs font-semibold">Período (opcional, para checar disponibilidade)</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-background border-border h-8 text-sm" />
                  <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="bg-background border-border h-8 text-sm" />
                </div>
              </div>

              {/* Discount + total bar */}
              <div className="bg-secondary border border-border rounded-lg p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <Tag className="w-3.5 h-3.5 text-primary" />
                  <Label className="text-xs font-semibold">Desconto (opcional)</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={discount === 0 ? "" : discount}
                    onChange={(e) => setDiscount(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                    placeholder="0"
                    className="bg-background border-border h-8 text-sm w-20 text-center font-mono"
                  />
                  <span className="text-sm font-semibold text-muted-foreground">%</span>
                  {discount > 0 && (
                    <span className="text-xs text-primary font-semibold ml-1">
                      {discount}% aplicado{settings.applyDiscountToSale ? "" : " (somente locação)"}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-border/50">
                  <span className="text-sm font-semibold text-muted-foreground">TOTAL</span>
                  <span
                    className="text-lg font-extrabold text-foreground"
                    style={{ fontFamily: "Barlow Condensed, sans-serif" }}
                  >
                    {formatCurrency(total, settings.currency)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Client selector + actions (only show when there are items) */}
          {items.length > 0 && (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-muted-foreground text-xs">Selecionar cliente</Label>
                  <button
                    className="text-xs text-primary flex items-center gap-1 hover:underline"
                    onClick={() => {
                      setShowAddClient((v) => !v);
                      setUseManual(false);
                    }}
                  >
                    <UserPlus className="w-3 h-3" />
                    Novo cliente
                  </button>
                </div>

                {showAddClient && (
                  <div className="bg-secondary border border-border rounded-lg p-3 space-y-2 mb-2">
                    <p className="text-xs font-semibold text-muted-foreground">Adicionar rápido</p>
                    <Input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Nome *"
                      className="bg-background border-border h-8 text-sm"
                    />
                    <Input
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="Telefone * (5511999999999)"
                      className="bg-background border-border h-8 text-sm font-mono"
                    />
                    <Input
                      value={newCompany}
                      onChange={(e) => setNewCompany(e.target.value)}
                      placeholder="Empresa / obra (opcional)"
                      className="bg-background border-border h-8 text-sm"
                    />
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" className="flex-1" onClick={() => setShowAddClient(false)}>
                        Cancelar
                      </Button>
                      <Button size="sm" className="flex-1 bg-primary text-primary-foreground" onClick={handleQuickAdd}>
                        Salvar e selecionar
                      </Button>
                    </div>
                  </div>
                )}

                {selectedClient && !useManual && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-primary/10 border border-primary/30 mb-2">
                    <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-primary">{selectedClient.name[0].toUpperCase()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm leading-none">{selectedClient.name}</p>
                      <p className="text-xs text-muted-foreground font-mono mt-0.5">
                        {formatPhone(selectedClient.phone)}
                      </p>
                    </div>
                    <button
                      className="text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setSelectedClient(null)}
                    >
                      Trocar
                    </button>
                  </div>
                )}

                {(!selectedClient || useManual) && !showAddClient && clients.length > 0 && (
                  <div className="border border-border rounded-lg overflow-hidden">
                    <div className="relative border-b border-border">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar cliente..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-secondary outline-none placeholder:text-muted-foreground"
                      />
                    </div>
                    <div className="max-h-36 overflow-y-auto">
                      {filteredClients.length === 0 ? (
                        <p className="text-xs text-muted-foreground text-center py-4">Nenhum resultado</p>
                      ) : (
                        filteredClients.map((c) => (
                          <button
                            key={c.id}
                            onClick={() => {
                              setSelectedClient(c);
                              setUseManual(false);
                              setSearch("");
                            }}
                            className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-secondary/80 transition-colors text-left border-b border-border/40 last:border-0"
                          >
                            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <span className="text-xs font-bold text-primary">{c.name[0].toUpperCase()}</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm leading-tight truncate">{c.name}</p>
                              <div className="flex items-center gap-1">
                                <Phone className="w-3 h-3 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground font-mono">{formatPhone(c.phone)}</span>
                                {c.company && (
                                  <>
                                    <Building2 className="w-3 h-3 text-muted-foreground ml-1" />
                                    <span className="text-xs text-muted-foreground truncate">{c.company}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {clients.length === 0 && !showAddClient && (
                  <p className="text-xs text-muted-foreground text-center py-2">
                    Nenhum cliente na agenda. Adicione acima ou use número manual.
                  </p>
                )}
              </div>

              {/* Manual phone */}
              <div>
                <button
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mb-2"
                  onClick={() => {
                    setUseManual((v) => !v);
                    setSelectedClient(null);
                  }}
                >
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${useManual ? "rotate-180" : ""}`} />
                  {useManual ? "Ocultar" : "Ou digitar número manualmente"}
                </button>
                {useManual && (
                  <div>
                    <Input
                      value={manualPhone}
                      onChange={(e) => setManualPhone(e.target.value)}
                      placeholder="Ex: 5511999999999"
                      className="bg-secondary border-border font-mono"
                    />
                    <p className="text-xs text-muted-foreground mt-1">Com código do país. Ex: 55 + DDD + número</p>
                  </div>
                )}
              </div>

              {/* Message preview */}
              <div>
                <Label className="text-muted-foreground text-xs mb-1.5 block">Prévia da mensagem</Label>
                <div className="bg-[#0b1014] rounded-lg p-3 text-xs font-mono text-[#e9e9e9] whitespace-pre-wrap leading-relaxed border border-[#25D366]/20 max-h-40 overflow-y-auto">
                  {message}
                </div>
              </div>

              {/* Image sharing section */}
              {hasImages && (
                <div className="bg-secondary border border-border rounded-lg p-3 space-y-2">
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-primary" />
                    Enviar imagens dos equipamentos
                    <span className="ml-auto text-muted-foreground font-normal">
                      {itemsWithImages.length} imagem(ns)
                    </span>
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1.5 text-xs border-border"
                      onClick={handleShareWithImages}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Compartilhar com imagens
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-1.5 text-xs border-border"
                      onClick={handleDownloadImages}
                    >
                      <ImageDown className="w-3.5 h-3.5" />
                      Baixar imagens
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    💡 "Compartilhar" abre o menu do sistema (recomendado no celular). "Baixar" salva para anexar
                    manualmente.
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 flex-wrap">
                <Button
                  variant="secondary"
                  size="sm"
                  className="gap-1.5 text-destructive hover:text-destructive border-destructive/30"
                  onClick={onClear}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Limpar
                </Button>
                <Button variant="secondary" size="sm" className="gap-1.5" onClick={handleCopy}>
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copiado!" : "Copiar"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                  onClick={() => setShowPDFModal(true)}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Gerar PDF
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                  onClick={handleSave}
                  disabled={saving}
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? "Salvando..." : "Salvar"}
                </Button>
                <Button
                  className="flex-1 btn-whatsapp gap-2 font-semibold"
                  onClick={() => window.open(waUrl, "_blank", "noopener,noreferrer")}
                >
                  <MessageCircle className="w-4 h-4" />
                  {selectedClient && !useManual ? `Enviar p/ ${selectedClient.name.split(" ")[0]}` : "WhatsApp"}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>

    <QuotePDFModal
      open={showPDFModal}
      items={items}
      settings={settings}
      discount={discount}
      selectedClient={selectedClient}
      onClose={() => setShowPDFModal(false)}
    />
    </>
  );
}
