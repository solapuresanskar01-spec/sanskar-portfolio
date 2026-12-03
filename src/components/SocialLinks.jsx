function SocialLinks({ links }) {
  return (
    <ul aria-label="Social profiles" className="social-links">
      {links.map((item) => (
        <li key={item.name}>
          <a
            aria-label={`${item.name} (opens in a new tab)`}
            className="social-links__item"
            href={item.href}
            rel="noopener noreferrer"
            target="_blank"
          >
            <img
              alt=""
              className="social-links__icon"
              decoding="async"
              height={16}
              src={item.iconSrc}
              width={16}
            />
            <span>{item.name}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

export default SocialLinks
