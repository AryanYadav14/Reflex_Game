import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Flag, Home, RotateCcw, Trophy, Zap } from 'lucide-react';
import { ThemeMode } from '../types';
import { soundEngine } from '../audio/soundEngine';

interface F1ReactionGameProps {
  theme: ThemeMode;
  onGoHome: () => void;
}

type RacePhase = 'idle' | 'arming' | 'go' | 'result' | 'false_start';

function getSpeedRank(ms: number): { label: string; emoji: string; message: string } {
  if (ms < 190) {
    return {
      label: 'LIGHTNING LEGEND',
      emoji: '⚡',
      message: 'Unbelievable! Faster than a real Formula 1 world champion!',
    };
  }
  if (ms < 245) {
    return {
      label: 'F1 CHAMPION',
      emoji: '🏆',
      message: 'Pro racing reflexes! Your fingers launched like a rocket!',
    };
  }
  if (ms < 310) {
    return {
      label: 'TURBO RACER',
      emoji: '🏎️',
      message: 'Awesome speed! One more race and you will break 240 ms!',
    };
  }
  if (ms < 400) {
    return {
      label: 'SPEED ROOKIE',
      emoji: '🚀',
      message: 'Nice launch! Listen closely to the 5th beep and get ready!',
    };
  }
  return {
    label: 'WARMING UP',
    emoji: '🔥',
    message: 'Good warm-up! Keep your thumb hovering right over the button!',
  };
}

export const F1ReactionGame: React.FC<F1ReactionGameProps> = ({ theme, onGoHome }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;

  const [phase, setPhase] = useState<RacePhase>('idle');
  const [litLights, setLitLights] = useState(0);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [sessionTimes, setSessionTimes] = useState<number[]>([]);

  // Mutable refs for zero-lag animation & timing
  const phaseRef = useRef<RacePhase>('idle');
  const litLightsRef = useRef(0);
  const goTimestampRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const carLaunchRef = useRef({ active: false, speed: 0, z: 2.35 });

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const startSequence = useCallback(() => {
    soundEngine.unlock();
    clearAllTimers();

    carLaunchRef.current = { active: false, speed: 0, z: 2.35 };
    phaseRef.current = 'arming';
    litLightsRef.current = 0;
    setPhase('arming');
    setLitLights(0);
    setLastMs(null);

    // Illuminate 5 F1 red light columns one by one with crisp race beeps!
    for (let i = 1; i <= 5; i++) {
      const tId = window.setTimeout(() => {
        if (phaseRef.current !== 'arming') return;
        litLightsRef.current = i;
        setLitLights(i);
        soundEngine.playF1LightBeep(i);
      }, i * 820);
      timersRef.current.push(tId);
    }

    // Random suspense delay after 5th red light turns ON (0.65s - 2.65s)
    const randomHold = 650 + Math.random() * 2000;
    const goTimer = window.setTimeout(() => {
      if (phaseRef.current !== 'arming') return;
      litLightsRef.current = 0;
      setLitLights(0);
      phaseRef.current = 'go';
      setPhase('go');
      goTimestampRef.current = performance.now();
      soundEngine.playF1LightsOut();
    }, 5 * 820 + randomHold);
    timersRef.current.push(goTimer);
  }, [clearAllTimers]);

  const handleTrigger = useCallback(() => {
    soundEngine.unlock();
    const current = phaseRef.current;

    if (current === 'idle' || current === 'result' || current === 'false_start') {
      startSequence();
      return;
    }

    if (current === 'arming') {
      // Jump Start / False Start!
      clearAllTimers();
      phaseRef.current = 'false_start';
      litLightsRef.current = 5;
      setLitLights(5);
      setPhase('false_start');
      soundEngine.playFalseStart();
      return;
    }

    if (current === 'go') {
      const reactionMs = Math.max(1, Math.round(performance.now() - goTimestampRef.current));
      phaseRef.current = 'result';
      setPhase('result');
      setLastMs(reactionMs);
      setSessionTimes((prev) => [...prev.slice(-4), reactionMs]);
      carLaunchRef.current = { active: true, speed: 0.55, z: 2.35 };
      soundEngine.playF1CarZoom();
      if (reactionMs < 260) {
        window.setTimeout(() => soundEngine.playVictory(), 220);
      }
    }
  }, [clearAllTimers, startSequence]);

  // Keyboard Spacebar support for PC players
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        handleTrigger();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearAllTimers();
    };
  }, [handleTrigger, clearAllTimers]);

  // Three.js 3D F1 Circuit + 5-Light Gantry + Animated Formula Car
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      140
    );
    camera.position.set(0, 3.0, 8.2);
    camera.lookAt(0, 1.5, -2.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0x88ccff, 0x161233, 1.3);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.6);
    dirLight.position.set(7, 14, 9);
    scene.add(dirLight);
    const gantryGlowLight = new THREE.PointLight(0xff1e42, 0, 16);
    gantryGlowLight.position.set(0, 3.4, -1.2);
    scene.add(gantryGlowLight);

    // Ground & Track
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x12102c, roughness: 0.9 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 140), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, -30);
    scene.add(ground);

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e2236, roughness: 0.72, metalness: 0.15 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 130), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -35);
    scene.add(road);

    // Checkered Start Line + Glowing Curbs
    const curbColors = [0xff2442, 0xffffff];
    for (let i = 0; i < 34; i++) {
      const col = curbColors[i % 2];
      const curbMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col === 0xff2442 ? 0xff2442 : 0x38bdf8,
        emissiveIntensity: 0.2,
        roughness: 0.4,
      });
      [-3.85, 3.85].forEach((cx) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 2.0), curbMat);
        curb.position.set(cx, 0.05, 8 - i * 2.3);
        scene.add(curb);
      });
    }

    // White Start Grid Box
    const startStripe = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25 })
    );
    startStripe.rotation.x = -Math.PI / 2;
    startStripe.position.set(0, 0.015, 0.4);
    scene.add(startStripe);

    // 3D Overhead F1 Starting Gantry
    const gantry = new THREE.Group();
    gantry.position.set(0, 0, -1.8);
    scene.add(gantry);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
    [-4.3, 4.3].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.2, 0.42), pillarMat);
      pillar.position.set(px, 2.6, 0);
      gantry.add(pillar);
    });

    const truss = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.45, 0.52), pillarMat);
    truss.position.set(0, 4.95, 0);
    gantry.add(truss);

    // 5 Dual-LED F1 Light Pods!
    const podBulbMats: THREE.MeshStandardMaterial[][] = [];
    const podGoRings: THREE.MeshStandardMaterial[] = [];

    for (let i = 0; i < 5; i++) {
      const x = -2.6 + i * 1.3;
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 1.85, 0.56),
        new THREE.MeshStandardMaterial({ color: 0x0b0f1e, roughness: 0.35, metalness: 0.5 })
      );
      housing.position.set(x, 3.72, 0.12);
      gantry.add(housing);

      // Decorative neon/green ring around pod
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x00ff88,
        emissiveIntensity: 0,
      });
      podGoRings.push(ringMat);
      const topStrip = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.6), ringMat);
      topStrip.position.set(x, 4.55, 0.14);
      gantry.add(topStrip);

      // 2 bright red LED pods per column (classic F1 layout!)
      const colMats: THREE.MeshStandardMaterial[] = [];
      [4.05, 3.35].forEach((ly) => {
        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0x2a0810,
          emissive: 0xff1133,
          emissiveIntensity: 0.05,
          roughness: 0.15,
        });
        colMats.push(bulbMat);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 20), bulbMat);
        bulb.position.set(x, ly, 0.36);
        gantry.add(bulb);
      });
      podBulbMats.push(colMats);
    }

    // Sleek 3D Formula Race Car waiting at the start line!
    const car = new THREE.Group();
    car.position.set(0, 0, 2.35);
    scene.add(car);

    const redBodyMat = new THREE.MeshStandardMaterial({
      color: 0xff2244,
      roughness: 0.2,
      metalness: 0.45,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.2,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.3,
      metalness: 0.7,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.4, 2.7), redBodyMat);
    chassis.position.set(0, 0.36, 0);
    car.add(chassis);

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35, 8), redBodyMat);
    noseCone.rotation.x = -Math.PI / 2;
    noseCone.position.set(0, 0.3, -1.95);
    car.add(noseCone);

    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.46), accentMat);
    frontWing.position.set(0, 0.18, -2.25);
    car.add(frontWing);

    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 18), darkMat);
    cockpit.scale.set(1, 0.72, 1.35);
    cockpit.position.set(0, 0.62, 0.05);
    car.add(cockpit);

    const driverHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.15, metalness: 0.35 })
    );
    driverHelmet.position.set(0, 0.78, 0.15);
    car.add(driverHelmet);

    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 0.52), accentMat);
    rearWing.position.set(0, 0.92, 1.25);
    car.add(rearWing);

    const rearWingEndL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.55), redBodyMat);
    rearWingEndL.position.set(-0.88, 0.72, 1.25);
    car.add(rearWingEndL);
    const rearWingEndR = rearWingEndL.clone();
    rearWingEndR.position.x = 0.88;
    car.add(rearWingEndR);

    // 4 F1 Tires
    const wheelMeshes: THREE.Mesh[] = [];
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.36, 20);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    [
      [-0.78, 0.32, -1.15],
      [0.78, 0.32, -1.15],
      [-0.84, 0.36, 0.92],
      [0.84, 0.36, 0.92],
    ].forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, wy, wz);
      car.add(wheel);
      wheelMeshes.push(wheel);
    });

    // Turbo Exhaust Flame Cone (blasts out when car launches!)
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x00f5d4,
      transparent: true,
      opacity: 0,
    });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.8, 12), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(0, 0.35, 2.15);
    car.add(flame);

    // Speed Tunnel Arches along distance
    const arches: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(5.8, 0.11, 10, 40, Math.PI),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x00f5d4,
          emissiveIntensity: 0.45,
        })
      );
      arch.position.set(0, 0, -10 - i * 11);
      scene.add(arch);
      arches.push(arch);
    }

    const applyTheme = (mode: ThemeMode) => {
      const isDark = mode === 'dark';
      scene.background = new THREE.Color(isDark ? 0x09071f : 0xcce9ff);
      scene.fog = new THREE.FogExp2(isDark ? 0x09071f : 0xcce9ff, isDark ? 0.022 : 0.016);
      groundMat.color.setHex(isDark ? 0x100d29 : 0x6ee7b7);
      roadMat.color.setHex(isDark ? 0x1d2138 : 0x334155);
      hemiLight.intensity = isDark ? 1.15 : 1.75;
      dirLight.intensity = isDark ? 1.35 : 2.0;
    };
    applyTheme(themeRef.current);
    let appliedTheme = themeRef.current;

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.position.z = w < 520 ? 9.8 : 8.2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (appliedTheme !== themeRef.current) {
        appliedTheme = themeRef.current;
        applyTheme(appliedTheme);
      }

      const curPhase = phaseRef.current;
      const curLit = litLightsRef.current;

      // Update 5 F1 gantry lights
      podBulbMats.forEach((col, idx) => {
        const isOn = idx < curLit;
        col.forEach((mat) => {
          mat.color.setHex(isOn ? 0xff2244 : 0x260812);
          mat.emissive.setHex(0xff1133);
          mat.emissiveIntensity = isOn ? 3.2 : 0.04;
        });
      });

      podGoRings.forEach((mat) => {
        if (curPhase === 'go' || curPhase === 'result') {
          mat.color.setHex(0x22ff99);
          mat.emissive.setHex(0x00ff88);
          mat.emissiveIntensity = 2.6;
        } else if (curPhase === 'false_start') {
          mat.color.setHex(0xffaa00);
          mat.emissive.setHex(0xff6600);
          mat.emissiveIntensity = Math.sin(elapsed * 22) > 0 ? 2.5 : 0.2;
        } else {
          mat.color.setHex(0x334155);
          mat.emissiveIntensity = 0;
        }
      });

      if (curPhase === 'go') {
        gantryGlowLight.color.setHex(0x00ff88);
        gantryGlowLight.intensity = 6;
      } else if (curLit > 0) {
        gantryGlowLight.color.setHex(0xff1133);
        gantryGlowLight.intensity = 1.4 * curLit;
      } else {
        gantryGlowLight.intensity = 0;
      }

      // Car idle engine rumble vs turbo blast-off!
      if (carLaunchRef.current.active) {
        carLaunchRef.current.speed += dt * 42;
        carLaunchRef.current.z -= carLaunchRef.current.speed * dt;
        car.position.z = carLaunchRef.current.z;
        car.position.y = 0;
        flameMat.opacity = 0.92;
        flame.scale.set(1 + Math.sin(elapsed * 50) * 0.2, 1.3 + Math.random() * 0.7, 1);
        wheelMeshes.forEach((w) => (w.rotation.x -= dt * 36));
        if (car.position.z < -58) {
          carLaunchRef.current.active = false;
        }
      } else {
        car.position.z = 2.35;
        const revIntensity = curPhase === 'arming' ? 0.028 : curPhase === 'go' ? 0.042 : 0.008;
        car.position.y = Math.sin(elapsed * 42) * revIntensity;
        car.position.x = Math.sin(elapsed * 28) * revIntensity * 0.4;
        flameMat.opacity = curPhase === 'go' ? 0.45 : 0;
      }

      arches.forEach((a, i) => {
        const m = a.material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = 0.35 + Math.sin(elapsed * 3 - i * 0.6) * 0.22;
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const bestMs = sessionTimes.length ? Math.min(...sessionTimes) : null;
  const avgMs = sessionTimes.length
    ? Math.round(sessionTimes.reduce((a, b) => a + b, 0) / sessionTimes.length)
    : null;

  const rank = lastMs !== null ? getSpeedRank(lastMs) : null;

  const padStateClass =
    phase === 'arming'
      ? 'state-arming'
      : phase === 'go'
        ? 'state-go'
        : phase === 'false_start'
          ? 'state-false'
          : 'state-idle';

  return (
    <main className="game-shell">
      <div className="game-hud-bar">
        <div className="hud-title-group">
          <span style={{ fontSize: '1.65rem' }}>🏎️</span>
          <div>
            <h1 className="hud-title">TURBO LIGHTS — F1 Reflex</h1>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
              Wait for all 5 red lights to go OUT, then tap instantly!
            </div>
          </div>
        </div>

        <div className="hud-metrics">
          <div className="hud-stat">
            <span className="hud-stat-label">Lights</span>
            <span className="hud-stat-value">{litLights}/5</span>
          </div>
          <div className="hud-stat">
            <span className="hud-stat-label">Best</span>
            <span className="hud-stat-value">{bestMs !== null ? `${bestMs}ms` : '--'}</span>
          </div>
          <div className="hud-stat">
            <span className="hud-stat-label">Avg</span>
            <span className="hud-stat-value">{avgMs !== null ? `${avgMs}ms` : '--'}</span>
          </div>
        </div>
      </div>

      {/* 3D F1 Racetrack & 5-Light Gantry Stage */}
      <div
        className="arena-stage"
        onPointerDown={(e) => {
          // Clicking anywhere on the 3D track also triggers for lightning-fast mobile response!
          if ((e.target as HTMLElement).closest('button')) return;
          handleTrigger();
        }}
        role="button"
        tabIndex={0}
        aria-label="F1 Reaction Arena — Tap when lights turn off"
      >
        <div ref={containerRef} className="arena-canvas" />

        {phase === 'go' && (
          <div className="float-toast" style={{ background: 'linear-gradient(90deg,#059669,#10b981)' }}>
            🟢 LIGHTS OUT — TAP NOW!!
          </div>
        )}

        {phase === 'arming' && (
          <div className="float-toast" style={{ background: 'linear-gradient(90deg,#dc2626,#e11d48)' }}>
            🔴 HOLD STEADY... LISTEN TO THE BEEPS!
          </div>
        )}

        {phase === 'result' && lastMs !== null && rank && (
          <div className="arena-overlay">
            <div className="arena-modal" onPointerDown={(e) => e.stopPropagation()}>
              <div className="rank-pill">
                <Trophy size={16} />
                {rank.emoji} {rank.label}
              </div>
              <div className="big-metric">{lastMs} ms</div>
              <p>{rank.message}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  className="btn-3d btn-coral"
                  style={{ width: '100%' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startSequence();
                  }}
                >
                  <RotateCcw size={18} />
                  Race Again!
                </button>
                <button
                  type="button"
                  className="btn-3d btn-ghost"
                  style={{ width: '100%' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    soundEngine.playClick();
                    onGoHome();
                  }}
                >
                  <Home size={18} />
                  Return to Arcade Hub
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === 'false_start' && (
          <div className="arena-overlay">
            <div className="arena-modal" onPointerDown={(e) => e.stopPropagation()}>
              <h2>⚠️ JUMP START!</h2>
              <p>
                Whoa, too early! Wait until all 5 red lights snap OFF before tapping!
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  className="btn-3d btn-gold"
                  style={{ width: '100%' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startSequence();
                  }}
                >
                  <RotateCcw size={18} />
                  Try Again!
                </button>
                <button
                  type="button"
                  className="btn-3d btn-ghost"
                  style={{ width: '100%' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    soundEngine.playClick();
                    onGoHome();
                  }}
                >
                  <Home size={18} />
                  Return to Arcade Hub
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Giant Ultra-Low-Latency Launch Pad Button */}
      <button
        type="button"
        className={`f1-launch-pad ${padStateClass}`}
        onPointerDown={(e) => {
          e.preventDefault();
          handleTrigger();
        }}
      >
        {phase === 'idle' && (
          <>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Flag size={26} /> START ENGINE & LIGHTS
            </span>
            <small>Tap here or press SPACEBAR</small>
          </>
        )}
        {phase === 'arming' && (
          <>
            <span>🔴 WAIT FOR LIGHTS OUT...</span>
            <small>Don&apos;t tap yet! Get ready on the 5th beep!</small>
          </>
        )}
        {phase === 'go' && (
          <>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Zap size={28} /> GO!! TAP NOW!!
            </span>
            <small>LAUNCH THE CAR!</small>
          </>
        )}
        {phase === 'result' && (
          <>
            <span>🏎️ LAST TIME: {lastMs} ms — TAP TO RACE AGAIN!</span>
            <small>Can you beat your fastest millisecond?</small>
          </>
        )}
        {phase === 'false_start' && (
          <>
            <span>⚠️ FALSE START — TAP TO RESTART</span>
            <small>Wait until the red lights turn OFF!</small>
          </>
        )}
      </button>

      {/* Easy-to-Reach Medium Return Button inside the game */}
      <div className="game-footer-bar">
        <button
          type="button"
          className="btn-3d btn-ghost btn-hub-medium"
          onClick={() => {
            soundEngine.playClick();
            clearAllTimers();
            onGoHome();
          }}
        >
          <Home size={19} />
          Return to Arcade Hub
        </button>
      </div>
    </main>
  );
};
