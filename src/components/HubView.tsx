import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Sparkles } from 'lucide-react';
import { GameId, GAMES, ThemeMode } from '../types';
import { Hub3DScene } from './Hub3DScene';
import { soundEngine } from '../audio/soundEngine';

interface HubViewProps {
  theme: ThemeMode;
  onSelectGame: (game: Exclude<GameId, 'hub'>) => void;
}

export const HubView: React.FC<HubViewProps> = ({ theme, onSelectGame }) => {
  const [focusedGame, setFocusedGame] = useState<Exclude<GameId, 'hub'>>('f1');
  const [spinTrigger, setSpinTrigger] = useState(0);

  const focusedMeta = GAMES.find((g) => g.id === focusedGame) ?? GAMES[0];

  const handleLaunch = (id: Exclude<GameId, 'hub'>) => {
    soundEngine.unlock();
    soundEngine.playGameLaunch();
    onSelectGame(id);
  };

  const buttonVariant = (id: Exclude<GameId, 'hub'>) => {
    if (id === 'f1') return 'btn-coral';
    if (id === 'mole') return 'btn-mint';
    return 'btn-purple';
  };

  return (
    <main className="hub-page">
      {/* 3D Animated Hero with Slowly Rotating 3-Game Circle */}
      <section className="hero-stage">
        <Hub3DScene
          theme={theme}
          onSelectGame={handleLaunch}
          onFocusChange={setFocusedGame}
          spinTrigger={spinTrigger}
        />

        <div className="hero-overlay-top">
          <span className="hero-pill">
            <Sparkles size={14} />
            100% Free • Instant Play • Ages 8–13
          </span>
          <h1 className="hero-title">Train Your Lightning Reflexes!</h1>
          <p className="hero-subtitle">
            Tap any floating 3D game rotating in the circle — or swipe sideways to spin!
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
              aria-label="Spin ring left"
              title="Spin Left"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              className="spin-btn"
              onClick={() => {
                soundEngine.playClick();
                setSpinTrigger((v) => v + 1);
              }}
              aria-label="Spin ring right"
              title="Spin Right"
            >
              <ChevronRight size={22} />
            </button>
          </div>

          <div className="focused-game-bar">
            <div className="focused-game-meta">
              <span className="focused-game-label">In Front Now</span>
              <span className="focused-game-name">
                {focusedMeta.emoji} {focusedMeta.title}
              </span>
            </div>
            <button
              type="button"
              className={`btn-3d ${buttonVariant(focusedMeta.id)}`}
              onClick={() => handleLaunch(focusedMeta.id)}
            >
              <Play size={18} fill="currentColor" />
              Play Now
            </button>
          </div>
        </div>
      </section>

      {/* Scrollable 3D Arcade Cards Section */}
      <section aria-label="Choose a Reflex Game">
        <div className="section-heading-row" style={{ marginBottom: 16 }}>
          <h2 className="section-heading">🎮 Pick Your 3D Reflex Challenge</h2>
          <span className="free-chip">⚡ No Login • No Sign-Up • Just Tap & Play</span>
        </div>

        <div className="games-grid">
          {GAMES.map((game) => (
            <article
              key={game.id}
              className="game-card-3d"
              style={
                {
                  '--card-gradient':
                    theme === 'dark' ? game.gradientDark : game.gradientLight,
                } as React.CSSProperties
              }
              onClick={() => handleLaunch(game.id)}
            >
              <div className="card-top">
                <div className="card-icon-3d">{game.emoji}</div>
                <span className="card-badge">{game.badge}</span>
              </div>

              <h3 className="card-title">{game.title}</h3>
              <p className="card-sub">{game.subtitle}</p>
              <p className="card-desc">{game.tagline}</p>

              <div className="card-tip">💡 {game.howToPlay}</div>

              <button
                type="button"
                className={`btn-3d ${buttonVariant(game.id)}`}
                style={{ width: '100%', marginTop: 4 }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleLaunch(game.id);
                }}
              >
                <Play size={18} fill="currentColor" />
                Launch {game.title}
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Fun Kid-Friendly Reflex Booster Strip */}
      <section className="booster-strip" aria-label="Reflex training perks">
        <div className="booster-card">
          <div className="booster-emoji">⚡</div>
          <div>
            <h4>Brain-to-Finger Speed</h4>
            <p>Sharpen reaction speed in milliseconds with pro-style F1 start lights & audio cues.</p>
          </div>
        </div>
        <div className="booster-card">
          <div className="booster-emoji">📱</div>
          <div>
            <h4>Touch + Mouse Precision</h4>
            <p>Built for ultra-fast phone taps, tablet play, and desktop clicks with smooth scrolling.</p>
          </div>
        </div>
        <div className="booster-card">
          <div className="booster-emoji">🌗</div>
          <div>
            <h4>Dark Neon or Sunny Sky</h4>
            <p>Flip the 3D world anytime with the Moon/Sun switch in the top-right corner!</p>
          </div>
        </div>
      </section>
    </main>
  );
};
