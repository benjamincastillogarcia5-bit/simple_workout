import AsyncStorage from '@react-native-async-storage/async-storage';
import { eq } from 'drizzle-orm';

import {
  CATALOG_VERSION,
  catalogBrands,
  catalogChains,
  catalogEquipment,
  catalogExercises,
  DEFAULT_ROUTINES,
  LEGACY_EXERCISE_IDS,
} from '@/catalog';
import { muscleLabel } from '@/catalog/muscles';
import { normalize } from '@/catalog/search-text';

import { db, openDatabase, sqlite } from './client';
import { setDeviceId, stamp, uuidv7 } from './ids';
import { ensureSearchIndex, invalidateCatalog, rebuildSearchIndex } from './repo/catalog';
import { getSettings, setSetting } from './repo/settings';
import {
  brands,
  chainBrands,
  chains,
  equipment,
  equipmentLines,
  exerciseEquipment,
  exercises,
  meta,
  programDays,
  programs,
  routineItems,
  routines,
  sets,
  workoutExercises,
  workouts,
} from './schema';

async function getMeta(key: string) {
  const [row] = await db.select().from(meta).where(eq(meta.key, key));
  return row?.value ?? null;
}

async function setMeta(key: string, value: string) {
  await db.insert(meta).values({ key, value }).onConflictDoUpdate({ target: meta.key, set: { value } });
}

async function insertChunked<T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>, size = 50) {
  for (let i = 0; i < rows.length; i += size) await insert(rows.slice(i, i + size));
}

// Vuelve a cargar el catálogo incluido cuando cambia CATALOG_VERSION. Lo que creó el usuario (`custom`) se respeta.
async function seedCatalog() {
  if ((await getMeta('catalog_version')) === String(CATALOG_VERSION)) return;

  const eqList = catalogEquipment();
  const brandName = new Map(catalogBrands.map((b) => [b.id, b.name]));
  const equipmentByExercise = new Map<string, string[]>();
  for (const e of eqList) {
    for (const ex of e.exercises) equipmentByExercise.set(ex, [...(equipmentByExercise.get(ex) ?? []), e.id]);
  }
  const eqById = new Map(eqList.map((e) => [e.id, e]));
  const updatedAt = stamp();

  await sqlite.withTransactionAsync(async () => {
    const customExercises = await db.select({ id: exercises.id }).from(exercises).where(eq(exercises.custom, true));
    await db.delete(brands);
    await db.delete(equipmentLines);
    await db.delete(chains);
    await db.delete(chainBrands);
    await db.delete(equipment).where(eq(equipment.custom, false));
    await db.delete(exercises).where(eq(exercises.custom, false));
    const keep = customExercises.map((e) => e.id);
    if (keep.length) {
      const all = await db.select().from(exerciseEquipment);
      await db.delete(exerciseEquipment);
      await insertChunked(all.filter((l) => keep.includes(l.exerciseId)), (c) => db.insert(exerciseEquipment).values(c));
    } else {
      await db.delete(exerciseEquipment);
    }

    await db.insert(brands).values(
      catalogBrands.map((b) => ({ id: b.id, name: b.name, parentBrandId: b.parent ?? null, country: b.country ?? null })),
    );
    const lines = catalogBrands.flatMap((b) => b.lines.map((l) => ({ id: l.id, brandId: b.id, name: l.name })));
    if (lines.length) await insertChunked(lines, (c) => db.insert(equipmentLines).values(c));
    await insertChunked(
      eqList.map(({ exercises: _, ...e }) => ({ ...e, custom: false, updatedAt })),
      (c) => db.insert(equipment).values(c),
    );
    await insertChunked(
      catalogExercises.map((e) => {
        const gear = (equipmentByExercise.get(e.id) ?? []).map((id) => eqById.get(id)!);
        const searchText = normalize(
          [
            e.name,
            ...e.aliases,
            ...[...e.primary, ...e.secondary].map(muscleLabel),
            ...gear.map((g) => `${g.brandId ? brandName.get(g.brandId) : ''} ${g.name}`),
          ].join(' '),
        );
        return {
          id: e.id,
          name: e.name,
          aliases: e.aliases,
          primaryMuscles: e.primary,
          secondaryMuscles: e.secondary,
          mechanics: e.mechanics,
          level: e.level,
          tracking: e.tracking,
          instructions: e.instructions,
          searchText,
          custom: false,
          updatedAt,
        };
      }),
      (c) => db.insert(exercises).values(c),
    );
    await insertChunked(
      eqList.flatMap((e) => e.exercises.map((exerciseId) => ({ exerciseId, equipmentId: e.id }))),
      (c) => db.insert(exerciseEquipment).values(c).onConflictDoNothing(),
    );
    await db.insert(chains).values(catalogChains.map((c) => ({ id: c.id, name: c.name, note: c.note ?? null })));
    const cb = catalogChains.flatMap((c) => c.brands.map((brandId) => ({ chainId: c.id, brandId })));
    if (cb.length) await db.insert(chainBrands).values(cb);
    await setMeta('catalog_version', String(CATALOG_VERSION));
  });
  invalidateCatalog();
}

async function createRoutine(name: string, position: number, exerciseIds: string[]) {
  const id = uuidv7();
  await db.insert(routines).values({ id, name, position, updatedAt: stamp() });
  if (exerciseIds.length) {
    await db.insert(routineItems).values(
      exerciseIds.map((exerciseId, i) => ({ id: uuidv7(), routineId: id, exerciseId, position: i, sets: 3, updatedAt: stamp() })),
    );
  }
  return id;
}

async function createProgram(name: string, source: 'seed' | 'import', list: { name: string; exercises: string[] }[]) {
  const programId = uuidv7();
  await db.insert(programs).values({ id: programId, name, source, updatedAt: stamp() });
  for (const [i, r] of list.entries()) {
    const routineId = await createRoutine(r.name, i, r.exercises);
    await db.insert(programDays).values({ id: uuidv7(), programId, routineId, position: i, updatedAt: stamp() });
  }
  return programId;
}

// ─── Migración desde la v1 (un JSON en AsyncStorage manejado por zustand) ───

const LEGACY_KEY = 'simple-workout';

type LegacySet = { weight: number; reps: number; done: boolean };
type LegacyWorkout = {
  id: string;
  name: string;
  startedAt: number;
  endedAt?: number;
  exercises: { exerciseId: string; sets: LegacySet[] }[];
};
type LegacyState = {
  routines?: { name: string; exerciseIds: string[] }[];
  history?: LegacyWorkout[];
  active?: LegacyWorkout;
};

async function importLegacyWorkout(w: LegacyWorkout, active: boolean) {
  const id = uuidv7();
  await db.insert(workouts).values({
    id,
    name: w.name,
    startedAt: w.startedAt,
    endedAt: active ? null : (w.endedAt ?? w.startedAt),
    updatedAt: stamp(),
  });
  let position = 0;
  for (const e of w.exercises) {
    const exerciseId = LEGACY_EXERCISE_IDS[e.exerciseId];
    if (!exerciseId) continue;
    const weId = uuidv7();
    await db.insert(workoutExercises).values({ id: weId, workoutId: id, exerciseId, position: position++, updatedAt: stamp() });
    const list = active ? e.sets : e.sets.filter((s) => s.done);
    if (!list.length) continue;
    await db.insert(sets).values(
      list.map((s, i) => ({
        id: uuidv7(),
        workoutExerciseId: weId,
        position: i,
        kind: 'working' as const,
        weightKg: s.weight,
        reps: s.reps,
        completedAt: s.done ? (w.endedAt ?? w.startedAt) : null,
        updatedAt: stamp(),
      })),
    );
  }
}

// Devuelve true si había datos de la v1 (y entonces no se crean las rutinas de ejemplo).
async function migrateLegacy(): Promise<boolean> {
  if (await getMeta('legacy_migrated')) return false;
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(LEGACY_KEY);
  } catch {
    raw = null;
  }
  if (!raw) {
    await setMeta('legacy_migrated', 'none');
    return false;
  }
  const state = (JSON.parse(raw) as { state?: LegacyState }).state ?? {};
  await sqlite.withTransactionAsync(async () => {
    const legacyRoutines = (state.routines ?? []).map((r) => ({
      name: r.name,
      exercises: r.exerciseIds.map((id) => LEGACY_EXERCISE_IDS[id]).filter(Boolean),
    }));
    if (legacyRoutines.length) await setSetting('currentProgramId', await createProgram('Mis rutinas', 'import', legacyRoutines));
    for (const w of state.history ?? []) await importLegacyWorkout(w, false);
    if (state.active) await importLegacyWorkout(state.active, true);
    await setMeta('legacy_migrated', new Date().toISOString());
    await setMeta('defaults_seeded', 'legacy');
  });
  // Se guarda una copia del JSON original por si algo salió mal.
  await AsyncStorage.setItem(`${LEGACY_KEY}.v1-backup`, raw);
  await AsyncStorage.removeItem(LEGACY_KEY);
  return true;
}

async function seedDefaults() {
  if (await getMeta('defaults_seeded')) return;
  await sqlite.withTransactionAsync(async () => {
    const programId = await createProgram('Empuje / tirón / pierna', 'seed', DEFAULT_ROUTINES);
    await setSetting('currentProgramId', programId);
    await setMeta('defaults_seeded', new Date().toISOString());
  });
}

export async function initDatabase() {
  await openDatabase();
  let deviceId = await getMeta('device_id');
  if (!deviceId) {
    deviceId = uuidv7().slice(-12);
    await setMeta('device_id', deviceId);
  }
  setDeviceId(deviceId);
  await ensureSearchIndex();
  await seedCatalog();
  // El índice FTS5 es barato de reconstruir (unos cientos de filas), así siempre queda al día.
  await rebuildSearchIndex();
  await migrateLegacy();
  await seedDefaults();
  await chooseCurrentProgram();
}

// Una sola vez, para quien ya tenía programas antes de existir «programa actual»: el último que entrenó o, si no, el primero.
async function chooseCurrentProgram() {
  if (await getMeta('current_program_chosen')) return;
  if (!(await getSettings()).currentProgramId) {
    const [recent] = await sqlite.getAllAsync<{ id: string }>(
      `SELECT p.id FROM programs p LEFT JOIN workouts w ON w.program_id = p.id AND w.deleted_at IS NULL
       WHERE p.deleted_at IS NULL GROUP BY p.id ORDER BY MAX(w.started_at) DESC, p.id LIMIT 1`,
    );
    if (recent) await setSetting('currentProgramId', recent.id);
  }
  await setMeta('current_program_chosen', new Date().toISOString());
}
