// Grades a SQL run. Pure: takes the stage task, the result sets and each check's got value.
export function gradeSql(task, sets, gots = []) {
  const items = []
  if (task.expectRows) {
    const last = sets[sets.length - 1]
    const ok = !!last && JSON.stringify(last.values) === JSON.stringify(task.expectRows)
    items.push({ label: 'Your result has the right rows, in the right order', ok, detail: last ? `${last.values.length} row(s)` : 'no SELECT result' })
  }
  ;(task.checks || []).forEach((c, i) => {
    const got = gots[i]
    items.push({ label: c.label || `\`${c.query}\``, ok: JSON.stringify(got) === JSON.stringify(c.equals), detail: typeof got === 'string' ? got : JSON.stringify(got) })
  })
  return items
}
