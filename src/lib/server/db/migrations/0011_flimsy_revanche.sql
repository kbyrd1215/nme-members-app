CREATE TABLE "race" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"race_type_id" uuid NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	"location" text,
	"website_url" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "race_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"race_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"distance" text,
	"finish_seconds" integer,
	"result" text,
	"comments" text,
	"added_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "race" ADD CONSTRAINT "race_race_type_id_race_type_id_fk" FOREIGN KEY ("race_type_id") REFERENCES "public"."race_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "race" ADD CONSTRAINT "race_created_by_member_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."member"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "race_entry" ADD CONSTRAINT "race_entry_race_id_race_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."race"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "race_entry" ADD CONSTRAINT "race_entry_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "race_entry" ADD CONSTRAINT "race_entry_added_by_member_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."member"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "race_starts_on_idx" ON "race" USING btree ("starts_on");--> statement-breakpoint
CREATE INDEX "race_type_idx" ON "race" USING btree ("race_type_id");--> statement-breakpoint
CREATE INDEX "race_name_lower_idx" ON "race" USING btree (lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "race_entry_race_member_idx" ON "race_entry" USING btree ("race_id","member_id");--> statement-breakpoint
CREATE INDEX "race_entry_member_idx" ON "race_entry" USING btree ("member_id");