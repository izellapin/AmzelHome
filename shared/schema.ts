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
export type HandleType = 'bar-small' | 'bar-large' | 'knob-round' | 'knob-square' | 'none';
export type HandleColor = 'silver' | 'black' | 'brass' | 'white';

export interface HandleDefinition {
  id: HandleType;
  name: string;
  description: string;
  lengthMm?: number;
  availableColors: HandleColor[];
  price: number;
}

export interface FrameBase {
  id: string;
  type: FrameType;
  depth: Depth;
  height: Height;
  color: 'white' | 'beige' | 'gray' | 'dark-gray';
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

// Corner frames have a fixed standard width (IKEA PAX corner add-on: 53cm / 20⅞")
export const CORNER_FRAME_WIDTH = 53 as const;

export type Frame = RegularFrame | CornerFrame;

export interface Door {
  id: string;
  frameId: string;
  type: DoorType;
  panelWidth?: number;  // cm — 25 | 50; determined by frame width
  hinge?: 'left' | 'right';
  style: 'plain' | 'mirror' | 'glass' | 'frosted-glass' | 'wood-effect';
  color: 'white' | 'beige' | 'gray' | 'black' | 'dark-gray';
}

export interface Handle {
  id: string;
  doorId: string;
  type: HandleType;
  color: HandleColor;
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
