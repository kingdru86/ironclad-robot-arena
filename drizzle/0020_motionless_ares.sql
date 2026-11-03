CREATE TABLE `server_announcements` (
	`id` text PRIMARY KEY NOT NULL,
	`server_id` text,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`published_at` text NOT NULL,
	`published_by` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `server_announcements_scope_date_idx` ON `server_announcements` (`server_id`,`published_at`);--> statement-breakpoint
ALTER TABLE `player_activity` ADD `pilot` integer;
