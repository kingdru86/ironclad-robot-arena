CREATE TABLE `wasteland_locations` (
 `id` text PRIMARY KEY NOT NULL,
 `server_id` text NOT NULL,
 `name` text NOT NULL,
 `region` text NOT NULL,
 `kind` text NOT NULL,
 `description` text NOT NULL,
 `minimum_level` integer NOT NULL DEFAULT 1,
 `discovery_chance` integer NOT NULL DEFAULT 100,
 `visibility` text NOT NULL DEFAULT 'draft',
 `reveal_mode` text NOT NULL DEFAULT 'rumor',
 `reset_mode` text NOT NULL DEFAULT 'never',
 `created_at` text NOT NULL,
 `updated_at` text NOT NULL,
 `created_by` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `wasteland_locations_server_visibility_idx` ON `wasteland_locations` (`server_id`,`visibility`,`region`);
--> statement-breakpoint
CREATE TABLE `wasteland_discoveries` (
 `location_id` text PRIMARY KEY NOT NULL,
 `server_id` text NOT NULL,
 `user_id` text NOT NULL,
 `character_id` text NOT NULL,
 `character_name` text NOT NULL,
 `callsign` text NOT NULL,
 `discovered_at` text NOT NULL,
 FOREIGN KEY (`location_id`) REFERENCES `wasteland_locations`(`id`)
);
--> statement-breakpoint
CREATE INDEX `wasteland_discoveries_server_time_idx` ON `wasteland_discoveries` (`server_id`,`discovered_at`);
--> statement-breakpoint
CREATE TABLE `wasteland_player_discoveries` (
 `user_id` text NOT NULL,
 `server_id` text NOT NULL,
 `location_id` text NOT NULL,
 `character_id` text NOT NULL,
 `discovered_at` text NOT NULL,
 PRIMARY KEY (`user_id`,`server_id`,`location_id`)
);
--> statement-breakpoint
CREATE TABLE `wasteland_exploration_cooldowns` (
 `user_id` text NOT NULL,
 `server_id` text NOT NULL,
 `explored_at_ms` integer NOT NULL,
 PRIMARY KEY (`user_id`,`server_id`)
);
--> statement-breakpoint
CREATE TABLE `wasteland_world_events` (
 `event_key` text PRIMARY KEY NOT NULL,
 `server_id` text NOT NULL,
 `location_id` text,
 `event_type` text NOT NULL,
 `title` text NOT NULL,
 `body` text NOT NULL,
 `occurred_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `wasteland_world_events_server_time_idx` ON `wasteland_world_events` (`server_id`,`occurred_at`);
