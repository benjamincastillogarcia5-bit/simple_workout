import { and, asc, eq, isNull } from 'drizzle-orm';

import { db, sqlite } from '@/db/client';
import { notify } from '@/db/events';
import { stamp, uuidv7 } from '@/db/ids';
import { programDays, programs, routineItems, routines, type RoutineItem, type Tracking } from '@/db/schema';
import type { Draft } from '@/store/drafts';

import { catalogIndex, equipmentLabel } from './catalog';

export async function listRoutines() {
  const [rs, items, idx, uses] = await Promise.all([
    db.select().from(routines).where(isNull(routines.deletedAt)).orderBy(asc(routines.position)),
    db.select().from(routineItems).where(isNull(routineItems.deletedAt)).orderBy(asc(routineItems.position)),
    catalogIndex(),
    db
      .selectDistinct({ routineId: programDays.routineId, name: programs.name })
      .from(programDays)
      .innerJoin(programs, eq(programs.id, programDays.programId))
      .where(and(isNull(programDays.deletedAt), isNull(programs.deletedAt))),
  ]);
  return rs.map((r) => ({
    ...r,
    exerciseNames: items
      .filter((i) => i.routineId === r.id)
      .map((i) => idx.exercises.get(i.exerciseId)?.name ?? i.exerciseId),
    // Nombres de los programas que la usan.
    programNames: uses.filter((u) => u.routineId === r.id).map((u) => u.name),
  }));
}

export type RoutineItemView = RoutineItem & { name: string; tracking: Tracking; equipmentName: string | null };

async function activeItems(routineId: string) {
  return db
    .select()
    .from(routineItems)
    .where(and(eq(routineItems.routineId, routineId), isNull(routineItems.deletedAt)))
    .orderBy(asc(routineItems.position));
}

export async function getRoutine(id: string) {
  const [r] = await db.select().from(routines).where(eq(routines.id, id));
  if (!r || r.deletedAt) return null;
  const idx = await catalogIndex();
  const items: RoutineItemView[] = await Promise.all(
    (await activeItems(id)).map(async (i) => ({
      ...i,
      name: idx.exercises.get(i.exerciseId)?.name ?? i.exerciseId,
      tracking: idx.exercises.get(i.exerciseId)?.tracking ?? 'weight_reps',
      equipmentName: await equipmentLabel(i.equipmentId),
    })),
  );
  return { ...r, items };
}

// Las rutinas nuevas van al final de la lista.
async function nextPosition() {
  const rows = await db.select({ position: routines.position }).from(routines).where(isNull(routines.deletedAt));
  return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
}

// Aplica el borrador entero de una vez: nombre, ejercicios nuevos, cambiados, reordenados y quitados.
export async function saveRoutine(draft: Draft) {
  const name = draft.name.trim() || 'Rutina sin nombre';
  await sqlite.withTransactionAsync(async () => {
    if (draft.isNew) {
      await db.insert(routines).values({ id: draft.routineId, name, position: await nextPosition(), updatedAt: stamp() });
    } else {
      await db.update(routines).set({ name, updatedAt: stamp() }).where(eq(routines.id, draft.routineId));
    }
    const existing = new Set((await activeItems(draft.routineId)).map((i) => i.id));
    for (const [position, item] of draft.items.entries()) {
      const values = {
        exerciseId: item.exerciseId,
        equipmentId: item.equipmentId,
        position,
        sets: item.sets,
        repMin: item.repMin,
        repMax: item.repMax,
        restS: item.restS,
        notes: item.notes,
        startWeightKg: item.startWeightKg,
        startUnit: item.startUnit,
        updatedAt: stamp(),
      };
      if (existing.delete(item.id)) {
        await db.update(routineItems).set(values).where(eq(routineItems.id, item.id));
      } else {
        await db.insert(routineItems).values({ id: item.id, routineId: draft.routineId, ...values });
      }
    }
    // Lo que queda en `existing` se quitó del borrador.
    for (const id of existing) {
      await db.update(routineItems).set({ deletedAt: Date.now(), updatedAt: stamp() }).where(eq(routineItems.id, id));
    }
  });
  notify();
}

export async function deleteRoutine(id: string) {
  const now = Date.now();
  await db.update(routines).set({ deletedAt: now, updatedAt: stamp() }).where(eq(routines.id, id));
  await db.update(routineItems).set({ deletedAt: now, updatedAt: stamp() }).where(eq(routineItems.routineId, id));
  // Sus días en los programas también desaparecen.
  await db.update(programDays).set({ deletedAt: now, updatedAt: stamp() }).where(eq(programDays.routineId, id));
  notify();
}

export async function duplicateRoutine(id: string) {
  const r = await getRoutine(id);
  if (!r) return null;
  const copyId = uuidv7();
  await db.insert(routines).values({
    id: copyId,
    name: `${r.name} (copia)`,
    position: await nextPosition(),
    notes: r.notes,
    updatedAt: stamp(),
  });
  if (r.items.length) {
    await db.insert(routineItems).values(
      r.items.map(({ name: _n, tracking: _t, equipmentName: _e, ...item }) => ({ ...item, id: uuidv7(), routineId: copyId, updatedAt: stamp() })),
    );
  }
  notify();
  return copyId;
}
