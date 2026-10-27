CREATE TABLE `server_results` (
	`match_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`server_id` text NOT NULL,
	`mode` text NOT NULL,
	`winner_index` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `server_results_server_player_idx` ON `server_results` (`server_id`,`user_id`);