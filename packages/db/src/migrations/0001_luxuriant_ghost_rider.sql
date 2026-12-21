CREATE TABLE "shop_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"store_name" text DEFAULT 'Cafe Station' NOT NULL,
	"address" text,
	"email" text,
	"phone" text,
	"currency" text DEFAULT 'THB' NOT NULL,
	"logo_url" text,
	"enable_print" boolean DEFAULT true NOT NULL,
	"show_store_details" boolean DEFAULT true NOT NULL,
	"show_customer_details" boolean DEFAULT false NOT NULL,
	"print_format" text DEFAULT '80mm' NOT NULL,
	"print_header" text,
	"print_footer" text,
	"show_notes" boolean DEFAULT true NOT NULL,
	"print_token" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tables" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"max_seats" integer DEFAULT 2 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "uploads" (
	"id" serial PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"type" text DEFAULT 'image' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "queue_number" text;