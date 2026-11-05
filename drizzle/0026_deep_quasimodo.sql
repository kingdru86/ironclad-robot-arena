CREATE TABLE `character_combat_records` (
	`user_id` text NOT NULL,
	`server_id` text NOT NULL,
	`pilot` integer NOT NULL,
	`encounters` integer DEFAULT 0 NOT NULL,
	`wins` integer DEFAULT 0 NOT NULL,
	`losses` integer DEFAULT 0 NOT NULL,
	`draws` integer DEFAULT 0 NOT NULL,
	`regular_kills` integer DEFAULT 0 NOT NULL,
	`elite_kills` integer DEFAULT 0 NOT NULL,
	`enhanced_kills` integer DEFAULT 0 NOT NULL,
	`boss_kills` integer DEFAULT 0 NOT NULL,
	`uber_kills` integer DEFAULT 0 NOT NULL,
	`world_kills` integer DEFAULT 0 NOT NULL,
	`total_damage` real DEFAULT 0 NOT NULL,
	`fastest_victory` real,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `server_id`, `pilot`)
);
--> statement-breakpoint
CREATE INDEX `character_combat_records_world_wins_idx` ON `character_combat_records` (`server_id`,`wins`);