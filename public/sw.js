// Service worker mínimo: tudo vem da rede; sem ligação, mostra um aviso.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response('<meta charset="utf-8"><p>Sem ligação à internet.</p>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
    )
  );
});
