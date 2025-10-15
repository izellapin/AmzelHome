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

// Product Types
export type ProductType = 'wardrobe' | 'kallax';

export type CorpType = 'standard' | 'corner';

export type CorpDimensions = {
  width: 50 | 75 | 100;
  height: 201 | 236;
  depth: 35 | 58;
  type: CorpType;
};

export type ComponentPosition = {
  corpId: string;
  slot: number; // vertical position slot (0-based from top)
};

export type ComponentItem = {
  id: string;
  type: 'shelf' | 'drawer' | 'hanging-rail' | 'shoe-rack' | 'kallax-door' | 'kallax-drawer' | 'kallax-basket';
  name: string;
  price: number;
  position?: ComponentPosition;
};

export type Corp = {
  id: string;
  dimensions: CorpDimensions;
  basePrice: number;
  order: number; // position in the wardrobe arrangement (left to right)
};

export type WardrobeConfiguration = {
  corps: Corp[];
  components: ComponentItem[];
};

export type KallaxSize = {
  cols: number;
  rows: number;
};

export type ConfiguredProduct = {
  id: string;
  productType: ProductType;
  configuration: WardrobeConfiguration | { size: KallaxSize; components: ComponentItem[] };
  basePrice: number;
  totalPrice: number;
};

export type CartItem = {
  id: string;
  product: ConfiguredProduct;
  quantity: number;
};
