// ============================================================================
// ОЖИВЛЕНИЕ 3D-СЦЕН КРУПНОГО ПЛАНА КАВКАЗА (WebGL2 PBR + GPU Instancing + GLSL):
// 1. Поднимающийся дымок из очагов каменных саклей (1 draw call InstancedBufferGeometry)
// 2. Анимированные пороги рек: мокрые валуны, пенные V-буруны и искрящиеся брызги (GPU ballistic spray)
// 3. Мшистые каменные осыпи (курумы) у подножия скал с честным sRGB->Linear окрасом и мхом
// 4. Исторические тканевые знамёна Имамата и РИ с процедурным шёлком, навершием и GPU-физикой ветра
// 5. Вспышки ружейных и орудийных залпов чёрного пороха (3D-звезда огня + сноп раскалённых искр)
// ============================================================================
import * as THREE from 'three';
import {
  createRiverRapidBoulderGeometry,
  createRiverBoulderFoamWakeGeometry,
  createRiverBoulderFoamWakeMaterial
} from './caucasusPhotorealNature3D.js';
import {
  buildTerrainRibbonGeometryData,
  computeParabolicArcPoint,
  resolveSeasonalAtmosphereConfig,
  sampleTerrainRoutePoints
} from '../../game/vfxMath3D.js';

function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x, z) {
  return (
    valueNoise2D(x, z) * 0.56 +
    valueNoise2D(x * 2.09 + 3.1, z * 2.09 - 1.7) * 0.29 +
    valueNoise2D(x * 4.21 - 2.3, z * 4.21 + 4.9) * 0.15
  );
}

function mergeNonIndexedColored(geometries) {
  const parts = geometries.map((g) => {
    const src = g.index ? g.toNonIndexed() : g.clone();
    if (!src.attributes.normal) src.computeVertexNormals();
    if (!src.attributes.uv) {
      src.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2));
    }
    if (!src.attributes.color) {
      const c = new Float32Array(src.attributes.position.count * 3);
      c.fill(1.0);
      src.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    return src;
  });
  let total = 0;
  parts.forEach((p) => {
    total += p.attributes.position.count;
  });
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  const col = new Float32Array(total * 3);
  let off = 0;
  parts.forEach((p) => {
    const cnt = p.attributes.position.count;
    pos.set(p.attributes.position.array, off * 3);
    nor.set(p.attributes.normal.array, off * 3);
    uv.set(p.attributes.uv.array, off * 2);
    col.set(p.attributes.color.array, off * 3);
    off += cnt;
    p.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

// ============================================================================
// 1. ПОДНИМАЮЩИЙСЯ ДЫМОК ИЗ ОЧАГОВ КАМЕННЫХ САКЛЕЙ (1 DRAW CALL, GPU BILLBOARD)
// ============================================================================
export function createHearthSmokeSystem({
  chimneys = [],
  maxChimneys = 44,
  puffsPerChimney = 9,
  baseScale = 0.42,
  riseHeight = 2.6,
  windX = 0.85,
  windZ = 0.32,
  speed = 0.21,
  opacity = 0.42,
  clippingPlanes = null
} = {}) {
  const maxInstances = Math.max(1, Math.max(maxChimneys, chimneys.length) * puffsPerChimney);
  const basePlane = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = basePlane.index;
  geo.attributes.position = basePlane.attributes.position;
  geo.attributes.uv = basePlane.attributes.uv;
  basePlane.dispose();

  const origins = new Float32Array(maxInstances * 3);
  const params = new Float32Array(maxInstances * 4);
  const originAttr = new THREE.InstancedBufferAttribute(origins, 3);
  const paramAttr = new THREE.InstancedBufferAttribute(params, 4);
  originAttr.setUsage(THREE.DynamicDrawUsage);
  paramAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aOrigin', originAttr);
  geo.setAttribute('aParams', paramAttr);

  const hasClip = Boolean(clippingPlanes && clippingPlanes.length > 0);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    clipping: hasClip,
    clippingPlanes: hasClip ? clippingPlanes : [],
    uniforms: {
      uTime: { value: 0.0 },
      uBaseScale: { value: baseScale },
      uRiseHeight: { value: riseHeight },
      uWind: { value: new THREE.Vector2(windX, windZ) },
      uWindBoost: { value: 1.0 },
      uSpeed: { value: speed },
      uOpacity: { value: opacity },
      uColorTop: { value: new THREE.Color('#dfe6ec') },
      uColorBottom: { value: new THREE.Color('#8c96a0') }
    },
    vertexShader: `
      #include <common>
      #include <clipping_planes_pars_vertex>
      attribute vec3 aOrigin;
      attribute vec4 aParams;
      uniform float uTime;
      uniform float uBaseScale;
      uniform float uRiseHeight;
      uniform vec2 uWind;
      uniform float uWindBoost;
      uniform float uSpeed;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;

      void main() {
        vUv = uv;
        float cycle = fract(uTime * uSpeed * aParams.z + aParams.x);
        vLife = cycle;
        vSeed = aParams.w;

        float rise = pow(cycle, 0.92) * uRiseHeight;
        float drift = pow(cycle, 1.38) * uWindBoost;
        float swirlA = cycle * 6.283185 + aParams.w;
        float swirlR = (0.06 + 0.16 * cycle) * uBaseScale;

        vec3 centerWorld = aOrigin + vec3(
          uWind.x * drift + cos(swirlA) * swirlR,
          rise,
          uWind.y * drift + sin(swirlA * 0.85) * swirlR
        );

        float sz = uBaseScale * aParams.y * (0.44 + cycle * 1.65);
        float rot = aParams.w + cycle * 1.45;
        float cr = cos(rot);
        float sr = sin(rot);
        vec2 lp = vec2(position.x * cr - position.y * sr, position.x * sr + position.y * cr) * sz;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = centerWorld + camRight * lp.x + camUp * lp.y;

        vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <clipping_planes_pars_fragment>
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorTop;
      uniform vec3 uColorBottom;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;

      float hHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float hNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hHash(i), hHash(i + vec2(1.0, 0.0)), u.x),
          mix(hHash(i + vec2(0.0, 1.0)), hHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        #include <clipping_planes_fragment>
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float n1 = hNoise(p * 2.4 + vec2(vSeed, -vLife * 1.9));
        float n2 = hNoise(p * 4.8 + vec2(-vSeed * 0.7, vLife * 2.4));
        float wisp = n1 * 0.62 + n2 * 0.38;

        float radial = smoothstep(1.0, 0.16, r + (wisp - 0.5) * 0.38);
        float lifeFade = smoothstep(0.0, 0.15, vLife) * (1.0 - smoothstep(0.42, 1.0, vLife));
        float alpha = radial * lifeFade * (0.58 + 0.52 * wisp) * uOpacity;
        if (alpha < 0.012) discard;

        float topLight = clamp(vUv.y * 0.65 + wisp * 0.35, 0.0, 1.0);
        vec3 col = mix(uColorBottom, uColorTop, topLight);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.userData.excludeFromGtao = true;

  const setChimneys = (list = []) => {
    const cap = Math.min(list.length, Math.floor(maxInstances / puffsPerChimney));
    let ptr = 0;
    for (let c = 0; c < cap; c++) {
      const ch = list[c];
      const scMult = ch.scale ?? 1.0;
      for (let p = 0; p < puffsPerChimney; p++) {
        const idx = ptr;
        origins[idx * 3] = ch.x;
        origins[idx * 3 + 1] = ch.y;
        origins[idx * 3 + 2] = ch.z;

        const jitter = hash1(c * 13.7 + p * 7.3);
        params[idx * 4] = (p / puffsPerChimney + jitter * 0.09) % 1.0;
        params[idx * 4 + 1] = scMult * (0.78 + hash1(c * 5.1 + p * 11.9) * 0.44);
        params[idx * 4 + 2] = 0.84 + hash1(c * 19.3 + p * 3.7) * 0.34;
        params[idx * 4 + 3] = hash1(c * 29.1 + p * 17.3) * 6.28318;
        ptr++;
      }
    }
    originAttr.needsUpdate = true;
    paramAttr.needsUpdate = true;
    geo.instanceCount = ptr;
    mesh.visible = ptr > 0;
  };

  setChimneys(chimneys);

  const update = (elapsed, { timeOfDay = 'day', windBoost = 1.0, opacityScale = 1.0 } = {}) => {
    material.uniforms.uTime.value = elapsed;
    material.uniforms.uWindBoost.value = windBoost;
    material.uniforms.uOpacity.value = opacity * opacityScale;
    if (timeOfDay === 'sunset') {
      material.uniforms.uColorTop.value.set('#ecccb0');
      material.uniforms.uColorBottom.value.set('#7a6c68');
    } else if (timeOfDay === 'night') {
      material.uniforms.uColorTop.value.set('#6d7f95');
      material.uniforms.uColorBottom.value.set('#374454');
    } else {
      material.uniforms.uColorTop.value.set('#e2e9ef');
      material.uniforms.uColorBottom.value.set('#8f99a3');
    }
  };

  const dispose = () => {
    geo.dispose();
    material.dispose();
  };

  return { mesh, material, setChimneys, update, dispose };
}

// ============================================================================
// 2. ИСКРЯЩИЕСЯ БРЫЗГИ, ВОДЯНАЯ ПЫЛЬ И КАМЕННЫЕ ПЕРЕКАТЫ ГОРНЫХ РЕК (GPU)
// ============================================================================
export function createRiverSpraySplashSystem({
  emitters = [],
  dropletsPerEmitter = 12,
  dropletSize = 0.085,
  gravity = 3.2,
  maxLift = 0.56,
  spread = 0.28,
  clippingPlanes = null,
  isMobile = false
} = {}) {
  const effPer = Math.max(4, Math.round(dropletsPerEmitter * (isMobile ? 0.5 : 1.0)));
  const total = Math.max(1, emitters.length * effPer);

  const basePlane = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = basePlane.index;
  geo.attributes.position = basePlane.attributes.position;
  geo.attributes.uv = basePlane.attributes.uv;
  basePlane.dispose();

  const origins = new Float32Array(total * 3);
  const vels = new Float32Array(total * 3);
  const seeds = new Float32Array(total * 3);

  let ptr = 0;
  emitters.forEach((em, eIdx) => {
    const inten = em.intensity ?? 1.0;
    const fx = em.vx ?? 0.0;
    const fz = em.vz ?? 0.35;
    for (let d = 0; d < effPer; d++) {
      const h1 = hash1(eIdx * 17.1 + d * 3.7);
      const h2 = hash1(eIdx * 23.3 + d * 7.9);
      const h3 = hash1(eIdx * 31.7 + d * 11.3);
      const h4 = hash1(eIdx * 41.9 + d * 13.1);
      const ang = h1 * Math.PI * 2;
      const rad = (0.04 + h2 * spread) * inten;

      origins[ptr * 3] = em.x + Math.cos(ang) * rad;
      origins[ptr * 3 + 1] = em.y + 0.02;
      origins[ptr * 3 + 2] = em.z + Math.sin(ang) * rad;

      vels[ptr * 3] = fx * (0.6 + h3 * 0.9) + Math.cos(ang) * (0.16 + h4 * 0.26) * inten;
      vels[ptr * 3 + 1] = (0.55 + h2 * 0.72) * maxLift * (0.78 + 0.35 * inten);
      vels[ptr * 3 + 2] = fz * (0.6 + h3 * 0.9) + Math.sin(ang) * (0.16 + h4 * 0.26) * inten;

      seeds[ptr * 3] = (d / effPer + h4 * 0.17) % 1.0;
      seeds[ptr * 3 + 1] = (0.62 + h3 * 0.85) * (0.75 + 0.32 * inten);
      seeds[ptr * 3 + 2] = 0.75 + h1 * 0.75;
      ptr++;
    }
  });

  geo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origins, 3));
  geo.setAttribute('aVel', new THREE.InstancedBufferAttribute(vels, 3));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 3));
  geo.instanceCount = ptr;

  const hasClip = Boolean(clippingPlanes && clippingPlanes.length > 0);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    clipping: hasClip,
    clippingPlanes: hasClip ? clippingPlanes : [],
    uniforms: {
      uTime: { value: 0.0 },
      uGravity: { value: gravity },
      uSize: { value: dropletSize },
      uLightScale: { value: 1.0 },
      uTint: { value: new THREE.Color('#f1f9ff') }
    },
    vertexShader: `
      #include <common>
      #include <clipping_planes_pars_vertex>
      attribute vec3 aOrigin;
      attribute vec3 aVel;
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uGravity;
      uniform float uSize;
      varying vec2 vUv;
      varying float vLife;
      varying float vMist;

      void main() {
        vUv = uv;
        float t = fract(uTime * aSeed.z + aSeed.x);
        vLife = t;
        // Часть частиц — мягкая водяная дымка (vMist = 1), часть — яркие капли брызг
        vMist = step(0.62, fract(aSeed.x * 13.7));

        float arcT = t * 0.82;
        vec3 worldCenter = aOrigin + aVel * arcT;
        worldCenter.y -= 0.5 * uGravity * arcT * arcT;
        worldCenter.y = max(aOrigin.y - 0.02, worldCenter.y);

        float sz = uSize * aSeed.y * (vMist > 0.5 ? (1.05 + t * 1.15) : (0.36 + sin(t * 3.14159) * 0.42));
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = worldCenter + camRight * (position.x * sz) + camUp * (position.y * sz * (vMist > 0.5 ? 0.92 : 1.18));

        vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <clipping_planes_pars_fragment>
      uniform float uLightScale;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying float vLife;
      varying float vMist;

      void main() {
        #include <clipping_planes_fragment>
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        if (d > 1.0) discard;

        float lifeEnv = smoothstep(0.0, 0.15, vLife) * (1.0 - smoothstep(0.50, 1.0, vLife));
        // Деликатная водяная пыль и мелкие искрящиеся капли (без плотных белых кружков!)
        float wispBreak = 0.68 + 0.32 * sin(p.x * 7.5 + vLife * 5.0) * cos(p.y * 7.5 - vLife * 4.0);
        float shape = vMist > 0.5 ? pow(1.0 - d, 2.2) * 0.28 * wispBreak : pow(1.0 - d, 1.8) * 0.62;
        float alpha = shape * lifeEnv;
        if (alpha < 0.015) discard;

        vec3 col = uTint * (0.48 + 0.48 * uLightScale);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.userData.excludeFromGtao = true;
  mesh.visible = emitters.length > 0;

  return {
    mesh,
    material,
    update(elapsed, lightScale = 1.0, tintHex = '#f1f9ff') {
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uLightScale.value = lightScale;
      material.uniforms.uTint.value.set(tintHex);
    },
    dispose() {
      geo.dispose();
      material.dispose();
    }
  };
}

/**
 * Полный набор речных порогов для тактических 3D-сцен (Салтинский каньон и ручей Ичкерии):
 * мокрые валуны + анимированные V-буруны пены + искрящиеся брызги.
 */
export function createRiverRapidsAndBoulders({
  points = [],
  pbrPack = null,
  clippingPlanes = null,
  boulderScaleMult = 1.0,
  wakeScaleMult = 1.0,
  dropletSize = 0.085,
  maxLift = 0.52,
  sprayPerPoint = 11,
  isMobile = false
} = {}) {
  const group = new THREE.Group();
  group.name = 'imamat_river_rapids';

  const boulderGeo = createRiverRapidBoulderGeometry();
  const boulderMat = new THREE.MeshStandardMaterial({
    color: '#889094',
    map: pbrPack?.rockDiff || null,
    normalMap: pbrPack?.rockNor || null,
    normalScale: new THREE.Vector2(0.86, 0.86),
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.08,
    clippingPlanes: clippingPlanes || undefined
  });

  const wakeGeo = createRiverBoulderFoamWakeGeometry();
  const wakeMat = createRiverBoulderFoamWakeMaterial({ clippingPlanes });

  const count = Math.max(1, points.length);
  const boulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, count);
  boulderInst.castShadow = false;
  boulderInst.receiveShadow = true;
  boulderInst.frustumCulled = false;

  const wakeInst = new THREE.InstancedMesh(wakeGeo, wakeMat, count);
  wakeInst.userData.excludeFromGtao = true;
  wakeInst.renderOrder = 2;
  wakeInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const sprayEmitters = [];

  points.forEach((pt, idx) => {
    const sc = (pt.scale ?? 1.0) * boulderScaleMult;
    const yaw = pt.flowYaw ?? 0;

    dummy.rotation.order = 'XYZ';
    dummy.position.set(pt.x, pt.y + 0.025 * sc, pt.z);
    dummy.rotation.set(0, yaw + (idx % 5) * 0.45, 0);
    dummy.scale.set(sc * 1.12, sc * 0.98, sc * 1.02);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(idx, dummy.matrix);

    const wSc = (pt.scale ?? 1.0) * wakeScaleMult * (0.9 + (pt.rapids ?? 0.6) * 0.35);
    dummy.rotation.order = 'YXZ';
    dummy.position.set(pt.x, pt.y + 0.015, pt.z);
    dummy.rotation.set(pt.slopePitch || 0, yaw, 0);
    dummy.scale.set(wSc, 1.0, wSc * 1.12);
    dummy.updateMatrix();
    wakeInst.setMatrixAt(idx, dummy.matrix);

    sprayEmitters.push({
      x: pt.x,
      y: pt.y + 0.05,
      z: pt.z,
      vx: Math.sin(yaw) * (0.35 + (pt.rapids ?? 0.6) * 0.45),
      vz: Math.cos(yaw) * (0.35 + (pt.rapids ?? 0.6) * 0.45),
      intensity: (pt.rapids ?? 0.7) * Math.max(0.65, pt.scale ?? 1.0)
    });
  });

  boulderInst.count = points.length;
  wakeInst.count = points.length;
  boulderInst.instanceMatrix.needsUpdate = true;
  wakeInst.instanceMatrix.needsUpdate = true;

  const spraySys = createRiverSpraySplashSystem({
    emitters: sprayEmitters,
    dropletsPerEmitter: sprayPerPoint,
    dropletSize,
    maxLift,
    spread: 0.24 * boulderScaleMult,
    clippingPlanes,
    isMobile
  });

  group.add(boulderInst, wakeInst, spraySys.mesh);

  return {
    group,
    boulderInst,
    wakeInst,
    spraySys,
    update(elapsed, { lightScale = 1.0, foamTint = '#eef7fc' } = {}) {
      wakeMat.uniforms.uTime.value = elapsed;
      wakeMat.uniforms.uLightScale.value = lightScale;
      wakeMat.uniforms.uFoamTint.value.set(foamTint);
      spraySys.update(elapsed, lightScale, foamTint);
    },
    dispose() {
      boulderGeo.dispose();
      boulderMat.dispose();
      wakeGeo.dispose();
      wakeMat.dispose();
      boulderInst.dispose();
      wakeInst.dispose();
      spraySys.dispose();
    }
  };
}

// ============================================================================
// 3. МШИСТЫЕ КАМЕННЫЕ ОСЫПИ И КУРУМЫ У ПОДНОЖИЯ СКАЛ (sRGB->Linear + Мох)
// ============================================================================
export function createMossyScreeClusterGeometry() {
  const shards = [
    { rx: 0.34, ry: 0.21, rz: 0.27, ox: 0.0, oy: 0.02, oz: 0.0, rotY: 0.3, tiltX: 0.14, seed: 1.7 },
    { rx: 0.24, ry: 0.16, rz: 0.20, ox: 0.28, oy: -0.04, oz: 0.13, rotY: 1.4, tiltX: -0.18, seed: 4.3 },
    { rx: 0.22, ry: 0.14, rz: 0.18, ox: -0.26, oy: -0.05, oz: -0.11, rotY: 2.5, tiltX: 0.12, seed: 7.9 },
    { rx: 0.15, ry: 0.10, rz: 0.14, ox: 0.14, oy: -0.07, oz: -0.24, rotY: 0.9, tiltX: 0.2, seed: 11.1 },
    { rx: 0.14, ry: 0.09, rz: 0.12, ox: -0.18, oy: -0.08, oz: 0.24, rotY: 2.1, tiltX: -0.15, seed: 15.3 },
    { rx: 0.10, ry: 0.07, rz: 0.10, ox: 0.39, oy: -0.09, oz: -0.05, rotY: 3.1, tiltX: 0.08, seed: 19.7 }
  ];

  const rockParts = shards.map((sh) => {
    const g = new THREE.DodecahedronGeometry(1.0, 1);
    const pos = g.attributes.position;
    const v = new THREE.Vector3();
    const cy = Math.cos(sh.rotY);
    const sy = Math.sin(sh.rotY);

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = fbm2D(v.x * 2.4 + sh.seed, v.z * 2.4 - sh.seed);
      const step = Math.sin(v.y * 8.2 + n * 2.1) * 0.09;
      let lx = v.x * sh.rx * (0.82 + n * 0.36 + step);
      let lz = v.z * sh.rz * (0.82 + (1.0 - n) * 0.34 - step * 0.6);
      let ly;
      if (v.y < -0.16) {
        // Глубокий корень в толщу склона: нулевое парение на отвесных кручах
        ly = v.y * sh.ry * 1.6 - 0.14;
      } else {
        ly = v.y * sh.ry * (0.86 + n * 0.28);
        if (ly > sh.ry * 0.56) ly = sh.ry * 0.56 + (ly - sh.ry * 0.56) * 0.32;
      }
      // Лёгкий скос осколка и поворот
      const ty = ly * Math.cos(sh.tiltX) - lz * Math.sin(sh.tiltX);
      const tz = ly * Math.sin(sh.tiltX) + lz * Math.cos(sh.tiltX);
      const rx = lx * cy - tz * sy + sh.ox;
      const rz = lx * sy + tz * cy + sh.oz;
      pos.setXYZ(i, rx, ty + sh.oy, rz);
    }
    g.computeVertexNormals();

    const nor = g.attributes.normal;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const ny = nor.getY(i);
      const mNoise = fbm2D(px * 4.5 + sh.seed, pz * 4.5 - sh.seed);
      const mossMask = Math.max(0, Math.min(1, (ny - 0.42) * 2.55 + (mNoise - 0.44) * 0.9)) * (py > -0.05 ? 1 : 0);
      const ao = Math.max(0.64, Math.min(1.06, 0.72 + (py + 0.18) * 1.1));

      // Линейный множитель поверх фотоскана rockDiff: тёплый светлый дагестанский известняк + яркий оливковый мох сверху
      const rockR = 1.0 * ao;
      const rockG = 0.96 * ao;
      const rockB = 0.88 * ao;
      const mossR = (0.58 + mNoise * 0.14) * ao;
      const mossG = (0.94 + mNoise * 0.16) * ao;
      const mossB = (0.38 + mNoise * 0.08) * ao;

      cols[i * 3] = rockR * (1 - mossMask * 0.78) + mossR * (mossMask * 0.78);
      cols[i * 3 + 1] = rockG * (1 - mossMask * 0.78) + mossG * (mossMask * 0.78);
      cols[i * 3 + 2] = rockB * (1 - mossMask * 0.78) + mossB * (mossMask * 0.78);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  });

  return mergeNonIndexedColored(rockParts);
}

export function scatterMossyScreeTalus({
  sampleHeightAt,
  halfW,
  halfD,
  centerX = 0,
  centerZ = 0,
  count = 220,
  minY = -Infinity,
  maxY = Infinity,
  minGradient = 0.34,
  maxGradient = 1.45,
  exclude = null,
  scaleMin = 0.48,
  scaleMax = 1.15,
  seed = 41,
  pbrPack = null,
  clippingPlanes = null,
  isMobile = false
} = {}) {
  const geo = createMossyScreeClusterGeometry();
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: pbrPack?.rockDiff || null,
    normalMap: pbrPack?.rockNor || null,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: pbrPack?.rockArm || null,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    clippingPlanes: clippingPlanes || undefined
  });

  const effCount = Math.max(1, Math.round(count * (isMobile ? 0.5 : 1.0)));
  const placements = [];
  const eps = 0.22;
  const maxAttempts = effCount * 16;

  for (let i = 0; i < maxAttempts && placements.length < effCount; i++) {
    const rx = hash1(i * 1.732 + seed * 19.1);
    const rz = hash1(i * 2.236 + seed * 37.3 + 0.31);
    const x = centerX - halfW + rx * halfW * 2;
    const z = centerZ - halfD + rz * halfD * 2;
    if (exclude && exclude(x, z)) continue;

    const y = sampleHeightAt(x, z);
    if (!(y > minY && y < maxY)) continue;

    const gx = (sampleHeightAt(x + eps, z) - sampleHeightAt(x - eps, z)) / (eps * 2);
    const gz = (sampleHeightAt(x, z + eps) - sampleHeightAt(x, z - eps)) / (eps * 2);
    const grad = Math.hypot(gx, gz);
    if (grad < minGradient || grad > maxGradient) continue;

    const sc = scaleMin + (scaleMax - scaleMin) * hash1(i * 5.7 + seed);
    const yaw = hash1(i * 9.3 + seed) * Math.PI * 2;
    const downPitch = Math.atan2(grad, 1.0) * 0.42;
    const slopeYaw = Math.atan2(gx, gz);
    placements.push({ x, y, z, sc, yaw, downPitch, slopeYaw });
  }

  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, placements.length));
  mesh.name = 'imamat_mossy_scree_talus';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const rockTints = ['#f2ece0', '#e6e2d5', '#dcd8c8', '#ede7d8'];
  placements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y - 0.14 * p.sc, p.z);
    dummy.rotation.set(Math.sin(p.slopeYaw) * p.downPitch * 0.5, p.yaw, Math.cos(p.slopeYaw) * p.downPitch * 0.5);
    dummy.scale.set(p.sc * (0.9 + (idx % 4) * 0.12), p.sc * (0.76 + (idx % 3) * 0.14), p.sc * (0.88 + (idx % 5) * 0.08));
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    tint.set(rockTints[idx % rockTints.length]);
    mesh.setColorAt(idx, tint);
  });
  mesh.count = placements.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return {
    mesh,
    count: placements.length,
    dispose() {
      geo.dispose();
      mat.dispose();
      mesh.dispose();
    }
  };
}

// ============================================================================
// 4. ИСТОРИЧЕСКИЕ ШЁЛКОВЫЕ ЗНАМЁНА С GPU-ФИЗИКОЙ ВЕТРА И ЛИТЫМ НАВЕРШИЕМ
// ============================================================================
const _bannerTexCache = {};

function getBannerTexture(faction = 'imamat') {
  if (_bannerTexCache[faction]) return _bannerTexCache[faction];

  const w = 512;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (faction === 'imperial') {
    // Императорское полковое знамя Кавказского корпуса: плотный белый шёлк, золотая кайма, андреевский синий крест
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#efe9da');
    bg.addColorStop(0.55, '#e2dac6');
    bg.addColorStop(1, '#cfc5ae');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Диагональный Андреевский крест
    ctx.strokeStyle = '#1d4c7a';
    ctx.lineWidth = 46;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, h);
    ctx.moveTo(w, 0);
    ctx.lineTo(0, h);
    ctx.stroke();

    // Тонкая золотая оторочка вдоль креста и внешнего периметра
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    // Центральный золотой медальон-щит с силуэтом двуглавого орла
    ctx.fillStyle = '#d4a644';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c4112';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#1b1a18';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.5 - 26);
    ctx.lineTo(w * 0.5 + 32, h * 0.5 - 8);
    ctx.lineTo(w * 0.5 + 22, h * 0.5 + 16);
    ctx.lineTo(w * 0.5, h * 0.5 + 28);
    ctx.lineTo(w * 0.5 - 22, h * 0.5 + 16);
    ctx.lineTo(w * 0.5 - 32, h * 0.5 - 8);
    ctx.closePath();
    ctx.fill();
  } else {
    // Знамя Имамата (изумрудный шёлк) или знамя наиба/Байсунгура (глубокий изумрудно-рубиновый стяг)
    const isCmd = faction === 'murid_commander';
    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (isCmd) {
      bg.addColorStop(0, '#0a4f38');
      bg.addColorStop(0.55, '#0c6044');
      bg.addColorStop(1, '#073c2a');
    } else {
      bg.addColorStop(0, '#0b6645');
      bg.addColorStop(0.55, '#095237');
      bg.addColorStop(1, '#063b27');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (isCmd) {
      // Рубиновая кайма полководца по краю стяга
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 26;
      ctx.strokeRect(13, 13, w - 26, h - 26);
    }

    // Двойная расшитая золотая парчовая рамка и угловые завитки
    ctx.strokeStyle = '#e5be62';
    ctx.lineWidth = 7;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(30, 30, w - 60, h - 60);

    // Тонкий орнаментальный картуш в центре знамени
    ctx.strokeStyle = 'rgba(232, 198, 114, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(w * 0.48, h * 0.5, 136, 86, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Золотой полумесяц и восьмиконечная звезда Имамата
    const cx = w * 0.45;
    const cy = h * 0.5;
    ctx.fillStyle = '#f2cf72';
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isCmd ? '#0b5a40' : '#095539';
    ctx.beginPath();
    ctx.arc(cx + 18, cy - 4, 44, 0, Math.PI * 2);
    ctx.fill();

    // 8-конечная звезда
    const sx = cx + 52;
    const sy = cy - 4;
    ctx.fillStyle = '#f5d782';
    ctx.beginPath();
    for (let p = 0; p < 16; p++) {
      const a = (p / 16) * Math.PI * 2 - Math.PI / 2;
      const r = p % 2 === 0 ? 22 : 9;
      const px = sx + Math.cos(a) * r;
      const py = sy + Math.sin(a) * r;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Стилизованные золотые каллиграфические росчерки (верхний и нижний пояса)
    ctx.strokeStyle = 'rgba(242, 207, 114, 0.82)';
    ctx.lineWidth = 4;
    for (const bandY of [58, h - 58]) {
      ctx.beginPath();
      ctx.moveTo(96, bandY);
      for (let x = 96; x <= w - 108; x += 24) {
        ctx.quadraticCurveTo(x + 12, bandY + (x % 48 === 0 ? -9 : 8), x + 24, bandY);
      }
      ctx.stroke();
    }
  }

  // Тонкая перекрёстная фактура тканого шёлка/сукна + золотая бахрома на свободном крае
  ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let x = 0; x < w; x += 6) {
    ctx.fillRect(x, 0, 1, h);
  }
  // Золотая бахрома вдоль правого (свободного) края полотнища
  ctx.fillStyle = '#d4a644';
  for (let y = 8; y < h - 8; y += 7) {
    ctx.fillRect(w - 11, y, 11, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _bannerTexCache[faction] = tex;
  return tex;
}

export function createOrnateBannerMesh({
  faction = 'imamat',
  width = 0.82,
  height = 0.48,
  poleHeight = 1.65,
  phase = 0.0,
  flyDir = 1,
  clippingPlanes = null,
  hasPole = true
} = {}) {
  const root = new THREE.Group();
  const ownedGeos = [];
  const ownedMats = [];
  const clip = clippingPlanes || undefined;

  if (hasPole) {
    const poleGeo = new THREE.CylinderGeometry(0.024, 0.034, poleHeight, 7);
    const poleMat = new THREE.MeshStandardMaterial({
      color: '#5a3d24',
      roughness: 0.72,
      metalness: 0.14,
      clippingPlanes: clip
    });
    const poleMesh = new THREE.Mesh(poleGeo, poleMat);
    poleMesh.position.y = poleHeight * 0.5;
    poleMesh.castShadow = true;
    root.add(poleMesh);
    ownedGeos.push(poleGeo);
    ownedMats.push(poleMat);

    // Латунное навершие (полумесяц и шар для Имамата, копьё-пика для Империи)
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#e0b858',
      roughness: 0.28,
      metalness: 0.86,
      clippingPlanes: clip
    });
    ownedMats.push(brassMat);

    const orbGeo = new THREE.SphereGeometry(0.052, 8, 6);
    const orb = new THREE.Mesh(orbGeo, brassMat);
    orb.position.y = poleHeight + 0.03;
    root.add(orb);
    ownedGeos.push(orbGeo);

    if (faction === 'imperial') {
      const spearGeo = new THREE.ConeGeometry(0.042, 0.22, 4);
      const spear = new THREE.Mesh(spearGeo, brassMat);
      spear.position.y = poleHeight + 0.16;
      root.add(spear);
      ownedGeos.push(spearGeo);
    } else {
      const cresGeo = new THREE.TorusGeometry(0.068, 0.016, 6, 12, Math.PI * 1.45);
      const cres = new THREE.Mesh(cresGeo, brassMat);
      cres.position.y = poleHeight + 0.13;
      cres.rotation.z = Math.PI * 0.78;
      root.add(cres);
      ownedGeos.push(cresGeo);
    }
  }

  // Полотнище закреплено у древка в локальном x = 0 и уходит вдоль +X (или -X при flyDir = -1)
  const clothGeo = new THREE.PlaneGeometry(width, height, 18, 6);
  clothGeo.translate(width * 0.5 * flyDir, 0, 0);
  if (flyDir < 0) {
    // Разворачиваем UV по X, чтобы бахрома всегда была на свободном крае
    const uvAttr = clothGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setX(i, 1.0 - uvAttr.getX(i));
    }
    uvAttr.needsUpdate = true;
  }
  ownedGeos.push(clothGeo);

  const uniforms = {
    uBannerTime: { value: 0.0 },
    uBannerWind: { value: 1.0 },
    uBannerPhase: { value: phase },
    uBannerLen: { value: width },
    uBannerDir: { value: flyDir }
  };

  const tex = getBannerTexture(faction);
  const clothMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.08,
    clippingPlanes: clip
  });
  clothMat.userData.bannerUniforms = uniforms;
  clothMat.onBeforeCompile = (shader) => {
    shader.uniforms.uBannerTime = uniforms.uBannerTime;
    shader.uniforms.uBannerWind = uniforms.uBannerWind;
    shader.uniforms.uBannerPhase = uniforms.uBannerPhase;
    shader.uniforms.uBannerLen = uniforms.uBannerLen;
    shader.uniforms.uBannerDir = uniforms.uBannerDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uBannerTime;
        uniform float uBannerWind;
        uniform float uBannerPhase;
        uniform float uBannerLen;
        uniform float uBannerDir;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        {
          float uPinN = clamp(abs(position.x) / max(0.01, uBannerLen), 0.0, 1.0);
          float wN = uBannerWind;
          float dWave = cos(uBannerTime * (4.4 + wN * 1.4) - uPinN * 6.8 + uBannerPhase) * (-6.8 / max(0.01, uBannerLen)) * (0.085 * uPinN * wN);
          objectNormal = normalize(vec3(-dWave * 0.55 * uBannerDir, objectNormal.y, objectNormal.z));
        }`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          float uPin = clamp(abs(position.x) / max(0.01, uBannerLen), 0.0, 1.0);
          float pin2 = pow(uPin, 1.25);
          float gust = 0.85 + 0.35 * sin(uBannerTime * 1.35 + uBannerPhase * 1.7);
          float amp = 0.095 * uBannerWind * gust * pin2;
          float wave1 = sin(uBannerTime * (4.4 + uBannerWind * 1.4) - uPin * 6.8 + uBannerPhase);
          float wave2 = sin(uBannerTime * 8.6 - uPin * 13.5 + position.y * 4.5 + uBannerPhase * 1.3) * 0.28;
          transformed.z += (wave1 + wave2) * amp;
          // Лёгкое провисание свободного края под тяжестью шёлка и подъём на порыве
          transformed.y -= (1.0 - min(1.0, uBannerWind * 0.72)) * 0.075 * pin2;
          transformed.y += wave1 * 0.022 * pin2;
        }`
      );
  };
  clothMat.customProgramCacheKey = () => `imamat_ornate_banner_${clip ? 'clip' : 'full'}_v1`;
  ownedMats.push(clothMat);

  const clothMesh = new THREE.Mesh(clothGeo, clothMat);
  clothMesh.position.y = hasPole ? poleHeight - height * 0.52 - 0.04 : 0;
  clothMesh.castShadow = true;
  clothMesh.receiveShadow = true;
  root.add(clothMesh);

  const handle = {
    root,
    clothMesh,
    uniforms,
    dispose() {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    }
  };
  return handle;
}

export function updateOrnateBanners(bannerHandles, elapsed, windBoost = 1.0) {
  if (!bannerHandles || bannerHandles.length === 0) return;
  for (let i = 0; i < bannerHandles.length; i++) {
    const b = bannerHandles[i];
    if (!b?.uniforms) continue;
    b.uniforms.uBannerTime.value = elapsed;
    b.uniforms.uBannerWind.value = windBoost;
  }
}

// ============================================================================
// 5. ЯРКИЕ ВСПИШКИ ЗАЛПОВ ЧЁРНОГО ПОРОХА (3D-ЗВЕЗДА ОГНЯ + СНОП ИСКР)
// ============================================================================
function createMuzzleStarGeometry() {
  // 3 перекрещённые плоскости: вспышка выглядит объёмной с любого угла камеры
  const p1 = new THREE.PlaneGeometry(1.0, 1.0);
  const p2 = new THREE.PlaneGeometry(1.0, 1.0);
  p2.rotateY(Math.PI / 3);
  const p3 = new THREE.PlaneGeometry(1.0, 1.0);
  p3.rotateY(-Math.PI / 3);
  const p4 = new THREE.PlaneGeometry(1.0, 1.0);
  p4.rotateX(Math.PI / 2);
  return mergeNonIndexedColored([p1, p2, p3, p4]);
}

export function createVolleyBurstSystem({
  parentGroup,
  maxFlashes = 28,
  maxSparks = 140,
  clippingPlanes = null
} = {}) {
  const hasClip = Boolean(clippingPlanes && clippingPlanes.length > 0);
  const flashGeo = createMuzzleStarGeometry();
  const flashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    clipping: hasClip,
    clippingPlanes: hasClip ? clippingPlanes : [],
    uniforms: {
      uCoreColor: { value: new THREE.Color('#fff7d6') },
      uFlameColor: { value: new THREE.Color('#ff7a18') }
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
      varying vec2 vUv;

      void main() {
        #include <clipping_planes_fragment>
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        // 6-лучевая пороховая звезда с неровными языками огня
        float rays = pow(abs(cos(ang * 3.0)), 3.5) * 0.65 + pow(abs(sin(ang * 5.0 + 0.6)), 4.0) * 0.35;
        float starMask = smoothstep(0.95, 0.08, r / (0.48 + rays * 0.56));
        float core = exp(-r * r * 11.5);
        float intensity = clamp(starMask * 0.72 + core * 1.15, 0.0, 1.0);
        if (intensity < 0.02) discard;

        vec3 col = mix(uFlameColor, uCoreColor, smoothstep(0.28, 0.88, core + starMask * 0.25));
        gl_FragColor = vec4(col * intensity, intensity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const flashPool = [];
  for (let i = 0; i < maxFlashes; i++) {
    const m = new THREE.Mesh(flashGeo, flashMat);
    m.visible = false;
    m.renderOrder = 5;
    m.userData.excludeFromGtao = true;
    parentGroup.add(m);
    flashPool.push({ mesh: m, active: false, age: 0, life: 0.2, maxScale: 1.0 });
  }

  // Пул раскалённых пороховых искр (1 InstancedMesh — нулевые аллокации в цикле!)
  const sparkGeo = new THREE.OctahedronGeometry(0.032, 0);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    clippingPlanes: hasClip ? clippingPlanes : undefined
  });
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, maxSparks);
  sparkInst.frustumCulled = false;
  sparkInst.renderOrder = 5;
  sparkInst.userData.excludeFromGtao = true;
  parentGroup.add(sparkInst);

  const sparks = [];
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < maxSparks; i++) {
    sparks.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.5, scale: 1 });
    sparkInst.setMatrixAt(i, zeroMat);
    sparkInst.setColorAt(i, tmpCol.set('#fde047'));
  }
  sparkInst.instanceMatrix.needsUpdate = true;
  if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;

  let flashCursor = 0;
  let sparkCursor = 0;

  const spawnVolleyBurst = ({
    x,
    y,
    z,
    dirX = 1,
    dirY = 0.08,
    dirZ = 0,
    scale = 0.55,
    isCannon = false
  }) => {
    const f = flashPool[flashCursor];
    flashCursor = (flashCursor + 1) % maxFlashes;
    const len = Math.hypot(dirX, dirY, dirZ) || 1;
    const nx = dirX / len;
    const ny = dirY / len;
    const nz = dirZ / len;

    f.active = true;
    f.age = 0;
    f.life = isCannon ? 0.28 : 0.16;
    f.maxScale = scale * (isCannon ? 1.85 : 0.82);
    f.mesh.position.set(x + nx * 0.14, y + ny * 0.14, z + nz * 0.14);
    f.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    f.mesh.scale.setScalar(f.maxScale * 0.45);
    f.mesh.visible = true;

    const sparkCount = isCannon ? 16 : 5;
    for (let s = 0; s < sparkCount; s++) {
      const sp = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % maxSparks;
      const spd = (isCannon ? 4.4 : 2.8) + Math.random() * (isCannon ? 4.2 : 2.1);
      const spreadA = isCannon ? 0.62 : 0.42;
      sp.active = true;
      sp.age = 0;
      sp.life = (isCannon ? 0.55 : 0.36) + Math.random() * 0.35;
      sp.x = x + nx * 0.12;
      sp.y = y + ny * 0.12;
      sp.z = z + nz * 0.12;
      sp.vx = (nx + (Math.random() - 0.5) * spreadA) * spd;
      sp.vy = (ny + 0.18 + Math.random() * spreadA) * spd;
      sp.vz = (nz + (Math.random() - 0.5) * spreadA) * spd;
      sp.scale = (isCannon ? 1.35 : 0.8) + Math.random() * 0.7;
    }
  };

  const update = (dt) => {
    if (dt <= 0) return;

    for (let i = 0; i < maxFlashes; i++) {
      const f = flashPool[i];
      if (!f.active) continue;
      f.age += dt;
      if (f.age >= f.life) {
        f.active = false;
        f.mesh.visible = false;
      } else {
        const u = f.age / f.life;
        const sc = f.maxScale * (u < 0.25 ? 0.55 + u * 2.2 : Math.max(0.05, 1.1 - (u - 0.25) * 1.4));
        f.mesh.scale.setScalar(sc);
        f.mesh.rotation.z += dt * 7.5;
      }
    }

    let anySparkDirty = false;
    for (let i = 0; i < maxSparks; i++) {
      const sp = sparks[i];
      if (!sp.active) continue;
      anySparkDirty = true;
      sp.age += dt;
      if (sp.age >= sp.life) {
        sp.active = false;
        sparkInst.setMatrixAt(i, zeroMat);
      } else {
        const u = sp.age / sp.life;
        const drag = Math.max(0.7, 1.0 - dt * 2.6);
        sp.vx *= drag;
        sp.vy = sp.vy * drag - 6.4 * dt;
        sp.vz *= drag;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;

        const sc = sp.scale * (1.0 - u * 0.82);
        dummy.position.set(sp.x, sp.y, sp.z);
        dummy.scale.set(sc * 0.8, sc * 0.8, sc * 2.2);
        dummy.lookAt(sp.x + sp.vx, sp.y + sp.vy, sp.z + sp.vz);
        dummy.updateMatrix();
        sparkInst.setMatrixAt(i, dummy.matrix);

        // Остывание искры: бело-золотая -> ярко-оранжевая -> багровая
        if (u < 0.3) tmpCol.set('#fff3b0');
        else if (u < 0.68) tmpCol.set('#fb923c');
        else tmpCol.set('#dc2626');
        sparkInst.setColorAt(i, tmpCol);
      }
    }
    if (anySparkDirty) {
      sparkInst.instanceMatrix.needsUpdate = true;
      if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
    }
  };

  const dispose = () => {
    flashPool.forEach((f) => parentGroup.remove(f.mesh));
    parentGroup.remove(sparkInst);
    flashGeo.dispose();
    flashMat.dispose();
    sparkGeo.dispose();
    sparkMat.dispose();
    sparkInst.dispose();
  };

  return { spawnVolleyBurst, update, dispose };
}

// ============================================================================
// 6. АНИМИРОВАННЫЕ 3D-ЛЕНТЫ МАРШРУТОВ И КОЛОНН (GLSL ШЕВРОНЫ ПО РЕЛЬЕФУ)
// ============================================================================
export function createMarchRibbonFlowSystem({ parentGroup }) {
  const group = new THREE.Group();
  group.userData.excludeFromGtao = true;
  parentGroup.add(group);

  const slots = new Map();

  const createRibbonMaterial = (colorHex, accentHex, speed, opacity, dashed) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(colorHex) },
        uAccent: { value: new THREE.Color(accentHex || colorHex) },
        uSpeed: { value: speed },
        uOpacity: { value: opacity },
        uDashed: { value: dashed ? 1.0 : 0.0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uAccent;
        uniform float uSpeed;
        uniform float uOpacity;
        uniform float uDashed;
        varying vec2 vUv;

        void main() {
          // Боковое затухание и мягкая окантовка ленты
          float across = abs(vUv.y - 0.5) * 2.0;
          float edgeMask = 1.0 - smoothstep(0.68, 1.0, across);
          float borderGlow = smoothstep(0.55, 0.82, across) * (1.0 - smoothstep(0.82, 1.0, across));

          // Бегущие по направлению движения стрелки-шевроны (>>>)
          float chevronCoord = vUv.x * 0.92 - uTime * uSpeed - across * 0.62;
          float chevronWave = fract(chevronCoord);
          float chevron = smoothstep(0.18, 0.36, chevronWave) * (1.0 - smoothstep(0.46, 0.66, chevronWave));

          // Пунктир для линий снабжения / перерезанных обозов
          float dashWave = step(0.32, fract(vUv.x * 0.72 - uTime * uSpeed * 0.65));
          float baseFill = mix(0.28, 0.08 + dashWave * 0.34, uDashed);

          float alpha = (baseFill + chevron * 0.68 + borderGlow * 0.35) * edgeMask * uOpacity;
          if (alpha < 0.02) discard;

          vec3 col = mix(uColor, uAccent, clamp(chevron * 0.85 + borderGlow * 0.4, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    return mat;
  };

  const setRibbon = (
    key,
    {
      rawPoints = [],
      sampleY = () => 0,
      colorHex = '#34d399',
      accentHex = '#fef08a',
      halfWidth = 0.24,
      yOffset = 0.19,
      speed = 1.5,
      opacity = 0.78,
      dashed = false,
      signature = ''
    }
  ) => {
    let slot = slots.get(key);
    if (!rawPoints || rawPoints.length < 2) {
      if (slot) slot.mesh.visible = false;
      return;
    }

    if (!slot) {
      const geo = new THREE.BufferGeometry();
      const mat = createRibbonMaterial(colorHex, accentHex, speed, opacity, dashed);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 4;
      mesh.frustumCulled = false;
      mesh.userData.excludeFromGtao = true;
      group.add(mesh);
      slot = { mesh, geo, mat, signature: '' };
      slots.set(key, slot);
    }

    slot.mat.uniforms.uColor.value.set(colorHex);
    slot.mat.uniforms.uAccent.value.set(accentHex || colorHex);
    slot.mat.uniforms.uSpeed.value = speed;
    slot.mat.uniforms.uOpacity.value = opacity;
    slot.mat.uniforms.uDashed.value = dashed ? 1.0 : 0.0;

    if (signature !== slot.signature) {
      slot.signature = signature;
      const sampled = sampleTerrainRoutePoints(rawPoints, sampleY, 7);
      const data = buildTerrainRibbonGeometryData(sampled, halfWidth, yOffset);
      if (data.positions.length === 0) {
        slot.mesh.visible = false;
        return;
      }
      slot.geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
      slot.geo.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
      slot.geo.setIndex(data.indices);
      slot.geo.computeBoundingSphere();
    }
    slot.mesh.visible = true;
  };

  const hideUnused = (activeKeySet) => {
    slots.forEach((slot, key) => {
      if (!activeKeySet.has(key)) {
        slot.mesh.visible = false;
      }
    });
  };

  const update = (elapsed) => {
    slots.forEach((slot) => {
      if (slot.mesh.visible) {
        slot.mat.uniforms.uTime.value = elapsed;
      }
    });
  };

  const dispose = () => {
    slots.forEach((slot) => {
      group.remove(slot.mesh);
      slot.geo.dispose();
      slot.mat.dispose();
    });
    slots.clear();
    parentGroup.remove(group);
  };

  return { group, setRibbon, hideUnused, update, dispose };
}

// ============================================================================
// 7. СВЕТЯЩИЕСЯ 3D-ДУГИ АРТИЛЛЕРИЙСКИХ ОСАД И УДАРНЫЕ КОЛЬЦА ВЗРЫВОВ (GLSL)
// ============================================================================
export function createSiegeBallisticArcSystem({
  parentGroup,
  maxTransientArcs = 12,
  maxShockwaves = 14,
  maxAmbientArcs = 6
}) {
  const group = new THREE.Group();
  group.userData.excludeFromGtao = true;
  parentGroup.add(group);

  const ARC_SEGS = 28;

  const buildArcRibbonGeometry = (from, to, apex, halfWidth = 0.095) => {
    const verts = new Float32Array((ARC_SEGS + 1) * 2 * 3);
    const uvs = new Float32Array((ARC_SEGS + 1) * 2 * 2);
    const indices = [];
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const hLen = Math.hypot(dx, dz) || 1;
    const sideX = -dz / hLen;
    const sideZ = dx / hLen;

    for (let i = 0; i <= ARC_SEGS; i++) {
      const u = i / ARC_SEGS;
      const pt = computeParabolicArcPoint(from, to, apex, u);
      // Лёгкое расширение в середине дуги
      const w = halfWidth * (0.65 + Math.sin(u * Math.PI) * 0.55);
      const vBase = i * 2;
      verts[vBase * 3] = pt.x + sideX * w;
      verts[vBase * 3 + 1] = pt.y + w * 0.32;
      verts[vBase * 3 + 2] = pt.z + sideZ * w;

      verts[(vBase + 1) * 3] = pt.x - sideX * w;
      verts[(vBase + 1) * 3 + 1] = pt.y - w * 0.32;
      verts[(vBase + 1) * 3 + 2] = pt.z - sideZ * w;

      uvs[vBase * 2] = u;
      uvs[vBase * 2 + 1] = 0;
      uvs[(vBase + 1) * 2] = u;
      uvs[(vBase + 1) * 2 + 1] = 1;

      if (i < ARC_SEGS) {
        const a = vBase;
        const b = vBase + 1;
        const c = vBase + 2;
        const d = vBase + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  // --- A. Живые светящиеся шлейфы за ядрами ---
  const transientArcs = [];
  const createArcTrailMat = (colorHex, coreHex) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uHead: { value: 0.0 },
        uFade: { value: 1.0 },
        uColor: { value: new THREE.Color(colorHex) },
        uCore: { value: new THREE.Color(coreHex || '#fef3c7') }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uHead;
        uniform float uFade;
        uniform vec3 uColor;
        uniform vec3 uCore;
        varying vec2 vUv;
        void main() {
          float distBehind = uHead - vUv.x;
          if (distBehind < -0.02 || distBehind > 0.42) discard;
          float tailFade = 1.0 - smoothstep(0.0, 0.42, max(0.0, distBehind));
          float headHot = 1.0 - smoothstep(0.0, 0.09, abs(distBehind));
          float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
          float alpha = pow(max(0.0, across), 0.7) * tailFade * uFade * 0.92;
          if (alpha < 0.02) discard;
          vec3 col = mix(uColor, uCore, clamp(headHot * 0.85 + across * 0.35, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

  const spawnShellArc = ({
    from,
    to,
    apex = 3.2,
    colorHex = '#fbbf24',
    coreHex = '#fef9c3',
    duration = 1.18,
    halfWidth = 0.095
  }) => {
    if (transientArcs.length >= maxTransientArcs) {
      const oldest = transientArcs.shift();
      group.remove(oldest.mesh);
      oldest.geo.dispose();
      oldest.mat.dispose();
    }
    const geo = buildArcRibbonGeometry(from, to, apex, halfWidth);
    const mat = createArcTrailMat(colorHex, coreHex);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 6;
    mesh.frustumCulled = false;
    mesh.userData.excludeFromGtao = true;
    group.add(mesh);
    transientArcs.push({ mesh, geo, mat, age: 0, duration });
  };

  // --- B. Постоянные пульсирующие дуги активных осад над осаждёнными аулами ---
  const ambientSlots = [];
  let lastAmbientSig = '';
  const createAmbientSiegeMat = () =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#f43f5e') },
        uCore: { value: new THREE.Color('#fdba74') }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uCore;
        varying vec2 vUv;
        void main() {
          float pulse = fract(vUv.x * 2.2 - uTime * 0.55);
          float streak = smoothstep(0.0, 0.14, pulse) * (1.0 - smoothstep(0.16, 0.42, pulse));
          float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
          float endFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
          float alpha = (0.14 + streak * 0.62) * pow(max(0.0, across), 0.75) * endFade * 0.72;
          if (alpha < 0.02) discard;
          vec3 col = mix(uColor, uCore, streak * 0.75);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

  const setAmbientSiegeArcs = (arcs = []) => {
    const clipped = arcs.slice(0, maxAmbientArcs);
    const sig = clipped
      .map((a) => `${a.from.x.toFixed(1)},${a.from.z.toFixed(1)}->${a.to.x.toFixed(1)},${a.to.z.toFixed(1)}`)
      .join('|');
    if (sig === lastAmbientSig) return;
    lastAmbientSig = sig;

    ambientSlots.forEach((sl) => {
      group.remove(sl.mesh);
      sl.geo.dispose();
      sl.mat.dispose();
    });
    ambientSlots.length = 0;

    clipped.forEach((a) => {
      const geo = buildArcRibbonGeometry(a.from, a.to, a.apex || 2.8, a.halfWidth || 0.075);
      const mat = createAmbientSiegeMat();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 5;
      mesh.frustumCulled = false;
      mesh.userData.excludeFromGtao = true;
      group.add(mesh);
      ambientSlots.push({ mesh, geo, mat });
    });
  };

  // --- C. Расширяющиеся ударные кольца взрывов на земле ---
  const shockGeo = new THREE.PlaneGeometry(2.0, 2.0);
  shockGeo.rotateX(-Math.PI / 2);
  const shockwaves = [];

  const createShockwaveMat = (colorHex) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uProgress: { value: 0 },
        uColor: { value: new THREE.Color(colorHex || '#fb923c') }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uProgress;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float r = length(vUv - vec2(0.5)) * 2.0;
          if (r > 1.0) discard;
          float wavePos = mix(0.12, 0.94, uProgress);
          float ring = exp(-pow((r - wavePos) / 0.11, 2.0));
          float innerGlow = (1.0 - smoothstep(0.0, 0.45, r)) * (1.0 - uProgress) * 0.55;
          float fade = pow(1.0 - uProgress, 1.25);
          float alpha = (ring * 0.92 + innerGlow) * fade;
          if (alpha < 0.02) discard;
          vec3 col = mix(uColor, vec3(1.0, 0.96, 0.82), ring * 0.6);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

  const spawnImpactShockwave = ({ x, y, z, colorHex = '#fb923c', maxRadius = 1.65, life = 0.85 }) => {
    if (shockwaves.length >= maxShockwaves) {
      const oldest = shockwaves.shift();
      group.remove(oldest.mesh);
      oldest.mat.dispose();
    }
    const mat = createShockwaveMat(colorHex);
    const mesh = new THREE.Mesh(shockGeo, mat);
    mesh.position.set(x, y + 0.14, z);
    mesh.scale.setScalar(maxRadius);
    mesh.renderOrder = 6;
    mesh.userData.excludeFromGtao = true;
    group.add(mesh);
    shockwaves.push({ mesh, mat, age: 0, life });
  };

  const update = (dt, elapsed) => {
    for (let i = transientArcs.length - 1; i >= 0; i--) {
      const a = transientArcs[i];
      a.age += dt;
      const totalWindow = a.duration + 0.45;
      if (a.age >= totalWindow) {
        group.remove(a.mesh);
        a.geo.dispose();
        a.mat.dispose();
        transientArcs.splice(i, 1);
      } else {
        const head = Math.min(1.42, (a.age / a.duration) * 1.05);
        const fade = a.age > a.duration ? Math.max(0, 1 - (a.age - a.duration) / 0.45) : 1.0;
        a.mat.uniforms.uHead.value = head;
        a.mat.uniforms.uFade.value = fade;
      }
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.life) {
        group.remove(sw.mesh);
        sw.mat.dispose();
        shockwaves.splice(i, 1);
      } else {
        sw.mat.uniforms.uProgress.value = Math.min(1, sw.age / sw.life);
      }
    }

    for (let i = 0; i < ambientSlots.length; i++) {
      ambientSlots[i].mat.uniforms.uTime.value = elapsed;
    }
  };

  const dispose = () => {
    transientArcs.forEach((a) => {
      group.remove(a.mesh);
      a.geo.dispose();
      a.mat.dispose();
    });
    transientArcs.length = 0;
    ambientSlots.forEach((sl) => {
      group.remove(sl.mesh);
      sl.geo.dispose();
      sl.mat.dispose();
    });
    ambientSlots.length = 0;
    shockwaves.forEach((sw) => {
      group.remove(sw.mesh);
      sw.mat.dispose();
    });
    shockwaves.length = 0;
    shockGeo.dispose();
    parentGroup.remove(group);
  };

  return { group, spawnShellArc, spawnImpactShockwave, setAmbientSiegeArcs, update, dispose };
}

// ============================================================================
// 8. СЕЗОННАЯ АТМОСФЕРА КАВКАЗА: ПОЗЁМКА МЕТЕЛИ, ОСЕННИЙ ЛИСТОПАД, МГЛА И ИСКРЫ (GPU)
// ============================================================================
export function createSeasonalAtmosphereDriftSystem({
  parentGroup,
  spanX = 64,
  spanY = 12,
  spanZ = 42,
  baseY = 1.1,
  count = 360,
  pointSize = 18.0
}) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (hash1(i * 3.17 + 1.3) - 0.5) * spanX;
    positions[i * 3 + 1] = hash1(i * 7.91 + 4.2) * spanY;
    positions[i * 3 + 2] = (hash1(i * 5.43 + 9.1) - 0.5) * spanZ;

    seeds[i * 3] = hash1(i * 11.3 + 0.7);
    seeds[i * 3 + 1] = 0.65 + hash1(i * 13.7 + 2.1) * 0.9;
    seeds[i * 3 + 2] = hash1(i * 17.9 + 5.5) * 6.2831;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWind: { value: 1.0 },
      uOpacity: { value: 0.35 },
      uPointSize: { value: pointSize },
      uSizeScale: { value: 1.0 },
      uSpan: { value: new THREE.Vector3(spanX, spanY, spanZ) },
      uBaseY: { value: baseY },
      uCenter: { value: new THREE.Vector2(0, 0) },
      uColorA: { value: new THREE.Color('#e2eef8') },
      uColorB: { value: new THREE.Color('#bae6fd') },
      uRiseSign: { value: -1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uWind;
      uniform float uPointSize;
      uniform float uSizeScale;
      uniform vec3 uSpan;
      uniform float uBaseY;
      uniform vec2 uCenter;
      uniform float uRiseSign;
      varying float vMix;
      varying float vFade;

      void main() {
        float phase = aSeed.z;
        float spd = aSeed.y;
        vec3 p = position;

        float driftX = uTime * (1.85 * uWind * spd);
        float driftZ = uTime * (0.65 * uWind * spd) + sin(uTime * 0.8 + phase) * 1.4;
        float driftY = uTime * (0.92 * spd * uRiseSign) + cos(uTime * 0.65 + phase) * 0.55;

        p.x = mod(p.x + driftX + uSpan.x * 0.5, uSpan.x) - uSpan.x * 0.5 + uCenter.x;
        p.z = mod(p.z + driftZ + uSpan.z * 0.5, uSpan.z) - uSpan.z * 0.5 + uCenter.y;
        p.y = mod(p.y + driftY + uSpan.y, uSpan.y) + uBaseY;

        vMix = aSeed.x;
        float normY = clamp((p.y - uBaseY) / max(0.01, uSpan.y), 0.0, 1.0);
        vFade = smoothstep(0.0, 0.14, normY) * (1.0 - smoothstep(0.82, 1.0, normY));

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((uPointSize * uSizeScale * (0.65 + aSeed.x * 0.75)) * (24.0 / max(6.0, -mv.z)), 1.8, 16.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      varying float vMix;
      varying float vFade;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float soft = pow(1.0 - d, 1.8);
        vec3 col = mix(uColorA, uColorB, vMix);
        gl_FragColor = vec4(col, soft * vFade * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.userData.excludeFromGtao = true;
  parentGroup.add(points);

  const update = (
    elapsed,
    {
      seasonPhase = 'summer',
      weatherMode = 'clear',
      timeOfDay = 'day',
      centerX = 0,
      centerZ = 0,
      visible = true
    } = {}
  ) => {
    points.visible = Boolean(visible);
    if (!points.visible) return;
    const cfg = resolveSeasonalAtmosphereConfig({ seasonPhase, weatherMode, timeOfDay });
    mat.uniforms.uTime.value = elapsed;
    mat.uniforms.uWind.value = cfg.windStrength;
    mat.uniforms.uOpacity.value = cfg.squallOpacity;
    mat.uniforms.uSizeScale.value = cfg.sizeScale ?? 1.0;
    mat.uniforms.uCenter.value.set(centerX, centerZ);
    mat.uniforms.uColorA.value.set(cfg.primaryHex);
    mat.uniforms.uColorB.value.set(cfg.secondaryHex);
    // Летом тёплые искры и пыльца мягко поднимаются вверх; зимой/осенью снежинки и листья летят по ветру вниз
    mat.uniforms.uRiseSign.value = cfg.modeId === 'summer_embers' || cfg.modeId === 'spring_valley_mist' ? 0.55 : -1.0;
    return cfg;
  };

  const dispose = () => {
    parentGroup.remove(points);
    geo.dispose();
    mat.dispose();
  };

  return { points, update, dispose };
}
