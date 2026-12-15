// In its own file because the map shows it too: importing it from Quick.jsx would pull every
// lesson and code engine into the first download.
// Missed yesterday: offer a streak saver before today's run starts the streak over.
export function StreakSave({ p, saveStreak }) {
  const n = p.streak.count, have = p.oxygen || 0
  return <div className="lesson-card streak-save">
    <p><strong>🔥 Your {n}-day streak broke yesterday.</strong></p>
    {have > 0
      ? <><p>Use a 🛟 streak saver to keep it? You have {have}. This offer lasts until midnight tonight.</p>
          <button className="btn primary wide" onClick={saveStreak}>🛟 Save my {n}-day streak</button></>
      : <p>You have no streak savers, so today's run starts a new streak. Every 7 days in a row earns one.</p>}
  </div>
}
