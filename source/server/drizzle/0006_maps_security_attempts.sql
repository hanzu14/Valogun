ALTER TABLE rooms ADD COLUMN map TEXT NOT NULL DEFAULT 'dustyard';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN iterations INTEGER NOT NULL DEFAULT 100000;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN hit_window_start INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN hit_window_damage INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE auth_attempts (
  id TEXT PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
