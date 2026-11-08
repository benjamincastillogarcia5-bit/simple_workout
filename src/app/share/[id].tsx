import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { PixelRatio, Platform, ScrollView, useWindowDimensions, View, type ViewInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { Chip } from '@/components/Chip';
import { ShareCard, type PhotoFrame, type SharePhoto } from '@/components/ShareCard';
import { Button, Screen, T } from '@/components/ui';
import { useQuery } from '@/db/events';
import { getWorkoutSummary } from '@/db/repo/workouts';

// Ancho final de la imagen; el alto sale del formato (1080 × 1350 en 4:5, 1080 × 1920 en 9:16).
const OUTPUT_WIDTH = 1080;

// Por los cambios de permisos de Android, Expo Go no tiene acceso a la galería (solo una build de
// desarrollo o la app instalada). Ahí «Guardar en galería» abre el menú de compartir.
const galleryUnavailable = Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

type Format = 'original' | '4:5' | '1:1' | '9:16';

const FORMATS: { value: Format; label: string; aspect: number }[] = [
  { value: 'original', label: 'Original', aspect: 0 },
  { value: '4:5', label: '4:5', aspect: 4 / 5 },
  { value: '1:1', label: '1:1', aspect: 1 },
  { value: '9:16', label: '9:16 historia', aspect: 9 / 16 },
];

const FRAMES: { value: PhotoFrame; label: string }[] = [
  { value: 'panel', label: 'Panel' },
  { value: 'compact', label: 'Compacto' },
  { value: 'minimal', label: 'Mínimo' },
];

export default function ShareWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const summary = useQuery(() => getWorkoutSummary(id), [id]);
  const { width: screenWidth } = useWindowDimensions();
  const cardRef = useRef<ViewInstance>(null);
  const [mode, setMode] = useState<'card' | 'photo'>('card');
  const [photo, setPhoto] = useState<SharePhoto | null>(null);
  const [format, setFormat] = useState<Format>('4:5');
  const [frame, setFrame] = useState<PhotoFrame>('panel');
  const [busy, setBusy] = useState<'share' | 'save' | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (summary === undefined) return <Screen>{null}</Screen>;
  if (summary === null) {
    return (
      <Screen>
        <View className="gap-5 p-gutter">
          <T variant="subhead">Este entreno ya no existe.</T>
          <Button label="Volver" kind="outline" onPress={close} />
        </View>
      </Screen>
    );
  }

  const withPhoto = mode === 'photo' && photo;
  // «Original» solo tiene sentido con foto: usa su proporción, sin recortar, dentro de un margen razonable.
  // Sin foto (tarjeta), «Original» se trata como 4:5.
  const shownFormat: Format = format === 'original' && !withPhoto ? '4:5' : format;
  const aspect =
    shownFormat === 'original' && withPhoto
      ? Math.min(1.91, Math.max(9 / 16, photo.width / photo.height))
      : FORMATS.find((f) => f.value === shownFormat)!.aspect;
  const cardWidth = Math.min(screenWidth - 40, 420);

  const pick = async (source: 'camera' | 'library') => {
    setMessage(null);
    // Sin recorte forzado: la foto entra completa y el formato se elige después.
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: false, quality: 0.9 };
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setMessage({ text: 'Sin permiso para usar la cámara. Puedes elegir una foto de tu galería.', error: true });
        return;
      }
    }
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const asset = result.canceled ? null : result.assets[0];
    if (asset) {
      setPhoto({ uri: asset.uri, width: asset.width || 4, height: asset.height || 5 });
      setFormat('original');
    }
  };

  const capture = () => {
    // En Android e iOS captureRef mide en puntos: se divide entre la densidad para que la imagen salga
    // a 1080 px reales. En web solo estiraría la captura (se vería borrosa), así que va a su tamaño natural.
    const width = OUTPUT_WIDTH / PixelRatio.get();
    return captureRef(cardRef, {
      format: 'png',
      quality: 1,
      ...(Platform.OS === 'web' ? {} : { width, height: width / aspect }),
      result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile',
    });
  };

  const openShareSheet = async (uri: string) => {
    if (!(await Sharing.isAvailableAsync())) {
      setMessage({ text: 'Este dispositivo no permite compartir imágenes.', error: true });
      return false;
    }
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Compartir entreno' });
    return true;
  };

  // Si no se puede guardar directo, se abre el menú de compartir, que tiene «Guardar imagen» o la app de fotos.
  const saveViaShareSheet = async (uri: string, reason: string) => {
    if (await openShareSheet(uri)) setMessage({ text: `${reason} En el menú, elige «Guardar imagen» o tu app de fotos.`, error: false });
  };

  const saveToGallery = async (uri: string) => {
    if (galleryUnavailable) {
      await saveViaShareSheet(uri, 'Expo Go no puede guardar directo en la galería; en la app instalada se guarda con un toque.');
      return;
    }
    try {
      // Solo permiso para añadir fotos, no para leer tu galería.
      const permission = await requestPermissionsAsync(true, ['photo']);
      if (!permission.granted) {
        setMessage({ text: 'Sin permiso para guardar en tu galería. Puedes activarlo en los ajustes del teléfono.', error: true });
        return;
      }
      await Asset.create(uri);
      setMessage({ text: 'Guardada en tu galería.', error: false });
    } catch (e) {
      console.warn(e);
      await saveViaShareSheet(uri, 'No se pudo guardar directo en la galería.');
    }
  };

  const run = async (action: 'share' | 'save') => {
    setMessage(null);
    setBusy(action);
    try {
      const uri = await capture();
      if (Platform.OS === 'web') {
        // En web no se pueden compartir ni guardar archivos locales: se descarga la imagen.
        const link = document.createElement('a');
        link.href = uri;
        link.download = `simple-workout-${summary.workout.id.slice(0, 8)}.png`;
        link.click();
      } else if (action === 'save') {
        await saveToGallery(uri);
      } else {
        await openShareSheet(uri);
      }
    } catch (e) {
      console.error(e);
      setMessage({ text: 'No se pudo crear la imagen. Inténtalo otra vez.', error: true });
    } finally {
      setBusy(null);
    }
  };

  const blocked = busy !== null || (mode === 'photo' && !photo);

  return (
    <Screen>
      <View className="flex-row items-center gap-3 px-gutter py-2">
        <T variant="label" tone="muted" className="flex-1">
          Entreno guardado
        </T>
        <Button label="Listo" kind="outline" size="m" onPress={close} />
      </View>
      <ScrollView contentContainerClassName="items-center gap-5 px-gutter pb-16 pt-2">
        <View className="flex-row gap-2 self-stretch" accessibilityRole="radiogroup">
          <Chip label="Tarjeta" selected={mode === 'card'} onPress={() => setMode('card')} />
          <Chip label="Con foto" selected={mode === 'photo'} onPress={() => setMode('photo')} />
        </View>

        {mode === 'photo' && (
          <View className="flex-row gap-2 self-stretch">
            {Platform.OS !== 'web' && (
              <Button label="Tomar foto" kind="outline" size="m" className="flex-1" onPress={() => pick('camera')} />
            )}
            <Button
              label={photo ? 'Cambiar foto' : 'Elegir de la galería'}
              kind="outline"
              size="m"
              className="flex-1"
              onPress={() => pick('library')}
            />
          </View>
        )}

        {/* El borde es solo de la vista previa (para ver el límite de la tarjeta en tema oscuro); no sale en la imagen. */}
        <View className="overflow-hidden rounded-[28px] border border-line">
          <ShareCard
            ref={cardRef}
            summary={summary}
            photo={withPhoto ? photo : null}
            frame={frame}
            aspect={aspect}
            width={cardWidth}
          />
        </View>

        {mode === 'photo' && !photo && (
          <T tone="muted" className="self-stretch">
            Elige o toma una foto y el resumen de tu entreno se pondrá encima, como un marco. La foto no se recorta.
          </T>
        )}

        <View className="gap-2 self-stretch">
          <T variant="label">Formato</T>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
            {FORMATS.filter((f) => f.value !== 'original' || withPhoto).map((f) => (
              <Chip key={f.value} label={f.label} selected={shownFormat === f.value} onPress={() => setFormat(f.value)} />
            ))}
          </View>
        </View>

        {withPhoto && (
          <View className="gap-2 self-stretch">
            <T variant="label">Marco</T>
            <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
              {FRAMES.map((f) => (
                <Chip key={f.value} label={f.label} selected={frame === f.value} onPress={() => setFrame(f.value)} />
              ))}
            </View>
          </View>
        )}

        {message && (
          <T tone={message.error ? 'accent' : 'muted'} className="self-stretch" accessibilityLiveRegion="polite">
            {message.text}
          </T>
        )}

        <View className="gap-2 self-stretch">
          {Platform.OS === 'web' ? (
            <Button label={busy ? 'Creando imagen…' : 'Descargar imagen'} disabled={blocked} onPress={() => run('share')} />
          ) : (
            <>
              <Button label={busy === 'share' ? 'Creando imagen…' : 'Compartir'} disabled={blocked} onPress={() => run('share')} />
              <Button
                label={busy === 'save' ? 'Guardando…' : 'Guardar en galería'}
                kind="outline"
                disabled={blocked}
                onPress={() => run('save')}
              />
            </>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
