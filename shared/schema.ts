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

export type WardrobeSize = {
  width: number;
  height: number;
  depth: number;
};

export type KallaxSize = {
  cols: number;
  rows: number;
};

export type ComponentItem = {
  id: string;
  type: 'shelf' | 'drawer' | 'hanging-rail' | 'shoe-rack' | 'kallax-door' | 'kallax-drawer' | 'kallax-basket';
  name: string;
  price: number;
  position?: { row?: number; col?: number; slot?: number };
};

export type ConfiguredProduct = {
  id: string;
  productType: ProductType;
  size: WardrobeSize | KallaxSize;
  components: ComponentItem[];
  basePrice: number;
  totalPrice: number;
};

export type CartItem = {
  id: string;
  product: ConfiguredProduct;
  quantity: number;
};
