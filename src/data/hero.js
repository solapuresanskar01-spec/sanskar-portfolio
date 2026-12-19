import { Binary } from 'lucide-react'
import { CONTENT } from './content.js'

export const HERO_DATA = {
  eyebrow: 'Portfolio',
  name: 'Sanskar Solapure',
  role: 'Software Engineer / CSE Student',
  education: {
    degree: CONTENT.education.degree,
    institution: CONTENT.education.institution,
    graduation: CONTENT.education.graduation,
  },
  actions: {
    projectsHref: '#projects',
    resumeHref: '/assets/resume.pdf',
    resumeDownload: 'Sanskar_Solapure_Resume.pdf',
    emailHref: 'mailto:solapuresanskar01@gmail.com',
  },
  imageSrc: '/assets/profile.webp',
  imageAlt: 'Portrait of Sanskar Solapure',
}

export const SOCIAL_LINKS = [
  {
    name: 'GitHub',
    href: 'https://github.com/solapuresanskar01-spec',
    iconSrc: '/assets/icons/github.png',
  },
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/in/sanskar-solapure-0150413a1/',
    iconSrc: '/assets/icons/linkedin.png',
  },
  {
    name: 'LeetCode',
    href: 'https://leetcode.com/u/sanskarsolapure/',
    iconSrc: '/assets/icons/code.png',
  },
  {
    name: 'GeeksforGeeks',
    href: 'https://www.geeksforgeeks.org/profile/solapuresanskar',
    icon: Binary,
  },
]
