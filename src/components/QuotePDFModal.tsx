import { useState, useCallback } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { QuoteItem, PRICE_PERIODS, Client, StoreSettings, QuotePDFData } from "@/types/equipment";
import { formatCurrency } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FileText, Download, MessageCircle, User, Building2, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface QuotePDFModalProps {
  open: boolean;
  items: QuoteItem[];
  settings: StoreSettings;
  discount: number;
  selectedClient: Client | null;
  onClose: () => void;
}

function formatDateBR(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function generateQuoteNumber(): string {
  const n = Math.floor(Math.random() * 9000) + 1000;
  return String(n);
}

function base64ToDataUrl(base64: string): string | null {
  if (base64.startsWith("data:")) return base64;
  return null;
}

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function QuotePDFModal({
  open,
  items,
  settings,
  discount,
  selectedClient,
  onClose,
}: QuotePDFModalProps) {
  const { toast } = useToast();

  const [form, setForm] = useState<QuotePDFData>({
    clientName: selectedClient?.name ?? "",
    clientAddress: "",
    clientPhone: selectedClient?.phone ?? "",
    clientEmail: "",
    clientContact: "",
    workName: selectedClient?.company ?? "",
    workContact: "",
    workPhone: "",
    workAddress: "",
    startDate: "",
    endDate: "",
    deliveryCost: 0,
    pickupCost: 0,
    movingPartsCost: 0,
    paymentMethod: "À VISTA",
    validityDays: 7,
    observations:
      "• Valores sujeitos a alteração sem aviso prévio.\n• Orçamento válido conforme prazo indicado.\n• Frete e montagem não inclusos, salvo indicação.\n• Equipamentos entregues mediante contrato assinado.",
  });

  // Sync client fields when selectedClient changes
  const set = (key: keyof QuotePDFData, value: string | number) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // Itens de venda só recebem desconto quando a opção está ativa nas configurações
  const discountForItem = (item: QuoteItem) =>
    item.equipment.itemType === "sale" && !settings.applyDiscountToSale ? 0 : discount;
  const d = (price: number, item?: QuoteItem) => price * (1 - (item ? discountForItem(item) : discount) / 100);

  const subtotalLocacao = items.reduce(
    (sum, item) => sum + d(item.equipment.prices[item.period], item) * item.qty,
    0
  );
  const totalGeral =
    subtotalLocacao +
    (form.deliveryCost || 0) +
    (form.pickupCost || 0) +
    (form.movingPartsCost || 0);

  const generatePDF = useCallback(async (): Promise<jsPDF> => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const margin = 14;
    const contentW = pageW - margin * 2;
    const quoteNum = generateQuoteNumber();
    const today = new Date().toLocaleDateString("pt-BR");
    const currency = settings.currency || "R$";

    // ── HEADER ────────────────────────────────────────────────────────────────
    // Orange accent bar
    doc.setFillColor(230, 112, 20);
    doc.rect(0, 0, pageW, 10, "F");

    // Logo (if exists)
    let logoAdded = false;
    if (settings.logoUrl) {
      try {
        let imgData: string | null = null;
        if (settings.logoUrl.startsWith("data:")) {
          imgData = settings.logoUrl;
        } else {
          imgData = await loadImageAsDataUrl(settings.logoUrl);
        }
        if (imgData) {
          doc.addImage(imgData, "JPEG", margin, 13, 28, 14);
          logoAdded = true;
        }
      } catch {
        // ignore
      }
    }

    const nameX = logoAdded ? margin + 32 : margin;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(230, 112, 20);
    doc.text(settings.storeName || "Locadora", nameX, 20);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    if (settings.whatsappNumber) {
      doc.text(`Tel: ${settings.whatsappNumber}`, nameX, 25);
    }

    // Quote number + date box (right side)
    const boxX = pageW - margin - 58;
    doc.setFillColor(245, 245, 245);
    doc.roundedRect(boxX, 13, 58, 16, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(40, 40, 40);
    doc.text(`ORÇAMENTO Nº ${quoteNum}`, boxX + 4, 20);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text(`Data: ${today}   Validade: ${form.validityDays} dias`, boxX + 4, 26);

    let y = 34;

    // ── SECTION HELPER ────────────────────────────────────────────────────────
    const sectionTitle = (title: string, yPos: number): number => {
      doc.setFillColor(230, 112, 20);
      doc.rect(margin, yPos, contentW, 6, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(title, margin + 3, yPos + 4.2);
      return yPos + 9;
    };

    const fieldRow = (label: string, value: string, xLeft: number, xRight: number, yPos: number): number => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(80, 80, 80);
      doc.text(label, xLeft, yPos);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(30, 30, 30);
      const maxW = xRight - xLeft - 2;
      const lines = doc.splitTextToSize(value || "—", maxW);
      doc.text(lines, xLeft, yPos + 4);
      return yPos + 4 + lines.length * 4;
    };

    // ── I - CLIENTE ───────────────────────────────────────────────────────────
    y = sectionTitle("I — CLIENTE", y);

    const halfW = contentW / 2 - 3;
    const col2X = margin + halfW + 6;

    const yBeforeClient = y;
    let yL = y + 2;
    let yR = y + 2;

    yL = fieldRow("Nome:", form.clientName, margin, col2X - 2, yL) + 2;
    yL = fieldRow("Endereço:", form.clientAddress, margin, col2X - 2, yL) + 2;

    yR = fieldRow("Telefone:", form.clientPhone, col2X, pageW - margin, yR) + 2;
    yR = fieldRow("E-mail:", form.clientEmail, col2X, pageW - margin, yR) + 2;
    yR = fieldRow("Solicitado por:", form.clientContact, col2X, pageW - margin, yR) + 2;

    y = Math.max(yL, yR) + 2;

    // ── II - OBRA ─────────────────────────────────────────────────────────────
    y = sectionTitle("II — OBRA / CONTRATO", y);

    yL = y + 2;
    yR = y + 2;

    yL = fieldRow("Nome da obra:", form.workName, margin, col2X - 2, yL) + 2;
    yL = fieldRow("Endereço:", form.workAddress, margin, col2X - 2, yL) + 2;

    const periodo =
      form.startDate || form.endDate
        ? `${formatDateBR(form.startDate)} até ${formatDateBR(form.endDate)}`
        : "—";
    yR = fieldRow("Contato:", form.workContact, col2X, pageW - margin, yR) + 2;
    yR = fieldRow("Telefone:", form.workPhone, col2X, pageW - margin, yR) + 2;
    yR = fieldRow("Período:", periodo, col2X, pageW - margin, yR) + 2;

    y = Math.max(yL, yR) + 2;

    // ── III - CONDIÇÕES COMERCIAIS ────────────────────────────────────────────
    y = sectionTitle("III — CONDIÇÕES COMERCIAIS", y);
    y += 1;

    // Equipment table
    const tableRows = items.map((item) => {
      const period = PRICE_PERIODS.find((p) => p.key === item.period)!;
      const unitPrice = item.equipment.prices[item.period];
      const discountedUnit = d(unitPrice, item);
      const subtotal = discountedUnit * item.qty;
      return [
        String(item.qty),
        item.equipment.name + (item.equipment.description ? `\n${item.equipment.description}` : ""),
        period.label,
        formatCurrency(discountedUnit, currency),
        formatCurrency(subtotal, currency),
      ];
    });

    autoTable(doc, {
      startY: y,
      head: [["Qtde", "Descrição", "Período", "Unit.", "Subtotal"]],
      body: tableRows,
      margin: { left: margin, right: margin },
      styles: { fontSize: 8, cellPadding: 2.5, textColor: [30, 30, 30] },
      headStyles: {
        fillColor: [50, 50, 60],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
      },
      columnStyles: {
        0: { halign: "center", cellWidth: 12 },
        1: { cellWidth: "auto" },
        2: { halign: "center", cellWidth: 22 },
        3: { halign: "right", cellWidth: 26 },
        4: { halign: "right", cellWidth: 28 },
      },
      alternateRowStyles: { fillColor: [250, 250, 250] },
    });

    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;

    // Totals block
    const totalsX = pageW - margin - 72;
    const totalsW = 72;
    const lineH = 6;

    const drawTotalLine = (
      label: string,
      value: string,
      yPos: number,
      bold = false,
      highlight = false
    ): number => {
      if (highlight) {
        doc.setFillColor(230, 112, 20);
        doc.rect(totalsX, yPos - 4, totalsW, lineH, "F");
        doc.setTextColor(255, 255, 255);
      } else {
        doc.setTextColor(bold ? 30 : 80, bold ? 30 : 80, bold ? 30 : 80);
      }
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(8);
      doc.text(label, totalsX + 2, yPos);
      doc.text(value, totalsX + totalsW - 2, yPos, { align: "right" });
      doc.setTextColor(30, 30, 30);
      return yPos + lineH;
    };

    // Separator line left of totals
    doc.setDrawColor(200, 200, 200);
    doc.line(totalsX, y - 2, totalsX + totalsW, y - 2);

    y = drawTotalLine("Subtotal Locação:", formatCurrency(subtotalLocacao, currency), y);
    if (form.deliveryCost > 0) {
      y = drawTotalLine("Deslocamento entrega:", formatCurrency(form.deliveryCost, currency), y);
    }
    if (form.pickupCost > 0) {
      y = drawTotalLine("Deslocamento retirada:", formatCurrency(form.pickupCost, currency), y);
    }
    if (form.movingPartsCost > 0) {
      y = drawTotalLine("Partes móveis:", formatCurrency(form.movingPartsCost, currency), y);
    }
    const anyDiscounted = items.some((item) => discountForItem(item) > 0);
    if (anyDiscounted) {
      const originalTotal = items.reduce(
        (sum, item) => sum + item.equipment.prices[item.period] * item.qty,
        0
      );
      const discountAmt = originalTotal - subtotalLocacao;
      y = drawTotalLine(`Desconto (${discount}%):`, `-${formatCurrency(discountAmt, currency)}`, y);
    }

    // Divider
    doc.setDrawColor(200, 200, 200);
    doc.line(totalsX, y - 2, totalsX + totalsW, y - 2);
    y += 1;

    y = drawTotalLine("TOTAL GERAL:", formatCurrency(totalGeral, currency), y, true, true);
    y += 2;

    // Payment method
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text(`Forma de pagamento: ${form.paymentMethod}`, margin, y);
    y += 8;

    // ── IV - OBSERVAÇÕES ──────────────────────────────────────────────────────
    if (form.observations.trim()) {
      y = sectionTitle("IV — OBSERVAÇÕES", y);
      y += 2;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(50, 50, 50);
      const obsLines = doc.splitTextToSize(form.observations, contentW);
      doc.text(obsLines, margin, y);
      y += obsLines.length * 4.5 + 6;
    }

    // ── SIGNATURES ────────────────────────────────────────────────────────────
    const pageH = doc.internal.pageSize.getHeight();
    const sigY = Math.max(y + 10, pageH - 30);

    doc.setDrawColor(150, 150, 150);
    const sig1X = margin;
    const sig2X = margin + contentW / 2 + 6;
    const sigW = contentW / 2 - 6;

    doc.line(sig1X, sigY, sig1X + sigW, sigY);
    doc.line(sig2X, sigY, sig2X + sigW, sigY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text(`${settings.storeName || "Locador"}`, sig1X + sigW / 2, sigY + 4, { align: "center" });
    doc.text(form.clientName || "Locatária", sig2X + sigW / 2, sigY + 4, { align: "center" });

    // Footer bar
    doc.setFillColor(230, 112, 20);
    doc.rect(0, pageH - 6, pageW, 6, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(255, 255, 255);
    doc.text(
      `${settings.storeName || ""} • Gerado em ${today}`,
      pageW / 2,
      pageH - 2.5,
      { align: "center" }
    );

    return doc;
  }, [form, items, settings, discount, subtotalLocacao, totalGeral]);

  const handleDownload = async () => {
    try {
      const doc = await generatePDF();
      doc.save(`Orcamento_${form.clientName.replace(/\s+/g, "_") || "Cliente"}.pdf`);
      toast({ title: "PDF baixado com sucesso!" });
    } catch {
      toast({ title: "Erro ao gerar PDF", variant: "destructive" });
    }
  };

  const handleWhatsApp = async () => {
    try {
      const doc = await generatePDF();
      const pdfBlob = doc.output("blob");
      const pdfFile = new File(
        [pdfBlob],
        `Orcamento_${form.clientName.replace(/\s+/g, "_") || "Cliente"}.pdf`,
        { type: "application/pdf" }
      );

      const phone = form.clientPhone.replace(/\D/g, "") || "";
      const text = `Olá${form.clientName ? ` ${form.clientName}` : ""}! Segue o orçamento de locação de equipamentos da ${settings.storeName || "nossa loja"}. 📋`;

      const shareData: ShareData = { files: [pdfFile], text };

      if (navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData);
      } else {
        // Fallback: download PDF + open WhatsApp with text
        doc.save(`Orcamento_${form.clientName.replace(/\s+/g, "_") || "Cliente"}.pdf`);
        const waUrl = phone
          ? `https://wa.me/${phone}?text=${encodeURIComponent(text + "\n\n(Anexe o PDF que foi baixado automaticamente)")}`
          : `https://wa.me/?text=${encodeURIComponent(text + "\n\n(Anexe o PDF que foi baixado automaticamente)")}`;
        window.open(waUrl, "_blank", "noopener,noreferrer");
        toast({
          title: "PDF baixado!",
          description: "Anexe o PDF manualmente na conversa do WhatsApp.",
        });
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name !== "AbortError") {
        toast({ title: "Erro ao compartilhar", variant: "destructive" });
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-card border-border max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Gerar Orçamento em PDF
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          {/* ── CLIENTE ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-primary" />
              <h3 className="font-semibold text-sm">I — Cliente</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Nome *</Label>
                <Input
                  value={form.clientName}
                  onChange={(e) => set("clientName", e.target.value)}
                  placeholder="Nome do cliente"
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Solicitado por</Label>
                <Input
                  value={form.clientContact}
                  onChange={(e) => set("clientContact", e.target.value)}
                  placeholder="Nome do responsável"
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Telefone</Label>
                <Input
                  value={form.clientPhone}
                  onChange={(e) => set("clientPhone", e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="bg-background border-border h-8 text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">E-mail</Label>
                <Input
                  value={form.clientEmail}
                  onChange={(e) => set("clientEmail", e.target.value)}
                  placeholder="email@exemplo.com"
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label className="text-xs text-muted-foreground">Endereço</Label>
                <Input
                  value={form.clientAddress}
                  onChange={(e) => set("clientAddress", e.target.value)}
                  placeholder="Rua, número, cidade"
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
            </div>
          </div>

          {/* ── OBRA ── */}
          <div className="space-y-3 pt-1 border-t border-border/50">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary" />
              <h3 className="font-semibold text-sm">II — Obra / Contrato</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Nome da obra</Label>
                <Input
                  value={form.workName}
                  onChange={(e) => set("workName", e.target.value)}
                  placeholder="Ex: Construção Res. Silva"
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Contato na obra</Label>
                <Input
                  value={form.workContact}
                  onChange={(e) => set("workContact", e.target.value)}
                  placeholder="Nome"
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Telefone da obra</Label>
                <Input
                  value={form.workPhone}
                  onChange={(e) => set("workPhone", e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="bg-background border-border h-8 text-sm font-mono"
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label className="text-xs text-muted-foreground">Endereço da obra</Label>
                <Input
                  value={form.workAddress}
                  onChange={(e) => set("workAddress", e.target.value)}
                  placeholder="Rua, número, cidade"
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Início da locação</Label>
                <Input
                  type="date"
                  value={form.startDate}
                  onChange={(e) => set("startDate", e.target.value)}
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Término da locação</Label>
                <Input
                  type="date"
                  value={form.endDate}
                  onChange={(e) => set("endDate", e.target.value)}
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
            </div>
          </div>

          {/* ── COMERCIAL ── */}
          <div className="space-y-3 pt-1 border-t border-border/50">
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-primary" />
              <h3 className="font-semibold text-sm">III — Condições Comerciais</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Deslocamento entrega ({settings.currency})</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.deliveryCost === 0 ? "" : form.deliveryCost}
                  onChange={(e) => set("deliveryCost", Number(e.target.value) || 0)}
                  placeholder="0,00"
                  className="bg-background border-border h-8 text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Deslocamento retirada ({settings.currency})</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.pickupCost === 0 ? "" : form.pickupCost}
                  onChange={(e) => set("pickupCost", Number(e.target.value) || 0)}
                  placeholder="0,00"
                  className="bg-background border-border h-8 text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Total partes móveis ({settings.currency})</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.movingPartsCost === 0 ? "" : form.movingPartsCost}
                  onChange={(e) => set("movingPartsCost", Number(e.target.value) || 0)}
                  placeholder="0,00"
                  className="bg-background border-border h-8 text-sm font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Forma de pagamento</Label>
                <Input
                  value={form.paymentMethod}
                  onChange={(e) => set("paymentMethod", e.target.value)}
                  placeholder="À VISTA, CARTÃO, BOLETO..."
                  className="bg-background border-border h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Validade (dias)</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.validityDays}
                  onChange={(e) => set("validityDays", Number(e.target.value) || 7)}
                  className="bg-background border-border h-8 text-sm font-mono"
                />
              </div>
            </div>
          </div>

          {/* ── OBSERVAÇÕES ── */}
          <div className="space-y-2 pt-1 border-t border-border/50">
            <Label className="text-xs text-muted-foreground">Observações (aparecem no PDF)</Label>
            <Textarea
              value={form.observations}
              onChange={(e) => set("observations", e.target.value)}
              className="bg-background border-border text-sm min-h-[80px] resize-none"
              rows={4}
            />
          </div>

          {/* ── RESUMO ── */}
          <div className="bg-secondary border border-border rounded-lg p-3 space-y-1">
            <p className="text-xs font-semibold text-muted-foreground mb-2">Resumo do orçamento</p>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Subtotal locação</span>
              <span className="font-mono">{formatCurrency(subtotalLocacao, settings.currency)}</span>
            </div>
            {form.deliveryCost > 0 && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Deslocamento entrega</span>
                <span className="font-mono">{formatCurrency(form.deliveryCost, settings.currency)}</span>
              </div>
            )}
            {form.pickupCost > 0 && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Deslocamento retirada</span>
                <span className="font-mono">{formatCurrency(form.pickupCost, settings.currency)}</span>
              </div>
            )}
            {form.movingPartsCost > 0 && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Partes móveis</span>
                <span className="font-mono">{formatCurrency(form.movingPartsCost, settings.currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-border/50">
              <span>TOTAL GERAL</span>
              <span className="text-primary font-mono">{formatCurrency(totalGeral, settings.currency)}</span>
            </div>
          </div>

          {/* ── ACTIONS ── */}
          <div className="flex gap-2 pt-1">
            <Button variant="secondary" className="flex-1 gap-2" onClick={handleDownload}>
              <Download className="w-4 h-4" />
              Baixar PDF
            </Button>
            <Button className="flex-1 btn-whatsapp gap-2 font-semibold" onClick={handleWhatsApp}>
              <MessageCircle className="w-4 h-4" />
              Enviar pelo WhatsApp
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground text-center -mt-2">
            💡 No celular, "Enviar pelo WhatsApp" compartilha o PDF diretamente. No desktop, o PDF é baixado e o WhatsApp aberto com o texto.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
