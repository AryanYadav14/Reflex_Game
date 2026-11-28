import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GameId, GAMES, ThemeMode } from '../types';

interface Hub3DSceneProps {
  theme: ThemeMode;
  onSelectGame: (game: Exclude<GameId, 'hub'>) => void;
  onFocusChange: (game: Exclude<GameId, 'hub'>) => void;
  spinTrigger: number; // positive = next, negative = prev, changes on button press
}

function createLabelTexture(
  title: string,
  subtitle: string,
  accent: string,
  theme: ThemeMode
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 196;
  const ctx = canvas.getContext('2d')!;

  const isDark = theme === 'dark';

  // Rounded glass pill card
  const r = 34;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r + 12, 12);
  ctx.lineTo(canvas.width - r - 12, 12);
  ctx.quadraticCurveTo(canvas.width - 12, 12, canvas.width - 12, r + 12);
  ctx.lineTo(canvas.width - 12, canvas.height - r - 12);
  ctx.quadraticCurveTo(canvas.width - 12, canvas.height - 12, canvas.width - r - 12, canvas.height - 12);
  ctx.lineTo(r + 12, canvas.height - 12);
  ctx.quadraticCurveTo(12, canvas.height - 12, 12, canvas.height - r - 12);
  ctx.lineTo(12, r + 12);
  ctx.quadraticCurveTo(12, 12, r + 12, 12);
  ctx.closePath();

  ctx.fillStyle = isDark ? 'rgba(14, 12, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)';
  ctx.shadowColor = isDark ? accent : 'rgba(25, 60, 140, 0.25)';
  ctx.shadowBlur = 22;
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = accent;
  ctx.stroke();
  ctx.restore();

  // Title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 48px "Fredoka", "Nunito", sans-serif';
  ctx.fillStyle = isDark ? '#ffffff' : '#14193b';
  ctx.fillText(title, canvas.width / 2, 68);

  // Subtitle
  ctx.font = '800 24px "Nunito", sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(subtitle.toUpperCase(), canvas.width / 2, 114);

  // Tap pill
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(canvas.width / 2 - 108, 134, 216, 36, 18);
  ctx.fill();

  ctx.font = '800 20px "Fredoka", sans-serif';
  ctx.fillStyle = isDark && accent === '#00f5a0' ? '#042416' : '#ffffff';
  ctx.fillText('TAP TO PLAY ▶', canvas.width / 2, 153);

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

  // Apply manual spin triggers from UI arrows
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
      46,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      120
    );
    camera.position.set(0, 3.15, 9.6);
    camera.lookAt(0, 0.45, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0x88ccff, 0x1b1140, 1.3);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.7);
    dirLight.position.set(6, 12, 8);
    scene.add(dirLight);

    const pointLightA = new THREE.PointLight(0x00f5d4, 4.5, 25);
    pointLightA.position.set(-5, 3, 5);
    scene.add(pointLightA);

    const pointLightB = new THREE.PointLight(0xff3385, 4.5, 25);
    pointLightB.position.set(5, 2.5, 5);
    scene.add(pointLightB);

    // Background 3D floating gems / clouds + starfield
    const bgGroup = new THREE.Group();
    scene.add(bgGroup);

    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 38;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 22 + 2;
      starPositions[i * 3 + 2] = -6 - Math.random() * 24;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.16,
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.85,
    });
    const stars = new THREE.Points(starGeo, starMat);
    bgGroup.add(stars);

    // Decorative floating 3D shapes in background
    const floaters: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }[] = [];
    const floaterGeos = [
      new THREE.OctahedronGeometry(0.45),
      new THREE.IcosahedronGeometry(0.42),
      new THREE.TorusGeometry(0.38, 0.14, 12, 24),
    ];
    const floaterColors = [0x00f5d4, 0xff3385, 0xffd43b, 0x38bdf8, 0xa855f7, 0x4ade80];
    for (let i = 0; i < 16; i++) {
      const geo = floaterGeos[i % floaterGeos.length];
      const mat = new THREE.MeshStandardMaterial({
        color: floaterColors[i % floaterColors.length],
        roughness: 0.22,
        metalness: 0.35,
        emissive: floaterColors[i % floaterColors.length],
        emissiveIntensity: 0.2,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const angle = (i / 16) * Math.PI * 2;
      const dist = 7.5 + (i % 3) * 2.6;
      mesh.position.set(
        Math.cos(angle) * dist,
        (Math.random() - 0.3) * 5.2,
        Math.sin(angle) * dist - 4.5
      );
      bgGroup.add(mesh);
      floaters.push({
        mesh,
        baseY: mesh.position.y,
        speed: 0.6 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Center Holographic Core + Slowly Rotating 3-Game Ring
    const carouselGroup = new THREE.Group();
    carouselGroup.position.set(0, -0.35, 0);
    scene.add(carouselGroup);

    // Glowing horizontal orbital track ring
    const ringRadius = 3.55;
    const trackRingGeo = new THREE.TorusGeometry(ringRadius, 0.08, 16, 80);
    const trackRingMat = new THREE.MeshStandardMaterial({
      color: 0x00f5d4,
      emissive: 0x00f5d4,
      emissiveIntensity: 0.6,
      roughness: 0.2,
      metalness: 0.6,
    });
    const trackRing = new THREE.Mesh(trackRingGeo, trackRingMat);
    trackRing.rotation.x = Math.PI / 2;
    trackRing.position.y = -0.32;
    carouselGroup.add(trackRing);

    const innerRingGeo = new THREE.TorusGeometry(1.3, 0.05, 14, 60);
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0xa855f7,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.5,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -0.25;
    carouselGroup.add(innerRing);

    // Central floating energy crystal
    const coreCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x00f5d4,
        emissiveIntensity: 0.45,
        roughness: 0.1,
        metalness: 0.8,
      })
    );
    coreCrystal.position.y = 0.75;
    carouselGroup.add(coreCrystal);

    // Build the 3 Interactive Game Pedestals on the Ring
    const hitTargets: THREE.Mesh[] = [];
    const pedestalGroups: THREE.Group[] = [];
    const labelSprites: { sprite: THREE.Sprite; meta: (typeof GAMES)[number] }[] = [];

    // Animated sub-parts references
    const f1Lights: THREE.MeshStandardMaterial[] = [];
    let miniMoleGroup: THREE.Group | null = null;
    let miniMallet: THREE.Group | null = null;
    const miniEqBars: THREE.Mesh[] = [];

    GAMES.forEach((meta, idx) => {
      const angle = (idx / GAMES.length) * Math.PI * 2;
      const island = new THREE.Group();
      island.position.set(Math.sin(angle) * ringRadius, 0, Math.cos(angle) * ringRadius);
      carouselGroup.add(island);
      pedestalGroups.push(island);

      const accentHex = new THREE.Color(meta.accentDark);

      // Floating glossy base pedestal
      const baseDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(1.22, 1.0, 0.34, 32),
        new THREE.MeshStandardMaterial({
          color: 0x1e1b4b,
          roughness: 0.25,
          metalness: 0.55,
        })
      );
      baseDisc.position.y = -0.25;
      island.add(baseDisc);

      // Glowing halo rim around pedestal
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(1.22, 0.065, 14, 48),
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        })
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.1;
      island.add(rim);

      // Custom 3D Miniature Diorama per Game
      if (meta.id === 'f1') {
        // Mini 3D Formula Race Car
        const car = new THREE.Group();
        car.position.set(0, 0.1, 0.15);
        car.rotation.y = 0.4;

        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.22, 1.25),
          new THREE.MeshStandardMaterial({ color: 0xff2442, roughness: 0.2, metalness: 0.45 })
        );
        body.position.y = 0.14;
        car.add(body);

        const nose = new THREE.Mesh(
          new THREE.ConeGeometry(0.24, 0.55, 6),
          new THREE.MeshStandardMaterial({ color: 0xff2442, roughness: 0.2, metalness: 0.45 })
        );
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 0.12, 0.82);
        car.add(nose);

        const cockpit = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.1, metalness: 0.8 })
        );
        cockpit.position.set(0, 0.28, -0.05);
        car.add(cockpit);

        const wing = new THREE.Mesh(
          new THREE.BoxGeometry(0.84, 0.08, 0.26),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })
        );
        wing.position.set(0, 0.36, -0.58);
        car.add(wing);

        const wheelGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.14, 16);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
        [
          [-0.34, 0.14, 0.42],
          [0.34, 0.14, 0.42],
          [-0.36, 0.14, -0.38],
          [0.36, 0.14, -0.38],
        ].forEach(([wx, wy, wz]) => {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(wx, wy, wz);
          car.add(w);
        });
        island.add(car);

        // Mini F1 5-Light Gantry Arch behind car
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.18, 0.16),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 })
        );
        bar.position.set(0, 0.96, -0.45);
        island.add(bar);

        [-0.5, -0.25, 0, 0.25, 0.5].forEach((lx) => {
          const lMat = new THREE.MeshStandardMaterial({
            color: 0x450a0a,
            emissive: 0xff1133,
            emissiveIntensity: 0.1,
          });
          f1Lights.push(lMat);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), lMat);
          bulb.position.set(lx, 0.96, -0.35);
          island.add(bulb);
        });
      } else if (meta.id === 'mole') {
        // Mini Grass Mound
        const grass = new THREE.Mesh(
          new THREE.CylinderGeometry(1.08, 1.12, 0.14, 32),
          new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 })
        );
        grass.position.y = -0.04;
        island.add(grass);

        // Burrow Ring
        const burrow = new THREE.Mesh(
          new THREE.TorusGeometry(0.45, 0.1, 12, 24),
          new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 })
        );
        burrow.rotation.x = Math.PI / 2;
        burrow.position.y = 0.05;
        island.add(burrow);

        // Cute Bobbing Mini 3D Mole
        miniMoleGroup = new THREE.Group();
        const moleBody = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.32, 0.34, 12, 16),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.4 })
        );
        moleBody.position.y = 0.35;
        miniMoleGroup.add(moleBody);

        const nose = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 14, 14),
          new THREE.MeshStandardMaterial({ color: 0xff7eb6, roughness: 0.3 })
        );
        nose.position.set(0, 0.46, 0.3);
        miniMoleGroup.add(nose);

        const eyeGeo = new THREE.SphereGeometry(0.06, 10, 10);
        const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
        [-0.12, 0.12].forEach((ex) => {
          const eye = new THREE.Mesh(eyeGeo, eyeMat);
          eye.position.set(ex, 0.56, 0.25);
          miniMoleGroup!.add(eye);
        });

        const helmet = new THREE.Mesh(
          new THREE.SphereGeometry(0.34, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({
            color: 0xffd43b,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.25,
            roughness: 0.2,
          })
        );
        helmet.position.y = 0.55;
        miniMoleGroup.add(helmet);
        island.add(miniMoleGroup);

        // Hovering Mini Toy Mallet
        miniMallet = new THREE.Group();
        miniMallet.position.set(0.68, 0.82, 0.2);
        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.06, 0.65, 12),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 })
        );
        handle.rotation.z = -0.6;
        miniMallet.add(handle);
        const head = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.18, 0.44, 16),
          new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.2 })
        );
        head.position.set(-0.22, 0.25, 0);
        head.rotation.z = Math.PI / 2 - 0.6;
        miniMallet.add(head);
        island.add(miniMallet);
      } else {
        // Mini 3D Dance Tiles & Equalizer Stage
        const laneColors = [0x22d3ee, 0xf472b6, 0xfacc15, 0x4ade80];
        laneColors.forEach((col, i) => {
          const x = -0.54 + i * 0.36;
          const tile = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.14, 0.72),
            new THREE.MeshStandardMaterial({
              color: col,
              emissive: col,
              emissiveIntensity: 0.55,
              roughness: 0.2,
            })
          );
          tile.position.set(x, 0.08 + (i % 2) * 0.1, (i - 1.5) * 0.16);
          island.add(tile);

          // Bouncing Equalizer Bar
          const eq = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.75, 0.22),
            new THREE.MeshStandardMaterial({
              color: col,
              emissive: col,
              emissiveIntensity: 0.65,
              roughness: 0.2,
            })
          );
          eq.position.set(x, 0.55, -0.52);
          island.add(eq);
          miniEqBars.push(eq);
        });
      }

      // Floating 3D Nameplate Sprite above pedestal
      const labelMat = new THREE.SpriteMaterial({
        map: createLabelTexture(
          meta.title,
          meta.subtitle,
          themeRef.current === 'dark' ? meta.accentDark : meta.accentLight,
          themeRef.current
        ),
        transparent: true,
        depthTest: false,
      });
      const labelSprite = new THREE.Sprite(labelMat);
      labelSprite.position.set(0, 1.72, 0);
      labelSprite.scale.set(2.85, 1.08, 1);
      island.add(labelSprite);
      labelSprites.push({ sprite: labelSprite, meta });

      // Generous invisible 3D hitbox for effortless mobile & PC tapping
      const hitbox = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.45, 2.7, 16),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.y = 0.85;
      hitbox.userData = { gameId: meta.id };
      island.add(hitbox);
      hitTargets.push(hitbox);
    });

    // Apply theme colors smoothly
    const applyTheme = (mode: ThemeMode) => {
      const isDark = mode === 'dark';
      scene.background = new THREE.Color(isDark ? 0x090720 : 0xd6eeff);
      scene.fog = new THREE.FogExp2(isDark ? 0x090720 : 0xd6eeff, isDark ? 0.038 : 0.028);

      hemiLight.color.setHex(isDark ? 0x7dd3fc : 0xffffff);
      hemiLight.groundColor.setHex(isDark ? 0x221048 : 0xbae6fd);
      hemiLight.intensity = isDark ? 1.15 : 1.55;

      dirLight.intensity = isDark ? 1.3 : 1.9;
      pointLightA.intensity = isDark ? 5.2 : 1.6;
      pointLightB.intensity = isDark ? 5.2 : 1.6;

      starMat.color.setHex(isDark ? 0xb5f5ff : 0xffffff);
      starMat.opacity = isDark ? 0.88 : 0.75;
      starMat.size = isDark ? 0.16 : 0.24;

      trackRingMat.color.setHex(isDark ? 0x00f5d4 : 0x0099ff);
      trackRingMat.emissive.setHex(isDark ? 0x00f5d4 : 0x38bdf8);
      trackRingMat.emissiveIntensity = isDark ? 0.7 : 0.35;

      labelSprites.forEach(({ sprite, meta }) => {
        const oldMap = sprite.material.map;
        sprite.material.map = createLabelTexture(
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

    // Raycaster + Pointer Drag / Tap Handling (Scroll-safe on mobile!)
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
        const deltaAngle = dx * 0.0075;
        currentAngle += deltaAngle;
        dragAngleVelocity = deltaAngle * 0.65;
        startX = e.clientX;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (!dragMoved) {
        // Check tap hit on any 3D game island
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

    // Resize Observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      // Pull camera slightly further back on narrow portrait mobile screens so the full 3D circle shines
      camera.position.z = w < 560 ? 11.4 : 9.4;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Animation Loop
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

      // Smoothly ease manual arrow spins
      const spinDiff = targetOffsetRef.current - manualSpinCurrent;
      manualSpinCurrent += spinDiff * Math.min(dt * 6, 1);

      // Slow effortless circular rotation (pauses gently when hovering so kids click easily!)
      const autoSpeed = isDragging ? 0 : isHovering ? 0.04 : 0.22;
      currentAngle += autoSpeed * dt + dragAngleVelocity;
      dragAngleVelocity *= 0.92;

      carouselGroup.rotation.y = currentAngle + manualSpinCurrent;

      // Animate core crystal & background shapes
      coreCrystal.rotation.y = elapsed * 0.9;
      coreCrystal.rotation.x = Math.sin(elapsed * 0.7) * 0.25;
      coreCrystal.position.y = 0.78 + Math.sin(elapsed * 1.8) * 0.16;

      stars.rotation.y = elapsed * 0.03;
      floaters.forEach((f) => {
        f.mesh.position.y = f.baseY + Math.sin(elapsed * f.speed + f.phase) * 0.45;
        f.mesh.rotation.x += dt * 0.35;
        f.mesh.rotation.y += dt * 0.45;
      });

      // Animate mini F1 gantry lights cycling 1..5
      const activeCount = Math.floor((elapsed * 1.4) % 7);
      f1Lights.forEach((mat, i) => {
        const lit = activeCount >= 1 && activeCount <= 5 && i < activeCount;
        mat.emissiveIntensity = lit ? 2.4 : 0.08;
        mat.color.setHex(lit ? 0xff2244 : 0x3b0a14);
      });

      // Animate mini mole bobbing & mallet swinging
      if (miniMoleGroup) {
        miniMoleGroup.position.y = Math.max(0, Math.sin(elapsed * 2.8)) * 0.24 - 0.06;
      }
      if (miniMallet) {
        miniMallet.rotation.z = Math.sin(elapsed * 2.8 - 0.6) * 0.45;
      }

      // Animate mini Beat Dash equalizer bars
      miniEqBars.forEach((bar, i) => {
        const s = 0.45 + Math.abs(Math.sin(elapsed * 4.2 + i * 0.95)) * 1.1;
        bar.scale.y = s;
        bar.position.y = 0.16 + s * 0.36;
      });

      // Bob each island & determine which game is closest to the camera (front of circle)
      let bestZ = -Infinity;
      let frontGame: Exclude<GameId, 'hub'> = 'f1';
      const worldPos = new THREE.Vector3();

      pedestalGroups.forEach((pg, i) => {
        const gameId = GAMES[i].id;
        const hoverScale = hoveredGame === gameId ? 1.11 : 1.0;
        pg.scale.lerp(new THREE.Vector3(hoverScale, hoverScale, hoverScale), dt * 8);
        pg.position.y = Math.sin(elapsed * 1.9 + i * 2.1) * 0.16;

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
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  return <div ref={containerRef} className="hero-canvas-wrap" aria-label="3D Rotating Game Ring" />;
};
