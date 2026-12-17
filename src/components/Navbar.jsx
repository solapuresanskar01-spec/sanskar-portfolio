import { useEffect, useRef, useState } from 'react'
import { FileText, Menu, Moon, Sun, X } from 'lucide-react'
import { BRAND_LABEL, NAV_LINKS, RESUME_FILENAME, RESUME_URL } from '../data/navigation.js'
import '../styles/navbar.css'

function getInitialActiveHref() {
  const hash = window.location.hash
  return NAV_LINKS.some((link) => link.href === hash) ? hash : '#home'
}

function Navbar({ theme, onToggleTheme }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [activeHref, setActiveHref] = useState(getInitialActiveHref)
  const headerRef = useRef(null)
  const menuButtonRef = useRef(null)
  const hasHobbiesLink = NAV_LINKS.some((link) => link.href === '#hobbies')

  const isLightTheme = theme === 'light'
  const themeLabel = isLightTheme ? 'Switch to dark theme' : 'Switch to bright theme'

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash
      if (NAV_LINKS.some((link) => link.href === hash)) {
        setActiveHref(hash)
      }
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    const sections = NAV_LINKS
      .map((link) => ({
        href: link.href,
        element: document.getElementById(link.href.slice(1)),
      }))
      .filter((section) => section.element)

    if (!sections.length || typeof window.IntersectionObserver === 'undefined') {
      return undefined
    }

    const visibility = new Map()
    const handleScroll = () => {
      const isAtPageBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      if (isAtPageBottom) {
        setActiveHref(sections[sections.length - 1].href)
      }
    }

    const observer = new window.IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        visibility.set(entry.target, entry.isIntersecting)
      })

      const isAtPageBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      if (isAtPageBottom) {
        setActiveHref(sections[sections.length - 1].href)
        return
      }

      const activeSection = sections
        .filter(({ element }) => visibility.get(element))
        .sort(
          (first, second) =>
            first.element.getBoundingClientRect().top -
            second.element.getBoundingClientRect().top,
        )[0]

      if (activeSection) {
        setActiveHref(activeSection.href)
      }
    }, {
      rootMargin: '-15% 0px -70% 0px',
      threshold: 0,
    })

    sections.forEach(({ element }) => observer.observe(element))
    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  useEffect(() => {
    if (!isMenuOpen) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }

    const handlePointerDown = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setIsMenuOpen(false)
      }
    }

    const handleResize = () => {
      if (window.innerWidth > 1024) {
        setIsMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('resize', handleResize)
    }
  }, [isMenuOpen])

  const handleNavSelection = (href) => {
    setActiveHref(href)
    setIsMenuOpen(false)
  }

  return (
    <header className="site-header" ref={headerRef}>
      <nav
        aria-label="Primary navigation"
        className={`navbar${hasHobbiesLink ? ' navbar--with-hobbies' : ''}`}
      >
        <a
          className="navbar__brand"
          href="#home"
          onClick={() => handleNavSelection('#home')}
        >
          <span aria-hidden="true" className="navbar__logo">S</span>
          <span className="navbar__name">{BRAND_LABEL}</span>
        </a>

        <ul className="navbar__links">
          {NAV_LINKS.map((link) => {
            const isActive = activeHref === link.href
            return (
              <li key={link.href}>
                <a
                  aria-current={isActive ? 'page' : undefined}
                  className={`navbar__link${isActive ? ' is-active' : ''}`}
                  href={link.href}
                  onClick={() => handleNavSelection(link.href)}
                >
                  {link.label}
                </a>
              </li>
            )
          })}
        </ul>

        <div className="navbar__actions">
          <button
            aria-label={themeLabel}
            className="navbar__icon-btn"
            onClick={onToggleTheme}
            title={themeLabel}
            type="button"
          >
            {isLightTheme ? <Moon aria-hidden="true" size={18} /> : <Sun aria-hidden="true" size={18} />}
          </button>

          <a
            className="navbar__btn navbar__btn--resume navbar__desktop-cta"
            download={RESUME_FILENAME}
            href={RESUME_URL}
          >
            <FileText aria-hidden="true" size={16} />
            <span>Resume</span>
          </a>

          <a
            aria-label="Tea Talk - contact me"
            className="navbar__btn navbar__btn--cta navbar__desktop-cta"
            href="#contact"
            onClick={() => handleNavSelection('#contact')}
          >
            Tea Talk
          </a>

          <button
            aria-controls="mobile-nav-menu"
            aria-expanded={isMenuOpen}
            aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="navbar__icon-btn navbar__menu-toggle"
            onClick={() => setIsMenuOpen((open) => !open)}
            ref={menuButtonRef}
            type="button"
          >
            {isMenuOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
        </div>
      </nav>

      <div
        className={`navbar__mobile-menu${isMenuOpen ? ' is-open' : ''}`}
        hidden={!isMenuOpen}
        id="mobile-nav-menu"
      >
        <ul className="navbar__mobile-links">
          {NAV_LINKS.map((link) => {
            const isActive = activeHref === link.href
            return (
              <li key={link.href}>
                <a
                  aria-current={isActive ? 'page' : undefined}
                  className={`navbar__mobile-link${isActive ? ' is-active' : ''}`}
                  href={link.href}
                  onClick={() => handleNavSelection(link.href)}
                >
                  {link.label}
                </a>
              </li>
            )
          })}
        </ul>

        <div className="navbar__mobile-actions">
          <a
            className="navbar__btn navbar__btn--resume"
            download={RESUME_FILENAME}
            href={RESUME_URL}
            onClick={() => setIsMenuOpen(false)}
          >
            <FileText aria-hidden="true" size={16} />
            <span>Resume</span>
          </a>

          <a
            aria-label="Tea Talk - contact me"
            className="navbar__btn navbar__btn--cta"
            href="#contact"
            onClick={() => handleNavSelection('#contact')}
          >
            Tea Talk
          </a>
        </div>
      </div>
    </header>
  )
}

export default Navbar
