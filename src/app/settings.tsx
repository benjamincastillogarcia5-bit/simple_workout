import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Toggle } from '@/components/Toggle';
import { Button, Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { isFtsAvailable, listBrands, listChains } from '@/db/repo/catalog';
import { createGym, listGyms } from '@/db/repo/gyms';
import { getSettings, setSetting } from '@/db/repo/settings';
import type { WeightUnit } from '@/db/schema';
import { useThemePreference, type ThemePreference } from '@/store/theme';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

const UNIT_OPTIONS: { value: WeightUnit; label: string }[] = [
  { value: 'kg', label: 'Kilos (kg)' },
  { value: 'lb', label: 'Libras (lb)' },
];

export default function SettingsScreen() {
  const theme = useThemePreference((s) => s.preference);
  const settings = useQuery(getSettings, []);
  const gyms = useQuery(listGyms, []) ?? [];
  const brands = useQuery(listBrands, []) ?? [];
  const chains = useQuery(listChains, []) ?? [];

  if (!settings) return <Screen>{null}</Screen>;

  const hidden = new Set(settings.hiddenBrandIds);
  const chainName = (id: string | null) => chains.find((ch) => ch.id === id)?.name;
  const parentName = (id: string | null) => brands.find((b) => b.id === id)?.name;

  const toggleBrand = (id: string, visible: boolean) =>
    setSetting('hiddenBrandIds', visible ? settings.hiddenBrandIds.filter((b) => b !== id) : [...settings.hiddenBrandIds, id]);

  // Se aplica al instante y se guarda para la próxima vez que abras la app.
  const chooseTheme = (value: ThemePreference) => {
    useThemePreference.getState().apply(value);
    setSetting('theme', value);
  };

  const addGym = async () => {
    const id = await createGym('Mi gimnasio', null);
    router.push(`/gym/${id}`);
  };

  return (
    <Screen>
      <ScrollView contentContainerClassName="gap-8 p-gutter pb-16 pt-4">
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.back()}>
          <T variant="label" tone="muted">
            Inicio
          </T>
        </Pressable>
        <T variant="display" accessibilityRole="header">
          Ajustes
        </T>

        <View className="gap-3">
          <T variant="title">Tema</T>
          <View className="flex-row gap-2" accessibilityRole="radiogroup">
            {THEME_OPTIONS.map((o) => (
              <Chip key={o.value} label={o.label} selected={theme === o.value} onPress={() => chooseTheme(o.value)} />
            ))}
          </View>
          <T tone="muted">
            {theme === 'system' ? 'Sigue el tema claro u oscuro de tu teléfono.' : 'Se usa siempre, aunque tu teléfono cambie de tema.'}
          </T>
        </View>

        <View className="gap-3">
          <T variant="title">Unidades</T>
          <View className="flex-row gap-2" accessibilityRole="radiogroup">
            {UNIT_OPTIONS.map((o) => (
              <Chip key={o.value} label={o.label} selected={settings.unit === o.value} onPress={() => setSetting('unit', o.value)} />
            ))}
          </View>
          <T tone="muted">
            Para los ejercicios que aún no has hecho y los totales. Durante el entreno puedes cambiar la unidad de cada ejercicio y se
            recuerda para la próxima vez.
          </T>
        </View>

        <View className="gap-2">
          <T variant="title">Mi gimnasio</T>
          <T tone="muted">Marca las máquinas que hay en tu gimnasio y el buscador podrá mostrar solo esas.</T>
          <View>
            {gyms.map((g, i) => (
              <View key={g.id}>
                {i > 0 && <Divider />}
                <Pressable accessibilityRole="link" onPress={() => router.push(`/gym/${g.id}`)} className="flex-row items-center gap-3 py-3.5">
                  <View className="flex-1">
                    <T variant="subhead">{g.name}</T>
                    <T tone="muted">
                      {[chainName(g.chainId), g.id === settings.defaultGymId ? 'Predeterminado' : null].filter(Boolean).join(', ') ||
                        'Sin cadena'}
                    </T>
                  </View>
                  <T variant="label" tone="muted">
                    Editar
                  </T>
                </Pressable>
              </View>
            ))}
          </View>
          <Button label="Añadir gimnasio" kind="outline" onPress={addGym} />
        </View>

        <View className="gap-2">
          <T variant="title">Marcas</T>
          <T tone="muted">Las máquinas de las marcas que ocultes no aparecerán al buscar ni al elegir máquina.</T>
          <View>
            {brands.map((b, i) => {
              // Ocultar la marca madre oculta también sus marcas (Life Fitness → Hammer Strength, Cybex).
              const parentHidden = !!b.parentBrandId && hidden.has(b.parentBrandId);
              return (
                <View key={b.id}>
                  {i > 0 && <Divider />}
                  <View className="flex-row items-center gap-3 py-3.5">
                    <View className="flex-1">
                      <T variant="subhead" tone={parentHidden ? 'muted' : 'text'}>
                        {b.name}
                      </T>
                      {b.parentBrandId && (
                        <T tone="muted">
                          {parentHidden ? `Oculta junto con ${parentName(b.parentBrandId)}` : `De ${parentName(b.parentBrandId)}`}
                        </T>
                      )}
                    </View>
                    <Toggle
                      value={!parentHidden && !hidden.has(b.id)}
                      disabled={parentHidden}
                      onValueChange={(v) => toggleBrand(b.id, v)}
                      accessibilityLabel={`Mostrar máquinas de ${b.name}`}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <T variant="caption" tone="muted">
          Búsqueda {isFtsAvailable() ? 'con índice FTS5' : 'básica (este dispositivo no tiene FTS5)'}. Tus datos solo se guardan en este
          dispositivo.
        </T>
      </ScrollView>
    </Screen>
  );
}

