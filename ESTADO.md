# Estado del proyecto

Última actualización: 8 de noviembre de 2026. Último commit: `0e8829d` («Build local-first workout tracker on Expo Router»), con todo lo que se describe aquí.

Este archivo es el punto de partida para retomar el trabajo: qué está hecho, qué quedó a medias y qué sigue. La estructura del código está en [README.md](README.md), las decisiones en [ARCHITECTURE.md](ARCHITECTURE.md) y la línea visual en [DESIGN.md](DESIGN.md).

## Hecho

- **Fase 1, base local:**
  - SQLite con Drizzle, con 3 migraciones.
  - Catálogo en español: 75 ejercicios y 8 marcas con sus líneas y máquinas.
  - Búsqueda FTS5 con sinónimos.
  - Filtros de marca y «Mi gimnasio».
  - Migración automática de los datos de la v1 (AsyncStorage).
- **Entreno:**
  - Peso y reps lado a lado en matriz de puntos.
  - Descanso con cuenta atrás.
  - Lo de la última vez se rellena solo.
  - Series extra con «Añadir serie».
  - El ejercicio actual se resalta con tarjeta y punto rojo.
  - El nombre de la rutina va en Doto.
- **Rutinas:** crear, editar con borrador (Guardar y Descartar, con confirmación al salir), duplicar y borrar. Los objetivos se aplican al entreno.
- **Ajustes:** tema (Sistema, Claro, Oscuro) y unidades por defecto (kg o lb). Cada ejercicio recuerda su unidad.
- **Compartir al terminar:**
  - Tarjeta con figura de la zona trabajada, o marco sobre foto (Panel, Compacto o Mínimo).
  - Formatos original, 4:5, 1:1 y 9:16.
  - Compartir y guardar en galería.
- **Estilos:** NativeWind 4.2.7 en toda la interfaz.
- **Calidad:** typecheck (`npm run typecheck`), lint (`npx expo lint`) y `npx expo-doctor` limpios.

Todo esto está probado en la versión web. En el teléfono (Expo Go) se probó el entreno y el compartir en modo foto; **falta probar con la app instalada** el guardado en galería.

## A medias: build instalable

Hace falta la app instalada (no Expo Go) para probar «Guardar en galería» y, más adelante, Health Connect.

- **Build local en Windows: bloqueado.** Las rutas de C++ de Reanimated y Worklets pasan del límite de 260 caracteres de Windows (`ninja: error: mkdir ... No such file or directory`). Mover el proyecto a una carpeta corta no basta. Haría falta:
  1. Activar las rutas largas de Windows (registro `LongPathsEnabled`, como administrador).
  2. Instalar CMake 3.31 o superior desde el SDK Manager de Android Studio (con Ninja 1.12 o superior) y compilar con `CMAKE_VERSION`.
  3. Poner el proyecto en una ruta sin espacios, por ejemplo `C:\dev\simple-workout`.

  El JDK ya está: el de Android Studio, en `C:\Program Files\Android\Android Studio\jbr`.
- **EAS (en la nube): elegido como siguiente paso, sin empezar.** Decisiones pendientes:
  - **Identificador de Android.** Ahora es `com.anonymous.simpleworkout` (lo puso `prebuild` en `app.json`). Hay que elegir uno definitivo antes del primer build de EAS, porque la clave de firma queda ligada a él. La propuesta es `com.simpleworkout.app`.
  - **Crear `eas.json`.** Con un perfil `preview` de `distribution: "internal"` y `android.buildType: "apk"`.
  - **Lo que tienes que hacer tú** (necesita tu cuenta de Expo): `npx eas-cli@latest login` y luego `npx eas-cli@latest build -p android --profile preview`.

  EAS respeta `.gitignore`, así que `android/` no se sube y el servidor regenera el proyecto nativo con `prebuild`. Conviene tener todo commiteado antes de cada build.

## Problemas conocidos y limitaciones

- **Expo Go en Android no puede guardar en la galería.** El botón detecta Expo Go y abre el menú de compartir con un aviso.
- **Versión web:**
  - Necesita el proxy (`scripts/web-coi-proxy.mjs`).
  - No tiene FTS5 (usa `LIKE`).
  - Solo una pestaña por origen puede abrir la base de datos.
  - Compartir descarga la imagen.
  - La captura de la tarjeta sale a su tamaño natural, no a 1080 px.
- **El buscador no tolera erratas.** Por ejemplo, «sentadila» no encuentra nada.
- **Catálogo de máquinas sin verificar:** la lista de máquinas de cada línea es un borrador, y IRONSIDE (Canadá) no tiene máquinas.

## Antes de publicar

- [ ] Identificador de Android e iOS definitivo.
- [ ] Icono, icono adaptativo y splash propios (`assets/` sigue con los de Expo).
- [ ] Licencia: `LICENSE` sigue siendo el MIT de la plantilla de Expo. Lo acordado es GPL-3.0 para el código y CC BY-SA para el catálogo (ver ARCHITECTURE §1).
- [ ] Verificar el catálogo de máquinas con las webs de los fabricantes.
- [ ] Política de privacidad (pide la Play Store, sobre todo cuando lleguen los datos de salud).

## Siguientes pasos

1. **Build instalable con EAS** (ver arriba) y probar en el teléfono el guardado en galería, la cámara y la calidad de la imagen.
2. **Fase 2, «Usa tu propia IA»:**
   - «Copiar para mi IA»: instrucciones, contexto, catálogo filtrado e historial opcional.
   - «Pegar rutina de mi IA»: JSON validado contra el catálogo, que abre un borrador en el editor de rutinas.
   - Programas de varios días (la tabla `programs` ya existe).
3. **Fase 3:** modo análisis (e1RM, récords, volumen por músculo), CSV/XLSX/JSON, importar desde Strong y Hevy, y la copia `.swbackup`.
4. Fases 4 a 6 según [ARCHITECTURE.md](ARCHITECTURE.md): salud, sincronización autoalojable y, más adelante, Strava y MCP.

## Cómo se ha venido trabajando

- **Idioma:** la interfaz y los comentarios del código van en español, y los textos en tipo frase.
- **Comprobaciones:** antes de dar algo por terminado se ejecutan typecheck y lint y se prueba en la web a 375×812, en tema claro y oscuro. Para no tocar los datos del navegador integrado (puerto 8082), las pruebas se hacen en otro puerto (8084) y luego se borra su almacenamiento.
- **Reglas de Expo** (AGENTS.md): consultar la documentación de la versión de Expo instalada antes de usar una API, instalar con `npx expo install` y no editar `android/` ni `ios/` a mano.
- **Rutas tipadas:** si al añadir una ruta el typecheck se queja de `/ruta/${string}`, hay que reiniciar Expo para que regenere `.expo/types/router.d.ts`.
