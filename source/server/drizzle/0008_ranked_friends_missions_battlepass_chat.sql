ALTER TABLE accounts ADD COLUMN coins INTEGER NOT NULL DEFAULT 500;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN rank_points INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN wins INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN losses INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN kills INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN deaths INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN headshots INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN shots INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN hits INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN bp_xp INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN unlocked TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN missions TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN last_report INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN target_kills INTEGER NOT NULL DEFAULT 20;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN match_minutes INTEGER NOT NULL DEFAULT 5;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN weapons_preset TEXT NOT NULL DEFAULT 'all';
--> statement-breakpoint
CREATE TABLE friends (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  friend_name TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE room_invites (
  id TEXT PRIMARY KEY,
  to_name TEXT NOT NULL,
  from_name TEXT NOT NULL,
  code TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_code TEXT NOT NULL,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'chat',
  created_at INTEGER NOT NULL DEFAULT 0
);
