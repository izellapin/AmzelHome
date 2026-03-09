import { type User, type InsertUser, type Configuration, type BuildState, type Order, type OrderStatus, type ShippingAddress } from "@shared/schema";
import { DEFAULT_COLORS, DEFAULT_HANDLES } from "@shared/catalog";
import { FRAME_PRICES, CORNER_FRAME_PRICES, DOOR_PRICES, INTERIOR_PRICES } from "@shared/pricing";
import { randomUUID } from "crypto";

// ─── Catalog entity types ─────────────────────────────────────────────────────

export interface CatalogFrameEntry {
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

export interface CatalogDoorEntry {
  id: string;
  style: string;
  colorId: string;
  panelWidthCm: number;
  priceEur: number;
  stockQty: number;
  isActive: boolean;
  imageUrl?: string;
}

export interface CatalogHandleEntry {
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

export interface CatalogInteriorEntry {
  id: string;
  itemType: string;
  priceEur: number;
  stockQty: number;
  isActive: boolean;
  imageUrl?: string;
}

export interface CatalogColorEntry {
  id: string;
  name: string;
  hex: string;
  priceModifier: number;
  appliesTo: string[];
  isActive: boolean;
}

// ─── IStorage interface ───────────────────────────────────────────────────────

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Orders
  createOrder(data: { configurationId?: string; totalEur: number; customerEmail: string; shippingAddress: ShippingAddress; stripePaymentIntentId?: string }): Promise<Order>;
  getOrder(id: string): Promise<Order | undefined>;
  updateOrderStatus(id: string, status: OrderStatus, stripePaymentIntentId?: string): Promise<Order | undefined>;
  listOrders(filter?: { status?: OrderStatus }): Promise<Order[]>;

  // Configurations
  createConfiguration(data: { buildState: BuildState; name?: string; userId?: string }): Promise<Configuration>;
  getConfiguration(id: string): Promise<Configuration | undefined>;
  updateConfiguration(id: string, data: { buildState?: BuildState; name?: string }): Promise<Configuration | undefined>;
  listConfigurations(userId?: string): Promise<Configuration[]>;
  deleteConfiguration(id: string): Promise<boolean>;

  // Catalog: Frames (admin)
  getCatalogFrames(includeInactive?: boolean): Promise<CatalogFrameEntry[]>;
  createCatalogFrame(data: Omit<CatalogFrameEntry, 'id' | 'isActive'>): Promise<CatalogFrameEntry>;
  updateCatalogFrame(id: string, data: Partial<Omit<CatalogFrameEntry, 'id'>>): Promise<CatalogFrameEntry | undefined>;
  deleteCatalogFrame(id: string): Promise<boolean>;

  // Catalog: Doors (admin)
  getCatalogDoors(includeInactive?: boolean): Promise<CatalogDoorEntry[]>;
  createCatalogDoor(data: Omit<CatalogDoorEntry, 'id' | 'isActive'>): Promise<CatalogDoorEntry>;
  updateCatalogDoor(id: string, data: Partial<Omit<CatalogDoorEntry, 'id'>>): Promise<CatalogDoorEntry | undefined>;
  deleteCatalogDoor(id: string): Promise<boolean>;

  // Catalog: Handles (admin)
  getCatalogHandles(includeInactive?: boolean): Promise<CatalogHandleEntry[]>;
  createCatalogHandle(data: Omit<CatalogHandleEntry, 'id' | 'isActive'>): Promise<CatalogHandleEntry>;
  updateCatalogHandle(id: string, data: Partial<Omit<CatalogHandleEntry, 'id'>>): Promise<CatalogHandleEntry | undefined>;
  deleteCatalogHandle(id: string): Promise<boolean>;

  // Catalog: Interiors (admin)
  getCatalogInteriors(includeInactive?: boolean): Promise<CatalogInteriorEntry[]>;
  createCatalogInterior(data: Omit<CatalogInteriorEntry, 'id' | 'isActive'>): Promise<CatalogInteriorEntry>;
  updateCatalogInterior(id: string, data: Partial<Omit<CatalogInteriorEntry, 'id'>>): Promise<CatalogInteriorEntry | undefined>;
  deleteCatalogInterior(id: string): Promise<boolean>;

  // Catalog: Colors (admin)
  getCatalogColors(includeInactive?: boolean): Promise<CatalogColorEntry[]>;
  createCatalogColor(data: Omit<CatalogColorEntry, 'isActive'>): Promise<CatalogColorEntry>;
  updateCatalogColor(id: string, data: Partial<Omit<CatalogColorEntry, 'id'>>): Promise<CatalogColorEntry | undefined>;
  deleteCatalogColor(id: string): Promise<boolean>;

  // Catalog: Image upload (admin)
  setCatalogImage(entity: 'frames' | 'doors' | 'handles' | 'interiors', id: string, imageUrl: string): Promise<boolean>;
}

// ─── MemStorage ───────────────────────────────────────────────────────────────

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private orders: Map<string, Order>;
  private configurations: Map<string, Configuration>;
  private catalogFrames: Map<string, CatalogFrameEntry>;
  private catalogDoors: Map<string, CatalogDoorEntry>;
  private catalogHandles: Map<string, CatalogHandleEntry>;
  private catalogInteriors: Map<string, CatalogInteriorEntry>;
  private catalogColors: Map<string, CatalogColorEntry>;

  constructor() {
    this.users = new Map();
    this.orders = new Map();
    this.configurations = new Map();
    this.catalogFrames = new Map();
    this.catalogDoors = new Map();
    this.catalogHandles = new Map();
    this.catalogInteriors = new Map();
    this.catalogColors = new Map();

    this._seedAdmin();
    this._seedCatalog();
  }

  private _seedAdmin() {
    const id = 'admin-user';
    this.users.set(id, { id, username: 'admin', password: 'admin', isAdmin: true });
  }

  private _seedCatalog() {
    // Frames from FRAME_PRICES + CORNER_FRAME_PRICES
    for (const [width, byHeight] of Object.entries(FRAME_PRICES) as [string, Record<string, Record<string, number>>][]) {
      for (const [height, byDepth] of Object.entries(byHeight)) {
        for (const [depth, price] of Object.entries(byDepth)) {
          const id = `regular-${width}-${height}-${depth}`;
          this.catalogFrames.set(id, { id, widthCm: Number(width), heightCm: Number(height), depthCm: Number(depth), priceEur: price, frameType: 'regular', stockQty: 0, isActive: true });
        }
      }
    }
    for (const [height, byDepth] of Object.entries(CORNER_FRAME_PRICES) as [string, Record<string, number>][]) {
      for (const [depth, price] of Object.entries(byDepth)) {
        const id = `corner-${height}-${depth}`;
        this.catalogFrames.set(id, { id, widthCm: 53, heightCm: Number(height), depthCm: Number(depth), priceEur: price, frameType: 'corner', stockQty: 0, isActive: true });
      }
    }

    // Doors from DOOR_PRICES
    for (const [key, price] of Object.entries(DOOR_PRICES)) {
      const parts = key.split('-');
      const panelWidth = Number(parts[parts.length - 1]);
      const style = parts.slice(0, -1).join('-');
      this.catalogDoors.set(key, { id: key, style, colorId: 'any', panelWidthCm: panelWidth, priceEur: price, stockQty: 0, isActive: true });
    }

    // Handles from DEFAULT_HANDLES
    for (const h of DEFAULT_HANDLES) {
      this.catalogHandles.set(h.id, { ...h, stockQty: 0, isActive: true });
    }

    // Interiors from INTERIOR_PRICES
    for (const [itemType, price] of Object.entries(INTERIOR_PRICES)) {
      this.catalogInteriors.set(itemType, { id: itemType, itemType, priceEur: price, stockQty: 0, isActive: true });
    }

    // Colors from DEFAULT_COLORS
    for (const c of DEFAULT_COLORS) {
      this.catalogColors.set(c.id, { ...c, isActive: true });
    }
  }

  // ─── Users ─────────────────────────────────────────────────────────────────

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => u.username === username);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id, isAdmin: false };
    this.users.set(id, user);
    return user;
  }

  // ─── Orders ────────────────────────────────────────────────────────────────

  async createOrder(data: { configurationId?: string; totalEur: number; customerEmail: string; shippingAddress: ShippingAddress; stripePaymentIntentId?: string }): Promise<Order> {
    const id = randomUUID();
    const now = new Date();
    const order: Order = {
      id,
      configurationId: data.configurationId ?? null,
      totalEur: data.totalEur,
      status: 'pending',
      stripePaymentIntentId: data.stripePaymentIntentId ?? null,
      customerEmail: data.customerEmail,
      shippingAddress: data.shippingAddress,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.orders.set(id, order);
    return order;
  }

  async getOrder(id: string): Promise<Order | undefined> {
    const order = this.orders.get(id);
    if (!order || order.deletedAt) return undefined;
    return order;
  }

  async updateOrderStatus(id: string, status: OrderStatus, stripePaymentIntentId?: string): Promise<Order | undefined> {
    const order = this.orders.get(id);
    if (!order || order.deletedAt) return undefined;
    const updated: Order = {
      ...order,
      status,
      ...(stripePaymentIntentId ? { stripePaymentIntentId } : {}),
      updatedAt: new Date(),
    };
    this.orders.set(id, updated);
    return updated;
  }

  async listOrders(filter?: { status?: OrderStatus }): Promise<Order[]> {
    return Array.from(this.orders.values()).filter(o => {
      if (o.deletedAt) return false;
      if (filter?.status && o.status !== filter.status) return false;
      return true;
    }).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  // ─── Configurations ────────────────────────────────────────────────────────

  async createConfiguration(data: { buildState: BuildState; name?: string; userId?: string }): Promise<Configuration> {
    const id = randomUUID();
    const now = new Date();
    const config: Configuration = {
      id,
      userId: data.userId ?? null,
      buildState: data.buildState,
      name: data.name ?? null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.configurations.set(id, config);
    return config;
  }

  async getConfiguration(id: string): Promise<Configuration | undefined> {
    const config = this.configurations.get(id);
    if (!config || config.deletedAt) return undefined;
    return config;
  }

  async updateConfiguration(id: string, data: { buildState?: BuildState; name?: string }): Promise<Configuration | undefined> {
    const config = this.configurations.get(id);
    if (!config || config.deletedAt) return undefined;
    const updated: Configuration = {
      ...config,
      ...(data.buildState !== undefined ? { buildState: data.buildState } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
      updatedAt: new Date(),
    };
    this.configurations.set(id, updated);
    return updated;
  }

  async listConfigurations(userId?: string): Promise<Configuration[]> {
    return Array.from(this.configurations.values()).filter(
      c => !c.deletedAt && (userId == null || c.userId === userId)
    );
  }

  async deleteConfiguration(id: string): Promise<boolean> {
    const config = this.configurations.get(id);
    if (!config || config.deletedAt) return false;
    this.configurations.set(id, { ...config, deletedAt: new Date() });
    return true;
  }

  // ─── Catalog: Frames ───────────────────────────────────────────────────────

  async getCatalogFrames(includeInactive = false): Promise<CatalogFrameEntry[]> {
    return Array.from(this.catalogFrames.values()).filter(f => includeInactive || f.isActive);
  }

  async createCatalogFrame(data: Omit<CatalogFrameEntry, 'id' | 'isActive'>): Promise<CatalogFrameEntry> {
    const id = `frame-${randomUUID()}`;
    const entry: CatalogFrameEntry = { ...data, id, isActive: true };
    this.catalogFrames.set(id, entry);
    return entry;
  }

  async updateCatalogFrame(id: string, data: Partial<Omit<CatalogFrameEntry, 'id'>>): Promise<CatalogFrameEntry | undefined> {
    const entry = this.catalogFrames.get(id);
    if (!entry) return undefined;
    const updated = { ...entry, ...data };
    this.catalogFrames.set(id, updated);
    return updated;
  }

  async deleteCatalogFrame(id: string): Promise<boolean> {
    const entry = this.catalogFrames.get(id);
    if (!entry) return false;
    this.catalogFrames.set(id, { ...entry, isActive: false });
    return true;
  }

  // ─── Catalog: Doors ────────────────────────────────────────────────────────

  async getCatalogDoors(includeInactive = false): Promise<CatalogDoorEntry[]> {
    return Array.from(this.catalogDoors.values()).filter(d => includeInactive || d.isActive);
  }

  async createCatalogDoor(data: Omit<CatalogDoorEntry, 'id' | 'isActive'>): Promise<CatalogDoorEntry> {
    const id = `door-${randomUUID()}`;
    const entry: CatalogDoorEntry = { ...data, id, isActive: true };
    this.catalogDoors.set(id, entry);
    return entry;
  }

  async updateCatalogDoor(id: string, data: Partial<Omit<CatalogDoorEntry, 'id'>>): Promise<CatalogDoorEntry | undefined> {
    const entry = this.catalogDoors.get(id);
    if (!entry) return undefined;
    const updated = { ...entry, ...data };
    this.catalogDoors.set(id, updated);
    return updated;
  }

  async deleteCatalogDoor(id: string): Promise<boolean> {
    const entry = this.catalogDoors.get(id);
    if (!entry) return false;
    this.catalogDoors.set(id, { ...entry, isActive: false });
    return true;
  }

  // ─── Catalog: Handles ──────────────────────────────────────────────────────

  async getCatalogHandles(includeInactive = false): Promise<CatalogHandleEntry[]> {
    return Array.from(this.catalogHandles.values()).filter(h => includeInactive || h.isActive);
  }

  async createCatalogHandle(data: Omit<CatalogHandleEntry, 'id' | 'isActive'>): Promise<CatalogHandleEntry> {
    const id = `handle-${randomUUID()}`;
    const entry: CatalogHandleEntry = { ...data, id, isActive: true };
    this.catalogHandles.set(id, entry);
    return entry;
  }

  async updateCatalogHandle(id: string, data: Partial<Omit<CatalogHandleEntry, 'id'>>): Promise<CatalogHandleEntry | undefined> {
    const entry = this.catalogHandles.get(id);
    if (!entry) return undefined;
    const updated = { ...entry, ...data };
    this.catalogHandles.set(id, updated);
    return updated;
  }

  async deleteCatalogHandle(id: string): Promise<boolean> {
    const entry = this.catalogHandles.get(id);
    if (!entry) return false;
    this.catalogHandles.set(id, { ...entry, isActive: false });
    return true;
  }

  // ─── Catalog: Interiors ────────────────────────────────────────────────────

  async getCatalogInteriors(includeInactive = false): Promise<CatalogInteriorEntry[]> {
    return Array.from(this.catalogInteriors.values()).filter(i => includeInactive || i.isActive);
  }

  async createCatalogInterior(data: Omit<CatalogInteriorEntry, 'id' | 'isActive'>): Promise<CatalogInteriorEntry> {
    const id = `interior-${randomUUID()}`;
    const entry: CatalogInteriorEntry = { ...data, id, isActive: true };
    this.catalogInteriors.set(id, entry);
    return entry;
  }

  async updateCatalogInterior(id: string, data: Partial<Omit<CatalogInteriorEntry, 'id'>>): Promise<CatalogInteriorEntry | undefined> {
    const entry = this.catalogInteriors.get(id);
    if (!entry) return undefined;
    const updated = { ...entry, ...data };
    this.catalogInteriors.set(id, updated);
    return updated;
  }

  async deleteCatalogInterior(id: string): Promise<boolean> {
    const entry = this.catalogInteriors.get(id);
    if (!entry) return false;
    this.catalogInteriors.set(id, { ...entry, isActive: false });
    return true;
  }

  // ─── Catalog: Colors ───────────────────────────────────────────────────────

  async getCatalogColors(includeInactive = false): Promise<CatalogColorEntry[]> {
    return Array.from(this.catalogColors.values()).filter(c => includeInactive || c.isActive);
  }

  async createCatalogColor(data: Omit<CatalogColorEntry, 'isActive'>): Promise<CatalogColorEntry> {
    const entry: CatalogColorEntry = { ...data, isActive: true };
    this.catalogColors.set(data.id, entry);
    return entry;
  }

  async updateCatalogColor(id: string, data: Partial<Omit<CatalogColorEntry, 'id'>>): Promise<CatalogColorEntry | undefined> {
    const entry = this.catalogColors.get(id);
    if (!entry) return undefined;
    const updated = { ...entry, ...data };
    this.catalogColors.set(id, updated);
    return updated;
  }

  async deleteCatalogColor(id: string): Promise<boolean> {
    const entry = this.catalogColors.get(id);
    if (!entry) return false;
    this.catalogColors.set(id, { ...entry, isActive: false });
    return true;
  }

  // ─── Catalog: Image upload ─────────────────────────────────────────────────

  async setCatalogImage(entity: 'frames' | 'doors' | 'handles' | 'interiors', id: string, imageUrl: string): Promise<boolean> {
    const maps: Record<string, Map<string, { imageUrl?: string }>> = {
      frames: this.catalogFrames as Map<string, CatalogFrameEntry>,
      doors: this.catalogDoors as Map<string, CatalogDoorEntry>,
      handles: this.catalogHandles as Map<string, CatalogHandleEntry>,
      interiors: this.catalogInteriors as Map<string, CatalogInteriorEntry>,
    };
    const map = maps[entity];
    const entry = map?.get(id);
    if (!entry) return false;
    map.set(id, { ...entry, imageUrl });
    return true;
  }
}

export const storage = new MemStorage();
