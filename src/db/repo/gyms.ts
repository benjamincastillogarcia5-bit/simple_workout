import { and, asc, eq, isNull } from 'drizzle-orm';

import { db } from '@/db/client';
import { notify } from '@/db/events';
import { stamp, uuidv7 } from '@/db/ids';
import { gymEquipment, gyms } from '@/db/schema';

import { getSettings, setSetting } from './settings';

export async function listGyms() {
  return db.select().from(gyms).where(isNull(gyms.deletedAt)).orderBy(asc(gyms.name));
}

export async function getGym(id: string) {
  const [gym] = await db.select().from(gyms).where(eq(gyms.id, id));
  if (!gym || gym.deletedAt) return null;
  const rows = await db
    .select({ id: gymEquipment.equipmentId })
    .from(gymEquipment)
    .where(and(eq(gymEquipment.gymId, id), isNull(gymEquipment.deletedAt)));
  return { ...gym, equipmentIds: new Set(rows.map((r) => r.id)) };
}

export async function createGym(name: string, chainId: string | null) {
  const id = uuidv7();
  await db.insert(gyms).values({ id, name, chainId, updatedAt: stamp() });
  // El primer gimnasio queda como predeterminado.
  if (!(await getSettings()).defaultGymId) await setSetting('defaultGymId', id);
  notify();
  return id;
}

export async function updateGym(id: string, patch: { name?: string; chainId?: string | null }) {
  await db.update(gyms).set({ ...patch, updatedAt: stamp() }).where(eq(gyms.id, id));
  notify();
}

export async function deleteGym(id: string) {
  await db.update(gyms).set({ deletedAt: Date.now(), updatedAt: stamp() }).where(eq(gyms.id, id));
  const s = await getSettings();
  if (s.defaultGymId === id) {
    await setSetting('defaultGymId', null);
    await setSetting('gymMode', false);
  }
  notify();
}

export async function setGymEquipment(gymId: string, equipmentId: string, present: boolean) {
  const id = `${gymId}:${equipmentId}`;
  const updatedAt = stamp();
  const deletedAt = present ? null : Date.now();
  await db
    .insert(gymEquipment)
    .values({ id, gymId, equipmentId, updatedAt, deletedAt })
    .onConflictDoUpdate({ target: gymEquipment.id, set: { updatedAt, deletedAt } });
  notify();
}
