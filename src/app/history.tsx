import { Link, router } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';

import { Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { listHistory } from '@/db/repo/workouts';
import { getSettings } from '@/db/repo/settings';
import { minutes, relativeDay } from '@/format';
import { volumeLabel } from '@/units';

export default function History() {
  const history = useQuery(() => listHistory(), []) ?? [];
  const unit = useQuery(getSettings, [])?.unit ?? 'kg';

  return (
    <Screen>
      <FlatList
        data={history}
        keyExtractor={(w) => w.id}
        contentContainerClassName="p-gutter pb-16"
        ItemSeparatorComponent={Divider}
        ListHeaderComponent={
          <View className="gap-2 pb-5 pt-2">
            <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.back()}>
              <T variant="label" tone="muted">
                Inicio
              </T>
            </Pressable>
            <T variant="display" accessibilityRole="header">
              Historial
            </T>
            <T tone="muted">
              {history.length} {history.length === 1 ? 'entreno' : 'entrenos'},{' '}
              {volumeLabel(history.reduce((n, w) => n + w.volume, 0), unit)} levantados
            </T>
          </View>
        }
        ListEmptyComponent={<T tone="muted">Aún no has terminado ningún entreno.</T>}
        renderItem={({ item: w }) => (
          <Link href={`/session/${w.id}`} asChild>
            <Pressable accessibilityRole="link" className="flex-row items-center gap-3 py-3.5">
              <View className="flex-1">
                <T variant="subhead">{w.name}</T>
                <T tone="muted">
                  {relativeDay(w.startedAt)}, {minutes((w.endedAt ?? w.startedAt) - w.startedAt)},{' '}
                  {w.exerciseCount} {w.exerciseCount === 1 ? 'ejercicio' : 'ejercicios'}
                </T>
              </View>
              <T variant="label">{volumeLabel(w.volume, unit)}</T>
            </Pressable>
          </Link>
        )}
      />
    </Screen>
  );
}

