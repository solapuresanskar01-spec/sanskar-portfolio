import { CONTENT, TOPIC_ARIA_LABELS } from './content.js'

export const ABOUT = {
  eyebrow: 'ABOUT',
  heading: 'About',
  paragraphs: CONTENT.about.paragraphs,
}

const education = CONTENT.education
const cgpa = education.cgpaValue.trim()
  ? [education.cgpaLabel, education.cgpaValue].filter((value) => value.trim()).join(': ')
  : ''

export const EDUCATION = {
  eyebrow: 'EDUCATION',
  heading: 'Education',
  institution: education.institution,
  degree: education.degree,
  graduation: education.graduation,
  cgpa,
}

export const ABOUT_GLANCE = [
  {
    label: 'Achievements',
    value: CONTENT.highlights.achievements,
  },
  {
    label: 'Strengths',
    value: CONTENT.highlights.strengths,
  },
  {
    label: 'Career objective',
    value: CONTENT.highlights.careerObjective,
  },
]

export const ABOUT_TOPICS = CONTENT.about.topics.map((topic) => ({
  ...topic,
  href: `#${topic.target}`,
  ariaLabel: `Go to the ${TOPIC_ARIA_LABELS[topic.target]} section`,
}))

export const gfgBadges = CONTENT.gfgBadges

export const CONTACT = {
  eyebrow: 'CONTACT',
  heading: 'Contact',
  introduction: 'Get in touch by email, or find me on LinkedIn and GitHub.',
  email: 'solapuresanskar01@gmail.com',
  profiles: [
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/sanskar-solapure-0150413a1/',
      icon: '/assets/icons/linkedin.png',
    },
    {
      label: 'GitHub',
      href: 'https://github.com/solapuresanskar01-spec',
      icon: '/assets/icons/github.png',
    },
  ],
}
