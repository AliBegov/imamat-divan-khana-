// ============================================================================
// МОБИЛЬНОЕ 3D-УПРАВЛЕНИЕ (iOS / Android / iPadOS) И АВТО-ГУБЕРНАТОР 60 FPS
// Единый модуль мультитач-жестов (1 палец — орбита/тап/долгое нажатие,
// 2 пальца — одновременный pinch-to-zoom и панорама) + адаптивный профиль GPU.
// ============================================================================
import {
  classifyGpuRendererTier,
  getGraphicsQualityProfile,
  reportLive3DFps,
  resolveEffectiveGraphicsSettings,
  subscribeGraphicsQuality
} from '../../game/graphicsQualityEngine.js';

/**
 * Сторож видимости WebGL2-сцены: приостанавливает рендер при скрытой вкладке браузера
 * или полном уходе холста за пределы экрана (0% нагрузки на GPU и батарею в фоне!).
 */
export function createViewportVisibilityGuard(domElement) {
  let docVisible = typeof document !== 'undefined' ? !document.hidden : true;
  let inViewport = true;

  const onVisibilityChange = () => {
    docVisible = typeof document !== 'undefined' ? !document.hidden : true;
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  let io = null;
  if (typeof IntersectionObserver !== 'undefined' && domElement) {
    io = new IntersectionObserver(
      (entries) => {
        if (entries && entries.length > 0) {
          inViewport = entries[0].isIntersecting || entries[0].intersectionRatio > 0;
        }
      },
      { threshold: 0.01 }
    );
    io.observe(domElement);
  }

  return {
    isActive: () => docVisible && inViewport,
    dispose: () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      if (io) io.disconnect();
    }
  };
}

export function detectMobileDeviceProfile() {
  const effective = resolveEffectiveGraphicsSettings(getGraphicsQualityProfile());
  if (typeof window === 'undefined') {
    return {
      isTouch: false,
      isPhone: false,
      isMobileGPU: false,
      isMobile: false,
      maxDpr: effective.maxDpr,
      enableGtaoByDefault: effective.gtaoEnabled,
      enableBloomByDefault: effective.bloomEnabled,
      shadowMapSize: effective.shadowMapSize,
      precipScale: effective.particleMult,
      grassMult: effective.grassMult,
      terrainGridScale: effective.terrainGridScale,
      foliageTexSize: effective.foliageTexSize,
      anisotropy: effective.anisotropy,
      bypassComposer: effective.bypassComposer,
      effectiveTier: effective.effectiveTier
    };
  }

  const coarsePointer = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const hasTouch =
    coarsePointer ||
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints) > 0);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const shortSide = Math.min(window.innerWidth || 1280, window.innerHeight || 800);
  const isPhone = (hasTouch || mobileUA) && shortSide <= 540;
  const isMobileGPU = Boolean(mobileUA || coarsePointer || isPhone);

  return {
    isTouch: Boolean(hasTouch || mobileUA),
    isPhone,
    isMobileGPU,
    isMobile: isMobileGPU || effective.effectiveTier === 'mobile',
    maxDpr: effective.maxDpr,
    enableGtaoByDefault: effective.gtaoEnabled,
    enableBloomByDefault: effective.bloomEnabled,
    shadowMapSize: effective.shadowMapSize,
    precipScale: effective.particleMult,
    grassMult: effective.grassMult,
    terrainGridScale: effective.terrainGridScale,
    foliageTexSize: effective.foliageTexSize,
    anisotropy: effective.anisotropy,
    bypassComposer: effective.bypassComposer,
    effectiveTier: effective.effectiveTier
  };
}

export function createFpsGovernor({
  renderer,
  composer = null,
  gtaoPass = null,
  bloomPass = null,
  postFx = null,
  profile = null,
  arenaName = '3d_scene'
}) {
  const dev = profile || detectMobileDeviceProfile();
  let mode = getGraphicsQualityProfile(); // 'auto' | 'ultra' | 'balanced' | 'mobile'
  let curMaxDpr = dev.maxDpr;
  let curBypassComposer = Boolean(dev.bypassComposer);
  let warmupFrames = 36;
  let sampleCount = 0;
  let sampleTimeSum = 0;
  let currentFps = 60;

  const detectGlWeakTier = () => {
    try {
      const gl = renderer?.getContext?.();
      if (!gl) return null;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const rawRenderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      return classifyGpuRendererTier(rawRenderer);
    } catch {
      return null;
    }
  };

  const applyDpr = (targetMaxDpr) => {
    if (!renderer || typeof window === 'undefined') return;
    curMaxDpr = targetMaxDpr;
    const dpr = Math.min(window.devicePixelRatio || 1, curMaxDpr);
    if (Math.abs(renderer.getPixelRatio() - dpr) < 0.04) return;
    const dom = renderer.domElement;
    const w = Math.max(300, dom?.clientWidth || window.innerWidth || 800);
    const h = Math.max(220, dom?.clientHeight || window.innerHeight || 480);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    if (postFx) postFx.setSize(w, h);
  };

  const applyEffectiveSettings = (settings) => {
    mode = settings.requestedProfile;
    sampleCount = 0;
    sampleTimeSum = 0;
    let resolved = settings;
    // В режиме «Авто» проверяем реальный WebGL GPU-рендерер (SwiftShader/Intel HD/Mali -> мягкое снижение тира)
    if (mode === 'auto') {
      const weakTier = detectGlWeakTier();
      const rank = { mobile: 0, balanced: 1, ultra: 2 };
      if (weakTier && (rank[weakTier] ?? 2) < (rank[settings.effectiveTier] ?? 2)) {
        resolved = resolveEffectiveGraphicsSettings(weakTier);
      }
    }
    if (gtaoPass) gtaoPass.enabled = Boolean(resolved.gtaoEnabled);
    if (bloomPass) bloomPass.enabled = Boolean(resolved.bloomEnabled);
    curBypassComposer = Boolean(resolved.bypassComposer) || (!resolved.gtaoEnabled && !resolved.bloomEnabled);
    applyDpr(resolved.maxDpr);
    if (renderer?.domElement) {
      renderer.domElement.dataset.graphicsTier = resolved.effectiveTier;
      renderer.domElement.dataset.graphicsProfile = mode;
      renderer.domElement.dataset.bypassComposer = curBypassComposer ? '1' : '0';
    }
    return mode;
  };

  // Применяем сохранённый профиль сразу при инициализации WebGL2-сцены
  applyEffectiveSettings(resolveEffectiveGraphicsSettings(mode));

  const unsubscribe = subscribeGraphicsQuality((nextEffective) => {
    applyEffectiveSettings(nextEffective);
  });

  const setQualityMode = (nextMode) => {
    const mapped = nextMode === 'perf60' ? 'mobile' : nextMode;
    return applyEffectiveSettings(resolveEffectiveGraphicsSettings(mapped));
  };

  const tick = (dt) => {
    if (dt <= 0 || dt > 0.25) return currentFps;
    if (warmupFrames > 0) {
      warmupFrames--;
      return currentFps;
    }
    sampleCount++;
    sampleTimeSum += dt;
    if (sampleCount >= 60) {
      currentFps = Math.round(sampleCount / Math.max(0.001, sampleTimeSum));
      sampleCount = 0;
      sampleTimeSum = 0;
      reportLive3DFps(currentFps, arenaName);

      if (mode === 'auto' && currentFps < 38) {
        if (gtaoPass && gtaoPass.enabled) {
          gtaoPass.enabled = false;
        } else if (bloomPass && bloomPass.enabled && currentFps < 30) {
          bloomPass.enabled = false;
          curBypassComposer = true;
          if (renderer?.domElement) renderer.domElement.dataset.bypassComposer = '1';
        } else if (curMaxDpr > 1.05) {
          curBypassComposer = (!gtaoPass || !gtaoPass.enabled) && (!bloomPass || !bloomPass.enabled);
          applyDpr(Math.max(1.0, curMaxDpr - 0.25));
        }
      }
    }
    return currentFps;
  };

  return {
    tick,
    setQualityMode,
    getQualityMode: () => mode,
    getFps: () => currentFps,
    shouldBypassComposer: () =>
      !composer || curBypassComposer || ((!gtaoPass || !gtaoPass.enabled) && (!bloomPass || !bloomPass.enabled)),
    dispose: () => {
      unsubscribe?.();
    }
  };
}

export function attachUnified3DTouchControls(
  domElement,
  {
    onInteractionStart = null,
    onOrbit = null,
    onPan = null,
    onPinchZoom = null,
    onTap = null,
    onLongPress = null
  } = {}
) {
  if (!domElement) {
    return { dispose: () => {} };
  }

  domElement.style.touchAction = 'none';
  domElement.style.webkitUserSelect = 'none';
  domElement.style.userSelect = 'none';

  let active = false;
  let hadMultiTouch = false;
  let longPressFired = false;
  let longPressTimer = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let startTime = 0;
  let totalMove = 0;
  let lastPinchDist = 0;
  let lastMidX = 0;
  let lastMidY = 0;

  const clearLongPress = () => {
    if (longPressTimer !== null) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  };

  const measurePair = (t0, t1) => {
    const dx = t1.clientX - t0.clientX;
    const dy = t1.clientY - t0.clientY;
    return {
      dist: Math.hypot(dx, dy),
      midX: (t0.clientX + t1.clientX) * 0.5,
      midY: (t0.clientY + t1.clientY) * 0.5
    };
  };

  const onTouchStart = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    if (e.cancelable) e.preventDefault();
    if (onInteractionStart) onInteractionStart(e);

    if (e.touches.length === 1 && !active) {
      const t0 = e.touches[0];
      active = true;
      hadMultiTouch = false;
      longPressFired = false;
      startX = t0.clientX;
      startY = t0.clientY;
      lastX = t0.clientX;
      lastY = t0.clientY;
      startTime = performance.now();
      totalMove = 0;
      clearLongPress();
      if (onLongPress) {
        longPressTimer = setTimeout(() => {
          if (active && !hadMultiTouch && totalMove < 9) {
            longPressFired = true;
            onLongPress(startX, startY);
          }
        }, 460);
      }
    } else if (e.touches.length >= 2) {
      active = true;
      hadMultiTouch = true;
      clearLongPress();
      const pair = measurePair(e.touches[0], e.touches[1]);
      lastPinchDist = pair.dist;
      lastMidX = pair.midX;
      lastMidY = pair.midY;
    }
  };

  const onTouchMove = (e) => {
    if (!active || !e.touches || e.touches.length === 0) return;
    if (e.cancelable) e.preventDefault();

    if (e.touches.length === 1 && !hadMultiTouch) {
      const t0 = e.touches[0];
      const dx = t0.clientX - lastX;
      const dy = t0.clientY - lastY;
      lastX = t0.clientX;
      lastY = t0.clientY;
      totalMove += Math.hypot(dx, dy);
      if (totalMove >= 9) {
        clearLongPress();
      }
      if (onOrbit && (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01)) {
        onOrbit(dx, dy);
      }
    } else if (e.touches.length === 1 && hadMultiTouch) {
      // Плавное продолжение вращения после отпускания второго пальца без скачка камеры
      const t0 = e.touches[0];
      const dx = t0.clientX - lastX;
      const dy = t0.clientY - lastY;
      lastX = t0.clientX;
      lastY = t0.clientY;
      if (onOrbit && Math.hypot(dx, dy) < 64) {
        onOrbit(dx, dy);
      }
    } else if (e.touches.length >= 2) {
      hadMultiTouch = true;
      clearLongPress();
      const pair = measurePair(e.touches[0], e.touches[1]);
      const midDx = pair.midX - lastMidX;
      const midDy = pair.midY - lastMidY;
      const pinchDelta = pair.dist - lastPinchDist;
      const scaleRatio = lastPinchDist > 8 ? pair.dist / lastPinchDist : 1.0;

      lastMidX = pair.midX;
      lastMidY = pair.midY;
      lastPinchDist = pair.dist;

      if (onPan && (Math.abs(midDx) > 0.1 || Math.abs(midDy) > 0.1)) {
        onPan(midDx, midDy);
      }
      if (onPinchZoom && Math.abs(pinchDelta) > 0.15) {
        onPinchZoom(pinchDelta, scaleRatio);
      }
    }
  };

  const onTouchEnd = (e) => {
    clearLongPress();
    if (e.touches && e.touches.length === 1) {
      lastX = e.touches[0].clientX;
      lastY = e.touches[0].clientY;
      return;
    }
    if (!e.touches || e.touches.length === 0) {
      const elapsed = performance.now() - startTime;
      const changed = e.changedTouches && e.changedTouches[0];
      const tapX = changed ? changed.clientX : lastX;
      const tapY = changed ? changed.clientY : lastY;
      if (active && !hadMultiTouch && !longPressFired && totalMove < 9 && elapsed < 390) {
        if (onTap) onTap(tapX, tapY);
      }
      active = false;
      hadMultiTouch = false;
      longPressFired = false;
    }
  };

  const onTouchCancel = () => {
    clearLongPress();
    active = false;
    hadMultiTouch = false;
    longPressFired = false;
  };

  domElement.addEventListener('touchstart', onTouchStart, { passive: false });
  domElement.addEventListener('touchmove', onTouchMove, { passive: false });
  domElement.addEventListener('touchend', onTouchEnd);
  domElement.addEventListener('touchcancel', onTouchCancel);

  return {
    dispose: () => {
      clearLongPress();
      domElement.removeEventListener('touchstart', onTouchStart);
      domElement.removeEventListener('touchmove', onTouchMove);
      domElement.removeEventListener('touchend', onTouchEnd);
      domElement.removeEventListener('touchcancel', onTouchCancel);
    }
  };
}
