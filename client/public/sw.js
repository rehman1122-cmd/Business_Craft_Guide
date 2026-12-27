const CACHE_NAME = 'bcg-cache-__BUILD_HASH__'
const APP_SHELL = ['/', '/toolkits', '/manifest.webmanifest', '/favicon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith('bcg-cache-') && key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Never cache authenticated or dynamic API payloads in the static service worker
  if (url.pathname.startsWith('/api/') || request.headers.has('Authorization')) return

  // Network-first with offline cache fallback for HTML navigation and bundled calculator assets
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (
          response.ok &&
          !url.search &&
          !/no-store|private/i.test(response.headers.get('Cache-Control') || '') &&
          (url.pathname.startsWith('/assets/') || APP_SHELL.includes(url.pathname))
        ) {
          const clone = response.clone()
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, clone))
            .catch(() => {})
        }
        return response
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME)
        const cached = await cache.match(request)
        if (cached) return cached
        if (request.mode === 'navigate') {
          return (
            (await cache.match('/')) || (await cache.match('/toolkits')) || new Response('Offline', { status: 503 })
          )
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' })
      })
  )
})
