CREATE TABLE `combat_encounters` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`server_id` text NOT NULL,
	`pilot` integer NOT NULL,
	`mode` text NOT NULL,
	`difficulty` text NOT NULL,
	`enemy_tier` text,
	`character_name` text NOT NULL,
	`save_revision` integer NOT NULL,
	`started_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`completed_at` text
);
--> statement-breakpoint
CREATE INDEX `combat_encounters_player_time_idx` ON `combat_encounters` (`user_id`,`server_id`,`started_at`);--> statement-breakpoint
CREATE INDEX `combat_encounters_expiry_idx` ON `combat_encounters` (`expires_at`);