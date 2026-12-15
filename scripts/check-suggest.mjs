// The suggestion box must stay quick whatever is posted at it. The text clean-up uses
// patterns that slow down with the square of the length, so the length has to be cut first.
// Needs no internet: with no store token the save fails at once, after the clean-up has run.
for (const k of Object.keys(process.env)) if (/^(BLOB|VERCEL)_/.test(k)) delete process.env[k]
globalThis.fetch = async () => { throw new Error('no network in tests') }
const { default: handler } = await import('../api/suggest.js')

let fail = 0, n = 0
const expect = (label, ok, detail = '') => { if (!ok) { fail++; console.error(`FAIL: ${label} ${detail}`) } }
async function post(body) {
  const out = { status: 0, body: null }
  const res = { setHeader() {}, status(s) { out.status = s; return res }, json(b) { out.body = b; return res }, end() { return res } }
  const t = performance.now()
  await handler({ url: '/api/suggest', method: 'POST', headers: { 'x-real-ip': `test-${n++}` }, body }, res)
  return { ...out, took: performance.now() - t }
}

for (const [label, text] of [['one long word', 'a'.repeat(60000)], ['a wall of spaces', `x${' '.repeat(60000)}x`]]) {
  const inText = await post({ kind: 'bug', text, ms: 5000 })
  expect(`${label} in the message is handled quickly`, inText.took < 500, `(${Math.round(inText.took)} ms)`)
  const inWhere = await post({ kind: 'bug', text: 'a normal message here', where: text, ms: 5000 })
  expect(`${label} in the place is handled quickly`, inWhere.took < 500, `(${Math.round(inWhere.took)} ms)`)
}
for (const body of ['null', '[]', '"hi"', '7', null]) {
  let r
  try { r = await post(body) } catch (e) { r = { status: `threw ${e.message}` } }
  expect(`a body of ${body} gets a normal answer`, [204, 400].includes(r.status), `(${r.status})`)
}
expect('a short message is still refused', (await post({ text: 'hi', ms: 5000 })).status === 400)
expect('a form sent too fast is still dropped quietly', (await post({ text: 'a normal message here', ms: 10 })).status === 204)
expect('a normal message still reaches the store', (await post({ text: 'a normal message here', ms: 5000 })).status === 503)

if (fail) process.exit(1)
console.log('check-suggest: ok')
