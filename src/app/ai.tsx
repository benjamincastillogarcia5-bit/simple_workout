import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, TextInput, View, type TextInputProps } from 'react-native';

import { parseAiResponse, resolveItem, ImportError, type ImportItem, type ImportPlan } from '@/ai/parse';
import { buildAiPrompt, LEVEL_LABEL } from '@/ai/prompt';
import { Chip } from '@/components/Chip';
import { confirm } from '@/components/confirm';
import { Stepper } from '@/components/Stepper';
import { Toggle } from '@/components/Toggle';
import { Button, Divider, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { saveImportedPlan } from '@/db/repo/programs';
import { getSettings, setSetting, type AiLevel, type AiProfile } from '@/db/repo/settings';
import { repsLabel } from '@/format';
import { useColors } from '@/theme';

type Mode = 'ask' | 'paste';
type Message = { text: string; error: boolean } | null;

function Field({ className = '', ...props }: TextInputProps & { className?: string }) {
  const c = useColors();
  return (
    <TextInput
      placeholderTextColor={c.muted}
      className={`rounded-2xl border border-line px-4 py-3 font-grotesk text-body text-text focus:border-text ${className}`}
      style={{ outlineStyle: 'none' } as object}
      {...props}
    />
  );
}

function itemSummary(i: ImportItem) {
  const reps = i.tracking === 'time' ? '' : repsLabel(i.repMin, i.repMax);
  return [
    `${i.sets} ${i.sets === 1 ? 'serie' : 'series'}${reps ? ` de ${reps}` : ''}`,
    i.rpe ? `RPE ${i.rpe}` : '',
    i.restS ? `descanso ${i.restS} s` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

export default function UseYourAi() {
  const settings = useQuery(getSettings, []);
  const [mode, setMode] = useState<Mode>('ask');
  const [profile, setProfile] = useState<AiProfile | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const [pasted, setPasted] = useState('');
  const [plan, setPlan] = useState<ImportPlan | null>(null);

  // El formulario parte de lo que guardaste la última vez.
  if (settings && !profile) setProfile(settings.aiProfile);
  if (!profile) return <Screen>{null}</Screen>;

  const edit = (patch: Partial<AiProfile>) => setProfile({ ...profile, ...patch });
  const switchMode = (m: Mode) => {
    setMode(m);
    setMessage(null);
  };

  const prepare = async () => {
    await setSetting('aiProfile', profile);
    return buildAiPrompt(profile);
  };

  const copy = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await prepare();
      const ok = await Clipboard.setStringAsync(text);
      setMessage(
        ok
          ? { text: 'Copiado. Pégalo en la IA que uses y, cuando te responda, vuelve aquí y pega su respuesta.', error: false }
          : { text: 'No se pudo copiar. Prueba con Compartir.', error: true },
      );
    } catch (e) {
      console.error(e);
      setMessage({ text: 'No se pudo preparar el texto. Inténtalo otra vez.', error: true });
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    setMessage(null);
    try {
      await Share.share({ message: await prepare() });
    } catch (e) {
      console.error(e);
      setMessage({ text: 'No se pudo compartir el texto.', error: true });
    }
  };

  const pasteFromClipboard = async () => {
    const text = await Clipboard.getStringAsync();
    if (text) setPasted(text);
    else setMessage({ text: 'El portapapeles está vacío o no diste permiso para leerlo. Mantén pulsado el cuadro y elige Pegar.', error: true });
  };

  const review = async () => {
    setBusy(true);
    setMessage(null);
    try {
      setPlan(await parseAiResponse(pasted));
    } catch (e) {
      if (e instanceof ImportError) setMessage({ text: e.message, error: true });
      else {
        console.error(e);
        setMessage({ text: 'No se pudo leer la respuesta.', error: true });
      }
    } finally {
      setBusy(false);
    }
  };

  // ─── Revisión del plan importado ───

  if (plan) {
    const pending = plan.routines.flatMap((r) => r.items).filter((i) => !i.exerciseId).length;
    const multi = plan.routines.length > 1 || !!plan.name;

    const editRoutine = (key: string, fn: (r: ImportPlan['routines'][number]) => ImportPlan['routines'][number] | null) =>
      setPlan({
        ...plan,
        routines: plan.routines.flatMap((r) => {
          if (r.key !== key) return [r];
          const next = fn(r);
          return next && next.items.length ? [next] : [];
        }),
      });
    const removeItem = (routineKey: string, itemKey: string) =>
      editRoutine(routineKey, (r) => ({ ...r, items: r.items.filter((i) => i.key !== itemKey) }));
    const choose = async (routineKey: string, item: ImportItem, exerciseId: string) => {
      const resolved = await resolveItem(item, exerciseId);
      editRoutine(routineKey, (r) => ({ ...r, items: r.items.map((i) => (i.key === item.key ? resolved : i)) }));
    };

    const save = async () => {
      setBusy(true);
      try {
        const { programId, routineIds } = await saveImportedPlan(plan);
        if (programId) router.replace(`/program/${programId}`);
        else router.replace(`/routine/${routineIds[0]}`);
      } catch (e) {
        console.error(e);
        setMessage({ text: 'No se pudo guardar. Inténtalo otra vez.', error: true });
        setBusy(false);
      }
    };

    const discard = () =>
      confirm('Descartar', 'Se perderá lo que trajiste de tu IA. El texto pegado se queda para que lo revises.', 'Descartar', () => {
        setPlan(null);
        setMessage(null);
      }, true);

    return (
      <Screen>
        <View className="flex-row items-center gap-2 px-gutter py-2">
          <T variant="caption" className="flex-1" accessibilityLiveRegion="polite">
            Sin guardar
          </T>
          <Button label="Descartar" kind="quiet" size="m" onPress={discard} />
          <Button label="Guardar" size="m" disabled={busy || pending > 0} onPress={save} />
        </View>
        <ScrollView contentContainerClassName="gap-6 p-gutter pb-16 pt-3" keyboardShouldPersistTaps="handled">
          <View className="gap-2">
            {multi ? (
              <TextInput
                value={plan.name ?? ''}
                placeholder="Nombre del programa"
                onChangeText={(name) => setPlan({ ...plan, name })}
                accessibilityLabel="Nombre del programa"
                className="border-b border-line py-1 font-grotesk-medium text-title text-text focus:border-accent"
                style={{ outlineStyle: 'none' } as object}
              />
            ) : (
              <T variant="title">Rutina de tu IA</T>
            )}
            <T tone={pending ? 'accent' : 'muted'} accessibilityLiveRegion="polite">
              {pending
                ? `${pending} ${pending === 1 ? 'ejercicio no está' : 'ejercicios no están'} en el catálogo. Elige uno parecido o quítalo para poder guardar.`
                : `${plan.routines.length} ${plan.routines.length === 1 ? 'rutina' : 'rutinas'}. Revisa y pulsa Guardar; después puedes editar cada rutina.`}
            </T>
            {plan.warnings.map((w) => (
              <T key={w} tone="muted" variant="caption">
                {w}
              </T>
            ))}
          </View>

          {plan.routines.map((r) => (
            <View key={r.key} className="gap-1">
              <TextInput
                value={r.name}
                onChangeText={(name) => editRoutine(r.key, (x) => ({ ...x, name }))}
                accessibilityLabel="Nombre de la rutina"
                className="border-b border-line py-1 font-grotesk-medium text-subhead text-text focus:border-accent"
                style={{ outlineStyle: 'none' } as object}
              />
              {r.items.map((i, n) => (
                <View key={i.key}>
                  {n > 0 && <Divider />}
                  <View className="flex-row items-start gap-3 py-3">
                    <View className="flex-1 gap-0.5">
                      {i.exerciseId ? (
                        <T variant="label">{i.name}</T>
                      ) : (
                        <T variant="label" tone="accent">
                          No está en el catálogo: {i.rawName ?? i.rawId}
                        </T>
                      )}
                      <T tone="muted" variant="caption">
                        {itemSummary(i)}
                      </T>
                      {i.notes && (
                        <T tone="muted" variant="caption">
                          {i.notes}
                        </T>
                      )}
                    </View>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${i.name ?? i.rawId}`} hitSlop={8} onPress={() => removeItem(r.key, i.key)}>
                      <T variant="caption" tone="muted">
                        Quitar
                      </T>
                    </Pressable>
                  </View>
                  {!i.exerciseId && (
                    <View className="gap-2 pb-3">
                      {i.suggestions.length ? (
                        <>
                          <T variant="caption" tone="muted">
                            Parecidos:
                          </T>
                          <View className="flex-row flex-wrap gap-2">
                            {i.suggestions.map((s) => (
                              <Chip key={s.id} label={s.name} selected={false} onPress={() => choose(r.key, i, s.id)} />
                            ))}
                          </View>
                        </>
                      ) : (
                        <T variant="caption" tone="muted">
                          No encontré nada parecido. Quítalo y añádelo después desde el editor.
                        </T>
                      )}
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))}

          {message && (
            <T tone={message.error ? 'accent' : 'muted'} accessibilityLiveRegion="polite">
              {message.text}
            </T>
          )}
        </ScrollView>
      </Screen>
    );
  }

  // ─── Pedir y pegar ───

  return (
    <Screen>
      <View className="flex-row items-center gap-3 px-gutter py-2">
        <T variant="label" tone="muted" className="flex-1">
          Usa tu propia IA
        </T>
        <Button label="Cerrar" kind="outline" size="m" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
      <ScrollView contentContainerClassName="gap-6 p-gutter pb-16 pt-3" keyboardShouldPersistTaps="handled">
        <View className="gap-2">
          <T variant="title" accessibilityRole="header">
            {mode === 'ask' ? 'Pide tu rutina' : 'Pega la respuesta'}
          </T>
          <T tone="muted">
            {mode === 'ask'
              ? 'Copiamos un texto con tus datos y el catálogo de ejercicios. Pégalo en ChatGPT, Claude, Gemini o una IA local: no pasa por ningún servidor nuestro.'
              : 'Pega aquí lo que te respondió tu IA. Buscamos el JSON aunque venga con texto alrededor y lo comprobamos contra el catálogo.'}
          </T>
        </View>

        <View className="flex-row gap-2" accessibilityRole="radiogroup">
          <Chip label="1. Pedir" selected={mode === 'ask'} onPress={() => switchMode('ask')} />
          <Chip label="2. Pegar respuesta" selected={mode === 'paste'} onPress={() => switchMode('paste')} />
        </View>

        {mode === 'ask' ? (
          <>
            <View className="gap-2">
              <T variant="label">Objetivo</T>
              <Field
                value={profile.goal}
                onChangeText={(goal) => edit({ goal })}
                placeholder="Ganar fuerza en básicos, ganar músculo, volver a entrenar…"
                multiline
                className="min-h-[72px]"
              />
            </View>
            <View className="gap-3">
              <Stepper label="Días por semana" value={profile.days} min={1} max={7} onChange={(days) => edit({ days })} />
              <Stepper
                label="Minutos por sesión"
                value={profile.minutes}
                display={`${profile.minutes} min`}
                step={15}
                min={15}
                max={180}
                onChange={(minutes) => edit({ minutes })}
              />
            </View>
            <View className="gap-2">
              <T variant="label">Nivel</T>
              <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                {(Object.keys(LEVEL_LABEL) as AiLevel[]).map((l) => (
                  <Chip key={l} label={LEVEL_LABEL[l]} selected={profile.level === l} onPress={() => edit({ level: l })} />
                ))}
              </View>
            </View>
            <View className="gap-2">
              <T variant="label">Lesiones o notas (opcional)</T>
              <Field
                value={profile.notes}
                onChangeText={(notes) => edit({ notes })}
                placeholder="Molestia en el hombro derecho, sin sentadilla con barra…"
                multiline
                className="min-h-[72px]"
              />
            </View>
            <View className="flex-row items-center gap-3">
              <View className="flex-1">
                <T>Incluir mi historial</T>
                <T variant="caption" tone="muted">
                  Series y mejores marcas de las últimas 4 semanas.
                </T>
              </View>
              <Toggle
                value={profile.includeHistory}
                onValueChange={(includeHistory) => edit({ includeHistory })}
                accessibilityLabel="Incluir mi historial"
              />
            </View>
            <T variant="caption" tone="muted">
              El catálogo respeta tus filtros: marcas ocultas y, si está activo, «Mi gimnasio».
            </T>

            {message && (
              <T tone={message.error ? 'accent' : 'muted'} accessibilityLiveRegion="polite">
                {message.text}
              </T>
            )}

            <View className="gap-2">
              <Button label={busy ? 'Preparando…' : 'Copiar para mi IA'} disabled={busy} onPress={copy} />
              {Platform.OS !== 'web' && <Button label="Compartir" kind="outline" disabled={busy} onPress={share} />}
              {message && !message.error && <Button label="Ya tengo la respuesta" kind="quiet" onPress={() => switchMode('paste')} />}
            </View>
          </>
        ) : (
          <>
            <Field
              value={pasted}
              onChangeText={setPasted}
              placeholder="Pega aquí la respuesta completa"
              multiline
              textAlignVertical="top"
              accessibilityLabel="Respuesta de tu IA"
              className="min-h-[200px]"
            />
            {message && (
              <T tone={message.error ? 'accent' : 'muted'} accessibilityLiveRegion="polite">
                {message.text}
              </T>
            )}
            <View className="gap-2">
              <Button label={busy ? 'Leyendo…' : 'Revisar'} disabled={busy || !pasted.trim()} onPress={review} />
              <Button label="Pegar del portapapeles" kind="outline" onPress={pasteFromClipboard} />
              {pasted ? <Button label="Borrar texto" kind="quiet" onPress={() => setPasted('')} /> : null}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
