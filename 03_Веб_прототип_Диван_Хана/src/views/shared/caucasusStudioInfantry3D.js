import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const STUDIO_INFANTRY_URLS = {
  murids: './models/Infantry_Murids_Studio_v1.glb',
  murid: './models/Infantry_Murids_Studio_v1.glb',
  imamat: './models/Infantry_Murids_Studio_v1.glb',
  imperial: './models/Infantry_Imperial_Jaegers_Studio_v1.glb'
};

const _infantryPromiseCache = new Map();
let _sharedInfantryLoader = null;

function getSharedInfantryLoader() {
  if (!_sharedInfantryLoader) {
    _sharedInfantryLoader = new GLTFLoader();
  }
  return _sharedInfantryLoader;
}

function isCardMaterial(mat, meshName = '') {
  const mn = (mat?.name || '').toLowerCase();
  const on = (meshName || '').toLowerCase();
  return Boolean(
    mat?.transparent ||
      (mat?.alphaTest || 0) > 0 ||
      mn.includes('cards') ||
      on.includes('cards') ||
      mn.includes('beardcards')
  );
}

function isBannerMaterial(mat, meshName = '') {
  const mn = (mat?.name || '').toLowerCase();
  const on = (meshName || '').toLowerCase();
  return Boolean(
    mn.includes('banner') ||
      on.includes('clothbanner') ||
      on.includes('banner')
  );
}

function tuneInfantryMaterials(scene) {
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      if (!mat) return;
      if ('clearcoat' in mat) mat.clearcoat = 0;
      if ('clearcoatRoughness' in mat) mat.clearcoatRoughness = 1;
      if (isCardMaterial(mat, obj.name)) {
        mat.side = THREE.DoubleSide;
        mat.alphaTest = Math.max(0.32, mat.alphaTest || 0.34);
        mat.transparent = false;
        mat.depthWrite = true;
      }
      if (isBannerMaterial(mat, obj.name)) {
        mat.side = THREE.DoubleSide;
      }
      mat.needsUpdate = true;
    });
  });
}

/**
 * Loads and caches a studio infantry GLTF asset in browser environments.
 * Safe to import in Node unit tests (does not access window/fetch at import time).
 */
export function loadStudioInfantryGltf(faction = 'imperial') {
  const url = STUDIO_INFANTRY_URLS[faction] || STUDIO_INFANTRY_URLS.imperial;
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('loadStudioInfantryGltf requires a browser environment'));
  }
  if (_infantryPromiseCache.has(url)) {
    return _infantryPromiseCache.get(url);
  }
  const loader = getSharedInfantryLoader();
  const promise = new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        if (gltf?.scene) {
          tuneInfantryMaterials(gltf.scene);
        }
        resolve(gltf);
      },
      undefined,
      (err) => {
        _infantryPromiseCache.delete(url);
        reject(err);
      }
    );
  });
  _infantryPromiseCache.set(url, promise);
  return promise;
}

function findInfantryClip(clips, keyword) {
  if (!Array.isArray(clips) || clips.length === 0) return null;
  const kw = keyword.toLowerCase();
  return clips.find((c) => (c?.name || '').toLowerCase().includes(kw)) || null;
}

/**
 * Asynchronously clones and attaches a studio GLB infantry vanguard into `hostGroup`.
 */
export function attachStudioInfantryToGroup(
  hostGroup,
  faction = 'imperial',
  {
    castShadow = true,
    clippingPlanes = null,
    getPickUserData = null,
    onReady = null,
    onError = null
  } = {}
) {
  const state = {
    faction,
    hostGroup,
    model: null,
    mixer: null,
    idleAction: null,
    marchAction: null,
    activeMode: 'idle',
    lastElapsed: null,
    phaseOffsetApplied: false,
    clonedMaterials: [],
    disposed: false,
    ready: false
  };

  if (typeof window === 'undefined') {
    return state;
  }

  loadStudioInfantryGltf(faction)
    .then((gltf) => {
      if (state.disposed || !gltf?.scene) return;

      const model = SkeletonUtils.clone(gltf.scene);
      // Blender -Y forward exports to glTF +Z forward, matching legacy +Z infantry columns.
      model.rotation.y = 0;
      model.scale.setScalar(0.84);
      model.position.y = 0;

      const pickData = typeof getPickUserData === 'function' ? getPickUserData() : null;
      const hasClipping = Array.isArray(clippingPlanes) && clippingPlanes.length > 0;

      model.traverse((obj) => {
        if (pickData && typeof pickData === 'object') {
          obj.userData = { ...obj.userData, ...pickData };
        }
        if (!obj.isMesh) return;
        obj.castShadow = castShadow;
        obj.receiveShadow = true;
        obj.frustumCulled = false;

        if (hasClipping && obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map((m) => {
              const cloned = m.clone();
              cloned.clippingPlanes = clippingPlanes;
              cloned.clipShadows = true;
              cloned.needsUpdate = true;
              state.clonedMaterials.push(cloned);
              return cloned;
            });
          } else {
            const cloned = obj.material.clone();
            cloned.clippingPlanes = clippingPlanes;
            cloned.clipShadows = true;
            cloned.needsUpdate = true;
            state.clonedMaterials.push(cloned);
            obj.material = cloned;
          }
        }
      });

      const clips = gltf.animations || [];
      if (clips.length > 0) {
        const mixer = new THREE.AnimationMixer(model);
        const idleClip = findInfantryClip(clips, 'idle') || clips[0];
        const marchClip = findInfantryClip(clips, 'march');

        const idleAction = mixer.clipAction(idleClip);
        idleAction.setLoop(THREE.LoopRepeat, Infinity);
        idleAction.reset().setEffectiveWeight(1).play();
        state.idleAction = idleAction;

        if (marchClip && marchClip !== idleClip) {
          const marchAction = mixer.clipAction(marchClip);
          marchAction.setLoop(THREE.LoopRepeat, Infinity);
          marchAction.enabled = false;
          state.marchAction = marchAction;
        }

        state.mixer = mixer;
      }

      state.model = model;
      state.ready = true;
      hostGroup.add(model);

      if (typeof onReady === 'function') {
        onReady(state);
      }
    })
    .catch((err) => {
      if (!state.disposed && typeof onError === 'function') {
        onError(err);
      }
    });

  return state;
}

export function updateStudioInfantryState(
  state,
  { dt = null, elapsed = 0, phase = 0, moving = false, volleyPulse = 0, chargePulse = 0 } = {}
) {
  if (!state || state.disposed || !state.ready || !state.mixer) return;

  let stepDt = 0;
  if (typeof dt === 'number' && Number.isFinite(dt)) {
    stepDt = Math.max(0, Math.min(dt, 0.1));
  } else if (state.lastElapsed === null) {
    stepDt = 0.016;
  } else {
    stepDt = Math.max(0, Math.min(elapsed - state.lastElapsed, 0.1));
  }
  state.lastElapsed = elapsed;

  if (!state.phaseOffsetApplied) {
    state.phaseOffsetApplied = true;
    const phaseJitter = Math.abs(phase % 1) * 1.4;
    if (phaseJitter > 0) {
      state.mixer.update(phaseJitter);
    }
  }

  const isCharging = chargePulse > 0.12;
  const isFiring = volleyPulse > 0.10;
  const desiredMode = (moving || isCharging) && state.marchAction ? 'march' : 'idle';
  if (desiredMode !== state.activeMode && state.idleAction && state.marchAction) {
    const fromAction = state.activeMode === 'march' ? state.marchAction : state.idleAction;
    const toAction = desiredMode === 'march' ? state.marchAction : state.idleAction;
    toAction.enabled = true;
    toAction.reset().setEffectiveWeight(1).play();
    fromAction.crossFadeTo(toAction, isCharging ? 0.12 : 0.25, false);
    state.activeMode = desiredMode;
  }

  if (state.marchAction) {
    state.marchAction.timeScale = isCharging ? 1.0 + Math.min(0.85, chargePulse * 0.72) : 1.0;
  }

  if (state.model) {
    let targetPitch = 0;
    let targetZ = 0;
    if (isCharging) {
      const surge = Math.sin(elapsed * 14.0 + phase) * 0.025;
      targetPitch = Math.min(0.18, chargePulse * 0.14);
      targetZ = Math.min(0.08, chargePulse * 0.05) + surge;
    } else if (isFiring) {
      targetPitch = -Math.min(0.10, volleyPulse * 0.08);
      targetZ = -Math.min(0.055, volleyPulse * 0.045);
    }
    const blend = Math.min(1, stepDt * 12.0 + 0.08);
    state.model.rotation.x += (targetPitch - state.model.rotation.x) * blend;
    state.model.position.z += (targetZ - state.model.position.z) * blend;
  }

  if (stepDt > 0) {
    state.mixer.update(stepDt);
  }
}

export function disposeStudioInfantryState(state) {
  if (!state || state.disposed) return;
  state.disposed = true;
  if (state.mixer) {
    state.mixer.stopAllAction();
    if (state.model) {
      state.mixer.uncacheRoot(state.model);
    }
    state.mixer = null;
  }
  if (state.model && state.model.parent) {
    state.model.parent.remove(state.model);
  }
  if (state.clonedMaterials.length > 0) {
    state.clonedMaterials.forEach((m) => m.dispose());
    state.clonedMaterials.length = 0;
  }
  state.model = null;
  state.idleAction = null;
  state.marchAction = null;
  state.ready = false;
}
