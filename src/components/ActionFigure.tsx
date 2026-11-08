import Svg, { Circle, Path } from 'react-native-svg';

import type { BodyFocus } from '@/catalog/muscles';

// Figuras de «línea de acción»: un gesto, no anatomía. El cuerpo va en puntos (matriz de puntos, como los
// Glyphs de Nothing), el equipo en puntos más pequeños y apagados, y la parte trabajada en rojo sólido.

type Pose = {
  head: [number, number];
  body: string[]; // trazos del cuerpo (punteados)
  gear: string[]; // barra, discos, banco (punteado fino)
  plates?: [number, number, number][]; // discos vistos de canto: cx, cy, r
  focus: string[]; // la zona trabajada (rojo sólido)
  motion: string[]; // flechas de movimiento (rojo punteado)
  arrowHeads: string[]; // puntas de flecha (rojo sólido)
};

// Lienzo de 200 × 200.
const POSES: Record<BodyFocus, Pose> = {
  // Press banca, de lado: tumbado en el banco, empujando el disco hacia arriba.
  pecho: {
    head: [168, 116],
    body: ['M152 124 Q110 114 70 132', 'M70 134 L38 132', 'M38 132 L32 170', 'M138 120 Q146 96 130 74'],
    gear: ['M30 142 L152 142', 'M46 142 L46 170', 'M136 142 L136 170'],
    plates: [[130, 62, 16]],
    focus: ['M146 112 Q120 100 98 112'],
    motion: ['M180 92 L180 46'],
    arrowHeads: ['M173 54 L180 46 L187 54'],
  },
  // Remo con barra, de lado: inclinado, tirando hacia la cadera.
  espalda: {
    head: [50, 70],
    body: ['M64 78 Q96 72 128 100', 'M128 100 L118 140 L128 178', 'M124 102 L112 140 L118 178', 'M70 82 L98 98 L86 124'],
    gear: [],
    plates: [[86, 136, 15]],
    focus: ['M70 68 Q100 60 124 86'],
    motion: ['M56 158 L56 112'],
    arrowHeads: ['M49 120 L56 112 L63 120'],
  },
  // Sentadilla, de lado: cadera atrás, rodilla adelante.
  piernas: {
    head: [112, 42],
    body: ['M106 56 Q92 82 84 106', 'M84 106 L128 112', 'M128 112 L116 160 L136 162', 'M104 62 L142 74'],
    gear: [],
    focus: ['M76 98 Q78 118 100 114 L124 118'],
    motion: ['M48 148 L48 70'],
    arrowHeads: ['M41 78 L48 70 L55 78', 'M41 140 L48 148 L55 140'],
  },
  // Curl de bíceps, de lado: el antebrazo sube.
  brazos: {
    head: [94, 40],
    body: ['M96 54 Q102 90 96 122', 'M96 122 L88 160 L90 182', 'M96 122 L106 160 L112 182', 'M100 62 L112 102', 'M112 102 L144 76'],
    gear: [],
    plates: [[150, 70, 9]],
    focus: ['M110 62 Q124 80 118 100'],
    motion: ['M134 116 Q166 108 166 64'],
    arrowHeads: ['M159 70 L166 62 L172 71'],
  },
  // Press militar, de frente: la barra sube por encima de la cabeza.
  hombros: {
    head: [100, 54],
    body: ['M100 68 L100 128', 'M74 76 Q100 68 126 76', 'M74 76 L60 52 L66 28', 'M126 76 L140 52 L134 28', 'M100 128 L84 182', 'M100 128 L116 182'],
    gear: ['M38 26 L162 26', 'M44 12 L44 40', 'M156 12 L156 40'],
    focus: ['M62 84 Q66 66 84 68', 'M138 84 Q134 66 116 68'],
    motion: ['M28 96 L28 50', 'M172 96 L172 50'],
    arrowHeads: ['M21 58 L28 50 L35 58', 'M165 58 L172 50 L179 58'],
  },
  // Crunch, de lado: el tronco se enrolla hacia las rodillas.
  abdomen: {
    head: [66, 116],
    body: ['M120 168 Q92 160 76 132', 'M120 168 L146 132', 'M146 132 L170 170', 'M78 128 L58 136'],
    gear: ['M20 178 L182 178'],
    focus: ['M116 156 Q96 150 86 132'],
    motion: ['M52 164 Q38 130 58 96'],
    arrowHeads: ['M50 104 L58 96 L61 106'],
  },
};

export function ActionFigure({
  focus,
  size = 200,
  ink,
  muted,
  accent,
}: {
  focus: BodyFocus;
  size?: number;
  ink: string;
  muted: string;
  accent: string;
}) {
  const pose = POSES[focus];
  // Trazos con guiones de longitud casi cero y extremos redondos = una fila de puntos.
  const dots = (gap: number) => ({ strokeDasharray: `0.01 ${gap}`, strokeLinecap: 'round' as const, fill: 'none' });
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      {pose.gear.map((d) => (
        <Path key={d} d={d} stroke={muted} strokeWidth={4} {...dots(8)} />
      ))}
      {pose.plates?.map(([cx, cy, r]) => (
        <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} stroke={muted} strokeWidth={4} {...dots(8)} />
      ))}
      {pose.focus.map((d) => (
        <Path key={d} d={d} stroke={accent} strokeWidth={12} strokeLinecap="round" fill="none" />
      ))}
      {pose.body.map((d) => (
        <Path key={d} d={d} stroke={ink} strokeWidth={6} {...dots(10)} />
      ))}
      <Circle cx={pose.head[0]} cy={pose.head[1]} r={12} stroke={ink} strokeWidth={6} {...dots(9.4)} />
      {pose.motion.map((d) => (
        <Path key={d} d={d} stroke={accent} strokeWidth={4} {...dots(8)} />
      ))}
      {pose.arrowHeads.map((d) => (
        <Path key={d} d={d} stroke={accent} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
  );
}

