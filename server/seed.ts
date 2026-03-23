/**
 * Seed script — AmzelHome catalog + admin data.
 *
 * Usage:  DATABASE_URL=postgres://... npm run seed
 *
 * Safe to re-run (INSERT ... ON CONFLICT DO NOTHING).
 */

import { DEFAULT_COLORS, DEFAULT_HANDLES } from "@shared/catalog";
import { FRAME_PRICES, CORNER_FRAME_PRICES, DOOR_PRICES, INTERIOR_PRICES } from "@shared/pricing";
import { db } from "./db";
import {
  users,
  catalogFramesTable,
  catalogDoorsTable,
  catalogHandlesTable,
  catalogInteriorsTable,
  catalogColorsTable,
} from "@shared/schema";
import { sql } from "drizzle-orm";

const log = (msg: string) => process.stdout.write(msg + '\n');

async function seed() {
  log("Seeding AmzelHome database…");

  // ─── Admin user ──────────────────────────────────────────────────────────
  // NOTE: Change the admin password immediately after seeding in production.
  await db.execute(sql`
    INSERT INTO users (id, username, password, is_admin)
    VALUES ('admin-user', 'admin', 'admin', true)
    ON CONFLICT (id) DO NOTHING
  `);
  log("  ✓ admin user");

  // ─── Frames ──────────────────────────────────────────────────────────────
  const frameRows: typeof catalogFramesTable.$inferInsert[] = [];
  for (const [width, byHeight] of Object.entries(FRAME_PRICES) as [string, Record<string, Record<string, number>>][]) {
    for (const [height, byDepth] of Object.entries(byHeight)) {
      for (const [depth, price] of Object.entries(byDepth)) {
        frameRows.push({
          id: `regular-${width}-${height}-${depth}`,
          widthCm: width, heightCm: height, depthCm: depth,
          priceEur: String(price), frameType: "regular", stockQty: 0,
        });
      }
    }
  }
  for (const [height, byDepth] of Object.entries(CORNER_FRAME_PRICES) as [string, Record<string, number>][]) {
    for (const [depth, price] of Object.entries(byDepth)) {
      frameRows.push({
        id: `corner-${height}-${depth}`,
        widthCm: "53", heightCm: height, depthCm: depth,
        priceEur: String(price), frameType: "corner", stockQty: 0,
      });
    }
  }
  for (const batch of chunk(frameRows, 50)) {
    await db.insert(catalogFramesTable).values(batch).onConflictDoNothing();
  }
  log(`  ✓ ${frameRows.length} frame variants`);

  // ─── Doors ───────────────────────────────────────────────────────────────
  const doorRows: typeof catalogDoorsTable.$inferInsert[] = [];
  for (const [key, price] of Object.entries(DOOR_PRICES)) {
    const parts = key.split("-");
    const panelWidth = parts[parts.length - 1];
    const style = parts.slice(0, -1).join("-");
    doorRows.push({ id: key, style, colorId: "any", panelWidthCm: panelWidth, priceEur: String(price), stockQty: 0 });
  }
  await db.insert(catalogDoorsTable).values(doorRows).onConflictDoNothing();
  log(`  ✓ ${doorRows.length} door variants`);

  // ─── Handles ─────────────────────────────────────────────────────────────
  const handleRows: typeof catalogHandlesTable.$inferInsert[] = DEFAULT_HANDLES.map(h => ({
    id: h.id,
    handleType: h.id,
    name: h.name,
    description: h.description,
    availableColors: h.availableColors,
    lengthMm: h.lengthMm ?? null,
    priceEur: String(h.price),
    stockQty: 0,
  }));
  await db.insert(catalogHandlesTable).values(handleRows).onConflictDoNothing();
  log(`  ✓ ${handleRows.length} handle types`);

  // ─── Interiors ───────────────────────────────────────────────────────────
  const interiorRows: typeof catalogInteriorsTable.$inferInsert[] = Object.entries(INTERIOR_PRICES).map(
    ([itemType, price]) => ({ id: itemType, itemType, priceEur: String(price), stockQty: 0 })
  );
  await db.insert(catalogInteriorsTable).values(interiorRows).onConflictDoNothing();
  log(`  ✓ ${interiorRows.length} interior types`);

  // ─── Colors ──────────────────────────────────────────────────────────────
  const colorRows: typeof catalogColorsTable.$inferInsert[] = DEFAULT_COLORS.map(c => ({
    id: c.id, name: c.name, hex: c.hex,
    priceModifier: String(c.priceModifier), appliesTo: c.appliesTo,
  }));
  await db.insert(catalogColorsTable).values(colorRows).onConflictDoNothing();
  log(`  ✓ ${colorRows.length} colors`);

  log("\nSeed complete.");
  process.exit(0);
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

seed().catch(err => { console.error(err); process.exit(1); });
