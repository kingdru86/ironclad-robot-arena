CREATE TABLE `turn_battles` (`id` text PRIMARY KEY NOT NULL,`user_id` text NOT NULL,`server_id` text NOT NULL,`pilot` integer NOT NULL,`state` text NOT NULL,`version` integer DEFAULT 1 NOT NULL,`status` text DEFAULT 'active' NOT NULL,`claimed_at` text,`created_at` text NOT NULL,`updated_at` text NOT NULL);
--> statement-breakpoint
CREATE INDEX `turn_battles_user_server_idx` ON `turn_battles` (`user_id`,`server_id`,`updated_at`);
