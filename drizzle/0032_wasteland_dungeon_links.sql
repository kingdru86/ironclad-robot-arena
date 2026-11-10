CREATE TABLE `wasteland_dungeon_links` (
 `id` text PRIMARY KEY NOT NULL,
 `server_id` text NOT NULL,
 `source_location_id` text NOT NULL REFERENCES `wasteland_locations`(`id`),
 `target_location_id` text NOT NULL REFERENCES `wasteland_locations`(`id`),
 `chance_basis_points` integer,
 `enabled` integer NOT NULL DEFAULT 0,
 `revision` integer NOT NULL DEFAULT 1,
 `created_by` text NOT NULL,
 `created_at` text NOT NULL,
 `updated_at` text NOT NULL,
 CHECK (`source_location_id` != `target_location_id`),
 CHECK (`chance_basis_points` IS NULL OR (`chance_basis_points` BETWEEN 1 AND 9999)),
 CHECK (`enabled` = 0 OR `chance_basis_points` IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `wasteland_dungeon_links_source_unique` ON `wasteland_dungeon_links` (`source_location_id`);
--> statement-breakpoint
CREATE INDEX `wasteland_dungeon_links_target_idx` ON `wasteland_dungeon_links` (`server_id`,`target_location_id`);
--> statement-breakpoint
CREATE TABLE `wasteland_dungeon_link_outcomes` (
 `link_id` text NOT NULL REFERENCES `wasteland_dungeon_links`(`id`),
 `server_id` text NOT NULL,
 `user_id` text NOT NULL,
 `character_id` text NOT NULL,
 `cycle` text NOT NULL,
 `revealed` integer NOT NULL,
 `rolled_at` text NOT NULL,
 PRIMARY KEY (`link_id`,`server_id`,`character_id`,`cycle`)
);
--> statement-breakpoint
CREATE INDEX `wasteland_dungeon_link_outcomes_character_idx` ON `wasteland_dungeon_link_outcomes` (`user_id`,`server_id`,`character_id`);
