// ============================================================================
// СТУДИЙНЫЙ ГИБРИДНЫЙ АУДИО-ДВИЖОК 5.0 (CC0 STUDIO FOLEY + WEB AUDIO 3D HRTF)
// 24 реальных студийных сэмпла (пушки, взрывы, галоп конницы, кремнёвки, клинки)
// + 3-слойная адаптивная музыка (Совет -> Марш -> Бой) + импульсная реверберация скал и леса
// ============================================================================
import {
  DEFAULT_AUDIO_MIXER_CONFIG,
  computeBusGains,
  normalizeAudioMixerConfig,
  resolveAdaptiveMusicState
} from './adaptiveAudioEngine.js';
import { EMBEDDED_SFX_BANK, selectStudioSfxTake } from '../data/embeddedSfxAssets.js';
import { computeSpatialWeatherAudioProfile } from './vfxMath3D.js';

let sharedCtx = null;
let sharedMasterOut = null;
let ambientRig = null;
let adaptiveMusicRig = null;
let unlockBound = false;
let currentMixerConfig = { ...DEFAULT_AUDIO_MIXER_CONFIG };
let currentSoundEnabled = true;

// Кэш декодированных студийных AudioBuffer (24 реальных CC0-записи в RAM — < 1 мс отклик)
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
  if (!ctx || !sampleKey || !EMBEDDED_SFX_BANK[sampleKey]) return Promise.resolve(null);
  resetSfxCacheIfContextChanged(ctx);
  if (decodedSfxCache.has(sampleKey)) {
    return Promise.resolve(decodedSfxCache.get(sampleKey));
  }
  if (pendingSfxDecodes.has(sampleKey)) {
    return pendingSfxDecodes.get(sampleKey);
  }
  const p = new Promise((resolve) => {
    try {
      const arrayBuf = decodeBase64DataUriToArrayBuffer(EMBEDDED_SFX_BANK[sampleKey]);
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
  pendingSfxDecodes.set(sampleKey, p);
  return p;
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
  const allKeys = Object.keys(EMBEDDED_SFX_BANK);
  return Promise.all(allKeys.map((k) => requestDecodedStudioSample(ctx, k))).then(() => decodedSfxCache.size);
};

export const getStudioSfxBankStatus = () => ({
  total: Object.keys(EMBEDDED_SFX_BANK).length,
  decoded: decodedSfxCache.size,
  ready: decodedSfxCache.size >= Object.keys(EMBEDDED_SFX_BANK).length
});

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
  const take = selectStudioSfxTake(cueId, sfxRoundRobinCursor);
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
  const take = selectStudioSfxTake(cueId, sfxRoundRobinCursor);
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

  // 4-секундный бесшовный буфер тёплого розово-коричневого шума (ветер ущелья Ахк-Таш / река Койсу / очаг)
  const durationSec = 4.0;
  const len = Math.floor(ctx.sampleRate * durationSec);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.025 * white) / 1.025;
    // Плавная кросс-огибающая на краях буфера для бесшовного цикла
    const edge = Math.min(1, i / 1200, (len - 1 - i) / 1200);
    data[i] = brown * 2.8 * edge;
  }

  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = buf;
  noiseSrc.loop = true;

  // Канал А: Высокогорный ветер с медленной модуляцией LFO (0.09 Гц)
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.setValueAtTime(270, ctx.currentTime);
  windFilter.Q.setValueAtTime(2.6, ctx.currentTime);

  const windLfo = ctx.createOscillator();
  windLfo.type = 'sine';
  windLfo.frequency.setValueAtTime(0.09, ctx.currentTime);
  const windLfoGain = ctx.createGain();
  windLfoGain.gain.setValueAtTime(75, ctx.currentTime);
  windLfo.connect(windLfoGain);
  windLfoGain.connect(windFilter.frequency);

  const windGain = ctx.createGain();
  windGain.gain.setValueAtTime(0.0001, ctx.currentTime);

  // Канал Б: Глубокий гул горной реки / тёплый фон каменных палат Диван-ханы
  const bedFilter = ctx.createBiquadFilter();
  bedFilter.type = 'lowpass';
  bedFilter.frequency.setValueAtTime(340, ctx.currentTime);

  const bedGain = ctx.createGain();
  bedGain.gain.setValueAtTime(0.0001, ctx.currentTime);

  noiseSrc.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(out);

  noiseSrc.connect(bedFilter);
  bedFilter.connect(bedGain);
  bedGain.connect(out);

  noiseSrc.start();
  windLfo.start();

  ambientRig = {
    ctx,
    noiseSrc,
    windFilter,
    windGain,
    bedFilter,
    bedGain
  };
  return ambientRig;
}

// ============================================================================
// 3-СЛОЙНАЯ АДАПТИВНАЯ МУЗЫКА КАВКАЗА (СОВЕТ -> МАРШ -> БОЙ)
// Тёплое нераздражающее звучание в ре-дорийском ладу для долгих партий (Zero-Asset DSP)
// ============================================================================
const DORIAN_PANDUR_HZ = [293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33]; // D4..D5
const COUNCIL_MELODY_IDX = [0, 4, 2, 1, 0, 5, 4, 2, 0, 3, 2, 1, 4, 2, 0, -1];
const MARCH_BASS_HZ = [73.42, 73.42, 65.41, 73.42, 87.31, 82.41, 65.41, 55.0]; // D2, C2, F2, E2, A1
const BATTLE_HORN_HZ = [146.83, 174.61, 164.81, 196.0, 220.0, 174.61, 146.83, 130.81]; // D3..A3

function schedulePandurPluck(ctx, dest, freq, time, vel = 0.08) {
  const osc = ctx.createOscillator();
  const harm = ctx.createOscillator();
  const filt = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  harm.type = 'sine';
  osc.frequency.setValueAtTime(freq, time);
  harm.frequency.setValueAtTime(freq * 2.0, time);
  filt.type = 'lowpass';
  filt.frequency.setValueAtTime(1450, time);
  filt.frequency.exponentialRampToValueAtTime(420, time + 0.65);

  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(vel, time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.78);

  const hGain = ctx.createGain();
  hGain.gain.setValueAtTime(0.24, time);

  osc.connect(filt);
  harm.connect(hGain);
  hGain.connect(filt);
  filt.connect(gain);
  gain.connect(dest);

  osc.start(time);
  harm.start(time);
  osc.stop(time + 0.82);
  harm.stop(time + 0.82);
}

function scheduleDoliHit(ctx, dest, time, isAccent = true, vel = 0.14) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(isAccent ? 108 : 168, time);
  osc.frequency.exponentialRampToValueAtTime(isAccent ? 46 : 78, time + 0.11);
  gain.gain.setValueAtTime(vel, time);
  gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.14);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.15);
}

function scheduleBattleHornNote(ctx, dest, freq, time, dur = 0.72, vel = 0.055) {
  const osc = ctx.createOscillator();
  const fifth = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  fifth.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  fifth.frequency.setValueAtTime(freq * 1.498, time);
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(520, time);
  lp.frequency.linearRampToValueAtTime(760, time + dur * 0.4);
  lp.frequency.linearRampToValueAtTime(380, time + dur);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(vel, time + 0.09);
  gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

  osc.connect(lp);
  fifth.connect(lp);
  lp.connect(gain);
  gain.connect(dest);
  osc.start(time);
  fifth.start(time);
  osc.stop(time + dur + 0.04);
  fifth.stop(time + dur + 0.04);
}

function ensureAdaptiveMusicRig(ctx, out) {
  if (adaptiveMusicRig && adaptiveMusicRig.ctx === ctx) return adaptiveMusicRig;

  const musicBus = ctx.createGain();
  musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
  const warmthLp = ctx.createBiquadFilter();
  warmthLp.type = 'lowpass';
  warmthLp.frequency.setValueAtTime(2400, ctx.currentTime);
  musicBus.connect(warmthLp);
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

  // Слой 1 (Совет): мягкий непрерывный квинтовый бурдон D2 + A2 с медленным дыханием LFO
  const droneRoot = ctx.createOscillator();
  const droneFifth = ctx.createOscillator();
  const droneLp = ctx.createBiquadFilter();
  const droneGain = ctx.createGain();
  const breathLfo = ctx.createOscillator();
  const breathDepth = ctx.createGain();

  droneRoot.type = 'sine';
  droneFifth.type = 'triangle';
  droneRoot.frequency.setValueAtTime(73.42, ctx.currentTime); // D2
  droneFifth.frequency.setValueAtTime(110.0, ctx.currentTime); // A2
  droneLp.type = 'lowpass';
  droneLp.frequency.setValueAtTime(280, ctx.currentTime);
  droneGain.gain.setValueAtTime(0.048, ctx.currentTime);

  breathLfo.type = 'sine';
  breathLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
  breathDepth.gain.setValueAtTime(0.012, ctx.currentTime);
  breathLfo.connect(breathDepth);
  breathDepth.connect(droneGain.gain);

  droneRoot.connect(droneLp);
  droneFifth.connect(droneLp);
  droneLp.connect(droneGain);
  droneGain.connect(councilGain);

  droneRoot.start();
  droneFifth.start();
  breathLfo.start();

  let stepIdx = 0;
  const intervalId = window.setInterval(() => {
    if (!sharedCtx || sharedCtx.state !== 'running' || !lastMusicState.enabled) return;
    const now = sharedCtx.currentTime + 0.02;
    const weights = lastMusicState.stemWeights || { council: 1, march: 0, battle: 0 };

    // Слой 1: переборы горского пандура каждые 2 шага (комфортно для длинных сессий)
    if (weights.council > 0.05 && stepIdx % 2 === 0) {
      const noteIdx = COUNCIL_MELODY_IDX[(stepIdx / 2) % COUNCIL_MELODY_IDX.length];
      if (noteIdx >= 0) {
        schedulePandurPluck(sharedCtx, councilGain, DORIAN_PANDUR_HZ[noteIdx], now, 0.055);
      }
    }

    // Слой 2 (Марш): ритмичный доли (6/8 / марш) и походный бас
    if (weights.march > 0.05) {
      const beat = stepIdx % 4;
      if (beat === 0) {
        scheduleDoliHit(sharedCtx, marchGain, now, true, 0.13);
        const bassHz = MARCH_BASS_HZ[Math.floor(stepIdx / 4) % MARCH_BASS_HZ.length];
        schedulePandurPluck(sharedCtx, marchGain, bassHz * 2, now, 0.042);
      } else if (beat === 2) {
        scheduleDoliHit(sharedCtx, marchGain, now, false, 0.08);
      } else if (beat === 3) {
        scheduleDoliHit(sharedCtx, marchGain, now, false, 0.055);
      }
    }

    // Слой 3 (Бой): двойные боевые удары доли + квинтовый рог каждые 4 шага
    if (weights.battle > 0.05) {
      scheduleDoliHit(sharedCtx, battleGain, now, stepIdx % 2 === 0, stepIdx % 2 === 0 ? 0.14 : 0.09);
      if (stepIdx % 4 === 0) {
        const hFreq = BATTLE_HORN_HZ[Math.floor(stepIdx / 4) % BATTLE_HORN_HZ.length];
        scheduleBattleHornNote(sharedCtx, battleGain, hFreq, now, 0.72, 0.048);
      }
    }

    stepIdx = (stepIdx + 1) % 64;
  }, 340);

  adaptiveMusicRig = {
    ctx,
    musicBus,
    councilGain,
    marchGain,
    battleGain,
    intervalId
  };
  return adaptiveMusicRig;
}

function applyAdaptiveMusicGains() {
  if (!sharedCtx || sharedCtx.state !== 'running') return;
  const bus = getSharedAudioBus();
  if (!bus || bus.ctx.state !== 'running') return;
  const rig = ensureAdaptiveMusicRig(bus.ctx, bus.out);
  const now = bus.ctx.currentTime;
  const targetMaster = lastMusicState.enabled ? Math.max(0.0001, lastMusicState.musicGain * 0.75) : 0.0001;
  const w = lastMusicState.stemWeights || { council: 1, march: 0, battle: 0 };
  rig.musicBus.gain.setTargetAtTime(targetMaster, now, 0.45);
  rig.councilGain.gain.setTargetAtTime(Math.max(0.0001, w.council), now, 0.75);
  rig.marchGain.gain.setTargetAtTime(Math.max(0.0001, w.march), now, 0.75);
  rig.battleGain.gain.setTargetAtTime(Math.max(0.0001, w.battle), now, 0.65);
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

// Автономный диегетический эмбиент Кавказа (меняет акустику между 3D-Столом/Ущельем и палатами Совета)
export const syncCaucasianAmbient = ({
  enabled = true,
  activeTab = 'map',
  hasStorm = false,
  masterVolume = 0.85,
  ambientVolume = 0.75
} = {}) => {
  lastAmbientState = { enabled, activeTab, hasStorm, masterVolume, ambientVolume };
  bindGestureUnlockOnce();
  if (typeof window === 'undefined') return;

  try {
    if (!enabled) {
      if (ambientRig && sharedCtx && sharedCtx.state === 'running') {
        const now = sharedCtx.currentTime;
        ambientRig.windGain.gain.setTargetAtTime(0.0001, now, 0.25);
        ambientRig.bedGain.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      return;
    }

    // Не создаём контекст до первого жеста пользователя, если его ещё нет
    if (!sharedCtx) return;
    const bus = getSharedAudioBus();
    if (!bus || bus.ctx.state !== 'running') return;

    const rig = ensureAmbientRig(bus.ctx, bus.out);
    const now = bus.ctx.currentTime;
    const isOutdoorTheater =
      activeTab === 'map' || activeTab === 'siege' || activeTab === '3d_tactical';
    const vol = Math.max(0.0, Math.min(1.5, masterVolume * ambientVolume));

    const targetWind = isOutdoorTheater
      ? (hasStorm ? 0.042 : 0.024) * vol
      : 0.008 * vol;
    const targetBed = isOutdoorTheater
      ? (hasStorm ? 0.032 : 0.018) * vol
      : 0.014 * vol;
    const targetFreq = isOutdoorTheater ? (hasStorm ? 340 : 265) : 185;

    rig.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.6);
    rig.windGain.gain.setTargetAtTime(Math.max(0.0001, targetWind), now, 0.45);
    rig.bedGain.gain.setTargetAtTime(Math.max(0.0001, targetBed), now, 0.45);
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
      const bufLen = Math.floor(ctx.sampleRate * 0.85);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        const env = Math.sin((Math.PI * i) / bufLen);
        ch[i] = (Math.random() * 2 - 1) * env;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, now);
      bp.frequency.linearRampToValueAtTime(490, now + 0.42);
      bp.frequency.linearRampToValueAtTime(240, now + 0.84);
      bp.Q.setValueAtTime(4.0, now);
      const wGain = ctx.createGain();
      wGain.gain.setValueAtTime(0.18 * masterVol, now);
      wGain.gain.exponentialRampToValueAtTime(0.005, now + 0.84);
      noise.connect(bp);
      bp.connect(wGain);
      wGain.connect(out);
      noise.start(now);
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

  // 3. Бесшовный 3D-источник горной реки Койсу / лесного ручья Ичкерии (3.2 с)
  const wLen = Math.floor(ctx.sampleRate * 3.2);
  const wBuf = ctx.createBuffer(1, wLen, ctx.sampleRate);
  const wData = wBuf.getChannelData(0);
  let lowState = 0;
  for (let i = 0; i < wLen; i++) {
    const white = Math.random() * 2 - 1;
    lowState = (lowState + 0.065 * white) / 1.065;
    const edge = Math.min(1, i / 1600, (wLen - 1 - i) / 1600);
    const rapids = white * 0.26 * (0.72 + 0.28 * Math.sin((i / wLen) * Math.PI * 6));
    wData[i] = (lowState * 1.85 + rapids) * edge;
  }

  const riverSrc = ctx.createBufferSource();
  riverSrc.buffer = wBuf;
  riverSrc.loop = true;

  const riverFilter = ctx.createBiquadFilter();
  riverFilter.type = 'bandpass';
  riverFilter.frequency.setValueAtTime(620, ctx.currentTime);
  riverFilter.Q.setValueAtTime(0.85, ctx.currentTime);

  const riverPanner = ctx.createPanner();
  riverPanner.panningModel = 'HRTF';
  riverPanner.distanceModel = 'inverse';
  riverPanner.refDistance = 3.4;
  riverPanner.maxDistance = 52;
  riverPanner.rolloffFactor = 1.22;

  const riverGain = ctx.createGain();
  riverGain.gain.setValueAtTime(0.0001, ctx.currentTime);

  riverSrc.connect(riverFilter);
  riverFilter.connect(riverPanner);
  riverPanner.connect(riverGain);
  riverGain.connect(out);

  // 4. Атмосферный слой горного ливня / метели
  const precipSrc = ctx.createBufferSource();
  precipSrc.buffer = wBuf;
  precipSrc.loop = true;
  precipSrc.playbackRate.setValueAtTime(1.32, ctx.currentTime);

  const precipFilter = ctx.createBiquadFilter();
  precipFilter.type = 'bandpass';
  precipFilter.frequency.setValueAtTime(1750, ctx.currentTime);
  precipFilter.Q.setValueAtTime(0.95, ctx.currentTime);

  const precipGain = ctx.createGain();
  precipGain.gain.setValueAtTime(0.0001, ctx.currentTime);

  precipSrc.connect(precipFilter);
  precipFilter.connect(precipGain);
  precipGain.connect(out);

  // 5. Объёмный сезонный слой горного ветра и воя зимней метели (bandpass + LFO-порывы)
  const windSrc = ctx.createBufferSource();
  windSrc.buffer = wBuf;
  windSrc.loop = true;
  windSrc.playbackRate.setValueAtTime(0.62, ctx.currentTime);

  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.setValueAtTime(520, ctx.currentTime);
  windFilter.Q.setValueAtTime(2.0, ctx.currentTime);

  const windGustLfo = ctx.createOscillator();
  windGustLfo.type = 'sine';
  windGustLfo.frequency.setValueAtTime(0.17, ctx.currentTime);
  const windGustDepth = ctx.createGain();
  windGustDepth.gain.setValueAtTime(95, ctx.currentTime);
  windGustLfo.connect(windGustDepth);
  windGustDepth.connect(windFilter.frequency);

  const windGain = ctx.createGain();
  windGain.gain.setValueAtTime(0.0001, ctx.currentTime);

  windSrc.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(out);

  riverSrc.start();
  precipSrc.start();
  windSrc.start();
  windGustLfo.start();

  spatialRig = {
    ctx,
    canyonConvolver,
    forestConvolver,
    riverFilter,
    riverPanner,
    riverGain,
    precipFilter,
    precipGain,
    windFilter,
    windGain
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
  if (!spatialRig || !sharedCtx || sharedCtx.state !== 'running') return;
  try {
    const now = sharedCtx.currentTime;
    spatialRig.riverGain.gain.setTargetAtTime(0.0001, now, 0.18);
    spatialRig.precipGain.gain.setTargetAtTime(0.0001, now, 0.18);
    if (spatialRig.windGain) {
      spatialRig.windGain.gain.setTargetAtTime(0.0001, now, 0.22);
    }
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
    const vol = Math.max(0.1, Math.min(1.5, masterVolume));

    if (camera && camera.position) {
      const listener = bus.ctx.listener;
      const cx = camera.position.x || 0;
      const cy = camera.position.y || 0;
      const cz = camera.position.z || 0;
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

    if (riverPoint) {
      setNodePos3D(rig.riverPanner, riverPoint.x || 0, riverPoint.y || 1.1, riverPoint.z || 0, now);
      const baseRiverGain =
        (mode === 'gorge' ? 0.22 : mode === 'forest' ? 0.14 : 0.085) * weatherAudio.riverGainMult;
      const riverFreq = mode === 'gorge' ? 560 : 790;
      rig.riverFilter.frequency.setTargetAtTime(riverFreq, now, 0.25);
      rig.riverGain.gain.setTargetAtTime(baseRiverGain * vol, now, 0.18);
    } else {
      rig.riverGain.gain.setTargetAtTime(0.0001, now, 0.2);
    }

    rig.precipFilter.frequency.setTargetAtTime(weatherAudio.precipFreqHz, now, 0.3);
    rig.precipGain.gain.setTargetAtTime(weatherAudio.precipGain * vol, now, 0.25);

    if (rig.windFilter && rig.windGain) {
      rig.windFilter.frequency.setTargetAtTime(weatherAudio.windFreqHz, now, 0.35);
      rig.windFilter.Q.setTargetAtTime(weatherAudio.windQ, now, 0.35);
      rig.windGain.gain.setTargetAtTime(weatherAudio.windGain * vol, now, 0.3);
    }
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
  if (activeSpatialVoices >= 10) return;

  const nowMs = performance.now();
  const minGap =
    type === 'eagle_cry_3d'
      ? 4800
      : type === 'ricochet_3d'
      ? 260
      : type.startsWith('rifle_')
      ? 105
      : 115;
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
      panner.positionX.setValueAtTime(worldPos.x || 0, now);
      panner.positionY.setValueAtTime(worldPos.y || 0, now);
      panner.positionZ.setValueAtTime(worldPos.z || 0, now);
    } else if (panner.setPosition) {
      panner.setPosition(worldPos.x || 0, worldPos.y || 0, worldPos.z || 0);
    }

    const dryGain = ctx.createGain();
    const wetSend = ctx.createGain();
    const convolver = environment === 'forest' ? rig.forestConvolver : rig.canyonConvolver;

    panner.connect(dryGain);
    dryGain.connect(out);
    panner.connect(wetSend);
    wetSend.connect(convolver);

    activeSpatialVoices++;
    let cleaned = false;
    const releaseVoice = (delaySec) => {
      window.setTimeout(() => {
        if (cleaned) return;
        cleaned = true;
        activeSpatialVoices = Math.max(0, activeSpatialVoices - 1);
        try {
          panner.disconnect();
          dryGain.disconnect();
          wetSend.disconnect();
        } catch {
          // Узел уже отключён
        }
      }, Math.ceil(delaySec * 1000) + 80);
    };

    if (type === 'cannon_3d' || type === 'mortar_3d') {
      const isMortar = type === 'mortar_3d';
      dryGain.gain.setValueAtTime(0.76 * vol, now);
      wetSend.gain.setValueAtTime((isMortar ? 0.68 : 0.58) * vol, now);
      playStudioSampleIntoPanner(ctx, panner, type, {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(1.2, d + 0.45))
      });
      releaseVoice(3.1);
    } else if (type === 'explosion_3d' || type === 'camouflet_3d') {
      const isCamouflet = type === 'camouflet_3d';
      dryGain.gain.setValueAtTime((isCamouflet ? 0.86 : 0.78) * vol, now);
      wetSend.gain.setValueAtTime((isCamouflet ? 0.74 : 0.62) * vol, now);
      playStudioSampleIntoPanner(ctx, panner, type, {
        gainMult: 1.0,
        lowpassHz: isCamouflet ? 2400 : 0,
        onDuration: (d) => releaseVoice(Math.max(1.4, d + 0.45))
      });
      releaseVoice(3.3);
    } else if (type === 'rifle_murid_3d' || type === 'rifle_imperial_3d') {
      dryGain.gain.setValueAtTime(0.42 * vol, now);
      wetSend.gain.setValueAtTime(0.46 * vol, now);
      playStudioSampleIntoPanner(ctx, panner, type, {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(0.9, d + 0.35))
      });
      releaseVoice(2.0);
    } else if (type === 'ricochet_3d') {
      dryGain.gain.setValueAtTime(0.36 * vol, now);
      wetSend.gain.setValueAtTime(0.38 * vol, now);
      playStudioSampleIntoPanner(ctx, panner, 'ricochet_3d', {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(0.65, d + 0.3))
      });
      releaseVoice(1.3);
    } else if (type === 'felling_axes_3d') {
      dryGain.gain.setValueAtTime(0.66 * vol, now);
      wetSend.gain.setValueAtTime(0.44 * vol, now);
      playStudioSampleIntoPanner(ctx, panner, 'felling_axes_3d', {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(1.6, d + 0.4))
      });
      releaseVoice(3.2);
    } else if (type === 'dagger_charge_3d') {
      // Кинематографическая многослойная атака мюридов: боевой рог + сталь кинжалов + топот прорыва
      dryGain.gain.setValueAtTime(0.68 * vol, now);
      wetSend.gain.setValueAtTime(0.52 * vol, now);
      playStudioSampleIntoPanner(ctx, panner, 'horn', { delay: 0.0, gainMult: 0.82 });
      playStudioSampleIntoPanner(ctx, panner, 'blade', { delay: 0.12, gainMult: 0.88 });
      playStudioSampleIntoPanner(ctx, panner, 'gallop', { delay: 0.06, gainMult: 0.42, rateMult: 1.04 });
      releaseVoice(2.9);
    } else if (type === 'eagle_cry_3d') {
      dryGain.gain.setValueAtTime(0.28 * vol, now);
      wetSend.gain.setValueAtTime(0.48 * vol, now);
      playStudioSampleIntoPanner(ctx, panner, 'eagle_cry_3d', {
        gainMult: 1.0,
        onDuration: (d) => releaseVoice(Math.max(0.9, d + 0.45))
      });
      releaseVoice(1.9);
    } else {
      releaseVoice(0.1);
    }
  } catch {
    // Безопасное игнорирование ошибок WebAudio
  }
};
