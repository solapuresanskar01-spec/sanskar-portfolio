import {
  Code,
  FolderOpen,
  GraduationCap,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react'
import { ABOUT, ABOUT_GLANCE, ABOUT_TOPICS } from '../data/profile.js'

const ABOUT_GLANCE_ICONS = {
  Education: GraduationCap,
  'Technical skills': Code,
  Projects: FolderOpen,
  Achievements: Trophy,
  Strengths: Sparkles,
  'Career objective': Target,
}

function About() {
  const visibleRows = ABOUT_GLANCE.filter(
    ({ value }) => typeof value === 'string' && value.trim().length > 0,
  )

  return (
    <section
      aria-labelledby="about-heading"
      className="profile-section"
      id="about"
    >
      <div className="about-section__layout">
        <div className="about-section__intro">
          <header className="profile-section__header">
            <p className="profile-section__eyebrow">{ABOUT.eyebrow}</p>
            <h2 className="profile-section__title" id="about-heading">{ABOUT.heading}</h2>
          </header>
          <div className="about-section__copy">
            {ABOUT.paragraphs.map((paragraph) => (
              <p className="profile-section__copy" key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <section aria-labelledby="about-topics-heading" className="about-section__topics">
            <h3 className="about-section__topics-label" id="about-topics-heading">
              Ask me about
            </h3>
            <ul className="about-section__topics-list">
              {ABOUT_TOPICS.map((topic) => (
                <li className="about-section__topic" key={topic}>{topic}</li>
              ))}
            </ul>
          </section>
        </div>

        <article aria-labelledby="about-glance-heading" className="profile-section__card about-section__glance">
          <h3 className="about-section__glance-title" id="about-glance-heading">
            At a glance
          </h3>
          <dl className="about-section__rows">
            {visibleRows.map((row) => {
              const Icon = ABOUT_GLANCE_ICONS[row.label]

              return (
                <div className="about-section__row" key={row.label}>
                  <Icon aria-hidden="true" className="about-section__row-icon" size={18} />
                  <div className="about-section__row-content">
                    <dt className="about-section__row-label">{row.label}</dt>
                    <dd className="about-section__row-detail">
                      <span className="about-section__row-value">{row.value}</span>
                      {row.href && (
                        <a
                          aria-label={`View ${row.label} section`}
                          className="about-section__view"
                          href={row.href}
                        >
                          View
                        </a>
                      )}
                    </dd>
                  </div>
                </div>
              )
            })}
          </dl>
        </article>
      </div>
    </section>
  )
}

export default About
