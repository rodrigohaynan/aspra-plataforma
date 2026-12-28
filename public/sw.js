// Service worker simples: abre o app sem internet com a última versão carregada.
const CACHE = 'aspra-plataforma-v5';
// Imagens públicas (notícias e parceiros) do Supabase Storage: guardadas no aparelho, para não baixar de novo.
const MIDIA = 'aspra-midia-v1';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest', './brand/brasao-contorno-256.png', './brand/cartao-verde-frente.webp', './brand/cartao-verde-verso.webp'])));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== MIDIA).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === 'GET' && !req.headers.has('range') && url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/storage/v1/object/public/')) {
    e.respondWith(
      caches.open(MIDIA).then((c) =>
        // Pede com CORS: sem isso a resposta da imagem vem "opaca" (ok = false) e nunca era guardada.
        c.match(req.url, { ignoreVary: true }).then((hit) => hit || fetch(req.url, { mode: 'cors', credentials: 'omit' }).catch(() => fetch(req)).then((res) => {
          if (res.ok) {
            c.put(req.url, res.clone());
            c.keys().then((ks) => ks.length > 200 && c.delete(ks[0]));
          }
          return res;
        })),
      ),
    );
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin || /^\/(noticias|parceiros)\/[^/]+/.test(url.pathname)) return;
  const baixar = () => fetch(req).then((res) => {
    if (res.status === 200) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
    }
    return res;
  });
  // Arquivos do programa têm código no nome e nunca mudam: abrem direto do aparelho, sem esperar a internet.
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || baixar()));
    return;
  }
  // Brasão, carteirinha e artes dos parceiros: mostra a cópia do aparelho e atualiza por trás para a próxima vez.
  if (/^\/(brand|artes-parceiros)\//.test(url.pathname) && !req.headers.has('range')) {
    const nova = baixar();
    e.waitUntil(nova.catch(() => undefined));
    e.respondWith(caches.match(req).then((hit) => hit || nova));
    return;
  }
  // Página: internet primeiro, para receber as atualizações; sem conexão, a cópia do aparelho.
  e.respondWith(
    baixar()
      .catch(() => caches.match(req).then((r) => r || caches.match('./index.html'))),
  );
});
// Avisos no celular: o texto vem pronto do servidor (função avisar-celular).
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* aviso sem conteúdo */ }
  e.waitUntil(self.registration.showNotification(d.titulo || 'ASPRA-MS', { body: d.texto || '', icon: '/brand/icon-192.png', data: { link: d.link || '/#/associado' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const destino = new URL(e.notification.data?.link || '/#/associado', self.location.origin);
  if (destino.origin === self.location.origin) e.waitUntil(self.clients.openWindow(destino.href));
});
