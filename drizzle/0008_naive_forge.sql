ALTER TABLE `player_accounts` ADD `ip_hash` text;--> statement-breakpoint
CREATE UNIQUE INDEX `player_accounts_ip_hash_unique` ON `player_accounts` (`ip_hash`);