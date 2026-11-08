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

Escala: 13 / 15 / 18 / 28 / 44 en Space Grotesk, y 40 / 96 en Doto.

## Layout

Una sola columna, alineada a la izquierda, con márgenes de 20 px. Sin tarjetas repetidas: las listas son filas separadas por líneas finas. Solo hay un contenedor elevado, el panel de la serie activa.

```
Entreno                        12:41   Terminar
──────────────────────────────────────────────
Press banca              Serie 2 de 4
┌──────────────────────────────────────────┐
│   ▪▪ 80 ▪▪            ▪ 8 ▪              │  ← Doto 96
│   kg                  reps               │
│   (−)  (+)            (−)  (+)           │
│ [            Serie hecha             ]   │
└──────────────────────────────────────────┘
Press banca         ● ● ○ ○
Press inclinado     ○ ○ ○
Fondos              ○ ○ ○
+ Añadir ejercicio
```

Cada ejercicio muestra sus series como una fila de puntos: lleno si está hecha y rojo si es la actual. El patrón recuerda a la matriz de puntos y deja ver el progreso de un vistazo, sin tablas.

## Principios

1. **Un botón por momento.** Durante el entreno, la única acción grande es «Serie hecha». Al tocarla arranca el descanso, que ocupa ese mismo lugar.
2. **Lo de la última vez ya está escrito.** Cada serie nueva se rellena con el peso y las repeticiones de la sesión anterior.
3. **El rojo significa "ahora".** No es decoración.
4. **La matriz de puntos es el único gesto atrevido.** Todo lo demás queda callado.

## Revisión contra el brief

- **Primera idea: fondo con rejilla de puntos en todas las pantallas.** Lo descarté porque era un cliché de "estilo Nothing" y competía con los números. La matriz queda solo en los números y en las filas de series.
- **Primera idea: barra inferior con cuatro pestañas, como Liftoff.** La reduje a una pila de pantallas. Inicio ya contiene rutinas e historial reciente, y el entreno activo es una pantalla aparte. Menos navegación es justo lo que pide el brief.
- **Primera idea: etiquetas pequeñas en mono y mayúsculas.** Las cambié por Space Grotesk en tipo frase, que es lo que pide la guía de NType82.
- **Fondo negro con un único acento rojo.** Es un rasgo genérico, pero aquí lo exige la marca, así que lo mantengo.
