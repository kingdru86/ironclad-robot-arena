ALTER TABLE `player_accounts` ADD COLUMN `ip_slot` INT NOT NULL DEFAULT 1;

ALTER TABLE `player_accounts` DROP INDEX `player_accounts_ip_hash_unique`;

CREATE UNIQUE INDEX `player_accounts_ip_slot_unique` ON `player_accounts` (`ip_hash`, `ip_slot`);
