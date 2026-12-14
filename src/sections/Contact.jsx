import { Mail } from 'lucide-react'
import { CONTACT } from '../data/profile.js'

function Contact() {
  return (
    <section
      aria-labelledby="contact-heading"
      className="profile-section contact-section"
      id="contact"
    >
      <header className="profile-section__header">
        <p className="profile-section__eyebrow">{CONTACT.eyebrow}</p>
        <h2 className="profile-section__title" id="contact-heading">
          {CONTACT.heading}
        </h2>
      </header>
      <div className="profile-section__card contact-section__card">
        <p className="profile-section__copy">{CONTACT.introduction}</p>
        <div className="contact-section__links">
          <a
            aria-label={`Email ${CONTACT.email}`}
            className="contact-section__link"
            href={`mailto:${CONTACT.email}`}
          >
            <Mail aria-hidden="true" size={18} />
            <span className="contact-section__email">
              <span>Email</span>
              <span>{CONTACT.email}</span>
            </span>
          </a>
          {CONTACT.profiles.map((profile) => (
            <a
              aria-label={`${profile.label} (opens in a new tab)`}
              className="contact-section__link"
              data-cursor-light={profile.label === 'GitHub' ? 'green' : undefined}
              href={profile.href}
              key={profile.label}
              rel="noopener noreferrer"
              target="_blank"
            >
              <img
                alt=""
                aria-hidden="true"
                className={`contact-section__icon contact-section__icon--${profile.label.toLowerCase()}`}
                height="18"
                src={profile.icon}
                width="18"
              />
              <span>{profile.label}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Contact
