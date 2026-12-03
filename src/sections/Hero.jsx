import { ArrowRight, Download, GraduationCap, Mail } from 'lucide-react'
import SocialLinks from '../components/SocialLinks.jsx'
import { HERO_DATA, SOCIAL_LINKS } from '../data/hero.js'
import '../styles/hero.css'

function Hero() {
  const { eyebrow, name, role, introduction, education, actions, imageSrc, imageAlt } = HERO_DATA

  return (
    <section aria-labelledby="hero-heading" className="hero" id="home">
      <div className="hero__content">
        <p className="hero__eyebrow">
          <span aria-hidden="true" className="hero__eyebrow-dot" />
          <span>{eyebrow}</span>
        </p>

        <h1 className="hero__title" id="hero-heading">
          {name}
        </h1>

        <p className="hero__role">{role}</p>

        <p className="hero__intro">{introduction}</p>

        <div aria-label="Education" className="hero__education">
          <GraduationCap aria-hidden="true" className="hero__education-icon" size={20} />
          <div className="hero__education-copy">
            <p className="hero__education-degree">{education.degree}</p>
            <p className="hero__education-meta">
              {education.institution} &middot; {education.graduation}
            </p>
          </div>
        </div>

        <div className="hero__actions">
          <a className="hero__btn hero__btn--primary" href={actions.projectsHref}>
            <span>Projects</span>
            <ArrowRight aria-hidden="true" size={18} />
          </a>

          <a
            className="hero__btn hero__btn--secondary"
            download={actions.resumeDownload}
            href={actions.resumeHref}
          >
            <Download aria-hidden="true" size={17} />
            <span>Resume</span>
          </a>

          <a className="hero__btn hero__btn--secondary" href={actions.emailHref}>
            <Mail aria-hidden="true" size={17} />
            <span>Email</span>
          </a>
        </div>

        <SocialLinks links={SOCIAL_LINKS} />
      </div>

      <div className="hero__media">
        <img
          alt={imageAlt}
          className="profile-image"
          src={imageSrc}
        />
      </div>
    </section>
  )
}

export default Hero
