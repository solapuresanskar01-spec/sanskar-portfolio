import { ABOUT } from '../data/profile.js'

function About() {
  return (
    <section
      aria-labelledby="about-heading"
      className="profile-section"
      id="about"
    >
      <header className="profile-section__header">
        <p className="profile-section__eyebrow">{ABOUT.eyebrow}</p>
        <h2 className="profile-section__title" id="about-heading">{ABOUT.heading}</h2>
      </header>
      <div className="profile-section__card about-section__card">
        {ABOUT.paragraphs.map((paragraph) => (
          <p className="profile-section__copy" key={paragraph}>{paragraph}</p>
        ))}
      </div>
    </section>
  )
}

export default About
