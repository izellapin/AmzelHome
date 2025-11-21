import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export type Cm = number;

export type Depth = 35 | 58;
export type Height = 201 | 236;
export type Width = 50 | 75 | 100;

export type FrameType = 'regular' | 'corner';
export type DoorType = 'hinged' | 'sliding';
export type HandleType = 'metal' | 'leather' | 'integrated';

export interface FrameBase {
  id: string;
  type: FrameType;
  depth: Depth;
  height: Height;
  color: 'white' | 'beige' | 'gray';
  x: number;
  y: number; // Vertical stacking: 0 = ground level, 201/236 = second row, etc.
}

export interface RegularFrame extends FrameBase {
  type: 'regular';
  width: Width;
}

export interface CornerFrame extends FrameBase {
  type: 'corner';
  orientation: 'left' | 'right';
  width: 50;
}

// Corner frames have a fixed standard width
export const CORNER_FRAME_WIDTH = 100 as const;

export type Frame = RegularFrame | CornerFrame;

export interface Door {
  id: string;
  frameId: string;
  type: DoorType;
  panelWidth?: Width | 50;
  style: 'plain' | 'mirror' | 'glass';
  color: 'white' | 'beige' | 'gray' | 'black';
}

export interface Handle {
  id: string;
  doorId: string;
  type: HandleType;
  color: 'silver' | 'black' | 'brass' | 'leather';
}

export type InteriorItemType = 'shelf' | 'drawer' | 'rail' | 'basket';

export interface InteriorItem {
  id: string;
  frameId: string;
  kind: InteriorItemType;
  y: number;
  width: Width | Cm;
  depth: Depth;
  arm?: '50cm' | '100cm'; // For corner frames: which arm the item belongs to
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
