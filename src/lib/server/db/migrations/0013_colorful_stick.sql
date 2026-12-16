CREATE TABLE "forum_category" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"view_all" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"retired_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_category_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "forum_category_classification" (
	"category_id" uuid NOT NULL,
	"classification_id" uuid NOT NULL,
	CONSTRAINT "forum_category_classification_category_id_classification_id_pk" PRIMARY KEY("category_id","classification_id")
);
--> statement-breakpoint
CREATE TABLE "forum_category_role" (
	"category_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"kind" text NOT NULL,
	CONSTRAINT "forum_category_role_category_id_role_id_kind_pk" PRIMARY KEY("category_id","role_id","kind")
);
--> statement-breakpoint
ALTER TABLE "forum_category_classification" ADD CONSTRAINT "forum_category_classification_category_id_forum_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."forum_category"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_category_classification" ADD CONSTRAINT "forum_category_classification_classification_id_classification_id_fk" FOREIGN KEY ("classification_id") REFERENCES "public"."classification"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_category_role" ADD CONSTRAINT "forum_category_role_category_id_forum_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."forum_category"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_category_role" ADD CONSTRAINT "forum_category_role_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."role"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "forum_category_sort_idx" ON "forum_category" USING btree ("sort_order");