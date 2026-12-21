// Service worker: o app abre e funciona para consulta sem internet.
// Ao instalar, baixa todas as telas do build (precache.json). Cada publicação tem versão própria (?v=).
const VERSAO = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = 'aspra-app-' + VERSAO;
// Imagens públicas (notícias e parceiros) do Supabase Storage: guardadas no aparelho, para não baixar de novo.
const MIDIA = 'aspra-midia-v1';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      let lista = ['./', './index.html', './manifest.webmanifest'];
      try {
        const r = await fetch('./precache.json', { cache: 'no-store' });
        if (r.ok) lista = (await r.json()).arquivos;
      } catch { /* sem lista: guarda só o básico */ }
      // um arquivo que falhar não impede a instalação
      await Promise.all(lista.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => undefined)));
    }),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== MIDIA).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === 'GET' && url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/storage/v1/object/public/')) {
    e.respondWith(
      caches.open(MIDIA).then((c) =>
        c.match(req).then((hit) => hit || fetch(req).then((res) => {
          if (res.ok) {
            c.put(req, res.clone());
            c.keys().then((ks) => ks.length > 200 && c.delete(ks[0]));
          }
          return res;
        })),
      ),
    );
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin || /^\/(noticias|parceiros)\/[^/]+/.test(url.pathname)) return;
  // Arquivos com hash no nome (assets/) nunca mudam: vêm direto do aparelho.
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  // Demais: internet primeiro, cópia do aparelho se estiver sem conexão.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
  );
});
