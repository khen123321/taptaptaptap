// TapTapTap • manual first-password setup, Node 22+.
// Sends new-user signups only to the pinned project. No admin API, SQL, direct
// credential-table changes, email verification, role assignment, or reset links.
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { stdin, stderr } from 'node:process'

const base = 'https://ep-summer-union-birifh4i.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth'
const origin = 'http://localhost:3000'
const project = 'small-lab-76191862'
const branch = 'br-fancy-voice-biv1rd33'
const directory = join(homedir(), '.taptaptap', project, branch)
const names = ['ervijude', 'testaccount']
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const aliasFormat = /^ttt-[0-9a-f]{32}@taptaptap\.invalid$/
class Notice extends Error {}
const stop = message => { throw new Notice(message) }
function usage() {
  console.log('node bootstrap-usernames.mjs --create [ervijude|testaccount]')
  console.log('node bootstrap-usernames.mjs --resume <username>   (only after an uncertain result)')
  console.log('node bootstrap-usernames.mjs --status              (local files only)')
}
function pathFor(name, pending) {
  return join(directory, name + (pending ? '.pending.json' : '.json'))
}
async function load(name, pending) {
  let raw
  try { raw = await readFile(pathFor(name,pending), 'utf8') }
  catch (e) {
    if (e.code === 'ENOENT') return null
    stop('Cannot read the local setup record. Check filesystem permissions.')
  }
  let doc
  try { doc = JSON.parse(raw) } catch { stop('Unreadable setup record. No changes made for ' + name) }
  if (doc?.project !== project || doc.branch !== branch || doc.username !== name ||
      typeof doc.email !== 'string' || !aliasFormat.test(doc.email) ||
      (!pending && (typeof doc.uuid !== 'string' || !uuid.test(doc.uuid)))) {
    stop('Unexpected setup record for ' + name + '. Check it before proceeding.')
  }
  return doc
}
async function store(doc, pending) {
  // Exclusive writes protect completed mappings and prevent a second signup
  // for the same name when two terminals start together.
  const record = { project, branch, username: doc.username, email: doc.email }
  if (!pending) record.uuid = doc.uuid
  await writeFile(pathFor(doc.username,pending), JSON.stringify(record, null, 2) + '\n',
    { flag: 'wx', mode: 0o600 })
}
async function promptSecret(name, resume) {
  const hidden = new Writable({ write(_chunk, _enc, done) { done() } })
  const cli = createInterface({ input: stdin, output: hidden, terminal: true, historySize: 0 })
  try {
    if (!stdin.isRaw) stop('This terminal cannot hide input. Open a local interactive terminal.')
    const controller = new AbortController()
    cli.once('SIGINT', () => controller.abort())
    const ask = async label => {
      stderr.write(label)
      try { return await cli.question('', { signal: controller.signal }) }
      catch { stop('Cancelled.') }
      finally { stderr.write('\n') }
    }
    const pass = await ask(name + (resume ? ' • previously chosen password (hidden): ' : ' • new password (hidden): '))
    if (pass.length < 15 || pass.length > 128 || !pass.trim()) stop('Choose a password of 15 to 128 characters.')
    if (!resume && pass !== await ask('Confirm password (hidden): ')) stop('Passwords did not match. No signup sent for ' + name)
    return pass
  } finally { cli.close(); stdin.pause() }
}
async function send(route, body, cookie) {
  const headers = { Origin: origin, 'Content-Type': 'application/json', Accept: 'application/json' }
  if (cookie) headers.Cookie = cookie
  return fetch(base + route, {
    method: 'POST', headers, body: JSON.stringify(body),
    redirect: 'error', signal: AbortSignal.timeout(25000)
  })
}
async function enroll(name, resume) {
  const existing = await load(name, false)
  if (existing) {
    console.log(name + ' already recorded locally. UUID ' + existing.uuid)
    return
  }
  let draft = await load(name, true)
  if (resume && !draft) stop('No pending signup for ' + name + '.')
  if (!resume && draft) stop('A signup attempt is on file for ' + name + '. Check the prior result. No automatic retry.')
  let password = await promptSecret(name, resume)
  if (!draft) {
    const email = 'ttt-' + randomBytes(16).toString('hex') + '@taptaptap.invalid'
    draft = { username: name, email }
    await store(draft, true)
  }
  let result
  try {
    result = resume
      ? await send('/sign-in/email', { email: draft.email, password, rememberMe: false })
      : await send('/sign-up/email', { name, email: draft.email, password })
  } catch {
    stop('Network failure for ' + name + '. The result is uncertain. Do not repeat signup. See --resume.')
  } finally { password = undefined }
  const response = await result.json().catch(() => null)
  // Never print remote error messages, headers, cookies, tokens or full responses.
  if (!result.ok) {
    const safe = new Set(['INVALID_EMAIL','INVALID_EMAIL_OR_PASSWORD','USER_ALREADY_EXISTS',
      'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL','INVALID_ORIGIN','MISSING_ORIGIN',
      'SIGN_UP_DISABLED','EMAIL_NOT_VERIFIED','PASSWORD_TOO_SHORT','PASSWORD_TOO_LONG',
      'PASSWORD_COMPROMISED','TOO_MANY_REQUESTS'])
    const code = safe.has(response?.code) ? ' ' + response.code : ''
    stop(name + ' • Neon returned HTTP ' + result.status + code + '. Stop here. Do not substitute a Gmail address or grant a role.')
  }
  const cookies = result.headers.getSetCookie().map(s => s.split(';',1)[0]).join('; ')
  try {
    const user = response?.user
    if (typeof user?.id !== 'string' || !uuid.test(user.id) ||
        user.email !== draft.email || user.name !== name ||
        (user.role != null && user.role !== 'user') ||
        (!(typeof response.token === 'string' && response.token.length) && !cookies)) {
      stop('Could not confirm an authenticated new user. No mapping approved. Review ' + name + ' in Neon.')
    }
    await store({ ...draft, uuid: user.id }, false)
    console.log(name + ' • UUID ' + user.id + ' • no admin access granted')
  } finally {
    let logout = false
    if (cookies) {
      try {
        const out = await send('/sign-out', {}, cookies)
        logout = out.ok && (await out.json()).success === true
      } catch { /* never expose response details */ }
    }
    if (!logout) stderr.write('Session cleanup could not be confirmed for ' + name + '. Review sessions before any role grant.\n')
  }
}
async function main() {
  const [command, name, ...extra] = process.argv.slice(2)
  if (extra.length || (name !== undefined && !names.includes(name)) ||
      !['--status','--create','--resume'].includes(command) ||
      (command === '--resume' && !name)) { usage(); return }
  console.log('TapTapTap / production Neon Auth • local mapping folder ' + directory)
  if (command === '--status') {
    for (const n of names) {
      const ready = await load(n,false)
      console.log(n + ' • ' + (ready ? ready.uuid : (await load(n,true)) ? 'pending' : 'not started'))
    }
    return
  }
  if (Number(process.versions.node.split('.')[0]) < 22 || !stdin.isTTY || !stderr.isTTY) {
    stop('Use Node 22 or newer in an interactive local terminal. Piped passwords are disabled.')
  }
  try {
    process.loadEnvFile('.env.local')
    const configured = new URL(process.env.NEON_AUTH_BASE_URL ?? '')
    const local = new URL(process.env.NEON_AUTH_SETUP_ORIGIN ?? '')
    if (configured.origin + configured.pathname.replace(/\/$/, '') !== base ||
        configured.search || configured.hash || configured.username || configured.password ||
        local.origin !== origin || local.username || local.password || local.search || local.hash ||
        local.pathname !== '/') throw new Error()
  } catch {
    stop('Pinned Neon endpoint or local origin does not match. No signup sent.')
  }
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0' || process.env.NODE_DEBUG ||
      process.env.NODE_DEBUG_NATIVE || process.execArgv.some(x => x.startsWith('--inspect'))) {
    stop('Turn off debug logging and enable TLS verification before setup.')
  }
  await mkdir(directory, { recursive: true, mode: 0o700 })
  console.log('Use a distinct 15–128 character password for each account. Ctrl+C cancels the current prompt.')
  for (const n of (name ? [name] : names)) await enroll(n, command === '--resume')
  console.log('Use only the finished mapping files for local login configuration. Role approval is separate.')
}
main().catch(error => {
  stderr.write((error instanceof Notice ? error.message :
    'Stopped safely. Check the local mapping folder with --status before proceeding. Do not repeat an uncertain signup.') + '\n')
  process.exitCode = 1
})
