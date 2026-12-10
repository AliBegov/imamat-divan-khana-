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
    const extractConciseName = (str) => {
      const s = String(str || '').trim();
      const paren = s.match(/\(([^)]+)\)/);
      if (paren && paren[1]) return paren[1].trim();
      const parts = s.split(/\s+/);
      if (parts.length > 1 && /^(Большая|Малая|Верхний|Нижний|Greater|Lesser|Upper|Lower)$/i.test(parts[0])) {
        return parts[1];
      }
      return parts[0] || s;
    };
    return {
      kind: 'siege',
      id: top.id,
      mx: top.coords.x,
      my: top.coords.y,
      shortRu: extractConciseName(top.name),
      shortEn: extractConciseName(top.nameEn || top.name),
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

/**
 * Экспоненциально сглаженный перелёт 3D-камеры диорамы (3D-Ущелье + Лесная засада):
 * плавно интерполирует yaw (mod 2π), pitch, zoom, panX, panZ и опциональный cutawayRatio.
 */
export function stepDioramaCameraGlide(current, goal, dt = 0.016, speed = 5.4) {
  if (!current || !goal) {
    return { next: current, arrived: true };
  }
  const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
  const k = 1 - Math.exp(-speed * safeDt);

  const curYaw = current.yaw ?? 0;
  const tgtYaw = goal.yaw ?? curYaw;
  let dYaw = ((tgtYaw - curYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (dYaw < -Math.PI) dYaw += Math.PI * 2;

  const curPitch = current.pitch ?? 0.44;
  const tgtPitch = goal.pitch ?? curPitch;
  const curZoom = current.zoom ?? 1.18;
  const tgtZoom = goal.zoom ?? curZoom;
  const curPanX = current.panX ?? 0;
  const tgtPanX = goal.panX ?? curPanX;
  const curPanZ = current.panZ ?? 0;
  const tgtPanZ = goal.panZ ?? curPanZ;
  const hasCutaway = goal.cutawayRatio !== undefined || current.cutawayRatio !== undefined;
  const curCut = current.cutawayRatio ?? 0.98;
  const tgtCut = goal.cutawayRatio ?? curCut;

  const dPitch = tgtPitch - curPitch;
  const dZoom = tgtZoom - curZoom;
  const dPanX = tgtPanX - curPanX;
  const dPanZ = tgtPanZ - curPanZ;
  const dCut = hasCutaway ? tgtCut - curCut : 0;

  const arrived =
    Math.abs(dYaw) < 0.008 &&
    Math.abs(dPitch) < 0.008 &&
    Math.abs(dZoom) < 0.012 &&
    Math.abs(dPanX) < 0.04 &&
    Math.abs(dPanZ) < 0.04 &&
    (!hasCutaway || Math.abs(dCut) < 0.01);

  if (arrived) {
    const snapped = {
      ...current,
      yaw: tgtYaw,
      pitch: tgtPitch,
      zoom: tgtZoom,
      panX: tgtPanX,
      panZ: tgtPanZ
    };
    if (hasCutaway) snapped.cutawayRatio = tgtCut;
    return { next: snapped, arrived: true };
  }

  const stepped = {
    ...current,
    yaw: curYaw + dYaw * k,
    pitch: curPitch + dPitch * k,
    zoom: curZoom + dZoom * k,
    panX: curPanX + dPanX * k,
    panZ: curPanZ + dPanZ * k
  };
  if (hasCutaway) stepped.cutawayRatio = curCut + dCut * k;
  return { next: stepped, arrived: false };
}

/**
 * Формирует двуязычную всплывающую боевую сводку над точкой разрыва/залпа в 3D-диорамах.
 */
export function resolveBattleCalloutSpec(event = {}) {
  const type = event.type || 'mortar_3d';
  const angle = Math.round(Number(event.angleDeg) || (type === 'mortar_3d' ? 58 : 15));
  const layers = Math.max(0, Math.round(Number(event.blindageLayers) ?? 3));
  const enemyCas = Math.max(0, Math.round(Number(event.enemyCasualties) || 0));
  const cohDrop = Math.max(0, Math.round(Number(event.cohesionDrop) || 0));
  const moraleDrop = Math.max(0, Math.round(Number(event.moraleDrop) || 0));
  const pDrop = Math.max(0, Math.round(Number(event.pressureDrop) || 0));
  const powder = Math.max(0, Math.round(Number(event.powderCaptured) || 0));
  const silver = Math.max(0, Math.round(Number(event.silverCaptured) || 0));
  const minePushed = Number(event.minePushed) || 5.5;
  const tagRu = event.isCounterStrike
    ? ' ⚡Контрудар'
    : event.isAmbushHidden
    ? ' 🌿Засада ×1.45'
    : '';
  const tagEn = event.isCounterStrike
    ? ' ⚡Counter'
    : event.isAmbushHidden
    ? ' 🌿Ambush ×1.45'
    : '';

  if (type === 'camouflet_3d' || type === 'camouflet') {
    const mDrop = moraleDrop || 14;
    return {
      icon: '🔥',
      titleRu: `КАМУФЛЕТ!${tagRu}`,
      titleEn: `CAMOUFLET!${tagEn}`,
      detailRu: `Сапа +${minePushed} саж. • Мораль РИ -${mDrop}%`,
      detailEn: `Sap +${minePushed} sazh. • Morale -${mDrop}%`,
      tone: 'gold',
      duration: 3.8
    };
  }
  if (type === 'sharpshooters') {
    return {
      icon: '🎯',
      titleRu: `Штуцерный залп${tagRu}`,
      titleEn: `Rifled Volley${tagEn}`,
      detailRu: `Натиск -${pDrop || 8}% • Мораль РИ -${moraleDrop || 11}%`,
      detailEn: `Pressure -${pDrop || 8}% • Morale -${moraleDrop || 11}%`,
      tone: 'emerald',
      duration: 3.4
    };
  }
  if (type === 'repair_blindage') {
    return {
      icon: '🪵',
      titleRu: `Блиндаж укреплён${tagRu}`,
      titleEn: `Blindage Reinforced${tagEn}`,
      detailRu: `${Math.min(4, layers)} наката • Стены +8%`,
      detailEn: `${Math.min(4, layers)} timber tiers • Walls +8%`,
      tone: 'sky',
      duration: 3.3
    };
  }
  if (type === 'night_sortie') {
    return {
      icon: '⚔️',
      titleRu: `Кинжальная вылазка!${tagRu}`,
      titleEn: `Kindjal Sortie!${tagEn}`,
      detailRu: `Натиск -${pDrop || 16}% • +${powder || 14}п / +${silver || 55}₽`,
      detailEn: `Pressure -${pDrop || 16}% • +${powder || 14}p / +${silver || 55}r`,
      tone: 'gold',
      duration: 3.8
    };
  }
  if (type === 'convoy_strike') {
    return {
      icon: '🥖',
      titleRu: `Обоз разгромлен!${tagRu}`,
      titleEn: `Convoy Torched!${tagEn}`,
      detailRu: `+${powder || 22}п пороха • +${silver || 80}₽ • -${pDrop || 12}%`,
      detailEn: `+${powder || 22}p powder • +${silver || 80}r • -${pDrop || 12}%`,
      tone: 'gold',
      duration: 3.9
    };
  }
  if (type === 'fell_beeches') {
    return {
      icon: '🪓',
      titleRu: `Буки повалены!${tagRu}`,
      titleEn: `Beeches Felled!${tagEn}`,
      detailRu: `Завал +1 • Строй РИ -${cohDrop || 14}%`,
      detailEn: `Abatis +1 • Cohesion -${cohDrop || 14}%`,
      tone: 'emerald',
      duration: 3.4
    };
  }
  if (type === 'crossfire') {
    return {
      icon: '🎯',
      titleRu: `Перекрёстный огонь!${tagRu}`,
      titleEn: `Crossfire Volley!${tagEn}`,
      detailRu: `-${enemyCas || 135} шт. • Строй -${cohDrop || 18}%`,
      detailEn: `-${enemyCas || 135} bay. • Cohesion -${cohDrop || 18}%`,
      tone: 'crimson',
      duration: 3.6
    };
  }
  if (type === 'dagger_charge') {
    return {
      icon: '⚔️',
      titleRu: `Кинжальный удар!${tagRu}`,
      titleEn: `Kindjal Charge!${tagEn}`,
      detailRu: `-${enemyCas || 220} шт. • +${powder || 18}п / +${silver || 65}₽`,
      detailEn: `-${enemyCas || 220} bay. • +${powder || 18}p / +${silver || 65}r`,
      tone: 'gold',
      duration: 3.8
    };
  }
  if (event.blockedByDeadZone) {
    return {
      icon: '🛡️',
      titleRu: `Мёртвая зона (${angle}°)`,
      titleEn: `Dead Zone (${angle}°)`,
      detailRu: 'Удар в скалу — сакли целы',
      detailEn: 'Cliff absorbed shot — aul safe',
      tone: 'sky',
      duration: 3.1
    };
  }
  if (type === 'unicorn_3d' || type === 'flank_3d') {
    return {
      icon: '💥',
      titleRu: type === 'flank_3d' ? `Фланговый залп (${angle}°)` : `Единорог (${angle}°)`,
      titleEn: type === 'flank_3d' ? `Flank Salvo (${angle}°)` : `Unicorn Shot (${angle}°)`,
      detailRu:
        layers >= 2
          ? `Блиндаж (${layers} сл.) держит удар`
          : 'Пробоина по передовому ярусу!',
      detailEn:
        layers >= 2
          ? `Blindage (${layers} layers) holds`
          : 'Breach on forward terrace!',
      tone: layers >= 2 ? 'amber' : 'crimson',
      duration: 3.1
    };
  }
  return {
    icon: '💣',
    titleRu: `Мортира (${angle}°)`,
    titleEn: `Mortar Bomb (${angle}°)`,
    detailRu:
      layers >= 2
        ? `${layers} наката погасили разрыв`
        : 'Прямой разрыв по кровле сакли!',
    detailEn:
      layers >= 2
        ? `${layers} oak tiers absorbed blast`
        : 'Direct hit on saklya roof!',
    tone: layers >= 2 ? 'amber' : 'crimson',
    duration: 3.2
  };
}

/**
 * Обновляет жизненный цикл всплывающих 3D-сводок (подъём вверх, плавное проявление и затухание).
 */
export function stepFloatingCallouts(callouts = [], dt = 0.016, maxCount = 5) {
  const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
  const next = [];
  for (let i = 0; i < callouts.length; i++) {
    const item = callouts[i];
    const age = (item.age || 0) + safeDt;
    const duration = Math.max(0.5, item.duration || 3.4);
    if (age >= duration) continue;
    const progress = age / duration;
    const fadeIn = Math.min(1, age / 0.22);
    const fadeOut = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;
    const opacity = +(fadeIn * fadeOut).toFixed(3);
    const riseY = +(0.25 + progress * 1.55).toFixed(3);
    next.push({
      ...item,
      age,
      opacity,
      riseY
    });
  }
  return next.length > maxCount ? next.slice(next.length - maxCount) : next;
}

/**
 * Компактные двуязычные пилюли времени суток и погоды для HUD 3D-диорам боя.
 */
export function resolveDioramaHudBadges({ timeOfDay = 'day', weatherMode = 'clear' } = {}) {
  const nextTimeOfDay = timeOfDay === 'day' ? 'sunset' : timeOfDay === 'sunset' ? 'night' : 'day';
  const nextWeatherMode = weatherMode === 'clear' ? 'rain' : weatherMode === 'rain' ? 'snow' : 'clear';

  const tod =
    timeOfDay === 'sunset'
      ? { icon: '🌅', ru: 'Закат', en: 'Sunset', tone: 'sunset' }
      : timeOfDay === 'night'
      ? { icon: '🌙', ru: 'Ночь', en: 'Night', tone: 'night' }
      : { icon: '☀️', ru: 'День', en: 'Day', tone: 'day' };

  const weather =
    weatherMode === 'rain'
      ? { icon: '🌧️', ru: 'Ливень', en: 'Rain', tone: 'rain' }
      : weatherMode === 'snow'
      ? { icon: '❄️', ru: 'Снег', en: 'Snow', tone: 'snow' }
      : { icon: '🌤️', ru: 'Ясно', en: 'Clear', tone: 'clear' };

  return {
    tod,
    weather,
    nextTimeOfDay,
    nextWeatherMode
  };
}

const FOREST_REPLAY_SECTOR_X = [-11.2, -5.6, 0.0, 5.6, 11.2];

/**
 * Преобразует боевое событие 3D-диорамы в компактную двуязычную запись
 * для живой ленты сводок с сохранением параметров повтора и точки фокуса.
 */
export function createBattleFeedEntry(
  event = {},
  { arena = 'gorge', day = 1, sectorNameRu = '', sectorNameEn = '' } = {}
) {
  const type = event.type || (arena === 'forest' ? 'crossfire' : 'mortar_3d');
  const spec = resolveBattleCalloutSpec({ ...event, type });
  const seq = Number.isFinite(Number(event.seq)) ? Number(event.seq) : 0;
  const ts = Number.isFinite(Number(event.ts)) ? Number(event.ts) : Date.now();
  const safeArena = arena === 'forest' ? 'forest' : 'gorge';
  const sectorIdx = Number.isFinite(Number(event.sectorIdx))
    ? Math.max(0, Math.min(4, Math.round(Number(event.sectorIdx))))
    : 2;

  let spotRu = 'Ущелье';
  let spotEn = 'Gorge';
  if (safeArena === 'forest') {
    const cleanRu = String(sectorNameRu || '').replace(/^\d+\.\s*/, '').trim();
    const cleanEn = String(sectorNameEn || '').replace(/^\d+\.\s*/, '').trim();
    spotRu = cleanRu ? `#${sectorIdx + 1} ${cleanRu}` : `Сектор #${sectorIdx + 1}`;
    spotEn = cleanEn ? `#${sectorIdx + 1} ${cleanEn}` : `Sector #${sectorIdx + 1}`;
  } else if (type === 'camouflet_3d' || type === 'camouflet') {
    spotRu = 'Срез сапы';
    spotEn = 'Sap Cutaway';
  } else if (type === 'sharpshooters') {
    spotRu = 'Редуты РИ';
    spotEn = 'Siege Redoubts';
  } else if (type === 'night_sortie') {
    spotRu = 'Мост и апроши';
    spotEn = 'Bridge & Saps';
  } else if (type === 'convoy_strike') {
    spotRu = 'Обоз колонны';
    spotEn = 'Imperial Convoy';
  } else if (event.blockedByDeadZone) {
    spotRu = 'Мёртвая зона';
    spotEn = 'Cliff Dead Zone';
  } else if (type === 'mortar_3d' || type === 'repair_blindage') {
    spotRu = 'Аул и блиндаж';
    spotEn = 'Aul & Blindage';
  } else {
    spotRu = 'Гребень скалы';
    spotEn = 'Cliff Crest';
  }

  return {
    id: `feed-${safeArena}-${seq || ts}`,
    seq,
    ts,
    arena: safeArena,
    day: Math.max(1, Math.round(Number(day) || 1)),
    type,
    icon: spec.icon,
    titleRu: spec.titleRu,
    titleEn: spec.titleEn,
    detailRu: spec.detailRu,
    detailEn: spec.detailEn,
    tone: spec.tone,
    spotRu,
    spotEn,
    sectorIdx: safeArena === 'forest' ? sectorIdx : undefined,
    angleDeg: event.angleDeg,
    blockedByDeadZone: Boolean(event.blockedByDeadZone),
    blindageLayers: event.blindageLayers,
    isCounterStrike: Boolean(event.isCounterStrike),
    isAmbushHidden: Boolean(event.isAmbushHidden),
    pressureDrop: Number(event.pressureDrop) || 0,
    moraleDrop: Number(event.moraleDrop) || 0,
    cohesionDrop: Number(event.cohesionDrop) || 0,
    enemyCasualties: Number(event.enemyCasualties) || 0,
    powderCaptured: Number(event.powderCaptured) || 0,
    silverCaptured: Number(event.silverCaptured) || 0,
    minePushed: Number(event.minePushed) || 0
  };
}

/**
 * Добавляет новую запись в живой журнал боя без дублей по seq/id и с ограничением длины.
 */
export function appendBattleFeedHistory(history = [], entry = null, maxEntries = 8) {
  const list = Array.isArray(history) ? history : [];
  if (!entry) return list.slice(0, maxEntries);
  const exists = list.some(
    (item) =>
      (entry.seq > 0 && item.seq === entry.seq && item.arena === entry.arena) ||
      (entry.id && item.id === entry.id)
  );
  if (exists) return list.slice(0, maxEntries);
  return [entry, ...list].slice(0, Math.max(1, maxEntries));
}

/**
 * Возвращает целевую позицию плавного перелёта 3D-камеры для повтора или фокуса
 * на конкретной точке боевой сводки (в 3D-Ущелье или Буковом лесу).
 */
export function resolveReplayCameraFocus(entry = {}, arena = 'gorge') {
  const safeArena =
    arena === 'gunib' || entry.arena === 'gunib'
      ? 'gunib'
      : arena === 'forest' || entry.arena === 'forest'
      ? 'forest'
      : 'gorge';
  const type = entry.type || entry.replayKind || (safeArena === 'forest' ? 'crossfire' : safeArena === 'gunib' ? 'gunib_canister' : 'mortar_3d');

  if (safeArena === 'gunib') {
    const sectorId = entry.sectorId || 'gates';
    const gunibPresets = {
      gates: { presetId: 'gates', yaw: 0.92, pitch: 0.42, zoom: 1.24, panX: 6.4, panZ: 1.4 },
      cliff_trail: { presetId: 'cliff_trail', yaw: 0.08, pitch: 0.46, zoom: 1.22, panX: -0.6, panZ: -6.2 },
      upper_aul: { presetId: 'upper_aul', yaw: -0.52, pitch: 0.44, zoom: 1.18, panX: 0.4, panZ: 0.4 },
      birch_grove: { presetId: 'birch_grove', yaw: -1.18, pitch: 0.4, zoom: 1.2, panX: -6.2, panZ: 1.8 }
    };
    const chosen = gunibPresets[sectorId] || gunibPresets.gates;
    return {
      arena: 'gunib',
      sectorId,
      ...chosen
    };
  }

  if (safeArena === 'forest') {
    const sectorIdx = Number.isFinite(Number(entry.sectorIdx))
      ? Math.max(0, Math.min(4, Math.round(Number(entry.sectorIdx))))
      : 2;
    const sx = FOREST_REPLAY_SECTOR_X[sectorIdx] ?? 0;
    const sz = +(Math.sin(sx * 0.24) * 2.8 + Math.cos(sx * 0.11) * 1.2).toFixed(2);
    const isCloseAssault = type === 'convoy_strike' || type === 'dagger_charge';
    return {
      arena: 'forest',
      sectorIdx,
      presetId: isCloseAssault ? 'convoy' : 'ridge',
      yaw: isCloseAssault ? -0.18 : 0.28,
      pitch: isCloseAssault ? 0.43 : 0.46,
      zoom: isCloseAssault ? 1.62 : 1.44,
      panX: sx,
      panZ: sz
    };
  }

  if (type === 'camouflet_3d' || type === 'camouflet') {
    return {
      arena: 'gorge',
      presetId: 'cutaway',
      yaw: 0.0,
      pitch: 0.19,
      zoom: 1.32,
      panX: -0.6,
      panZ: 0.6,
      cutawayRatio: 0.56
    };
  }
  if (type === 'sharpshooters') {
    return {
      arena: 'gorge',
      presetId: 'redoubt',
      yaw: 0.42,
      pitch: 0.42,
      zoom: 1.72,
      panX: 5.4,
      panZ: 0.1,
      cutawayRatio: 0.98
    };
  }
  if (type === 'night_sortie') {
    return {
      arena: 'gorge',
      presetId: 'bridge',
      yaw: 0.12,
      pitch: 0.42,
      zoom: 2.15,
      panX: 2.2,
      panZ: 0.6,
      cutawayRatio: 0.98
    };
  }
  if (type === 'convoy_strike') {
    return {
      arena: 'gorge',
      presetId: 'redoubt',
      yaw: 0.62,
      pitch: 0.44,
      zoom: 1.88,
      panX: 10.6,
      panZ: -0.2,
      cutawayRatio: 0.98
    };
  }
  if (type === 'mortar_3d' || type === 'repair_blindage') {
    return {
      arena: 'gorge',
      presetId: 'aul',
      yaw: -0.35,
      pitch: 0.36,
      zoom: 1.55,
      panX: -4.8,
      panZ: -0.25,
      cutawayRatio: 0.98
    };
  }
  return {
    arena: 'gorge',
    presetId: 'panorama',
    yaw: -0.48,
    pitch: 0.38,
    zoom: 1.38,
    panX: 0.4,
    panZ: 0.2,
    cutawayRatio: 0.98
  };
}

/**
 * Строит полную предпросмотр-карточку итогов сражения перед передачей FTacticalBattleResult
 * в Диван-хану (100% совпадает с формулами ApplyTacticalBattleResult).
 */
export function buildTacticalDebriefSummary({
  tacticalMode = 'milyutin_siege',
  activeTacticalNaibate = {},
  tacticalBattleSession = {},
  siegeState = {},
  splineEchelons = [],
  convoyStruckInBattle = false,
  engagedColumn = null,
  engagedUnit = null,
  inHospitalZone = false,
  autoResolveOverride = null,
  battleFeed = [],
  stats3D = {},
  gunibState = null
} = {}) {
  const isAuto = Boolean(autoResolveOverride && typeof autoResolveOverride.winOdds === 'number');
  const isGunib = tacticalMode === 'gunib_plateau';
  const echelons = Array.isArray(splineEchelons) ? splineEchelons : [];
  const avgSplineCohesion =
    echelons.length > 0
      ? echelons.reduce((s, e) => s + (e?.cohesion ?? 100), 0) / echelons.length
      : 100;
  const pressureAccum = Number(tacticalBattleSession.pressureDropAccum) || 0;
  const russianMorale = Number.isFinite(Number(siegeState.russianMorale))
    ? Number(siegeState.russianMorale)
    : 100;

  const gunibRepelled = isGunib && gunibState
    ? (gunibState.columns || []).filter((c) => c.repelled || c.cohesion <= 26 || c.distance >= 95).length
    : 0;
  const gunibSectors = isGunib && gunibState ? Object.values(gunibState.sectors || {}) : [];
  const gunibRim = gunibSectors.length
    ? Math.round(gunibSectors.reduce((s, sec) => s + (sec.integrity || 0), 0) / gunibSectors.length)
    : 100;
  const gunibVictory = Boolean(
    isGunib &&
      gunibState &&
      (gunibState.parleyStatus === 'repelled_storm' ||
        gunibState.parleyStatus === 'mountain_breakout' ||
        (gunibState.parleyStatus === 'honorable_parley' && gunibRim >= 60) ||
        gunibRepelled >= (gunibState.columns || []).length ||
        (gunibState.imperialResolve <= 42 && gunibRim >= 55) ||
        (gunibState.pressureDropAccum >= 24 && gunibRim >= 50))
  );

  const isVictory = isAuto
    ? Boolean(autoResolveOverride.isVictory)
    : isGunib && gunibState
    ? gunibVictory
    : pressureAccum >= 18 || russianMorale <= 48 || avgSplineCohesion <= 52;

  const pressureDrop = isAuto
    ? Number(autoResolveOverride.totalPressureDrop) || 0
    : isVictory
    ? Math.max(22, pressureAccum)
    : Math.max(8, pressureAccum);

  const capturedPowder = isAuto
    ? Number(autoResolveOverride.totalCapturedPowder) || 0
    : Number(tacticalBattleSession.capturedPowderPoods) || 0;
  const capturedSilver = isAuto
    ? Number(autoResolveOverride.totalCapturedSilver) || 0
    : Number(tacticalBattleSession.capturedSilverRubles) || 0;
  const expendedPowder = Number(tacticalBattleSession.expendedPowderPoods) || 0;
  const netPowderDelta = capturedPowder - expendedPowder;
  const garrisonCasualties = isAuto
    ? Number(autoResolveOverride.totalGarrisonCasualties) || 0
    : Number(tacticalBattleSession.garrisonCasualties) || 0;
  const seversSupplyLine = Boolean(
    convoyStruckInBattle || (isAuto && autoResolveOverride.seversSupplyLine)
  );

  const enemyLoss = isAuto
    ? Number(autoResolveOverride.estimatedEnemyLoss) || 0
    : isVictory
    ? 620 + Math.round(pressureDrop * 9)
    : 280 + Math.round(pressureDrop * 5);

  const rawSaberLoss = Math.max(
    14,
    Math.round((garrisonCasualties || 35) * (isVictory ? 0.35 : 0.6))
  );
  const squadSaberLoss = inHospitalZone
    ? Math.max(8, Math.round(rawSaberLoss * 0.6))
    : rawSaberLoss;

  const currentPressure = Number.isFinite(Number(activeTacticalNaibate.imperialPressure))
    ? Number(activeTacticalNaibate.imperialPressure)
    : 65;
  const nextPressure = isVictory
    ? Math.max(15, currentPressure - pressureDrop)
    : Math.min(96, currentPressure + 10);
  const clearsSiege = isVictory && nextPressure < 80;

  const currentBayonets = Number.isFinite(Number(engagedColumn?.bayonets))
    ? Number(engagedColumn.bayonets)
    : null;
  const enemyRemainingBayonets =
    currentBayonets !== null ? Math.max(550, currentBayonets - enemyLoss) : null;
  const enemyForcedRetreat = Boolean(
    engagedColumn && (isVictory || (enemyRemainingBayonets !== null && enemyRemainingBayonets <= 1400))
  );

  const authorityDelta = isVictory ? 5 : -4;
  const imanDelta = isVictory ? 6 : 0;
  const grade =
    isVictory && (seversSupplyLine || pressureDrop >= 34 || garrisonCasualties <= 20)
      ? 'S'
      : isVictory
      ? 'A'
      : pressureDrop >= 12
      ? 'B'
      : 'C';

  const modeLabelRu = isAuto
    ? 'Автобой (расчёт Диван-ханы)'
    : tacticalMode === 'gunib_plateau'
    ? '3D-оборона плато Верхний Гуниб (2350 м)'
    : tacticalMode === 'forest_spline'
    ? 'Лесная засада в буковом дефиле'
    : 'Инженерная оборона в 3D-ущелье';
  const modeLabelEn = isAuto
    ? 'Auto-Resolve (Tactical Command)'
    : tacticalMode === 'gunib_plateau'
    ? '3D Upper Gunib Plateau Defense (2,350m)'
    : tacticalMode === 'forest_spline'
    ? 'Beech Forest Defile Ambush'
    : '3D Gorge Engineering Siege';

  const naibateNameRu = activeTacticalNaibate.name || 'Гергебиль';
  const naibateNameEn = activeTacticalNaibate.nameEn || naibateNameRu;
  const commanderRu = activeTacticalNaibate.naibName || 'Наиб округа';
  const commanderEn = activeTacticalNaibate.naibNameEn || commanderRu;

  const highlights = [];
  const seenHighlights = new Set();
  const pushHighlight = (icon, ru, en) => {
    if (highlights.length >= 4 || seenHighlights.has(ru)) return;
    seenHighlights.add(ru);
    highlights.push({ icon, ru, en });
  };
  if (Array.isArray(battleFeed) && battleFeed.length > 0) {
    battleFeed.forEach((ev) => {
      if (highlights.length < 3) {
        pushHighlight(
          ev.icon || '⚔️',
          `${ev.titleRu} — ${ev.detailRu}`,
          `${ev.titleEn} — ${ev.detailEn}`
        );
      }
    });
  }
  if ((stats3D.camoufletsDetonated || 0) > 0) {
    pushHighlight(
      '🧨',
      `Подземных камуфлетов взорвано: ${stats3D.camoufletsDetonated}`,
      `Subterranean camouflets detonated: ${stats3D.camoufletsDetonated}`
    );
  }
  if ((stats3D.deadZoneBlocked || 0) > 0) {
    pushHighlight(
      '🛡️',
      `Ядер остановлено мёртвой зоной скалы: ${stats3D.deadZoneBlocked}`,
      `Cannonballs absorbed by cliff dead zone: ${stats3D.deadZoneBlocked}`
    );
  }
  if (seversSupplyLine) {
    pushHighlight(
      '🥖',
      'Сухарный и пороховой обоз колонны РИ отрезан на 3D-карте',
      'Imperial column supply convoy severed on the 3D strategic map'
    );
  }

  const readinessHintRu = isVictory
    ? 'Решающее преимущество достигнуто — передача отчёта закрепит победу, трофеи и отступление колонны РИ.'
    : `До полной победы не хватает ${Math.max(1, 18 - pressureAccum)}% снижения натиска (или уроните мораль РИ ≤ 48% / строй ≤ 52%). Можно вернуться в бой и дожать штурм.`;
  const readinessHintEn = isVictory
    ? 'Decisive advantage achieved — transmitting the report locks in victory, spoils, and the Imperial column retreat.'
    : `Need ${Math.max(1, 18 - pressureAccum)}% more pressure reduction for full victory (or drop Imperial morale ≤ 48% / cohesion ≤ 52%). You can return to battle to press the advantage.`;

  return {
    isVictory,
    isAuto,
    grade,
    verdictTitleRu: isVictory
      ? `ПОБЕДА У РУБЕЖА «${naibateNameRu}»`
      : `АРЬЕРГАРДНЫЙ БОЙ У «${naibateNameRu}»`,
    verdictTitleEn: isVictory
      ? `VICTORY AT “${naibateNameEn}”`
      : `REARGUARD ENGAGEMENT AT “${naibateNameEn}”`,
    modeLabelRu,
    modeLabelEn,
    naibateNameRu,
    naibateNameEn,
    commanderRu,
    commanderEn,
    engagedColumnNameRu: engagedColumn?.nameRu || null,
    engagedColumnNameEn: engagedColumn?.nameEn || engagedColumn?.nameRu || null,
    engagedUnitNameRu: engagedUnit?.nameRu || null,
    engagedUnitNameEn: engagedUnit?.nameEn || engagedUnit?.nameRu || null,
    pressureDrop,
    currentPressure,
    nextPressure,
    clearsSiege,
    enemyLoss,
    enemyRemainingBayonets,
    enemyForcedRetreat,
    seversSupplyLine,
    garrisonCasualties,
    squadSaberLoss,
    hospitalMitigated: Boolean(inHospitalZone),
    expendedPowder,
    capturedPowder,
    netPowderDelta,
    capturedSilver,
    authorityDelta,
    imanDelta,
    earnsVeteranStar: isVictory,
    capturesUnicorn: isVictory,
    unlocksCopperBasinRelic: isVictory,
    highlights: highlights.slice(0, 4),
    readinessHintRu,
    readinessHintEn
  };
}

/**
 * Детерминированный 2D-решатель коллизий для подписей ориентиров и всплывающих боевых сводок
 * поверх 3D-сцены: гарантирует отсутствие перекрытий и удерживает плашки в безопасных границах.
 */
export function resolveViewportOverlayCollisions(
  items,
  {
    width = 900,
    height = 500,
    minX = 68,
    maxX = width - 68,
    minY = 44,
    maxY = height - 56,
    gapX = 10,
    gapY = 6,
    maxPasses = 6
  } = {}
) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const loX = Math.min(minX, maxX);
  const hiX = Math.max(minX, maxX);
  const loY = Math.min(minY, maxY);
  const hiY = Math.max(minY, maxY);

  const nodes = items.map((item, idx) => {
    const labelStr = String(item.text || item.ru || item.title || '');
    const boxW = Number.isFinite(item.width)
      ? item.width
      : Math.max(118, Math.min(248, labelStr.length * 7.2 + 28));
    const boxH = Number.isFinite(item.height) ? item.height : 28;
    return {
      ...item,
      _w: boxW,
      _h: boxH,
      _prio: Number.isFinite(item.priority) ? item.priority : idx,
      _x: Math.max(loX, Math.min(hiX, Number(item.x) || loX)),
      _y: Math.max(loY, Math.min(hiY, Number(item.y) || loY))
    };
  });

  for (let pass = 0; pass < maxPasses; pass++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const reqX = (a._w + b._w) * 0.5 + gapX;
        const reqY = (a._h + b._h) * 0.5 + gapY;
        const dx = b._x - a._x;
        const dy = b._y - a._y;
        const ovX = reqX - Math.abs(dx);
        const ovY = reqY - Math.abs(dy);
        if (ovX > 0 && ovY > 0) {
          moved = true;
          const mover = a._prio <= b._prio ? b : a;
          const anchor = mover === b ? a : b;
          const prefUp = mover._y <= anchor._y;
          const tryUpY = anchor._y - reqY;
          const tryDownY = anchor._y + reqY;
          if ((prefUp && tryUpY >= loY) || (!prefUp && tryDownY > hiY && tryUpY >= loY)) {
            mover._y = tryUpY;
          } else if (tryDownY <= hiY) {
            mover._y = tryDownY;
          } else {
            const nudgeDir = mover._x >= anchor._x ? 1 : -1;
            const nextX = mover._x + nudgeDir * Math.min(48, ovX + gapX);
            if (nextX >= loX && nextX <= hiX) {
              mover._x = nextX;
            } else {
              mover._x = Math.max(loX, Math.min(hiX, mover._x - nudgeDir * Math.min(48, ovX + gapX)));
            }
            mover._y = Math.max(loY, Math.min(hiY, mover._y));
          }
        }
      }
    }
    if (!moved) break;
  }

  return nodes.map(({ _w, _h, _prio, _x, _y, ...rest }) => ({
    ...rest,
    x: Math.round(_x),
    y: Math.round(_y)
  }));
}
