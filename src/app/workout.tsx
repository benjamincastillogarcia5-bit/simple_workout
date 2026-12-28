import { Redirect, router } from 'expo-router';
import { ComponentRef, RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, ScrollViewInstance, TextInput, View } from 'react-native';

import { confirm } from '@/components/confirm';
import { flushNumberFields, NumberField } from '@/components/NumberField';
import { toast } from '@/components/Toast';
import { Button, Divider, Screen, SetDots, success, T, tap, useNow } from '@/components/ui';
import { useQuery } from '@/db/events';
import { getSettings, setSetting } from '@/db/repo/settings';
import {
  addSet,
  completeSet,
  finishWorkout,
  getActiveWorkout,
  removeExercise,
  setExerciseNote,
  setExerciseUnit,
  updateSet,
  type ActiveExercise,
} from '@/db/repo/workouts';
import type { WeightUnit } from '@/db/schema';
import { clock, decimal, repsLabel } from '@/format';
import { useUi } from '@/store';
import { useColors } from '@/theme';
import { fromDisplay, toDisplay, UNIT_STEP } from '@/units';

const done = (e: ActiveExercise) => e.sets.every((s) => s.completedAt);

export default function WorkoutScreen() {
  const w = useQuery(getActiveWorkout, []);
  const settings = useQuery(getSettings, []);
  const ui = useUi();
  const now = useNow();
  const scroll = useRef<ScrollViewInstance>(null);
  // Serie ya hecha que se está corrigiendo (por si se apuntó un número mal).
  const [editId, setEditId] = useState<string | null>(null);
  // Ejercicio en el que se acaba de abrir la nota (si ya tiene nota, el campo se ve siempre).
  const [noteFor, setNoteFor] = useState<string | null>(null);

  const keyboard = useKeyboardReveal(scroll);

  const resting = !!ui.restEndsAt && ui.restEndsAt > now;

  // El fin del descanso (vibración y aviso) lo gestiona RestDone en el layout raíz.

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
  // Los ids de serie son únicos: al cambiar de ejercicio, la corrección deja de aplicar sola.
  const editing = ex?.sets.find((s) => s.id === editId && s.completedAt);
  const shown = editing ?? set;
  const shownIndex = ex && shown ? ex.sets.indexOf(shown) : -1;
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

  // Lo que se esté escribiendo se guarda antes de actuar, y el aviso dice con qué números quedó.
  const savedSet = async (setId: string) => {
    const fresh = (await getActiveWorkout())?.exercises.find((e) => e.id === ex?.id);
    const i = fresh?.sets.findIndex((s) => s.id === setId) ?? -1;
    return fresh && i >= 0 ? `Serie ${i + 1}: ${setText(fresh.sets[i], fresh)}` : null;
  };

  const markDone = async () => {
    if (!ex || !set) return;
    await flushNumberFields();
    setEditId(null);
    await completeSet(set.id);
    success();
    const text = await savedSet(set.id);
    if (text) toast(`${text} ✓`);
    ui.startRest(ex.restS ?? restSeconds);
    // Se queda en este ejercicio aunque sea la última serie: tú decides si haces otra o pasas al siguiente.
    ui.setFocus(ex.id);
  };

  const finishEdit = async () => {
    if (!editing) return;
    await flushNumberFields();
    setEditId(null);
    const text = await savedSet(editing.id);
    if (text) toast(`Corregida. ${text}`);
  };

  const openEdit = async (id: string | null) => {
    await flushNumberFields();
    setEditId(id);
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

      <ScrollView
        ref={scroll}
        contentContainerClassName="gap-5 p-gutter pb-16 pt-3"
        contentContainerStyle={keyboard.height ? { paddingBottom: keyboard.height + 64 } : undefined}
        onScroll={keyboard.onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* El nombre de la rutina va en matriz de puntos, como los nombres de producto de Nothing (NDot). */}
        <T variant="dotM" accessibilityRole="header">
          {w.name}
        </T>

        {ex && shown ? (
          <View className="gap-5 rounded-[32px] bg-raised p-5">
            <View>
              <T variant="subhead">{ex.name}</T>
              <T tone={editing ? 'accent' : 'muted'}>
                {editing ? `Corrigiendo la serie ${shownIndex + 1}` : `Serie ${current + 1} de ${ex.sets.length}`}
                {ex.tracking !== 'time' && repsLabel(ex.repMin, ex.repMax) ? `, objetivo ${repsLabel(ex.repMin, ex.repMax)} reps` : ''}
                {ex.equipmentName ? `, ${ex.equipmentName}` : ''}
              </T>
            </View>
            {/* Peso y reps lado a lado («20 kg × 8»): ocupa la mitad de alto que uno sobre otro. */}
            <View className="flex-row items-start">
              {ex.tracking === 'weight_reps' && (
                <>
                  <NumberField
                    // Un campo por serie: lo escrito en una nunca acaba guardado en otra.
                    key={`${shown.id}-peso`}
                    value={toDisplay(shown.weightKg ?? 0, ex.unit)}
                    unit={ex.unit}
                    step={UNIT_STEP[ex.unit]}
                    decimals
                    onChange={(v) => updateSet(shown.id, { weightKg: fromDisplay(v, ex.unit) })}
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
                  key={`${shown.id}-reps`}
                  value={shown.reps ?? 0}
                  unit="reps"
                  step={1}
                  decimals={false}
                  onChange={(reps) => updateSet(shown.id, { reps })}
                />
              ) : (
                <NumberField
                  key={`${shown.id}-tiempo`}
                  value={shown.durationS ?? 0}
                  unit="segundos"
                  step={5}
                  decimals={false}
                  onChange={(durationS) => updateSet(shown.id, { durationS })}
                />
              )}
            </View>
            {resting && <Rest onAdjust={adjustRest} />}
            {editing ? (
              <Button label="Listo" kind="outline" onPress={finishEdit} />
            ) : (
              !resting && <Button label="Serie hecha" onPress={markDone} />
            )}
            <DoneSets ex={ex} editId={editing?.id} onEdit={openEdit} />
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
            <DoneSets ex={ex} onEdit={openEdit} />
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
                  {(e.notes || noteFor === e.id) && (
                    <ExerciseNote key={e.id} ex={e} autoFocus={!e.notes} onDone={() => setNoteFor(null)} reveal={keyboard.reveal} />
                  )}
                  <View className="-ml-4 flex-row flex-wrap">
                    <Button label="Añadir serie" kind="quiet" size="m" onPress={() => addSet(e.id)} />
                    {!e.notes && noteFor !== e.id && <Button label="Nota" kind="quiet" size="m" onPress={() => setNoteFor(e.id)} />}
                    <Button
                      label="Quitar"
                      accessibilityLabel={`Quitar ${e.name} del entreno`}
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


function setText(s: ActiveExercise['sets'][number], ex: ActiveExercise) {
  if (ex.tracking === 'time') return `${s.durationS ?? 0} s`;
  if (ex.tracking === 'reps') return `${s.reps ?? 0} reps`;
  return `${decimal(toDisplay(s.weightKg ?? 0, ex.unit))} ${ex.unit} × ${s.reps ?? 0}`;
}

// Lo que ya llevas hoy en este ejercicio. Tocar una serie la abre arriba para corregirla.
function DoneSets({ ex, editId, onEdit }: { ex: ActiveExercise; editId?: string; onEdit: (id: string | null) => void }) {
  const doneSets = ex.sets.flatMap((s, i) => (s.completedAt ? [{ s, i }] : []));
  if (!doneSets.length) return null;
  return (
    <View>
      <Divider />
      <T variant="caption" tone="muted" className="pb-1 pt-3">
        Hoy · toca una serie para corregirla
      </T>
      {doneSets.map(({ s, i }) => {
        const active = s.id === editId;
        const text = setText(s, ex);
        return (
          <Pressable
            key={s.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Serie ${i + 1}, ${text}`}
            accessibilityHint={active ? 'Deja de corregirla' : 'La abre para corregirla'}
            onPress={() => {
              tap();
              onEdit(active ? null : s.id);
            }}
            className="flex-row items-center justify-between py-2 active:opacity-60"
          >
            <T tone={active ? 'accent' : 'muted'}>Serie {i + 1}</T>
            <T variant="label" tone={active ? 'accent' : 'text'} style={{ fontVariant: ['tabular-nums'] }}>
              {text}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

// Con el teclado abierto, deja espacio debajo y mantiene a la vista el campo en el que escribes
// (la nota es multilínea: crece con cada renglón y el teclado la taparía).
function useKeyboardReveal(scroll: RefObject<ScrollViewInstance | null>) {
  const offset = useRef(0);
  const target = useRef<Measurable | null>(null);
  const [kb, setKb] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) =>
      setKb({ top: e.endCoordinates.screenY, height: e.endCoordinates.height }),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () => setKb(null));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const reveal = useCallback(
    (node?: Measurable | null) => {
      if (node !== undefined) target.current = node;
      const el = target.current;
      if (!el || !kb) return;
      el.measureInWindow((_x, y, _w, h) => {
        const hidden = y + h + 24 - kb.top;
        if (hidden > 0) scroll.current?.scrollTo({ y: offset.current + hidden, animated: true });
      });
    },
    [kb, scroll],
  );

  // El teclado tarda en salir: al terminar de abrirse se mueve hasta el campo.
  useEffect(() => {
    if (kb) reveal();
  }, [kb, reveal]);

  return {
    height: kb?.height ?? 0,
    reveal,
    onScroll: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
      offset.current = e.nativeEvent.contentOffset.y;
    },
  };
}

// Nota del ejercicio. Se guarda medio segundo después de dejar de escribir, así no se pierde
// aunque toques «Serie hecha» o «Terminar» con el teclado aún abierto.
function ExerciseNote({
  ex,
  autoFocus,
  onDone,
  reveal,
}: {
  ex: ActiveExercise;
  autoFocus: boolean;
  onDone: () => void;
  reveal: (node?: Measurable | null) => void;
}) {
  const c = useColors();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [draft, setDraft] = useState(ex.notes ?? '');
  const saved = ex.notes ?? '';
  const atFocus = useRef(saved);
  useEffect(() => {
    if (draft.trim() === saved) return;
    const id = setTimeout(() => setExerciseNote(ex.id, draft), 500);
    return () => clearTimeout(id);
  }, [draft, saved, ex.id]);
  return (
    <TextInput
      ref={input}
      value={draft}
      onChangeText={setDraft}
      onFocus={() => {
        atFocus.current = saved;
        reveal(input.current);
      }}
      onContentSizeChange={() => reveal()}
      onBlur={() => {
        if (draft.trim() !== saved) setExerciseNote(ex.id, draft);
        // El aviso sale solo si la nota cambió desde que empezaste a escribir (el guardado automático ya pudo ocurrir).
        if (draft.trim() !== atFocus.current) toast(draft.trim() ? 'Nota guardada ✓' : 'Nota borrada');
        reveal(null);
        onDone();
      }}
      autoFocus={autoFocus}
      multiline
      placeholder="Nota: asiento en 4, me molestó el hombro…"
      placeholderTextColor={c.muted}
      accessibilityLabel={`Nota de ${ex.name}`}
      className="mt-2 border-b border-line py-1 font-grotesk text-body text-text focus:border-accent"
      style={{ outlineStyle: 'none' } as object}
    />
  );
}
