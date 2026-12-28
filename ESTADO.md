# Estado del proyecto

Última actualización: 13 de diciembre de 2026, con los arreglos del entreno (guardado de series y refuerzos visuales) y el catálogo ampliado con tus ejercicios de Liftoff.

Este archivo es el punto de partida para retomar el trabajo: qué está hecho, qué quedó a medias y qué sigue. La estructura del código está en [README.md](README.md), las decisiones en [ARCHITECTURE.md](ARCHITECTURE.md) y la línea visual en [DESIGN.md](DESIGN.md).

## Hecho

- **Fase 1, base local:**
  - SQLite con Drizzle, con 3 migraciones.
  - Catálogo en español: 84 ejercicios y 8 marcas con sus líneas y máquinas. Incluye todos los de tu historial de Liftoff, con su nombre en inglés como alias (`CATALOG_VERSION` 2).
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
- **Navegación por pestañas:** Hoy, Rutinas, Programas e Historial. Hoy muestra solo el día que toca del programa actual.
- **Programas n:m:** una rutina puede estar en ningún programa, en varios o repetida en uno. Editor de programa con borrador, programa actual, empezar cualquier día, y en la rutina «Añadir a un programa». Migración `0003_program_days` probada con datos del esquema anterior.
- **Fase 2, «Usa tu propia IA»** (en Rutinas y Programas, «Con mi IA»):
  - «Copiar para mi IA»: instrucciones, tu contexto (se recuerda), catálogo filtrado por tus marcas y tu gimnasio, e historial de 4 semanas opcional. En el teléfono también «Compartir».
  - «Pegar respuesta»: extrae y valida el JSON, propone parecidos para lo que no está en el catálogo y deja revisar antes de guardar.
- **Rutinas:** crear, editar con borrador (Guardar y Descartar, con confirmación al salir), duplicar y borrar. Los objetivos se aplican al entreno.
- **Ajustes:** tema (Sistema, Claro, Oscuro) y unidades por defecto (kg o lb). Cada ejercicio recuerda su unidad.
- **Compartir al terminar:**
  - Tarjeta con figura de la zona trabajada, o marco sobre foto (Panel, Compacto o Mínimo).
  - Formatos original, 4:5, 1:1 y 9:16.
  - Compartir y guardar en galería.
- **Estilos:** NativeWind 4.2.7 en toda la interfaz.
- **Calidad:** typecheck (`npm run typecheck`), lint (`npx expo lint`) y `npx expo-doctor` limpios.

Todo esto está probado en la versión web (la fase 2, con una respuesta de prueba escrita a mano, no con una IA real). En el teléfono (Expo Go) se probó el entreno y el compartir en modo foto; **falta probar con la app instalada** el guardado en galería.

## Build instalable

- **APK de prueba local: funciona** (desde noviembre de 2026). Se compila desde una copia en `C:\sw`, porque la ruta del proyecto choca con el límite de 260 caracteres de Windows, y con CMake 4.1.2 instalada en el Android SDK (`cmake.dir` en `local.properties`), cuyo Ninja sí admite rutas largas. Solo arm64, firmado con la clave de depuración. Los APK quedan en `dist/` (fuera de git).
- **EAS (en la nube): para cuando toque publicar.** Decisiones pendientes:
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
- **Rutinas y Programas no se pueden reordenar en sus listas** (los días dentro de un programa sí).
- **Dependencias:** `expo-doctor` avisa de parches nuevos del SDK 58 (react-native 0.88.1, expo-sqlite, screens…). Se actualizan con `npx expo install --fix`.
- **El buscador no tolera erratas.** Por ejemplo, «sentadila» no encuentra nada.
- **Catálogo de máquinas sin verificar:** la lista de máquinas de cada línea es un borrador, y IRONSIDE (Canadá) no tiene máquinas.

## Antes de publicar

- [ ] Identificador de Android e iOS definitivo.
- [ ] Icono, icono adaptativo y splash propios (`assets/` sigue con los de Expo).
- [ ] Licencia: `LICENSE` sigue siendo el MIT de la plantilla de Expo. Lo acordado es GPL-3.0 para el código y CC BY-SA para el catálogo (ver ARCHITECTURE §1).
- [ ] Verificar el catálogo de máquinas con las webs de los fabricantes.
- [ ] Política de privacidad (pide la Play Store, sobre todo cuando lleguen los datos de salud).

## Siguientes pasos

1. **Pendientes de tus notas de uso** (13 de diciembre de 2026):
   - Aviso de fin de descanso como notificación del sistema, y la cuenta atrás en la barra de notificaciones (esto último necesita un módulo nativo propio).
   - En «Con mi IA», copiar solo la lista de ejercicios y el formato JSON, sin las instrucciones.
   - Crear ejercicios personalizados, preguntando la máquina o el equipo (la base ya tiene el campo `custom`).
   - Al terminar el entreno, preguntar cómo te sentiste, con opción en Ajustes para desactivarlo.
2. **Importar desde Liftoff** (tu export CSV, en lb; quitar los entrenos duplicados; «Dumbbell Pullover» es en realidad el pullover en polea). Después, la exportación y un servidor **MCP** local que lea esa copia.
3. **Probar la fase 2 con IA reales** (ChatGPT, Claude, Gemini y alguna local) y ajustar las instrucciones o el lector según lo que devuelvan.
4. **Fase 3:** modo análisis (e1RM, récords, volumen por músculo), CSV/XLSX/JSON, importar desde Strong y Hevy, y la copia `.swbackup`.
5. Fases 4 a 6 según [ARCHITECTURE.md](ARCHITECTURE.md): salud, sincronización autoalojable y, más adelante, Strava y MCP.

## Cómo se ha venido trabajando

- **Idioma:** la interfaz y los comentarios del código van en español, y los textos en tipo frase.
- **Comprobaciones:** antes de dar algo por terminado se ejecutan typecheck y lint y se prueba en la web a 375×812, en tema claro y oscuro. Para no tocar los datos del navegador integrado (puerto 8082), las pruebas se hacen en otro puerto (8084) y luego se borra su almacenamiento.
- **Reglas de Expo** (AGENTS.md): consultar la documentación de la versión de Expo instalada antes de usar una API, instalar con `npx expo install` y no editar `android/` ni `ios/` a mano.
- **Rutas tipadas:** si al añadir una ruta el typecheck se queja de `/ruta/${string}`, hay que reiniciar Expo para que regenere `.expo/types/router.d.ts`.
