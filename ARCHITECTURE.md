# Simple Workout: arquitectura v2

Simple Workout es un proyecto **libre y gratuito**. Los datos son de cada usuario: no hay un servidor central, ni cuentas obligatorias, ni rastreo, ni monetización con datos. La app es simple para quien solo quiere entrenar y profunda para quien quiere analizarlo todo.

## 1. Principios

1. **Local primero.** El teléfono es la fuente de verdad, y la app funciona completa sin conexión y sin cuenta.
2. **El proyecto no opera ningún servidor.** Quien quiera sincronizar entre dispositivos puede levantar su propio servidor (§5).
3. **Tus datos salen fácil.** Se pueden exportar a CSV, XLSX, JSON y Markdown, y a un formato pensado para la IA que cada usuario elija (§4).
4. **Sin SDKs de rastreo**, ni analíticas de terceros, ni anuncios. El reporte de errores, si llega a existir, será opcional y desactivado por defecto.
5. **Abierto:**
   - Código bajo GPL-3.0.
   - Catálogo de ejercicios y máquinas bajo CC BY-SA 4.0, en un repositorio separado donde la comunidad puede contribuir.
   - Antes de publicar en las tiendas, hay que confirmar cómo encaja la GPL con la App Store (por ejemplo, con un CLA de contribuyentes).
6. **Financiación:** solo con donaciones opcionales (GitHub Sponsors u Open Collective), nunca vendiendo datos.

## 2. Decisiones

| Tema | Decisión | Por qué |
|---|---|---|
| Base de datos | **SQLite en el dispositivo** (`expo-sqlite` + Drizzle ORM) | Funciona sin conexión, es gratis y queda en el teléfono del usuario. |
| Búsqueda | **FTS5 + sinónimos + filtros** (músculo, equipo, marca, mi gimnasio) | Funciona sin conexión y no requiere modelos ni servidor. El lenguaje natural lo resuelve la IA del usuario. |
| Base vectorial / embeddings | **Fuera del plan** | Más adelante se podría evaluar un modelo pequeño dentro del teléfono, siempre sin servidor. |
| Coach con IA | **«Usa tu propia IA»**: exportar contexto e importar la rutina que devuelva | No le cuesta nada a nadie y funciona con cualquier LLM, incluidos los locales. |
| Sincronización | **Protocolo abierto + servidor de referencia autoalojable** (un contenedor Docker) | Cada quien controla dónde viven sus datos. |
| Cuentas y login | **No hay cuentas.** El servidor propio se empareja con un QR. | Sin servidor central no hace falta login con Google ni con Apple. |
| Copias de seguridad | Exportar e importar un archivo `.swbackup` (SQLite comprimido) mediante el menú de compartir, que permite guardarlo en Drive, iCloud o donde el usuario quiera | Funciona para quien no tiene servidor. |
| Salud | Health Connect (Android) y HealthKit (iOS), en el dispositivo | Gratis y sin servidor. |
| Strava | **Pospuesto** | Requiere un servidor que guarde el client secret, y crear la app requiere suscripción a Strava. |

## 3. Modelo de datos (SQLite)

Todas las tablas del usuario llevan:
- `id`: UUID v7 generado en el dispositivo.
- `updated_at`: un reloj lógico híbrido (HLC), para ordenar los cambios aunque el reloj de un teléfono esté mal.
- `deleted_at`: borrado lógico, para que la sincronización sepa qué se borró.

**Catálogo** (viene incluido en la app, se actualiza con cada versión y el usuario puede añadir lo suyo):
- **brands**: `id`, `name` (Life Fitness, Hammer Strength, Matrix, IRONSIDE…), `parent_brand_id` (Hammer Strength → Life Fitness), `country`
- **equipment_lines**: `id`, `brand_id`, `name` (por ejemplo «Insignia Series», «Plate-Loaded»)
- **equipment**: `id`, `brand_id?`, `line_id?`, `model`, `name`, `kind` (selectorizada, de discos, polea, peso libre, peso corporal, cardio), `stack_increment_kg?`, `custom bool`
  - Sin marca significa equipo genérico: barra, mancuernas, polea genérica.
- **exercises**: `id`, `name`, `aliases`, `primary_muscles`, `secondary_muscles`, `mechanics`, `level`, `instructions`, `tracking` (peso_reps, reps, tiempo, distancia), `custom bool`
- **exercise_equipment**: `exercise_id`, `equipment_id`. Un ejercicio puede hacerse en varias máquinas y una máquina permite varios ejercicios.
- **chains**: `id`, `name` (Smart Fit, Anytime Fitness…). **chain_brands** (`chain_id`, `brand_id`): las marcas probables de esa cadena, que sirven solo como atajo.
- **exercises_fts**: tabla virtual FTS5 sobre nombre, alias y músculos, con diccionario de sinónimos («pecho» = «pectoral», «jalón» = «polea al pecho»).

**Datos del usuario:**
- **settings** (clave-valor JSON): `hiddenBrandIds`, `gymMode`, `defaultGymId`, `restSeconds`, `theme` (system, light, dark), `unit` (kg, lb). Previstos: nivel y `analysisMode`
- **gyms**: `id`, `name`, `chain_id?`. **gym_equipment** (`gym_id`, `equipment_id`): lo que realmente hay en esa sede.
- **programs**: `id`, `name`, `notes`, `source` (manual, IA, importado, ejemplo). Un plan de varios días.
- **program_days** (`program_id`, `routine_id`, `position`): los días de un programa, en orden. Es la relación **n:m**: una rutina puede estar en ningún programa, en varios, o varias veces en el mismo (A · B · A · C).
- **routines**: `id`, `name`, `position`, `notes`. Independientes de los programas.
- **routine_items**: `routine_id`, `exercise_id`, `equipment_id?`, `position`, `sets`, `rep_min`, `rep_max`, `target_rpe`, `rest_s`, `superset_group`, `notes`
- **workouts**: `id`, `routine_id?`, `program_id?`, `program_day_id?` (si se empezó como un día de un programa; así sabe qué día toca después), `gym_id?`, `name`, `started_at`, `ended_at`, `notes`, `bodyweight_kg`
- **workout_exercises**: `id`, `workout_id`, `exercise_id`, `equipment_id?`, `position`, `rep_min`, `rep_max`, `rest_s` (objetivo copiado de la rutina al empezar), `unit` (kg o lb con que se registró), `notes`
- **sets**: `id`, `workout_exercise_id`, `position`, `kind` (calentamiento, efectiva, drop, al fallo), `weight_kg`, `reps`, `rpe`, `duration_s`, `distance_m`, `completed_at`
- **body_metrics**: `measured_at`, `weight_kg`, `body_fat_pct`, `source` (manual, health_connect, healthkit)

**El peso se registra por ejercicio y máquina:** 50 kg en una Matrix no equivalen a 50 kg en una Hammer Strength. Las gráficas de progreso agrupan por `(exercise_id, equipment_id)`, y la vista por ejercicio deja ver todas las máquinas o solo una.

**Filtros de catálogo:** se ocultan las máquinas de las marcas en `hidden_brand_ids`. Con «Mi gimnasio» activo, solo se muestra lo que hay en `gym_equipment` más el equipo genérico.

## 4. «Usa tu propia IA»

**Copiar para mi IA** genera un texto en Markdown, que se copia al portapapeles o se comparte, con cuatro partes:
1. **Instrucciones** para la IA: rol, reglas (usar solo ids del catálogo, no inventar ejercicios) y el formato exacto de respuesta.
2. **Mi contexto:** objetivo, días, tiempo por sesión, nivel y lesiones. Esto lo escribe el usuario en un formulario corto.
3. **Catálogo filtrado:** solo los ejercicios posibles en su gimnasio o con su equipo, sin las marcas ocultas, en formato compacto: `id | nombre | músculos | equipo`.
4. **Historial (opcional, con casilla):** récords y volumen semanal por músculo de las últimas semanas.

**Pegar rutina de mi IA** acepta la respuesta en este formato:

```json
{
  "programa": "Torso / pierna 4 días",
  "rutinas": [
    {
      "nombre": "Torso A",
      "ejercicios": [
        { "id": "bench-press-barbell", "series": 4, "reps": "6-8", "rpe": 8, "descanso_s": 150 },
        { "id": "hs-iso-row", "series": 3, "reps": "10-12", "descanso_s": 90, "notas": "Pausa arriba" }
      ]
    }
  ]
}
```

- La app extrae el JSON aunque venga rodeado de texto o dentro de bloques de código.
- Comprueba cada `id` contra el catálogo. Para los que no reconoce, propone los más parecidos con FTS y el usuario elige.
- El resultado es un **borrador editable**: nada se guarda hasta que el usuario confirma.

Cómo quedó implementado (`src/ai/`, pantalla `src/app/ai.tsx`):
- **Tolerante con la respuesta:** acepta texto alrededor, bloques de código, comas sobrantes y comillas tipográficas; claves en español o inglés (`series`/`sets`, `descanso_s`/`rest`…); reps como `"6-8"`, `"6–8"` o `8`; descanso como `90`, `"2 min"` o `"1:30"`. También acepta una sola rutina o una lista de rutinas sin programa.
- **Reconocimiento:** por `id` exacto; si la IA puso el id de una máquina de marca, se toma su ejercicio y esa máquina; si no, por `nombre` exacto. Lo que no se reconoce se marca en rojo con hasta 4 parecidos (búsqueda del catálogo, palabra a palabra si hace falta) o «Quitar». No se puede guardar con ejercicios sin resolver.
- **Máquinas en el catálogo exportado:** solo con «Mi gimnasio» activo, donde son pocas y existen de verdad; la IA puede indicarlas con `maquina`.
- **Guardado:** siempre se crean las rutinas; con varias (o si la IA puso nombre de programa) también un `program` con `source: 'ai'` y un día por rutina, que pasa a ser el actual si no tenías uno. Con una sola rutina, queda suelta y se abre en el editor. El RPE se guarda en `routine_items.target_rpe`.
- **Tu contexto** (`settings.aiProfile`) se recuerda entre usos.
- **Programas:** el día que toca es el siguiente al último entreno terminado **empezado desde ese programa** (`workouts.program_day_id`); vuelve al principio al acabar. Cada programa lleva su propio progreso, y empezar una rutina suelta no mueve ninguno. Hoy muestra solo el programa actual (`settings.currentProgramId`).

**Exportar para análisis:** JSON completo y Markdown legible del historial, para que el usuario se lo pase a su IA o lo abra en sus herramientas.

**Futuro:** un servidor MCP en el servidor autoalojable (§5), para que Claude Desktop u otros clientes consulten los datos directamente.

## 5. Sincronización autoalojable (opcional)

**Protocolo abierto y documentado.** Cualquier servidor que lo implemente sirve:
- `POST /v1/push`: lote de filas cambiadas `{ table, row }`. El servidor aplica «gana la última escritura» según el HLC de `updated_at`.
- `GET /v1/pull?since=<cursor>`: filas cambiadas desde el cursor, más el cursor nuevo.
- `GET /v1/health`: versión del protocolo.
- Autenticación con un token de dispositivo (`Authorization: Bearer`).

**Servidor de referencia:**
- Un contenedor Docker con Node + Hono + SQLite, que corre en un VPS barato, una Raspberry Pi o un NAS.
- Un solo usuario por instancia, o pocos (familia o amigos).
- Si alguien sí quiere ofrecerlo a otros, puede usar Postgres en vez de SQLite.

**Emparejamiento:** el servidor muestra un QR con su URL y un token, la app lo escanea, y a partir de ahí sube la cola local (outbox) y descarga los cambios.

**Por qué funciona bien:** los entrenos casi siempre se añaden y rara vez se editan, así que los conflictos reales son raros. Y como los datos son de un solo usuario, «gana la última escritura» por fila basta.

## 6. Análisis (modo análisis, se activa en ajustes)

Todo se calcula en SQLite, en el dispositivo:
- e1RM por serie (Epley: `peso × (1 + reps / 30)`, solo series efectivas) y su curva por ejercicio y máquina, con los récords marcados.
- Series semanales por músculo (el músculo principal cuenta 1 y el secundario 0,5), comparadas con un rango orientativo.
- Tonelaje, frecuencia, duración y adherencia (series planificadas frente a hechas).
- Peso corporal desde Health Connect o HealthKit.
- Gráficas con `victory-native` (Skia).

## 7. Importar y exportar

- **CSV y XLSX** con SheetJS, en el dispositivo. Hay que instalarlo desde el CDN oficial de SheetJS, porque el paquete de npm está desactualizado.
- **Formato largo** (una fila por serie): `fecha, gimnasio, entreno, ejercicio, marca, máquina, serie, tipo, peso_kg, reps, rpe, notas`.
- **El XLSX lleva hojas separadas:** Rutinas, Entrenos, Récords y Peso corporal.
- **Importar desde Strong y Hevy** (CSV), emparejando los nombres de ejercicio con FTS y sinónimos. El usuario confirma los dudosos.
- **Copia completa:** `.swbackup`, que restaura todo.

## 8. Catálogo de máquinas

**Marcas iniciales:**
- Life Fitness, con sus marcas Hammer Strength y Cybex.
- Matrix.
- Technogym.
- Precor.
- Panatta.
- IRONSIDE (Canadá).

Se amplía con contribuciones de la comunidad.

**Cadenas:** sirven como atajo para precargar marcas probables, y el usuario ajusta a su sede.
- **Smart Fit:** tiene un acuerdo documentado con Matrix (2020), pero el equipo varía por sede.
- **Anytime Fitness:** cada franquicia elige su proveedor.

**Fuentes de datos:**
- Nombres y modelos tomados de las páginas públicas de cada fabricante, cargados a mano.
- **Sin fotos de fabricantes**, que tienen derechos de autor. Se usan pictogramas propios en el estilo de la app.

**Repositorio del catálogo:**
- Un archivo JSON por marca, validado con un JSON Schema en CI.
- Cada versión de la app incluye el catálogo de su fecha.

**Base de ejercicios:** se parte de [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (unos 800 ejercicios), traducido al español. Antes de usarla, hay que confirmar que su licencia es compatible con la del catálogo.

## 9. Fases

1. **Base local** (**hecha**; falta verificar el catálogo de máquinas, ver README):
   - SQLite + Drizzle con el modelo nuevo.
   - Catálogo de ejercicios en español, con marcas y máquinas iniciales.
   - FTS5, filtros de marca y «Mi gimnasio».
   - Migración automática desde el JSON de AsyncStorage actual.
2. **«Usa tu propia IA»** (**hecha**; falta probarla con respuestas reales de varias IA en el teléfono): copiar contexto, pegar rutina, programas de varios días.
3. **Análisis e intercambio de datos:** modo análisis, CSV/XLSX/JSON, importar desde Strong y Hevy, `.swbackup`.
4. **Salud:** Health Connect y HealthKit. Requieren builds de desarrollo con EAS.
5. **Sincronización autoalojable:** protocolo, servidor de referencia en Docker y emparejamiento por QR.
6. **Más adelante:** Strava, servidor MCP y búsqueda semántica en el teléfono.

Cada fase deja la app usable. La interfaz simple no cambia: lo nuevo aparece al crear rutinas, en el catálogo o en el modo análisis.

### Hecho además de lo planeado

- **Rutinas completas:** crear, editar con borrador (Guardar y Descartar), duplicar y borrar. Los objetivos de la rutina (series, reps, descanso) se aplican al entreno.
- **Estilos con NativeWind:** los colores del tema son variables CSS que la raíz cambia según el tema activo.
- **Ajustes:** tema (Sistema, Claro, Oscuro) y unidades por defecto (kg o lb). El peso se guarda siempre en kg y cada ejercicio recuerda la unidad que usaste.
- **Tarjeta para compartir al terminar un entreno** (adelanta parte de la fase 3): figura en matriz de puntos de la zona trabajada, formatos y marcos sobre foto, compartir y guardar en galería.

El detalle de lo pendiente está en [ESTADO.md](ESTADO.md).
