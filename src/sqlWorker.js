// Runs the player's SQL off the main thread so a never-ending query can be stopped (the page kills this worker).
import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'

const MAX_ROWS = 5000
let sqlPromise = null
// A retry after a failed or hung load gets a different name from the page; it busts the wasm URL cache so it is not stuck behind the old request.
const bust = self.name ? (wasmUrl.includes('?') ? '&' : '?') + 'r=' + encodeURIComponent(self.name) : ''
const load = () => (sqlPromise ??= initSqlJs({ locateFile: () => wasmUrl + bust }).catch(err => { sqlPromise = null; throw err }))
// A failed wasm fetch can also surface as an unhandled rejection; the catch below already reports it once.
self.onunhandledrejection = e => e.preventDefault()
// The engine's own abort also throws as an uncaught error inside the worker; keep it here (reported once via fail) so it never reaches the page.
self.addEventListener('error', e => { e.preventDefault(); fail(e.error || e.message) })
let failed = false
const fail = err => { if (failed) return; failed = true; postMessage({ error: String(err?.message || err) }) }
// Start loading right away and say so once, so the page can start its query timer only after the engine is ready.
load().then(() => postMessage({ ready: true }), fail)

onmessage = async e => {
  const { setup, code, checks } = e.data
  let db
  try {
    const SQL = await load()
    db = new SQL.Database()
    db.run(setup || '')
    // The page asks once for the table list (shown beside the editor); answered here so sql.js never runs on the page.
    if (e.data.tables) {
      const names = db.exec("SELECT name FROM sqlite_master WHERE type='table'")[0]?.values.map(v => v[0]) || []
      postMessage({ tables: names.map(n => ({ n, cols: db.exec(`PRAGMA table_info(${n})`)[0]?.values.map(v => v[1]) || [] })) })
      return
    }
    // Statement by statement so a SELECT that matches no rows still counts as a result.
    const sets = []
    for (const stmt of db.iterateStatements(code)) {
      const columns = stmt.getColumnNames(), values = []
      while (values.length < MAX_ROWS && stmt.step()) values.push(stmt.get())
      if (columns.length) sets.push({ columns, values })
    }
    const gots = (checks || []).map(c => {
      try { return db.exec(c.query)[0]?.values ?? [] } catch (err) { return err.message }
    })
    postMessage({ sets, gots })
  } catch (err) { postMessage({ error: err.message }) }
  finally { try { db?.close() } catch {} }
}
