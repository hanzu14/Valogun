ALTER TABLE accounts ADD COLUMN character TEXT NOT NULL DEFAULT 'vex';
--> statement-breakpoint
ALTER TABLE accounts ADD COLUMN skins TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE players ADD COLUMN character TEXT NOT NULL DEFAULT 'vex';
--> statement-breakpoint
ALTER TABLE players ADD COLUMN skin TEXT NOT NULL DEFAULT 'standard';
