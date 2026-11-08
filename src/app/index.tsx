import { Link, router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, Divider, Screen, T, useNow } from '@/components/ui';
import { useQuery } from '@/db/events';
import { listRoutines } from '@/db/repo/routines';
import { getActiveWorkout, listHistory, startWorkout } from '@/db/repo/workouts';
import { getSettings } from '@/db/repo/settings';
import { clock, minutes, relativeDay, today } from '@/format';
import { volumeLabel } from '@/units';

export default function Home() {
  const routines = useQuery(listRoutines, []) ?? [];
  const recent = useQuery(() => listHistory(3), []) ?? [];
  const active = useQuery(getActiveWorkout, []);
  const unit = useQuery(getSettings, [])?.unit ?? 'kg';
  const now = useNow(!!active);

  const begin = async (routineId?: string) => {
    await startWorkout(routineId);
    router.push('/workout');
  };

  // La rutina no se crea en la base de datos hasta que se pulsa Guardar en el editor.
  const newRoutine = () => router.push('/routine/new');

  return (
    <Screen>
      <ScrollView contentContainerClassName="gap-8 p-gutter pb-16">
        <View className="flex-row items-start pt-3">
          <View className="flex-1 gap-1">
            <T variant="dotS" accessibilityRole="header">
              simple
            </T>
            <T tone="muted">{today()}</T>
          </View>
          <Link href="/settings" asChild>
            <Pressable accessibilityRole="link" hitSlop={10}>
              <T variant="label" tone="muted">
                Ajustes
              </T>
            </Pressable>
          </Link>
        </View>

        {active ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/workout')}
            className="flex-row items-center gap-3 rounded-[28px] border border-accent px-5 py-3 active:opacity-70"
          >
            <View className="flex-1">
              <T variant="subhead">{active.name}</T>
              <T tone="muted">Entreno en curso</T>
            </View>
            <T variant="dotS" tone="accent">
              {clock(now - active.startedAt)}
            </T>
          </Pressable>
        ) : (
          <Button label="Empezar entreno libre" onPress={() => begin()} />
        )}

        <View className="gap-2">
          <View className="flex-row items-baseline justify-between">
            <T variant="title">Rutinas</T>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={newRoutine}>
              <T variant="label" tone="muted">
                Nueva rutina
              </T>
            </Pressable>
          </View>
          {routines.length === 0 ? (
            <T tone="muted">Crea una rutina con los ejercicios que repites cada semana.</T>
          ) : (
            <View>
              {routines.map((r, i) => (
                <View key={r.id}>
                  {i > 0 && <Divider />}
                  <View className="flex-row items-center gap-3 py-3.5">
                    <Link href={`/routine/${r.id}`} asChild>
                      <Pressable accessibilityRole="link" accessibilityHint="Abre la rutina para editarla" className="flex-1">
                        <T variant="subhead">{r.name}</T>
                        <T tone="muted" numberOfLines={1}>
                          {r.exerciseNames.join(', ') || 'Sin ejercicios'}
                        </T>
                      </Pressable>
                    </Link>
                    {!active && r.exerciseNames.length > 0 && (
                      <Button label="Empezar" kind="outline" size="m" onPress={() => begin(r.id)} />
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View className="gap-2">
          <View className="flex-row items-baseline justify-between">
            <T variant="title">Últimos</T>
            {recent.length > 0 && (
              <Link href="/history" asChild>
                <Pressable accessibilityRole="link" hitSlop={8}>
                  <T variant="label" tone="muted">
                    Ver historial
                  </T>
                </Pressable>
              </Link>
            )}
          </View>
          {recent.length === 0 ? (
            <T tone="muted">Cuando termines tu primer entreno lo verás aquí.</T>
          ) : (
            <View>
              {recent.map((w, i) => (
                <View key={w.id}>
                  {i > 0 && <Divider />}
                  <Link href={`/session/${w.id}`} asChild>
                    <Pressable accessibilityRole="link" className="flex-row items-center gap-3 py-3.5">
                      <View className="flex-1">
                        <T variant="subhead">{w.name}</T>
                        <T tone="muted">
                          {relativeDay(w.startedAt)}, {minutes((w.endedAt ?? w.startedAt) - w.startedAt)}
                        </T>
                      </View>
                      <T variant="label">{volumeLabel(w.volume, unit)}</T>
                    </Pressable>
                  </Link>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
