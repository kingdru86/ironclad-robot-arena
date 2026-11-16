CREATE TABLE IF NOT EXISTS active_ai_ticks (
  server_id TEXT PRIMARY KEY NOT NULL,
  next_tick_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS active_ai_pilots (
  server_id TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK (slot >= 0 AND slot < 10),
  state TEXT NOT NULL CHECK (json_valid(state)),
  version INTEGER NOT NULL DEFAULT 1,
  last_action_at TEXT NOT NULL,
  PRIMARY KEY (server_id, slot)
);
