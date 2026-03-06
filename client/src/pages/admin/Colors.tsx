import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Pencil, Check, X, Plus, Power } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { AppliesToCategory } from "@shared/catalog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CatalogColorEntry {
  id: string;
  name: string;
  hex: string;
  priceModifier: number;
  appliesTo: string[];
  isActive: boolean;
}

const CATEGORIES: AppliesToCategory[] = ["frames", "doors", "interiors"];

// ─── Inline editable row ─────────────────────────────────────────────────────

function ColorRow({
  color,
  onSave,
  onToggle,
}: {
  color: CatalogColorEntry;
  onSave: (id: string, patch: Partial<Omit<CatalogColorEntry, "id">>) => void;
  onToggle: (id: string, isActive: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({
    hex: color.hex,
    priceModifier: String(color.priceModifier),
    appliesTo: [...color.appliesTo],
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => { if (editing) inputRef.current?.focus(); }, [editing]);

  function startEdit() {
    setDraft({ hex: color.hex, priceModifier: String(color.priceModifier), appliesTo: [...color.appliesTo] });
    setEditing(true);
  }

  function cancel() {
    setEditing(false);
  }

  function save() {
    const mod = parseFloat(draft.priceModifier);
    if (isNaN(mod)) {
      toast({ title: "Invalid modifier", variant: "destructive" });
      return;
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(draft.hex)) {
      toast({ title: "Invalid hex color", variant: "destructive" });
      return;
    }
    onSave(color.id, { hex: draft.hex, priceModifier: mod, appliesTo: draft.appliesTo });
    setEditing(false);
    toast({ title: "Saved", description: `${color.name} updated.` });
  }

  function toggleCategory(cat: string) {
    setDraft(d => ({
      ...d,
      appliesTo: d.appliesTo.includes(cat)
        ? d.appliesTo.filter(c => c !== cat)
        : [...d.appliesTo, cat],
    }));
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") save();
    if (e.key === "Escape") cancel();
  }

  return (
    <tr className={cn("group transition-colors", editing ? "bg-muted/40" : "hover:bg-muted/20", !color.isActive && "opacity-50")}>
      {/* Swatch + name */}
      <td className="px-6 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className="w-5 h-5 rounded-full border border-border shrink-0"
            style={{ background: color.hex }}
          />
          <span className="font-medium">{color.name}</span>
        </div>
      </td>

      {/* Hex */}
      <td className="px-4 py-2.5 hidden sm:table-cell">
        {editing ? (
          <div className="flex gap-2 items-center">
            <input
              type="color"
              value={draft.hex}
              onChange={e => setDraft(d => ({ ...d, hex: e.target.value.toUpperCase() }))}
              className="w-7 h-7 rounded border border-input cursor-pointer p-0.5 bg-background"
            />
            <Input
              ref={inputRef}
              className="font-mono h-8 text-xs w-28"
              value={draft.hex}
              onChange={e => setDraft(d => ({ ...d, hex: e.target.value.toUpperCase() }))}
              onKeyDown={handleKeyDown}
              maxLength={7}
            />
          </div>
        ) : (
          <span className="font-mono text-xs text-muted-foreground">{color.hex}</span>
        )}
      </td>

      {/* Price modifier */}
      <td className="px-4 py-2.5">
        {editing ? (
          <div className="relative w-24">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">€</span>
            <Input
              className="pl-6 h-8 text-sm"
              value={draft.priceModifier}
              onChange={e => setDraft(d => ({ ...d, priceModifier: e.target.value }))}
              onKeyDown={handleKeyDown}
              type="number"
            />
          </div>
        ) : (
          <span className={cn("font-semibold text-sm",
            color.priceModifier > 0 && "text-amber-600 dark:text-amber-400",
            color.priceModifier < 0 && "text-green-600 dark:text-green-400"
          )}>
            {color.priceModifier === 0 ? "—" : color.priceModifier > 0 ? `+€${color.priceModifier}` : `-€${Math.abs(color.priceModifier)}`}
          </span>
        )}
      </td>

      {/* Applies to */}
      <td className="px-4 py-2.5 hidden md:table-cell">
        {editing ? (
          <div className="flex gap-3 flex-wrap">
            {CATEGORIES.map(cat => (
              <label key={cat} className="flex items-center gap-1 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={draft.appliesTo.includes(cat)}
                  onChange={() => toggleCategory(cat)}
                />
                {cat}
              </label>
            ))}
          </div>
        ) : (
          <div className="flex gap-1 flex-wrap">
            {color.appliesTo.map(cat => (
              <span key={cat} className="inline-flex px-1.5 py-0.5 rounded text-[11px] font-medium bg-muted text-muted-foreground capitalize">
                {cat}
              </span>
            ))}
          </div>
        )}
      </td>

      {/* Status */}
      <td className="px-4 py-2.5 hidden lg:table-cell">
        <span className={cn("inline-flex px-2 py-0.5 rounded-full text-xs font-medium",
          color.isActive
            ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400"
            : "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400"
        )}>
          {color.isActive ? "Active" : "Inactive"}
        </span>
      </td>

      {/* Actions */}
      <td className="px-4 py-2.5 w-28">
        {editing ? (
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/30" onClick={save}>
              <Check className="h-3.5 w-3.5" />
            </Button>
            <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground" onClick={cancel}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <Button
              size="icon" variant="ghost"
              className="h-7 w-7 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={startEdit}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon" variant="ghost"
              className={cn("h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity",
                color.isActive ? "text-muted-foreground hover:text-red-600" : "text-green-600 opacity-100")}
              title={color.isActive ? "Deactivate" : "Reactivate"}
              onClick={() => onToggle(color.id, !color.isActive)}
            >
              <Power className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </td>
    </tr>
  );
}

// ─── Add Color dialog ─────────────────────────────────────────────────────────

const EMPTY_FORM = {
  name: "",
  hex: "#FFFFFF",
  priceModifier: "0",
  appliesTo: ["frames", "doors", "interiors"] as string[],
};

type FormErrors = Partial<{ name: string; hex: string; priceModifier: string }>;

function slugify(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

function AddColorDialog({
  open,
  existingIds,
  onClose,
  onAdd,
}: {
  open: boolean;
  existingIds: Set<string>;
  onClose: () => void;
  onAdd: (c: CatalogColorEntry) => void;
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setForm(EMPTY_FORM);
      setErrors({});
      setTimeout(() => nameRef.current?.focus(), 50);
    }
  }, [open]);

  function set<K extends keyof typeof EMPTY_FORM>(key: K, value: (typeof EMPTY_FORM)[K]) {
    setForm(f => ({ ...f, [key]: value }));
    setErrors(e => ({ ...e, [key]: undefined }));
  }

  function toggleCategory(cat: string) {
    setForm(f => ({
      ...f,
      appliesTo: f.appliesTo.includes(cat)
        ? f.appliesTo.filter(c => c !== cat)
        : [...f.appliesTo, cat],
    }));
  }

  function validate(): boolean {
    const errs: FormErrors = {};
    if (!form.name.trim()) errs.name = "Name is required.";
    if (!/^#[0-9A-Fa-f]{6}$/.test(form.hex)) errs.hex = "Enter a valid hex color (#RRGGBB).";
    const mod = parseFloat(form.priceModifier);
    if (isNaN(mod)) errs.priceModifier = "Enter a valid number.";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSubmit() {
    if (!validate()) return;
    let id = slugify(form.name);
    if (!id || existingIds.has(id)) id = `color-${Date.now()}`;
    onAdd({
      id,
      name: form.name.trim(),
      hex: form.hex,
      priceModifier: parseFloat(form.priceModifier),
      appliesTo: form.appliesTo,
      isActive: true,
    });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Add Color</DialogTitle></DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          {/* Preview */}
          <div className="flex items-center gap-3">
            <span
              className="w-10 h-10 rounded-full border border-border shrink-0 shadow-sm"
              style={{ background: /^#[0-9A-Fa-f]{6}$/.test(form.hex) ? form.hex : "#eee" }}
            />
            <div className="flex-1 text-sm text-muted-foreground">Preview</div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="c-name" className="text-xs">Name</Label>
            <Input id="c-name" ref={nameRef} placeholder="e.g. Oak" value={form.name} onChange={e => set("name", e.target.value)} />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="c-hex" className="text-xs">Hex color</Label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={form.hex}
                  onChange={e => set("hex", e.target.value.toUpperCase())}
                  className="w-9 h-9 rounded border border-input cursor-pointer p-0.5 bg-background"
                />
                <Input
                  id="c-hex"
                  value={form.hex}
                  onChange={e => set("hex", e.target.value.toUpperCase())}
                  className="font-mono"
                  placeholder="#FFFFFF"
                  maxLength={7}
                />
              </div>
              {errors.hex && <p className="text-xs text-destructive">{errors.hex}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="c-mod" className="text-xs">Price modifier (€)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">€</span>
                <Input id="c-mod" className="pl-7" type="number" value={form.priceModifier} onChange={e => set("priceModifier", e.target.value)} placeholder="0" />
              </div>
              {errors.priceModifier && <p className="text-xs text-destructive">{errors.priceModifier}</p>}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Applies to</Label>
            <div className="flex gap-4">
              {CATEGORIES.map(cat => (
                <label key={cat} className="flex items-center gap-1.5 text-sm cursor-pointer select-none">
                  <input type="checkbox" className="rounded" checked={form.appliesTo.includes(cat)} onChange={() => toggleCategory(cat)} />
                  <span className="capitalize">{cat}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit}><Plus className="h-3.5 w-3.5 mr-1.5" />Add color</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminColors() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery<{ data: CatalogColorEntry[] }>({
    queryKey: ["/api/admin/catalog/colors"],
  });

  const updateColor = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Omit<CatalogColorEntry, "id">> }) =>
      apiRequest("PUT", `/api/admin/catalog/colors/${id}`, body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/colors"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/colors"] });
    },
    onError: () => toast({ title: "Update failed", variant: "destructive" }),
  });

  const addColor = useMutation({
    mutationFn: (body: CatalogColorEntry) =>
      apiRequest("POST", "/api/admin/catalog/colors", body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/colors"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/colors"] });
      toast({ title: "Color added" });
    },
    onError: () => toast({ title: "Failed to add color", variant: "destructive" }),
  });

  const colors = data?.data ?? [];
  const existingIds = new Set(colors.map(c => c.id));

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Colors</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage available colors, hex values, and price modifiers per category.
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-1.5" />
          Add color
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 flex flex-col gap-3">
              {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : isError ? (
            <p className="px-6 py-8 text-center text-sm text-muted-foreground">
              Failed to load colors. <button className="underline" onClick={() => refetch()}>Retry</button>
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left px-6 py-2.5 text-xs font-medium text-muted-foreground">Color</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Hex</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Price modifier</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Applies to</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Status</th>
                  <th className="w-28" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {colors.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-sm text-muted-foreground">No colors yet.</td>
                  </tr>
                ) : colors.map(color => (
                  <ColorRow
                    key={color.id}
                    color={color}
                    onSave={(id, patch) => updateColor.mutate({ id, body: patch })}
                    onToggle={(id, isActive) => updateColor.mutate({ id, body: { isActive } })}
                  />
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <AddColorDialog
        open={dialogOpen}
        existingIds={existingIds}
        onClose={() => setDialogOpen(false)}
        onAdd={body => addColor.mutate(body)}
      />
    </div>
  );
}
