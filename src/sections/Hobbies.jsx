import { hobbies, hobbiesImage } from '../data/profile.js'
import '../styles/hobbies.css'

function Hobbies() {
  if (hobbies.length === 0) return null

  const imageIsAvailable = Boolean(
    hobbiesImage &&
    typeof hobbiesImage.src === 'string' &&
    hobbiesImage.src &&
    typeof hobbiesImage.alt === 'string',
  )

  return (
    <section
      aria-labelledby="hobbies-heading"
      className={`hero hobbies-section${imageIsAvailable ? ' hobbies-section--with-image' : ''}`}
      id="hobbies"
    >
      <div className="hobbies-section__content">
        <p className="hero__eyebrow">
          <span aria-hidden="true" className="hero__eyebrow-dot" />
          HOBBIES
        </p>
        <h2 className="hobbies-section__title" id="hobbies-heading">Hobbies</h2>
        <ul className="hobbies-section__items">
          {hobbies.map((hobby, index) => (
            <li className="hobbies-section__item" key={`${hobby.name}-${index}`}>
              <p className="hobbies-section__name">{hobby.name}</p>
              {typeof hobby.description === 'string' && hobby.description.trim() && (
                <p className="hobbies-section__description">{hobby.description}</p>
              )}
            </li>
          ))}
        </ul>
      </div>
      {imageIsAvailable && (
        <div className="hobbies-section__media">
          <img
            alt={hobbiesImage.alt}
            className="hobbies-section__image"
            height="450"
            loading="lazy"
            src={hobbiesImage.src}
            width="420"
          />
        </div>
      )}
    </section>
  )
}

export default Hobbies
