import { createContext, useContext, useState, useEffect, useRef, type ReactNode } from "react";
import type { CatalogColor, CatalogHandle } from "@shared/catalog";
import { DEFAULT_COLORS, DEFAULT_HANDLES } from "@shared/catalog";

interface CatalogContextType {
  colors: CatalogColor[];
  handles: CatalogHandle[];
  addColor: (c: Omit<CatalogColor, "id">) => void;
  updateColor: (id: string, patch: Partial<Omit<CatalogColor, "id">>) => void;
  addHandle: (h: Omit<CatalogHandle, "id">) => void;
  updateHandle: (id: string, patch: Partial<Omit<CatalogHandle, "id">>) => void;
}

const CatalogContext = createContext<CatalogContextType | null>(null);

const LS_COLORS = "amzel_catalog_colors";
const LS_HANDLES = "amzel_catalog_handles";

function loadOrDefault<T>(key: string, defaults: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : defaults;
  } catch {
    return defaults;
  }
}

function persist(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage unavailable — no-op
  }
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [colors, setColors] = useState<CatalogColor[]>(() =>
    loadOrDefault(LS_COLORS, DEFAULT_COLORS)
  );
  const [handles, setHandles] = useState<CatalogHandle[]>(() =>
    loadOrDefault(LS_HANDLES, DEFAULT_HANDLES)
  );
  const fetchedRef = useRef(false);

  useEffect(() => persist(LS_COLORS, colors), [colors]);
  useEffect(() => persist(LS_HANDLES, handles), [handles]);

  // Fetch live catalog data from API; fall back silently to static defaults if unreachable
  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;

    fetch("/api/catalog/colors")
      .then(r => r.ok ? r.json() : null)
      .then((json: { data: CatalogColor[] } | null) => {
        if (json?.data?.length) setColors(json.data);
      })
      .catch(() => { /* network error — keep static defaults */ });

    fetch("/api/catalog/handles")
      .then(r => r.ok ? r.json() : null)
      .then((json: { data: CatalogHandle[] } | null) => {
        if (json?.data?.length) setHandles(json.data);
      })
      .catch(() => { /* network error — keep static defaults */ });
  }, []);

  function addColor(c: Omit<CatalogColor, "id">) {
    const id = slugify(c.name) || `color-${Date.now()}`;
    setColors((prev) => [...prev, { ...c, id }]);
  }

  function updateColor(id: string, patch: Partial<Omit<CatalogColor, "id">>) {
    setColors((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  }

  function addHandle(h: Omit<CatalogHandle, "id">) {
    const id = slugify(h.name) || `handle-${Date.now()}`;
    setHandles((prev) => [...prev, { ...h, id }]);
  }

  function updateHandle(id: string, patch: Partial<Omit<CatalogHandle, "id">>) {
    setHandles((prev) =>
      prev.map((h) => (h.id === id ? { ...h, ...patch } : h))
    );
  }

  return (
    <CatalogContext.Provider
      value={{ colors, handles, addColor, updateColor, addHandle, updateHandle }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextType {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error("useCatalog must be used within CatalogProvider");
  return ctx;
}
