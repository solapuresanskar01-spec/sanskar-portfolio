import { SKILL_GROUPS } from '../data/skills.js'
import '../styles/overview.css'

function SkillsCard() {
  return (
    <section aria-labelledby="skills-card-title" className="overview-card skills-card" id="skills">
      <header className="overview-card__header">
        <p className="overview-card__eyebrow">STACK</p>
        <h2 className="overview-card__title" id="skills-card-title">Skills &amp; tooling</h2>
      </header>

      <div className="skills-card__groups">
        {SKILL_GROUPS.map(({ label, skills }) => (
          <section aria-label={label} className="skills-card__group" key={label}>
            <h3 className="skills-card__group-label">{label}</h3>
            <ul className="skills-card__list">
              {skills.map((skill) => (
                <li className="skills-card__chip" key={skill}>{skill}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  )
}

export default SkillsCard
