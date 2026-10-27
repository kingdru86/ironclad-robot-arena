CREATE TABLE `player_presence` (
	`user_id` text PRIMARY KEY NOT NULL,
	`server_id` text,
	`last_seen` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `player_presence_server_seen_idx` ON `player_presence` (`server_id`,`last_seen`);--> statement-breakpoint
ALTER TABLE `server_settings` ADD `online_since` text;--> statement-breakpoint
UPDATE `server_settings` SET `online_since` = `updated_at` WHERE `status` = 'online' AND `online_since` IS NULL;
