CREATE TABLE "member_profile" (
	"member_id" uuid PRIMARY KEY NOT NULL,
	"phone" text,
	"address_line1" text,
	"address_line2" text,
	"city" text,
	"region" text,
	"postal_code" text,
	"social_links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"show_email" text DEFAULT 'private' NOT NULL,
	"show_phone" text DEFAULT 'private' NOT NULL,
	"show_address" text DEFAULT 'private' NOT NULL,
	"show_social" text DEFAULT 'private' NOT NULL,
	"opt_in_email" boolean DEFAULT false NOT NULL,
	"opt_in_phone" boolean DEFAULT false NOT NULL,
	"opt_in_mail" boolean DEFAULT false NOT NULL,
	"opt_in_email_at" timestamp with time zone,
	"opt_in_phone_at" timestamp with time zone,
	"opt_in_mail_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "member" ADD COLUMN "joined_on" date;--> statement-breakpoint
ALTER TABLE "member_profile" ADD CONSTRAINT "member_profile_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;