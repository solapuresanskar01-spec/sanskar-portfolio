import { GraduationCap } from 'lucide-react'
import { EDUCATION } from '../data/profile.js'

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
          {EDUCATION.cgpa && (
            <p className="profile-section__muted">{EDUCATION.cgpa}</p>
          )}
        </div>
      </article>
    </section>
  )
}

export default Education
