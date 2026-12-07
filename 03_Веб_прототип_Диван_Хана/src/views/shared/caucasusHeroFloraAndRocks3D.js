// Высокодетальная ботаническая и геологическая 3D-библиотека подлеска и скал Кавказа (AAA PBR + SSS + Triplanar):
// 1. Подлесок и горные кустарники (1024² PBR Albedo + Normal + Roughness + 12-pass Alpha Edge Dilation + SSS):
//    - Кавказский горный папоротник (Dryopteris / Polystichum): 3D-розетки изогнутых параболических вай
//      с дваждыперистыми резными листочками, теневой сердцевиной и медно-золотой осенью;
//    - Кавказский рододендрон (Rhododendron caucasicum): узловатые кустовые ветки, глянцевые кожистые
//      розетки вечнозелёных листьев, нежные кремовые соцветия и снежные шапки зимой.
// 2. Горные скалы, утёсы и колотые валуны Кавказа (1024² слоистый известняк + World-Space Triplanar + Мох + Снег):
//    - Плоскостной раскол (planar cleavage), осадочная слоистость известняка Дагестана и Чечни,
//      запечённый AO в трещинах, бархатный мох строго на верхних полках, лишайник и зимние снежные карнизы.
import * as THREE from 'three';

export const HERO_FLORA_AND_ROCKS_META = Object.freeze({
  fern: {
    id: 'fern',
    nameRu: 'Кавказский горный папоротник',
    nameEn: 'Caucasian Mountain Fern',
    latin: 'Dryopteris filix-mas',
    variantCount: 3
  },
  rhododendron: {
    id: 'rhododendron',
    nameRu: 'Кавказский рододендрон',
    nameEn: 'Caucasian Rhododendron',
    latin: 'Rhododendron caucasicum',
    variantCount: 3
  },
  limestoneRock: {
    id: 'limestone_rock',
    nameRu: 'Кавказский слоистый известняк',
    nameEn: 'Caucasian Stratified Limestone',
    styles: ['outcrop', 'boulder', 'crag'],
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
    val += samplePeriodic(
      x * mult,
      y * mult,
      Math.max(1, Math.round(repeatX * mult)),
      Math.max(1, Math.round(repeatY * mult))
    ) * amp;
    norm += amp;
    mult *= 2;
    amp *= 0.5;
  }
  return norm > 0 ? val / norm : 0;
}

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

function buildNormalTextureFromHeight(heightBuf, size, strength = 3.2, wrapRepeat = false) {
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

function mergeFloraGeometries(geos) {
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
// 2. БОТАНИЧЕСКИЙ 1024×1024 АТЛАС КАВКАЗСКОГО ПАПОРОТНИКА (DRYOPTERIS)
// ============================================================================
export function createHeroFernTextures() {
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

  const rng = createRng(5197);
  ctx.clearRect(0, 0, size, size);
  hCtx.fillStyle = '#000000';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, size, size);

  // Отрисовка одной изящной дваждыперистой вайи папоротника (главный стебель + 17 пар резных перьев!)
  const drawFernFrond = (baseX, baseY, len, maxHalfW, curveX, depthLayer) => {
    const tipX = baseX + curveX;
    const tipY = baseY - len;
    const midX = baseX + curveX * 0.42;
    const midY = baseY - len * 0.52;

    const sampleAxis = (t) => {
      const omt = 1 - t;
      return {
        x: omt * omt * baseX + 2 * omt * t * midX + t * t * tipX,
        y: omt * omt * baseY + 2 * omt * t * midY + t * t * tipY,
        tx: 2 * omt * (midX - baseX) + 2 * t * (tipX - midX),
        ty: 2 * omt * (midY - baseY) + 2 * t * (tipY - midY)
      };
    };

    // Центральный черешок вайи (оливково-зелёный, у основания бурый)
    const stemGrad = ctx.createLinearGradient(baseX, baseY, tipX, tipY);
    stemGrad.addColorStop(0.0, '#4a3d24');
    stemGrad.addColorStop(0.25, '#596e32');
    stemGrad.addColorStop(1.0, '#809b42');
    ctx.strokeStyle = stemGrad;
    ctx.lineWidth = depthLayer === 0 ? 7.5 : 6.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(midX, midY, tipX, tipY);
    ctx.stroke();

    hCtx.strokeStyle = 'rgb(156,156,156)';
    hCtx.lineWidth = 6.5;
    hCtx.beginPath();
    hCtx.moveTo(baseX, baseY);
    hCtx.quadraticCurveTo(midX, midY, tipX, tipY);
    hCtx.stroke();

    // 17 пар дваждыперистых перьев вдоль оси
    const pinnaPairs = 17;
    for (let p = 1; p <= pinnaPairs; p++) {
      const t = 0.10 + (p / (pinnaPairs + 0.6)) * 0.86;
      const pt = sampleAxis(t);
      const axisAng = Math.atan2(pt.ty, pt.tx);
      // Характерный ромбовидно-ланцетный профиль вайи папоротника
      const env = Math.pow(Math.sin(Math.pow(t, 0.78) * Math.PI), 0.75);
      const pinnaLen = Math.max(24, maxHalfW * env * (0.92 + rng() * 0.16));
      const subLobes = Math.max(4, Math.round(pinnaLen / 20));

      for (const side of [-1, 1]) {
        const pAng = axisAng + side * (1.28 - t * 0.36 + (rng() - 0.5) * 0.08);
        const pxEnd = pt.x + Math.cos(pAng) * pinnaLen;
        const pyEnd = pt.y + Math.sin(pAng) * pinnaLen;
        const pBend = side * -pinnaLen * 0.12;
        const pmx = (pt.x + pxEnd) * 0.5 - Math.sin(pAng) * pBend;
        const pmy = (pt.y + pyEnd) * 0.5 + Math.cos(pAng) * pBend;

        // Жилка пера
        ctx.strokeStyle = depthLayer === 0 ? '#4d6629' : '#7a983d';
        ctx.lineWidth = Math.max(1.4, 3.0 * (1.0 - t * 0.5));
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.quadraticCurveTo(pmx, pmy, pxEnd, pyEnd);
        ctx.stroke();

        // Резные мелкие дольки (pinnules) по обе стороны каждого пера — дают живое кружево папоротника!
        for (let s = 1; s <= subLobes; s++) {
          const u = s / (subLobes + 0.4);
          const omu = 1 - u;
          const sx = omu * omu * pt.x + 2 * omu * u * pmx + u * u * pxEnd;
          const sy = omu * omu * pt.y + 2 * omu * u * pmy + u * u * pyEnd;
          const stx = 2 * omu * (pmx - pt.x) + 2 * u * (pxEnd - pmx);
          const sty = 2 * omu * (pmy - pt.y) + 2 * u * (pyEnd - pmy);
          const sAng = Math.atan2(sty, stx);

          const lobeLen = Math.max(10, (19 + (1 - u) * 14) * (0.55 + env * 0.55));
          const lobeWid = lobeLen * 0.44;
          const lum = 56 + depthLayer * 34 + t * 28 + u * 16 + (rng() - 0.5) * 12;
          const rC = Math.max(18, Math.min(205, Math.round(lum * 0.76)));
          const gC = Math.max(32, Math.min(238, Math.round(lum * 1.14)));
          const bC = Math.max(14, Math.min(160, Math.round(lum * 0.46)));

          for (const ls of [-1, 1]) {
            const la = sAng + ls * 1.04;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(la);
            const g = ctx.createLinearGradient(0, 0, lobeLen, 0);
            g.addColorStop(0.0, `rgb(${Math.max(14, rC - 16)}, ${Math.max(24, gC - 16)}, ${Math.max(10, bC - 10)})`);
            g.addColorStop(0.65, `rgb(${rC}, ${gC}, ${bC})`);
            g.addColorStop(1.0, `rgb(${Math.min(235, rC + 28)}, ${Math.min(248, gC + 30)}, ${Math.min(180, bC + 14)})`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(lobeLen * 0.28, -lobeWid * 0.65, lobeLen * 0.78, -lobeWid * 0.52, lobeLen, 0);
            ctx.bezierCurveTo(lobeLen * 0.78, lobeWid * 0.52, lobeLen * 0.28, lobeWid * 0.65, 0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            hCtx.save();
            hCtx.translate(sx, sy);
            hCtx.rotate(la);
            const hv = Math.min(245, Math.round(108 + depthLayer * 52 + u * 26));
            hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
            hCtx.beginPath();
            hCtx.ellipse(lobeLen * 0.5, 0, lobeLen * 0.48, lobeWid * 0.46, 0, 0, Math.PI * 2);
            hCtx.fill();
            hCtx.restore();

            rCtx.save();
            rCtx.translate(sx, sy);
            rCtx.rotate(la);
            const rv = Math.round((0.54 - depthLayer * 0.04) * 255);
            rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
            rCtx.beginPath();
            rCtx.ellipse(lobeLen * 0.5, 0, lobeLen * 0.48, lobeWid * 0.46, 0, 0, Math.PI * 2);
            rCtx.fill();
            rCtx.restore();
          }
        }
      }
    }
  };

  // Три перекрывающихся вайи в одном атласе — одна крупная центральная + две чуть меньшие боковые!
  drawFernFrond(512, 994, 780, 210, -148, 0);
  drawFernFrond(512, 994, 780, 210, 148, 0);
  drawFernFrond(512, 994, 915, 250, 8, 1);

  const imgData = ctx.getImageData(0, 0, size, size);
  dilateAlphaEdges(imgData, size, size, 12);
  ctx.putImageData(imgData, 0, 0);

  const hRaw = hCtx.getImageData(0, 0, size, size).data;
  const hBuf = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) hBuf[i] = hRaw[i * 4] / 255;

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildNormalTextureFromHeight(hBuf, size, 2.8, false);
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
// 3. БОТАНИЧЕСКИЙ 1024×1024 АТЛАС КАВКАЗСКОГО РОДОДЕНДРОНА (RHODODENDRON CAUCASICUM)
// ============================================================================
export function createHeroRhododendronTextures() {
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

  const rng = createRng(9413);
  ctx.clearRect(0, 0, size, size);
  hCtx.fillStyle = '#000000';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#888888';
  rCtx.fillRect(0, 0, size, size);

  // Отрисовка плотной глянцевой розетки кожистых листьев рододендрона вокруг узла ветки
  const drawRhododendronRosette = (cx, cy, baseScale, depthLayer, hasBlossoms) => {
    const leafCount = depthLayer === 0 ? 9 : 11;
    for (let i = 0; i < leafCount; i++) {
      const ang = (i / leafCount) * Math.PI * 2 + (rng() - 0.5) * 0.28;
      const len = (96 + rng() * 44) * baseScale;
      const wid = len * (0.34 + rng() * 0.06);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);

      // Благородный тёмно-изумрудный кожистый лист горного рододендрона
      const lum = 44 + depthLayer * 34 + (rng() - 0.5) * 14;
      const rC = Math.max(14, Math.min(180, Math.round(lum * 0.64)));
      const gC = Math.max(24, Math.min(212, Math.round(lum * 1.06)));
      const bC = Math.max(16, Math.min(172, Math.round(lum * 0.66)));

      const traceLeaf = (tCtx) => {
        tCtx.beginPath();
        tCtx.moveTo(0, 0);
        tCtx.bezierCurveTo(len * 0.28, -wid * 0.62, len * 0.78, -wid * 0.56, len, 0);
        tCtx.bezierCurveTo(len * 0.78, wid * 0.56, len * 0.28, wid * 0.62, 0, 0);
        tCtx.closePath();
      };

      ctx.fillStyle = 'rgba(10, 18, 12, 0.36)';
      ctx.save();
      ctx.translate(3, 4);
      traceLeaf(ctx);
      ctx.fill();
      ctx.restore();

      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0.0, `rgb(${Math.max(10, rC - 14)}, ${Math.max(18, gC - 14)}, ${Math.max(12, bC - 10)})`);
      grad.addColorStop(0.55, `rgb(${rC}, ${gC}, ${bC})`);
      grad.addColorStop(1.0, `rgb(${Math.min(220, rC + 30)}, ${Math.min(238, gC + 34)}, ${Math.min(200, bC + 22)})`);
      ctx.fillStyle = grad;
      traceLeaf(ctx);
      ctx.fill();

      // Светлая контрастная центральная жилка кожистого листа рододендрона
      ctx.strokeStyle = `rgba(${Math.min(245, rC + 68)}, ${Math.min(252, gC + 64)}, ${Math.min(215, bC + 42)}, 0.80)`;
      ctx.lineWidth = Math.max(1.5, wid * 0.06);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(len * 0.04, 0);
      ctx.lineTo(len * 0.90, 0);
      ctx.stroke();
      ctx.restore();

      // Рельеф и глянцевая восковая шероховатость (0.38..0.48)
      hCtx.save();
      hCtx.translate(cx, cy);
      hCtx.rotate(ang);
      const hb = Math.min(236, Math.round(96 + depthLayer * 60 + rng() * 20));
      const hg = hCtx.createLinearGradient(0, -wid * 0.5, 0, wid * 0.5);
      hg.addColorStop(0.0, `rgb(${Math.max(30, hb - 22)},${Math.max(30, hb - 22)},${Math.max(30, hb - 22)})`);
      hg.addColorStop(0.35, `rgb(${Math.min(255, hb + 24)},${Math.min(255, hb + 24)},${Math.min(255, hb + 24)})`);
      hg.addColorStop(0.50, `rgb(${Math.max(24, hb - 16)},${Math.max(24, hb - 16)},${Math.max(24, hb - 16)})`);
      hg.addColorStop(0.65, `rgb(${Math.min(255, hb + 24)},${Math.min(255, hb + 24)},${Math.min(255, hb + 24)})`);
      hg.addColorStop(1.0, `rgb(${Math.max(30, hb - 22)},${Math.max(30, hb - 22)},${Math.max(30, hb - 22)})`);
      hCtx.fillStyle = hg;
      traceLeaf(hCtx);
      hCtx.fill();
      hCtx.restore();

      rCtx.save();
      rCtx.translate(cx, cy);
      rCtx.rotate(ang);
      const rb = Math.round((0.44 - depthLayer * 0.04 + (rng() - 0.5) * 0.05) * 255);
      rCtx.fillStyle = `rgb(${rb},${rb},${rb})`;
      traceLeaf(rCtx);
      rCtx.fill();
      rCtx.restore();
    }

    // Нежные кремово-слоновые альпийские соцветия кавказского рододендрона в центре верхних розеток
    if (hasBlossoms) {
      const flCount = 4 + Math.floor(rng() * 3);
      for (let f = 0; f < flCount; f++) {
        const fa = (f / flCount) * Math.PI * 2 + rng() * 0.5;
        const fr = (14 + rng() * 18) * baseScale;
        const fx = cx + Math.cos(fa) * fr;
        const fy = cy + Math.sin(fa) * fr;
        const petalR = (13 + rng() * 5) * baseScale;
        for (let pt = 0; pt < 5; pt++) {
          const pa = (pt / 5) * Math.PI * 2 + fa;
          const px = fx + Math.cos(pa) * petalR * 0.52;
          const py = fy + Math.sin(pa) * petalR * 0.52;
          const pg = ctx.createRadialGradient(px, py, 1, px, py, petalR * 0.65);
          pg.addColorStop(0.0, '#fffbf0');
          pg.addColorStop(0.65, '#f2e8d4');
          pg.addColorStop(1.0, '#d8c5b4');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(px, py, petalR * 0.54, 0, Math.PI * 2);
          ctx.fill();
        }
        // Золотистые тычинки в сердцевине
        ctx.fillStyle = '#d6a43c';
        ctx.beginPath();
        ctx.arc(fx, fy, 4.2 * baseScale, 0, Math.PI * 2);
        ctx.fill();

        hCtx.fillStyle = 'rgb(248,248,248)';
        hCtx.beginPath();
        hCtx.arc(fx, fy, petalR * 0.85, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  };

  // Слой 0: теневые розетки заднего плана
  [
    [310, 610, 1.02], [712, 600, 1.02],
    [265, 420, 0.98], [755, 415, 0.98],
    [390, 275, 0.96], [635, 270, 0.96],
    [512, 695, 0.95], [512, 225, 0.96]
  ].forEach(([x, y, sc]) => drawRhododendronRosette(x, y, sc, 0, false));

  // Коричневые узловатые ветки кустарника внутри кроны
  ctx.lineCap = 'round';
  [
    [512, 835, 512, 495, 11],
    [512, 690, 325, 515, 7.5],
    [512, 675, 695, 510, 7.5],
    [512, 535, 375, 345, 6.5],
    [512, 530, 645, 340, 6.5]
  ].forEach(([x0, y0, x1, y1, lw]) => {
    ctx.strokeStyle = '#4f3f30';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  });

  // Слой 1 и Слой 2: солнечные глянцевые розетки + кремовые соцветия кавказского рододендрона
  [
    [350, 525, 0.94, false],
    [672, 520, 0.94, false],
    [430, 380, 0.92, true],
    [598, 375, 0.92, true],
    [512, 485, 0.98, true],
    [512, 305, 0.88, false],
    [418, 620, 0.86, false],
    [608, 615, 0.86, false]
  ].forEach(([x, y, sc, fl]) => drawRhododendronRosette(x, y, sc, fl ? 2 : 1, fl));

  const imgData = ctx.getImageData(0, 0, size, size);
  dilateAlphaEdges(imgData, size, size, 12);
  ctx.putImageData(imgData, 0, 0);

  const hRaw = hCtx.getImageData(0, 0, size, size).data;
  const hBuf = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) hBuf[i] = hRaw[i * 4] / 255;

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildNormalTextureFromHeight(hBuf, size, 2.9, false);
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
// 4. 3D-ГЕОМЕТРИЯ КУСТОВ: ПАРАБОЛИЧЕСКИЕ РОЗЕТКИ ПАПОРОТНИКА И ПОДУШКИ РОДОДЕНДРОНА
// ============================================================================
function buildArchedShrubCard({
  width,
  height,
  segX,
  segY,
  archDrop,
  crossCup,
  anchorAtBase,
  position,
  quaternion,
  center,
  radius,
  aoBase,
  aoTip,
  tint,
  windAmp,
  snowExp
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
    const x = (u - 0.5) * width;
    const y = anchorAtBase ? v * height : (v - 0.5) * height;
    const cn = (u - 0.5) * 2.0;
    // Плавный параболический изгиб наружу/вниз у вайи папоротника и купольная чаша у рододендрона
    const droop = -Math.pow(v, 1.85) * archDrop;
    const cup = (1.0 - cn * cn) * crossCup * (0.35 + 0.65 * Math.sin(v * Math.PI));
    pos.setXYZ(i, x, y, droop + cup);
  }

  const mat4 = new THREE.Matrix4().compose(position, quaternion, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat4);
  geo.computeVertexNormals();

  const nor = geo.attributes.normal;
  const p = new THREE.Vector3();
  const nl = new THREE.Vector3();
  const nd = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    nl.fromBufferAttribute(nor, i);
    snowUps[i] = Math.max(0, Math.abs(nl.y)) * snowExp;

    nd.subVectors(p, center);
    const d = nd.length();
    if (d < 1e-4) nd.set(0, 1, 0);
    else nd.divideScalar(d);
    nd.y = nd.y * 0.70 + 0.36;
    nd.normalize();
    nl.lerp(nd, 0.68).normalize();
    nor.setXYZ(i, nl.x, nl.y, nl.z);

    const v = uv.getY(i);
    const rFrac = Math.min(1.0, d / Math.max(0.18, radius));
    const ao = (aoBase + (aoTip - aoBase) * v) * (0.58 + 0.46 * rFrac);
    cols[i * 3] = Math.min(1.16, tint[0] * ao);
    cols[i * 3 + 1] = Math.min(1.16, tint[1] * ao);
    cols[i * 3 + 2] = Math.min(1.16, tint[2] * ao);

    winds[i * 2] = windAmp * v;
    winds[i * 2 + 1] = windAmp * (0.3 + 0.7 * v);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.setAttribute('aWind', new THREE.BufferAttribute(winds, 2));
  geo.setAttribute('aSnowUp', new THREE.BufferAttribute(snowUps, 1));
  return geo;
}

/**
 * 3D-розетка кавказского горного папоротника (9–11 изогнутых параболических вай в 2 яруса).
 */
export function createHeroFernGeometry({ variant = 0, lod = 'forest' } = {}) {
  const isTable = lod === 'table';
  const rng = createRng(6211 + variant * 197);
  const parts = [];
  const center = new THREE.Vector3(0, 0.14, 0);
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpMat = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();

  const rings = isTable
    ? [
        { count: 5, elev: 0.46, w: 0.48, h: 0.56, droop: 0.20, y0: 0.01 },
        { count: 3, elev: 0.92, w: 0.36, h: 0.44, droop: 0.12, y0: 0.04 }
      ]
    : [
        { count: 7, elev: 0.44, w: 0.46, h: 0.58, droop: 0.22, y0: 0.01 },
        { count: 4, elev: 0.94, w: 0.34, h: 0.44, droop: 0.13, y0: 0.04 }
      ];

  rings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + rIdx * 0.55 + variant * 0.9 + (rng() - 0.5) * 0.28;
      const elev = ring.elev + (rng() - 0.5) * 0.14;
      const dir = new THREE.Vector3(
        Math.cos(ang) * Math.cos(elev),
        Math.sin(elev),
        Math.sin(ang) * Math.cos(elev)
      ).normalize();

      // Строго правосторонний базис (det = +1): X = right, Y = вдоль вайи (dir), Z = вверх (localUp = right × dir)
      const right = new THREE.Vector3().crossVectors(dir, upVec);
      if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
      else right.normalize();
      const localUp = new THREE.Vector3().crossVectors(right, dir).normalize();
      tmpMat.makeBasis(right, dir, localUp);
      tmpQuat.setFromRotationMatrix(tmpMat);

      const roll = new THREE.Quaternion().setFromAxisAngle(dir, (rng() - 0.5) * 0.36);
      tmpQuat.premultiply(roll);

      const anchor = new THREE.Vector3(Math.cos(ang) * 0.05, ring.y0, Math.sin(ang) * 0.05);
      const scaleJit = 0.88 + rng() * 0.26;
      parts.push(
        buildArchedShrubCard({
          width: ring.w * scaleJit,
          height: ring.h * scaleJit,
          segX: isTable ? 1 : 2,
          segY: isTable ? 2 : 3,
          archDrop: ring.droop * scaleJit,
          crossCup: ring.w * 0.16,
          anchorAtBase: true,
          position: anchor,
          quaternion: tmpQuat,
          center,
          radius: 0.56,
          aoBase: rIdx === 0 ? 0.54 : 0.70,
          aoTip: 1.06,
          tint: [0.96 + (rng() - 0.5) * 0.08, 1.02, 0.94],
          windAmp: 0.38 + rIdx * 0.12,
          snowExp: 0.65
        })
      );
    }
  });

  return mergeFloraGeometries(parts);
}

/**
 * 3D-подушка кавказского рододендрона (пышный раскидистый вечнозелёный альпийский куст с соцветиями).
 */
export function createHeroRhododendronGeometry({ variant = 0, lod = 'forest' } = {}) {
  const isTable = lod === 'table';
  const rng = createRng(7717 + variant * 283);
  const parts = [];
  const center = new THREE.Vector3(0, 0.24, 0);
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpMat = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();

  const lobes = isTable
    ? [
        { ox: 0.0, oy: 0.30, oz: 0.0, r: 0.28, shells: 3 },
        { ox: -0.24, oy: 0.22, oz: 0.14, r: 0.24, shells: 2 },
        { ox: 0.24, oy: 0.22, oz: -0.12, r: 0.24, shells: 2 }
      ]
    : [
        { ox: 0.0, oy: 0.32, oz: 0.0, r: 0.30, shells: 4 },
        { ox: -0.26, oy: 0.22, oz: 0.16, r: 0.25, shells: 3 },
        { ox: 0.26, oy: 0.23, oz: -0.14, r: 0.25, shells: 3 },
        { ox: 0.04, oy: 0.20, oz: 0.26, r: 0.22, shells: 2 },
        { ox: -0.06, oy: 0.21, oz: -0.24, r: 0.22, shells: 2 }
      ];

  lobes.forEach((lobe, lIdx) => {
    const lPos = new THREE.Vector3(lobe.ox, lobe.oy, lobe.oz);
    const outDir = lPos.clone().sub(new THREE.Vector3(0, 0.05, 0)).normalize();
    const right = new THREE.Vector3().crossVectors(upVec, outDir);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    else right.normalize();
    const tUp = new THREE.Vector3().crossVectors(outDir, right).normalize();
    tmpMat.makeBasis(right, tUp, outDir);
    tmpQuat.setFromRotationMatrix(tmpMat);

    for (let k = 0; k < lobe.shells; k++) {
      let q;
      let snowExp = 0.72;
      if (k === 0) {
        // Верхняя горизонтальная шапка куста (ловит солнце и зимние подушки снега!)
        const hMat = new THREE.Matrix4().makeBasis(right, new THREE.Vector3().crossVectors(upVec, right).normalize(), upVec);
        q = new THREE.Quaternion().setFromRotationMatrix(hMat);
        q.premultiply(new THREE.Quaternion().setFromAxisAngle(upVec, rng() * Math.PI * 2));
        q.premultiply(new THREE.Quaternion().setFromAxisAngle(right, (rng() - 0.5) * 0.32));
        snowExp = 1.0;
      } else {
        const yaw = new THREE.Quaternion().setFromAxisAngle(upVec, (k / lobe.shells) * Math.PI * 2 + lIdx * 0.7);
        const pitch = new THREE.Quaternion().setFromAxisAngle(right, 0.35 + (rng() - 0.5) * 0.35);
        q = tmpQuat.clone().premultiply(pitch).premultiply(yaw);
        snowExp = 0.55;
      }

      const jPos = lPos.clone().add(
        new THREE.Vector3((rng() - 0.5) * 0.10, (rng() - 0.45) * 0.08, (rng() - 0.5) * 0.10)
      );
      const w = lobe.r * (1.75 + rng() * 0.32);
      const h = lobe.r * (1.65 + rng() * 0.32);
      parts.push(
        buildArchedShrubCard({
          width: w,
          height: h,
          segX: isTable ? 1 : 2,
          segY: isTable ? 1 : 2,
          archDrop: h * 0.08,
          crossCup: w * 0.22,
          anchorAtBase: false,
          position: jPos,
          quaternion: q,
          center,
          radius: 0.52,
          aoBase: 0.68,
          aoTip: 1.04,
          tint: [0.96, 1.0, 0.97],
          windAmp: 0.20,
          snowExp
        })
      );
    }
  });

  return mergeFloraGeometries(parts);
}

/**
 * PBR + SSS + Сезонный шейдер для подлеска (папоротник золотится и буреет осенью, рододендрон хранит глянец и держит снег зимой).
 */
export function createHeroUndergrowthMaterial({
  textures,
  species = 'fern',
  clippingPlanes = null,
  windStrength = 0.028,
  sunDirection = new THREE.Vector3(0.58, 0.68, 0.44).normalize()
}) {
  const isFern = species === 'fern';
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
    map: textures.map,
    normalMap: textures.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    alphaTest: 0.40,
    side: THREE.DoubleSide,
    vertexColors: true,
    clippingPlanes: clippingPlanes || undefined
  });

  mat.userData.heroFloraUniforms = uniforms;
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
        varying float vSnowUp;
        varying vec3 vWorldPos;
        varying vec3 vWorldNor;
        varying float vPlantVar;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSnowUp = aSnowUp;
        float instSeed = 0.0;
        #ifdef USE_INSTANCING
          instSeed = instanceMatrix[3][0] * 0.91 + instanceMatrix[3][2] * 1.37;
        #endif
        float phase = uTime * ${isFern ? '2.4' : '1.9'} + instSeed + position.x * 4.2 + position.z * 3.8;
        float sway = aWind.x * uWindStrength;
        transformed.x += sin(phase) * sway;
        transformed.y += cos(phase * 1.25) * aWind.y * uWindStrength * 0.35;
        transformed.z += cos(phase * 0.88 + 1.1) * sway;

        vec4 wp = vec4(transformed, 1.0);
        mat3 wnMat = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wnMat = wnMat * mat3(instanceMatrix);
        #endif
        wp = modelMatrix * wp;
        vWorldPos = wp.xyz;
        vWorldNor = normalize(wnMat * normal);
        vPlantVar = fract(sin(dot(position.xz + vec2(instSeed * 0.23), vec2(12.9898, 78.233))) * 43758.5453);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSunDir;
        uniform float uSpringMix;
        uniform float uAutumnMix;
        uniform float uSnowMix;
        varying float vSnowUp;
        varying vec3 vWorldPos;
        varying vec3 vWorldNor;
        varying float vPlantVar;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(1.0), ${isFern ? 'vec3(1.08, 1.16, 0.88)' : 'vec3(1.06, 1.10, 1.02)'}, uSpringMix * 0.75);
        ${isFern
          ? `float lumF = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
             vec3 fernRusset = mix(vec3(0.46, 0.22, 0.07), vec3(0.84, 0.48, 0.12), clamp(vPlantVar * 0.6 + lumF * 1.8, 0.0, 1.0));
             float fAut = clamp(uAutumnMix + uSnowMix * 0.8, 0.0, 1.0);
             diffuseColor.rgb = mix(diffuseColor.rgb, fernRusset * (0.65 + lumF * 2.0), fAut * 0.88);`
          : `diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.94, 0.86), uAutumnMix * 0.30);`
        }
        float snowCap = smoothstep(${isFern ? '0.45' : '0.38'}, 0.88, vSnowUp + (vPlantVar - 0.5) * 0.22) * uSnowMix;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.98), snowCap * ${isFern ? '0.76' : '0.88'});`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 viewW = normalize(cameraPosition - vWorldPos);
        vec3 sunN = normalize(uSunDir);
        float backLight = pow(clamp(dot(viewW, -sunN), 0.0, 1.0), 2.5);
        float wrapSun = clamp(dot(normalize(vWorldNor), sunN) * 0.5 + 0.5, 0.0, 1.0);
        vec3 sssTint = ${isFern ? 'vec3(0.24, 0.34, 0.06)' : 'vec3(0.12, 0.22, 0.10)'} * (1.0 - uSnowMix * 0.72);
        totalEmissiveRadiance += diffuseColor.rgb * sssTint * (0.12 + 0.28 * wrapSun + 0.52 * backLight);`
      );
  };

  mat.customProgramCacheKey = () => `imamat_hero_undergrowth_${species}_${clippingPlanes ? 'clip' : 'full'}_v1`;
  return mat;
}

/**
 * Единый инстанс-пакет подлеска (Кавказский папоротник + Рододендрон кавказский) на 3 варианта вида.
 */
export function createCaucasusHeroUndergrowthPack({
  fernItems = [],
  rhododendronItems = [],
  lod = 'forest',
  variantCount = 3,
  clippingPlanes = null,
  windStrength = 0.028,
  sunDirection = new THREE.Vector3(0.58, 0.68, 0.44).normalize(),
  castShadow = false,
  receiveShadow = true,
  seasonPhase = 'summer'
} = {}) {
  const safeV = Math.max(1, Math.min(3, Math.round(variantCount)));
  const group = new THREE.Group();
  group.name = `caucasus_hero_undergrowth_${lod}`;

  const textures = {
    fern: fernItems.length > 0 ? createHeroFernTextures() : null,
    rhododendron: rhododendronItems.length > 0 ? createHeroRhododendronTextures() : null
  };

  const ownedGeos = [];
  const ownedMats = [];
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  const fernTints = ['#ffffff', '#f2f7e8', '#e9f2e1', '#f9f5e4'];
  const rhodoTints = ['#ffffff', '#f2f6f0', '#eaf1ec', '#faf6ec'];

  const buildPool = (species, items, tex) => {
    if (!items.length || !tex) return;
    const mat = createHeroUndergrowthMaterial({ textures: tex, species, clippingPlanes, windStrength, sunDirection });
    ownedMats.push(mat);

    const buckets = Array.from({ length: safeV }, () => []);
    for (let i = 0; i < items.length; i++) buckets[i % safeV].push({ item: items[i], origIdx: i });
    const palette = species === 'fern' ? fernTints : rhodoTints;

    buckets.forEach((bucket, vIdx) => {
      if (!bucket.length) return;
      const geo =
        species === 'fern'
          ? createHeroFernGeometry({ variant: vIdx, lod })
          : createHeroRhododendronGeometry({ variant: vIdx, lod });
      ownedGeos.push(geo);

      const inst = new THREE.InstancedMesh(geo, mat, bucket.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = receiveShadow;
      bucket.forEach(({ item, origIdx }, idx) => {
        const sx = item.scaleX ?? item.scale ?? 1.0;
        const sy = item.scaleY ?? item.scale ?? 1.0;
        const sz = item.scaleZ ?? item.scale ?? sx;
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(item.rotX ?? 0, item.rotY ?? origIdx * 1.37, item.rotZ ?? 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        tmpCol.set(item.colorTint || palette[Math.abs(Math.floor(item.tintSeed ?? origIdx)) % palette.length]);
        inst.setColorAt(idx, tmpCol);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      group.add(inst);
    });
  };

  buildPool('fern', fernItems, textures.fern);
  buildPool('rhododendron', rhododendronItems, textures.rhododendron);

  const setSeasonPhase = (phase = 'summer') => {
    const sp = phase === 'spring' ? 1.0 : 0.0;
    const au = phase === 'autumn' ? 1.0 : 0.0;
    const sn = phase === 'winter' ? 1.0 : 0.0;
    ownedMats.forEach((m) => {
      const u = m.userData.heroFloraUniforms;
      if (!u) return;
      u.uSpringMix.value = sp;
      u.uAutumnMix.value = au;
      u.uSnowMix.value = sn;
    });
  };
  setSeasonPhase(seasonPhase);

  const update = (elapsed, { windStrength: ws = null, sunDir = null } = {}) => {
    ownedMats.forEach((m) => {
      const u = m.userData.heroFloraUniforms;
      if (!u) return;
      u.uTime.value = elapsed;
      if (ws !== null) u.uWindStrength.value = ws;
      if (sunDir) u.uSunDir.value.copy(sunDir).normalize();
    });
  };

  const dispose = () => {
    ownedGeos.forEach((g) => g.dispose());
    ownedMats.forEach((m) => m.dispose());
    textures.fern?.dispose?.();
    textures.rhododendron?.dispose?.();
  };

  return { group, setSeasonPhase, update, dispose };
}

// ============================================================================
// 5. ГЕОЛОГИЯ КАВКАЗА: СКУЛЬПТУРНЫЕ СЛОИСТЫЕ СКАЛЫ, УТЁСЫ И КОЛОТЫЕ ВАЛУНЫ
//    (Плоскостной раскол, осадочные уступы, 1024² PBR + World-Space Triplanar + Мох + Снег!)
// ============================================================================
export function createHeroLimestoneTextures() {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const ctx = diffCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const hBuf = new Float32Array(size * size);
  const rBuf = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const o = (y * size + x) * 4;

      // Благородная мелкозернистая текстура колотого кавказского известняка и доломита (без «зебровых» колец!)
      const warpU = (tileableFbm2D(u, v, 4, 4, 3) - 0.5) * 0.12;
      const warpV = (tileableFbm2D((u + 0.37) % 1, (v + 0.19) % 1, 4, 4, 3) - 0.5) * 0.12;
      const wu = (u + warpU + 1) % 1;
      const wv = (v + warpV + 1) % 1;

      const macroMineral = tileableFbm2D(wu, wv, 4, 5, 4);
      const medGrain = tileableFbm2D(wu, wv, 12, 12, 3);
      const finePores = tileableFbm2D(u, v, 32, 32, 3);
      const microCrystal = tileableFbm2D(u, v, 64, 64, 2);

      // Тонкие острые геологические трещины раскола (ridged noise — узкие природные расселины, а не полосы)
      const ridgeA = 1.0 - Math.abs(tileableFbm2D(wu, wv, 6, 8, 3) * 2.0 - 1.0);
      const ridgeB = 1.0 - Math.abs(tileableFbm2D((wu + 0.53) % 1, (wv + 0.27) % 1, 10, 6, 3) * 2.0 - 1.0);
      const fissure = Math.min(1.0, Math.pow(Math.max(0, ridgeA), 8.5) * 0.92 + Math.pow(Math.max(0, ridgeB), 9.5) * 0.72);

      const height = Math.max(
        0,
        Math.min(
          1,
          0.58 +
            (macroMineral - 0.5) * 0.34 +
            (medGrain - 0.5) * 0.24 +
            (finePores - 0.5) * 0.16 +
            (microCrystal - 0.5) * 0.08 -
            fissure * 0.58
        )
      );
      hBuf[y * size + x] = height;
      rBuf[y * size + x] = Math.max(0.72, Math.min(0.98, 0.85 + fissure * 0.12 + (0.5 - finePores) * 0.12));

      // Светло-пепельный и тёплый охристо-серый кавказский известняк Гуниба и Чечни (резкий контраст со мхом и зеленью!)
      const warmTint = tileableFbm2D((u + 0.13) % 1, (v + 0.41) % 1, 5, 5, 3);
      let r = 136 + height * 60 + (warmTint - 0.45) * 24 - fissure * 86;
      let g = 133 + height * 56 + (warmTint - 0.45) * 16 - fissure * 82;
      let b = 126 + height * 50 - (warmTint - 0.45) * 4 - fissure * 74;

      // Мелкие искрящиеся прожилки кальцита и кварца
      const vein = Math.abs(tileableFbm2D((wu + 0.29) % 1, (wv + 0.61) % 1, 9, 9, 3) - 0.50);
      if (vein < 0.015 && fissure < 0.25) {
        const vm = (0.015 - vein) / 0.015;
        r += vm * 36;
        g += vm * 35;
        b += vm * 31;
      }

      d[o] = Math.max(24, Math.min(244, Math.round(r)));
      d[o + 1] = Math.max(23, Math.min(241, Math.round(g)));
      d[o + 2] = Math.max(22, Math.min(234, Math.round(b)));
      d[o + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const normalMap = buildNormalTextureFromHeight(hBuf, size, 3.4, true);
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

/**
 * Скульптурная глыба колотого кавказского известняка с чёткими гранями раскола (planar cleavage),
 * полужёсткими минеральными фасками и запечённым AO трещин (без «блинных» колец!).
 */
function buildCleavedLimestoneSlab({
  rx = 0.58,
  ry = 0.46,
  rz = 0.50,
  ox = 0,
  oy = 0,
  oz = 0,
  rotY = 0,
  tiltX = 0,
  tiltZ = 0,
  detail = 2,
  seed = 1,
  sinkBase = true
}) {
  const rng = createRng(seed * 97 + 13);
  const srcGeo = new THREE.IcosahedronGeometry(1.0, detail);
  const pos = srcGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);

  // 12–13 чётких плоскостей природного раскола камня (наклонные верхние уступы + острые боковые сколы!)
  const planes = [];
  for (let p = 0; p < 12; p++) {
    const theta = (p / 9) * Math.PI * 2 + (rng() - 0.5) * 0.55;
    const phi = p < 3 ? 0.22 + rng() * 0.48 : 0.78 + rng() * 0.72;
    const n = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
    const dist = p < 3 ? 0.52 + rng() * 0.24 : 0.58 + rng() * 0.24;
    planes.push({ n, dist });
  }

  const v = new THREE.Vector3();
  const euler = new THREE.Euler(tiltX, rotY, tiltZ, 'YXZ');
  const rotMat = new THREE.Matrix4().makeRotationFromEuler(euler);

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    // 1. Жёсткий плоскостной скол (96% срез по плоскостям раскола — настоящие угловатые каменные грани!)
    let cutCount = 0;
    let maxCut = 0;
    for (let p = 0; p < planes.length; p++) {
      const proj = v.dot(planes[p].n);
      if (proj > planes[p].dist) {
        const excess = proj - planes[p].dist;
        v.addScaledVector(planes[p].n, -excess * 0.96);
        cutCount++;
        maxCut = Math.max(maxCut, excess);
      }
    }

    // 2. Лёгкая природная неровность скола + сужение к скальному гребню (без горизонтальной «гармошки»!)
    const chipA = (tileableFbm2D((v.x * 0.45 + 0.5) % 1, (v.z * 0.45 + 0.5) % 1, 4, 4, 2) - 0.5) * 0.11;
    const chipB = (tileableFbm2D((v.y * 0.45 + 0.5) % 1, (v.x * 0.45 + 0.5) % 1, 5, 5, 2) - 0.5) * 0.08;
    const ridgeTaper = v.y > 0.0 ? 1.0 - v.y * 0.24 : 1.0;

    let sx = v.x * rx * ridgeTaper * (1.0 + chipA);
    let sz = v.z * rz * ridgeTaper * (1.0 - chipA * 0.7 + chipB);
    let sy = v.y * ry * (1.0 + chipB * 0.6);

    // Углублённое расширенное основание — плотная посадка в склон без «висящих» валунов
    if (sinkBase && v.y < -0.14) {
      const below = -0.14 - v.y;
      sy -= below * ry * 0.68;
      sx *= 1.0 + below * 0.28;
      sz *= 1.0 + below * 0.28;
    }

    v.set(sx, sy, sz).applyMatrix4(rotMat);
    pos.setXYZ(i, v.x + ox, v.y + oy, v.z + oz);

    // 3. Запечённый AO основания + чёткое высветление на острых рёбрах пересечения сколов (edge wear!)
    const topLift = Math.max(0, Math.min(1, (sy / Math.max(0.15, ry) + 0.55) * 0.78));
    const ridgeEdge = cutCount >= 2 ? Math.min(0.18, maxCut * 0.28 + 0.06) : Math.min(0.08, maxCut * 0.14);
    const ao = Math.max(0.42, Math.min(1.12, 0.52 + topLift * 0.44 + ridgeEdge));
    cols[i * 3] = ao * (1.01 + ridgeEdge * 0.25);
    cols[i * 3 + 1] = ao * (1.00 + ridgeEdge * 0.22);
    cols[i * 3 + 2] = ao * (0.98 + ridgeEdge * 0.15);
  }

  srcGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  srcGeo.computeVertexNormals();

  // Полужёсткие фасочные нормали (58% гранёная нормаль + 42% сглаженная): солнечный свет режет острые грани скалы!
  const flatGeo = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo;
  if (flatGeo !== srcGeo) srcGeo.dispose();
  const fPos = flatGeo.attributes.position;
  const fNor = flatGeo.attributes.normal;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const faceN = new THREE.Vector3();
  const smN = new THREE.Vector3();

  for (let i = 0; i < fPos.count; i += 3) {
    a.fromBufferAttribute(fPos, i);
    b.fromBufferAttribute(fPos, i + 1);
    c.fromBufferAttribute(fPos, i + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    faceN.crossVectors(ab, ac).normalize();
    for (let k = 0; k < 3; k++) {
      smN.fromBufferAttribute(fNor, i + k);
      smN.lerp(faceN, 0.58).normalize();
      fNor.setXYZ(i + k, smN.x, smN.y, smN.z);
    }
  }
  fNor.needsUpdate = true;

  const seqIdx = new Uint32Array(fPos.count);
  for (let i = 0; i < fPos.count; i++) seqIdx[i] = i;
  flatGeo.setIndex(new THREE.BufferAttribute(seqIdx, 1));
  return flatGeo;
}

/**
 * Создаёт готовую геометрию кавказской скалы/валуна выбранного стиля ('outcrop' | 'boulder' | 'crag') и варианта (0..2).
 */
export function createHeroMountainRockGeometry({ style = 'boulder', variant = 0, lod = 'forest' } = {}) {
  const detail = lod === 'hero' ? 2 : lod === 'forest' ? 2 : 1;
  const rng = createRng(4051 + variant * 419 + (style === 'outcrop' ? 17 : style === 'crag' ? 73 : 0));
  const parts = [];

  if (style === 'outcrop') {
    // Асимметричный наклонённый скальный гребень-утёс (главный острый клин + боковой уступ + обломок у подножия)
    const dipSign = variant % 2 === 0 ? 1 : -1;
    parts.push(
      buildCleavedLimestoneSlab({
        rx: 0.64 + rng() * 0.14,
        ry: 0.68 + rng() * 0.18,
        rz: 0.48 + rng() * 0.12,
        ox: 0,
        oy: 0.16,
        oz: 0,
        rotY: rng() * Math.PI,
        tiltX: dipSign * (0.14 + rng() * 0.14),
        tiltZ: (rng() - 0.5) * 0.18,
        detail,
        seed: 10 + variant * 13,
        sinkBase: true
      }),
      buildCleavedLimestoneSlab({
        rx: 0.44 + rng() * 0.10,
        ry: 0.38 + rng() * 0.12,
        rz: 0.38 + rng() * 0.10,
        ox: 0.38 * dipSign,
        oy: -0.02,
        oz: 0.18 * (rng() - 0.5),
        rotY: rng() * Math.PI,
        tiltX: dipSign * 0.16,
        tiltZ: (rng() - 0.5) * 0.15,
        detail: 1,
        seed: 37 + variant * 19,
        sinkBase: true
      }),
      buildCleavedLimestoneSlab({
        rx: 0.34 + rng() * 0.08,
        ry: 0.28 + rng() * 0.08,
        rz: 0.32 + rng() * 0.08,
        ox: -0.32 * dipSign,
        oy: -0.08,
        oz: -0.22 + rng() * 0.14,
        rotY: rng() * Math.PI,
        detail: 1,
        seed: 61 + variant * 23,
        sinkBase: true
      })
    );
  } else if (style === 'crag') {
    // Острый угловатый скальный обломок (для осыпей, скальных выходов и камнепада Гуниба)
    parts.push(
      buildCleavedLimestoneSlab({
        rx: 0.44 + rng() * 0.12,
        ry: 0.40 + rng() * 0.12,
        rz: 0.36 + rng() * 0.10,
        ox: 0,
        oy: 0.02,
        oz: 0,
        rotY: rng() * Math.PI,
        tiltX: (rng() - 0.5) * 0.26,
        tiltZ: (rng() - 0.5) * 0.24,
        detail: 1,
        seed: 101 + variant * 29,
        sinkBase: false
      })
    );
  } else {
    // Колотый горный валун с чёткими плоскими гранями скола и мелким спутником у основания
    parts.push(
      buildCleavedLimestoneSlab({
        rx: 0.54 + rng() * 0.12,
        ry: 0.42 + rng() * 0.10,
        rz: 0.46 + rng() * 0.12,
        ox: 0,
        oy: 0.04,
        oz: 0,
        rotY: rng() * Math.PI,
        tiltX: (rng() - 0.5) * 0.20,
        tiltZ: (rng() - 0.5) * 0.20,
        detail,
        seed: 201 + variant * 31,
        sinkBase: true
      }),
      buildCleavedLimestoneSlab({
        rx: 0.26 + rng() * 0.07,
        ry: 0.20 + rng() * 0.06,
        rz: 0.24 + rng() * 0.06,
        ox: 0.36 * (variant % 2 === 0 ? 1 : -1),
        oy: -0.08,
        oz: 0.20,
        rotY: rng() * Math.PI,
        detail: 1,
        seed: 251 + variant * 37,
        sinkBase: true
      })
    );
  }

  return mergeFloraGeometries(parts);
}

/**
 * World-Space Triplanar PBR-материал для кавказских горных скал:
 * - Нулевое растяжение текстуры на любых масштабах;
 * - Естественный светло-серый и тёплый охристый кавказский известняк (70–85% чистого камня!);
 * - Островковой бархатный мох только в верхних трещинах, альпийский лишайник и зимние снежные карнизы!
 */
export function createHeroMountainRockMaterial({
  rockTextures,
  clippingPlanes = null,
  mossAmount = 0.36,
  wetness = 0.0,
  triplanarScale = 0.72
}) {
  const uniforms = {
    uMossAmount: { value: mossAmount },
    uWetness: { value: wetness },
    uTriScale: { value: triplanarScale },
    uAutumnMix: { value: 0.0 },
    uSnowMix: { value: 0.0 },
    uRockDiffTex: { value: rockTextures.map }
  };

  const mat = new THREE.MeshStandardMaterial({
    color: '#e6e2d8',
    map: rockTextures.map,
    normalMap: rockTextures.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: rockTextures.roughnessMap,
    roughness: Math.max(0.32, 0.90 - wetness * 0.52),
    metalness: wetness > 0.3 ? 0.06 : 0.02,
    vertexColors: true,
    clippingPlanes: clippingPlanes || undefined
  });

  mat.userData.heroRockUniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMossAmount = uniforms.uMossAmount;
    shader.uniforms.uWetness = uniforms.uWetness;
    shader.uniforms.uTriScale = uniforms.uTriScale;
    shader.uniforms.uAutumnMix = uniforms.uAutumnMix;
    shader.uniforms.uSnowMix = uniforms.uSnowMix;
    shader.uniforms.uRockDiffTex = uniforms.uRockDiffTex;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRockWorldPos;
        varying vec3 vRockWorldNor;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 rwp = vec4(transformed, 1.0);
        mat3 rwnMat = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          rwp = instanceMatrix * rwp;
          rwnMat = rwnMat * mat3(instanceMatrix);
        #endif
        rwp = modelMatrix * rwp;
        vRockWorldPos = rwp.xyz;
        vRockWorldNor = normalize(rwnMat * normal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uMossAmount;
        uniform float uWetness;
        uniform float uTriScale;
        uniform float uAutumnMix;
        uniform float uSnowMix;
        uniform sampler2D uRockDiffTex;
        varying vec3 vRockWorldPos;
        varying vec3 vRockWorldNor;

        float rockHash3(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float rockNoise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(rockHash3(i + vec3(0,0,0)), rockHash3(i + vec3(1,0,0)), f.x),
                mix(rockHash3(i + vec3(0,1,0)), rockHash3(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(rockHash3(i + vec3(0,0,1)), rockHash3(i + vec3(1,0,1)), f.x),
                mix(rockHash3(i + vec3(0,1,1)), rockHash3(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }`
      )
      .replace(
        '#include <map_fragment>',
        `// World-space triplanar выборка чистого колотого кавказского известняка (без «зебровых» полос!)
        vec3 wnAbs = abs(normalize(vRockWorldNor));
        vec3 triW = pow(wnAbs, vec3(5.0));
        triW /= max(0.0001, triW.x + triW.y + triW.z);
        vec3 tp = vRockWorldPos * uTriScale;
        vec3 colX = texture2D(uRockDiffTex, tp.zy).rgb;
        vec3 colY = texture2D(uRockDiffTex, tp.xz).rgb;
        vec3 colZ = texture2D(uRockDiffTex, tp.xy).rgb;
        vec3 triRock = colX * triW.x + colY * triW.y + colZ * triW.z;
        // Благородная минеральная вариация (прохладный серый сланец vs тёплый дагестанский известняк)
        float mineralShift = rockNoise3(vRockWorldPos * 0.65);
        vec3 mineralTone = mix(vec3(0.92, 0.94, 0.98), vec3(1.06, 1.01, 0.93), mineralShift);
        diffuseColor.rgb *= triRock * mineralTone;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 wnN = normalize(vRockWorldNor);
        float nBig = rockNoise3(vRockWorldPos * 0.92);
        float nFine = rockNoise3(vRockWorldPos * 3.6);
        float nMicro = rockNoise3(vRockWorldPos * 8.5);

        // 1) Лёгкий светлый альпийский лишайник на выветренных гранях
        float lichenMask = smoothstep(0.68, 0.88, nBig * 0.55 + nFine * 0.45) * (1.0 - smoothstep(0.62, 0.90, wnN.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.58, 0.49), lichenMask * 0.24);

        // 2) Островковой лесной мох только в верхних впадинах и влажных карманах (70–85% камня остаётся чистым!)
        float mossCluster = smoothstep(0.46, 0.76, nBig * 0.62 + nFine * 0.28 + nMicro * 0.10);
        float mossSlope = smoothstep(0.58, 0.88, wnN.y + (nFine - 0.5) * 0.18);
        vec3 summerMoss = mix(vec3(0.10, 0.19, 0.06), vec3(0.19, 0.29, 0.09), nFine);
        vec3 autumnMoss = mix(vec3(0.24, 0.21, 0.07), vec3(0.36, 0.26, 0.09), nFine);
        vec3 mossCol = mix(summerMoss, autumnMoss, uAutumnMix * 0.78);
        float mossMask = mossSlope * mossCluster * uMossAmount * (1.0 - uSnowMix * 0.82);
        diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, mossMask * 0.78);

        // 3) Влажное потемнение мокрого речного камня
        diffuseColor.rgb *= mix(1.0, 0.64, uWetness * (0.55 + 0.45 * (1.0 - wnN.y)));

        // 4) Зимние снежные шапки на верхних карнизах и полках скал
        float rockSnow = smoothstep(0.46, 0.82, wnN.y + (nBig - 0.5) * 0.26) * uSnowMix;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.98), rockSnow * 0.92);`
      );
  };

  mat.customProgramCacheKey = () =>
    `imamat_hero_rock_${clippingPlanes ? 'clip' : 'full'}_${wetness > 0.3 ? 'wet' : 'dry'}_v2`;
  return mat;
}

/**
 * Единый инстанс-пакет скульптурных горных скал и валунов Кавказа (3 стиля × 3 варианта).
 */
export function createCaucasusHeroRocksPack({
  outcropItems = [],
  boulderItems = [],
  cragItems = [],
  lod = 'forest',
  variantCount = 3,
  clippingPlanes = null,
  mossAmount = 0.72,
  wetness = 0.0,
  triplanarScale = 0.48,
  castShadow = true,
  receiveShadow = true,
  seasonPhase = 'summer',
  sharedRockTextures = null
} = {}) {
  const safeV = Math.max(1, Math.min(3, Math.round(variantCount)));
  const ownTextures = !sharedRockTextures;
  const rockTextures = sharedRockTextures || createHeroLimestoneTextures();

  const group = new THREE.Group();
  group.name = `caucasus_hero_rocks_${lod}`;

  const mat = createHeroMountainRockMaterial({
    rockTextures,
    clippingPlanes,
    mossAmount,
    wetness,
    triplanarScale
  });

  const ownedGeos = [];
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();
  const rockTints = ['#ffffff', '#f2ece2', '#e4e0d8', '#ede4d5', '#dcdcd8'];

  const buildStyle = (style, items) => {
    if (!items.length) return;
    const buckets = Array.from({ length: safeV }, () => []);
    for (let i = 0; i < items.length; i++) buckets[i % safeV].push({ item: items[i], origIdx: i });

    buckets.forEach((bucket, vIdx) => {
      if (!bucket.length) return;
      const geo = createHeroMountainRockGeometry({ style, variant: vIdx, lod });
      ownedGeos.push(geo);

      const inst = new THREE.InstancedMesh(geo, mat, bucket.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = receiveShadow;
      bucket.forEach(({ item, origIdx }, idx) => {
        const sx = item.scaleX ?? item.scale ?? 1.0;
        const sy = item.scaleY ?? item.scale ?? 1.0;
        const sz = item.scaleZ ?? item.scale ?? sx;
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(item.rotX ?? 0, item.rotY ?? origIdx * 1.31, item.rotZ ?? 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        tmpCol.set(item.colorTint || rockTints[Math.abs(Math.floor(item.tintSeed ?? origIdx)) % rockTints.length]);
        inst.setColorAt(idx, tmpCol);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      group.add(inst);
    });
  };

  buildStyle('outcrop', outcropItems);
  buildStyle('boulder', boulderItems);
  buildStyle('crag', cragItems);

  const setSeasonPhase = (phase = 'summer') => {
    const u = mat.userData.heroRockUniforms;
    if (!u) return;
    u.uAutumnMix.value = phase === 'autumn' ? 1.0 : 0.0;
    u.uSnowMix.value = phase === 'winter' ? 1.0 : 0.0;
  };
  setSeasonPhase(seasonPhase);

  const dispose = () => {
    ownedGeos.forEach((g) => g.dispose());
    mat.dispose();
    if (ownTextures) rockTextures.dispose();
  };

  return { group, material: mat, textures: rockTextures, setSeasonPhase, dispose };
}
