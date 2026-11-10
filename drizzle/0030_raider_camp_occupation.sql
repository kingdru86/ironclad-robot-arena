ALTER TABLE wasteland_locations ADD COLUMN camp_level integer NOT NULL DEFAULT 1;
--> statement-breakpoint
CREATE TABLE raider_camp_occupations (
 location_id text PRIMARY KEY NOT NULL REFERENCES wasteland_locations(id),
 server_id text NOT NULL,
 user_id text NOT NULL,
 character_id text NOT NULL,
 character_name text NOT NULL,
 camp_level integer NOT NULL CHECK(camp_level BETWEEN 1 AND 10),
 captured_at text NOT NULL,
 expires_at text NOT NULL,
 capture_battle_id text NOT NULL UNIQUE REFERENCES turn_battles(id)
);
--> statement-breakpoint
CREATE INDEX raider_camp_occupations_owner_idx ON raider_camp_occupations(server_id,user_id,expires_at);
--> statement-breakpoint
CREATE INDEX raider_camp_occupations_character_idx ON raider_camp_occupations(server_id,character_id,expires_at);
--> statement-breakpoint
CREATE TRIGGER raider_camp_occupation_limit_insert BEFORE INSERT ON raider_camp_occupations
WHEN (SELECT COUNT(*) FROM raider_camp_occupations WHERE server_id=NEW.server_id AND user_id=NEW.user_id AND expires_at>NEW.captured_at)>=3
BEGIN SELECT RAISE(ABORT,'raider camp testing ownership limit reached'); END;
--> statement-breakpoint
CREATE TRIGGER raider_camp_occupation_limit_update BEFORE UPDATE ON raider_camp_occupations
WHEN (OLD.user_id!=NEW.user_id OR OLD.server_id!=NEW.server_id)
AND (SELECT COUNT(*) FROM raider_camp_occupations WHERE server_id=NEW.server_id AND user_id=NEW.user_id AND expires_at>NEW.captured_at AND location_id!=NEW.location_id)>=3
BEGIN SELECT RAISE(ABORT,'raider camp testing ownership limit reached'); END;
