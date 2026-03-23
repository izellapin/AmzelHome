import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, jsonb, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// ─── Persisted wardrobe configurations ───────────────────────────────────────
export const wardrobeConfigurationsTable = pgTable("wardrobe_configurations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id"),
  buildState: jsonb("build_state").notNull(),
  name: text("name"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const insertConfigurationSchema = z.object({
  name: z.string().optional(),
  buildState: z.unknown(),
  userId: z.string().optional(),
});

export const updateConfigurationSchema = z.object({
  name: z.string().optional(),
  buildState: z.unknown().optional(),
});

/** Server-side Configuration entity (wraps BuildState with metadata). */
export type Configuration = {
  id: string;
  userId: string | null;
  buildState: BuildState;
  name: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

// ─── Orders ───────────────────────────────────────────────────────────────────

export type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'fulfilled';

export const ordersTable = pgTable("orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  configurationId: varchar("configuration_id"),
  totalEur: decimal("total_eur", { precision: 10, scale: 2 }).notNull(),
  status: text("status").notNull().default("pending"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  customerEmail: text("customer_email").notNull(),
  shippingAddress: jsonb("shipping_address").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export interface ShippingAddress {
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  postcode: string;
  country: string;
}

export interface Order {
  id: string;
  configurationId: string | null;
  totalEur: number;
  status: OrderStatus;
  stripePaymentIntentId: string | null;
  customerEmail: string;
  shippingAddress: ShippingAddress;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

// ─── Product catalog tables ───────────────────────────────────────────────────
export const catalogFramesTable = pgTable("catalog_frames", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  widthCm: decimal("width_cm", { precision: 6, scale: 2 }).notNull(),
  heightCm: decimal("height_cm", { precision: 6, scale: 2 }).notNull(),
  depthCm: decimal("depth_cm", { precision: 6, scale: 2 }).notNull(),
  priceEur: decimal("price_eur", { precision: 10, scale: 2 }).notNull(),
  frameType: text("frame_type").notNull(),
  stockQty: integer("stock_qty").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const catalogDoorsTable = pgTable("catalog_doors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  style: text("style").notNull(),
  colorId: text("color_id").notNull(),
  panelWidthCm: decimal("panel_width_cm", { precision: 6, scale: 2 }).notNull(),
  priceEur: decimal("price_eur", { precision: 10, scale: 2 }).notNull(),
  stockQty: integer("stock_qty").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const catalogHandlesTable = pgTable("catalog_handles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  handleType: text("handle_type").notNull(),
  name: text("name").notNull().default(''),
  description: text("description").notNull().default(''),
  availableColors: jsonb("available_colors").$type<string[]>().notNull().default([]),
  colorId: text("color_id"),
  lengthMm: integer("length_mm"),
  priceEur: decimal("price_eur", { precision: 10, scale: 2 }).notNull(),
  stockQty: integer("stock_qty").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const catalogInteriorsTable = pgTable("catalog_interiors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  itemType: text("item_type").notNull(),
  priceEur: decimal("price_eur", { precision: 10, scale: 2 }).notNull(),
  stockQty: integer("stock_qty").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const catalogColorsTable = pgTable("catalog_colors", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  hex: text("hex").notNull(),
  priceModifier: decimal("price_modifier", { precision: 6, scale: 2 }).notNull().default("0"),
  appliesTo: jsonb("applies_to").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export type Cm = number;

export type Depth = 35 | 58;
export type Height = 201 | 236;
export type Width = 50 | 75 | 100;

export type FrameType = 'regular' | 'corner';
export type DoorType = 'hinged' | 'sliding';
/** @deprecated use CatalogHandle.id from shared/catalog.ts — kept for legacy static catalog references */
export type HandleType = string;
/** @deprecated use string — kept for legacy references */
export type HandleColor = string;

export interface HandleDefinition {
  id: string;
  name: string;
  description: string;
  lengthMm?: number;
  availableColors: string[];
  price: number;
}

export interface FrameBase {
  id: string;
  type: FrameType;
  depth: Depth;
  height: Height;
  /** Color id from CatalogColor — defaults are 'white' | 'beige' | 'gray' | 'dark-gray' */
  color: string;
  x: number;
  /** Which wall this frame is mounted on. 'front' (default) = X axis; 'left-side' / 'right-side' = Z axis from respective corner. */
  wall?: 'front' | 'left-side' | 'right-side';
}

export interface RegularFrame extends FrameBase {
  type: 'regular';
  width: Width;
}

export interface CornerFrame extends FrameBase {
  type: 'corner';
  orientation: 'left' | 'right';
}

// Corner frame geometry constant: the fixed front-face width (53 cm / 20⅞")
// The total spatial footprint = CORNER_FRAME_BASE_WIDTH + selectedDepth
export const CORNER_FRAME_BASE_WIDTH = 53 as const;

/** Total width a corner frame occupies (front face + arm depth). */
export function getCornerFrameWidth(depth: number): number {
  return CORNER_FRAME_BASE_WIDTH + depth;
}

export type Frame = RegularFrame | CornerFrame;

export interface Door {
  id: string;
  frameId: string;
  type: DoorType;
  panelWidth?: number;  // cm — 25 | 50; determined by frame width
  hinge?: 'left' | 'right';
  style: 'plain' | 'mirror' | 'glass' | 'frosted-glass' | 'wood-effect';
  /** Color id from CatalogColor — defaults are 'white' | 'beige' | 'gray' | 'black' | 'dark-gray' */
  color: string;
  /** For type='sliding': all frame ids covered by this sliding pair, in order. */
  spanFrameIds?: string[];
}

export interface Handle {
  id: string;
  doorId: string;
  /** CatalogHandle.id */
  type: string;
  /** Color name/id available in that handle's availableColors list */
  color: string;
}

export type InteriorItemType = 'shelf' | 'drawer' | 'rail' | 'basket' | 'shoe-shelf' | 'pull-out-tray';

export interface InteriorItem {
  id: string;
  frameId: string;
  kind: InteriorItemType;
  y: number;
  width: Width | Cm;
  depth: Depth;
}

export type BuildStep = 'frames' | 'doors' | 'handles' | 'interiors';

export interface BuildState {
  step: BuildStep;
  frames: Frame[];
  doors: Door[];
  handles: Handle[];
  interiors: InteriorItem[];
  totalWidthCm: number;
  globalHeight: Height;
  globalDepth: Depth;
}

export interface WardrobeConfiguration {
  buildState: BuildState;
}

export type ProductType = 'wardrobe';

export type ConfiguredProduct = {
  id: string;
  productType: ProductType;
  configuration: WardrobeConfiguration;
  basePrice: number;
  totalPrice: number;
};

export type CartItem = {
  id: string;
  product: ConfiguredProduct;
  quantity: number;
};
