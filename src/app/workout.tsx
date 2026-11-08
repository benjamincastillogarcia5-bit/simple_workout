import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform, Pressable, ScrollView, ScrollViewInstance, View } from 'react-native';

import { confirm } from '@/components/confirm';
import { NumberField } from '@/components/NumberField';
import { Button, Divider, Screen, SetDots, T, useNow } from '@/components/ui';
import { useQuery } from '@/db/events';
import { getSettings, setSetting } from '@/db/repo/settings';
import {
  addSet,
  completeSet,
  finishWorkout,
  getActiveWorkout,
  removeExercise,
  setExerciseUnit,
  updateSet,
  type ActiveExercise,
} from '@/db/repo/workouts';
import type { WeightUnit } from '@/db/schema';
import { clock, repsLabel } from '@/format';
import { useUi } from '@/store';
import { fromDisplay, toDisplay, UNIT_STEP } from '@/units';

const done = (e: ActiveExercise) => e.sets.every((s) => s.completedAt);

export default function WorkoutScreen() {
  const w = useQuery(getActiveWorkout, []);
  const settings = useQuery(getSettings, []);
  const ui = useUi();
  const now = useNow();
  const scroll = useRef<ScrollViewInstance>(null);

  const resting = !!ui.restEndsAt && ui.restEndsAt > now;

  const { restEndsAt, skipRest } = ui;
  useEffect(() => {
    if (restEndsAt && restEndsAt <= now) {
      skipRest();
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [now, restEndsAt, skipRest]);

  // Al cambiar de ejercicio, el panel de la serie vuelve a quedar a la vista.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: true });
  }, [ui.focusId]);

  if (w === undefined) return <Screen>{null}</Screen>;
  if (w === null) return <Redirect href="/" />;

  const ex =
    w.exercises.find((e) => e.id === ui.focusId) ?? w.exercises.find((e) => !done(e)) ?? w.exercises[0];
  const current = ex ? ex.sets.findIndex((s) => !s.completedAt) : -1;
  const set = ex?.sets[current];
  const allDone = w.exercises.length > 0 && w.exercises.every(done);
  const doneCount = w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.completedAt).length, 0);
  const restSeconds = settings?.restSeconds ?? 90;

  const finish = () =>
    confirm(
      'Terminar entreno',
      doneCount ? `Se guardarán ${doneCount} series hechas.` : 'No hay series hechas, así que no se guardará nada.',
      'Terminar',
      async () => {
        const saved = await finishWorkout(w.id);
        ui.setFocus(null);
        ui.skipRest();
        // Si se guardó algo, se ofrece la tarjeta para compartir; si no, de vuelta al inicio.
        if (saved) router.replace(`/share/${w.id}`);
        else router.dismissTo('/');
      },
    );

  const markDone = async () => {
    if (!ex || !set) return;
    await completeSet(set.id);
    ui.startRest(ex.restS ?? restSeconds);
    // Se queda en este ejercicio aunque sea la última serie: tú decides si haces otra o pasas al siguiente.
    ui.setFocus(ex.id);
  };

  // El siguiente ejercicio con series pendientes, empezando por los que van después del actual.
  const exIndex = ex ? w.exercises.indexOf(ex) : -1;
  const next = [...w.exercises.slice(exIndex + 1), ...w.exercises.slice(0, Math.max(exIndex, 0))].find((e) => !done(e));

  const adjustRest = (delta: number) => {
    ui.adjustRest(delta);
    // Si el ejercicio tiene su propio descanso (de la rutina), el ajuste no cambia el predeterminado.
    if (ex?.restS == null) setSetting('restSeconds', Math.max(15, restSeconds + delta));
  };

  return (
    <Screen>
      <View className="flex-row items-center gap-3 px-gutter py-2">
        <Pressable accessibilityRole="button" accessibilityLabel="Volver al inicio" hitSlop={10} onPress={() => router.back()}>
          <T variant="label" tone="muted">
            Inicio
          </T>
        </Pressable>
        <T variant="label" tone="muted" className="flex-1 text-right" style={{ fontVariant: ['tabular-nums'] }}>
          {clock(now - w.startedAt)}
        </T>
        <Button label="Terminar" kind="outline" size="m" onPress={finish} />
      </View>

      <ScrollView ref={scroll} contentContainerClassName="gap-5 p-gutter pb-16 pt-3" keyboardShouldPersistTaps="handled">
        {/* El nombre de la rutina va en matriz de puntos, como los nombres de producto de Nothing (NDot). */}
        <T variant="dotM" accessibilityRole="header">
          {w.name}
        </T>

        {ex && set ? (
          <View className="gap-5 rounded-[32px] bg-raised p-5">
            <View>
              <T variant="subhead">{ex.name}</T>
              <T tone="muted">
                Serie {current + 1} de {ex.sets.length}
                {ex.tracking !== 'time' && repsLabel(ex.repMin, ex.repMax) ? `, objetivo ${repsLabel(ex.repMin, ex.repMax)} reps` : ''}
                {ex.equipmentName ? `, ${ex.equipmentName}` : ''}
              </T>
            </View>
            {/* Peso y reps lado a lado («20 kg × 8»): ocupa la mitad de alto que uno sobre otro. */}
            <View className="flex-row items-start">
              {ex.tracking === 'weight_reps' && (
                <>
                  <NumberField
                    value={toDisplay(set.weightKg ?? 0, ex.unit)}
                    unit={ex.unit}
                    step={UNIT_STEP[ex.unit]}
                    decimals
                    onChange={(v) => updateSet(set.id, { weightKg: fromDisplay(v, ex.unit) })}
                    units={['kg', 'lb']}
                    onUnitChange={(u) => setExerciseUnit(ex.id, u as WeightUnit)}
                  />
                  <T variant="subhead" tone="muted" className="mt-5" accessibilityElementsHidden importantForAccessibility="no">
                    ×
                  </T>
                </>
              )}
              {ex.tracking !== 'time' ? (
                <NumberField
                  value={set.reps ?? 0}
                  unit="reps"
                  step={1}
                  decimals={false}
                  onChange={(reps) => updateSet(set.id, { reps })}
                />
              ) : (
                <NumberField
                  value={set.durationS ?? 0}
                  unit="segundos"
                  step={5}
                  decimals={false}
                  onChange={(durationS) => updateSet(set.id, { durationS })}
                />
              )}
            </View>
            {resting ? <Rest onAdjust={adjustRest} /> : <Button label="Serie hecha" onPress={markDone} />}
          </View>
        ) : ex ? (
          // Ejercicio con todas sus series hechas: puedes hacer otra o pasar al siguiente.
          <View className="gap-5 rounded-[32px] bg-raised p-5">
            <View>
              <T variant="subhead">{ex.name}</T>
              <T tone="muted">
                {ex.sets.length} {ex.sets.length === 1 ? 'serie hecha' : 'series hechas'}
                {allDone ? '. No quedan series pendientes.' : ''}
              </T>
            </View>
            {resting && <Rest onAdjust={adjustRest} />}
            {next ? (
              <Button label={`Siguiente: ${next.name}`} onPress={() => ui.setFocus(next.id)} />
            ) : (
              <Button label="Terminar entreno" onPress={finish} />
            )}
            <Button label="Añadir serie" kind="outline" onPress={() => addSet(ex.id)} />
          </View>
        ) : (
          <View className="gap-5 rounded-[32px] bg-raised p-5">
            <T variant="subhead">Añade tu primer ejercicio para empezar.</T>
            <Button label="Añadir ejercicio" onPress={() => router.push('/add-exercise')} />
          </View>
        )}

        <View>
          {w.exercises.map((e, i) => {
            const focused = e.id === ex?.id;
            const dots = (
              <SetDots
                sets={e.sets.map((s) => ({ done: !!s.completedAt }))}
                current={focused && !resting ? e.sets.findIndex((s) => !s.completedAt) : undefined}
              />
            );
            // El ejercicio actual es una tarjeta con punto rojo (el rojo marca «ahora»); el resto, filas discretas.
            if (focused) {
              return (
                <View key={e.id} className="my-1 rounded-3xl bg-raised px-4 pt-3.5" accessibilityLabel={`Ejercicio actual: ${e.name}`}>
                  <View className="flex-row items-center gap-3">
                    <View className="h-2.5 w-2.5 rounded-full bg-accent" />
                    <View className="flex-1">
                      <T variant="subhead" numberOfLines={1}>
                        {e.name}
                      </T>
                      {e.equipmentName && (
                        <T variant="caption" tone="muted" numberOfLines={1}>
                          {e.equipmentName}
                        </T>
                      )}
                    </View>
                    {dots}
                  </View>
                  <View className="-ml-4 flex-row">
                    <Button label="Añadir serie" kind="quiet" size="m" onPress={() => addSet(e.id)} />
                    <Button
                      label="Quitar ejercicio"
                      kind="quiet"
                      size="m"
                      onPress={() =>
                        confirm('Quitar ejercicio', `${e.name} y sus series saldrán de este entreno.`, 'Quitar', () => removeExercise(e.id), true)
                      }
                    />
                  </View>
                </View>
              );
            }
            const afterFocused = w.exercises[i - 1]?.id === ex?.id;
            return (
              <View key={e.id}>
                {i > 0 && !afterFocused && <Divider />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint="Pasa a este ejercicio"
                  onPress={() => ui.setFocus(e.id)}
                  className="flex-row items-center gap-3 py-3.5 active:opacity-60"
                >
                  <View className="flex-1">
                    <T variant="label" tone="muted" numberOfLines={1}>
                      {e.name}
                    </T>
                    {e.equipmentName && (
                      <T variant="caption" tone="muted" numberOfLines={1}>
                        {e.equipmentName}
                      </T>
                    )}
                  </View>
                  {dots}
                </Pressable>
              </View>
            );
          })}
        </View>

        {w.exercises.length > 0 && (
          <Button label="Añadir ejercicio" kind="outline" onPress={() => router.push('/add-exercise')} />
        )}
      </ScrollView>
    </Screen>
  );
}

function Rest({ onAdjust }: { onAdjust: (delta: number) => void }) {
  const { restEndsAt, skipRest } = useUi();
  const now = useNow();
  const left = (restEndsAt ?? now) - now;
  return (
    <View className="gap-2" accessibilityLiveRegion="polite">
      <View className="flex-row items-center justify-between">
        <T tone="muted">Descanso</T>
        <T variant="dotS" tone="accent">
          {clock(left)}
        </T>
      </View>
      <View className="flex-row gap-2">
        <Button label="−15 s" kind="outline" size="m" className="flex-1" onPress={() => onAdjust(-15)} accessibilityLabel="Quitar 15 segundos" />
        <Button label="+15 s" kind="outline" size="m" className="flex-1" onPress={() => onAdjust(15)} accessibilityLabel="Añadir 15 segundos" />
        <Button label="Saltar" size="m" className="flex-1" onPress={skipRest} />
      </View>
    </View>
  );
}

