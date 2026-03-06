/**
 * Seed script — AmzelHome catalog data.
 *
 * With MemStorage (no real DB), catalog data is served directly from the static
 * TypeScript files at runtime. When a PostgreSQL adapter is added, replace the
 * MemStorage with a Drizzle client and uncomment the insert logic below.
 *
 * Usage:  npm run seed
 */

import { DEFAULT_COLORS, DEFAULT_HANDLES } from "@shared/catalog";
import { FRAME_PRICES, CORNER_FRAME_PRICES, DOOR_PRICES, INTERIOR_PRICES } from "@shared/pricing";

function countFrameVariants(): number {
  let n = 0;
  for (const byHeight of Object.values(FRAME_PRICES)) {
    for (const byDepth of Object.values(byHeight)) {
      n += Object.keys(byDepth).length;
    }
  }
  for (const byDepth of Object.values(CORNER_FRAME_PRICES)) {
    n += Object.keys(byDepth).length;
  }
  return n;
}

console.log("AmzelHome catalog seed summary:");
console.log(`  Frame variants  : ${countFrameVariants()}`);
console.log(`  Door variants   : ${Object.keys(DOOR_PRICES).length}`);
console.log(`  Handle types    : ${DEFAULT_HANDLES.length}`);
console.log(`  Interior types  : ${Object.keys(INTERIOR_PRICES).length}`);
console.log(`  Colors          : ${DEFAULT_COLORS.length}`);
console.log();
console.log("MemStorage is pre-populated at server startup via static imports.");
console.log("To seed a real database, connect a Drizzle client and run INSERT statements here.");
