import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Flame, Home, Moon, Music, RotateCcw, Sun, Trophy, Volume2, VolumeX } from 'lucide-react';
import { ThemeMode } from '../types';
import { soundEngine } from '../audio/soundEngine';

interface RhythmTileGameProps {
  theme: ThemeMode;
  muted: boolean;
  onToggleMute: () => void;
  onToggleTheme: () => void;
  onGoHome: () => void;
}

type RhythmPhase = 'waiting' | 'playing' | 'gameover';

interface TileData {
  id: number;
  lane: number; // 0..3
  z: number;
  hit: boolean;
  missed: boolean;
  hitAnim: number;
  mesh: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshBasicMaterial;
}

// Extra-wide, bold 3D lanes & giant dance plates for zero-misclick mobile & PC play!
const LANE_XS = [-2.7, -0.9, 0.9, 2.7];
const LANE_COLORS = [0x00e5ff, 0xff2e93, 0xffc800, 0x00e68a];
const LANE_KEYS = ['D', 'F', 'J', 'K'];
const TILE_WIDTH = 1.66;
const TILE_LENGTH = 2.6;
const TILE_SPACING = 3.05;
const BASE_SPEED = 5.6;
const FAIL_Z = 6.1;
const START_TILE_Z = 2.3;

function createTileLabelTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 140;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 320, 140);
  ctx.fillStyle = 'rgba(10, 8, 30, 0.88)';
  ctx.beginPath();
  ctx.roundRect(10, 16, 300, 108, 28);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 40px "Fredoka", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, 160, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const RhythmTileGame: React.FC<RhythmTileGameProps> = ({
  theme,
  muted,
  onToggleMute,
  onToggleTheme,
  onGoHome,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;

  const [phase, setPhase] = useState<RhythmPhase>('waiting');
  const [points, setPoints] = useState(0);
  const [tilesCleared, setTilesCleared] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [speedMult, setSpeedMult] = useState(1.0);
  const [failReason, setFailReason] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [pressedLane, setPressedLane] = useState<number | null>(null);
  const [resetCounter, setResetCounter] = useState(0);

  const phaseRef = useRef<RhythmPhase>('waiting');
  const pointsRef = useRef(0);
  const clearedRef = useRef(0);
  const comboRef = useRef(0);
  const bestComboRef = useRef(0);
  const speedRef = useRef(BASE_SPEED);
  const lastSpeedMilestoneRef = useRef(1);
  const eqPulseRef = useRef(0);
  const laneFlashRef = useRef([0, 0, 0, 0]);
  const triggerLaneRef = useRef<(lane: number) => void>(() => {});

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 850);
  }, []);

  const handleRestart = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    phaseRef.current = 'waiting';
    pointsRef.current = 0;
    clearedRef.current = 0;
    comboRef.current = 0;
    bestComboRef.current = 0;
    speedRef.current = BASE_SPEED;
    lastSpeedMilestoneRef.current = 1;
    setPhase('waiting');
    setPoints(0);
    setTilesCleared(0);
    setCombo(0);
    setBestCombo(0);
    setSpeedMult(1.0);
    setFailReason('');
    setToast(null);
    setResetCounter((c) => c + 1);
  }, []);

  const pressLane = useCallback((lane: number) => {
    soundEngine.unlock();
    setPressedLane(lane);
    window.setTimeout(() => setPressedLane((cur) => (cur === lane ? null : cur)), 110);
    triggerLaneRef.current(lane);
  }, []);

  // PC Keyboard D / F / J / K (and 1-4)
  useEffect(() => {
    const map: Record<string, number> = {
      KeyD: 0,
      Digit1: 0,
      KeyF: 1,
      Digit2: 1,
      KeyJ: 2,
      Digit3: 2,
      KeyK: 3,
      Digit4: 3,
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' && phaseRef.current === 'gameover') {
        e.preventDefault();
        handleRestart();
        return;
      }
      const lane = map[e.code];
      if (lane !== undefined) {
        e.preventDefault();
        pressLane(lane);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pressLane, handleRestart]);

  // Three.js Fullscreen Focus Mode 3D Dance Highway
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      140
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xa5f3fc, 0x1e1145, 1.35);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.65);
    dirLight.position.set(5, 14, 8);
    scene.add(dirLight);

    // Extra-Wide 3D Dance Highway Deck (spans 7.4 units wide!)
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x110e2e,
      roughness: 0.42,
      metalness: 0.35,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.32, 48), deckMat);
    deck.position.set(0, -0.2, -14);
    scene.add(deck);

    // Glowing Lane Divider Rails
    const railMat = new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.72 });
    [-3.6, -1.8, 0, 1.8, 3.6].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 48), railMat);
      rail.position.set(rx, -0.01, -14);
      scene.add(rail);
    });

    // Lane Glow Feedback Strips + Generous Full-Lane Raycast Hit Strips
    const laneGlowMats: THREE.MeshBasicMaterial[] = [];
    const laneHitPlanes: THREE.Mesh[] = [];
    LANE_XS.forEach((lx, idx) => {
      const glowMat = new THREE.MeshBasicMaterial({
        color: LANE_COLORS[idx],
        transparent: true,
        opacity: 0.2,
      });
      laneGlowMats.push(glowMat);
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.4), glowMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(lx, 0.01, 2.8);
      scene.add(pad);

      const hitStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 36),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitStrip.rotation.x = -Math.PI / 2;
      hitStrip.position.set(lx, 0.2, -6);
      hitStrip.userData = { lane: idx };
      scene.add(hitStrip);
      laneHitPlanes.push(hitStrip);
    });

    // Bright Glowing Target Hit Zone Bar across the highway
    const hitLineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94 });
    const hitLine = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.09, 0.18), hitLineMat);
    hitLine.position.set(0, 0.05, 3.9);
    scene.add(hitLine);

    // Bouncing 3D Side Equalizer Towers
    const eqBars: { mesh: THREE.Mesh; baseH: number; phase: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const col = LANE_COLORS[i % 4];
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      });
      [-4.3, 4.3].forEach((sideX) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.0, 0.72), mat);
        bar.position.set(sideX, 0.4, 3.6 - i * 2.6);
        scene.add(bar);
        eqBars.push({ mesh: bar, baseH: 0.45 + (i % 3) * 0.25, phase: i * 0.5 });
      });
    }

    // "TAP TO START!" Floating Sprite anchored to the first waiting tile
    const startTex = createTileLabelTexture('TAP TO START!');
    const startSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: startTex, transparent: true, depthTest: false })
    );
    startSprite.scale.set(2.9, 1.28, 1);
    scene.add(startSprite);

    // Tile Management
    const tiles: TileData[] = [];
    let tileIdSeq = 0;
    let lastSpawnLane = -1;

    const tileGeo = new THREE.BoxGeometry(TILE_WIDTH, 0.36, TILE_LENGTH);
    const rimGeo = new THREE.BoxGeometry(TILE_WIDTH + 0.08, 0.09, TILE_LENGTH + 0.08);
    const noteGeo = new THREE.OctahedronGeometry(0.32, 0);

    const createTile = (zPos: number): TileData => {
      let lane = Math.floor(Math.random() * 4);
      if (lane === lastSpawnLane && Math.random() < 0.72) {
        lane = (lane + 1 + Math.floor(Math.random() * 3)) % 4;
      }
      lastSpawnLane = lane;

      const color = LANE_COLORS[lane];
      const group = new THREE.Group();
      group.position.set(LANE_XS[lane], 0.18, zPos);

      const bodyMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.72,
        roughness: 0.16,
        metalness: 0.18,
      });
      const body = new THREE.Mesh(tileGeo, bodyMat);
      group.add(body);

      const rimMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = 0.18;
      group.add(rim);

      const gem = new THREE.Mesh(noteGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      gem.position.y = 0.54;
      gem.scale.set(0.95, 1.25, 0.95);
      group.add(gem);

      scene.add(group);
      return {
        id: ++tileIdSeq,
        lane,
        z: zPos,
        hit: false,
        missed: false,
        hitAnim: 0,
        mesh: group,
        bodyMat,
        rimMat,
      };
    };

    const populateInitialTiles = () => {
      tiles.forEach((t) => scene.remove(t.mesh));
      tiles.length = 0;
      lastSpawnLane = -1;
      for (let i = 0; i < 12; i++) {
        tiles.push(createTile(START_TILE_Z - i * TILE_SPACING));
      }
      startSprite.visible = true;
      startSprite.position.set(LANE_XS[tiles[0].lane], 1.5, tiles[0].z);
    };

    populateInitialTiles();

    const triggerFail = (reason: string, highlightTile?: TileData) => {
      if (phaseRef.current === 'gameover') return;
      phaseRef.current = 'gameover';
      setPhase('gameover');
      setFailReason(reason);
      soundEngine.playBeatFail();
      if (highlightTile) {
        highlightTile.missed = true;
        highlightTile.bodyMat.color.setHex(0xff1133);
        highlightTile.bodyMat.emissive.setHex(0xff1133);
        highlightTile.bodyMat.emissiveIntensity = 1.6;
      }
    };

    triggerLaneRef.current = (lane: number) => {
      if (phaseRef.current === 'gameover') return;
      laneFlashRef.current[lane] = 1.0;

      const nextTile = tiles.find((t) => !t.hit);
      if (!nextTile) return;

      if (phaseRef.current === 'waiting') {
        if (nextTile.lane !== lane) {
          soundEngine.playMissThud();
          showToast('👉 Tap the glowing tile marked TAP TO START!');
          return;
        }
        phaseRef.current = 'playing';
        setPhase('playing');
        startSprite.visible = false;
      }

      if (nextTile.lane === lane) {
        if (nextTile.z < -9.5) {
          soundEngine.playMissThud();
          return;
        }
        nextTile.hit = true;
        nextTile.bodyMat.color.setHex(0xffffff);
        nextTile.bodyMat.emissive.setHex(0xffffff);
        nextTile.bodyMat.emissiveIntensity = 1.5;

        const nextCleared = clearedRef.current + 1;
        clearedRef.current = nextCleared;
        setTilesCleared(nextCleared);

        const nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        setCombo(nextCombo);
        if (nextCombo > bestComboRef.current) {
          bestComboRef.current = nextCombo;
          setBestCombo(nextCombo);
        }

        const mult = nextCombo >= 30 ? 4 : nextCombo >= 18 ? 3 : nextCombo >= 8 ? 2 : 1;
        pointsRef.current += 10 * mult;
        setPoints(pointsRef.current);

        const newSpeed = Math.min(BASE_SPEED + nextCleared * 0.155, 19.0);
        speedRef.current = newSpeed;
        const multRatio = Number((newSpeed / BASE_SPEED).toFixed(1));
        setSpeedMult(multRatio);

        const milestone = Math.floor(nextCleared / 12) + 1;
        if (milestone > lastSpeedMilestoneRef.current) {
          lastSpeedMilestoneRef.current = milestone;
          soundEngine.playSpeedUp();
          showToast(`⚡ SPEED UP! ${multRatio.toFixed(1)}x TURBO BEAT!`);
        } else if (nextCombo === 10 || nextCombo === 20 || nextCombo === 35) {
          showToast(`🔥 ${nextCombo}x DANCE STREAK! (${mult}x PTS)`);
        }

        const isPerfect = nextTile.z > 0.2 && nextTile.z < 4.9;
        soundEngine.playBeatNote(nextCleared - 1, lane, isPerfect);
        eqPulseRef.current = 1.0;
      } else {
        triggerFail('Oops! You tapped an empty lane — follow the glowing colored tiles!', nextTile);
      }
    };

    const applyTheme = (mode: ThemeMode) => {
      const isDark = mode === 'dark';
      scene.background = new THREE.Color(isDark ? 0x07051a : 0xd8efff);
      scene.fog = new THREE.FogExp2(isDark ? 0x07051a : 0xd8efff, isDark ? 0.032 : 0.02);
      deckMat.color.setHex(isDark ? 0x100d2e : 0x2a3663);
      railMat.color.setHex(isDark ? 0x818cf8 : 0xbae6fd);
      hemiLight.intensity = isDark ? 1.25 : 1.8;
      dirLight.intensity = isDark ? 1.5 : 2.0;
    };
    applyTheme(themeRef.current);
    let appliedTheme = themeRef.current;

    // Direct 3D highway tap/click raycasting + fallback 4-column screen-X mapping so every tap hits cleanly!
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const handlePointerDown = (e: PointerEvent) => {
      if (phaseRef.current === 'gameover') return;
      const rect = renderer.domElement.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(rect.width, 1);
      pointerNdc.x = relX * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(laneHitPlanes, false);
      if (hits.length > 0) {
        const lane = hits[0].object.userData.lane as number;
        pressLane(lane);
      } else {
        // Forgiving screen-width fallback on narrow mobile screens
        const fallbackLane = Math.max(0, Math.min(3, Math.floor(relX * 4)));
        pressLane(fallbackLane);
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', handlePointerDown);

    // Responsive camera auto-fit so the 4 lanes fill the screen big and bold on BOTH mobile & desktop!
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      const aspect = w / h;
      camera.aspect = aspect;

      // Keep the 7.5-unit-wide highway spanning ~92% of viewport width on portrait phones!
      if (aspect < 0.85) {
        const distScale = Math.max(1.0, 0.96 / Math.max(aspect, 0.45));
        camera.position.set(0, 6.2 * distScale, 7.6 * distScale);
        camera.lookAt(0, 0, -0.6);
      } else {
        camera.position.set(0, 6.4, 7.8);
        camera.lookAt(0, 0, -1.8);
      }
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

      if (phaseRef.current === 'waiting' && tiles.length > 0) {
        startSprite.position.set(
          LANE_XS[tiles[0].lane],
          1.45 + Math.sin(elapsed * 5.2) * 0.18,
          tiles[0].z
        );
      }

      if (phaseRef.current === 'playing') {
        const dz = speedRef.current * dt;
        for (let i = 0; i < tiles.length; i++) {
          const t = tiles[i];
          t.z += dz;
          t.mesh.position.z = t.z;

          const gem = t.mesh.children[2];
          if (gem) {
            gem.rotation.y = elapsed * 3.5 + t.id;
          }

          if (!t.hit && t.z > FAIL_Z) {
            triggerFail('A glowing dance tile slipped past the beat line!', t);
            break;
          }
        }

        while (tiles.length > 0 && tiles[0].z > FAIL_Z + 3.8) {
          const old = tiles.shift()!;
          scene.remove(old.mesh);
        }
        while (tiles.length < 13) {
          const farthestZ = tiles.length > 0 ? tiles[tiles.length - 1].z : START_TILE_Z;
          tiles.push(createTile(farthestZ - TILE_SPACING));
        }
      }

      tiles.forEach((t) => {
        if (t.hit && t.hitAnim < 1) {
          t.hitAnim = Math.min(1, t.hitAnim + dt * 5.5);
          t.mesh.position.y = 0.18 + t.hitAnim * 0.72;
          const s = 1 - t.hitAnim * 0.72;
          t.mesh.scale.set(s, s, s);
          if (t.hitAnim >= 1) {
            t.mesh.visible = false;
          }
        }
      });

      laneGlowMats.forEach((mat, i) => {
        laneFlashRef.current[i] = Math.max(0, laneFlashRef.current[i] - dt * 5.5);
        mat.opacity = 0.18 + laneFlashRef.current[i] * 0.72;
      });

      eqPulseRef.current = Math.max(0, eqPulseRef.current - dt * 3.8);
      eqBars.forEach((b) => {
        const idleWave = Math.abs(Math.sin(elapsed * 3.4 + b.phase)) * 0.65;
        const h = b.baseH + idleWave + eqPulseRef.current * 2.2;
        b.mesh.scale.y = h;
        b.mesh.position.y = h * 0.5 - 0.05;
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', handlePointerDown);
      startTex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, [resetCounter, pressLane, showToast]);

  return (
    <main className="rhythm-focus-shell" aria-label="Beat Dash 3D Focus Mode">
      {/* Compact Fullscreen Focus Mode Top HUD (No accidental exit button while playing!) */}
      <div className="rhythm-focus-hud">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '1.35rem' }}>🎵</span>
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>
            BEAT DASH
          </strong>
        </div>

        <div className="rhythm-focus-stats">
          <div className="hud-stat">
            <span className="hud-stat-label">Points</span>
            <span className="hud-stat-value">{points}</span>
          </div>
          <div className="hud-stat">
            <span className="hud-stat-label">Speed</span>
            <span className="hud-stat-value">{speedMult.toFixed(1)}x</span>
          </div>
          <div className="hud-stat">
            <span className="hud-stat-label">Combo</span>
            <span className="hud-stat-value">{combo}x</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="nav-icon-btn"
            style={{ padding: '0 10px', height: 38 }}
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <button
            type="button"
            className="nav-icon-btn"
            style={{ padding: '0 10px', height: 38 }}
            onClick={onToggleTheme}
            aria-label="Toggle dark or light theme"
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </div>

      {/* Full-Viewport 3D Dance Tile Highway */}
      <div className="rhythm-focus-stage">
        <div ref={containerRef} className="arena-canvas" />

        {phase === 'waiting' && (
          <div className="float-toast">
            <Music size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Tap the Glowing Start Tile or Big Colored Plate Below!
          </div>
        )}

        {toast && <div className="float-toast">{toast}</div>}

        {/* Game Over Modal with BIG Exit to Arcade Hub Button (ONLY shown when game ended!) */}
        {phase === 'gameover' && (
          <div className="arena-overlay">
            <div className="arena-modal">
              <div className="rank-pill">
                <Trophy size={16} />
                {points >= 800
                  ? '🌟 DANCE SUPERSTAR!'
                  : points >= 350
                    ? '🔥 RHYTHM PRO!'
                    : '🎵 GROOVE ROOKIE!'}
              </div>
              <div className="big-metric">{points} PTS</div>
              <p>
                {failReason}
                <br />
                <Flame size={15} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Tiles Cleared: <strong>{tilesCleared}</strong> • Best Combo:{' '}
                <strong>{bestCombo}x</strong> • Top Speed: <strong>{speedMult.toFixed(1)}x</strong>
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <button
                  type="button"
                  className="btn-3d btn-purple btn-hub-big"
                  onClick={handleRestart}
                >
                  <RotateCcw size={20} />
                  Dance Again!
                </button>
                <button
                  type="button"
                  className="btn-3d btn-gold btn-hub-big"
                  onClick={() => {
                    soundEngine.playClick();
                    onGoHome();
                  }}
                >
                  <Home size={22} />
                  Exit to Arcade Hub
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4 GIANT Color-Matched Full-Width Touch Plates (Zero-Misclick Mobile & PC!) */}
      <div className="rhythm-pads" role="group" aria-label="4 Giant Dance Lane Touch Plates">
        {[0, 1, 2, 3].map((lane) => (
          <button
            key={lane}
            type="button"
            className={`rhythm-pad-btn pad-lane-${lane} ${pressedLane === lane ? 'pressed' : ''}`}
            onPointerDown={(e) => {
              e.preventDefault();
              pressLane(lane);
            }}
          >
            <span>{['CYAN', 'PINK', 'GOLD', 'MINT'][lane]}</span>
            <small>KEY {LANE_KEYS[lane]}</small>
          </button>
        ))}
      </div>
    </main>
  );
};
