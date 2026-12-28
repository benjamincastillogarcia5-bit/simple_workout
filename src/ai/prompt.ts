import { muscleLabel, MUSCLE_GROUPS } from '@/catalog/muscles';
import { sqlite } from '@/db/client';
import { availabilityFor, catalogIndex, exerciseAvailable, machineOptions } from '@/db/repo/catalog';
import { getSettings, type AiLevel, type AiProfile } from '@/db/repo/settings';
import { decimal } from '@/format';
import { toDisplay, UNIT_LABEL } from '@/units';

// «Copiar para mi IA»: un texto en Markdown con instrucciones, tu contexto, el catálogo que puedes hacer
// y, si quieres, tu historial reciente. Lo pegas en la IA que elijas y te devuelve una rutina en JSON.

export const LEVEL_LABEL: Record<AiLevel, string> = {
  beginner: 'Principiante',
  intermediate: 'Intermedio',
  advanced: 'Avanzado',
};

const HISTORY_DAYS = 28;

const FORMAT_EXAMPLE = `{
  "programa": "Torso / pierna 4 días",
  "rutinas": [
    {
      "nombre": "Torso A",
      "ejercicios": [
        { "id": "press-banca", "nombre": "Press banca", "series": 4, "reps": "6-8", "rpe": 8, "descanso_s": 150 },
        { "id": "remo-barra", "nombre": "Remo con barra", "series": 3, "reps": "8-10", "descanso_s": 120, "notas": "Pausa arriba" }
      ]
    }
  ]
}`;

function instructions(unit: string, withMachines: boolean) {
  return `## Instrucciones

Eres mi entrenador de fuerza. Con mi contexto, el catálogo y mi historial (si lo incluyo), diseña un programa de entrenamiento.

Reglas:
- Usa **solo** ejercicios del catálogo de abajo, con su \`id\` exacto. No inventes ejercicios ni ids.
- Pon una rutina por cada día de entreno distinto, en el orden en que se hacen.
- \`series\`: número entero de series de trabajo (sin calentamiento).
- \`reps\`: un rango como \`"8-12"\` o un número. Para ejercicios de tiempo, omítelo.
- \`rpe\` (opcional): esfuerzo de 6 a 10.
- \`descanso_s\`: segundos de descanso entre series.
- \`notas\` (opcional): una indicación corta en español.
${withMachines ? '- `maquina` (opcional): el id de una de las máquinas listadas para ese ejercicio, si conviene una concreta.\n' : ''}- Los pesos de mi historial están en ${unit}.

Responde con **un único bloque de código JSON** con este formato exacto, y después, si quieres, una explicación breve:

\`\`\`json
${FORMAT_EXAMPLE}
\`\`\``;
}

function context(p: AiProfile) {
  const lines = [
    `- Objetivo: ${p.goal.trim() || 'sin especificar'}`,
    `- Días por semana: ${p.days}`,
    `- Tiempo por sesión: ${p.minutes} min`,
    `- Nivel: ${LEVEL_LABEL[p.level]}`,
  ];
  if (p.notes.trim()) lines.push(`- Lesiones, limitaciones u otras notas: ${p.notes.trim()}`);
  return `## Mi contexto\n\n${lines.join('\n')}`;
}

async function catalog() {
  const [idx, avail] = await Promise.all([catalogIndex(), availabilityFor()]);
  // Las máquinas de marca solo se listan con «Mi gimnasio» activo: ahí son pocas y sabes que existen.
  const withMachines = !!avail.gymEquipment;
  const rows: string[] = [];
  const list = [...idx.exercises.values()]
    .filter((e) => exerciseAvailable(idx, e.id, avail))
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const e of list) {
    const generic = (idx.byExercise.get(e.id) ?? [])
      .map((id) => idx.equipment.get(id))
      .filter((q) => q && !q.brandId)
      .map((q) => q!.name.toLowerCase());
    const muscles = e.primaryMuscles.map(muscleLabel).join(', ');
    let row = `${e.id} | ${e.name} | ${muscles} | ${generic.join(', ') || '—'}`;
    if (withMachines) {
      const machines = await machineOptions(e.id, avail);
      if (machines.length) row += ` | máquinas: ${machines.map((m) => `${m.id} (${m.brandName} ${m.name})`).join('; ')}`;
    }
    rows.push(row);
  }
  const header = withMachines ? 'id | nombre | músculos | equipo | máquinas de mi gimnasio' : 'id | nombre | músculos | equipo';
  const scope = withMachines
    ? 'Solo lo que hay en mi gimnasio, más el equipo libre.'
    : 'Ejercicios que puedo hacer con el equipo habitual de un gimnasio.';
  return {
    withMachines,
    text: `## Catálogo\n\n${scope} Un ejercicio por línea.\n\n\`\`\`\n${header}\n${rows.join('\n')}\n\`\`\``,
  };
}

type HistoryRow = { exercise_id: string; weight_kg: number | null; reps: number | null; started_at: number; workout_id: string };

async function history(unit: 'kg' | 'lb') {
  const since = Date.now() - HISTORY_DAYS * 86400000;
  const rows = await sqlite.getAllAsync<HistoryRow>(
    `SELECT we.exercise_id, s.weight_kg, s.reps, w.started_at, w.id AS workout_id
     FROM sets s
     JOIN workout_exercises we ON we.id = s.workout_exercise_id AND we.deleted_at IS NULL
     JOIN workouts w ON w.id = we.workout_id AND w.deleted_at IS NULL
     WHERE s.deleted_at IS NULL AND s.completed_at IS NOT NULL AND w.ended_at IS NOT NULL AND w.started_at >= ?`,
    since,
  );
  if (!rows.length) return `## Mi historial (últimas ${HISTORY_DAYS / 7} semanas)\n\nTodavía no tengo entrenos registrados.`;

  const idx = await catalogIndex();
  const sessions = new Set(rows.map((r) => r.workout_id)).size;
  const byExercise = new Map<string, { sets: number; best: HistoryRow | null }>();
  const groupSets = new Map<string, number>();
  for (const r of rows) {
    const e = byExercise.get(r.exercise_id) ?? { sets: 0, best: null };
    e.sets++;
    const better =
      r.weight_kg != null &&
      (e.best?.weight_kg == null || r.weight_kg > e.best.weight_kg || (r.weight_kg === e.best.weight_kg && (r.reps ?? 0) > (e.best.reps ?? 0)));
    if (better || (!e.best && r.reps != null)) e.best = r;
    byExercise.set(r.exercise_id, e);
    for (const m of idx.exercises.get(r.exercise_id)?.primaryMuscles ?? []) {
      const g = MUSCLE_GROUPS.find((x) => (x.muscles as string[]).includes(m))?.label ?? muscleLabel(m);
      groupSets.set(g, (groupSets.get(g) ?? 0) + 1);
    }
  }

  const weeks = HISTORY_DAYS / 7;
  const exerciseLines = [...byExercise.entries()]
    .sort((a, b) => b[1].sets - a[1].sets)
    .map(([id, e]) => {
      const name = idx.exercises.get(id)?.name ?? id;
      const b = e.best;
      const best =
        b?.weight_kg != null && b.weight_kg > 0
          ? `mejor serie ${decimal(toDisplay(b.weight_kg, unit))} ${UNIT_LABEL[unit]} × ${b.reps ?? '?'}`
          : b?.reps != null
            ? `mejor serie ${b.reps} reps`
            : '';
      return `- ${name} (\`${id}\`): ${e.sets} ${e.sets === 1 ? 'serie' : 'series'}${best ? `, ${best}` : ''}`;
    });
  const groupLines = [...groupSets.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([g, n]) => `- ${g}: ${decimal(n / weeks)} series por semana`);

  return [
    `## Mi historial (últimas ${weeks} semanas)`,
    '',
    `${sessions} ${sessions === 1 ? 'entreno' : 'entrenos'}. Solo cuento las series completadas.`,
    '',
    'Por ejercicio:',
    ...exerciseLines,
    '',
    'Series por grupo muscular (músculo principal):',
    ...groupLines,
  ].join('\n');
}

export async function buildAiPrompt(profile: AiProfile) {
  const settings = await getSettings();
  const cat = await catalog();
  const parts = [
    '# Simple Workout: pedido de rutina',
    instructions(UNIT_LABEL[settings.unit], cat.withMachines),
    context(profile),
    cat.text,
  ];
  if (profile.includeHistory) parts.push(await history(settings.unit));
  return parts.join('\n\n') + '\n';
}
