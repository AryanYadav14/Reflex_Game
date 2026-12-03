import React, { useEffect, useState } from 'react';
import { Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { ThemeMode } from '../types';
import { soundEngine } from '../audio/soundEngine';

interface NavbarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onGoHome: () => void;
  isHub: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  onGoHome,
  isHub,
}) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`navbar ${isHub ? 'navbar-overlay' : ''} ${scrolled ? 'navbar-scrolled' : ''}`}>
      <div className="navbar-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => {
            soundEngine.playClick();
            onGoHome();
          }}
          aria-label="Go to Hyperpulse 3D home"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M13.5 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13.5 2Z"
                fill="currentColor"
              />
            </svg>
          </span>
          <span className="brand-title">HYPERPULSE</span>
        </button>

        <div className="nav-actions">
          <button
            type="button"
            className="nav-control-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Sound off' : 'Sound on'}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            <span className="nav-label-hide">{muted ? 'Muted' : 'Audio'}</span>
          </button>

          <button
            type="button"
            className="theme-switch"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          >
            <span className={`theme-option ${theme === 'dark' ? 'is-active' : ''}`}>
              <Moon size={15} />
            </span>
            <span className={`theme-option ${theme === 'light' ? 'is-active' : ''}`}>
              <Sun size={15} />
            </span>
            <span className="theme-slider" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
};
