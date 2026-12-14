import { PROJECTS } from '../data/projects.js'
import '../styles/projects.css'

function ProjectCard({ project, featured = false }) {
  const cardClassName = featured
    ? 'project-card project-card--featured'
    : 'project-card'

  return (
    <article className={cardClassName}>
      <div className="project-card__media">
        <img
          alt={project.imageAlt}
          className="project-card__image"
          decoding="async"
          height="745"
          loading="lazy"
          src={project.image}
          width="1400"
        />
      </div>
      <div className="project-card__content">
        <span className="project-card__badge">{project.badge}</span>
        <h3 className="project-card__title">{project.title}</h3>
        <p className="project-card__description">{project.description}</p>
        <ul aria-label={`${project.title} technology stack`} className="project-card__stack">
          {project.stack.map((technology) => (
            <li className="project-card__stack-chip" key={technology}>{technology}</li>
          ))}
        </ul>
        <div className="project-card__actions">
          <a
            aria-label={`GitHub repository for ${project.title} (opens in a new tab)`}
            className="project-card__action"
            data-cursor-light="green"
            href={project.repoUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            <img alt="" aria-hidden="true" className="project-card__github-icon" src="/assets/icons/github.png" />
            <span>GitHub</span>
          </a>
          <a
            aria-label={`Live demo for ${project.title} (opens in a new tab)`}
            className="project-card__action"
            data-cursor-light="orange"
            href={project.liveUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            <span>Live demo</span>
          </a>
        </div>
      </div>
    </article>
  )
}

function Projects() {
  const [featuredProject, ...otherProjects] = PROJECTS

  return (
    <section aria-labelledby="projects-heading" className="projects-section" id="projects">
      <header className="projects-section__header">
        <p className="overview-card__eyebrow projects-section__eyebrow">PROJECTS</p>
        <h2 className="projects-section__title" id="projects-heading">Projects</h2>
        <p className="projects-section__subtitle">A campus issue tracker and two CampusCode recreations.</p>
      </header>
      <div className="projects-section__featured">
        <ProjectCard featured project={featuredProject} />
      </div>
      <div className="projects-section__secondary">
        {otherProjects.map((project) => (
          <ProjectCard key={project.title} project={project} />
        ))}
      </div>
    </section>
  )
}

export default Projects
