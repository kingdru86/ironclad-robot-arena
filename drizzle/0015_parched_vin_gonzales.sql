CREATE TABLE `player_play_context` (
	`user_id` text NOT NULL,
	`server_id` text NOT NULL,
	`pilot` integer NOT NULL,
	`destination` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `server_id`)
);
