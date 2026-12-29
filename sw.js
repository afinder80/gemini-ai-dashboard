const CACHE_NAME = 'gemini-ai-trade-v8';
const SHELL = ['./', './index.html', './manifest.json', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (
    url.hostname.endsWith('supabase.co') ||
    url.pathname.includes('/rest/v1/') ||
    url.pathname.includes('/auth/v1/')
  ) {
    return;
  }
  const isJsonFeed = url.pathname.endsWith('.json') && !url.pathname.endsWith('/manifest.json');
  const isNetworkFirst =
    event.request.mode === 'navigate' ||
    isJsonFeed ||
    url.pathname.endsWith('/index.html') ||
    url.pathname === '/' ||
    url.pathname.endsWith('/');
  if (isNetworkFirst) {
    let fetchTarget = url.href;
    if (isJsonFeed) {
      const fetchUrl = new URL(url.href);
      fetchUrl.searchParams.set('v', String(Date.now()));
      fetchTarget = fetchUrl.href;
    }
    event.respondWith(
      fetch(fetchTarget, { cache: isJsonFeed ? 'no-store' : 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
