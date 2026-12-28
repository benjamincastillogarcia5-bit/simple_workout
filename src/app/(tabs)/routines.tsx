import { Link, router } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';

import { Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { listRoutines } from '@/db/repo/routines';

// Rutinas: la biblioteca de entrenos de un día. Cada una puede estar en ningún programa o en varios.
export default function Routines() {
  const routines = useQuery(listRoutines, []);

  return (
    <Screen tab>
      <FlatList
        data={routines ?? []}
        keyExtractor={(r) => r.id}
        contentContainerClassName="p-gutter pb-10"
        ItemSeparatorComponent={Divider}
        ListHeaderComponent={
          <View className="gap-2 pb-4 pt-3">
            <T variant="display" accessibilityRole="header">
              Rutinas
            </T>
            <View className="flex-row gap-5">
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push('/routine/new')}>
                <T variant="label">Nueva rutina</T>
              </Pressable>
              <Link href="/ai" asChild>
                <Pressable accessibilityRole="link" hitSlop={8}>
                  <T variant="label" tone="muted">
                    Con mi IA
                  </T>
                </Pressable>
              </Link>
            </View>
          </View>
        }
        ListEmptyComponent={
          routines ? <T tone="muted">Crea una rutina con los ejercicios de un día de entreno, o pídesela a tu IA.</T> : undefined
        }
        renderItem={({ item: r }) => (
          <Link href={`/routine/${r.id}`} asChild>
            <Pressable accessibilityRole="link" accessibilityHint="Abre la rutina" className="gap-0.5 py-3.5 active:opacity-70">
              <T variant="subhead">{r.name}</T>
              <T tone="muted" numberOfLines={1}>
                {r.exerciseNames.join(', ') || 'Sin ejercicios'}
              </T>
              <T variant="caption" tone="muted" numberOfLines={1}>
                {r.programNames.length ? `En ${r.programNames.join(', ')}` : 'Suelta'}
              </T>
            </Pressable>
          </Link>
        )}
      />
    </Screen>
  );
}
