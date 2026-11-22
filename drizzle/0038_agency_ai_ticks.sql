CREATE TABLE IF NOT EXISTS active_agency_ticks (
  server_id TEXT PRIMARY KEY NOT NULL,
  next_tick_at INTEGER NOT NULL DEFAULT 0
);
