import { it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { api } from '../src/api.js'
const original = Object.getOwnPropertyDescriptors(globalThis)
let store, events
beforeEach(() => {
  store = new Map([
    ['bcg_session', 'first'],
    ['bcg_token', 'previous'],
    ['bcg_refresh_token', 'current'],
  ])
  events = []
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  })
  globalThis.window = { dispatchEvent: (e) => events.push(e.type) }
})
afterEach(() => {
  for (const key of ['localStorage', 'window', 'fetch']) {
    if (original[key]) Object.defineProperty(globalThis, key, original[key])
    else delete globalThis[key]
  }
})
const json = (status, data = {}) => new Response(JSON.stringify(data), { status })
it('shares one renewal between simultaneous requests', async () => {
  let renewals = 0
  globalThis.fetch = async (path, opts) => {
    if (path.endsWith('/refresh')) {
      renewals++
      return json(200, { token: 'next', refreshToken: 'rotated' })
    }
    return opts.headers.Authorization === 'Bearer next' ? json(200, { ok: true }) : json(401)
  }
  const results = await Promise.all([api('/demo'), api('/demo')])
  assert.deepEqual(results, [{ ok: true }, { ok: true }])
  assert.equal(renewals, 1)
  assert.deepEqual(events, ['bcg:token_refreshed'])
})
it('ignores a delayed session renewal after logout', async () => {
  globalThis.fetch = async (path) => {
    if (!path.endsWith('/refresh')) return json(401)
    store.clear()
    return json(200, { token: 'late', refreshToken: 'late' })
  }
  await assert.rejects(api('/demo'), /session changed/)
  assert.equal(store.size, 0)
  assert.deepEqual(events, [])
})
it('does not replay a previous account request after switching accounts', async () => {
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    store.set('bcg_session', 'second')
    store.set('bcg_token', 'new-account')
    return json(401)
  }
  await assert.rejects(api('/demo', { method: 'POST', body: { label: 'first' } }), /session changed/)
  assert.equal(calls, 1)
  assert.equal(store.get('bcg_token'), 'new-account')
  assert.deepEqual(events, [])
})
it('preserves the session on a temporary renewal outage', async () => {
  globalThis.fetch = async (path) => json(path.endsWith('/refresh') ? 503 : 401)
  await assert.rejects(api('/demo'), /renew/)
  assert.equal(store.get('bcg_token'), 'previous')
  assert.deepEqual(events, [])
})
