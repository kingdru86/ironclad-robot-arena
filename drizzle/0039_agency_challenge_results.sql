-- A completed player challenge is recorded once, independently of reward claims.
CREATE TABLE agency_challenge_results (
 battle_id TEXT PRIMARY KEY,
 server_id TEXT NOT NULL,
 ai_slot INTEGER NOT NULL CHECK (ai_slot BETWEEN 10 AND 15),
 player_character_id TEXT NOT NULL,
 agency_outcome TEXT NOT NULL CHECK (agency_outcome IN ('win','loss','draw','escape')),
 completed_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX agency_challenge_results_world_slot ON agency_challenge_results(server_id,ai_slot);
