CREATE TABLE `program_days` (
	`id` text PRIMARY KEY NOT NULL,
	`program_id` text NOT NULL,
	`routine_id` text NOT NULL,
	`position` integer NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `program_days_program` ON `program_days` (`program_id`);--> statement-breakpoint
CREATE INDEX `program_days_routine` ON `program_days` (`routine_id`);--> statement-breakpoint
ALTER TABLE `workouts` ADD `program_id` text;--> statement-breakpoint
ALTER TABLE `workouts` ADD `program_day_id` text;--> statement-breakpoint
-- Datos: cada rutina que tenía programa pasa a ser un día de ese programa, en el mismo orden.
INSERT INTO `program_days` (`id`, `program_id`, `routine_id`, `position`, `updated_at`, `deleted_at`)
SELECT lower(hex(randomblob(16))), `program_id`, `id`, `position`, `updated_at`, `deleted_at`
FROM `routines` WHERE `program_id` IS NOT NULL;--> statement-breakpoint
-- Los entrenos ya hechos con esas rutinas cuentan como días del programa, para que «toca» siga igual.
UPDATE `workouts` SET
  `program_day_id` = (SELECT pd.`id` FROM `program_days` pd WHERE pd.`routine_id` = `workouts`.`routine_id` LIMIT 1),
  `program_id` = (SELECT pd.`program_id` FROM `program_days` pd WHERE pd.`routine_id` = `workouts`.`routine_id` LIMIT 1)
WHERE `routine_id` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `routines` DROP COLUMN `program_id`;