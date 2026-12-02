// Живой альпийский луг Кавказа: тысячи инстансов изогнутых травинок с GPU-ветром в мировых координатах,
// пятнами сухой и сочной травы, полевыми цветами (ромашка, колокольчик, горный мак) и мягким затуханием у камеры.
import * as THREE from 'three';

function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function valueNoise(x, z) {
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

function fbm(x, z) {
  return valueNoise(x, z) * 0.55 + valueNoise(x * 2.07, z * 2.07) * 0.3 + valueNoise(x * 4.3, z * 4.3) * 0.15;
}

/**
 * Пучок изогнутых сужающихся травинок единичной высоты (основание y = 0).
 * Атрибут aBlade (0 у корня → 1 на кончике) управляет ветром и градиентом цвета.
 */
export function createGrassTuftGeometry({ blades = 7, segments = 4, width = 0.088 } = {}) {
  const positions = [];
  const normals = [];
  const colors = [];
  const bladeAttr = [];
  const indices = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2 + hash1(b * 1.7) * 0.9;
    const rootR = 0.04 + hash1(b * 3.1) * 0.25;
    const rootX = Math.cos(ang) * rootR;
    const rootZ = Math.sin(ang) * rootR;
    const h = 0.62 + hash1(b * 5.3) * 0.56;
    const leanAng = ang + (hash1(b * 7.7) - 0.5) * 0.9;
    const leanAmt = 0.16 + hash1(b * 9.1) * 0.38;
    const faceAng = ang + Math.PI * 0.5 + (hash1(b * 11.3) - 0.5) * 0.8;
    const side = new THREE.Vector3(Math.cos(faceAng), 0, Math.sin(faceAng));
    const leanDir = new THREE.Vector3(Math.cos(leanAng), 0, Math.sin(leanAng));
    const faceN = new THREE.Vector3().crossVectors(side, up).normalize();
    const bw = width * (0.75 + hash1(b * 13.9) * 0.5);
    const tone = 0.86 + hash1(b * 17.3) * 0.22;
    const baseIdx = positions.length / 3;

    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      const w = Math.max(0.004, bw * Math.pow(1 - t, 0.85));
      const curve = leanAmt * h * t * t;
      const cx = rootX + leanDir.x * curve;
      const cz = rootZ + leanDir.z * curve;
      const cy = h * t * (1 - 0.14 * t * leanAmt);
      // Нормаль наклонена к небу: травинки освещаются как дёрн и не чернеют с изнанки
      const n = faceN.clone().multiplyScalar(0.35).add(up.clone().multiplyScalar(0.94)).normalize();
      for (const sgn of [-1, 1]) {
        positions.push(cx + side.x * w * 0.5 * sgn, cy, cz + side.z * w * 0.5 * sgn);
        normals.push(n.x, n.y, n.z);
        const shade = (0.32 + 0.68 * Math.pow(t, 0.75)) * tone;
        colors.push(shade, shade, shade);
        bladeAttr.push(t);
      }
    }
    for (let s = 0; s < segments; s++) {
      const i0 = baseIdx + s * 2;
      indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aBlade', new THREE.Float32BufferAttribute(bladeAttr, 1));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Полевой цветок: тонкий стебель + плоская пятилепестковая головка (цвет задаётся instanceColor).
 */
export function createWildflowerGeometry() {
  const positions = [];
  const normals = [];
  const colors = [];
  const bladeAttr = [];
  const indices = [];
  const pushV = (x, y, z, nx, ny, nz, c, t) => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    colors.push(c[0], c[1], c[2]);
    bladeAttr.push(t);
    return positions.length / 3 - 1;
  };
  const stems = [
    { x: 0, z: 0, h: 1.0 },
    { x: 0.16, z: 0.06, h: 0.78 },
    { x: -0.1, z: 0.14, h: 0.66 }
  ];
  const stemCol = [0.28, 0.42, 0.2];
  stems.forEach((st, si) => {
    const w = 0.018;
    const a = pushV(st.x - w, 0, st.z, 0, 1, 0, stemCol, 0);
    const b = pushV(st.x + w, 0, st.z, 0, 1, 0, stemCol, 0);
    const c = pushV(st.x - w * 0.6, st.h, st.z, 0, 1, 0, stemCol, 1);
    const d = pushV(st.x + w * 0.6, st.h, st.z, 0, 1, 0, stemCol, 1);
    indices.push(a, b, c, b, d, c);
    // Головка цветка: центр (жёлтый) + 10 лепестковых треугольников (белые → тонируются instanceColor)
    const petals = 10;
    const r = 0.11 + si * 0.01;
    const center = pushV(st.x, st.h + 0.01, st.z, 0, 1, 0, [1.0, 0.86, 0.32], 1);
    const ring = [];
    for (let p = 0; p < petals; p++) {
      const pa = (p / petals) * Math.PI * 2;
      const rr = p % 2 === 0 ? r : r * 0.62;
      ring.push(pushV(st.x + Math.cos(pa) * rr, st.h - 0.012, st.z + Math.sin(pa) * rr, 0, 1, 0, [1, 1, 1], 1));
    }
    for (let p = 0; p < petals; p++) {
      indices.push(center, ring[(p + 1) % petals], ring[p]);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aBlade', new THREE.Float32BufferAttribute(bladeAttr, 1));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Материал луга: ветер считается в мировых координатах после instanceMatrix,
 * поэтому все травинки клонятся в одну сторону волнами порывов, как на настоящем горном склоне.
 */
export function createGrassMeadowMaterial({ clippingPlanes = null, windStrength = 1.0, roughness = 0.82 } = {}) {
  const uniforms = {
    uFoliageTime: { value: 0.0 },
    uGrassWind: { value: windStrength }
  };
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness,
    metalness: 0.0,
    clippingPlanes: clippingPlanes || undefined
  });
  mat.userData.foliageUniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFoliageTime = uniforms.uFoliageTime;
    shader.uniforms.uGrassWind = uniforms.uGrassWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aBlade;
        uniform float uFoliageTime;
        uniform float uGrassWind;
        varying float vGrassTip;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelMatrix * mvPosition;
        {
          vec2 wp2 = mvPosition.xz;
          float gustWave = sin(uFoliageTime * 1.05 - wp2.x * 0.42 - wp2.y * 0.18) * 0.5 + 0.5;
          float gust2 = sin(uFoliageTime * 0.47 + wp2.y * 0.31 + wp2.x * 0.07) * 0.5 + 0.5;
          float flutter = sin(uFoliageTime * 4.2 + wp2.x * 7.3 + wp2.y * 5.1 + position.x * 21.0);
          float tip = aBlade * aBlade;
          float bendAmt = tip * (0.035 + 0.075 * gustWave * (0.6 + 0.4 * gust2)) * uGrassWind;
          mvPosition.x += bendAmt * (1.0 + 0.22 * flutter);
          mvPosition.z += bendAmt * 0.38 * (0.6 + 0.4 * flutter);
          mvPosition.y -= bendAmt * bendAmt * 2.6;
        }
        vGrassTip = aBlade;
        mvPosition = viewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vGrassTip;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Тёплое просвечивание кончиков альпийских травинок на солнце (subsurface)
        totalEmissiveRadiance += diffuseColor.rgb * vec3(0.16, 0.20, 0.06) * smoothstep(0.45, 1.0, vGrassTip);`
      );
  };
  mat.customProgramCacheKey = () => `imamat_grass_meadow_${clippingPlanes ? 'clip' : 'full'}_v3`;
  return mat;
}

const DEFAULT_LUSH = ['#65943c', '#74a246', '#598836', '#7ea94d', '#507f33', '#88ad54'];
const DEFAULT_DRY = ['#c4b668', '#b5a55c', '#a99a54', '#cfc074'];
const FLOWER_COLORS = ['#f8f6f0', '#fffdf5', '#ffdc4e', '#a584e4', '#8296f0', '#e85042', '#f4a4c8'];

/**
 * Засеивает луг по рельефу: пропускает крутые скалы, воду, тропы и зоны построек,
 * группирует траву в естественные куртины и чередует сочные и выгоревшие пятна.
 */
export function scatterGrassMeadow({
  sampleHeightAt,
  halfW,
  halfD,
  centerX = 0,
  centerZ = 0,
  count = 9000,
  minY = -Infinity,
  maxY = Infinity,
  maxGradient = 0.95,
  exclude = null,
  scaleMin = 0.16,
  scaleMax = 0.32,
  dryness = 0.32,
  lushPalette = DEFAULT_LUSH,
  dryPalette = DEFAULT_DRY,
  flowerRatio = 0.05,
  seed = 1,
  clippingPlanes = null,
  windStrength = 1.0,
  isMobile = false
}) {
  const tuftGeo = createGrassTuftGeometry(isMobile ? { blades: 5, segments: 3 } : { blades: 7, segments: 4 });
  const flowerGeo = createWildflowerGeometry();
  const material = createGrassMeadowMaterial({ clippingPlanes, windStrength });
  const effCount = Math.max(1, Math.round(count * (isMobile ? 0.42 : 1)));

  const placements = [];
  const flowerPlacements = [];
  const tmpCol = new THREE.Color();
  const dryCol = new THREE.Color();
  const eps = 0.14;
  const maxAttempts = effCount * 4;

  for (let i = 0; i < maxAttempts && placements.length < effCount; i++) {
    const rx = hash1(i * 1.618 + seed * 31.7);
    const rz = hash1(i * 2.414 + seed * 17.3 + 0.5);
    const x = centerX - halfW + rx * halfW * 2;
    const z = centerZ - halfD + rz * halfD * 2;

    // Естественные плотные куртины без «лысых» проплешин на пологих склонах
    const clump = fbm(x * 0.28 + seed, z * 0.28 - seed);
    if (hash1(i * 3.7 + seed) > 0.48 + clump * 0.65) continue;
    if (exclude && exclude(x, z)) continue;

    const y = sampleHeightAt(x, z);
    if (!(y > minY && y < maxY)) continue;
    const gx = (sampleHeightAt(x + eps, z) - sampleHeightAt(x - eps, z)) / (eps * 2);
    const gz = (sampleHeightAt(x, z + eps) - sampleHeightAt(x, z - eps)) / (eps * 2);
    const grad = Math.hypot(gx, gz);
    if (grad > maxGradient) continue;

    const slopeThin = 1 - Math.min(1, grad / maxGradient) * 0.45;
    const s = (scaleMin + (scaleMax - scaleMin) * hash1(i * 5.1 + seed)) * (0.72 + 0.5 * clump) * slopeThin;
    const dryN = fbm(x * 0.11 + 7.3 + seed, z * 0.11 - 2.1);
    const dryMix = Math.min(1, Math.max(0, (dryN - (1 - dryness)) * 3.2 + hash1(i * 9.7) * 0.18));
    tmpCol.set(lushPalette[Math.floor(hash1(i * 7.3 + seed) * lushPalette.length) % lushPalette.length]);
    dryCol.set(dryPalette[Math.floor(hash1(i * 8.9 + seed) * dryPalette.length) % dryPalette.length]);
    tmpCol.lerp(dryCol, dryMix);
    const shadeJitter = 0.86 + hash1(i * 11.1) * 0.24;
    tmpCol.multiplyScalar(shadeJitter);
    placements.push({ x, y: y - 0.012, z, s, rot: hash1(i * 13.3) * Math.PI * 2, r: tmpCol.r, g: tmpCol.g, b: tmpCol.b });

    if (flowerRatio > 0 && hash1(i * 17.9 + seed) < flowerRatio * (0.4 + clump) && dryMix < 0.6) {
      tmpCol.set(FLOWER_COLORS[Math.floor(hash1(i * 19.3) * FLOWER_COLORS.length) % FLOWER_COLORS.length]);
      flowerPlacements.push({
        x: x + (hash1(i * 23.1) - 0.5) * 0.2,
        y: y - 0.01,
        z: z + (hash1(i * 29.7) - 0.5) * 0.2,
        s: s * (0.62 + hash1(i * 31.3) * 0.35),
        rot: hash1(i * 37.1) * Math.PI * 2,
        r: tmpCol.r,
        g: tmpCol.g,
        b: tmpCol.b
      });
    }
  }

  const group = new THREE.Group();
  group.name = 'imamat_grass_meadow';
  const dummy = new THREE.Object3D();

  const grassMesh = new THREE.InstancedMesh(tuftGeo, material, Math.max(1, placements.length));
  grassMesh.receiveShadow = true;
  grassMesh.castShadow = false;
  grassMesh.frustumCulled = false;
  placements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.set(p.s, p.s * (0.85 + (idx % 5) * 0.08), p.s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(idx, dummy.matrix);
    tmpCol.setRGB(p.r, p.g, p.b);
    grassMesh.setColorAt(idx, tmpCol);
  });
  grassMesh.count = placements.length;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  group.add(grassMesh);

  let flowerMesh = null;
  if (flowerPlacements.length > 0) {
    flowerMesh = new THREE.InstancedMesh(flowerGeo, material, flowerPlacements.length);
    flowerMesh.receiveShadow = true;
    flowerMesh.frustumCulled = false;
    flowerPlacements.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(idx, dummy.matrix);
      tmpCol.setRGB(p.r, p.g, p.b);
      flowerMesh.setColorAt(idx, tmpCol);
    });
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    group.add(flowerMesh);
  }

  return {
    group,
    grassMesh,
    flowerMesh,
    material,
    tuftCount: placements.length,
    flowerCount: flowerPlacements.length,
    dispose() {
      tuftGeo.dispose();
      flowerGeo.dispose();
      material.dispose();
      grassMesh.dispose();
      if (flowerMesh) flowerMesh.dispose();
    }
  };
}

export function updateGrassMeadow(meadow, elapsed, windBoost = 1.0) {
  if (!meadow?.material?.userData?.foliageUniforms) return;
  meadow.material.userData.foliageUniforms.uFoliageTime.value = elapsed;
  meadow.material.userData.foliageUniforms.uGrassWind.value = windBoost;
}
