import { useState, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Package2, DoorOpen, Grip, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PricedEntry {
  id: string;
  label: string;
  priceEur: number;
  isActive: boolean;
}

// ─── Inline price cell ────────────────────────────────────────────────────────

function PriceCell({
  value,
  onSave,
  disabled,
}: {
  value: number;
  onSave: (price: number) => void;
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const [saved, setSaved] = useState(false);

  function startEdit() {
    if (disabled) return;
    setDraft(String(value));
    setError(false);
    setEditing(true);
    setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select(); }, 0);
  }

  function commit() {
    const p = parseFloat(draft);
    if (isNaN(p) || p < 0 || p > 9999) {
      setError(true);
      toast({ title: "Invalid price", description: "Enter a number between 0 and 9999.", variant: "destructive" });
      return;
    }
    setEditing(false);
    if (p !== value) {
      onSave(p);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") commit();
    if (e.key === "Escape") { setEditing(false); setDraft(String(value)); setError(false); }
  }

  if (editing) {
    return (
      <div className="relative w-28">
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">€</span>
        <Input
          ref={inputRef}
          className={cn("pl-6 h-8 text-sm", error && "border-destructive focus-visible:ring-destructive")}
          value={draft}
          onChange={e => { setDraft(e.target.value); setError(false); }}
          onBlur={commit}
          onKeyDown={handleKeyDown}
          type="number"
          min={0}
          max={9999}
        />
      </div>
    );
  }

  return (
    <button
      className={cn(
        "font-semibold text-sm px-2 py-0.5 rounded hover:bg-muted transition-colors cursor-pointer",
        saved && "text-green-600 dark:text-green-400",
        disabled && "cursor-default opacity-50"
      )}
      onClick={startEdit}
      title={disabled ? undefined : "Click to edit"}
    >
      {saved ? "Saved ✓" : `€${value}`}
    </button>
  );
}

// ─── Generic pricing section ──────────────────────────────────────────────────

function PricingSection({
  title,
  icon: Icon,
  entries,
  isLoading,
  isError,
  onRefetch,
  onSave,
}: {
  title: string;
  icon: React.ElementType;
  entries: PricedEntry[];
  isLoading: boolean;
  isError: boolean;
  onRefetch: () => void;
  onSave: (id: string, price: number) => void;
}) {
  const active = entries.filter(e => e.isActive);
  const inactive = entries.filter(e => !e.isActive);

  return (
    <Card>
      <div className="flex items-center gap-2.5 px-6 py-4 border-b">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-semibold text-sm">{title}</h2>
        <span className="ml-auto text-xs text-muted-foreground">{active.length} active</span>
      </div>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-6 flex flex-col gap-3">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : isError ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">
            Failed to load. <button className="underline" onClick={onRefetch}>Retry</button>
          </p>
        ) : entries.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">No items.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/30">
                <th className="text-left px-6 py-2.5 text-xs font-medium text-muted-foreground">Item</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Price</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...active, ...inactive].map(entry => (
                <tr key={entry.id} className={cn("hover:bg-muted/20 transition-colors", !entry.isActive && "opacity-40")}>
                  <td className="px-6 py-2.5 font-medium">{entry.label}</td>
                  <td className="px-4 py-2">
                    <PriceCell
                      value={entry.priceEur}
                      onSave={price => onSave(entry.id, price)}
                      disabled={!entry.isActive}
                    />
                  </td>
                  <td className="px-4 py-2.5 hidden sm:table-cell">
                    <span className={cn("inline-flex px-2 py-0.5 rounded-full text-xs font-medium",
                      entry.isActive
                        ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400"
                        : "bg-muted text-muted-foreground"
                    )}>
                      {entry.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

interface FrameEntry { id: string; widthCm: number; heightCm: number; depthCm: number; frameType: string; priceEur: number; isActive: boolean; }
interface DoorEntry  { id: string; style: string; panelWidthCm: number; priceEur: number; isActive: boolean; }
interface HandleEntry { id: string; name: string; price: number; isActive: boolean; }
interface InteriorEntry { id: string; itemType: string; priceEur: number; isActive: boolean; }

export default function AdminPricing() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const frames   = useQuery<{ data: FrameEntry[] }>({ queryKey: ["/api/admin/catalog/frames"] });
  const doors    = useQuery<{ data: DoorEntry[] }>({ queryKey: ["/api/admin/catalog/doors"] });
  const handles  = useQuery<{ data: HandleEntry[] }>({ queryKey: ["/api/admin/catalog/handles"] });
  const interiors = useQuery<{ data: InteriorEntry[] }>({ queryKey: ["/api/admin/catalog/interiors"] });

  const mutate = useCallback((entity: string, id: string, price: number, priceField: string) => {
    apiRequest("PUT", `/api/admin/catalog/${entity}/${id}`, { [priceField]: price })
      .then(() => {
        qc.invalidateQueries({ queryKey: [`/api/admin/catalog/${entity}`] });
        qc.invalidateQueries({ queryKey: [`/api/catalog/${entity}`] });
      })
      .catch(() => toast({ title: "Save failed", variant: "destructive" }));
  }, [qc, toast]);

  const frameEntries: PricedEntry[] = (frames.data?.data ?? []).map(f => ({
    id: f.id,
    label: `${f.frameType === "corner" ? "Corner" : ""} ${f.widthCm}×${f.heightCm}×${f.depthCm} cm`.trim(),
    priceEur: f.priceEur,
    isActive: f.isActive,
  }));

  const doorEntries: PricedEntry[] = (doors.data?.data ?? []).map(d => ({
    id: d.id,
    label: `${d.style} – ${d.panelWidthCm} cm`,
    priceEur: d.priceEur,
    isActive: d.isActive,
  }));

  const handleEntries: PricedEntry[] = (handles.data?.data ?? []).map(h => ({
    id: h.id,
    label: h.name,
    priceEur: h.price,
    isActive: h.isActive,
  }));

  const interiorEntries: PricedEntry[] = (interiors.data?.data ?? []).map(i => ({
    id: i.id,
    label: i.itemType.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
    priceEur: i.priceEur,
    isActive: i.isActive,
  }));

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold">Pricing</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Click any price to edit inline. Changes apply to the configurator on next load.
        </p>
      </div>

      <PricingSection
        title="Frames"
        icon={Package2}
        entries={frameEntries}
        isLoading={frames.isLoading}
        isError={frames.isError}
        onRefetch={frames.refetch}
        onSave={(id, price) => mutate("frames", id, price, "priceEur")}
      />

      <PricingSection
        title="Doors"
        icon={DoorOpen}
        entries={doorEntries}
        isLoading={doors.isLoading}
        isError={doors.isError}
        onRefetch={doors.refetch}
        onSave={(id, price) => mutate("doors", id, price, "priceEur")}
      />

      <PricingSection
        title="Handles"
        icon={Grip}
        entries={handleEntries}
        isLoading={handles.isLoading}
        isError={handles.isError}
        onRefetch={handles.refetch}
        onSave={(id, price) => mutate("handles", id, price, "price")}
      />

      <PricingSection
        title="Interior Items"
        icon={LayoutGrid}
        entries={interiorEntries}
        isLoading={interiors.isLoading}
        isError={interiors.isError}
        onRefetch={interiors.refetch}
        onSave={(id, price) => mutate("interiors", id, price, "priceEur")}
      />
    </div>
  );
}
