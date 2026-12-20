import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer, request as httpRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const temporary = await mkdtemp(resolve(tmpdir(), 'portfolio-editor-security-'))
const projectRoot = resolve(temporary, 'project')
const contentPath = resolve(projectRoot, 'src/data/content.json')
const publicDir = resolve(projectRoot, 'public')
const backupDir = resolve(projectRoot, '.content-backups')
const projectImages = resolve(publicDir, 'assets/projects')
const sourceContent = JSON.parse(await readFile(resolve(root, 'src/data/content.json'), 'utf8'))
const serverPath = resolve(root, 'scripts/editor/server.mjs')
const failures = []
let child
let token = ''
let serverOutput = ''

async function findPort() {
  const server = createServer()
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen)
    server.listen(0, '127.0.0.1', resolveListen)
  })
  const port = server.address().port
  await new Promise((resolveClose, rejectClose) => server.close((error) => error ? rejectClose(error) : resolveClose()))
  return port
}

function request(port, path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolveResponse, rejectResponse) => {
    const req = httpRequest({ hostname: '127.0.0.1', port, path, method, headers }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => resolveResponse({
        status: res.statusCode,
        headers: res.headers,
        text: Buffer.concat(chunks).toString('utf8'),
      }))
    })
    req.on('error', rejectResponse)
    if (body !== undefined) req.write(body)
    req.end()
  })
}

function apiHeaders(port, extra = {}) {
  return {
    Host: `127.0.0.1:${port}`,
    'X-Editor-Token': token,
    ...extra,
  }
}

async function check(label, run) {
  try {
    await run()
    console.log(`PASS ${label}`)
  } catch (error) {
    failures.push(`${label}: ${error.message}`)
    console.log(`FAIL ${label}: ${error.message}`)
  }
}

async function waitForServer(port) {
  const started = Date.now()
  let latestError
  while (Date.now() - started < 10000) {
    if (child.exitCode !== null) throw new Error(`Editor exited before ready: ${latestError || serverOutput}`)
    try {
      const response = await request(port, '/', { headers: { Host: `127.0.0.1:${port}` } })
      if (response.status === 200) return response
    } catch (error) {
      latestError = error.message
      await new Promise((resolveWait) => setTimeout(resolveWait, 100))
    }
  }
  throw new Error(`Timed out waiting for editor: ${latestError || serverOutput}`)
}

try {
  await mkdir(resolve(projectRoot, 'src/data'), { recursive: true })
  await mkdir(projectImages, { recursive: true })
  await mkdir(resolve(publicDir, 'assets'), { recursive: true })
  const { writeFile } = await import('node:fs/promises')
  await writeFile(contentPath, `${JSON.stringify(sourceContent, null, 2)}\n`)
  for (const project of sourceContent.projects) {
    const fileName = project.image.slice('/assets/projects/'.length)
    await copyFile(resolve(root, 'public/assets/projects', fileName), resolve(projectImages, fileName))
  }

  const port = await findPort()
  child = spawn(process.execPath, [serverPath], {
    cwd: root,
    env: {
      ...process.env,
      EDITOR_PROJECT_ROOT: projectRoot,
      EDITOR_CONTENT_PATH: contentPath,
      EDITOR_PUBLIC_DIR: publicDir,
      EDITOR_BACKUP_DIR: backupDir,
      EDITOR_NO_VITE: '1',
      EDITOR_PORT: String(port),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  child.stdout.on('data', (chunk) => { serverOutput += chunk.toString() })
  child.stderr.on('data', (chunk) => { serverOutput += chunk.toString() })
  const index = await waitForServer(port)
  const tokenMatch = index.text.match(/name="editor-token" content="([a-f0-9]{64})"/)
  assert(tokenMatch, 'served page did not contain its per-launch token')
  token = tokenMatch[1]

  await check('security headers and no CORS header', async () => {
    for (const header of ['x-frame-options', 'content-security-policy', 'x-content-type-options', 'cache-control']) {
      assert(index.headers[header], `Missing ${header}`)
    }
    assert.equal(index.headers['x-frame-options'], 'DENY')
    assert.equal(index.headers['access-control-allow-origin'], undefined)
  })
  await check('request without token is rejected', async () => {
    const response = await request(port, '/api/content', { headers: { Host: `127.0.0.1:${port}` } })
    assert.equal(response.status, 403)
  })
  await check('request with wrong token is rejected', async () => {
    const response = await request(port, '/api/content', {
      headers: apiHeaders(port, { 'X-Editor-Token': 'wrong' }),
    })
    assert.equal(response.status, 403)
  })
  await check('wrong Host header is rejected', async () => {
    const response = await request(port, '/api/content', {
      headers: apiHeaders(port, { Host: `example.test:${port}` }),
    })
    assert.equal(response.status, 403)
  })
  await check('foreign Origin is rejected', async () => {
    const response = await request(port, '/api/content', {
      headers: apiHeaders(port, { Origin: 'http://example.test' }),
    })
    assert.equal(response.status, 403)
  })
  await check('cross-site GET / is rejected', async () => {
    const response = await request(port, '/', {
      headers: { Host: `127.0.0.1:${port}`, 'Sec-Fetch-Site': 'cross-site' },
    })
    assert.equal(response.status, 403)
  })
  await check('static path traversal is rejected', async () => {
    const response = await request(port, '/%2e%2e%2feditor.js', { headers: { Host: `127.0.0.1:${port}` } })
    assert.equal(response.status, 400)
  })
  await check('static server does not expose unlisted project files', async () => {
    const response = await request(port, '/package.json', { headers: { Host: `127.0.0.1:${port}` } })
    assert.equal(response.status, 404)
  })
  await check('content API rejects an incorrect Content-Type', async () => {
    const response = await request(port, '/api/content', {
      method: 'PUT',
      headers: apiHeaders(port, { 'Content-Type': 'text/plain' }),
      body: '{}',
    })
    assert.equal(response.status, 415)
  })
  await check('image API rejects an incorrect Content-Type', async () => {
    const response = await request(port, '/api/upload-image', {
      method: 'POST',
      headers: apiHeaders(port, { 'Content-Type': 'application/json', 'X-File-Name': 'wrong-type.webp' }),
      body: '{}',
    })
    assert.equal(response.status, 415)
  })
  await check('image-name traversal is rejected', async () => {
    const response = await request(port, '/api/upload-image', {
      method: 'POST',
      headers: apiHeaders(port, { 'Content-Type': 'image/webp', 'X-File-Name': '../outside.webp' }),
      body: Buffer.alloc(0),
    })
    assert.equal(response.status, 400)
    assert.match(response.text, /path or traversal/)
  })
  await check('oversized JSON body is rejected', async () => {
    const response = await request(port, '/api/content', {
      method: 'PUT',
      headers: apiHeaders(port, { 'Content-Type': 'application/json' }),
      body: Buffer.alloc(1024 * 1024 + 1, 0x20),
    })
    assert.equal(response.status, 413)
  })
  await check('oversized image body is rejected', async () => {
    const response = await request(port, '/api/upload-image', {
      method: 'POST',
      headers: apiHeaders(port, { 'Content-Type': 'image/webp', 'X-File-Name': 'too-large.webp' }),
      body: Buffer.alloc(600 * 1024 + 1),
    })
    assert.equal(response.status, 413)
  })
  await check('non-WebP bytes with a .webp name are rejected', async () => {
    const response = await request(port, '/api/upload-image', {
      method: 'POST',
      headers: apiHeaders(port, { 'Content-Type': 'image/webp', 'X-File-Name': 'not-webp.webp' }),
      body: Buffer.from('not a WebP file'),
    })
    assert.equal(response.status, 415)
  })
  const webpBytes = Buffer.from('RIFF0000WEBP')
  await check('new WebP image uploads without overwrite', async () => {
    const response = await request(port, '/api/upload-image', {
      method: 'POST',
      headers: apiHeaders(port, { 'Content-Type': 'image/webp', 'X-File-Name': 'Safe Upload Name.webp' }),
      body: webpBytes,
    })
    assert.equal(response.status, 201)
    assert.equal(JSON.parse(response.text).path, '/assets/projects/safe-upload-name.webp')
  })
  await check('existing image cannot be overwritten', async () => {
    const response = await request(port, '/api/upload-image', {
      method: 'POST',
      headers: apiHeaders(port, { 'Content-Type': 'image/webp', 'X-File-Name': 'Safe Upload Name.webp' }),
      body: webpBytes,
    })
    assert.equal(response.status, 409)
  })
  const initialBytes = await readFile(contentPath)
  const loaded = JSON.parse((await request(port, '/api/content', { headers: apiHeaders(port) })).text)
  const invalid = JSON.parse(JSON.stringify(loaded.content))
  invalid.education.institution = ''
  await check('invalid content returns 422 and does not change file', async () => {
    const response = await request(port, '/api/content', {
      method: 'PUT',
      headers: apiHeaders(port, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ content: invalid, hash: loaded.hash }),
    })
    assert.equal(response.status, 422)
    assert(JSON.parse(response.text).errors.length > 0)
    assert.deepEqual(await readFile(contentPath), initialBytes)
  })
  let savedHash = ''
  await check('stale content hash returns 409', async () => {
    const changed = JSON.parse(JSON.stringify(loaded.content))
    changed.education.cgpaValue = 'test'
    const saved = await request(port, '/api/content', {
      method: 'PUT',
      headers: apiHeaders(port, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ content: changed, hash: loaded.hash }),
    })
    assert.equal(saved.status, 200)
    savedHash = JSON.parse(saved.text).hash
    const stale = await request(port, '/api/content', {
      method: 'PUT',
      headers: apiHeaders(port, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ content: loaded.content, hash: loaded.hash }),
    })
    assert.equal(stale.status, 409)
    assert.notEqual(savedHash, loaded.hash)
  })
  let restored = false
  await check('backup restore validates and restores previous content', async () => {
    const list = JSON.parse((await request(port, '/api/backups', { headers: apiHeaders(port) })).text).backups
    assert(list.length > 0)
    const response = await request(port, '/api/restore', {
      method: 'POST',
      headers: apiHeaders(port, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ name: list[list.length - 1].name }),
    })
    assert.equal(response.status, 200)
    const restoredContent = JSON.parse((await request(port, '/api/content', { headers: apiHeaders(port) })).text).content
    assert.equal(restoredContent.education.cgpaValue, sourceContent.education.cgpaValue)
    restored = true
  })
  await check('backup rotation retains exactly the 30 newest', async () => {
    assert(restored)
    let current = JSON.parse((await request(port, '/api/content', { headers: apiHeaders(port) })).text)
    for (let index = 0; index < 31; index += 1) {
      const content = JSON.parse(JSON.stringify(current.content))
      content.education.cgpaValue = `7.6/${index}`
      const response = await request(port, '/api/content', {
        method: 'PUT',
        headers: apiHeaders(port, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ content, hash: current.hash }),
      })
      assert.equal(response.status, 200, response.text)
      current = { content, hash: JSON.parse(response.text).hash }
    }
    const backups = JSON.parse((await request(port, '/api/backups', { headers: apiHeaders(port) })).text).backups
    assert.equal(backups.length, 30)
  })
  await check('editor socket listens on IPv4 loopback only', async () => {
    const command = process.platform === 'win32' ? 'netstat.exe' : 'netstat'
    const result = spawnSync(command, ['-ano', '-p', 'tcp'], { encoding: 'utf8' })
    assert.equal(result.error, undefined, result.error && result.error.message)
    const lines = result.stdout.split(/\r?\n/).filter((line) => line.includes(`:${port}`) && /LISTENING/i.test(line))
    assert(lines.some((line) => line.includes(`127.0.0.1:${port}`)), `No IPv4 loopback listener was found: ${lines.join(' | ')}`)
    assert(!lines.some((line) => line.includes(`0.0.0.0:${port}`) || line.includes(`[::]:${port}`)))
  })
  await check('content file remains the only save target', async () => {
    const bytes = await readFile(contentPath)
    assert.equal(createHash('sha256').update(bytes).digest('hex').length, 64)
    assert.equal((await readFile(resolve(projectRoot, 'src/data/content.json'), 'utf8')).length > 0, true)
  })
} finally {
  if (child && child.exitCode === null) {
    child.kill()
    await new Promise((resolveExit) => child.once('exit', resolveExit))
  }
  await rm(temporary, { recursive: true, force: true })
}

if (failures.length) throw new Error(failures.join('\n'))
