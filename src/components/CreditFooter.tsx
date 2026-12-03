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

const STAR_SYMBOLS = ['★', '✦', '✧', '✶'];
const ARYAN_COLORS = ['#ff4522', '#ff8c42', '#ffd166', '#ffffff', '#60a5fa'];
const BHAVYA_COLORS = ['#f43f5e', '#fb7185', '#fbbf24', '#ffffff', '#34d399'];

let starSeq = 0;

const CREATOR_LABEL = import.meta.env.VITE_CREATOR_LABEL || 'Made with care';
const DEDICATION_LABEL = import.meta.env.VITE_DEDICATION_LABEL || 'Built for reflex champions';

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
    window.setTimeout(() => setBouncing((cur) => (cur === who ? null : cur)), 280);

    const rect = e.currentTarget.getBoundingClientRect();
    const originX = e.clientX || rect.left + rect.width / 2;
    const originY = e.clientY || rect.top + rect.height / 2;
    const palette = who === 'aryan' ? ARYAN_COLORS : BHAVYA_COLORS;

    const batch: FlyingStar[] = [];
    const count = 22;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.42;
      const dist = 58 + Math.random() * 120;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 42;
      batch.push({
        id: ++starSeq,
        x: originX,
        y: originY,
        dx: `${dx.toFixed(1)}px`,
        dy: `${dy.toFixed(1)}px`,
        rot: `${Math.round((Math.random() - 0.5) * 480)}deg`,
        size: 14 + Math.round(Math.random() * 13),
        color: palette[Math.floor(Math.random() * palette.length)],
        symbol: STAR_SYMBOLS[Math.floor(Math.random() * STAR_SYMBOLS.length)],
      });
    }

    setStars((prev) => [...prev.slice(-66), ...batch]);
    const ids = new Set(batch.map((s) => s.id));
    window.setTimeout(() => {
      setStars((prev) => prev.filter((s) => !ids.has(s.id)));
    }, 920);
  };

  return (
    <>
      <footer className="credit-footer" aria-label="Credits">
        <div className="credit-footer-inner">
          <button
            type="button"
            className={`credit-signature credit-primary ${bouncing === 'aryan' ? 'credit-pop' : ''}`}
            onPointerDown={(e) => throwStars(e, 'aryan')}
            title="Tap to throw stars"
          >
            <span className="credit-dot" aria-hidden="true" />
            <span>{CREATOR_LABEL}</span>
          </button>

          <span className="credit-divider" aria-hidden="true">/</span>

          <button
            type="button"
            className={`credit-signature credit-warm ${bouncing === 'bhavya' ? 'credit-pop' : ''}`}
            onPointerDown={(e) => throwStars(e, 'bhavya')}
            title="Tap to throw stars"
          >
            <span className="credit-dot" aria-hidden="true" />
            <span>{DEDICATION_LABEL}</span>
          </button>
        </div>
        <p className="credit-caption">Tap either signature to launch stars</p>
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
                textShadow: `0 0 10px ${s.color}`,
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
