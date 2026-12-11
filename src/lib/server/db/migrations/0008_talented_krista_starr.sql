CREATE TABLE "event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"event_type_id" uuid NOT NULL,
	"starts_on" date NOT NULL,
	"start_time" time,
	"ends_on" date,
	"end_time" time,
	"location" text,
	"organizer" text,
	"description" text,
	"extra_info" text,
	"website_url" text,
	"rsvp_enabled" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "event_rsvp" (
	"event_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"response" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_rsvp_event_id_member_id_pk" PRIMARY KEY("event_id","member_id")
);
--> statement-breakpoint
CREATE TABLE "event_type" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"short_label" text NOT NULL,
	"color" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"retired_at" timestamp with time zone,
	CONSTRAINT "event_type_key_unique" UNIQUE("key"),
	CONSTRAINT "event_type_short_label_unique" UNIQUE("short_label")
);
--> statement-breakpoint
CREATE TABLE "event_type_classification" (
	"event_type_id" uuid NOT NULL,
	"classification_id" uuid NOT NULL,
	CONSTRAINT "event_type_classification_event_type_id_classification_id_pk" PRIMARY KEY("event_type_id","classification_id")
);
--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_event_type_id_event_type_id_fk" FOREIGN KEY ("event_type_id") REFERENCES "public"."event_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_rsvp" ADD CONSTRAINT "event_rsvp_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_rsvp" ADD CONSTRAINT "event_rsvp_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_type_classification" ADD CONSTRAINT "event_type_classification_event_type_id_event_type_id_fk" FOREIGN KEY ("event_type_id") REFERENCES "public"."event_type"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_type_classification" ADD CONSTRAINT "event_type_classification_classification_id_classification_id_fk" FOREIGN KEY ("classification_id") REFERENCES "public"."classification"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_starts_on_idx" ON "event" USING btree ("starts_on");--> statement-breakpoint
CREATE INDEX "event_published_at_idx" ON "event" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "event_rsvp_member_idx" ON "event_rsvp" USING btree ("member_id");