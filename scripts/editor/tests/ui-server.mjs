import { spawn, spawnSync } from 'node:child_process'
import { cp, copyFile, mkdir, mkdtemp, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const temporary = await mkdtemp(resolve(tmpdir(), 'portfolio-editor-ui-'))
const projectRoot = resolve(temporary, 'project')
const serverPath = resolve(root, 'scripts/editor/server.mjs')
const childEnv = {
  ...process.env,
  EDITOR_PROJECT_ROOT: projectRoot,
  EDITOR_CONTENT_PATH: resolve(projectRoot, 'src/data/content.json'),
  EDITOR_PUBLIC_DIR: resolve(projectRoot, 'public'),
  EDITOR_BACKUP_DIR: resolve(projectRoot, '.content-backups'),
  EDITOR_PORT: '5180',
}
let editor
let stopping = false

function git(args) {
  const result = spawnSync('git', args, { cwd: projectRoot, encoding: 'utf8', windowsHide: true })
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.message || result.stderr || `git ${args[0]} failed`)
  }
}

async function stop() {
  if (stopping) return
  stopping = true
  if (editor && editor.exitCode === null) {
    editor.kill('SIGTERM')
    await new Promise((resolveExit) => editor.once('exit', resolveExit))
  }
  await rm(temporary, { recursive: true, force: true })
}

try {
  await mkdir(projectRoot, { recursive: true })
  for (const entry of ['src', 'public']) {
    await cp(resolve(root, entry), resolve(projectRoot, entry), { recursive: true })
  }
  for (const file of ['index.html', 'package.json', 'vite.config.js']) {
    await copyFile(resolve(root, file), resolve(projectRoot, file))
  }
  await symlink(resolve(root, 'node_modules'), resolve(projectRoot, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir')
  await copyFile(
    resolve(projectRoot, 'public/assets/projects/campuscode-round1.webp'),
    resolve(temporary, 'upload-ui-sample.webp'),
  )
  git(['init', '-b', 'ui-test'])
  git(['config', 'user.name', 'Portfolio UI Test'])
  git(['config', 'user.email', 'portfolio-ui-test@example.invalid'])
  git(['add', '--', '.'])
  git(['commit', '-m', 'Initial UI test copy'])

  editor = spawn(process.execPath, [serverPath], {
    cwd: root,
    env: childEnv,
    stdio: 'inherit',
    windowsHide: true,
  })
  editor.on('exit', async (code) => {
    if (!stopping) {
      console.log(`Temporary editor exited with code ${code}`)
      await stop()
    }
  })
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  await new Promise((resolveReady, rejectReady) => {
    editor.once('spawn', resolveReady)
    editor.once('error', rejectReady)
  })
  console.log(`Temporary project root: ${projectRoot}`)
  console.log(`Upload fixture: ${resolve(temporary, 'upload-ui-sample.webp')}`)
} catch (error) {
  console.error(`Could not prepare UI test project: ${error.message}`)
  await stop()
  process.exitCode = 1
}
