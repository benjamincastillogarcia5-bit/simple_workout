import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { T } from '@/components/ui';

// Confirmación breve de que una acción quedó hecha («Serie 2 hecha · 200 lb × 6»).
// Una sola a la vez: la nueva sustituye a la anterior.
const useToast = create<{ id: number; message: string | null; hide: (id: number) => void }>()((set) => ({
  id: 0,
  message: null,
  hide: (id) => set((s) => (s.id === id ? { message: null } : s)),
}));

export function toast(message: string) {
  useToast.setState((s) => ({ id: s.id + 1, message }));
}

// Vive en el layout raíz, encima de cualquier pantalla.
export function Toast() {
  const { id, message, hide } = useToast();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => hide(id), 1800);
    return () => clearTimeout(t);
  }, [id, message, hide]);

  if (!message) return null;
  return (
    <View pointerEvents="none" className="absolute inset-x-0 items-center px-gutter" style={{ top: insets.top + 8 }}>
      {/* NativeWind no estiliza Animated.View: la animación va fuera y las clases en la vista de dentro. */}
      <Animated.View key={id} entering={FadeInUp.duration(180)} exiting={FadeOutUp.duration(160)} accessibilityLiveRegion="polite">
        <View className="flex-row items-center gap-2.5 rounded-full bg-text px-5 py-3">
          <View className="h-2.5 w-2.5 rounded-full bg-accent" />
          <T variant="label" tone="onText">
            {message}
          </T>
        </View>
      </Animated.View>
    </View>
  );
}
