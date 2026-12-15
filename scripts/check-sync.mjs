// Device sync: unlinking (or erasing) while a sync is running must stick, and a full
// storage must not turn a good sync into a failed one.
import assert from 'node:assert/strict'

const store = new Map()
let full = false
globalThis.localStorage = {
  getItem: k => store.get(k) ?? null,
  setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); store.set(k, v) },
  removeItem: k => store.delete(k),
}
const { getLink, linkWith, newCode, syncNow, unlink } = await import('../src/sync.js')

// A stand-in server: holds saves in memory and can run something mid-request.
let cloud = new Map(), puts = 0, during = {}
const reply = (status, body) => ({ ok: status < 400, status, json: async () => body })
globalThis.fetch = async (url, { method = 'GET', body } = {}) => {
  const id = new URL(url, 'http://x').searchParams.get('id')
  during[method]?.()
  if (method === 'GET') return cloud.has(id) ? reply(200, cloud.get(id)) : reply(404)
  puts++
  cloud.set(id, { data: JSON.parse(body).data, etag: String(puts) })
  return reply(200, { etag: String(puts) })
}
const save = xp => ({ stages: {}, xp, settings: { name: 'Test' } })
const fresh = async () => { store.clear(); cloud = new Map(); puts = 0; during = {}; full = false; await linkWith(newCode()) }

await fresh()
await syncNow(save(5))
assert.equal(puts, 1, 'a normal sync saves')
assert.ok(getLink().last, 'a normal sync records when it ran')

await fresh(); during.GET = unlink
let mine = save(5)
assert.equal(await syncNow(mine), mine, 'unlinked mid-read: this device keeps its own progress')
assert.equal(getLink(), null, 'unlinked mid-read: stays unlinked')
assert.equal(puts, 0, 'unlinked mid-read: nothing is sent')

await fresh(); during.PUT = unlink
mine = save(5)
assert.equal(await syncNow(mine), mine, 'unlinked mid-save: this device keeps its own progress')
assert.equal(getLink(), null, 'unlinked mid-save: stays unlinked')

await fresh(); const other = newCode(); during.PUT = () => linkWith(other)
await syncNow(save(5))
assert.equal(getLink().code, other, 'linked to another code mid-save: the new code stays')

await fresh(); full = true
await syncNow(save(5))
assert.equal(puts, 1, 'full storage: the sync still finishes')

console.log('Sync check OK: unlinking sticks, and a full storage does not fail a sync.')
