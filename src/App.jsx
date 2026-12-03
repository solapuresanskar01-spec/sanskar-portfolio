import { useEffect, useState } from 'react';
import Navbar from './components/Navbar.jsx';
import GitHubContributions from './components/GitHubContributions.jsx';
import LearningCard from './components/LearningCard.jsx';
import SkillsCard from './components/SkillsCard.jsx';
import Hero from './sections/Hero.jsx';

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
        <div className="portfolio-overview">
          <div className="portfolio-cards">
            <GitHubContributions />
            <SkillsCard />
          </div>
          <div className="portfolio-learning">
            <LearningCard />
          </div>
        </div>
      </main>
    </>
  );
}

export default App;