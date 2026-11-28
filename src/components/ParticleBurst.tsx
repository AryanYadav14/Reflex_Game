import React, { useEffect, useState } from 'react';

interface Spark {
  id: number;
  x: number;
  y: number;
  dx: string;
  dy: string;
  color: string;
}

const SPARK_COLORS = ['#00f5d4', '#ff3385', '#ffd43b', '#38bdf8', '#a855f7', '#4ade80'];

export const ParticleBurst: React.FC = () => {
  const [sparks, setSparks] = useState<Spark[]>([]);

  useEffect(() => {
    let counter = 0;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      // Trigger tactile sparks on buttons, interactive cards, and game pads
      if (!target || !target.closest('button, .game-card-3d, .arena-stage')) return;

      const batch: Spark[] = [];
      const count = 8;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const dist = 24 + Math.random() * 34;
        batch.push({
          id: ++counter,
          x: e.clientX,
          y: e.clientY,
          dx: `${Math.cos(angle) * dist}px`,
          dy: `${Math.sin(angle) * dist}px`,
          color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
        });
      }

      setSparks((prev) => [...prev.slice(-36), ...batch]);
      const ids = new Set(batch.map((b) => b.id));
      window.setTimeout(() => {
        setSparks((prev) => prev.filter((s) => !ids.has(s.id)));
      }, 580);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  return (
    <div className="spark-layer" aria-hidden="true">
      {sparks.map((s) => (
        <span
          key={s.id}
          className="spark-dot"
          style={
            {
              left: s.x,
              top: s.y,
              background: s.color,
              boxShadow: `0 0 10px ${s.color}`,
              '--dx': s.dx,
              '--dy': s.dy,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
