import { useState } from 'react'
import { Award, ChevronDown, ChevronUp, ExternalLink, GraduationCap } from 'lucide-react'
import { certifications } from '../data/certifications.js'
import { EDUCATION } from '../data/profile.js'

function CertificationsCard() {
  const [isExpanded, setIsExpanded] = useState(false)

  if (certifications.length === 0) return null

  const visibleCertifications = isExpanded
    ? certifications
    : certifications.slice(0, 5)

  return (
    <article aria-labelledby="certifications-heading" className="profile-section__card certifications-card">
      <header className="certifications-card__header">
        <Award aria-hidden="true" className="certifications-card__icon" size={22} />
        <h3 className="profile-section__eyebrow certifications-card__eyebrow" id="certifications-heading">
          CERTIFICATIONS
        </h3>
      </header>
      <ul className="certifications-card__list" id="certifications-list">
        {visibleCertifications.map((certification, index) => {
          const meta = [
            certification.issuer,
            certification.year === undefined ? null : String(certification.year),
            certification.project,
          ].filter(Boolean).join(' · ')
          const content = (
            <span className="certifications-card__copy">
              <span className="certifications-card__title">{certification.title}</span>
              <span className="certifications-card__meta">{meta}</span>
            </span>
          )

          return (
            <li className="certifications-card__item" key={`${certification.title}-${index}`}>
              {certification.url ? (
                <a
                  aria-label={`${certification.title}, ${certification.issuer} (opens in a new tab)`}
                  className="certifications-card__row certifications-card__row--link"
                  href={certification.url}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {content}
                  <ExternalLink aria-hidden="true" className="certifications-card__external-icon" size={17} />
                </a>
              ) : (
                <div className="certifications-card__row">
                  {content}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {certifications.length > 5 && (
        <button
          aria-controls="certifications-list"
          aria-expanded={isExpanded}
          className="certifications-card__toggle"
          onClick={() => setIsExpanded((expanded) => !expanded)}
          type="button"
        >
          <span>{isExpanded ? 'See less' : 'See more'}</span>
          {isExpanded
            ? <ChevronUp aria-hidden="true" size={18} />
            : <ChevronDown aria-hidden="true" size={18} />}
        </button>
      )}
    </article>
  )
}

function Education() {
  return (
    <section
      aria-labelledby="education-heading"
      className="profile-section"
      id="education"
    >
      <header className="profile-section__header">
        <p className="profile-section__eyebrow">{EDUCATION.eyebrow}</p>
        <h2 className="profile-section__title" id="education-heading">
          {EDUCATION.heading}
        </h2>
      </header>
      <article className="profile-section__card education-section__card">
        <GraduationCap
          aria-hidden="true"
          className="education-section__icon"
          size={24}
        />
        <div className="education-section__details">
          <h3 className="education-section__institution">{EDUCATION.institution}</h3>
          <p className="profile-section__copy">{EDUCATION.degree}</p>
          <p className="profile-section__muted">{EDUCATION.graduation}</p>
          <p className="profile-section__muted">{EDUCATION.cgpa}</p>
        </div>
      </article>
      <CertificationsCard />
    </section>
  )
}

export default Education
