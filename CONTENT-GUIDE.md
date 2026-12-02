# Operation Everest: content authoring guide (the contract)

Every camp must match Base Camp's standard: `src/content/camp2.js` (stages) and
`src/content/guide.js` (Field Guide cards). Read both fully before writing anything.
`npm run check` must pass, or nothing ships.

## Audience and voice
- Total beginners, mostly on a phone. Plain English first, then the technical term.
- Short sentences. Everyday analogies (climbing and mountain flavour welcome, not forced).
- **Every question, game and challenge tests a coding, development or AI skill** (Ace, 2026-10-20). The climb is
  the setting (map, camps, story, names in example code), never the subject. Nothing may test Everest, trek,
  geography, mountaineering or game-rule knowledge: `const peak = "Everest"` is fine, "put the trek stops in
  order" is not. Radio sequences order steps of a process the camp taught (a commit, a request, a debugging loop).
- **Public game:** never mention any real person, company-internal thing, machine name, or AI product.
  The tutor is "the Sherpa" (⛑️), built into the app. No AI, no outside grader.
- **Accuracy is non-negotiable.** Describe real JavaScript/Node/Linux/browser behaviour. If unsure, leave it out.
- No platform mixing in the main text: Mac, Windows or distro-specific details go ONLY in a card's `os` field (below).

## Files you write
- `src/content/camp<N>.js` exports `export const camp<N> = [ ...stages ]`
- `src/content/guide-camp<N>.js` exports `export const GUIDE_CAMP<N> = { ...cards }`
- Stage ids: `<campId>-<n>` (e.g. `3-1`, `3-av`, `3-yeti`, `3-boss`). Concept ids are kebab-case and globally unique.
  Do NOT redefine concepts that already exist; check guide.js and other guide-camp files. You may `uses:` them.

## Camp shape (in this order)
1. 4–6 **learn** trails (the real teaching)
1b. 1 **read** stage: someone else's file to read before the camp's drills ask you to write
2. 2–3 **code** drills (or the camp's engine equivalent: web / sql / server / react)
3. 1 **keyboard** basecamp build (practice terminal, or the camp's engine with `mode: 'keyboard'`)
4. 1 **radio** check
5. 1 **audit** (weather check) with a `primer`
6. 1 **avalanche** + 1 **yeti** challenge
7. 1 **boss** (10–12 questions across the whole camp)
Every quiz question: `concept` tag, taught earlier (or in the same lesson). Learn quizzes ≥ 5 questions.
`mins` per stage should add up to roughly the camp's `hours` in camps.js.

## Learn stage
```js
{ id, type: 'learn', mode: 'phone', xp: 25–35, mins, title,
  teaches: ['concept-a', ...],           // every id needs a full card in your guide file
  idea: [{ h, b }],                       // 1–2 short framing cards (why this matters). Cards do the real teaching.
  example: { intro, lang: 'js'|'sh'|'html'|'css'|'sql', code, steps: [{ line, note }] },  // line = 1-based
  tryit: <one of the try-it kinds below>,
  mistakes: [{ wrong, result, why }],     // real errors with real messages
  recap: ['…'],
  questions: [ { concept, kind: 'mc', q, code?, options, answer, why } | { concept, kind: 'type', q, accept: [], why } ] }
```

## Field Guide card (EVERY concept you teach)
```js
'concept-id': { term, stands?,             // stands = what a command/keyword name stands for (required for commands)
  short, what, how,
  usage: [{ code, out?, note? }],          // ≥1 (commands ≥2), real input/output
  uses: [], when: [], whenNot: [],         // real-world uses; use it when; DON'T use it when (dangers)
  mistakes: [{ wrong, result, why } | { prose, why }],
  tips: [], related: ['concept-id'],
  os?: { ubuntu?, fedora?, arch?, mac?, windows?, chromeos?, phone?, linux? } }   // platform-specific notes (markdown)
```
`os` lookup: the player's exact pick first, then the family (`ubuntu|fedora|arch|chromeos` → `linux`). Use `os`
whenever the answer differs by platform (installing Node/Git/tools, opening apps, keyboard shortcuts, paths).
For installs give the real command for each: Ubuntu/Debian `sudo apt install …`, Fedora `sudo dnf install …`,
Arch `sudo pacman -S …`, macOS Homebrew `brew install …`, Windows: use WSL (Ubuntu) and the Ubuntu command,
ChromeOS: Linux development environment (Debian) and the apt command, phone: what they can and can't do.

## Try-it kinds (inside `learn`) and stage engines
All are graded by the app itself.

**1. Practice terminal** (Linux-like, `/home/climber`)
```js
tryit: { kind: 'terminal', brief, seed: { '/path/file': 'content', '/path/dir': null }, keys?: [...],
         steps: [{ kind: 'cmd', re: '^git status$', label } | { kind: 'cwd', path, label } |
                 { kind: 'dir'|'file', path, contains?, label } | { kind: 'ran', path, match?: lines => bool, label }] }
```
- **Supported commands:** pwd ls(-a -l -F) cd(.. ~ -) mkdir(-p) rmdir touch cat head tail echo(> >>) rm(-r -f) edit node which clear help, wildcards *, $HOME, --help.
- **Plus (Camp 2+):**
  - git: init, status, add <file|.>, commit -m "msg", log --oneline, diff, branch [name], switch|checkout <b>, switch -c <b>, merge <b>, restore <file>
  - npm: init -y, install <pkg>, uninstall <pkg>, run <script>, list
  - node runs files with the virtual `fs` (below)
- Nothing else exists. Don't ask for it.

**2. Code** (JavaScript or TypeScript run in a sandbox; console.log output captured)
```js
tryit: { kind: 'code', prompt, starter, expect?: ['exact output line', ...],
         checks?: [{ expr: 'add(2, 3)', equals: 5 }],   // evaluated after the code, with access to its top-level functions/variables
         lang?: 'js'|'ts', hints: ['…', '…'],
         files?: { 'data.json': '…' },                   // virtual files for require('fs') readFileSync/writeFileSync/existsSync
         api?: { 'https://api.example.com/x': { status: 200, json: {…} } } }   // mock fetch() responses
```
A standalone drill is the same fields with `type: 'code'` (plus `id, mode, xp, mins, title, uses, file?`).
Available in code: console.log/error, fetch (mock), require('fs'|'path'), `test(name, fn)` + `expect(x).toBe(y)` /
`.toEqual(y)` / `.toBeTruthy()` (a tiny test runner that prints `✓ name` or `✗ name: reason`), setTimeout, Promise, async/await.
`console.log` prints exactly like Node (`[ 'rope', 'axe' ]`, `{ name: 'Ana' }`, `NaN`, `undefined`), so outputs in cards and `expect` lines can match real Node.
`lang: 'ts'` strips types before running: there is NO type checking, so teach type errors via quizzes, not runs.

**3. Web** (HTML/CSS/JS in a live preview)
```js
tryit|stage: { kind|type: 'web', prompt, starter: '<!doctype html>…', hints,
  checks: [{ label, selector, exists?: true, text?: 'exact', contains?: 'part', count?: n,
             attr?: { name, value }, style?: { prop: 'display', value: 'flex' }, click?: 'selector-to-click-first' }] }
```
Checks run in order in ONE page, so a click stays in effect for later checks. Forms can submit (the preview allows it); use `preventDefault()` in a submit handler or the preview page reloads.

**4. SQL** (real SQLite in the app)
```js
tryit|stage: { kind|type: 'sql', prompt, setup: 'CREATE TABLE …; INSERT …;', starter, hints,
  expectRows?: [[...], ...],                          // rows of the player's LAST SELECT, in order
  checks?: [{ label, query: 'SELECT count(*) FROM items', equals: [[3]] }] }   // run after the player's SQL
```

**5. Server** (a practice Express server; requests are simulated, nothing touches the network)
```js
tryit|stage: { kind|type: 'server', prompt, starter, hints,
  requests: [{ label, method: 'GET', path: '/items/2', body?: {…}, expect: { status?: 200, json?: {…}, text?: '…' } }] }
```
- **Supported in code:**
  - `const express = require('express'); const app = express();`
  - `app.use(express.json())`
  - `app.get|post|put|patch|delete(path, (req, res) => …)` with `:params`
  - `req.params`, `req.query`, `req.body`
  - `res.status(n).json(x)`, `res.send(text)`, `res.sendStatus(n)`
  - `app.listen(port, cb)`
  - `process.env.X` from the stage's `env: {}`

**6. React** (JSX/TSX compiled in-app, rendered in a sandbox)
```js
tryit|stage: { kind|type: 'react', prompt, starter, lang?: 'jsx'|'tsx', hints,
  checks: [ /* same as web checks; `click` runs before the check */ ] }
```
- The code must define `function App()`.
- `React`, `useState`, `useEffect` are available, and `import … from 'react'` works.

## Other stage types
- **keyboard:** `{ type: 'keyboard', mode: 'keyboard', brief, hint, seed, steps }` uses the practice terminal.
  Or use `engine: 'web'|'sql'|'server'|'react'|'code'` with that engine's fields (`prompt`, `starter`, checks…) for a bigger build. Engine builds need no `steps` or `brief`.
- **radio:** `{ type: 'radio', prompt, journal: true, sequence: [6–8 steps in order], blanks: { text with ___, answers: [], extra: [] } }`.
  All `sequence`, `answers` and `extra` strings must be unique.
- **read:** `{ type: 'read', mode: 'phone', xp: 30, mins, title: 'Read the route: …', uses, intro, file: { name, lang, code }, questions }`.
  Someone else's realistic file using only what this camp and earlier ones taught, growing camp by camp (about 10 lines at
  Base Camp to about 80 at the Summit). The game shows the intro and a fixed "how to read code" card, then the file with
  line numbers, then 8 questions with the file pinned above each. The file is about BEHAVIOUR (what an app shows, decides,
  stores), never a calculator. Mix (standard: `3-read`): at least 4 "explain in plain English" (the file in one sentence,
  explain lines A to B, what is this function/check for, why is this line here, what does this name tell you), 2 "find your
  way" (which part to change, where a value comes from, what calls what), 1 "what breaks if…" in terms of what the user
  sees (may be the planted bug or risk), at most 1 trace whose answer is text or behaviour. **No answer may be a number,
  count, sum or calculation.**
  Questions may say "line N" (`npm run check` fails if N is past the end) and may carry `code` (output, an error, a diff).
  **Multi-file read** (`8-read2`, `9-read2`, `10-read2`, `J-read2`, `Q-read2`, `K-read2`, `A-read2` in `src/content/multiread.js`): use `files: [{ name, lang, code }]`
  instead of `file`. The game shows one tab per file (44px tap targets) with line numbers. Write references in questions as
  `` `server.js:20` `` or `` `db.js:14-19` `` (backticks, exact file name as in `files`): the player can tap one to jump to that
  file and highlight the lines, and `npm run check` fails if a reference names a missing file or a line past its end. Ask how the
  files fit together (where a request goes next, which file to change for X, what breaks if Y). No new concepts, no predict stops.
- **Real output:** from Camp 6 on, quizzes should include questions whose `code` is genuine tool output to read (errors,
  stack traces, diffs, logs, compiler and test output), exactly as the tool prints it. Produce it for real where you can.
- **audit:** `{ type: 'audit', teaches?: [...], primer: [{ h, b }], scenario, questions }`
- **avalanche / yeti:** `{ type, rules, questions: [8 for avalanche, 6 for yeti] }`
- **boss:** `{ type: 'boss', title: '<named boss>', questions }` (camps.js reads the boss name from this title automatically)

## Your own app: the test kit (A-own, Capstone 2)
`A-own` has no `requests` in its content. `src/kit.js` builds them from the player's plan (`recordName`, `recordFields`), and `src/OwnStage.jsx` runs them in the practice Express. Rules, all in `kit.js`:
- Words are lower-cased letters and digits from what was typed. The record is singular (`person`), the path is plural kebab-case (`/api/people`), the JSON key is camelCase (`people`, `tripNotes`). Small irregular list: person, child, man, woman, mouse, foot, tooth, goose.
- Field names become camelCase keys. `id` and repeats are skipped. At most 8 fields, at least 2.
- A field is a **number** when its last word means an amount (rating, count, year, age, price, cost, total, score, minutes, hours, height, weight, page, ...), a **date** (`YYYY-MM-DD`) when its last word is date, birthday, dob or deadline, otherwise **text**.
- 17 requests: health, list, three bad bodies, wrong-kind values (only if the plan has number or date fields), valid create with a sneaky `id` and extra field, list, get one, second create, get missing (404), get `abc` (400), list, delete missing, delete, get deleted, list. Errors are `<field> is required`, `<field> must be a number`, `<field> must look like YYYY-MM-DD`; the not-found message is `<Record> not found`.
- The files are `server.js`, `routes.js`, `validate.js`, joined with `require`. The worker reports which modules it loaded; the stage also checks the `require` lines.
- Saved on pass as `{ files }` JSON with lang `files` (the practice-terminal shape), so step 13 can deploy them. `node scripts/check-kit.mjs` (part of `npm run check`) proves a correct app passes and broken ones fail the right requests for three sample plans.

## Putting it online (A-live, Capstone 3)
`A-live` has `type: 'live'`, `mode: 'keyboard'` (it needs the app built in `A-own`, so it never blocks a phone-only climb) and a `primer` list of `{ h, b }` lesson cards (plain Markdown, five cards: free host, repo, secrets out of git, deploy log and status codes, why the game visits for you). No `requests`: the stage UI is `src/LiveStage.jsx`. Pass rules:
- The player types the address of the app they deployed. `api/sitecheck.js` (the game's own server) visits it; the rules live in `api/_sitecheck.js` and the network half in `api/_sitenet.js`. A browser cannot read most other sites, and could not say why it failed, so the server visits.
- "Up" means `GET /api/health` is `200` JSON `{ "ok": true }`, then `GET /api/<records path>` is `200` JSON `{ "<recordsKey>": [ ... ] }` (path and key from the player's kit, `src/kit.js`). Four checklist rows: address, found the site, health, records.
- Guards, all unit-tested without a network in `scripts/check-live.mjs` (part of `npm run check`): https and port 443 only, a real name not a number, every address the name resolves to must be public (checked again on every redirect, and the request connects to the checked address), at most 3 redirects, GET only, no cookies, 5 s per visit, 64 KB cap, JSON only, 10 checks per address and 10 per site per 10 minutes. What the site answered is never sent back, only our own plain reason; nothing is stored on the server.
- Saved like the plan: `progress.live = { url, at }` (the address only), written on pass, synced newest-wins.
- Never add a new reason without a plain, one-line message in `SAY` or in `checkSite` and a case in the check script. Keep every reason free of the site's own text.

## Auditing your site (A-audit, Capstone 4)
`A-audit` has `type: 'siteaudit'`, `mode: 'keyboard'` and a `primer` list of `{ h, b }` cards. It needs `A-live` passed (it audits `progress.live.url`). The stage UI is `src/AuditStage.jsx`; every sentence the player reads is in `src/content/auditText.js`, keyed by check id and hit kind, because the server sends only ids, states and validated file paths.
- The game's server (`api/siteaudit.js`, rules in `api/_siteaudit.js`, shared network half in `api/_sitenet.js` and `visit` in `api/_sitecheck.js`) first asks only `/api/health`. The player's site must answer `{ "ok": true, "everest": "<the player's 24-character code>" }`; the code is made in the browser and saved as `progress.audit.token`. Until it matches, nothing else is requested.
- Eight checks: owner, images, secrets, files, headers, cors, errors, maps. States: ok, fail, warn (a tip, never blocks), na, skipped (blocks). The audit passes when no check is fail or skipped.
- Every step 13 guard holds on every hop, and redirects must stay on the same host. Scripts on other hosts are counted, never fetched. Files are cut at fixed sizes and a cut file gets a `partial` note.
- Tests (offline, planted strings, connect log): `scripts/check-audit.mjs`, part of `npm run check`. Never put a real-looking key in a committed file: build it from joined pieces.
- A new hit kind needs words in `auditText.js` (found + fix) and a case in the check script. Never put the site's own text in a message.
- Saved like the live address: `progress.audit = { token, url, at }`, newest wins.

## Predict-first stops (worked examples)
Reading code comes before writing it, so lessons don't just show a worked example: they make the player trace it.
`src/content/predict-camp<ID>.js` holds stops keyed by lesson id:
```js
export const PREDICT_CAMP3 = { '3-1': [{ line: 7, q: 'What does line 7 print?', options: ['Khumbu Icefall', 'Base Camp', 'camp'], answer: 0 }] }
```
- On that step the player picks a guess BEFORE the Sherpa's note shows, then sees the right answer and the note. Practice only: never graded, no XP.
- `line` must be a step of that lesson's example. 1–2 stops per lesson (3 max). 2–4 options, no repeats, no option that points at another ("both", "the first one").
- If the answer is printed in the example itself (a command's output in a terminal transcript, a `// prints …` comment), add `hide: [line, …]` to blur those lines until the guess is in.
- **Read for meaning, not maths (Ace, 2026-10-22: "those just look like math questions, not code reading").** At least 2 of every 3 stops ask what a line is FOR: why it's here, what breaks if it's deleted, where a value came from, which branch runs and why, what a name tells you. The rest may trace a printed text or behaviour. **Never** a stop whose answer is a number, count, sum or calculation. Never a line only its own note can answer.
- The right answer must agree with the step's note and with real behaviour (run JS examples in Node to check). `npm run check` validates the shape.

## Alternate versions (so a retry can't be passed from memory)
Every attempt at a quiz is dealt fresh (`src/deal.js`): new question order, shuffled options, and for any
question with alternates, a different version from the one shown last time.
- Alternates live in `src/content/alts-camp<N>.js`, keyed by question id (`<stage>#<index>`), and are listed in `ALTS` in `camps.js`.
- Each one: `{ q, code?, options, answer, why }` (mc) or `{ q, accept, why }` (type). No `concept` or `kind`: those come from the main question.
- Same concept, same difficulty, same number of options, taught material only. Test the idea a different way (new
  scenario, new values, the reverse question), not just new wording.
- Never refer to option position ("the second one") or to other options by letter: options are shuffled.
- Never reorder a stage's questions: the index is the question id. Add new questions at the end.
- `npm run check` rejects malformed alternates and ids that don't exist.

## Questions that depend on the computer
Players pick their computer (src/platforms.js). Shared questions are written for Ubuntu-style Linux, the same as
the practice terminal, and must not mention other systems. A question whose answer depends on the computer
(opening a terminal, shells and prompts, shortcuts, installing tools, file paths, hardware for local models)
gets versions per computer in `src/content/os-camp<N>.js`:
`'2-1#1': { mac: [main, alternate], windows: [main, alternate], chromeos: [...] }`.
- Keys are platform ids (`ubuntu`, `fedora`, `arch`, `mac`, `windows`, `chromeos`, `phone`) or a family (`linux`). An exact id wins over its family.
- Every computer whose correct answer differs from the shared question MUST have an entry (Fedora and Arch install with dnf and pacman, not apt; ChromeOS opens its terminal differently).
- Same kind and number of options as the shared question; no `concept` or `kind`. Taught first: use only what that computer's notes on the cards (the card's `os` field) and the lessons teach.
- Windows players work in Ubuntu through WSL, so most of their commands are the Ubuntu ones; their versions are about the parts that really differ (Windows Terminal, PowerShell, Command Prompt, WSL, Windows paths).

## Quality bar (reviewers reject anything below this)
- Every command, keyword, function and term the player types or reads is explained BEFORE it's used: what it stands for, what it does, when to use it, when not to.
- Try-its make the player DO the new thing, not just read it.
- Quiz distractors are plausible, never jokes. One unambiguous right answer.
- Example outputs must match what the engine actually prints.

## Engine extras available in code stages
- `argv: ['node', 'planner.js', '7', '17']` sets `process.argv` (for command-line tools)
- `files: { 'utils.js': 'module.exports = …' }` makes `require('./utils')` / `require('./utils.js')` work (CommonJS),
  and `require('fs')` reads and writes those same virtual files

## THE CONCEPT MAP (who teaches what). Use these ids exactly.
Teach every id listed for your camp (each needs a full card). You may add extra ids if truly needed. Don't
re-teach another camp's ids. Writers work in parallel, so **tag quiz questions only with your own camp's ids**
(or Base Camp's ids, which already exist). Your code may naturally use earlier camps' skills.

- **Base Camp (2), done:** terminal shell prompt command pwd ls cd path parent-dir home-dir absolute-path relative-path mkdir touch cat flags hidden-files file-permissions rm program javascript node console-log string run-order syntax-error red-flags permissions
- **3 Khumbu Icefall:** variable let-const number arithmetic string-concat template-literal boolean comparison strict-equality if-else else-if logical-operators truthy-falsy for-loop while-loop increment infinite-loop
- **4 Camp I:** function parameter return-value arrow-function scope array array-index array-methods for-of object property-access nested-data map-filter
- **5 Western Cwm:** error-types stack-trace reference-error type-error debugging-process console-debugging rubber-duck edge-cases nan type-conversion process-argv cli-tool exit-codes
- **6 Camp II:** fs-module read-file write-file json json-parse-stringify git repository commit staging-area git-log git-diff branch merge merge-conflict remote github push-pull gitignore
- **7 Lhotse Face:** npm package-json dependency semver node-modules modules request-response http-methods-basics status-codes-basics api json-api fetch promise async-await try-catch midterm-planning
- **8 Camp III:** html html-element html-attribute page-structure css css-selector box-model flexbox responsive-design dom query-selector events forms accessibility devtools
- **9 Yellow Band:** client-server http-methods status-codes express route route-params query-string request-body middleware rest-api environment-variables hosting deployment dns-domains https server-logs process process-manager systemd-service port health-check graceful-shutdown cors
- **10 Camp IV:** database table-row-column primary-key sql-select sql-where sql-order-limit sql-insert sql-update-delete sql-join db-index sql-injection parameterized-query password-hashing authentication authorization secrets-management least-privilege sensitive-data
- **J The Balcony:** typescript type-annotation interface-type union-type type-errors react component jsx props state react-events lists-keys use-effect testing unit-test assertion test-first
- **Q South Summit:** ai-model training-vs-inference token context-window model-parameters temperature hallucination prompt embeddings rag ai-api local-model quantization hardware-requirements model-licenses model-evaluation ai-privacy ai-agent tool-calling agent-loop agent-permissions prompt-injection sandbox isolation container allowlist mcp mcp-server mcp-trust
- **K Hillary Step:** audit-method claims-evidence architecture-review threat-model dependency-audit cost-analysis privacy-audit license-check benchmark-skepticism repo-health audit-report ai-coding-assistant reviewing-ai-code package-hallucination
- **A The Summit:** project-planning requirements mvp build-plan integration final-testing self-audit presenting-work

## Reference solutions (required for every graded task)
Every code / web / sql / server / react task (try-its, drills, engine builds) gets a reference solution in
`scripts/solutions/camp<ID>.js`: `export default { '<stage id>': code, '<stage id> tryit': code }`.
They prove each task can be passed with the real engines. Verify with the dev server running
(`npx vite --port 4418`) and `PW=/tmp/acetest/node_modules/playwright-core/index.js node scripts/verify-solutions.mjs <ID>`.
Every solution must pass, and every starter must fail (no free passes).

## Recall items (the Yeti chase)
The Yeti chase is a timed review: the player is given a task in plain English and has to produce the
command or line of code from memory. On a computer they type it; on a phone they build it by tapping
tiles in order (with a few fake tiles mixed in). Items live in `src/content/recall-camp<ID>.js`:
```js
export const RECALL_CAMP2 = [
  { id: '2-r1', after: '2-3', kind: 'shell', prompt: 'Show the full path of the folder you are in', answer: 'pwd', tiles: ['pwd'], decoys: ['ls', 'cd', 'dir'] },
  { id: '2-r2', after: '2-4', kind: 'shell', prompt: 'Go up one folder', answer: 'cd ..', tiles: ['cd', '..'], decoys: ['cd ~', 'ls', '/'] },
]
```
- `id`: `<camp id>-r<n>`, permanent once shipped (like stage ids).
- `after`: the stage in this camp that teaches it. The item only appears once that stage is passed. The exact syntax must appear in that stage (or an earlier one): `npm run check` checks the first word.
- `kind`: `shell` (the practice terminal: Ubuntu-style Linux, bash), `js`, `sql`, `html`, `css`, or `route` (the trek's `up()` puzzles).
- `prompt`: what to do, in plain words, 8–140 characters. Never contains the answer. Say exactly what's wanted ("…one command", "…as one line") so only one answer fits.
- `answer`: exactly what to type, at most 48 characters, one line. Short and memorable: the commands and lines people really need in their head. Extra spaces don't matter and `'` equals `"` when checking.
- `accept`: optional list of other exact answers that are also right (`ls -la` and `ls -al`).
- `tiles`: the answer cut into 1–7 pieces, in order (prefer items of 2+ pieces; most should be). Joined together (spaces ignored) they must spell the answer. Cut at meaningful points: command / option / argument, or `console.log(` / `"hi"` / `)`. A one-word answer is one tile.
- `decoys`: 2–4 plausible wrong pieces (a wrong flag, a neighbouring command, a typo'd bracket). Never equal to a tile.
- Platform-neutral: commands are for the game's practice terminal (Linux), never Mac/Windows-specific.

## Stage ids are permanent
Players' progress is saved by stage id. Never rename or delete one. If it truly must change, add `'old': 'new'` to `src/content/renames.js` and progress moves across on load. `npm run check` fails if any id listed in `scripts/stage-ids.json` disappears. New ids are added to that list automatically. Never reorder or delete a quiz's questions either: a question's position is its id, and alternate versions are keyed by it.

## Plain writing rules (no "AI slop")
Write like a good teacher talking to a smart 12-year-old. A career developer should also read it and nod.
- **Titles say what you'll learn or do.** "Texting your computer", "Reading an error message", "Saving data to a file". Not vague or poetic ("Talking to a computer in words", "The rope between camps", "Where the magic happens").
- **One idea per sentence.** Short sentences. Concrete nouns and verbs.
- **No filler or hype:** no "Let's dive in", "Take your time", "It's that simple", "powerful", "seamless", "journey", "unlock the power of", "in today's world", "Here's the thing".
- **No rhetorical tics:** no "It's not just X, it's Y", no triple lists added for rhythm, no stacked dashes, no questions answered straight away ("What's a variable? Simple: ...").
- **Analogies must be exact and familiar** (texting, a recipe, a labelled box). Drop any analogy that needs explaining.
- **Climbing flavour is seasoning.** Use it in titles of challenges and bosses, story lines and the odd example. Never let it hide the meaning of a lesson.
- **Say the thing, then show it.** Define a term in plain words the first time, then use it consistently.
- **Never change facts, code, outputs, answers, checks, ids or concept tags while editing wording.**
