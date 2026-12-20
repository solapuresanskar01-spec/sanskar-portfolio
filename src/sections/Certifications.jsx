import { useState } from 'react'
import { Award, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react'
import { certifications } from '../data/certifications.js'

const INITIAL_ITEM_COUNT = 6
const CERTIFICATIONS_LIST_ID = 'certifications-list'

function isHttpsUrl(value) {
  if (typeof value !== 'string') return false

  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

function Certifications() {
  const [isExpanded, setIsExpanded] = useState(false)

  if (certifications.length === 0) return null

  const visibleCertifications = isExpanded
    ? certifications
    : certifications.slice(0, INITIAL_ITEM_COUNT)

  return (
    <section
      aria-labelledby="certifications-heading"
      className="profile-section certifications-section"
      id="certifications"
    >
      <article className="profile-section__card certifications-section__card">
        <header className="certifications-section__header">
          <Award aria-hidden="true" className="certifications-section__icon" size={24} />
          <div className="certifications-section__heading">
            <p className="profile-section__eyebrow">CERTIFICATIONS</p>
            <h2 className="profile-section__title" id="certifications-heading">
              Certifications
            </h2>
          </div>
        </header>
        <ul className="certifications-section__list" id={CERTIFICATIONS_LIST_ID}>
          {visibleCertifications.map((certification, index) => {
            const meta = [
              certification.issuer,
              certification.year === undefined ? null : String(certification.year),
              certification.project,
            ].filter(Boolean).join(' · ')
            const content = (
              <span className="certifications-section__copy">
                <span className="certifications-section__title">{certification.title}</span>
                <span className="certifications-section__meta">{meta}</span>
              </span>
            )

            return (
              <li className="certifications-section__item" key={`${certification.title}-${index}`}>
                {isHttpsUrl(certification.url) ? (
                  <a
                    aria-label={`${certification.title}, ${certification.issuer} (opens in a new tab)`}
                    className="certifications-section__tile certifications-section__tile--link"
                    href={certification.url}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {content}
                    <ExternalLink aria-hidden="true" className="certifications-section__external-icon" size={17} />
                  </a>
                ) : (
                  <div className="certifications-section__tile">
                    {content}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        {certifications.length > INITIAL_ITEM_COUNT && (
          <button
            aria-controls={CERTIFICATIONS_LIST_ID}
            aria-expanded={isExpanded}
            className="certifications-section__toggle"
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
    </section>
  )
}

export default Certifications
