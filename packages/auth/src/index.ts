import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@coffeeshop/db";
import * as schema from "@coffeeshop/db/schema/auth";

const isProd = process.env.NODE_ENV === "production";
const configuredOrigins = (process.env.CORS_ORIGIN || "")
	.split(",")
	.map((o) => o.trim())
	.filter(Boolean);
const trustedOrigins =
	configuredOrigins.length > 0
		? configuredOrigins
		: ["http://localhost:3001", "http://localhost:3000"];

export const auth = betterAuth<BetterAuthOptions>({
	database: drizzleAdapter(db, {
		provider: "pg",
		schema: schema,
	}),
	secret: process.env.BETTER_AUTH_SECRET || "dev-better-auth-secret-change-in-production",
	baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
	trustedOrigins,
	emailAndPassword: {
		enabled: true,
	},
	user: {
		additionalFields: {
			role: {
				type: "string",
				required: false,
				defaultValue: "customer",
				input: false,
			},
			isActive: {
				type: "boolean",
				required: false,
				defaultValue: true,
				input: false,
			},
		},
	},
	advanced: {
		defaultCookieAttributes: {
			sameSite: isProd ? "none" : "lax",
			secure: isProd,
			httpOnly: true,
		},
	},
});
