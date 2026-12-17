import { hobbies } from './profile.js'

export const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Projects', href: '#projects' },
  { label: 'Skills', href: '#skills' },
  { label: 'About', href: '#about' },
  { label: 'Education', href: '#education' },
  { label: 'Contact', href: '#contact' },
  ...(hobbies.length > 0 ? [{ label: 'Hobbies', href: '#hobbies' }] : []),
]

export const BRAND_LABEL = 'Software Engineer / CSE Student'

export const RESUME_URL = '/assets/resume.pdf'
export const RESUME_FILENAME = 'Sanskar_Solapure_Resume.pdf'
