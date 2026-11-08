import type { EquipmentKind, Tracking } from '@/db/schema';

import equipmentData from './equipment.json';
import exerciseData from './exercises.json';

// Súbelo cada vez que cambien los JSON: el seed vuelve a cargar el catálogo al arrancar.
export const CATALOG_VERSION = 1;

export type CatalogExercise = {
  id: string;
  name: string;
  aliases: string[];
  primary: string[];
  secondary: string[];
  mechanics: 'compound' | 'isolation';
  level: 'beginner' | 'intermediate' | 'advanced';
  tracking: Tracking;
  equipment: string[];
  instructions: string;
};

type CatalogData = {
  generic: { id: string; name: string; kind: EquipmentKind }[];
  machineTypes: Record<string, string[]>;
  brands: {
    id: string;
    name: string;
    parent?: string;
    country?: string;
    lines: { id: string; name: string; kind: EquipmentKind; machines: [string, string][] }[];
  }[];
  chains: { id: string; name: string; brands: string[]; note?: string }[];
};

const data = equipmentData as unknown as CatalogData;

export const catalogExercises = exerciseData as CatalogExercise[];
export const catalogBrands = data.brands;
export const catalogChains = data.chains;

export type CatalogEquipment = {
  id: string;
  brandId: string | null;
  lineId: string | null;
  name: string;
  kind: EquipmentKind;
  exercises: string[];
};

// Aplana genéricos y máquinas por línea en una sola lista de equipos con sus ejercicios.
export function catalogEquipment(): CatalogEquipment[] {
  const byEquipment = new Map<string, string[]>();
  for (const ex of catalogExercises) {
    for (const eq of ex.equipment) byEquipment.set(eq, [...(byEquipment.get(eq) ?? []), ex.id]);
  }
  const generic = data.generic.map((g) => ({
    id: g.id,
    brandId: null,
    lineId: null,
    name: g.name,
    kind: g.kind,
    exercises: byEquipment.get(g.id) ?? [],
  }));
  const machines = data.brands.flatMap((b) =>
    b.lines.flatMap((line) =>
      line.machines.map(([type, name]) => ({
        id: `${line.id}-${type}`,
        brandId: b.id,
        lineId: line.id,
        name,
        kind: type === 'functional-trainer' ? ('cable' as const) : line.kind,
        exercises: data.machineTypes[type] ?? [],
      })),
    ),
  );
  return [...generic, ...machines];
}

// Ids del catálogo de la v1 (AsyncStorage) → ids actuales.
export const LEGACY_EXERCISE_IDS: Record<string, string> = {
  bench: 'press-banca',
  'incline-db': 'press-inclinado-mancuernas',
  dips: 'fondos',
  ohp: 'press-militar',
  lateral: 'elevaciones-laterales',
  pushdown: 'extension-triceps-polea',
  deadlift: 'peso-muerto',
  pullup: 'dominadas',
  row: 'remo-barra',
  'lat-pulldown': 'jalon-pecho',
  curl: 'curl-barra',
  hammer: 'curl-martillo',
  squat: 'sentadilla',
  rdl: 'peso-muerto-rumano',
  'leg-press': 'prensa-piernas',
  lunge: 'zancadas',
  calf: 'gemelos-de-pie',
  plank: 'plancha',
};

export const DEFAULT_ROUTINES = [
  { name: 'Empuje', exercises: ['press-banca', 'press-militar', 'press-inclinado-mancuernas', 'extension-triceps-polea'] },
  { name: 'Tirón', exercises: ['peso-muerto', 'dominadas', 'remo-barra', 'curl-barra'] },
  { name: 'Pierna', exercises: ['sentadilla', 'peso-muerto-rumano', 'prensa-piernas', 'gemelos-de-pie'] },
];
