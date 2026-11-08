// Vocabulario cerrado de músculos. La clave se guarda en la base de datos; la etiqueta es lo que se muestra.
export const MUSCLES = {
  pecho: 'Pecho',
  dorsal: 'Dorsal',
  trapecio: 'Trapecio',
  lumbar: 'Lumbar',
  hombros: 'Hombros',
  'deltoide-posterior': 'Deltoide posterior',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  antebrazo: 'Antebrazo',
  cuadriceps: 'Cuádriceps',
  isquios: 'Isquiotibiales',
  gluteos: 'Glúteos',
  aductores: 'Aductores',
  abductores: 'Abductores',
  gemelos: 'Gemelos',
  core: 'Core',
} as const;

export type Muscle = keyof typeof MUSCLES;

export const muscleLabel = (m: string) => MUSCLES[m as Muscle] ?? m;

// Grupos para los filtros rápidos del buscador.
export const MUSCLE_GROUPS: { label: string; muscles: Muscle[] }[] = [
  { label: 'Pecho', muscles: ['pecho'] },
  { label: 'Espalda', muscles: ['dorsal', 'trapecio', 'lumbar'] },
  { label: 'Hombros', muscles: ['hombros', 'deltoide-posterior'] },
  { label: 'Brazos', muscles: ['biceps', 'triceps', 'antebrazo'] },
  { label: 'Pierna', muscles: ['cuadriceps', 'isquios', 'aductores', 'abductores', 'gemelos'] },
  { label: 'Glúteos', muscles: ['gluteos'] },
  { label: 'Core', muscles: ['core'] },
];

// Zonas del cuerpo que se dibujan en la tarjeta para compartir (src/components/ActionFigure.tsx).
export type BodyFocus = 'pecho' | 'espalda' | 'piernas' | 'brazos' | 'hombros' | 'abdomen';

export const BODY_FOCUS_LABEL: Record<BodyFocus, string> = {
  pecho: 'Pecho',
  espalda: 'Espalda',
  piernas: 'Piernas',
  brazos: 'Brazos',
  hombros: 'Hombros',
  abdomen: 'Abdomen',
};

export const MUSCLE_FOCUS: Record<Muscle, BodyFocus> = {
  pecho: 'pecho',
  dorsal: 'espalda',
  trapecio: 'espalda',
  lumbar: 'espalda',
  hombros: 'hombros',
  'deltoide-posterior': 'hombros',
  biceps: 'brazos',
  triceps: 'brazos',
  antebrazo: 'brazos',
  cuadriceps: 'piernas',
  isquios: 'piernas',
  gluteos: 'piernas',
  aductores: 'piernas',
  abductores: 'piernas',
  gemelos: 'piernas',
  core: 'abdomen',
};
