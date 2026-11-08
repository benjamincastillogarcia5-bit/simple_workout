const palette = require('./src/theme/palette.json');

// "#D71920" → "215 25 32", el formato que necesita `rgb(var(--color-x) / <alpha-value>)`.
const triplet = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

const colorVars = (scheme) =>
  Object.fromEntries(Object.entries(palette[scheme]).map(([name, hex]) => [`--color-${name}`, triplet(hex)]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // No usamos variantes `dark:`: el tema lo ponen las variables de color de la raíz (src/theme).
  // Con 'media', NativeWind lanza un error en web cuando algo cambia la clase de <html>.
  darkMode: 'class',
  theme: {
    extend: {
      // Los colores salen de variables: la raíz de la app las cambia según el tema claro u oscuro.
      colors: Object.fromEntries(
        Object.keys(palette.dark).map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`]),
      ),
      // Doto sustituye a NDot (solo números y logotipo); Space Grotesk sustituye a NType82.
      fontFamily: {
        dot: ['Doto_700Bold'],
        grotesk: ['SpaceGrotesk_400Regular'],
        'grotesk-medium': ['SpaceGrotesk_500Medium'],
        'grotesk-bold': ['SpaceGrotesk_700Bold'],
      },
      fontSize: {
        caption: ['13px', { lineHeight: '18px' }],
        body: ['15px', { lineHeight: '21px' }],
        label: ['15px', { lineHeight: '20px' }],
        subhead: ['18px', { lineHeight: '23px' }],
        title: ['28px', { lineHeight: '28px', letterSpacing: '-0.6px' }],
        display: ['44px', { lineHeight: '40px', letterSpacing: '-1.2px' }],
        'dot-m': ['28px', { lineHeight: '32px' }],
        'dot-s': ['40px', { lineHeight: '44px' }],
        'dot-l': ['96px', { lineHeight: '96px' }],
      },
      spacing: {
        gutter: '20px',
      },
    },
  },
  plugins: [
    // Valores por defecto (tema oscuro) para cualquier vista fuera de la raíz, como en web antes de montar.
    ({ addBase }) => addBase({ ':root': colorVars('dark') }),
  ],
};
