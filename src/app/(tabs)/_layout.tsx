import { TabList, Tabs, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T, tap } from '@/components/ui';
import { useQuery } from '@/db/events';
import { getActiveWorkout } from '@/db/repo/workouts';
import { useColors } from '@/theme';

// Barra inferior: cuatro destinos, solo texto. La pestaña activa va en color de texto con un punto encima;
// el punto rojo aparece en Hoy solo mientras hay un entreno en curso (el rojo significa «ahora»).
// TabTrigger le pasa un style de fila (flexDirection: row); se descarta para usar la columna de className.
function TabButton({ label, isFocused, live, onPress, ref, style: _style, ...props }: TabTriggerSlotProps & { label: string; live?: boolean }) {
  return (
    <Pressable
      {...props}
      ref={ref as never}
      onPress={(e) => {
        if (!isFocused) tap();
        onPress?.(e);
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={live ? `${label}, entreno en curso` : label}
      className="flex-1 items-center gap-1.5 pb-2 pt-2.5 active:opacity-60"
    >
      <View className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-accent' : isFocused ? 'bg-text' : 'bg-transparent'}`} />
      <T variant="label" tone={isFocused ? 'text' : 'muted'}>
        {label}
      </T>
    </Pressable>
  );
}

export default function TabsLayout() {
  const active = useQuery(getActiveWorkout, []);
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs style={{ flex: 1 }}>
      <TabSlot />
      {/* TabList tiene que ser hijo directo de Tabs, y los TabTrigger, de TabList: así se registran las rutas. */}
      <TabList
        accessibilityRole="tablist"
        style={{ paddingHorizontal: 8, paddingBottom: bottom, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line, backgroundColor: c.bg }}
      >
        <TabTrigger name="index" href="/" asChild>
          <TabButton label="Hoy" live={!!active} />
        </TabTrigger>
        <TabTrigger name="routines" href="/routines" asChild>
          <TabButton label="Rutinas" />
        </TabTrigger>
        <TabTrigger name="programs" href="/programs" asChild>
          <TabButton label="Programas" />
        </TabTrigger>
        <TabTrigger name="history" href="/history" asChild>
          <TabButton label="Historial" />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}
