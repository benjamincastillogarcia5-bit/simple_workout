// Proxy de desarrollo para probar la versión web.
// expo-sqlite en web necesita SharedArrayBuffer, y el navegador solo lo habilita si la página
// llega con los encabezados COOP/COEP. El servidor de Expo no los pone en el HTML, así que este
// proxy los añade a todas las respuestas. Uso: `npx expo start --web` y luego `node scripts/web-coi-proxy.mjs`.
import http from 'node:http';

// Los puertos también se pueden pasar como argumentos: `node scripts/web-coi-proxy.mjs 8084 8083`.
const PORT = Number(process.argv[2] ?? process.env.PORT ?? 8082);
const TARGET = Number(process.argv[3] ?? process.env.TARGET_PORT ?? 8081);

http
  .createServer((req, res) => {
    const upstream = http.request(
      { host: 'localhost', port: TARGET, path: req.url, method: req.method, headers: { ...req.headers, host: `localhost:${TARGET}` } },
      (up) => {
        res.writeHead(up.statusCode ?? 502, {
          ...up.headers,
          'cross-origin-embedder-policy': 'credentialless',
          'cross-origin-opener-policy': 'same-origin',
        });
        up.pipe(res);
      },
    );
    upstream.on('error', (e) => {
      res.writeHead(502, { 'content-type': 'text/plain' });
      res.end(`No se pudo conectar con Expo en el puerto ${TARGET}: ${e.message}`);
    });
    req.pipe(upstream);
  })
  .listen(PORT, () => console.log(`Proxy COOP/COEP en http://localhost:${PORT} → ${TARGET}`));
