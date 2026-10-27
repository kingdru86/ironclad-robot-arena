CREATE TABLE `server_settings` (
	`server_id` text PRIMARY KEY NOT NULL,
	`number` text NOT NULL,
	`name` text NOT NULL,
	`motto` text NOT NULL,
	`description` text NOT NULL,
	`status` text DEFAULT 'online' NOT NULL,
	`is_open` integer DEFAULT true NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL
);
