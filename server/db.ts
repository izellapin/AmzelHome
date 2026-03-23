import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@shared/schema";

// db is null when DATABASE_URL is absent — server falls back to MemStorage in that case.
export const db = process.env.DATABASE_URL
  ? drizzle(new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    }), { schema })
  : (null as never);
