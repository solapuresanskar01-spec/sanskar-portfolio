import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import {
  mkdir,
  open,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  lstat,
} from 'node:fs/promises'
import { createServer } from 'node:http'
import { basename, dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateContent } from '../validate-content.mjs'
import {
  CONTENT_LIMITS,
  PROJECT_IMAGE_EXTENSIONS,
  PROJECT_IMAGE_FOLDER,
  TOPIC_TARGETS,
} from '../content-schema.mjs'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const DEFAULT_PROJECT_ROOT = resolve(SCRIPT_DIR, '../..')
const PROJECT_ROOT = resolve(process.env.EDITOR_PROJECT_ROOT || DEFAULT_PROJECT_ROOT)
const CONTENT_PATH = resolve(process.env.EDITOR_CONTENT_PATH || resolve(PROJECT_ROOT, 'src/data/content.json'))
const PUBLIC_DIR = resolve(process.env.EDITOR_PUBLIC_DIR || resolve(PROJECT_ROOT, 'public'))
const BACKUP_DIR = resolve(process.env.EDITOR_BACKUP_DIR || resolve(PROJECT_ROOT, '.content-backups'))
const ASSETS_DIR = resolve(PUBLIC_DIR, 'assets')
const PROJECT_IMAGES_DIR = resolve(ASSETS_DIR, 'projects')
const UI_DIR = resolve(SCRIPT_DIR, 'ui')
const PORT = Number(process.env.EDITOR_PORT || 5180)
const TOKEN = randomBytes(32)
const TOKEN_HEX = TOKEN.toString('hex')
const MAX_JSON_BYTES = 1024 * 1024
const MAX_IMAGE_BYTES = 600 * 1024
const UI_FILES = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/editor.js', ['editor.js', 'text/javascript; charset=utf-8']],
  ['/editor.css', ['editor.css', 'text/css; charset=utf-8']],
])
function isWithin(parent, candidate) {
  const path = relative(parent, candidate)
  return path === '' || (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path))
}

async function readBackupBytes(backupPath) {
  assertContained(BACKUP_DIR, backupPath, 'Backup file')
  const info = await lstat(backupPath)
  if (!info.isFile() || info.isSymbolicLink()) throw new Error('Backup path must be a regular file')
  return readFile(backupPath)
}

function assertContained(parent, candidate, label) {
  if (!isWithin(parent, candidate)) throw new Error(`${label} must stay inside its allowed folder`)
}

function jsonResponse(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(value))
}

function textResponse(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' })
  res.end(text)
}

function setSecurityHeaders(res) {
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-src http://127.0.0.1:5173 http://localhost:5173; frame-ancestors 'none'; connect-src 'self'; img-src 'self' data: blob:",
  )
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cache-Control', 'no-store')
}

function fail(res, status, message, extra = {}) {
  jsonResponse(res, status, { error: message, ...extra })
}

function verifyRequest(req, res, requestUrl) {
  const host = req.headers.host
  if (host !== `127.0.0.1:${PORT}` && host !== `localhost:${PORT}`) {
    fail(res, 403, 'Host header is not allowed')
    return false
  }

  const origin = req.headers.origin
  if (origin && origin !== `http://${host}`) {
    fail(res, 403, 'Origin is not allowed')
    return false
  }

  if (requestUrl.pathname === '/' && req.headers['sec-fetch-site'] === 'cross-site') {
    fail(res, 403, 'Cross-site page requests are not allowed')
    return false
  }

  if (requestUrl.pathname.startsWith('/api/')) {
    const tokenHeader = String(req.headers['x-editor-token'] || '')
    const supplied = /^[a-f0-9]{64}$/.test(tokenHeader) ? Buffer.from(tokenHeader, 'hex') : Buffer.alloc(0)
    if (supplied.length !== TOKEN.length || !timingSafeEqual(supplied, TOKEN)) {
      fail(res, 403, 'Editor token is missing or invalid')
      return false
    }
  }

  return true
}

function rejectUnsafeUrl(rawUrl) {
  if (rawUrl.includes('\\') || /%2f|%5c/i.test(rawUrl)) return true
  let decoded
  try {
    decoded = decodeURIComponent(rawUrl.split('?')[0])
  } catch {
    return true
  }

  return decoded.split('/').some((part) => part === '..' || part === '.')
}

function requestContentType(req, expected) {
  const contentType = String(req.headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase()
  return contentType === expected
}

function readBody(req, maximumBytes) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = []
    let length = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      if (tooLarge) return
      length += chunk.length
      if (length > maximumBytes) {
        tooLarge = true
        rejectBody(Object.assign(new Error(`Request body exceeds ${maximumBytes} bytes`), { status: 413 }))
        req.resume()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (!tooLarge) resolveBody(Buffer.concat(chunks))
    })
    req.on('error', rejectBody)
  })
}

async function ensureSafeDirectory(directory, allowedParent) {
  assertContained(allowedParent, directory, 'Directory')
  await mkdir(directory, { recursive: true })
  const info = await lstat(directory)
  if (!info.isDirectory() || info.isSymbolicLink()) {
    throw new Error('Configured directory must be a real directory')
  }
}

async function atomicWrite(filePath, data, allowedParent) {
  assertContained(allowedParent, filePath, 'File')
  await ensureSafeDirectory(dirname(filePath), allowedParent)
  const temporaryPath = resolve(dirname(filePath), `.editor-${randomBytes(12).toString('hex')}.tmp`)
  assertContained(allowedParent, temporaryPath, 'Temporary file')
  let handle
  try {
    handle = await open(temporaryPath, 'wx', 0o600)
    await handle.writeFile(data)
    await handle.sync()
    await handle.close()
    handle = undefined
    await rename(temporaryPath, filePath)
  } catch (error) {
    if (handle) await handle.close()
    await rm(temporaryPath, { force: true })
    throw error
  }
}

async function readContentBytes() {
  assertContained(PROJECT_ROOT, CONTENT_PATH, 'Content file')
  if (basename(CONTENT_PATH) !== 'content.json') throw new Error('Configured content file must be named content.json')
  if (isWithin(PUBLIC_DIR, CONTENT_PATH) || isWithin(BACKUP_DIR, CONTENT_PATH)) {
    throw new Error('Content file must be outside public assets and the backup folder')
  }
  const info = await lstat(CONTENT_PATH)
  if (!info.isFile() || info.isSymbolicLink()) throw new Error('Content path must be a regular file')
  return readFile(CONTENT_PATH)
}

async function readContent() {
  const bytes = await readContentBytes()
  const content = JSON.parse(bytes.toString('utf8'))
  return { bytes, content, hash: createHash('sha256').update(bytes).digest('hex') }
}

function safeBackupName(name) {
  return typeof name === 'string' && /^content-\d{8}T\d{6}Z-[a-f0-9]{8}\.json$/.test(name)
}

async function backupCurrent(bytes) {
  await ensureSafeDirectory(BACKUP_DIR, PROJECT_ROOT)
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const backupName = `content-${stamp}-${randomBytes(4).toString('hex')}.json`
  const backupPath = resolve(BACKUP_DIR, backupName)
  assertContained(BACKUP_DIR, backupPath, 'Backup file')
  const handle = await open(backupPath, 'wx', 0o600)
  try {
    await handle.writeFile(bytes)
    await handle.sync()
  } finally {
    await handle.close()
  }
  await rotateBackups()
  return backupName
}

async function rotateBackups() {
  const entries = await readdir(BACKUP_DIR, { withFileTypes: true })
  const backups = []
  for (const entry of entries) {
    if (!entry.isFile() || !safeBackupName(entry.name)) continue
    const filePath = resolve(BACKUP_DIR, entry.name)
    assertContained(BACKUP_DIR, filePath, 'Backup file')
    backups.push({ filePath, mtimeMs: (await stat(filePath)).mtimeMs })
  }
  backups.sort((left, right) => right.mtimeMs - left.mtimeMs)
  await Promise.all(backups.slice(30).map(({ filePath }) => rm(filePath)))
}

async function listImages() {
  try {
    const info = await lstat(PROJECT_IMAGES_DIR)
    if (!info.isDirectory() || info.isSymbolicLink()) return []
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }

  const entries = await readdir(PROJECT_IMAGES_DIR, { withFileTypes: true })
  const images = []
  for (const entry of entries) {
    const extension = extname(entry.name).toLowerCase()
    if (!entry.isFile() || !PROJECT_IMAGE_EXTENSIONS.includes(extension)) continue
    const imagePath = resolve(PROJECT_IMAGES_DIR, entry.name)
    assertContained(PROJECT_IMAGES_DIR, imagePath, 'Project image')
    images.push(`${PROJECT_IMAGE_FOLDER}${entry.name}`)
  }
  return images.sort()
}

function runProcess(command, args, { cwd, env = process.env } = {}) {
  return new Promise((resolveProcess, rejectProcess) => {
    const child = spawn(command, args, { cwd, env, shell: false, windowsHide: true })
    let stdout = ''
    let stderr = ''
    let output = ''
    child.stdout?.on('data', (chunk) => {
      const text = chunk.toString()
      stdout += text
      output += text
    })
    child.stderr?.on('data', (chunk) => {
      const text = chunk.toString()
      stderr += text
      output += text
    })
    child.on('error', rejectProcess)
    child.on('close', (code, signal) => {
      resolveProcess({ code: code === null ? 1 : code, signal, stdout, stderr, output })
    })
  })
}

async function gitOutput(args) {
  const result = await runProcess('git', args, { cwd: PROJECT_ROOT })
  if (result.code !== 0) {
    throw new Error((result.stderr || result.stdout || `git ${args[0]} failed`).trim())
  }
  return result.stdout.trim()
}

function isPublishPath(filePath) {
  if (filePath === 'src/data/content.json') return true
  const prefix = 'public/assets/projects/'
  if (!filePath.startsWith(prefix)) return false
  const name = filePath.slice(prefix.length)
  if (!name || name.includes('/') || name.includes('\\') || name === '.' || name === '..') return false
  return PROJECT_IMAGE_EXTENSIONS.includes(extname(name).toLowerCase())
}

async function changedPublishFiles() {
  const [tracked, untracked] = await Promise.all([
    gitOutput(['diff', '--name-only', 'HEAD', '--']),
    gitOutput(['ls-files', '--others', '--exclude-standard']),
  ])
  const paths = [...tracked.split(/\r?\n/), ...untracked.split(/\r?\n/)]
    .filter(Boolean)
    .filter((filePath) => isPublishPath(filePath))
  return [...new Set(paths)].sort()
}

function lastLines(text, count = 40) {
  const lines = text.split(/\r?\n/)
  while (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines.slice(-count).join('\n')
}

function containsControlCharacters(value) {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code < 32 || (code >= 127 && code <= 159)) return true
  }
  return false
}

function getNpmCli() {
  const npmExecPath = process.env.npm_execpath
  if (npmExecPath && existsSync(npmExecPath)) return npmExecPath
  const nodeDirectory = dirname(process.execPath)
  const candidates = [
    resolve(nodeDirectory, 'node_modules/npm/bin/npm-cli.js'),
    resolve(nodeDirectory, '../node_modules/npm/bin/npm-cli.js'),
  ]
  return candidates.find((candidate) => existsSync(candidate))
}

async function publishPreview() {
  const [branch, remote, files] = await Promise.all([
    gitOutput(['rev-parse', '--abbrev-ref', 'HEAD']),
    gitOutput(['remote', 'get-url', 'origin']).catch(() => ''),
    changedPublishFiles(),
  ])
  return { branch, remote, files }
}

async function publish(data) {
  const staged = await gitOutput(['diff', '--cached', '--name-only'])
  if (staged) {
    return { status: 409, body: { error: 'The Git index already has staged files. Commit or unstage them first.' } }
  }

  const npmCli = getNpmCli()
  if (!npmCli) {
    return { status: 500, body: { error: 'Could not locate npm-cli.js to run the build.' } }
  }
  const build = await runProcess(process.execPath, [npmCli, 'run', 'build'], { cwd: PROJECT_ROOT })
  const buildOutput = lastLines(build.output)
  if (build.code !== 0) {
    return { status: 422, body: { error: 'Build failed; publish stopped.', buildOutput } }
  }

  const branch = await gitOutput(['rev-parse', '--abbrev-ref', 'HEAD'])
  if (data.confirm !== branch) {
    return { status: 400, body: { error: 'Confirmation must exactly match the current Git branch.', branch, buildOutput } }
  }

  const note = data.note === undefined ? '' : data.note
  if (typeof note !== 'string' || note.length > 100 || containsControlCharacters(note)) {
    return { status: 400, body: { error: 'The publish note must be at most 100 printable characters.' } }
  }

  const files = await changedPublishFiles()
  if (files.length === 0) {
    return { status: 400, body: { error: 'There are no allowed content or project-image changes to publish.', buildOutput } }
  }

  if (process.env.EDITOR_DRY_RUN === '1') {
    return {
      status: 200,
      body: {
        branch,
        buildOutput,
        wouldRun: [
          `git add -- ${files.join(' ')}`,
          'verify staged list',
          `git commit -m ${note ? JSON.stringify(`Update portfolio content: ${note}`) : JSON.stringify('Update portfolio content')}`,
          'git push',
        ],
      },
    }
  }

  const add = await runProcess('git', ['add', '--', ...files], { cwd: PROJECT_ROOT })
  if (add.code !== 0) {
    return { status: 500, body: { error: 'git add failed.', output: lastLines(`${add.stdout}\n${add.stderr}`) } }
  }
  const stagedFiles = (await gitOutput(['diff', '--cached', '--name-only', '--no-renames']))
    .split(/\r?\n/)
    .filter(Boolean)
    .sort()
  if (JSON.stringify(stagedFiles) !== JSON.stringify(files)) {
    return { status: 409, body: { error: 'The staged file list did not match the allowed publish list.', stagedFiles, files } }
  }

  const message = note ? `Update portfolio content: ${note}` : 'Update portfolio content'
  const commit = await runProcess('git', ['commit', '-m', message], { cwd: PROJECT_ROOT })
  if (commit.code !== 0) {
    return { status: 500, body: { error: 'git commit failed.', output: lastLines(`${commit.stdout}\n${commit.stderr}`) } }
  }
  const commitHash = await gitOutput(['rev-parse', 'HEAD'])
  const push = await runProcess('git', ['push'], { cwd: PROJECT_ROOT })
  const pushOutput = lastLines(`${push.stdout}\n${push.stderr}`)
  if (push.code !== 0) {
    return {
      status: 502,
      body: {
        error: 'Push failed. The commit exists locally; retry with git push from the project directory.',
        commitHash,
        pushOutput,
      },
    }
  }

  return { status: 200, body: { branch, commitHash, pushOutput, buildOutput } }
}

function decodeUploadName(value) {
  if (!value || /[\\/]|%2f|%5c|\.\./i.test(value)) {
    throw new Error('Image name must not contain a path or traversal sequence')
  }
  let stem = basename(value, extname(value)).toLowerCase()
  stem = stem.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (stem.length < 3 || stem.length > 60) {
    throw new Error('Image name must sanitize to 3 to 60 lowercase letters, numbers, or hyphens')
  }
  return `${stem}.webp`
}

async function handleUpload(req, res) {
  if (!requestContentType(req, 'image/webp')) return fail(res, 415, 'Upload Content-Type must be image/webp')
  let name
  try {
    name = decodeUploadName(String(req.headers['x-file-name'] || ''))
  } catch (error) {
    return fail(res, 400, error.message)
  }
  let bytes
  try {
    bytes = await readBody(req, MAX_IMAGE_BYTES)
  } catch (error) {
    return fail(res, error.status || 400, error.message)
  }

  if (bytes.length < 12 ||
      bytes.toString('ascii', 0, 4) !== 'RIFF' ||
      bytes.toString('ascii', 8, 12) !== 'WEBP') {
    return fail(res, 415, 'The uploaded bytes are not a valid WebP container')
  }

  await ensureSafeDirectory(PROJECT_IMAGES_DIR, PUBLIC_DIR)
  const imagePath = resolve(PROJECT_IMAGES_DIR, name)
  assertContained(PROJECT_IMAGES_DIR, imagePath, 'Image path')
  try {
    const handle = await open(imagePath, 'wx', 0o644)
    try {
      await handle.writeFile(bytes)
      await handle.sync()
    } finally {
      await handle.close()
    }
  } catch (error) {
    if (error.code === 'EEXIST') return fail(res, 409, 'An image with that name already exists')
    await rm(imagePath, { force: true })
    throw error
  }
  return jsonResponse(res, 201, { path: `${PROJECT_IMAGE_FOLDER}${name}` })
}

async function serveStatic(req, res, pathname) {
  const descriptor = UI_FILES.get(pathname)
  if (!descriptor || (req.method !== 'GET' && req.method !== 'HEAD')) {
    return textResponse(res, 404, 'Not found')
  }
  const [filename, contentType] = descriptor
  const filePath = resolve(UI_DIR, filename)
  assertContained(UI_DIR, filePath, 'UI file')
  const info = await lstat(filePath)
  if (!info.isFile() || info.isSymbolicLink()) throw new Error('Editor UI path must be a regular file')
  let contents = await readFile(filePath)
  if (filename === 'index.html') {
    const schema = JSON.stringify({
      CONTENT_LIMITS,
      PROJECT_IMAGE_EXTENSIONS,
      PROJECT_IMAGE_FOLDER,
      TOPIC_TARGETS,
    }).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
    contents = Buffer.from(
      contents.toString('utf8')
        .replaceAll('__EDITOR_TOKEN__', TOKEN_HEX)
        .replaceAll('__EDITOR_SCHEMA__', schema),
    )
  }
  res.writeHead(200, { 'Content-Type': contentType })
  if (req.method === 'HEAD') return res.end()
  return res.end(contents)
}

async function handleApi(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/content') {
    const { content, hash } = await readContent()
    return jsonResponse(res, 200, { content, hash, images: await listImages() })
  }

  if (req.method === 'PUT' && pathname === '/api/content') {
    if (!requestContentType(req, 'application/json')) return fail(res, 415, 'Content-Type must be application/json')
    let data
    try {
      data = JSON.parse((await readBody(req, MAX_JSON_BYTES)).toString('utf8'))
    } catch (error) {
      return fail(res, error.status || 400, error.status === 413 ? error.message : 'Request body must be valid JSON')
    }
    if (!data || typeof data !== 'object' || !data.content || typeof data.hash !== 'string') {
      return fail(res, 400, 'Request must include content and its loaded hash')
    }

    const currentBytes = await readContentBytes()
    const currentHash = createHash('sha256').update(currentBytes).digest('hex')
    if (currentHash !== data.hash) return fail(res, 409, 'File changed on disk; reload before saving')
    const errors = validateContent(data.content, { publicDir: PUBLIC_DIR })
    if (errors.length) return fail(res, 422, 'Content validation failed', { errors })

    await backupCurrent(currentBytes)
    const nextBytes = Buffer.from(`${JSON.stringify(data.content, null, 2)}\n`, 'utf8')
    await atomicWrite(CONTENT_PATH, nextBytes, PROJECT_ROOT)
    return jsonResponse(res, 200, {
      hash: createHash('sha256').update(nextBytes).digest('hex'),
      savedAt: new Date().toISOString(),
    })
  }

  if (req.method === 'GET' && pathname === '/api/backups') {
    await ensureSafeDirectory(BACKUP_DIR, PROJECT_ROOT)
    const entries = await readdir(BACKUP_DIR, { withFileTypes: true })
    const backups = []
    for (const entry of entries) {
      if (!entry.isFile() || !safeBackupName(entry.name)) continue
      const backupPath = resolve(BACKUP_DIR, entry.name)
      assertContained(BACKUP_DIR, backupPath, 'Backup file')
      backups.push({ name: entry.name, modifiedAt: (await stat(backupPath)).mtime.toISOString() })
    }
    backups.sort((left, right) => right.name.localeCompare(left.name))
    return jsonResponse(res, 200, { backups })
  }

  if (req.method === 'POST' && pathname === '/api/restore') {
    if (!requestContentType(req, 'application/json')) return fail(res, 415, 'Content-Type must be application/json')
    let data
    try {
      data = JSON.parse((await readBody(req, MAX_JSON_BYTES)).toString('utf8'))
    } catch (error) {
      return fail(res, error.status || 400, error.status === 413 ? error.message : 'Request body must be valid JSON')
    }
    if (!data || !safeBackupName(data.name)) return fail(res, 400, 'A valid backup name is required')
    const backupPath = resolve(BACKUP_DIR, data.name)
    assertContained(BACKUP_DIR, backupPath, 'Backup path')
    const backupBytes = await readBackupBytes(backupPath)
    let backupContent
    try {
      backupContent = JSON.parse(backupBytes.toString('utf8'))
    } catch {
      return fail(res, 422, 'Backup file is not valid JSON')
    }
    const errors = validateContent(backupContent, { publicDir: PUBLIC_DIR })
    if (errors.length) return fail(res, 422, 'Backup content validation failed', { errors })
    const currentBytes = await readContentBytes()
    await backupCurrent(currentBytes)
    const restoredBytes = Buffer.from(`${JSON.stringify(backupContent, null, 2)}\n`, 'utf8')
    await atomicWrite(CONTENT_PATH, restoredBytes, PROJECT_ROOT)
    return jsonResponse(res, 200, {
      hash: createHash('sha256').update(restoredBytes).digest('hex'),
      savedAt: new Date().toISOString(),
    })
  }

  if (req.method === 'POST' && pathname === '/api/upload-image') {
    return handleUpload(req, res)
  }

  if (req.method === 'GET' && pathname === '/api/publish-preview') {
    return jsonResponse(res, 200, await publishPreview())
  }

  if (req.method === 'POST' && pathname === '/api/publish') {
    if (!requestContentType(req, 'application/json')) return fail(res, 415, 'Content-Type must be application/json')
    let data
    try {
      data = JSON.parse((await readBody(req, MAX_JSON_BYTES)).toString('utf8'))
    } catch (error) {
      return fail(res, error.status || 400, error.status === 413 ? error.message : 'Request body must be valid JSON')
    }
    const result = await publish(data || {})
    return jsonResponse(res, result.status, result.body)
  }

  return fail(res, 404, 'API endpoint not found')
}

async function start() {
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error('EDITOR_PORT must be a valid TCP port')
  }
  assertContained(PROJECT_ROOT, CONTENT_PATH, 'Content file')
  assertContained(PROJECT_ROOT, BACKUP_DIR, 'Backup directory')
  if (basename(CONTENT_PATH) !== 'content.json') throw new Error('Configured content file must be named content.json')
  if (BACKUP_DIR === PROJECT_ROOT) throw new Error('Backup directory must be a dedicated folder inside the project')
  if (isWithin(PUBLIC_DIR, BACKUP_DIR)) throw new Error('Backup directory must stay outside public assets')
  if (isWithin(PUBLIC_DIR, CONTENT_PATH) || isWithin(BACKUP_DIR, CONTENT_PATH)) {
    throw new Error('Content file must be outside public assets and the backup folder')
  }
  assertContained(PUBLIC_DIR, PROJECT_IMAGES_DIR, 'Project image directory')
  await ensureSafeDirectory(PUBLIC_DIR, PROJECT_ROOT)
  await ensureSafeDirectory(ASSETS_DIR, PUBLIC_DIR)
  await ensureSafeDirectory(PROJECT_IMAGES_DIR, ASSETS_DIR)
  await ensureSafeDirectory(BACKUP_DIR, PROJECT_ROOT)

  const server = createServer(async (req, res) => {
    setSecurityHeaders(res)
    let requestUrl
    try {
      requestUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`)
    } catch {
      return textResponse(res, 400, 'Invalid request URL')
    }
    if (rejectUnsafeUrl(req.url || '')) return textResponse(res, 400, 'Unsafe URL path')
    if (!verifyRequest(req, res, requestUrl)) return

    try {
      if (requestUrl.pathname.startsWith('/api/')) {
        await handleApi(req, res, requestUrl.pathname)
      } else {
        await serveStatic(req, res, requestUrl.pathname)
      }
    } catch (error) {
      if (!res.headersSent) fail(res, 500, error.message || 'Editor request failed')
      else res.destroy()
    }
  })

  let viteChild
  let isShuttingDown = false
  function shutdown(exitCode = 0) {
    if (isShuttingDown) return
    isShuttingDown = true
    if (viteChild && viteChild.exitCode === null && !viteChild.killed) viteChild.kill()
    server.close(() => {
      process.exitCode = exitCode
    })
    if (!server.listening) process.exitCode = exitCode
  }

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`Local content editor port ${PORT} is busy. Stop the process using 127.0.0.1:${PORT} or set EDITOR_PORT.`)
    } else {
      console.error(`Local content editor server failed: ${error.message}`)
    }
    shutdown(1)
  })

  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen)
    server.listen(PORT, '127.0.0.1', () => {
      server.removeListener('error', rejectListen)
      resolveListen()
    })
  })
  console.log(`Local content editor: http://127.0.0.1:${PORT}`)

  if (process.env.EDITOR_NO_VITE !== '1') {
    const vitePath = resolve(PROJECT_ROOT, 'node_modules/vite/bin/vite.js')
    if (!existsSync(vitePath)) {
      console.error('Vite was not found at node_modules/vite/bin/vite.js')
      shutdown(1)
      return
    }
    viteChild = spawn(process.execPath, [vitePath, '--host', '127.0.0.1', '--port', '5173', '--strictPort'], {
      cwd: PROJECT_ROOT,
      stdio: 'inherit',
      shell: false,
      windowsHide: true,
    })
    viteChild.on('error', (error) => {
      console.error(`Vite could not start: ${error.message}`)
      shutdown(1)
    })
    viteChild.on('exit', (code) => {
      if (!isShuttingDown) {
        console.error(`Vite stopped unexpectedly (exit ${code === null ? 'signal' : code})`)
        shutdown(code === 0 ? 0 : 1)
      }
    })
  }

  process.on('SIGINT', () => shutdown(0))
  process.on('SIGTERM', () => shutdown(0))
  process.on('uncaughtException', (error) => {
    console.error(`Local content editor crashed: ${error.message}`)
    shutdown(1)
  })
}

start().catch((error) => {
  console.error(`Local content editor could not start: ${error.message}`)
  process.exitCode = 1
})
