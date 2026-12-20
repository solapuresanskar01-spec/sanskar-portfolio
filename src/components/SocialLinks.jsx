function SocialLinks({ links }) {
  return (
    <ul aria-label="Social profiles" className="social-links">
      {links.map((item) => {
        const Icon = item.icon

        return (
          <li key={item.name}>
            <a
              aria-label={`${item.name} (opens in a new tab)`}
              className="social-links__item"
              href={item.href}
              rel="noopener noreferrer"
              target="_blank"
            >
              {Icon ? (
                <Icon aria-hidden="true" className="social-links__icon" size={16} />
              ) : (
                <img
                  alt=""
                  className="social-links__icon"
                  decoding="async"
                  height={16}
                  src={item.iconSrc}
                  width={16}
                />
              )}
              <span>{item.name}</span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}

export default SocialLinks
