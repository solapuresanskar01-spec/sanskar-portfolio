import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateContent } from '../../validate-content.mjs'
import { CONTENT_LIMITS } from '../../content-schema.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const temporary = await mkdtemp(resolve(tmpdir(), 'portfolio-schema-'))
const publicDir = resolve(temporary, 'public')
const imageDirectory = resolve(publicDir, 'assets/projects')
const source = JSON.parse(await readFile(resolve(root, 'src/data/content.json'), 'utf8'))
const failures = []

await mkdir(imageDirectory, { recursive: true })
for (const project of source.projects) {
  const fileName = project.image.slice('/assets/projects/'.length)
  await copyFile(resolve(root, 'public/assets/projects', fileName), resolve(imageDirectory, fileName))
}

function fresh() {
  return JSON.parse(JSON.stringify(source))
}

function check(label, mutate, expected) {
  const data = fresh()
  mutate(data)
  const errors = validateContent(data, { publicDir })
  try {
    assert(errors.some((message) => message.includes(expected)), `Expected an error containing "${expected}", received: ${errors.join(' | ')}`)
    console.log(`PASS ${label}`)
  } catch (error) {
    failures.push(`${label}: ${error.message}`)
    console.log(`FAIL ${label}`)
  }
}

{
  const errors = validateContent(null, { publicDir })
  assert(errors.includes('content root must be an object'))
  console.log('PASS root object validation')
}
check('schema version', (data) => { data.schemaVersion = 2 }, 'schemaVersion must be 1')
check('control characters', (data) => { data.about.paragraphs[0] = 'invalid\u0001text' }, 'about.paragraphs[0] contains a control character')
check('about object', (data) => { data.about = [] }, 'about must be an object')
check('paragraph array', (data) => { data.about.paragraphs = 'text' }, 'about.paragraphs must be an array')
check('paragraph count', (data) => { data.about.paragraphs.pop() }, 'about.paragraphs must contain exactly 2 items')
check('paragraph required string', (data) => { data.about.paragraphs[0] = '' }, 'about.paragraphs[0] must be a non-empty string')
check('paragraph string type', (data) => { data.about.paragraphs[0] = null }, 'about.paragraphs[0] must be a string')
check('paragraph length', (data) => { data.about.paragraphs[0] = 'x'.repeat(CONTENT_LIMITS.paragraph + 1) }, 'about.paragraphs[0] must be at most 600 characters')
check('topic array type', (data) => { data.about.topics = {} }, 'about.topics must be an array')
check('topic object type', (data) => { data.about.topics[0] = 'topic' }, 'about.topics[0] must be an object')
check('topic array maximum', (data) => { data.about.topics = Array.from({ length: 9 }, () => ({ label: 'Topic', target: 'projects' })) }, 'about.topics must contain no more than 8 items')
check('topic label required', (data) => { data.about.topics[0].label = '' }, 'about.topics[0].label must be a non-empty string')
check('topic target type', (data) => { data.about.topics[0].target = null }, 'about.topics[0].target must be a string')
check('topic target allowlist', (data) => { data.about.topics[0].target = 'admin' }, 'about.topics[0].target must be one of')
check('highlights object', (data) => { data.highlights = null }, 'highlights must be an object')
check('achievement array type', (data) => { data.highlights.achievements = '' }, 'highlights.achievements must be an array')
check('achievement array maximum', (data) => { data.highlights.achievements = Array(21).fill('Achievement') }, 'highlights.achievements must contain no more than 20 items')
check('achievement required string', (data) => { data.highlights.achievements = [''] }, 'highlights.achievements[0] must be a non-empty string')
check('strengths required', (data) => { data.highlights.strengths = '' }, 'highlights.strengths must be a non-empty string')
{
  const data = fresh()
  data.highlights.careerObjective = ''
  assert.deepEqual(validateContent(data, { publicDir }), [])
  console.log('PASS optional career objective may be empty')
}
check('education object', (data) => { data.education = null }, 'education must be an object')
check('education required field', (data) => { data.education.degree = '' }, 'education.degree must be a non-empty string')
{
  const data = fresh()
  data.education.cgpaValue = ''
  assert.deepEqual(validateContent(data, { publicDir }), [])
  console.log('PASS CGPA value may be empty')
}
check('CGPA value must remain a string', (data) => { data.education.cgpaValue = null }, 'education.cgpaValue must be a string')
check('projects array type', (data) => { data.projects = {} }, 'projects must be an array')
check('project object type', (data) => { data.projects[0] = null }, 'projects[0] must be an object')
check('project maximum', (data) => { data.projects = Array(CONTENT_LIMITS.projects + 1).fill(data.projects[0]) }, 'projects must contain no more than 12 items')
check('project badge required', (data) => { data.projects[0].badge = '' }, 'projects[0].badge must be a non-empty string')
check('project title maximum', (data) => { data.projects[0].title = 'x'.repeat(CONTENT_LIMITS.projectTitle + 1) }, 'projects[0].title must be at most 120 characters')
check('project description maximum', (data) => { data.projects[0].description = 'x'.repeat(CONTENT_LIMITS.projectDescription + 1) }, 'projects[0].description must be at most 600 characters')
check('project stack array type', (data) => { data.projects[0].stack = 'React' }, 'projects[0].stack must be an array')
check('project stack maximum', (data) => { data.projects[0].stack = Array(21).fill('Tool') }, 'projects[0].stack must contain no more than 20 items')
check('stack item required', (data) => { data.projects[0].stack = [''] }, 'projects[0].stack[0] must be a non-empty string')
check('HTTPS requirement', (data) => { data.projects[0].repoUrl = 'http://example.com' }, 'projects[0].repoUrl must start with https://')
check('invalid HTTPS URL', (data) => { data.projects[0].liveUrl = 'https://[' }, 'projects[0].liveUrl must be a valid HTTPS URL')
check('image folder', (data) => { data.projects[0].image = '/assets/profile.webp' }, 'projects[0].image must start with /assets/projects/')
check('image extension allowlist', (data) => { data.projects[0].image = '/assets/projects/bad.gif' }, 'projects[0].image must end in')
check('image traversal', (data) => { data.projects[0].image = '/assets/projects/../profile.webp' }, 'projects[0].image must resolve to a file under public/')
check('project image existence', (data) => { data.projects[0].image = '/assets/projects/missing.webp' }, 'projects[0].image file does not exist')
check('project alt text required', (data) => { data.projects[0].imageAlt = '' }, 'projects[0].imageAlt must be a non-empty string')
check('skills array type', (data) => { data.skills = null }, 'skills must be an array')
check('skill group object type', (data) => { data.skills[0] = [] }, 'skills[0] must be an object')
check('skill group required', (data) => { data.skills[0].group = '' }, 'skills[0].group must be a non-empty string')
check('skill groups maximum', (data) => { data.skills = Array(CONTENT_LIMITS.skillGroups + 1).fill({ group: 'Group', items: ['Item'] }) }, 'skills must contain no more than 8 items')
check('skill items array type', (data) => { data.skills[0].items = 'React' }, 'skills[0].items must be an array')
check('skill items maximum', (data) => { data.skills[0].items = Array(21).fill('Skill') }, 'skills[0].items must contain no more than 20 items')
check('skill item required', (data) => { data.skills[0].items = [''] }, 'skills[0].items[0] must be a non-empty string')
check('certification array type', (data) => { data.certifications = null }, 'certifications must be an array')
check('certifications maximum', (data) => { data.certifications = Array(CONTENT_LIMITS.certifications + 1).fill({ title: 'Title', issuer: 'Issuer' }) }, 'certifications must contain no more than 60 items')
check('certification object type', (data) => { data.certifications = [null] }, 'certifications[0] must be an object')
check('certification title maximum', (data) => { data.certifications = [{ title: 'x'.repeat(121), issuer: 'Issuer' }] }, 'certifications[0].title must be at most 120 characters')
check('certification issuer required', (data) => { data.certifications = [{ title: 'Title', issuer: '' }] }, 'certifications[0].issuer must be a non-empty string')
check('certification year type', (data) => { data.certifications = [{ title: 'Title', issuer: 'Issuer', year: true }] }, 'certifications[0].year must be a number or string')
check('certification year finite', (data) => { data.certifications = [{ title: 'Title', issuer: 'Issuer', year: Number.POSITIVE_INFINITY }] }, 'certifications[0].year must be finite')
check('certification URL HTTPS', (data) => { data.certifications = [{ title: 'Title', issuer: 'Issuer', url: 'http://example.com' }] }, 'certifications[0].url must start with https://')
check('certification project type', (data) => { data.certifications = [{ title: 'Title', issuer: 'Issuer', project: 10 }] }, 'certifications[0].project must be a string')
check('GfG badge array type', (data) => { data.gfgBadges = null }, 'gfgBadges must be an array')
check('GfG badge object type', (data) => { data.gfgBadges = [null] }, 'gfgBadges[0] must be an object')
check('GfG badge required name', (data) => { data.gfgBadges = [{ name: '' }] }, 'gfgBadges[0].name must be a non-empty string')

const cliContentPath = resolve(temporary, 'invalid-cli-content.json')
const invalidCliContent = fresh()
invalidCliContent.schemaVersion = 2
await (await import('node:fs/promises')).writeFile(cliContentPath, JSON.stringify(invalidCliContent))
const cliResult = spawnSync(process.execPath, [resolve(root, 'scripts/validate-content.mjs')], {
  cwd: root,
  encoding: 'utf8',
  env: { ...process.env, CONTENT_JSON_PATH: cliContentPath },
})
assert.equal(cliResult.status, 1)
assert.equal(
  cliResult.stderr.trim(),
  `Invalid content data (${cliContentPath}):\n- schemaVersion must be 1`,
)
console.log('PASS CLI invalid-content message and exit code')

if (failures.length) {
  await rm(temporary, { recursive: true, force: true })
  throw new Error(failures.join('\n'))
}

await rm(temporary, { recursive: true, force: true })
