ALTER TABLE `player_accounts` ADD `cell_number` integer;--> statement-breakpoint
UPDATE `player_accounts` SET `cell_number` = (
  SELECT 999999 + numbered.rank FROM (
    SELECT `user_id`, ROW_NUMBER() OVER (ORDER BY `created_at`, `user_id`) AS rank
    FROM `player_accounts`
  ) AS numbered WHERE numbered.user_id = player_accounts.user_id
);--> statement-breakpoint
CREATE UNIQUE INDEX `player_accounts_cell_number_unique` ON `player_accounts` (`cell_number`);
