CREATE TABLE `player_accounts` (
	`user_id` text PRIMARY KEY NOT NULL,
	`callsign` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `player_accounts_callsign_unique` ON `player_accounts` (`callsign`);