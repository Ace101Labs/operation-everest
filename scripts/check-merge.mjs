// Two copies of a save meet (device sync, or a pasted backup). What you finished stays finished:
// a mastered review question and a spent streak saver must not come back from the older copy.
import { mergeProgress, answerReview, spendSaver } from '../src/progress.js'

let bad = 0
const ok = (name, yes) => { if (!yes) { bad++; console.error('✗ ' + name) } }
const copy = x => structuredClone(x)
const tick = () => new Promise(r => setTimeout(r, 5))
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
const save = o => ({ stages: {}, xp: 0, streak: { count: 0, last: null }, sessions: [], missed: {}, journal: {}, events: {}, oxygen: 0, bestStreak: 0, settings: {}, ...o })
const Q = '1-a#0'
// both directions: whichever device syncs, the answer is the same
const both = (name, a, b, test) => { ok(name, test(mergeProgress(copy(a), copy(b)))); ok(name + ' (other device)', test(mergeProgress(copy(b), copy(a)))) }

// saves from before this check existed carry no times
const old = save({ missed: { [Q]: { box: 2, due: day(-1) } } })
const mastered = copy(old); answerReview(mastered, Q, true, true)
ok('mastering removes the question', !mastered.missed[Q])
both('a mastered question stays gone', mastered, old, m => !m.missed[Q])

await tick()
const again = copy(mastered); answerReview(again, Q, false)
both('missed again later: it is back for review', again, mastered, m => m.missed[Q]?.box === 0)
both('missed again later: also against the oldest copy', again, old, m => m.missed[Q]?.box === 0)

const a1 = save({}); answerReview(a1, Q, false); await tick()
const a2 = copy(a1); answerReview(a2, Q, true, true)
both('a review moved on a step stays moved on', a2, a1, m => m.missed[Q]?.box === 1)

const other = save({}); answerReview(other, '1-b#0', false)
both('different questions from each device are all kept', a1, other, m => m.missed[Q] && m.missed['1-b#0'])
both('old saves still join up', old, save({ missed: { '1-c#0': { box: 0, due: day(1) } } }), m => m.missed[Q] && m.missed['1-c#0'])
ok('a saved time in the future is not trusted', !(Date.parse(mergeProgress(save({}), save({ mastered: { [Q]: '2999-01-01T00:00:00.000Z' } })).mastered[Q]) > Date.now()))
ok('junk in a pasted save is dropped', !Object.keys(mergeProgress(save({}), save({ mastered: { x: 'nope', y: 5 } })).mastered).length)

const risk = save({ oxygen: 2, streak: { count: 8, last: day(-2) } })
const spent = copy(risk); spendSaver(spent)
ok('a saver is spent', spent.oxygen === 1)
both('a spent saver stays spent', spent, risk, m => m.oxygen === 1 && m.streak.last === day(-1))
const earned = copy(spent); earned.oxygen = 2
both('a saver earned after that is kept', earned, spent, m => m.oxygen === 2)
both('unspent savers keep the higher count', save({ oxygen: 3 }), save({ oxygen: 1 }), m => m.oxygen === 3)
ok('merging twice changes nothing more', (m => JSON.stringify(mergeProgress(copy(m), copy(m)).missed) === JSON.stringify(m.missed))(mergeProgress(again, old)))

if (bad) { console.error(`check-merge: ${bad} failed`); process.exit(1) }
console.log('check-merge: ok')
