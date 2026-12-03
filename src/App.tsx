import React, { useEffect, useState } from 'react';
import { GameId, ThemeMode } from './types';
import { Navbar } from './components/Navbar';
import { HubView } from './components/HubView';
import { ParticleBurst } from './components/ParticleBurst';
import { CreditFooter } from './components/CreditFooter';
import { F1ReactionGame } from './games/F1ReactionGame';
import { WhackAMoleGame } from './games/WhackAMoleGame';
import { RhythmTileGame } from './games/RhythmTileGame';
import { soundEngine } from './audio/soundEngine';

export const App: React.FC = () => {
  // Pure in-session state — zero login, zero storage, zero history persistence
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [muted, setMuted] = useState(false);
  const [activeGame, setActiveGame] = useState<GameId>('hub');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0b0d10' : '#f5f6f8');
    }
  }, [theme]);

  const handleToggleTheme = () => {
    soundEngine.unlock();
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    soundEngine.playThemeSwitch(next === 'light');
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) {
      soundEngine.unlock();
      soundEngine.playClick();
    }
  };

  const handleSelectGame = (game: GameId) => {
    setActiveGame(game);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <ParticleBurst />
      {/* Hide top navbar during Beat Dash Fullscreen Focus Mode */}
      {activeGame !== 'rhythm' && (
        <Navbar
          theme={theme}
          onToggleTheme={handleToggleTheme}
          muted={muted}
          onToggleMute={handleToggleMute}
          onGoHome={() => handleSelectGame('hub')}
          isHub={activeGame === 'hub'}
        />
      )}

      {activeGame === 'hub' && (
        <HubView theme={theme} onSelectGame={(g) => handleSelectGame(g)} />
      )}
      {activeGame === 'f1' && (
        <F1ReactionGame theme={theme} onGoHome={() => handleSelectGame('hub')} />
      )}
      {activeGame === 'mole' && (
        <WhackAMoleGame theme={theme} onGoHome={() => handleSelectGame('hub')} />
      )}
      {activeGame === 'rhythm' && (
        <RhythmTileGame
          theme={theme}
          muted={muted}
          onToggleMute={handleToggleMute}
          onToggleTheme={handleToggleTheme}
          onGoHome={() => handleSelectGame('hub')}
        />
      )}

      {activeGame !== 'rhythm' && <CreditFooter />}
    </>
  );
};

export default App;
