import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Home, Play, RotateCcw, Star } from 'lucide-react';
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
    label: 'Easy',
    stayMs: 1520,
    spawnMs: 740,
    maxActive: 2,
    star3Sec: 12.5,
    star2Sec: 17.5,
    desc: 'Relaxed pace with longer target windows.',
  },
  medium: {
    label: 'Medium',
    stayMs: 960,
    spawnMs: 500,
    maxActive: 3,
    star3Sec: 9.5,
    star2Sec: 13.5,
    desc: 'Faster tempo with double pop-ups.',
  },
  hard: {
    label: 'Hard',
    stayMs: 620,
    spawnMs: 320,
    maxActive: 4,
    star3Sec: 7.2,
    star2Sec: 10.5,
    desc: 'Rapid bursts for sharp reflexes.',
  },
};

type MolePhase = 'ready' | 'countdown' | 'playing' | 'won';

interface MoleSlotState {
  state: 'down' | 'up' | 'whacked';
  popProgress: number;
  hideAt: number;
  whackTimer: number;
  isGold: boolean;
}

interface ShardParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

function buildArenaEnv(renderer: THREE.WebGLRenderer, isDark: boolean): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isDark ? 0x101319 : 0xeff2f6);
  const softbox = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  softbox.position.set(0, 12, 0);
  softbox.rotation.x = Math.PI / 2;
  envScene.add(softbox);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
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
  const spawnShardsRef = useRef<(x: number, z: number, color: number) => void>(() => {});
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

        const burstColor = slot.isGold ? 0xfbbf24 : 0x16c784;
        soundEngine.playMoleWhack(nextCombo, slot.isGold);
        burstsRef.current.push({
          x: holeX,
          y: 0.7,
          z: holeZ,
          life: 1.0,
          color: burstColor,
        });
        spawnShardsRef.current(holeX, holeZ, burstColor);

        if (nextCombo >= 3 && nextSmashed < TARGET_MOLES) {
          showToast(`${nextCombo}x combo streak`);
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
          color: 0xff4522,
        });
      }
    },
    [showToast]
  );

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
    camera.position.set(0, 8.6, 5.6);
    camera.lookAt(0, 0, 0.15);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0xf1f5f9, 0x1e2430, 1.05);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.85);
    dirLight.position.set(6, 12, 7);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0x16c784, 0.65);
    rimLight.position.set(-7, 5, -5);
    scene.add(rimLight);

    // Sculpted Studio Floating Arena Board
    const islandTopMat = new THREE.MeshStandardMaterial({
      color: 0x149e6b,
      roughness: 0.42,
      metalness: 0.12,
    });
    const islandTop = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.48, 7.8), islandTopMat);
    islandTop.position.y = -0.25;
    scene.add(islandTop);

    const islandBaseMat = new THREE.MeshStandardMaterial({
      color: 0x1a1e26,
      roughness: 0.3,
      metalness: 0.72,
    });
    const islandBase = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.6, 7.5), islandBaseMat);
    islandBase.position.y = -0.78;
    scene.add(islandBase);

    const borderTrimMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.22,
      metalness: 0.85,
    });
    const borderFrame = new THREE.Mesh(new THREE.BoxGeometry(8.02, 0.12, 8.02), borderTrimMat);
    borderFrame.position.y = -0.49;
    scene.add(borderFrame);

    // Build 9 Machined Burrows + Stylized Studio Moles + Pinpoint 3-Stage Hit Targets
    const moleMeshes: {
      group: THREE.Group;
      moleHitMesh: THREE.Mesh;
      helmetMat: THREE.MeshStandardMaterial;
      x: number;
      z: number;
      idx: number;
    }[] = [];
    const flatHoleDiscs: THREE.Mesh[] = [];
    const helmetPalette = [0x3b82f6, 0xff4522, 0x16c784, 0x06b6d4, 0xf59e0b];

    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const idx = row * 3 + col;
        const hx = HOLE_COORDS[col];
        const hz = HOLE_COORDS[row];

        const pit = new THREE.Mesh(
          new THREE.CylinderGeometry(0.74, 0.74, 0.08, 32),
          new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.95 })
        );
        pit.position.set(hx, 0.01, hz);
        scene.add(pit);

        // Brushed Metallic Burrow Collar
        const collar = new THREE.Mesh(
          new THREE.TorusGeometry(0.75, 0.11, 16, 36),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.82 })
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.set(hx, 0.045, hz);
        scene.add(collar);

        // Zero-height flat surface disc (never occludes rows behind it!)
        const flatDisc = new THREE.Mesh(
          new THREE.CircleGeometry(0.92, 24),
          new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
        );
        flatDisc.rotation.x = -Math.PI / 2;
        flatDisc.position.set(hx, 0.06, hz);
        flatDisc.userData = { holeIndex: idx, hx, hz };
        scene.add(flatDisc);
        flatHoleDiscs.push(flatDisc);

        const moleGroup = new THREE.Group();
        moleGroup.position.set(hx, -0.95, hz);

        const body = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.46, 0.54, 16, 24),
          new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.38, metalness: 0.08 })
        );
        body.position.y = 0.46;
        moleGroup.add(body);

        // Rounded Ears
        const earGeo = new THREE.SphereGeometry(0.14, 14, 14);
        const earMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.4 });
        [-0.36, 0.36].forEach((ex) => {
          const ear = new THREE.Mesh(earGeo, earMat);
          ear.position.set(ex, 0.88, -0.02);
          moleGroup.add(ear);
        });

        const belly = new THREE.Mesh(
          new THREE.SphereGeometry(0.3, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xe6ccb2, roughness: 0.48 })
        );
        belly.scale.set(0.95, 1.0, 0.52);
        belly.position.set(0, 0.34, 0.28);
        moleGroup.add(belly);

        const snout = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.28 })
        );
        snout.position.set(0, 0.62, 0.42);
        moleGroup.add(snout);

        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08 });
        const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        [-0.16, 0.16].forEach((ex) => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), eyeMat);
          eye.position.set(ex, 0.77, 0.36);
          moleGroup.add(eye);
          const shine = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), shineMat);
          shine.position.set(ex + 0.025, 0.8, 0.43);
          moleGroup.add(shine);
        });

        const baseCol = helmetPalette[idx % helmetPalette.length];
        const helmetMat = new THREE.MeshStandardMaterial({
          color: baseCol,
          emissive: baseCol,
          emissiveIntensity: 0.16,
          roughness: 0.16,
          metalness: 0.42,
        });
        const helmet = new THREE.Mesh(
          new THREE.SphereGeometry(0.49, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
          helmetMat
        );
        helmet.position.y = 0.8;
        moleGroup.add(helmet);

        // Tight hit-capsule attached directly to raised mole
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

    // Brushed Steel + Vermilion Studio Hammer
    const mallet = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.08, 1.25, 16),
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.2, metalness: 0.85 })
    );
    handle.position.y = 0.62;
    mallet.add(handle);

    const malletHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.84, 24),
      new THREE.MeshStandardMaterial({
        color: 0xff4522,
        roughness: 0.2,
        metalness: 0.35,
      })
    );
    malletHead.rotation.z = Math.PI / 2;
    malletHead.position.y = 1.2;
    mallet.add(malletHead);
    mallet.visible = false;
    scene.add(mallet);

    // Expanding Dual Shockwave Ring + 3D Impact Shard Particles
    const shockRingMat = new THREE.MeshBasicMaterial({
      color: 0x16c784,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.84, 36), shockRingMat);
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.y = 0.22;
    scene.add(shockRing);

    const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
    const shards: ShardParticle[] = [];
    spawnShardsRef.current = (x: number, z: number, color: number) => {
      for (let i = 0; i < 9; i++) {
        const angle = (Math.PI * 2 * i) / 9 + Math.random() * 0.4;
        const spd = 2.6 + Math.random() * 2.4;
        const m = new THREE.Mesh(
          shardGeo,
          new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.4,
            roughness: 0.2,
            transparent: true,
            opacity: 1,
          })
        );
        m.position.set(x, 0.72, z);
        scene.add(m);
        shards.push({
          mesh: m,
          vx: Math.cos(angle) * spd,
          vy: 3.4 + Math.random() * 2.2,
          vz: Math.sin(angle) * spd,
          life: 1,
        });
      }
    };

    let envMap: THREE.Texture | null = null;
    const applyTheme = (mode: ThemeMode) => {
      const isDark = mode === 'dark';
      scene.background = new THREE.Color(isDark ? 0x0b0d10 : 0xedf1f6);
      scene.fog = new THREE.FogExp2(isDark ? 0x0b0d10 : 0xedf1f6, isDark ? 0.025 : 0.015);
      envMap?.dispose();
      envMap = buildArenaEnv(renderer, isDark);
      scene.environment = envMap;

      islandTopMat.color.setHex(isDark ? 0x0f8a5f : 0x18b377);
      islandBaseMat.color.setHex(isDark ? 0x1a1e26 : 0xffffff);
      borderTrimMat.color.setHex(isDark ? 0x475569 : 0xcbd5e1);
      hemiLight.intensity = isDark ? 1.0 : 1.55;
      dirLight.intensity = isDark ? 1.65 : 2.1;
    };
    applyTheme(themeRef.current);
    let appliedTheme = themeRef.current;

    // Pinpoint 3-Stage Hit Detection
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
      scene.updateMatrixWorld();

      // Stage 1: Raised mole capsules FIRST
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

      // Stage 2: Tight screen-space proximity assist ONLY for raised moles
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

      // Stage 3: Flat surface burrow discs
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
      const aspectFactor =
        camera.aspect < 1 ? Math.min(1.42, 1.05 / Math.max(camera.aspect, 0.55)) : 1.0;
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

      slotsRef.current.forEach((slot, idx) => {
        const m = moleMeshes[idx];
        const target = slot.state === 'up' ? 1 : 0;
        const speed = slot.state === 'up' ? 15 : 12;
        slot.popProgress += (target - slot.popProgress) * Math.min(dt * speed, 1);

        if (slot.state === 'whacked') {
          slot.whackTimer -= dt;
          m.group.scale.set(1.26, 0.45, 1.26);
          m.group.rotation.y += dt * 18;
          if (slot.whackTimer <= 0) {
            slot.state = 'down';
            m.group.rotation.y = 0;
          }
        } else {
          m.group.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(dt * 14, 1));
          m.group.rotation.y = Math.sin(now * 0.0035 + idx) * 0.14;
        }

        if (slot.isGold && slot.state !== 'down') {
          m.helmetMat.color.setHex(0xfbbf24);
          m.helmetMat.emissive.setHex(0xf59e0b);
          m.helmetMat.emissiveIntensity = 0.55;
        } else {
          const baseCol = helmetPalette[idx % helmetPalette.length];
          m.helmetMat.color.setHex(baseCol);
          m.helmetMat.emissive.setHex(baseCol);
          m.helmetMat.emissiveIntensity = 0.14;
        }

        m.group.position.y = -0.95 + slot.popProgress * 1.12;
        m.group.visible = slot.popProgress > 0.03 || slot.state === 'whacked';
      });

      if (malletAnimRef.current.active) {
        malletAnimRef.current.t += dt * 8.2;
        const p = malletAnimRef.current.t;
        mallet.visible = true;
        mallet.position.set(malletAnimRef.current.x + 0.55, 0.35, malletAnimRef.current.z + 0.35);
        mallet.rotation.z = Math.sin(Math.min(p, 1) * Math.PI) * 1.35;
        if (p >= 1) {
          malletAnimRef.current.active = false;
          mallet.visible = false;
        }
      }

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

      // Animate 3D impact shard particles
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.life -= dt * 2.2;
        if (s.life <= 0) {
          scene.remove(s.mesh);
          (s.mesh.material as THREE.Material).dispose();
          shards.splice(i, 1);
        } else {
          s.vy -= dt * 11;
          s.mesh.position.x += s.vx * dt;
          s.mesh.position.y += s.vy * dt;
          s.mesh.position.z += s.vz * dt;
          s.mesh.rotation.x += dt * 8;
          s.mesh.rotation.y += dt * 6;
          s.mesh.scale.setScalar(s.life);
          (s.mesh.material as THREE.MeshStandardMaterial).opacity = s.life;
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', handlePointerDown);
      envMap?.dispose();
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
          <h1 className="hud-title">Mole Smash</h1>
          <p className="hud-instruction">
            Clear {TARGET_MOLES} targets as quickly as you can.
          </p>
        </div>

        <div className="hud-metrics">
          <div className="hud-stat">
            <span className="hud-stat-label">Cleared</span>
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

      {/* Connected Segmented Difficulty Control */}
      <div className="segmented-wrap">
        <div className="segmented-control" role="radiogroup" aria-label="Difficulty level">
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              role="radio"
              aria-checked={difficulty === lvl}
              className={`segment-btn ${difficulty === lvl ? `is-selected-${lvl}` : ''}`}
              onClick={() => {
                soundEngine.playClick();
                setDifficulty(lvl);
                difficultyRef.current = lvl;
                if (phase === 'playing' || phase === 'countdown') {
                  startGame(lvl);
                }
              }}
            >
              {LEVEL_CONFIGS[lvl].label}
            </button>
          ))}
        </div>
      </div>

      <div className="arena-stage">
        <div ref={containerRef} className="arena-canvas" />

        {toast && <div className="float-toast">{toast}</div>}

        {phase === 'ready' && (
          <div className="arena-overlay">
            <div className="arena-modal">
              <h2>{activeCfg.label} mode</h2>
              <p>
                {activeCfg.desc} Smash {TARGET_MOLES} targets to stop the clock.
              </p>
              <button
                type="button"
                className="btn-studio btn-mole"
                style={{ width: '100%' }}
                onClick={() => startGame()}
              >
                <Play size={17} fill="currentColor" />
                Start {activeCfg.label} run
              </button>
            </div>
          </div>
        )}

        {phase === 'countdown' && (
          <div className="arena-overlay">
            <div className="big-metric" style={{ fontSize: '5.5rem' }}>
              {countdownNum}
            </div>
          </div>
        )}

        {phase === 'won' && (
          <div className="arena-overlay">
            <div className="arena-modal">
              <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 10 }}>
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    size={26}
                    fill={s <= earnedStars ? '#f59e0b' : 'transparent'}
                    color={s <= earnedStars ? '#f59e0b' : '#64748b'}
                  />
                ))}
              </div>
              <h2>10 targets cleared</h2>
              <div className="big-metric">{elapsedSec.toFixed(2)}s</div>
              <p>
                {activeCfg.label} level, {accuracy}% accuracy.
              </p>
              <div className="modal-actions">
                <div className="modal-actions-row">
                  <button
                    type="button"
                    className="btn-studio btn-mole"
                    onClick={() => startGame()}
                  >
                    <RotateCcw size={17} />
                    Play again
                  </button>
                  {difficulty !== 'hard' && (
                    <button
                      type="button"
                      className="btn-studio btn-f1"
                      onClick={() => startGame(difficulty === 'easy' ? 'medium' : 'hard')}
                    >
                      Try {difficulty === 'easy' ? 'Medium' : 'Hard'}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-studio btn-secondary"
                  style={{ width: '100%' }}
                  onClick={() => {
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

      <div className="game-footer-bar">
        <button
          type="button"
          className="btn-studio btn-secondary btn-hub-medium"
          onClick={() => {
            soundEngine.playClick();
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
