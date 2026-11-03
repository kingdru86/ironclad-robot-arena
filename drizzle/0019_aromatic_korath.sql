CREATE TABLE `empty_roster_vaults` (
	`user_id` text NOT NULL,
	`server_id` text NOT NULL,
	`stash` text NOT NULL,
	`materials` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `server_id`)
);
