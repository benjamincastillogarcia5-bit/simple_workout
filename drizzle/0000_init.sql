CREATE TABLE `body_metrics` (
	`id` text PRIMARY KEY NOT NULL,
	`measured_at` integer NOT NULL,
	`weight_kg` real,
	`body_fat_pct` real,
	`source` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `brands` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`parent_brand_id` text,
	`country` text
);
--> statement-breakpoint
CREATE TABLE `chain_brands` (
	`chain_id` text NOT NULL,
	`brand_id` text NOT NULL,
	PRIMARY KEY(`chain_id`, `brand_id`)
);
--> statement-breakpoint
CREATE TABLE `chains` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`note` text
);
--> statement-breakpoint
CREATE TABLE `equipment` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text,
	`line_id` text,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`stack_increment_kg` real,
	`custom` integer DEFAULT false NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `equipment_lines` (
	`id` text PRIMARY KEY NOT NULL,
	`brand_id` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `exercise_equipment` (
	`exercise_id` text NOT NULL,
	`equipment_id` text NOT NULL,
	PRIMARY KEY(`exercise_id`, `equipment_id`)
);
--> statement-breakpoint
CREATE INDEX `exercise_equipment_equipment` ON `exercise_equipment` (`equipment_id`);--> statement-breakpoint
CREATE TABLE `exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`aliases` text NOT NULL,
	`primary_muscles` text NOT NULL,
	`secondary_muscles` text NOT NULL,
	`mechanics` text NOT NULL,
	`level` text NOT NULL,
	`tracking` text NOT NULL,
	`instructions` text NOT NULL,
	`search_text` text NOT NULL,
	`custom` integer DEFAULT false NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `gym_equipment` (
	`id` text PRIMARY KEY NOT NULL,
	`gym_id` text NOT NULL,
	`equipment_id` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `gym_equipment_gym` ON `gym_equipment` (`gym_id`);--> statement-breakpoint
CREATE TABLE `gyms` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`chain_id` text,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `programs` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`notes` text,
	`source` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `routine_items` (
	`id` text PRIMARY KEY NOT NULL,
	`routine_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`equipment_id` text,
	`position` integer NOT NULL,
	`sets` integer DEFAULT 3 NOT NULL,
	`rep_min` integer,
	`rep_max` integer,
	`target_rpe` real,
	`rest_s` integer,
	`superset_group` integer,
	`notes` text,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `routine_items_routine` ON `routine_items` (`routine_id`);--> statement-breakpoint
CREATE TABLE `routines` (
	`id` text PRIMARY KEY NOT NULL,
	`program_id` text,
	`name` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `sets` (
	`id` text PRIMARY KEY NOT NULL,
	`workout_exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	`kind` text DEFAULT 'working' NOT NULL,
	`weight_kg` real,
	`reps` integer,
	`rpe` real,
	`duration_s` integer,
	`distance_m` real,
	`completed_at` integer,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `sets_workout_exercise` ON `sets` (`workout_exercise_id`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `workout_exercises` (
	`id` text PRIMARY KEY NOT NULL,
	`workout_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`equipment_id` text,
	`position` integer NOT NULL,
	`notes` text,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `workout_exercises_workout` ON `workout_exercises` (`workout_id`);--> statement-breakpoint
CREATE INDEX `workout_exercises_exercise` ON `workout_exercises` (`exercise_id`);--> statement-breakpoint
CREATE TABLE `workouts` (
	`id` text PRIMARY KEY NOT NULL,
	`routine_id` text,
	`gym_id` text,
	`name` text NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`notes` text,
	`bodyweight_kg` real,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `workouts_ended` ON `workouts` (`ended_at`);