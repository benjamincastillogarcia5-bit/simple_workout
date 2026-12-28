import { useEffect, useState } from 'react';
import { Keyboard, Pressable, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { RoundButton, T, tap } from '@/components/ui';
import { decimal } from '@/format';

// Campos con un número escrito y aún sin guardar. En el teléfono, tocar un botón con el teclado
// abierto no quita el foco, así que las acciones de la pantalla (Serie hecha, Listo…) llaman a
// flushNumberFields antes de actuar para no perder lo escrito.
const pending = new Map<object, () => Promise<void>>();

export async function flushNumberFields() {
  await Promise.all([...pending.values()].map((flush) => flush()));
}

const parse = (text: string, decimals: boolean) => {
  const n = parseFloat(text.replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return null;
  return decimals ? Math.round(n * 4) / 4 : Math.round(n);
};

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
  onChange: (n: number) => unknown;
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

  // Al guardar, el número late y la línea de abajo se enciende un momento: se ve que quedó apuntado.
  const [saved, setSaved] = useState(false);
  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(() => setSaved(false), 900);
    return () => clearTimeout(id);
  }, [saved]);

  const save = async (n: number) => {
    pulse.set(withSequence(withTiming(1.12, { duration: 110 }), withTiming(1, { duration: 220 })));
    setSaved(true);
    await onChange(n);
  };

  // Identifica este campo entre los pendientes.
  const [token] = useState(() => ({}));
  const commit = async (text: string) => {
    pending.delete(token);
    const n = parse(text, decimals);
    if (n === null) setDraft(decimal(value));
    // Sin cambios no se reescribe: el valor mostrado va redondeado y guardarlo de vuelta lo movería.
    else if (n !== value && decimal(n) !== decimal(value)) await save(n);
  };

  // Si el campo desaparece con algo escrito (cambio de serie o de ejercicio), se guarda igual.
  useEffect(() => () => void pending.get(token)?.(), [token]);

  const stepBy = (delta: number) => {
    pending.delete(token);
    const base = parse(draft, decimals) ?? value;
    save(Math.max(0, base + delta));
  };

  // Va en una columna estrecha (peso y reps lado a lado): los números largos bajan de tamaño para caber.
  const size =
    draft.length <= 3 ? 'text-[56px] leading-[60px]' : draft.length === 4 ? 'text-[44px] leading-[60px]' : 'text-[36px] leading-[60px]';

  return (
    <View className="flex-1 items-center gap-1">
      <Animated.View style={[{ width: '100%' }, pulseStyle]}>
        <TextInput
          value={draft}
          onChangeText={(t) => {
            setDraft(t);
            pending.set(token, () => commit(t));
          }}
          onBlur={() => commit(draft)}
          // Al confirmar (✓ o Enter) se guarda, el campo pierde el foco y el teclado se cierra.
          // El guardado lo hace onBlur, así no se aplica dos veces.
          submitBehavior="blurAndSubmit"
          onSubmitEditing={() => Keyboard.dismiss()}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          returnKeyType="done"
          selectTextOnFocus
          accessibilityLabel={unit}
          className={`h-[64px] w-full border-b-2 p-0 text-center font-dot text-text focus:border-accent ${saved ? 'border-accent' : 'border-transparent'} ${size}`}
          style={{ outlineStyle: 'none', textAlignVertical: 'center' } as object}
        />
      </Animated.View>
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
        <RoundButton size="m" label="−" accessibilityLabel={`Bajar ${unit}`} onPress={() => stepBy(-step)} />
        <RoundButton size="m" label="+" accessibilityLabel={`Subir ${unit}`} onPress={() => stepBy(step)} />
      </View>
    </View>
  );
}
