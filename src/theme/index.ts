import { vars } from 'nativewind';
import { useColorScheme } from 'react-native';

import { useThemePreference } from '@/store/theme';

import palette from './palette.json';

// Paleta base de Nothing. El rojo solo marca lo que está pasando ahora.
// La misma paleta alimenta las clases de Tailwind (tailwind.config.js) vía variables CSS.
export type Colors = { [K in keyof typeof palette.dark as K extends 'on-text' ? 'onText' : K]: string };

const toColors = (p: typeof palette.dark): Colors => ({
  bg: p.bg,
  raised: p.raised,
  line: p.line,
  text: p.text,
  muted: p.muted,
  accent: p.accent,
  onText: p['on-text'],
});

const schemes = { dark: toColors(palette.dark), light: toColors(palette.light) };

// Tema activo: el que eligió el usuario en Ajustes o, con «Sistema», el del teléfono.
// Sin preferencia del sistema (algunos navegadores), se usa oscuro.
export function useScheme(): 'light' | 'dark' {
  const preference = useThemePreference((s) => s.preference);
  const system = useColorScheme();
  if (preference !== 'system') return preference;
  return system === 'light' ? 'light' : 'dark';
}

// Para las props que no aceptan clases (placeholderTextColor, Switch, StatusBar, opciones del Stack).
export function useColors(): Colors {
  return schemes[useScheme()];
}

const triplet = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

const themeVars = Object.fromEntries(
  (['dark', 'light'] as const).map((scheme) => [
    scheme,
    vars(Object.fromEntries(Object.entries(palette[scheme]).map(([name, hex]) => [`--color-${name}`, triplet(hex)]))),
  ]),
) as Record<'dark' | 'light', ReturnType<typeof vars>>;

// Estilo para la vista raíz: define las variables de color del tema activo para toda la app.
export function useThemeVars() {
  return themeVars[useScheme()];
}

// La tarjeta para compartir siempre es oscura (negro Nothing), sin importar el tema de la app.
export const darkColors = schemes.dark;
export const darkThemeVars = themeVars.dark;
