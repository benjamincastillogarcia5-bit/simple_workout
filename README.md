# Simple Workout

App libre y gratuita para registrar entrenamientos de fuerza, con la línea visual de Nothing. Funciona sin conexión y sin cuenta: los datos viven en el teléfono, en SQLite.

## Documentación

| Archivo | Para qué leerlo |
|---|---|
| **README.md** (este) | Qué hace la app, stack, estructura de carpetas, cómo desarrollar y probar |
| [ESTADO.md](ESTADO.md) | **Dónde vamos:** qué está hecho, qué está a medias, problemas conocidos y siguientes pasos |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Decisiones (local primero, sin servidor, «usa tu propia IA»), modelo de datos y fases |
| [DESIGN.md](DESIGN.md) | Línea visual Nothing: colores, tipografía, layout y principios |
| [AGENTS.md](AGENTS.md) | Reglas para agentes de IA que trabajen en el código (docs de Expo, comandos, CNG) |

## Qué hace la app

| Pantalla | Qué puedes hacer |
|---|---|
| **Hoy** (pestaña) | Solo el entreno de hoy: el día que toca del programa actual y «Empezar», el entreno en curso si lo hay, «Entreno libre» y el último entreno en una línea |
| **Rutinas** (pestaña) | Todas tus rutinas, sueltas o en programas («En …»); crear una nueva o con tu IA |
| **Programas** (pestaña) | Tus programas, el actual primero, con sus días y el que toca; crear uno nuevo o con tu IA |
| **Historial** (pestaña) | Entrenos pasados con volumen |
| **Usa tu propia IA** | 1) Copiar un texto con instrucciones, tu contexto (objetivo, días, minutos, nivel, lesiones), el catálogo filtrado y, si quieres, tu historial de 4 semanas. 2) Pegar la respuesta: se extrae el JSON, se comprueba contra el catálogo (con parecidos para lo que no existe) y se revisa antes de guardar |
| **Programa** | Editor con borrador (Guardar y Descartar): nombre y días en orden (una rutina puede repetirse), punto rojo en el que toca, empezar cualquier día, hacerlo actual o dejar de seguirlo, borrar (las rutinas se quedan) |
| **Entreno** | Registrar cada serie con peso (kg o lb, por ejercicio) y reps en matriz de puntos, «Serie hecha», descanso con cuenta atrás, «Siguiente» o «Añadir serie» al terminar un ejercicio, añadir o quitar ejercicios |
| **Añadir ejercicio** | Buscar por nombre, músculo o máquina (con sinónimos), filtrar por grupo muscular o «solo lo de mi gimnasio», elegir la máquina concreta |
| **Rutina** | Editar con borrador: nombre, ejercicios, orden, series, rango de reps, descanso y máquina. Nada se guarda hasta «Guardar»; «Descartar» o volver atrás piden confirmación. Abajo, en qué programas está y «Añadir a un programa» |
| **Entreno guardado** | Tarjeta para compartir (figura de la zona trabajada + datos) o marco sobre una foto; formatos 4:5, 1:1, 9:16 u original; marcos Panel, Compacto o Mínimo; compartir o guardar en la galería |
| **Historial / detalle** | Ver entrenos pasados con volumen, borrar o volver a compartir |
| **Ajustes** | Tema (Sistema, Claro, Oscuro), unidades por defecto (kg o lb), gimnasios y marcas visibles |
| **Gimnasio** | Elegir cadena y marcar las máquinas que hay |

## Stack

| Capa | Tecnología | Versión | Para qué |
|---|---|---|---|
| Plataforma | Expo (SDK 58) | `expo ~58.0` | Compilar y ejecutar en Android, iOS y web |
| UI | React Native + React | `0.88` / `19.3` | Interfaz |
| Estilos | NativeWind + Tailwind CSS | `4.2.7` / `3.4` | Estilos con `className` en nativo y web. Colores del tema como variables CSS |
| Animaciones | React Native Reanimated + Worklets | `4.7` / `0.13` | Requisito de NativeWind |
| Lenguaje | TypeScript (modo estricto) | `~6.0` | Tipos en todo el código |
| Navegación | Expo Router | `~58.0` | Rutas por archivos en `src/app`, con rutas tipadas |
| Base de datos | expo-sqlite | `~58.0` | SQLite en el dispositivo. FTS5 en Android e iOS; en web usa wa-sqlite |
| ORM y migraciones | Drizzle ORM + drizzle-kit | `0.45` / `0.31` | Esquema en TypeScript y migraciones SQL generadas |
| Estado de interfaz | Zustand | `5` | Foco y descanso del entreno (persistido) y borradores de rutinas (en memoria) |
| Almacenamiento clave-valor | AsyncStorage | `2.2` | Estado de interfaz persistido y lectura de los datos de la v1 para migrarlos |
| Ids | expo-crypto | `~58.0` | Bytes aleatorios para los UUID v7 |
| Tipografía | Doto y Space Grotesk (`@expo-google-fonts`) | `0.4` | Sustitutos libres de NDot y NType82 |
| Hápticos | expo-haptics | `~58.0` | Vibración al tocar y al terminar el descanso |
| Gráficos | react-native-svg | `15.16` | Figuras de matriz de puntos de la tarjeta para compartir |
| Portapapeles | expo-clipboard | `~58.0` | Copiar el texto para tu IA y pegar su respuesta |
| Compartir | react-native-view-shot + expo-sharing + expo-image-picker + expo-media-library | `6.1` / `~58.0` / `~58.0` / `~58.0` | Capturar la tarjeta como imagen, abrir el menú de compartir, elegir o tomar la foto del marco y guardar en la galería (solo permiso de escritura). En web usa `html2canvas-pro` y descarga la imagen |
| Web | react-native-web + react-dom | `0.21` / `19.3` | Probar la app en el navegador |

**Sin backend:** no hay servidor, cuentas ni analíticas. Todo ocurre en el dispositivo (ver [ARCHITECTURE.md](ARCHITECTURE.md)).

## Estructura de carpetas

```
simple-workout/
├── src/
│   ├── app/                    Pantallas. Cada archivo es una ruta de Expo Router
│   │   ├── _layout.tsx         Raíz: fuentes, apertura de la base de datos y navegador en pila
│   │   ├── (tabs)/             Las cuatro pestañas (barra inferior propia con expo-router/ui)
│   │   │   ├── _layout.tsx     Barra inferior: Hoy, Rutinas, Programas, Historial
│   │   │   ├── index.tsx       Hoy: el día que toca del programa actual, entreno en curso o libre
│   │   │   ├── routines.tsx    Biblioteca de rutinas
│   │   │   ├── programs.tsx    Biblioteca de programas
│   │   │   └── history.tsx     Historial de entrenos
│   │   ├── workout.tsx         Entreno en curso: panel de la serie, descanso y lista de ejercicios
│   │   ├── add-exercise.tsx    Buscador y elección de máquina (para un entreno o para una rutina)
│   │   ├── routine/[id].tsx    Editor de rutina con borrador, Guardar y Descartar ("new" para una nueva)
│   │   ├── program/[id].tsx    Editor de programa con borrador: días en orden y el que toca ("new" para uno nuevo)
│   │   ├── ai.tsx              «Usa tu propia IA»: pedir (copiar), pegar la respuesta y revisarla
│   │   ├── session/[id].tsx    Detalle de un entreno terminado
│   │   ├── settings.tsx        Ajustes: tema, unidades, gimnasios y marcas visibles
│   │   ├── gym/[id].tsx        Editor de gimnasio: cadena y máquinas que tiene
│   │   └── share/[id].tsx      Entreno terminado: tarjeta o marco sobre una foto, para compartir
│   │
│   ├── components/             Piezas de interfaz reutilizables
│   │   ├── ui.tsx              Text (T), Screen, Button, RoundButton, SetDots, Divider, useNow
│   │   ├── NumberField.tsx     Número grande en matriz de puntos con − / +
│   │   ├── Stepper.tsx         Fila compacta etiqueta + valor + − / +
│   │   ├── Chip.tsx            Filtro tipo píldora
│   │   ├── Toggle.tsx          Interruptor monocromo
│   │   ├── ActionFigure.tsx    Figuras de «línea de acción» en matriz de puntos, una por zona del cuerpo
│   │   ├── ShareCard.tsx       Tarjeta para compartir (siempre en tema oscuro): formatos 4:5, 1:1, 9:16 u original, y marcos Panel, Compacto o Mínimo sobre una foto
│   │   └── confirm.ts          Confirmación (Alert en nativo, window.confirm en web)
│   │
│   ├── db/                     Datos
│   │   ├── schema.ts           Esquema Drizzle: catálogo y datos del usuario
│   │   ├── client.ts           Abre SQLite y aplica las migraciones
│   │   ├── seed.ts             Arranque: catálogo, índice de búsqueda, migración de la v1 y rutinas de ejemplo
│   │   ├── events.ts           notify() y useQuery(): las pantallas se recargan tras cada escritura
│   │   ├── ids.ts              UUID v7 y reloj lógico híbrido (updated_at)
│   │   └── repo/               Lecturas y escrituras por tema
│   │       ├── catalog.ts      Búsqueda (FTS5 o LIKE), filtros de marca y gimnasio, máquinas
│   │       ├── workouts.ts     Entrenos, series, historial y "lo de la última vez"
│   │       ├── routines.ts     Rutinas: listar, leer, saveRoutine, duplicar y borrar
│   │       ├── programs.ts     Programas y sus días (n:m con rutinas), el día que toca, programa actual y guardar lo importado de la IA
│   │       ├── gyms.ts         Gimnasios y sus máquinas
│   │       └── settings.ts     Ajustes del usuario
│   │
│   ├── ai/                     «Usa tu propia IA» (sin red: solo texto)
│   │   ├── prompt.ts           Arma el Markdown: instrucciones, contexto, catálogo filtrado e historial
│   │   └── parse.ts            Extrae y valida el JSON de la respuesta y busca parecidos para ids desconocidos
│   │
│   ├── catalog/                Catálogo incluido en la app
│   │   ├── exercises.json      Ejercicios en español (alias, músculos, instrucciones)
│   │   ├── equipment.json      Equipo genérico, marcas, líneas, máquinas y cadenas
│   │   ├── index.ts            Tipos, CATALOG_VERSION y aplanado de máquinas
│   │   ├── muscles.ts          Vocabulario de músculos y grupos para filtros
│   │   └── search-text.ts      Normalización y sinónimos para buscar
│   │
│   ├── store/                  Estado de interfaz (Zustand)
│   │   ├── index.ts            useUi: ejercicio enfocado y fin del descanso
│   │   ├── drafts.ts           useDrafts: borradores de rutinas sin guardar
│   │   └── theme.ts            useThemePreference: Sistema, Claro u Oscuro (se guarda en settings.theme)
│   │
│   ├── theme/
│   │   ├── palette.json        Colores de los temas claro y oscuro (fuente única para Tailwind y para el código)
│   │   └── index.ts            useThemeVars (variables CSS del tema activo) y useColors (para props que no aceptan clases)
│   ├── format.ts               Fechas, duraciones, decimales y rangos de reps en español
│   └── units.ts                kg ⇄ lb: el peso se guarda en kg y se convierte solo para mostrarlo
│
├── drizzle/                    Migraciones generadas por drizzle-kit (no editar a mano): 0000 inicial, 0001 objetivos de rutina, 0002 unidad de peso
├── scripts/web-coi-proxy.mjs   Proxy de desarrollo para probar en web (encabezados COOP/COEP)
├── assets/                     Iconos y splash (todavía los de la plantilla de Expo)
├── android/                    Generado por `npx expo prebuild` (ignorado en git; nunca editar a mano)
├── dist/                       Salida de `npx expo export` (ignorado en git)
├── app.json                    Configuración de Expo y plugins
├── eslint.config.js            Lint (eslint-config-expo)
├── tailwind.config.js          Tema de Tailwind: colores, fuentes, escala tipográfica y margen lateral
├── global.css                  Entrada de Tailwind que importa la raíz de la app
├── nativewind-env.d.ts         Tipos de className para NativeWind
├── babel.config.js             Preset de Expo con NativeWind + importar .sql como texto
├── metro.config.js             NativeWind y extensiones .sql y .wasm
├── drizzle.config.ts           Configuración de drizzle-kit
├── DESIGN.md                   Línea visual
├── ARCHITECTURE.md             Arquitectura, decisiones y fases
└── ESTADO.md                   Estado actual, pendientes y siguientes pasos
```

### Estilos

- Todo se estiliza con `className` (NativeWind). No se usa `StyleSheet` salvo para la línea fina de `Divider`.
- Los colores son clases del tema (`bg-bg`, `bg-raised`, `border-line`, `text-muted`, `bg-accent`…) que leen variables CSS. `src/app/_layout.tsx` pone en la vista raíz las variables del tema activo, así que no hacen falta variantes `dark:`. El tema activo sale de `useScheme()` ([src/theme/index.ts](src/theme/index.ts)): la preferencia de Ajustes → Tema o, con «Sistema», el tema del teléfono.
- El texto va siempre con `<T variant tone>` ([src/components/ui.tsx](src/components/ui.tsx)): la variante elige fuente y tamaño (`text-display`, `text-dot-l`…) y el tono, el color. No pongas clases de color en el `className` de `T`.
- Para props que no aceptan clases (`placeholderTextColor`, `Switch`, opciones del `Stack`) usa `useColors()`.
- Si cambias `tailwind.config.js` o `global.css`, reinicia Expo con `--clear`.

### Cómo fluyen los datos

1. Una pantalla lee con `useQuery(fn)` (de [src/db/events.ts](src/db/events.ts)), que llama a una función de `src/db/repo`.
2. Las escrituras también pasan por `src/db/repo`. Al terminar llaman a `notify()`, y todas las pantallas con `useQuery` vuelven a consultar.
3. `src/app` nunca escribe SQL directamente. `src/store` solo guarda estado de interfaz, no datos del usuario.
4. El peso se guarda siempre en kg (`sets.weight_kg`). Cada ejercicio de un entreno guarda la unidad con la que se registró (`workout_exercises.unit`) y [src/units.ts](src/units.ts) convierte para mostrar.
5. Las tablas del usuario llevan `id` (UUID v7), `updated_at` (reloj lógico) y `deleted_at` (borrado lógico), preparadas para la sincronización autoalojable de la fase 5.

## Desarrollo

```bash
npm install
npx expo start
```

Escanea el QR con Expo Go o con un build de desarrollo.

```bash
npm run typecheck
```

```bash
npx expo lint
```

### Probar en web

expo-sqlite en web necesita `SharedArrayBuffer`, y el navegador solo lo habilita si la página llega con los encabezados COOP/COEP. El servidor de Expo no los pone en el HTML, así que hay un proxy de desarrollo. Arranca primero Expo:

```bash
npx expo start --web
```

Y en otra terminal:

```bash
node scripts/web-coi-proxy.mjs
```

Abre `http://localhost:8082`. En web no hay FTS5, así que el buscador usa una búsqueda básica con `LIKE`; en Android e iOS usa FTS5.

Limitaciones de la versión web: solo una pestaña por origen puede tener la base de datos abierta, compartir descarga la imagen en vez de abrir el menú del sistema y no hay guardado en galería. Para probar sin tocar tus datos, levanta otro proxy en otro puerto (`$env:PORT=8084; node scripts/web-coi-proxy.mjs` en PowerShell): cada puerto tiene su propio almacenamiento. Si el 8081 está ocupado (por ejemplo, por `expo start` para el teléfono), la configuración `web-test` de `.claude/launch.json` arranca Expo en el 8083; entonces el proxy de pruebas va con `$env:TARGET_PORT=8083; $env:PORT=8084; node scripts/web-coi-proxy.mjs`.

### Probar en el teléfono

- **Expo Go:** sirve para casi todo. Lo único que no funciona en Android es guardar directo en la galería (Expo Go no tiene ese permiso); ahí el botón abre el menú de compartir.
- **App instalada (build de desarrollo o APK):** necesaria para la galería. Ver [ESTADO.md](ESTADO.md) para el estado del build.

## Base de datos

- **Esquema:** [src/db/schema.ts](src/db/schema.ts). Tras cambiarlo, genera la migración con `npx drizzle-kit generate --name <nombre>`. Se aplica sola al abrir la app.
- **Catálogo:** ejercicios, marcas, líneas y máquinas están en [src/catalog](src/catalog). Si cambias los JSON, sube `CATALOG_VERSION` en [src/catalog/index.ts](src/catalog/index.ts) para que se recargue al abrir la app.
- **Migración de la v1:** la primera vez que se abre, la app pasa los datos de AsyncStorage a SQLite y guarda una copia del JSON original en `simple-workout.v1-backup`.

## Catálogo de máquinas: pendiente de verificar

Las marcas y líneas (Insignia Series, Plate-Loaded, Aura, Selection…) son reales, pero la lista de máquinas de cada línea es un **borrador**. Antes de publicar, hay que contrastar cada modelo con la web del fabricante. IRONSIDE (Canadá) está como marca sin máquinas, a la espera de datos.
