import { and, asc, desc, eq, inArray, isNotNull, isNull } from 'drizzle-orm';

import type { ImportPlan } from '@/ai/parse';
import { db, sqlite } from '@/db/client';
import { notify } from '@/db/events';
import { stamp, uuidv7 } from '@/db/ids';
import { programDays, programs, routineItems, routines, workouts, type ProgramDay } from '@/db/schema';

import { catalogIndex } from './catalog';
import { getSettings, setSetting } from './settings';

// Un programa es una secuencia de días; cada día es una rutina. Las rutinas son independientes:
// la misma puede estar en varios programas, o varias veces en uno (A · B · A · C).

export type DayView = ProgramDay & { routineName: string; exerciseNames: string[] };

async function activeDays(programIds: string[]) {
  if (!programIds.length) return [];
  return db
    .select()
    .from(programDays)
    .where(and(inArray(programDays.programId, programIds), isNull(programDays.deletedAt)))
    .orderBy(asc(programDays.position));
}

// Nombre y ejercicios de cada rutina, para mostrar los días.
async function routineSummaries() {
  const [rs, items, idx] = await Promise.all([
    db.select({ id: routines.id, name: routines.name }).from(routines).where(isNull(routines.deletedAt)),
    db
      .select({ routineId: routineItems.routineId, exerciseId: routineItems.exerciseId })
      .from(routineItems)
      .where(isNull(routineItems.deletedAt))
      .orderBy(asc(routineItems.position)),
    catalogIndex(),
  ]);
  const names = new Map<string, string[]>();
  for (const i of items) names.set(i.routineId, [...(names.get(i.routineId) ?? []), idx.exercises.get(i.exerciseId)?.name ?? i.exerciseId]);
  return new Map(rs.map((r) => [r.id, { name: r.name, exerciseNames: names.get(r.id) ?? [] }]));
}

// El día que toca: el siguiente al último entreno terminado de este programa (vuelve al principio al acabar).
async function nextDayId(programId: string, days: ProgramDay[]) {
  if (!days.length) return null;
  const [last] = await db
    .select({ dayId: workouts.programDayId, routineId: workouts.routineId })
    .from(workouts)
    .where(and(eq(workouts.programId, programId), isNotNull(workouts.endedAt), isNull(workouts.deletedAt)))
    .orderBy(desc(workouts.startedAt))
    .limit(1);
  if (!last) return days[0].id;
  let i = days.findIndex((d) => d.id === last.dayId);
  // Si ese día se quitó del programa, se busca por la rutina.
  if (i < 0) i = days.findIndex((d) => d.routineId === last.routineId);
  return days[(i + 1) % days.length].id;
}

async function withDays<T extends { id: string }>(ps: T[]) {
  const [days, summaries] = await Promise.all([activeDays(ps.map((p) => p.id)), routineSummaries()]);
  return Promise.all(
    ps.map(async (p) => {
      const own: DayView[] = days
        .filter((d) => d.programId === p.id && summaries.has(d.routineId))
        .map((d) => ({ ...d, routineName: summaries.get(d.routineId)!.name, exerciseNames: summaries.get(d.routineId)!.exerciseNames }));
      const nextId = await nextDayId(p.id, own);
      return { ...p, days: own, nextDay: own.find((d) => d.id === nextId) ?? null };
    }),
  );
}

export async function listPrograms() {
  const [ps, settings] = await Promise.all([
    db.select().from(programs).where(isNull(programs.deletedAt)).orderBy(asc(programs.name)),
    getSettings(),
  ]);
  const list = await withDays(ps);
  return list.map((p) => ({ ...p, isCurrent: p.id === settings.currentProgramId }));
}

export async function getProgram(id: string) {
  const [p] = await db.select().from(programs).where(eq(programs.id, id));
  if (!p || p.deletedAt) return null;
  const [withD] = await withDays([p]);
  return { ...withD, isCurrent: (await getSettings()).currentProgramId === id };
}

// Lo que muestra Hoy: el programa actual y el día que toca.
export async function getToday() {
  const { currentProgramId } = await getSettings();
  return currentProgramId ? getProgram(currentProgramId) : null;
}

export async function setCurrentProgram(id: string | null) {
  await setSetting('currentProgramId', id);
}

// ─── Guardar el borrador del editor de programa ───

export type ProgramDraft = {
  programId: string;
  isNew: boolean;
  name: string;
  days: { id: string; routineId: string }[];
};

export async function saveProgram(draft: ProgramDraft) {
  const name = draft.name.trim() || 'Programa sin nombre';
  await sqlite.withTransactionAsync(async () => {
    if (draft.isNew) {
      await db.insert(programs).values({ id: draft.programId, name, source: 'manual', updatedAt: stamp() });
    } else {
      await db.update(programs).set({ name, updatedAt: stamp() }).where(eq(programs.id, draft.programId));
    }
    const existing = new Set((await activeDays([draft.programId])).map((d) => d.id));
    for (const [position, day] of draft.days.entries()) {
      if (existing.delete(day.id)) {
        await db.update(programDays).set({ position, routineId: day.routineId, updatedAt: stamp() }).where(eq(programDays.id, day.id));
      } else {
        await db.insert(programDays).values({ id: day.id, programId: draft.programId, routineId: day.routineId, position, updatedAt: stamp() });
      }
    }
    for (const id of existing) {
      await db.update(programDays).set({ deletedAt: Date.now(), updatedAt: stamp() }).where(eq(programDays.id, id));
    }
  });
  // El primer programa que creas pasa a ser el actual.
  if (draft.isNew && !(await getSettings()).currentProgramId) await setCurrentProgram(draft.programId);
  notify();
}

// Borra el programa y sus días. Las rutinas no se tocan: siguen en Rutinas y en otros programas.
export async function deleteProgram(id: string) {
  const now = Date.now();
  await sqlite.withTransactionAsync(async () => {
    await db.update(programs).set({ deletedAt: now, updatedAt: stamp() }).where(eq(programs.id, id));
    await db.update(programDays).set({ deletedAt: now, updatedAt: stamp() }).where(eq(programDays.programId, id));
  });
  if ((await getSettings()).currentProgramId === id) await setCurrentProgram(null);
  notify();
}

// Añade una rutina como último día de un programa (desde el editor de rutina).
export async function appendDay(programId: string, routineId: string) {
  const days = await activeDays([programId]);
  const position = days.reduce((max, d) => Math.max(max, d.position + 1), 0);
  await db.insert(programDays).values({ id: uuidv7(), programId, routineId, position, updatedAt: stamp() });
  await db.update(programs).set({ updatedAt: stamp() }).where(eq(programs.id, programId));
  notify();
}

// Programas que usan una rutina (cada uno una vez, aunque la repita).
export async function programsWithRoutine(routineId: string) {
  const rows = await db
    .selectDistinct({ id: programs.id, name: programs.name })
    .from(programDays)
    .innerJoin(programs, eq(programs.id, programDays.programId))
    .where(and(eq(programDays.routineId, routineId), isNull(programDays.deletedAt), isNull(programs.deletedAt)));
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

// ─── Lo que llega de «Usa tu propia IA» ───

async function nextRoutinePosition() {
  const rows = await db.select({ position: routines.position }).from(routines).where(isNull(routines.deletedAt));
  return rows.reduce((max, r) => Math.max(max, r.position + 1), 0);
}

// Guarda lo que llegó de la IA, ya revisado: siempre crea las rutinas y, con varias (o si la IA le dio nombre),
// un programa con un día por rutina. Si no tenías programa actual, este pasa a serlo.
export async function saveImportedPlan(plan: ImportPlan): Promise<{ programId: string | null; routineIds: string[] }> {
  const programId = plan.routines.length > 1 || plan.name ? uuidv7() : null;
  const routineIds: string[] = [];
  await sqlite.withTransactionAsync(async () => {
    let position = await nextRoutinePosition();
    for (const r of plan.routines) {
      const items = r.items.filter((i) => i.exerciseId);
      if (!items.length) continue;
      const routineId = uuidv7();
      routineIds.push(routineId);
      await db.insert(routines).values({ id: routineId, name: r.name, position: position++, updatedAt: stamp() });
      await db.insert(routineItems).values(
        items.map((i, n) => ({
          id: uuidv7(),
          routineId,
          exerciseId: i.exerciseId!,
          equipmentId: i.equipmentId,
          position: n,
          sets: i.sets,
          repMin: i.repMin,
          repMax: i.repMax,
          targetRpe: i.rpe,
          restS: i.restS,
          notes: i.notes,
          updatedAt: stamp(),
        })),
      );
    }
    if (programId) {
      await db.insert(programs).values({
        id: programId,
        name: plan.name?.trim() || 'Programa de mi IA',
        notes: plan.notes,
        source: 'ai',
        updatedAt: stamp(),
      });
      await db.insert(programDays).values(
        routineIds.map((routineId, i) => ({ id: uuidv7(), programId, routineId, position: i, updatedAt: stamp() })),
      );
    }
  });
  if (programId && !(await getSettings()).currentProgramId) await setCurrentProgram(programId);
  notify();
  return { programId, routineIds };
}
