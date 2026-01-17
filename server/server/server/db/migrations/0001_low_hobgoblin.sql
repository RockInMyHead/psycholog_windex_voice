CREATE TABLE `user_memories` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`type` text NOT NULL,
	`content` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_memories_user_id_type_unique` ON `user_memories` (`user_id`,`type`);--> statement-breakpoint
CREATE INDEX `user_memories_user_id_idx` ON `user_memories` (`user_id`);--> statement-breakpoint
CREATE INDEX `user_memories_type_idx` ON `user_memories` (`type`);