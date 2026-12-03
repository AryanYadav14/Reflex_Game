import React, { useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { GameId, GAMES, ThemeMode } from '../types';
import { Hub3DScene } from './Hub3DScene';
import { soundEngine } from '../audio/soundEngine';

interface HubViewProps {
  theme: ThemeMode;
  onSelectGame: (game: Exclude<GameId, 'hub'>) => void;
}

const GameEmblem: React.FC<{ id: Exclude<GameId, 'hub'> }> = ({ id }) => {
  if (id === 'f1') {
    return (
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="3" y="9" width="26" height="14" rx="4" stroke="currentColor" strokeWidth="2" />
        <circle cx="9" cy="16" r="2.2" fill="currentColor" />
        <circle cx="16" cy="16" r="2.2" fill="currentColor" />
        <circle cx="23" cy="16" r="2.2" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'mole') {
    return (
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <ellipse cx="16" cy="24" rx="11" ry="3.5" stroke="currentColor" strokeWidth="2" />
        <path
          d="M10 23V14a6 6 0 1112 0v9"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="13.5" cy="14" r="1.2" fill="currentColor" />
        <circle cx="18.5" cy="14" r="1.2" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="4" y="18" width="5" height="9" rx="1.5" fill="currentColor" />
      <rect x="11.5" y="10" width="5" height="17" rx="1.5" fill="currentColor" />
      <rect x="19" y="14" width="5" height="13" rx="1.5" fill="currentColor" />
      <rect x="26.5" y="6" width="3.5" height="21" rx="1.5" fill="currentColor" opacity="0.6" />
    </svg>
  );
};

export const HubView: React.FC<HubViewProps> = ({ theme, onSelectGame }) => {
  const [focusedGame, setFocusedGame] = useState<Exclude<GameId, 'hub'>>('f1');
  const [spinTrigger, setSpinTrigger] = useState(0);

  const focusedMeta = GAMES.find((g) => g.id === focusedGame) ?? GAMES[0];

  const handleLaunch = (id: Exclude<GameId, 'hub'>) => {
    soundEngine.unlock();
    soundEngine.playGameLaunch();
    onSelectGame(id);
  };

  const buttonClass = (id: Exclude<GameId, 'hub'>) => {
    if (id === 'f1') return 'btn-f1';
    if (id === 'mole') return 'btn-mole';
    return 'btn-rhythm';
  };

  return (
    <main className="hub-page">
      {/* Full-Bleed Living 3D Rotating Ring Stage (bleeds to y = 0 behind borderless header) */}
      <section className="hero-stage" aria-label="3D Reflex Arcade">
        <Hub3DScene
          theme={theme}
          onSelectGame={handleLaunch}
          onFocusChange={setFocusedGame}
          spinTrigger={spinTrigger}
        />

        <div className="hero-overlay-top">
          <h1 className="hero-title">Train your reflexes</h1>
          <p className="hero-subtitle">
            Tap any rotating 3D world to jump straight in, or swipe sideways to spin the ring.
          </p>
        </div>

        <div className="hero-overlay-bottom">
          <div className="carousel-controls">
            <button
              type="button"
              className="spin-btn"
              onClick={() => {
                soundEngine.playClick();
                setSpinTrigger((v) => v - 1);
              }}
              aria-label="Spin 3D ring left"
              title="Spin left"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="spin-btn"
              onClick={() => {
                soundEngine.playClick();
                setSpinTrigger((v) => v + 1);
              }}
              aria-label="Spin 3D ring right"
              title="Spin right"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="focused-game-bar">
            <div className="focused-game-meta">
              <span className="focused-game-name">{focusedMeta.title}</span>
              <span className="focused-game-sub">{focusedMeta.subtitle}</span>
            </div>
            <button
              type="button"
              className={`btn-studio ${buttonClass(focusedMeta.id)}`}
              onClick={() => handleLaunch(focusedMeta.id)}
            >
              <Play size={16} fill="currentColor" />
              Play
            </button>
          </div>
        </div>
      </section>

      {/* Editorial Game Directory — crisp hairlines, generous whitespace, zero card cages */}
      <section className="hub-directory" aria-label="All reflex challenges">
        <div className="directory-header">
          <h2 className="directory-heading">Three ways to test your speed</h2>
          <p className="directory-note">
            Free to play on touchscreens and desktop with zero login or saved accounts.
          </p>
        </div>

        <div className="game-list">
          {GAMES.map((game) => {
            const accent = theme === 'dark' ? game.accentDark : game.accentLight;
            return (
              <article
                key={game.id}
                className="game-row"
                style={{ '--row-accent': accent } as React.CSSProperties}
                onClick={() => handleLaunch(game.id)}
              >
                <div className="game-emblem">
                  <GameEmblem id={game.id} />
                </div>

                <div className="game-row-identity">
                  <h3 className="game-row-title">{game.title}</h3>
                  <p className="game-row-sub">{game.subtitle}</p>
                </div>

                <p className="game-row-copy">{game.tagline}</p>

                <div className="game-row-cta">
                  <button
                    type="button"
                    className={`btn-studio ${buttonClass(game.id)}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLaunch(game.id);
                    }}
                  >
                    <span>Play</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
};
