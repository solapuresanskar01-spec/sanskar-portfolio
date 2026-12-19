import sourceContent from './content.json'

const TOPIC_TARGETS = new Set([
  'projects',
  'skills',
  'learning',
  'certifications',
  'education',
  'about',
  'contact',
])

function asRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function asArray(value) {
  return Array.isArray(value) ? value : []
}

function asString(value) {
  return typeof value === 'string' ? value : ''
}

function hasControlCharacters(value) {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code < 32 || (code >= 127 && code <= 159)) return true
  }

  return false
}

function asStringArray(value) {
  return asArray(value)
    .map(asString)
    .filter((item) => item.trim().length > 0)
}

function asHttpsUrl(value) {
  const url = asString(value)
  if (!/^https:\/\//i.test(url) || hasControlCharacters(url)) return ''

  try {
    return new URL(url).protocol === 'https:' ? url : ''
  } catch {
    return ''
  }
}

function asProjectImagePath(value) {
  const image = asString(value)
  const pathSegments = image.split('/')

  if (
    !image.startsWith('/assets/projects/') ||
    pathSegments.includes('..') ||
    !/\.(webp|png|jpg|jpeg)$/i.test(image)
  ) return ''

  return image
}

function asOptionalYear(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value

  const year = asString(value)
  return year.trim() ? year : undefined
}

const source = asRecord(sourceContent)
const sourceAbout = asRecord(source.about)
const sourceHighlights = asRecord(source.highlights)
const sourceEducation = asRecord(source.education)

const projects = asArray(source.projects).flatMap((value) => {
  const project = asRecord(value)
  const title = asString(project.title)

  if (!title.trim()) return []

  return [{
    badge: asString(project.badge),
    title,
    description: asString(project.description),
    stack: asStringArray(project.stack),
    repoUrl: asHttpsUrl(project.repoUrl),
    liveUrl: asHttpsUrl(project.liveUrl),
    image: asProjectImagePath(project.image),
    imageAlt: asString(project.imageAlt),
  }]
})

const certifications = asArray(source.certifications).flatMap((value) => {
  const certification = asRecord(value)
  const title = asString(certification.title)
  const issuer = asString(certification.issuer)

  if (!title.trim() || !issuer.trim()) return []

  const normalizedYear = asOptionalYear(certification.year)
  const project = asString(certification.project)

  return [{
    title,
    issuer,
    year: normalizedYear,
    project: project.trim() ? project : '',
    url: asHttpsUrl(certification.url),
  }]
})

const topicLabels = {
  projects: 'Projects',
  skills: 'Skills',
  learning: 'Learning',
  certifications: 'Certifications',
  education: 'Education',
  about: 'About',
  contact: 'Contact',
}

const topics = asArray(sourceAbout.topics).flatMap((value) => {
  const topic = asRecord(value)
  const label = asString(topic.label)
  const target = asString(topic.target)

  if (!label.trim() || !TOPIC_TARGETS.has(target)) return []

  return [{ label, target }]
})

const skills = asArray(source.skills).map((value) => {
  const group = asRecord(value)

  return {
    group: asString(group.group),
    items: asStringArray(group.items),
  }
})

const gfgBadges = asArray(source.gfgBadges).flatMap((value) => {
  const badge = asRecord(value)
  const name = asString(badge.name)

  return name.trim() ? [{ name }] : []
})

export const CONTENT = {
  schemaVersion: source.schemaVersion === 1 ? 1 : 0,
  about: {
    paragraphs: asStringArray(sourceAbout.paragraphs),
    topics,
  },
  highlights: {
    achievements: asStringArray(sourceHighlights.achievements),
    strengths: asString(sourceHighlights.strengths),
    careerObjective: asString(sourceHighlights.careerObjective),
  },
  education: {
    institution: asString(sourceEducation.institution),
    degree: asString(sourceEducation.degree),
    graduation: asString(sourceEducation.graduation),
    cgpaLabel: asString(sourceEducation.cgpaLabel),
    cgpaValue: asString(sourceEducation.cgpaValue),
  },
  projects,
  skills,
  certifications,
  gfgBadges,
}

export const TOPIC_ARIA_LABELS = topicLabels

export default CONTENT
