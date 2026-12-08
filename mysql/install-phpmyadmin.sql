-- Ironclad fresh installation for phpMyAdmin / MySQL 8.
-- Select a NEW, EMPTY game database before importing this file.
-- Never import over an existing player database; later updates use migrate.mjs.

-- Generated from every SQLite migration through 0040. Fresh MySQL installs only.

-- Do not edit this baseline after a production database has been initialized.

CREATE TABLE `robot_saves` (
	`user_id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`payload` LONGTEXT NOT NULL,
	`revision` BIGINT DEFAULT 1 NOT NULL,
	`updated_at` LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `friend_rooms` (
	`code` VARCHAR(96) PRIMARY KEY NOT NULL,
	`host_id` LONGTEXT NOT NULL,
	`guest_id` LONGTEXT,
	`host_build` LONGTEXT NOT NULL,
	`guest_build` LONGTEXT,
	`guest_input` VARCHAR(255) DEFAULT '{}' NOT NULL,
	`state` LONGTEXT,
	`status` VARCHAR(255) DEFAULT 'waiting' NOT NULL,
	`updated_at` BIGINT NOT NULL,
	`expires_at` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `match_history` (
	`id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`user_id` LONGTEXT NOT NULL,
	`summary` LONGTEXT NOT NULL,
	`replay` LONGTEXT NOT NULL,
	`created_at` LONGTEXT NOT NULL
, `loot_claimed_at` LONGTEXT, `server_id` LONGTEXT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `player_accounts` (
	`user_id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`callsign` VARCHAR(96) NOT NULL,
	`created_at` LONGTEXT NOT NULL
, `server_id` LONGTEXT, `ip_hash` VARCHAR(96), `cell_number` BIGINT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `player_accounts_callsign_unique` ON `player_accounts` (`callsign`);

CREATE TABLE `player_activity` (
	`id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`user_id` LONGTEXT NOT NULL,
	`category` LONGTEXT NOT NULL,
	`title` LONGTEXT NOT NULL,
	`detail` LONGTEXT NOT NULL,
	`amount` BIGINT,
	`occurred_at` LONGTEXT NOT NULL
, `server_id` LONGTEXT, `pilot` BIGINT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `server_results` (
	`match_id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`user_id` VARCHAR(96) NOT NULL,
	`server_id` VARCHAR(96) NOT NULL,
	`mode` LONGTEXT NOT NULL,
	`winner_index` BIGINT NOT NULL,
	`created_at` LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `server_results_server_player_idx` ON `server_results` (`server_id`,`user_id`);

CREATE UNIQUE INDEX `player_accounts_ip_hash_unique` ON `player_accounts` (`ip_hash`);

CREATE TABLE `server_robot_saves` (
	`user_id` VARCHAR(96) NOT NULL,
	`server_id` VARCHAR(96) NOT NULL,
	`payload` LONGTEXT NOT NULL,
	`revision` BIGINT DEFAULT 1 NOT NULL,
	`updated_at` LONGTEXT NOT NULL,
	PRIMARY KEY(`user_id`, `server_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `server_robot_saves_user_idx` ON `server_robot_saves` (`user_id`);

CREATE TABLE `server_settings` (
	`server_id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`number` LONGTEXT NOT NULL,
	`name` LONGTEXT NOT NULL,
	`motto` LONGTEXT NOT NULL,
	`description` LONGTEXT NOT NULL,
	`status` VARCHAR(255) DEFAULT 'online' NOT NULL,
	`is_open` BIGINT DEFAULT true NOT NULL,
	`updated_at` LONGTEXT NOT NULL,
	`updated_by` LONGTEXT NOT NULL
, `is_active` BIGINT DEFAULT true NOT NULL, `online_since` LONGTEXT, `mode` LONGTEXT, `rate_multiplier` DOUBLE, `duration_months` BIGINT, `cycle_started_at` BIGINT, `cycle_ends_at` BIGINT) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `player_presence` (
	`user_id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`server_id` VARCHAR(96),
	`last_seen` VARCHAR(96) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `player_presence_server_seen_idx` ON `player_presence` (`server_id`,`last_seen`);

CREATE TABLE `reward_claims` (
	`match_id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`user_id` LONGTEXT NOT NULL,
	`server_id` LONGTEXT NOT NULL,
	`pilot` BIGINT NOT NULL,
	`token` LONGTEXT NOT NULL,
	`xp` BIGINT NOT NULL,
	`credits` BIGINT NOT NULL,
	`created_at` LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `player_play_context` (
	`user_id` VARCHAR(96) NOT NULL,
	`server_id` VARCHAR(96) NOT NULL,
	`pilot` BIGINT NOT NULL,
	`destination` LONGTEXT NOT NULL,
	`updated_at` LONGTEXT NOT NULL,
	PRIMARY KEY(`user_id`, `server_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `player_sessions` (
  `token_hash` VARCHAR(96) PRIMARY KEY NOT NULL,
  `user_id` LONGTEXT,
  `last_activity` BIGINT NOT NULL,
  `created_at` BIGINT NOT NULL,
  `revoked` BIGINT DEFAULT 0 NOT NULL
, `auth_method` VARCHAR(255) DEFAULT 'chatgpt' NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `credential_attempts` (
	`key` VARCHAR(96) PRIMARY KEY NOT NULL,
	`attempts` BIGINT NOT NULL,
	`window_started` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `player_credentials` (
	`user_id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`username` VARCHAR(96) NOT NULL,
	`email` VARCHAR(254) NOT NULL,
	`password_salt` LONGTEXT NOT NULL,
	`password_hash` LONGTEXT NOT NULL,
	`password_iterations` BIGINT NOT NULL,
	`created_at` LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `player_credentials_username_unique` ON `player_credentials` (`username`);

CREATE UNIQUE INDEX `player_credentials_email_unique` ON `player_credentials` (`email`);

CREATE TABLE `empty_roster_vaults` (
	`user_id` VARCHAR(96) NOT NULL,
	`server_id` VARCHAR(96) NOT NULL,
	`stash` LONGTEXT NOT NULL,
	`materials` LONGTEXT NOT NULL,
	`updated_at` LONGTEXT NOT NULL,
	PRIMARY KEY(`user_id`, `server_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `server_announcements` (
	`id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`server_id` VARCHAR(96),
	`title` LONGTEXT NOT NULL,
	`body` LONGTEXT NOT NULL,
	`published_at` VARCHAR(96) NOT NULL,
	`published_by` LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `server_announcements_scope_date_idx` ON `server_announcements` (`server_id`,`published_at`);

CREATE TABLE `hall_of_fame_entries` (
	`world_id` VARCHAR(96) NOT NULL,
	`world_mode` LONGTEXT NOT NULL,
	`round_number` BIGINT NOT NULL,
	`category` VARCHAR(96) DEFAULT 'battle_power' NOT NULL,
	`user_id` VARCHAR(96) NOT NULL,
	`character_slot` BIGINT NOT NULL,
	`public_character_id` VARCHAR(96) NOT NULL,
	`character_name` VARCHAR(96) NOT NULL,
	`archetype` LONGTEXT NOT NULL,
	`frame` LONGTEXT NOT NULL,
	`level` BIGINT NOT NULL,
	`rebirth` BIGINT NOT NULL,
	`battle_power` BIGINT NOT NULL,
	`calculated_at` LONGTEXT NOT NULL,
	`eligible` BIGINT DEFAULT true NOT NULL,
	PRIMARY KEY(`world_id`, `user_id`, `character_slot`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `hall_of_fame_entries_public_character_id_unique` ON `hall_of_fame_entries` (`public_character_id`);

CREATE INDEX `hall_of_fame_rank_idx` ON `hall_of_fame_entries` (`world_id`,`category`,`eligible`,`battle_power`,`level`,`rebirth`,`public_character_id`);

CREATE INDEX `hall_of_fame_name_idx` ON `hall_of_fame_entries` (`world_id`,`character_name`);

CREATE TABLE `hall_of_fame_archives` (
	`world_id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`world_mode` LONGTEXT NOT NULL,
	`round_number` BIGINT NOT NULL,
	`finalized_at` LONGTEXT NOT NULL,
	`entry_count` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `admin_audit_logs` (
	`id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`actor_user_id` VARCHAR(96) NOT NULL,
	`action` VARCHAR(96) NOT NULL,
	`target_type` LONGTEXT NOT NULL,
	`target_id` LONGTEXT,
	`server_id` LONGTEXT,
	`summary` LONGTEXT NOT NULL,
	`occurred_at` VARCHAR(96) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `admin_audit_time_idx` ON `admin_audit_logs` (`occurred_at`);

CREATE INDEX `admin_audit_actor_time_idx` ON `admin_audit_logs` (`actor_user_id`,`occurred_at`);

CREATE INDEX `admin_audit_action_time_idx` ON `admin_audit_logs` (`action`,`occurred_at`);

CREATE TABLE `admin_account_notes` (
	`id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`target_user_id` VARCHAR(96) NOT NULL,
	`author_user_id` VARCHAR(96) NOT NULL,
	`body` LONGTEXT NOT NULL,
	`created_at` VARCHAR(96) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `admin_account_notes_target_time_idx` ON `admin_account_notes` (`target_user_id`,`created_at`);

CREATE INDEX `admin_account_notes_author_time_idx` ON `admin_account_notes` (`author_user_id`,`created_at`);

CREATE TABLE `combat_encounters` (
	`id` VARCHAR(96) PRIMARY KEY NOT NULL,
	`user_id` VARCHAR(96) NOT NULL,
	`server_id` VARCHAR(96) NOT NULL,
	`pilot` BIGINT NOT NULL,
	`mode` LONGTEXT NOT NULL,
	`difficulty` LONGTEXT NOT NULL,
	`enemy_tier` LONGTEXT,
	`character_name` LONGTEXT NOT NULL,
	`save_revision` BIGINT NOT NULL,
	`started_at` BIGINT NOT NULL,
	`expires_at` BIGINT NOT NULL,
	`completed_at` LONGTEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `combat_encounters_player_time_idx` ON `combat_encounters` (`user_id`,`server_id`,`started_at`);

CREATE INDEX `combat_encounters_expiry_idx` ON `combat_encounters` (`expires_at`);

CREATE TABLE `character_combat_records` (
	`user_id` VARCHAR(96) NOT NULL,
	`server_id` VARCHAR(96) NOT NULL,
	`pilot` BIGINT NOT NULL,
	`encounters` BIGINT DEFAULT 0 NOT NULL,
	`wins` BIGINT DEFAULT 0 NOT NULL,
	`losses` BIGINT DEFAULT 0 NOT NULL,
	`draws` BIGINT DEFAULT 0 NOT NULL,
	`regular_kills` BIGINT DEFAULT 0 NOT NULL,
	`elite_kills` BIGINT DEFAULT 0 NOT NULL,
	`enhanced_kills` BIGINT DEFAULT 0 NOT NULL,
	`boss_kills` BIGINT DEFAULT 0 NOT NULL,
	`uber_kills` BIGINT DEFAULT 0 NOT NULL,
	`world_kills` BIGINT DEFAULT 0 NOT NULL,
	`total_damage` DOUBLE DEFAULT 0 NOT NULL,
	`fastest_victory` DOUBLE,
	`updated_at` LONGTEXT NOT NULL,
	PRIMARY KEY(`user_id`, `server_id`, `pilot`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `character_combat_records_world_wins_idx` ON `character_combat_records` (`server_id`,`wins`);

CREATE TABLE `turn_battles` (`id` VARCHAR(96) PRIMARY KEY NOT NULL,`user_id` VARCHAR(96) NOT NULL,`server_id` VARCHAR(96) NOT NULL,`pilot` BIGINT NOT NULL,`state` LONGTEXT NOT NULL,`version` BIGINT DEFAULT 1 NOT NULL,`status` VARCHAR(255) DEFAULT 'active' NOT NULL,`claimed_at` LONGTEXT,`created_at` LONGTEXT NOT NULL,`updated_at` VARCHAR(96) NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `turn_battles_user_server_idx` ON `turn_battles` (`user_id`,`server_id`,`updated_at`);

CREATE UNIQUE INDEX `player_accounts_cell_number_unique` ON `player_accounts` (`cell_number`);

CREATE TABLE `wasteland_locations` (
 `id` VARCHAR(96) PRIMARY KEY NOT NULL,
 `server_id` VARCHAR(96) NOT NULL,
 `name` LONGTEXT NOT NULL,
 `region` VARCHAR(96) NOT NULL,
 `kind` LONGTEXT NOT NULL,
 `description` LONGTEXT NOT NULL,
 `minimum_level` BIGINT NOT NULL DEFAULT 1,
 `discovery_chance` BIGINT NOT NULL DEFAULT 100,
 `visibility` VARCHAR(96) NOT NULL DEFAULT 'draft',
 `reveal_mode` VARCHAR(255) NOT NULL DEFAULT 'rumor',
 `reset_mode` VARCHAR(255) NOT NULL DEFAULT 'never',
 `created_at` LONGTEXT NOT NULL,
 `updated_at` LONGTEXT NOT NULL,
 `created_by` LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `wasteland_locations_server_visibility_idx` ON `wasteland_locations` (`server_id`,`visibility`,`region`);

CREATE TABLE `wasteland_discoveries` (
 `location_id` VARCHAR(96) PRIMARY KEY NOT NULL,
 `server_id` VARCHAR(96) NOT NULL,
 `user_id` LONGTEXT NOT NULL,
 `character_id` LONGTEXT NOT NULL,
 `character_name` LONGTEXT NOT NULL,
 `callsign` LONGTEXT NOT NULL,
 `discovered_at` VARCHAR(96) NOT NULL,
 FOREIGN KEY (`location_id`) REFERENCES `wasteland_locations`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `wasteland_discoveries_server_time_idx` ON `wasteland_discoveries` (`server_id`,`discovered_at`);

CREATE TABLE `wasteland_player_discoveries` (
 `user_id` VARCHAR(96) NOT NULL,
 `server_id` VARCHAR(96) NOT NULL,
 `location_id` VARCHAR(96) NOT NULL,
 `character_id` LONGTEXT NOT NULL,
 `discovered_at` LONGTEXT NOT NULL,
 PRIMARY KEY (`user_id`,`server_id`,`location_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `wasteland_exploration_cooldowns` (
 `user_id` VARCHAR(96) NOT NULL,
 `server_id` VARCHAR(96) NOT NULL,
 `explored_at_ms` BIGINT NOT NULL,
 PRIMARY KEY (`user_id`,`server_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `wasteland_world_events` (
 `event_key` VARCHAR(96) PRIMARY KEY NOT NULL,
 `server_id` VARCHAR(96) NOT NULL,
 `location_id` LONGTEXT,
 `event_type` LONGTEXT NOT NULL,
 `title` LONGTEXT NOT NULL,
 `body` LONGTEXT NOT NULL,
 `occurred_at` VARCHAR(96) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `wasteland_world_events_server_time_idx` ON `wasteland_world_events` (`server_id`,`occurred_at`);

CREATE TABLE `wasteland_secret_branches` (
 `id` VARCHAR(96) PRIMARY KEY NOT NULL,
 `server_id` VARCHAR(96) NOT NULL,
 `parent_location_id` VARCHAR(96) NOT NULL,
 `name` LONGTEXT NOT NULL,
 `kind` VARCHAR(255) NOT NULL DEFAULT 'boss',
 `room` BIGINT NOT NULL DEFAULT 1,
 `chance_basis_points` BIGINT,
 `unlock_rule` VARCHAR(255) NOT NULL DEFAULT 'room_one_clear',
 `enabled` BIGINT NOT NULL DEFAULT 0,
 `revision` BIGINT NOT NULL DEFAULT 1,
 `created_by` LONGTEXT NOT NULL,
 `created_at` LONGTEXT NOT NULL,
 `updated_at` LONGTEXT NOT NULL, `access_requirement` VARCHAR(255) NOT NULL DEFAULT 'none'
 CHECK (`access_requirement` IN ('none','conduit_clue','guardian_key')),
 FOREIGN KEY (`parent_location_id`) REFERENCES `wasteland_locations`(`id`),
 CHECK (`room` = 1),
 CHECK (`kind` = 'boss'),
 CHECK (`unlock_rule` = 'room_one_clear'),
 CHECK (`chance_basis_points` IS NULL OR (`chance_basis_points` BETWEEN 1 AND 10000)),
 CHECK (`enabled` = 0 OR (`chance_basis_points` IS NOT NULL AND `chance_basis_points` BETWEEN 1 AND 10000))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `wasteland_secret_branches_parent_unique` ON `wasteland_secret_branches` (`parent_location_id`);

CREATE INDEX `wasteland_secret_branches_parent_idx` ON `wasteland_secret_branches` (`server_id`,`parent_location_id`);

CREATE TABLE `wasteland_secret_outcomes` (
 `branch_id` VARCHAR(96) NOT NULL,
 `server_id` VARCHAR(96) NOT NULL,
 `user_id` VARCHAR(96) NOT NULL,
 `character_id` VARCHAR(96) NOT NULL,
 `cycle` VARCHAR(96) NOT NULL,
 `revealed` BIGINT NOT NULL,
 `rolled_at` LONGTEXT NOT NULL,
 PRIMARY KEY (`branch_id`,`server_id`,`character_id`,`cycle`),
 FOREIGN KEY (`branch_id`) REFERENCES `wasteland_secret_branches`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `wasteland_secret_outcomes_character_idx` ON `wasteland_secret_outcomes` (`user_id`,`server_id`,`character_id`);

CREATE TABLE `wasteland_dungeon_links` (
 `id` VARCHAR(96) PRIMARY KEY NOT NULL,
 `server_id` VARCHAR(96) NOT NULL,
 `source_location_id` VARCHAR(96) NOT NULL REFERENCES `wasteland_locations`(`id`),
 `target_location_id` VARCHAR(96) NOT NULL REFERENCES `wasteland_locations`(`id`),
 `chance_basis_points` BIGINT,
 `enabled` BIGINT NOT NULL DEFAULT 0,
 `revision` BIGINT NOT NULL DEFAULT 1,
 `created_by` LONGTEXT NOT NULL,
 `created_at` LONGTEXT NOT NULL,
 `updated_at` LONGTEXT NOT NULL,
 CHECK (`source_location_id` != `target_location_id`),
 CHECK (`chance_basis_points` IS NULL OR (`chance_basis_points` BETWEEN 1 AND 9999)),
 CHECK (`enabled` = 0 OR `chance_basis_points` IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `wasteland_dungeon_links_source_unique` ON `wasteland_dungeon_links` (`source_location_id`);

CREATE INDEX `wasteland_dungeon_links_target_idx` ON `wasteland_dungeon_links` (`server_id`,`target_location_id`);

CREATE TABLE `wasteland_dungeon_link_outcomes` (
 `link_id` VARCHAR(96) NOT NULL REFERENCES `wasteland_dungeon_links`(`id`),
 `server_id` VARCHAR(96) NOT NULL,
 `user_id` VARCHAR(96) NOT NULL,
 `character_id` VARCHAR(96) NOT NULL,
 `cycle` VARCHAR(96) NOT NULL,
 `revealed` BIGINT NOT NULL,
 `rolled_at` LONGTEXT NOT NULL,
 PRIMARY KEY (`link_id`,`server_id`,`character_id`,`cycle`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `wasteland_dungeon_link_outcomes_character_idx` ON `wasteland_dungeon_link_outcomes` (`user_id`,`server_id`,`character_id`);

CREATE TABLE `wasteland_secret_caches` (
 `id` VARCHAR(96) PRIMARY KEY NOT NULL,
 `server_id` LONGTEXT NOT NULL,
 `location_id` VARCHAR(96) NOT NULL REFERENCES `wasteland_locations`(`id`),
 `chance_basis_points` BIGINT,
 `scrap_amount` BIGINT,
 `enabled` BIGINT NOT NULL DEFAULT 0,
 `revision` BIGINT NOT NULL DEFAULT 1,
 `created_by` LONGTEXT NOT NULL,
 `created_at` LONGTEXT NOT NULL,
 `updated_at` LONGTEXT NOT NULL, `grant_equipment` BIGINT NOT NULL DEFAULT 0 CHECK (`grant_equipment` IN (0,1)),
 CHECK (`chance_basis_points` IS NULL OR (`chance_basis_points` BETWEEN 1 AND 9999)),
 CHECK (`scrap_amount` IS NULL OR (`scrap_amount` BETWEEN 1 AND 1000000000)),
 CHECK (`enabled` = 0 OR (`chance_basis_points` IS NOT NULL AND `scrap_amount` IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE UNIQUE INDEX `wasteland_secret_caches_location_unique` ON `wasteland_secret_caches` (`location_id`);

CREATE TABLE `wasteland_secret_cache_outcomes` (
 `cache_id` VARCHAR(96) NOT NULL REFERENCES `wasteland_secret_caches`(`id`),
 `server_id` VARCHAR(96) NOT NULL,
 `user_id` VARCHAR(96) NOT NULL,
 `character_id` VARCHAR(96) NOT NULL,
 `cycle` VARCHAR(96) NOT NULL,
 `revealed` BIGINT NOT NULL,
 `scrap_awarded` BIGINT NOT NULL DEFAULT 0,
 `rolled_at` LONGTEXT NOT NULL, `equipment_item_id` LONGTEXT, `equipment_name` LONGTEXT,
 PRIMARY KEY (`cache_id`,`server_id`,`character_id`,`cycle`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `wasteland_secret_cache_outcomes_character_idx` ON `wasteland_secret_cache_outcomes` (`user_id`,`server_id`,`character_id`);

CREATE TABLE `wasteland_dungeon_objectives` (
 `server_id` VARCHAR(96) NOT NULL,
 `location_id` VARCHAR(96) NOT NULL REFERENCES `wasteland_locations`(`id`),
 `user_id` VARCHAR(96) NOT NULL,
 `character_id` VARCHAR(96) NOT NULL,
 `cycle` VARCHAR(96) NOT NULL,
 `objective` VARCHAR(96) NOT NULL CHECK (`objective` IN ('conduit_clue','guardian_key')),
 `earned_at` LONGTEXT NOT NULL,
 PRIMARY KEY (`server_id`,`location_id`,`character_id`,`cycle`,`objective`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX `wasteland_dungeon_objectives_character_idx` ON `wasteland_dungeon_objectives` (`user_id`,`server_id`,`character_id`);

CREATE TABLE active_ai_ticks (
  server_id VARCHAR(96) PRIMARY KEY NOT NULL,
  next_tick_at BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `active_ai_pilots` (
 server_id VARCHAR(96) NOT NULL,
 slot BIGINT NOT NULL CHECK (slot >= 0 AND slot < 16),
 state LONGTEXT NOT NULL CHECK (json_valid(state)),
 version BIGINT NOT NULL DEFAULT 1,
 last_action_at LONGTEXT NOT NULL,
 PRIMARY KEY (server_id, slot)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE active_agency_ticks (
  server_id VARCHAR(96) PRIMARY KEY NOT NULL,
  next_tick_at BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE agency_challenge_results (
 battle_id VARCHAR(96) PRIMARY KEY,
 server_id VARCHAR(96) NOT NULL,
 ai_slot BIGINT NOT NULL CHECK (ai_slot BETWEEN 10 AND 15),
 player_character_id LONGTEXT NOT NULL,
 agency_outcome LONGTEXT NOT NULL CHECK (agency_outcome IN ('win','loss','draw','escape')),
 completed_at LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE INDEX agency_challenge_results_world_slot ON agency_challenge_results(server_id,ai_slot);

CREATE TABLE ironclad_schema_migrations (
  name VARCHAR(160) PRIMARY KEY,
  sha256 CHAR(64) NOT NULL,
  status VARCHAR(16) NOT NULL,
  applied_at VARCHAR(32) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

INSERT INTO ironclad_schema_migrations(name,sha256,status,applied_at)
VALUES ('0001_baseline.sql','88772c19c9cc6322e064ea46e1a79f7e4060810f8ccfd422b14bea3acedf1929','applied',UTC_TIMESTAMP());
