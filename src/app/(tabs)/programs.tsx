import { Link, router } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';

import { Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { listPrograms } from '@/db/repo/programs';

// Programas: secuencias de días hechas con tus rutinas. El actual es el que manda en Hoy.
export default function Programs() {
  const programs = useQuery(listPrograms, []);
  // El actual primero; el resto, por nombre.
  const sorted = (programs ?? []).slice().sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent));

  return (
    <Screen tab>
      <FlatList
        data={sorted}
        keyExtractor={(p) => p.id}
        contentContainerClassName="p-gutter pb-10"
        ItemSeparatorComponent={Divider}
        ListHeaderComponent={
          <View className="gap-2 pb-4 pt-3">
            <T variant="display" accessibilityRole="header">
              Programas
            </T>
            <View className="flex-row gap-5">
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push('/program/new')}>
                <T variant="label">Nuevo programa</T>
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
          programs ? (
            <T tone="muted">Un programa ordena tus rutinas en días (Torso A, Pierna A…) y te dice cuál toca cada vez.</T>
          ) : undefined
        }
        renderItem={({ item: p }) => (
          <Link href={`/program/${p.id}`} asChild>
            <Pressable accessibilityRole="link" accessibilityHint="Abre el programa" className="gap-0.5 py-3.5 active:opacity-70">
              <View className="flex-row items-baseline gap-2">
                <T variant="subhead" className="flex-1">
                  {p.name}
                </T>
                {p.isCurrent && (
                  <T variant="caption" tone="muted">
                    Actual
                  </T>
                )}
              </View>
              <T tone="muted" numberOfLines={1}>
                {p.days.length ? p.days.map((d) => d.routineName).join(' · ') : 'Sin días'}
              </T>
              {p.nextDay && (
                <T variant="caption" tone="muted">
                  Toca: {p.nextDay.routineName}
                </T>
              )}
            </Pressable>
          </Link>
        )}
      />
    </Screen>
  );
}
