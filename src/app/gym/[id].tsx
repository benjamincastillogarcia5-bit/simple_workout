import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, SectionList, TextInput, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { confirm } from '@/components/confirm';
import { Button, Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { brandedMachines, listChains } from '@/db/repo/catalog';
import { deleteGym, getGym, setGymEquipment, updateGym } from '@/db/repo/gyms';
import { getSettings, setSetting } from '@/db/repo/settings';

export default function GymEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const gym = useQuery(() => getGym(id), [id]);
  const machines = useQuery(brandedMachines, []) ?? [];
  const chains = useQuery(listChains, []) ?? [];
  const settings = useQuery(getSettings, []);
  const [name, setName] = useState('');
  // Cuando llega (o cambia) el nombre guardado, el campo se actualiza en el mismo render.
  const [loadedName, setLoadedName] = useState<string | null>(null);
  if (gym && gym.name !== loadedName) {
    setLoadedName(gym.name);
    setName(gym.name);
  }

  if (gym === undefined) return <Screen>{null}</Screen>;
  if (gym === null) {
    return (
      <Screen>
        <View className="p-gutter pb-16 pt-4">
          <T variant="subhead">Este gimnasio ya no existe.</T>
          <Button label="Volver" kind="outline" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const chain = chains.find((ch) => ch.id === gym.chainId);
  // Las marcas de la cadena van primero: es lo más probable que haya.
  const chainBrands = new Set(chain?.brandIds ?? []);
  const byBrand = new Map<string, typeof machines>();
  for (const m of machines) byBrand.set(m.brandName, [...(byBrand.get(m.brandName) ?? []), m]);
  const sections = [...byBrand]
    .map(([title, data]) => ({
      title,
      likely: data.some((m) => chainBrands.has(m.brandId!)),
      data: data.sort((a, b) => (a.lineName ?? '').localeCompare(b.lineName ?? '') || a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => Number(b.likely) - Number(a.likely) || a.title.localeCompare(b.title));

  const isDefault = settings?.defaultGymId === gym.id;

  const header = (
    <View className="gap-5 pb-5">
      <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.back()}>
        <T variant="label" tone="muted">
          Ajustes
        </T>
      </Pressable>
      <TextInput
        value={name}
        onChangeText={setName}
        onBlur={() => {
          const trimmed = name.trim();
          if (trimmed && trimmed !== gym.name) updateGym(gym.id, { name: trimmed });
          else setName(gym.name);
        }}
        accessibilityLabel="Nombre del gimnasio"
        className="border-b border-line py-1 font-grotesk-medium text-display text-text focus:border-accent"
        style={{ outlineStyle: 'none' } as object}
      />
      <View className="gap-2">
        <T variant="label">Cadena</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          <Chip label="Ninguna" selected={!gym.chainId} onPress={() => updateGym(gym.id, { chainId: null })} />
          {chains.map((ch) => (
            <Chip key={ch.id} label={ch.name} selected={gym.chainId === ch.id} onPress={() => updateGym(gym.id, { chainId: ch.id })} />
          ))}
        </ScrollView>
        {chain?.note && <T variant="caption" tone="muted">{chain.note}</T>}
      </View>
      {!isDefault && (
        <Button label="Usar como gimnasio predeterminado" kind="outline" onPress={() => setSetting('defaultGymId', gym.id)} />
      )}
      <T tone="muted">
        Toca las máquinas que hay en tu gimnasio. {gym.equipmentIds.size === 1 ? '1 marcada' : `${gym.equipmentIds.size} marcadas`}. Los pesos libres, poleas y bancos se dan por
        hechos.
      </T>
    </View>
  );

  return (
    <Screen>
      <SectionList
        sections={sections}
        keyExtractor={(m) => m.id}
        contentContainerClassName="p-gutter pb-16 pt-4"
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={header}
        ItemSeparatorComponent={Divider}
        renderSectionHeader={({ section }) => {
          const marked = section.data.filter((m) => gym.equipmentIds.has(m.id)).length;
          const all = marked === section.data.length;
          return (
            <View className="flex-row items-center pb-2 pt-8">
              <View className="flex-1">
                <T variant="title">{section.title}</T>
                <T tone="muted">
                  {marked} de {section.data.length}
                  {section.likely ? `, habitual en ${chain?.name}` : ''}
                </T>
              </View>
              <Button
                label={all ? 'Quitar todas' : 'Marcar todas'}
                kind="quiet"
                size="m"
                onPress={async () => {
                  for (const m of section.data) await setGymEquipment(gym.id, m.id, !all);
                }}
              />
            </View>
          );
        }}
        renderItem={({ item }) => {
          const present = gym.equipmentIds.has(item.id);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: present }}
              onPress={() => setGymEquipment(gym.id, item.id, !present)}
              className="flex-row items-center gap-3 py-3 active:opacity-60"
            >
              <View
                className={`h-3.5 w-3.5 rounded-full border-[1.5px] ${present ? 'border-text bg-text' : 'border-muted'}`}
              />
              <View className="flex-1">
                <T variant="label" tone={present ? 'text' : 'muted'}>
                  {item.name}
                </T>
                {item.lineName && (
                  <T variant="caption" tone="muted">
                    {item.lineName}
                  </T>
                )}
              </View>
            </Pressable>
          );
        }}
        ListFooterComponent={
          <Button
            label="Borrar gimnasio"
            kind="quiet"
            className="mt-8"
            onPress={() =>
              confirm('Borrar gimnasio', `${gym.name} y su lista de máquinas se borrarán.`, 'Borrar', async () => {
                await deleteGym(gym.id);
                router.back();
              }, true)
            }
          />
        }
      />
    </Screen>
  );
}

