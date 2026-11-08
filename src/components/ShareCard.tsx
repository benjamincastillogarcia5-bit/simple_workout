import type { Ref } from 'react';
import { Image, Text, View, type TextStyle, type ViewInstance } from 'react-native';

import { BODY_FOCUS_LABEL } from '@/catalog/muscles';
import { ActionFigure } from '@/components/ActionFigure';
import type { WorkoutSummary } from '@/db/repo/workouts';
import { darkColors, darkThemeVars } from '@/theme';
import { volumeParts } from '@/units';

// Cómo va el resumen sobre la foto: panel completo, una píldora pequeña o solo los números.
export type PhotoFrame = 'panel' | 'compact' | 'minimal';

export type SharePhoto = { uri: string; width: number; height: number };

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const shortDate = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

// «52» «min» o «1:05» «h».
function durationParts(ms: number) {
  const m = Math.max(1, Math.round(ms / 60000));
  return m < 60 ? { value: String(m), unit: 'min' } : { value: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, unit: 'h' };
}

function stats(s: WorkoutSummary) {
  return [
    { ...durationParts(s.durationMs), key: 'tiempo' },
    { value: String(s.sets), unit: s.sets === 1 ? 'serie' : 'series', key: 'series' },
    // Un entreno sin peso (solo peso corporal) muestra los ejercicios en vez de «0 kg».
    s.volumeKg > 0
      ? { ...volumeParts(s.volumeKg, s.unit), key: 'volumen' }
      : { value: String(s.workout.exercises.length), unit: 'ejercicios', key: 'ejercicios' },
  ];
}

// Sombra suave para que el texto se lea sobre cualquier foto (marco «Mínimo»).
const SHADOW: TextStyle = { textShadowColor: 'rgba(0,0,0,0.75)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 };

function Stats({ summary, size, shadow }: { summary: WorkoutSummary; size: 'l' | 'm'; shadow?: boolean }) {
  return (
    <View className="flex-row gap-4">
      {stats(summary).map((s) => (
        <View key={s.key} className={size === 'l' ? 'flex-1' : ''}>
          <Text
            className={`font-dot text-text ${size === 'l' ? 'text-[34px] leading-[38px]' : 'text-[24px] leading-[28px]'}`}
            style={shadow ? SHADOW : undefined}
          >
            {s.value}
          </Text>
          <Text className={`font-grotesk text-caption ${shadow ? 'text-text' : 'text-muted'}`} style={shadow ? SHADOW : undefined}>
            {s.unit}
          </Text>
        </View>
      ))}
    </View>
  );
}

// La tarjeta que se comparte, siempre en tema oscuro. `aspect` es ancho / alto (4:5 = 0.8).
// Sin foto: la figura de la zona trabajada en grande. Con foto: la foto de fondo y el resumen con el marco elegido.
export function ShareCard({
  ref,
  summary,
  photo,
  frame,
  aspect,
  width,
}: {
  ref?: Ref<ViewInstance>;
  summary: WorkoutSummary;
  photo: SharePhoto | null;
  frame: PhotoFrame;
  aspect: number;
  width: number;
}) {
  const height = width / aspect;
  const main = summary.focus[0] ?? 'pecho';
  const focusText = summary.focus.map((f) => BODY_FOCUS_LABEL[f]).join(', ') || 'Entreno';
  const figure = (size: number) => (
    <ActionFigure focus={main} size={size} ink={darkColors.text} muted={darkColors.muted} accent={darkColors.accent} />
  );
  const statLine = stats(summary)
    .map((s) => `${s.value} ${s.unit}`)
    .join(', ');

  if (photo) {
    return (
      <View ref={ref} collapsable={false} style={[darkThemeVars, { width, height }]} className="overflow-hidden bg-bg">
        <Image source={{ uri: photo.uri }} resizeMode="cover" className="absolute inset-0" style={{ width, height }} />

        {frame === 'panel' && (
          <View className="flex-1 justify-between p-3">
            <View className="self-start rounded-full bg-bg/80 px-3 py-1">
              <Text className="font-dot text-[18px] leading-[22px] text-text">simple</Text>
            </View>
            <View className="flex-row items-center gap-2 rounded-[28px] bg-bg/85 p-3">
              {/* En fotos horizontales hay poco alto: la figura se ajusta al lado más corto. */}
              {figure(Math.min(width * 0.26, height * 0.22))}
              <View className="flex-1 gap-2">
                <View>
                  <Text className="font-dot text-[22px] leading-[26px] text-text" numberOfLines={1}>
                    {summary.workout.name}
                  </Text>
                  <Text className="font-grotesk text-caption text-muted" numberOfLines={1}>
                    {focusText}, {shortDate(summary.workout.startedAt)}
                  </Text>
                </View>
                <Stats summary={summary} size="m" />
              </View>
            </View>
          </View>
        )}

        {frame === 'compact' && (
          <View className="flex-1 justify-end p-3">
            <View className="flex-row items-center gap-2 self-start rounded-full bg-bg/80 py-1.5 pl-1.5 pr-4">
              {figure(40)}
              <View>
                <Text className="font-dot text-[16px] leading-[20px] text-text" numberOfLines={1}>
                  {summary.workout.name}
                </Text>
                <Text className="font-grotesk text-caption text-muted" numberOfLines={1}>
                  {statLine}
                </Text>
              </View>
            </View>
          </View>
        )}

        {frame === 'minimal' && (
          <View className="flex-1 justify-between p-5">
            <Text className="font-dot text-[18px] leading-[22px] text-text" style={SHADOW}>
              simple
            </Text>
            <View className="gap-2">
              <Text className="font-dot text-[22px] leading-[26px] text-text" style={SHADOW} numberOfLines={1}>
                {summary.workout.name}
              </Text>
              <Stats summary={summary} size="m" shadow />
            </View>
          </View>
        )}
      </View>
    );
  }

  return (
    <View ref={ref} collapsable={false} style={[darkThemeVars, { width, height }]} className="justify-between bg-bg p-6">
      <View className="flex-row items-baseline justify-between">
        <Text className="font-dot text-[22px] leading-[26px] text-text">simple</Text>
        <Text className="font-grotesk text-caption text-muted">{shortDate(summary.workout.startedAt)}</Text>
      </View>
      {/* La figura se ajusta al formato: en 1:1 hay menos alto, en 9:16 más. */}
      <View className="items-center">{figure(Math.min(width * 0.62, height * 0.42))}</View>
      <View className="gap-4">
        <View className="gap-1">
          <Text className="font-dot text-dot-m text-text" numberOfLines={2}>
            {summary.workout.name}
          </Text>
          <View className="flex-row items-center gap-2">
            <View className="h-2 w-2 rounded-full bg-accent" />
            <Text className="font-grotesk-medium text-label text-text">{focusText}</Text>
          </View>
        </View>
        <Stats summary={summary} size="l" />
      </View>
    </View>
  );
}
