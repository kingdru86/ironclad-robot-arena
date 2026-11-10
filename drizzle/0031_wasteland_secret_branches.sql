CREATE TABLE `wasteland_secret_branches` (
 `id` text PRIMARY KEY NOT NULL,
 `server_id` text NOT NULL,
 `parent_location_id` text NOT NULL,
 `name` text NOT NULL,
 `kind` text NOT NULL DEFAULT 'boss',
 `room` integer NOT NULL DEFAULT 1,
 `chance_basis_points` integer,
 `unlock_rule` text NOT NULL DEFAULT 'room_one_clear',
 `enabled` integer NOT NULL DEFAULT 0,
 `revision` integer NOT NULL DEFAULT 1,
 `created_by` text NOT NULL,
 `created_at` text NOT NULL,
 `updated_at` text NOT NULL,
 FOREIGN KEY (`parent_location_id`) REFERENCES `wasteland_locations`(`id`),
 CHECK (`room` = 1),
 CHECK (`kind` = 'boss'),
 CHECK (`unlock_rule` = 'room_one_clear'),
 CHECK (`chance_basis_points` IS NULL OR (`chance_basis_points` BETWEEN 1 AND 10000)),
 CHECK (`enabled` = 0 OR (`chance_basis_points` IS NOT NULL AND `chance_basis_points` BETWEEN 1 AND 10000))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `wasteland_secret_branches_parent_unique` ON `wasteland_secret_branches` (`parent_location_id`);
--> statement-breakpoint
CREATE INDEX `wasteland_secret_branches_parent_idx` ON `wasteland_secret_branches` (`server_id`,`parent_location_id`);
--> statement-breakpoint
CREATE TABLE `wasteland_secret_outcomes` (
 `branch_id` text NOT NULL,
 `server_id` text NOT NULL,
 `user_id` text NOT NULL,
 `character_id` text NOT NULL,
 `cycle` text NOT NULL,
 `revealed` integer NOT NULL,
 `rolled_at` text NOT NULL,
 PRIMARY KEY (`branch_id`,`server_id`,`character_id`,`cycle`),
 FOREIGN KEY (`branch_id`) REFERENCES `wasteland_secret_branches`(`id`)
);
--> statement-breakpoint
CREATE INDEX `wasteland_secret_outcomes_character_idx` ON `wasteland_secret_outcomes` (`user_id`,`server_id`,`character_id`);
