import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const STUDIO_FORTRESS_URLS = Object.freeze({
  tower: './models/Fortress_Vainakh_Tower_Studio_v1.glb',
  mosque: './models/Fortress_Salty_Mosque_Studio_v1.glb',
  imperial: './models/Fortress_Imperial_Bastion_Studio_v1.glb',
  capital: './models/Fortress_Imamat_Capital_Studio_v1.glb'
});

export const STUDIO_FORTRESS_SCALES = Object.freeze({
  tower: 0.36,
  mosque: 0.32,
  imperial: 0.315,
  capital: 0.32
});

const _fortressPromiseCache = new Map();
let _sharedFortressLoader = null;

function getSharedFortressLoader() {
  if (!_sharedFortressLoader) {
    _sharedFortressLoader = new GLTFLoader();
  }
  return _sharedFortressLoader;
}

function tuneFortressTemplateMaterials(scene) {
  scene.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      if (!mat) return;
      if ('clearcoat' in mat) mat.clearcoat = 0;
      if ('clearcoatRoughness' in mat) mat.clearcoatRoughness = 1;
      if ('specularIntensity' in mat) {
        mat.specularIntensity = Math.min(mat.specularIntensity ?? 0.35, 0.45);
      }
      mat.needsUpdate = true;
    });
  });
}

/**
 * Loads and caches a studio Caucasus architecture GLTF asset in browser environments.
 * Node-safe: never touches window/fetch at import time.
 */
export function loadStudioFortressGltf(variant = 'tower') {
  const url = STUDIO_FORTRESS_URLS[variant] || STUDIO_FORTRESS_URLS.tower;
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('loadStudioFortressGltf requires a browser environment'));
  }
  if (_fortressPromiseCache.has(url)) {
    return _fortressPromiseCache.get(url);
  }
  const loader = getSharedFortressLoader();
  const promise = new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        if (gltf?.scene) {
          tuneFortressTemplateMaterials(gltf.scene);
        }
        resolve(gltf);
      },
      undefined,
      (err) => {
        _fortressPromiseCache.delete(url);
        reject(err);
      }
    );
  });
  _fortressPromiseCache.set(url, promise);
  return promise;
}

const _seasonTurfAutumn = new THREE.Color('#b89c68');
const _seasonWinter = new THREE.Color('#d2dfeb');
const _seasonSpring = new THREE.Color('#a7c488');
const _seasonClear = new THREE.Color('#ffffff');
const _winNightColor = new THREE.Color('#fef08a');
const _winSunsetColor = new THREE.Color('#fde68a');
const _winWinterColor = new THREE.Color('#fcd34d');
const _winDayColor = new THREE.Color('#e2b878');

/**
 * Asynchronously clones and attaches a studio architecture GLB into `hostGroup`.
 * Returns a handle compatible with updateStudioFortressState & disposeStudioFortressState.
 */
export function attachStudioFortressToGroup(
  hostGroup,
  variant = 'tower',
  {
    scale = null,
    yOffset = -0.04,
    castShadow = true,
    clippingPlanes = null,
    getPickUserData = null,
    onReady = null,
    onError = null
  } = {}
) {
  const effScale = Number.isFinite(scale) ? scale : STUDIO_FORTRESS_SCALES[variant] || 0.32;
  const state = {
    variant,
    hostGroup,
    model: null,
    scale: effScale,
    yOffset,
    clonedMaterials: [],
    windowMats: [],
    turfMats: [],
    roofMats: [],
    flagAnchorPos: null,
    lastMoodKey: '',
    ready: false,
    disposed: false
  };

  if (typeof window === 'undefined' || !hostGroup) {
    return state;
  }

  loadStudioFortressGltf(variant)
    .then((gltf) => {
      if (state.disposed || !gltf?.scene) return;

      const model = gltf.scene.clone(true);
      model.scale.setScalar(effScale);
      model.position.set(0, yOffset, 0);

      const pickData = typeof getPickUserData === 'function' ? getPickUserData() : null;
      const hasClipping = Array.isArray(clippingPlanes) && clippingPlanes.length > 0;
      const clonedMatMap = new Map();

      model.traverse((obj) => {
        if (pickData && typeof pickData === 'object') {
          obj.userData = { ...obj.userData, ...pickData };
        }
        if (!obj.isMesh) return;
        obj.castShadow = castShadow;
        obj.receiveShadow = true;

        if (obj.material) {
          const srcList = Array.isArray(obj.material) ? obj.material : [obj.material];
          const nextList = srcList.map((srcMat) => {
            if (!srcMat) return srcMat;
            let cloned = clonedMatMap.get(srcMat);
            if (!cloned) {
              cloned = srcMat.clone();
              if (hasClipping) {
                cloned.clippingPlanes = clippingPlanes;
                cloned.clipShadows = true;
              }
              cloned.userData = {
                ...(cloned.userData || {}),
                baseColorHex: cloned.color ? `#${cloned.color.getHexString()}` : '#ffffff'
              };
              cloned.needsUpdate = true;
              clonedMatMap.set(srcMat, cloned);
              state.clonedMaterials.push(cloned);

              const mn = (cloned.name || '').toLowerCase();
              const on = (obj.name || '').toLowerCase();
              if (mn.includes('window') || on.includes('window')) {
                state.windowMats.push(cloned);
              } else if (mn.includes('turf') || on.includes('turf')) {
                state.turfMats.push(cloned);
              } else if (mn.includes('slate') || mn.includes('greeniron') || on.includes('slate') || on.includes('greeniron')) {
                state.roofMats.push(cloned);
              }
            }
            return cloned;
          });
          obj.material = Array.isArray(obj.material) ? nextList : nextList[0];
        }
      });

      const anchorObj = model.getObjectByName('FlagAnchor');
      let flagAnchorPos = null;
      if (anchorObj) {
        model.updateMatrixWorld(true);
        flagAnchorPos = anchorObj.position.clone().multiplyScalar(effScale);
        flagAnchorPos.y += yOffset;
      }

      hostGroup.add(model);
      state.model = model;
      state.flagAnchorPos = flagAnchorPos;
      state.ready = true;
      updateStudioFortressState(state, { timeOfDay: 'day', seasonPhase: 'summer' });

      if (typeof onReady === 'function') {
        onReady({ model, flagAnchorPos, state });
      }
    })
    .catch((err) => {
      if (!state.disposed && typeof onError === 'function') {
        onError(err);
      }
    });

  return state;
}

/**
 * Updates emissive window lantern glow & seasonal turf/roof palette on a loaded studio fortress GLB.
 */
export function updateStudioFortressState(state, { timeOfDay = 'day', seasonPhase = 'summer' } = {}) {
  if (!state || state.disposed || !state.ready) return;
  const moodKey = `${timeOfDay}|${seasonPhase}`;
  if (state.lastMoodKey === moodKey) return;
  state.lastMoodKey = moodKey;

  const isNight = timeOfDay === 'night';
  const isSunset = timeOfDay === 'sunset' || timeOfDay === 'dawn';
  const isWinter = seasonPhase === 'winter';

  const winIntensity = isNight ? (isWinter ? 1.85 : 1.65) : isSunset ? 1.05 : isWinter ? 0.65 : 0.22;
  const winEmColor = isNight ? _winNightColor : isSunset ? _winSunsetColor : isWinter ? _winWinterColor : _winDayColor;

  for (let i = 0; i < state.windowMats.length; i++) {
    const m = state.windowMats[i];
    if (m.emissive) m.emissive.copy(winEmColor);
    m.emissiveIntensity = winIntensity;
  }

  const turfTint = isWinter
    ? _seasonWinter
    : seasonPhase === 'autumn'
      ? _seasonTurfAutumn
      : seasonPhase === 'spring'
        ? _seasonSpring
        : _seasonClear;
  for (let i = 0; i < state.turfMats.length; i++) {
    const m = state.turfMats[i];
    if (m.color) m.color.copy(turfTint);
  }

  const roofTint = isWinter ? _seasonWinter : _seasonClear;
  for (let i = 0; i < state.roofMats.length; i++) {
    const m = state.roofMats[i];
    if (m.color) m.color.copy(roofTint);
  }
}

/**
 * Removes the studio fortress model from its host group and disposes cloned materials.
 */
export function disposeStudioFortressState(state) {
  if (!state || state.disposed) return;
  state.disposed = true;
  if (state.model && state.hostGroup) {
    state.hostGroup.remove(state.model);
  }
  if (Array.isArray(state.clonedMaterials)) {
    state.clonedMaterials.forEach((m) => m?.dispose?.());
    state.clonedMaterials.length = 0;
  }
  state.windowMats.length = 0;
  state.turfMats.length = 0;
  state.roofMats.length = 0;
  state.model = null;
}
