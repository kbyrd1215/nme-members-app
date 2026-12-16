CREATE TABLE "race_photo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"race_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"view_key" text NOT NULL,
	"thumb_key" text NOT NULL,
	"view_bytes" integer NOT NULL,
	"thumb_bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "race_photo_view_key_unique" UNIQUE("view_key"),
	CONSTRAINT "race_photo_thumb_key_unique" UNIQUE("thumb_key")
);
--> statement-breakpoint
CREATE TABLE "race_photo_upload" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" uuid NOT NULL,
	"race_id" uuid NOT NULL,
	"view_key" text NOT NULL,
	"thumb_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "race_photo_upload_view_key_unique" UNIQUE("view_key"),
	CONSTRAINT "race_photo_upload_thumb_key_unique" UNIQUE("thumb_key")
);
--> statement-breakpoint
ALTER TABLE "race_photo" ADD CONSTRAINT "race_photo_race_id_race_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."race"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "race_photo" ADD CONSTRAINT "race_photo_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "race_photo_upload" ADD CONSTRAINT "race_photo_upload_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "race_photo_upload" ADD CONSTRAINT "race_photo_upload_race_id_race_id_fk" FOREIGN KEY ("race_id") REFERENCES "public"."race"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "race_photo_race_idx" ON "race_photo" USING btree ("race_id","created_at");--> statement-breakpoint
CREATE INDEX "race_photo_member_idx" ON "race_photo" USING btree ("member_id","race_id");