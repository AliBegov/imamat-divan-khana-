// ============================================================================
// АДАПТИВНЫЙ 3-СЛОЙНЫЙ АУДИО-ДВИЖОК И ТАКТИЛЬНЫЙ ОТКЛИК (Спринт 8 — Фаза 4 / Gate 4)
// Совет (Council) -> Марш (March) -> Бой (Battle) + 4-шинный микшер + persistence.
// Чистый ES-модуль без WebAudio/DOM зависимостей: полностью тестируется в Node.
// ============================================================================

export const AUDIO_MIXER_STORAGE_KEY = 'imamat_audio_mixer_v4';

export const DEFAULT_AUDIO_MIXER_CONFIG = {
  masterVolume: 0.85,
  musicVolume: 0.7,
  sfxVolume: 0.9,
  ambientVolume: 0.75,
  musicEnabled: true,
  hapticsEnabled: true,
  musicLayerOverride: 'auto', // 'auto' | 'council' | 'march' | 'battle'
  windLayerEnabled: false,
  copperBasinSonarEnabled: false,
  hearthWatermillEnabled: false
};

export const ADAPTIVE_MUSIC_LAYERS = [
  {
    id: 'council',
    nameRu: 'Совет Диван-ханы',
    nameEn: 'Divan-Khana Council',
    shortRu: 'Совет',
    shortEn: 'Council',
    icon: '🕯️',
    bpm: 64,
    scaleRu: 'Кинематографическая виолончель • Нейтральный эмбиент',
    scaleEn: 'Cinematic Cello • Atmospheric Ambience',
    descRu: 'Спокойный, глубокий оркестровый эмбиент с тёплой виолончелью без навязчивых мелодий — комфортный фон для долгих стратегических партий.',
    descEn: 'Calm, deep orchestral ambience with warm sustained cello and spacious atmosphere—tailored for long strategy sessions.'
  },
  {
    id: 'march',
    nameRu: 'Горный марш и разведка',
    nameEn: 'Highland March & Recon',
    shortRu: 'Марш',
    shortEn: 'March',
    icon: '🧭',
    bpm: 92,
    scaleRu: 'Низкие струнные и валторны • Рассвет в горах',
    scaleEn: 'Low Strings & Horns • Mountain Dawn',
    descRu: 'Сдержанное оркестровое напряжение с тёплыми валторнами и струнными при выдвижении сотен, гонцов и приближении колонн РИ.',
    descEn: 'Restrained orchestral tension with warm horns and low strings when squadrons, couriers, or Imperial columns advance.'
  },
  {
    id: 'battle',
    nameRu: 'Штурм и осада ущелья',
    nameEn: 'Gorge Assault & Siege',
    shortRu: 'Бой',
    shortEn: 'Battle',
    icon: '⚔️',
    bpm: 118,
    scaleRu: 'Драматический оркестр • Струнные и ударные',
    scaleEn: 'Dramatic Orchestra • Driving Strings & Percussion',
    descRu: 'Эпическое оркестровое сопровождение с авто-приглушением под залпами артиллерии во время осад, лесных засад и острых кризисов.',
    descEn: 'Epic orchestral siege score with automatic ducking under cannon fire during assaults, forest ambushes, and active sieges.'
  }
];

export const FOLEY_SOUNDBOARD_CATALOG = [
  { id: 'seal', category: 'council', labelRu: '🖋️ Печать Имама Шамиля', labelEn: '🖋️ Imam Shamil’s Wax Seal' },
  { id: 'silver_chime', category: 'council', labelRu: '🎖️ Звон кубачинского серебра', labelEn: '🎖️ Kubachi Silver Medal Chime' },
  { id: 'paper', category: 'council', labelRu: '📜 Шелест сургучной грамоты', labelEn: '📜 Parchment Decree Rustle' },
  { id: 'ui_tick', category: 'council', labelRu: '🪵 Щелчок орехового стола', labelEn: '🪵 Walnut Table Tactile Tick' },
  { id: 'gallop', category: 'march', labelRu: '🐎 Копыта горской конницы', labelEn: '🐎 Highland Cavalry Hooves' },
  { id: 'horn', category: 'march', labelRu: '📯 Рог сбора сотен', labelEn: '📯 Cavalry Rally Horn' },
  { id: 'felling_axes', category: 'march', labelRu: '🪓 Топоры буковой засеки', labelEn: '🪓 Beech Abatis Axes' },
  { id: 'eagle_cry', category: 'march', labelRu: '🦅 Клёкот беркута в скалах', labelEn: '🦅 Golden Eagle Cry' },
  { id: 'cannon', category: 'battle', labelRu: '💣 Единорог с горным эхом', labelEn: '💣 Unicorn Salvo & Mountain Echo' },
  { id: 'cannon_echo', category: 'battle', labelRu: '🏔️ 3D-залп теснины (HRTF)', labelEn: '🏔️ 3D Gorge Salvo (HRTF)' },
  { id: 'rifle', category: 'battle', labelRu: '🎯 Кремнёвка мюрида', labelEn: '🎯 Murid Flintlock Rifle' },
  { id: 'rifle_ricochet', category: 'battle', labelRu: '💥 Штуцер и рикошет о скалу', labelEn: '💥 Rifle & Rock Ricochet' },
  { id: 'blade', category: 'battle', labelRu: '⚔️ Клинок шашки и кинжала', labelEn: '⚔️ Shashka & Kindjal Steel' },
  { id: 'basin_ping', category: 'ambient', labelRu: '🥣 Медный таз Чоха (пеленг)', labelEn: '🥣 Chokh Copper Basin Ping' },
  { id: 'watermill_stamp', category: 'ambient', labelRu: '⚙️ Пороховая толчея Ведено', labelEn: '⚙️ Vedeno Powder Watermill' },
  { id: 'wind_gust', category: 'ambient', labelRu: '🌬️ Порыв ветра Ахк-Таш', labelEn: '🌬️ Ahk-Tash Gorge Wind' }
];

export function clampVolume(v, min = 0, max = 1.5, fallback = 0.85) {
  const num = Number(v);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num * 100) / 100));
}

export function normalizeAudioMixerConfig(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const override = ['auto', 'council', 'march', 'battle'].includes(src.musicLayerOverride)
    ? src.musicLayerOverride
    : DEFAULT_AUDIO_MIXER_CONFIG.musicLayerOverride;
  return {
    masterVolume: clampVolume(src.masterVolume, 0, 1.5, DEFAULT_AUDIO_MIXER_CONFIG.masterVolume),
    musicVolume: clampVolume(src.musicVolume, 0, 1.2, DEFAULT_AUDIO_MIXER_CONFIG.musicVolume),
    sfxVolume: clampVolume(src.sfxVolume, 0, 1.3, DEFAULT_AUDIO_MIXER_CONFIG.sfxVolume),
    ambientVolume: clampVolume(src.ambientVolume, 0, 1.2, DEFAULT_AUDIO_MIXER_CONFIG.ambientVolume),
    musicEnabled:
      typeof src.musicEnabled === 'boolean' ? src.musicEnabled : DEFAULT_AUDIO_MIXER_CONFIG.musicEnabled,
    hapticsEnabled:
      typeof src.hapticsEnabled === 'boolean'
        ? src.hapticsEnabled
        : DEFAULT_AUDIO_MIXER_CONFIG.hapticsEnabled,
    musicLayerOverride: override,
    windLayerEnabled: Boolean(src.windLayerEnabled),
    copperBasinSonarEnabled: Boolean(src.copperBasinSonarEnabled),
    hearthWatermillEnabled: Boolean(src.hearthWatermillEnabled)
  };
}

export function loadAudioMixerConfig(storage = null) {
  const store =
    storage || (typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null);
  if (!store) return { ...DEFAULT_AUDIO_MIXER_CONFIG };
  try {
    const raw = store.getItem(AUDIO_MIXER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_MIXER_CONFIG };
    return normalizeAudioMixerConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_AUDIO_MIXER_CONFIG };
  }
}

export function saveAudioMixerConfig(config, storage = null) {
  const normalized = normalizeAudioMixerConfig(config);
  const store =
    storage || (typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null);
  if (!store) return normalized;
  try {
    store.setItem(AUDIO_MIXER_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Безопасный fallback при недоступном localStorage
  }
  return normalized;
}

/**
 * Вычисляет итоговые коэффициенты усиления 3 шин (music / sfx / ambient) с учётом мастер-громкости и mute.
 */
export function computeBusGains(config = DEFAULT_AUDIO_MIXER_CONFIG, soundEnabled = true) {
  const cfg = normalizeAudioMixerConfig(config);
  if (!soundEnabled || cfg.masterVolume <= 0) {
    return { master: 0, music: 0, sfx: 0, ambient: 0 };
  }
  return {
    master: cfg.masterVolume,
    music: cfg.musicEnabled ? Number((cfg.masterVolume * cfg.musicVolume).toFixed(3)) : 0,
    sfx: Number((cfg.masterVolume * cfg.sfxVolume).toFixed(3)),
    ambient: Number((cfg.masterVolume * cfg.ambientVolume).toFixed(3))
  };
}

/**
 * Определяет активный слой адаптивной музыки (Совет -> Марш -> Бой) и плавные веса всех 3 стемов.
 */
export function resolveAdaptiveMusicState({
  activeTab = 'map',
  hasTacticalEncounter = false,
  siegesCount = 0,
  activeEnvoysCount = 0,
  movingUnitsCount = 0,
  imminentStrikeTurns = 3,
  recentBattlePulse = false,
  overrideLayer = 'auto'
} = {}) {
  let layer = 'council';

  if (overrideLayer === 'council' || overrideLayer === 'march' || overrideLayer === 'battle') {
    layer = overrideLayer;
  } else if (
    hasTacticalEncounter ||
    activeTab === 'siege' ||
    activeTab === '3d_tactical' ||
    recentBattlePulse ||
    (activeTab === 'map' && siegesCount >= 2)
  ) {
    layer = 'battle';
  } else if (
    activeTab === 'map' &&
    (activeEnvoysCount > 0 || movingUnitsCount > 0 || imminentStrikeTurns <= 1 || siegesCount === 1)
  ) {
    layer = 'march';
  } else {
    layer = 'council';
  }

  // Плавное наложение стемов: Совет (бурдон) всегда держит гармоническую опору, Марш и Бой надстраиваются сверху
  const stemWeights =
    layer === 'battle'
      ? { council: 0.45, march: 0.85, battle: 1.0 }
      : layer === 'march'
        ? { council: 0.72, march: 1.0, battle: 0.0 }
        : { council: 1.0, march: 0.0, battle: 0.0 };

  const meta = ADAPTIVE_MUSIC_LAYERS.find((l) => l.id === layer) || ADAPTIVE_MUSIC_LAYERS[0];

  return {
    layer,
    bpm: meta.bpm,
    stemWeights,
    meta,
    isOverridden: overrideLayer !== 'auto'
  };
}

/**
 * Подбирает тип тактильного микро-отклика карты и звук для игрового события (< 50 мс реакция).
 */
export function resolveTactileCueForAction(actionType = 'map_click') {
  switch (actionType) {
    case 'cannon_salvo':
    case 'explosion':
      return {
        soundId: 'cannon',
        shakeClass: 'hud-map-shake-heavy',
        flashClass: 'hud-ember-flash',
        rippleColor: '#f97316',
        durationMs: 280
      };
    case 'order_award':
      return {
        soundId: 'silver_chime',
        shakeClass: '',
        flashClass: 'hud-silver-flash',
        rippleColor: '#fbbf24',
        durationMs: 420
      };
    case 'felt_shame':
      return {
        soundId: 'felt_thud',
        shakeClass: 'hud-map-shake-light',
        flashClass: '',
        rippleColor: '#f43f5e',
        durationMs: 260
      };
    case 'seal_decree':
    case 'envoy_dispatch':
      return {
        soundId: 'seal',
        shakeClass: 'hud-map-shake-light',
        flashClass: 'hud-seal-stamp',
        rippleColor: '#f59e0b',
        durationMs: 220
      };
    case 'cavalry_march':
      return {
        soundId: 'gallop',
        shakeClass: '',
        flashClass: '',
        rippleColor: '#34d399',
        durationMs: 260
      };
    case 'rifle_volley':
      return {
        soundId: 'rifle',
        shakeClass: 'hud-map-shake-light',
        flashClass: '',
        rippleColor: '#fb923c',
        durationMs: 180
      };
    default:
      return {
        soundId: 'ui_tick',
        shakeClass: '',
        flashClass: '',
        rippleColor: '#fcd34d',
        durationMs: 180
      };
  }
}

const HIGH_PRIORITY_SPATIAL_CUES = new Set([
  'cannon_3d',
  'mortar_3d',
  'explosion_3d',
  'camouflet_3d',
  'canister_3d',
  'avalanche_3d',
  'blade_clash_3d',
  'dagger_charge_3d',
  'salvo_launch_3d'
]);

/**
 * Рассчитывает акустические параметры 3D-источника звука:
 * воздушное поглощение высоких частот, прямой сигнал, диффузную реверберацию и эхо скал ущелья.
 */
export function computeSpatialAcousticParams({
  distance = 10,
  environment = 'gorge',
  type = 'cannon_3d'
} = {}) {
  const safeDist = Number.isFinite(distance) ? Math.max(0, distance) : 10;
  const env = environment === 'forest' || environment === 'gunib' || environment === 'strategic' ? environment : 'gorge';

  // Нормированная дистанция (6м — близко у позиции, 45м+ — дальние вершины/фланги)
  const distNorm = Math.max(0, Math.min(1, (safeDist - 6) / 39));
  const baseNearHz = type === 'blade_clash_3d' || type === 'ricochet_3d' || type === 'canister_3d' ? 12800 : 11600;
  const baseFarHz = type === 'avalanche_3d' || type === 'camouflet_3d' ? 1380 : 1950;
  const envHzMult = env === 'forest' ? 0.78 : env === 'gunib' ? 1.08 : env === 'strategic' ? 0.92 : 1.0;
  const rawHz = (baseNearHz - (baseNearHz - baseFarHz) * Math.pow(distNorm, 0.78)) * envHzMult;
  const airLowpassHz = Math.round(Math.max(1150, Math.min(14200, rawHz)));

  // Посыл на скальное стерео-эхо (ярче в теснине и на утёсах Гуниба, мягче в кронах букового леса)
  const baseEchoByEnv = env === 'gorge' ? 0.72 : env === 'gunib' ? 0.68 : env === 'strategic' ? 0.42 : 0.14;
  const cueEchoWeight =
    type === 'cannon_3d' || type === 'mortar_3d' || type === 'canister_3d' || type === 'avalanche_3d'
      ? 1.08
      : type === 'explosion_3d' || type === 'camouflet_3d' || type === 'dagger_charge_3d' || type === 'blade_clash_3d'
        ? 0.95
        : type === 'rifle_murid_3d' || type === 'rifle_imperial_3d' || type === 'eagle_cry_3d'
          ? 0.85
          : 0.55;
  const echoSendScale = Number(
    Math.max(0.05, Math.min(0.95, baseEchoByEnv * cueEchoWeight * (0.88 + distNorm * 0.24))).toFixed(3)
  );

  const dryGainScale = Number(Math.max(0.58, Math.min(1.08, 1.04 - distNorm * 0.34)).toFixed(3));
  const wetSendScale = Number(Math.max(0.45, Math.min(1.25, 0.85 + distNorm * 0.32)).toFixed(3));
  const isHighPriority = HIGH_PRIORITY_SPATIAL_CUES.has(type);

  return {
    airLowpassHz,
    dryGainScale,
    wetSendScale,
    echoSendScale,
    isHighPriority
  };
}

/**
 * Органическая двухволновая модуляция порывов горного ветра и позёмки (без синтетического цикла).
 */
export function computeMountainWindGustFactor(
  elapsedSec = 0,
  { mode = 'gorge', weatherMode = 'clear', seasonPhase = 'summer' } = {}
) {
  const t = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const swell = Math.sin(t * 0.11 * Math.PI * 2);
  const gust = Math.sin(t * 0.29 * Math.PI * 2 + 1.15);
  const cross = Math.cos(t * 0.047 * Math.PI * 2 + 0.4);
  const wave = 0.52 * swell + 0.33 * gust + 0.15 * cross; // в [-1, 1]

  let baseAmp = mode === 'gunib' ? 0.34 : mode === 'gorge' ? 0.26 : mode === 'forest' ? 0.18 : 0.22;
  if (weatherMode === 'snow' || seasonPhase === 'winter') baseAmp += 0.08;
  else if (weatherMode === 'rain' || weatherMode === 'mist') baseAmp += 0.04;

  const gainMult = Number(Math.max(0.68, Math.min(1.52, 1.0 + wave * baseAmp)).toFixed(3));
  const filterMult = Number(Math.max(0.78, Math.min(1.38, 1.0 + wave * (baseAmp * 0.72))).toFixed(3));
  const blizzardMult = Number(Math.max(0.75, Math.min(1.45, 1.0 + wave * (baseAmp * 0.85))).toFixed(3));

  return {
    gainMult,
    filterMult,
    blizzardMult
  };
}

/**
 * Модулирует баланс оркестровых стемов и раскрытие тембра в зависимости от накала боя.
 */
export function computeCombatMusicSurgeWeights(
  baseWeights = { council: 1, march: 0, battle: 0 },
  combatIntensity = 0
) {
  const b = baseWeights || { council: 1, march: 0, battle: 0 };
  const ci = Number.isFinite(combatIntensity) ? Math.max(0, Math.min(1, combatIntensity)) : 0;

  const councilBase = Number.isFinite(b.council) ? b.council : 0;
  const marchBase = Number.isFinite(b.march) ? b.march : 0;
  const battleBase = Number.isFinite(b.battle) ? b.battle : 0;

  const battle = Number(Math.min(1.18, Math.max(0, battleBase + ci * 0.45)).toFixed(3));
  const march = Number(Math.min(1.0, Math.max(0, marchBase + ci * 0.22)).toFixed(3));
  const council = Number(Math.max(councilBase > 0 ? 0.28 : 0, councilBase * (1 - ci * 0.35)).toFixed(3));
  const warmthCutoffHz = Math.round(10800 + ci * 3800);

  return {
    stemWeights: {
      council,
      march,
      battle
    },
    warmthCutoffHz
  };
}
