CREATE TABLE "classification_section" (
	"classification_id" uuid NOT NULL,
	"section_key" text NOT NULL,
	CONSTRAINT "classification_section_classification_id_section_key_pk" PRIMARY KEY("classification_id","section_key")
);
--> statement-breakpoint
CREATE TABLE "member_section_grant" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"section_key" text NOT NULL,
	"reason" text NOT NULL,
	"granted_by" uuid NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "section" (
	"key" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "classification" ADD COLUMN "description" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "classification" ADD COLUMN "is_system" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "classification" ADD COLUMN "retired_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "role" ADD COLUMN "is_system" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "role" ADD COLUMN "retired_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "classification_section" ADD CONSTRAINT "classification_section_classification_id_classification_id_fk" FOREIGN KEY ("classification_id") REFERENCES "public"."classification"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classification_section" ADD CONSTRAINT "classification_section_section_key_section_key_fk" FOREIGN KEY ("section_key") REFERENCES "public"."section"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_section_grant" ADD CONSTRAINT "member_section_grant_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_section_grant" ADD CONSTRAINT "member_section_grant_section_key_section_key_fk" FOREIGN KEY ("section_key") REFERENCES "public"."section"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "member_section_grant_unique_idx" ON "member_section_grant" USING btree ("member_id","section_key");