CREATE TABLE `admin_account_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`target_user_id` text NOT NULL,
	`author_user_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `admin_account_notes_target_time_idx` ON `admin_account_notes` (`target_user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `admin_account_notes_author_time_idx` ON `admin_account_notes` (`author_user_id`,`created_at`);