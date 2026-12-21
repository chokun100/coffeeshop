import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({
	path: path.resolve(__dirname, "../../../apps/server/.env"),
});
dotenv.config();

import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as authSchema from "./schema/auth";
import * as shopSchema from "./schema/shop";

const pool = new Pool({ connectionString: process.env.DATABASE_URL || "" });
export const db = drizzle(pool, {
	schema: { ...authSchema, ...shopSchema },
});

/**
 * Ensures additive columns introduced in schema updates exist in older databases
 * without destroying existing data.
 */
export async function ensureShopSchema() {
	await pool.query(`
		ALTER TABLE "shop_settings"
			ADD COLUMN IF NOT EXISTS "tax_rate_percent" integer DEFAULT 7 NOT NULL,
			ADD COLUMN IF NOT EXISTS "tax_inclusive" boolean DEFAULT true NOT NULL,
			ADD COLUMN IF NOT EXISTS "enable_qr_menu" boolean DEFAULT true NOT NULL,
			ADD COLUMN IF NOT EXISTS "payment_methods" text DEFAULT 'Cash,Card,PromptPay QR' NOT NULL;

		ALTER TABLE "orders"
			ADD COLUMN IF NOT EXISTS "table_name" text,
			ADD COLUMN IF NOT EXISTS "is_paid" boolean DEFAULT false NOT NULL,
			ADD COLUMN IF NOT EXISTS "payment_method" text,
			ADD COLUMN IF NOT EXISTS "paid_at" timestamp;
	`);
}

// Export all schemas
export * from "./schema/auth";
export * from "./schema/shop";
export * from "./queries/shop";

export type Database = typeof db;
export { eq, desc, asc, inArray, sql } from "drizzle-orm";
