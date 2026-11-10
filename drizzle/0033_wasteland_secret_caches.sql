CREATE TABLE `wasteland_secret_caches` (
 `id` text PRIMARY KEY NOT NULL,
 `server_id` text NOT NULL,
 `location_id` text NOT NULL REFERENCES `wasteland_locations`(`id`),
 `chance_basis_points` integer,
 `scrap_amount` integer,
 `enabled` integer NOT NULL DEFAULT 0,
 `revision` integer NOT NULL DEFAULT 1,
 `created_by` text NOT NULL,
 `created_at` text NOT NULL,
 `updated_at` text NOT NULL,
 CHECK (`chance_basis_points` IS NULL OR (`chance_basis_points` BETWEEN 1 AND 9999)),
 CHECK (`scrap_amount` IS NULL OR (`scrap_amount` BETWEEN 1 AND 1000000000)),
 CHECK (`enabled` = 0 OR (`chance_basis_points` IS NOT NULL AND `scrap_amount` IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `wasteland_secret_caches_location_unique` ON `wasteland_secret_caches` (`location_id`);
--> statement-breakpoint
CREATE TABLE `wasteland_secret_cache_outcomes` (
 `cache_id` text NOT NULL REFERENCES `wasteland_secret_caches`(`id`),
 `server_id` text NOT NULL,
 `user_id` text NOT NULL,
 `character_id` text NOT NULL,
 `cycle` text NOT NULL,
 `revealed` integer NOT NULL,
 `scrap_awarded` integer NOT NULL DEFAULT 0,
 `rolled_at` text NOT NULL,
 PRIMARY KEY (`cache_id`,`server_id`,`character_id`,`cycle`)
);
--> statement-breakpoint
CREATE INDEX `wasteland_secret_cache_outcomes_character_idx` ON `wasteland_secret_cache_outcomes` (`user_id`,`server_id`,`character_id`);
