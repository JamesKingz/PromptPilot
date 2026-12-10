CREATE TABLE "prompt_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" varchar(120) NOT NULL,
	"agent" varchar(20) NOT NULL,
	"is_favorite" boolean DEFAULT false NOT NULL,
	"turns" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "prompt_conversations" ADD CONSTRAINT "prompt_conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "prompt_conversations_user_updated_idx" ON "prompt_conversations" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "prompt_conversations_expiry_idx" ON "prompt_conversations" USING btree ("expires_at");