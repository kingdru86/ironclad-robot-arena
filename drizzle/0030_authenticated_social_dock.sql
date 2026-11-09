CREATE TABLE `social_messages` (
 `id` text PRIMARY KEY NOT NULL,
 `scope` text NOT NULL,
 `server_id` text,
 `sender_id` text NOT NULL,
 `recipient_id` text,
 `body` text NOT NULL,
 `created_at` text NOT NULL,
 `created_at_ms` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `social_messages_scope_time_idx` ON `social_messages`(`scope`,`server_id`,`created_at_ms`);
--> statement-breakpoint
CREATE INDEX `social_messages_sender_time_idx` ON `social_messages`(`sender_id`,`created_at_ms`);
--> statement-breakpoint
CREATE INDEX `social_messages_recipient_time_idx` ON `social_messages`(`recipient_id`,`created_at_ms`);
--> statement-breakpoint
CREATE TABLE `social_read_state` (
 `user_id` text NOT NULL,
 `channel` text NOT NULL,
 `read_at_ms` integer NOT NULL,
 PRIMARY KEY (`user_id`,`channel`)
);
--> statement-breakpoint
CREATE TABLE `social_friendships` (
 `requester_id` text NOT NULL,
 `receiver_id` text NOT NULL,
 `status` text NOT NULL DEFAULT 'pending',
 `created_at` text NOT NULL,
 `updated_at` text NOT NULL,
 PRIMARY KEY (`requester_id`,`receiver_id`)
);
--> statement-breakpoint
CREATE INDEX `social_friendships_receiver_status_idx` ON `social_friendships`(`receiver_id`,`status`);
