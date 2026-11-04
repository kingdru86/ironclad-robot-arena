CREATE TABLE `hall_of_fame_entries` (
	`world_id` text NOT NULL,
	`world_mode` text NOT NULL,
	`round_number` integer NOT NULL,
	`category` text DEFAULT 'battle_power' NOT NULL,
	`user_id` text NOT NULL,
	`character_slot` integer NOT NULL,
	`public_character_id` text NOT NULL,
	`character_name` text NOT NULL,
	`archetype` text NOT NULL,
	`frame` text NOT NULL,
	`level` integer NOT NULL,
	`rebirth` integer NOT NULL,
	`battle_power` integer NOT NULL,
	`calculated_at` text NOT NULL,
	`eligible` integer DEFAULT true NOT NULL,
	PRIMARY KEY(`world_id`, `user_id`, `character_slot`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `hall_of_fame_entries_public_character_id_unique` ON `hall_of_fame_entries` (`public_character_id`);--> statement-breakpoint
CREATE INDEX `hall_of_fame_rank_idx` ON `hall_of_fame_entries` (`world_id`,`category`,`eligible`,`battle_power`,`level`,`rebirth`,`public_character_id`);--> statement-breakpoint
CREATE INDEX `hall_of_fame_name_idx` ON `hall_of_fame_entries` (`world_id`,`character_name`);