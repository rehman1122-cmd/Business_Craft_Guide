import { readFileSync } from 'node:fs'
import { it } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'

const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
function worker() {
  const origin = 'https://test.invalid'
  const callbacks = {},
    written = [],
    removed = []
  const cache = { put: async (r) => written.push(new URL(r.url).pathname), match: async () => undefined }
  const caches = {
    open: async () => cache,
    keys: async () => ['bcg-cache-previous', 'other-app'],
    delete: async (key) => removed.push(key),
  }
  const self = {
    location: { origin },
    addEventListener: (name, cb) => (callbacks[name] = cb),
    clients: { claim: async () => {} },
  }
  const fetch = async (request) =>
    new Response('page', { headers: { 'Cache-Control': request.cacheHeader || 'public' } })
  vm.runInNewContext(source, { self, URL, Response, fetch, caches })
  async function request(path, cacheHeader, authorized = false) {
    let result
    callbacks.fetch({
      request: {
        url: origin + path,
        method: 'GET',
        mode: 'navigate',
        cacheHeader,
        headers: new Headers(authorized ? { Authorization: 'example' } : {}),
      },
      respondWith: (value) => (result = value),
    })
    await result
    await Promise.resolve()
    return result !== undefined
  }
  return { written, removed, request, activate: () => callbacks.activate({ waitUntil: (value) => value }) }
}
it('only removes old caches owned by this application', async () => {
  const w = worker()
  await w.activate()
  assert.deepEqual(w.removed, ['bcg-cache-previous'])
})
it('excludes private pages, survey links, account responses and query strings from offline storage', async () => {
  const w = worker()
  assert.equal(await w.request('/api/users'), false)
  assert.equal(await w.request('/toolkits', undefined, true), false)
  for (const path of ['/app/admin', '/survey/example', '/toolkits?view=1']) await w.request(path)
  await w.request('/assets/sample.js', 'private, no-store')
  await w.request('/toolkits')
  await w.request('/assets/style.css')
  assert.deepEqual(w.written, ['/toolkits', '/assets/style.css'])
})
