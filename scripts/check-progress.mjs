// Game rules with no other check: the climb's unlock order, streaks, points, what a failed challenge
// knocks back, what a pasted save may contain, badge and gear wiring, quiz shuffling, arrival times,
// and how a run is graded. Plain Node, no browser. Each rule is checked against real content (camps.js)
// or a small hand-built case, so a change that breaks the rule fails here.
// Usage: node scripts/check-progress.mjs   (exit 1 on any failure)

// Browser storage for the modules below (they only touch it inside functions). In-memory is enough.
const mem = new Map()
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) }

const { CAMPS, QUESTIONS, ALTS } = await import('../src/content/camps.js')
const P = await import('../src/progress.js')
const { ACHIEVEMENTS, GEAR } = await import('../src/rewards.js')
const { deal } = await import('../src/deal.js')
const { platformOf } = await import('../src/platforms.js')
const { schedule, waiting, spendArrival } = await import('../src/encounters.js')
globalThis.window = { dispatchEvent() {} }
const { grade } = await import('../src/runner.js')
const { safeName } = P

let bad = 0
const ok = (name, yes) => { if (!yes) { bad++; console.error('✗ ' + name) } }
const blank = (o = {}) => ({ stages: {}, xp: 0, streak: { count: 0, last: null }, sessions: [], missed: {}, mastered: {}, journal: {}, events: {}, oxygen: 0, bestStreak: 0, settings: {}, ...o })
const idx = id => CAMPS.findIndex(c => c.id === id)
const isBoss = s => s.type === 'boss'

// 1. The climb. From an empty save, playing only phone pitches in order must open every camp, in turn,
//    and clear it. Computer builds and bonus stages are never required to climb.
{
  const p = blank()
  ok('a new player starts at the trek', P.campStatus(p, 0) === 'open')
  ok('Base Camp is locked for a new player', P.campStatus(p, idx('2')) === 'locked')
  const trek = CAMPS[0]
  ok('the trek is phone pitches only, with at least one', trek.stages.some(s => s.mode === 'phone' && !s.bonus))

  for (let i = 1; i < CAMPS.length; i++) {
    const prev = CAMPS[i - 1]
    if (prev.trek || !prev.stages) continue
    // every phone pitch of the previous camp passed except its boss: the next camp must stay locked
    const almost = blank()
    for (const s of prev.stages) if (!isBoss(s) && !s.bonus) almost.stages[s.id] = { best: 1, passed: true }
    ok(`${CAMPS[i].id}: beating ${prev.id}'s pitches without its boss keeps the next camp locked`, P.campStatus(almost, i) === 'locked')
  }

  let plays = 0
  for (let i = 0; i < CAMPS.length; i++) {
    const c = CAMPS[i]
    if (!c.stages) { ok(`camp ${c.id} has stages`, false); continue }
    while (P.campStatus(p, i) === 'open' && !P.campClear(p, c) && plays < 2000) {
      const s = P.nextPitch(p, c)
      if (!s) break
      ok(`camp ${c.id}: next pitch ${s.id} is open`, P.stageOpen(p, c, s))
      p.stages[s.id] = { best: 1, passed: true, at: new Date().toISOString() }
      plays++
    }
    ok(`camp ${c.id} clears by playing its phone pitches in order`, P.campClear(p, c))
    ok(`camp ${c.id} shows done once cleared`, P.campStatus(p, i) === 'done')
  }
  ok('every phone route camp can be cleared in order', plays > 0 && CAMPS.every(c => P.campClear(p, c)))
  ok('the phone route alone does not finish the full game', !P.score(p).fullDone)
  ok('computer builds left are the only thing open after the phone route', P.buildsLeft(p).length > 0 && P.score(p).phoneDone)
  ok('nothing is left to climb to: upNext is null', P.upNext(p) === null)
}

// 2. Pitch order inside a camp: a pitch opens only after every phone pitch before it. A bonus stage never gates.
{
  const c = CAMPS[idx('2')]
  const phone = c.stages.filter(s => s.mode === 'phone' && !s.bonus)
  ok('Base Camp has at least three phone pitches', phone.length >= 3)
  const p = blank()
  ok('second pitch locked before the first is passed', !P.stageOpen(p, c, phone[1]))
  p.stages[phone[0].id] = { best: 1, passed: true }
  ok('second pitch opens once the first is passed', P.stageOpen(p, c, phone[1]))
  ok('third pitch still locked while the second is not passed', !P.stageOpen(p, c, phone[2]))
  const bonus = c.stages.filter(s => s.bonus)
  const q = blank()
  for (const b of bonus) q.stages[b.id] = { best: 1, passed: true }
  ok('passing bonus stages does not open the next pitch', !P.stageOpen(q, c, phone[1]))
  ok('a passed pitch stays open for practice', P.stageOpen(p, c, phone[0]))
}

// 3. Streaks: the daily run keeps the streak; one missed day can be saved, two cannot.
{
  const d = n => P.addDays(n)
  const s = (last, count, oxygen = 0) => blank({ streak: { count, last }, oxygen })
  ok('yesterday counts: streak stands', P.liveStreak(s(d(-1), 5)) === 5 && !P.streakAtRisk(s(d(-1), 5)))
  ok('today counts: streak stands', P.liveStreak(s(d(0), 5)) === 5)
  ok('one missed day with no saver: at risk and shows 0', P.streakAtRisk(s(d(-2), 5)) && P.liveStreak(s(d(-2), 5)) === 0)
  ok('one missed day with a saver: streak shown', P.liveStreak(s(d(-2), 5, 1)) === 5)
  ok('two missed days: streak gone, not at risk', P.liveStreak(s(d(-3), 5, 3)) === 0 && !P.streakAtRisk(s(d(-3), 5, 3)))
  ok('a streak of 0 is never at risk', !P.streakAtRisk(s(d(-2), 0)))
  const m = (count, last, milestone) => blank({ streak: { count, last }, ...(milestone ? { milestone } : {}) })
  ok('7-day milestone is due on the day it is reached', P.milestoneDue(m(7, d(0))))
  ok('7-day milestone is not due again once celebrated', !P.milestoneDue(m(7, d(0), { n: 7, day: d(0) })))
  ok('a 14-day streak earns its own milestone', P.milestoneDue(m(14, d(0), { n: 7, day: d(-7) })))
  ok('no milestone between multiples of 7', !P.milestoneDue(m(8, d(0))))
  ok('no milestone when the run was not played today', !P.milestoneDue(m(7, d(-1))))
  const dl = (last, count) => blank({ daily: { last, count, best: 3, top: count } })
  ok('daily run: played today or yesterday keeps its count', P.dailyStreak(dl(d(0), 3)) === 3 && P.dailyStreak(dl(d(-1), 3)) === 3)
  ok('daily run: two days missed resets to 0', P.dailyStreak(dl(d(-2), 3)) === 0)
}

// 4. Points: a cleared stage pays its XP times the best score; passed-but-not-cleared pays nothing extra.
{
  const st = { id: 'x', xp: 25 }
  ok('86% of 25 XP pays 22', P.stagePoints(st, { passed: true, best: 0.86 }) === 22)
  ok('a stage not passed pays nothing, even with a score', P.stagePoints(st, { passed: false, best: 0.9 }) === 0)
  ok('no record pays nothing', P.stagePoints(st, undefined) === 0)
  ok('a best score over 100% still pays only the full XP', P.stagePoints(st, { passed: true, best: 1.5 }) === 25)
  ok('grade is null before any quiz is passed', P.score(blank()).grade === null)
  const lesson = CAMPS.flatMap(c => c.stages || []).find(s => s.type === 'learn')
  const g = blank({ stages: { [lesson.id]: { best: 0.9, passed: true } } })
  ok('grade is the average of your best quiz scores', P.score(g).grade === 90)
  ok('points never exceed the game total', P.score(g).points <= P.MAX_POINTS && P.MAX_POINTS === CAMPS.flatMap(c => c.stages || []).reduce((t, s) => t + (s.xp || 0), 0))
  ok('estimate uses the default weekly hours with no sessions', P.estimate(blank()).perWeek === 7 && P.estimate(blank()).measured === false)
}

// 5. A failed challenge knocks you back to the lesson that taught what you missed (or the last lesson before it).
{
  const camp = { stages: [
    { id: 'L1', type: 'learn', teaches: ['loops'] },
    { id: 'L2', type: 'learn', teaches: ['lists'] },
    { id: 'L3', type: 'learn', teaches: ['loops', 'lists'] },
  ] }
  const yeti = { id: 'Y', type: 'yeti' }
  camp.stages.push(yeti)
  ok('knock back to every lesson that teaches a missed idea', JSON.stringify(P.knockBackTargets(camp, yeti, new Set(['loops']))) === '["L1","L3"]')
  ok('no matching idea: knock back to the last lesson before it', JSON.stringify(P.knockBackTargets(camp, yeti, new Set(['none']))) === '["L3"]')
  ok('a challenge with no lesson before it knocks nothing back', P.knockBackTargets({ stages: [yeti] }, yeti, new Set(['loops'])).length === 0)
}

// 6. A save pasted in or synced from another device is checked before it is trusted.
{
  const xp = P.cleanProgress({ xp: 1e12 }).xp
  ok('xp from a pasted save is capped at the game total', xp === P.MAX_POINTS)
  const a = P.cleanProgress({ audit: { token: 'short', url: 'https://x.y' } }).audit || {}
  ok('a short audit token is dropped', a.token === undefined && a.url === undefined)
  ok('a plain http live address is dropped', P.cleanProgress({ live: { url: 'http://evil.example' } }).live === undefined)
  ok('an https live address is kept', P.cleanProgress({ live: { url: 'https://ok.example.com' } }).live?.url === 'https://ok.example.com')
  const st = P.cleanProgress({ stages: { 'bad id!': { best: 1, passed: true }, '2-1': { best: 7, passed: 'yes' } } }).stages
  ok('a stage id with bad characters is dropped', st['bad id!'] === undefined)
  ok('a score above 100% is capped, and passed must be exactly true', st['2-1']?.best === 1 && st['2-1']?.passed === false)
  ok('a saved code key with path characters is dropped', !Object.keys(P.cleanProgress({ code: { '../evil': { code: 'x' } } }).code || {}).length)
  ok('a streak count is never negative', P.cleanProgress({ streak: { count: -4, last: null } }).streak.count === 0)
}

// 7. Terminal file names: nothing may land outside its folder.
{
  for (const good of ['main.js', 'src/app.js', 'a-b/c_d.txt']) ok(`file name ${good} is allowed`, safeName(good))
  for (const bad of ['../x.js', '/etc/passwd', 'a//b', 'a/./b', 'a/../b', 'a\\b.js', 'C:x', 'a\nb', '', 'a/', 'x'.repeat(201)])
    ok(`file name ${JSON.stringify(bad).slice(0, 30)} is refused`, !safeName(bad))
}

// 8. Badges and gear: each one can be earned by the phone route, none is free by accident, and the
//    gear list names badges that exist.
{
  const titles = new Set(ACHIEVEMENTS.map(a => a.title))
  ok('badge ids are unique', new Set(ACHIEVEMENTS.map(a => a.id)).size === ACHIEVEMENTS.length)
  ok('badge titles are unique', titles.size === ACHIEVEMENTS.length)
  const empty = blank()
  for (const a of ACHIEVEMENTS) ok(`badge ${a.id} is not earned by a new player`, a.test(empty) === false)
  // the whole phone route, every bonus left out, with the bosses beaten
  const walked = blank()
  for (const c of CAMPS) for (const s of c.stages || []) if (!s.bonus && s.mode === 'phone') walked.stages[s.id] = { best: 1, passed: true }
  walked.events['quiz-perfect'] = 1 // stands in for a perfect quiz, which the phone route does not force
  for (const id of ['first-steps', 'hello-world', 'boss-slayer', 'sherpas-friend', 'bug-hunter', 'version-control', 'web-builder', 'shipped-it', 'database-builder', 'ai-engineer', 'auditor', 'summiteer', 'storm-breaker']) {
    const a = ACHIEVEMENTS.find(x => x.id === id)
    ok(`badge ${id} can be earned on the phone route`, !!a && a.test(walked) === true)
  }
  ok('Full Summit is not earned without the computer builds', ACHIEVEMENTS.find(x => x.id === 'full-summit').test(walked) === false)
  for (const cat of Object.values(GEAR)) for (const item of cat) {
    const m = [...(item.how || '').matchAll(/Earn "([^"]+)"/g)].map(x => x[1])
    for (const title of m) ok(`gear "${item.name}" points at a real badge: ${title}`, titles.has(title))
    if (item.how === 'Included from the start') ok(`gear "${item.name}" is free`, item.unlock(empty) === true)
    else ok(`gear "${item.name}" is locked for a new player`, item.unlock(empty) === false)
  }
  ok('the Ice terminal theme unlocks on Base Camp', GEAR.terminal.find(t => t.id === 'ice').unlock(blank({ stages: Object.fromEntries(CAMPS[idx('2')].stages.filter(s => !s.bonus).map(s => [s.id, { best: 1, passed: true }])) })) === true)
}

// 9. Quiz deal: shuffling options must never move the right answer to a different option's text, and a
//    retry never shows the same version twice in a row.
{
  const all = Object.values(QUESTIONS).map(x => x.q)
  let checked = 0
  for (const q of all) {
    if (q.kind !== 'mc' || !Array.isArray(q.options)) continue
    // the versions deal() may pick from for ubuntu, the same lookup deal() makes: the platform's own, else the family's, else the question and its alts
    const family = platformOf('ubuntu')?.family
    const versions = q.os?.ubuntu ?? q.os?.[family] ?? [q, ...(q.alts || [])]
    for (let run = 0; run < 3; run++) {
      const [d] = deal([q], 'ubuntu')
      checked++
      // a version may not carry `kind` (deal() adds it back), so only its options and answer are compared
      const sameOptions = v => [...v.options].sort().join('|') === [...d.options].sort().join('|')
      ok(`${q.qid}: the dealt right answer is the right answer of the version it came from`,
        versions.some(v => Array.isArray(v.options) && sameOptions(v) && v.options[v.answer] === d.options[d.answer]))
    }
    if (versions.length > 1) {
      const first = JSON.stringify(deal([q], 'ubuntu')[0])
      const second = JSON.stringify(deal([q], 'ubuntu')[0])
      ok(`${q.qid}: a retry is never the same version as the last one`, first !== second)
    }
  }
  ok('the quiz deal was exercised on multiple-choice questions', checked > 20)
}

// 10. Arrivals (Yeti chase, gear pick-ups): 5 to 10 a day, sorted, inside the day, and different day to day.
{
  const times = schedule('yeti', '2026-12-21')
  ok('5 to 10 arrivals a day', times.length >= 5 && times.length <= 10)
  ok('arrival times are minutes inside one day and sorted', times.every(t => t >= 0 && t < 1440) && times.every((t, i) => i === 0 || times[i - 1] <= t))
  ok('the same day gives the same schedule on reload', JSON.stringify(schedule('yeti', '2026-12-21')) === JSON.stringify(times))
  const days = new Set(Array.from({ length: 30 }, (_, i) => schedule('gear', `2026-12-${String(i + 1).padStart(2, '0')}`).join(',')))
  ok('the schedule changes from day to day', days.size > 20)
}

// 10b. Gear pick-ups carry past midnight for their hour; spent ones stay spent; the Yeti never carries over.
{
  const RealDate = Date
  const at = (iso) => { globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [iso])) } static now() { return new RealDate(iso).getTime() } } }
  const KEY = 'everest.arrivals'
  const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00`
  const stamp = (day, m) => `${day}T${hm(m)}`
  // Find two days in a row where the first one's last gear arrival is late evening and the second one's first is not right at midnight.
  let found = null
  for (let d = 1; d < 28 && !found; d++) {
    const a = `2026-11-${String(d).padStart(2, '0')}`, b = `2026-11-${String(d + 1).padStart(2, '0')}`
    const ta = schedule('gear', a), tb = schedule('gear', b)
    const last = ta[ta.length - 1]
    if (last >= 1380 && tb[0] > 35) found = { a, b, last, first: tb[0] }
  }
  if (found) {
    const { a, b, last } = found
    const left = 1440 - last // minutes from the arrival to midnight
    mem.delete(KEY)
    at(stamp(a, last)); ok('gear: waiting when it arrives late', waiting('gear') >= 0)
    at(stamp(b, 0)); ok('gear: still waiting just after midnight', waiting('gear') >= 0)
    at(stamp(b, 60 - left)); ok('gear: still waiting at the end of its hour', waiting('gear') >= 0)
    at(stamp(b, 61 - left)); ok('gear: gone once its hour is up', waiting('gear') < 0)
    // Spent before midnight stays spent after it.
    mem.delete(KEY)
    at(stamp(a, last)); spendArrival('gear')
    at(stamp(b, 5)); ok('gear: spent before midnight is not offered again after it', waiting('gear') < 0)
    // Spent after midnight (carried) stays spent, and the old saved shape still reads.
    mem.set(KEY, JSON.stringify({ day: a, used: {} }))
    at(stamp(b, 0)); ok('gear: old saved shape still carries over', waiting('gear') >= 0)
    spendArrival('gear'); at(stamp(b, 2)); ok('gear: spent carry-over is gone', waiting('gear') < 0)
    // Yeti has no stay limit, so it never carries over.
    mem.delete(KEY)
    const yb = schedule('yeti', b)
    if (yb[0] > 0) { at(stamp(b, 0)); ok('yeti: nothing carried over from yesterday', waiting('yeti') < 0) }
  } else ok('gear: found a late-arrival sample day to test', false)
  globalThis.Date = RealDate
  mem.delete(KEY)
  // Ordinary midday case unchanged: an arrival waits until its hour is up, and spending it clears it.
  const day = '2026-12-15', gt = schedule('gear', day), mid = gt.find(t => t > 120 && t < 1200)
  if (mid !== undefined) {
    at(stamp(day, mid)); ok('gear: midday arrival is waiting', waiting('gear') >= 0)
    spendArrival('gear'); ok('gear: midday arrival spent', waiting('gear') < 0)
    mem.delete(KEY); at(stamp(day, mid + 61)); ok('gear: midday arrival leaves after an hour', waiting('gear') < 0 || gt.some(t => t > mid && t <= mid + 61))
    globalThis.Date = RealDate
  }
  mem.delete(KEY)
}

// 11. Grading: a run passes only when the output matches exactly and every check gives its value.
{
  const exp = { expect: ['1', '2'] }
  ok('exact output passes', grade(exp, { ok: true, out: ['1', '2'], results: [] }).pass === true)
  ok('output in another order fails', grade(exp, { ok: true, out: ['2', '1'], results: [] }).pass === false)
  ok('an extra line fails', grade(exp, { ok: true, out: ['1', '2', '3'], results: [] }).pass === false)
  ok('a missing line fails', grade(exp, { ok: true, out: ['1'], results: [] }).pass === false)
  ok('a run that errored fails with an empty report', (r => !r.pass && r.report.length === 0)(grade(exp, { ok: false, out: ['1', '2'], results: [] })))
  const chk = { checks: [{ expr: 'f(2)', equals: 3 }] }
  ok('a check that returns its value passes', grade(chk, { ok: true, out: [], results: [{ v: '3' }] }).pass === true)
  ok('a check with the wrong value fails', grade(chk, { ok: true, out: [], results: [{ v: '4' }] }).pass === false)
  ok('a check that throws fails', grade(chk, { ok: true, out: [], results: [{ e: 'boom' }] }).pass === false)
  const nul = { checks: [{ expr: 'g()' }] }
  ok('a check with no value expects null', grade(nul, { ok: true, out: [], results: [{ v: 'null' }] }).pass === true)
}

// Keep the alts table reachable so a renamed question id shows up as a missing key, not a silent skip.
ok('alternative versions table is populated', Object.keys(ALTS).length > 0)

// 9. Two devices, one save: a knock-back is not undone by an older copy that still says passed (12-21 bug hunt).
{
  const T1 = '2024-01-01T10:00:00.000Z', T2 = '2024-01-02T09:00:00.000Z', T3 = '2024-01-03T11:00:00.000Z'
  const knocked = blank({ stages: { L1: { best: 1, passed: false, at: T1, knockedBack: T2 } } })
  const oldPass = blank({ stages: { L1: { best: 1, passed: true, at: T1 } } })
  const rePass = blank({ stages: { L1: { best: 1, passed: true, at: T3 } } })
  ok('a knock-back here stays knocked back after merging an older pass', P.mergeProgress(knocked, oldPass).stages.L1.passed === false)
  ok('the same holds when the older pass is on this device', P.mergeProgress(oldPass, knocked).stages.L1.passed === false)
  ok('a fresh pass after the knock-back wins over it', P.mergeProgress(knocked, rePass).stages.L1.passed === true)
  ok('the knock-back time is kept after a merge', P.mergeProgress(oldPass, knocked).stages.L1.knockedBack === T2)
  ok('best score still keeps the higher value across devices', P.mergeProgress(knocked, oldPass).stages.L1.best === 1)
  const T5 = '2024-01-05T10:00:00.000Z'
  const laterFail = blank({ stages: { L1: { best: 0.5, passed: false, at: T5 } } })
  ok('a pass on one device survives a later failed try on the other', P.mergeProgress(oldPass, laterFail).stages.L1.passed === true)
  ok('the same holds the other way round', P.mergeProgress(laterFail, oldPass).stages.L1.passed === true)
}

// 9b. Grading: a stage with nothing to check can never pass (an empty report is not a pass).
{
  ok('a run with nothing to check does not pass', grade({}, { ok: true, out: [], results: [] }).pass === false)
  ok('a run that matches its expected output passes', grade({ expect: ['hi'] }, { ok: true, out: ['hi'], results: [] }).pass === true)
}

// 10. QA gaps: a best score above 1 is capped at 1, and a 0-day streak is never a milestone.
{
  const big = P.cleanProgress({ stages: { '2-1': { best: 1.5, passed: true } } }).stages['2-1']
  ok('a best score of 1.5 is capped to 1 (and a pass is kept)', big?.best === 1 && big?.passed === true)
  const zero = blank({ streak: { count: 0, last: P.addDays(0) } })
  ok('a 0-day streak is not a milestone, even on a day it would otherwise count', !P.milestoneDue(zero))
}

// 11. Review fixes 2026-12-25: a knock-back survives a failed retry and a sync merge; odd saves load.
{
  const T1 = '2026-12-01T10:00:00.000Z', T2 = '2026-12-02T10:00:00.000Z'
  const stage = CAMPS.flatMap(c => c.stages || []).find(s => s.type === 'learn') || CAMPS.flatMap(c => c.stages || [])[0]
  const otherDevice = blank({ stages: { [stage.id]: { best: 1, passed: true, at: T1 } } })
  const knocked = blank({ settings: { passMark: 80 }, stages: { [stage.id]: { best: 1, passed: false, at: T1, knockedBack: T2 } } })
  const local = P.applyResult(structuredClone(knocked), stage, 0.2, 5)
  ok('a failed retry after a knock-back keeps knockedBack', local.stages[stage.id].knockedBack === T2)
  ok('merge does not bring back the old pass', P.mergeProgress(otherDevice, local).stages[stage.id].passed === false)
  ok('merge in the other order agrees', P.mergeProgress(local, otherDevice).stages[stage.id].passed === false)
  const retryPass = P.applyResult(structuredClone(knocked), stage, 1, 5)
  ok('a passing retry still passes', retryPass.stages[stage.id].passed === true)
}
for (const raw of ['{"stages":null}', '{"sessions":{}}', '{"settings":5}', '{"missed":[]}', '{"streak":3}', '[]', '"x"', '0', 'null']) {
  globalThis.localStorage = { getItem: () => raw, setItem() {}, removeItem() {} }
  let loaded = null
  try { loaded = P.load(); loaded.sessions.push({}); loaded.stages['x'] = 1; Object.keys(loaded.settings); Object.keys(loaded.missed) } catch { loaded = null }
  ok(`load() survives ${raw}`, loaded && typeof loaded.stages === 'object' && Array.isArray(loaded.sessions))
}
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) }

if (bad) { console.error(`check-progress: ${bad} failed`); process.exit(1) }
console.log('check-progress: ok')
