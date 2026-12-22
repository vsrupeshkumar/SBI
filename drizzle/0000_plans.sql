CREATE TABLE plans (owner TEXT PRIMARY KEY NOT NULL, profile TEXT NOT NULL, revision INTEGER NOT NULL, books TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE participants (owner TEXT NOT NULL, code TEXT NOT NULL, arm TEXT NOT NULL, stage TEXT NOT NULL, rating INTEGER NOT NULL, result TEXT, PRIMARY KEY(owner,code));
