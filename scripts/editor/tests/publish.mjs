import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer, request as httpRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const temporary = await mkdtemp(resolve(tmpdir(), 'portfolio-editor-publish-'))
const projectRoot = resolve(temporary, 'project')
const remoteDir = resolve(temporary, 'origin.git')
const contentPath = resolve(projectRoot, 'src/data/content.json')
const publicDir = resolve(projectRoot, 'public')
const backupDir = resolve(projectRoot, '.content-backups')
const projectImages = resolve(publicDir, 'assets/projects')
const serverPath = resolve(root, 'scripts/editor/server.mjs')
const sourceContent = JSON.parse(await readFile(resolve(root, 'src/data/content.json'), 'utf8'))
const failures = []
let child
let serverOutput = ''

function command(binary, args, cwd) {
  const result = spawnSync(binary, args, { cwd, encoding: 'utf8', windowsHide: true })
  if (result.error || result.status !== 0) {
    throw new Error(`${binary} ${args.join(' ')} failed: ${result.error?.message || result.stderr || result.stdout}`)
  }
  return result.stdout.trim()
}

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

async function check(label, run) {
  try {
    await run()
    console.log(`PASS ${label}`)
  } catch (error) {
    failures.push(`${label}: ${error.message}`)
    console.log(`FAIL ${label}: ${error.message}`)
  }
}

async function startEditor(port, dryRun = false) {
  child = spawn(process.execPath, [serverPath], {
    cwd: root,
    env: {
      ...process.env,
      EDITOR_PROJECT_ROOT: projectRoot,
      EDITOR_CONTENT_PATH: contentPath,
      EDITOR_PUBLIC_DIR: publicDir,
      EDITOR_BACKUP_DIR: backupDir,
      EDITOR_NO_VITE: '1',
      EDITOR_DRY_RUN: dryRun ? '1' : '0',
      EDITOR_PORT: String(port),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  serverOutput = ''
  child.stdout.on('data', (chunk) => { serverOutput += chunk.toString() })
  child.stderr.on('data', (chunk) => { serverOutput += chunk.toString() })
  const started = Date.now()
  while (Date.now() - started < 10000) {
    if (child.exitCode !== null) throw new Error(`Editor exited before ready: ${serverOutput}`)
    try {
      const response = await request(port, '/', { headers: { Host: `127.0.0.1:${port}` } })
      if (response.status === 200) {
        const match = response.text.match(/name="editor-token" content="([a-f0-9]{64})"/)
        if (!match) throw new Error('Editor page did not expose a token')
        return match[1]
      }
    } catch {
      await new Promise((resolveWait) => setTimeout(resolveWait, 100))
    }
  }
  throw new Error(`Timed out starting editor: ${serverOutput}`)
}

async function stopEditor() {
  if (!child || child.exitCode !== null) return
  child.kill()
  await new Promise((resolveExit) => child.once('exit', resolveExit))
}

function apiHeaders(port, token, additional = {}) {
  return {
    Host: `127.0.0.1:${port}`,
    'X-Editor-Token': token,
    'Content-Type': 'application/json',
    ...additional,
  }
}

try {
  await mkdir(resolve(projectRoot, 'src/data'), { recursive: true })
  await mkdir(projectImages, { recursive: true })
  await mkdir(resolve(publicDir, 'assets'), { recursive: true })
  await writeFile(contentPath, `${JSON.stringify(sourceContent, null, 2)}\n`)
  await writeFile(resolve(projectRoot, 'package.json'), JSON.stringify({
    name: 'editor-publish-test',
    private: true,
    type: 'module',
    scripts: { build: 'node build-ok.mjs' },
  }, null, 2))
  await writeFile(resolve(projectRoot, 'build-ok.mjs'), 'process.exitCode = 0\n')
  await writeFile(resolve(projectRoot, 'build-fail.mjs'), 'process.exitCode = 1\n')
  for (const project of sourceContent.projects) {
    const fileName = project.image.slice('/assets/projects/'.length)
    await copyFile(resolve(root, 'public/assets/projects', fileName), resolve(projectImages, fileName))
  }

  await mkdir(remoteDir)
  command('git', ['init', '--bare', remoteDir], temporary)
  command('git', ['init', '-b', 'editor-test'], projectRoot)
  command('git', ['config', 'user.name', 'Portfolio Test'], projectRoot)
  command('git', ['config', 'user.email', 'portfolio-test@example.invalid'], projectRoot)
  command('git', ['remote', 'add', 'origin', remoteDir], projectRoot)
  command('git', ['config', 'branch.editor-test.remote', 'origin'], projectRoot)
  command('git', ['config', 'branch.editor-test.merge', 'refs/heads/editor-test'], projectRoot)
  command('git', ['add', '--', 'package.json', 'build-ok.mjs', 'build-fail.mjs', 'src/data/content.json', 'public/assets/projects'], projectRoot)
  command('git', ['commit', '-m', 'Initial content'], projectRoot)
  const initialHash = command('git', ['rev-parse', 'HEAD'], projectRoot)

  const port = await findPort()
  let token = await startEditor(port)
  const preview = await request(port, '/api/publish-preview', { headers: apiHeaders(port, token) })
  assert.equal(preview.status, 200, preview.text)
  const previewData = JSON.parse(preview.text)
  const branch = previewData.branch
  assert.equal(branch, 'editor-test')
  assert.equal(resolve(previewData.remote), remoteDir)

  const loaded = JSON.parse((await request(port, '/api/content', { headers: apiHeaders(port, token) })).text)
  const changedContent = JSON.parse(JSON.stringify(loaded.content))
  changedContent.education.cgpaValue = 'test publish'
  const saved = await request(port, '/api/content', {
    method: 'PUT',
    headers: apiHeaders(port, token),
    body: JSON.stringify({ content: changedContent, hash: loaded.hash }),
  })
  assert.equal(saved.status, 200, saved.text)
  assert(command('git', ['diff', '--name-only', 'HEAD', '--'], projectRoot).includes('src/data/content.json'))
  await writeFile(resolve(projectImages, 'publish-test.webp'), Buffer.from('RIFF0000WEBP'))
  const changedPreview = JSON.parse((await request(port, '/api/publish-preview', {
    headers: apiHeaders(port, token),
  })).text)
  assert.deepEqual(changedPreview.files, ['public/assets/projects/publish-test.webp', 'src/data/content.json'])

  await check('wrong branch confirmation refuses publishing after build', async () => {
    const result = await request(port, '/api/publish', {
      method: 'POST',
      headers: apiHeaders(port, token),
      body: JSON.stringify({ confirm: 'wrong-branch' }),
    })
    assert.equal(result.status, 400, result.text)
    assert.match(JSON.parse(result.text).buildOutput, /editor-publish-test|build-ok/)
    assert.equal(command('git', ['rev-parse', 'HEAD'], projectRoot), initialHash)
  })

  await check('staged files block publishing before build', async () => {
    await writeFile(resolve(projectRoot, 'staged.txt'), 'staged')
    command('git', ['add', '--', 'staged.txt'], projectRoot)
    const result = await request(port, '/api/publish', {
      method: 'POST',
      headers: apiHeaders(port, token),
      body: JSON.stringify({ confirm: branch }),
    })
    assert.equal(result.status, 409, result.text)
    assert.match(result.text, /staged files/)
    command('git', ['reset', 'HEAD', '--', 'staged.txt'], projectRoot)
  })

  await check('build failure stops before commit and push', async () => {
    await writeFile(resolve(projectRoot, 'package.json'), JSON.stringify({
      name: 'editor-publish-test',
      private: true,
      type: 'module',
      scripts: { build: 'node build-fail.mjs' },
    }, null, 2))
    const result = await request(port, '/api/publish', {
      method: 'POST',
      headers: apiHeaders(port, token),
      body: JSON.stringify({ confirm: branch }),
    })
    assert.equal(result.status, 422, result.text)
    assert.match(JSON.parse(result.text).buildOutput, /build-fail/)
    assert.equal(command('git', ['rev-parse', 'HEAD'], projectRoot), initialHash)
    await writeFile(resolve(projectRoot, 'package.json'), JSON.stringify({
      name: 'editor-publish-test',
      private: true,
      type: 'module',
      scripts: { build: 'node build-ok.mjs' },
    }, null, 2))
  })

  await check('publish commits only allowed content and pushes to local bare remote', async () => {
    const result = await request(port, '/api/publish', {
      method: 'POST',
      headers: apiHeaders(port, token),
      body: JSON.stringify({ confirm: branch, note: 'temp test' }),
    })
    assert.equal(result.status, 200, result.text)
    const published = JSON.parse(result.text)
    assert.match(published.commitHash, /^[a-f0-9]{40,64}$/)
    assert.equal(command('git', ['rev-parse', 'HEAD'], projectRoot), published.commitHash)
    assert.equal(command('git', ['--git-dir', remoteDir, 'rev-parse', 'refs/heads/editor-test'], temporary), published.commitHash)
    assert.match(command('git', ['show', '-s', '--format=%s', 'HEAD'], projectRoot), /^Update portfolio content: temp test$/)
    assert.deepEqual(
      command('git', ['show', '--format=', '--name-only', 'HEAD'], projectRoot).split(/\r?\n/).filter(Boolean).sort(),
      ['public/assets/projects/publish-test.webp', 'src/data/content.json'],
    )
  })

  await stopEditor()
  token = await startEditor(port, true)
  await check('dry-run builds and confirms but skips all Git writes', async () => {
    const current = JSON.parse((await request(port, '/api/content', { headers: apiHeaders(port, token) })).text)
    const content = JSON.parse(JSON.stringify(current.content))
    content.education.cgpaValue = 'dry run'
    const savedDraft = await request(port, '/api/content', {
      method: 'PUT',
      headers: apiHeaders(port, token),
      body: JSON.stringify({ content, hash: current.hash }),
    })
    assert.equal(savedDraft.status, 200, savedDraft.text)
    const before = command('git', ['rev-parse', 'HEAD'], projectRoot)
    const result = await request(port, '/api/publish', {
      method: 'POST',
      headers: apiHeaders(port, token),
      body: JSON.stringify({ confirm: branch }),
    })
    assert.equal(result.status, 200, result.text)
    const preview = JSON.parse(result.text)
    assert(preview.wouldRun.some((item) => item.startsWith('git add --')))
    assert.equal(command('git', ['rev-parse', 'HEAD'], projectRoot), before)
    assert.equal(command('git', ['--git-dir', remoteDir, 'rev-parse', 'refs/heads/editor-test'], temporary), before)
  })
} catch (error) {
  failures.push(`publish test setup: ${error.message}`)
  console.log(`FAIL publish test setup: ${error.message}`)
} finally {
  await stopEditor()
  await rm(temporary, { recursive: true, force: true })
}

if (failures.length) throw new Error(failures.join('\n'))
