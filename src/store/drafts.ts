import { create } from 'zustand';

import type { Tracking, WeightUnit } from '@/db/schema';

// Borrador de una rutina mientras se edita. Nada llega a SQLite hasta pulsar Guardar.
export type DraftItem = {
  id: string;
  exerciseId: string;
  equipmentId: string | null;
  sets: number;
  repMin: number | null;
  repMax: number | null;
  restS: number | null;
  notes: string | null;
  startWeightKg: number | null;
  startUnit: WeightUnit | null;
  // Solo para mostrar.
  name: string;
  tracking: Tracking;
  equipmentName: string | null;
};

export type Draft = {
  routineId: string;
  isNew: boolean;
  name: string;
  items: DraftItem[];
  // Foto de lo guardado, para saber si hay cambios pendientes.
  original: string;
};

const snapshot = (d: Pick<Draft, 'name' | 'items'>) =>
  JSON.stringify({
    name: d.name.trim(),
    items: d.items.map(({ id, exerciseId, equipmentId, sets, repMin, repMax, restS, notes, startWeightKg, startUnit }) => ({
      id,
      exerciseId,
      equipmentId,
      sets,
      repMin,
      repMax,
      restS,
      notes,
      startWeightKg,
      startUnit,
    })),
  });

export const isDirty = (d: Draft) => snapshot(d) !== d.original;

type DraftState = {
  drafts: Record<string, Draft>;
  start: (key: string, draft: Omit<Draft, 'original'>) => void;
  edit: (key: string, fn: (d: Draft) => Partial<Draft>) => void;
  clear: (key: string) => void;
};

export const useDrafts = create<DraftState>()((set) => ({
  drafts: {},
  start: (key, draft) => set((s) => ({ drafts: { ...s.drafts, [key]: { ...draft, original: snapshot(draft) } } })),
  edit: (key, fn) =>
    set((s) => {
      const d = s.drafts[key];
      return d ? { drafts: { ...s.drafts, [key]: { ...d, ...fn(d) } } } : s;
    }),
  clear: (key) =>
    set((s) => {
      const { [key]: _, ...rest } = s.drafts;
      return { drafts: rest };
    }),
}));
