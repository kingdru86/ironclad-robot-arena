CREATE TABLE `match_history` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`summary` text NOT NULL,
	`replay` text NOT NULL,
	`created_at` text NOT NULL
);
