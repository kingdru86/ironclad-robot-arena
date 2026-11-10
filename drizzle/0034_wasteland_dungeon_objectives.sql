ALTER TABLE `wasteland_secret_branches` ADD COLUMN `access_requirement` text NOT NULL DEFAULT 'none'
 CHECK (`access_requirement` IN ('none','conduit_clue','guardian_key'));
--> statement-breakpoint
CREATE TABLE `wasteland_dungeon_objectives` (
 `server_id` text NOT NULL,
 `location_id` text NOT NULL REFERENCES `wasteland_locations`(`id`),
 `user_id` text NOT NULL,
 `character_id` text NOT NULL,
 `cycle` text NOT NULL,
 `objective` text NOT NULL CHECK (`objective` IN ('conduit_clue','guardian_key')),
 `earned_at` text NOT NULL,
 PRIMARY KEY (`server_id`,`location_id`,`character_id`,`cycle`,`objective`)
);
--> statement-breakpoint
CREATE INDEX `wasteland_dungeon_objectives_character_idx` ON `wasteland_dungeon_objectives` (`user_id`,`server_id`,`character_id`);
