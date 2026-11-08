import { Appearance, Platform } from 'react-native';
import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';

// Preferencia de tema en memoria. Se guarda en SQLite (settings.theme) y se carga al arrancar.
type ThemeState = {
  preference: ThemePreference;
  apply: (preference: ThemePreference) => void;
};

export const useThemePreference = create<ThemeState>()((set) => ({
  preference: 'system',
  apply: (preference) => {
    // En Android e iOS esto también cambia lo nativo (alertas, teclado). En web no existe:
    // allí el tema lo resuelve solo useScheme().
    if (Platform.OS !== 'web') Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
    set({ preference });
  },
}));
