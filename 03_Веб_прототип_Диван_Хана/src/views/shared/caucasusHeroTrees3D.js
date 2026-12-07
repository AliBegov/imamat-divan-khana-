// Высокодетальная ботаническая 3D-библиотека эталонных деревьев Кавказа (v2 — Art-Directed AAA Craft):
// 1. Кавказский кедр / горная сосна (Pinus kochiana / Cedrus):
//    - Корневые лапы, натуральная пластинчатая красно-коричневая кора (тёмный низ → медно-коричный верх),
//      открытый величественный нижний ствол с сухими горными сучками, 7 ярусов горизонтальных лап
//      с чёткими воздушными просветами, ажурный 1024² атлас пучков длинной тёмно-изумрудной хвои + шишки,
//      согласованная карта нормалей, alpha edge dilation, реалистичный снег на верхних кромках каждой лапы.
// 2. Кавказский грецкий орех (Juglans regia):
//    - Могучий ствол с органическими продольно-сплетёнными трещинами пепельно-бурой коры (без сетки),
//      пышный асимметрично-купольный силуэт векового аульного ореха с видимыми скелетными ветвями,
//      1024² атлас непарноперистых сложных листьев (5–7 листочков с прожилками и зелёными плодами),
//      сглаженные переходы веточек, объёмная 3D-крона без ребровых срезов, золотая осень и зимний иней.
import * as THREE from 'three';

export const HERO_TREE_SPECIES = Object.freeze({
  cedar: {
    id: 'cedar',
    nameRu: 'Кавказский кедр / горная сосна',
    nameEn: 'Caucasian Cedar / Mountain Pine',
    latin: 'Pinus kochiana / Cedrus',
    heightMeters: 16.5,
    crownSpreadMeters: 8.8,
    variantCount: 3
  },
  walnut: {
    id: 'walnut',
    nameRu: 'Кавказский грецкий орех',
    nameEn: 'Caucasian Walnut',
    latin: 'Juglans regia',
    heightMeters: 14.8,
    crownSpreadMeters: 15.2,
    variantCount: 3
  }
});

// ============================================================================
// 1. ДЕТЕРМИНИРОВАННЫЙ ГСЧ, БЕСШОВНЫЙ FBM-ШУМ И УТИЛИТЫ ТЕКСТУР / ГЕОМЕТРИИ
// ============================================================================
function createRng(seed = 1) {
  let s = (Math.floor(seed * 1664525) ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function tileableFbm2D(u, v, repeatX, repeatY, octaves = 4) {
  const x = u * repeatX;
  const y = v * repeatY;
  const samplePeriodic = (px, py, rx, ry) => {
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const fx = px - ix;
    const fy = py - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % rx) + rx) % rx;
    const x1 = (x0 + 1) % rx;
    const y0 = ((iy % ry) + ry) % ry;
    const y1 = (y0 + 1) % ry;
    const a = hash2D(x0, y0);
    const b = hash2D(x1, y0);
    const c = hash2D(x0, y1);
    const d = hash2D(x1, y1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  let val = 0;
  let amp = 0.5;
  let mult = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    val += samplePeriodic(x * mult, y * mult, Math.max(1, Math.round(repeatX * mult)), Math.max(1, Math.round(repeatY * mult))) * amp;
    norm += amp;
    mult *= 2;
    amp *= 0.5;
  }
  return norm > 0 ? val / norm : 0;
}

/**
 * Расширение RGB на прозрачные пиксели (alpha edge dilation) — полностью убирает тёмные ореолы
 * вокруг листьев и хвои при mipmap-фильтрации в WebGL2.
 */
function dilateAlphaEdges(imgData, width, height, passes = 12) {
  const data = imgData.data;
  const filled = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] > 28) filled[i] = 1;
  }
  const nextFilled = new Uint8Array(width * height);
  const dirs = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
    [-1, -1], [1, -1], [-1, 1], [1, 1]
  ];
  for (let p = 0; p < passes; p++) {
    nextFilled.set(filled);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x;
        if (filled[idx]) continue;
        let r = 0;
        let g = 0;
        let b = 0;
        let cnt = 0;
        for (let k = 0; k < dirs.length; k++) {
          const nx = x + dirs[k][0];
          const ny = y + dirs[k][1];
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const nIdx = ny * width + nx;
          if (filled[nIdx]) {
            const o = nIdx * 4;
            r += data[o];
            g += data[o + 1];
            b += data[o + 2];
            cnt++;
          }
        }
        if (cnt > 0) {
          const o = idx * 4;
          data[o] = Math.round(r / cnt);
          data[o + 1] = Math.round(g / cnt);
          data[o + 2] = Math.round(b / cnt);
          nextFilled[idx] = 1;
        }
      }
    }
    filled.set(nextFilled);
  }
}

function buildNormalTextureFromHeight(heightBuf, size, strength = 2.8, wrapRepeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const sampleH = (x, y) => {
    const sx = wrapRepeat ? ((x % size) + size) % size : Math.max(0, Math.min(size - 1, x));
    const sy = wrapRepeat ? ((y % size) + size) % size : Math.max(0, Math.min(size - 1, y));
    return heightBuf[sy * size + sx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);
      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const o = (y * size + x) * 4;
      d[o] = Math.round((nx * 0.5 + 0.5) * 255);
      d[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  if (wrapRepeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function buildGrayscaleTexture(buf, size, wrapRepeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(buf[i] * 255)));
    const o = i * 4;
    d[o] = v;
    d[o + 1] = v;
    d[o + 2] = v;
    d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  if (wrapRepeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function mergeHeroGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  const items = geos.map((g) => {
    const pos = g.attributes.position;
    let nor = g.attributes.normal;
    if (!nor) {
      g.computeVertexNormals();
      nor = g.attributes.normal;
    }
    const uv = g.attributes.uv;
    const col = g.attributes.color;
    const wind = g.attributes.aWind;
    const snowUp = g.attributes.aSnowUp;
    const idx = g.getIndex();
    const count = pos.count;
    const idxCount = idx ? idx.count : count;
    totalVerts += count;
    totalIdx += idxCount;
    return { g, pos, nor, uv, col, wind, snowUp, idx, count, idxCount };
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const winds = new Float32Array(totalVerts * 2);
  const snowUps = new Float32Array(totalVerts);
  const indices = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (let m = 0; m < items.length; m++) {
    const it = items[m];
    for (let v = 0; v < it.count; v++) {
      const d1 = vOff + v;
      const d2 = d1 * 2;
      const d3 = d1 * 3;
      positions[d3] = it.pos.getX(v);
      positions[d3 + 1] = it.pos.getY(v);
      positions[d3 + 2] = it.pos.getZ(v);
      normals[d3] = it.nor.getX(v);
      normals[d3 + 1] = it.nor.getY(v);
      normals[d3 + 2] = it.nor.getZ(v);
      uvs[d2] = it.uv ? it.uv.getX(v) : 0.5;
      uvs[d2 + 1] = it.uv ? it.uv.getY(v) : 0.5;
      if (it.col) {
        colors[d3] = it.col.getX(v);
        colors[d3 + 1] = it.col.getY(v);
        colors[d3 + 2] = it.col.getZ(v);
      } else {
        colors[d3] = 1;
        colors[d3 + 1] = 1;
        colors[d3 + 2] = 1;
      }
      if (it.wind) {
        winds[d2] = it.wind.getX(v);
        winds[d2 + 1] = it.wind.getY(v);
      }
      snowUps[d1] = it.snowUp ? it.snowUp.getX(v) : Math.max(0, it.nor.getY(v));
    }
    if (it.idx) {
      for (let i = 0; i < it.idxCount; i++) {
        indices[iOff + i] = vOff + it.idx.getX(i);
      }
    } else {
      for (let i = 0; i < it.count; i++) {
        indices[iOff + i] = vOff + i;
      }
    }
    vOff += it.count;
    iOff += it.idxCount;
    it.g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.setAttribute('aWind', new THREE.BufferAttribute(winds, 2));
  out.setAttribute('aSnowUp', new THREE.BufferAttribute(snowUps, 1));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

// ============================================================================
// 2. ОРГАНИЧЕСКИЙ ГЕНЕРАТОР СПЛАЙНОВЫХ СТВОЛОВ И ВЕТВЕЙ (BISHOP FRAME)
// ============================================================================
function buildSplineBranchGeometry({
  points,
  rStart = 0.14,
  rEnd = 0.03,
  tubularSegs = 12,
  radialSegs = 10,
  rootFlare = 0.0,
  fluteCount = 5,
  fluteAmp = 0.0,
  branchCollar = 0.0,
  gnarlAmp = 0.0,
  seed = 1,
  colorStart = [0.76, 0.74, 0.72],
  colorEnd = [0.96, 0.94, 0.92],
  windStart = 0.0,
  windEnd = 0.25,
  uvScaleV = 2.6,
  capTip = true
}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const arcLength = Math.max(0.05, curve.getLength());
  const ringCount = tubularSegs + 1;
  const colsPerRing = radialSegs + 1;

  const tangents = [];
  const framesN = [];
  const framesB = [];
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < ringCount; i++) {
    const t = i / tubularSegs;
    const tan = curve.getTangent(t).normalize();
    tangents.push(tan);
    if (i === 0) {
      const ref = Math.abs(tan.dot(upRef)) > 0.92 ? altRef : upRef;
      const n = new THREE.Vector3().crossVectors(tan, ref).normalize();
      const b = new THREE.Vector3().crossVectors(tan, n).normalize();
      framesN.push(n);
      framesB.push(b);
    } else {
      const prevTan = tangents[i - 1];
      const axis = new THREE.Vector3().crossVectors(prevTan, tan);
      const axisLen = axis.length();
      const prevN = framesN[i - 1].clone();
      if (axisLen > 1e-5) {
        axis.divideScalar(axisLen);
        const angle = Math.acos(Math.max(-1, Math.min(1, prevTan.dot(tan))));
        prevN.applyAxisAngle(axis, angle);
      }
      prevN.addScaledVector(tan, -prevN.dot(tan)).normalize();
      const b = new THREE.Vector3().crossVectors(tan, prevN).normalize();
      framesN.push(prevN);
      framesB.push(b);
    }
  }

  const extraTip = capTip ? 1 : 0;
  const vertCount = ringCount * colsPerRing + extraTip;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);
  const winds = new Float32Array(vertCount * 2);
  const indices = [];

  const pt = new THREE.Vector3();
  const radialDir = new THREE.Vector3();

  for (let i = 0; i < ringCount; i++) {
    const t = i / tubularSegs;
    curve.getPoint(t, pt);
    const baseRad = rStart * Math.pow(1 - t, 0.82) + rEnd * Math.pow(t, 0.82);
    const flare = rootFlare * Math.pow(Math.max(0, 1 - t * 3.4), 2.5);
    const collar = branchCollar * Math.pow(Math.max(0, 1 - t * 5.2), 2.0);
    const windW = windStart + (windEnd - windStart) * t;

    const rCol = colorStart[0] + (colorEnd[0] - colorStart[0]) * t;
    const gCol = colorStart[1] + (colorEnd[1] - colorStart[1]) * t;
    const bCol = colorStart[2] + (colorEnd[2] - colorStart[2]) * t;

    for (let j = 0; j < colsPerRing; j++) {
      const u = j / radialSegs;
      const ang = u * Math.PI * 2;
      radialDir.set(0, 0, 0).addScaledVector(framesN[i], Math.cos(ang)).addScaledVector(framesB[i], Math.sin(ang));

      const fluteMask = Math.pow(Math.max(0, 1 - t * 2.4), 2.0);
      const flute = 1.0 + Math.cos(ang * fluteCount + seed * 1.7 + t * 1.1) * fluteAmp * fluteMask;
      const gnarl = 1.0 + (valueNoise2D(ang * 1.4 + seed * 3.1, t * 5.5 + seed) - 0.5) * gnarlAmp;
      const rad = Math.max(0.0025, (baseRad + flare + collar) * flute * gnarl);

      const vIdx = i * colsPerRing + j;
      positions[vIdx * 3] = pt.x + radialDir.x * rad;
      positions[vIdx * 3 + 1] = pt.y + radialDir.y * rad;
      positions[vIdx * 3 + 2] = pt.z + radialDir.z * rad;

      uvs[vIdx * 2] = u * Math.max(1.0, Math.round(rStart * 12));
      uvs[vIdx * 2 + 1] = t * arcLength * uvScaleV;

      const undersideAO = 0.84 + 0.16 * Math.max(-0.5, radialDir.y);
      colors[vIdx * 3] = Math.min(1.15, rCol * undersideAO);
      colors[vIdx * 3 + 1] = Math.min(1.15, gCol * undersideAO);
      colors[vIdx * 3 + 2] = Math.min(1.15, bCol * undersideAO);

      winds[vIdx * 2] = windW;
      winds[vIdx * 2 + 1] = 0.0;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * colsPerRing + j;
      const b = (i + 1) * colsPerRing + j;
      const c = (i + 1) * colsPerRing + (j + 1);
      const d = i * colsPerRing + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  if (capTip) {
    const tipIdx = ringCount * colsPerRing;
    const endPt = curve.getPoint(1);
    const endTan = tangents[ringCount - 1];
    positions[tipIdx * 3] = endPt.x + endTan.x * Math.max(0.004, rEnd * 0.7);
    positions[tipIdx * 3 + 1] = endPt.y + endTan.y * Math.max(0.004, rEnd * 0.7);
    positions[tipIdx * 3 + 2] = endPt.z + endTan.z * Math.max(0.004, rEnd * 0.7);
    uvs[tipIdx * 2] = 0.5;
    uvs[tipIdx * 2 + 1] = arcLength * uvScaleV + 0.1;
    colors[tipIdx * 3] = colorEnd[0];
    colors[tipIdx * 3 + 1] = colorEnd[1];
    colors[tipIdx * 3 + 2] = colorEnd[2];
    winds[tipIdx * 2] = windEnd;
    winds[tipIdx * 2 + 1] = 0.0;
    const lastRingStart = tubularSegs * colsPerRing;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(lastRingStart + j, lastRingStart + j + 1, tipIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aWind', new THREE.BufferAttribute(winds, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Изогнутая 3D-карточка ветви/лиственного пучка с реальной геометрической нормалью `aSnowUp`
 * (для ровных снежных шапок на КАЖДОЙ горизонтальной лапе!) и сферической нормалью освещения кроны.
 */
function buildCurvedFoliageShell({
  width = 0.5,
  height = 0.5,
  segX = 2,
  segY = 2,
  archDrop = 0.08,
  tipLift = 0.04,
  crossCup = 0.06,
  anchorAtBase = true,
  position = new THREE.Vector3(),
  quaternion = new THREE.Quaternion(),
  domeCenter = new THREE.Vector3(0, 1.2, 0),
  domeRadius = 0.85,
  domeBlend = 0.72,
  aoBase = 0.80,
  aoTip = 1.04,
  colorTint = [1.0, 1.0, 1.0],
  windPrimary = 0.35,
  windFlutter = 0.55,
  snowExposure = 1.0
}) {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const cols = new Float32Array(pos.count * 3);
  const winds = new Float32Array(pos.count * 2);
  const snowUps = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const xCentered = (u - 0.5) * width;
    const yAlong = anchorAtBase ? v * height : (v - 0.5) * height;
    const crossNorm = (u - 0.5) * 2.0;

    const sag = -Math.sin(v * Math.PI) * archDrop;
    const lift = Math.pow(v, 2.0) * tipLift;
    const cup = (1.0 - crossNorm * crossNorm) * crossCup * (0.35 + 0.65 * Math.sin(v * Math.PI));
    pos.setXYZ(i, xCentered, yAlong, sag + lift + cup);
  }

  const mat4 = new THREE.Matrix4().compose(position, quaternion, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat4);
  geo.computeVertexNormals();

  const nor = geo.attributes.normal;
  const p = new THREE.Vector3();
  const nLocal = new THREE.Vector3();
  const nDome = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    nLocal.fromBufferAttribute(nor, i);
    // Сохраняем реальную направленность вверх данной лапы/поверхности ДО сферического смешивания (для снега!)
    snowUps[i] = Math.max(0, Math.abs(nLocal.y)) * snowExposure;

    nDome.subVectors(p, domeCenter);
    const dist = nDome.length();
    if (dist < 1e-4) nDome.set(0, 1, 0);
    else nDome.divideScalar(dist);

    nDome.y = nDome.y * 0.72 + 0.30;
    nDome.normalize();

    nLocal.lerp(nDome, domeBlend).normalize();
    nor.setXYZ(i, nLocal.x, nLocal.y, nLocal.z);

    const v = uv.getY(i);
    const radialFrac = Math.min(1.0, dist / Math.max(0.25, domeRadius));
    const ao = (aoBase + (aoTip - aoBase) * v) * (0.58 + 0.46 * radialFrac);
    const coolInner = 1.0 - radialFrac;
    cols[i * 3] = Math.min(1.16, colorTint[0] * ao * (1.0 - coolInner * 0.08));
    cols[i * 3 + 1] = Math.min(1.16, colorTint[1] * ao);
    cols[i * 3 + 2] = Math.min(1.16, colorTint[2] * ao * (1.0 + coolInner * 0.08));

    winds[i * 2] = windPrimary;
    winds[i * 2 + 1] = windFlutter * (0.25 + 0.75 * v);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.setAttribute('aWind', new THREE.BufferAttribute(winds, 2));
  geo.setAttribute('aSnowUp', new THREE.BufferAttribute(snowUps, 1));
  return geo;
}

// ============================================================================
// 3. ПРОЦЕДУРНЫЕ PBR-ТЕКСТУРЫ КОРЫ v2 (НАТУРАЛЬНЫЕ ПРОДОЛЬНЫЕ БОРОЗДЫ БЕЗ СЕТКИ!)
// ============================================================================
export function createHeroBarkTextures(species = 'cedar') {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const ctx = diffCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const hBuf = new Float32Array(size * size);
  const rBuf = new Float32Array(size * size);

  const isCedar = species === 'cedar';

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const o = (y * size + x) * 4;

      if (isCedar) {
        // Глубокая чешуйчатая красно-бурая / коричная кора горного кавказского кедра и сосны
        const warpU = (tileableFbm2D(u, v, 4, 3, 3) - 0.5) * 0.14;
        const warpV = (tileableFbm2D((u + 0.37) % 1, v, 3, 4, 3) - 0.5) * 0.08;
        const uu = (u + warpU + 1) % 1;
        const vv = (v + warpV + 1) % 1;

        const bigPlates = tileableFbm2D(uu, vv, 9, 4, 4);
        const deepCracks = tileableFbm2D(uu, vv, 16, 3, 3);
        const scaleEdges = tileableFbm2D(uu, vv, 7, 14, 3);
        const fineGrain = tileableFbm2D(u, v, 36, 16, 2);

        const raw = bigPlates * 0.54 + deepCracks * 0.30 + scaleEdges * 0.16;
        const fissure = raw < 0.44 ? Math.pow((0.44 - raw) / 0.44, 1.35) : 0.0;
        const height = Math.max(0, Math.min(1, 0.58 + (raw - 0.46) * 0.88 - fissure * 0.68 + (fineGrain - 0.5) * 0.14));
        hBuf[y * size + x] = height;
        rBuf[y * size + x] = Math.max(0.74, Math.min(0.98, 0.82 + fissure * 0.15 + (0.5 - fineGrain) * 0.07));

        const copperTone = tileableFbm2D(u, v, 4, 3, 3);
        let r = 84 + height * 78 + copperTone * 24 - fissure * 76;
        let g = 50 + height * 44 + copperTone * 10 - fissure * 48;
        let b = 33 + height * 28 - fissure * 34;

        // Серебристо-серое горное выветривание кромок пластин
        const silverEdge = Math.max(0, height - 0.70) * 1.45;
        r += silverEdge * 26;
        g += silverEdge * 22;
        b += silverEdge * 18;

        d[o] = Math.max(12, Math.min(255, Math.round(r)));
        d[o + 1] = Math.max(9, Math.min(255, Math.round(g)));
        d[o + 2] = Math.max(7, Math.min(255, Math.round(b)));
        d[o + 3] = 255;
      } else {
        // v2 КОРА КАВКАЗСКОГО ГРЕЦКОГО ОРЕХА (Juglans regia):
        // органические вытянутые продольно-сплетённые глубокие борозды + серебристо-пепельные пластины
        // (полностью без повторяющейся «вафельной» синусоидальной сетки!)
        const warpU = (tileableFbm2D(u, v, 3, 2, 4) - 0.5) * 0.22;
        const warpU2 = (tileableFbm2D((u + 0.41) % 1, (v + 0.19) % 1, 6, 3, 3) - 0.5) * 0.10;
        const uu = (u + warpU + warpU2 + 2) % 1;

        // Длинные вертикально-вытянутые сплетающиеся гребни (высокая частота по U, низкая по V!)
        const ridgeA = tileableFbm2D(uu, v, 14, 2, 4);
        const ridgeB = tileableFbm2D((u - warpU * 0.75 + 0.29 + 2) % 1, (v + 0.13) % 1, 11, 2, 4);
        const ridgeMix = Math.max(ridgeA, ridgeB * 0.96);
        const fineVert = tileableFbm2D(uu, v, 32, 6, 3);
        const crossBreak = tileableFbm2D(u, v, 6, 12, 2);

        const raw = ridgeMix * 0.68 + fineVert * 0.22 + crossBreak * 0.10;
        const furrow = raw < 0.50 ? Math.pow((0.50 - raw) / 0.50, 1.4) : 0.0;
        const flatTop = Math.min(1.0, Math.max(0.0, (raw - 0.46) * 2.1));
        const height = Math.max(0, Math.min(1, 0.42 + flatTop * 0.46 - furrow * 0.52 + (fineVert - 0.5) * 0.14));
        hBuf[y * size + x] = height;
        rBuf[y * size + x] = Math.max(0.76, Math.min(0.98, 0.83 + furrow * 0.14 + (0.5 - fineVert) * 0.07));

        // Благородные серебристо-пепельно-серые гребни и тёплые тёмно-умбровые трещины ореха
        const toneVar = tileableFbm2D(u, v, 3, 3, 3);
        let r = 94 + height * 64 + toneVar * 14 - furrow * 74;
        let g = 88 + height * 60 + toneVar * 11 - furrow * 70;
        let b = 80 + height * 53 + toneVar * 6 - furrow * 64;

        // Тонкие пятна бледно-оливкового кавказского лишайника на гладких гребнях
        const lichen = Math.max(0, tileableFbm2D((u + 0.27) % 1, (v + 0.61) % 1, 6, 5, 3) - 0.66) * 2.6 * flatTop;
        r = r * (1 - lichen * 0.44) + 146 * lichen * 0.44;
        g = g * (1 - lichen * 0.44) + 154 * lichen * 0.44;
        b = b * (1 - lichen * 0.44) + 126 * lichen * 0.44;

        d[o] = Math.max(18, Math.min(255, Math.round(r)));
        d[o + 1] = Math.max(16, Math.min(255, Math.round(g)));
        d[o + 2] = Math.max(14, Math.min(255, Math.round(b)));
        d[o + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildNormalTextureFromHeight(hBuf, size, isCedar ? 4.2 : 3.6, true);
  const roughnessMap = buildGrayscaleTexture(rBuf, size, true);

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    }
  };
}

// ============================================================================
// 4. БОТАНИЧЕСКИЕ 1024×1024 АТЛАСЫ v2 — АЖУРНАЯ ХВОЯ КЕДРА И ЛИСТЬЯ ОРЕХА
// ============================================================================
export function createCedarFoliageTextures() {
  const size = 1024;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const rng = createRng(7331);
  ctx.clearRect(0, 0, size, size);
  hCtx.fillStyle = '#000000';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c2c2c2';
  rCtx.fillRect(0, 0, size, size);

  // Ажурная разветвлённая лапа кавказского кедра / горной сосны с ЧЁТКИМИ ПРОСВЕТАМИ (40% прозрачного воздуха!)
  // между боковыми побегами — никакой сплошной зелёной «лопаты»!
  const twigs = [];
  const addTwig = (x0, y0, ang, len, width, depth) => {
    const segs = depth === 0 ? 4 : 3;
    const pts = [{ x: x0, y: y0 }];
    let cx = x0;
    let cy = y0;
    let ca = ang;
    for (let s = 1; s <= segs; s++) {
      ca += (rng() - 0.5) * (depth === 0 ? 0.08 : 0.16);
      cx += Math.cos(ca) * (len / segs);
      cy += Math.sin(ca) * (len / segs);
      pts.push({ x: cx, y: cy });
    }
    twigs.push({ pts, width, depth, ang: ca });

    if (depth < 2) {
      const pairs = depth === 0 ? 4 : 2;
      for (let i = 1; i <= pairs; i++) {
        const frac = depth === 0 ? 0.16 + (i / (pairs + 0.5)) * 0.72 : 0.34 + (i / (pairs + 0.8)) * 0.52;
        const idx = Math.min(pts.length - 2, Math.floor(frac * (pts.length - 1)));
        const lt = frac * (pts.length - 1) - idx;
        const bx = pts[idx].x + (pts[idx + 1].x - pts[idx].x) * lt;
        const by = pts[idx].y + (pts[idx + 1].y - pts[idx].y) * lt;
        const dAng = Math.atan2(pts[idx + 1].y - pts[idx].y, pts[idx + 1].x - pts[idx].x);
        const taper = 1.0 - frac * 0.48;
        for (const side of [-1, 1]) {
          const spread = (depth === 0 ? 0.64 : 0.56) + (rng() - 0.5) * 0.14;
          const childLen = len * (depth === 0 ? 0.42 : 0.46) * (0.76 + taper * 0.42) * (0.9 + rng() * 0.2);
          addTwig(bx, by, dAng + side * spread, childLen, width * 0.52 * taper, depth + 1);
        }
      }
    }
  };

  addTwig(512, 972, -Math.PI * 0.5, 835, 16, 0);

  // Звёздчатый ботанический пучок тонких острых иголок кавказского кедра / сосны (20–26 чётких хвоинок)
  const drawSharpNeedleTuft = (px, py, shootAng, scale, layer) => {
    const count = layer === 0 ? 18 : layer === 1 ? 22 : 16;
    const baseLen = (34 + rng() * 24) * scale;
    for (let n = 0; n < count; n++) {
      const u = count > 1 ? (n / (count - 1)) * 2 - 1 : 0; // -1..1
      // Острый направленный вперёд веер (как у настоящих пучков сосны/кедра!)
      const nAng = shootAng + u * 1.18 + (rng() - 0.5) * 0.16;
      const len = baseLen * (0.72 + (1 - Math.abs(u) * 0.25) * 0.34) * (0.85 + rng() * 0.30);
      const ex = px + Math.cos(nAng) * len;
      const ey = py + Math.sin(nAng) * len;
      const bend = (rng() - 0.5) * 7 * scale;
      const mx = (px + ex) * 0.5 - Math.sin(nAng) * bend;
      const my = (py + ey) * 0.5 + Math.cos(nAng) * bend;

      // Глубокий, богатый горный хвойный колорит (тёмная хвойная тень → сочный сизо-изумрудный → тёплый солнечный кончик!)
      const jit = (rng() - 0.5) * 14;
      const lBase = layer === 0 ? 0 : layer === 1 ? 24 : 46;
      const r0 = Math.max(10, Math.min(180, Math.round(18 + lBase * 0.72 + jit * 0.5)));
      const g0 = Math.max(18, Math.min(205, Math.round(36 + lBase * 1.12 + jit)));
      const b0 = Math.max(12, Math.min(175, Math.round(22 + lBase * 0.74 + jit * 0.5)));

      const r1 = Math.min(215, r0 + 36);
      const g1 = Math.min(228, g0 + 42);
      const b1 = Math.min(185, b0 + 20);

      const grad = ctx.createLinearGradient(px, py, ex, ey);
      grad.addColorStop(0.0, `rgb(${Math.max(8, r0 - 10)}, ${Math.max(14, g0 - 12)}, ${Math.max(10, b0 - 8)})`);
      grad.addColorStop(0.60, `rgb(${r0}, ${g0}, ${b0})`);
      grad.addColorStop(1.0, `rgb(${r1}, ${g1}, ${b1})`);

      // Чёткие тонкие иглы (1.6–2.4 px) — дают узнаваемую хвойную фактуру вместо сплошной зелёной каши!
      const lw = (1.6 + rng() * 0.9) * scale;
      ctx.strokeStyle = grad;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();

      const hVal = Math.min(250, Math.round(84 + layer * 72 + rng() * 24));
      hCtx.strokeStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.lineWidth = lw * 1.1;
      hCtx.lineCap = 'round';
      hCtx.beginPath();
      hCtx.moveTo(px, py);
      hCtx.quadraticCurveTo(mx, my, ex, ey);
      hCtx.stroke();

      const rb = Math.round((0.68 - layer * 0.06 + (rng() - 0.5) * 0.05) * 255);
      rCtx.strokeStyle = `rgb(${rb},${rb},${rb})`;
      rCtx.lineWidth = lw * 1.1;
      rCtx.lineCap = 'round';
      rCtx.beginPath();
      rCtx.moveTo(px, py);
      rCtx.quadraticCurveTo(mx, my, ex, ey);
      rCtx.stroke();
    }
  };

  // Слой 0: теневые пучки по краям побегов
  twigs.forEach((tw) => {
    const pts = tw.pts;
    for (let s = 0; s < pts.length - 1; s++) {
      const p0 = pts[s];
      const p1 = pts[s + 1];
      const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      const knots = tw.depth === 2 ? 3 : 2;
      for (let k = 0; k <= knots; k++) {
        const u = k / knots;
        if (tw.depth === 0 && s === 0 && u < 0.7) continue;
        const px = p0.x + (p1.x - p0.x) * u;
        const py = p0.y + (p1.y - p0.y) * u;
        const sc = tw.depth === 2 ? 0.96 : 1.05;
        drawSharpNeedleTuft(px, py, ang, sc, 0);
      }
    }
  });

  // Коричневые древесные веточки (плавно сужаются, не обрываются толстой палкой)
  ctx.lineCap = 'round';
  twigs.forEach((tw) => {
    const pts = tw.pts;
    for (let s = 0; s < pts.length - 1; s++) {
      const t = s / Math.max(1, pts.length - 1);
      const lw = Math.max(2.0, tw.width * (1.0 - t * 0.56));
      ctx.strokeStyle = '#4e3120';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(pts[s].x, pts[s].y);
      ctx.lineTo(pts[s + 1].x, pts[s + 1].y);
      ctx.stroke();

      ctx.strokeStyle = '#7c4e32';
      ctx.lineWidth = lw * 0.4;
      ctx.beginPath();
      ctx.moveTo(pts[s].x - lw * 0.16, pts[s].y - lw * 0.12);
      ctx.lineTo(pts[s + 1].x - lw * 0.16, pts[s + 1].y - lw * 0.12);
      ctx.stroke();

      hCtx.strokeStyle = 'rgb(138,138,138)';
      hCtx.lineWidth = lw;
      hCtx.beginPath();
      hCtx.moveTo(pts[s].x, pts[s].y);
      hCtx.lineTo(pts[s + 1].x, pts[s + 1].y);
      hCtx.stroke();

      rCtx.strokeStyle = 'rgb(234,234,234)';
      rCtx.lineWidth = lw;
      hCtx.beginPath();
      rCtx.beginPath();
      rCtx.moveTo(pts[s].x, pts[s].y);
      rCtx.lineTo(pts[s + 1].x, pts[s + 1].y);
      rCtx.stroke();
    }
  });

  // Слой 1 и Слой 2: чёткие рельефные звёздчатые пучки хвои вдоль веточек и на концах побегов!
  for (let layer = 1; layer <= 2; layer++) {
    twigs.forEach((tw) => {
      const pts = tw.pts;
      for (let s = 0; s < pts.length - 1; s++) {
        const p0 = pts[s];
        const p1 = pts[s + 1];
        const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        const knots = layer === 1 ? (tw.depth === 2 ? 3 : 2) : 1;
        for (let k = 0; k <= knots; k++) {
          const u = knots > 0 ? k / knots : 1;
          if (tw.depth === 0 && s === 0) continue;
          const px = p0.x + (p1.x - p0.x) * u;
          const py = p0.y + (p1.y - p0.y) * u;
          drawSharpNeedleTuft(px, py, ang, tw.depth === 2 ? 0.90 : 0.98, layer);
        }
      }
      const tip = pts[pts.length - 1];
      drawSharpNeedleTuft(tip.x, tip.y, tw.ang, 0.96, 2);
    });
  }

  // Кедровые шишки вдоль центральной ветки
  const drawCedarCone = (cx, cy, rot, sc) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    hCtx.save();
    hCtx.translate(cx, cy);
    hCtx.rotate(rot);
    for (let row = 0; row < 5; row++) {
      const ry = (-13 + row * 6.4) * sc;
      const rowW = (1.0 - Math.abs(row - 2.1) * 0.24) * 13 * sc;
      for (let col = -1; col <= 1; col++) {
        const rx = col * rowW * 0.5 + (row % 2) * 2 * sc;
        const b = 82 + (2 - Math.abs(col)) * 18 + (4 - row) * 8;
        ctx.fillStyle = `rgb(${b + 30}, ${b - 4}, ${Math.max(20, b - 34)})`;
        ctx.strokeStyle = 'rgba(38, 22, 12, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 5.8 * sc, 4.4 * sc, col * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        hCtx.fillStyle = 'rgb(232,232,232)';
        hCtx.beginPath();
        hCtx.ellipse(rx, ry, 5.8 * sc, 4.4 * sc, col * 0.2, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
    ctx.restore();
    hCtx.restore();
  };
  drawCedarCone(476, 650, -0.35, 1.0);
  drawCedarCone(548, 560, 0.34, 0.94);
  drawCedarCone(488, 420, -0.25, 0.84);

  const imgData = ctx.getImageData(0, 0, size, size);
  dilateAlphaEdges(imgData, size, size, 12);
  ctx.putImageData(imgData, 0, 0);

  const hRaw = hCtx.getImageData(0, 0, size, size).data;
  const hBuf = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    hBuf[i] = hRaw[i * 4] / 255;
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildNormalTextureFromHeight(hBuf, size, 3.2, false);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    }
  };
}

/**
 * 1024×1024 ботанический атлас сложных непарноперистых листьев кавказского грецкого ореха (v2):
 * утончённые естественные черешки без грубых тёмных обрубков + 5–7 листочков с жилками + зелёные орехи!
 */
export function createWalnutFoliageTextures() {
  const size = 1024;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d');

  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const rng = createRng(8293);
  ctx.clearRect(0, 0, size, size);
  hCtx.fillStyle = '#000000';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#a0a0a0';
  rCtx.fillRect(0, 0, size, size);

  const drawWalnutLeaflet = (cx, cy, rot, len, wid, depthLayer, warmth) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    // Чуть более глубокая и бархатная оливково-изумрудная палитра спелой листвы ореха
    const lum = 62 + depthLayer * 44 + (rng() - 0.5) * 14;
    const rBase = Math.max(20, Math.min(215, Math.round(lum * (0.74 + warmth * 0.20))));
    const gBase = Math.max(32, Math.min(234, Math.round(lum * (1.06 + warmth * 0.05))));
    const bBase = Math.max(16, Math.min(172, Math.round(lum * (0.48 - warmth * 0.08))));

    const rTip = Math.min(240, rBase + 36);
    const gTip = Math.min(248, gBase + 38);
    const bTip = Math.min(188, bBase + 14);

    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0.0, `rgb(${Math.max(14, rBase - 18)}, ${Math.max(22, gBase - 16)}, ${Math.max(10, bBase - 10)})`);
    grad.addColorStop(0.46, `rgb(${rBase}, ${gBase}, ${bBase})`);
    grad.addColorStop(0.88, `rgb(${rTip}, ${gTip}, ${bTip})`);
    grad.addColorStop(1.0, `rgb(${Math.max(20, rTip - 12)}, ${Math.max(32, gTip - 10)}, ${Math.max(14, bTip - 8)})`);

    const traceBlade = (targetCtx) => {
      targetCtx.beginPath();
      targetCtx.moveTo(0, 0);
      targetCtx.bezierCurveTo(len * 0.22, -wid * 0.62, len * 0.66, -wid * 0.58, len, 0);
      targetCtx.bezierCurveTo(len * 0.66, wid * 0.58, len * 0.22, wid * 0.62, 0, 0);
      targetCtx.closePath();
    };

    ctx.fillStyle = 'rgba(14, 22, 10, 0.36)';
    ctx.save();
    ctx.translate(4, 5);
    traceBlade(ctx);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = grad;
    traceBlade(ctx);
    ctx.fill();

    ctx.fillStyle = `rgba(${Math.min(255, rTip + 24)}, ${Math.min(255, gTip + 24)}, ${Math.min(210, bTip + 14)}, 0.17)`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.22, -wid * 0.60, len * 0.66, -wid * 0.56, len, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `rgba(${Math.min(255, rTip + 46)}, ${Math.min(255, gTip + 40)}, ${Math.min(198, bTip + 12)}, 0.76)`;
    ctx.lineWidth = Math.max(1.3, wid * 0.048);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(len * 0.02, 0);
    ctx.lineTo(len * 0.94, 0);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${Math.min(255, rTip + 26)}, ${Math.min(255, gTip + 24)}, ${Math.min(182, bTip + 8)}, 0.42)`;
    ctx.lineWidth = Math.max(0.9, wid * 0.022);
    for (let v = 1; v <= 6; v++) {
      const f = v / 7.2;
      const vx = len * f;
      const vw = Math.sin(f * Math.PI) * wid * 0.45;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(vx, 0);
        ctx.quadraticCurveTo(vx + len * 0.07, side * vw * 0.52, vx + len * 0.14, side * vw * 0.92);
        ctx.stroke();
      }
    }
    ctx.restore();

    hCtx.save();
    hCtx.translate(cx, cy);
    hCtx.rotate(rot);
    const hBase = Math.min(242, Math.round(92 + depthLayer * 64 + rng() * 18));
    const hGrad = hCtx.createLinearGradient(0, -wid * 0.5, 0, wid * 0.5);
    hGrad.addColorStop(0.0, `rgb(${Math.max(40, hBase - 26)},${Math.max(40, hBase - 26)},${Math.max(40, hBase - 26)})`);
    hGrad.addColorStop(0.32, `rgb(${Math.min(255, hBase + 22)},${Math.min(255, hBase + 22)},${Math.min(255, hBase + 22)})`);
    hGrad.addColorStop(0.50, `rgb(${Math.max(30, hBase - 18)},${Math.max(30, hBase - 18)},${Math.max(30, hBase - 18)})`);
    hGrad.addColorStop(0.68, `rgb(${Math.min(255, hBase + 22)},${Math.min(255, hBase + 22)},${Math.min(255, hBase + 22)})`);
    hGrad.addColorStop(1.0, `rgb(${Math.max(40, hBase - 26)},${Math.max(40, hBase - 26)},${Math.max(40, hBase - 26)})`);
    hCtx.fillStyle = hGrad;
    traceBlade(hCtx);
    hCtx.fill();
    hCtx.restore();

    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.rotate(rot);
    const rb = Math.round((0.56 - depthLayer * 0.05 + (rng() - 0.5) * 0.06) * 255);
    rCtx.fillStyle = `rgb(${rb},${rb},${rb})`;
    traceBlade(rCtx);
    rCtx.fill();
    rCtx.restore();
  };

  const drawCompoundWalnutFrond = (x0, y0, ang, frondLen, scale, depthLayer) => {
    const endX = x0 + Math.cos(ang) * frondLen;
    const endY = y0 + Math.sin(ang) * frondLen;
    const bend = (rng() - 0.5) * 26 * scale;
    const midX = (x0 + endX) * 0.5 - Math.sin(ang) * bend;
    const midY = (y0 + endY) * 0.5 + Math.cos(ang) * bend;

    ctx.strokeStyle = depthLayer === 0 ? '#424c2a' : '#65703c';
    ctx.lineWidth = Math.max(1.8, 3.6 * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    const sampleBezier = (t) => {
      const omt = 1 - t;
      return {
        x: omt * omt * x0 + 2 * omt * t * midX + t * t * endX,
        y: omt * omt * y0 + 2 * omt * t * midY + t * t * endY,
        tx: 2 * omt * (midX - x0) + 2 * t * (endX - midX),
        ty: 2 * omt * (midY - y0) + 2 * t * (endY - midY)
      };
    };

    const pairs = frondLen > 170 * scale ? 3 : 2;
    const warmth = rng() * 0.85;
    for (let p = 1; p <= pairs; p++) {
      const t = 0.22 + (p / (pairs + 0.52)) * 0.64;
      const sp = sampleBezier(t);
      const tanAng = Math.atan2(sp.ty, sp.tx);
      const sizeProfile = 0.68 + (p / pairs) * 0.42;
      const leafLen = (74 + rng() * 24) * scale * sizeProfile;
      const leafWid = leafLen * (0.49 + rng() * 0.09);
      for (const side of [-1, 1]) {
        const lAng = tanAng + side * (1.02 - t * 0.22 + (rng() - 0.5) * 0.16);
        drawWalnutLeaflet(sp.x, sp.y, lAng, leafLen, leafWid, depthLayer, warmth);
      }
    }
    const tip = sampleBezier(0.98);
    const tipAng = Math.atan2(tip.ty, tip.tx) + (rng() - 0.5) * 0.12;
    const termLen = (92 + rng() * 24) * scale;
    drawWalnutLeaflet(tip.x, tip.y, tipAng, termLen, termLen * 0.50, depthLayer, warmth + 0.12);
  };

  // Более изящный, замаскированный в листве куст веточек (без обрубленных палок у нижнего края!)
  const twigSegments = [
    [512, 795, 512, 520, 8],
    [512, 680, 315, 535, 6.5],
    [512, 665, 710, 528, 6.5],
    [512, 540, 352, 325, 5.5],
    [512, 530, 676, 318, 5.5],
    [512, 525, 506, 245, 5.0]
  ];

  // Слой 0: теневой веер листьев по кругу (плотный центр куста, кружевные края)
  const backFronds = [
    [420, 745, -2.55, 200, 1.00],
    [604, 745, -0.58, 200, 1.00],
    [512, 790, -2.05, 195, 0.96],
    [512, 790, -1.08, 195, 0.96],
    [325, 525, -2.58, 215, 1.06],
    [698, 520, -0.56, 215, 1.06],
    [418, 412, -2.02, 220, 1.05],
    [606, 408, -1.12, 220, 1.05],
    [512, 345, -1.58, 225, 1.06],
    [480, 725, 2.25, 165, 0.92],
    [544, 725, 0.88, 165, 0.92]
  ];
  backFronds.forEach(([x, y, a, l, sc]) => drawCompoundWalnutFrond(x, y, a, l, sc, 0));

  ctx.lineCap = 'round';
  twigSegments.forEach(([x0, y0, x1, y1, lw]) => {
    ctx.strokeStyle = '#534c3c';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    hCtx.strokeStyle = 'rgb(138,138,138)';
    hCtx.lineWidth = lw;
    hCtx.beginPath();
    hCtx.moveTo(x0, y0);
    hCtx.lineTo(x1, y1);
    hCtx.stroke();
  });

  const midFronds = [
    [315, 535, -2.62, 195, 0.96],
    [315, 535, -1.85, 200, 0.96],
    [710, 528, -0.52, 195, 0.96],
    [710, 528, -1.28, 200, 0.96],
    [352, 325, -2.25, 190, 0.94],
    [676, 318, -0.88, 190, 0.94],
    [512, 610, -2.22, 185, 0.92],
    [512, 605, -0.90, 185, 0.92],
    [506, 245, -1.60, 180, 0.90],
    [512, 720, 1.57, 155, 0.86]
  ];
  midFronds.forEach(([x, y, a, l, sc]) => drawCompoundWalnutFrond(x, y, a, l, sc, 1));

  const topFronds = [
    [512, 515, -1.56, 210, 0.98],
    [438, 455, -2.08, 192, 0.94],
    [588, 448, -1.04, 192, 0.94],
    [372, 615, -2.42, 182, 0.90],
    [652, 612, -0.72, 182, 0.90],
    [505, 315, -1.90, 175, 0.88],
    [518, 310, -1.22, 175, 0.88]
  ];
  topFronds.forEach(([x, y, a, l, sc]) => drawCompoundWalnutFrond(x, y, a, l, sc, 2));

  // Зелёные плоды грецкого ореха
  const drawGreenWalnut = (cx, cy, rad) => {
    const wg = ctx.createRadialGradient(cx - rad * 0.32, cy - rad * 0.32, rad * 0.12, cx, cy, rad);
    wg.addColorStop(0.0, '#c0d270');
    wg.addColorStop(0.55, '#78963e');
    wg.addColorStop(1.0, '#364a1c');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad * 0.94, rad * 1.06, 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 232, 160, 0.45)';
    for (let k = 0; k < 7; k++) {
      ctx.beginPath();
      ctx.arc(cx + (rng() - 0.5) * rad * 1.1, cy + (rng() - 0.5) * rad * 1.1, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    const hg = hCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    hg.addColorStop(0.0, 'rgb(252,252,252)');
    hg.addColorStop(1.0, 'rgb(110,110,110)');
    hCtx.fillStyle = hg;
    hCtx.beginPath();
    hCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    hCtx.fill();

    rCtx.fillStyle = 'rgb(122,122,122)';
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.fill();
  };
  drawGreenWalnut(486, 562, 16);
  drawGreenWalnut(518, 576, 14);
  drawGreenWalnut(550, 466, 15);
  drawGreenWalnut(444, 490, 14);

  const imgData = ctx.getImageData(0, 0, size, size);
  dilateAlphaEdges(imgData, size, size, 12);
  ctx.putImageData(imgData, 0, 0);

  const hRaw = hCtx.getImageData(0, 0, size, size).data;
  const hBuf = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    hBuf[i] = hRaw[i * 4] / 255;
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildNormalTextureFromHeight(hBuf, size, 2.7, false);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    }
  };
}

// ============================================================================
// 5. ГЕРОЙСКИЙ КАВКАЗСКИЙ КЕДР / ГОРНАЯ СОСНА v2 — ИСТИННЫЕ ЯРУСНЫЕ ГОРИЗОНТАЛЬНЫЕ ЛАПЫ!
// ============================================================================
export function createHeroCedarGeometrySet({ variant = 0, lod = 'hero' } = {}) {
  const isTableLod = lod === 'table';
  const isForestLod = lod === 'forest' || isTableLod;
  const rng = createRng(2113 + variant * 317);
  const woodParts = [];
  const foliageParts = [];

  const leanX = (rng() - 0.5) * 0.14;
  const leanZ = (rng() - 0.5) * 0.14;
  const midCurveX = (rng() - 0.5) * 0.10;
  const midCurveZ = (rng() - 0.5) * 0.10;
  const trunkTopY = 2.24 + (rng() - 0.5) * 0.10;

  const trunkPts = [
    new THREE.Vector3(0, -0.14, 0),
    new THREE.Vector3(midCurveX * 0.35, 0.38, midCurveZ * 0.35),
    new THREE.Vector3(midCurveX * 0.90, 0.98, midCurveZ * 0.80),
    new THREE.Vector3(leanX * 0.65 - midCurveX * 0.20, 1.64, leanZ * 0.65 - midCurveZ * 0.18),
    new THREE.Vector3(leanX, trunkTopY, leanZ)
  ];
  const trunkCurve = new THREE.CatmullRomCurve3(trunkPts, false, 'centripetal', 0.5);

  // Величественный стройный ствол с переходом от тёмно-бурого основания к тёплой медно-коричневой коре
  woodParts.push(
    buildSplineBranchGeometry({
      points: trunkPts,
      rStart: 0.116,
      rEnd: 0.014,
      tubularSegs: isTableLod ? 6 : isForestLod ? 9 : 16,
      radialSegs: isTableLod ? 5 : isForestLod ? 7 : 11,
      rootFlare: 0.068,
      fluteCount: 5,
      fluteAmp: 0.16,
      gnarlAmp: 0.06,
      seed: 11 + variant * 5,
      colorStart: [0.58, 0.52, 0.48],
      colorEnd: [1.04, 0.82, 0.66],
      windStart: 0.0,
      windEnd: 0.20,
      uvScaleV: 2.8,
      capTip: true
    })
  );

  // Плавные корневые лапы (5 в hero/forest, 3 на стратегическом столе)
  const rootCount = isTableLod ? 3 : 5;
  for (let r = 0; r < rootCount; r++) {
    const rAng = (r / rootCount) * Math.PI * 2 + variant * 0.55 + (rng() - 0.5) * 0.32;
    const rLen = 0.26 + rng() * 0.10;
    const rPts = [
      new THREE.Vector3(Math.cos(rAng) * 0.05, 0.16 + rng() * 0.04, Math.sin(rAng) * 0.05),
      new THREE.Vector3(Math.cos(rAng) * (rLen * 0.54), 0.03, Math.sin(rAng) * (rLen * 0.54)),
      new THREE.Vector3(Math.cos(rAng + (rng() - 0.5) * 0.28) * rLen, -0.09, Math.sin(rAng + (rng() - 0.5) * 0.28) * rLen)
    ];
    woodParts.push(
      buildSplineBranchGeometry({
        points: rPts,
        rStart: 0.054,
        rEnd: 0.016,
        tubularSegs: isTableLod ? 3 : isForestLod ? 4 : 5,
        radialSegs: isTableLod ? 4 : isForestLod ? 5 : 7,
        branchCollar: 0.014,
        gnarlAmp: 0.10,
        seed: 50 + r * 7 + variant,
        colorStart: [0.62, 0.56, 0.50],
        colorEnd: [0.46, 0.46, 0.40],
        windStart: 0.0,
        windEnd: 0.0,
        uvScaleV: 2.5
      })
    );
  }

  // Сухие нижние горные сучки на открытом стволе
  const snagCount = isTableLod ? 0 : 3;
  for (let sn = 0; sn < snagCount; sn++) {
    const tTrunk = 0.21 + sn * 0.065 + rng() * 0.025;
    const basePt = trunkCurve.getPoint(tTrunk);
    const snAng = sn * 2.15 + variant * 0.9 + (rng() - 0.5) * 0.45;
    const snLen = 0.16 + rng() * 0.10;
    const snPts = [
      basePt.clone(),
      basePt.clone().add(new THREE.Vector3(Math.cos(snAng) * snLen * 0.55, -0.04, Math.sin(snAng) * snLen * 0.55)),
      basePt.clone().add(new THREE.Vector3(Math.cos(snAng + 0.15) * snLen, -0.02, Math.sin(snAng + 0.15) * snLen))
    ];
    woodParts.push(
      buildSplineBranchGeometry({
        points: snPts,
        rStart: 0.020,
        rEnd: 0.005,
        tubularSegs: isForestLod ? 3 : 4,
        radialSegs: 4,
        branchCollar: 0.009,
        gnarlAmp: 0.16,
        seed: 80 + sn * 9,
        colorStart: [0.72, 0.68, 0.64],
        colorEnd: [0.78, 0.74, 0.68],
        windStart: tTrunk * 0.12,
        windEnd: tTrunk * 0.16
      })
    );
  }

  // Выразительные горизонтальные ярусы кавказского кедра с воздушными просветами!
  const tiers = isTableLod
    ? [
        { t: 0.39, count: 4, len: 0.88, droop: 0.14, lift: 0.06, padW: 0.62, padL: 0.68, r0: 0.038 },
        { t: 0.54, count: 4, len: 0.78, droop: 0.11, lift: 0.06, padW: 0.56, padL: 0.62, r0: 0.033 },
        { t: 0.69, count: 4, len: 0.62, droop: 0.08, lift: 0.05, padW: 0.48, padL: 0.54, r0: 0.027 },
        { t: 0.83, count: 4, len: 0.46, droop: 0.04, lift: 0.05, padW: 0.42, padL: 0.46, r0: 0.021 },
        { t: 0.95, count: 3, len: 0.28, droop: 0.01, lift: 0.05, padW: 0.34, padL: 0.36, r0: 0.015 }
      ]
    : [
        { t: 0.39, count: 4, len: 0.86, droop: 0.14, lift: 0.06, padW: 0.52, padL: 0.58, r0: 0.038 },
        { t: 0.50, count: 5, len: 0.80, droop: 0.12, lift: 0.06, padW: 0.48, padL: 0.54, r0: 0.035 },
        { t: 0.60, count: 5, len: 0.70, droop: 0.09, lift: 0.06, padW: 0.44, padL: 0.48, r0: 0.031 },
        { t: 0.70, count: 5, len: 0.58, droop: 0.07, lift: 0.05, padW: 0.40, padL: 0.44, r0: 0.027 },
        { t: 0.79, count: 4, len: 0.48, droop: 0.05, lift: 0.05, padW: 0.36, padL: 0.40, r0: 0.023 },
        { t: 0.88, count: 4, len: 0.37, droop: 0.03, lift: 0.05, padW: 0.32, padL: 0.35, r0: 0.019 },
        { t: 0.96, count: 4, len: 0.24, droop: 0.01, lift: 0.05, padW: 0.27, padL: 0.29, r0: 0.014 }
      ];

  const domeCenter = new THREE.Vector3(leanX * 0.5, 1.44, leanZ * 0.5);
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpQuat = new THREE.Quaternion();
  const tmpMat = new THREE.Matrix4();

  const attachHorizontalCedarPad = (anchorPt, horizDir, padW, padL, tierFrac, padWind) => {
    const dir = horizDir.clone();
    dir.y = Math.max(-0.18, Math.min(0.26, dir.y));
    dir.normalize();
    // Строго правосторонний базис (det = +1): X = right, Y = вдоль лапы (dir), Z = вверх (localUp = right × dir)!
    const right = new THREE.Vector3().crossVectors(dir, upVec);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    else right.normalize();
    const localUp = new THREE.Vector3().crossVectors(right, dir).normalize();

    tmpMat.makeBasis(right, dir, localUp);
    tmpQuat.setFromRotationMatrix(tmpMat);

    // 1. Главный верхний горизонтальный веер кедровой лапы (ловит солнце и зимний снег!)
    const qTop = tmpQuat.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(right, 0.04 + (rng() - 0.5) * 0.07));
    const tint = 0.88 + tierFrac * 0.16 + (rng() - 0.5) * 0.06;
    foliageParts.push(
      buildCurvedFoliageShell({
        width: padW,
        height: padL,
        segX: isTableLod ? 1 : isForestLod ? 2 : 3,
        segY: isTableLod ? 2 : isForestLod ? 2 : 3,
        archDrop: padL * 0.12,
        tipLift: padL * 0.17,
        crossCup: padW * 0.22,
        anchorAtBase: true,
        position: anchorPt.clone().add(new THREE.Vector3(0, 0.022, 0)),
        quaternion: qTop,
        domeCenter,
        domeRadius: 0.92,
        domeBlend: 0.54,
        aoBase: 0.68 + tierFrac * 0.16,
        aoTip: 0.98 + tierFrac * 0.12,
        colorTint: [tint * 0.90, tint * 1.00, tint * 0.92],
        windPrimary: padWind,
        windFlutter: 0.24 + tierFrac * 0.16,
        snowExposure: 1.0
      })
    );

    // 2. Два расходящихся боковых веера с 3D-креном ±0.42 рад
    const wingSides = isTableLod ? [-1, 1] : [-1, 1];
    for (const side of wingSides) {
      const yawQ = new THREE.Quaternion().setFromAxisAngle(upVec, side * (0.36 + rng() * 0.14));
      const rollQ = new THREE.Quaternion().setFromAxisAngle(dir, side * (0.42 + rng() * 0.10));
      const pitchQ = new THREE.Quaternion().setFromAxisAngle(right, 0.16);
      const qWing = tmpQuat.clone().premultiply(pitchQ).premultiply(rollQ).premultiply(yawQ);
      const wingAnchor = anchorPt.clone().addScaledVector(dir, padL * 0.08).addScaledVector(right, side * padW * 0.05).add(new THREE.Vector3(0, 0.032, 0));
      foliageParts.push(
        buildCurvedFoliageShell({
          width: padW * 0.84,
          height: padL * 0.90,
          segX: isForestLod ? 1 : 2,
          segY: isTableLod ? 1 : 2,
          archDrop: padL * 0.09,
          tipLift: padL * 0.14,
          crossCup: padW * 0.14,
          anchorAtBase: true,
          position: wingAnchor,
          quaternion: qWing,
          domeCenter,
          domeRadius: 0.92,
          domeBlend: 0.54,
          aoBase: 0.64 + tierFrac * 0.16,
          aoTip: 0.94 + tierFrac * 0.12,
          colorTint: [tint * 0.88, tint * 0.98, tint * 0.93],
          windPrimary: padWind,
          windFlutter: 0.30 + tierFrac * 0.16,
          snowExposure: 0.82
        })
      );
    }

    // 3. Теневая нижняя кромка хвои под веткой (в hero и forest LOD)
    if (!isTableLod) {
      const qUnder = tmpQuat.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(right, -0.28));
      foliageParts.push(
        buildCurvedFoliageShell({
          width: padW * 0.90,
          height: padL * 0.86,
          segX: isForestLod ? 1 : 2,
          segY: isForestLod ? 1 : 2,
          archDrop: padL * 0.12,
          tipLift: 0.04,
          crossCup: -padW * 0.08,
          anchorAtBase: true,
          position: anchorPt.clone().add(new THREE.Vector3(0, -0.014, 0)),
          quaternion: qUnder,
          domeCenter,
          domeRadius: 0.92,
          domeBlend: 0.48,
          aoBase: 0.42 + tierFrac * 0.12,
          aoTip: 0.68 + tierFrac * 0.14,
          colorTint: [0.72, 0.85, 0.82],
          windPrimary: padWind,
          windFlutter: 0.20,
          snowExposure: 0.08
        })
      );
    }
  };

  tiers.forEach((tier, tIdx) => {
    const tierFrac = tIdx / (tiers.length - 1);
    const tierBaseAng = tIdx * 1.24 + variant * 1.45;
    for (let b = 0; b < tier.count; b++) {
      const ang = tierBaseAng + (b / tier.count) * Math.PI * 2 + (rng() - 0.5) * 0.38;
      const tPos = Math.min(0.985, Math.max(0.35, tier.t + (rng() - 0.5) * 0.032));
      const rootPt = trunkCurve.getPoint(tPos);
      const len = tier.len * (0.82 + rng() * 0.30);

      const dirX = Math.cos(ang);
      const dirZ = Math.sin(ang);
      const bendSide = (rng() - 0.5) * 0.18;
      const sideX = -dirZ;
      const sideZ = dirX;

      const woodLen = len * 0.84;
      const p0 = rootPt.clone();
      const p1 = rootPt.clone().add(new THREE.Vector3(dirX * woodLen * 0.38 + sideX * woodLen * bendSide * 0.4, -tier.droop * 0.72, dirZ * woodLen * 0.38 + sideZ * woodLen * bendSide * 0.4));
      const p2 = rootPt.clone().add(new THREE.Vector3(dirX * woodLen * 0.76 + sideX * woodLen * bendSide, -tier.droop * 0.48 + tier.lift * 0.30, dirZ * woodLen * 0.76 + sideZ * woodLen * bendSide));
      const p3 = rootPt.clone().add(new THREE.Vector3(dirX * woodLen + sideX * woodLen * bendSide * 0.8, -tier.droop * 0.24 + tier.lift, dirZ * woodLen + sideZ * woodLen * bendSide * 0.8));

      const boughCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, 'centripetal', 0.5);
      const boughWind = 0.14 + tierFrac * 0.22;

      woodParts.push(
        buildSplineBranchGeometry({
          points: [p0, p1, p2, p3],
          rStart: tier.r0 * (0.88 + rng() * 0.22),
          rEnd: 0.005,
          tubularSegs: isTableLod ? 3 : isForestLod ? 4 : 6,
          radialSegs: isTableLod ? 4 : isForestLod ? 4 : 6,
          branchCollar: tier.r0 * 0.32,
          gnarlAmp: 0.09,
          seed: 200 + tIdx * 31 + b * 11 + variant,
          colorStart: [0.80, 0.68, 0.58],
          colorEnd: [0.92, 0.78, 0.66],
          windStart: tPos * 0.16,
          windEnd: boughWind,
          uvScaleV: 3.0
        })
      );

      // Боковые развилки с собственными горизонтальными подушками хвои
      const subCount = isTableLod ? (tIdx < 2 ? 1 : 0) : tIdx < 5 ? 2 : 1;
      for (let sub = 0; sub < subCount; sub++) {
        const subT = 0.36 + sub * 0.28;
        const subAnchor = boughCurve.getPoint(subT);
        const subSign = (sub + b) % 2 === 0 ? 1 : -1;
        const subAng = ang + subSign * (0.58 + rng() * 0.20);
        const subWoodLen = woodLen * (0.42 - sub * 0.07);
        const sp1 = subAnchor.clone().add(new THREE.Vector3(Math.cos(subAng) * subWoodLen * 0.55, -0.02, Math.sin(subAng) * subWoodLen * 0.55));
        const sp2 = subAnchor.clone().add(new THREE.Vector3(Math.cos(subAng) * subWoodLen, 0.02, Math.sin(subAng) * subWoodLen));

        if (!isTableLod) {
          woodParts.push(
            buildSplineBranchGeometry({
              points: [subAnchor, sp1, sp2],
              rStart: tier.r0 * 0.44,
              rEnd: 0.004,
              tubularSegs: isForestLod ? 3 : 4,
              radialSegs: 4,
              branchCollar: tier.r0 * 0.14,
              seed: 420 + tIdx * 23 + b * 7 + sub,
              colorStart: [0.84, 0.72, 0.62],
              colorEnd: [0.92, 0.80, 0.68],
              windStart: boughWind * 0.65,
              windEnd: boughWind * 1.05
            })
          );
        }

        const subDir = new THREE.Vector3(Math.cos(subAng), 0.05, Math.sin(subAng)).normalize();
        attachHorizontalCedarPad(
          subAnchor.clone().lerp(sp2, 0.20),
          subDir,
          tier.padW * 0.88,
          tier.padL * 0.86,
          tierFrac,
          boughWind * 1.05
        );
      }

      // Главная подушка хвои точно следует вектору ветки и полностью накрывает её кончик p3!
      const tipStart = boughCurve.getPoint(0.32);
      const tipDir = new THREE.Vector3().subVectors(p3, tipStart).normalize();
      attachHorizontalCedarPad(tipStart, tipDir, tier.padW * 1.06, tier.padL * 1.16, tierFrac, boughWind);
    }
  });

  // Живая столообразная альпийская шапка вершины кавказского кедра
  const crownTop = trunkCurve.getPoint(0.99);
  const topPads = isTableLod ? 4 : 6;
  for (let c = 0; c < topPads; c++) {
    const cAng = (c / topPads) * Math.PI * 2 + variant * 0.8;
    const cDir = new THREE.Vector3(Math.cos(cAng) * 0.92, 0.24 + (c % 2) * 0.12, Math.sin(cAng) * 0.92).normalize();
    attachHorizontalCedarPad(
      crownTop.clone().add(new THREE.Vector3(0, -0.05 + (c % 2) * 0.04, 0)),
      cDir,
      isTableLod ? 0.36 : 0.30,
      isTableLod ? 0.38 : 0.33,
      1.0,
      0.38
    );
  }

  return {
    trunkGeo: mergeHeroGeometries(woodParts),
    foliageGeo: mergeHeroGeometries(foliageParts)
  };
}

// ============================================================================
// 6. ГЕРОЙСКИЙ КАВКАЗСКИЙ ГРЕЦКИЙ ОРЕХ v2 — МОГУЧИЙ ШАТРОВЫЙ КУПОЛ С ВИДИМЫМИ СУКАМИ!
// ============================================================================
export function createHeroWalnutGeometrySet({ variant = 0, lod = 'hero' } = {}) {
  const isTableLod = lod === 'table';
  const isForestLod = lod === 'forest' || isTableLod;
  const rng = createRng(3037 + variant * 521);
  const woodParts = [];
  const foliageParts = [];

  const crotchX = (rng() - 0.5) * 0.07;
  const crotchZ = (rng() - 0.5) * 0.07;
  const crotchY = 0.72 + (rng() - 0.5) * 0.05;

  const trunkPts = [
    new THREE.Vector3(0, -0.14, 0),
    new THREE.Vector3(crotchX * 0.3, 0.22, crotchZ * 0.3),
    new THREE.Vector3(crotchX * 0.75, 0.48, crotchZ * 0.75),
    new THREE.Vector3(crotchX, crotchY, crotchZ)
  ];

  woodParts.push(
    buildSplineBranchGeometry({
      points: trunkPts,
      rStart: 0.160,
      rEnd: 0.118,
      tubularSegs: isTableLod ? 5 : isForestLod ? 7 : 11,
      radialSegs: isTableLod ? 6 : isForestLod ? 7 : 12,
      rootFlare: 0.092,
      fluteCount: 5,
      fluteAmp: 0.18,
      gnarlAmp: 0.08,
      seed: 31 + variant * 7,
      colorStart: [0.68, 0.66, 0.62],
      colorEnd: [0.95, 0.93, 0.89],
      windStart: 0.0,
      windEnd: 0.05,
      uvScaleV: 2.3,
      capTip: false
    })
  );

  const rootCount = isTableLod ? 3 : 5;
  for (let r = 0; r < rootCount; r++) {
    const rAng = (r / rootCount) * Math.PI * 2 + variant * 0.48 + (rng() - 0.5) * 0.28;
    const rLen = 0.32 + rng() * 0.12;
    const rPts = [
      new THREE.Vector3(Math.cos(rAng) * 0.06, 0.22 + rng() * 0.05, Math.sin(rAng) * 0.06),
      new THREE.Vector3(Math.cos(rAng) * (rLen * 0.52), 0.04, Math.sin(rAng) * (rLen * 0.52)),
      new THREE.Vector3(Math.cos(rAng + (rng() - 0.5) * 0.30) * rLen, -0.09, Math.sin(rAng + (rng() - 0.5) * 0.30) * rLen)
    ];
    woodParts.push(
      buildSplineBranchGeometry({
        points: rPts,
        rStart: 0.074,
        rEnd: 0.020,
        tubularSegs: isTableLod ? 3 : isForestLod ? 4 : 5,
        radialSegs: isTableLod ? 4 : isForestLod ? 5 : 7,
        branchCollar: 0.018,
        gnarlAmp: 0.12,
        seed: 90 + r * 11 + variant,
        colorStart: [0.68, 0.66, 0.62],
        colorEnd: [0.54, 0.54, 0.48],
        windStart: 0.0,
        windEnd: 0.0,
        uvScaleV: 2.3
      })
    );
  }

  const canopyNodes = [];
  const domeCenter = new THREE.Vector3(crotchX, 1.48, crotchZ);

  // 7 скелетных ветвей векового грецкого ореха (6 на столе): 4 внешние + плечевые + центральный купол-лидер!
  const limbSpecs = [];
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + variant * 0.65 + (rng() - 0.5) * 0.28;
    limbSpecs.push({
      ang,
      spread: 0.72 + rng() * 0.18,
      topY: 1.46 + rng() * 0.18,
      startY: crotchY - 0.07 - rng() * 0.05,
      r0: 0.074 + rng() * 0.012,
      isUpper: false
    });
  }
  const upperCount = isTableLod ? 1 : 2;
  for (let u = 0; u < upperCount; u++) {
    const ang = u * Math.PI + variant * 1.15 + 0.55 + (rng() - 0.5) * 0.40;
    limbSpecs.push({
      ang,
      spread: 0.34 + rng() * 0.14,
      topY: 1.84 + rng() * 0.12,
      startY: crotchY - 0.02,
      r0: 0.076 + rng() * 0.010,
      isUpper: true
    });
  }
  limbSpecs.push({
    ang: variant * 2.1 + 1.35,
    spread: 0.16 + rng() * 0.08,
    topY: 2.02 + rng() * 0.08,
    startY: crotchY,
    r0: 0.072,
    isUpper: true
  });

  limbSpecs.forEach((limb, lIdx) => {
    const dx = Math.cos(limb.ang);
    const dz = Math.sin(limb.ang);
    const sx = -dz;
    const sz = dx;
    const gnarl = (rng() - 0.5) * 0.22;

    const p0 = new THREE.Vector3(crotchX + dx * 0.02, limb.startY, crotchZ + dz * 0.02);
    const p1 = new THREE.Vector3(
      crotchX + dx * limb.spread * 0.40 + sx * gnarl * 0.5,
      limb.startY + (limb.topY - limb.startY) * 0.46,
      crotchZ + dz * limb.spread * 0.40 + sz * gnarl * 0.5
    );
    const p2 = new THREE.Vector3(
      crotchX + dx * limb.spread * 0.76 + sx * gnarl,
      limb.startY + (limb.topY - limb.startY) * 0.82,
      crotchZ + dz * limb.spread * 0.76 + sz * gnarl
    );
    const p3 = new THREE.Vector3(
      crotchX + dx * limb.spread + sx * gnarl * 0.55,
      limb.topY,
      crotchZ + dz * limb.spread + sz * gnarl * 0.55
    );
    const limbCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, 'centripetal', 0.5);

    woodParts.push(
      buildSplineBranchGeometry({
        points: [p0, p1, p2, p3],
        rStart: limb.r0,
        rEnd: 0.020,
        tubularSegs: isTableLod ? 4 : isForestLod ? 5 : 9,
        radialSegs: isTableLod ? 4 : isForestLod ? 5 : 8,
        branchCollar: limb.r0 * 0.26,
        gnarlAmp: 0.11,
        seed: 200 + lIdx * 19 + variant,
        colorStart: [0.88, 0.86, 0.82],
        colorEnd: [0.98, 0.96, 0.92],
        windStart: 0.05,
        windEnd: 0.20,
        uvScaleV: 2.5
      })
    );

    const secCount = isTableLod ? 2 : limb.isUpper ? 4 : 3;
    for (let s = 0; s < secCount; s++) {
      const tSec = 0.36 + (s / secCount) * 0.54;
      const anchor = limbCurve.getPoint(tSec);
      const secSide = s === 0 ? -1 : s === 1 ? 1 : (s === 2 ? -0.42 : 0.42);
      const secAng = limb.ang + secSide * (0.64 + rng() * 0.30);
      const secLen = (limb.isUpper ? 0.46 : 0.48) * (0.82 + rng() * 0.32);
      const secRise = limb.isUpper ? 0.18 + rng() * 0.18 : 0.16 + rng() * 0.20 - (s === 0 ? 0.10 : 0);

      const sp1 = anchor.clone().add(new THREE.Vector3(Math.cos(secAng) * secLen * 0.54, secRise * 0.64, Math.sin(secAng) * secLen * 0.54));
      const sp2 = anchor.clone().add(new THREE.Vector3(Math.cos(secAng + (rng() - 0.5) * 0.22) * secLen, secRise, Math.sin(secAng + (rng() - 0.5) * 0.22) * secLen));

      woodParts.push(
        buildSplineBranchGeometry({
          points: [anchor, sp1, sp2],
          rStart: limb.r0 * (0.50 - tSec * 0.18),
          rEnd: 0.008,
          tubularSegs: isTableLod ? 2 : isForestLod ? 3 : 5,
          radialSegs: isTableLod ? 4 : isForestLod ? 4 : 6,
          branchCollar: 0.011,
          gnarlAmp: 0.10,
          seed: 500 + lIdx * 41 + s * 13 + variant,
          colorStart: [0.92, 0.90, 0.86],
          colorEnd: [0.98, 0.95, 0.90],
          windStart: 0.10 + tSec * 0.10,
          windEnd: 0.28
        })
      );

      if (!isTableLod) {
        const tertCount = isForestLod ? 1 : 2;
        for (let tr = 0; tr < tertCount; tr++) {
          const tBase = tr === 0 ? sp1.clone().lerp(sp2, 0.48) : sp2.clone();
          const tAng = secAng + (tr === 0 ? -0.58 : 0.50) + (rng() - 0.5) * 0.38;
          const tLen = 0.20 + rng() * 0.12;
          const tEnd = tBase.clone().add(new THREE.Vector3(Math.cos(tAng) * tLen, 0.06 + rng() * 0.12, Math.sin(tAng) * tLen));
          woodParts.push(
            buildSplineBranchGeometry({
              points: [tBase, tBase.clone().lerp(tEnd, 0.55).add(new THREE.Vector3(0, 0.025, 0)), tEnd],
              rStart: 0.010,
              rEnd: 0.004,
              tubularSegs: 2,
              radialSegs: 4,
              seed: 900 + lIdx * 37 + s * 11 + tr,
              colorStart: [0.94, 0.92, 0.88],
              colorEnd: [0.96, 0.94, 0.88],
              windStart: 0.22,
              windEnd: 0.34
            })
          );
          canopyNodes.push({
            pos: tEnd.clone(),
            dir: new THREE.Vector3().subVectors(tEnd, tBase).normalize(),
            scale: 0.96 + rng() * 0.28,
            isTop: limb.isUpper || tEnd.y > 1.72
          });
        }
      }

      canopyNodes.push({
        pos: sp2.clone(),
        dir: new THREE.Vector3().subVectors(sp2, anchor).normalize(),
        scale: (isTableLod ? 1.24 : 1.08) + rng() * 0.22,
        isTop: limb.isUpper || sp2.y > 1.72
      });
    }

    canopyNodes.push({
      pos: p3.clone(),
      dir: new THREE.Vector3().subVectors(p3, p2).normalize(),
      scale: (isTableLod ? 1.28 : 1.16) + rng() * 0.20,
      isTop: limb.isUpper || p3.y > 1.66
    });
  });

  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpMat = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();

  canopyNodes.forEach((node) => {
    const outDir = new THREE.Vector3().subVectors(node.pos, domeCenter);
    if (outDir.lengthSq() < 1e-4) outDir.set(0, 1, 0);
    else outDir.normalize();

    const right = new THREE.Vector3().crossVectors(upVec, outDir);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    else right.normalize();
    const tangentUp = new THREE.Vector3().crossVectors(outDir, right).normalize();

    tmpMat.makeBasis(right, tangentUp, outDir);
    tmpQuat.setFromRotationMatrix(tmpMat);

    const warmth = (rng() - 0.5) * 0.14;
    const nodeTint = [
      0.98 + warmth * 0.7 + (node.isTop ? 0.05 : 0.0),
      1.00 + warmth * 0.3 + (node.isTop ? 0.04 : 0.0),
      0.92 - warmth * 0.4
    ];

    const shells = isTableLod ? 3 : 4;
    for (let k = 0; k < shells; k++) {
      let qShell;
      let snowExp = 0.55;
      if (k === 0) {
        const spin = new THREE.Quaternion().setFromAxisAngle(outDir, (rng() - 0.5) * 1.4);
        const tilt = new THREE.Quaternion().setFromAxisAngle(right, -0.18 + (rng() - 0.5) * 0.25);
        qShell = tmpQuat.clone().premultiply(tilt).premultiply(spin);
        snowExp = 0.40;
      } else if (k === 1) {
        const horizMat = new THREE.Matrix4().makeBasis(right, new THREE.Vector3().crossVectors(upVec, right).normalize(), upVec);
        const qH = new THREE.Quaternion().setFromRotationMatrix(horizMat);
        const ySpin = new THREE.Quaternion().setFromAxisAngle(upVec, rng() * Math.PI * 2);
        const tPitch = new THREE.Quaternion().setFromAxisAngle(right, (rng() - 0.5) * 0.35);
        qShell = qH.premultiply(tPitch).premultiply(ySpin);
        snowExp = 1.0;
      } else {
        const side = k === 2 ? 1 : -1;
        const yawQ = new THREE.Quaternion().setFromAxisAngle(upVec, side * (0.68 + rng() * 0.32));
        const pitchQ = new THREE.Quaternion().setFromAxisAngle(right, 0.36 + (rng() - 0.5) * 0.26);
        const rollQ = new THREE.Quaternion().setFromAxisAngle(outDir, (rng() - 0.5) * 0.9);
        qShell = tmpQuat.clone().premultiply(rollQ).premultiply(pitchQ).premultiply(yawQ);
        snowExp = 0.65;
      }

      const jitterPos = node.pos.clone().add(
        new THREE.Vector3(
          (rng() - 0.5) * 0.18 * node.scale,
          (rng() - 0.42) * 0.14 * node.scale,
          (rng() - 0.5) * 0.18 * node.scale
        )
      );

      const w = (0.42 + rng() * 0.14) * node.scale;
      const h = (0.40 + rng() * 0.14) * node.scale;
      foliageParts.push(
        buildCurvedFoliageShell({
          width: w,
          height: h,
          segX: isForestLod ? 1 : 2,
          segY: isTableLod ? 1 : 2,
          archDrop: h * 0.10,
          tipLift: h * 0.02,
          crossCup: w * 0.18,
          anchorAtBase: false,
          position: jitterPos,
          quaternion: qShell,
          domeCenter,
          domeRadius: 1.08,
          domeBlend: 0.74,
          aoBase: k === 0 ? 0.72 : 0.80,
          aoTip: k === 0 ? 0.96 : 1.06,
          colorTint: nodeTint,
          windPrimary: 0.22 + (node.isTop ? 0.12 : 0.04),
          windFlutter: 0.44 + rng() * 0.24,
          snowExposure: snowExp
        })
      );
    }
  });

  return {
    trunkGeo: mergeHeroGeometries(woodParts),
    foliageGeo: mergeHeroGeometries(foliageParts)
  };
}

// ============================================================================
// 7. PBR + SSS + ВЕТЕР + РЕАЛИСТИЧНЫЕ СЕЗОННЫЕ ШЕЙДЕРЫ v2 (ТОЧНЫЙ СНЕГ ПО ЛАПАМ!)
// ============================================================================
export function createHeroBarkMaterial({
  barkTextures,
  species = 'cedar',
  clippingPlanes = null,
  windStrength = 0.045
}) {
  const isCedar = species === 'cedar';
  const uniforms = {
    uTime: { value: 0.0 },
    uWindStrength: { value: windStrength },
    uSnowMix: { value: 0.0 }
  };

  const mat = new THREE.MeshStandardMaterial({
    color: isCedar ? '#ebdacb' : '#ebe6dd',
    map: barkTextures.map,
    normalMap: barkTextures.normalMap,
    normalScale: new THREE.Vector2(isCedar ? 1.45 : 1.35, isCedar ? 1.45 : 1.35),
    roughnessMap: barkTextures.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    vertexColors: true,
    clippingPlanes: clippingPlanes || undefined
  });

  mat.userData.heroTreeUniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uSnowMix = uniforms.uSnowMix;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 aWind;
        uniform float uTime;
        uniform float uWindStrength;
        varying float vTreeLocalY;
        varying vec3 vTreeWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTreeLocalY = position.y;
        float instSeed = 0.0;
        #ifdef USE_INSTANCING
          instSeed = instanceMatrix[3][0] * 0.73 + instanceMatrix[3][2] * 1.19;
        #endif
        float sway = aWind.x * uWindStrength;
        transformed.x += sin(uTime * 1.25 + instSeed + position.y * 0.9) * sway;
        transformed.z += cos(uTime * 0.95 + instSeed * 1.4 + position.x * 1.1) * sway * 0.75;
        mat3 worldNormMat = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          worldNormMat = worldNormMat * mat3(instanceMatrix);
        #endif
        vTreeWorldNormal = normalize(worldNormMat * normal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSnowMix;
        varying float vTreeLocalY;
        varying vec3 vTreeWorldNormal;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float mossMask = smoothstep(0.42, -0.02, vTreeLocalY) * smoothstep(-0.15, 0.65, vTreeWorldNormal.y + 0.25);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.16, 0.07), mossMask * 0.40);
        float barkSnow = smoothstep(0.48, 0.85, vTreeWorldNormal.y) * smoothstep(0.22, 0.70, vTreeLocalY) * uSnowMix;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.96), barkSnow * 0.84);`
      );
  };

  mat.customProgramCacheKey = () => `imamat_hero_bark_${species}_${clippingPlanes ? 'clip' : 'full'}_v2`;
  return mat;
}

export function createHeroFoliageMaterial({
  foliageTextures,
  species = 'cedar',
  clippingPlanes = null,
  windStrength = 0.045,
  sunDirection = new THREE.Vector3(0.58, 0.68, 0.44).normalize()
}) {
  const isCedar = species === 'cedar';
  const uniforms = {
    uTime: { value: 0.0 },
    uWindStrength: { value: windStrength },
    uSunDir: { value: sunDirection.clone().normalize() },
    uSpringMix: { value: 0.0 },
    uAutumnMix: { value: 0.0 },
    uSnowMix: { value: 0.0 }
  };

  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: foliageTextures.map,
    normalMap: foliageTextures.normalMap,
    normalScale: new THREE.Vector2(isCedar ? 1.25 : 1.08, isCedar ? 1.25 : 1.08),
    roughnessMap: foliageTextures.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    vertexColors: true,
    clippingPlanes: clippingPlanes || undefined
  });

  mat.userData.heroTreeUniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSpringMix = uniforms.uSpringMix;
    shader.uniforms.uAutumnMix = uniforms.uAutumnMix;
    shader.uniforms.uSnowMix = uniforms.uSnowMix;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 aWind;
        attribute float aSnowUp;
        uniform float uTime;
        uniform float uWindStrength;
        varying float vCanopyHeight;
        varying float vSnowUp;
        varying vec3 vWorldPos;
        varying vec3 vWorldNor;
        varying float vAutumnVar;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCanopyHeight = clamp((position.y - 0.45) / 1.75, 0.0, 1.0);
        vSnowUp = aSnowUp;
        float instSeed = 0.0;
        #ifdef USE_INSTANCING
          instSeed = instanceMatrix[3][0] * 0.73 + instanceMatrix[3][2] * 1.19;
        #endif
        float sway = aWind.x * uWindStrength;
        transformed.x += sin(uTime * 1.25 + instSeed + position.y * 0.9) * sway;
        transformed.z += cos(uTime * 0.95 + instSeed * 1.4 + position.x * 1.1) * sway * 0.75;
        float flutter = aWind.y * uWindStrength * ${isCedar ? '0.26' : '0.44'};
        float fPhase = uTime * ${isCedar ? '2.8' : '3.6'} + instSeed * 2.1 + position.x * 5.2 + position.z * 4.7;
        transformed.x += sin(fPhase) * flutter;
        transformed.y += cos(fPhase * 1.17) * flutter * 0.55;
        transformed.z += sin(fPhase * 0.87 + 1.4) * flutter;

        vec4 wp = vec4(transformed, 1.0);
        mat3 wnMat = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wnMat = wnMat * mat3(instanceMatrix);
        #endif
        wp = modelMatrix * wp;
        vWorldPos = wp.xyz;
        vWorldNor = normalize(wnMat * normal);
        vAutumnVar = fract(sin(dot(position.xz + vec2(instSeed * 0.17), vec2(12.9898, 78.233))) * 43758.5453);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDir;
        uniform float uSpringMix;
        uniform float uAutumnMix;
        uniform float uSnowMix;
        varying float vCanopyHeight;
        varying float vSnowUp;
        varying vec3 vWorldPos;
        varying vec3 vWorldNor;
        varying float vAutumnVar;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Свежий весенний солнечный оттенок молодой листвы и побегов хвои
        diffuseColor.rgb *= mix(vec3(1.0), ${isCedar ? 'vec3(1.04, 1.12, 0.96)' : 'vec3(1.08, 1.18, 0.88)'}, uSpringMix * (0.45 + 0.55 * vCanopyHeight));
        // Сезонная палитра: орех золотится охрой и янтарём (а зимой переходит в тёплую морозную бронзу + иней!)
        ${isCedar
          ? `diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.04, 0.96, 0.86), uAutumnMix * 0.28);`
          : `float lumLeaf = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
             vec3 goldTone = mix(vec3(0.74, 0.44, 0.09), vec3(0.92, 0.66, 0.15), clamp(vAutumnVar * 0.7 + vCanopyHeight * 0.45, 0.0, 1.0));
             vec3 russetTone = vec3(0.46, 0.21, 0.07);
             vec3 autumnCol = mix(russetTone, goldTone, smoothstep(0.05, 0.34, lumLeaf)) * (0.62 + lumLeaf * 2.15);
             float effectiveAutumn = clamp(uAutumnMix + uSnowMix * 0.75, 0.0, 1.0);
             float branchTurn = smoothstep(0.10, 0.90, effectiveAutumn * 1.15 + (vAutumnVar - 0.5) * 0.28);
             diffuseColor.rgb = mix(diffuseColor.rgb, autumnCol, branchTurn * 0.92);`
        }
        // Точные снежные шапки на ВЕРХНИХ плоскостях КАЖДОЙ горизонтальной лапы (через aSnowUp, без заливания всей вершины!)
        float snowPatch = smoothstep(${isCedar ? '0.42' : '0.52'}, ${isCedar ? '0.88' : '0.94'}, vSnowUp + (vAutumnVar - 0.5) * 0.24);
        float snowMask = snowPatch * (0.62 + 0.38 * vCanopyHeight) * uSnowMix;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.98), snowMask * ${isCedar ? '0.86' : '0.72'});`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 viewDirW = normalize(cameraPosition - vWorldPos);
        vec3 sunDirN = normalize(uSunDir);
        float backLight = pow(clamp(dot(viewDirW, -sunDirN), 0.0, 1.0), 2.8);
        float wrapSun = clamp(dot(normalize(vWorldNor), sunDirN) * 0.5 + 0.5, 0.0, 1.0);
        vec3 sssBase = ${isCedar ? 'vec3(0.10, 0.20, 0.08)' : 'vec3(0.24, 0.32, 0.06)'};
        vec3 sssAutumn = vec3(0.38, 0.21, 0.04);
        vec3 sssTint = mix(sssBase, sssAutumn, clamp(uAutumnMix + uSnowMix * 0.6, 0.0, 1.0) * ${isCedar ? '0.18' : '0.85'}) * (1.0 - uSnowMix * 0.70);
        float sssWeight = (0.10 + 0.32 * wrapSun + 0.58 * backLight) * (0.30 + 0.70 * vCanopyHeight);
        totalEmissiveRadiance += diffuseColor.rgb * sssTint * sssWeight;`
      );
  };

  mat.customProgramCacheKey = () => `imamat_hero_foliage_${species}_${clippingPlanes ? 'clip' : 'full'}_v2`;

  const customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: foliageTextures.map,
    alphaTest: 0.42
  });
  customDepthMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 aWind;
        uniform float uTime;
        uniform float uWindStrength;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float instSeed = 0.0;
        #ifdef USE_INSTANCING
          instSeed = instanceMatrix[3][0] * 0.73 + instanceMatrix[3][2] * 1.19;
        #endif
        float sway = aWind.x * uWindStrength;
        transformed.x += sin(uTime * 1.25 + instSeed + position.y * 0.9) * sway;
        transformed.z += cos(uTime * 0.95 + instSeed * 1.4 + position.x * 1.1) * sway * 0.75;`
      );
  };
  customDepthMaterial.customProgramCacheKey = () => `imamat_hero_foliage_depth_${species}_v2`;
  mat.userData.customDepthMaterial = customDepthMaterial;

  return mat;
}

export function createHeroTreeShowcaseAsset({
  species = 'cedar',
  variant = 0,
  scale = 1.0,
  sunDirection = new THREE.Vector3(0.58, 0.68, 0.44).normalize()
} = {}) {
  const isCedar = species === 'cedar';
  const barkTextures = createHeroBarkTextures(species);
  const foliageTextures = isCedar ? createCedarFoliageTextures() : createWalnutFoliageTextures();
  const { trunkGeo, foliageGeo } = isCedar
    ? createHeroCedarGeometrySet({ variant })
    : createHeroWalnutGeometrySet({ variant });

  const barkMat = createHeroBarkMaterial({ barkTextures, species });
  const foliageMat = createHeroFoliageMaterial({ foliageTextures, species, sunDirection });

  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  trunkMesh.name = `hero_${species}_trunk`;

  const foliageMesh = new THREE.Mesh(foliageGeo, foliageMat);
  foliageMesh.castShadow = true;
  foliageMesh.receiveShadow = true;
  foliageMesh.customDepthMaterial = foliageMat.userData.customDepthMaterial;
  foliageMesh.name = `hero_${species}_foliage`;

  const group = new THREE.Group();
  group.name = `hero_${species}_tree_v${variant}`;
  group.scale.setScalar(scale);
  group.add(trunkMesh, foliageMesh);

  const trunkTris = trunkGeo.index ? Math.round(trunkGeo.index.count / 3) : Math.round(trunkGeo.attributes.position.count / 3);
  const foliageTris = foliageGeo.index ? Math.round(foliageGeo.index.count / 3) : Math.round(foliageGeo.attributes.position.count / 3);

  const update = (elapsed, { windStrength = 0.045, autumnMix = 0.0, snowMix = 0.0, sunDir = null } = {}) => {
    const bu = barkMat.userData.heroTreeUniforms;
    const fu = foliageMat.userData.heroTreeUniforms;
    if (bu) {
      bu.uTime.value = elapsed;
      bu.uWindStrength.value = windStrength;
      bu.uSnowMix.value = snowMix;
    }
    if (fu) {
      fu.uTime.value = elapsed;
      fu.uWindStrength.value = windStrength;
      fu.uAutumnMix.value = autumnMix;
      fu.uSnowMix.value = snowMix;
      if (sunDir) fu.uSunDir.value.copy(sunDir).normalize();
    }
  };

  const dispose = () => {
    trunkGeo.dispose();
    foliageGeo.dispose();
    barkMat.dispose();
    foliageMat.userData.customDepthMaterial?.dispose();
    foliageMat.dispose();
    barkTextures.dispose();
    foliageTextures.dispose();
  };

  return {
    group,
    trunkMesh,
    foliageMesh,
    stats: {
      species,
      variant,
      trunkTris,
      foliageTris,
      totalTris: trunkTris + foliageTris
    },
    update,
    dispose
  };
}

/**
 * Единый инстанс-пакет эталонных лесов Кавказа (Кавказский кедр + Грецкий орех) для массового озеленения всех 4 сцен:
 * - Автоматически распределяет позиции по 3 неповторяющимся органическим вариантам кроны (variant 0..2);
 * - Делит один набор 1024² PBR-текстур (и может переиспользовать sharedTextures для дальнего ландшафта);
 * - Поддерживает живые 4 сезона (spring / summer / autumn / winter), ветер, clippingPlanes и чистый dispose().
 */
export function createCaucasusHeroForestPack({
  cedarItems = [],
  walnutItems = [],
  lod = 'forest',
  variantCount = 3,
  clippingPlanes = null,
  windStrength = 0.036,
  sunDirection = new THREE.Vector3(0.58, 0.68, 0.44).normalize(),
  castShadow = true,
  receiveShadow = true,
  useCustomDepth = true,
  seasonPhase = 'summer',
  sharedTextures = null
} = {}) {
  const safeVariants = Math.max(1, Math.min(3, Math.round(variantCount)));
  const ownTextures = !sharedTextures;
  const textures = sharedTextures || {
    cedarBark: cedarItems.length > 0 ? createHeroBarkTextures('cedar') : null,
    cedarFoliage: cedarItems.length > 0 ? createCedarFoliageTextures() : null,
    walnutBark: walnutItems.length > 0 ? createHeroBarkTextures('walnut') : null,
    walnutFoliage: walnutItems.length > 0 ? createWalnutFoliageTextures() : null
  };

  // Если передали sharedTextures, но в нём отсутствовал один из видов — аккуратно догенерируем
  const ownedExtraTextures = [];
  if (cedarItems.length > 0 && !textures.cedarBark) {
    textures.cedarBark = createHeroBarkTextures('cedar');
    ownedExtraTextures.push(textures.cedarBark);
  }
  if (cedarItems.length > 0 && !textures.cedarFoliage) {
    textures.cedarFoliage = createCedarFoliageTextures();
    ownedExtraTextures.push(textures.cedarFoliage);
  }
  if (walnutItems.length > 0 && !textures.walnutBark) {
    textures.walnutBark = createHeroBarkTextures('walnut');
    ownedExtraTextures.push(textures.walnutBark);
  }
  if (walnutItems.length > 0 && !textures.walnutFoliage) {
    textures.walnutFoliage = createWalnutFoliageTextures();
    ownedExtraTextures.push(textures.walnutFoliage);
  }

  const group = new THREE.Group();
  group.name = `caucasus_hero_forest_${lod}`;

  const ownedGeos = [];
  const ownedMats = [];
  const barkMaterials = [];
  const foliageMaterials = [];
  const cedarMeshes = [];
  const walnutMeshes = [];

  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  // Мягкие природные полутона (0.89..1.05 вокруг белого) — сохраняют авторские 1024² текстуры без затемнения!
  const walnutTints = ['#ffffff', '#f4f7ea', '#edf3e4', '#fbf5e5', '#e8efe4'];
  const cedarTints = ['#ffffff', '#f1f7f0', '#e8f1eb', '#f7f8ee', '#e6eee9'];

  const buildSpeciesPools = (species, items, barkTex, folTex) => {
    if (!items.length || !barkTex || !folTex) return;
    const isCedar = species === 'cedar';
    const barkMat = createHeroBarkMaterial({ barkTextures: barkTex, species, clippingPlanes, windStrength });
    const folMat = createHeroFoliageMaterial({ foliageTextures: folTex, species, clippingPlanes, windStrength, sunDirection });
    ownedMats.push(barkMat, folMat);
    barkMaterials.push(barkMat);
    foliageMaterials.push(folMat);

    // Распределяем деревья по вариантам кроны 0..safeVariants-1
    const buckets = Array.from({ length: safeVariants }, () => []);
    for (let i = 0; i < items.length; i++) {
      buckets[i % safeVariants].push({ item: items[i], origIdx: i });
    }

    const palette = isCedar ? cedarTints : walnutTints;
    buckets.forEach((bucket, vIdx) => {
      if (!bucket.length) return;
      const { trunkGeo, foliageGeo } = isCedar
        ? createHeroCedarGeometrySet({ variant: vIdx, lod })
        : createHeroWalnutGeometrySet({ variant: vIdx, lod });
      ownedGeos.push(trunkGeo, foliageGeo);

      const tInst = new THREE.InstancedMesh(trunkGeo, barkMat, bucket.length);
      const fInst = new THREE.InstancedMesh(foliageGeo, folMat, bucket.length);
      tInst.castShadow = castShadow;
      tInst.receiveShadow = receiveShadow;
      fInst.castShadow = castShadow;
      fInst.receiveShadow = receiveShadow;
      if (useCustomDepth && folMat.userData.customDepthMaterial) {
        fInst.customDepthMaterial = folMat.userData.customDepthMaterial;
      }

      bucket.forEach(({ item, origIdx }, idx) => {
        const sx = item.scaleX ?? item.scale ?? 1.0;
        const sy = item.scaleY ?? item.scale ?? 1.0;
        const sz = item.scaleZ ?? item.scale ?? sx;
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(item.rotX ?? 0, item.rotY ?? origIdx * 1.17, item.rotZ ?? 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        tInst.setMatrixAt(idx, dummy.matrix);
        fInst.setMatrixAt(idx, dummy.matrix);

        if (item.colorTint) {
          tmpCol.set(item.colorTint);
        } else {
          const tintIdx = Math.abs(Math.floor(item.tintSeed ?? origIdx)) % palette.length;
          tmpCol.set(palette[tintIdx]);
        }
        fInst.setColorAt(idx, tmpCol);
      });

      tInst.instanceMatrix.needsUpdate = true;
      fInst.instanceMatrix.needsUpdate = true;
      if (fInst.instanceColor) fInst.instanceColor.needsUpdate = true;
      group.add(tInst, fInst);
      if (isCedar) cedarMeshes.push({ trunk: tInst, foliage: fInst });
      else walnutMeshes.push({ trunk: tInst, foliage: fInst });
    });
  };

  buildSpeciesPools('cedar', cedarItems, textures.cedarBark, textures.cedarFoliage);
  buildSpeciesPools('walnut', walnutItems, textures.walnutBark, textures.walnutFoliage);

  const setSeasonPhase = (phase = 'summer') => {
    const springMix = phase === 'spring' ? 1.0 : 0.0;
    const autumnMix = phase === 'autumn' ? 1.0 : 0.0;
    const snowMix = phase === 'winter' ? 1.0 : 0.0;
    barkMaterials.forEach((m) => {
      if (m.userData.heroTreeUniforms) {
        m.userData.heroTreeUniforms.uSnowMix.value = snowMix;
      }
    });
    foliageMaterials.forEach((m) => {
      if (m.userData.heroTreeUniforms) {
        m.userData.heroTreeUniforms.uSpringMix.value = springMix;
        m.userData.heroTreeUniforms.uAutumnMix.value = autumnMix;
        m.userData.heroTreeUniforms.uSnowMix.value = snowMix;
      }
    });
  };
  setSeasonPhase(seasonPhase);

  const update = (elapsed, { windStrength: ws = null, sunDir = null } = {}) => {
    barkMaterials.forEach((m) => {
      const u = m.userData.heroTreeUniforms;
      if (!u) return;
      u.uTime.value = elapsed;
      if (ws !== null) u.uWindStrength.value = ws;
    });
    foliageMaterials.forEach((m) => {
      const u = m.userData.heroTreeUniforms;
      if (!u) return;
      u.uTime.value = elapsed;
      if (ws !== null) u.uWindStrength.value = ws;
      if (sunDir) u.uSunDir.value.copy(sunDir).normalize();
    });
  };

  const dispose = () => {
    ownedGeos.forEach((g) => g.dispose());
    ownedMats.forEach((m) => {
      m.userData?.customDepthMaterial?.dispose?.();
      m.dispose();
    });
    ownedExtraTextures.forEach((t) => t?.dispose?.());
    if (ownTextures) {
      textures.cedarBark?.dispose?.();
      textures.cedarFoliage?.dispose?.();
      textures.walnutBark?.dispose?.();
      textures.walnutFoliage?.dispose?.();
    }
  };

  return {
    group,
    textures,
    cedarMeshes,
    walnutMeshes,
    setSeasonPhase,
    update,
    dispose
  };
}
