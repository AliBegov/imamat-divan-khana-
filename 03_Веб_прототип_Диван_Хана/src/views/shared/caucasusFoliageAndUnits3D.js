// Общий модуль высокодетальной 3D-флоры, анатомической пехоты и осадных укреплений (Этап 2):
// - Ботанические RGBA-атласы (бук/дуб, сосна/ель, лесной папоротник, плетёные сапёрные туры)
// - Объединённые 3D-кроны с вынесенными сферическими нормалями и запечённым AO (60–120 FPS InstancedMesh)
// - Анатомические фигурки пехотинцев РИ (шинель, ранцы, кивера, скрещённые ремни, штыки) и мюридов (черкеска, папаха, газыри, кинжал)
// - Реалистичные двускатные офицерские палатки, плетёные туры с кольями и спицованные колёса обоза
import * as THREE from 'three';

function hash01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Объединяет массив BufferGeometry в одну индексированную BufferGeometry с position, normal, uv и color.
 */
export function mergeBufferGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  const hasAnimPart = geos.some((g) => Boolean(g.attributes.aAnimPart));
  const normalized = geos.map((src) => {
    const pos = src.attributes.position;
    const count = pos.count;
    let nor = src.attributes.normal;
    if (!nor) {
      src.computeVertexNormals();
      nor = src.attributes.normal;
    }
    const uv = src.attributes.uv;
    const col = src.attributes.color;
    const animPart = src.attributes.aAnimPart;
    const idx = src.getIndex();
    const idxCount = idx ? idx.count : count;
    totalVerts += count;
    totalIdx += idxCount;
    return { count, pos, nor, uv, col, animPart, idx, idxCount };
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const animParts = hasAnimPart ? new Float32Array(totalVerts) : null;
  const indices = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (let g = 0; g < normalized.length; g++) {
    const item = normalized[g];
    for (let v = 0; v < item.count; v++) {
      const dst1 = vOffset + v;
      const dst3 = dst1 * 3;
      const dst2 = dst1 * 2;
      positions[dst3] = item.pos.getX(v);
      positions[dst3 + 1] = item.pos.getY(v);
      positions[dst3 + 2] = item.pos.getZ(v);
      normals[dst3] = item.nor.getX(v);
      normals[dst3 + 1] = item.nor.getY(v);
      normals[dst3 + 2] = item.nor.getZ(v);
      uvs[dst2] = item.uv ? item.uv.getX(v) : 0.5;
      uvs[dst2 + 1] = item.uv ? item.uv.getY(v) : 0.5;
      if (item.col) {
        colors[dst3] = item.col.getX(v);
        colors[dst3 + 1] = item.col.getY(v);
        colors[dst3 + 2] = item.col.getZ(v);
      } else {
        colors[dst3] = 1.0;
        colors[dst3 + 1] = 1.0;
        colors[dst3 + 2] = 1.0;
      }
      if (animParts) {
        animParts[dst1] = item.animPart ? item.animPart.getX(v) : 0.0;
      }
    }
    if (item.idx) {
      for (let i = 0; i < item.idxCount; i++) {
        indices[iOffset + i] = vOffset + item.idx.getX(i);
      }
    } else {
      for (let i = 0; i < item.count; i++) {
        indices[iOffset + i] = vOffset + i;
      }
    }
    vOffset += item.count;
    iOffset += item.idxCount;
  }

  geos.forEach((g) => g.dispose());
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (animParts) {
    out.setAttribute('aAnimPart', new THREE.BufferAttribute(animParts, 1));
  }
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

function tagAnimPart(geo, partId) {
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count);
  arr.fill(partId);
  geo.setAttribute('aAnimPart', new THREE.BufferAttribute(arr, 1));
  return geo;
}

function srgbToLinear(c) {
  const v = Math.max(0, Math.min(1, c));
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function setGeoColor(geo, r, g, b) {
  const count = geo.attributes.position.count;
  const cols = new Float32Array(count * 3);
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = lr;
    cols[i * 3 + 1] = lg;
    cols[i * 3 + 2] = lb;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

function makePartBox(w, h, d, tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, color = [1, 1, 1]) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(tx, ty, tz);
  return setGeoColor(g, color[0], color[1], color[2]);
}

function makePartCyl(rt, rb, h, segs, tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, color = [1, 1, 1]) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(tx, ty, tz);
  return setGeoColor(g, color[0], color[1], color[2]);
}

function makePartSphere(rad, segs, rings, tx = 0, ty = 0, tz = 0, sx = 1, sy = 1, sz = 1, color = [1, 1, 1]) {
  const g = new THREE.SphereGeometry(rad, segs, rings);
  g.scale(sx, sy, sz);
  g.translate(tx, ty, tz);
  return setGeoColor(g, color[0], color[1], color[2]);
}

// =============================================================================
// 1. БОТАНИЧЕСКИЕ RGBA-АТЛАСЫ (512x512, нейтрально-светлый тон под instanceColor)
// =============================================================================
export function createBeechFoliageAtlasTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    // Ветвистый каркас веточек кавказского восточного бука (Fagus orientalis)
    const twigs = [
      [256, 496, 256, 240, 10],
      [256, 390, 134, 245, 6.5],
      [256, 360, 382, 225, 6.5],
      [256, 295, 182, 136, 4.8],
      [256, 290, 330, 132, 4.8],
      [182, 296, 96, 178, 3.8],
      [330, 282, 420, 174, 3.8],
      [256, 232, 256, 74, 3.6],
      [212, 200, 138, 108, 2.8],
      [300, 198, 374, 106, 2.8]
    ];
    ctx.lineCap = 'round';
    twigs.forEach(([x0, y0, x1, y1, lw]) => {
      ctx.strokeStyle = 'rgba(118, 96, 76, 0.96)';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    });

    // ~215 плотных многослойных зубчатых листьев с прожилками и солнечным градиентом
    const leafCount = 215;
    for (let i = 0; i < leafCount; i++) {
      const a = hash01(i * 1.37 + 2.1) * Math.PI * 2;
      const rad = Math.pow(hash01(i * 2.71 + 4.3), 0.58) * 204;
      const cx = 256 + Math.cos(a) * rad * 1.04;
      const cy = 248 + Math.sin(a) * rad * 0.95 - 12;
      const len = 26 + hash01(i * 3.13) * 27;
      const wid = len * (0.48 + hash01(i * 4.71) * 0.16);
      const rot = a + (hash01(i * 5.93) - 0.5) * 1.15;
      const depthLayer = i / leafCount; // глубокие листья темнее, верхние — солнечные
      const lum = Math.round(132 + depthLayer * 116);
      const rTint = Math.min(255, Math.round(lum * (0.94 + depthLayer * 0.10)));
      const gTint = Math.min(255, Math.round(lum * 1.07 + 8));
      const bTint = Math.max(96, Math.round(lum * 0.84 - 10));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      const grad = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
      grad.addColorStop(0.0, `rgba(${Math.max(82, rTint - 24)}, ${Math.max(92, gTint - 20)}, ${Math.max(72, bTint - 18)}, 0.99)`);
      grad.addColorStop(0.55, `rgba(${rTint}, ${gTint}, ${bTint}, 0.99)`);
      grad.addColorStop(1.0, `rgba(${Math.min(255, rTint + 24)}, ${Math.min(255, gTint + 20)}, ${Math.min(242, bTint + 10)}, 0.99)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-len * 0.48, 0);
      ctx.quadraticCurveTo(-len * 0.12, -wid * 0.60, len * 0.52, 0);
      ctx.quadraticCurveTo(-len * 0.12, wid * 0.60, -len * 0.48, 0);
      ctx.closePath();
      ctx.fill();

      // Центральная жилка и боковые прожилки листа бука
      ctx.strokeStyle = `rgba(${Math.max(78, rTint - 48)}, ${Math.max(88, gTint - 42)}, ${Math.max(66, bTint - 44)}, 0.62)`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-len * 0.44, 0);
      ctx.lineTo(len * 0.44, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createConiferBoughAtlasTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    // Тонкая разветвлённая хвойная лапа пихты Нордмана / кавказской сосны
    const shoots = [
      [256, 496, 256, 56, 8.5],
      [256, 424, 96, 290, 5.5],
      [256, 418, 416, 286, 5.5],
      [256, 344, 88, 206, 5.0],
      [256, 338, 424, 204, 5.0],
      [256, 260, 118, 134, 4.2],
      [256, 254, 394, 132, 4.2],
      [256, 178, 166, 78, 3.4],
      [256, 174, 346, 80, 3.4],
      [168, 282, 112, 232, 3.0],
      [344, 276, 400, 228, 3.0]
    ];
    ctx.lineCap = 'round';
    shoots.forEach(([x0, y0, x1, y1, lw], shIdx) => {
      ctx.strokeStyle = 'rgba(116, 84, 62, 0.96)';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      // Пышные перистые пучки тонких хвоинок с яркими молодыми кончиками побегов
      const steps = 22;
      const bAng = Math.atan2(y1 - y0, x1 - x0);
      for (let s = 1; s <= steps; s++) {
        const u = s / steps;
        const px = x0 + (x1 - x0) * u;
        const py = y0 + (y1 - y0) * u;
        for (let k = -5; k <= 5; k++) {
          if (k === 0 && s < steps - 1) continue;
          const sideSign = k >= 0 ? 1 : -1;
          const spread = 0.24 + Math.abs(k) * 0.14 + (hash01(shIdx * 41 + s * 17 + k) - 0.5) * 0.14;
          const nAng = bAng + sideSign * spread;
          const nLen = (24 + hash01(shIdx * 19 + s * 9 + k * 3) * 24) * (1.10 - u * 0.34);
          const tipLift = Math.pow(u, 0.85) * 95;
          const lum = Math.min(250, Math.round(136 + tipLift - Math.abs(k) * 5));
          ctx.strokeStyle = `rgba(${Math.max(96, lum - 10)}, ${Math.min(255, lum + 16)}, ${Math.max(88, lum - 14)}, 0.96)`;
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(nAng) * nLen, py + Math.sin(nAng) * nLen);
          ctx.stroke();
        }
      }

      // Небольшие горные шишки у основания средних побегов
      if (shIdx >= 1 && shIdx <= 4) {
        const cx = x0 + (x1 - x0) * 0.42;
        const cy = y0 + (y1 - y0) * 0.42;
        ctx.fillStyle = 'rgba(136, 92, 58, 0.94)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 5, 7, 11, bAng * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createFernUndergrowthTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    const frondCount = 9;
    for (let f = 0; f < frondCount; f++) {
      const angle = -Math.PI * 0.5 + (f - (frondCount - 1) * 0.5) * 0.34;
      const length = 220 + hash01(f * 5.2) * 145;
      const lum = Math.round(168 + (f % 3) * 26);

      ctx.save();
      ctx.translate(256, 488);
      ctx.rotate(angle + Math.PI * 0.5);
      // Стебель вайи папоротника
      ctx.strokeStyle = `rgba(${lum - 34}, ${lum - 14}, ${lum - 48}, 0.95)`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo((f - 4) * 12, -length * 0.55, (f - 4) * 22, -length);
      ctx.stroke();

      // Перья листа папоротника по бокам
      const pinnae = 14;
      for (let p = 1; p <= pinnae; p++) {
        const u = p / pinnae;
        const yPos = -u * length * 0.96;
        const xBase = (f - 4) * 16 * u;
        const wing = Math.sin(u * Math.PI * 0.92) * 56 + 10;
        const tipFade = Math.min(255, Math.round(lum + u * 28));
        ctx.fillStyle = `rgba(${tipFade - 14}, ${tipFade}, ${tipFade - 26}, 0.96)`;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(xBase + side * wing * 0.52, yPos, wing * 0.54, 11.5, side * -0.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createWickerGabionTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5f3f21';
    ctx.fillRect(0, 0, 256, 256);
    // Горизонтальное плетение лозы
    for (let y = 0; y < 256; y += 12) {
      const rowAlt = (y / 12) % 2;
      for (let x = 0; x < 256; x += 28) {
        const shade = 78 + Math.round(hash01(x * 0.3 + y * 1.1) * 48);
        ctx.fillStyle = `rgb(${shade + 24}, ${shade - 4}, ${Math.max(20, shade - 36)})`;
        ctx.fillRect(x + rowAlt * 10, y + 1, 24, 9);
        ctx.fillStyle = 'rgba(28, 18, 9, 0.5)';
        ctx.fillRect(x, y + 10, 28, 2);
      }
    }
    // Вертикальные колья каркаса тура
    for (let vx = 8; vx < 256; vx += 32) {
      ctx.fillStyle = 'rgba(42, 26, 12, 0.55)';
      ctx.fillRect(vx, 0, 5, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// =============================================================================
// 2. ОБЪЕДИНЁННАЯ 3D-ГЕОМЕТРИЯ СТВОЛОВ, КРОН ЛИСТВЫ И КУСТАРНИКА
// =============================================================================
function makeSmoothTaperedTrunk({
  yMin = -0.16,
  yMax = 0.92,
  rBase = 0.118,
  rMid = 0.072,
  rTop = 0.048,
  bendX = 0.025,
  bendZ = -0.012,
  radialSegs = 8,
  heightSegs = 6
} = {}) {
  const geo = new THREE.CylinderGeometry(1.0, 1.0, yMax - yMin, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const halfH = (yMax - yMin) * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const lz = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (ly + halfH) / Math.max(0.001, yMax - yMin)));
    // Естественное утолщение корневой шейки снизу (buttress flare) + плавное утончение ствола вверх
    const flare = Math.pow(1.0 - t, 3.2) * (rBase - rMid);
    const rad = rMid + (rTop - rMid) * t + flare;
    const ang = Math.atan2(lz, lx);
    const rootRib = 1.0 + Math.cos(ang * 3.0) * 0.16 * Math.pow(1.0 - t, 2.8);
    const cx = Math.sin(t * Math.PI * 0.85) * bendX;
    const cz = Math.sin(t * Math.PI * 0.75) * bendZ;
    pos.setXYZ(i, lx * rad * rootRib + cx, yMin + t * (yMax - yMin), lz * rad * rootRib + cz);

    // Плавный градиент вершинного AO от мшистой корневой шейки к светлой коре (БЕЗ швов!)
    const shade = 0.72 + 0.28 * Math.min(1.0, t * 1.45);
    cols[i * 3] = shade;
    cols[i * 3 + 1] = shade;
    cols[i * 3 + 2] = shade * 0.98;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createRealisticTrunkGeometry({ isPine = false } = {}) {
  const parts = [];
  if (isPine) {
    // Единый бесшовный стройный ствол кавказской сосны / пихты (y = -0.18 .. 1.62)
    parts.push(
      makeSmoothTaperedTrunk({
        yMin: -0.18,
        yMax: 1.62,
        rBase: 0.098,
        rMid: 0.062,
        rTop: 0.014,
        bendX: 0.015,
        bendZ: 0.006,
        radialSegs: 8,
        heightSegs: 7
      })
    );
    // 4 скелетных сука, поддерживающих ярусы хвойных лап
    parts.push(makePartCyl(0.013, 0.028, 0.38, 5, 0.14, 0.64, 0.04, 0.14, 0, -0.96, [0.92, 0.9, 0.88]));
    parts.push(makePartCyl(0.013, 0.026, 0.36, 5, -0.13, 0.82, -0.05, -0.18, 0, 0.92, [0.92, 0.9, 0.88]));
    parts.push(makePartCyl(0.011, 0.023, 0.30, 5, 0.04, 1.06, -0.12, -0.95, 0, -0.12, [0.95, 0.94, 0.92]));
    parts.push(makePartCyl(0.010, 0.021, 0.28, 5, -0.04, 1.18, 0.11, 0.92, 0, 0.14, [0.95, 0.94, 0.92]));
  } else {
    // Единый бесшовный ствол восточного бука с плавными контрфорсами корней (y = -0.18 .. 0.88)
    parts.push(
      makeSmoothTaperedTrunk({
        yMin: -0.18,
        yMax: 0.88,
        rBase: 0.122,
        rMid: 0.076,
        rTop: 0.052,
        bendX: 0.026,
        bendZ: -0.012,
        radialSegs: 8,
        heightSegs: 6
      })
    );
    // 4 раскидистых скелетных сука в подкуполы кроны
    parts.push(makePartCyl(0.023, 0.046, 0.54, 5, -0.16, 1.02, 0.09, 0.32, 0, 0.58, [0.92, 0.92, 0.90]));
    parts.push(makePartCyl(0.023, 0.046, 0.56, 5, 0.18, 1.06, -0.08, -0.26, 0, -0.60, [0.96, 0.96, 0.94]));
    parts.push(makePartCyl(0.021, 0.040, 0.48, 5, 0.02, 1.12, 0.14, -0.48, 0, 0.06, [0.95, 0.95, 0.92]));
    parts.push(makePartCyl(0.020, 0.038, 0.46, 5, -0.03, 1.14, -0.15, 0.46, 0, -0.08, [0.94, 0.94, 0.92]));
  }
  return mergeBufferGeometries(parts);
}

function buildLeafCard(w, h, centerPos, rotEuler, domeCenter, aoBrightness) {
  const card = new THREE.PlaneGeometry(w, h, 1, 1);
  // Лёгкий V-излом не нужен на 1x1, но сферическая нормализация по domeCenter даст идеальное объёмное освещение!
  const mat4 = new THREE.Matrix4().makeRotationFromEuler(rotEuler);
  mat4.setPosition(centerPos);
  card.applyMatrix4(mat4);

  const pos = card.attributes.position;
  const nor = card.attributes.normal;
  const cols = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    n.subVectors(v, domeCenter);
    if (n.lengthSq() < 1e-4) n.set(0, 1, 0);
    n.normalize();
    // Подмешиваем верхнюю полусферу, чтобы теневые бока листвы не были глухо-чёрными
    n.y = n.y * 0.78 + 0.35;
    n.normalize();
    nor.setXYZ(i, n.x, n.y, n.z);

    const distFrac = Math.min(1.0, v.distanceTo(domeCenter) / 0.85);
    const shade = aoBrightness * (0.72 + 0.34 * distFrac);
    cols[i * 3] = shade;
    cols[i * 3 + 1] = shade;
    cols[i * 3 + 2] = shade;
  }
  card.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return card;
}

/**
 * 44 скрещённые лиственные карточки в 6 асимметричных подкуполах раскидистого восточного бука (88 треуг. / крона).
 */
export function createRealisticBeechCanopyGeometry() {
  const parts = [];
  const subDomes = [
    { cx: 0.0, cy: 1.32, cz: 0.0, r: 0.64, count: 11 },
    { cx: -0.40, cy: 1.04, cz: 0.20, r: 0.52, count: 8 },
    { cx: 0.42, cy: 1.06, cz: -0.18, r: 0.52, count: 8 },
    { cx: 0.04, cy: 1.00, cz: 0.38, r: 0.46, count: 6 },
    { cx: -0.10, cy: 1.02, cz: -0.36, r: 0.45, count: 6 },
    { cx: 0.14, cy: 1.48, cz: 0.08, r: 0.38, count: 5 }
  ];
  let seed = 1;
  subDomes.forEach((d) => {
    const dCenter = new THREE.Vector3(d.cx, d.cy, d.cz);
    for (let k = 0; k < d.count; k++) {
      const phi = (k / d.count) * Math.PI * 2 + seed * 0.43;
      const elev = (hash01(seed * 2.3) - 0.22) * 0.92;
      const offR = d.r * (0.20 + hash01(seed * 3.7) * 0.48);
      const pos = new THREE.Vector3(
        d.cx + Math.cos(phi) * offR,
        d.cy + Math.sin(elev) * d.r * 0.48,
        d.cz + Math.sin(phi) * offR
      );
      const euler = new THREE.Euler(
        (hash01(seed * 4.1) - 0.5) * 1.15,
        phi + hash01(seed * 5.3) * 1.4,
        (hash01(seed * 6.7) - 0.5) * 0.95
      );
      const cardSize = d.r * (1.26 + hash01(seed * 7.9) * 0.38);
      const ao = 0.78 + hash01(seed * 8.3) * 0.24;
      parts.push(buildLeafCard(cardSize, cardSize * 0.92, pos, euler, dCenter, ao));
      seed++;
    }
  });
  return mergeBufferGeometries(parts);
}

/**
 * Пышная 8-ярусная кавказская пихта Нордмана / сосна: 42 асимметричные веерные лапы хвои + шпиль.
 */
export function createRealisticConiferGeometry() {
  const parts = [];
  const tiers = [
    { y: 0.38, rad: 0.62, w: 1.12, h: 0.78, blades: 6, pitch: 0.62 },
    { y: 0.58, rad: 0.56, w: 1.02, h: 0.74, blades: 6, pitch: 0.58 },
    { y: 0.78, rad: 0.48, w: 0.90, h: 0.68, blades: 6, pitch: 0.54 },
    { y: 0.98, rad: 0.41, w: 0.80, h: 0.62, blades: 5, pitch: 0.50 },
    { y: 1.18, rad: 0.33, w: 0.68, h: 0.56, blades: 5, pitch: 0.46 },
    { y: 1.38, rad: 0.25, w: 0.54, h: 0.48, blades: 5, pitch: 0.42 },
    { y: 1.56, rad: 0.17, w: 0.42, h: 0.42, blades: 4, pitch: 0.36 },
    { y: 1.72, rad: 0.10, w: 0.30, h: 0.36, blades: 3, pitch: 0.28 }
  ];
  const centerCore = new THREE.Vector3(0, 1.04, 0);
  tiers.forEach((tier, tIdx) => {
    for (let b = 0; b < tier.blades; b++) {
      const jitter = (hash01(tIdx * 17 + b * 7) - 0.5) * 0.32;
      const ang = (b / tier.blades) * Math.PI * 2 + tIdx * 0.78 + jitter;
      const radJit = tier.rad * (0.42 + hash01(tIdx * 13 + b * 5) * 0.18);
      const pos = new THREE.Vector3(
        Math.cos(ang) * radJit,
        tier.y + (hash01(tIdx * 23 + b * 11) - 0.5) * 0.06,
        Math.sin(ang) * radJit
      );
      const euler = new THREE.Euler(
        tier.pitch + (hash01(tIdx * 31 + b) - 0.5) * 0.14,
        -ang + Math.PI * 0.5,
        (hash01(tIdx * 7 + b * 19) - 0.5) * 0.16,
        'YXZ'
      );
      const ao = 0.74 + (tIdx / tiers.length) * 0.28;
      parts.push(buildLeafCard(tier.w, tier.h, pos, euler, centerCore, ao));
    }
  });
  // Шпиль-верхушка (два перекрещённых вертикальных побега)
  parts.push(buildLeafCard(0.30, 0.48, new THREE.Vector3(0, 1.88, 0), new THREE.Euler(0, 0.3, 0), centerCore, 1.0));
  parts.push(buildLeafCard(0.30, 0.48, new THREE.Vector3(0, 1.88, 0), new THREE.Euler(0, 1.85, 0), centerCore, 0.97));
  return mergeBufferGeometries(parts);
}

/**
 * Лесной подлесок (кавказский рододендрон / папоротник / горный кустарник, 6 скрещённых вееров = 12 треуг.).
 */
export function createUndergrowthBushGeometry() {
  const parts = [];
  const center = new THREE.Vector3(0, 0.14, 0);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI + (i % 2) * 0.24;
    const pos = new THREE.Vector3(Math.cos(ang) * 0.08, 0.22, Math.sin(ang) * 0.08);
    const euler = new THREE.Euler(0.28 - (i % 2) * 0.12, ang, ((i % 3) - 1) * 0.18, 'YXZ');
    parts.push(buildLeafCard(0.82, 0.58, pos, euler, center, 0.82 + (i % 2) * 0.16));
  }
  return mergeBufferGeometries(parts);
}

/**
 * PBR-материал для растительных карточек с alphaTest: 0.38, мягким ветровым колыханием и тёплым просвечиванием листвы (SSS).
 */
export function createFoliageCardMaterial({ map, clippingPlanes = null, windStrength = 0.032, isPine = false } = {}) {
  const uniforms = {
    uFoliageTime: { value: 0.0 }
  };
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map,
    vertexColors: true,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: isPine ? 0.78 : 0.70,
    metalness: 0.0,
    clippingPlanes: clippingPlanes || undefined
  });
  mat.userData.foliageUniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFoliageTime = uniforms.uFoliageTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFoliageTime;
        varying float vCanopyHeight;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swayWeight = smoothstep(0.2, 1.35, position.y);
        vCanopyHeight = clamp((position.y - 0.3) / 1.45, 0.0, 1.0);
        float instSeed = 0.0;
        #ifdef USE_INSTANCING
          instSeed = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 1.1;
        #endif
        transformed.x += sin(uFoliageTime * 1.65 + instSeed + position.y * 1.8) * ${windStrength.toFixed(4)} * swayWeight;
        transformed.z += cos(uFoliageTime * 1.35 + instSeed * 1.3) * ${(windStrength * 0.7).toFixed(4)} * swayWeight;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vCanopyHeight;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Тёплый просвет листвы и хвои на солнце (subsurface translucency) + мягкий подъём теней кроны
        vec3 sssTint = ${isPine ? 'vec3(0.11, 0.18, 0.09)' : 'vec3(0.16, 0.21, 0.06)'};
        totalEmissiveRadiance += diffuseColor.rgb * sssTint * (0.35 + 0.65 * vCanopyHeight);`
      );
  };
  mat.customProgramCacheKey = () => `imamat_foliage_card_${isPine ? 'pine' : 'leaf'}_${clippingPlanes ? 'clip' : 'full'}_v2`;
  return mat;
}

// =============================================================================
// 3. СКУЛЬПТУРНЫЕ АНАТОМИЧЕСКИЕ ФИГУРКИ СОЛДАТ, МЮРИДОВ И ФОРТИФИКАЦИИ (INSTANCED MESH)
// =============================================================================
/**
 * Возвращает { coatGeo, equipGeo, metalGeo } для пехоты Отдельного Кавказского корпуса (~220 треуг.).
 * Ноги на y = 0.0, верх кивера y = 0.52, штык до y = 0.62.
 */
export function createImperialSoldierGeometrySet() {
  const coatParts = [
    // Сапоги с раструбом и белые летние/походные шаровары (1.0 = левая нога, 2.0 = правая нога)
    tagAnimPart(makePartCyl(0.024, 0.027, 0.11, 8, -0.028, 0.055, 0.005, 0.05, 0, 0, [0.16, 0.15, 0.14]), 1.0),
    tagAnimPart(makePartCyl(0.029, 0.025, 0.09, 8, -0.028, 0.135, 0.002, -0.06, 0, 0, [0.84, 0.83, 0.80]), 1.0),
    tagAnimPart(makePartCyl(0.024, 0.027, 0.11, 8, 0.028, 0.055, -0.005, -0.05, 0, 0, [0.16, 0.15, 0.14]), 2.0),
    tagAnimPart(makePartCyl(0.029, 0.025, 0.09, 8, 0.028, 0.135, -0.002, 0.06, 0, 0, [0.84, 0.83, 0.80]), 2.0),
    // Расклешённые фалды мундира и анатомический торс с покатыми плечами (глубокий изумрудно-зелёный суконный мундир)
    tagAnimPart(makePartCyl(0.056, 0.082, 0.125, 10, 0, 0.185, 0, 0, 0, 0, [0.16, 0.36, 0.22]), 3.0),
    tagAnimPart(makePartCyl(0.068, 0.054, 0.155, 10, 0, 0.295, 0, 0, 0, 0, [0.18, 0.40, 0.25]), 3.0),
    tagAnimPart(makePartSphere(0.042, 8, 6, -0.058, 0.345, 0, 0.95, 0.85, 0.92, [0.18, 0.40, 0.25]), 3.0),
    tagAnimPart(makePartSphere(0.042, 8, 6, 0.058, 0.345, 0, 0.95, 0.85, 0.92, [0.18, 0.40, 0.25]), 3.0),
    // Алый воротник-стойка, погоны и обшлага (исторический кавказский гренадерский мундир 1845 г.)
    tagAnimPart(makePartCyl(0.036, 0.040, 0.028, 9, 0, 0.378, 0, 0, 0, 0, [0.76, 0.16, 0.14]), 3.0),
    tagAnimPart(makePartBox(0.038, 0.012, 0.024, -0.064, 0.372, 0, 0, 0, 0.22, [0.78, 0.18, 0.15]), 3.0),
    tagAnimPart(makePartBox(0.038, 0.012, 0.024, 0.064, 0.372, 0, 0, 0, -0.22, [0.78, 0.18, 0.15]), 3.0),
    // Согнутые руки (плечо + предплечье + кисть), удерживающие ружьё (5.0 = руки и оружие)
    tagAnimPart(makePartCyl(0.021, 0.019, 0.095, 7, -0.072, 0.31, 0.018, -0.45, 0, 0.22, [0.18, 0.40, 0.25]), 5.0),
    tagAnimPart(makePartCyl(0.018, 0.017, 0.092, 7, -0.032, 0.278, 0.068, -1.18, 0.42, 0.35, [0.18, 0.40, 0.25]), 5.0),
    tagAnimPart(makePartSphere(0.017, 6, 5, 0.018, 0.285, 0.102, 1, 0.9, 1, [0.92, 0.74, 0.60]), 5.0),
    tagAnimPart(makePartCyl(0.021, 0.019, 0.095, 7, 0.072, 0.31, 0.024, -0.55, 0, -0.18, [0.18, 0.40, 0.25]), 5.0),
    tagAnimPart(makePartCyl(0.018, 0.017, 0.088, 7, 0.062, 0.272, 0.066, -1.05, -0.25, -0.20, [0.18, 0.40, 0.25]), 5.0),
    tagAnimPart(makePartSphere(0.017, 6, 5, 0.052, 0.268, 0.092, 1, 0.9, 1, [0.92, 0.74, 0.60]), 5.0)
  ];

  const equipParts = [
    // Контрастные белые скрещённые кожаные перевязи, поясной ремень, ранец и скатка серой шинели (3.0)
    tagAnimPart(makePartBox(0.145, 0.022, 0.098, 0, 0.295, 0.004, 0, 0, 0.62, [0.96, 0.95, 0.92]), 3.0),
    tagAnimPart(makePartBox(0.145, 0.022, 0.098, 0, 0.295, 0.004, 0, 0, -0.62, [0.96, 0.95, 0.92]), 3.0),
    tagAnimPart(makePartCyl(0.062, 0.064, 0.020, 10, 0, 0.228, 0, 0, 0, 0, [0.95, 0.94, 0.90]), 3.0),
    tagAnimPart(makePartBox(0.096, 0.112, 0.050, 0, 0.295, -0.066, 0, 0, 0, [0.34, 0.25, 0.18]), 3.0),
    tagAnimPart(makePartCyl(0.024, 0.024, 0.132, 8, 0, 0.362, -0.064, 0, 0, Math.PI * 0.5, [0.68, 0.70, 0.72]), 3.0),
    // Скульптурная голова с шеей, усами и высокий кавказский кивер 1845 г. с козырьком и помпоном (4.0)
    tagAnimPart(makePartCyl(0.020, 0.022, 0.032, 7, 0, 0.388, 0.002, 0, 0, 0, [0.90, 0.72, 0.58]), 4.0),
    tagAnimPart(makePartSphere(0.040, 10, 8, 0, 0.422, 0.008, 0.94, 1.08, 1.0, [0.95, 0.78, 0.64]), 4.0),
    tagAnimPart(makePartBox(0.038, 0.011, 0.016, 0, 0.408, 0.044, 0, 0, 0, [0.24, 0.18, 0.14]), 4.0),
    tagAnimPart(makePartCyl(0.054, 0.044, 0.104, 10, 0, 0.486, 0, -0.05, 0, 0, [0.15, 0.15, 0.17]), 4.0),
    tagAnimPart(makePartCyl(0.046, 0.052, 0.010, 9, 0, 0.436, 0.026, 0.28, 0, 0, [0.12, 0.12, 0.13]), 4.0),
    tagAnimPart(makePartSphere(0.018, 7, 6, 0, 0.546, 0.010, 1.0, 1.25, 1.0, [0.96, 0.94, 0.88]), 4.0)
  ];

  const metalParts = [
    // Приклад и деревянная ложа ударного ружья, ствол, длинный трёхгранный штык (5.0) + латунный орёл на кивере и бляха (4.0/3.0)
    tagAnimPart(makePartBox(0.022, 0.20, 0.030, 0.050, 0.295, 0.082, -0.34, 0, 0, [0.56, 0.36, 0.20]), 5.0),
    tagAnimPart(makePartCyl(0.008, 0.011, 0.34, 6, 0.050, 0.43, 0.128, -0.34, 0, 0, [0.92, 0.95, 0.99]), 5.0),
    tagAnimPart(makePartCyl(0.003, 0.006, 0.14, 4, 0.050, 0.59, 0.182, -0.34, 0, 0, [0.96, 0.98, 1.0]), 5.0),
    tagAnimPart(makePartBox(0.036, 0.032, 0.012, 0, 0.482, 0.052, 0, 0, 0, [0.96, 0.78, 0.28]), 4.0),
    tagAnimPart(makePartBox(0.028, 0.026, 0.014, 0, 0.230, 0.062, 0, 0, 0, [0.95, 0.78, 0.28]), 3.0)
  ];

  return {
    coatGeo: mergeBufferGeometries(coatParts),
    equipGeo: mergeBufferGeometries(equipParts),
    metalGeo: mergeBufferGeometries(metalParts)
  };
}

/**
 * Возвращает { cherkeskaGeo, papakhaAccGeo, weaponGeo } для горских стрелков-мюридов (~235 треуг.).
 * Анатомические пропорции: черкеска, башлык, газыри, кинжал, шашка, бородатое лицо, кудлатая папаха и длинный штуцер.
 */
export function createMuridWarriorGeometrySet() {
  const cherkeskaParts = [
    // Мягкие горские сапоги-ичиги и узкие ноговицы в шаге/стойке (1.0 / 2.0)
    tagAnimPart(makePartCyl(0.023, 0.025, 0.115, 8, -0.028, 0.058, 0.008, 0.08, 0, 0, [0.24, 0.18, 0.14]), 1.0),
    tagAnimPart(makePartCyl(0.028, 0.024, 0.088, 8, -0.028, 0.135, 0.002, -0.06, 0, 0, [0.34, 0.30, 0.26]), 1.0),
    tagAnimPart(makePartCyl(0.023, 0.025, 0.115, 8, 0.028, 0.058, -0.008, -0.08, 0, 0, [0.24, 0.18, 0.14]), 2.0),
    tagAnimPart(makePartCyl(0.028, 0.024, 0.088, 8, 0.028, 0.135, -0.002, 0.06, 0, 0, [0.34, 0.30, 0.26]), 2.0),
    // Приталенная расклешённая черкеска тёплого орехово-бурого горского сукна + тёмно-бордовый бешмет на груди (3.0)
    tagAnimPart(makePartCyl(0.050, 0.088, 0.155, 10, 0, 0.188, 0, 0, 0, 0, [0.30, 0.22, 0.16]), 3.0),
    tagAnimPart(makePartCyl(0.068, 0.048, 0.148, 10, 0, 0.302, 0, 0, 0, 0, [0.34, 0.25, 0.18]), 3.0),
    tagAnimPart(makePartBox(0.040, 0.115, 0.020, 0, 0.312, 0.048, 0, 0, 0, [0.68, 0.14, 0.12]), 3.0),
    tagAnimPart(makePartSphere(0.042, 8, 6, -0.058, 0.352, 0, 0.96, 0.84, 0.92, [0.34, 0.25, 0.18]), 3.0),
    tagAnimPart(makePartSphere(0.042, 8, 6, 0.058, 0.352, 0, 0.96, 0.84, 0.92, [0.34, 0.25, 0.18]), 3.0),
    // Верблюжий суконный башлык с острым капюшоном за плечами (тёплая охра — мгновенно читается силуэт горца!)
    tagAnimPart(makePartCyl(0.058, 0.072, 0.036, 9, 0, 0.365, -0.012, 0.12, 0, 0, [0.70, 0.52, 0.30]), 3.0),
    tagAnimPart(makePartCyl(0.022, 0.062, 0.125, 8, 0, 0.302, -0.064, 0.32, 0, 0, [0.66, 0.48, 0.28]), 3.0),
    // Прицеливающиеся руки в широких рукавах черкески (5.0 = руки и штуцер)
    tagAnimPart(makePartCyl(0.022, 0.020, 0.098, 7, -0.068, 0.315, 0.028, -0.68, 0, 0.22, [0.33, 0.24, 0.18]), 5.0),
    tagAnimPart(makePartCyl(0.019, 0.017, 0.095, 7, -0.024, 0.295, 0.092, -1.28, 0.42, 0.30, [0.33, 0.24, 0.18]), 5.0),
    tagAnimPart(makePartSphere(0.017, 6, 5, 0.018, 0.305, 0.132, 1, 0.9, 1, [0.88, 0.68, 0.54]), 5.0),
    tagAnimPart(makePartCyl(0.022, 0.020, 0.098, 7, 0.068, 0.315, 0.034, -0.78, 0, -0.20, [0.33, 0.24, 0.18]), 5.0),
    tagAnimPart(makePartCyl(0.019, 0.017, 0.090, 7, 0.052, 0.292, 0.078, -1.18, -0.28, -0.22, [0.33, 0.24, 0.18]), 5.0),
    tagAnimPart(makePartSphere(0.017, 6, 5, 0.038, 0.296, 0.105, 1, 0.9, 1, [0.88, 0.68, 0.54]), 5.0)
  ];

  const papakhaParts = [
    // Шея, выразительное тёплое лицо с густой кавказской бородой (4.0)
    tagAnimPart(makePartCyl(0.020, 0.022, 0.032, 7, 0, 0.386, 0.004, 0, 0, 0, [0.86, 0.66, 0.52]), 4.0),
    tagAnimPart(makePartSphere(0.040, 10, 8, 0, 0.418, 0.008, 0.95, 1.06, 1.0, [0.90, 0.70, 0.55]), 4.0),
    tagAnimPart(makePartSphere(0.034, 8, 6, 0, 0.394, 0.028, 0.92, 1.15, 0.85, [0.14, 0.11, 0.09]), 4.0),
    // Объёмная кудлатая каракулевая папаха (2 яруса тёмного курчавого меха + алое суконное донце) (4.0)
    tagAnimPart(makePartCyl(0.062, 0.054, 0.068, 10, 0, 0.468, 0, -0.06, 0, 0, [0.24, 0.20, 0.17]), 4.0),
    tagAnimPart(makePartCyl(0.056, 0.062, 0.044, 10, 0, 0.512, -0.003, -0.06, 0, 0, [0.19, 0.16, 0.14]), 4.0),
    tagAnimPart(makePartCyl(0.038, 0.044, 0.016, 9, 0, 0.536, -0.004, -0.06, 0, 0, [0.76, 0.15, 0.14]), 4.0),
    // Кавказский наборный кожаный пояс (3.0)
    tagAnimPart(makePartCyl(0.054, 0.056, 0.024, 10, 0, 0.236, 0, 0, 0, 0, [0.22, 0.16, 0.11]), 3.0)
  ];

  const weaponParts = [
    // Два чётких ряда серебряных кубачинских газырей (по 4 трубочки на каждой стороне груди!) (3.0)
    ...[-0.044, -0.034, -0.024, -0.014, 0.014, 0.024, 0.034, 0.044].map((gx) =>
      tagAnimPart(makePartCyl(0.0048, 0.0048, 0.048, 5, gx, 0.312, 0.056, 0.06, 0, 0, [0.95, 0.96, 0.99]), 3.0)
    ),
    // Кинжал-кама с серебряной рукоятью на поясе + изогнутая шашка в ножнах у левого бедра (3.0)
    tagAnimPart(makePartBox(0.016, 0.125, 0.012, 0.012, 0.208, 0.062, 0, 0, 0.28, [0.90, 0.88, 0.82]), 3.0),
    tagAnimPart(makePartCyl(0.008, 0.010, 0.24, 6, -0.072, 0.165, -0.024, 0.42, 0, 0.18, [0.22, 0.18, 0.16]), 3.0),
    tagAnimPart(makePartSphere(0.013, 6, 5, -0.060, 0.258, 0.032, 0.8, 1.3, 0.8, [0.94, 0.94, 0.96]), 3.0),
    // Длинный кавказский кремнёвый штуцер: ореховая ложа + 3 серебряных кольца + стальной ствол (5.0)
    tagAnimPart(makePartBox(0.018, 0.18, 0.024, 0.028, 0.302, 0.102, -1.26, 0, 0, [0.54, 0.34, 0.18]), 5.0),
    tagAnimPart(makePartCyl(0.0075, 0.010, 0.40, 6, 0.028, 0.336, 0.205, -1.26, 0, 0, [0.88, 0.91, 0.95]), 5.0),
    tagAnimPart(makePartCyl(0.011, 0.011, 0.016, 6, 0.028, 0.326, 0.175, -1.26, 0, 0, [0.96, 0.97, 1.0]), 5.0),
    tagAnimPart(makePartCyl(0.011, 0.011, 0.016, 6, 0.028, 0.346, 0.245, -1.26, 0, 0, [0.96, 0.97, 1.0]), 5.0)
  ];

  return {
    cherkeskaGeo: mergeBufferGeometries(cherkeskaParts),
    papakhaAccGeo: mergeBufferGeometries(papakhaParts),
    weaponGeo: mergeBufferGeometries(weaponParts)
  };
}

/**
 * Реалистичный плетёный тур (габион) с деревянными кольями и земляной засыпкой (~64 треуг.).
 */
export function createWovenGabionGeometry() {
  const parts = [];
  parts.push(makePartCyl(0.165, 0.175, 0.42, 10, 0, 0.21, 0, 0, 0, 0, [1.0, 0.96, 0.92]));
  parts.push(makePartSphere(0.155, 8, 5, 0, 0.40, 0, 1, 0.26, 1, [0.55, 0.46, 0.36]));
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const sx = Math.cos(ang) * 0.152;
    const sz = Math.sin(ang) * 0.152;
    parts.push(makePartCyl(0.004, 0.014, 0.50, 5, sx, 0.26, sz, 0, 0, 0, [0.64, 0.46, 0.28]));
  }
  return mergeBufferGeometries(parts);
}

/**
 * Полое спицованное деревянно-железное колесо повозки (ось вращения по Z, как у rotated CylinderGeometry).
 */
export function createSpokedWagonWheelGeometry(radius = 0.22, width = 0.06) {
  const parts = [];
  const rimSegs = 10;
  const segLen = (2 * Math.PI * radius / rimSegs) * 1.1;
  for (let i = 0; i < rimSegs; i++) {
    const ang = (i / rimSegs) * Math.PI * 2;
    const px = Math.cos(ang) * radius;
    const py = Math.sin(ang) * radius;
    parts.push(makePartBox(radius * 0.15, segLen, width, px, py, 0, 0, 0, ang, [0.35, 0.33, 0.32]));
  }
  parts.push(makePartCyl(radius * 0.22, radius * 0.22, width * 1.5, 8, 0, 0, 0, Math.PI * 0.5, 0, 0, [0.52, 0.38, 0.24]));
  for (let s = 0; s < 6; s++) {
    const ang = (s / 6) * Math.PI * 2;
    const px = Math.cos(ang) * (radius * 0.48);
    const py = Math.sin(ang) * (radius * 0.48);
    parts.push(makePartBox(radius * 0.86, radius * 0.08, width * 0.45, px, py, 0, 0, 0, ang, [0.76, 0.58, 0.38]));
  }
  return mergeBufferGeometries(parts);
}

/**
 * Двускатная офицерская палатка Кавказского корпуса образца 1840-х (стены + скаты крыши + полог входа).
 */
export function createRidgeTentGeometry() {
  const w = 1.06;
  const wallH = 0.28;
  const peakH = 0.92;
  const d = 1.32;
  const parts = [
    makePartBox(w, wallH, d, 0, wallH * 0.5, 0, 0, 0, 0, [0.88, 0.86, 0.82]),
    // Двускатная крыша (левый и правый брезентовые скаты)
    makePartBox(w * 0.68, 0.05, d * 1.08, -w * 0.26, wallH + (peakH - wallH) * 0.48, 0, 0, 0, 0.82, [1.0, 0.99, 0.96]),
    makePartBox(w * 0.68, 0.05, d * 1.08, w * 0.26, wallH + (peakH - wallH) * 0.48, 0, 0, 0, -0.82, [1.0, 0.99, 0.96]),
    // Задний треугольный фронтон и приоткрытый тёмный полог входа спереди
    makePartCyl(0.02, w * 0.50, peakH - wallH, 4, 0, wallH + (peakH - wallH) * 0.5, -d * 0.46, 0, Math.PI * 0.25, 0, [0.84, 0.82, 0.78]),
    makePartBox(0.32, 0.48, 0.06, 0, 0.24, d * 0.50, 0, 0, 0, [0.16, 0.14, 0.12]),
    // Коньковый шест с торцами
    makePartCyl(0.025, 0.025, d * 1.14, 6, 0, peakH + 0.02, 0, Math.PI * 0.5, 0, 0, [0.48, 0.34, 0.2])
  ];
  return mergeBufferGeometries(parts);
}
