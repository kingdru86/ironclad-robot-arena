CREATE TABLE `friend_rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`host_id` text NOT NULL,
	`guest_id` text,
	`host_build` text NOT NULL,
	`guest_build` text,
	`guest_input` text DEFAULT '{}' NOT NULL,
	`state` text,
	`status` text DEFAULT 'waiting' NOT NULL,
	`updated_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
