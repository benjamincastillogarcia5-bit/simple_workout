import { View } from 'react-native';

import { RoundButton, T } from '@/components/ui';

// Fila compacta para ajustar un número de la rutina: etiqueta, valor y − / +.
export function Stepper({
  label,
  value,
  display,
  step = 1,
  min = 0,
  max = Infinity,
  start,
  onChange,
}: {
  label: string;
  value: number | null;
  display?: string;
  step?: number;
  min?: number;
  max?: number;
  // Valor desde el que empezar cuando todavía no hay ninguno (por ejemplo, el descanso por defecto).
  start?: number;
  onChange: (n: number) => void;
}) {
  const base = value ?? start ?? min;
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <View className="flex-row items-center gap-2">
      <T className="flex-1">{label}</T>
      <RoundButton label="−" accessibilityLabel={`Bajar ${label.toLowerCase()}`} onPress={() => onChange(clamp(base - step))} />
      <T variant="subhead" className="min-w-16 text-center" style={{ fontVariant: ['tabular-nums'] }}>
        {display ?? (value == null ? '—' : String(value))}
      </T>
      <RoundButton label="+" accessibilityLabel={`Subir ${label.toLowerCase()}`} onPress={() => onChange(clamp(base + step))} />
    </View>
  );
}
