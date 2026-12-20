ALTER TABLE accounts ADD COLUMN banned_until INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN cheat_strikes INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN last_daily INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN daily_streak INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN last_spin INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN last_draw INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN bp_premium INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN title TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN banner TEXT NOT NULL DEFAULT 'red';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN avatar TEXT NOT NULL DEFAULT '🦊';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN tour_week TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN tour_wins INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN tour_entered TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN tour_claimed TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN invited_by TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE clans ADD COLUMN war_points INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE clans ADD COLUMN war_wins INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN account_id TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE players ADD COLUMN strikes INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN strike_at INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN kind TEXT NOT NULL DEFAULT 'normal';
--> statement-breakpoint
CREATE TABLE gifts (
  id TEXT PRIMARY KEY,
  from_name TEXT NOT NULL,
  to_name TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  item TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0
);
