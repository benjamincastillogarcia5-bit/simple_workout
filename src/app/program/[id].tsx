import { router, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { confirm } from '@/components/confirm';
import { Button, Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { uuidv7 } from '@/db/ids';
import { deleteProgram, getProgram, saveProgram, setCurrentProgram, type ProgramDraft } from '@/db/repo/programs';
import { listRoutines } from '@/db/repo/routines';
import { getActiveWorkout, startWorkout } from '@/db/repo/workouts';

type Draft = ProgramDraft & { original: string };

const snapshot = (d: Pick<ProgramDraft, 'name' | 'days'>) => JSON.stringify({ name: d.name.trim(), days: d.days });

// `id` es el del programa, o "new" para uno nuevo. Nada se guarda hasta pulsar Guardar.
export default function ProgramEditor() {
  const navigation = useNavigation();
  const { id: key } = useLocalSearchParams<{ id: string }>();
  const program = useQuery(() => (key === 'new' ? Promise.resolve(null) : getProgram(key)), [key]);
  const routines = useQuery(listRoutines, []) ?? [];
  const active = useQuery(getActiveWorkout, []);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  // Igual que en el editor de rutinas: salir a propósito desactiva la protección y navega en el siguiente render.
  const [exit, setExit] = useState<{ action: 'back' } | { action: 'replace'; to: string } | { action: 'dispatch' } | null>(null);
  const pendingAction = useRef<Parameters<typeof navigation.dispatch>[0] | null>(null);

  // El borrador nace de lo guardado (o vacío si es nuevo).
  if (!draft) {
    if (key === 'new') {
      const fresh = { programId: uuidv7(), isNew: true, name: 'Nuevo programa', days: [] };
      setDraft({ ...fresh, original: snapshot(fresh) });
    } else if (program) {
      const saved = { programId: program.id, isNew: false, name: program.name, days: program.days.map((d) => ({ id: d.id, routineId: d.routineId })) };
      setDraft({ ...saved, original: snapshot(saved) });
    }
  }

  const dirty = !!draft && snapshot(draft) !== draft.original;

  usePreventRemove(dirty && !exit, ({ data }) => {
    confirm('Descartar cambios', 'Tienes cambios sin guardar en este programa.', 'Descartar', () => {
      pendingAction.current = data.action;
      setExit({ action: 'dispatch' });
    }, true);
  });

  useEffect(() => {
    if (!exit) return;
    if (exit.action === 'back') router.back();
    else if (exit.action === 'replace') router.replace(exit.to as `/program/${string}`);
    else if (pendingAction.current) navigation.dispatch(pendingAction.current);
  }, [exit, navigation]);

  if (program === null && key !== 'new') {
    return (
      <Screen>
        <View className="gap-5 p-gutter pt-3">
          <T variant="subhead">Este programa ya no existe.</T>
          <Button label="Volver" kind="outline" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }
  if (!draft) return <Screen>{null}</Screen>;

  const byId = new Map(routines.map((r) => [r.id, r]));
  const edit = (patch: Partial<ProgramDraft>) => setDraft({ ...draft, ...patch });
  const moveDay = (i: number, dir: -1 | 1) => {
    const days = [...draft.days];
    [days[i], days[i + dir]] = [days[i + dir], days[i]];
    edit({ days });
  };
  const removeDay = (dayId: string) => {
    edit({ days: draft.days.filter((d) => d.id !== dayId) });
    setExpanded(null);
  };
  const addDay = (routineId: string) => {
    edit({ days: [...draft.days, { id: uuidv7(), routineId }] });
    setPicking(false);
  };

  const save = async () => {
    await saveProgram(draft);
    const saved = { ...draft, isNew: false };
    if (draft.isNew) {
      setDraft({ ...saved, original: snapshot(saved) });
      setExit({ action: 'replace', to: `/program/${draft.programId}` });
    } else {
      setDraft({ ...saved, original: snapshot(saved) });
    }
  };

  const discard = () => {
    const leave = () => setExit({ action: 'back' });
    if (dirty) confirm('Descartar cambios', 'Se perderán los cambios que no has guardado.', 'Descartar', leave, true);
    else leave();
  };

  const begin = async (routineId: string, dayId: string) => {
    await startWorkout(routineId, { programId: draft.programId, dayId });
    router.push('/workout');
  };

  // «Toca» y empezar solo tienen sentido con lo guardado.
  const settled = !dirty && !draft.isNew && !!program;
  const nextId = settled ? program.nextDay?.id : null;

  return (
    <Screen>
      <View className="flex-row items-center gap-2 px-gutter py-2">
        <T variant="caption" tone={dirty ? 'text' : 'muted'} className="flex-1" accessibilityLiveRegion="polite">
          {dirty ? 'Sin guardar' : draft.isNew ? 'Programa nuevo' : program?.isCurrent ? 'Programa actual' : ''}
        </T>
        {dirty ? (
          <>
            <Button label="Descartar" kind="quiet" size="m" onPress={discard} />
            <Button label="Guardar" size="m" onPress={save} />
          </>
        ) : (
          <Button label="Cerrar" kind="outline" size="m" onPress={discard} />
        )}
      </View>

      <ScrollView contentContainerClassName="gap-5 p-gutter pb-16 pt-3" keyboardShouldPersistTaps="handled">
        <View className="gap-2">
          <TextInput
            value={draft.name}
            onChangeText={(name) => edit({ name })}
            selectTextOnFocus={draft.isNew}
            accessibilityLabel="Nombre del programa"
            className="border-b border-line py-1 font-grotesk-medium text-display text-text focus:border-accent"
            style={{ outlineStyle: 'none' } as object}
          />
          <T tone="muted">
            {draft.days.length === 0
              ? 'Añade los días en el orden en que los entrenas. Puedes repetir una rutina (A · B · A · C).'
              : `${draft.days.length} ${draft.days.length === 1 ? 'día' : 'días'}. Al terminar uno, toca el siguiente; después del último vuelve al primero.`}
          </T>
          {program?.notes && <T tone="muted">{program.notes}</T>}
        </View>

        <View>
          {draft.days.map((day, i) => {
            const r = byId.get(day.routineId);
            const open = expanded === day.id;
            const isNext = day.id === nextId;
            return (
              <View key={day.id}>
                {i > 0 && <Divider />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  accessibilityHint="Muestra las opciones de este día"
                  onPress={() => setExpanded(open ? null : day.id)}
                  className="flex-row items-start gap-3 py-3.5"
                >
                  <T variant="label" tone="muted" className="w-12 pt-0.5">
                    Día {i + 1}
                  </T>
                  <View className="flex-1 gap-0.5">
                    <View className="flex-row items-center gap-2">
                      {isNext && <View className="h-2 w-2 rounded-full bg-accent" accessibilityLabel="Toca" />}
                      <T variant="subhead">{r?.name ?? 'Rutina borrada'}</T>
                    </View>
                    <T tone="muted" numberOfLines={1}>
                      {r?.exerciseNames.join(', ') || 'Sin ejercicios'}
                    </T>
                  </View>
                </Pressable>
                {open && (
                  <View className="-ml-3 mb-2 flex-row flex-wrap pl-12">
                    {settled && !active && (r?.exerciseNames.length ?? 0) > 0 && (
                      <Button label="Empezar este día" kind="quiet" size="m" onPress={() => begin(day.routineId, day.id)} />
                    )}
                    <Button label="Subir" kind="quiet" size="m" disabled={i === 0} onPress={() => moveDay(i, -1)} />
                    <Button label="Bajar" kind="quiet" size="m" disabled={i === draft.days.length - 1} onPress={() => moveDay(i, 1)} />
                    <Button label="Abrir rutina" kind="quiet" size="m" onPress={() => router.push(`/routine/${day.routineId}`)} />
                    <Button label="Quitar" kind="quiet" size="m" onPress={() => removeDay(day.id)} />
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {picking ? (
          <View className="gap-1 rounded-3xl bg-raised p-5">
            <View className="flex-row items-center pb-1">
              <T variant="label" className="flex-1">
                Elige la rutina del día {draft.days.length + 1}
              </T>
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setPicking(false)}>
                <T variant="label" tone="muted">
                  Cancelar
                </T>
              </Pressable>
            </View>
            {routines.map((r, i) => (
              <View key={r.id}>
                {i > 0 && <Divider />}
                <Pressable accessibilityRole="button" onPress={() => addDay(r.id)} className="gap-0.5 py-3 active:opacity-70">
                  <T variant="label">{r.name}</T>
                  <T variant="caption" tone="muted" numberOfLines={1}>
                    {r.exerciseNames.join(', ') || 'Sin ejercicios'}
                  </T>
                </Pressable>
              </View>
            ))}
            {routines.length === 0 && <T tone="muted">Todavía no tienes rutinas.</T>}
            <View className="-ml-3 pt-2">
              <Button label="Crear una rutina" kind="quiet" size="m" onPress={() => router.push('/routine/new')} />
            </View>
          </View>
        ) : (
          <Button label="Añadir día" kind="outline" onPress={() => setPicking(true)} />
        )}

        {settled && (
          <View className="gap-3 pt-5">
            {active && <T tone="muted">Hay un entreno en curso. Termínalo para empezar otro.</T>}
            <View className="-ml-3 flex-row flex-wrap">
              {program.isCurrent ? (
                <Button label="Dejar de seguirlo" kind="quiet" size="m" onPress={() => setCurrentProgram(null)} />
              ) : (
                <Button label="Hacer programa actual" kind="quiet" size="m" onPress={() => setCurrentProgram(program.id)} />
              )}
              <Button
                label="Borrar programa"
                kind="quiet"
                size="m"
                onPress={() =>
                  confirm(
                    'Borrar programa',
                    `${program.name} se borrará. Sus rutinas siguen en Rutinas y los entrenos hechos, en el historial.`,
                    'Borrar',
                    async () => {
                      await deleteProgram(program.id);
                      setExit({ action: 'back' });
                    },
                    true,
                  )
                }
              />
            </View>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
