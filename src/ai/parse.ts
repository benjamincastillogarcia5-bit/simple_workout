import { normalize } from '@/catalog/search-text';
import { catalogIndex, searchExercises } from '@/db/repo/catalog';
import type { Exercise, Tracking } from '@/db/schema';

// «Pegar rutina de mi IA»: saca el JSON de la respuesta (aunque venga con texto alrededor o en un bloque
// de código), lo comprueba contra el catálogo y devuelve un plan para revisar. Nada se guarda aquí.

export type ImportItem = {
  key: string;
  // Lo que escribió la IA, para mostrarlo si no se reconoce.
  rawId: string;
  rawName: string | null;
  exerciseId: string | null;
  equipmentId: string | null;
  name: string | null;
  tracking: Tracking;
  // Parecidos del catálogo cuando el id no existe.
  suggestions: Pick<Exercise, 'id' | 'name'>[];
  sets: number;
  repMin: number | null;
  repMax: number | null;
  rpe: number | null;
  restS: number | null;
  notes: string | null;
};

export type ImportRoutine = { key: string; name: string; items: ImportItem[] };

export type ImportPlan = {
  name: string | null;
  notes: string | null;
  routines: ImportRoutine[];
  // Avisos generales: datos ignorados o corregidos.
  warnings: string[];
};

export class ImportError extends Error {}

// ─── Extraer el JSON ───

// Recorre el texto y devuelve cada bloque {...} o [...] equilibrado, respetando las cadenas.
function balancedBlocks(text: string) {
  const blocks: string[] = [];
  for (let start = 0; start < text.length; start++) {
    const open = text[start];
    if (open !== '{' && open !== '[') continue;
    const stack: string[] = [];
    let inString = false;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (inString) {
        if (c === '\\') i++;
        else if (c === '"') inString = false;
        continue;
      }
      if (c === '"') inString = true;
      else if (c === '{' || c === '[') stack.push(c === '{' ? '}' : ']');
      else if (c === '}' || c === ']') {
        if (stack.pop() !== c) break;
        if (!stack.length) {
          blocks.push(text.slice(start, i + 1));
          start = i;
          break;
        }
      }
    }
  }
  return blocks;
}

function tryParse(candidate: string): unknown {
  const cleaned = candidate
    .replace(/[“”]/g, '"')
    // Comas sobrantes antes de cerrar, un descuido típico.
    .replace(/,\s*([}\]])/g, '$1');
  try {
    return JSON.parse(cleaned);
  } catch {
    return undefined;
  }
}

export function extractJson(text: string): unknown {
  const fenced = [...text.matchAll(/```(?:json|JSON)?\s*\n?([\s\S]*?)```/g)].map((m) => m[1]);
  // El bloque más largo primero: suele ser el programa entero y no un ejemplo suelto.
  const candidates = [...fenced, ...balancedBlocks(text)].sort((a, b) => b.length - a.length);
  for (const c of candidates) {
    const value = tryParse(c.trim());
    if (value && typeof value === 'object') return value;
  }
  throw new ImportError('No encontré un JSON en el texto. Pega la respuesta completa de tu IA, con el bloque de código.');
}

// ─── Leer campos con tolerancia (español o inglés) ───

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

function field(o: Obj, names: string[]): unknown {
  for (const n of names) if (o[n] !== undefined && o[n] !== null) return o[n];
  return undefined;
}

function str(v: unknown): string | null {
  if (typeof v === 'string' && v.trim()) return v.trim();
  if (typeof v === 'number') return String(v);
  return null;
}

function num(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.').replace(/[^\d.]/g, '')) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

// «6-8», «6–8», «6 a 8», «8», 8, «AMRAP» (sin objetivo).
function parseReps(v: unknown): { repMin: number | null; repMax: number | null } {
  if (typeof v === 'number') {
    const n = clamp(Math.round(v), 1, 100);
    return { repMin: n, repMax: n };
  }
  const s = str(v);
  if (!s) return { repMin: null, repMax: null };
  const nums = (s.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0);
  if (!nums.length) return { repMin: null, repMax: null };
  const a = clamp(nums[0], 1, 100);
  const b = clamp(nums[1] ?? nums[0], 1, 100);
  return { repMin: Math.min(a, b), repMax: Math.max(a, b) };
}

// «90», «90 s», «2 min», «1:30».
function parseRest(v: unknown): number | null {
  if (typeof v === 'number') return clamp(Math.round(v), 15, 600);
  const s = str(v);
  if (!s) return null;
  const mmss = s.match(/^(\d+):(\d{2})$/);
  if (mmss) return clamp(Number(mmss[1]) * 60 + Number(mmss[2]), 15, 600);
  const n = num(s);
  if (n == null) return null;
  return clamp(Math.round(/min/i.test(s) ? n * 60 : n), 15, 600);
}

// ─── Comprobar contra el catálogo ───

let keySeq = 0;
const nextKey = () => `k${++keySeq}`;

export async function parseAiResponse(text: string): Promise<ImportPlan> {
  if (!text.trim()) throw new ImportError('Pega primero la respuesta de tu IA.');
  const root = extractJson(text);
  const warnings: string[] = [];

  // Acepta el programa completo, una lista de rutinas o una sola rutina.
  let programName: string | null = null;
  let notes: string | null = null;
  let rawRoutines: unknown[];
  if (Array.isArray(root)) rawRoutines = root;
  else if (isObj(root)) {
    const list = field(root, ['rutinas', 'routines', 'dias', 'días', 'days', 'workouts']);
    if (Array.isArray(list)) {
      rawRoutines = list;
      programName = str(field(root, ['programa', 'program', 'nombre', 'name']));
      notes = str(field(root, ['notas', 'notes']));
    } else rawRoutines = [root];
  } else throw new ImportError('El JSON no tiene el formato esperado.');

  const idx = await catalogIndex();
  // Equipo → ejercicios que se hacen con él, por si la IA puso el id de una máquina en lugar del ejercicio.
  const byEquipment = new Map<string, string[]>();
  for (const [exerciseId, eqIds] of idx.byExercise) {
    for (const e of eqIds) byEquipment.set(e, [...(byEquipment.get(e) ?? []), exerciseId]);
  }
  // Por nombre exacto (sin acentos), por si la IA cambió el id pero acertó el nombre.
  const byName = new Map([...idx.exercises.values()].map((e) => [normalize(e.name), e.id]));

  const routines: ImportRoutine[] = [];
  for (const [ri, r] of rawRoutines.entries()) {
    if (!isObj(r)) continue;
    const name = str(field(r, ['nombre', 'name', 'titulo', 'título', 'title'])) ?? `Día ${ri + 1}`;
    const rawItems = field(r, ['ejercicios', 'exercises', 'items']);
    if (!Array.isArray(rawItems)) {
      warnings.push(`«${name}» no tiene una lista de ejercicios y se ignoró.`);
      continue;
    }
    const items: ImportItem[] = [];
    for (const it of rawItems) {
      if (!isObj(it) && typeof it !== 'string') continue;
      const o: Obj = isObj(it) ? it : { id: it };
      const rawId = str(field(o, ['id', 'ejercicio_id', 'exercise_id', 'ejercicio', 'exercise'])) ?? '';
      const rawName = str(field(o, ['nombre', 'name']));
      if (!rawId && !rawName) continue;

      let exerciseId: string | null = null;
      let equipmentId: string | null = null;
      if (idx.exercises.has(rawId)) exerciseId = rawId;
      else if (byEquipment.get(rawId)?.length === 1 && idx.equipment.get(rawId)?.brandId) {
        exerciseId = byEquipment.get(rawId)![0];
        equipmentId = rawId;
      } else if (rawName && byName.has(normalize(rawName))) exerciseId = byName.get(normalize(rawName))!;
      else if (byName.has(normalize(rawId.replace(/[-_]/g, ' ')))) exerciseId = byName.get(normalize(rawId.replace(/[-_]/g, ' ')))!;

      const machine = str(field(o, ['maquina', 'máquina', 'machine', 'equipment_id']));
      if (exerciseId && machine && !equipmentId) {
        if ((idx.byExercise.get(exerciseId) ?? []).includes(machine) && idx.equipment.get(machine)?.brandId) equipmentId = machine;
        else warnings.push(`La máquina «${machine}» no sirve para ${idx.exercises.get(exerciseId)?.name}; se quitó.`);
      }

      let suggestions: ImportItem['suggestions'] = [];
      if (!exerciseId) {
        // Busca por el nombre que dio la IA o, si no hay, por las palabras del id.
        const query = rawName ?? rawId.replace(/[-_]/g, ' ');
        let found = await searchExercises({ query });
        // Si todas las palabras juntas no dan nada, prueba palabra a palabra, de la más larga a la más corta.
        const words = [...new Set(`${query} ${rawId.replace(/[-_]/g, ' ')}`.split(/\s+/))]
          .filter((w) => w.length > 3)
          .sort((a, b) => b.length - a.length);
        for (const w of words) {
          if (found.length) break;
          found = await searchExercises({ query: w });
        }
        suggestions = found.slice(0, 4).map((e) => ({ id: e.id, name: e.name }));
      }

      const exercise = exerciseId ? idx.exercises.get(exerciseId) : undefined;
      const tracking = exercise?.tracking ?? 'weight_reps';
      const reps = tracking === 'time' ? { repMin: null, repMax: null } : parseReps(field(o, ['reps', 'repeticiones', 'repes']));
      const sets = num(field(o, ['series', 'sets']));
      const rpe = num(field(o, ['rpe', 'RPE']));
      items.push({
        key: nextKey(),
        rawId,
        rawName,
        exerciseId,
        equipmentId,
        name: exercise?.name ?? null,
        tracking,
        suggestions,
        sets: sets ? clamp(Math.round(sets), 1, 20) : 3,
        ...reps,
        rpe: rpe ? clamp(Math.round(rpe * 2) / 2, 1, 10) : null,
        restS: parseRest(field(o, ['descanso_s', 'descanso', 'rest_s', 'rest', 'rest_seconds'])),
        notes: str(field(o, ['notas', 'notes', 'nota', 'note'])),
      });
    }
    if (items.length) routines.push({ key: nextKey(), name, items });
    else warnings.push(`«${name}» no tiene ejercicios y se ignoró.`);
  }

  if (!routines.length) throw new ImportError('No encontré rutinas con ejercicios en el JSON.');
  return { name: programName, notes, routines, warnings };
}

// Elige un ejercicio para un elemento que no se reconoció.
export async function resolveItem(item: ImportItem, exerciseId: string): Promise<ImportItem> {
  const idx = await catalogIndex();
  const e = idx.exercises.get(exerciseId);
  if (!e) return item;
  const timed = e.tracking === 'time';
  return {
    ...item,
    exerciseId,
    name: e.name,
    tracking: e.tracking,
    repMin: timed ? null : item.repMin,
    repMax: timed ? null : item.repMax,
  };
}
