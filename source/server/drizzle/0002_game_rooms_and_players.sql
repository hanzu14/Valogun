DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE rooms (
  code TEXT PRIMARY KEY,
  host_name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  name TEXT NOT NULL,
  team TEXT NOT NULL,
  agent TEXT NOT NULL DEFAULT 'Vex',
  x REAL NOT NULL DEFAULT 0,
  y REAL NOT NULL DEFAULT 1.7,
  z REAL NOT NULL DEFAULT 0,
  yaw REAL NOT NULL DEFAULT 0,
  pitch REAL NOT NULL DEFAULT 0,
  health INTEGER NOT NULL DEFAULT 100,
  alive INTEGER NOT NULL DEFAULT 1,
  kills INTEGER NOT NULL DEFAULT 0,
  deaths INTEGER NOT NULL DEFAULT 0,
  firing_seq INTEGER NOT NULL DEFAULT 0,
  weapon TEXT NOT NULL DEFAULT 'rifle',
  last_seen INTEGER NOT NULL DEFAULT 0,
  joined_at INTEGER NOT NULL DEFAULT 0
);
