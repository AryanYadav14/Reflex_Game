import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Flag, Home, RotateCcw, Zap } from 'lucide-react';
import { ThemeMode } from '../types';
import { soundEngine } from '../audio/soundEngine';

interface F1ReactionGameProps {
  theme: ThemeMode;
  onGoHome: () => void;
}

type RacePhase = 'idle' | 'arming' | 'go' | 'result' | 'false_start';

function getSpeedRank(ms: number): { label: string; message: string } {
  if (ms < 190) {
    return {
      label: 'Lightning reflex',
      message: 'Faster than a championship grid start.',
    };
  }
  if (ms < 245) {
    return {
      label: 'Pro grid start',
      message: 'Sharp reaction speed right off the lights.',
    };
  }
  if (ms < 310) {
    return {
      label: 'Turbo racer',
      message: 'Strong launch. Try one more run to dip under 240 ms.',
    };
  }
  if (ms < 400) {
    return {
      label: 'Speed rookie',
      message: 'Listen closely after the fifth beep and get ready.',
    };
  }
  return {
    label: 'Warming up',
    message: 'Keep your thumb ready right over the launch pad.',
  };
}

function buildTrackEnv(renderer: THREE.WebGLRenderer, isDark: boolean): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isDark ? 0x0f1218 : 0xeef2f7);

  const overhead = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  overhead.position.set(0, 12, 0);
  overhead.rotation.x = Math.PI / 2;
  envScene.add(overhead);

  const warmSide = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 10),
    new THREE.MeshBasicMaterial({ color: isDark ? 0xff5a36 : 0xffe4d6, side: THREE.DoubleSide })
  );
  warmSide.position.set(12, 5, 0);
  warmSide.lookAt(0, 0, 0);
  envScene.add(warmSide);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export const F1ReactionGame: React.FC<F1ReactionGameProps> = ({ theme, onGoHome }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;

  const [phase, setPhase] = useState<RacePhase>('idle');
  const [litLights, setLitLights] = useState(0);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [sessionTimes, setSessionTimes] = useState<number[]>([]);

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

    for (let i = 1; i <= 5; i++) {
      const tId = window.setTimeout(() => {
        if (phaseRef.current !== 'arming') return;
        litLightsRef.current = i;
        setLitLights(i);
        soundEngine.playF1LightBeep(i);
      }, i * 820);
      timersRef.current.push(tId);
    }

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
      carLaunchRef.current = { active: true, speed: 0.65, z: 2.35 };
      soundEngine.playF1CarZoom();
      if (reactionMs < 260) {
        window.setTimeout(() => soundEngine.playVictory(), 220);
      }
    }
  }, [clearAllTimers, startSequence]);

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

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      48,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      150
    );
    camera.position.set(0, 2.95, 8.3);
    camera.lookAt(0, 1.45, -2.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x181c24, 1.05);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.85);
    dirLight.position.set(7, 14, 9);
    scene.add(dirLight);
    const gantryGlowLight = new THREE.PointLight(0xff3322, 0, 18);
    gantryGlowLight.position.set(0, 3.4, -1.0);
    scene.add(gantryGlowLight);

    // Architectural Track & Ground
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.9 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 150), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, -30);
    scene.add(ground);

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.65, metalness: 0.2 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 136), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -35);
    scene.add(road);

    // Motorsport Curbs
    const curbColors = [0xff4522, 0xf1f5f9];
    for (let i = 0; i < 34; i++) {
      const col = curbColors[i % 2];
      const curbMat = new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.38,
        metalness: 0.15,
      });
      [-3.85, 3.85].forEach((cx) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 2.0), curbMat);
        curb.position.set(cx, 0.05, 8 - i * 2.3);
        scene.add(curb);
      });
    }

    // Precision Start Grid Line
    const startStripe = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    startStripe.rotation.x = -Math.PI / 2;
    startStripe.position.set(0, 0.015, 0.4);
    scene.add(startStripe);

    // Anodized Carbon Overhead 5-Light F1 Gantry
    const gantry = new THREE.Group();
    gantry.position.set(0, 0, -1.8);
    scene.add(gantry);

    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x202530,
      metalness: 0.78,
      roughness: 0.28,
    });
    [-4.35, 4.35].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 5.2, 18), carbonMat);
      pillar.position.set(px, 2.6, 0);
      gantry.add(pillar);
    });

    const truss = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.36, 0.48), carbonMat);
    truss.position.set(0, 4.95, 0);
    gantry.add(truss);

    const podBulbMats: THREE.MeshStandardMaterial[][] = [];
    const podGoRings: THREE.MeshStandardMaterial[] = [];

    for (let i = 0; i < 5; i++) {
      const x = -2.6 + i * 1.3;
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.88, 1.82, 0.52),
        new THREE.MeshStandardMaterial({ color: 0x101319, roughness: 0.28, metalness: 0.65 })
      );
      housing.position.set(x, 3.72, 0.1);
      gantry.add(housing);

      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x2c3340,
        emissive: 0x16c784,
        emissiveIntensity: 0,
      });
      podGoRings.push(ringMat);
      const topStrip = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.09, 0.56), ringMat);
      topStrip.position.set(x, 4.54, 0.12);
      gantry.add(topStrip);

      const colMats: THREE.MeshStandardMaterial[] = [];
      [4.05, 3.35].forEach((ly) => {
        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0x260b0b,
          emissive: 0xff2b1a,
          emissiveIntensity: 0.04,
          roughness: 0.14,
          metalness: 0.2,
        });
        colMats.push(bulbMat);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 24), bulbMat);
        bulb.position.set(x, ly, 0.34);
        gantry.add(bulb);
      });
      podBulbMats.push(colMats);
    }

    // Sculpted Studio Aero Formula Race Car
    const car = new THREE.Group();
    car.position.set(0, 0, 2.35);
    scene.add(car);

    const paintMat = new THREE.MeshStandardMaterial({
      color: 0xff3b22,
      roughness: 0.16,
      metalness: 0.45,
    });
    const alloyMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.15,
      metalness: 0.85,
    });
    const darkCarbonMat = new THREE.MeshStandardMaterial({
      color: 0x13161d,
      roughness: 0.28,
      metalness: 0.72,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 2.68), paintMat);
    chassis.position.set(0, 0.34, 0);
    car.add(chassis);

    // Sculpted Sidepods
    [-0.56, 0.56].forEach((sx) => {
      const sidepod = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 1.35), paintMat);
      sidepod.position.set(sx, 0.31, 0.14);
      car.add(sidepod);
    });

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.42, 10), paintMat);
    noseCone.rotation.x = -Math.PI / 2;
    noseCone.position.set(0, 0.29, -2.0);
    car.add(noseCone);

    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.09, 0.44), darkCarbonMat);
    frontWing.position.set(0, 0.16, -2.28);
    car.add(frontWing);

    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 20), darkCarbonMat);
    cockpit.scale.set(0.95, 0.7, 1.38);
    cockpit.position.set(0, 0.56, 0.05);
    car.add(cockpit);

    // Halo safety bar
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.042, 12, 24, Math.PI), darkCarbonMat);
    halo.position.set(0, 0.62, -0.05);
    car.add(halo);

    const driverHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 20, 20),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.12, metalness: 0.35 })
    );
    driverHelmet.position.set(0, 0.72, 0.18);
    car.add(driverHelmet);

    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.11, 0.48), alloyMat);
    rearWing.position.set(0, 0.9, 1.24);
    car.add(rearWing);

    [-0.86, 0.86].forEach((rx) => {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.52), paintMat);
      endplate.position.set(rx, 0.7, 1.24);
      car.add(endplate);
    });

    // Rear F1 Rain Light
    const rainLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.16, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xff3b22 })
    );
    rainLight.position.set(0, 0.34, 1.38);
    car.add(rainLight);

    const wheelMeshes: THREE.Mesh[] = [];
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.36, 24);
    const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.38, 18);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
    [
      [-0.82, 0.32, -1.18],
      [0.82, 0.32, -1.18],
      [-0.88, 0.36, 0.94],
      [0.88, 0.36, 0.94],
    ].forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, wy, wz);
      car.add(wheel);
      wheelMeshes.push(wheel);

      const rim = new THREE.Mesh(rimGeo, alloyMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, wy, wz);
      car.add(rim);
    });

    // Dual Exhaust Jet Flame
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xff8c42,
      transparent: true,
      opacity: 0,
    });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.9, 14), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(0, 0.34, 2.25);
    car.add(flame);

    // Subtle Architectural Track Arches
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      roughness: 0.3,
      metalness: 0.78,
    });
    for (let i = 0; i < 6; i++) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.08, 12, 48, Math.PI), archMat);
      arch.position.set(0, 0, -11 - i * 12);
      scene.add(arch);
    }

    // 3D Speed Streaks on Launch
    const streakCount = 24;
    const streaks: THREE.Mesh[] = [];
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xff8c42,
      transparent: true,
      opacity: 0,
    });
    for (let i = 0; i < streakCount; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 2.4), streakMat);
      s.position.set((Math.random() - 0.5) * 8, 0.3 + Math.random() * 3.5, -Math.random() * 28);
      scene.add(s);
      streaks.push(s);
    }

    let envMap: THREE.Texture | null = null;
    const applyTheme = (mode: ThemeMode) => {
      const isDark = mode === 'dark';
      scene.background = new THREE.Color(isDark ? 0x0b0d10 : 0xedf1f6);
      scene.fog = new THREE.FogExp2(isDark ? 0x0b0d10 : 0xedf1f6, isDark ? 0.019 : 0.013);
      envMap?.dispose();
      envMap = buildTrackEnv(renderer, isDark);
      scene.environment = envMap;

      groundMat.color.setHex(isDark ? 0x0e1116 : 0xdce4ee);
      roadMat.color.setHex(isDark ? 0x1a1e26 : 0x384152);
      archMat.color.setHex(isDark ? 0x3b4252 : 0x94a3b8);
      hemiLight.intensity = isDark ? 1.0 : 1.55;
      dirLight.intensity = isDark ? 1.65 : 2.1;
    };
    applyTheme(themeRef.current);
    let appliedTheme = themeRef.current;

    let baseCamZ = 8.3;
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      baseCamZ = w < 520 ? 9.9 : 8.3;
      camera.position.z = baseCamZ;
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

      // Subtle cinematic camera push-in during arming suspense
      const targetCamZ =
        curPhase === 'arming' ? baseCamZ - 0.55 : curPhase === 'go' ? baseCamZ - 0.75 : baseCamZ;
      camera.position.z += (targetCamZ - camera.position.z) * Math.min(dt * 3.5, 1);
      camera.lookAt(0, 1.45, -2.5);

      podBulbMats.forEach((col, idx) => {
        const isOn = idx < curLit;
        col.forEach((mat) => {
          mat.color.setHex(isOn ? 0xff2b1a : 0x260b0b);
          mat.emissive.setHex(0xff2b1a);
          mat.emissiveIntensity = isOn ? 3.4 : 0.04;
        });
      });

      podGoRings.forEach((mat) => {
        if (curPhase === 'go' || curPhase === 'result') {
          mat.color.setHex(0x16c784);
          mat.emissive.setHex(0x16c784);
          mat.emissiveIntensity = 2.6;
        } else if (curPhase === 'false_start') {
          mat.color.setHex(0xf59e0b);
          mat.emissive.setHex(0xf59e0b);
          mat.emissiveIntensity = Math.sin(elapsed * 20) > 0 ? 2.4 : 0.2;
        } else {
          mat.color.setHex(0x2c3340);
          mat.emissiveIntensity = 0;
        }
      });

      if (curPhase === 'go') {
        gantryGlowLight.color.setHex(0x16c784);
        gantryGlowLight.intensity = 5.5;
      } else if (curLit > 0) {
        gantryGlowLight.color.setHex(0xff2b1a);
        gantryGlowLight.intensity = 1.35 * curLit;
      } else {
        gantryGlowLight.intensity = 0;
      }

      if (carLaunchRef.current.active) {
        carLaunchRef.current.speed += dt * 46;
        carLaunchRef.current.z -= carLaunchRef.current.speed * dt;
        car.position.z = carLaunchRef.current.z;
        car.position.y = 0;
        flameMat.opacity = 0.9;
        flame.scale.set(1 + Math.sin(elapsed * 55) * 0.18, 1.35 + Math.random() * 0.65, 1);
        wheelMeshes.forEach((w) => (w.rotation.x -= dt * 38));

        streakMat.opacity = 0.55;
        streaks.forEach((s) => {
          s.position.z += dt * 42;
          if (s.position.z > 8) s.position.z = -32;
        });

        if (car.position.z < -62) {
          carLaunchRef.current.active = false;
        }
      } else {
        car.position.z = 2.35;
        const revIntensity = curPhase === 'arming' ? 0.022 : curPhase === 'go' ? 0.036 : 0.006;
        car.position.y = Math.sin(elapsed * 42) * revIntensity;
        car.position.x = Math.sin(elapsed * 28) * revIntensity * 0.35;
        flameMat.opacity = curPhase === 'go' ? 0.38 : 0;
        streakMat.opacity = Math.max(0, streakMat.opacity - dt * 2.5);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      envMap?.dispose();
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
          <h1 className="hud-title">Turbo Lights</h1>
          <p className="hud-instruction">
            Wait for all five red lights to extinguish, then launch immediately.
          </p>
        </div>

        <div className="hud-metrics">
          <div className="hud-stat">
            <span className="hud-stat-label">Lights</span>
            <span className="hud-stat-value">{litLights}/5</span>
          </div>
          <div className="hud-stat">
            <span className="hud-stat-label">Best</span>
            <span className="hud-stat-value">{bestMs !== null ? `${bestMs} ms` : '--'}</span>
          </div>
          <div className="hud-stat">
            <span className="hud-stat-label">Avg</span>
            <span className="hud-stat-value">{avgMs !== null ? `${avgMs} ms` : '--'}</span>
          </div>
        </div>
      </div>

      <div
        className="arena-stage"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          handleTrigger();
        }}
        role="button"
        tabIndex={0}
        aria-label="F1 reaction arena. Tap when lights turn off."
      >
        <div ref={containerRef} className="arena-canvas" />

        {phase === 'go' && (
          <div className="float-toast toast-go">Lights out. Tap now!</div>
        )}

        {phase === 'arming' && (
          <div className="float-toast toast-arm">Hold steady. Listen to the beeps.</div>
        )}

        {phase === 'result' && lastMs !== null && rank && (
          <div className="arena-overlay">
            <div className="arena-modal" onPointerDown={(e) => e.stopPropagation()}>
              <div className="rank-line">{rank.label}</div>
              <div className="big-metric">{lastMs} ms</div>
              <p>{rank.message}</p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-studio btn-f1"
                  style={{ width: '100%' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startSequence();
                  }}
                >
                  <RotateCcw size={17} />
                  Race again
                </button>
                <button
                  type="button"
                  className="btn-studio btn-secondary"
                  style={{ width: '100%' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    soundEngine.playClick();
                    onGoHome();
                  }}
                >
                  <Home size={17} />
                  Return to Arcade Hub
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === 'false_start' && (
          <div className="arena-overlay">
            <div className="arena-modal" onPointerDown={(e) => e.stopPropagation()}>
              <h2>Jump start</h2>
              <p>Too early. Wait until all five red lights snap off before tapping.</p>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-studio btn-f1"
                  style={{ width: '100%' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startSequence();
                  }}
                >
                  <RotateCcw size={17} />
                  Try again
                </button>
                <button
                  type="button"
                  className="btn-studio btn-secondary"
                  style={{ width: '100%' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    soundEngine.playClick();
                    onGoHome();
                  }}
                >
                  <Home size={17} />
                  Return to Arcade Hub
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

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
              <Flag size={22} /> Start lights sequence
            </span>
            <small>Tap here or press Spacebar</small>
          </>
        )}
        {phase === 'arming' && (
          <>
            <span>Wait for lights out</span>
            <small>Hold until all five red lights turn off</small>
          </>
        )}
        {phase === 'go' && (
          <>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Zap size={24} /> Launch now!
            </span>
            <small>Tap as fast as you can</small>
          </>
        )}
        {phase === 'result' && (
          <>
            <span>Last time: {lastMs} ms</span>
            <small>Tap to race again</small>
          </>
        )}
        {phase === 'false_start' && (
          <>
            <span>False start</span>
            <small>Tap to restart sequence</small>
          </>
        )}
      </button>

      <div className="game-footer-bar">
        <button
          type="button"
          className="btn-studio btn-secondary btn-hub-medium"
          onClick={() => {
            soundEngine.playClick();
            clearAllTimers();
            onGoHome();
          }}
        >
          <Home size={18} />
          Return to Arcade Hub
        </button>
      </div>
    </main>
  );
};
