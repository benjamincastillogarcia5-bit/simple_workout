import * as Haptics from 'expo-haptics';
import { cssInterop } from 'nativewind';
import { ReactNode, useEffect, useState } from 'react';
import { Platform, Pressable, PressableProps, StyleSheet, Text, TextProps, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// SafeAreaView es de una librería externa: hay que decirle a NativeWind que convierta className en style.
cssInterop(SafeAreaView, { className: 'style' });

// Escala tipográfica: Space Grotesk para el texto, Doto (matriz de puntos) solo para números grandes.
const VARIANTS = {
  caption: 'font-grotesk text-caption',
  body: 'font-grotesk text-body',
  label: 'font-grotesk-medium text-label',
  subhead: 'font-grotesk-medium text-subhead',
  title: 'font-grotesk-medium text-title',
  display: 'font-grotesk-medium text-display',
  dotM: 'font-dot text-dot-m',
  dotS: 'font-dot text-dot-s',
  dotL: 'font-dot text-dot-l',
};

const TONES = {
  text: 'text-text',
  muted: 'text-muted',
  accent: 'text-accent',
  onText: 'text-on-text',
};

export type Variant = keyof typeof VARIANTS;
export type Tone = keyof typeof TONES;

// El color va siempre por `tone`, nunca en className, para que no haya dos clases de color en conflicto.
export function T({
  variant = 'body',
  tone = 'text',
  className = '',
  ...rest
}: TextProps & { variant?: Variant; tone?: Tone; className?: string }) {
  return <Text {...rest} className={`${VARIANTS[variant]} ${TONES[tone]} ${className}`} />;
}

// En las pestañas, la barra inferior ya respeta el borde de abajo: `tab` deja solo el de arriba.
export function Screen({ children, tab = false }: { children: ReactNode; tab?: boolean }) {
  return (
    <SafeAreaView edges={tab ? ['top'] : ['top', 'bottom']} className="flex-1 bg-bg">
      {children}
    </SafeAreaView>
  );
}

export function tap() {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

// Para lo que queda guardado (una serie hecha): se nota distinto de un toque normal.
export function success() {
  if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

type ButtonKind = 'primary' | 'accent' | 'outline' | 'quiet';

const BUTTON_KINDS: Record<ButtonKind, { box: string; label: string }> = {
  primary: { box: 'bg-text border-text focus:border-accent', label: 'text-on-text' },
  accent: { box: 'bg-accent border-accent focus:border-text', label: 'text-white' },
  outline: { box: 'border-line focus:border-accent', label: 'text-text' },
  quiet: { box: 'border-transparent focus:border-accent', label: 'text-muted' },
};

export function Button({
  label,
  kind = 'primary',
  size = 'l',
  className = '',
  onPress,
  disabled,
  ...rest
}: PressableProps & {
  label: string;
  kind?: ButtonKind;
  size?: 'm' | 'l';
  className?: string;
}) {
  const k = BUTTON_KINDS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled: !!disabled }}
      onPress={(e) => {
        tap();
        onPress?.(e);
      }}
      className={`items-center justify-center rounded-full border active:opacity-70 ${size === 'm' ? 'h-11 px-4' : 'h-14 px-5'} ${k.box} ${disabled ? 'opacity-30' : ''} ${className}`}
      {...rest}
    >
      <Text className={`font-grotesk-medium text-label ${k.label}`}>{label}</Text>
    </Pressable>
  );
}

export function RoundButton({
  label,
  onPress,
  accessibilityLabel,
  size = 'l',
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel: string;
  size?: 'm' | 'l';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        tap();
        onPress();
      }}
      hitSlop={size === 'm' ? 8 : 6}
      className={`items-center justify-center rounded-full border border-line active:bg-line focus:border-accent ${size === 'm' ? 'h-11 w-11' : 'h-12 w-12'}`}
    >
      <T variant="subhead" className="text-[22px] leading-6">
        {label}
      </T>
    </Pressable>
  );
}

// Una fila de puntos por ejercicio: lleno = hecha, rojo = la serie actual.
export function SetDots({ sets, current }: { sets: { done: boolean }[]; current?: number }) {
  return (
    <View className="flex-row flex-wrap gap-1.5" accessibilityLabel={`${sets.filter((s) => s.done).length} de ${sets.length} series`}>
      {sets.map((s, i) => (
        <View
          key={i}
          className={`h-2.5 w-2.5 rounded-full border-[1.5px] ${
            i === current ? 'border-accent bg-accent' : s.done ? 'border-text bg-text' : 'border-muted'
          }`}
        />
      ))}
    </View>
  );
}

export function Divider() {
  return <View className="bg-line" style={{ height: StyleSheet.hairlineWidth }} />;
}

export function useNow(active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
