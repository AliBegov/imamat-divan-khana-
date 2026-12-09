// Единый реактивный движок авто-профилей 3D-графики (Авто 60 FPS / Ультра / Средняя / Мобильная)
// Управляет DPR, картами теней, GTAO, Bloom, плотностью травы и частиц во всех 4 WebGL2-сценах
// («Стол Кавказа», «3D-Ущелье», «Буковый лес Ичкерии», «Плато Верхний Гуниб 1859») в реальном времени.

export const GRAPHICS_QUALITY_STORAGE_KEY = 'imamat_graphics_quality_v1';

export const GRAPHICS_QUALITY_PROFILES = {
  auto: {
    id: 'auto',
    labelRu: 'Авто (60 FPS)',
    labelEn: 'Auto (60 FPS)',
    shortRu: 'Авто',
    shortEn: 'Auto',
    descRu: 'Автоопределение GPU + динамическая подстройка GTAO/DPR для стабильных 60 FPS',
    descEn: 'Auto GPU detection + dynamic GTAO/DPR scaling to hold smooth 60 FPS'
  },
  ultra: {
    id: 'ultra',
    labelRu: 'Ультра 3D',
    labelEn: 'Ultra 3D',
    shortRu: 'Ультра',
    shortEn: 'Ultra',
    descRu: 'Макс. чёткость (DPR 2.0), тени 2048px, GTAO, Bloom и полная плотность леса/травы',
    descEn: 'Max crispness (DPR 2.0), 2048px shadows, GTAO, Bloom & full foliage density',
    maxDpr: 2.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    gtaoEnabled: true,
    bloomEnabled: true,
    grassMult: 1.0,
    particleMult: 1.0,
    terrainGridScale: 1.0,
    foliageTexSize: 1024,
    anisotropy: 8,
    bypassComposer: false
  },
  balanced: {
    id: 'balanced',
    labelRu: 'Средняя',
    labelEn: 'Balanced',
    shortRu: 'Средняя',
    shortEn: 'Balanced',
    descRu: 'Оптимально для ноутбуков: DPR 1.5, тени 1024px, текстуры 512², Bloom вкл., GTAO выкл.',
    descEn: 'Laptop sweet spot: DPR 1.5, 1024px shadows, 512² foliage, Bloom on, GTAO off',
    maxDpr: 1.5,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    gtaoEnabled: false,
    bloomEnabled: true,
    grassMult: 0.65,
    particleMult: 0.72,
    terrainGridScale: 0.85,
    foliageTexSize: 512,
    anisotropy: 4,
    bypassComposer: false
  },
  mobile: {
    id: 'mobile',
    labelRu: 'Мобильная (60 FPS)',
    labelEn: 'Mobile / Low (60 FPS)',
    shortRu: 'Мобильная',
    shortEn: 'Mobile',
    descRu: 'Экономный режим для телефонов и слабых GPU: DPR 1.2, тени 512px, прямой рендер без GTAO/Bloom',
    descEn: 'Lightweight mode for phones & integrated GPUs: DPR 1.2, 512px shadows, direct render without GTAO/Bloom',
    maxDpr: 1.2,
    shadowMapSize: 512,
    shadowsEnabled: true,
    gtaoEnabled: false,
    bloomEnabled: false,
    grassMult: 0.35,
    particleMult: 0.45,
    terrainGridScale: 0.72,
    foliageTexSize: 512,
    anisotropy: 2,
    bypassComposer: true
  }
};

export const GRAPHICS_QUALITY_ORDER = ['auto', 'ultra', 'balanced', 'mobile'];

/**
 * Классифицирует слабые / программные / встроенные GPU по строке WEBGL_debug_renderer_info.
 * Возвращает 'mobile' для программных/слабых, 'balanced' для встроенных ноутбучных, либо null для мощных GPU.
 */
export function classifyGpuRendererTier(rendererStr = '') {
  const s = String(rendererStr || '').trim();
  if (!s) return null;
  if (/SwiftShader|llvmpipe|Software|Microsoft Basic|Mali-4|Mali-T|Mali-G5|Adreno\s*\(TM\)\s*[345]|PowerVR|Intel.*HD Graphics [2345]/i.test(s)) {
    return 'mobile';
  }
  if (/Intel.*(UHD|Iris|HD Graphics 6)|Adreno\s*\(TM\)\s*6|Mali-G[67]/i.test(s)) {
    return 'balanced';
  }
  return null;
}

/**
 * Автоматически выбирает базовый аппаратный тир (ultra / balanced / mobile) по характеристикам устройства.
 */
export function detectRecommendedGraphicsTier(env = null) {
  const win = env?.window ?? (typeof window !== 'undefined' ? window : null);
  const nav = env?.navigator ?? (typeof navigator !== 'undefined' ? navigator : null);

  if (!win && !nav) return 'ultra';

  const ua = String(nav?.userAgent || '');
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const coarsePointer = Boolean(win?.matchMedia && win.matchMedia('(pointer: coarse)').matches);
  const shortSide = Math.min(Number(win?.innerWidth || 1280), Number(win?.innerHeight || 800));
  const cores = Number(nav?.hardwareConcurrency || 8);
  const memGb = Number(nav?.deviceMemory || 8);

  if (isMobileUA || (coarsePointer && shortSide <= 600) || cores <= 2 || memGb <= 2) {
    return 'mobile';
  }
  if (coarsePointer || cores <= 4 || memGb <= 4 || shortSide <= 760) {
    return 'balanced';
  }
  return 'ultra';
}

/**
 * Возвращает эффективные числовые параметры 3D-рендеринга для выбранного профиля (включая раскрытие 'auto').
 */
export function resolveEffectiveGraphicsSettings(requestedProfile = 'auto', env = null) {
  const safeId = GRAPHICS_QUALITY_PROFILES[requestedProfile] ? requestedProfile : 'auto';
  const resolvedTier = safeId === 'auto' ? detectRecommendedGraphicsTier(env) : safeId;
  const spec = GRAPHICS_QUALITY_PROFILES[resolvedTier] || GRAPHICS_QUALITY_PROFILES.balanced;

  return {
    requestedProfile: safeId,
    effectiveTier: resolvedTier,
    isAuto: safeId === 'auto',
    labelRu: GRAPHICS_QUALITY_PROFILES[safeId].labelRu,
    labelEn: GRAPHICS_QUALITY_PROFILES[safeId].labelEn,
    effectiveLabelRu: spec.labelRu,
    effectiveLabelEn: spec.labelEn,
    maxDpr: spec.maxDpr,
    shadowMapSize: spec.shadowMapSize,
    shadowsEnabled: spec.shadowsEnabled,
    gtaoEnabled: spec.gtaoEnabled,
    bloomEnabled: spec.bloomEnabled,
    grassMult: spec.grassMult,
    particleMult: spec.particleMult,
    terrainGridScale: spec.terrainGridScale,
    foliageTexSize: spec.foliageTexSize,
    anisotropy: spec.anisotropy,
    bypassComposer: Boolean(spec.bypassComposer)
  };
}

let currentProfileId = 'auto';
let initializedFromStorage = false;
const qualityListeners = new Set();
let liveFpsSnapshot = { fps: 60, arena: 'table', updatedAt: 0 };
const fpsListeners = new Set();

export function loadGraphicsQualityProfile(storage = null) {
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return 'auto';
  try {
    const val = store.getItem(GRAPHICS_QUALITY_STORAGE_KEY);
    if (val && GRAPHICS_QUALITY_PROFILES[val]) return val;
  } catch {
    // Приватный режим браузера
  }
  return 'auto';
}

export function getGraphicsQualityProfile(storage = null) {
  if (!initializedFromStorage && !storage) {
    currentProfileId = loadGraphicsQualityProfile();
    initializedFromStorage = true;
  }
  return storage ? loadGraphicsQualityProfile(storage) : currentProfileId;
}

export function setGraphicsQualityProfile(nextProfileId, storage = null) {
  const safeId = GRAPHICS_QUALITY_PROFILES[nextProfileId] ? nextProfileId : 'auto';
  currentProfileId = safeId;
  initializedFromStorage = true;

  const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (store) {
    try {
      store.setItem(GRAPHICS_QUALITY_STORAGE_KEY, safeId);
    } catch {
      // Игнорируем ошибку записи в приватном режиме
    }
  }

  const effective = resolveEffectiveGraphicsSettings(safeId);
  qualityListeners.forEach((fn) => {
    try {
      fn(effective);
    } catch {
      // Не допускаем падения шины событий из-за одного подписчика
    }
  });
  return effective;
}

export function subscribeGraphicsQuality(listener) {
  if (typeof listener !== 'function') return () => {};
  qualityListeners.add(listener);
  return () => qualityListeners.delete(listener);
}

export function reportLive3DFps(fps, arena = 'table') {
  const clamped = Math.max(1, Math.min(240, Math.round(Number(fps) || 60)));
  if (liveFpsSnapshot.fps === clamped && liveFpsSnapshot.arena === arena) return liveFpsSnapshot;
  liveFpsSnapshot = { fps: clamped, arena, updatedAt: Date.now() };
  fpsListeners.forEach((fn) => {
    try {
      fn(liveFpsSnapshot);
    } catch {
      // Безопасное уведомление слушателей телеметрии FPS
    }
  });
  return liveFpsSnapshot;
}

export function getLive3DFpsSnapshot() {
  return liveFpsSnapshot;
}

export function subscribeLive3DFps(listener) {
  if (typeof listener !== 'function') return () => {};
  fpsListeners.add(listener);
  return () => fpsListeners.delete(listener);
}

export function resetGraphicsQualityStateForTests() {
  currentProfileId = 'auto';
  initializedFromStorage = false;
  qualityListeners.clear();
  fpsListeners.clear();
  liveFpsSnapshot = { fps: 60, arena: 'table', updatedAt: 0 };
}
