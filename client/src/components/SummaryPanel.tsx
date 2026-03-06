import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Download, Link, ShoppingCart, Edit2 } from "lucide-react";
import type { Frame, Door, Handle, InteriorItem, BuildStep } from "@shared/schema";
import { FRAME_PRICES, CORNER_FRAME_PRICES, getDoorPrice, getHandlePrice, getInteriorPrice, getColorModifier } from "@shared/pricing";
import type { CatalogColor, CatalogHandle } from "@shared/catalog";
import { useToast } from "@/hooks/use-toast";

interface LineItem {
  label: string;
  quantity: number;
  unitPrice: number;
}

interface SummaryPanelProps {
  frames: Frame[];
  doors: Door[];
  handles: Handle[];
  interiors: InteriorItem[];
  totalPrice: number;
  configId: string | null;
  colors: CatalogColor[];
  catalogHandles: CatalogHandle[];
  onEdit: (step: BuildStep) => void;
  onAddToCart: () => void;
  getCanvasDataUrl?: () => string | undefined;
}

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(item);
  }
  return map;
}

function frameLabel(f: Frame): string {
  if (f.type === 'corner') return `Corner ${f.height}×${f.depth} ${f.color}`;
  return `${f.width}×${f.height}×${f.depth} cm ${f.color}`;
}

function frameUnitPrice(f: Frame): number {
  if (f.type === 'corner') return CORNER_FRAME_PRICES[f.height][f.depth];
  return FRAME_PRICES[f.width][f.height][f.depth];
}

export default function SummaryPanel({
  frames,
  doors,
  handles,
  interiors,
  totalPrice,
  configId,
  colors,
  catalogHandles,
  onEdit,
  onAddToCart,
  getCanvasDataUrl,
}: SummaryPanelProps) {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);

  const frameGroups: LineItem[] = Array.from(
    groupBy(frames, frameLabel).entries()
  ).map(([label, items]) => ({
    label,
    quantity: items.length,
    unitPrice: frameUnitPrice(items[0]) + getColorModifier(items[0].color, colors, 'frames'),
  }));

  const doorGroups: LineItem[] = Array.from(
    groupBy(doors, d => `${d.style} ${d.panelWidth ?? 50}cm ${d.color}`).entries()
  ).map(([label, items]) => ({
    label,
    quantity: items.length,
    unitPrice: getDoorPrice(items[0]) + getColorModifier(items[0].color, colors, 'doors'),
  }));

  const handleGroups: LineItem[] = Array.from(
    groupBy(handles, h => `${h.type} ${h.color}`).entries()
  ).map(([label, items]) => {
    const catalogH = catalogHandles.find(c => c.id === items[0].type);
    return {
      label,
      quantity: items.length,
      unitPrice: catalogH?.price ?? getHandlePrice(items[0]),
    };
  });

  const interiorGroups: LineItem[] = Array.from(
    groupBy(interiors, i => i.kind).entries()
  ).map(([label, items]) => ({
    label,
    quantity: items.length,
    unitPrice: getInteriorPrice(items[0]),
  }));

  const subtotal = (items: LineItem[]) =>
    items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      toast({ title: "Link copied!", description: "Share this link to load the saved design." });
    });
  };

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const margin = 15;
      let y = margin;

      doc.setFontSize(18);
      doc.text("PAX Wardrobe Configuration", margin, y);
      y += 8;
      doc.setFontSize(10);
      doc.setTextColor(120);
      doc.text(`Generated ${new Date().toLocaleDateString()}`, margin, y);
      y += 10;
      doc.setTextColor(0);

      // 3D screenshot
      const dataUrl = getCanvasDataUrl?.();
      if (dataUrl) {
        doc.addImage(dataUrl, "JPEG", margin, y, 180, 80);
        y += 86;
      }

      const sections: { title: string; items: LineItem[]; step: string }[] = [
        { title: "Frames", items: frameGroups, step: "frames" },
        { title: "Doors", items: doorGroups, step: "doors" },
        { title: "Handles", items: handleGroups, step: "handles" },
        { title: "Interior Items", items: interiorGroups, step: "interiors" },
      ];

      doc.setFontSize(11);
      for (const { title, items } of sections) {
        if (items.length === 0) continue;
        doc.setFont("helvetica", "bold");
        doc.text(title, margin, y);
        y += 6;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        for (const item of items) {
          const lineTotal = (item.unitPrice * item.quantity).toFixed(2);
          const row = `${item.label}  ×${item.quantity}  €${item.unitPrice.toFixed(2)}  =  €${lineTotal}`;
          doc.text(row, margin + 4, y);
          y += 5;
        }
        doc.setFontSize(11);
        y += 2;
      }

      doc.setFont("helvetica", "bold");
      doc.text(`Total: €${totalPrice.toFixed(2)}`, margin, y + 4);
      doc.save("amzelhome-wardrobe.pdf");
    } finally {
      setExporting(false);
    }
  };

  const Section = ({
    title,
    items,
    step,
  }: {
    title: string;
    items: LineItem[];
    step: BuildStep;
  }) => (
    <Card>
      <CardHeader className="pb-2 flex-row items-center justify-between">
        <CardTitle className="text-base">{title}</CardTitle>
        <button
          className="text-xs text-primary underline underline-offset-2 flex items-center gap-1"
          onClick={() => onEdit(step)}
        >
          <Edit2 className="h-3 w-3" /> Edit
        </button>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">None</p>
        ) : (
          <>
            {items.map((item, i) => (
              <div key={i} className="flex justify-between items-center text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">×{item.quantity}</Badge>
                  <span className="capitalize">{item.label}</span>
                </div>
                <span className="font-mono text-muted-foreground">
                  €{(item.unitPrice * item.quantity).toFixed(2)}
                </span>
              </div>
            ))}
            <div className="flex justify-end text-xs text-muted-foreground pt-1 border-t">
              Subtotal: €{subtotal(items).toFixed(2)}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );

  const hasSaved = !!configId;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={handleCopyLink}
          disabled={!hasSaved}
          title={hasSaved ? undefined : "Save your design first to generate a share link"}
          data-testid="button-copy-share-link"
        >
          <Link className="h-4 w-4 mr-1.5" />
          Copy share link
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={handleExportPDF}
          disabled={!hasSaved || exporting}
          title={hasSaved ? undefined : "Save your design first to export PDF"}
          data-testid="button-export-pdf"
        >
          <Download className="h-4 w-4 mr-1.5" />
          {exporting ? "Generating…" : "Export PDF"}
        </Button>
      </div>

      <Section title="Frames" items={frameGroups} step="frames" />
      <Section title="Doors" items={doorGroups} step="doors" />
      <Section title="Handles" items={handleGroups} step="handles" />
      <Section title="Interior Items" items={interiorGroups} step="interiors" />

      <Separator />

      <div className="flex justify-between items-center font-bold text-lg">
        <span>Grand Total</span>
        <span>€{totalPrice.toFixed(2)}</span>
      </div>

      <Button
        onClick={onAddToCart}
        className="w-full"
        disabled={frames.length === 0}
        data-testid="button-add-to-cart"
      >
        <ShoppingCart className="h-4 w-4 mr-1.5" />
        Add to Cart
      </Button>
    </div>
  );
}
