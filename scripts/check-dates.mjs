// Calendar-day steps (streaks, reviews) must hold on the clock-change nights, when a day is 23 or 25 hours long.
process.env.TZ = 'America/Chicago'
const { addDays } = await import('../src/progress.js')
const cases = [
  ['2026-03-09T00:30:00', -1, '2026-03-08'], // the day after clocks go forward, just past midnight
  ['2026-03-08T23:30:00', 1, '2026-03-09'],
  ['2026-11-01T00:30:00', 1, '2026-11-02'], // clocks go back
  ['2026-11-02T00:30:00', -1, '2026-11-01'],
  ['2026-12-31T12:00:00', 1, '2027-01-01'],
  ['2026-06-10T12:00:00', 7, '2026-06-17'],
]
let bad = 0
for (const [from, n, want] of cases) { const got = addDays(n, new Date(from)); if (got !== want) { bad++; console.error(`check-dates: ${from} ${n > 0 ? '+' : ''}${n} gave ${got}, wanted ${want}`) } }
if (bad) process.exit(1)
console.log(`check-dates: OK (${cases.length} cases)`)
