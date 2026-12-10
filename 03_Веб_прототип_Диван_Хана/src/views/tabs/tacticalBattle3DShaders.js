// Шейдеры, высокодетальная интерполяция рельефа NASA SRTM, CC0 фотограмметрия (Albedo/Normal/ARM),
// бесшовный внешний горный пояс и реальное облачное небо для тактических 3D-полей сражений
import * as THREE from 'three';
import { decodeSrtmHeightGrid } from '../../data/srtmReal3DData.js';
import { AKHULGO_REAL_GEODATA, decodeAkhulgoRealDem } from '../../data/akhulgoRealGeoData.js';
import { decodeGunibRealDem } from '../../data/gunibRealGeoData.js';
import { SALTY_REAL_GEODATA, decodeSaltyRealDem } from '../../data/saltyRealGeoData.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function hash2D(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function ridgedFbm(x, z) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < 4; i++) {
    const n = 1.0 - Math.abs(noise2D(x * freq, z * freq) * 2.0 - 1.0);
    sum += n * n * amp;
    freq *= 2.12;
    amp *= 0.48;
  }
  return sum;
}

let cachedFallbackTex = null;
function getNeutralFallbackTexture() {
  if (cachedFallbackTex) return cachedFallbackTex;
  const data = new Uint8Array([128, 128, 255, 255]);
  const tx = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tx.needsUpdate = true;
  cachedFallbackTex = tx;
  return tx;
}

function buildSatAndMaskTextures({ maskArr, maskGrid, satRgb, satGrid, heightNormArr = null }) {
  const satRgba = new Uint8Array(satGrid * satGrid * 4);
  for (let i = 0; i < satGrid * satGrid; i++) {
    satRgba[i * 4] = satRgb[i * 3];
    satRgba[i * 4 + 1] = satRgb[i * 3 + 1];
    satRgba[i * 4 + 2] = satRgb[i * 3 + 2];
    satRgba[i * 4 + 3] = 255;
  }
  const satTex = new THREE.DataTexture(satRgba, satGrid, satGrid, THREE.RGBAFormat);
  satTex.colorSpace = THREE.SRGBColorSpace;
  satTex.minFilter = THREE.LinearFilter;
  satTex.magFilter = THREE.LinearFilter;
  satTex.wrapS = THREE.ClampToEdgeWrapping;
  satTex.wrapT = THREE.ClampToEdgeWrapping;
  satTex.flipY = false;
  satTex.needsUpdate = true;

  const maskRgba = new Uint8Array(maskGrid * maskGrid * 4);
  for (let i = 0; i < maskGrid * maskGrid; i++) {
    const v = maskArr[i];
    const hByte = heightNormArr ? Math.round(Math.max(0, Math.min(1, heightNormArr[i])) * 255) : v;
    maskRgba[i * 4] = v;
    maskRgba[i * 4 + 1] = hByte;
    maskRgba[i * 4 + 2] = v;
    maskRgba[i * 4 + 3] = 255;
  }
  const maskTex = new THREE.DataTexture(maskRgba, maskGrid, maskGrid, THREE.RGBAFormat);
  maskTex.minFilter = THREE.LinearFilter;
  maskTex.magFilter = THREE.LinearFilter;
  maskTex.wrapS = THREE.ClampToEdgeWrapping;
  maskTex.wrapT = THREE.ClampToEdgeWrapping;
  maskTex.flipY = false;
  maskTex.needsUpdate = true;

  return { satTex, maskTex };
}

/**
 * Создаёт GPU-текстуры для 1:1 геодезической модели Ахульго:
 *  - satTex (65×65 sRGB): реальный очищенный спутниковый цвет ESRI World Imagery
 *  - riverDistTex (129×129 Linear): точное поле расстояний до реальной подковы Андийского Койсу
 */
export function createAkhulgoGeoTextures() {
  const { gridSize: rN, riverDist, satTintGrid: sN, satRgb } = decodeAkhulgoRealDem();
  const { satTex, maskTex: riverDistTex } = buildSatAndMaskTextures({
    maskArr: riverDist,
    maskGrid: rN,
    satRgb,
    satGrid: sN
  });
  return { satTex, riverDistTex };
}

/**
 * Создаёт GPU-текстуры для 1:1 геодезической модели плато Верхний Гуниб (1859):
 *  - satTex (65×65 sRGB): реальный спутниковый ортофотоснимок ESRI
 *  - mesaMaskTex (129×129 Linear): точная маска клиновидного плато-крепости (для 360° моря облаков)
 */
export function createGunibGeoTextures() {
  const { gridSize: mN, heights, mesaMask, satTintGrid: sN, satRgb } = decodeGunibRealDem();
  const { satTex, maskTex: mesaMaskTex } = buildSatAndMaskTextures({
    maskArr: mesaMask,
    maskGrid: mN,
    satRgb,
    satGrid: sN,
    heightNormArr: heights
  });
  return { satTex, mesaMaskTex };
}

/**
 * Создаёт GPU-текстуры для 1:1 геодезической модели аула Салты и Салтинской теснины (1847):
 *  - satTex (65×65 sRGB): реальный спутниковый ортофотоснимок ESRI
 *  - riverDistTex (129×129 Linear): точное поле расстояний до реального русла реки Салтинки
 */
export function createSaltyGeoTextures() {
  const { gridSize: rN, riverDist, satTintGrid: sN, satRgb } = decodeSaltyRealDem();
  const { satTex, maskTex: riverDistTex } = buildSatAndMaskTextures({
    maskArr: riverDist,
    maskGrid: rN,
    satRgb,
    satGrid: sN
  });
  return { satTex, riverDistTex };
}

/**
 * Повышает детализацию 16-битной спутниковой матрицы NASA SRTM (65x65 -> 176x176,
 * а для Ахульго 1839 и Салты 1847 — реальные 129x129 геодезические DEM-модели с подлинными руслами рек)
 * с бикубической сплайн-интерполяцией Катмулла-Рома и скальной микро-эрозией.
 */
export function buildHighResBattleHeightfield(terrainId, targetGrid = 176) {
  const isAkhulgoReal = terrainId === 'akhulgo_1839';
  const isSaltyReal = terrainId === 'salty_1847';
  const isRealGeoCanyon = isAkhulgoReal || isSaltyReal;
  const decoded = isAkhulgoReal
    ? decodeAkhulgoRealDem()
    : isSaltyReal
      ? decodeSaltyRealDem()
      : decodeSrtmHeightGrid(terrainId);
  const srcN = decoded.gridSize;
  const srcH = decoded.heights;
  const isForestDefile = terrainId === 'dargo_1845';
  const heightScale = isAkhulgoReal
    ? AKHULGO_REAL_GEODATA.heightScale
    : isSaltyReal
      ? SALTY_REAL_GEODATA.heightScale
      : isForestDefile
        ? 7.8
        : terrainId === 'gunib_1859'
          ? 10.6
          : 9.8;
  const waterY = isAkhulgoReal
    ? AKHULGO_REAL_GEODATA.waterNorm * heightScale
    : isSaltyReal
      ? SALTY_REAL_GEODATA.waterNorm * heightScale
      : 1.08;

  const getSrc = (gx, gz) => {
    const cx = Math.max(0, Math.min(srcN - 1, gx));
    const cz = Math.max(0, Math.min(srcN - 1, gz));
    return srcH[cz * srcN + cx] ?? 0.4;
  };

  const sampleBicubicNorm = (u, v) => {
    const fx = u * (srcN - 1);
    const fz = v * (srcN - 1);
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;

    const col = [0, 0, 0, 0];
    for (let dz = -1; dz <= 2; dz++) {
      col[dz + 1] = catmullRom(
        getSrc(ix - 1, iz + dz),
        getSrc(ix, iz + dz),
        getSrc(ix + 1, iz + dz),
        getSrc(ix + 2, iz + dz),
        tx
      );
    }
    const minClamp = isRealGeoCanyon ? 0.0 : 0.02;
    return Math.max(minClamp, Math.min(1.04, catmullRom(col[0], col[1], col[2], col[3], tz)));
  };

  const outHeights = new Float32Array(targetGrid * targetGrid);

  for (let gz = 0; gz < targetGrid; gz++) {
    const v = gz / (targetGrid - 1);
    const wz = -17 + v * 34;
    for (let gx = 0; gx < targetGrid; gx++) {
      const u = gx / (targetGrid - 1);
      const wx = -17 + u * 34;

      let h = sampleBicubicNorm(u, v) * heightScale;

      if (isRealGeoCanyon) {
        // Для 1:1 Ахульго и Салты сохраняем подлинную спутниковую геометрию каньонов и утёсов,
        // добавляя лишь тонкий скальный микрорельеф известняка строго выше уреза воды.
        const aboveWater = Math.max(0, Math.min(1, (h - (waterY + 0.55)) / 2.2));
        const cragDetail = (ridgedFbm(wx * 0.48 + 2.3, wz * 0.48 - 1.9) - 0.44) * (isSaltyReal ? 0.26 : 0.34);
        const fineLimestone = (noise2D(wx * 1.65, wz * 1.65) - 0.5) * 0.12;
        h += (cragDetail + fineLimestone) * aboveWater;
        outHeights[gz * targetGrid + gx] = Math.max(0.14, h);
        continue;
      }

      const ridgeDetail = (ridgedFbm(wx * 0.28 + 3.1, wz * 0.28 - 1.7) - 0.45) * 0.62;
      const fineCrag = (noise2D(wx * 1.15, wz * 1.15) - 0.5) * 0.18;
      const heightFactor = Math.max(0, Math.min(1, (h - 1.5) / 5.0));
      h += (ridgeDetail + fineCrag) * heightFactor;

      if (!isForestDefile) {
        const riverCenter = 0.45 + Math.sin(wz * 0.22) * 1.05;
        const distToRiver = Math.abs(wx - riverCenter);
        if (distToRiver < 2.6) {
          const carve = Math.cos((distToRiver / 2.6) * (Math.PI * 0.5));
          h = Math.min(h, 0.72 + (1 - carve * carve) * Math.max(0.5, h - 0.72));
        }
      }

      const distRedoubt = Math.hypot((wx - 7.8) * 0.85, wz * 0.62);
      if (distRedoubt < 2.9 && !isForestDefile) {
        const flatBlend = Math.max(0, 1 - distRedoubt / 2.9);
        const targetPad = sampleBicubicNorm((7.8 + 17) / 34, 0.5) * heightScale;
        h = h * (1 - flatBlend * 0.68) + targetPad * (flatBlend * 0.68);
      }

      const distCitadel = Math.hypot((wx + 5.5) * 0.9, (wz + 0.3) * 0.75);
      if (distCitadel < 2.4 && !isForestDefile) {
        const cBlend = Math.max(0, 1 - distCitadel / 2.4);
        const targetCit = sampleBicubicNorm((-5.5 + 17) / 34, (-0.3 + 17) / 34) * heightScale + 0.32;
        h = h * (1 - cBlend * 0.62) + targetCit * (cBlend * 0.62);
      }

      outHeights[gz * targetGrid + gx] = Math.max(0.38, h);
    }
  }

  const sampleHeightAt = (wx, wz) => {
    const u = Math.max(0, Math.min(1, (wx + 17) / 34));
    const v = Math.max(0, Math.min(1, (wz + 17) / 34));
    const fx = u * (targetGrid - 1);
    const fz = v * (targetGrid - 1);
    const ix = Math.min(targetGrid - 2, Math.floor(fx));
    const iz = Math.min(targetGrid - 2, Math.floor(fz));
    const tx = fx - ix;
    const tz = fz - iz;
    const h00 = outHeights[iz * targetGrid + ix];
    const h10 = outHeights[iz * targetGrid + ix + 1];
    const h01 = outHeights[(iz + 1) * targetGrid + ix];
    const h11 = outHeights[(iz + 1) * targetGrid + ix + 1];
    const hx0 = h00 + (h10 - h00) * tx;
    const hx1 = h01 + (h11 - h01) * tx;
    return hx0 + (hx1 - hx0) * tz;
  };

  return {
    gridSize: targetGrid,
    heights: outHeights,
    heightScale,
    isForestDefile,
    isAkhulgoReal,
    isSaltyReal,
    waterY,
    sampleHeightAt
  };
}

/**
 * Подключает к MeshStandardMaterial трипланарный PBR-шейдер горного поля боя
 * с реальными скан-текстурами CC0 фотограмметрии (скалы, дёрн, грязь, нормали, шероховатость).
 */
export function applyBattleTerrainPBRShader(
  material,
  {
    heightScale = 9.8,
    isForest = false,
    isAkhulgo = false,
    isSaltyReal = false,
    isGunibReal = false,
    geoWorldSpan = 34.0,
    geoSatTex = null,
    geoRiverDistTex = null,
    akhulgoSatTex = null,
    akhulgoRiverDistTex = null,
    waterY = 1.08,
    pbrPack = null
  } = {}
) {
  const fb = getNeutralFallbackTexture();
  const hasMaps = pbrPack ? 1.0 : 0.0;
  const activeSatTex = geoSatTex || akhulgoSatTex || null;
  const activeRiverDistTex = geoRiverDistTex || akhulgoRiverDistTex || null;
  const geoMode = isAkhulgo ? 1.0 : isSaltyReal ? 2.0 : isGunibReal ? 3.0 : 0.0;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHeightScale = { value: heightScale };
    shader.uniforms.uIsForest = { value: isForest ? 1.0 : 0.0 };
    shader.uniforms.uGeoMode = { value: geoMode };
    shader.uniforms.uGeoSpan = { value: geoWorldSpan };
    shader.uniforms.uWaterY = { value: waterY };
    shader.uniforms.uHasAkhulgoSat = { value: activeSatTex ? 1.0 : 0.0 };
    shader.uniforms.uAkhulgoSat = { value: activeSatTex || fb };
    shader.uniforms.uAkhulgoRiverDist = { value: activeRiverDistTex || fb };
    shader.uniforms.uHasPbrMaps = { value: hasMaps };
    shader.uniforms.uRockDiff = { value: pbrPack?.rockDiff || fb };
    shader.uniforms.uRockNor = { value: pbrPack?.rockNor || fb };
    shader.uniforms.uRockArm = { value: pbrPack?.rockArm || fb };
    shader.uniforms.uGrassDiff = { value: pbrPack?.grassDiff || fb };
    shader.uniforms.uGrassNor = { value: pbrPack?.grassNor || fb };
    shader.uniforms.uMudDiff = { value: pbrPack?.mudDiff || fb };
    shader.uniforms.uMudNor = { value: pbrPack?.mudNor || fb };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBattleWorldPos;
        varying vec3 vBattleObjNormal;
        varying vec3 vBattleViewX;
        varying vec3 vBattleViewY;
        varying vec3 vBattleViewZ;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBattleWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vBattleObjNormal = normalize(mat3(modelMatrix) * normal);
        vBattleViewX = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vBattleViewY = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vBattleViewZ = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHeightScale;
        uniform float uIsForest;
        uniform float uGeoMode;
        uniform float uGeoSpan;
        uniform float uWaterY;
        uniform float uHasAkhulgoSat;
        uniform sampler2D uAkhulgoSat;
        uniform sampler2D uAkhulgoRiverDist;
        uniform float uHasPbrMaps;
        uniform sampler2D uRockDiff;
        uniform sampler2D uRockNor;
        uniform sampler2D uRockArm;
        uniform sampler2D uGrassDiff;
        uniform sampler2D uGrassNor;
        uniform sampler2D uMudDiff;
        uniform sampler2D uMudNor;
        varying vec3 vBattleWorldPos;
        varying vec3 vBattleObjNormal;
        varying vec3 vBattleViewX;
        varying vec3 vBattleViewY;
        varying vec3 vBattleViewZ;

        float bHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float bNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(bHash(i), bHash(i + vec2(1.0, 0.0)), u.x),
            mix(bHash(i + vec2(0.0, 1.0)), bHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float bFbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * bNoise(p);
            p = rot * p * 2.07;
            a *= 0.5;
          }
          return v;
        }
        float triplanarRock(vec3 wp, vec3 wn) {
          vec3 bw = pow(abs(wn), vec3(4.0));
          bw /= max(0.0001, bw.x + bw.y + bw.z);
          float sx = bFbm(vec2(wp.z * 0.85, wp.y * 1.45));
          float sy = bFbm(wp.xz * 0.75);
          float sz = bFbm(vec2(wp.x * 0.85, wp.y * 1.45));
          return sx * bw.x + sy * bw.y + sz * bw.z;
        }
        vec3 sampleDualScaleColor(sampler2D tex, vec2 uv) {
          vec3 a = texture2D(tex, uv).rgb;
          vec2 uvRot = mat2(0.8, -0.6, 0.6, 0.8) * (uv * 0.37) + vec2(0.41, 0.17);
          vec3 b = texture2D(tex, uvRot).rgb;
          vec3 c = texture2D(tex, uv * 2.45 + vec2(0.63, 0.29)).rgb;
          float mixW = smoothstep(0.24, 0.76, bNoise(uv * 0.42));
          return mix(mix(a, b, mixW), c, 0.28);
        }
        vec2 sampleDualScaleNormalXY(sampler2D norTex, vec2 uv) {
          vec2 a = texture2D(norTex, uv).xy * 2.0 - 1.0;
          vec2 uvRot = mat2(0.8, -0.6, 0.6, 0.8) * (uv * 0.37) + vec2(0.41, 0.17);
          vec2 b = texture2D(norTex, uvRot).xy * 2.0 - 1.0;
          vec2 bUnrot = mat2(0.8, 0.6, -0.6, 0.8) * b;
          vec2 c = texture2D(norTex, uv * 2.85 + vec2(0.19, 0.47)).xy * 2.0 - 1.0;
          float mixW = smoothstep(0.24, 0.76, bNoise(uv * 0.42));
          return mix(mix(a, bUnrot, mixW), c, 0.35);
        }
        vec3 sampleTriplanarColor(sampler2D tex, vec3 wp, vec3 wn, float sc) {
          vec3 bw = pow(abs(wn), vec3(4.0));
          bw /= max(0.0001, bw.x + bw.y + bw.z);
          vec3 cx = texture2D(tex, vec2(wp.z * sc, wp.y * sc)).rgb;
          vec3 cy = texture2D(tex, wp.xz * sc).rgb;
          vec3 cz = texture2D(tex, vec2(wp.x * sc, wp.y * sc)).rgb;
          return cx * bw.x + cy * bw.y + cz * bw.z;
        }
        vec3 sampleTriplanarWorldBump(sampler2D norTex, vec3 wp, vec3 wn, float sc) {
          vec3 bw = pow(abs(wn), vec3(4.0));
          bw /= max(0.0001, bw.x + bw.y + bw.z);
          vec2 nx = texture2D(norTex, vec2(wp.z * sc, wp.y * sc)).xy * 2.0 - 1.0;
          vec2 ny = texture2D(norTex, wp.xz * sc).xy * 2.0 - 1.0;
          vec2 nz = texture2D(norTex, vec2(wp.x * sc, wp.y * sc)).xy * 2.0 - 1.0;
          vec3 wx = vec3(0.0, nx.y, nx.x);
          vec3 wy = vec3(ny.x, 0.0, -ny.y);
          vec3 wz = vec3(nz.x, nz.y, 0.0);
          return wx * bw.x + wy * bw.y + wz * bw.z;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `
        vec3 wp = vBattleWorldPos;
        vec3 wn = normalize(vBattleObjNormal);
        float slope = 1.0 - clamp(wn.y, 0.0, 1.0);
        float hNorm = clamp(wp.y / max(1.0, uHeightScale), 0.0, 1.15);

        float macroN = bFbm(wp.xz * 0.18);
        float detailN = bFbm(wp.xz * 1.15);
        float fineN = bNoise(wp.xz * 4.8);
        float microN = bNoise(wp.xz * 14.5 + vec2(3.7, -2.1));
        float rockPattern = triplanarRock(wp, wn);

        vec3 lushGrass = mix(vec3(0.17, 0.28, 0.11), vec3(0.30, 0.39, 0.16), macroN);
        vec3 cliffCol = mix(vec3(0.24, 0.22, 0.19), vec3(0.54, 0.48, 0.39), smoothstep(0.20, 0.80, rockPattern));
        vec3 mudEarth = mix(vec3(0.24, 0.18, 0.12), vec3(0.37, 0.29, 0.21), detailN);
        float rockAO = 1.0;

        if (uHasPbrMaps > 0.5) {
          vec3 scanGrass = mix(
            sampleDualScaleColor(uGrassDiff, wp.xz * 0.24),
            sampleDualScaleColor(uGrassDiff, wp.xz * 0.78 + vec2(0.37, 0.61)),
            0.34
          );
          vec3 scanMud = mix(
            sampleDualScaleColor(uMudDiff, wp.xz * 0.28),
            sampleDualScaleColor(uMudDiff, wp.xz * 0.82 + vec2(0.23, 0.51)),
            0.34
          );
          vec3 scanRock = mix(
            sampleTriplanarColor(uRockDiff, wp, wn, 0.26),
            sampleTriplanarColor(uRockDiff, wp + vec3(2.9, 1.4, 3.7), wn, 0.86),
            0.38
          );
          vec3 rockArmVal = sampleTriplanarColor(uRockArm, wp, wn, 0.30);
          rockAO = mix(0.56, 1.12, rockArmVal.r);

          // Подгоняем оттенок фотосканов под Кавказ: живой альпийский дёрн, микрозерно и слоистый дагестанский известняк
          lushGrass = mix(scanGrass * vec3(0.92, 1.04, 0.78), scanGrass * vec3(1.06, 1.02, 0.74), macroN * 0.65);
          lushGrass *= (0.86 + 0.28 * microN);
          if (uIsForest > 0.5) {
            lushGrass = mix(scanGrass * vec3(0.80, 0.96, 0.68), scanMud * vec3(0.90, 0.94, 0.78), macroN * 0.38);
            lushGrass *= (0.85 + 0.28 * microN);
          }
          cliffCol = mix(scanRock * vec3(0.94, 0.88, 0.80), scanRock * vec3(1.22, 1.13, 0.98), macroN);
          cliffCol *= (0.84 + 0.32 * smoothstep(0.18, 0.82, fineN * 0.55 + microN * 0.45));
          mudEarth = scanMud * vec3(0.96, 0.89, 0.80) * (0.86 + 0.28 * microN);
        }

        float turfDetail = clamp(dot(lushGrass, vec3(0.299, 0.587, 0.114)) / max(0.08, 0.24), 0.58, 1.48);
        float rockDetail = clamp(dot(cliffCol, vec3(0.299, 0.587, 0.114)) / max(0.08, 0.28), 0.55, 1.50);

        // Выразительные слоистые известняковые пласты Дагестана на отвесных стенах ущелий и плато Гуниб
        float steepCliff = smoothstep(0.34, 0.72, slope);
        float strataCoord = wp.y * 2.15 + bFbm(wp.xz * 0.26) * 2.4 + (wp.x * 0.08 - wp.z * 0.06);
        float strataWave = sin(strataCoord * 3.14159) * 0.5 + 0.5;
        float strataFissure = pow(1.0 - abs(fract(strataCoord * 0.85) * 2.0 - 1.0), 7.5);
        float vertWeather = smoothstep(0.25, 0.82, bFbm(vec2(wp.x * 0.95 + wp.z * 0.85, wp.y * 0.22)));
        vec3 paleLimestone = mix(vec3(0.38, 0.34, 0.29), vec3(0.62, 0.56, 0.47), strataWave);
        paleLimestone = mix(paleLimestone, vec3(0.26, 0.24, 0.22), vertWeather * 0.36);
        paleLimestone *= (1.0 - strataFissure * 0.38);
        cliffCol = mix(cliffCol, paleLimestone * (0.86 + 0.26 * microN), steepCliff * 0.50);

        float screeApron = smoothstep(0.13, 0.24, slope) * (1.0 - smoothstep(0.30, 0.44, slope));
        float wetBase = (1.0 - smoothstep(uWaterY - 0.05, uWaterY + 1.05, wp.y)) * (1.0 - uIsForest * 0.4);
        float ridgeSun = smoothstep(0.45, 0.85, hNorm) * smoothstep(0.22, 0.58, slope) * clamp(wn.y * 0.5 + 0.5, 0.0, 1.0);

        vec3 col = lushGrass;
        if (uGeoMode > 0.5) {
          // 1:1 реальная спутниковая геология Дагестана (линейное PBR-пространство!):
          // uGeoMode == 1: Ахульго 1839 | uGeoMode == 2: Салты 1847 | uGeoMode == 3: Верхний Гуниб 1859
          float halfSpan = uGeoSpan * 0.5;
          vec2 geoUv = clamp((wp.xz + vec2(halfSpan)) / max(1.0, uGeoSpan), 0.0, 1.0);
          float inGeo = smoothstep(halfSpan + 0.4, halfSpan - 0.8, abs(wp.x)) *
                        smoothstep(halfSpan + 0.4, halfSpan - 0.8, abs(wp.z));

          float strataWarp = bFbm(wp.xz * 0.22 + vec2(1.4, -2.1)) * 2.4 + bFbm(wp.xz * 0.72) * 0.85;
          float geoStrata = uGeoMode > 2.5
            ? (wp.y * 1.65 + wp.x * 0.08 - wp.z * 0.05 + strataWarp * 0.55)
            : (wp.y * 1.45 + wp.x * 0.36 - wp.z * 0.24 + strataWarp);
          float geoWave = smoothstep(0.15, 0.85, sin(geoStrata * 3.14159) * 0.5 + 0.5);
          float geoCrack = pow(1.0 - abs(fract(geoStrata * 0.65) * 2.0 - 1.0), 8.5);

          // Подлинные линейные альбедо дагестанского известняка и сланца (0.07–0.28 linear!)
          vec3 darkSlate = uGeoMode > 1.5 && uGeoMode < 2.5
            ? vec3(0.072, 0.082, 0.092)   // сине-серый сланцевый обрыв Салтинской теснины
            : vec3(0.082, 0.078, 0.070);
          vec3 warmLimestone = uGeoMode > 2.5
            ? vec3(0.325, 0.262, 0.195)   // палево-терракотовая корона плато Верхний Гуниб
            : uGeoMode > 1.5
              ? vec3(0.268, 0.246, 0.204) // светло-кремовый известняк Салты
              : vec3(0.255, 0.222, 0.175);
          vec3 geoRock = mix(darkSlate, warmLimestone, 0.34 + 0.56 * geoWave);
          if (uGeoMode > 2.5) {
            // На Верхнем Гунибе верхний венец плато — мощная светлая известняковая стена над тёмными сланцами долины
            float capBand = smoothstep(2.4, 5.2, wp.y);
            geoRock = mix(geoRock * vec3(0.76, 0.78, 0.82), mix(geoRock, warmLimestone * 1.12, 0.42), capBand);
          }
          geoRock = mix(geoRock, vec3(0.070, 0.068, 0.064), vertWeather * 0.42);
          geoRock *= (1.0 - geoCrack * 0.38) * (0.82 + 0.32 * (fineN * 0.5 + microN * 0.5));
          vec3 scanCliffToned = cliffCol * vec3(0.56, 0.53, 0.48);
          cliffCol = mix(scanCliffToned, geoRock, 0.58);

          vec3 drySteppe = uGeoMode > 2.5
            ? mix(vec3(0.075, 0.125, 0.055), vec3(0.165, 0.175, 0.085), macroN)
            : mix(vec3(0.095, 0.105, 0.062), vec3(0.175, 0.158, 0.102), macroN);
          vec3 geoTurf = mix(lushGrass * vec3(0.64, 0.68, 0.50), drySteppe * (0.84 + 0.30 * microN), 0.50);

          if (uHasAkhulgoSat > 0.5 && inGeo > 0.01) {
            vec3 satCol = texture2D(uAkhulgoSat, geoUv).rgb;
            vec3 satGradedTurf = satCol * (uGeoMode > 2.5 ? 1.02 : 0.96) *
              mix(0.76, 1.32, clamp((turfDetail - 0.55) / 0.9, 0.0, 1.0)) *
              (0.84 + 0.32 * (detailN * 0.55 + microN * 0.45));
            vec3 satGradedCliff = satCol * mix(0.78, 1.24, clamp((rockDetail - 0.55) / 0.95, 0.0, 1.0)) *
              (0.84 + 0.30 * (fineN * 0.55 + microN * 0.45));
            geoTurf = mix(geoTurf, satGradedTurf, inGeo * (uGeoMode > 2.5 ? 0.78 : 0.72));
            cliffCol = mix(cliffCol, mix(satGradedCliff * 0.96, geoRock, 0.56), inGeo * 0.42);
          }

          float geoEarth = 0.0;
          if (uGeoMode < 1.5) {
            // Ахульго 1839: Старое/Новое Ахульго, Сурхаев, батареи Граббе
            geoEarth = clamp(
              smoothstep(2.1, 0.5, length(wp.xz - vec2(-1.53, -1.63))) * 0.55 +
              smoothstep(2.4, 0.6, length(wp.xz - vec2(3.23, -1.02))) * 0.58 +
              smoothstep(1.3, 0.35, length(wp.xz - vec2(2.31, 2.79))) * 0.48 +
              smoothstep(2.4, 0.7, length(wp.xz - vec2(-4.25, 5.17))) * 0.55 +
              smoothstep(2.2, 0.7, length(wp.xz - vec2(9.69, 3.81))) * 0.50,
              0.0,
              1.0
            );
          } else if (uGeoMode < 2.5) {
            // Салты 1847: аул Салты, блиндажный бастион Хаджи-Юсуфа, батареи Воронцова
            geoEarth = clamp(
              smoothstep(3.2, 0.8, length(wp.xz - vec2(-1.09, -0.61))) * 0.54 +
              smoothstep(2.0, 0.5, length(wp.xz - vec2(1.29, -0.41))) * 0.56 +
              smoothstep(2.8, 0.8, length(wp.xz - vec2(8.23, -1.77))) * 0.58 +
              smoothstep(2.5, 0.7, length(wp.xz - vec2(9.01, 3.91))) * 0.50,
              0.0,
              1.0
            );
          } else {
            // Верхний Гуниб 1859: Старый Гуниб и Гунибские ворота
            geoEarth = clamp(
              smoothstep(3.2, 0.8, length(wp.xz - vec2(2.64, -0.24))) * 0.44 +
              smoothstep(2.8, 0.7, length(wp.xz - vec2(13.92, 6.48))) * 0.48,
              0.0,
              1.0
            );
          }

          float geoCliffMask = smoothstep(0.18, 0.44, slope + (rockPattern - 0.5) * 0.14);
          vec3 screeRubble = mix(cliffCol * 0.86, mudEarth * 0.92, 0.35) * (0.80 + 0.40 * microN);
          col = mix(geoTurf, mudEarth * vec3(0.72, 0.66, 0.56), geoEarth * (1.0 - geoCliffMask * 0.65));
          col = mix(col, screeRubble, screeApron * 0.52);
          col = mix(col, cliffCol, geoCliffMask);

          if (uGeoMode < 2.5) {
            // Влажная галечная кромка вдоль реального русла Койсу (Ахульго) или Салтинки (Салты)
            float riverDist = texture2D(uAkhulgoRiverDist, geoUv).r * 4.08;
            float gravelBar = (1.0 - smoothstep(uWaterY + 0.04, uWaterY + 0.78, wp.y)) * smoothstep(1.9, 0.40, riverDist);
            vec3 wetCobble = mix(vec3(0.11, 0.105, 0.095), vec3(0.24, 0.22, 0.185), fineN) * (0.84 + 0.30 * microN);
            col = mix(col, wetCobble, gravelBar * 0.70 * inGeo);
          }

          float gorgeAO = mix(0.70, 1.0, smoothstep(uWaterY - 0.1, uWaterY + 3.6, wp.y));
          col *= mix(1.0, 0.76, wetBase * 0.65);
          col += vec3(0.055, 0.042, 0.025) * ridgeSun * geoCliffMask;
          col *= gorgeAO * mix(1.0, rockAO, geoCliffMask);
        } else {
          float distRedoubt = length((wp.xz - vec2(7.8, 0.0)) * vec2(0.65, 0.55));
          float distSap = exp(-pow((wp.x - 4.2) * 0.38, 2.0) - pow(wp.z * 0.55, 2.0));
          float distAul = length((wp.xz - vec2(-5.6, -0.4)) * vec2(0.6, 0.55));
          float earthMask = clamp(
            smoothstep(3.4, 1.1, distRedoubt) * 0.88 +
            distSap * 0.72 +
            smoothstep(3.6, 1.2, distAul) * 0.75,
            0.0,
            1.0
          );
          float wheelRutMask = 0.0;
          float roadPuddleMask = 0.0;
          float leafLitterMask = 0.0;
          if (uIsForest > 0.5) {
            float roadZ = sin(wp.x * 0.24) * 2.8 + cos(wp.x * 0.11) * 1.2;
            float roadDist = abs(wp.z - roadZ);
            float roadFade = smoothstep(24.0, 17.0, abs(wp.x));
            earthMask = clamp(smoothstep(2.05, 0.55, roadDist) * roadFade, 0.0, 1.0);
            wheelRutMask = exp(-pow((roadDist - 0.52) / 0.22, 2.0)) * roadFade;
            roadPuddleMask = wheelRutMask * smoothstep(0.50, 0.72, bFbm(wp.xz * 0.85 + vec2(2.3, -1.1)));
            leafLitterMask = smoothstep(2.65, 1.45, roadDist) * (1.0 - smoothstep(1.35, 0.70, roadDist)) * roadFade;
          }

          float craterField = smoothstep(0.74, 0.92, bNoise(wp.xz * 2.3 + vec2(4.1, 1.7))) *
                              smoothstep(5.5, 1.8, length(wp.xz - vec2(-2.2, 0.2)));
          mudEarth = mix(mudEarth, vec3(0.11, 0.09, 0.08), craterField * 0.75);
          if (uIsForest > 0.5) {
            mudEarth = mix(mudEarth, vec3(0.12, 0.08, 0.05) * (0.85 + 0.28 * microN), wheelRutMask * 0.82);
            mudEarth = mix(mudEarth, vec3(0.07, 0.09, 0.09), roadPuddleMask * 0.78);
          }

          float cliffMask = smoothstep(0.16, 0.38, slope + (rockPattern - 0.5) * 0.12);
          vec3 screeRubble = mix(cliffCol * 0.86, mudEarth * 0.92, 0.35) * (0.80 + 0.40 * microN);
          col = mix(lushGrass, mudEarth, earthMask * (1.0 - cliffMask * 0.55));
          if (uIsForest > 0.5) {
            vec3 leafBed = vec3(0.24, 0.16, 0.08) * (0.85 + 0.30 * microN);
            col = mix(col, leafBed, leafLitterMask * 0.62 * (1.0 - cliffMask * 0.7));
          }
          col = mix(col, screeRubble, screeApron * 0.55);
          col = mix(col, cliffCol, cliffMask);

          float shoreMask = 1.0 - smoothstep(1.12, 1.95, wp.y);
          col = mix(col, vec3(0.27, 0.25, 0.22) * (0.85 + 0.3 * fineN), shoreMask * 0.65);

          float snowMask = smoothstep(0.95, 1.15, hNorm + detailN * 0.05 - slope * 0.42) * (1.0 - uIsForest);
          col = mix(col, vec3(0.87, 0.91, 0.96), snowMask);

          float gorgeAO = mix(0.76, 1.0, smoothstep(0.8, 3.6, wp.y));
          col *= mix(1.0, 0.80, wetBase * 0.55);
          col += vec3(0.050, 0.038, 0.022) * ridgeSun * cliffMask;
          col *= gorgeAO * mix(1.0, rockAO, cliffMask);
        }

        diffuseColor.rgb = col;
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rSlope = 1.0 - clamp(normalize(vBattleObjNormal).y, 0.0, 1.0);
        float rCliff = smoothstep(0.16, 0.38, rSlope);
        float wetBand = (1.0 - smoothstep(uWaterY - 0.05, uWaterY + 1.05, vBattleWorldPos.y)) * (1.0 - uIsForest * 0.4);
        float rMicroVar = (bNoise(vBattleWorldPos.xz * 6.5) - 0.5) * 0.10;
        float rRough = 0.90;
        if (uHasPbrMaps > 0.5) {
          float rockG = sampleTriplanarColor(uRockArm, vBattleWorldPos, normalize(vBattleObjNormal), 0.28).g;
          rRough = mix(0.90, clamp(rockG * 1.06, 0.72, 0.96), rCliff);
          if (uIsForest > 0.5) {
            float roadZ = sin(vBattleWorldPos.x * 0.24) * 2.8 + cos(vBattleWorldPos.x * 0.11) * 1.2;
            float roadDistR = abs(vBattleWorldPos.z - roadZ);
            float mudW = smoothstep(2.0, 0.5, roadDistR);
            float puddleW = exp(-pow((roadDistR - 0.52) / 0.22, 2.0)) *
                            smoothstep(0.50, 0.72, bFbm(vBattleWorldPos.xz * 0.85 + vec2(2.3, -1.1)));
            rRough = mix(rRough, 0.54, mudW * 0.78);
            rRough = mix(rRough, 0.18, puddleW * 0.88);
          }
        } else {
          rRough = mix(0.90, 0.78, rCliff);
        }
        rRough = clamp(rRough + rMicroVar, 0.16, 0.97);
        rRough = mix(rRough, 0.56, wetBand * 0.65);
        roughnessFactor = rRough;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 bWn = normalize(vBattleObjNormal);
        float bSlope = 1.0 - clamp(bWn.y, 0.0, 1.0);
        float bCliff = smoothstep(0.14, 0.36, bSlope);
        vec3 worldPerturb = vec3(0.0);
        if (uHasPbrMaps > 0.5) {
          vec2 gN = mix(
            sampleDualScaleNormalXY(uGrassNor, vBattleWorldPos.xz * 0.22),
            sampleDualScaleNormalXY(uGrassNor, vBattleWorldPos.xz * 0.78 + vec2(0.31, 0.53)),
            0.35
          );
          vec2 mN = mix(
            sampleDualScaleNormalXY(uMudNor, vBattleWorldPos.xz * 0.26),
            sampleDualScaleNormalXY(uMudNor, vBattleWorldPos.xz * 0.86 + vec2(0.19, 0.41)),
            0.38
          );
          float mixMud = 0.0;
          if (uIsForest > 0.5) {
            float roadZ = sin(vBattleWorldPos.x * 0.24) * 2.8 + cos(vBattleWorldPos.x * 0.11) * 1.2;
            mixMud = smoothstep(2.05, 0.55, abs(vBattleWorldPos.z - roadZ));
          }
          vec2 flatN = mix(gN, mN, mixMud);
          vec3 flatWorld = vec3(flatN.x, 0.0, -flatN.y) * 0.48;
          vec3 cliffWorld = mix(
            sampleTriplanarWorldBump(uRockNor, vBattleWorldPos, bWn, 0.26),
            sampleTriplanarWorldBump(uRockNor, vBattleWorldPos + vec3(2.3, 1.1, 3.4), bWn, 0.92),
            0.45
          ) * 0.82;
          worldPerturb = mix(flatWorld, cliffWorld, bCliff);
        } else {
          float microH = triplanarRock(vBattleWorldPos * 2.1, bWn) * 0.35;
          worldPerturb = vec3(microH - 0.18, 0.0, microH - 0.18) * 0.14;
        }
        vec3 viewPerturb = vBattleViewX * worldPerturb.x + vBattleViewY * worldPerturb.y + vBattleViewZ * worldPerturb.z;
        normal = normalize(normal + viewPerturb);

        // Физический экранный рельеф пластов известняка Дагестана и трещин породы (dFdx/dFdy Mikkelsen surfGrad)
        float nStrataPhase = vBattleWorldPos.y * 1.95 + vBattleWorldPos.x * 0.14 - vBattleWorldPos.z * 0.11 + bFbm(vBattleWorldPos.xz * 0.26) * 2.1;
        float nStrataStep = sin(nStrataPhase * 3.14159) * 0.42;
        float nBedCrack = pow(1.0 - abs(fract(nStrataPhase * 0.65) * 2.0 - 1.0), 6.0) * 0.45;
        float nProcHeight = (nStrataStep - nBedCrack) * bCliff +
                            triplanarRock(vBattleWorldPos * 2.4, bWn) * mix(0.24, 0.55, bCliff) +
                            bNoise(vBattleWorldPos.xz * 12.5) * 0.14;
        vec3 dpdx = dFdx(vViewPosition);
        vec3 dpdy = dFdy(vViewPosition);
        float dhdx = dFdx(nProcHeight);
        float dhdy = dFdy(nProcHeight);
        vec3 r1 = cross(dpdy, normal);
        vec3 r2 = cross(normal, dpdx);
        float det = dot(dpdx, r1);
        if (abs(det) > 1e-6) {
          vec3 surfGrad = sign(det) * (dhdx * r1 + dhdy * r2);
          normal = normalize(abs(det) * normal - mix(0.10, 0.26, bCliff) * surfGrad);
        }`
      );
  };
  material.customProgramCacheKey = () =>
    `imamat_battle_pbr_${isAkhulgo ? 'akhulgo' : isSaltyReal ? 'salty' : isGunibReal ? 'gunib' : isForest ? 'forest' : 'gorge'}_${pbrPack ? 'scan' : 'proc'}_v8`;
  return material;
}

/**
 * Создаёт купол неба с реальной фотографической облачностью CC0 Pure Sky
 * и плавным переходом День / Закат / Ночь.
 */
export function createPhotorealSkyDome(pbrPack = null) {
  const fb = getNeutralFallbackTexture();
  const skyGeo = new THREE.SphereGeometry(225, 48, 28);
  const skyUniforms = {
    uSkyTex: { value: pbrPack?.skyEquirectTex || fb },
    uHasSkyTex: { value: pbrPack?.skyEquirectTex ? 1.0 : 0.0 },
    uHorizonColor: { value: new THREE.Color('#9ec2dc') },
    uTintColor: { value: new THREE.Color('#ffffff') },
    uNightFactor: { value: 0.0 }
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vSkyDir;
      void main() {
        vSkyDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uSkyTex;
      uniform float uHasSkyTex;
      uniform vec3 uHorizonColor;
      uniform vec3 uTintColor;
      uniform float uNightFactor;
      varying vec3 vSkyDir;

      float sHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 d = normalize(vSkyDir);
        float u = atan(d.z, d.x) / 6.28318530718 + 0.5;
        float v = asin(clamp(d.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
        vec3 col = uHorizonColor;
        if (uHasSkyTex > 0.5) {
          col = texture2D(uSkyTex, vec2(u, clamp(v, 0.02, 0.98))).rgb;
        } else {
          col = mix(uHorizonColor, vec3(0.14, 0.34, 0.58), smoothstep(0.0, 0.65, max(0.0, d.y)));
        }
        col *= uTintColor;

        // Звёзды ночью
        if (uNightFactor > 0.05 && d.y > 0.06) {
          vec2 starUv = floor(d.xz / max(0.24, d.y + 0.16) * 185.0);
          float sh = sHash(starUv);
          if (sh > 0.994) {
            float twinkle = (sh - 0.994) * 165.0;
            col += vec3(0.75, 0.85, 1.0) * twinkle * uNightFactor * smoothstep(0.06, 0.35, d.y);
          }
        }

        // Мягкая дымка у линии горизонта для бесшовного стыка с далёкими хребтами
        float horizMix = 1.0 - smoothstep(0.01, 0.16, d.y);
        col = mix(col, uHorizonColor, horizMix * 0.72);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  return { skyMesh, skyUniforms };
}

/**
 * Создаёт бесшовное продолжение горной долины и хребтов Кавказа за пределами
 * игровой площадки, чтобы полностью убрать обрыв рельефа и пустоту на горизонте.
 */
export function createSeamlessOuterValley({
  innerHalfW = 17,
  innerHalfD = 17,
  sampleEdgeHeight,
  isForest = false,
  isAkhulgo = false,
  isSaltyReal = false,
  isGunibReal = false,
  pbrPack = null
}) {
  const sideSegs = 96;
  const perimSegs = sideSegs * 4;
  const cols = perimSegs + 1;
  const radialSegs = 44;
  const rows = radialSegs + 1;
  const outerMaxSpan = Math.max(0, 135 - Math.max(innerHalfW, innerHalfD));

  const vertCount = rows * cols;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint32Array(radialSegs * perimSegs * 6);

  const unitPerim = (sIdx) => {
    const wrapped = sIdx % perimSegs;
    const side = Math.floor(wrapped / sideSegs);
    const t = (wrapped % sideSegs) / sideSegs;
    if (side === 0) return [-1 + 2 * t, 1];
    if (side === 1) return [1, 1 - 2 * t];
    if (side === 2) return [1 - 2 * t, -1];
    return [-1, -1 + 2 * t];
  };

  let vPtr = 0;
  let uvPtr = 0;
  for (let r = 0; r < rows; r++) {
    const isLip = r === 0;
    const isSeam = r === 1;
    const uOut = r <= 1 ? 0 : (r - 1) / (radialSegs - 1);
    const pad = isLip ? -0.06 : isSeam ? 0.0 : Math.pow(uOut, 1.42) * outerMaxSpan;

    for (let s = 0; s < cols; s++) {
      const [ux, uz] = unitPerim(s);
      const wx = ux * (innerHalfW + pad);
      const wz = uz * (innerHalfD + pad);

      const ex = Math.max(-innerHalfW, Math.min(innerHalfW, wx));
      const ez = Math.max(-innerHalfD, Math.min(innerHalfD, wz));
      const edgeY = sampleEdgeHeight ? sampleEdgeHeight(ex, ez) : 1.5;

      let y;
      if (isLip) {
        y = edgeY - 0.08;
      } else if (isSeam) {
        y = edgeY - 0.015;
      } else {
        const dx = Math.max(0, Math.abs(wx) - innerHalfW);
        const dz = Math.max(0, Math.abs(wz) - innerHalfD);
        const distOut = Math.hypot(dx, dz);
        const grow = Math.min(1, distOut / 24.0);
        const smoothGrow = grow * grow * (3 - 2 * grow);
        const ridge = ridgedFbm(wx * 0.034 + 4.7, wz * 0.034 - 2.3);
        const spurRidge = ridgedFbm(wx * 0.078 - 3.1, wz * 0.078 + 5.2);
        const detail = (noise2D(wx * 0.16, wz * 0.16) - 0.5) * 1.35;
        const valleyPass = isAkhulgo
          ? Math.exp(-Math.pow((wz + 2.5) / 14.0, 2.0)) * 0.42
          : isSaltyReal
            ? Math.exp(-Math.pow((wz - 0.5) / 14.0, 2.0)) * 0.36
            : isForest
              ? Math.exp(-Math.pow(wz / 15.0, 2.0)) * 0.55
              : Math.exp(-Math.pow((wx - 0.5) / 11.5, 2.0)) * 0.62;
        const multiFreqRidge = ridge + spurRidge * 0.38;
        const benchT = Math.max(0, Math.min(1, (ridge - 0.35) / 0.45));
        const cuestaBench =
          isGunibReal || isAkhulgo || isSaltyReal
            ? Math.sin(multiFreqRidge * 7.5) * 0.55 * (benchT * benchT * (3 - 2 * benchT))
            : 0.0;
        const mountainGain = ((multiFreqRidge - 0.30) * (isForest ? 17.5 : 23.0) + cuestaBench + detail) * (1.0 - valleyPass);
        y = Math.max(0.25, edgeY - 0.015 + mountainGain * smoothGrow + smoothGrow * (isForest ? 2.4 : 3.2));
      }

      positions[vPtr++] = wx;
      positions[vPtr++] = y;
      positions[vPtr++] = wz;
      uvs[uvPtr++] = (wx + 135) / 270;
      uvs[uvPtr++] = (wz + 135) / 270;
    }
  }

  let iPtr = 0;
  for (let r = 0; r < radialSegs; r++) {
    for (let s = 0; s < perimSegs; s++) {
      const i00 = r * cols + s;
      const i01 = i00 + 1;
      const i10 = (r + 1) * cols + s;
      const i11 = i10 + 1;
      indices[iPtr++] = i00;
      indices[iPtr++] = i10;
      indices[iPtr++] = i01;
      indices[iPtr++] = i10;
      indices[iPtr++] = i11;
      indices[iPtr++] = i01;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();

  const mat = applyBattleTerrainPBRShader(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.92,
      metalness: 0.02,
      fog: true
    }),
    {
      heightScale: isAkhulgo ? 13.8 : isSaltyReal ? 11.6 : isGunibReal ? 11.4 : 12.2,
      isForest,
      isAkhulgo,
      isSaltyReal,
      isGunibReal,
      geoWorldSpan: isGunibReal ? 48.0 : 34.0,
      pbrPack
    }
  );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Объёмный GLSL-материал бурной горной кавказской реки (Койсу / Салтинка) и ручья Ичкерии:
 * 3D-волнение поверхности, преломление галечного дна CC0, поглощение Бера–Ламберта,
 * отражение облачного неба и V-образные буруны за опорами каменного моста.
 */
export function createCanyonRiverMaterial(
  clippingPlanes = [],
  {
    pbrPack = null,
    isStream = false,
    isAkhulgo = false,
    isGeoRiver = false,
    akhulgoRiverDistTex = null,
    geoRiverDistTex = null,
    bridgePos = new THREE.Vector2(0.45, 1.8)
  } = {}
) {
  const fb = getNeutralFallbackTexture();
  const hasPbr = Boolean(pbrPack?.rockDiff);
  const useGeoRiver = Boolean(isAkhulgo || isGeoRiver);
  const activeDistTex = geoRiverDistTex || akhulgoRiverDistTex || fb;
  const skyReady = Boolean(
    pbrPack?.skyEquirectTex?.image?.complete && pbrPack?.skyEquirectTex?.image?.naturalWidth > 0
  );
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    clippingPlanes,
    clipping: clippingPlanes.length > 0,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
      uSunColor: { value: new THREE.Color('#fff3d1') },
      uDeepColor: { value: new THREE.Color(useGeoRiver ? '#0b303c' : '#092530') },
      uShallowColor: { value: new THREE.Color(useGeoRiver ? '#227285' : '#1c6074') },
      uIsStream: { value: isStream ? 1.0 : 0.0 },
      uIsAkhulgo: { value: useGeoRiver ? 1.0 : 0.0 },
      uAkhulgoRiverDist: { value: activeDistTex },
      uBridgePos: { value: bridgePos },
      uHasPbr: { value: hasPbr ? 1.0 : 0.0 },
      uRockDiff: { value: hasPbr ? pbrPack.rockDiff : fb },
      uHasSky: { value: skyReady ? 1.0 : 0.0 },
      uSkyTex: { value: pbrPack?.skyEquirectTex || fb }
    },
    vertexShader: `
      #include <common>
      #include <clipping_planes_pars_vertex>
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vRiverUv;
      void main() {
        vRiverUv = uv;
        vec3 displaced = position;
        vec4 worldPre = modelMatrix * vec4(displaced, 1.0);
        float swell = sin(worldPre.x * 2.9 + uTime * 3.1) * cos(worldPre.z * 2.2 - uTime * 2.6);
        displaced.y += swell * 0.022;
        vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
        vWorldPos = (modelMatrix * vec4(displaced, 1.0)).xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <clipping_planes_pars_fragment>
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform float uIsStream;
      uniform float uIsAkhulgo;
      uniform sampler2D uAkhulgoRiverDist;
      uniform vec2 uBridgePos;
      uniform float uHasPbr;
      uniform sampler2D uRockDiff;
      uniform float uHasSky;
      uniform sampler2D uSkyTex;
      varying vec3 vWorldPos;
      varying vec2 vRiverUv;

      float wHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
          mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        #include <clipping_planes_fragment>
        vec2 flowUv1 = uIsStream > 0.5
          ? vec2(vWorldPos.x * 1.45 - uTime * 1.85, vWorldPos.z * 2.25)
          : (uIsAkhulgo > 0.5
              ? vec2(vWorldPos.x * 1.55 - uTime * 1.45, vWorldPos.z * 1.55 + uTime * 0.72)
              : vec2(vWorldPos.x * 1.85, vWorldPos.z * 1.15 - uTime * 2.0));
        vec2 flowUv2 = uIsStream > 0.5
          ? vec2(vWorldPos.x * 3.1 - uTime * 2.75, vWorldPos.z * 4.1 + 1.1)
          : (uIsAkhulgo > 0.5
              ? vec2(vWorldPos.x * 3.2 - uTime * 2.25 + 1.1, vWorldPos.z * 3.0 - uTime * 1.15)
              : vec2(vWorldPos.x * 3.6 + 1.3, vWorldPos.z * 2.45 - uTime * 2.85));
        vec2 flowUv3 = uIsStream > 0.5
          ? vec2(vWorldPos.x * 6.4 - uTime * 3.9, vWorldPos.z * 7.8 - 0.7)
          : vec2(vWorldPos.x * 6.8 - uTime * 3.1 - 0.9, vWorldPos.z * 5.8 - uTime * 2.2);
        float n1 = wNoise(flowUv1);
        float n2 = wNoise(flowUv2 + vec2(n1 * 0.45, -n1 * 0.35));
        float n3 = wNoise(flowUv3);
        float wave = n1 * 0.46 + n2 * 0.36 + n3 * 0.18;

        // Многослойные направленные нормали горного потока (живая рябь и блики!)
        vec3 norm = normalize(vec3(
          (n1 - 0.5) * 0.42 + (n3 - 0.5) * 0.24,
          1.0,
          (n2 - 0.5) * 0.42 + (n3 - 0.5) * 0.22
        ));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = max(0.0, dot(viewDir, norm));
        float fresnel = 0.03 + 0.97 * pow(1.0 - ndv, 4.2);

        // Оценка глубины и ширины русла (реальная подкова Андийского Койсу, каньон Салтинки или ручей Ичкерии)
        float centerFactor = 0.7;
        float bankProximity = 0.0;
        if (uIsStream > 0.5) {
          float sEdge = min(vRiverUv.y, 1.0 - vRiverUv.y) * 2.0;
          centerFactor = smoothstep(0.0, 0.88, sEdge);
          bankProximity = 1.0 - smoothstep(0.06, 0.38, sEdge);
        } else if (uIsAkhulgo > 0.5) {
          vec2 geoUv = clamp((vWorldPos.xz + vec2(17.0)) / 34.0, 0.0, 1.0);
          float bankDist = texture2D(uAkhulgoRiverDist, geoUv).r * 4.08;
          centerFactor = smoothstep(1.15, 0.12, bankDist);
          bankProximity = smoothstep(0.28, 0.95, bankDist);
        } else {
          float riverAxis = 0.45 + sin(vWorldPos.z * 0.22) * 1.05;
          float bankDist = abs(vWorldPos.x - riverAxis);
          centerFactor = smoothstep(2.0, 0.18, bankDist);
          bankProximity = smoothstep(0.68, 1.78, bankDist);
        }

        // Преломление галечного русла + солнечные каустики на мелководье + Бера–Ламберт
        vec3 bedCol = vec3(0.20, 0.19, 0.15);
        if (uHasPbr > 0.5) {
          bedCol = texture2D(uRockDiff, vWorldPos.xz * 0.58 + norm.xz * 0.14).rgb * vec3(0.76, 0.80, 0.72);
        }
        float causticA = 1.0 - abs(wNoise(flowUv2 * 1.45) * 2.0 - 1.0);
        float causticB = 1.0 - abs(wNoise(flowUv3 * 0.88 + vec2(0.4, 0.7)) * 2.0 - 1.0);
        float caustics = pow(max(0.0, causticA * causticB), 2.4) * (1.0 - centerFactor * 0.45);
        bedCol += uSunColor * caustics * 0.38;

        float depth = 0.18 + centerFactor * (uIsStream > 0.5 ? 0.95 : 1.45);
        vec3 beerLambert = exp(-depth * vec3(2.45, 0.95, 0.76));
        vec3 glacialCol = mix(uShallowColor, uDeepColor, clamp(centerFactor * 0.88 + wave * 0.16, 0.0, 1.0));
        vec3 waterCol = mix(glacialCol, bedCol, beerLambert * 0.82);

        // Отражение неба Pure Sky по Френелю (с лесной тенью в чащобе Ичкерии)
        vec3 skyRefl = vec3(0.42, 0.62, 0.76);
        if (uHasSky > 0.5) {
          vec3 reflDir = reflect(-viewDir, norm);
          float ru = atan(reflDir.z, reflDir.x) / 6.28318530718 + 0.5;
          float rv = asin(clamp(reflDir.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
          skyRefl = texture2D(uSkyTex, vec2(ru, rv)).rgb;
        }
        if (uIsStream > 0.5) {
          // Тёплая тень крон буково-орехового леса смягчает зеркальность ручья
          skyRefl = mix(skyRefl, vec3(0.18, 0.30, 0.22), 0.34);
        }
        waterCol = mix(waterCol, skyRefl, fresnel * (uIsStream > 0.5 ? 0.48 : 0.62));

        // V-образный бурун за опорами каменного моста через Койсу + кружевные нити пены на перекатах
        float bridgeWake = 0.0;
        if (uIsStream < 0.5 && uIsAkhulgo < 0.5) {
          float bdz = vWorldPos.z - uBridgePos.y;
          float bdx = abs(vWorldPos.x - uBridgePos.x);
          if (bdz > -0.35 && bdz < 4.6) {
            float armDistL = abs(bdx - (0.52 + max(0.0, bdz) * 0.16));
            float wakeLine = exp(-pow(armDistL / 0.24, 2.0)) * (1.0 - smoothstep(1.2, 4.6, bdz));
            bridgeWake = wakeLine * 0.62;
          }
        }

        // Тонкое живое кружево пены (никогда не сплошная белая полоса!)
        float foamLace = smoothstep(0.56, 0.88, n2 * 0.55 + n3 * 0.45);
        float bankFoam = bankProximity * (0.28 + 0.72 * foamLace) * 0.48;
        float rapidStreaks = smoothstep(0.68, 0.92, wave + bridgeWake * 0.72) * (0.45 + 0.55 * foamLace) * 0.56;
        float foamMask = clamp(bankFoam + rapidStreaks, 0.0, 0.62);
        waterCol = mix(waterCol, vec3(0.84, 0.91, 0.94), foamMask);

        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(0.0, dot(norm, halfVec)), 96.0);
        waterCol += uSunColor * spec * 1.15;

        float alpha = mix(0.66, 0.95, 1.0 - beerLambert.r * 0.64);
        if (uIsStream > 0.5) {
          alpha *= smoothstep(0.0, 0.18, min(vRiverUv.y, 1.0 - vRiverUv.y) * 2.0);
        }
        gl_FragColor = vec4(waterCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  return mat;
}

/**
 * Геологическая текстура осадочных пластов известняка, песчаника и тёмного сланца
 * для фронтальной стены разреза Д. А. Милютина.
 */
export function createGeologicalStrataCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#6b5c4c');
  grad.addColorStop(0.28, '#52463b');
  grad.addColorStop(0.62, '#3a322c');
  grad.addColorStop(1.0, '#1e1916');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const bandColors = [
    'rgba(180, 162, 138, 0.26)',
    'rgba(42, 36, 32, 0.42)',
    'rgba(146, 108, 72, 0.24)',
    'rgba(87, 83, 78, 0.32)',
    'rgba(28, 25, 23, 0.48)'
  ];
  for (let b = 0; b < 26; b++) {
    const baseY = (b / 26) * 256;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= 512; x += 16) {
      const wy =
        baseY +
        Math.sin(x * 0.018 + b * 0.4) * 7 +
        Math.cos(x * 0.045 - b) * 3;
      ctx.lineTo(x, wy);
    }
    ctx.strokeStyle = bandColors[b % bandColors.length];
    ctx.lineWidth = 3 + (b % 4) * 2.2;
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(18, 15, 13, 0.35)';
  ctx.lineWidth = 1.2;
  for (let f = 0; f < 38; f++) {
    let fx = ((f * 47) % 500) + 6;
    let fy = (f * 29) % 180;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    for (let s = 0; s < 5; s++) {
      fx += ((f + s) % 3 - 1) * 5;
      fy += 14;
      ctx.lineTo(fx, fy);
    }
    ctx.stroke();
  }
  return canvas;
}

export function createSoftSmokeCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.38, 'rgba(241, 245, 249, 0.58)');
  g.addColorStop(0.72, 'rgba(203, 213, 225, 0.18)');
  g.addColorStop(1.0, 'rgba(148, 163, 184, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}

export function createGorgeStrataBumpCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const wave = Math.round(124 + Math.sin(y * 0.14) * 28 + Math.cos(y * 0.37) * 14);
    ctx.fillStyle = `rgb(${wave},${wave},${wave})`;
    ctx.fillRect(0, y, 256, 2);
  }

  for (let i = 0; i < 420; i++) {
    const gx = (i * 73) % 256;
    const gy = (i * 139) % 256;
    const lum = i % 2 === 0 ? 185 : 72;
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.35)`;
    ctx.fillRect(gx, gy, 3 + (i % 4), 2 + (i % 3));
  }
  return canvas;
}
