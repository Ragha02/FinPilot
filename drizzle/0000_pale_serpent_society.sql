CREATE TABLE `decisions` (
	`entry` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`status` text NOT NULL,
	`stamp` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `entries` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`ref` text NOT NULL,
	`party` text NOT NULL,
	`day` text NOT NULL,
	`kind` text NOT NULL,
	`amount` integer NOT NULL,
	`against` text NOT NULL,
	`tax` integer,
	`reported` integer,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ref_owner` ON `entries` (`owner`,`ref`);