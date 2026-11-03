CREATE TABLE `player_sessions` (
  `token_hash` text PRIMARY KEY NOT NULL,
  `user_id` text,
  `last_activity` integer NOT NULL,
  `created_at` integer NOT NULL,
  `revoked` integer DEFAULT 0 NOT NULL
);
