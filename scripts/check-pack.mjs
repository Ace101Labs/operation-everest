// The Summit Pack's "try it" commands must run when pasted into a terminal. An unquoted address
// with ? or & breaks: zsh (every Mac) says "no matches found", and & cuts the command in two.
import { CAMPS } from '../src/content/camps.js'
import { summitPack } from '../src/summitpack.js'

const code = {}
for (const c of CAMPS) for (const s of c.stages || []) {
  code[s.id] = { code: s.solution || s.starter || 'x', lang: s.lang || s.engine || s.type }
  if (s.tryit) code[`${s.id} tryit`] = { code: s.tryit.solution || s.tryit.starter || 'x' }
}
const { files } = summitPack({ code, stages: {}, settings: { platform: 'mac' } })
let seen = 0, bad = 0
for (const [name, text] of Object.entries(files)) for (const line of text.split('\n')) {
  if (!name.endsWith('README.md') || !line.startsWith('curl ')) continue
  seen++
  const bare = line.replace(/'[^']*'|"[^"]*"/g, '')
  if (/[?&*'"{}[\]]/.test(bare)) { bad++; console.error(`✗ ${name}: ${line}`) }
}
if (!seen || bad) { console.error(`check-pack: ${bad} of ${seen} commands would break in a terminal`); process.exit(1) }
console.log(`check-pack: ok (${seen} commands)`)
