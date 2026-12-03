import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GameId, GAMES, ThemeMode } from '../types';

interface Hub3DSceneProps {
  theme: ThemeMode;
  onSelectGame: (game: Exclude<GameId, 'hub'>) => void;
  onFocusChange: (game: Exclude<GameId, 'hub'>) => void;
  spinTrigger: number;
}

// Build a procedural studio softbox environment so metallic & ceramic surfaces gleam realistically
function buildStudioEnvMap(renderer: THREE.WebGLRenderer, isDark: boolean): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isDark ? 0x101319 : 0xeff2f6);

  const panelGeo = new THREE.PlaneGeometry(16, 10);
  const topPanel = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: isDark ? 0xffffff : 0xffffff, side: THREE.DoubleSide })
  );
  topPanel.position.set(0, 10, 0);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  const warmPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({ color: isDark ? 0xff7755 : 0xffe4d6, side: THREE.DoubleSide })
  );
  warmPanel.position.set(10, 4, 6);
  warmPanel.lookAt(0, 0, 0);
  envScene.add(warmPanel);

  const coolPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({ color: isDark ? 0x7ab8ff : 0xdbeafe, side: THREE.DoubleSide })
  );
  coolPanel.position.set(-10, 4, -4);
  coolPanel.lookAt(0, 0, 0);
  envScene.add(coolPanel);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function createStudioLabelTexture(
  title: string,
  subtitle: string,
  accent: string,
  theme: ThemeMode
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 172;
  const ctx = canvas.getContext('2d')!;
  const isDark = theme === 'dark';

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Clean machined glass capsule
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(16, 16, canvas.width - 32, canvas.height - 32, 34);
  ctx.fillStyle = isDark ? 'rgba(18, 21, 28, 0.88)' : 'rgba(255, 255, 255, 0.94)';
  ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(17, 19, 24, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fill();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(17, 19, 24, 0.14)';
  ctx.stroke();
  ctx.restore();

  // Left accent bar inside capsule
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(42, 46, 8, 80, 4);
  ctx.fill();

  // Crisp studio title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px "Space Grotesk", system-ui, sans-serif';
  ctx.fillStyle = isDark ? '#f4f5f7' : '#111318';
  ctx.fillText(title, 70, 68);

  // Subtitle
  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = isDark ? '#9ea6b5' : '#4e5563';
  ctx.fillText(subtitle, 70, 112);

  // Subtle arrow cue on right
  ctx.font = '700 32px "Space Grotesk", system-ui, sans-serif';
  ctx.fillStyle = accent;
  ctx.textAlign = 'right';
  ctx.fillText('→', canvas.width - 48, 86);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export const Hub3DScene: React.FC<Hub3DSceneProps> = ({
  theme,
  onSelectGame,
  onFocusChange,
  spinTrigger,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  const onSelectRef = useRef(onSelectGame);
  const onFocusRef = useRef(onFocusChange);
  const targetOffsetRef = useRef(0);
  const lastSpinTriggerRef = useRef(spinTrigger);

  themeRef.current = theme;
  onSelectRef.current = onSelectGame;
  onFocusRef.current = onFocusChange;

  useEffect(() => {
    if (spinTrigger !== lastSpinTriggerRef.current) {
      const dir = spinTrigger > lastSpinTriggerRef.current ? 1 : -1;
      targetOffsetRef.current += dir * ((Math.PI * 2) / 3);
      lastSpinTriggerRef.current = spinTrigger;
    }
  }, [spinTrigger]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      120
    );
    camera.position.set(0, 3.2, 10.6);
    camera.lookAt(0, 0.35, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x1e2430, 1.0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(6, 12, 9);
    scene.add(keyLight);

    const rimLightA = new THREE.DirectionalLight(0xff6b4a, 0.85);
    rimLightA.position.set(-8, 5, -6);
    scene.add(rimLightA);

    const rimLightB = new THREE.DirectionalLight(0x60a5fa, 0.75);
    rimLightB.position.set(8, 3, -5);
    scene.add(rimLightB);

    // Subtle Studio Floor & Concentric Calibration Rings
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0e1116,
      roughness: 0.78,
      metalness: 0.18,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(28, 72), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.28;
    scene.add(floor);

    const floorRingMats: THREE.MeshBasicMaterial[] = [];
    [2.1, 3.85, 5.8, 8.2].forEach((radius, idx) => {
      const m = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: idx === 1 ? 0.18 : 0.08,
      });
      floorRingMats.push(m);
      const r = new THREE.Mesh(new THREE.RingGeometry(radius - 0.015, radius + 0.015, 96), m);
      r.rotation.x = -Math.PI / 2;
      r.position.y = -1.26;
      scene.add(r);
    });

    // Subtle ambient atmospheric dust motes
    const moteCount = 160;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 4.5 + Math.random() * 14;
      motePos[i * 3] = Math.cos(a) * d;
      motePos[i * 3 + 1] = -0.6 + Math.random() * 7.5;
      motePos[i * 3 + 2] = Math.sin(a) * d - 2;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      size: 0.075,
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.48,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // Center Slowly Rotating 3-Game Orbital Assembly
    const carouselGroup = new THREE.Group();
    carouselGroup.position.set(0, -0.35, 0);
    scene.add(carouselGroup);

    const ringRadius = 3.85;
    const orbitalTrackMat = new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      roughness: 0.28,
      metalness: 0.85,
    });
    const orbitalTrack = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, 0.045, 20, 120),
      orbitalTrackMat
    );
    orbitalTrack.rotation.x = Math.PI / 2;
    orbitalTrack.position.y = -0.34;
    carouselGroup.add(orbitalTrack);

    // Precision Counter-Rotating Gyroscope Astrolabe in the Center
    const gyroGroup = new THREE.Group();
    gyroGroup.position.set(0, 0.65, 0);
    carouselGroup.add(gyroGroup);

    const gyroMetalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.18,
      metalness: 0.92,
    });
    const gyroRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.032, 16, 72), gyroMetalMat);
    const gyroRingMid = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.028, 16, 64), gyroMetalMat);
    gyroRingMid.rotation.x = Math.PI / 3;
    const gyroCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 32, 32),
      new THREE.MeshStandardMaterial({
        color: 0xff4522,
        emissive: 0xff4522,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.35,
      })
    );
    gyroGroup.add(gyroRingOuter, gyroRingMid, gyroCore);

    // Build 3 Sculpted Studio Game Islands on the Slowly Rotating Ring
    const hitTargets: THREE.Mesh[] = [];
    const pedestalGroups: THREE.Group[] = [];
    const baseDiscMats: THREE.MeshStandardMaterial[] = [];
    const labelSprites: { sprite: THREE.Sprite; meta: (typeof GAMES)[number] }[] = [];

    const f1Lights: THREE.MeshStandardMaterial[] = [];
    let miniMoleGroup: THREE.Group | null = null;
    let miniMallet: THREE.Group | null = null;
    const miniBeatTiles: { mesh: THREE.Mesh; baseZ: number }[] = [];
    const miniEqBars: THREE.Mesh[] = [];

    GAMES.forEach((meta, idx) => {
      const angle = (idx / GAMES.length) * Math.PI * 2;
      const island = new THREE.Group();
      island.position.set(Math.sin(angle) * ringRadius, 0, Math.cos(angle) * ringRadius);
      carouselGroup.add(island);
      pedestalGroups.push(island);

      const accentColor = new THREE.Color(meta.accentDark);

      // Sleek chamfered machined pedestal
      const discMat = new THREE.MeshStandardMaterial({
        color: 0x1a1e26,
        roughness: 0.25,
        metalness: 0.65,
      });
      baseDiscMats.push(discMat);

      const baseLower = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.18, 0.24, 48), discMat);
      baseLower.position.y = -0.26;
      island.add(baseLower);

      const baseCap = new THREE.Mesh(
        new THREE.CylinderGeometry(1.24, 1.32, 0.08, 48),
        new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.2, metalness: 0.78 })
      );
      baseCap.position.y = -0.1;
      island.add(baseCap);

      // Precision recessed accent ring
      const accentRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.28, 0.028, 16, 64),
        new THREE.MeshStandardMaterial({
          color: accentColor,
          emissive: accentColor,
          emissiveIntensity: 0.7,
          roughness: 0.2,
          metalness: 0.4,
        })
      );
      accentRing.rotation.x = Math.PI / 2;
      accentRing.position.y = -0.13;
      island.add(accentRing);

      // Soft contact shadow disc on studio floor beneath island
      const shadowDisc = new THREE.Mesh(
        new THREE.CircleGeometry(1.42, 32),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 })
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = -0.9;
      island.add(shadowDisc);

      if (meta.id === 'f1') {
        // Sculpted Aero Formula Car Miniature
        const car = new THREE.Group();
        car.position.set(0, -0.02, 0.14);
        car.rotation.y = 0.42;

        const bodyMat = new THREE.MeshStandardMaterial({
          color: 0xff3b22,
          roughness: 0.16,
          metalness: 0.45,
        });
        const carbonMat = new THREE.MeshStandardMaterial({
          color: 0x181c24,
          roughness: 0.35,
          metalness: 0.7,
        });
        const chromeMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.15,
          metalness: 0.85,
        });

        const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 1.24), bodyMat);
        chassis.position.y = 0.16;
        car.add(chassis);

        // Sculpted sidepods
        [-0.27, 0.27].forEach((sx) => {
          const pod = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.62), bodyMat);
          pod.position.set(sx, 0.14, -0.05);
          car.add(pod);
        });

        // Tapered nose cone
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 8), bodyMat);
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 0.14, 0.82);
        car.add(nose);

        // Front & Rear Aero Wings
        const fWing = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.22), carbonMat);
        fWing.position.set(0, 0.09, 0.92);
        car.add(fWing);

        const rWing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.22), chromeMat);
        rWing.position.set(0, 0.38, -0.56);
        car.add(rWing);

        // Halo cockpit bar
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 10, 24, Math.PI), carbonMat);
        halo.position.set(0, 0.26, 0.08);
        car.add(halo);

        const wheelGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.15, 24);
        const rimGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.16, 16);
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.82 });
        [
          [-0.38, 0.145, 0.44],
          [0.38, 0.145, 0.44],
          [-0.4, 0.155, -0.38],
          [0.4, 0.155, -0.38],
        ].forEach(([wx, wy, wz]) => {
          const w = new THREE.Mesh(wheelGeo, tireMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, wy, wz);
          car.add(w);
          const rim = new THREE.Mesh(rimGeo, chromeMat);
          rim.rotation.z = Math.PI / 2;
          rim.position.set(wx, wy, wz);
          car.add(rim);
        });
        island.add(car);

        // Sleek Carbon 5-Light Start Gantry behind the car
        [-0.78, 0.78].forEach((px) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.05, 14), carbonMat);
          post.position.set(px, 0.46, -0.52);
          island.add(post);
        });
        const gantryBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.2, 0.14), carbonMat);
        gantryBar.position.set(0, 0.96, -0.52);
        island.add(gantryBar);

        [-0.54, -0.27, 0, 0.27, 0.54].forEach((lx) => {
          const lMat = new THREE.MeshStandardMaterial({
            color: 0x3b0a0a,
            emissive: 0xff2a1a,
            emissiveIntensity: 0.06,
            roughness: 0.15,
          });
          f1Lights.push(lMat);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), lMat);
          bulb.position.set(lx, 0.96, -0.43);
          island.add(bulb);
        });
      } else if (meta.id === 'mole') {
        // Sculpted Architectural Arena Deck + Machined Collar
        const turf = new THREE.Mesh(
          new THREE.CylinderGeometry(1.12, 1.16, 0.12, 48),
          new THREE.MeshStandardMaterial({ color: 0x10a36b, roughness: 0.42, metalness: 0.12 })
        );
        turf.position.y = -0.02;
        island.add(turf);

        const collar = new THREE.Mesh(
          new THREE.TorusGeometry(0.44, 0.07, 16, 36),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.8 })
        );
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 0.06;
        island.add(collar);

        // Sleek Stylized Critter Target
        miniMoleGroup = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.3, 0.34, 16, 24),
          new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.38, metalness: 0.1 })
        );
        body.position.y = 0.34;
        miniMoleGroup.add(body);

        const visorHelmet = new THREE.Mesh(
          new THREE.SphereGeometry(0.33, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({
            color: 0x16c784,
            roughness: 0.16,
            metalness: 0.45,
          })
        );
        visorHelmet.position.y = 0.52;
        miniMoleGroup.add(visorHelmet);

        const snout = new THREE.Mesh(
          new THREE.SphereGeometry(0.095, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.3 })
        );
        snout.position.set(0, 0.44, 0.28);
        miniMoleGroup.add(snout);

        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08 });
        [-0.11, 0.11].forEach((ex) => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 12), eyeMat);
          eye.position.set(ex, 0.53, 0.25);
          miniMoleGroup!.add(eye);
        });
        island.add(miniMoleGroup);

        // Brushed Studio Mallet
        miniMallet = new THREE.Group();
        miniMallet.position.set(0.68, 0.78, 0.15);
        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.05, 0.68, 16),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 })
        );
        handle.rotation.z = -0.58;
        miniMallet.add(handle);
        const head = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.44, 24),
          new THREE.MeshStandardMaterial({ color: 0xff4522, roughness: 0.22, metalness: 0.35 })
        );
        head.position.set(-0.22, 0.26, 0);
        head.rotation.z = Math.PI / 2 - 0.58;
        miniMallet.add(head);
        island.add(miniMallet);
      } else {
        // Miniature Angled Glass Rhythm Highway with Live Sliding Tiles!
        const stage = new THREE.Group();
        stage.rotation.x = 0.22;
        stage.position.set(0, 0.2, 0.05);
        island.add(stage);

        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.08, 1.48),
          new THREE.MeshStandardMaterial({ color: 0x161a24, roughness: 0.2, metalness: 0.65 })
        );
        stage.add(deck);

        const laneCols = [0x06b6d4, 0xf43f5e, 0xfbbf24, 0x10b981];
        laneCols.forEach((col, i) => {
          const x = -0.51 + i * 0.34;
          const tile = new THREE.Mesh(
            new THREE.BoxGeometry(0.26, 0.09, 0.38),
            new THREE.MeshStandardMaterial({
              color: col,
              emissive: col,
              emissiveIntensity: 0.55,
              roughness: 0.16,
              metalness: 0.25,
            })
          );
          const baseZ = -0.5 + ((i * 0.42) % 1.0);
          tile.position.set(x, 0.09, baseZ);
          stage.add(tile);
          miniBeatTiles.push({ mesh: tile, baseZ });

          // Reactive vertical studio light bar behind track
          const eq = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.72, 0.16),
            new THREE.MeshStandardMaterial({
              color: col,
              emissive: col,
              emissiveIntensity: 0.5,
              roughness: 0.18,
              metalness: 0.35,
            })
          );
          eq.position.set(x, 0.42, -0.68);
          stage.add(eq);
          miniEqBars.push(eq);
        });
      }

      // Crisp Editorial 3D Floating Nameplate Sprite
      const labelMat = new THREE.SpriteMaterial({
        map: createStudioLabelTexture(
          meta.title,
          meta.subtitle,
          themeRef.current === 'dark' ? meta.accentDark : meta.accentLight,
          themeRef.current
        ),
        transparent: true,
        depthTest: false,
      });
      const labelSprite = new THREE.Sprite(labelMat);
      labelSprite.position.set(0, 1.66, 0);
      labelSprite.scale.set(2.9, 0.9, 1);
      island.add(labelSprite);
      labelSprites.push({ sprite: labelSprite, meta });

      // Generous invisible 3D tap hitbox
      const hitbox = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.45, 2.75, 16),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.y = 0.85;
      hitbox.userData = { gameId: meta.id };
      island.add(hitbox);
      hitTargets.push(hitbox);
    });

    // Apply Studio Dark / Light Theme + Environment Reflections
    let currentEnvMap: THREE.Texture | null = null;
    const applyTheme = (mode: ThemeMode) => {
      const isDark = mode === 'dark';
      scene.background = new THREE.Color(isDark ? 0x0b0d10 : 0xf2f4f7);
      scene.fog = new THREE.FogExp2(isDark ? 0x0b0d10 : 0xf2f4f7, isDark ? 0.032 : 0.022);

      currentEnvMap?.dispose();
      currentEnvMap = buildStudioEnvMap(renderer, isDark);
      scene.environment = currentEnvMap;

      floorMat.color.setHex(isDark ? 0x0f1218 : 0xe9edf2);
      floorRingMats.forEach((m, i) => {
        m.color.setHex(isDark ? 0xffffff : 0x111318);
        m.opacity = i === 1 ? (isDark ? 0.16 : 0.14) : isDark ? 0.06 : 0.06;
      });
      baseDiscMats.forEach((m) => m.color.setHex(isDark ? 0x1a1e26 : 0xffffff));
      orbitalTrackMat.color.setHex(isDark ? 0x475569 : 0x94a3b8);

      hemiLight.color.setHex(isDark ? 0xe2e8f0 : 0xffffff);
      hemiLight.groundColor.setHex(isDark ? 0x151821 : 0xdbe2ec);
      hemiLight.intensity = isDark ? 0.95 : 1.35;
      keyLight.intensity = isDark ? 1.85 : 2.15;

      moteMat.color.setHex(isDark ? 0xe2e8f0 : 0x64748b);
      moteMat.opacity = isDark ? 0.42 : 0.25;

      labelSprites.forEach(({ sprite, meta }) => {
        const oldMap = sprite.material.map;
        sprite.material.map = createStudioLabelTexture(
          meta.title,
          meta.subtitle,
          isDark ? meta.accentDark : meta.accentLight,
          mode
        );
        sprite.material.needsUpdate = true;
        oldMap?.dispose();
      });
    };

    applyTheme(themeRef.current);
    let appliedTheme = themeRef.current;

    // Raycaster + Smooth Drag-Spin & Subtle Parallax (Scroll-safe on mobile!)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let isHovering = false;
    let hoveredGame: string | null = null;
    let isDragging = false;
    let dragMoved = false;
    let startX = 0;
    let startY = 0;
    let dragAngleVelocity = 0;
    let currentAngle = 0;
    let manualSpinCurrent = 0;
    let parallaxX = 0;
    let parallaxY = 0;
    let lastFocused: Exclude<GameId, 'hub'> = 'f1';

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragMoved = false;
      startX = e.clientX;
      startY = e.clientY;
      dragAngleVelocity = 0;
    };

    const handlePointerMove = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      parallaxX = pointerNdc.x * 0.45;
      parallaxY = pointerNdc.y * 0.22;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        isHovering = true;
        hoveredGame = hits[0].object.userData.gameId as string;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        isHovering = false;
        hoveredGame = null;
        renderer.domElement.style.cursor = isDragging ? 'grabbing' : 'grab';
      }

      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        dragMoved = true;
        const deltaAngle = dx * 0.0072;
        currentAngle += deltaAngle;
        dragAngleVelocity = deltaAngle * 0.62;
        startX = e.clientX;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (!dragMoved) {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(hitTargets, false);
        if (hits.length > 0) {
          const gameId = hits[0].object.userData.gameId as Exclude<GameId, 'hub'>;
          onSelectRef.current(gameId);
        }
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', handlePointerDown);
    dom.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    let baseCamZ = 10.6;
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      baseCamZ = w < 560 ? 12.6 : w < 900 ? 11.2 : 10.4;
      camera.position.z = baseCamZ;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    const worldPos = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (appliedTheme !== themeRef.current) {
        appliedTheme = themeRef.current;
        applyTheme(appliedTheme);
      }

      // Subtle damped studio camera parallax
      camera.position.x += (parallaxX - camera.position.x) * Math.min(dt * 3.5, 1);
      camera.position.y += (3.15 + parallaxY - camera.position.y) * Math.min(dt * 3.5, 1);
      camera.lookAt(0, 0.32, 0);

      // Smooth manual arrow spin + slow effortless orbital rotation
      const spinDiff = targetOffsetRef.current - manualSpinCurrent;
      manualSpinCurrent += spinDiff * Math.min(dt * 5.8, 1);

      const autoSpeed = isDragging ? 0 : isHovering ? 0.035 : 0.19;
      currentAngle += autoSpeed * dt + dragAngleVelocity;
      dragAngleVelocity *= 0.92;

      carouselGroup.rotation.y = currentAngle + manualSpinCurrent;

      // Precision gyroscope counter-rotation
      gyroRingOuter.rotation.y = elapsed * 0.55;
      gyroRingOuter.rotation.x = Math.sin(elapsed * 0.45) * 0.35;
      gyroRingMid.rotation.z = -elapsed * 0.8;
      gyroRingMid.rotation.y = elapsed * 0.4;
      const pulse = 1 + Math.sin(elapsed * 2.4) * 0.06;
      gyroCore.scale.set(pulse, pulse, pulse);

      motes.rotation.y = elapsed * 0.025;

      // Mini F1 5-light sequence
      const activeCount = Math.floor((elapsed * 1.35) % 7);
      f1Lights.forEach((mat, i) => {
        const lit = activeCount >= 1 && activeCount <= 5 && i < activeCount;
        mat.emissiveIntensity = lit ? 2.8 : 0.05;
        mat.color.setHex(lit ? 0xff3b22 : 0x2c0a0a);
      });

      // Mini Mole spring rise & mallet arc
      if (miniMoleGroup) {
        const wave = Math.max(0, Math.sin(elapsed * 2.4));
        miniMoleGroup.position.y = Math.pow(wave, 0.7) * 0.24 - 0.05;
      }
      if (miniMallet) {
        miniMallet.rotation.z = Math.sin(elapsed * 2.4 - 0.55) * 0.42;
      }

      // Mini Beat Dash continuously sliding tiles & reactive bars
      miniBeatTiles.forEach((t, i) => {
        const z = ((t.baseZ + elapsed * 0.65 + 0.65) % 1.22) - 0.55;
        t.mesh.position.z = z;
        const bar = miniEqBars[i];
        if (bar) {
          const s = 0.42 + Math.abs(Math.sin(elapsed * 3.8 + i * 0.9)) * 0.95;
          bar.scale.y = s;
          bar.position.y = 0.08 + s * 0.34;
        }
      });

      // Subtle hover lift & detect front-most orbiting world
      let bestZ = -Infinity;
      let frontGame: Exclude<GameId, 'hub'> = 'f1';

      pedestalGroups.forEach((pg, i) => {
        const gameId = GAMES[i].id;
        const hoverScale = hoveredGame === gameId ? 1.08 : 1.0;
        pg.scale.lerp(new THREE.Vector3(hoverScale, hoverScale, hoverScale), dt * 7);
        pg.position.y = Math.sin(elapsed * 1.4 + i * 2.1) * 0.09;

        pg.getWorldPosition(worldPos);
        if (worldPos.z > bestZ) {
          bestZ = worldPos.z;
          frontGame = gameId;
        }
      });

      if (frontGame !== lastFocused) {
        lastFocused = frontGame;
        onFocusRef.current(frontGame);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', handlePointerDown);
      dom.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      currentEnvMap?.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  return <div ref={containerRef} className="hero-canvas-wrap" aria-label="3D Rotating Game Ring" />;
};
