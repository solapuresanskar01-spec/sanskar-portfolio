import {
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react'
import { ABOUT, ABOUT_GLANCE, ABOUT_TOPICS } from '../data/profile.js'

const ABOUT_GLANCE_ICONS = {
  Achievements: Trophy,
  Strengths: Sparkles,
  'Career objective': Target,
}

function About() {
  const visibleRows = ABOUT_GLANCE.filter(
    ({ value }) => Array.isArray(value)
      ? value.length > 0
      : typeof value === 'string' && value.trim().length > 0,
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
                <li key={topic.label}>
                  <a
                    aria-label={topic.ariaLabel}
                    className="about-section__topic"
                    href={topic.href}
                  >
                    {topic.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <article aria-labelledby="about-glance-heading" className="profile-section__card about-section__glance">
          <h3 className="about-section__glance-title" id="about-glance-heading">
            Highlights
          </h3>
          <dl className="about-section__rows">
            {visibleRows.map((row) => {
              const Icon = ABOUT_GLANCE_ICONS[row.label]

              return (
                <div className="about-section__row" key={row.label}>
                  {Icon && (
                    <Icon aria-hidden="true" className="about-section__row-icon" size={18} />
                  )}
                  <div className="about-section__row-content">
                    <dt className="about-section__row-label">{row.label}</dt>
                    <dd className="about-section__row-detail">
                      {Array.isArray(row.value) ? (
                        row.value.length === 1 ? (
                          <span className="about-section__row-value">{row.value[0]}</span>
                        ) : (
                          <ul className="about-section__row-value about-section__row-list">
                            {row.value.map((achievement, index) => (
                              <li key={`${achievement}-${index}`}>{achievement}</li>
                            ))}
                          </ul>
                        )
                      ) : (
                        <span className="about-section__row-value">{row.value}</span>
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
