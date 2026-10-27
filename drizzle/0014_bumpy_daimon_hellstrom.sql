CREATE TABLE `reward_claims` (
	`match_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`server_id` text NOT NULL,
	`pilot` integer NOT NULL,
	`token` text NOT NULL,
	`xp` integer NOT NULL,
	`credits` integer NOT NULL,
	`created_at` text NOT NULL
);
