import { useEffect, useState } from 'react';
import Navbar from './components/Navbar.jsx';
import GitHubContributions from './components/GitHubContributions.jsx';
import LearningCard from './components/LearningCard.jsx';
import GfgCodingScoreCard from './components/GfgCodingScoreCard.jsx';
import SkillsCard from './components/SkillsCard.jsx';
import Hero from './sections/Hero.jsx';
import Projects from './sections/Projects.jsx';
import About from './sections/About.jsx';
import Education from './sections/Education.jsx';
import Certifications from './sections/Certifications.jsx';
import Contact from './sections/Contact.jsx';
import Footer from './sections/Footer.jsx';
import './styles/sections.css';
import './styles/certifications.css';

function App() {
  const [theme, setTheme] = useState(
    () => localStorage.getItem('portfolio-theme') || 'light'
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('portfolio-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => current === 'light' ? 'dark' : 'light');
  };

  return (
    <>
      <Navbar theme={theme} onToggleTheme={toggleTheme} />
      <main className="page-main">
        <Hero />
        <Projects />
        <div className="portfolio-overview">
          <div className="portfolio-cards">
            <GitHubContributions />
            <SkillsCard />
          </div>
          <div className="portfolio-learning" id="learning">
            <LearningCard />
            <GfgCodingScoreCard />
          </div>
        </div>
        <Certifications />
        <About />
        <Education />
        <Contact />
      </main>
      <Footer />
    </>
  );
}

export default App;