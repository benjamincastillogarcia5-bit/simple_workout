import { Pressable, Text } from 'react-native';

import { tap } from '@/components/ui';

// Filtro tipo píldora: seleccionado se rellena con el color de texto, como el botón primario.
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        tap();
        onPress();
      }}
      className={`h-9 justify-center rounded-full border px-3.5 active:opacity-70 ${selected ? 'border-text bg-text' : 'border-line'}`}
    >
      <Text className={`font-grotesk-medium text-label ${selected ? 'text-on-text' : 'text-text'}`}>{label}</Text>
    </Pressable>
  );
}
