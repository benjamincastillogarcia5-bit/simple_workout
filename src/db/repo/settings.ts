import { db } from '@/db/client';
import { notify } from '@/db/events';
import { stamp } from '@/db/ids';
import { settings, type WeightUnit } from '@/db/schema';
import type { ThemePreference } from '@/store/theme';

export type Settings = {
  hiddenBrandIds: string[];
  gymMode: boolean;
  defaultGymId: string | null;
  restSeconds: number;
  theme: ThemePreference;
  // Unidad por defecto para ejercicios que nunca has hecho. Cada ejercicio recuerda la última que usaste.
  unit: WeightUnit;
  // Lo que escribes en «Usa tu propia IA» para que la IA te conozca. Se recuerda entre usos.
  aiProfile: AiProfile;
  // El programa que se sigue ahora: Hoy muestra el día que toca de este programa.
  currentProgramId: string | null;
};

export type AiLevel = 'beginner' | 'intermediate' | 'advanced';

export type AiProfile = {
  goal: string;
  days: number;
  minutes: number;
  level: AiLevel;
  notes: string;
  includeHistory: boolean;
};

const DEFAULTS: Settings = {
  hiddenBrandIds: [],
  gymMode: false,
  defaultGymId: null,
  restSeconds: 90,
  theme: 'system',
  unit: 'kg',
  currentProgramId: null,
  aiProfile: { goal: '', days: 3, minutes: 60, level: 'beginner', notes: '', includeHistory: true },
};

export async function getSettings(): Promise<Settings> {
  const rows = await db.select().from(settings);
  const stored = Object.fromEntries(rows.filter((r) => r.deletedAt == null).map((r) => [r.key, r.value]));
  return { ...DEFAULTS, ...stored } as Settings;
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  const updatedAt = stamp();
  await db
    .insert(settings)
    .values({ key, value, updatedAt })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt, deletedAt: null } });
  notify();
}
