// ============================================================================
// ЧИСТАЯ МАТЕМАТИКА 3D-ЭФФЕКТОВ КАВКАЗСКОГО СТОЛА И ТАКТИЧЕСКИХ ДИОРАМ (Итерация #10)
// Без зависимостей от React / DOM / WebGL — 100% покрывается Node unit-тестами.
// ============================================================================

/**
 * Профиль сезонной атмосферы (туман, плотность мглы в ущельях, порывы ветра и частиц).
 */
export function resolveSeasonalAtmosphereConfig({
  seasonPhase = 'summer',
  weatherMode = 'clear',
  timeOfDay = 'day'
} = {}) {
  const isWinter = seasonPhase === 'winter' || weatherMode === 'snow';
  const isRain = !isWinter && weatherMode === 'rain';
  const isAutumn = !isWinter && seasonPhase === 'autumn';
  const isSpring = !isWinter && seasonPhase === 'spring';

  let modeId = 'summer_embers';
  let fogDensityMult = 1.0;
  let mistOpacityMult = 1.0;
  let windStrength = 0.85;
  let squallOpacity = timeOfDay === 'day' ? 0.11 : 0.22;
  let sizeScale = timeOfDay === 'day' ? 0.48 : 0.68;
  let primaryHex = '#fde68a';
  let secondaryHex = '#f59e0b';
  let fogTintHex = timeOfDay === 'night' ? '#0f1d30' : timeOfDay === 'sunset' ? '#7a4b3a' : '#a8c5de';

  if (isWinter) {
    modeId = 'winter_blizzard';
    fogDensityMult = weatherMode === 'snow' ? 1.52 : 1.32;
    mistOpacityMult = weatherMode === 'snow' ? 2.15 : 1.65;
    windStrength = weatherMode === 'snow' ? 1.85 : 1.35;
    squallOpacity = weatherMode === 'snow' ? 0.52 : 0.34;
    sizeScale = weatherMode === 'snow' ? 1.05 : 0.86;
    primaryHex = '#e2eef8';
    secondaryHex = '#bae6fd';
    fogTintHex = timeOfDay === 'night' ? '#16263b' : timeOfDay === 'sunset' ? '#8f7270' : '#c6d8e8';
  } else if (isRain) {
    modeId = 'mountain_rain_mist';
    fogDensityMult = 1.36;
    mistOpacityMult = 1.85;
    windStrength = 1.48;
    squallOpacity = 0.34;
    sizeScale = 0.88;
    primaryHex = '#cbd5e1';
    secondaryHex = '#94a3b8';
    fogTintHex = timeOfDay === 'night' ? '#112031' : timeOfDay === 'sunset' ? '#6e5650' : '#8ea6bc';
  } else if (isAutumn) {
    modeId = 'autumn_leaves';
    fogDensityMult = 1.16;
    mistOpacityMult = 1.32;
    windStrength = 1.15;
    squallOpacity = 0.32;
    sizeScale = 0.72;
    primaryHex = '#d97706';
    secondaryHex = '#b45309';
    fogTintHex = timeOfDay === 'night' ? '#141e2e' : timeOfDay === 'sunset' ? '#885138' : '#b2c0cf';
  } else if (isSpring) {
    modeId = 'spring_valley_mist';
    fogDensityMult = 1.18;
    mistOpacityMult = 1.42;
    windStrength = 0.96;
    squallOpacity = 0.24;
    sizeScale = 0.78;
    primaryHex = '#d8ecfb';
    secondaryHex = '#bae6fd';
    fogTintHex = timeOfDay === 'night' ? '#122136' : timeOfDay === 'sunset' ? '#8a5a44' : '#b6d2e8';
  }

  return {
    modeId,
    isWinter,
    isRain,
    fogDensityMult,
    mistOpacityMult,
    windStrength,
    squallOpacity,
    sizeScale,
    primaryHex,
    secondaryHex,
    fogTintHex
  };
}

/**
 * Вычисляет точку на параболической 3D-дуге артиллерийского ядра (u в [0..1]).
 */
export function computeParabolicArcPoint(from, to, apexHeight, u) {
  const t = Math.max(0, Math.min(1, Number(u) || 0));
  const arcOffset = t === 0 || t === 1 ? 0 : Math.sin(t * Math.PI) * apexHeight;
  const x = from.x + (to.x - from.x) * t;
  const y = from.y + (to.y - from.y) * t + arcOffset;
  const z = from.z + (to.z - from.z) * t;
  return { x, y, z };
}

/**
 * Строит плоские вершины и UV-координаты для 3D-ленты маршрута (повторяет рельеф)
 * с продольным UV.x = накопленная дистанция для бегущих в GLSL-шейдере стрелок-шевронов.
 */
export function buildTerrainRibbonGeometryData(points = [], halfWidth = 0.24, yOffset = 0.16) {
  if (!Array.isArray(points) || points.length < 2) {
    return { positions: new Float32Array(0), uvs: new Float32Array(0), indices: [], totalLength: 0 };
  }
  const n = points.length;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices = [];
  let accumDist = 0;

  for (let i = 0; i < n; i += 1) {
    const cur = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    if (i > 0) {
      accumDist += Math.hypot(cur.x - prev.x, cur.z - prev.z);
    }
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    // Перпендикуляр в горизонтальной плоскости XZ
    const nx = -tz;
    const nz = tx;

    const baseV = i * 2;
    const y = (cur.y || 0) + yOffset;
    positions[baseV * 3] = cur.x + nx * halfWidth;
    positions[baseV * 3 + 1] = y;
    positions[baseV * 3 + 2] = cur.z + nz * halfWidth;

    positions[(baseV + 1) * 3] = cur.x - nx * halfWidth;
    positions[(baseV + 1) * 3 + 1] = y;
    positions[(baseV + 1) * 3 + 2] = cur.z - nz * halfWidth;

    uvs[baseV * 2] = accumDist;
    uvs[baseV * 2 + 1] = 0;
    uvs[(baseV + 1) * 2] = accumDist;
    uvs[(baseV + 1) * 2 + 1] = 1;

    if (i < n - 1) {
      const a = baseV;
      const b = baseV + 1;
      const c = baseV + 2;
      const d = baseV + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  return { positions, uvs, indices, totalLength: accumDist };
}

/**
 * Сэмплирует гладкий маршрут на рельефе между точками (для колонн и отрядов).
 */
export function sampleTerrainRoutePoints(rawPoints = [], sampleYFn = () => 0, maxSamplesPerSegment = 6) {
  if (!Array.isArray(rawPoints) || rawPoints.length < 2) return [];
  const out = [];
  for (let i = 0; i < rawPoints.length - 1; i += 1) {
    const a = rawPoints[i];
    const b = rawPoints[i + 1];
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(2, Math.min(maxSamplesPerSegment, Math.ceil(dist / 1.4)));
    for (let s = 0; s < steps; s += 1) {
      if (i > 0 && s === 0) continue;
      const t = s / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      out.push({ x, y: sampleYFn(x, z), z });
    }
  }
  const last = rawPoints[rawPoints.length - 1];
  out.push({ x: last.x, y: sampleYFn(last.x, last.z), z: last.z });
  return out;
}
