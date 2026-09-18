import { useState, useMemo, useEffect } from "react";
import { Equipment, PRICE_PERIODS, Client, DEFAULT_MESSAGE_TEMPLATE, DEFAULT_SALE_MESSAGE_TEMPLATE, saleBillingPhrase } from "@/types/equipment";
import { StoreSettings } from "@/types/equipment";
import { formatCurrency } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MessageCircle,
  Copy,
  Check,
  Package,
  Search,
  Phone,
  Building2,
  ChevronDown,
  UserPlus,
  Tag,
  ImageDown,
  ClipboardCopy,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface WhatsAppModalProps {
  open: boolean;
  equipment: Equipment | null;
  settings: StoreSettings;
  clients: Client[];
  onClose: () => void;
  onAddClient: (data: import("@/hooks/useClients").ClientInput) => Promise<Client | null> | Client;
}

function buildMessage(equipment: Equipment, settings: StoreSettings, discount: number): string {
  const isSale = equipment.itemType === "sale";
  const template = isSale
    ? (settings.saleMessageTemplate || DEFAULT_SALE_MESSAGE_TEMPLATE)
    : (settings.messageTemplate || DEFAULT_MESSAGE_TEMPLATE);

  // Itens de venda só recebem desconto se a opção estiver ativada nas configurações
  if (isSale && !settings.applyDiscountToSale) discount = 0;

  const finalPrice = (price: number) => price * (1 - discount / 100);

  const precosBlock = isSale
    ? ` *Valor de venda: ${formatCurrency(finalPrice(equipment.salePrice ?? 0), settings.currency)}*\n _(${saleBillingPhrase(equipment.unit)})_`
    : PRICE_PERIODS.map((p) => {
        const price = finalPrice(equipment.prices[p.key]);
        return ` *${p.label}: ${formatCurrency(price, settings.currency)}*`;
      }).join("\n");

  const desc = equipment.description ? equipment.description.trim() : "";

  const descontoLine = discount > 0 ? `🏷️ *${discount}% de desconto aplicado*` : "";

  return template
    .replace("{nome}", equipment.name)
    .replace("{descricao}", desc)
    .replace("{precos}", precosBlock)
    .replace("{desconto}", descontoLine)
    .replace("{disponivel}", equipment.available ? "Disponível" : "Sob consulta")
    .replace("{loja}", settings.storeName || "")
    .replace("{unidade}", equipment.unit);
}

function formatPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length === 13) return `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  return phone;
}

export function WhatsAppModal({ open, equipment, settings, clients, onClose, onAddClient }: WhatsAppModalProps) {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [manualPhone, setManualPhone] = useState(settings.whatsappNumber || "5541");
  const [useManual, setUseManual] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [showAddClient, setShowAddClient] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [discount, setDiscount] = useState(settings.globalDiscount ?? 0);

  // Reset discount to global setting every time the modal opens
  useEffect(() => {
    if (open) setDiscount(settings.globalDiscount ?? 0);
  }, [open, settings.globalDiscount]);

  const saleDiscountBlocked = !!equipment && equipment.itemType === "sale" && !settings.applyDiscountToSale;
  const effectiveDiscount = saleDiscountBlocked ? 0 : discount;

  const message = useMemo(
    () => (equipment ? buildMessage(equipment, settings, discount) : ""),
    [equipment, settings, discount],
  );
  const encodedMsg = encodeURIComponent(message);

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

  if (!equipment) return null;

  const activePhone = useManual ? manualPhone.replace(/\D/g, "") : (selectedClient?.phone ?? "");

  const waUrl = activePhone ? `https://wa.me/${activePhone}?text=${encodedMsg}` : `https://wa.me/?text=${encodedMsg}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast({ title: "Mensagem copiada!", description: "Cole no WhatsApp ou onde precisar." });
    } catch {
      toast({ title: "Erro ao copiar", variant: "destructive" });
    }
  };

  // Copy all info: prices for all periods + description + image URL
  const handleCopyAll = async () => {
    if (!equipment) return;
    const d = (p: number) => p * (1 - effectiveDiscount / 100);
    const isSale = equipment.itemType === "sale";
    const lines: string[] = [];
    lines.push(` *${equipment.name}*`);
    lines.push(` ${equipment.description}`);
    lines.push("");
    if (isSale) {
      const original = equipment.salePrice ?? 0;
      const final = d(original);
      const billing = ` (${saleBillingPhrase(equipment.unit)})`;
      lines.push("🏷️ *VENDA*");
      if (effectiveDiscount > 0) {
        lines.push(`  Valor: ~${formatCurrency(original, settings.currency)}~ *${formatCurrency(final, settings.currency)}*${billing}`);
      } else {
        lines.push(`  Valor: *${formatCurrency(original, settings.currency)}*${billing}`);
      }
    } else {
      lines.push("💰 *Valores de Locação:*");
      PRICE_PERIODS.forEach((p) => {
        const original = equipment.prices[p.key];
        const final = d(original);
        if (effectiveDiscount > 0) {
          lines.push(
            `  ${p.label}: ~${formatCurrency(original, settings.currency)}~ *${formatCurrency(final, settings.currency)}/${equipment.unit}*`,
          );
        } else {
          lines.push(`  ${p.label}: *${formatCurrency(original, settings.currency)}/${equipment.unit}*`);
        }
      });
    }
    if (equipment.image && !equipment.image.startsWith("data:")) {
      lines.push("");
      lines.push(` ${equipment.image}`);
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
      toast({ title: "Informações copiadas!", description: "Nome, descrição, preços e imagem (se URL) copiados." });
    } catch {
      toast({ title: "Erro ao copiar", variant: "destructive" });
    }
  };

  // Convert base64 image to File for Web Share API
  const base64ToFile = (base64: string, filename: string): File | null => {
    try {
      const [header, data] = base64.split(",");
      const mimeMatch = header.match(/:(.*?);/);
      if (!mimeMatch || !data) return null;
      const mime = mimeMatch[1];
      const byteStr = atob(data);
      const arr = new Uint8Array(byteStr.length);
      for (let i = 0; i < byteStr.length; i++) arr[i] = byteStr.charCodeAt(i);
      return new File([arr], filename, { type: mime });
    } catch {
      return null;
    }
  };

  const canShareWithFile = !!navigator.canShare && equipment?.image?.startsWith("data:");

  const handleShareWithImage = async () => {
    if (!equipment?.image) return;
    const file = base64ToFile(equipment.image, `${equipment.name.replace(/\s+/g, "_")}.jpg`);
    if (!file) {
      toast({ title: "Erro ao processar imagem", variant: "destructive" });
      return;
    }
    const shareData = { files: [file], text: message };
    if (!navigator.canShare(shareData)) {
      toast({
        title: "Compartilhamento não suportado",
        description: "Use o botão de copiar ou abrir WhatsApp.",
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

  const handleDownloadImage = () => {
    if (!equipment?.image) return;
    const a = document.createElement("a");
    a.href = equipment.image;
    a.download = `${equipment.name.replace(/\s+/g, "_")}.jpg`;
    a.click();
    toast({ title: "Imagem salva!", description: "Anexe manualmente no WhatsApp." });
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

  const discountedPrice = (price: number) => price * (1 - effectiveDiscount / 100);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md bg-card border-border max-h-[90vh] overflow-y-auto">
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
                {equipment.itemType === "sale" ? (
                  <span className="price-tag bg-emerald-500/20 text-emerald-400 text-[10px] px-1.5 py-0.5 rounded font-semibold">
                    VENDA:{" "}
                    {effectiveDiscount > 0 ? (
                      <>
                        <span className="line-through opacity-60">
                          {formatCurrency(equipment.salePrice ?? 0, settings.currency)}
                        </span>{" "}
                        {formatCurrency(discountedPrice(equipment.salePrice ?? 0), settings.currency)}
                      </>
                    ) : (
                      formatCurrency(equipment.salePrice ?? 0, settings.currency)
                    )}
                  </span>
                ) : (
                  PRICE_PERIODS.map((p) => (
                    <span key={p.key} className={`price-tag ${p.colorClass} text-[10px] px-1.5 py-0.5 rounded`}>
                      {effectiveDiscount > 0 ? (
                        <span>
                          <span className="line-through opacity-60">
                            {formatCurrency(equipment.prices[p.key], settings.currency)}
                          </span>{" "}
                          {formatCurrency(discountedPrice(equipment.prices[p.key]), settings.currency)}
                        </span>
                      ) : (
                        formatCurrency(equipment.prices[p.key], settings.currency)
                      )}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Copy all button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full gap-2 text-xs border-border"
            onClick={handleCopyAll}
          >
            {copiedAll ? <Check className="w-3.5 h-3.5 text-primary" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
            {copiedAll ? "Copiado!" : "Copiar nome, descrição e todos os preços"}
          </Button>

          {/* Discount field */}
          <div className="bg-secondary border border-border rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5 text-primary" />
                <Label className="text-xs font-semibold text-foreground">Desconto</Label>
              </div>
              {(settings.globalDiscount ?? 0) > 0 && (
                <span className="text-[10px] text-muted-foreground">Padrão global: {settings.globalDiscount}%</span>
              )}
            </div>
            {saleDiscountBlocked ? (
              <p className="text-[11px] text-muted-foreground bg-muted/40 border border-border/50 rounded-md px-2 py-1.5">
                Itens de venda não recebem desconto. Ative em Configurações → Desconto, se desejar.
              </p>
            ) : (
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={0}
                max={100}
                value={discount === 0 ? "" : discount}
                onChange={(e) => {
                  const v = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  setDiscount(v);
                }}
                placeholder="0"
                className="bg-background border-border h-8 text-sm w-20 text-center font-mono"
              />
              <span className="text-sm font-semibold text-muted-foreground">%</span>
              {effectiveDiscount > 0 && (
                <span className="text-xs text-primary font-semibold ml-1">{effectiveDiscount}% de desconto aplicado</span>
              )}
            </div>
            )}
            {effectiveDiscount > 0 && (
              <div className="space-y-1 pt-1 border-t border-border/50">
                {equipment.itemType === "sale" ? (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Venda:</span>
                    <span className="flex items-center gap-1.5">
                      <span className="line-through text-muted-foreground">
                        {formatCurrency(equipment.salePrice ?? 0, settings.currency)}
                      </span>
                      <span className="text-foreground font-semibold">
                        → {formatCurrency(discountedPrice(equipment.salePrice ?? 0), settings.currency)}
                      </span>
                    </span>
                  </div>
                ) : (
                  PRICE_PERIODS.map((p) => (
                    <div key={p.key} className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{p.label}:</span>
                      <span className="flex items-center gap-1.5">
                        <span className="line-through text-muted-foreground">
                          {formatCurrency(equipment.prices[p.key], settings.currency)}
                        </span>
                        <span className="text-foreground font-semibold">
                          → {formatCurrency(discountedPrice(equipment.prices[p.key]), settings.currency)}
                        </span>
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Client selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-muted-foreground text-xs">Selecionar cliente da agenda</Label>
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
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">{formatPhone(selectedClient.phone)}</p>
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
                <div className="max-h-40 overflow-y-auto">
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

          {/* Manual fallback */}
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
            <div className="bg-[#0b1014] rounded-lg p-3 text-sm font-mono text-[#e9e9e9] whitespace-pre-wrap leading-relaxed border border-[#25D366]/20 max-h-36 overflow-y-auto text-xs">
              {message}
            </div>
          </div>

          {/* Image sharing hint */}
          {equipment.image && (
            <div className="bg-secondary border border-border rounded-lg p-3 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <ImageDown className="w-3.5 h-3.5 text-primary" />
                Imagem do equipamento
              </p>
              {canShareWithFile ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full gap-2 text-xs"
                  onClick={handleShareWithImage}
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                  Compartilhar imagem + texto juntos
                </Button>
              ) : (
                <div className="space-y-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full gap-2 text-xs"
                    onClick={handleDownloadImage}
                  >
                    <ImageDown className="w-3.5 h-3.5" />
                    Baixar imagem para anexar no WhatsApp
                  </Button>
                  <p className="text-[10px] text-muted-foreground text-center">
                    Abra o WhatsApp → selecione o contato → envie a imagem + cole o texto
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1 gap-2" onClick={handleCopy}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copiado!" : "Copiar"}
            </Button>
            <Button
              className="flex-1 btn-whatsapp gap-2 font-semibold"
              onClick={() => window.open(waUrl, "_blank", "noopener,noreferrer")}
            >
              <MessageCircle className="w-4 h-4" />
              {selectedClient && !useManual ? `Enviar p/ ${selectedClient.name.split(" ")[0]}` : "Abrir WhatsApp"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
