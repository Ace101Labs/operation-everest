// Small rules from the 2026-12-25 review: the "run on my computer" end marker, the sync body guard,
// empty checks never pass in the web/react engines, and no "See result" while a death is pending.
// Plain Node, no browser. Usage: node scripts/check-review-fixes.mjs (exit 1 on any failure)
import { readFileSync } from 'node:fs'
globalThis.window = { dispatchEvent() {} }
let bad = 0
const ok = (name, yes) => { if (!yes) { bad++; console.error('✗ ' + name) } }

// 6. heredoc end marker is never a line of the code
{
  const { terminalCommand } = await import('../src/runner.js')
  const code = 'console.log(1)\nEVEREST\nconsole.log(2)'
  const lines = terminalCommand('a.js', code).split('\n')
  const tag = lines.find(l => l.includes("<<'")).match(/<<'([^']+)'/)[1]
  ok('the end marker is not a line of the code', !code.split('\n').includes(tag))
  ok('the heredoc closes once, after the code', lines.filter(l => l === tag).length === 1 && lines.indexOf(tag) > lines.indexOf('console.log(2)'))
  ok('normal code still uses EVEREST', terminalCommand('a.js', 'x').includes("<<'EVEREST'"))
}

// 5. a null / non-object body is a 400, not a 503
{
  const { default: handler } = await import('../api/sync.js')
  const id = 'a'.repeat(64)
  for (const body of ['null', 'true', '5', '"x"']) {
    const r = { code: 0, status(c) { r.code = c; return r }, json() { return r }, setHeader() {} }
    await handler({ method: 'PUT', url: '/api/sync?id=' + id, query: { id }, headers: { 'x-real-ip': 't' + body }, body }, r)
    ok(`PUT body ${body} -> 400`, r.code === 400)
  }
}

// 3. web and react engines: no checks is not a pass
{
  const src = readFileSync(new URL('../src/Engines.jsx', import.meta.url), 'utf8')
  const bare = src.match(/if \(items\.every\(x => x\.ok\)\) onPass/g) || []
  const guarded = src.match(/if \(items\.length && items\.every\(x => x\.ok\)\) onPass/g) || []
  ok('no engine passes on an empty report', bare.length === 0 && guarded.length >= 2)
}

// 2. Stage.jsx: a pending death blocks next()
{
  const src = readFileSync(new URL('../src/Stage.jsx', import.meta.url), 'utf8')
  const nextFn = src.slice(src.indexOf('const next = () => {'))
  ok('next() returns early while a death is pending', /^const next = \(\) => \{\s*if \(dying\.current\) return/.test(nextFn))
  ok('all three deaths set the flag', (src.match(/dying\.current = true; setTimeout\(\(\) => setDead\(/g) || []).length === 3)
}

// Second batch (review fixes 2): source-level rules, no browser
{
  const rd = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')
  const own = rd('OwnStage.jsx'), pack = rd('Pack.jsx'), chase = rd('Chase.jsx'), quick = rd('Quick.jsx'), climb = rd('Climb.jsx'), mtn = rd('Mountain.jsx')
  ok('OS1: an edit clears the passed snapshot', /onChange=\{v => \{[^}]*setPassed\(null\)/.test(own))
  ok('OS2: saved files sit over the starter files', /\.\.\.kit\.starter, \.\.\.\(files \|\| \{\}\)/.test(own))
  ok('OS3: run has a busy guard and a catch', /if \(running\) return/.test(own) && /catch \(e\)/.test(own) && /finally \{ setRunning\(false\)/.test(own))
  ok('PK2: roundRect is feature-detected, no bare call', !/g\.roundRect\(/.test(pack.replace(/g\.roundRect \?[^\n]*\n/, '')) && /g\.roundRect \?/.test(pack))
  ok('PK2: the blob URL is revoked', /revokeObjectURL/.test(pack))
  ok('CH1: Chase guards a short pool', /items\.length < ROUND\) return/.test(chase))
  ok('Chase timeouts are cleared on unmount', /clearTimeout\(timer\.current\)/.test(chase) && (chase.match(/timer\.current = setTimeout/g) || []).length === 2)
  ok('Q1: Storm guards a short pool', /qs\.length < 3\) return/.test(quick))
  ok('Climb: the landing timeout is cleared on unmount', /clearTimeout\(end\)/.test(climb))
  ok('Mountain: dead LABEL.blocked is gone', !/blocked:/.test(mtn))
}

if (bad) { console.error(`check-review-fixes: ${bad} failed`); process.exit(1) }
console.log('check-review-fixes: ok')
