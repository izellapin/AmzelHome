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
import {
  Package2,
  DoorOpen,
  Grip,
  LayoutGrid,
  Pencil,
  Check,
  X,
  Plus,
  Power,
  ImagePlus,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CatalogFrameEntry {
  id: string;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  priceEur: number;
  frameType: string;
  stockQty: number;
  isActive: boolean;
  imageUrl?: string;
}

interface CatalogDoorEntry {
  id: string;
  style: string;
  colorId: string;
  panelWidthCm: number;
  priceEur: number;
  stockQty: number;
  isActive: boolean;
  imageUrl?: string;
}

interface CatalogHandleEntry {
  id: string;
  name: string;
  description: string;
  lengthMm?: number;
  availableColors: string[];
  price: number;
  stockQty: number;
  isActive: boolean;
  imageUrl?: string;
}

interface CatalogInteriorEntry {
  id: string;
  itemType: string;
  priceEur: number;
  stockQty: number;
  isActive: boolean;
  imageUrl?: string;
}

// ─── Image upload cell ────────────────────────────────────────────────────────

function ImageUploadCell({
  entity,
  id,
  imageUrl,
  onUploaded,
}: {
  entity: string;
  id: string;
  imageUrl?: string;
  onUploaded: (url: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const form = new FormData();
    form.append("image", file);
    try {
      const res = await fetch(`/api/admin/catalog/${entity}/${id}/image`, {
        method: "POST",
        body: form,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Upload failed");
      const json = await res.json() as { data: { imageUrl: string } };
      onUploaded(json.data.imageUrl);
      toast({ title: "Image uploaded" });
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-1">
      {imageUrl ? (
        <img src={imageUrl} alt="" className="h-8 w-8 rounded object-cover border border-border" />
      ) : (
        <div className="h-8 w-8 rounded border border-dashed border-border flex items-center justify-center bg-muted/30">
          <ImagePlus className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
      )}
      <Button
        size="icon" variant="ghost"
        className="h-7 w-7 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
        title="Upload image"
        disabled={uploading}
        onClick={() => fileRef.current?.click()}
      >
        <ImagePlus className="h-3.5 w-3.5" />
      </Button>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleChange} />
    </div>
  );
}

// ─── Shared helpers ───────────────────────────────────────────────────────────

const SELECT_CLS =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

function PriceInput({
  value,
  onChange,
  onKeyDown,
  inputRef,
}: {
  value: string;
  onChange: (v: string) => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  inputRef?: React.RefObject<HTMLInputElement>;
}) {
  return (
    <div className="relative w-24">
      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">€</span>
      <Input
        ref={inputRef}
        className="pl-6 h-8 text-sm"
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        type="number"
        min={0}
      />
    </div>
  );
}

function StockCell({ value, onSave }: { value: number; onSave: (qty: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  const [saved, setSaved] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => { setDraft(String(value)); }, [value]);

  function commit() {
    const n = parseInt(draft, 10);
    if (isNaN(n) || n < 0) { setDraft(String(value)); return; }
    if (n !== value) {
      onSave(n);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      <Input
        ref={ref}
        type="number"
        min={0}
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={e => {
          if (e.key === "Enter") { commit(); ref.current?.blur(); }
          if (e.key === "Escape") setDraft(String(value));
        }}
        className="h-7 w-16 text-xs"
      />
      {saved && <span className="text-xs text-green-600">Saved ✓</span>}
    </div>
  );
}

function ActiveBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex px-2 py-0.5 rounded-full text-xs font-medium",
        isActive
          ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400"
          : "bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-400"
      )}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

function RowActions({
  editing,
  onEdit,
  onSave,
  onCancel,
}: {
  editing: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <Button
          size="icon" variant="ghost"
          className="h-7 w-7 text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/30"
          onClick={onSave}
        >
          <Check className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground" onClick={onCancel}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }
  return (
    <Button
      size="icon" variant="ghost"
      className="h-7 w-7 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
      onClick={onEdit}
    >
      <Pencil className="h-3.5 w-3.5" />
    </Button>
  );
}

function SectionLoading() {
  return (
    <div className="p-6 flex flex-col gap-3">
      {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
    </div>
  );
}

function SectionError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="px-6 py-8 text-center">
      <p className="text-sm text-muted-foreground">Failed to load. <button className="underline" onClick={onRetry}>Retry</button></p>
    </div>
  );
}

// ─── Frames section ───────────────────────────────────────────────────────────

function FrameRow({
  frame,
  onSave,
  onSaveStock,
  onToggle,
  onImageUploaded,
}: {
  frame: CatalogFrameEntry;
  onSave: (id: string, price: number) => void;
  onSaveStock: (id: string, qty: number) => void;
  onToggle: (id: string, isActive: boolean) => void;
  onImageUploaded: (id: string, url: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftPrice, setDraftPrice] = useState(String(frame.priceEur));
  const priceRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => { if (editing) priceRef.current?.focus(); }, [editing]);

  function save() {
    const p = parseFloat(draftPrice);
    if (isNaN(p) || p < 0) {
      toast({ title: "Invalid price", variant: "destructive" });
      return;
    }
    onSave(frame.id, p);
    setEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") save();
    if (e.key === "Escape") { setEditing(false); setDraftPrice(String(frame.priceEur)); }
  }

  const label = `${frame.heightCm}×${frame.depthCm} cm`;

  return (
    <tr className={cn("group transition-colors", editing ? "bg-muted/40" : "hover:bg-muted/20", !frame.isActive && "opacity-50")}>
      <td className="px-4 py-2.5 hidden lg:table-cell">
        <ImageUploadCell entity="frames" id={frame.id} imageUrl={frame.imageUrl} onUploaded={url => onImageUploaded(frame.id, url)} />
      </td>
      <td className="px-6 py-3 font-medium">{label}</td>
      <td className="px-4 py-2.5">
        {editing ? (
          <PriceInput value={draftPrice} onChange={setDraftPrice} onKeyDown={handleKeyDown} inputRef={priceRef} />
        ) : (
          <span className="font-semibold">€{frame.priceEur}</span>
        )}
      </td>
      <td className="px-4 py-2.5">
        <StockCell value={frame.stockQty} onSave={qty => onSaveStock(frame.id, qty)} />
      </td>
      <td className="px-4 py-2.5"><ActiveBadge isActive={frame.isActive} /></td>
      <td className="px-4 py-2.5 w-32">
        <div className="flex items-center gap-1">
          <RowActions
            editing={editing}
            onEdit={() => { setDraftPrice(String(frame.priceEur)); setEditing(true); }}
            onSave={save}
            onCancel={() => { setEditing(false); setDraftPrice(String(frame.priceEur)); }}
          />
          <Button
            size="icon" variant="ghost"
            className={cn("h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity",
              frame.isActive ? "text-muted-foreground hover:text-red-600" : "text-green-600 opacity-100")}
            title={frame.isActive ? "Deactivate" : "Reactivate"}
            onClick={() => onToggle(frame.id, !frame.isActive)}
          >
            <Power className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );
}

const EMPTY_FRAME_FORM = { widthCm: "", heightCm: "", depthCm: "", frameType: "regular", priceEur: "" };

function AddFrameDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (data: Omit<CatalogFrameEntry, "id" | "isActive">) => void }) {
  const [form, setForm] = useState(EMPTY_FRAME_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof EMPTY_FRAME_FORM, string>>>({});

  useEffect(() => { if (open) { setForm(EMPTY_FRAME_FORM); setErrors({}); } }, [open]);

  function set<K extends keyof typeof EMPTY_FRAME_FORM>(k: K, v: string) {
    setForm(f => ({ ...f, [k]: v }));
    setErrors(e => ({ ...e, [k]: undefined }));
  }

  function validate() {
    const errs: Partial<Record<keyof typeof EMPTY_FRAME_FORM, string>> = {};
    if (!form.widthCm || isNaN(Number(form.widthCm)) || Number(form.widthCm) <= 0) errs.widthCm = "Required";
    if (!form.heightCm || isNaN(Number(form.heightCm)) || Number(form.heightCm) <= 0) errs.heightCm = "Required";
    if (!form.depthCm || isNaN(Number(form.depthCm)) || Number(form.depthCm) <= 0) errs.depthCm = "Required";
    if (!form.priceEur || isNaN(Number(form.priceEur)) || Number(form.priceEur) < 0) errs.priceEur = "Required";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSubmit() {
    if (!validate()) return;
    onAdd({ widthCm: Number(form.widthCm), heightCm: Number(form.heightCm), depthCm: Number(form.depthCm), frameType: form.frameType, priceEur: Number(form.priceEur), stockQty: 0 });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Add Frame Variant</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4 py-2">
          <div className="grid grid-cols-3 gap-3">
            {(["widthCm", "heightCm", "depthCm"] as const).map(k => (
              <div key={k} className="flex flex-col gap-1.5">
                <Label className="text-xs">{k === "widthCm" ? "Width (cm)" : k === "heightCm" ? "Height (cm)" : "Depth (cm)"}</Label>
                <Input type="number" min={1} value={form[k]} onChange={e => set(k, e.target.value)} />
                {errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Type</Label>
              <select className={SELECT_CLS} value={form.frameType} onChange={e => set("frameType", e.target.value)}>
                <option value="regular">Regular</option>
                <option value="corner">Corner</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Price (€)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">€</span>
                <Input className="pl-7" type="number" min={0} value={form.priceEur} onChange={e => set("priceEur", e.target.value)} />
              </div>
              {errors.priceEur && <p className="text-xs text-destructive">{errors.priceEur}</p>}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit}><Plus className="h-3.5 w-3.5 mr-1.5" />Add frame</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const FRAME_GROUP_ORDER = ['50', '75', '100', 'corner'];
const FRAME_GROUP_LABELS: Record<string, string> = {
  '50': '50 cm Frame',
  '75': '75 cm Frame',
  '100': '100 cm Frame',
  'corner': 'Corner Frame',
};

function FramesSection() {
  const [addOpen, setAddOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set(FRAME_GROUP_ORDER));
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery<{ data: CatalogFrameEntry[] }>({
    queryKey: ["/api/admin/catalog/frames"],
  });

  const updateFrame = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Omit<CatalogFrameEntry, "id">> }) =>
      apiRequest("PUT", `/api/admin/catalog/frames/${id}`, body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/frames"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/frames"] });
    },
    onError: () => toast({ title: "Update failed", variant: "destructive" }),
  });

  const addFrame = useMutation({
    mutationFn: (body: Omit<CatalogFrameEntry, "id" | "isActive">) =>
      apiRequest("POST", "/api/admin/catalog/frames", body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/frames"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/frames"] });
      toast({ title: "Frame added" });
    },
    onError: () => toast({ title: "Failed to add frame", variant: "destructive" }),
  });

  const frames = data?.data ?? [];

  const frameGroups = frames.reduce((acc, f) => {
    const key = f.frameType === 'corner' ? 'corner' : String(f.widthCm);
    if (!acc[key]) acc[key] = [];
    acc[key].push(f);
    return acc;
  }, {} as Record<string, CatalogFrameEntry[]>);

  const sortedGroupKeys = FRAME_GROUP_ORDER.filter(k => frameGroups[k]);

  function toggleGroup(key: string) {
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  return (
    <Card>
      <div className="flex items-center gap-2.5 px-6 py-4 border-b">
        <Package2 className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-semibold text-sm">Frames</h2>
        <span className="ml-auto text-xs text-muted-foreground">{frames.length} variants</span>
        <Button size="sm" variant="outline" className="ml-3 h-7 text-xs" onClick={() => setAddOpen(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" />Add
        </Button>
      </div>
      <CardContent className="p-0">
        {isLoading ? <SectionLoading /> : isError ? <SectionError onRetry={refetch} /> : frames.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">No frame variants yet.</p>
        ) : (
          <div className="divide-y">
            {sortedGroupKeys.map(groupKey => {
              const groupFrames = frameGroups[groupKey];
              const isOpen = openGroups.has(groupKey);
              return (
                <div key={groupKey}>
                  <button
                    className="w-full flex items-center gap-3 px-6 py-3 text-sm font-medium hover:bg-muted/30 transition-colors text-left"
                    onClick={() => toggleGroup(groupKey)}
                  >
                    <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                    {FRAME_GROUP_LABELS[groupKey] ?? groupKey}
                    <span className="ml-auto text-xs font-normal text-muted-foreground">{groupFrames.length} variants</span>
                  </button>
                  {isOpen && (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-muted/20">
                          <th className="w-16 hidden lg:table-cell" />
                          <th className="text-left px-6 py-2 text-xs font-medium text-muted-foreground">H × D</th>
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Price</th>
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Stock</th>
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Status</th>
                          <th className="w-32" />
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {groupFrames.map(f => (
                          <FrameRow
                            key={f.id}
                            frame={f}
                            onSave={(id, price) => updateFrame.mutate({ id, body: { priceEur: price } })}
                            onSaveStock={(id, qty) => updateFrame.mutate({ id, body: { stockQty: qty } })}
                            onToggle={(id, isActive) => updateFrame.mutate({ id, body: { isActive } })}
                            onImageUploaded={(id, url) => updateFrame.mutate({ id, body: { imageUrl: url } })}
                          />
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
      <AddFrameDialog open={addOpen} onClose={() => setAddOpen(false)} onAdd={body => addFrame.mutate(body)} />
    </Card>
  );
}

// ─── Doors section ────────────────────────────────────────────────────────────

function DoorRow({
  door,
  onSave,
  onSaveStock,
  onToggle,
  onImageUploaded,
}: {
  door: CatalogDoorEntry;
  onSave: (id: string, price: number) => void;
  onSaveStock: (id: string, qty: number) => void;
  onToggle: (id: string, isActive: boolean) => void;
  onImageUploaded: (id: string, url: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftPrice, setDraftPrice] = useState(String(door.priceEur));
  const priceRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => { if (editing) priceRef.current?.focus(); }, [editing]);

  function save() {
    const p = parseFloat(draftPrice);
    if (isNaN(p) || p < 0) { toast({ title: "Invalid price", variant: "destructive" }); return; }
    onSave(door.id, p);
    setEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") save();
    if (e.key === "Escape") { setEditing(false); setDraftPrice(String(door.priceEur)); }
  }

  return (
    <tr className={cn("group transition-colors", editing ? "bg-muted/40" : "hover:bg-muted/20", !door.isActive && "opacity-50")}>
      <td className="px-4 py-2.5 hidden lg:table-cell">
        <ImageUploadCell entity="doors" id={door.id} imageUrl={door.imageUrl} onUploaded={url => onImageUploaded(door.id, url)} />
      </td>
      <td className="px-6 py-3 font-medium">{door.panelWidthCm} cm</td>
      <td className="px-4 py-2.5">
        {editing ? (
          <PriceInput value={draftPrice} onChange={setDraftPrice} onKeyDown={handleKeyDown} inputRef={priceRef} />
        ) : (
          <span className="font-semibold">€{door.priceEur}</span>
        )}
      </td>
      <td className="px-4 py-2.5">
        <StockCell value={door.stockQty} onSave={qty => onSaveStock(door.id, qty)} />
      </td>
      <td className="px-4 py-2.5"><ActiveBadge isActive={door.isActive} /></td>
      <td className="px-4 py-2.5 w-32">
        <div className="flex items-center gap-1">
          <RowActions
            editing={editing}
            onEdit={() => { setDraftPrice(String(door.priceEur)); setEditing(true); }}
            onSave={save}
            onCancel={() => { setEditing(false); setDraftPrice(String(door.priceEur)); }}
          />
          <Button
            size="icon" variant="ghost"
            className={cn("h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity",
              door.isActive ? "text-muted-foreground hover:text-red-600" : "text-green-600 opacity-100")}
            title={door.isActive ? "Deactivate" : "Reactivate"}
            onClick={() => onToggle(door.id, !door.isActive)}
          >
            <Power className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );
}

const EMPTY_DOOR_FORM = { style: "plain", colorId: "any", panelWidthCm: "50", priceEur: "" };

function AddDoorDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (data: Omit<CatalogDoorEntry, "id" | "isActive">) => void }) {
  const [form, setForm] = useState(EMPTY_DOOR_FORM);
  const [priceErr, setPriceErr] = useState("");

  useEffect(() => { if (open) { setForm(EMPTY_DOOR_FORM); setPriceErr(""); } }, [open]);

  function set<K extends keyof typeof EMPTY_DOOR_FORM>(k: K, v: string) { setForm(f => ({ ...f, [k]: v })); }

  function handleSubmit() {
    const p = parseFloat(form.priceEur);
    if (isNaN(p) || p < 0) { setPriceErr("Enter a valid price"); return; }
    onAdd({ style: form.style, colorId: form.colorId, panelWidthCm: Number(form.panelWidthCm), priceEur: p, stockQty: 0 });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Add Door Variant</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Style</Label>
              <select className={SELECT_CLS} value={form.style} onChange={e => set("style", e.target.value)}>
                {["plain", "mirror", "glass", "frosted-glass", "wood-effect"].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Panel width (cm)</Label>
              <Input type="number" min={1} value={form.panelWidthCm} onChange={e => set("panelWidthCm", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Color ID</Label>
              <Input value={form.colorId} onChange={e => set("colorId", e.target.value)} placeholder="e.g. white" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Price (€)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">€</span>
                <Input className="pl-7" type="number" min={0} value={form.priceEur} onChange={e => set("priceEur", e.target.value)} />
              </div>
              {priceErr && <p className="text-xs text-destructive">{priceErr}</p>}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit}><Plus className="h-3.5 w-3.5 mr-1.5" />Add door</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const DOOR_STYLE_ORDER = ['plain', 'mirror', 'glass', 'frosted-glass', 'wood-effect'];
const DOOR_STYLE_LABELS: Record<string, string> = {
  plain: 'Plain',
  mirror: 'Mirror',
  glass: 'Glass',
  'frosted-glass': 'Frosted Glass',
  'wood-effect': 'Wood Effect',
};

function DoorsSection() {
  const [addOpen, setAddOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set(DOOR_STYLE_ORDER));
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery<{ data: CatalogDoorEntry[] }>({
    queryKey: ["/api/admin/catalog/doors"],
  });

  const updateDoor = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Omit<CatalogDoorEntry, "id">> }) =>
      apiRequest("PUT", `/api/admin/catalog/doors/${id}`, body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/doors"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/doors"] });
    },
    onError: () => toast({ title: "Update failed", variant: "destructive" }),
  });

  const addDoor = useMutation({
    mutationFn: (body: Omit<CatalogDoorEntry, "id" | "isActive">) =>
      apiRequest("POST", "/api/admin/catalog/doors", body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/doors"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/doors"] });
      toast({ title: "Door added" });
    },
    onError: () => toast({ title: "Failed to add door", variant: "destructive" }),
  });

  const doors = data?.data ?? [];

  const doorGroups = doors.reduce((acc, d) => {
    if (!acc[d.style]) acc[d.style] = [];
    acc[d.style].push(d);
    return acc;
  }, {} as Record<string, CatalogDoorEntry[]>);

  const sortedGroupKeys = DOOR_STYLE_ORDER.filter(s => doorGroups[s]);

  function toggleGroup(key: string) {
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  return (
    <Card>
      <div className="flex items-center gap-2.5 px-6 py-4 border-b">
        <DoorOpen className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-semibold text-sm">Doors</h2>
        <span className="ml-auto text-xs text-muted-foreground">{doors.length} variants</span>
        <Button size="sm" variant="outline" className="ml-3 h-7 text-xs" onClick={() => setAddOpen(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" />Add
        </Button>
      </div>
      <CardContent className="p-0">
        {isLoading ? <SectionLoading /> : isError ? <SectionError onRetry={refetch} /> : doors.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">No door variants yet.</p>
        ) : (
          <div className="divide-y">
            {sortedGroupKeys.map(groupKey => {
              const groupDoors = doorGroups[groupKey];
              const isOpen = openGroups.has(groupKey);
              return (
                <div key={groupKey}>
                  <button
                    className="w-full flex items-center gap-3 px-6 py-3 text-sm font-medium hover:bg-muted/30 transition-colors text-left"
                    onClick={() => toggleGroup(groupKey)}
                  >
                    <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                    {DOOR_STYLE_LABELS[groupKey] ?? groupKey}
                    <span className="ml-auto text-xs font-normal text-muted-foreground">{groupDoors.length} variants</span>
                  </button>
                  {isOpen && (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-muted/20">
                          <th className="w-16 hidden lg:table-cell" />
                          <th className="text-left px-6 py-2 text-xs font-medium text-muted-foreground">Panel width</th>
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Price</th>
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Stock</th>
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Status</th>
                          <th className="w-32" />
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {groupDoors.map(d => (
                          <DoorRow
                            key={d.id}
                            door={d}
                            onSave={(id, price) => updateDoor.mutate({ id, body: { priceEur: price } })}
                            onSaveStock={(id, qty) => updateDoor.mutate({ id, body: { stockQty: qty } })}
                            onToggle={(id, isActive) => updateDoor.mutate({ id, body: { isActive } })}
                            onImageUploaded={(id, url) => updateDoor.mutate({ id, body: { imageUrl: url } })}
                          />
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
      <AddDoorDialog open={addOpen} onClose={() => setAddOpen(false)} onAdd={body => addDoor.mutate(body)} />
    </Card>
  );
}

// ─── Handles section ──────────────────────────────────────────────────────────

function HandleRow({
  handle,
  onSave,
  onSaveStock,
  onToggle,
  onImageUploaded,
}: {
  handle: CatalogHandleEntry;
  onSave: (id: string, price: number) => void;
  onSaveStock: (id: string, qty: number) => void;
  onToggle: (id: string, isActive: boolean) => void;
  onImageUploaded: (id: string, url: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftPrice, setDraftPrice] = useState(String(handle.price));
  const priceRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => { if (editing) priceRef.current?.focus(); }, [editing]);

  function save() {
    const p = parseFloat(draftPrice);
    if (isNaN(p) || p < 0) { toast({ title: "Invalid price", variant: "destructive" }); return; }
    onSave(handle.id, p);
    setEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") save();
    if (e.key === "Escape") { setEditing(false); setDraftPrice(String(handle.price)); }
  }

  return (
    <tr className={cn("group transition-colors", editing ? "bg-muted/40" : "hover:bg-muted/20", !handle.isActive && "opacity-50")}>
      <td className="px-4 py-2.5 hidden lg:table-cell">
        <ImageUploadCell entity="handles" id={handle.id} imageUrl={handle.imageUrl} onUploaded={url => onImageUploaded(handle.id, url)} />
      </td>
      <td className="px-6 py-3 font-medium">{handle.name}</td>
      <td className="px-4 py-3 text-xs text-muted-foreground hidden sm:table-cell">{handle.description}</td>
      <td className="px-4 py-3 text-xs text-muted-foreground hidden md:table-cell">
        {handle.lengthMm ? `${handle.lengthMm} mm` : "—"}
      </td>
      <td className="px-4 py-2.5">
        {editing ? (
          <PriceInput value={draftPrice} onChange={setDraftPrice} onKeyDown={handleKeyDown} inputRef={priceRef} />
        ) : (
          <span className="font-semibold">{handle.price === 0 ? "Free" : `€${handle.price}`}</span>
        )}
      </td>
      <td className="px-4 py-2.5">
        <StockCell value={handle.stockQty} onSave={qty => onSaveStock(handle.id, qty)} />
      </td>
      <td className="px-4 py-2.5"><ActiveBadge isActive={handle.isActive} /></td>
      <td className="px-4 py-2.5 w-32">
        <div className="flex items-center gap-1">
          <RowActions
            editing={editing}
            onEdit={() => { setDraftPrice(String(handle.price)); setEditing(true); }}
            onSave={save}
            onCancel={() => { setEditing(false); setDraftPrice(String(handle.price)); }}
          />
          <Button
            size="icon" variant="ghost"
            className={cn("h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity",
              handle.isActive ? "text-muted-foreground hover:text-red-600" : "text-green-600 opacity-100")}
            title={handle.isActive ? "Deactivate" : "Reactivate"}
            onClick={() => onToggle(handle.id, !handle.isActive)}
          >
            <Power className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );
}

const EMPTY_HANDLE_FORM = { name: "", description: "", lengthMm: "", colors: "", price: "" };

function AddHandleDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (data: Omit<CatalogHandleEntry, "id" | "isActive">) => void }) {
  const [form, setForm] = useState(EMPTY_HANDLE_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof EMPTY_HANDLE_FORM, string>>>({});
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { setForm(EMPTY_HANDLE_FORM); setErrors({}); setTimeout(() => nameRef.current?.focus(), 50); } }, [open]);

  function set<K extends keyof typeof EMPTY_HANDLE_FORM>(k: K, v: string) {
    setForm(f => ({ ...f, [k]: v }));
    setErrors(e => ({ ...e, [k]: undefined }));
  }

  function validate() {
    const errs: Partial<Record<keyof typeof EMPTY_HANDLE_FORM, string>> = {};
    if (!form.name.trim()) errs.name = "Name is required.";
    const p = parseFloat(form.price);
    if (form.price === "" || isNaN(p) || p < 0) errs.price = "Enter a valid price.";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSubmit() {
    if (!validate()) return;
    onAdd({
      name: form.name.trim(),
      description: form.description.trim(),
      lengthMm: form.lengthMm ? parseInt(form.lengthMm, 10) : undefined,
      availableColors: form.colors.split(",").map(c => c.trim()).filter(Boolean),
      price: parseFloat(form.price),
      stockQty: 0,
    });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Add Handle</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Name</Label>
            <Input ref={nameRef} value={form.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Bar Handle Large" />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Description</Label>
            <Input value={form.description} onChange={e => set("description", e.target.value)} placeholder="e.g. 256mm wide bar" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Length (mm) <span className="text-muted-foreground text-[11px]">optional</span></Label>
              <Input type="number" min={0} value={form.lengthMm} onChange={e => set("lengthMm", e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Price (€)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">€</span>
                <Input className="pl-7" type="number" min={0} value={form.price} onChange={e => set("price", e.target.value)} />
              </div>
              {errors.price && <p className="text-xs text-destructive">{errors.price}</p>}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Colors <span className="text-muted-foreground text-[11px]">(comma-separated)</span></Label>
            <Input value={form.colors} onChange={e => set("colors", e.target.value)} placeholder="silver, black, brass" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit}><Plus className="h-3.5 w-3.5 mr-1.5" />Add handle</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function HandlesSection() {
  const [addOpen, setAddOpen] = useState(false);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery<{ data: CatalogHandleEntry[] }>({
    queryKey: ["/api/admin/catalog/handles"],
  });

  const updateHandle = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Omit<CatalogHandleEntry, "id">> }) =>
      apiRequest("PUT", `/api/admin/catalog/handles/${id}`, body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/handles"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/handles"] });
    },
    onError: () => toast({ title: "Update failed", variant: "destructive" }),
  });

  const addHandle = useMutation({
    mutationFn: (body: Omit<CatalogHandleEntry, "id" | "isActive">) =>
      apiRequest("POST", "/api/admin/catalog/handles", body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/handles"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/handles"] });
      toast({ title: "Handle added" });
    },
    onError: () => toast({ title: "Failed to add handle", variant: "destructive" }),
  });

  const handles = data?.data ?? [];

  return (
    <Card>
      <div className="flex items-center gap-2.5 px-6 py-4 border-b">
        <Grip className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-semibold text-sm">Handles</h2>
        <span className="ml-auto text-xs text-muted-foreground">{handles.length} variants</span>
        <Button size="sm" variant="outline" className="ml-3 h-7 text-xs" onClick={() => setAddOpen(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" />Add
        </Button>
      </div>
      <CardContent className="p-0">
        {isLoading ? <SectionLoading /> : isError ? <SectionError onRetry={refetch} /> : handles.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">No handle variants yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/30">
                <th className="w-16 hidden lg:table-cell" />
                <th className="text-left px-6 py-2.5 text-xs font-medium text-muted-foreground">Name</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Description</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Length</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Price</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Stock</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                <th className="w-32" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {handles.map(h => (
                <HandleRow
                  key={h.id}
                  handle={h}
                  onSave={(id, price) => updateHandle.mutate({ id, body: { price } })}
                  onSaveStock={(id, qty) => updateHandle.mutate({ id, body: { stockQty: qty } })}
                  onToggle={(id, isActive) => updateHandle.mutate({ id, body: { isActive } })}
                  onImageUploaded={(id, url) => updateHandle.mutate({ id, body: { imageUrl: url } })}
                />
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
      <AddHandleDialog open={addOpen} onClose={() => setAddOpen(false)} onAdd={body => addHandle.mutate(body)} />
    </Card>
  );
}

// ─── Interiors section ────────────────────────────────────────────────────────

function InteriorRow({
  item,
  onSave,
  onSaveStock,
  onToggle,
  onImageUploaded,
}: {
  item: CatalogInteriorEntry;
  onSave: (id: string, price: number) => void;
  onSaveStock: (id: string, qty: number) => void;
  onToggle: (id: string, isActive: boolean) => void;
  onImageUploaded: (id: string, url: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftPrice, setDraftPrice] = useState(String(item.priceEur));
  const priceRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => { if (editing) priceRef.current?.focus(); }, [editing]);

  function save() {
    const p = parseFloat(draftPrice);
    if (isNaN(p) || p < 0) { toast({ title: "Invalid price", variant: "destructive" }); return; }
    onSave(item.id, p);
    setEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") save();
    if (e.key === "Escape") { setEditing(false); setDraftPrice(String(item.priceEur)); }
  }

  return (
    <tr className={cn("group transition-colors", editing ? "bg-muted/40" : "hover:bg-muted/20", !item.isActive && "opacity-50")}>
      <td className="px-4 py-2.5 hidden lg:table-cell">
        <ImageUploadCell entity="interiors" id={item.id} imageUrl={item.imageUrl} onUploaded={url => onImageUploaded(item.id, url)} />
      </td>
      <td className="px-6 py-3 font-medium capitalize">{item.itemType.replace(/-/g, " ")}</td>
      <td className="px-4 py-2.5">
        {editing ? (
          <PriceInput value={draftPrice} onChange={setDraftPrice} onKeyDown={handleKeyDown} inputRef={priceRef} />
        ) : (
          <span className="font-semibold">€{item.priceEur}</span>
        )}
      </td>
      <td className="px-4 py-2.5">
        <StockCell value={item.stockQty} onSave={qty => onSaveStock(item.id, qty)} />
      </td>
      <td className="px-4 py-2.5"><ActiveBadge isActive={item.isActive} /></td>
      <td className="px-4 py-2.5 w-32">
        <div className="flex items-center gap-1">
          <RowActions
            editing={editing}
            onEdit={() => { setDraftPrice(String(item.priceEur)); setEditing(true); }}
            onSave={save}
            onCancel={() => { setEditing(false); setDraftPrice(String(item.priceEur)); }}
          />
          <Button
            size="icon" variant="ghost"
            className={cn("h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity",
              item.isActive ? "text-muted-foreground hover:text-red-600" : "text-green-600 opacity-100")}
            title={item.isActive ? "Deactivate" : "Reactivate"}
            onClick={() => onToggle(item.id, !item.isActive)}
          >
            <Power className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );
}

const EMPTY_INTERIOR_FORM = { itemType: "", priceEur: "" };

function AddInteriorDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (data: Omit<CatalogInteriorEntry, "id" | "isActive">) => void }) {
  const [form, setForm] = useState(EMPTY_INTERIOR_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof typeof EMPTY_INTERIOR_FORM, string>>>({});
  const typeRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { setForm(EMPTY_INTERIOR_FORM); setErrors({}); setTimeout(() => typeRef.current?.focus(), 50); } }, [open]);

  function validate() {
    const errs: Partial<Record<keyof typeof EMPTY_INTERIOR_FORM, string>> = {};
    if (!form.itemType.trim()) errs.itemType = "Required.";
    const p = parseFloat(form.priceEur);
    if (form.priceEur === "" || isNaN(p) || p < 0) errs.priceEur = "Enter a valid price.";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSubmit() {
    if (!validate()) return;
    onAdd({ itemType: form.itemType.trim().toLowerCase().replace(/\s+/g, "-"), priceEur: parseFloat(form.priceEur), stockQty: 0 });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-xs">
        <DialogHeader><DialogTitle>Add Interior Item</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Item type</Label>
            <Input ref={typeRef} value={form.itemType} onChange={e => setForm(f => ({ ...f, itemType: e.target.value }))} placeholder="e.g. shoe-shelf" />
            {errors.itemType && <p className="text-xs text-destructive">{errors.itemType}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Price (€)</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">€</span>
              <Input className="pl-7" type="number" min={0} value={form.priceEur} onChange={e => setForm(f => ({ ...f, priceEur: e.target.value }))} />
            </div>
            {errors.priceEur && <p className="text-xs text-destructive">{errors.priceEur}</p>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit}><Plus className="h-3.5 w-3.5 mr-1.5" />Add item</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InteriorsSection() {
  const [addOpen, setAddOpen] = useState(false);
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery<{ data: CatalogInteriorEntry[] }>({
    queryKey: ["/api/admin/catalog/interiors"],
  });

  const updateInterior = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Omit<CatalogInteriorEntry, "id">> }) =>
      apiRequest("PUT", `/api/admin/catalog/interiors/${id}`, body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/interiors"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/interiors"] });
    },
    onError: () => toast({ title: "Update failed", variant: "destructive" }),
  });

  const addInterior = useMutation({
    mutationFn: (body: Omit<CatalogInteriorEntry, "id" | "isActive">) =>
      apiRequest("POST", "/api/admin/catalog/interiors", body).then(r => r.json()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/catalog/interiors"] });
      qc.invalidateQueries({ queryKey: ["/api/catalog/interiors"] });
      toast({ title: "Interior item added" });
    },
    onError: () => toast({ title: "Failed to add item", variant: "destructive" }),
  });

  const items = data?.data ?? [];

  return (
    <Card>
      <div className="flex items-center gap-2.5 px-6 py-4 border-b">
        <LayoutGrid className="h-4 w-4 text-muted-foreground" />
        <h2 className="font-semibold text-sm">Interiors</h2>
        <span className="ml-auto text-xs text-muted-foreground">{items.length} variants</span>
        <Button size="sm" variant="outline" className="ml-3 h-7 text-xs" onClick={() => setAddOpen(true)}>
          <Plus className="h-3.5 w-3.5 mr-1" />Add
        </Button>
      </div>
      <CardContent className="p-0">
        {isLoading ? <SectionLoading /> : isError ? <SectionError onRetry={refetch} /> : items.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-muted-foreground">No interior items yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/30">
                <th className="w-16 hidden lg:table-cell" />
                <th className="text-left px-6 py-2.5 text-xs font-medium text-muted-foreground">Item type</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Price</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Stock</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                <th className="w-32" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map(item => (
                <InteriorRow
                  key={item.id}
                  item={item}
                  onSave={(id, price) => updateInterior.mutate({ id, body: { priceEur: price } })}
                  onSaveStock={(id, qty) => updateInterior.mutate({ id, body: { stockQty: qty } })}
                  onToggle={(id, isActive) => updateInterior.mutate({ id, body: { isActive } })}
                  onImageUploaded={(id, url) => updateInterior.mutate({ id, body: { imageUrl: url } })}
                />
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
      <AddInteriorDialog open={addOpen} onClose={() => setAddOpen(false)} onAdd={body => addInterior.mutate(body)} />
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminProducts() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold">Products</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage catalog variants. Changes appear in the configurator immediately.
        </p>
      </div>
      <FramesSection />
      <DoorsSection />
      <HandlesSection />
      <InteriorsSection />
    </div>
  );
}
