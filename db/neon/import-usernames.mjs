import { readFile, writeFile, rename, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const project = 'small-lab-76191862'
const branch = 'br-fancy-voice-biv1rd33'
const names = ['ervijude', 'testaccount']
const dir = join(homedir(), '.taptaptap', project, branch)
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const alias = /^ttt-[0-9a-f]{32}@taptaptap\.invalid$/

async function main() {
  if (process.argv.length !== 2) throw new Error()
  const base = new URL(process.env.NEON_AUTH_BASE_URL ?? '')
  if (base.origin !== 'https://ep-summer-union-birifh4i.neonauth.c-5.ap-southeast-1.aws.neon.tech' ||
      base.pathname.replace(/\/$/, '') !== '/neondb/auth' || base.search || base.hash || base.username || base.password ||
      new URL(process.env.NEON_AUTH_SETUP_ORIGIN ?? '').origin !== 'http://localhost:3000') throw new Error()
  const mapping = {}
  for (const name of names) {
    const doc = JSON.parse(await readFile(join(dir, name + '.json'), 'utf8'))
    if (doc.project !== project || doc.branch !== branch || doc.username !== name ||
        !uuid.test(doc.uuid ?? '') || !alias.test(doc.email ?? '')) throw new Error()
    mapping[name] = { id: doc.uuid.toLowerCase(), email: doc.email }
  }
  if (mapping.ervijude.id === mapping.testaccount.id || mapping.ervijude.email === mapping.testaccount.email) throw new Error()
  const file = '.env.local'
  let content = await readFile(file, 'utf8')
  const pattern = /^NEON_ADMIN_LOGIN_IDENTITIES=([^\r\n]*)/m
  const encoded = JSON.stringify(mapping)
  const match = content.match(pattern)
  if (match) {
    const existing = match[1].replace(/^'|'$/g, '')
    const parsed = JSON.parse(existing)
    if (names.some(name => parsed[name]?.id?.toLowerCase() !== mapping[name].id || parsed[name]?.email !== mapping[name].email) ||
        Object.keys(parsed).length !== names.length) throw new Error()
    console.log('Existing mapping matches. Nothing changed.')
    return
  }
  content += (content.endsWith('\n') ? '' : '\n') + "NEON_ADMIN_LOGIN_IDENTITIES='" + encoded + "'\n"
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temp, content, { flag: 'wx', mode: 0o600 })
    await rename(temp, file)
  } finally { await unlink(temp).catch(() => {}) }
  console.log('Validated mappings imported into .env.local. Restart the local server.')
}
main().catch(() => {
  console.error('Import refused. Check completed records, pinned configuration and any existing mapping. No mapping was intentionally overwritten.')
  process.exitCode = 1
})
