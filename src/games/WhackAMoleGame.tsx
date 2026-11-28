import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Home, Play, RotateCcw, Star, Timer } from 'lucide-react';
import { Difficulty, ThemeMode } from '../types';
import { soundEngine } from '../audio/soundEngine';

interface WhackAMoleGameProps {
  theme: ThemeMode;
  onGoHome: () => void;
}

const TARGET_MOLES = 10;
const HOLE_COORDS = [-2.25, 0, 2.25];

interface LevelConfig {
  label: string;
  stayMs: number;
  spawnMs: number;
  maxActive: number;
  star3Sec: number;
  star2Sec: number;
  desc: string;
}

const LEVEL_CONFIGS: Record<Difficulty, LevelConfig> = {
  easy: {
    label: 'EASY',
    stayMs: 1520,
    spawnMs: 740,
    maxActive: 2,
    star3Sec: 12.5,
    star2Sec: 17.5,
    desc: 'Chill speed — moles stay up longer!',
  },
  medium: {
    label: 'MEDIUM',
    stayMs: 960,
    spawnMs: 500,
    maxActive: 3,
    star3Sec: 9.5,
    star2Sec: 13.5,
    desc: 'Turbo speed — snappy pop-ups & doubles!',
  },
  hard: {
    label: 'HARD',
    stayMs: 620,
    spawnMs: 320,
    maxActive: 4,
    star3Sec: 7.2,
    star2Sec: 10.5,
    desc: 'Hyper chaos — lightning-fast moles!',
  },
};

type MolePhase = 'ready' | 'countdown' | 'playing' | 'won';

interface MoleSlotState {
  state: 'down' | 'up' | 'whacked';
  popProgress: number; // 0..1
  hideAt: number;
  whackTimer: number;
  isGold: boolean;
}

export const WhackAMoleGame: React.FC<WhackAMoleGameProps> = ({ theme, onGoHome }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;

  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [phase, setPhase] = useState<MolePhase>('ready');
  const [countdownNum, setCountdownNum] = useState(3);
  const [smashed, setSmashed] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [combo, setCombo] = useState(0);
  const [taps, setTaps] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const difficultyRef = useRef<Difficulty>(difficulty);
  difficultyRef.current = difficulty;

  const phaseRef = useRef<MolePhase>('ready');
  const smashedRef = useRef(0);
  const comboRef = useRef(0);
  const startTimeRef = useRef(0);
  const nextSpawnAtRef = useRef(0);
  const slotsRef = useRef<MoleSlotState[]>(
    Array.from({ length: 9 }, () => ({
      state: 'down',
      popProgress: 0,
      hideAt: 0,
      whackTimer: 0,
      isGold: false,
    }))
  );
  const malletAnimRef = useRef({ active: false, t: 0, x: 0, z: 0 });
  const burstsRef = useRef<{ x: number; y: number; z: number; life: number; color: number }[]>([]);
  const countdownTimersRef = useRef<number[]>([]);

  const clearCountdown = useCallback(() => {
    countdownTimersRef.current.forEach((id) => window.clearTimeout(id));
    countdownTimersRef.current = [];
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 680);
  }, []);

  const resetSlots = useCallback(() => {
    slotsRef.current.forEach((s) => {
      s.state = 'down';
      s.popProgress = 0;
      s.hideAt = 0;
      s.whackTimer = 0;
      s.isGold = false;
    });
  }, []);

  const startGame = useCallback(
    (levelOverride?: Difficulty) => {
      soundEngine.unlock();
      clearCountdown();
      if (levelOverride) {
        setDifficulty(levelOverride);
        difficultyRef.current = levelOverride;
      }
      resetSlots();
      smashedRef.current = 0;
      comboRef.current = 0;
      setSmashed(0);
      setCombo(0);
      setTaps(0);
      setElapsedSec(0);
      setToast(null);

      phaseRef.current = 'countdown';
      setPhase('countdown');
      setCountdownNum(3);
      soundEngine.playCountdown(false);

      const t1 = window.setTimeout(() => {
        setCountdownNum(2);
        soundEngine.playCountdown(false);
      }, 650);
      const t2 = window.setTimeout(() => {
        setCountdownNum(1);
        soundEngine.playCountdown(false);
      }, 1300);
      const t3 = window.setTimeout(() => {
        phaseRef.current = 'playing';
        setPhase('playing');
        startTimeRef.current = performance.now();
        nextSpawnAtRef.current = performance.now() + 120;
        soundEngine.playCountdown(true);
      }, 1950);

      countdownTimersRef.current = [t1, t2, t3];
    },
    [clearCountdown, resetSlots]
  );

  const whackHole = useCallback(
    (holeIndex: number, holeX: number, holeZ: number) => {
      if (phaseRef.current !== 'playing') return;
      const slot = slotsRef.current[holeIndex];
      setTaps((t) => t + 1);

      malletAnimRef.current = { active: true, t: 0, x: holeX, z: holeZ };

      if (slot.state === 'up') {
        slot.state = 'whacked';
        slot.whackTimer = 0.28;
        const nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        setCombo(nextCombo);

        const nextSmashed = Math.min(TARGET_MOLES, smashedRef.current + 1);
        smashedRef.current = nextSmashed;
        setSmashed(nextSmashed);

        soundEngine.playMoleWhack(nextCombo, slot.isGold);
        burstsRef.current.push({
          x: holeX,
          y: 0.7,
          z: holeZ,
          life: 1.0,
          color: slot.isGold ? 0xffd43b : 0x00f5d4,
        });

        if (nextCombo >= 3 && nextSmashed < TARGET_MOLES) {
          showToast(`🔥 ${nextCombo}x SMASH COMBO!`);
        }

        if (nextSmashed >= TARGET_MOLES) {
          const finalSec = (performance.now() - startTimeRef.current) / 1000;
          setElapsedSec(finalSec);
          phaseRef.current = 'won';
          setPhase('won');
          soundEngine.playVictory();
        }
      } else {
        comboRef.current = 0;
        setCombo(0);
        soundEngine.playMissThud();
        burstsRef.current.push({
          x: holeX,
          y: 0.2,
          z: holeZ,
          life: 0.75,
          color: 0xff4d6d,
        });
      }
    },
    [showToast]
  );

  // Keyboard 1-9 support for PC players
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      const digit = parseInt(e.key, 10);
      if (digit >= 1 && digit <= 9) {
        const idx = digit - 1;
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        whackHole(idx, HOLE_COORDS[col], HOLE_COORDS[row]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearCountdown();
    };
  }, [whackHole, clearCountdown]);

  // Three.js 3D Mole Smash Island with Pinpoint 3-Stage Hit Detection
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      100
    );
    // Steeper overhead 3D angle so rows NEVER overlap each other!
    camera.position.set(0, 8.6, 5.6);
    camera.lookAt(0, 0, 0.15);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xbbeeff, 0x1e1b4b, 1.35);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.75);
    dirLight.position.set(6, 12, 7);
    scene.add(dirLight);
    const rimLight = new THREE.PointLight(0x00f5a0, 3.5, 22);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // Floating 3D Island Board (widened for clean hole spacing)
    const islandTopMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 });
    const islandTop = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.55, 7.8), islandTopMat);
    islandTop.position.y = -0.28;
    scene.add(islandTop);

    const islandBase = new THREE.Mesh(
      new THREE.BoxGeometry(7.3, 0.65, 7.3),
      new THREE.MeshStandardMaterial({ color: 0x5b3a29, roughness: 0.75 })
    );
    islandBase.position.y = -0.82;
    scene.add(islandBase);

    const borderGlowMat = new THREE.MeshStandardMaterial({
      color: 0x00f5a0,
      emissive: 0x00f5a0,
      emissiveIntensity: 0.5,
      roughness: 0.25,
    });
    const borderFrame = new THREE.Mesh(new THREE.BoxGeometry(8.05, 0.16, 8.05), borderGlowMat);
    borderFrame.position.y = -0.52;
    scene.add(borderFrame);

    // Build 9 3D Burrows + Expressive Cartoon Moles + Tight Dynamic Hitboxes + Flat Hole Discs
    const moleMeshes: {
      group: THREE.Group;
      moleHitMesh: THREE.Mesh;
      helmetMat: THREE.MeshStandardMaterial;
      x: number;
      z: number;
      idx: number;
    }[] = [];
    const flatHoleDiscs: THREE.Mesh[] = [];

    const helmetPalette = [0x38bdf8, 0xff3385, 0xa855f7, 0x22d3ee, 0xf97316];

    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const idx = row * 3 + col;
        const hx = HOLE_COORDS[col];
        const hz = HOLE_COORDS[row];

        // Dark hole pit
        const pit = new THREE.Mesh(
          new THREE.CylinderGeometry(0.72, 0.72, 0.08, 24),
          new THREE.MeshStandardMaterial({ color: 0x0b0a18, roughness: 1 })
        );
        pit.position.set(hx, 0.01, hz);
        scene.add(pit);

        // Raised dirt/rim donut
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.74, 0.14, 12, 26),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.set(hx, 0.05, hz);
        scene.add(rim);

        // ZERO-HEIGHT flat disc right on the burrow surface — NEVER blocks holes behind it!
        const flatDisc = new THREE.Mesh(
          new THREE.CircleGeometry(0.92, 24),
          new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
        );
        flatDisc.rotation.x = -Math.PI / 2;
        flatDisc.position.set(hx, 0.06, hz);
        flatDisc.userData = { holeIndex: idx, hx, hz };
        scene.add(flatDisc);
        flatHoleDiscs.push(flatDisc);

        // Cute 3D Cartoon Mole!
        const moleGroup = new THREE.Group();
        moleGroup.position.set(hx, -0.95, hz);

        const body = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.47, 0.56, 12, 18),
          new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.42 })
        );
        body.position.y = 0.46;
        moleGroup.add(body);

        const belly = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 14, 14),
          new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 })
        );
        belly.scale.set(0.95, 1.0, 0.55);
        belly.position.set(0, 0.35, 0.28);
        moleGroup.add(belly);

        const snout = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 14, 14),
          new THREE.MeshStandardMaterial({ color: 0xff7eb6, roughness: 0.28 })
        );
        snout.position.set(0, 0.63, 0.43);
        moleGroup.add(snout);

        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08 });
        const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        [-0.17, 0.17].forEach((ex) => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), eyeMat);
          eye.position.set(ex, 0.78, 0.37);
          moleGroup.add(eye);
          const shine = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), shineMat);
          shine.position.set(ex + 0.03, 0.81, 0.44);
          moleGroup.add(shine);
        });

        const baseCol = helmetPalette[idx % helmetPalette.length];
        const helmetMat = new THREE.MeshStandardMaterial({
          color: baseCol,
          emissive: baseCol,
          emissiveIntensity: 0.22,
          roughness: 0.2,
          metalness: 0.25,
        });
        const helmet = new THREE.Mesh(
          new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          helmetMat
        );
        helmet.position.y = 0.8;
        moleGroup.add(helmet);

        // Tight hit-capsule attached DIRECTLY to this mole — ONLY raycasted when this mole is UP!
        const moleHitMesh = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.64, 0.72, 8, 12),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        moleHitMesh.position.y = 0.65;
        moleHitMesh.userData = { holeIndex: idx, hx, hz };
        moleGroup.add(moleHitMesh);

        scene.add(moleGroup);
        moleMeshes.push({ group: moleGroup, moleHitMesh, helmetMat, x: hx, z: hz, idx });
      }
    }

    // 3D Cartoon Smash Mallet!
    const mallet = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 1.25, 12),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35 })
    );
    handle.position.y = 0.62;
    mallet.add(handle);

    const malletHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.86, 18),
      new THREE.MeshStandardMaterial({
        color: 0xff2e63,
        emissive: 0xff2e63,
        emissiveIntensity: 0.2,
        roughness: 0.2,
      })
    );
    malletHead.rotation.z = Math.PI / 2;
    malletHead.position.y = 1.2;
    mallet.add(malletHead);
    mallet.visible = false;
    scene.add(mallet);

    // Expanding 3D Shockwave Ring
    const shockRingMat = new THREE.MeshBasicMaterial({
      color: 0x00f5d4,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.88, 28), shockRingMat);
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.y = 0.22;
    scene.add(shockRing);

    const applyTheme = (mode: ThemeMode) => {
      const isDark = mode === 'dark';
      scene.background = new THREE.Color(isDark ? 0x090720 : 0xd0edff);
      scene.fog = new THREE.FogExp2(isDark ? 0x090720 : 0xd0edff, isDark ? 0.028 : 0.018);
      islandTopMat.color.setHex(isDark ? 0x0f9b6e : 0x22c55e);
      borderGlowMat.emissiveIntensity = isDark ? 0.65 : 0.25;
      hemiLight.intensity = isDark ? 1.2 : 1.7;
      dirLight.intensity = isDark ? 1.45 : 1.95;
    };
    applyTheme(themeRef.current);
    let appliedTheme = themeRef.current;

    // PINPOINT 3-STAGE HIT DETECTION:
    // 1) Raycast ONLY currently UP mole capsules (empty holes in front can NEVER steal a tap!)
    // 2) Tight 36px screen-space proximity snap ONLY to currently UP moles
    // 3) Flat ground-level burrow discs for exact empty-hole feedback
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const projVec = new THREE.Vector3();

    const handlePointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return;
      const rect = renderer.domElement.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      pointerNdc.x = (px / rect.width) * 2 - 1;
      pointerNdc.y = -(py / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);

      // Ensure latest world transforms for moving moles
      scene.updateMatrixWorld();

      // Stage 1: Check raised moles FIRST!
      const activeMoleCapsules: THREE.Mesh[] = [];
      slotsRef.current.forEach((slot, idx) => {
        if (slot.state === 'up' && slot.popProgress > 0.12) {
          activeMoleCapsules.push(moleMeshes[idx].moleHitMesh);
        }
      });

      if (activeMoleCapsules.length > 0) {
        const moleHits = raycaster.intersectObjects(activeMoleCapsules, false);
        if (moleHits.length > 0) {
          const { holeIndex, hx, hz } = moleHits[0].object.userData as {
            holeIndex: number;
            hx: number;
            hz: number;
          };
          whackHole(holeIndex, hx, hz);
          return;
        }
      }

      // Stage 2: Tight screen-space proximity assist ONLY for raised moles (prevents edge-of-thumb misses!)
      let closestUpIdx = -1;
      let closestDistPx = 38;
      slotsRef.current.forEach((slot, idx) => {
        if (slot.state !== 'up' || slot.popProgress <= 0.12) return;
        const m = moleMeshes[idx];
        projVec.set(m.x, m.group.position.y + 0.65, m.z);
        projVec.project(camera);
        const sx = (projVec.x * 0.5 + 0.5) * rect.width;
        const sy = (-projVec.y * 0.5 + 0.5) * rect.height;
        const dist = Math.hypot(px - sx, py - sy);
        if (dist < closestDistPx) {
          closestDistPx = dist;
          closestUpIdx = idx;
        }
      });

      if (closestUpIdx !== -1) {
        const m = moleMeshes[closestUpIdx];
        whackHole(closestUpIdx, m.x, m.z);
        return;
      }

      // Stage 3: Flat surface burrow discs (zero vertical height -> zero front-row occlusion!)
      const holeHits = raycaster.intersectObjects(flatHoleDiscs, false);
      if (holeHits.length > 0) {
        const { holeIndex, hx, hz } = holeHits[0].object.userData as {
          holeIndex: number;
          hx: number;
          hz: number;
        };
        whackHole(holeIndex, hx, hz);
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', handlePointerDown);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      const aspectFactor = camera.aspect < 1 ? Math.min(1.42, 1.05 / Math.max(camera.aspect, 0.55)) : 1.0;
      camera.position.set(0, 8.6 * aspectFactor, 5.6 * aspectFactor);
      camera.lookAt(0, 0, 0.15);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    let lastTimerUiUpdate = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const now = performance.now();

      if (appliedTheme !== themeRef.current) {
        appliedTheme = themeRef.current;
        applyTheme(appliedTheme);
      }

      if (phaseRef.current === 'playing') {
        const cfg = LEVEL_CONFIGS[difficultyRef.current];

        if (now - lastTimerUiUpdate > 45) {
          lastTimerUiUpdate = now;
          setElapsedSec((now - startTimeRef.current) / 1000);
        }

        let activeCount = 0;
        slotsRef.current.forEach((slot) => {
          if (slot.state === 'up') {
            if (now >= slot.hideAt) {
              slot.state = 'down';
            } else {
              activeCount++;
            }
          }
        });

        if (now >= nextSpawnAtRef.current && activeCount < cfg.maxActive) {
          const available: number[] = [];
          slotsRef.current.forEach((slot, idx) => {
            if (slot.state === 'down' && slot.popProgress < 0.15) {
              available.push(idx);
            }
          });
          if (available.length > 0) {
            const pick = available[Math.floor(Math.random() * available.length)];
            const slot = slotsRef.current[pick];
            const isGold = difficultyRef.current !== 'easy' && Math.random() < 0.22;
            slot.state = 'up';
            slot.isGold = isGold;
            slot.hideAt = now + cfg.stayMs * (isGold ? 0.85 : 1) * (0.9 + Math.random() * 0.22);
            soundEngine.playMolePop();
          }
          nextSpawnAtRef.current = now + cfg.spawnMs * (0.75 + Math.random() * 0.45);
        }
      }

      // Animate all 9 3D Moles
      slotsRef.current.forEach((slot, idx) => {
        const m = moleMeshes[idx];
        const target = slot.state === 'up' ? 1 : 0;
        const speed = slot.state === 'up' ? 15 : 12;
        slot.popProgress += (target - slot.popProgress) * Math.min(dt * speed, 1);

        if (slot.state === 'whacked') {
          slot.whackTimer -= dt;
          m.group.scale.set(1.28, 0.45, 1.28);
          m.group.rotation.y += dt * 18;
          if (slot.whackTimer <= 0) {
            slot.state = 'down';
            m.group.rotation.y = 0;
          }
        } else {
          m.group.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(dt * 14, 1));
          m.group.rotation.y = Math.sin(now * 0.004 + idx) * 0.16;
        }

        if (slot.isGold && slot.state !== 'down') {
          m.helmetMat.color.setHex(0xffd43b);
          m.helmetMat.emissive.setHex(0xf59e0b);
          m.helmetMat.emissiveIntensity = 0.7;
        } else {
          const baseCol = helmetPalette[idx % helmetPalette.length];
          m.helmetMat.color.setHex(baseCol);
          m.helmetMat.emissive.setHex(baseCol);
          m.helmetMat.emissiveIntensity = 0.2;
        }

        m.group.position.y = -0.95 + slot.popProgress * 1.12;
        m.group.visible = slot.popProgress > 0.03 || slot.state === 'whacked';
      });

      // Animate 3D Mallet Swing
      if (malletAnimRef.current.active) {
        malletAnimRef.current.t += dt * 8.0;
        const p = malletAnimRef.current.t;
        mallet.visible = true;
        mallet.position.set(malletAnimRef.current.x + 0.55, 0.35, malletAnimRef.current.z + 0.35);
        mallet.rotation.z = Math.sin(Math.min(p, 1) * Math.PI) * 1.35;
        if (p >= 1) {
          malletAnimRef.current.active = false;
          mallet.visible = false;
        }
      }

      // Animate shockwave burst ring
      if (burstsRef.current.length > 0) {
        const b = burstsRef.current[burstsRef.current.length - 1];
        b.life -= dt * 3.4;
        if (b.life <= 0) {
          burstsRef.current.pop();
          shockRingMat.opacity = 0;
        } else {
          shockRing.position.set(b.x, 0.22, b.z);
          const s = 1 + (1 - b.life) * 1.8;
          shockRing.scale.set(s, s, 1);
          shockRingMat.color.setHex(b.color);
          shockRingMat.opacity = b.life * 0.85;
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', handlePointerDown);
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, [whackHole]);

  const activeCfg = LEVEL_CONFIGS[difficulty];
  const accuracy = taps > 0 ? Math.min(100, Math.round((smashed / taps) * 100)) : 100;
  const earnedStars =
    elapsedSec <= activeCfg.star3Sec ? 3 : elapsedSec <= activeCfg.star2Sec ? 2 : 1;

  return (
    <main className="game-shell">
      <div className="game-hud-bar">
        <div className="hud-title-group">
          <span style={{ fontSize: '1.65rem' }}>🔨</span>
          <div>
            <h1 className="hud-title">MOLE SMASH 3D</h1>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 700 }}>
              Smash {TARGET_MOLES} moles as fast as you can!
            </div>
          </div>
        </div>

        <div className="hud-metrics">
          <div className="hud-stat">
            <span className="hud-stat-label">Smashed</span>
            <span className="hud-stat-value">
              {smashed}/{TARGET_MOLES}
            </span>
          </div>
          <div className="hud-stat">
            <span className="hud-stat-label">Timer</span>
            <span className="hud-stat-value">{elapsedSec.toFixed(2)}s</span>
          </div>
          <div className="hud-stat">
            <span className="hud-stat-label">Combo</span>
            <span className="hud-stat-value">{combo}x</span>
          </div>
        </div>
      </div>

      {/* Level Switcher Row */}
      <div className="difficulty-row" role="group" aria-label="Select difficulty">
        {(['easy', 'medium', 'hard'] as Difficulty[]).map((lvl) => (
          <button
            key={lvl}
            type="button"
            className={`diff-pill ${difficulty === lvl ? `active-${lvl}` : ''}`}
            onClick={() => {
              soundEngine.playClick();
              setDifficulty(lvl);
              difficultyRef.current = lvl;
              if (phase === 'playing' || phase === 'countdown') {
                startGame(lvl);
              }
            }}
          >
            {lvl === 'easy' ? '🌱 EASY' : lvl === 'medium' ? '⚡ MEDIUM' : '🔥 HARD'}
          </button>
        ))}
      </div>

      {/* 3D Whack-a-Mole Island Stage */}
      <div className="arena-stage">
        <div ref={containerRef} className="arena-canvas" />

        {toast && <div className="float-toast">{toast}</div>}

        {phase === 'ready' && (
          <div className="arena-overlay">
            <div className="arena-modal">
              <h2>🔨 Ready to Smash?</h2>
              <p>
                <strong>{activeCfg.label} LEVEL:</strong> {activeCfg.desc}
                <br />
                Whack <strong>{TARGET_MOLES} moles</strong> to stop the timer!
              </p>
              <button
                type="button"
                className="btn-3d btn-mint"
                style={{ width: '100%' }}
                onClick={() => startGame()}
              >
                <Play size={18} fill="currentColor" />
                Start {activeCfg.label} Mode!
              </button>
            </div>
          </div>
        )}

        {phase === 'countdown' && (
          <div className="arena-overlay">
            <div
              className="big-metric"
              style={{
                fontSize: '5.5rem',
                textShadow: '0 8px 32px rgba(0,0,0,0.45)',
              }}
            >
              {countdownNum}
            </div>
          </div>
        )}

        {phase === 'won' && (
          <div className="arena-overlay">
            <div className="arena-modal">
              <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 8 }}>
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    size={32}
                    fill={s <= earnedStars ? '#ffd43b' : 'transparent'}
                    color={s <= earnedStars ? '#f59e0b' : '#64748b'}
                  />
                ))}
              </div>
              <h2>🎉 10 MOLES SMASHED!</h2>
              <div className="big-metric">{elapsedSec.toFixed(2)}s</div>
              <p>
                <Timer size={15} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Level: <strong>{activeCfg.label}</strong> • Accuracy: <strong>{accuracy}%</strong>
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-3d btn-mint"
                    onClick={() => startGame()}
                  >
                    <RotateCcw size={18} />
                    Play Again
                  </button>
                  {difficulty !== 'hard' && (
                    <button
                      type="button"
                      className="btn-3d btn-coral"
                      onClick={() => startGame(difficulty === 'easy' ? 'medium' : 'hard')}
                    >
                      Try {difficulty === 'easy' ? 'Medium ⚡' : 'Hard 🔥'}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-3d btn-ghost"
                  style={{ width: '100%' }}
                  onClick={() => {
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

      {/* Easy-to-Reach Medium Return Button inside the game */}
      <div className="game-footer-bar">
        <button
          type="button"
          className="btn-3d btn-ghost btn-hub-medium"
          onClick={() => {
            soundEngine.playClick();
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
