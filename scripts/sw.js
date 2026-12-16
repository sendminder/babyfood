const prefix = 'hanip-v1-' + self.registration.scope + '-'
const current = prefix + '__VERSION__'
const files = [/*__FILES__*/]
const urls = files.map((file) => new URL(file, self.registration.scope).href)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(current)
      .then((cache) => cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })))),
  )
})
// Leave a new worker waiting while an editor might be open in an older version.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== current) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return
  const target = req.mode === 'navigate' ? new URL('index.html', self.registration.scope).href : req.url
  if (!urls.includes(target)) return
  event.respondWith(caches.open(current).then(async (cache) => (await cache.match(target)) || fetch(req)))
})
