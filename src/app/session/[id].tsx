import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { confirm } from '@/components/confirm';
import { Button, Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { getSettings } from '@/db/repo/settings';
import { deleteWorkout, getWorkout, type FullWorkout } from '@/db/repo/workouts';
import type { WeightUnit, WorkSet } from '@/db/schema';
import { minutes, relativeDay } from '@/format';
import { volumeLabel, weightLabel } from '@/units';

const volume = (w: FullWorkout) =>
  w.exercises.reduce((n, e) => n + e.sets.reduce((m, s) => m + (s.weightKg ?? 0) * (s.reps ?? 0), 0), 0);

// Cada ejercicio se muestra en la unidad con la que se registró.
function setLabel(s: WorkSet, unit: WeightUnit) {
  if (s.durationS != null && s.reps == null) return `${s.durationS} s`;
  if (s.weightKg == null) return `${s.reps ?? 0} reps`;
  return `${weightLabel(s.weightKg, unit)} × ${s.reps ?? 0}`;
}

export default function Session() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const w = useQuery(() => getWorkout(id), [id]);
  const unit = useQuery(getSettings, [])?.unit ?? 'kg';

  return (
    <Screen>
      <ScrollView contentContainerClassName="gap-5 p-gutter pb-16 pt-4">
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.back()}>
          <T variant="label" tone="muted">
            Volver
          </T>
        </Pressable>

        {w === undefined ? null : !w ? (
          <T variant="subhead">Este entreno ya no existe.</T>
        ) : (
          <>
            <View className="gap-2">
              <T variant="display" accessibilityRole="header">
                {w.name}
              </T>
              <T tone="muted">
                {relativeDay(w.startedAt)}, {minutes((w.endedAt ?? w.startedAt) - w.startedAt)}, {volumeLabel(volume(w), unit)}
              </T>
            </View>

            {w.exercises.map((e) => (
              <View key={e.id} className="gap-1">
                <View>
                  <T variant="subhead">{e.name}</T>
                  {e.equipmentName && <T tone="muted">{e.equipmentName}</T>}
                  {e.notes && <T className="pt-1">{e.notes}</T>}
                </View>
                <View>
                  {e.sets.map((s, j) => (
                    <View key={s.id}>
                      {j > 0 && <Divider />}
                      <View className="flex-row items-center py-2.5">
                        <T tone="muted" className="w-8" style={{ fontVariant: ['tabular-nums'] }}>
                          {j + 1}
                        </T>
                        <T variant="label">{setLabel(s, e.unit)}</T>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ))}

            <Button label="Compartir" kind="outline" onPress={() => router.push(`/share/${w.id}`)} />
            <Button
              label="Borrar entreno"
              kind="quiet"
              onPress={() =>
                confirm('Borrar entreno', 'Se borrará del historial y no se puede deshacer.', 'Borrar', async () => {
                  await deleteWorkout(w.id);
                  router.back();
                }, true)
              }
            />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

