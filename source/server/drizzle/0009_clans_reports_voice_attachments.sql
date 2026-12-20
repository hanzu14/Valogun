ALTER TABLE accounts ADD COLUMN clan TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN attachments TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN achievements TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN blocked TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
CREATE TABLE clans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  logo TEXT NOT NULL DEFAULT '🐺',
  owner_id TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL,
  reported_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE voice_signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_code TEXT NOT NULL,
  from_player TEXT NOT NULL,
  to_player TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
