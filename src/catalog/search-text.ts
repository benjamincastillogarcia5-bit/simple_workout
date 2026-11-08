// Normaliza para buscar: minúsculas, sin acentos y sin signos.
export function normalize(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Grupos de sinónimos: buscar cualquier palabra de un grupo encuentra las demás.
const SYNONYM_GROUPS = [
  ['pecho', 'pectoral', 'pectorales', 'chest'],
  ['espalda', 'dorsal', 'dorsales', 'lats', 'back'],
  ['hombro', 'hombros', 'deltoides', 'deltoide', 'shoulder'],
  ['biceps', 'bicep', 'brazo'],
  ['triceps', 'tricep', 'brazo'],
  ['pierna', 'piernas', 'leg', 'legs'],
  ['cuadriceps', 'cuads', 'quads', 'muslo'],
  ['isquios', 'isquiotibiales', 'femoral', 'femorales', 'hamstring'],
  ['gluteo', 'gluteos', 'glute', 'pompas', 'cola'],
  ['gemelos', 'pantorrilla', 'pantorrillas', 'calf', 'soleo'],
  ['abdomen', 'abdominales', 'abs', 'core', 'vientre'],
  ['lumbar', 'lumbares', 'espalda baja'],
  ['trapecio', 'trapecios', 'traps'],
  ['jalon', 'polea alta', 'pulldown'],
  ['remo', 'row'],
  ['press', 'empuje', 'empujar'],
  ['sentadilla', 'squat', 'sentadillas'],
  ['mancuerna', 'mancuernas', 'dumbbell'],
  ['barra', 'barbell'],
  ['maquina', 'machine', 'aparato'],
  ['polea', 'cable', 'poleas'],
  ['multipower', 'smith'],
  ['dominada', 'dominadas', 'pull up', 'chin up'],
  ['fondos', 'dips', 'paralelas'],
  ['zancada', 'zancadas', 'estocada', 'desplante', 'lunge'],
  ['aperturas', 'fly', 'contractora', 'pec deck', 'mariposa'],
  ['peso muerto', 'deadlift'],
  ['casa', 'peso corporal', 'sin equipo', 'bodyweight'],
];

const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const word of group) SYNONYMS.set(word, [...new Set([...(SYNONYMS.get(word) ?? []), ...group])]);
}

// Convierte la consulta en grupos de términos: cada palabra debe coincidir con alguno de sus sinónimos.
// Los sinónimos de varias palabras («pull up») solo sirven para el texto indexado: reducidos a una
// palabra («pull») coincidirían con demasiado.
export function queryGroups(query: string): string[][] {
  return normalize(query)
    .split(' ')
    .filter((w) => w.length > 1)
    .map((w) => [w, ...(SYNONYMS.get(w) ?? []).filter((s) => s !== w && !s.includes(' '))]);
}
