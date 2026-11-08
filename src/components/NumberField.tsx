import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { RoundButton, T, tap } from '@/components/ui';
import { decimal } from '@/format';

// Un número grande en matriz de puntos, editable a mano o con − / +.
export function NumberField({
  value,
  unit,
  step,
  decimals,
  onChange,
  units,
  onUnitChange,
}: {
  value: number;
  unit: string;
  step: number;
  decimals: boolean;
  onChange: (n: number) => void;
  // Si se pasan, la unidad bajo el número se puede cambiar (por ejemplo kg | lb).
  units?: string[];
  onUnitChange?: (unit: string) => void;
}) {
  const [draft, setDraft] = useState(decimal(value));
  // Si el valor cambia desde fuera (− / + o la serie siguiente), el texto se actualiza en el mismo render.
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    setDraft(decimal(value));
  }

  const commit = () => {
    const n = parseFloat(draft.replace(',', '.'));
    if (Number.isFinite(n) && n >= 0) onChange(decimals ? Math.round(n * 4) / 4 : Math.round(n));
    else setDraft(decimal(value));
  };

  // Va en una columna estrecha (peso y reps lado a lado): los números largos bajan de tamaño para caber.
  const size =
    draft.length <= 3 ? 'text-[56px] leading-[60px]' : draft.length === 4 ? 'text-[44px] leading-[60px]' : 'text-[36px] leading-[60px]';

  return (
    <View className="flex-1 items-center gap-1">
      <TextInput
          value={draft}
          onChangeText={setDraft}
          onBlur={commit}
          onSubmitEditing={commit}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          returnKeyType="done"
          selectTextOnFocus
          accessibilityLabel={unit}
          className={`h-[64px] self-stretch border-b-2 border-transparent p-0 text-center font-dot text-text focus:border-accent ${size}`}
          style={{ outlineStyle: 'none', textAlignVertical: 'center' } as object}
        />
        {units && onUnitChange ? (
          <View className="flex-row gap-1" accessibilityRole="radiogroup">
            {units.map((u) => (
              <Pressable
                key={u}
                accessibilityRole="radio"
                accessibilityState={{ checked: u === unit }}
                accessibilityLabel={`Mostrar en ${u}`}
                hitSlop={8}
                onPress={() => {
                  if (u === unit) return;
                  tap();
                  onUnitChange(u);
                }}
                className="rounded-full px-2.5 py-0.5 active:opacity-60"
              >
                <T variant={u === unit ? 'label' : 'body'} tone={u === unit ? 'text' : 'muted'}>
                  {u}
                </T>
              </Pressable>
            ))}
          </View>
        ) : (
          <T tone="muted" className="py-0.5">
            {unit}
          </T>
        )}
      <View className="mt-1 flex-row gap-3">
        <RoundButton size="m" label="−" accessibilityLabel={`Bajar ${unit}`} onPress={() => onChange(Math.max(0, value - step))} />
        <RoundButton size="m" label="+" accessibilityLabel={`Subir ${unit}`} onPress={() => onChange(value + step)} />
      </View>
    </View>
  );
}
