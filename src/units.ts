import type { WeightUnit } from '@/db/schema';
import { decimal } from '@/format';

// El peso se guarda siempre en kg. Estas funciones solo convierten para mostrar y para leer lo que se escribe.
const LB_PER_KG = 2.2046226218;

export const UNIT_LABEL: Record<WeightUnit, string> = { kg: 'kg', lb: 'lb' };

// Lo que suben o bajan − / +: un disco pequeño en cada sistema.
export const UNIT_STEP: Record<WeightUnit, number> = { kg: 2.5, lb: 5 };

// Peso inicial cuando no hay historial: la barra olímpica (20 kg o 45 lb).
export const STARTING_WEIGHT_KG: Record<WeightUnit, number> = { kg: 20, lb: 45 / LB_PER_KG };

// Redondeado a una décima para que 135 lb guardadas como 61.235 kg se vean otra vez como 135.
export const toDisplay = (kg: number, unit: WeightUnit) => (unit === 'kg' ? kg : Math.round(kg * LB_PER_KG * 10) / 10);

export const fromDisplay = (value: number, unit: WeightUnit) => (unit === 'kg' ? value : value / LB_PER_KG);

export function weightLabel(kg: number, unit: WeightUnit) {
  return `${decimal(toDisplay(kg, unit))} ${UNIT_LABEL[unit]}`;
}

// Volumen total (peso × reps) partido en número y unidad: «1.2» «t» en kg o «2.6» «mil lb» en libras.
export function volumeParts(kg: number, unit: WeightUnit): { value: string; unit: string } {
  if (unit === 'kg') return kg >= 1000 ? { value: (kg / 1000).toFixed(1), unit: 't' } : { value: String(Math.round(kg)), unit: 'kg' };
  const lb = kg * LB_PER_KG;
  return lb >= 1000 ? { value: (lb / 1000).toFixed(1), unit: 'mil lb' } : { value: String(Math.round(lb)), unit: 'lb' };
}

export function volumeLabel(kg: number, unit: WeightUnit) {
  const v = volumeParts(kg, unit);
  return `${v.value} ${v.unit}`;
}
