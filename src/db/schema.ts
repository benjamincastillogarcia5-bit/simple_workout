import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Columnas comunes de las tablas sincronizables: id generado en el dispositivo,
// reloj lógico híbrido para "gana la última escritura" y borrado lógico.
const synced = {
  updatedAt: text('updated_at').notNull(),
  deletedAt: integer('deleted_at'),
};

const json = <T>(name: string) => text(name, { mode: 'json' }).$type<T>();

// ─── Catálogo (incluido en la app; `custom` marca lo que añade el usuario) ───

export const brands = sqliteTable('brands', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  parentBrandId: text('parent_brand_id'),
  country: text('country'),
});

export const equipmentLines = sqliteTable('equipment_lines', {
  id: text('id').primaryKey(),
  brandId: text('brand_id').notNull(),
  name: text('name').notNull(),
});

export type EquipmentKind =
  | 'selectorized'
  | 'plate_loaded'
  | 'cable'
  | 'free_weight'
  | 'bodyweight'
  | 'accessory';

export const equipment = sqliteTable('equipment', {
  id: text('id').primaryKey(),
  brandId: text('brand_id'),
  lineId: text('line_id'),
  name: text('name').notNull(),
  kind: text('kind').$type<EquipmentKind>().notNull(),
  stackIncrementKg: real('stack_increment_kg'),
  custom: integer('custom', { mode: 'boolean' }).notNull().default(false),
  ...synced,
});

export type Tracking = 'weight_reps' | 'reps' | 'time';

export const exercises = sqliteTable('exercises', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  aliases: json<string[]>('aliases').notNull(),
  primaryMuscles: json<string[]>('primary_muscles').notNull(),
  secondaryMuscles: json<string[]>('secondary_muscles').notNull(),
  mechanics: text('mechanics').$type<'compound' | 'isolation'>().notNull(),
  level: text('level').$type<'beginner' | 'intermediate' | 'advanced'>().notNull(),
  tracking: text('tracking').$type<Tracking>().notNull(),
  instructions: text('instructions').notNull(),
  // Texto normalizado (sin acentos, minúsculas) para la búsqueda de respaldo sin FTS5.
  searchText: text('search_text').notNull(),
  custom: integer('custom', { mode: 'boolean' }).notNull().default(false),
  ...synced,
});

export const exerciseEquipment = sqliteTable(
  'exercise_equipment',
  {
    exerciseId: text('exercise_id').notNull(),
    equipmentId: text('equipment_id').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.exerciseId, t.equipmentId] }),
    index('exercise_equipment_equipment').on(t.equipmentId),
  ],
);

export const chains = sqliteTable('chains', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  note: text('note'),
});

export const chainBrands = sqliteTable(
  'chain_brands',
  {
    chainId: text('chain_id').notNull(),
    brandId: text('brand_id').notNull(),
  },
  (t) => [primaryKey({ columns: [t.chainId, t.brandId] })],
);

// ─── Solo local: versión del catálogo, id del dispositivo, migraciones hechas ───

export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

// ─── Datos del usuario (sincronizables) ───

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).notNull(),
  ...synced,
});

export const gyms = sqliteTable('gyms', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  chainId: text('chain_id'),
  ...synced,
});

// El id es `${gymId}:${equipmentId}` para que cada fila tenga identidad estable al sincronizar.
export const gymEquipment = sqliteTable('gym_equipment', {
  id: text('id').primaryKey(),
  gymId: text('gym_id').notNull(),
  equipmentId: text('equipment_id').notNull(),
  ...synced,
}, (t) => [index('gym_equipment_gym').on(t.gymId)]);

export const programs = sqliteTable('programs', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  notes: text('notes'),
  source: text('source').$type<'manual' | 'ai' | 'import' | 'seed'>().notNull(),
  ...synced,
});

// Las rutinas son independientes: un programa las usa a través de program_days.
export const routines = sqliteTable('routines', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  position: integer('position').notNull().default(0),
  notes: text('notes'),
  ...synced,
});

// Días de un programa, en orden. Relación n:m entre programas y rutinas: una rutina puede estar en
// varios programas, o varias veces en el mismo (Torso A · Pierna A · Torso A · Pierna B).
export const programDays = sqliteTable(
  'program_days',
  {
    id: text('id').primaryKey(),
    programId: text('program_id').notNull(),
    routineId: text('routine_id').notNull(),
    position: integer('position').notNull(),
    ...synced,
  },
  (t) => [index('program_days_program').on(t.programId), index('program_days_routine').on(t.routineId)],
);

export const routineItems = sqliteTable('routine_items', {
  id: text('id').primaryKey(),
  routineId: text('routine_id').notNull(),
  exerciseId: text('exercise_id').notNull(),
  equipmentId: text('equipment_id'),
  position: integer('position').notNull(),
  sets: integer('sets').notNull().default(3),
  repMin: integer('rep_min'),
  repMax: integer('rep_max'),
  targetRpe: real('target_rpe'),
  restS: integer('rest_s'),
  supersetGroup: integer('superset_group'),
  notes: text('notes'),
  // Peso con el que empezar si nunca has hecho el ejercicio (por ejemplo, al venir de otra app).
  // Se guarda en kg; `startUnit` es la unidad en que lo escribiste y con la que se mostrará.
  startWeightKg: real('start_weight_kg'),
  startUnit: text('start_unit').$type<WeightUnit>(),
  ...synced,
}, (t) => [index('routine_items_routine').on(t.routineId)]);

export const workouts = sqliteTable('workouts', {
  id: text('id').primaryKey(),
  routineId: text('routine_id'),
  // Si se empezó como un día de un programa: sirve para saber qué día toca después.
  programId: text('program_id'),
  programDayId: text('program_day_id'),
  gymId: text('gym_id'),
  name: text('name').notNull(),
  startedAt: integer('started_at').notNull(),
  endedAt: integer('ended_at'),
  notes: text('notes'),
  bodyweightKg: real('bodyweight_kg'),
  ...synced,
}, (t) => [index('workouts_ended').on(t.endedAt)]);

export const workoutExercises = sqliteTable('workout_exercises', {
  id: text('id').primaryKey(),
  workoutId: text('workout_id').notNull(),
  exerciseId: text('exercise_id').notNull(),
  equipmentId: text('equipment_id'),
  position: integer('position').notNull(),
  // Objetivo copiado de la rutina al empezar, para que cambiar la rutina no altere entrenos pasados.
  repMin: integer('rep_min'),
  repMax: integer('rep_max'),
  restS: integer('rest_s'),
  // Unidad con la que se registró (el peso siempre se guarda en kg; esto es solo cómo se muestra).
  unit: text('unit').$type<WeightUnit>(),
  notes: text('notes'),
  ...synced,
}, (t) => [
  index('workout_exercises_workout').on(t.workoutId),
  index('workout_exercises_exercise').on(t.exerciseId),
]);

export type WeightUnit = 'kg' | 'lb';

export type SetKind = 'warmup' | 'working' | 'drop' | 'failure';

export const sets = sqliteTable('sets', {
  id: text('id').primaryKey(),
  workoutExerciseId: text('workout_exercise_id').notNull(),
  position: integer('position').notNull(),
  kind: text('kind').$type<SetKind>().notNull().default('working'),
  weightKg: real('weight_kg'),
  reps: integer('reps'),
  rpe: real('rpe'),
  durationS: integer('duration_s'),
  distanceM: real('distance_m'),
  completedAt: integer('completed_at'),
  ...synced,
}, (t) => [index('sets_workout_exercise').on(t.workoutExerciseId)]);

export const bodyMetrics = sqliteTable('body_metrics', {
  id: text('id').primaryKey(),
  measuredAt: integer('measured_at').notNull(),
  weightKg: real('weight_kg'),
  bodyFatPct: real('body_fat_pct'),
  source: text('source').$type<'manual' | 'health_connect' | 'healthkit'>().notNull(),
  ...synced,
});

export type Exercise = typeof exercises.$inferSelect;
export type Equipment = typeof equipment.$inferSelect;
export type Brand = typeof brands.$inferSelect;
export type Gym = typeof gyms.$inferSelect;
export type Routine = typeof routines.$inferSelect;
export type Program = typeof programs.$inferSelect;
export type ProgramDay = typeof programDays.$inferSelect;
export type RoutineItem = typeof routineItems.$inferSelect;
export type Workout = typeof workouts.$inferSelect;
export type WorkoutExercise = typeof workoutExercises.$inferSelect;
export type WorkSet = typeof sets.$inferSelect;
