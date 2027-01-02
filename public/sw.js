const CACHE = 'angola-ia-v2';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((c) => c.add('/')));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  // Conteúdo partilhado a partir de outra app
  if (request.method === 'POST' && url.pathname === '/partilhar') {
    event.respondWith(
      (async () => {
        const form = await request.formData();
        const cache = await caches.open('partilha');
        const text = ['title', 'text', 'url'].map((k) => form.get(k)).filter(Boolean).join('\n');
        await cache.put('/texto', new Response(text));
        const image = form.get('image');
        if (image && image.size) await cache.put('/imagem', new Response(image));
        return Response.redirect('/?partilha=1', 303);
      })()
    );
    return;
  }

  // Rede primeiro; sem internet usa a última cópia. A API nunca é guardada.
  if (request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const saved = await caches.match(request);
        if (saved) return saved;
        return request.mode === 'navigate' ? caches.match('/') : Response.error();
      })
  );
});

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || 'Angola IA', {
      body: data.body,
      icon: '/icon-192.png',
      vibrate: [200, 100, 200],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow('/'));
});
