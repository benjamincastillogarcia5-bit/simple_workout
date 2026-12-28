import '../../global.css';

import { Doto_700Bold } from '@expo-google-fonts/doto';
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { RestDone } from '@/components/RestDone';
import { Toast } from '@/components/Toast';
import { Screen, T } from '@/components/ui';
import { getSettings } from '@/db/repo/settings';
import { initDatabase } from '@/db/seed';
import { useThemePreference } from '@/store/theme';
import { useColors, useScheme, useThemeVars } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const c = useColors();
  const themeVars = useThemeVars();
  const scheme = useScheme();
  const [fontsLoaded] = useFonts({
    Doto_700Bold,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
  });
  const [db, setDb] = useState<'loading' | 'ready' | Error>('loading');

  useEffect(() => {
    // El tema guardado se aplica antes de quitar el splash, para no mostrar un tema y cambiar al otro.
    initDatabase()
      .then(getSettings)
      .then(
        (s) => {
          useThemePreference.getState().apply(s.theme);
          setDb('ready');
        },
        (e: Error) => {
          console.error(e);
          setDb(e);
        },
      );
  }, []);

  const ready = fontsLoaded && db !== 'loading';

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // Esta vista define las variables de color (tema claro u oscuro) que usan las clases bg-bg, text-text, etc.
  return (
    <View style={themeVars} className="flex-1 bg-bg">
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      {db instanceof Error ? (
        <Screen>
          <ScrollView contentContainerClassName="gap-3 p-gutter">
            <T variant="title">No se pudo abrir la base de datos</T>
            <T tone="muted">Tus datos no se han tocado. Cierra la app y vuelve a abrirla; si sigue pasando, comparte este error:</T>
            <T variant="caption">{db.message}</T>
          </ScrollView>
        </Screen>
      ) : (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="workout" options={{ gestureEnabled: false }} />
          <Stack.Screen name="add-exercise" options={{ presentation: 'modal' }} />
          <Stack.Screen name="session/[id]" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="gym/[id]" />
          <Stack.Screen name="routine/[id]" />
          <Stack.Screen name="share/[id]" />
          <Stack.Screen name="program/[id]" />
          <Stack.Screen name="ai" />
        </Stack>
      )}
      {db === 'ready' && <RestDone />}
      {db === 'ready' && <Toast />}
    </View>
  );
}
