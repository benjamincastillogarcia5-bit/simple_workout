import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';

import { muscleLabel, MUSCLE_GROUPS } from '@/catalog/muscles';
import { Chip } from '@/components/Chip';
import { Toggle } from '@/components/Toggle';
import { Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { machineOptions, searchExercises, type MachineOption } from '@/db/repo/catalog';
import { getGym } from '@/db/repo/gyms';
import { uuidv7 } from '@/db/ids';
import { getSettings, setSetting } from '@/db/repo/settings';
import { addExercise, getActiveWorkout } from '@/db/repo/workouts';
import type { Exercise } from '@/db/schema';
import { useUi } from '@/store';
import { useDrafts } from '@/store/drafts';
import { useColors } from '@/theme';

export default function AddExercise() {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [picking, setPicking] = useState<{ exercise: Exercise; machines: MachineOption[] } | null>(null);
  const setFocus = useUi((s) => s.setFocus);
  const { routineId } = useLocalSearchParams<{ routineId?: string }>();

  const settings = useQuery(getSettings, []);
  const gym = useQuery(async () => {
    const s = await getSettings();
    return s.defaultGymId ? getGym(s.defaultGymId) : null;
  }, []);
  const results = useQuery(() => searchExercises({ query, muscleGroup: group }), [query, group]) ?? [];

  // Con `routineId` se añade al borrador de esa rutina (se guarda al pulsar Guardar); sin él, al entreno en curso.
  const add = async (exercise: Exercise, equipmentId: string | null) => {
    if (routineId) {
      const machine = picking?.machines.find((m) => m.id === equipmentId);
      useDrafts.getState().edit(routineId, (d) => ({
        items: [
          ...d.items,
          {
            id: uuidv7(),
            exerciseId: exercise.id,
            equipmentId,
            sets: 3,
            repMin: exercise.tracking === 'time' ? null : 8,
            repMax: exercise.tracking === 'time' ? null : 12,
            restS: null,
            notes: null,
            startWeightKg: null,
            startUnit: null,
            name: exercise.name,
            tracking: exercise.tracking,
            equipmentName: machine ? `${machine.brandName} ${machine.name}` : null,
          },
        ],
      }));
    } else {
      const w = await getActiveWorkout();
      if (w) setFocus(await addExercise(w.id, exercise.id, equipmentId));
    }
    router.back();
  };

  const choose = async (exercise: Exercise) => {
    const machines = await machineOptions(exercise.id);
    if (machines.length) setPicking({ exercise, machines });
    else add(exercise, null);
  };

  if (picking) {
    return (
      <Screen>
        <View className="flex-row items-center gap-3 px-gutter pb-3 pt-5">
          <View className="flex-1">
            <T variant="title" accessibilityRole="header">
              ¿En qué máquina?
            </T>
            <T tone="muted">{picking.exercise.name}</T>
          </View>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setPicking(null)}>
            <T variant="label" tone="muted">
              Volver
            </T>
          </Pressable>
        </View>
        <FlatList
          data={picking.machines}
          keyExtractor={(m) => m.id}
          contentContainerClassName="px-gutter pb-16"
          ItemSeparatorComponent={Divider}
          ListHeaderComponent={
            <>
              <Pressable accessibilityRole="button" onPress={() => add(picking.exercise, null)} className="gap-0.5 py-3.5 active:opacity-60">
                <T variant="subhead">Sin especificar</T>
                <T tone="muted">Se registra sin máquina concreta</T>
              </Pressable>
              <Divider />
            </>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => add(picking.exercise, item.id)}
              className="gap-0.5 py-3.5 active:opacity-60"
            >
              <T variant="subhead">
                {item.brandName} {item.name}
              </T>
              {item.lineName && <T tone="muted">{item.lineName}</T>}
            </Pressable>
          )}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <View className="flex-row items-center gap-3 px-gutter pb-3 pt-5">
        <T variant="title" accessibilityRole="header" className="flex-1">
          Añadir ejercicio
        </T>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.back()}>
          <T variant="label" tone="muted">
            Cerrar
          </T>
        </Pressable>
      </View>
      <View className="gap-3 pb-2">
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Busca por nombre, músculo o máquina"
          placeholderTextColor={c.muted}
          autoFocus
          accessibilityLabel="Buscar ejercicio"
          className="mx-gutter h-12 rounded-full border border-line bg-raised px-5 font-grotesk text-body text-text focus:border-accent"
          style={{ outlineStyle: 'none' } as object}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-gutter">
          <Chip label="Todo" selected={!group} onPress={() => setGroup(null)} />
          {MUSCLE_GROUPS.map((g) => (
            <Chip key={g.label} label={g.label} selected={group === g.label} onPress={() => setGroup(group === g.label ? null : g.label)} />
          ))}
        </ScrollView>
        {gym && settings && (
          <View className="flex-row items-center gap-3 px-gutter">
            <View className="flex-1">
              <T variant="label">Solo lo que hay en {gym.name}</T>
              <T variant="caption" tone="muted">
                {gym.equipmentIds.size === 1 ? '1 máquina marcada' : `${gym.equipmentIds.size} máquinas marcadas`}, más pesos libres
              </T>
            </View>
            <Toggle
              value={settings.gymMode}
              onValueChange={(v) => setSetting('gymMode', v)}
              accessibilityLabel={`Mostrar solo lo que hay en ${gym.name}`}
            />
          </View>
        )}
      </View>
      <FlatList
        data={results}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-gutter pb-16"
        ItemSeparatorComponent={Divider}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => choose(item)}
            className="gap-0.5 py-3.5 active:opacity-60"
          >
            <T variant="subhead">{item.name}</T>
            <T tone="muted" numberOfLines={1}>
              {item.primaryMuscles.map(muscleLabel).join(', ')}
            </T>
          </Pressable>
        )}
        ListEmptyComponent={
          <T tone="muted" className="pt-5">
            {settings?.gymMode
              ? 'Nada coincide con lo que hay en tu gimnasio. Prueba otra palabra o desactiva el filtro.'
              : `Ningún ejercicio coincide con «${query}».`}
          </T>
        }
      />
    </Screen>
  );
}

