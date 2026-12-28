import { and, asc, eq, inArray, isNull } from 'drizzle-orm';

import { db, sqlite } from '@/db/client';
import { notify } from '@/db/events';
import { stamp, uuidv7 } from '@/db/ids';
import {
  routineItems,
  routines,
  sets,
  workoutExercises,
  workouts,
  type Tracking,
  type WeightUnit,
  type Workout,
  type WorkoutExercise,
  type WorkSet,
} from '@/db/schema';

import { MUSCLE_FOCUS, type BodyFocus, type Muscle } from '@/catalog/muscles';
import { STARTING_WEIGHT_KG } from '@/units';

import { catalogIndex, equipmentLabel } from './catalog';
import { getSettings } from './settings';

export type ActiveExercise = Omit<WorkoutExercise, 'unit'> & {
  unit: WeightUnit;
  name: string;
  tracking: Tracking;
  equipmentName: string | null;
  sets: WorkSet[];
};

export type FullWorkout = Workout & { exercises: ActiveExercise[] };

type SetValues = Pick<WorkSet, 'weightKg' | 'reps' | 'durationS'>;

const DEFAULT_SETS = 3;

function defaultSet(tracking: Tracking, unit: WeightUnit): SetValues {
  if (tracking === 'time') return { weightKg: null, reps: null, durationS: 30 };
  if (tracking === 'reps') return { weightKg: null, reps: 10, durationS: null };
  return { weightKg: STARTING_WEIGHT_KG[unit], reps: 8, durationS: null };
}

// ─── Lecturas ───

export async function getWorkout(id: string): Promise<FullWorkout | null> {
  const [w] = await db.select().from(workouts).where(eq(workouts.id, id));
  if (!w || w.deletedAt) return null;
  const [idx, { unit: defaultUnit }] = await Promise.all([catalogIndex(), getSettings()]);
  const wes = await db
    .select()
    .from(workoutExercises)
    .where(and(eq(workoutExercises.workoutId, id), isNull(workoutExercises.deletedAt)))
    .orderBy(asc(workoutExercises.position));
  const allSets = wes.length
    ? await db
        .select()
        .from(sets)
        .where(and(inArray(sets.workoutExerciseId, wes.map((e) => e.id)), isNull(sets.deletedAt)))
        .orderBy(asc(sets.position))
    : [];
  const exercises = await Promise.all(
    wes.map(async (we) => {
      const ex = idx.exercises.get(we.exerciseId);
      return {
        ...we,
        // Los ejercicios anteriores a las unidades no tienen unidad guardada: se muestran en la predeterminada.
        unit: we.unit ?? defaultUnit,
        name: ex?.name ?? we.exerciseId,
        tracking: ex?.tracking ?? 'weight_reps',
        equipmentName: await equipmentLabel(we.equipmentId),
        sets: allSets.filter((s) => s.workoutExerciseId === we.id),
      };
    }),
  );
  return { ...w, exercises };
}

export async function getActiveWorkout(): Promise<FullWorkout | null> {
  const [w] = await db
    .select({ id: workouts.id })
    .from(workouts)
    .where(and(isNull(workouts.endedAt), isNull(workouts.deletedAt)))
    .limit(1);
  return w ? getWorkout(w.id) : null;
}

export type HistoryRow = Workout & { volume: number; exerciseCount: number };

export async function listHistory(limit = 200): Promise<HistoryRow[]> {
  const rows = await sqlite.getAllAsync<{
    id: string;
    volume: number;
    exercise_count: number;
  }>(
    `SELECT w.id,
            COALESCE(SUM(CASE WHEN s.completed_at IS NOT NULL THEN s.weight_kg * s.reps END), 0) AS volume,
            COUNT(DISTINCT we.id) AS exercise_count
       FROM workouts w
       LEFT JOIN workout_exercises we ON we.workout_id = w.id AND we.deleted_at IS NULL
       LEFT JOIN sets s ON s.workout_exercise_id = we.id AND s.deleted_at IS NULL
      WHERE w.ended_at IS NOT NULL AND w.deleted_at IS NULL
      GROUP BY w.id
      ORDER BY w.started_at DESC
      LIMIT ?`,
    limit,
  );
  if (!rows.length) return [];
  const ws = await db.select().from(workouts).where(inArray(workouts.id, rows.map((r) => r.id)));
  const byId = new Map(ws.map((w) => [w.id, w]));
  return rows.map((r) => ({ ...byId.get(r.id)!, volume: r.volume, exerciseCount: r.exercise_count }));
}

// Series de la última vez con ese ejercicio: primero en la misma máquina, si no en cualquiera.
async function lastSets(
  exerciseId: string,
  equipmentId: string | null,
): Promise<{ sets: SetValues[]; unit: WeightUnit | null } | null> {
  const find = (sameEquipment: boolean) =>
    sqlite.getFirstAsync<{ id: string; unit: WeightUnit | null }>(
      `SELECT we.id, we.unit FROM workout_exercises we
         JOIN workouts w ON w.id = we.workout_id
        WHERE we.exercise_id = ? AND we.deleted_at IS NULL
          AND w.ended_at IS NOT NULL AND w.deleted_at IS NULL
          ${sameEquipment ? 'AND we.equipment_id IS ?' : ''}
          AND EXISTS (SELECT 1 FROM sets s WHERE s.workout_exercise_id = we.id AND s.completed_at IS NOT NULL AND s.deleted_at IS NULL)
        ORDER BY w.started_at DESC LIMIT 1`,
      ...(sameEquipment ? [exerciseId, equipmentId] : [exerciseId]),
    );
  const we = (await find(true)) ?? (equipmentId ? await find(false) : null);
  if (!we) return null;
  const rows = await db
    .select()
    .from(sets)
    .where(and(eq(sets.workoutExerciseId, we.id), isNull(sets.deletedAt)))
    .orderBy(asc(sets.position));
  return {
    unit: we.unit,
    sets: rows.filter((s) => s.completedAt).map(({ weightKg, reps, durationS }) => ({ weightKg, reps, durationS })),
  };
}

// ─── Escrituras ───

type Plan = {
  sets: number;
  repMin: number | null;
  repMax: number | null;
  restS: number | null;
  startWeightKg?: number | null;
  startUnit?: WeightUnit | null;
};

async function insertExercise(
  workoutId: string,
  exerciseId: string,
  equipmentId: string | null,
  position: number,
  plan?: Plan,
) {
  const idx = await catalogIndex();
  const tracking = idx.exercises.get(exerciseId)?.tracking ?? 'weight_reps';
  const last = await lastSets(exerciseId, equipmentId);
  const previous = last?.sets;
  // La unidad de la última vez con este ejercicio; si nunca lo hiciste, la del peso inicial de la rutina o la de Ajustes.
  const unit = last?.unit ?? plan?.startUnit ?? (await getSettings()).unit;
  // La rutina manda en cuántas series; la última vez, en con cuánto peso. Sin historial, se parte del objetivo de reps.
  const count = plan?.sets ?? previous?.length ?? DEFAULT_SETS;
  const fallback = defaultSet(tracking, unit);
  if (fallback.reps != null && plan?.repMin != null) fallback.reps = plan.repMin;
  // Sin historial, el peso inicial que pusiste en la rutina (por ejemplo, el último de tu app anterior).
  if (fallback.weightKg != null && plan?.startWeightKg != null) fallback.weightKg = plan.startWeightKg;
  const values = Array.from({ length: count }, (_, i) => previous?.[Math.min(i, previous.length - 1)] ?? fallback);

  const id = uuidv7();
  const updatedAt = stamp();
  await db.insert(workoutExercises).values({
    id,
    workoutId,
    exerciseId,
    equipmentId,
    position,
    repMin: plan?.repMin ?? null,
    repMax: plan?.repMax ?? null,
    restS: plan?.restS ?? null,
    unit,
    updatedAt,
  });
  await db.insert(sets).values(
    values.map((v, i) => ({ id: uuidv7(), workoutExerciseId: id, position: i, kind: 'working' as const, ...v, updatedAt: stamp() })),
  );
  return id;
}

// `day`: si la rutina se empieza como un día de un programa, para que el programa avance.
export async function startWorkout(routineId?: string, day?: { programId: string; dayId: string }) {
  const { defaultGymId } = await getSettings();
  const [routine] = routineId ? await db.select().from(routines).where(eq(routines.id, routineId)) : [];
  const id = uuidv7();
  await db.insert(workouts).values({
    id,
    routineId: routine?.id ?? null,
    programId: routine && day ? day.programId : null,
    programDayId: routine && day ? day.dayId : null,
    gymId: defaultGymId,
    name: routine?.name ?? 'Entreno libre',
    startedAt: Date.now(),
    updatedAt: stamp(),
  });
  if (routine) {
    const items = await db
      .select()
      .from(routineItems)
      .where(and(eq(routineItems.routineId, routine.id), isNull(routineItems.deletedAt)))
      .orderBy(asc(routineItems.position));
    for (const [i, item] of items.entries()) {
      await insertExercise(id, item.exerciseId, item.equipmentId, i, item);
    }
  }
  notify();
  return id;
}

export async function addExercise(workoutId: string, exerciseId: string, equipmentId: string | null) {
  const existing = await db
    .select({ id: workoutExercises.id })
    .from(workoutExercises)
    .where(eq(workoutExercises.workoutId, workoutId));
  const id = await insertExercise(workoutId, exerciseId, equipmentId, existing.length);
  notify();
  return id;
}

export async function removeExercise(workoutExerciseId: string) {
  const now = Date.now();
  await db.update(workoutExercises).set({ deletedAt: now, updatedAt: stamp() }).where(eq(workoutExercises.id, workoutExerciseId));
  await db.update(sets).set({ deletedAt: now, updatedAt: stamp() }).where(eq(sets.workoutExerciseId, workoutExerciseId));
  notify();
}

export async function addSet(workoutExerciseId: string) {
  const rows = await db
    .select()
    .from(sets)
    .where(and(eq(sets.workoutExerciseId, workoutExerciseId), isNull(sets.deletedAt)))
    .orderBy(asc(sets.position));
  const prev = rows[rows.length - 1];
  await db.insert(sets).values({
    id: uuidv7(),
    workoutExerciseId,
    position: (prev?.position ?? -1) + 1,
    kind: 'working',
    weightKg: prev?.weightKg ?? null,
    reps: prev?.reps ?? null,
    durationS: prev?.durationS ?? null,
    updatedAt: stamp(),
  });
  notify();
}

// Cambiar un valor también actualiza las series pendientes siguientes que tenían el mismo valor.
// Corregir una serie ya hecha solo cambia esa: lo que viene después no tiene por qué ser igual.
export async function updateSet(setId: string, patch: Partial<SetValues>) {
  const [target] = await db.select().from(sets).where(eq(sets.id, setId));
  if (!target) return;
  await db.update(sets).set({ ...patch, updatedAt: stamp() }).where(eq(sets.id, setId));
  if (target.completedAt) {
    notify();
    return;
  }
  const siblings = await db
    .select()
    .from(sets)
    .where(and(eq(sets.workoutExerciseId, target.workoutExerciseId), isNull(sets.deletedAt)));
  for (const s of siblings) {
    if (s.position <= target.position || s.completedAt) continue;
    const next: Partial<SetValues> = {};
    for (const key of Object.keys(patch) as (keyof SetValues)[]) {
      if (s[key] === target[key]) next[key] = patch[key];
    }
    if (Object.keys(next).length) await db.update(sets).set({ ...next, updatedAt: stamp() }).where(eq(sets.id, s.id));
  }
  notify();
}

export async function completeSet(setId: string) {
  await db.update(sets).set({ completedAt: Date.now(), updatedAt: stamp() }).where(eq(sets.id, setId));
  notify();
}

// Devuelve true si quedó algo guardado (al menos una serie hecha); si no, el entreno se descarta.
export async function finishWorkout(workoutId: string): Promise<boolean> {
  const w = await getWorkout(workoutId);
  if (!w) return false;
  const now = Date.now();
  let kept = 0;
  for (const e of w.exercises) {
    const pending = e.sets.filter((s) => !s.completedAt);
    for (const s of pending) await db.update(sets).set({ deletedAt: now, updatedAt: stamp() }).where(eq(sets.id, s.id));
    if (pending.length === e.sets.length) {
      await db.update(workoutExercises).set({ deletedAt: now, updatedAt: stamp() }).where(eq(workoutExercises.id, e.id));
    } else {
      kept++;
    }
  }
  await db
    .update(workouts)
    .set(kept ? { endedAt: now, updatedAt: stamp() } : { endedAt: now, deletedAt: now, updatedAt: stamp() })
    .where(eq(workouts.id, workoutId));
  notify();
  return kept > 0;
}

export async function deleteWorkout(workoutId: string) {
  await db.update(workouts).set({ deletedAt: Date.now(), updatedAt: stamp() }).where(eq(workouts.id, workoutId));
  notify();
}

// Cambia cómo se muestra el peso de un ejercicio. Lo guardado (en kg) no cambia, y la próxima vez se recuerda.
export async function setExerciseUnit(workoutExerciseId: string, unit: WeightUnit) {
  await db.update(workoutExercises).set({ unit, updatedAt: stamp() }).where(eq(workoutExercises.id, workoutExerciseId));
  notify();
}

// Nota libre del ejercicio en este entreno (ajustes de la máquina, molestias…). Vacía = sin nota.
export async function setExerciseNote(workoutExerciseId: string, note: string) {
  await db
    .update(workoutExercises)
    .set({ notes: note.trim() || null, updatedAt: stamp() })
    .where(eq(workoutExercises.id, workoutExerciseId));
  notify();
}

// ─── Resumen para la tarjeta de compartir ───

export type WorkoutSummary = {
  workout: FullWorkout;
  durationMs: number;
  sets: number;
  volumeKg: number;
  // Zonas trabajadas, de más a menos series. La primera es la que se dibuja.
  focus: BodyFocus[];
  unit: WeightUnit;
};

export async function getWorkoutSummary(id: string): Promise<WorkoutSummary | null> {
  const w = await getWorkout(id);
  if (!w) return null;
  const [idx, { unit }] = await Promise.all([catalogIndex(), getSettings()]);
  const perFocus = new Map<BodyFocus, number>();
  let setCount = 0;
  let volumeKg = 0;
  for (const e of w.exercises) {
    const done = e.sets.filter((s) => s.completedAt);
    setCount += done.length;
    volumeKg += done.reduce((n, s) => n + (s.weightKg ?? 0) * (s.reps ?? 0), 0);
    // Un ejercicio cuenta para cada zona de sus músculos principales (fondos: pecho y brazos).
    const zones = new Set(
      (idx.exercises.get(e.exerciseId)?.primaryMuscles ?? []).map((m) => MUSCLE_FOCUS[m as Muscle]).filter(Boolean),
    );
    for (const z of zones) perFocus.set(z, (perFocus.get(z) ?? 0) + done.length);
  }
  const focus = [...perFocus].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([z]) => z);
  return {
    workout: w,
    durationMs: (w.endedAt ?? Date.now()) - w.startedAt,
    sets: setCount,
    volumeKg,
    focus,
    unit,
  };
}
