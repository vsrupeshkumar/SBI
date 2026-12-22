CREATE INDEX participants_owner ON participants(owner);
--> statement-breakpoint
CREATE TABLE plus_interest (owner TEXT PRIMARY KEY NOT NULL, feature TEXT NOT NULL, price INTEGER NOT NULL, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
