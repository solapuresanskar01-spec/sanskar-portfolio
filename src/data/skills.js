import { CONTENT } from './content.js'

export const SKILL_GROUPS = CONTENT.skills.map(({ group, items }) => ({
  label: group,
  skills: items,
}))
