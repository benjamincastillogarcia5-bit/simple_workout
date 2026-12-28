import { Link, router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, Screen, T, useNow } from '@/components/ui';
import { useQuery } from '@/db/events';
import { getToday } from '@/db/repo/programs';
import { getActiveWorkout, listHistory, startWorkout } from '@/db/repo/workouts';
import { clock, relativeDay, today } from '@/format';

// Hoy: una sola pregunta, qué entreno toca. El resto vive en Rutinas, Programas e Historial.
export default function Today() {
  const active = useQuery(getActiveWorkout, []);
  const program = useQuery(getToday, []);
  const [last] = useQuery(() => listHistory(1), []) ?? [];
  const now = useNow(!!active);

  const begin = async (routineId?: string, day?: { programId: string; dayId: string }) => {
    await startWorkout(routineId, day);
    router.push('/workout');
  };

  const next = program?.nextDay;
  const dayNumber = next && program ? program.days.findIndex((d) => d.id === next.id) + 1 : 0;

  return (
    <Screen tab>
      <ScrollView contentContainerClassName="flex-grow gap-8 p-gutter pb-10">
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
            className="flex-row items-center gap-3 rounded-[28px] border border-accent px-5 py-4 active:opacity-70"
          >
            <View className="flex-1">
              <T variant="subhead">{active.name}</T>
              <T tone="muted">Entreno en curso</T>
            </View>
            <T variant="dotS" tone="accent">
              {clock(now - active.startedAt)}
            </T>
          </Pressable>
        ) : next && program ? (
          <View className="gap-5">
            <View className="gap-2">
              <Link href={`/program/${program.id}`} asChild>
                <Pressable accessibilityRole="link" accessibilityHint="Abre el programa actual">
                  <T variant="label" tone="muted">
                    Toca hoy · {program.name} · día {dayNumber} de {program.days.length}
                  </T>
                </Pressable>
              </Link>
              <T variant="display">{next.routineName}</T>
              <T tone="muted">{next.exerciseNames.join(', ') || 'Sin ejercicios'}</T>
            </View>
            <Button
              label="Empezar"
              size="l"
              disabled={next.exerciseNames.length === 0}
              onPress={() => begin(next.routineId, { programId: program.id, dayId: next.id })}
            />
          </View>
        ) : (
          <View className="gap-2">
            <T variant="title">Sin programa actual</T>
            <T tone="muted">
              {program
                ? 'Tu programa actual no tiene días todavía. Añádele rutinas.'
                : 'Elige o crea un programa para que aquí aparezca el entreno que toca, o empieza una rutina suelta.'}
            </T>
            <View className="-ml-3 flex-row">
              <Button
                label={program ? 'Abrir programa' : 'Ir a Programas'}
                kind="quiet"
                size="m"
                onPress={() => router.push(program ? `/program/${program.id}` : '/programs')}
              />
            </View>
          </View>
        )}

        {!active && <Button label="Entreno libre" kind="outline" onPress={() => begin()} />}

        {last && (
          <Link href={`/session/${last.id}`} asChild>
            <Pressable accessibilityRole="link" className="mt-auto">
              <T variant="caption" tone="muted">
                Último: {last.name}, {relativeDay(last.startedAt).toLowerCase()}
              </T>
            </Pressable>
          </Link>
        )}
      </ScrollView>
    </Screen>
  );
}
