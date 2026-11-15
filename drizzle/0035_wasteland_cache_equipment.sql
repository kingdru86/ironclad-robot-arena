ALTER TABLE `wasteland_secret_caches` ADD COLUMN `grant_equipment` integer NOT NULL DEFAULT 0 CHECK (`grant_equipment` IN (0,1));
--> statement-breakpoint
ALTER TABLE `wasteland_secret_cache_outcomes` ADD COLUMN `equipment_item_id` text;
--> statement-breakpoint
ALTER TABLE `wasteland_secret_cache_outcomes` ADD COLUMN `equipment_name` text;
