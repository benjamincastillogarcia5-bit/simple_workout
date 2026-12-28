import { and, asc, eq, isNull } from 'drizzle-orm';

import { MUSCLE_GROUPS } from '@/catalog/muscles';
import { normalize, queryGroups } from '@/catalog/search-text';
import { db, sqlite } from '@/db/client';
import {
  brands,
  chainBrands,
  chains,
  equipment,
  equipmentLines,
  exerciseEquipment,
  exercises,
  gymEquipment,
  type Brand,
  type Equipment,
  type Exercise,
} from '@/db/schema';

import { getSettings, type Settings } from './settings';

// ─── Índice en memoria del catálogo (unos cientos de filas; se recarga si cambia) ───

type Index = {
  exercises: Map<string, Exercise>;
  equipment: Map<string, Equipment>;
  brands: Map<string, Brand>;
  lines: Map<string, string>;
  byExercise: Map<string, string[]>;
};

let cache: Promise<Index> | null = null;

export function invalidateCatalog() {
  cache = null;
}

export function catalogIndex(): Promise<Index> {
  cache ??= (async () => {
    const [ex, eq, br, ln, links] = await Promise.all([
      db.select().from(exercises).where(isNull(exercises.deletedAt)),
      db.select().from(equipment).where(isNull(equipment.deletedAt)),
      db.select().from(brands),
      db.select().from(equipmentLines),
      db.select().from(exerciseEquipment),
    ]);
    const byExercise = new Map<string, string[]>();
    for (const l of links) byExercise.set(l.exerciseId, [...(byExercise.get(l.exerciseId) ?? []), l.equipmentId]);
    return {
      exercises: new Map(ex.map((e) => [e.id, e])),
      equipment: new Map(eq.map((e) => [e.id, e])),
      brands: new Map(br.map((b) => [b.id, b])),
      lines: new Map(ln.map((l) => [l.id, l.name])),
      byExercise,
    };
  })();
  return cache;
}

// ─── Disponibilidad según marcas ocultas y «Mi gimnasio» ───

export type Availability = {
  hidden: Set<string>;
  gymEquipment: Set<string> | null;
};

export async function availabilityFor(settings?: Settings): Promise<Availability> {
  const s = settings ?? (await getSettings());
  const gymId = s.gymMode ? s.defaultGymId : null;
  const rows = gymId
    ? await db
        .select({ id: gymEquipment.equipmentId })
        .from(gymEquipment)
        .where(and(eq(gymEquipment.gymId, gymId), isNull(gymEquipment.deletedAt)))
    : null;
  return {
    hidden: new Set(s.hiddenBrandIds),
    gymEquipment: rows ? new Set(rows.map((r) => r.id)) : null,
  };
}

function brandHidden(idx: Index, brandId: string, hidden: Set<string>) {
  for (let id: string | null | undefined = brandId; id; id = idx.brands.get(id)?.parentBrandId) {
    if (hidden.has(id)) return true;
  }
  return false;
}

// Reglas: el equipo libre siempre está; la máquina genérica solo fuera de «Mi gimnasio»;
// una máquina de marca, si su marca no está oculta y (fuera de «Mi gimnasio» o está en el gimnasio).
function equipmentAvailable(idx: Index, e: Equipment, a: Availability) {
  if (!e.brandId) {
    const genericMachine = e.kind === 'selectorized' || e.kind === 'plate_loaded';
    return !genericMachine || !a.gymEquipment || e.id === 'smith';
  }
  if (brandHidden(idx, e.brandId, a.hidden)) return false;
  return !a.gymEquipment || a.gymEquipment.has(e.id);
}

export type MachineOption = Equipment & { brandName: string; lineName: string | null };

// Máquinas de marca disponibles para un ejercicio, para elegir en cuál se hace.
export async function machineOptions(exerciseId: string, a?: Availability): Promise<MachineOption[]> {
  const idx = await catalogIndex();
  const avail = a ?? (await availabilityFor());
  return (idx.byExercise.get(exerciseId) ?? [])
    .map((id) => idx.equipment.get(id))
    .filter((e): e is Equipment => !!e && !!e.brandId && equipmentAvailable(idx, e, avail))
    .map((e) => ({
      ...e,
      brandName: idx.brands.get(e.brandId!)?.name ?? '',
      lineName: e.lineId ? (idx.lines.get(e.lineId) ?? null) : null,
    }))
    .sort((x, y) => x.brandName.localeCompare(y.brandName) || x.name.localeCompare(y.name));
}

export function exerciseAvailable(idx: Index, id: string, a: Availability) {
  return (idx.byExercise.get(id) ?? []).some((eqId) => {
    const e = idx.equipment.get(eqId);
    return !!e && equipmentAvailable(idx, e, a);
  });
}

// ─── Búsqueda ───

let ftsAvailable = false;

// FTS5 viene activado en Android e iOS; en web el SQLite estándar no lo trae y se usa LIKE.
export async function ensureSearchIndex() {
  try {
    await sqlite.execAsync(
      `CREATE VIRTUAL TABLE IF NOT EXISTS exercises_fts USING fts5(exercise_id UNINDEXED, body, tokenize = 'unicode61 remove_diacritics 2');`,
    );
    ftsAvailable = true;
  } catch {
    ftsAvailable = false;
  }
}

export async function rebuildSearchIndex() {
  if (!ftsAvailable) return;
  await sqlite.withTransactionAsync(async () => {
    await sqlite.runAsync('DELETE FROM exercises_fts');
    await sqlite.runAsync(
      'INSERT INTO exercises_fts (exercise_id, body) SELECT id, search_text FROM exercises WHERE deleted_at IS NULL',
    );
  });
}

export function isFtsAvailable() {
  return ftsAvailable;
}

async function matchingIds(query: string): Promise<string[] | null> {
  const groups = queryGroups(query);
  if (!groups.length) return null;
  if (ftsAvailable) {
    const match = groups.map((g) => `(${g.map((t) => `"${t.replace(/"/g, '')}"*`).join(' OR ')})`).join(' AND ');
    const rows = await sqlite.getAllAsync<{ exercise_id: string }>(
      'SELECT exercise_id FROM exercises_fts WHERE exercises_fts MATCH ? ORDER BY bm25(exercises_fts) LIMIT 200',
      match,
    );
    return rows.map((r) => r.exercise_id);
  }
  const where = groups.map((g) => `(${g.map(() => 'search_text LIKE ?').join(' OR ')})`).join(' AND ');
  const params = groups.flatMap((g) => g.map((t) => `%${t}%`));
  const rows = await sqlite.getAllAsync<{ id: string }>(
    `SELECT id FROM exercises WHERE deleted_at IS NULL AND ${where} LIMIT 200`,
    ...params,
  );
  return rows.map((r) => r.id);
}

export type SearchFilters = { query: string; muscleGroup?: string | null };

export async function searchExercises({ query, muscleGroup }: SearchFilters): Promise<Exercise[]> {
  const [idx, avail, ids] = await Promise.all([catalogIndex(), availabilityFor(), matchingIds(query)]);
  const group = MUSCLE_GROUPS.find((g) => g.label === muscleGroup);
  const q = normalize(query);

  let list = ids ? ids.map((id) => idx.exercises.get(id)).filter((e): e is Exercise => !!e) : [...idx.exercises.values()];
  list = list.filter((e) => exerciseAvailable(idx, e.id, avail));
  if (group) list = list.filter((e) => e.primaryMuscles.some((m) => (group.muscles as string[]).includes(m)));

  if (!ids) return list.sort((a, b) => a.name.localeCompare(b.name));
  // Sube los que empiezan por la consulta, sin perder el orden de relevancia del resto.
  return list
    .map((e, i) => ({ e, i, starts: normalize(e.name).startsWith(q) ? 0 : 1 }))
    .sort((a, b) => a.starts - b.starts || a.i - b.i)
    .map((x) => x.e);
}

// ─── Lecturas para pantallas ───

export async function listBrands() {
  return db.select().from(brands).orderBy(asc(brands.name));
}

export async function listChains() {
  const [cs, links] = await Promise.all([db.select().from(chains), db.select().from(chainBrands)]);
  return cs.map((c) => ({ ...c, brandIds: links.filter((l) => l.chainId === c.id).map((l) => l.brandId) }));
}

export async function brandedMachines() {
  const idx = await catalogIndex();
  return [...idx.equipment.values()]
    .filter((e) => e.brandId)
    .map((e) => ({
      ...e,
      brandName: idx.brands.get(e.brandId!)?.name ?? '',
      lineName: e.lineId ? (idx.lines.get(e.lineId) ?? null) : null,
    }));
}

export async function equipmentLabel(equipmentId: string | null) {
  if (!equipmentId) return null;
  const idx = await catalogIndex();
  const e = idx.equipment.get(equipmentId);
  if (!e) return null;
  const brand = e.brandId ? idx.brands.get(e.brandId)?.name : null;
  return brand ? `${brand} ${e.name}` : e.name;
}
