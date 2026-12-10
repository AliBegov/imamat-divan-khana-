import * as THREE from 'three';

/**
 * Pooled Three.js Combat VFX Engine for Caucasus War 1845 3D arenas:
 *   - Volumetric tapered GLSL tracers with automatic impact ricochet / dust burst
 *   - 3D crossed-star muzzle blasts, directional black-powder smoke jets, spark cones & dynamic PointLight flash
 *   - Turbulent GLSL battle explosions, expanding ground shockwave rings, flying debris & camera shake impulse
 *   - Steel shashka / kindjal / bayonet slash arcs & melee clash spark bursts
 *
 * Zero per-frame allocations inside `update()` and full `clippingPlanes` compatibility for cutaway scenes.
 */
export function createCombatVFXSystem({
  parentGroup,
  smokeSys = null,
  clippingPlanes = null,
  maxTracers = 64,
  maxSlashes = 28,
  maxBlasts = 16,
  maxMuzzles = 28,
  maxSparks = 220,
  enableFlashLight = true
} = {}) {
  const hasClip = Array.isArray(clippingPlanes) && clippingPlanes.length > 0;
  const clipList = hasClip ? clippingPlanes : [];

  // Shared disposable assets
  const disposables = [];
  const tmpVec = new THREE.Vector3();
  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();
  const dummyObj = new THREE.Object3D();
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  // --------------------------------------------------------------------------
  // 1. VOLUMETRIC TAPERED GLSL TRACERS
  // --------------------------------------------------------------------------
  // Cone oriented with tip at +Z (front) and glowing fading tail at -Z (rear)
  const tracerGeo = new THREE.ConeGeometry(0.5, 1.0, 7, 1, true);
  tracerGeo.rotateX(Math.PI / 2);
  disposables.push(tracerGeo);

  const createTracerMaterial = () => {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      clipping: hasClip,
      clippingPlanes: clipList,
      uniforms: {
        uCoreColor: { value: new THREE.Color('#fffbeb') },
        uGlowColor: { value: new THREE.Color('#fde047') },
        uOpacity: { value: 1.0 }
      },
      vertexShader: `
        #include <common>
        #include <clipping_planes_pars_vertex>
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <clipping_planes_vertex>
        }
      `,
      fragmentShader: `
        #include <common>
        #include <clipping_planes_pars_fragment>
        uniform vec3 uCoreColor;
        uniform vec3 uGlowColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          #include <clipping_planes_fragment>
          // uv.y = 1.0 at cone tip (+Z forward), uv.y = 0.0 at base tail
          float axial = smoothstep(0.0, 0.88, vUv.y);
          float hotTip = smoothstep(0.55, 0.98, vUv.y);
          float radialEdge = sin(vUv.x * 3.14159265);
          float alpha = clamp(axial * (0.55 + 0.45 * radialEdge), 0.0, 1.0) * uOpacity;
          if (alpha < 0.02) discard;
          vec3 col = mix(uGlowColor, uCoreColor, hotTip);
          gl_FragColor = vec4(col * (0.95 + 0.65 * hotTip), alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    disposables.push(m);
    return m;
  };

  const tracerPool = [];
  for (let i = 0; i < maxTracers; i++) {
    const mat = createTracerMaterial();
    const mesh = new THREE.Mesh(tracerGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 6;
    mesh.userData.excludeFromGtao = true;
    parentGroup.add(mesh);
    tracerPool.push({
      mesh,
      mat,
      active: false,
      sx: 0,
      sy: 0,
      sz: 0,
      tx: 0,
      ty: 0,
      tz: 0,
      progress: 0,
      rate: 3.0,
      onImpact: null
    });
  }
  let tracerCursor = 0;

  // --------------------------------------------------------------------------
  // 2. CROSSED 3D STAR MUZZLE FLASHES + SHARED SPARK INSTANCED POOL + FLASH LIGHT
  // --------------------------------------------------------------------------
  const buildCrossedStarGeo = () => {
    const p1 = new THREE.PlaneGeometry(1, 1);
    const p2 = new THREE.PlaneGeometry(1, 1);
    p2.rotateY(Math.PI / 2);
    const p3 = new THREE.PlaneGeometry(1, 1);
    p3.rotateX(Math.PI / 2);
    const geos = [p1, p2, p3];
    const totalVerts = geos.reduce((acc, g) => acc + g.attributes.position.count, 0);
    const posArr = new Float32Array(totalVerts * 3);
    const uvArr = new Float32Array(totalVerts * 2);
    const idxArr = [];
    let vOff = 0;
    for (const g of geos) {
      const p = g.attributes.position.array;
      const u = g.attributes.uv.array;
      posArr.set(p, vOff * 3);
      uvArr.set(u, vOff * 2);
      const gi = g.index.array;
      for (let k = 0; k < gi.length; k++) idxArr.push(gi[k] + vOff);
      vOff += g.attributes.position.count;
      g.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    merged.setIndex(idxArr);
    return merged;
  };

  const muzzleStarGeo = buildCrossedStarGeo();
  disposables.push(muzzleStarGeo);

  const createMuzzleStarMaterial = () => {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      clipping: hasClip,
      clippingPlanes: clipList,
      uniforms: {
        uCoreColor: { value: new THREE.Color('#fffbeb') },
        uFlameColor: { value: new THREE.Color('#ff8a1e') },
        uOpacity: { value: 1.0 }
      },
      vertexShader: `
        #include <common>
        #include <clipping_planes_pars_vertex>
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <clipping_planes_vertex>
        }
      `,
      fragmentShader: `
        #include <common>
        #include <clipping_planes_pars_fragment>
        uniform vec3 uCoreColor;
        uniform vec3 uFlameColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          #include <clipping_planes_fragment>
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float rays = pow(abs(cos(ang * 3.0)), 3.2) * 0.65 + pow(abs(sin(ang * 5.0 + 0.5)), 4.0) * 0.35;
          float mask = smoothstep(0.96, 0.08, r / (0.46 + rays * 0.58));
          float core = exp(-r * r * 12.0);
          float alpha = clamp(mask * 0.72 + core * 1.12, 0.0, 1.0) * uOpacity;
          if (alpha < 0.02) discard;
          vec3 col = mix(uFlameColor, uCoreColor, smoothstep(0.24, 0.86, core + mask * 0.22));
          gl_FragColor = vec4(col * alpha, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    disposables.push(m);
    return m;
  };

  const muzzlePool = [];
  for (let i = 0; i < maxMuzzles; i++) {
    const mat = createMuzzleStarMaterial();
    const mesh = new THREE.Mesh(muzzleStarGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 6;
    mesh.userData.excludeFromGtao = true;
    parentGroup.add(mesh);
    muzzlePool.push({ mesh, mat, active: false, age: 0, life: 0.18, maxScale: 0.8 });
  }
  let muzzleCursor = 0;

  // Sparks InstancedMesh
  const sparkGeo = new THREE.OctahedronGeometry(0.032, 0);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    clippingPlanes: clipList
  });
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, maxSparks);
  sparkInst.frustumCulled = false;
  sparkInst.renderOrder = 6;
  sparkInst.userData.excludeFromGtao = true;
  parentGroup.add(sparkInst);
  disposables.push(sparkGeo, sparkMat);

  const sparks = [];
  for (let i = 0; i < maxSparks; i++) {
    sparks.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.5, scale: 1 });
    sparkInst.setMatrixAt(i, zeroMat);
    sparkInst.setColorAt(i, tmpColorA.set('#fde047'));
  }
  sparkInst.instanceMatrix.needsUpdate = true;
  if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
  let sparkCursor = 0;

  let flashLight = null;
  let flashTimer = 0;
  let flashMaxLife = 0.2;
  let flashPeakIntensity = 0;
  if (enableFlashLight) {
    flashLight = new THREE.PointLight('#fde047', 0, 18, 1.45);
    parentGroup.add(flashLight);
  }

  // --------------------------------------------------------------------------
  // 3. TURBULENT GLSL EXPLOSION FIREBALLS + EXPANDING GROUND SHOCKWAVES
  // --------------------------------------------------------------------------
  const fireballGeo = new THREE.SphereGeometry(0.55, 16, 12);
  const shockRingGeo = new THREE.RingGeometry(0.68, 1.0, 28);
  shockRingGeo.rotateX(-Math.PI / 2);
  disposables.push(fireballGeo, shockRingGeo);

  const createFireballMaterial = () => {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      clipping: hasClip,
      clippingPlanes: clipList,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
        uFlameColor: { value: new THREE.Color('#f97316') }
      },
      vertexShader: `
        #include <common>
        #include <clipping_planes_pars_vertex>
        varying vec3 vNorm;
        varying vec3 vLocal;
        void main() {
          vNorm = normalize(normalMatrix * normal);
          vLocal = position;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <clipping_planes_vertex>
        }
      `,
      fragmentShader: `
        #include <common>
        #include <clipping_planes_pars_fragment>
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uFlameColor;
        varying vec3 vNorm;
        varying vec3 vLocal;
        void main() {
          #include <clipping_planes_fragment>
          float n = sin(vLocal.x * 11.0 + uTime * 9.0) * cos(vLocal.y * 13.0 - uTime * 7.0) * sin(vLocal.z * 9.0 + uTime * 6.0);
          float fres = 1.0 - abs(vNorm.z);
          float heat = clamp(0.65 + n * 0.35 - fres * 0.45, 0.0, 1.0);
          vec3 col = mix(vec3(0.45, 0.08, 0.05), uFlameColor, smoothstep(0.15, 0.65, heat));
          col = mix(col, vec3(1.0, 0.96, 0.78), smoothstep(0.62, 0.95, heat));
          float alpha = clamp((0.35 + heat * 0.65) * uOpacity, 0.0, 1.0);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col * alpha * 1.35, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    disposables.push(m);
    return m;
  };

  const blastPool = [];
  for (let i = 0; i < maxBlasts; i++) {
    const fMat = createFireballMaterial();
    const fMesh = new THREE.Mesh(fireballGeo, fMat);
    fMesh.visible = false;
    fMesh.renderOrder = 6;
    fMesh.userData.excludeFromGtao = true;
    parentGroup.add(fMesh);

    const rMat = new THREE.MeshBasicMaterial({
      color: '#fed7aa',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      clippingPlanes: clipList
    });
    const rMesh = new THREE.Mesh(shockRingGeo, rMat);
    rMesh.visible = false;
    rMesh.renderOrder = 5;
    rMesh.userData.excludeFromGtao = true;
    parentGroup.add(rMesh);
    disposables.push(rMat);

    blastPool.push({
      fMesh,
      fMat,
      rMesh,
      rMat,
      active: false,
      age: 0,
      life: 0.62,
      maxScale: 1.5,
      ringMax: 2.8
    });
  }
  let blastCursor = 0;

  // --------------------------------------------------------------------------
  // 4. STEEL BLADE SLASH ARCS (SHASHKA / KINDJAL / BAYONET)
  // --------------------------------------------------------------------------
  const slashGeo = new THREE.RingGeometry(0.62, 1.0, 20, 1, 0, Math.PI * 0.85);
  slashGeo.rotateX(-Math.PI / 2);
  disposables.push(slashGeo);

  const createSlashMaterial = () => {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      clipping: hasClip,
      clippingPlanes: clipList,
      uniforms: {
        uCoreColor: { value: new THREE.Color('#f8fafc') },
        uEdgeColor: { value: new THREE.Color('#fde68a') },
        uOpacity: { value: 1.0 }
      },
      vertexShader: `
        #include <common>
        #include <clipping_planes_pars_vertex>
        varying vec2 vPos;
        void main() {
          vPos = position.xz;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <clipping_planes_vertex>
        }
      `,
      fragmentShader: `
        #include <common>
        #include <clipping_planes_pars_fragment>
        uniform vec3 uCoreColor;
        uniform vec3 uEdgeColor;
        uniform float uOpacity;
        varying vec2 vPos;
        void main() {
          #include <clipping_planes_fragment>
          float r = length(vPos);
          float band = smoothstep(0.62, 0.86, r) * smoothstep(1.01, 0.88, r);
          float ang = atan(-vPos.y, vPos.x);
          float arcFade = smoothstep(-0.1, 2.55, ang);
          float alpha = clamp(band * (0.45 + 0.55 * arcFade), 0.0, 1.0) * uOpacity;
          if (alpha < 0.02) discard;
          vec3 col = mix(uEdgeColor, uCoreColor, smoothstep(0.75, 0.96, r));
          gl_FragColor = vec4(col * 1.15, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    disposables.push(m);
    return m;
  };

  const slashPool = [];
  for (let i = 0; i < maxSlashes; i++) {
    const mat = createSlashMaterial();
    const mesh = new THREE.Mesh(slashGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 6;
    mesh.userData.excludeFromGtao = true;
    parentGroup.add(mesh);
    slashPool.push({
      mesh,
      mat,
      active: false,
      age: 0,
      life: 0.28,
      spinRate: 4.5,
      baseRadius: 0.65
    });
  }
  let slashCursor = 0;

  // Camera shake trauma accumulator
  let shakeTrauma = 0;
  let shakeClock = 0;

  const spawnSparksCone = ({
    x,
    y,
    z,
    dirX = 0,
    dirY = 1,
    dirZ = 0,
    count = 8,
    speedMin = 2.6,
    speedMax = 6.2,
    spread = 0.55,
    scale = 1.0
  }) => {
    const len = Math.hypot(dirX, dirY, dirZ) || 1;
    const nx = dirX / len;
    const ny = dirY / len;
    const nz = dirZ / len;
    for (let s = 0; s < count; s++) {
      const sp = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % maxSparks;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      sp.active = true;
      sp.age = 0;
      sp.life = 0.34 + Math.random() * 0.36;
      sp.x = x + nx * 0.1;
      sp.y = y + ny * 0.1;
      sp.z = z + nz * 0.1;
      sp.vx = (nx + (Math.random() - 0.5) * spread) * spd;
      sp.vy = (ny + 0.15 + (Math.random() - 0.5) * spread) * spd;
      sp.vz = (nz + (Math.random() - 0.5) * spread) * spd;
      sp.scale = scale * (0.75 + Math.random() * 0.65);
    }
  };

  // --------------------------------------------------------------------------
  // PUBLIC API METHODS
  // --------------------------------------------------------------------------
  const triggerFlashLight = (x, y, z, colorHex = '#fde047', intensity = 7.5, life = 0.2) => {
    if (!flashLight) return;
    flashLight.position.set(x, y + 0.25, z);
    flashLight.color.set(colorHex);
    flashPeakIntensity = Math.max(flashPeakIntensity, intensity);
    flashLight.intensity = flashPeakIntensity;
    flashMaxLife = Math.max(flashMaxLife, life);
    flashTimer = Math.max(flashTimer, life);
  };

  const spawnMuzzleBlast = ({
    x,
    y,
    z,
    dirX = 1,
    dirY = 0.08,
    dirZ = 0,
    scale = 1.0,
    isCannon = false,
    smokeColor = '#dbe2ea'
  }) => {
    const slot = muzzlePool[muzzleCursor];
    muzzleCursor = (muzzleCursor + 1) % maxMuzzles;
    const len = Math.hypot(dirX, dirY, dirZ) || 1;
    const nx = dirX / len;
    const ny = dirY / len;
    const nz = dirZ / len;

    slot.active = true;
    slot.age = 0;
    slot.life = isCannon ? 0.26 : 0.15;
    slot.maxScale = scale * (isCannon ? 1.55 : 0.65);
    slot.mat.uniforms.uFlameColor.value.set(isCannon ? '#ff7a18' : '#fbbf24');
    slot.mat.uniforms.uOpacity.value = 1.0;
    slot.mesh.position.set(x + nx * 0.14, y + ny * 0.14, z + nz * 0.14);
    slot.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    slot.mesh.scale.setScalar(slot.maxScale * 0.5);
    slot.mesh.visible = true;

    spawnSparksCone({
      x,
      y,
      z,
      dirX: nx,
      dirY: ny + 0.12,
      dirZ: nz,
      count: isCannon ? 18 : 6,
      speedMin: isCannon ? 4.2 : 2.6,
      speedMax: isCannon ? 8.4 : 4.8,
      spread: isCannon ? 0.58 : 0.38,
      scale: isCannon ? 1.35 : 0.85
    });

    if (smokeSys) {
      const puffs = isCannon ? 5 : 2;
      for (let i = 0; i < puffs; i++) {
        const kick = (isCannon ? 2.4 : 1.15) * (0.65 + i * 0.28);
        smokeSys.spawnSmoke({
          x: x + nx * (0.18 + i * 0.16),
          y: y + ny * (0.12 + i * 0.10) + 0.06,
          z: z + nz * (0.18 + i * 0.16),
          vx: nx * kick + (Math.random() - 0.5) * 0.35,
          vy: ny * kick * 0.6 + 0.28 + Math.random() * 0.24,
          vz: nz * kick + (Math.random() - 0.5) * 0.35,
          scale: (isCannon ? 0.92 : 0.44) * (0.85 + i * 0.18) * scale,
          grow: isCannon ? 1.15 : 0.72,
          life: (isCannon ? 3.8 : 2.2) + Math.random() * 1.1,
          flash: i === 0,
          flashHex: isCannon ? '#fb923c' : '#fde047',
          colorHex: smokeColor,
          maxOpacity: isCannon ? 0.62 : 0.46
        });
      }
    }

    triggerFlashLight(
      x + nx * 0.35,
      y + ny * 0.25,
      z + nz * 0.35,
      isCannon ? '#fb923c' : '#fde047',
      isCannon ? 12.0 : 5.5,
      isCannon ? 0.24 : 0.14
    );
    if (isCannon) {
      shakeTrauma = Math.min(1.0, shakeTrauma + 0.18 * Math.min(1.4, scale));
    }
  };

  const spawnTracer = ({
    fromX,
    fromY,
    fromZ,
    toX,
    toY,
    toZ,
    speed = 19,
    colorHex = '#fde047',
    coreHex = '#fffbeb',
    length = 1.45,
    thickness = 0.048,
    onImpact = null
  }) => {
    const slot = tracerPool[tracerCursor];
    tracerCursor = (tracerCursor + 1) % maxTracers;

    const dist = Math.hypot(toX - fromX, toY - fromY, toZ - fromZ) || 1;
    slot.active = true;
    slot.sx = fromX;
    slot.sy = fromY;
    slot.sz = fromZ;
    slot.tx = toX;
    slot.ty = toY;
    slot.tz = toZ;
    slot.progress = 0;
    slot.rate = Math.max(0.8, speed / dist);
    slot.onImpact = onImpact;

    slot.mat.uniforms.uGlowColor.value.set(colorHex);
    slot.mat.uniforms.uCoreColor.value.set(coreHex);
    slot.mat.uniforms.uOpacity.value = 1.0;

    slot.mesh.position.set(fromX, fromY, fromZ);
    slot.mesh.lookAt(toX, toY, toZ);
    slot.mesh.scale.set(thickness, thickness, Math.min(length, dist * 0.65));
    slot.mesh.visible = true;
  };

  const spawnBattleExplosion = ({
    x,
    y,
    z,
    scale = 1.25,
    colorHex = '#f97316',
    isCamouflet = false
  }) => {
    const slot = blastPool[blastCursor];
    blastCursor = (blastCursor + 1) % maxBlasts;

    slot.active = true;
    slot.age = 0;
    slot.life = isCamouflet ? 0.82 : 0.60;
    slot.maxScale = scale * (isCamouflet ? 2.15 : 1.45);
    slot.ringMax = scale * (isCamouflet ? 3.8 : 2.6);

    slot.fMat.uniforms.uFlameColor.value.set(colorHex);
    slot.fMat.uniforms.uOpacity.value = 1.0;
    slot.fMesh.position.set(x, y + 0.28 * scale, z);
    slot.fMesh.scale.setScalar(0.25);
    slot.fMesh.visible = true;

    slot.rMat.color.set(isCamouflet ? '#f59e0b' : '#fed7aa');
    slot.rMat.opacity = 0.82;
    slot.rMesh.position.set(x, y + 0.06, z);
    slot.rMesh.scale.setScalar(0.25);
    slot.rMesh.visible = true;

    spawnSparksCone({
      x,
      y: y + 0.25,
      z,
      dirX: 0,
      dirY: 1,
      dirZ: 0,
      count: isCamouflet ? 26 : 16,
      speedMin: 3.4,
      speedMax: isCamouflet ? 9.6 : 7.4,
      spread: 1.35,
      scale: scale * 1.1
    });

    if (smokeSys) {
      const smokePuffs = isCamouflet ? 8 : 5;
      for (let i = 0; i < smokePuffs; i++) {
        smokeSys.spawnSmoke({
          x: x + (Math.random() - 0.5) * 0.95 * scale,
          y: y + 0.25 + Math.random() * 0.45,
          z: z + (Math.random() - 0.5) * 0.95 * scale,
          vx: (Math.random() - 0.5) * 1.2,
          vy: 0.75 + Math.random() * 0.85,
          vz: (Math.random() - 0.5) * 1.2,
          scale: (isCamouflet ? 1.35 : 0.95) * scale,
          grow: 1.15,
          life: 3.8 + Math.random() * 1.4,
          flash: i < 2,
          flashHex: colorHex,
          colorHex: i % 2 === 0 ? '#3f3b37' : '#78716c',
          maxOpacity: 0.66
        });
      }
      if (typeof smokeSys.spawnDebris === 'function') {
        const debrisCount = isCamouflet ? 12 : 7;
        for (let d = 0; d < debrisCount; d++) {
          const ang = Math.random() * Math.PI * 2;
          const radSpd = 1.4 + Math.random() * 2.8;
          smokeSys.spawnDebris({
            x: x + Math.cos(ang) * 0.25,
            y: y + 0.22,
            z: z + Math.sin(ang) * 0.25,
            vx: Math.cos(ang) * radSpd,
            vy: 3.2 + Math.random() * 3.8,
            vz: Math.sin(ang) * radSpd,
            scale: 0.06 + Math.random() * 0.06,
            life: 0.9 + Math.random() * 0.5,
            colorHex: isCamouflet ? '#57534e' : '#44403c',
            emissiveHex: d < 3 ? '#ea580c' : '#000000'
          });
        }
      }
    }

    triggerFlashLight(x, y + 0.5, z, colorHex, isCamouflet ? 16.0 : 11.0, 0.30);
    shakeTrauma = Math.min(1.0, shakeTrauma + (isCamouflet ? 0.52 : 0.30));
  };

  const spawnBladeSlashArc = ({
    x,
    y,
    z,
    yaw = 0,
    pitch = 0.22,
    roll = 0.35,
    radius = 0.68,
    colorHex = '#f8fafc',
    edgeHex = '#fde68a',
    life = 0.28
  }) => {
    const slot = slashPool[slashCursor];
    slashCursor = (slashCursor + 1) % maxSlashes;

    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.baseRadius = radius;
    slot.spinRate = (Math.random() > 0.5 ? 1 : -1) * (4.6 + Math.random() * 2.4);

    slot.mat.uniforms.uCoreColor.value.set(colorHex);
    slot.mat.uniforms.uEdgeColor.value.set(edgeHex);
    slot.mat.uniforms.uOpacity.value = 1.0;

    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(pitch, yaw, roll);
    slot.mesh.scale.setScalar(radius * 0.65);
    slot.mesh.visible = true;
  };

  const spawnMeleeClash = ({ x, y, z, count = 4, radius = 1.15 } = {}) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.8;
      const rr = Math.random() * radius;
      const sx = x + Math.cos(ang) * rr;
      const sz = z + Math.sin(ang) * rr;
      const sy = y + 0.42 + Math.random() * 0.35;
      spawnBladeSlashArc({
        x: sx,
        y: sy,
        z: sz,
        yaw: ang + Math.random() * 1.4,
        pitch: (Math.random() - 0.5) * 0.85,
        roll: (Math.random() - 0.5) * 0.95,
        radius: 0.55 + Math.random() * 0.35,
        colorHex: '#f8fafc',
        edgeHex: i % 2 === 0 ? '#fde68a' : '#bae6fd'
      });
      spawnSparksCone({
        x: sx,
        y: sy,
        z: sz,
        dirX: (Math.random() - 0.5) * 0.6,
        dirY: 1.0,
        dirZ: (Math.random() - 0.5) * 0.6,
        count: 5,
        speedMin: 2.2,
        speedMax: 4.4,
        spread: 0.9,
        scale: 0.72
      });
    }
    if (smokeSys) {
      smokeSys.spawnSmoke({
        x,
        y: y + 0.16,
        z,
        vx: (Math.random() - 0.5) * 0.4,
        vy: 0.25,
        vz: (Math.random() - 0.5) * 0.4,
        scale: 0.78,
        grow: 0.95,
        life: 2.1,
        flash: false,
        colorHex: '#b4a58c',
        maxOpacity: 0.36
      });
    }
  };

  const update = (dt) => {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const clampedDt = Math.min(dt, 0.1);
    shakeClock += clampedDt;
    shakeTrauma = Math.max(0, shakeTrauma - clampedDt * 1.85);

    // 1. Tracers
    for (let i = 0; i < maxTracers; i++) {
      const tr = tracerPool[i];
      if (!tr.active) continue;
      tr.progress += clampedDt * tr.rate;
      if (tr.progress >= 1.0) {
        tr.active = false;
        tr.mesh.visible = false;
        spawnSparksCone({
          x: tr.tx,
          y: tr.ty,
          z: tr.tz,
          dirX: tr.sx - tr.tx,
          dirY: 1.0,
          dirZ: tr.sz - tr.tz,
          count: 3,
          speedMin: 1.8,
          speedMax: 3.4,
          spread: 0.75,
          scale: 0.62
        });
        if (smokeSys) {
          smokeSys.spawnSmoke({
            x: tr.tx,
            y: tr.ty + 0.08,
            z: tr.tz,
            vx: 0,
            vy: 0.35,
            vz: 0,
            scale: 0.36,
            grow: 0.65,
            life: 1.4,
            flash: true,
            flashHex: '#fde047',
            colorHex: '#94a3b8',
            maxOpacity: 0.36
          });
        }
        if (typeof tr.onImpact === 'function') {
          tr.onImpact({ x: tr.tx, y: tr.ty, z: tr.tz });
        }
      } else {
        tr.mesh.position.set(
          tr.sx + (tr.tx - tr.sx) * tr.progress,
          tr.sy + (tr.ty - tr.sy) * tr.progress,
          tr.sz + (tr.tz - tr.sz) * tr.progress
        );
        tr.mat.uniforms.uOpacity.value = Math.min(1.0, (1.0 - tr.progress) * 4.5 + 0.25);
      }
    }

    // 2. Muzzle flashes
    for (let i = 0; i < maxMuzzles; i++) {
      const m = muzzlePool[i];
      if (!m.active) continue;
      m.age += clampedDt;
      if (m.age >= m.life) {
        m.active = false;
        m.mesh.visible = false;
      } else {
        const u = m.age / m.life;
        const sc = m.maxScale * (u < 0.28 ? 0.65 + u * 1.8 : Math.max(0.08, 1.15 - u * 1.25));
        m.mesh.scale.setScalar(sc);
        m.mesh.rotation.z += clampedDt * 8.0;
        m.mat.uniforms.uOpacity.value = Math.max(0.0, 1.0 - u * u);
      }
    }

    // 3. Fireballs & Ground Shockwaves
    for (let i = 0; i < maxBlasts; i++) {
      const b = blastPool[i];
      if (!b.active) continue;
      b.age += clampedDt;
      if (b.age >= b.life) {
        b.active = false;
        b.fMesh.visible = false;
        b.rMesh.visible = false;
      } else {
        const u = b.age / b.life;
        const fSc = b.maxScale * (0.28 + Math.sin(Math.min(1.0, u * 1.35) * Math.PI * 0.5) * 0.85);
        b.fMesh.scale.set(fSc, fSc * (1.0 + u * 0.45), fSc);
        b.fMat.uniforms.uTime.value += clampedDt;
        b.fMat.uniforms.uOpacity.value = Math.max(0.0, 1.0 - Math.pow(u, 1.35));

        const rSc = 0.25 + b.ringMax * (1.0 - Math.pow(1.0 - u, 2.2));
        b.rMesh.scale.setScalar(rSc);
        b.rMat.opacity = Math.max(0.0, 0.78 * (1.0 - u));
      }
    }

    // 4. Blade slash arcs
    for (let i = 0; i < maxSlashes; i++) {
      const sl = slashPool[i];
      if (!sl.active) continue;
      sl.age += clampedDt;
      if (sl.age >= sl.life) {
        sl.active = false;
        sl.mesh.visible = false;
      } else {
        const u = sl.age / sl.life;
        sl.mesh.rotation.y += sl.spinRate * clampedDt;
        sl.mesh.scale.setScalar(sl.baseRadius * (0.65 + u * 0.55));
        sl.mat.uniforms.uOpacity.value = Math.sin(u * Math.PI);
      }
    }

    // 5. Sparks instanced update
    let anySparkDirty = false;
    for (let i = 0; i < maxSparks; i++) {
      const sp = sparks[i];
      if (!sp.active) continue;
      anySparkDirty = true;
      sp.age += clampedDt;
      if (sp.age >= sp.life) {
        sp.active = false;
        sparkInst.setMatrixAt(i, zeroMat);
      } else {
        const u = sp.age / sp.life;
        const drag = Math.max(0.72, 1.0 - clampedDt * 2.5);
        sp.vx *= drag;
        sp.vy = sp.vy * drag - 6.8 * clampedDt;
        sp.vz *= drag;
        sp.x += sp.vx * clampedDt;
        sp.y += sp.vy * clampedDt;
        sp.z += sp.vz * clampedDt;

        const sc = sp.scale * (1.0 - u * 0.78);
        dummyObj.position.set(sp.x, sp.y, sp.z);
        dummyObj.scale.set(sc * 0.8, sc * 0.8, sc * 2.3);
        dummyObj.lookAt(sp.x + sp.vx, sp.y + sp.vy, sp.z + sp.vz);
        dummyObj.updateMatrix();
        sparkInst.setMatrixAt(i, dummyObj.matrix);

        if (u < 0.30) tmpColorB.set('#fff3b0');
        else if (u < 0.68) tmpColorB.set('#fb923c');
        else tmpColorB.set('#b91c1c');
        sparkInst.setColorAt(i, tmpColorB);
      }
    }
    if (anySparkDirty) {
      sparkInst.instanceMatrix.needsUpdate = true;
      if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
    }

    // 6. Dynamic muzzle/explosion flash PointLight decay
    if (flashLight && flashTimer > 0) {
      flashTimer = Math.max(0, flashTimer - clampedDt);
      const frac = flashTimer / Math.max(0.05, flashMaxLife);
      flashLight.intensity = flashPeakIntensity * frac * frac;
      if (flashTimer === 0) {
        flashPeakIntensity = 0;
        flashLight.intensity = 0;
      }
    }
  };

  const getCameraShakeOffset = (outVec = tmpVec) => {
    if (shakeTrauma <= 0.004) {
      return outVec.set(0, 0, 0);
    }
    const mag = shakeTrauma * shakeTrauma * 0.14;
    return outVec.set(
      Math.sin(shakeClock * 43.0) * mag,
      Math.cos(shakeClock * 51.0) * mag * 0.72,
      Math.sin(shakeClock * 37.0 + 1.1) * mag
    );
  };

  const dispose = () => {
    tracerPool.forEach((s) => parentGroup.remove(s.mesh));
    muzzlePool.forEach((m) => parentGroup.remove(m.mesh));
    blastPool.forEach((b) => {
      parentGroup.remove(b.fMesh);
      parentGroup.remove(b.rMesh);
    });
    slashPool.forEach((sl) => parentGroup.remove(sl.mesh));
    parentGroup.remove(sparkInst);
    sparkInst.dispose();
    if (flashLight) {
      parentGroup.remove(flashLight);
      flashLight.dispose?.();
    }
    disposables.forEach((d) => d.dispose?.());
    disposables.length = 0;
  };

  return {
    spawnTracer,
    spawnMuzzleBlast,
    spawnBattleExplosion,
    spawnBladeSlashArc,
    spawnMeleeClash,
    update,
    getCameraShakeOffset,
    dispose
  };
}
