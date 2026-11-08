# Simple Workout

App libre y gratuita para registrar entrenamientos de fuerza, con la línea visual de Nothing. Funciona sin conexión y sin cuenta: los datos viven en el teléfono, en SQLite.

- Diseño visual: [DESIGN.md](DESIGN.md)
- Arquitectura, decisiones y fases: [ARCHITECTURE.md](ARCHITECTURE.md)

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
| Compartir | react-native-view-shot + expo-sharing + expo-image-picker + expo-media-library | `6.1` / `~58.0` / `~58.0` / `~58.0` | Capturar la tarjeta como imagen, abrir el menú de compartir, elegir o tomar la foto del marco y guardar en la galería (solo permiso de escritura). En web usa `html2canvas-pro` y descarga la imagen |
| Web | react-native-web + react-dom | `0.21` / `19.3` | Probar la app en el navegador |

**Sin backend:** no hay servidor, cuentas ni analíticas. Todo ocurre en el dispositivo (ver [ARCHITECTURE.md](ARCHITECTURE.md)).

## Estructura de carpetas

```
simple-workout/
├── src/
│   ├── app/                    Pantallas. Cada archivo es una ruta de Expo Router
│   │   ├── _layout.tsx         Raíz: fuentes, apertura de la base de datos y navegador en pila
│   │   ├── index.tsx           Inicio: entreno en curso, rutinas y últimos entrenos
│   │   ├── workout.tsx         Entreno en curso: panel de la serie, descanso y lista de ejercicios
│   │   ├── add-exercise.tsx    Buscador y elección de máquina (para un entreno o para una rutina)
│   │   ├── routine/[id].tsx    Editor de rutina con borrador, Guardar y Descartar ("new" para una nueva)
│   │   ├── history.tsx         Historial de entrenos
│   │   ├── session/[id].tsx    Detalle de un entreno terminado
│   │   ├── settings.tsx        Ajustes: gimnasios y marcas visibles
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
│   │       ├── gyms.ts         Gimnasios y sus máquinas
│   │       └── settings.ts     Ajustes del usuario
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
├── drizzle/                    Migraciones generadas por drizzle-kit (no editar a mano)
├── scripts/web-coi-proxy.mjs   Proxy de desarrollo para probar en web (encabezados COOP/COEP)
├── assets/                     Iconos y splash
├── app.json                    Configuración de Expo y plugins
├── eslint.config.js            Lint (eslint-config-expo)
├── tailwind.config.js          Tema de Tailwind: colores, fuentes, escala tipográfica y margen lateral
├── global.css                  Entrada de Tailwind que importa la raíz de la app
├── nativewind-env.d.ts         Tipos de className para NativeWind
├── babel.config.js             Preset de Expo con NativeWind + importar .sql como texto
├── metro.config.js             NativeWind y extensiones .sql y .wasm
├── drizzle.config.ts           Configuración de drizzle-kit
├── DESIGN.md                   Plan de diseño visual
└── ARCHITECTURE.md             Arquitectura, decisiones y fases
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

## Base de datos

- **Esquema:** [src/db/schema.ts](src/db/schema.ts). Tras cambiarlo, genera la migración con `npx drizzle-kit generate --name <nombre>`. Se aplica sola al abrir la app.
- **Catálogo:** ejercicios, marcas, líneas y máquinas están en [src/catalog](src/catalog). Si cambias los JSON, sube `CATALOG_VERSION` en [src/catalog/index.ts](src/catalog/index.ts) para que se recargue al abrir la app.
- **Migración de la v1:** la primera vez que se abre, la app pasa los datos de AsyncStorage a SQLite y guarda una copia del JSON original en `simple-workout.v1-backup`.

## Catálogo de máquinas: pendiente de verificar

Las marcas y líneas (Insignia Series, Plate-Loaded, Aura, Selection…) son reales, pero la lista de máquinas de cada línea es un **borrador**. Antes de publicar, hay que contrastar cada modelo con la web del fabricante. IRONSIDE (Canadá) está como marca sin máquinas, a la espera de datos.
