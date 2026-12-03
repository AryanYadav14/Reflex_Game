import React, { useEffect, useState } from 'react';

interface Spark {
  id: number;
  x: number;
  y: number;
  dx: string;
  dy: string;
  color: string;
}

const SPARK_COLORS = ['#ff4522', '#ff8c42', '#16c784', '#3b82f6', '#fbbf24'];

export const ParticleBurst: React.FC = () => {
  const [sparks, setSparks] = useState<Spark[]>([]);

  useEffect(() => {
    let counter = 0;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest('button, .game-row, .arena-stage')) return;
      // Avoid double effect on credit signatures (they throw full stars)
      if (target.closest('.credit-signature')) return;

      const batch: Spark[] = [];
      const count = 6;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const dist = 18 + Math.random() * 26;
        batch.push({
          id: ++counter,
          x: e.clientX,
          y: e.clientY,
          dx: `${Math.cos(angle) * dist}px`,
          dy: `${Math.sin(angle) * dist}px`,
          color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
        });
      }

      setSparks((prev) => [...prev.slice(-24), ...batch]);
      const ids = new Set(batch.map((b) => b.id));
      window.setTimeout(() => {
        setSparks((prev) => prev.filter((s) => !ids.has(s.id)));
      }, 460);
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
              '--dx': s.dx,
              '--dy': s.dy,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
