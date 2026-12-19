import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PUBLIC_ROOT = resolve(PROJECT_ROOT, 'public')
const DEFAULT_CONTENT_PATH = resolve(PROJECT_ROOT, 'src/data/content.json')
const CONTENT_PATH = process.env.CONTENT_JSON_PATH
  ? resolve(process.env.CONTENT_JSON_PATH)
  : DEFAULT_CONTENT_PATH
const TOPIC_TARGETS = new Set([
  'projects',
  'skills',
  'learning',
  'certifications',
  'education',
  'about',
  'contact',
])
const errors = []

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function addError(message) {
  errors.push(message)
}

function checkControlCharacters(value, path = 'content') {
  if (typeof value === 'string') {
    for (let index = 0; index < value.length; index += 1) {
      const code = value.charCodeAt(index)
      if (code < 32 || (code >= 127 && code <= 159)) {
        addError(`${path} contains a control character`)
        return
      }
    }
    return
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => checkControlCharacters(item, `${path}[${index}]`))
    return
  }

  if (isRecord(value)) {
    Object.entries(value).forEach(([key, item]) => {
      checkControlCharacters(key, `${path} key`)
      checkControlCharacters(item, `${path}.${key}`)
    })
  }
}

function asRecord(value, path) {
  if (!isRecord(value)) {
    addError(`${path} must be an object`)
    return {}
  }

  return value
}

function asArray(value, path, maximum) {
  if (!Array.isArray(value)) {
    addError(`${path} must be an array`)
    return []
  }

  if (maximum !== undefined && value.length > maximum) {
    addError(`${path} must contain no more than ${maximum} items (found ${value.length})`)
  }

  return value
}

function checkString(value, path, { maximum = 200, required = true } = {}) {
  if (typeof value !== 'string') {
    addError(`${path} must be a string`)
    return
  }

  if (required && value.trim().length === 0) {
    addError(`${path} must be a non-empty string`)
  }

  if (value.length > maximum) {
    addError(`${path} must be at most ${maximum} characters (found ${value.length})`)
  }
}

function checkHttpsUrl(value, path, { required = true } = {}) {
  checkString(value, path, { maximum: 200, required })
  if (typeof value !== 'string' || value.trim().length === 0) return

  if (!value.startsWith('https://')) {
    addError(`${path} must start with https://`)
    return
  }

  try {
    if (new URL(value).protocol !== 'https:') {
      addError(`${path} must use HTTPS`)
    }
  } catch {
    addError(`${path} must be a valid HTTPS URL`)
  }
}

function validateImagePath(value, path) {
  checkString(value, path, { maximum: 200 })
  if (typeof value !== 'string' || !value.trim()) return

  if (!value.startsWith('/assets/projects/')) {
    addError(`${path} must start with /assets/projects/`)
    return
  }

  if (!/\.(webp|png|jpg|jpeg)$/i.test(value)) {
    addError(`${path} must end in .webp, .png, .jpg, or .jpeg`)
    return
  }

  const resolvedPath = resolve(PUBLIC_ROOT, `.${value}`)
  const publicRelativePath = relative(PUBLIC_ROOT, resolvedPath)
  if (
    publicRelativePath === '' ||
    publicRelativePath === '..' ||
    publicRelativePath.startsWith(`..${sep}`) ||
    isAbsolute(publicRelativePath)
  ) {
    addError(`${path} must resolve to a file under public/`)
    return
  }

  if (!existsSync(resolvedPath) || !statSync(resolvedPath).isFile()) {
    addError(`${path} file does not exist under public/: ${value}`)
  }
}

function validateContent(content) {
  if (!isRecord(content)) {
    addError('content root must be an object')
    return
  }

  checkControlCharacters(content)

  if (content.schemaVersion !== 1) {
    addError('schemaVersion must be 1')
  }

  const about = asRecord(content.about, 'about')
  const paragraphs = asArray(about.paragraphs, 'about.paragraphs', 2)
  if (paragraphs.length !== 2) {
    addError(`about.paragraphs must contain exactly 2 items (found ${paragraphs.length})`)
  }
  paragraphs.forEach((paragraph, index) => {
    checkString(paragraph, `about.paragraphs[${index}]`, { maximum: 600 })
  })

  const topics = asArray(about.topics, 'about.topics', 8)
  topics.forEach((value, index) => {
    const topic = asRecord(value, `about.topics[${index}]`)
    checkString(topic.label, `about.topics[${index}].label`)
    checkString(topic.target, `about.topics[${index}].target`)
    if (typeof topic.target === 'string' && !TOPIC_TARGETS.has(topic.target)) {
      addError(`about.topics[${index}].target must be one of: ${[...TOPIC_TARGETS].join(', ')}`)
    }
  })

  const highlights = asRecord(content.highlights, 'highlights')
  const achievements = asArray(highlights.achievements, 'highlights.achievements', 20)
  achievements.forEach((achievement, index) => {
    checkString(achievement, `highlights.achievements[${index}]`)
  })
  checkString(highlights.strengths, 'highlights.strengths')
  checkString(highlights.careerObjective, 'highlights.careerObjective', { required: false })

  const education = asRecord(content.education, 'education')
  for (const field of ['institution', 'degree', 'graduation', 'cgpaLabel', 'cgpaValue']) {
    checkString(education[field], `education.${field}`)
  }

  const projects = asArray(content.projects, 'projects', 12)
  projects.forEach((value, index) => {
    const path = `projects[${index}]`
    const project = asRecord(value, path)
    checkString(project.badge, `${path}.badge`)
    checkString(project.title, `${path}.title`, { maximum: 120 })
    checkString(project.description, `${path}.description`, { maximum: 600 })
    const stack = asArray(project.stack, `${path}.stack`, 20)
    stack.forEach((technology, stackIndex) => {
      checkString(technology, `${path}.stack[${stackIndex}]`)
    })
    checkHttpsUrl(project.repoUrl, `${path}.repoUrl`)
    checkHttpsUrl(project.liveUrl, `${path}.liveUrl`)
    validateImagePath(project.image, `${path}.image`)
    checkString(project.imageAlt, `${path}.imageAlt`)
  })

  const skills = asArray(content.skills, 'skills', 8)
  skills.forEach((value, index) => {
    const path = `skills[${index}]`
    const group = asRecord(value, path)
    checkString(group.group, `${path}.group`)
    const items = asArray(group.items, `${path}.items`, 20)
    items.forEach((item, itemIndex) => {
      checkString(item, `${path}.items[${itemIndex}]`)
    })
  })

  const certifications = asArray(content.certifications, 'certifications', 60)
  certifications.forEach((value, index) => {
    const path = `certifications[${index}]`
    const certification = asRecord(value, path)
    checkString(certification.title, `${path}.title`, { maximum: 120 })
    checkString(certification.issuer, `${path}.issuer`)

    if (certification.year !== undefined &&
      typeof certification.year !== 'number' &&
      typeof certification.year !== 'string') {
      addError(`${path}.year must be a number or string when present`)
    } else if (typeof certification.year === 'string') {
      checkString(certification.year, `${path}.year`, { required: false })
    } else if (typeof certification.year === 'number' && !Number.isFinite(certification.year)) {
      addError(`${path}.year must be finite`)
    }

    if (certification.project !== undefined) {
      checkString(certification.project, `${path}.project`, { required: false })
    }
    if (certification.url !== undefined && certification.url !== '') {
      checkHttpsUrl(certification.url, `${path}.url`)
    }
  })

  const badges = asArray(content.gfgBadges, 'gfgBadges')
  badges.forEach((value, index) => {
    const badge = asRecord(value, `gfgBadges[${index}]`)
    checkString(badge.name, `gfgBadges[${index}].name`)
  })
}

let content
try {
  content = JSON.parse(readFileSync(CONTENT_PATH, 'utf8'))
} catch (error) {
  addError(`could not read or parse ${CONTENT_PATH}: ${error.message}`)
}

if (content !== undefined) validateContent(content)

if (errors.length > 0) {
  console.error(`Invalid content data (${CONTENT_PATH}):`)
  errors.forEach((error) => console.error(`- ${error}`))
  process.exitCode = 1
} else {
  console.log(`Content data valid: ${CONTENT_PATH}`)
}
