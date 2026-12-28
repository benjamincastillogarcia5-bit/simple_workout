<div align="center">

# Simple Workout

**Anota tu serie. Descansa. Sigue.**

Registra tus entrenos de fuerza sin cuentas, sin anuncios y sin internet.<br>
App libre con estilo Nothing. Tus datos se quedan en tu teléfono.

<br>

<img src="docs/capturas/hoy.png" width="30%" alt="Pantalla Hoy con el entreno que toca y el botón Empezar">
&nbsp;
<img src="docs/capturas/entreno.png" width="30%" alt="Entreno en curso: 60 kg por 10 repeticiones en matriz de puntos">
&nbsp;
<img src="docs/capturas/compartir.png" width="30%" alt="Tarjeta para compartir con la figura del ejercicio y los datos del entreno">

</div>

## Por qué existe

Entre serie y serie solo necesitas ajustar el peso, contar las repeticiones y tocar un botón. Simple Workout hace eso, y cada pantalla tiene un solo propósito.

## Qué puedes hacer

- **Abrir y entrenar.** «Hoy» te muestra el entreno que toca y un botón para empezar.
- **Registrar cada serie en segundos.** La app rellena lo que hiciste la última vez. Usa kg o lb, y cada ejercicio recuerda su unidad.
- **Descansar con cuenta atrás.** Empieza sola al terminar la serie, y puedes ajustarla o saltarla.
- **Organizar tus rutinas en programas.** La app sabe qué día sigue.
- **Encontrar ejercicios rápido.** Hay 84 en español; búscalos por nombre, músculo o máquina, y filtra por lo que tiene tu gimnasio.
- **Compartir tu entreno.** Crea una tarjeta con la zona que trabajaste o ponle un marco a tu foto.

## Usa tu propia IA

<img src="docs/capturas/ia.png" width="30%" align="right" alt="Formulario para pedir una rutina a tu propia IA">

Pídele una rutina a ChatGPT, Claude, Gemini o a una IA local:

1. Cuéntale a la app tu objetivo, tus días y tu nivel.
2. Copia el texto que prepara y pégalo en tu IA.
3. Pega la respuesta en la app, revísala y guárdala.

La app comprueba cada ejercicio contra su catálogo y te propone parecidos si alguno no existe. Tú copias y pegas el texto, así que no hace falta una clave de API ni pasa por ningún servidor nuestro.

<br clear="right">

## Tus datos son tuyos

- Todo se guarda en tu teléfono, en una base de datos SQLite.
- No hay cuentas, anuncios, analíticas ni servidor.
- Funciona completa sin conexión.

## Pruébala

Todavía no está en las tiendas. Para ejecutarla necesitas [Node.js](https://nodejs.org):

```bash
git clone https://github.com/benjamincastillogarcia5-bit/simple_workout.git
cd simple_workout
npm install
npx expo start
```

Escanea el código QR con [Expo Go](https://expo.dev/go) en tu teléfono. En Android, guardar directo en la galería solo funciona con la app instalada. La versión web necesita un paso más, explicado en [DESARROLLO.md](DESARROLLO.md#probar-en-web).

## Qué sigue

- [ ] Crear tus propios ejercicios
- [ ] Importar entrenos de Liftoff, Strong y Hevy
- [ ] Exportar a CSV, XLSX y JSON, y copias de seguridad
- [ ] Análisis: récords, 1RM estimado y volumen por músculo
- [ ] Conexión con Health Connect y HealthKit

El detalle está en [ESTADO.md](ESTADO.md).

## Por dentro

Hecha con Expo, React Native, TypeScript, SQLite con Drizzle y NativeWind.

| Archivo | Qué encontrarás |
| --- | --- |
| [DESARROLLO.md](DESARROLLO.md) | Stack completo, estructura del código y cómo probar |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Decisiones, modelo de datos y fases |
| [DESIGN.md](DESIGN.md) | Colores, tipografía y principios visuales |
| [ESTADO.md](ESTADO.md) | Qué está hecho y qué falta |
| [AGENTS.md](AGENTS.md) | Reglas para agentes de IA que trabajen en el código |

## Licencia

[MIT](LICENSE). Úsala, modifícala y compártela.

<sub>Proyecto independiente, sin relación con Nothing Technology ni con las marcas de gimnasio que aparecen en el catálogo.</sub>
