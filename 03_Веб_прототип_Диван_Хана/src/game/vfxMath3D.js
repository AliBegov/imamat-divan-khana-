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

/**
 * Профиль 3D-пространственного звука (ветер, метель, ливень, река) для WebAudio по сезону и погоде.
 */
export function computeSpatialWeatherAudioProfile({
  seasonPhase = 'summer',
  weatherMode = 'clear',
  mode = 'strategic'
} = {}) {
  const isWinter = seasonPhase === 'winter' || weatherMode === 'snow';
  const isBlizzard = weatherMode === 'snow';
  const isRain = !isBlizzard && weatherMode === 'rain';
  const isAutumn = !isWinter && seasonPhase === 'autumn';
  const isSpring = !isWinter && seasonPhase === 'spring';

  const sceneScale = mode === 'gorge' ? 1.15 : mode === 'forest' ? 1.05 : 0.92;

  if (isBlizzard) {
    return {
      windGain: +(0.068 * sceneScale).toFixed(4),
      windFreqHz: 335,
      windQ: 3.4,
      precipGain: +(0.048 * sceneScale).toFixed(4),
      precipFreqHz: 440,
      riverGainMult: 0.65
    };
  }
  if (isWinter) {
    return {
      windGain: +(0.036 * sceneScale).toFixed(4),
      windFreqHz: 455,
      windQ: 2.6,
      precipGain: 0.0001,
      precipFreqHz: 480,
      riverGainMult: 0.72
    };
  }
  if (isRain) {
    return {
      windGain: +(0.032 * sceneScale).toFixed(4),
      windFreqHz: 520,
      windQ: 2.0,
      precipGain: +(0.058 * sceneScale).toFixed(4),
      precipFreqHz: 1920,
      riverGainMult: 1.25
    };
  }
  if (isAutumn) {
    return {
      windGain: +(0.024 * sceneScale).toFixed(4),
      windFreqHz: 615,
      windQ: 1.75,
      precipGain: 0.0001,
      precipFreqHz: 1600,
      riverGainMult: 1.02
    };
  }
  if (isSpring) {
    return {
      windGain: +(0.019 * sceneScale).toFixed(4),
      windFreqHz: 540,
      windQ: 1.6,
      precipGain: 0.0001,
      precipFreqHz: 1650,
      riverGainMult: 1.32
    };
  }
  return {
    windGain: +(0.012 * sceneScale).toFixed(4),
    windFreqHz: 690,
    windQ: 1.4,
    precipGain: 0.0001,
    precipFreqHz: 1750,
    riverGainMult: 1.0
  };
}

/**
 * Экспоненциально сглаженный перелёт орбитальной 3D-камеры (кратчайший поворот yaw mod 2π).
 */
export function stepOrbitCameraGlide(current, goal, dt = 0.016, speed = 5.6) {
  if (!current || !goal) {
    return { next: current, arrived: true };
  }
  const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
  const k = 1 - Math.exp(-speed * safeDt);

  const curYaw = current.yaw ?? 0;
  const tgtYaw = goal.yaw ?? curYaw;
  let dYaw = ((tgtYaw - curYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (dYaw < -Math.PI) dYaw += Math.PI * 2;

  const tgtPitch = goal.pitch ?? current.pitch ?? 0.76;
  const tgtRadius = goal.radius ?? current.radius ?? 47.5;
  const tgtX = goal.targetX ?? current.targetX ?? 0;
  const tgtZ = goal.targetZ ?? current.targetZ ?? 0;

  const dPitch = tgtPitch - (current.pitch ?? 0.76);
  const dRadius = tgtRadius - (current.radius ?? 47.5);
  const dX = tgtX - (current.targetX ?? 0);
  const dZ = tgtZ - (current.targetZ ?? 0);

  const arrived =
    Math.abs(dYaw) < 0.008 &&
    Math.abs(dPitch) < 0.008 &&
    Math.abs(dRadius) < 0.08 &&
    Math.abs(dX) < 0.05 &&
    Math.abs(dZ) < 0.05;

  if (arrived) {
    return {
      next: {
        ...current,
        yaw: tgtYaw,
        pitch: tgtPitch,
        radius: tgtRadius,
        targetX: tgtX,
        targetZ: tgtZ
      },
      arrived: true
    };
  }

  return {
    next: {
      ...current,
      yaw: curYaw + dYaw * k,
      pitch: (current.pitch ?? 0.76) + dPitch * k,
      radius: (current.radius ?? 47.5) + dRadius * k,
      targetX: (current.targetX ?? 0) + dX * k,
      targetZ: (current.targetZ ?? 0) + dZ * k
    },
    arrived: false
  };
}

/**
 * Компактная двуязычная плашка активного сезона и погоды на 3D-HUD.
 */
export function resolveHudWeatherPillMeta({
  seasonPhase = 'summer',
  effectiveWeather = 'clear',
  weatherMode3D = 'auto'
} = {}) {
  const seasonIcon =
    seasonPhase === 'winter'
      ? '❄️'
      : seasonPhase === 'autumn'
      ? '🍂'
      : seasonPhase === 'spring'
      ? '🌱'
      : '🌿';
  const seasonRu =
    seasonPhase === 'winter'
      ? 'Зима'
      : seasonPhase === 'autumn'
      ? 'Осень'
      : seasonPhase === 'spring'
      ? 'Весна'
      : 'Лето';
  const seasonEn =
    seasonPhase === 'winter'
      ? 'Winter'
      : seasonPhase === 'autumn'
      ? 'Autumn'
      : seasonPhase === 'spring'
      ? 'Spring'
      : 'Summer';

  const weatherTagRu =
    effectiveWeather === 'snow'
      ? 'Метель'
      : effectiveWeather === 'rain'
      ? 'Ливень'
      : seasonPhase === 'spring'
      ? 'Туман'
      : 'Ясно';
  const weatherTagEn =
    effectiveWeather === 'snow'
      ? 'Blizzard'
      : effectiveWeather === 'rain'
      ? 'Rain'
      : seasonPhase === 'spring'
      ? 'Mist'
      : 'Clear';

  const tone =
    effectiveWeather === 'snow' || seasonPhase === 'winter'
      ? 'winter'
      : effectiveWeather === 'rain'
      ? 'rain'
      : seasonPhase === 'autumn'
      ? 'autumn'
      : seasonPhase === 'spring'
      ? 'spring'
      : 'summer';

  const tooltipRu =
    effectiveWeather === 'snow'
      ? 'Зимняя метель: заносы на перевалах, густая мгла и завывание ветра (клик — сменить сезон)'
      : effectiveWeather === 'rain'
      ? 'Горный ливень: туман в теснинах и разлив рек Койсу (клик — сменить сезон)'
      : seasonPhase === 'winter'
      ? 'Зимний мороз: снежный покров и холодный ветер на хребтах (клик — сменить сезон)'
      : seasonPhase === 'autumn'
      ? 'Осенний Кавказ: листопад в буковых лесах и прохладная дымка (клик — сменить сезон)'
      : seasonPhase === 'spring'
      ? 'Весеннее половодье: таяние снегов и утренний туман в ущельях (клик — сменить сезон)'
      : 'Ясное лето: чистый обзор перевалов и тёплый горный ветер (клик — сменить сезон)';

  const tooltipEn =
    effectiveWeather === 'snow'
      ? 'Winter Blizzard: snowbound highland passes, thick haze & howling alpine wind (click to cycle season)'
      : effectiveWeather === 'rain'
      ? 'Mountain Downpour: ravine fog & swollen Koysu rivers (click to cycle season)'
      : seasonPhase === 'winter'
      ? 'Winter Frost: snow-draped peaks & crisp ridge wind (click to cycle season)'
      : seasonPhase === 'autumn'
      ? 'Autumn Caucasus: drifting beech leaves & cool mountain haze (click to cycle season)'
      : seasonPhase === 'spring'
      ? 'Spring Thaw: snowmelt rapids & morning valley mist (click to cycle season)'
      : 'Clear Summer: open mountain visibility & warm highland breeze (click to cycle season)';

  return {
    icon: effectiveWeather === 'snow' ? '🌨️' : effectiveWeather === 'rain' ? '🌧️' : seasonIcon,
    shortRu: weatherTagRu,
    shortEn: weatherTagEn,
    fullRu: `${seasonRu} • ${weatherTagRu}`,
    fullEn: `${seasonEn} • ${weatherTagEn}`,
    isManualOverride: weatherMode3D !== 'auto',
    tone,
    tooltipRu,
    tooltipEn
  };
}

/**
 * Выбирает главную горячую точку на 3D-столе Кавказа для плавного перелёта камеры.
 */
export function selectPrimary3DHotspot({ naibates = [], liveImperialColumns = [] } = {}) {
  const besieged = (naibates || [])
    .filter((n) => n && n.underSiege && n.coords)
    .sort((a, b) => (b.imperialPressure || 0) - (a.imperialPressure || 0));
  if (besieged.length > 0) {
    const top = besieged[0];
    return {
      kind: 'siege',
      id: top.id,
      mx: top.coords.x,
      my: top.coords.y,
      shortRu: top.name.split(' ')[0],
      shortEn: (top.nameEn || top.name).split(' ')[0],
      labelRu: `Осада: ${top.name}`,
      labelEn: `Siege: ${top.nameEn || top.name}`
    };
  }

  const advancing = (liveImperialColumns || []).filter(
    (c) =>
      c &&
      !c.fogHidden &&
      c.status !== 'retreating' &&
      c.status !== 'routed' &&
      Number.isFinite(c.x) &&
      Number.isFinite(c.y)
  );
  if (advancing.length > 0) {
    const col = advancing[0];
    return {
      kind: 'column',
      id: col.id,
      mx: col.x,
      my: col.y,
      shortRu: (col.commanderRu || col.nameRu || 'Колонна').split(' ').slice(-1)[0],
      shortEn: (col.commanderEn || col.nameEn || 'Column').split(' ').slice(-1)[0],
      labelRu: col.nameRu || 'Колонна РИ',
      labelEn: col.nameEn || 'Imperial Column'
    };
  }
  return null;
}
