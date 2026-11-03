CREATE TABLE `credential_attempts` (
	`key` text PRIMARY KEY NOT NULL,
	`attempts` integer NOT NULL,
	`window_started` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `player_credentials` (
	`user_id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`email` text NOT NULL,
	`password_salt` text NOT NULL,
	`password_hash` text NOT NULL,
	`password_iterations` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `player_credentials_username_unique` ON `player_credentials` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `player_credentials_email_unique` ON `player_credentials` (`email`);--> statement-breakpoint
ALTER TABLE `player_sessions` ADD `auth_method` text DEFAULT 'chatgpt' NOT NULL;