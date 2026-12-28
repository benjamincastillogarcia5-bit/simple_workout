import { router, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, TextInput, View } from 'react-native';

import { confirm } from '@/components/confirm';
import { Stepper } from '@/components/Stepper';
import { Button, Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { uuidv7 } from '@/db/ids';
import { machineOptions, type MachineOption } from '@/db/repo/catalog';
import { appendDay, listPrograms, programsWithRoutine } from '@/db/repo/programs';
import { deleteRoutine, duplicateRoutine, getRoutine, saveRoutine } from '@/db/repo/routines';
import { getSettings } from '@/db/repo/settings';
import { getActiveWorkout, startWorkout } from '@/db/repo/workouts';
import type { WeightUnit } from '@/db/schema';
import { decimal, repsLabel } from '@/format';
import { isDirty, useDrafts, type DraftItem } from '@/store/drafts';
import { useColors } from '@/theme';
import { fromDisplay, toDisplay, weightLabel } from '@/units';

function itemSummary(item: DraftItem, defaultRest: number, unit: WeightUnit) {
  const reps = item.tracking === 'time' ? '' : repsLabel(item.repMin, item.repMax);
  const weight = item.tracking === 'weight_reps' && item.startWeightKg != null ? `, desde ${weightLabel(item.startWeightKg, item.startUnit ?? unit)}` : '';
  return `${item.sets} ${item.sets === 1 ? 'serie' : 'series'}${reps ? ` de ${reps} reps` : ''}${weight}, descanso ${item.restS ?? defaultRest} s`;
}

// Peso con el que empezar el ejercicio, escrito a mano (subir 90 kg de 2.5 en 2.5 sería eterno) y con su unidad.
function StartWeight({ item, unit, onChange }: { item: DraftItem; unit: WeightUnit; onChange: (patch: Partial<DraftItem>) => void }) {
  const c = useColors();
  const shownUnit = item.startUnit ?? unit;
  const toText = (kg: number | null, u: WeightUnit) => (kg == null ? '' : decimal(toDisplay(kg, u)));
  const [text, setText] = useState(toText(item.startWeightKg, shownUnit));
  const commit = () => {
    const n = parseFloat(text.replace(',', '.'));
    if (!text.trim()) onChange({ startWeightKg: null });
    else if (Number.isFinite(n) && n >= 0) onChange({ startWeightKg: fromDisplay(n, shownUnit), startUnit: shownUnit });
    else setText(toText(item.startWeightKg, shownUnit));
  };
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-2">
        <T className="flex-1" numberOfLines={1}>
          Peso inicial
        </T>
        <TextInput
          value={text}
          onChangeText={setText}
          onBlur={commit}
          submitBehavior="blurAndSubmit"
          onSubmitEditing={() => Keyboard.dismiss()}
          keyboardType="decimal-pad"
          returnKeyType="done"
          selectTextOnFocus
          placeholder="—"
          placeholderTextColor={c.muted}
          accessibilityLabel={`Peso inicial en ${shownUnit}`}
          className="border-b border-line py-1 text-center font-grotesk-medium text-subhead text-text focus:border-accent"
          // El ancho va en style: en web, un input sin ancho explícito toma el de su atributo size.
          style={{ width: 72, outlineStyle: 'none', fontVariant: ['tabular-nums'] } as object}
        />
        <View className="flex-row" accessibilityRole="radiogroup">
          {(['kg', 'lb'] as const).map((u) => (
            <Pressable
              key={u}
              accessibilityRole="radio"
              accessibilityState={{ checked: u === shownUnit }}
              accessibilityLabel={`Peso inicial en ${u}`}
              hitSlop={6}
              onPress={() => {
                if (u === shownUnit) return;
                // Cambia la unidad en que se escribe: el número se convierte, el peso es el mismo.
                setText(toText(item.startWeightKg, u));
                onChange({ startUnit: u });
              }}
              className="rounded-full px-2 py-1 active:opacity-60"
            >
              <T variant={u === shownUnit ? 'label' : 'body'} tone={u === shownUnit ? 'text' : 'muted'}>
                {u}
              </T>
            </Pressable>
          ))}
        </View>
      </View>
      <T variant="caption" tone="muted">
        Para la primera vez. Después manda lo que hiciste la última vez.
      </T>
    </View>
  );
}

// `id` es el de la rutina, o "new" para una que todavía no existe. También es la clave del borrador.
export default function RoutineEditor() {
  const navigation = useNavigation();
  const { id: key } = useLocalSearchParams<{ id: string }>();
  const routine = useQuery(() => (key === 'new' ? Promise.resolve(null) : getRoutine(key)), [key]);
  const settings = useQuery(getSettings, []);
  const active = useQuery(getActiveWorkout, []);
  const draft = useDrafts((s) => s.drafts[key]);
  const { start, edit: editDraft, clear } = useDrafts.getState();
  const [expanded, setExpanded] = useState<string | null>(null);
  const inPrograms = useQuery(() => (key === 'new' ? Promise.resolve([]) : programsWithRoutine(key)), [key]) ?? [];
  const allPrograms = useQuery(listPrograms, []) ?? [];
  const [pickProgram, setPickProgram] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const [machines, setMachines] = useState<{ itemId: string; options: MachineOption[] } | null>(null);
  // Salir a propósito (Guardar, Descartar o confirmar al volver atrás) primero desactiva la protección
  // y navega en el siguiente render; navegar con la protección activa la vuelve a disparar sin fin.
  const [exit, setExit] = useState<{ action: 'back' } | { action: 'replace'; to: string } | { action: 'dispatch' } | null>(null);
  const pendingAction = useRef<Parameters<typeof navigation.dispatch>[0] | null>(null);

  // El borrador nace de lo guardado (o vacío si es nueva) y se descarta al salir de la pantalla.
  useEffect(() => {
    if (draft) return;
    if (key === 'new') start(key, { routineId: uuidv7(), isNew: true, name: 'Nueva rutina', items: [] });
    else if (routine) {
      start(key, {
        routineId: routine.id,
        isNew: false,
        name: routine.name,
        items: routine.items.map((i) => ({
          id: i.id,
          exerciseId: i.exerciseId,
          equipmentId: i.equipmentId,
          sets: i.sets,
          repMin: i.repMin,
          repMax: i.repMax,
          restS: i.restS,
          notes: i.notes,
          startWeightKg: i.startWeightKg,
          startUnit: i.startUnit,
          name: i.name,
          tracking: i.tracking,
          equipmentName: i.equipmentName,
        })),
      });
    }
  }, [key, routine, draft, start]);

  useEffect(() => () => clear(key), [key, clear]);

  const dirty = !!draft && isDirty(draft);

  usePreventRemove(dirty && !exit, ({ data }) => {
    confirm('Descartar cambios', 'Tienes cambios sin guardar en esta rutina.', 'Descartar', () => {
      pendingAction.current = data.action;
      setExit({ action: 'dispatch' });
    }, true);
  });

  useEffect(() => {
    if (!exit) return;
    if (exit.action === 'back') router.back();
    else if (exit.action === 'replace') router.replace(exit.to as `/routine/${string}`);
    else if (pendingAction.current) navigation.dispatch(pendingAction.current);
  }, [exit, navigation]);

  if (routine === null && key !== 'new') {
    return (
      <Screen>
        <View className="gap-5 p-gutter pb-16 pt-3">
          <T variant="subhead">Esta rutina ya no existe.</T>
          <Button label="Volver" kind="outline" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }
  if (!draft) return <Screen>{null}</Screen>;

  const defaultRest = settings?.restSeconds ?? 90;
  const defaultUnit = settings?.unit ?? 'kg';
  const totalSets = draft.items.reduce((n, i) => n + i.sets, 0);

  const edit = (fn: Parameters<typeof editDraft>[1]) => editDraft(key, fn);
  const updateItem = (itemId: string, patch: Partial<DraftItem>) =>
    edit((d) => ({ items: d.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) }));
  const moveItem = (index: number, direction: -1 | 1) =>
    edit((d) => {
      const items = [...d.items];
      [items[index], items[index + direction]] = [items[index + direction], items[index]];
      return { items };
    });
  const removeItem = (itemId: string) => edit((d) => ({ items: d.items.filter((i) => i.id !== itemId) }));

  const toggleMachines = async (item: DraftItem) => {
    if (machines?.itemId === item.id) return setMachines(null);
    setMachines({ itemId: item.id, options: await machineOptions(item.exerciseId) });
  };

  const save = async () => {
    await saveRoutine(draft);
    const saved = { ...draft, isNew: false };
    if (draft.isNew) {
      // La rutina ya existe: la pantalla pasa a su id real, con el borrador recién guardado.
      start(draft.routineId, saved);
      setExit({ action: 'replace', to: `/routine/${draft.routineId}` });
    } else {
      start(key, saved);
    }
  };

  const discard = () => {
    const leave = () => setExit({ action: 'back' });
    if (dirty) confirm('Descartar cambios', 'Se perderán los cambios que no has guardado.', 'Descartar', leave, true);
    else leave();
  };

  const begin = async () => {
    await startWorkout(draft.routineId);
    router.push('/workout');
  };

  return (
    <Screen>
      <View className="flex-row items-center gap-2 px-gutter py-2">
        <T variant="caption" tone={dirty ? 'text' : 'muted'} className="flex-1" accessibilityLiveRegion="polite">
          {dirty ? 'Sin guardar' : draft.isNew ? 'Rutina nueva' : ''}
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
            onChangeText={(name) => edit(() => ({ name }))}
            selectTextOnFocus={draft.isNew}
            autoFocus={draft.isNew && draft.items.length === 0}
            accessibilityLabel="Nombre de la rutina"
            className="border-b border-line py-1 font-grotesk-medium text-display text-text focus:border-accent"
            style={{ outlineStyle: 'none' } as object}
          />
          <T tone="muted">
            {draft.items.length === 0
              ? 'Añade los ejercicios que quieras hacer, en el orden en que los harás.'
              : `${draft.items.length} ${draft.items.length === 1 ? 'ejercicio' : 'ejercicios'}, ${totalSets} series`}
          </T>
        </View>

        <View>
          {draft.items.map((item, i) => {
            const open = expanded === item.id;
            return (
              <View key={item.id}>
                {i > 0 && <Divider />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  accessibilityHint="Muestra los ajustes de este ejercicio"
                  onPress={() => {
                    setExpanded(open ? null : item.id);
                    setMachines(null);
                  }}
                  className="gap-0.5 py-3.5"
                >
                  <T variant="subhead">{item.name}</T>
                  <T tone="muted">{itemSummary(item, defaultRest, defaultUnit)}</T>
                  {item.equipmentName && <T tone="muted">{item.equipmentName}</T>}
                </Pressable>

                {open && (
                  <View className="mb-3 gap-3 rounded-3xl bg-raised p-5">
                    <Stepper label="Series" value={item.sets} min={1} max={20} onChange={(sets) => updateItem(item.id, { sets })} />
                    {item.tracking !== 'time' && (
                      <>
                        <Stepper
                          label="Reps mínimas"
                          value={item.repMin}
                          min={1}
                          max={100}
                          start={8}
                          onChange={(repMin) => updateItem(item.id, { repMin, repMax: Math.max(repMin, item.repMax ?? repMin) })}
                        />
                        <Stepper
                          label="Reps máximas"
                          value={item.repMax}
                          min={1}
                          max={100}
                          start={12}
                          onChange={(repMax) => updateItem(item.id, { repMax, repMin: Math.min(repMax, item.repMin ?? repMax) })}
                        />
                      </>
                    )}
                    <Stepper
                      label="Descanso"
                      value={item.restS}
                      display={`${item.restS ?? defaultRest} s`}
                      step={15}
                      min={15}
                      max={600}
                      start={defaultRest}
                      onChange={(restS) => updateItem(item.id, { restS })}
                    />
                    {item.tracking === 'weight_reps' && (
                      <StartWeight item={item} unit={defaultUnit} onChange={(patch) => updateItem(item.id, patch)} />
                    )}

                    <View className="-ml-3 flex-row flex-wrap">
                      <Button label="Subir" kind="quiet" size="m" disabled={i === 0} onPress={() => moveItem(i, -1)} />
                      <Button label="Bajar" kind="quiet" size="m" disabled={i === draft.items.length - 1} onPress={() => moveItem(i, 1)} />
                      <Button label="Máquina" kind="quiet" size="m" onPress={() => toggleMachines(item)} />
                      <Button label="Quitar" kind="quiet" size="m" onPress={() => removeItem(item.id)} />
                    </View>

                    {machines?.itemId === item.id && (
                      <View>
                        {machines.options.length === 0 ? (
                          <T tone="muted">Este ejercicio no tiene máquinas de marca disponibles con tus filtros.</T>
                        ) : (
                          [
                            { id: null, label: 'Sin especificar', line: null },
                            ...machines.options.map((m) => ({ id: m.id, label: `${m.brandName} ${m.name}`, line: m.lineName })),
                          ].map((o, j) => (
                            <View key={o.id ?? 'none'}>
                              {j > 0 && <Divider />}
                              <Pressable
                                accessibilityRole="radio"
                                accessibilityState={{ checked: item.equipmentId === o.id }}
                                onPress={() => {
                                  updateItem(item.id, { equipmentId: o.id, equipmentName: o.id ? o.label : null });
                                  setMachines(null);
                                }}
                                className="flex-row items-center gap-3 py-3"
                              >
                                <View
                                  className={`h-3.5 w-3.5 rounded-full border-[1.5px] ${item.equipmentId === o.id ? 'border-text bg-text' : 'border-muted'}`}
                                />
                                <View className="flex-1">
                                  <T variant="label">{o.label}</T>
                                  {o.line && (
                                    <T variant="caption" tone="muted">
                                      {o.line}
                                    </T>
                                  )}
                                </View>
                              </Pressable>
                            </View>
                          ))
                        )}
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <Button
          label="Añadir ejercicio"
          kind="outline"
          onPress={() => router.push({ pathname: '/add-exercise', params: { routineId: key } })}
        />

        {!draft.isNew && (
          <View className="gap-3 pt-5">
            {dirty ? (
              <T tone="muted">Guarda los cambios para empezar esta rutina.</T>
            ) : active ? (
              <T tone="muted">Hay un entreno en curso. Termínalo para empezar esta rutina.</T>
            ) : (
              draft.items.length > 0 && <Button label="Empezar entreno" onPress={begin} />
            )}
            {!dirty && (
              <View className="gap-2 pt-2">
                <T variant="label">Programas</T>
                {inPrograms.length ? (
                  <View className="flex-row flex-wrap gap-x-4 gap-y-1">
                    {inPrograms.map((pr) => (
                      <Pressable key={pr.id} accessibilityRole="link" hitSlop={6} onPress={() => router.push(`/program/${pr.id}`)}>
                        <T className="underline">{pr.name}</T>
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  <T tone="muted">Suelta: no está en ningún programa.</T>
                )}
                {added && (
                  <T tone="muted" accessibilityLiveRegion="polite">
                    Añadida como último día de {added}.
                  </T>
                )}
                {pickProgram ? (
                  <View className="gap-1 rounded-3xl bg-raised p-5">
                    <View className="flex-row items-center pb-1">
                      <T variant="label" className="flex-1">
                        Añadir como día al final de…
                      </T>
                      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setPickProgram(false)}>
                        <T variant="label" tone="muted">
                          Cancelar
                        </T>
                      </Pressable>
                    </View>
                    {allPrograms.map((pr, i) => (
                      <View key={pr.id}>
                        {i > 0 && <Divider />}
                        <Pressable
                          accessibilityRole="button"
                          className="gap-0.5 py-3 active:opacity-70"
                          onPress={async () => {
                            await appendDay(pr.id, draft.routineId);
                            setAdded(pr.name);
                            setPickProgram(false);
                          }}
                        >
                          <T variant="label">{pr.name}</T>
                          <T variant="caption" tone="muted" numberOfLines={1}>
                            {pr.days.length ? pr.days.map((d) => d.routineName).join(' · ') : 'Sin días'}
                          </T>
                        </Pressable>
                      </View>
                    ))}
                    {allPrograms.length === 0 && <T tone="muted">Todavía no tienes programas. Créalo en la pestaña Programas.</T>}
                  </View>
                ) : (
                  <View className="-ml-3 flex-row">
                    <Button label="Añadir a un programa" kind="quiet" size="m" onPress={() => { setAdded(null); setPickProgram(true); }} />
                  </View>
                )}
              </View>
            )}
            {!dirty && (
              <View className="-ml-3 flex-row flex-wrap">
                <Button
                  label="Duplicar"
                  kind="quiet"
                  size="m"
                  onPress={async () => {
                    const copy = await duplicateRoutine(draft.routineId);
                    if (copy) router.replace(`/routine/${copy}`);
                  }}
                />
                <Button
                  label="Borrar rutina"
                  kind="quiet"
                  size="m"
                  onPress={() =>
                    confirm(
                      'Borrar rutina',
                      `${draft.name} se borrará${inPrograms.length ? ` y saldrá de ${inPrograms.length === 1 ? '1 programa' : `${inPrograms.length} programas`}` : ''}. Los entrenos que ya hiciste con ella se quedan en el historial.`,
                      'Borrar',
                      async () => {
                        await deleteRoutine(draft.routineId);
                        router.back();
                      },
                      true,
                    )
                  }
                />
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

