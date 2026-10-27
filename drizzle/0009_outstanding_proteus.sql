CREATE TABLE `server_robot_saves` (
	`user_id` text NOT NULL,
	`server_id` text NOT NULL,
	`payload` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `server_id`)
);
--> statement-breakpoint
CREATE INDEX `server_robot_saves_user_idx` ON `server_robot_saves` (`user_id`);