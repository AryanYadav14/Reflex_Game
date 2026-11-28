import React from 'react';
import { Moon, Sun, Volume2, VolumeX, Zap } from 'lucide-react';
import { ThemeMode } from '../types';
import { soundEngine } from '../audio/soundEngine';

interface NavbarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onGoHome: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  onGoHome,
}) => {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => {
            soundEngine.playClick();
            onGoHome();
          }}
          aria-label="Go to HYPERPULSE 3D Home"
        >
          <span className="brand-orb">
            <Zap size={22} strokeWidth={2.8} />
          </span>
          <span className="brand-text">
            <span className="brand-title">HYPERPULSE</span>
            <span className="brand-sub">3D Reflex Arcade</span>
          </span>
        </button>

        <div className="nav-actions">
          <button
            type="button"
            className="nav-icon-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Sound Off' : 'Sound On'}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            <span className="nav-label-hide">{muted ? 'Muted' : 'Sound'}</span>
          </button>

          <button
            type="button"
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'Light Sky' : 'Dark Neon'} Mode`}
          >
            <span className="theme-track-icon">
              <Moon size={15} />
            </span>
            <span className="theme-track-icon">
              <Sun size={15} />
            </span>
            <span className="theme-knob">
              {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
