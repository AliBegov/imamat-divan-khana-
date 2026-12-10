// ============================================================================
// СТУДИЙНЫЙ ГИБРИДНЫЙ АУДИО-ДВИЖОК 5.1 (33 ЗАПИСИ CC0 + WEB AUDIO 3D HRTF)
// 24 боевых фоли + 6 бесшовных записей природы + 3 оркестровых кинематографических стема
// (без примитивного синтеза и навязчивых народных мотивов) + импульсная реверберация скал и леса
// ============================================================================
import {
  DEFAULT_AUDIO_MIXER_CONFIG,
  computeBusGains,
  computeCombatMusicSurgeWeights,
  computeMountainWindGustFactor,
  computeSpatialAcousticParams,
  normalizeAudioMixerConfig,
  resolveAdaptiveMusicState
} from './adaptiveAudioEngine.js';
import { computeSpatialWeatherAudioProfile } from './vfxMath3D.js';

// Ленивая подгрузка 1.75 МБ студийного аудиобанка (CC0) по первому жесту пользователя — не блокирует старт страницы!
let loadedSfxMod = null;
let loadedAmbienceMod = null;
let allStudioAudioBank = null;
let audioBankLoadPromise = null;

function ensureAudioBankLoaded() {
  if (allStudioAudioBank) {
    return Promise.resolve({
      bank: allStudioAudioBank,
      sfxMod: loadedSfxMod,
      ambienceMod: loadedAmbienceMod
    });
  }
  if (!audioBankLoadPromise) {
    audioBankLoadPromise = Promise.all([
      import('../data/embeddedSfxAssets.js'),
      import('../data/embeddedAmbienceAndScoreAssets.js')
    ])
      .then(([sfxMod, ambienceMod]) => {
        loadedSfxMod = sfxMod;
        loadedAmbienceMod = ambienceMod;
        allStudioAudioBank = {
          ...sfxMod.EMBEDDED_SFX_BANK,
          ...ambienceMod.EMBEDDED_AMBIENCE_LOOPS,
          ...ambienceMod.EMBEDDED_SCORE_LOOPS
        };
        if (lastAmbientState.enabled && sharedCtx && sharedCtx.state === 'running') {
          try {
            syncCaucasianAmbient(lastAmbientState);
          } catch {
            // Игнорируем
          }
        }
        return { bank: allStudioAudioBank, sfxMod, ambienceMod };
      })
      .catch(() => ({ bank: {}, sfxMod: null, ambienceMod: null }));
  }
  return audioBankLoadPromise;
}

function resolveNatureSceneMixLazy(params) {
  if (loadedAmbienceMod && typeof loadedAmbienceMod.resolveNatureSceneMix === 'function') {
    return loadedAmbienceMod.resolveNatureSceneMix(params);
  }
  ensureAudioBankLoaded();
  return {
    isOutdoor: true,
    windGain: 0.16,
    windLowpassHz: 4200,
    blizzardGain: 0.0,
    rainGain: 0.0,
    rainLowpassHz: 7200,
    riverGain: 0.15,
    streamGain: 0.1,
    hearthGain: 0.0
  };
}

let sharedCtx = null;
let sharedMasterOut = null;
let ambientRig = null;
let adaptiveMusicRig = null;
let spatialBattleActive = false;
let unlockBound = false;
let currentMixerConfig = { ...DEFAULT_AUDIO_MIXER_CONFIG };
let currentSoundEnabled = true;
let combatAudioIntensity = 0;
let lastCombatIntensityAt = 0;
let lastIntensityMusicSyncMs = 0;
let lastListenerPos = { x: 0, y: 6, z: 14 };

function getDecayedCombatIntensity(nowMs = Date.now()) {
  if (combatAudioIntensity <= 0.001) return 0;
  const elapsedSec = Math.max(0, (nowMs - lastCombatIntensityAt) / 1000);
  // Полураспад накала боя ~10 секунд
  const decayed = combatAudioIntensity * Math.exp(-elapsedSec / 14.5);
  return decayed < 0.01 ? 0 : decayed;
}

export const notifyCombatAudioIntensity = (boost = 0.25) => {
  const safeBoost = Number.isFinite(boost) ? Math.max(0, Math.min(1, boost)) : 0.2;
  const nowMs = Date.now();
  const base = getDecayedCombatIntensity(nowMs);
  combatAudioIntensity = Math.min(1, base + safeBoost);
  lastCombatIntensityAt = nowMs;
  if (typeof window !== 'undefined' && sharedCtx && sharedCtx.state === 'running' && lastMusicState.enabled) {
    try {
      applyAdaptiveMusicGains();
    } catch {
      // Безопасное игнорирование
    }
  }
  return combatAudioIntensity;
};

export const getAudioEngineDiagnostics = () => ({
  contextState: sharedCtx ? sharedCtx.state : 'uninitialized',
  combatIntensity: Number(getDecayedCombatIntensity().toFixed(3)),
  hasCanyonEcho: Boolean(spatialRig && spatialRig.canyonEchoInput),
  activeSpatialVoices,
  musicLayer: lastMusicState.layer,
  decodedSamples: decodedSfxCache.size
});

// Кэш декодированных студийных AudioBuffer (33 реальных CC0-записи в RAM — < 1 мс отклик)
let decodedSfxCtx = null;
const decodedSfxCache = new Map();
const pendingSfxDecodes = new Map();
const sfxRoundRobinCursor = new Map();
let bankPreloadStartedForCtx = null;

function decodeBase64DataUriToArrayBuffer(dataUri) {
  const commaIdx = dataUri.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : dataUri;
  const binary = window.atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function resetSfxCacheIfContextChanged(ctx) {
  if (decodedSfxCtx !== ctx) {
    decodedSfxCtx = ctx;
    decodedSfxCache.clear();
    pendingSfxDecodes.clear();
    bankPreloadStartedForCtx = null;
  }
}

function requestDecodedStudioSample(ctx, sampleKey) {
  if (!ctx || !sampleKey) return Promise.resolve(null);
  resetSfxCacheIfContextChanged(ctx);
  if (decodedSfxCache.has(sampleKey)) {
    return Promise.resolve(decodedSfxCache.get(sampleKey));
  }
  if (pendingSfxDecodes.has(sampleKey)) {
    return pendingSfxDecodes.get(sampleKey);
  }
  const p = ensureAudioBankLoaded().then(({ bank }) => {
    const dataUri = bank?.[sampleKey];
    if (!dataUri || !ctx || ctx.state === 'closed') {
      pendingSfxDecodes.delete(sampleKey);
      return null;
    }
    return new Promise((resolve) => {
      try {
        const arrayBuf = decodeBase64DataUriToArrayBuffer(dataUri);
        const maybePromise = ctx.decodeAudioData(
          arrayBuf,
          (audioBuf) => {
            decodedSfxCache.set(sampleKey, audioBuf);
            pendingSfxDecodes.delete(sampleKey);
            resolve(audioBuf);
          },
          () => {
            pendingSfxDecodes.delete(sampleKey);
            resolve(null);
          }
        );
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise
            .then((audioBuf) => {
              if (audioBuf && !decodedSfxCache.has(sampleKey)) {
                decodedSfxCache.set(sampleKey, audioBuf);
                pendingSfxDecodes.delete(sampleKey);
                resolve(audioBuf);
              }
            })
            .catch(() => {
              pendingSfxDecodes.delete(sampleKey);
              resolve(null);
            });
        }
      } catch {
        pendingSfxDecodes.delete(sampleKey);
        resolve(null);
      }
    });
  });
  pendingSfxDecodes.set(sampleKey, p);
  return p;
}

function attachSeamlessStudioLoop(ctx, sampleKey, destNode, { playbackRate = 1.0 } = {}) {
  const startBuf = (audioBuf) => {
    if (!audioBuf || !ctx || ctx.state === 'closed') return null;
    try {
      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.loop = true;
      // Срезаем технический padding MP3-кодека (~45 мс) для абсолютно бесшовного бесконечного лупа
      src.loopStart = Math.min(0.045, audioBuf.duration * 0.05);
      src.loopEnd = Math.max(src.loopStart + 0.4, audioBuf.duration - 0.055);
      src.playbackRate.setValueAtTime(playbackRate, ctx.currentTime);
      src.connect(destNode);
      src.start(ctx.currentTime, src.loopStart);
      return src;
    } catch {
      return null;
    }
  };
  const cached = decodedSfxCache.get(sampleKey);
  if (cached) {
    startBuf(cached);
  } else {
    requestDecodedStudioSample(ctx, sampleKey).then((buf) => {
      if (buf) startBuf(buf);
    });
  }
}

export const preloadStudioSfxBank = (ctxOverride = null) => {
  if (typeof window === 'undefined') return Promise.resolve(0);
  const ctx = ctxOverride || sharedCtx;
  if (!ctx || ctx.state === 'closed') return Promise.resolve(0);
  resetSfxCacheIfContextChanged(ctx);
  if (bankPreloadStartedForCtx === ctx) {
    return Promise.all([...pendingSfxDecodes.values()]).then(() => decodedSfxCache.size);
  }
  bankPreloadStartedForCtx = ctx;
  return ensureAudioBankLoaded().then(({ bank }) => {
    const allKeys = Object.keys(bank || {});
    return Promise.all(allKeys.map((k) => requestDecodedStudioSample(ctx, k))).then(() => decodedSfxCache.size);
  });
};

export const getStudioSfxBankStatus = () => {
  const sfxTotal = loadedSfxMod ? Object.keys(loadedSfxMod.EMBEDDED_SFX_BANK).length : 24;
  const ambienceTotal = loadedAmbienceMod ? Object.keys(loadedAmbienceMod.EMBEDDED_AMBIENCE_LOOPS).length : 6;
  const scoreTotal = loadedAmbienceMod ? Object.keys(loadedAmbienceMod.EMBEDDED_SCORE_LOOPS).length : 3;
  const total = allStudioAudioBank ? Object.keys(allStudioAudioBank).length : sfxTotal + ambienceTotal + scoreTotal;
  return {
    total,
    sfxTotal,
    ambienceTotal,
    scoreTotal,
    decoded: decodedSfxCache.size,
    ready: decodedSfxCache.size >= total && total > 0
  };
};

function duckScoreForImpact(ctx, durationSec = 0.65) {
  if (!adaptiveMusicRig || adaptiveMusicRig.ctx !== ctx || !adaptiveMusicRig.musicDuckGain) return;
  try {
    const now = ctx.currentTime;
    const g = adaptiveMusicRig.musicDuckGain.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(0.72, now, 0.03);
    g.setTargetAtTime(1.0, now + durationSec, 0.45);
  } catch {
    // Безопасное игнорирование
  }
}

function triggerSubBassPunch(ctx, dest, startTime, kind, gainScale = 1.0) {
  if (!kind || gainScale <= 0.005) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  const cfg =
    kind === 'camouflet'
      ? { f0: 58, f1: 20, dur: 0.48, amp: 0.28 }
      : kind === 'mortar' || kind === 'explosion'
      ? { f0: 68, f1: 24, dur: 0.36, amp: 0.24 }
      : kind === 'seal'
      ? { f0: 96, f1: 34, dur: 0.16, amp: 0.22 }
      : { f0: 76, f1: 26, dur: 0.28, amp: 0.22 };
  osc.frequency.setValueAtTime(cfg.f0, startTime);
  osc.frequency.exponentialRampToValueAtTime(cfg.f1, startTime + cfg.dur * 0.9);
  gain.gain.setValueAtTime(Math.max(0.0001, cfg.amp * gainScale), startTime);
  gain.gain.exponentialRampToValueAtTime(0.0008, startTime + cfg.dur);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(startTime);
  osc.stop(startTime + cfg.dur + 0.02);
}

function playStudioSample2D(
  ctx,
  out,
  cueId,
  masterVol,
  { delay = 0, gainMult = 1.0, rateMult = 1.0, stereoPan = 0, environment = 'gorge', lowpassHz = 0 } = {}
) {
  if (!loadedSfxMod) {
    ensureAudioBankLoaded().then(({ sfxMod }) => {
      if (sfxMod && ctx && ctx.state === 'running') {
        playStudioSample2D(ctx, out, cueId, masterVol, {
          delay,
          gainMult,
          rateMult,
          stereoPan,
          environment,
          lowpassHz
        });
      }
    });
    return true;
  }
  const take = loadedSfxMod.selectStudioSfxTake(cueId, sfxRoundRobinCursor);
  if (!take) return false;

  const scheduleBuffer = (audioBuf) => {
    if (!audioBuf || !ctx || ctx.state === 'closed') return;
    const t0 = Math.max(ctx.currentTime, ctx.currentTime + delay);
    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.playbackRate.setValueAtTime(Math.max(0.65, Math.min(1.45, take.playbackRate * rateMult)), t0);

    const gNode = ctx.createGain();
    const vol = Math.max(0.0001, take.gain * masterVol * gainMult);
    gNode.gain.setValueAtTime(vol, t0);

    let chainHead = src;
    if (lowpassHz > 0) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lowpassHz, t0);
      chainHead.connect(lp);
      chainHead = lp;
    }
    chainHead.connect(gNode);

    let dryTarget = gNode;
    if (stereoPan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const sp = ctx.createStereoPanner();
      sp.pan.setValueAtTime(Math.max(-1, Math.min(1, stereoPan)), t0);
      gNode.connect(sp);
      dryTarget = sp;
    }
    dryTarget.connect(out);

    // Мягкий посыл на реальную импульсную реверберацию кавказских скал / букового леса
    if (take.wetSend > 0.04) {
      try {
        const rig = ensureSpatialBattleRig(ctx, out);
        const conv = environment === 'forest' ? rig.forestConvolver : rig.canyonConvolver;
        const wetGain = ctx.createGain();
        wetGain.gain.setValueAtTime(take.wetSend * 0.65, t0);
        dryTarget.connect(wetGain);
        wetGain.connect(conv);
        src.onended = () => {
          try {
            src.disconnect();
            gNode.disconnect();
            wetGain.disconnect();
            if (dryTarget !== gNode) dryTarget.disconnect();
          } catch {
            // Игнорируем уже отключённые узлы
          }
        };
      } catch {
        // Работаем на сухом канале
      }
    } else {
      src.onended = () => {
        try {
          src.disconnect();
          gNode.disconnect();
          if (dryTarget !== gNode) dryTarget.disconnect();
        } catch {
          // Игнорируем уже отключённые узлы
        }
      };
    }

    if (take.subLayer) {
      triggerSubBassPunch(ctx, out, t0, take.subLayer, masterVol * gainMult);
      if (take.subLayer !== 'seal') duckScoreForImpact(ctx, 0.55);
    }

    src.start(t0);
  };

  resetSfxCacheIfContextChanged(ctx);
  const cached = decodedSfxCache.get(take.sampleKey);
  if (cached) {
    scheduleBuffer(cached);
  } else {
    requestDecodedStudioSample(ctx, take.sampleKey).then((buf) => {
      if (buf) scheduleBuffer(buf);
    });
  }
  return true;
}

function playStudioSampleIntoPanner(
  ctx,
  panner,
  cueId,
  { delay = 0, gainMult = 1.0, rateMult = 1.0, lowpassHz = 0, onDuration = null } = {}
) {
  if (!loadedSfxMod) {
    ensureAudioBankLoaded().then(({ sfxMod }) => {
      if (sfxMod && ctx && ctx.state === 'running') {
        playStudioSampleIntoPanner(ctx, panner, cueId, {
          delay,
          gainMult,
          rateMult,
          lowpassHz,
          onDuration
        });
      }
    });
    return true;
  }
  const take = loadedSfxMod.selectStudioSfxTake(cueId, sfxRoundRobinCursor);
  if (!take) return false;

  const scheduleBuffer = (audioBuf) => {
    if (!audioBuf || !ctx || ctx.state === 'closed') return;
    const t0 = Math.max(ctx.currentTime, ctx.currentTime + delay);
    const rate = Math.max(0.65, Math.min(1.45, take.playbackRate * rateMult));
    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.playbackRate.setValueAtTime(rate, t0);

    const gNode = ctx.createGain();
    gNode.gain.setValueAtTime(Math.max(0.0001, take.gain * gainMult), t0);

    let tail = src;
    if (lowpassHz > 0) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(lowpassHz, t0);
      tail.connect(lp);
      tail = lp;
    }
    tail.connect(gNode);
    gNode.connect(panner);

    if (take.subLayer) {
      triggerSubBassPunch(ctx, panner, t0, take.subLayer, gainMult);
      if (take.subLayer !== 'seal') duckScoreForImpact(ctx, 0.65);
    }
    src.onended = () => {
      try {
        src.disconnect();
        gNode.disconnect();
      } catch {
        // Узел уже отключён
      }
    };
    src.start(t0);
    if (onDuration) onDuration(audioBuf.duration / rate + delay);
  };

  resetSfxCacheIfContextChanged(ctx);
  const cached = decodedSfxCache.get(take.sampleKey);
  if (cached) {
    scheduleBuffer(cached);
  } else {
    requestDecodedStudioSample(ctx, take.sampleKey).then((buf) => {
      if (buf) scheduleBuffer(buf);
    });
  }
  return true;
}
let lastAmbientState = {
  enabled: false,
  activeTab: 'map',
  hasStorm: false,
  masterVolume: 0.85,
  ambientVolume: 0.75
};
let lastMusicState = {
  enabled: false,
  layer: 'council',
  stemWeights: { council: 1, march: 0, battle: 0 },
  musicGain: 0.55
};

export const setGlobalAudioMixerState = (config = DEFAULT_AUDIO_MIXER_CONFIG, soundEnabled = true) => {
  currentMixerConfig = normalizeAudioMixerConfig(config);
  currentSoundEnabled = Boolean(soundEnabled);
};

function getSharedAudioBus() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
    const compressor = sharedCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-15, sharedCtx.currentTime);
    compressor.knee.setValueAtTime(18, sharedCtx.currentTime);
    compressor.ratio.setValueAtTime(4, sharedCtx.currentTime);
    compressor.attack.setValueAtTime(0.004, sharedCtx.currentTime);
    compressor.release.setValueAtTime(0.22, sharedCtx.currentTime);
    compressor.connect(sharedCtx.destination);
    sharedMasterOut = compressor;
  }

  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }

  // Автоматически предзагружаем все 24 реальных студийных сэмпла в RAM (мгновенно и без сети)
  if (bankPreloadStartedForCtx !== sharedCtx) {
    preloadStudioSfxBank(sharedCtx);
  }

  return { ctx: sharedCtx, out: sharedMasterOut };
}

function bindGestureUnlockOnce() {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const unlock = () => {
    window.setTimeout(() => {
      try {
        const bus = getSharedAudioBus();
        if (!bus) return;
        if (lastAmbientState.enabled) syncCaucasianAmbient(lastAmbientState);
        if (lastMusicState.enabled) applyAdaptiveMusicGains();
      } catch {
        // Игнорируем ограничения автозапуска
      }
    }, 0);
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('click', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('click', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function ensureAmbientRig(ctx, out) {
  if (ambientRig && ambientRig.ctx === ctx) return ambientRig;

  // 5 реальных бесшовных студийных слоёв живой природы Кавказа (CC0 1.0) — без синтезированного белого/коричневого шума!
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.setValueAtTime(4200, ctx.currentTime);
  const windGain = ctx.createGain();
  windGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  windFilter.connect(windGain);
  windGain.connect(out);
  attachSeamlessStudioLoop(ctx, 'amb_wind', windFilter);

  const blizzGain = ctx.createGain();
  blizzGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  blizzGain.connect(out);
  attachSeamlessStudioLoop(ctx, 'amb_blizzard', blizzGain);

  const rainFilter = ctx.createBiquadFilter();
  rainFilter.type = 'lowpass';
  rainFilter.frequency.setValueAtTime(7200, ctx.currentTime);
  const rainGain = ctx.createGain();
  rainGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  rainFilter.connect(rainGain);
  rainGain.connect(out);
  attachSeamlessStudioLoop(ctx, 'amb_rain', rainFilter);

  const streamGain = ctx.createGain();
  streamGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  streamGain.connect(out);
  attachSeamlessStudioLoop(ctx, 'amb_stream', streamGain);

  const hearthGain = ctx.createGain();
  hearthGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  hearthGain.connect(out);
  attachSeamlessStudioLoop(ctx, 'amb_hearth', hearthGain);

  ambientRig = {
    ctx,
    windFilter,
    windGain,
    blizzGain,
    rainFilter,
    rainGain,
    streamGain,
    hearthGain
  };
  return ambientRig;
}

// ============================================================================
// 3-СЛОЙНЫЙ КИНЕМАТОГРАФИЧНЫЙ ОРКЕСТРОВЫЙ САУНДТРЕК (CC0 1.0 — СОВЕТ / МАРШ / ОСАДА)
// Нейтральное благородное оркестровое звучание (виолончель, низкие струнные, валторны)
// с плавным кроссфейдом между слоями и авто-приглушением под залпами артиллерии.
// ============================================================================
function ensureAdaptiveMusicRig(ctx, out) {
  if (adaptiveMusicRig && adaptiveMusicRig.ctx === ctx) return adaptiveMusicRig;

  const musicBus = ctx.createGain();
  musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
  const musicDuckGain = ctx.createGain();
  musicDuckGain.gain.setValueAtTime(1.0, ctx.currentTime);
  const warmthLp = ctx.createBiquadFilter();
  warmthLp.type = 'lowpass';
  warmthLp.frequency.setValueAtTime(11500, ctx.currentTime);

  musicBus.connect(musicDuckGain);
  musicDuckGain.connect(warmthLp);
  warmthLp.connect(out);

  const councilGain = ctx.createGain();
  councilGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  councilGain.connect(musicBus);

  const marchGain = ctx.createGain();
  marchGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  marchGain.connect(musicBus);

  const battleGain = ctx.createGain();
  battleGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  battleGain.connect(musicBus);

  // Подключаем 3 бесшовных студийных оркестровых стема
  attachSeamlessStudioLoop(ctx, 'score_council', councilGain);
  attachSeamlessStudioLoop(ctx, 'score_march', marchGain);
  attachSeamlessStudioLoop(ctx, 'score_battle', battleGain);

  adaptiveMusicRig = {
    ctx,
    musicBus,
    musicDuckGain,
    warmthLp,
    councilGain,
    marchGain,
    battleGain
  };
  return adaptiveMusicRig;
}

function applyAdaptiveMusicGains() {
  if (!sharedCtx || sharedCtx.state !== 'running') return;
  const bus = getSharedAudioBus();
  if (!bus || bus.ctx.state !== 'running') return;
  const rig = ensureAdaptiveMusicRig(bus.ctx, bus.out);
  const now = bus.ctx.currentTime;
  const targetMaster = lastMusicState.enabled ? Math.max(0.0001, lastMusicState.musicGain * 0.44) : 0.0001;
  const baseWeights = lastMusicState.stemWeights || { council: 1, march: 0, battle: 0 };
  const intensity = getDecayedCombatIntensity();
  const surged = computeCombatMusicSurgeWeights(baseWeights, intensity);
  const w = surged.stemWeights;
  rig.musicBus.gain.setTargetAtTime(targetMaster, now, 0.55);
  rig.councilGain.gain.setTargetAtTime(Math.max(0.0001, w.council), now, 1.05);
  rig.marchGain.gain.setTargetAtTime(Math.max(0.0001, w.march), now, 1.05);
  rig.battleGain.gain.setTargetAtTime(Math.max(0.0001, w.battle), now, 0.72);
  if (rig.warmthLp) {
    rig.warmthLp.frequency.setTargetAtTime(surged.warmthCutoffHz, now, 0.85);
  }
}

/**
 * Синхронизирует 3-слойную адаптивную музыку (Совет -> Марш -> Бой) с живым состоянием кампании.
 */
export const syncAdaptiveMusicScore = ({
  enabled = true,
  mixerConfig = DEFAULT_AUDIO_MIXER_CONFIG,
  activeTab = 'map',
  hasTacticalEncounter = false,
  siegesCount = 0,
  activeEnvoysCount = 0,
  movingUnitsCount = 0,
  imminentStrikeTurns = 3,
  recentBattlePulse = false
} = {}) => {
  const cfg = normalizeAudioMixerConfig(mixerConfig);
  const gains = computeBusGains(cfg, enabled);
  const resolved = resolveAdaptiveMusicState({
    activeTab,
    hasTacticalEncounter,
    siegesCount,
    activeEnvoysCount,
    movingUnitsCount,
    imminentStrikeTurns,
    recentBattlePulse,
    overrideLayer: cfg.musicLayerOverride
  });

  lastMusicState = {
    enabled: Boolean(enabled && cfg.musicEnabled && gains.music > 0.001),
    layer: resolved.layer,
    stemWeights: resolved.stemWeights,
    musicGain: gains.music
  };

  bindGestureUnlockOnce();
  if (typeof window === 'undefined' || !sharedCtx) return resolved;

  try {
    if (sharedCtx.state === 'running') {
      applyAdaptiveMusicGains();
    }
  } catch {
    // Безопасный выход при ограничениях автозапуска
  }
  return resolved;
};

// Автономный живой природный эмбиент Кавказа (реальные записи ветра, метели, дождя, ручья и очага)
export const syncCaucasianAmbient = ({
  enabled = true,
  activeTab = 'map',
  hasStorm = false,
  seasonPhase = 'summer',
  weatherMode = 'clear',
  masterVolume = 0.85,
  ambientVolume = 0.75
} = {}) => {
  lastAmbientState = { enabled, activeTab, hasStorm, seasonPhase, weatherMode, masterVolume, ambientVolume };
  bindGestureUnlockOnce();
  if (typeof window === 'undefined') return;

  try {
    if (!enabled) {
      if (ambientRig && sharedCtx && sharedCtx.state === 'running') {
        const now = sharedCtx.currentTime;
        ambientRig.windGain.gain.setTargetAtTime(0.0001, now, 0.3);
        ambientRig.blizzGain.gain.setTargetAtTime(0.0001, now, 0.3);
        ambientRig.rainGain.gain.setTargetAtTime(0.0001, now, 0.3);
        ambientRig.streamGain.gain.setTargetAtTime(0.0001, now, 0.3);
        ambientRig.hearthGain.gain.setTargetAtTime(0.0001, now, 0.3);
      }
      return;
    }

    // Не создаём контекст до первого жеста пользователя, если его ещё нет
    if (!sharedCtx) return;
    const bus = getSharedAudioBus();
    if (!bus || bus.ctx.state !== 'running') return;

    const rig = ensureAmbientRig(bus.ctx, bus.out);
    const now = bus.ctx.currentTime;
    const vol = Math.max(0.0, Math.min(1.5, masterVolume * ambientVolume));
    const mix = resolveNatureSceneMixLazy({ activeTab, seasonPhase, weatherMode, hasStorm });

    // Если активна 3D-сцена (spatialRig уже играет 3D-реку, ветер и осадки), не дублируем уличные слои!
    const outdoorScale = mix.isOutdoor && spatialBattleActive ? 0.0 : 0.72 * vol;

    rig.windFilter.frequency.setTargetAtTime(mix.windLowpassHz, now, 0.65);
    rig.rainFilter.frequency.setTargetAtTime(mix.rainLowpassHz, now, 0.65);
    rig.windGain.gain.setTargetAtTime(Math.max(0.0001, mix.windGain * outdoorScale), now, 0.55);
    rig.blizzGain.gain.setTargetAtTime(Math.max(0.0001, mix.blizzardGain * outdoorScale), now, 0.55);
    rig.rainGain.gain.setTargetAtTime(Math.max(0.0001, mix.rainGain * outdoorScale), now, 0.55);
    rig.streamGain.gain.setTargetAtTime(Math.max(0.0001, mix.streamGain * outdoorScale), now, 0.55);
    rig.hearthGain.gain.setTargetAtTime(Math.max(0.0001, mix.hearthGain * 0.78 * vol), now, 0.55);
  } catch {
    // Безопасное игнорирование ограничений автозапуска браузера
  }
};

export const playHistoricalSound = (type, enabled = true, extraParams = {}) => {
  if (!enabled || !currentSoundEnabled || typeof window === 'undefined') return;
  try {
    const bus = getSharedAudioBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;
    const busGains = computeBusGains(currentMixerConfig, true);
    const isAmbientShot = type === 'wind_gust' || type === 'basin_ping' || type === 'watermill_stamp';
    const baseBusVol = isAmbientShot ? busGains.ambient : busGains.sfx;
    const masterVol =
      typeof extraParams.volume === 'number'
        ? Math.max(0, Math.min(1.6, extraParams.volume * (isAmbientShot ? currentMixerConfig.ambientVolume : currentMixerConfig.sfxVolume)))
        : baseBusVol;
    if (masterVol <= 0.001) return;

    // Если эмбиент или 3-слойная музыка ожидали первого клика — пробуждаем асинхронно, не блокируя <50мс отклик клика!
    if ((lastAmbientState.enabled && !ambientRig) || (lastMusicState.enabled && !adaptiveMusicRig)) {
      window.setTimeout(() => {
        if (lastAmbientState.enabled && !ambientRig && ctx.state === 'running') {
          syncCaucasianAmbient(lastAmbientState);
        }
        if (lastMusicState.enabled && !adaptiveMusicRig && ctx.state === 'running') {
          applyAdaptiveMusicGains();
        }
      }, 16);
    }

    if (type === 'gallop' || type === 'cavalry') {
      // Реальная студийная запись галопа конницы по каменистой горной тропе / буковой листве (3 дубля round-robin!)
      const isSquadron = type === 'cavalry';
      playStudioSample2D(ctx, out, type, masterVol, {
        stereoPan: isSquadron ? -0.18 : 0,
        gainMult: 1.0
      });
      if (isSquadron) {
        // Второй сдвинутый всадник в стерео-панораме для живого ощущения скачущей сотни муртазеков
        playStudioSample2D(ctx, out, 'gallop', masterVol, {
          delay: 0.11,
          stereoPan: 0.24,
          gainMult: 0.46,
          rateMult: 0.94
        });
      }
    } else if (type === 'seal') {
      // Реальный тяжёлый удар латунной печати Имама Шамиля + шелест сургучной грамоты и суб-импульс
      playStudioSample2D(ctx, out, 'seal', masterVol, { gainMult: 1.0 });
      playStudioSample2D(ctx, out, 'paper', masterVol, { delay: 0.04, gainMult: 0.36 });
    } else if (type === 'silver_chime') {
      // Реальный звон чеканного кубачинского серебра ордена Шамиля
      playStudioSample2D(ctx, out, 'silver_chime', masterVol, { gainMult: 1.0 });
    } else if (type === 'felt_thud') {
      // Глухой хлопок грубого горского войлока (дисциплинарный знак позора Низама)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(84, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
      gain.gain.setValueAtTime(0.26 * masterVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === 'ui_tick') {
      // Ультра-быстрый тактильный щелчок орехового стола / латунного тумблера (< 1 мс атака)
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1120, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.024);
      g.gain.setValueAtTime(0.065 * masterVol, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.03);
    } else if (type === 'rifle') {
      // Реальный выстрел антикварного кремнёвого штуцера XIX века с горным эхом
      playStudioSample2D(ctx, out, 'rifle', masterVol, { gainMult: 1.0 });
    } else if (type === 'paper') {
      // Реальный шелест плотной архивной бумаги и карт Генерального штаба XIX века
      playStudioSample2D(ctx, out, 'paper', masterVol, { gainMult: 1.0 });
    } else if (type === 'cannon') {
      // Реальный студийный залп 19-векового орудия с естественным грохотом и эхом кавказских скал
      playStudioSample2D(ctx, out, 'cannon', masterVol, { gainMult: 1.0 });
    } else if (type === 'thunder') {
      // Реальный раскат горной грозы над Главным Кавказским хребтом
      playStudioSample2D(ctx, out, 'thunder', masterVol, { gainMult: 1.0 });
    } else if (type === 'blade') {
      // Реальный звон выхваченной шашки / кинжала-кама из ножен
      playStudioSample2D(ctx, out, 'blade', masterVol, { gainMult: 1.0 });
    } else if (type === 'horn') {
      // Реальный глубокий горский боевой рог сбора сотен с реверберацией ущелья
      playStudioSample2D(ctx, out, 'horn', masterVol, { gainMult: 1.0 });
    } else if (type === 'basin_ping') {
      // Акустический пеленг медного таза Хаджи-Юсуфа Сафарова:
      // Частота и звон зависят от дистанции русского минного подкопа D_mine (в саженях)
      const mineDist = Math.max(1.5, Math.min(16.0, extraParams.mineDistance || 8.0));
      const baseFreq = 520 + 480 / mineDist;
      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thudOsc.type = 'sine';
      thudOsc.frequency.setValueAtTime(72, now);
      thudOsc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
      thudGain.gain.setValueAtTime(0.22 * masterVol, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      thudOsc.connect(thudGain);
      thudGain.connect(out);
      thudOsc.start(now);
      thudOsc.stop(now + 0.12);

      [1.0, 2.76].forEach((harm, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * harm, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * harm * 0.985, now + 0.52);
        gain.gain.setValueAtTime((idx === 0 ? 0.16 : 0.07) * masterVol, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now + 0.08);
        osc.stop(now + 0.56);
      });
    } else if (type === 'watermill_stamp') {
      const stampOsc = ctx.createOscillator();
      const stampGain = ctx.createGain();
      stampOsc.type = 'triangle';
      stampOsc.frequency.setValueAtTime(112, now);
      stampOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      stampGain.gain.setValueAtTime(0.2 * masterVol, now);
      stampGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      stampOsc.connect(stampGain);
      stampGain.connect(out);
      stampOsc.start(now);
      stampOsc.stop(now + 0.17);

      const bufLen = Math.floor(ctx.sampleRate * 0.22);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.07));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150, now + 0.04);
      bp.Q.setValueAtTime(3.2, now + 0.04);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.11 * masterVol, now + 0.04);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      noise.start(now + 0.04);
    } else if (type === 'wind_gust') {
      // Реальный порыв высокогорного ветра из студийной CC0-записи с плавной огибающей 2.2 с
      requestDecodedStudioSample(ctx, 'amb_wind').then((buf) => {
        if (!buf || ctx.state === 'closed') return;
        const t0 = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const wGain = ctx.createGain();
        wGain.gain.setValueAtTime(0.0001, t0);
        wGain.gain.linearRampToValueAtTime(0.42 * masterVol, t0 + 0.75);
        wGain.gain.exponentialRampToValueAtTime(0.001, t0 + 2.25);
        src.connect(wGain);
        wGain.connect(out);
        src.onended = () => {
          try {
            src.disconnect();
            wGain.disconnect();
          } catch {
            // Узел отключён
          }
        };
        src.start(t0, 0.4, 2.3);
      });
    } else if (type === 'cannon_echo') {
      playSpatialBattleSound(
        'cannon_3d',
        { x: 6.5, y: 2.2, z: 0.4 },
        { enabled: true, environment: 'gorge', volume: masterVol, forceUnlock: true }
      );
    } else if (type === 'rifle_ricochet') {
      playSpatialBattleSound(
        'rifle_murid_3d',
        { x: -4.2, y: 2.8, z: -0.6 },
        { enabled: true, environment: 'gorge', volume: masterVol, forceUnlock: true }
      );
      playSpatialBattleSound(
        'ricochet_3d',
        { x: 2.4, y: 1.9, z: 0.5 },
        { enabled: true, environment: 'gorge', volume: masterVol, forceUnlock: true, bypassCooldown: true }
      );
    } else if (type === 'felling_axes') {
      playSpatialBattleSound(
        'felling_axes_3d',
        { x: -1.2, y: 1.5, z: 0.0 },
        { enabled: true, environment: 'forest', volume: masterVol, forceUnlock: true }
      );
    } else if (type === 'eagle_cry') {
      playSpatialBattleSound(
        'eagle_cry_3d',
        { x: -2.0, y: 9.5, z: -3.0 },
        { enabled: true, environment: 'gorge', volume: masterVol, forceUnlock: true, bypassCooldown: true }
      );
    }
  } catch {
    // Игнорируем ограничения автозапуска аудио в браузере
  }
};

// ============================================================================
// ПРОСТРАНСТВЕННАЯ 3D-АКУСТИКА ГОРНОГО БОЯ (HRTF PANNER + ЭХО СКАЛ И РЕКИ КОЙСУ)
// ============================================================================
let spatialRig = null;
let lastSpatialSyncMs = 0;
let activeSpatialVoices = 0;
const lastSpatialShotAt = new Map();

function buildImpulseResponse(ctx, durationSec, taps, lpCutoffStart, decayRate) {
  const len = Math.floor(ctx.sampleRate * durationSec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const chL = buf.getChannelData(0);
  const chR = buf.getChannelData(1);

  let lpL = 0;
  let lpR = 0;
  const alphaBase = Math.min(0.85, (2 * Math.PI * lpCutoffStart) / ctx.sampleRate);

  for (let i = 0; i < len; i++) {
    const t = i / durationSec / ctx.sampleRate;
    const env = Math.pow(1 - t, decayRate);
    const damp = alphaBase * (1 - t * 0.65);
    lpL += damp * ((Math.random() * 2 - 1) * env * 0.34 - lpL);
    lpR += damp * ((Math.random() * 2 - 1) * env * 0.34 - lpR);
    chL[i] = lpL;
    chR[i] = lpR;
  }

  // Дискретные ранние отражения от известняковых стен каньона / стволов вековых буков
  taps.forEach(([delaySec, ampL, ampR]) => {
    const startIdx = Math.floor(delaySec * ctx.sampleRate);
    const burstSamples = Math.floor(0.038 * ctx.sampleRate);
    for (let k = 0; k < burstSamples && startIdx + k < len; k++) {
      const w = Math.sin((Math.PI * k) / burstSamples) * Math.exp(-k / (burstSamples * 0.45));
      const n = (Math.random() * 2 - 1) * w;
      chL[startIdx + k] += n * ampL;
      chR[startIdx + k] += n * ampR;
    }
  });

  return buf;
}

function ensureSpatialBattleRig(ctx, out) {
  if (spatialRig && spatialRig.ctx === ctx) return spatialRig;

  // 1. Импульсный отклик известняковой теснины Дагестана (1.65 с, 4 эхо-отскока от скал)
  const canyonConvolver = ctx.createConvolver();
  canyonConvolver.buffer = buildImpulseResponse(
    ctx,
    1.65,
    [
      [0.108, 0.62, 0.24],
      [0.232, 0.22, 0.54],
      [0.385, 0.38, 0.19],
      [0.565, 0.16, 0.29]
    ],
    1450,
    2.55
  );
  const canyonWetGain = ctx.createGain();
  canyonWetGain.gain.setValueAtTime(0.52, ctx.currentTime);
  canyonConvolver.connect(canyonWetGain);
  canyonWetGain.connect(out);

  // 2. Импульсный отклик букового леса Ичкерии (0.85 с, плотное рассеяние в кронах)
  const forestConvolver = ctx.createConvolver();
  forestConvolver.buffer = buildImpulseResponse(
    ctx,
    0.85,
    [
      [0.055, 0.44, 0.32],
      [0.135, 0.28, 0.42],
      [0.245, 0.21, 0.18]
    ],
    1850,
    3.2
  );
  const forestWetGain = ctx.createGain();
  forestWetGain.gain.setValueAtTime(0.38, ctx.currentTime);
  forestConvolver.connect(forestWetGain);
  forestWetGain.connect(out);

  // 3. Реальная 3D HRTF горная река Койсу (ущелье) и лесной ручей Ичкерии (лес / 3D-стол)
  const riverPanner = ctx.createPanner();
  riverPanner.panningModel = 'HRTF';
  riverPanner.distanceModel = 'inverse';
  riverPanner.refDistance = 4.2;
  riverPanner.maxDistance = 58;
  riverPanner.rolloffFactor = 1.15;

  const riverGain = ctx.createGain();
  riverGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  riverGain.connect(riverPanner);
  attachSeamlessStudioLoop(ctx, 'amb_river', riverGain);

  const streamGain = ctx.createGain();
  streamGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  streamGain.connect(riverPanner);
  attachSeamlessStudioLoop(ctx, 'amb_stream', streamGain);

  const waterMasterGain = ctx.createGain();
  waterMasterGain.gain.setValueAtTime(1.0, ctx.currentTime);
  riverPanner.connect(waterMasterGain);
  waterMasterGain.connect(out);

  // 4. Реальный горный ливень (CC0 стерео-запись)
  const precipFilter = ctx.createBiquadFilter();
  precipFilter.type = 'lowpass';
  precipFilter.frequency.setValueAtTime(7400, ctx.currentTime);
  const precipGain = ctx.createGain();
  precipGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  precipFilter.connect(precipGain);
  precipGain.connect(out);
  attachSeamlessStudioLoop(ctx, 'amb_rain', precipFilter);

  // 5. Реальный высокогорный ветер + настоящая воющая зимняя метель (CC0 стерео-записи)
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.setValueAtTime(4400, ctx.currentTime);
  const windGain = ctx.createGain();
  windGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  windFilter.connect(windGain);
  windGain.connect(out);
  attachSeamlessStudioLoop(ctx, 'amb_wind', windFilter);

  const blizzGain = ctx.createGain();
  blizzGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  blizzGain.connect(out);
  attachSeamlessStudioLoop(ctx, 'amb_blizzard', blizzGain);

  // 6. Стерео-линия скального слэпбэк-эха ущелья (левая и правая стены каньона: 235 мс и 385 мс)
  const canyonEchoInput = ctx.createGain();
  canyonEchoInput.gain.setValueAtTime(1.0, ctx.currentTime);
  const echoRockFilter = ctx.createBiquadFilter();
  echoRockFilter.type = 'lowpass';
  echoRockFilter.frequency.setValueAtTime(1620, ctx.currentTime);

  const echoDelayL = ctx.createDelay(1.0);
  echoDelayL.delayTime.setValueAtTime(0.235, ctx.currentTime);
  const echoDelayR = ctx.createDelay(1.0);
  echoDelayR.delayTime.setValueAtTime(0.385, ctx.currentTime);

  canyonEchoInput.connect(echoDelayL);
  canyonEchoInput.connect(echoDelayR);

  if (typeof ctx.createStereoPanner === 'function') {
    const panL = ctx.createStereoPanner();
    panL.pan.setValueAtTime(-0.72, ctx.currentTime);
    const panR = ctx.createStereoPanner();
    panR.pan.setValueAtTime(0.72, ctx.currentTime);
    echoDelayL.connect(panL);
    echoDelayR.connect(panR);
    panL.connect(echoRockFilter);
    panR.connect(echoRockFilter);
  } else {
    echoDelayL.connect(echoRockFilter);
    echoDelayR.connect(echoRockFilter);
  }

  const echoFeedbackGain = ctx.createGain();
  echoFeedbackGain.gain.setValueAtTime(0.22, ctx.currentTime);
  echoRockFilter.connect(echoFeedbackGain);
  echoFeedbackGain.connect(canyonEchoInput);

  const canyonEchoOut = ctx.createGain();
  canyonEchoOut.gain.setValueAtTime(0.42, ctx.currentTime);
  echoRockFilter.connect(canyonEchoOut);
  canyonEchoOut.connect(out);

  spatialRig = {
    ctx,
    canyonConvolver,
    forestConvolver,
    canyonEchoInput,
    riverPanner,
    riverGain,
    streamGain,
    precipFilter,
    precipGain,
    windFilter,
    windGain,
    blizzGain
  };
  return spatialRig;
}

function setNodePos3D(node, x, y, z, now) {
  if (node.positionX) {
    node.positionX.setTargetAtTime(x, now, 0.05);
    node.positionY.setTargetAtTime(y, now, 0.05);
    node.positionZ.setTargetAtTime(z, now, 0.05);
  } else if (node.setPosition) {
    node.setPosition(x, y, z);
  }
}

export const unlockSpatialBattleAudio = (enabled = true) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const bus = getSharedAudioBus();
    if (bus && bus.ctx.state === 'running') {
      ensureSpatialBattleRig(bus.ctx, bus.out);
    }
  } catch {
    // Безопасное игнорирование политики автозапуска
  }
};

export const suspendSpatialBattleAudio = () => {
  spatialBattleActive = false;
  if (!spatialRig || !sharedCtx || sharedCtx.state !== 'running') return;
  try {
    const now = sharedCtx.currentTime;
    spatialRig.riverGain.gain.setTargetAtTime(0.0001, now, 0.22);
    if (spatialRig.streamGain) spatialRig.streamGain.gain.setTargetAtTime(0.0001, now, 0.22);
    spatialRig.precipGain.gain.setTargetAtTime(0.0001, now, 0.22);
    if (spatialRig.windGain) spatialRig.windGain.gain.setTargetAtTime(0.0001, now, 0.25);
    if (spatialRig.blizzGain) spatialRig.blizzGain.gain.setTargetAtTime(0.0001, now, 0.25);
    if (lastAmbientState.enabled) syncCaucasianAmbient(lastAmbientState);
  } catch {
    // Игнорируем закрытый контекст
  }
};

/**
 * Синхронизирует 3D-слушателя WebAudio с камерой Three.js и позиционирует шум горной реки, ветра и осадков.
 */
export const updateSpatialBattleScape = ({
  enabled = true,
  mode = 'gorge',
  camera = null,
  riverPoint = null,
  weatherMode = 'clear',
  seasonPhase = 'summer',
  masterVolume = 0.85
} = {}) => {
  if (typeof window === 'undefined') return;
  const nowPerf = performance.now();
  if (nowPerf - lastSpatialSyncMs < 48) return;
  lastSpatialSyncMs = nowPerf;

  if (!enabled) {
    suspendSpatialBattleAudio();
    return;
  }
  if (!sharedCtx || sharedCtx.state !== 'running') return;

  try {
    const bus = getSharedAudioBus();
    if (!bus || bus.ctx.state !== 'running') return;
    const rig = ensureSpatialBattleRig(bus.ctx, bus.out);
    const now = bus.ctx.currentTime;
    const busGains = computeBusGains(currentMixerConfig, true);
    const vol = Math.max(0.0, Math.min(1.5, masterVolume * (busGains.ambient || 0.75)));
    if (!spatialBattleActive) {
      spatialBattleActive = true;
      if (ambientRig && ambientRig.ctx === bus.ctx) {
        ambientRig.windGain.gain.setTargetAtTime(0.0001, now, 0.35);
        ambientRig.blizzGain.gain.setTargetAtTime(0.0001, now, 0.35);
        ambientRig.rainGain.gain.setTargetAtTime(0.0001, now, 0.35);
        ambientRig.streamGain.gain.setTargetAtTime(0.0001, now, 0.35);
      }
    }

    if (camera && camera.position) {
      const listener = bus.ctx.listener;
      const cx = camera.position.x || 0;
      const cy = camera.position.y || 0;
      const cz = camera.position.z || 0;
      lastListenerPos = { x: cx, y: cy, z: cz };
      setNodePos3D(listener, cx, cy, cz, now);

      if (camera.matrixWorld && camera.matrixWorld.elements) {
        const e = camera.matrixWorld.elements;
        // В Three.js камера смотрит вдоль локальной оси -Z, вектор вверх +Y
        const fx = -e[8];
        const fy = -e[9];
        const fz = -e[10];
        const ux = e[4];
        const uy = e[5];
        const uz = e[6];
        if (listener.forwardX) {
          listener.forwardX.setTargetAtTime(fx, now, 0.05);
          listener.forwardY.setTargetAtTime(fy, now, 0.05);
          listener.forwardZ.setTargetAtTime(fz, now, 0.05);
          listener.upX.setTargetAtTime(ux, now, 0.05);
          listener.upY.setTargetAtTime(uy, now, 0.05);
          listener.upZ.setTargetAtTime(uz, now, 0.05);
        } else if (listener.setOrientation) {
          listener.setOrientation(fx, fy, fz, ux, uy, uz);
        }
      }
    }

    const weatherAudio = computeSpatialWeatherAudioProfile({
      seasonPhase,
      weatherMode,
      mode
    });
    const sceneMix = resolveNatureSceneMixLazy({
      mode3D: mode,
      seasonPhase,
      weatherMode
    });
    const gust = computeMountainWindGustFactor(nowPerf * 0.001, {
      mode,
      weatherMode,
      seasonPhase
    });

    if (combatAudioIntensity > 0.02 && nowPerf - lastIntensityMusicSyncMs > 500 && lastMusicState.enabled) {
      lastIntensityMusicSyncMs = nowPerf;
      combatAudioIntensity = getDecayedCombatIntensity();
      applyAdaptiveMusicGains();
    }

    if (riverPoint) {
      setNodePos3D(rig.riverPanner, riverPoint.x || 0, riverPoint.y || 1.1, riverPoint.z || 0, now);
      const riverLevel = sceneMix.riverGain * weatherAudio.riverGainMult * vol;
      const streamLevel = sceneMix.streamGain * weatherAudio.riverGainMult * vol;
      rig.riverGain.gain.setTargetAtTime(Math.max(0.0001, riverLevel), now, 0.25);
      rig.streamGain.gain.setTargetAtTime(Math.max(0.0001, streamLevel), now, 0.25);
    } else {
      rig.riverGain.gain.setTargetAtTime(0.0001, now, 0.25);
      rig.streamGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }

    rig.precipFilter.frequency.setTargetAtTime(sceneMix.rainLowpassHz, now, 0.35);
    rig.precipGain.gain.setTargetAtTime(Math.max(0.0001, sceneMix.rainGain * vol), now, 0.35);

    rig.windFilter.frequency.setTargetAtTime(
      Math.max(600, Math.min(12000, sceneMix.windLowpassHz * gust.filterMult)),
      now,
      0.4
    );
    rig.windGain.gain.setTargetAtTime(Math.max(0.0001, sceneMix.windGain * gust.gainMult * vol), now, 0.35);
    rig.blizzGain.gain.setTargetAtTime(Math.max(0.0001, sceneMix.blizzardGain * gust.blizzardMult * vol), now, 0.35);
  } catch {
    // Безопасный выход при недоступном аудиоконтексте
  }
};

/**
 * Воспроизводит позиционированный в 3D-пространстве боевой звук с HRTF-панорамой и эхом скал/леса.
 */
export const playSpatialBattleSound = (
  type,
  worldPos = { x: 0, y: 1.5, z: 0 },
  {
    enabled = true,
    environment = 'gorge',
    volume = 1.0,
    forceUnlock = false,
    bypassCooldown = false
  } = {}
) => {
  if (!enabled || typeof window === 'undefined') return;
  if (!forceUnlock && (!sharedCtx || sharedCtx.state !== 'running')) return;

  const wx = worldPos?.x || 0;
  const wy = worldPos?.y || 0;
  const wz = worldPos?.z || 0;
  const dist = Math.hypot(wx - lastListenerPos.x, wy - lastListenerPos.y, wz - lastListenerPos.z);
  const acoustic = computeSpatialAcousticParams({ distance: dist, environment, type });

  const voiceCap = acoustic.isHighPriority ? 16 : 14;
  if (activeSpatialVoices >= voiceCap) return;

  const nowMs = performance.now();
  const minGap =
    type === 'eagle_cry_3d'
      ? 4800
      : type === 'ricochet_3d'
      ? 240
      : type.startsWith('rifle_')
      ? 95
      : 105;
  if (!bypassCooldown) {
    const prevMs = lastSpatialShotAt.get(type) || 0;
    if (nowMs - prevMs < minGap) return;
  }
  lastSpatialShotAt.set(type, nowMs);

  try {
    const bus = getSharedAudioBus();
    if (!bus || bus.ctx.state !== 'running') return;
    const { ctx, out } = bus;
    const rig = ensureSpatialBattleRig(ctx, out);
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.5, volume));

    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = environment === 'strategic' ? 14.0 : 6.2;
    panner.maxDistance = environment === 'strategic' ? 140.0 : 68.0;
    panner.rolloffFactor = environment === 'strategic' ? 0.65 : 0.82;
    if (panner.positionX) {
      panner.positionX.setValueAtTime(wx, now);
      panner.positionY.setValueAtTime(wy, now);
      panner.positionZ.setValueAtTime(wz, now);
    } else if (panner.setPosition) {
      panner.setPosition(wx, wy, wz);
    }

    // Воздушное поглощение высоких частот на дистанции
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.setValueAtTime(acoustic.airLowpassHz, now);

    const dryGain = ctx.createGain();
    const wetSend = ctx.createGain();
    const echoSend = ctx.createGain();
    echoSend.gain.setValueAtTime(0.0001, now);
    const convolver = environment === 'forest' ? rig.forestConvolver : rig.canyonConvolver;

    panner.connect(airFilter);
    airFilter.connect(dryGain);
    dryGain.connect(out);
    airFilter.connect(wetSend);
    wetSend.connect(convolver);
    if (rig.canyonEchoInput && acoustic.echoSendScale > 0.02) {
      airFilter.connect(echoSend);
      echoSend.connect(rig.canyonEchoInput);
    }

    const applyBalancedMix = (dryBase, wetBase, echoFactor = 0.52) => {
      dryGain.gain.setValueAtTime(Math.max(0.0001, dryBase * acoustic.dryGainScale * vol), now);
      wetSend.gain.setValueAtTime(Math.max(0.0001, wetBase * acoustic.wetSendScale * vol), now);
      echoSend.gain.setValueAtTime(
        Math.max(0.0001, wetBase * acoustic.echoSendScale * echoFactor * vol),
        now
      );
    };

    activeSpatialVoices++;
    let cleaned = false;
    const releaseVoice = (delaySec) => {
      window.setTimeout(() => {
        if (cleaned) return;
        cleaned = true;
        activeSpatialVoices = Math.max(0, activeSpatialVoices - 1);
        try {
          panner.disconnect();
          airFilter.disconnect();
          dryGain.disconnect();
          wetSend.disconnect();
          echoSend.disconnect();
        } catch {
          // Узел уже отключён
        }
      }, Math.ceil(delaySec * 1000) + 120);
    };

    if (type === 'cannon_3d' || type === 'mortar_3d') {
      const isMortar = type === 'mortar_3d';
      applyBalancedMix(0.76, isMortar ? 0.68 : 0.58, 0.78);
      notifyCombatAudioIntensity(isMortar ? 0.28 : 0.24);
      playStudioSampleIntoPanner(ctx, panner, type, {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(1.2, d + 0.55))
      });
      releaseVoice(3.2);
    } else if (type === 'salvo_launch_3d') {
      applyBalancedMix(0.62, 0.48, 0.56);
      notifyCombatAudioIntensity(0.22);
      playStudioSampleIntoPanner(ctx, panner, 'cannon_3d', {
        gainMult: 0.72,
        rateMult: 0.88,
        lowpassHz: 2600,
        onDuration: (d) => releaseVoice(Math.max(1.1, d + 0.45))
      });
      releaseVoice(2.6);
    } else if (type === 'canister_3d') {
      // Картечный залп с плато: резкий пушечный удар + металлический рой осколков + гулкое эхо скал
      applyBalancedMix(0.78, 0.66, 0.75);
      duckScoreForImpact(ctx, 0.5);
      notifyCombatAudioIntensity(0.36);
      playStudioSampleIntoPanner(ctx, panner, 'cannon_3d', {
        delay: 0.0,
        gainMult: 0.92,
        rateMult: 1.08,
        onDuration: (d) => releaseVoice(Math.max(1.5, d + 0.55))
      });
      playStudioSampleIntoPanner(ctx, panner, 'ricochet_3d', { delay: 0.05, gainMult: 0.54, rateMult: 1.18 });
      playStudioSampleIntoPanner(ctx, panner, 'ricochet_3d', { delay: 0.14, gainMult: 0.48, rateMult: 0.94 });
      playStudioSampleIntoPanner(ctx, panner, 'ricochet_3d', { delay: 0.23, gainMult: 0.42, rateMult: 1.26 });
      releaseVoice(3.1);
    } else if (type === 'avalanche_3d') {
      // Обвал и камнепад со склонов Гуниба: гром скал + серия ударов глыб + осыпание обломков
      applyBalancedMix(0.84, 0.76, 0.86);
      duckScoreForImpact(ctx, 0.75);
      notifyCombatAudioIntensity(0.42);
      playStudioSampleIntoPanner(ctx, panner, 'thunder', {
        delay: 0.0,
        gainMult: 0.96,
        rateMult: 0.82,
        lowpassHz: 1180,
        onDuration: (d) => releaseVoice(Math.max(1.8, d + 0.65))
      });
      playStudioSampleIntoPanner(ctx, panner, 'camouflet_3d', { delay: 0.14, gainMult: 0.86, rateMult: 0.88, lowpassHz: 1650 });
      playStudioSampleIntoPanner(ctx, panner, 'explosion_3d', { delay: 0.28, gainMult: 0.56, rateMult: 0.86, lowpassHz: 1450 });
      playStudioSampleIntoPanner(ctx, panner, 'camouflet_3d', { delay: 0.44, gainMult: 0.68, rateMult: 0.78, lowpassHz: 1280 });
      releaseVoice(3.8);
    } else if (type === 'explosion_3d' || type === 'camouflet_3d') {
      const isCamouflet = type === 'camouflet_3d';
      applyBalancedMix(isCamouflet ? 0.86 : 0.78, isCamouflet ? 0.74 : 0.62, 0.8);
      notifyCombatAudioIntensity(isCamouflet ? 0.34 : 0.28);
      playStudioSampleIntoPanner(ctx, panner, type, {
        gainMult: 1.0,
        lowpassHz: isCamouflet ? 2400 : 0,
        onDuration: (d) => releaseVoice(Math.max(1.4, d + 0.55))
      });
      releaseVoice(3.4);
    } else if (type === 'blade_clash_3d') {
      // Звон шашек и кинжалов в рукопашной схватке
      applyBalancedMix(0.68, 0.5, 0.62);
      notifyCombatAudioIntensity(0.24);
      playStudioSampleIntoPanner(ctx, panner, 'blade', {
        delay: 0.0,
        gainMult: 0.92,
        rateMult: 0.96,
        onDuration: (d) => releaseVoice(Math.max(1.1, d + 0.45))
      });
      playStudioSampleIntoPanner(ctx, panner, 'ricochet_3d', { delay: 0.06, gainMult: 0.3, rateMult: 1.24 });
      playStudioSampleIntoPanner(ctx, panner, 'blade', { delay: 0.11, gainMult: 0.78, rateMult: 1.13 });
      playStudioSampleIntoPanner(ctx, panner, 'blade', { delay: 0.24, gainMult: 0.64, rateMult: 1.03 });
      releaseVoice(2.3);
    } else if (type === 'rifle_murid_3d' || type === 'rifle_imperial_3d') {
      applyBalancedMix(0.42, 0.46, 0.58);
      playStudioSampleIntoPanner(ctx, panner, type, {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(0.9, d + 0.4))
      });
      releaseVoice(2.1);
    } else if (type === 'ricochet_3d') {
      applyBalancedMix(0.36, 0.38, 0.48);
      playStudioSampleIntoPanner(ctx, panner, 'ricochet_3d', {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(0.65, d + 0.3))
      });
      releaseVoice(1.4);
    } else if (type === 'felling_axes_3d') {
      applyBalancedMix(0.66, 0.44, 0.32);
      playStudioSampleIntoPanner(ctx, panner, 'felling_axes_3d', {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(1.6, d + 0.4))
      });
      releaseVoice(3.2);
    } else if (type === 'dagger_charge_3d') {
      // Кинематографическая многослойная атака мюридов: боевой рог + сталь кинжалов + топот прорыва
      applyBalancedMix(0.68, 0.52, 0.68);
      notifyCombatAudioIntensity(0.35);
      playStudioSampleIntoPanner(ctx, panner, 'horn', { delay: 0.0, gainMult: 0.82 });
      playStudioSampleIntoPanner(ctx, panner, 'blade', { delay: 0.12, gainMult: 0.88 });
      playStudioSampleIntoPanner(ctx, panner, 'gallop', { delay: 0.06, gainMult: 0.42, rateMult: 1.04 });
      releaseVoice(3.0);
    } else if (type === 'eagle_cry_3d') {
      applyBalancedMix(0.28, 0.48, 0.72);
      playStudioSampleIntoPanner(ctx, panner, 'eagle_cry_3d', {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(0.9, d + 0.45))
      });
      releaseVoice(2.0);
    } else {
      releaseVoice(0.1);
    }
  } catch {
    // Безопасное игнорирование ошибок WebAudio
  }
};
