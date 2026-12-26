// Hace dos cosas: que la página funcione sin conexión y que el procesador pueda usar varios hilos.
// Los navegadores solo comparten memoria entre hilos con estas dos cabeceras, y GitHub Pages no las pone.
const STORE = 'neuralforge-pagina-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith((async () => {
    const model = /\/(modelos|neuralforge3d-forma)\//.test(url.pathname); // esos los guarda trabajo.js
    let answer;
    try {
      answer = await fetch(request);
      if (answer.ok && answer.status === 200 && !model) (await caches.open(STORE)).put(request, answer.clone());
    } catch (error) {
      answer = await caches.match(request, { ignoreSearch: true });
      if (!answer) throw error;
    }
    const headers = new Headers(answer.headers);
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    headers.set('Cross-Origin-Resource-Policy', 'same-origin');
    return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
  })());
});
