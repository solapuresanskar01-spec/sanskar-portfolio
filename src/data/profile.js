export const ABOUT = {
  eyebrow: 'ABOUT',
  heading: 'About',
  paragraphs: [
    'I enjoy turning ideas into focused, useful digital experiences.',
    'Currently studying computer science in Pune and building a strong foundation in modern web development and problem solving.',
  ],
}

export const EDUCATION = {
  eyebrow: 'EDUCATION',
  heading: 'Education',
  institution: 'AISSMS Institute of Information Technology, Pune',
  degree: 'B.E. Computer Science Engineering',
  graduation: 'Expected graduation: 2029',
  cgpa: 'First-year CGPA: 7.6/10',
}

export const ABOUT_GLANCE = [
  {
    label: 'Education',
    value: [
      EDUCATION.institution,
      EDUCATION.degree,
      EDUCATION.graduation.replace('Expected graduation: ', 'Expected '),
    ].join(' · '),
    href: '#education',
  },
  {
    label: 'Technical skills',
    value: 'HTML, CSS, JavaScript, React (learning), C++',
    href: '#skills',
  },
  {
    label: 'Projects',
    value: "Smart Campus, plus two CampusCode ReBuild '26 hackathon builds",
    href: '#projects',
  },
  {
    label: 'Achievements',
    value: 'IEEE SYNAPSE 2026, 9th rank',
  },
  {
    label: 'Strengths',
    value: 'Problem-solving, teamwork, willingness to learn',
  },
  {
    label: 'Career objective',
    value: '',
  },
]

export const ABOUT_TOPICS = [
  'Smart Campus',
  "CampusCode ReBuild '26 hackathon rounds",
  'DSA and LeetCode',
  'React (learning)',
]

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

export const hobbies = []
export const hobbiesImage = null
