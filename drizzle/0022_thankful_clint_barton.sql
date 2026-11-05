CREATE TABLE `hall_of_fame_archives` (
	`world_id` text PRIMARY KEY NOT NULL,
	`world_mode` text NOT NULL,
	`round_number` integer NOT NULL,
	`finalized_at` text NOT NULL,
	`entry_count` integer NOT NULL
);
