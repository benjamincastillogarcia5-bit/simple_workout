# Simple Workout: plan de diseño

App móvil (React Native + Expo) para registrar entrenamientos de fuerza. La referencia es Liftoff, pero con una interfaz mucho más directa, siguiendo la línea visual de Nothing.

- **Público:** personas que entrenan en el gimnasio y quieren anotar series sin ponerse a pensar.
- **Trabajo principal:** entre serie y serie, ajustar el peso y las repeticiones y tocar un solo botón.

## Tokens

### Color

Las bases salen de la paleta de Nothing. El rojo es el único acento y se usa solo para lo que está pasando ahora mismo.

| Token    | Oscuro                    | Claro     | Uso                                                        |
|----------|---------------------------|-----------|------------------------------------------------------------|
| `bg`     | `#000000` Pure Black      | `#F2F2F2` | Fondo                                                      |
| `raised` | `#1A1A1A`                 | `#FFFFFF` | Solo el panel de la serie activa y los campos de entrada   |
| `line`   | `#2E2E2E`                 | `#DCD7D2` | Separadores y contornos                                    |
| `text`   | `#FFFFFF`                 | `#000000` | Texto principal y botón primario                           |
| `muted`  | `#B1B3B3` Window Grey     | `#5E6060` | Texto secundario                                           |
| `accent` | `#D71920` Nothing OS Red  | igual     | Serie activa, descanso en curso, récords                   |

### Tipografía

- **Doto** (dot matrix, libre): sustituye a NDot. Se usa solo para los números grandes (peso, repeticiones, cronómetros) y para el logotipo. Nunca para texto corrido.
- **Space Grotesk** (libre): sustituye a NType82 en todo lo demás. Los titulares van en tipo frase, con interlineado del 90% y tracking negativo.
- NType82 y NDot son propietarias. Si en algún momento hay licencia, se cambian en `tailwind.config.js` (`fontFamily`) y en la carga de fuentes de `src/app/_layout.tsx`.

Escala (clases de Tailwind en `tailwind.config.js`, variantes de `<T>` en `src/components/ui.tsx`):
- **Space Grotesk:** `caption` 13, `body`/`label` 15, `subhead` 18, `title` 28, `display` 44.
- **Doto:** `dot-m` 28 (nombres, como el de la rutina en el entreno), `dot-s` 40 (logotipo y cronómetros), `dot-l` 96. Los números del panel de la serie van a 56 px y bajan a 44 o 36 si son largos.

## Navegación

Barra inferior con cuatro pestañas, solo texto: **Hoy · Rutinas · Programas · Historial**. Ajustes es un enlace arriba a la derecha de Hoy.

- **Minimal es esencial, no escaso.** Cada pantalla tiene un solo propósito. Hoy solo responde «¿qué entreno toca?», con un botón grande; las bibliotecas (Rutinas, Programas) y el pasado (Historial) viven aparte para no atascarla.
- La pestaña activa va en color de texto con un punto encima; las demás, en gris.
- Un **punto rojo sobre Hoy** indica que hay un entreno en curso (el rojo sigue significando «ahora»).
- Los editores (rutina, programa), el entreno, Ajustes y la IA se abren encima, sin barra.

## Layout

Una sola columna, alineada a la izquierda, con márgenes de 20 px (`px-gutter`). Sin tarjetas repetidas: las listas son filas separadas por líneas finas. Los contenedores elevados se reservan para lo que estás haciendo: el panel de la serie y el ejercicio actual.

Pantalla del entreno (estado actual):

```
Inicio                         12:41  (Terminar)
Empuje                                  ← nombre de la rutina en Doto 28
┌──────────────────────────────────────────┐
│ Press banca                              │
│ Serie 2 de 4, objetivo 8–12 reps         │
│     ▪▪80▪▪       ×       ▪8▪             │  ← peso y reps lado a lado, Doto 56
│     kg  lb               reps            │  ← la unidad se cambia aquí
│    (−)  (+)            (−)  (+)          │
│ [            Serie hecha             ]   │  ← o el descanso en rojo
└──────────────────────────────────────────┘
┌──────────────────────────────────────────┐
│ ● Press banca                  ● ● ○ ○   │  ← ejercicio actual: tarjeta + punto rojo
│ Añadir serie   Quitar ejercicio          │
└──────────────────────────────────────────┘
Press inclinado                  ○ ○ ○
Fondos                           ○ ○ ○
( Añadir ejercicio )
```

Al terminar las series de un ejercicio, el panel no salta solo: muestra «Siguiente: …» y «Añadir serie».

Cada ejercicio muestra sus series como una fila de puntos: lleno si está hecha y rojo si es la actual. El patrón recuerda a la matriz de puntos y deja ver el progreso de un vistazo, sin tablas.

## Tarjeta para compartir

- **Siempre en tema oscuro** (negro Nothing), aunque la app esté en claro, para que las imágenes compartidas sean consistentes.
- **Figuras de «línea de acción»** (`src/components/ActionFigure.tsx`): un gesto por zona (pecho, espalda, piernas, brazos, hombros, abdomen), no anatomía. El cuerpo va en puntos (como los Glyphs de Nothing), el equipo en puntos grises más pequeños, la zona trabajada en rojo sólido y el movimiento con flechas rojas punteadas.
- **Con foto:** tres marcos, de más a menos presencia: Panel, Compacto (píldora) y Mínimo (solo números con sombra).

## Principios

1. **Un botón por momento.** Durante el entreno, la única acción grande es «Serie hecha». Al tocarla arranca el descanso, que ocupa ese mismo lugar.
2. **Lo de la última vez ya está escrito.** Cada serie nueva se rellena con el peso y las repeticiones de la sesión anterior.
3. **El rojo significa "ahora".** No es decoración.
4. **La matriz de puntos es el único gesto atrevido.** Todo lo demás queda callado.

## Revisión contra el brief

- **Primera idea: fondo con rejilla de puntos en todas las pantallas.** Lo descarté porque era un cliché de "estilo Nothing" y competía con los números. La matriz queda solo en los números y en las filas de series.
- **Primera idea: barra inferior con cuatro pestañas, como Liftoff.** Primero la reduje a una pila de pantallas con todo en Inicio. Al llegar los programas (n:m con rutinas), Inicio se atascaba y perdía su punto, empezar a entrenar, así que volvió la barra, pero solo con cuatro destinos de texto y una pantalla Hoy con una sola acción.
- **Primera idea: etiquetas pequeñas en mono y mayúsculas.** Las cambié por Space Grotesk en tipo frase, que es lo que pide la guía de NType82.
- **Fondo negro con un único acento rojo.** Es un rasgo genérico, pero aquí lo exige la marca, así que lo mantengo.
