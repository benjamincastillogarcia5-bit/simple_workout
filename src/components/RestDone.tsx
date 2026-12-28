import * as Haptics from 'expo-haptics';
import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Modal, Platform, Pressable, Vibration, View } from 'react-native';

import { Button, T, useNow } from '@/components/ui';
import { useUi } from '@/store';
import { useThemeVars } from '@/theme';

// Si el descanso terminó hace más de esto (la app estaba cerrada), se limpia sin avisar.
const STALE_MS = 60_000;

// Aviso de fin de descanso. Vive en el layout raíz para que salte en cualquier pantalla.
export function RestDone() {
  const { restEndsAt, restDone, endRest, closeRestDone: close } = useUi();
  const now = useNow(!!restEndsAt);
  const pathname = usePathname();
  const themeVars = useThemeVars();

  useEffect(() => {
    if (!restEndsAt || restEndsAt > now) return;
    const fresh = now - restEndsAt <= STALE_MS;
    endRest(fresh);
    if (!fresh) return;
    if (Platform.OS === 'android') Vibration.vibrate([0, 350, 150, 350]);
    else if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [now, restEndsAt, endRest]);

  const inWorkout = pathname === '/workout';

  return (
    <Modal visible={restDone} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      {/* El modal es otra raíz: necesita sus propias variables de tema. */}
      <View style={themeVars} className="flex-1 justify-center p-gutter">
        <Pressable accessibilityLabel="Cerrar aviso" onPress={close} className="absolute inset-0 bg-black/75" />
        <View className="gap-5 rounded-[32px] bg-raised p-6" accessibilityViewIsModal accessibilityLiveRegion="assertive">
          <View className="gap-1">
            <T variant="dotM" tone="accent">
              0:00
            </T>
            <T variant="title" accessibilityRole="header">
              Descanso terminado
            </T>
            <T tone="muted">A por la siguiente serie.</T>
          </View>
          {inWorkout ? (
            <Button label="Vamos" onPress={close} />
          ) : (
            <View className="gap-2">
              <Button
                label="Ir al entreno"
                onPress={() => {
                  close();
                  router.push('/workout');
                }}
              />
              <Button label="Cerrar" kind="quiet" onPress={close} />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
