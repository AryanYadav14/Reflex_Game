import React, { useState } from 'react';
import { soundEngine } from '../audio/soundEngine';

interface FlyingStar {
  id: number;
  x: number;
  y: number;
  dx: string;
  dy: string;
  rot: string;
  size: number;
  color: string;
  symbol: string;
}

const STAR_SYMBOLS = ['★', '✦', '✨', '⭐', '💫'];
const ARYAN_COLORS = ['#00f5d4', '#38bdf8', '#a855f7', '#ffd43b', '#ffffff'];
const BHAVYA_COLORS = ['#ff4d8d', '#ffd43b', '#ff8a00', '#f472b6', '#ffffff'];

let starSeq = 0;

const CREATOR_LABEL = import.meta.env.VITE_CREATOR_LABEL || 'Made with Love';
const DEDICATION_LABEL = import.meta.env.VITE_DEDICATION_LABEL || 'Built for Reflex Champions';

export const CreditFooter: React.FC = () => {
  const [stars, setStars] = useState<FlyingStar[]>([]);
  const [bouncing, setBouncing] = useState<'aryan' | 'bhavya' | null>(null);

  const throwStars = (
    e: React.PointerEvent<HTMLButtonElement>,
    who: 'aryan' | 'bhavya'
  ) => {
    soundEngine.unlock();
    soundEngine.playStarBurst();

    setBouncing(who);
    window.setTimeout(() => setBouncing((cur) => (cur === who ? null : cur)), 340);

    const rect = e.currentTarget.getBoundingClientRect();
    const originX = e.clientX || rect.left + rect.width / 2;
    const originY = e.clientY || rect.top + rect.height / 2;
    const palette = who === 'aryan' ? ARYAN_COLORS : BHAVYA_COLORS;

    const batch: FlyingStar[] = [];
    const count = 20;
    for (let i = 0; i < count; i++) {
      // Fan stars upward and outward all around!
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const dist = 55 + Math.random() * 115;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 36;
      batch.push({
        id: ++starSeq,
        x: originX,
        y: originY,
        dx: `${dx.toFixed(1)}px`,
        dy: `${dy.toFixed(1)}px`,
        rot: `${Math.round((Math.random() - 0.5) * 540)}deg`,
        size: 16 + Math.round(Math.random() * 14),
        color: palette[Math.floor(Math.random() * palette.length)],
        symbol: STAR_SYMBOLS[Math.floor(Math.random() * STAR_SYMBOLS.length)],
      });
    }

    setStars((prev) => [...prev.slice(-60), ...batch]);
    const ids = new Set(batch.map((s) => s.id));
    window.setTimeout(() => {
      setStars((prev) => prev.filter((s) => !ids.has(s.id)));
    }, 950);
  };

  return (
    <>
      <footer className="credit-footer" aria-label="Credits">
        <div className="credit-footer-inner">
          <button
            type="button"
            className={`credit-pill credit-aryan ${bouncing === 'aryan' ? 'credit-pop' : ''}`}
            onPointerDown={(e) => throwStars(e, 'aryan')}
            title="Tap to throw stars!"
          >
            <span className="credit-sparkle" aria-hidden="true">⚡</span>
            <span>{CREATOR_LABEL}</span>
            <span className="credit-sparkle" aria-hidden="true">★</span>
          </button>

          <button
            type="button"
            className={`credit-pill credit-bhavya ${bouncing === 'bhavya' ? 'credit-pop' : ''}`}
            onPointerDown={(e) => throwStars(e, 'bhavya')}
            title="Tap to throw stars!"
          >
            <span className="credit-sparkle" aria-hidden="true">💖</span>
            <span>{DEDICATION_LABEL}</span>
            <span className="credit-sparkle" aria-hidden="true">✨</span>
          </button>
        </div>
        <div className="credit-hint">Tap the badges to burst stars! ✨</div>
      </footer>

      <div className="star-shower-layer" aria-hidden="true">
        {stars.map((s) => (
          <span
            key={s.id}
            className="flying-star"
            style={
              {
                left: s.x,
                top: s.y,
                fontSize: `${s.size}px`,
                color: s.color,
                textShadow: `0 0 12px ${s.color}, 0 0 22px ${s.color}`,
                '--dx': s.dx,
                '--dy': s.dy,
                '--rot': s.rot,
              } as React.CSSProperties
            }
          >
            {s.symbol}
          </span>
        ))}
      </div>
    </>
  );
};
