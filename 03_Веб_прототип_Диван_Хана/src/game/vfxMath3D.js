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
