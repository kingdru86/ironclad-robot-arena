-- Preserve all existing AI pilot saves while increasing the roster from 10 to 16.
CREATE TABLE active_ai_pilots_expanded (
 server_id TEXT NOT NULL,
 slot INTEGER NOT NULL CHECK (slot >= 0 AND slot < 16),
 state TEXT NOT NULL CHECK (json_valid(state)),
 version INTEGER NOT NULL DEFAULT 1,
 last_action_at TEXT NOT NULL,
 PRIMARY KEY (server_id, slot)
);
--> statement-breakpoint
INSERT INTO active_ai_pilots_expanded(server_id,slot,state,version,last_action_at)
 SELECT server_id,slot,state,version,last_action_at FROM active_ai_pilots;
--> statement-breakpoint
DROP TABLE active_ai_pilots;
--> statement-breakpoint
ALTER TABLE active_ai_pilots_expanded RENAME TO active_ai_pilots;
