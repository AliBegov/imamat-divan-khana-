import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const STUDIO_CONVOY_URLS = {
  imperial: './models/Convoy_Wagon_Imperial_Studio_v1.glb',
  imamat: './models/Convoy_Wagon_Imamat_Studio_v1.glb',
  murid: './models/Convoy_Wagon_Imamat_Studio_v1.glb'
};

const _convoyPromiseCache = new Map();
let _sharedConvoyLoader = null;

function getSharedConvoyLoader() {
  if (!_sharedConvoyLoader) {
    _sharedConvoyLoader = new GLTFLoader();
  }
  return _sharedConvoyLoader;
}

function isCardMaterial(mat, meshName = '') {
  const mn = (mat?.name || '').toLowerCase();
  const on = (meshName || '').toLowerCase();
  return Boolean(
    mat?.transparent ||
      (mat?.alphaTest || 0) > 0 ||
      mn.includes('cards') ||
      on.includes('cards') ||
      mn.includes('haircards') ||
      mn.includes('beardcards')
  );
}

function isCanopyMaterial(mat, meshName = '') {
  const mn = (mat?.name || '').toLowerCase();
  const on = (meshName || '').toLowerCase();
  return Boolean(
    mn.includes('canopy') ||
      on.includes('wagon_canopy')
  );
}

function tuneConvoyMaterials(scene) {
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
      if (isCanopyMaterial(mat, obj.name)) {
        mat.side = THREE.DoubleSide;
      }
      mat.needsUpdate = true;
    });
  });
}

/**
 * Loads and caches a studio convoy GLTF asset in browser environments.
 * Safe to import in Node unit tests (does not access window/fetch at import time).
 */
export function loadStudioConvoyGltf(variant = 'imperial') {
  const url = STUDIO_CONVOY_URLS[variant] || STUDIO_CONVOY_URLS.imperial;
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('loadStudioConvoyGltf requires a browser environment'));
  }
  if (_convoyPromiseCache.has(url)) {
    return _convoyPromiseCache.get(url);
  }
  const loader = getSharedConvoyLoader();
  const promise = new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        if (gltf?.scene) {
          tuneConvoyMaterials(gltf.scene);
        }
        resolve(gltf);
      },
      undefined,
      (err) => {
        _convoyPromiseCache.delete(url);
        reject(err);
      }
    );
  });
  _convoyPromiseCache.set(url, promise);
  return promise;
}

function findConvoyClip(clips, keyword) {
  if (!Array.isArray(clips) || clips.length === 0) return null;
  const kw = keyword.toLowerCase();
  return clips.find((c) => (c?.name || '').toLowerCase().includes(kw)) || null;
}

/**
 * Asynchronously clones and attaches a studio GLB convoy & twin draft horses into `hostGroup`.
 */
export function attachStudioConvoyToGroup(
  hostGroup,
  variant = 'imperial',
  {
    castShadow = true,
    clippingPlanes = null,
    includeDraftHorse = true,
    getPickUserData = null,
    onReady = null,
    onError = null
  } = {}
) {
  const state = {
    variant,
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

  loadStudioConvoyGltf(variant)
    .then((gltf) => {
      if (state.disposed || !gltf?.scene) return;

      const model = SkeletonUtils.clone(gltf.scene);
      // Blender -Y forward exports to glTF +Z forward, matching game convoy +Z forward axis.
      model.rotation.y = 0;
      model.scale.setScalar(0.50);
      model.position.set(0, 0, includeDraftHorse ? -0.18 : 0.42);

      const pickData = typeof getPickUserData === 'function' ? getPickUserData() : null;
      const hasClipping = Array.isArray(clippingPlanes) && clippingPlanes.length > 0;

      model.traverse((obj) => {
        if (pickData && typeof pickData === 'object') {
          obj.userData = { ...obj.userData, ...pickData };
        }
        const nm = obj.name || '';
        if (
          !includeDraftHorse &&
          (nm.startsWith('HorseL_') ||
            nm.startsWith('HorseR_') ||
            nm === 'Horse_Blinders' ||
            nm === 'Wagon_Pole_Oak')
        ) {
          obj.visible = false;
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
        const idleClip = findConvoyClip(clips, 'idle') || clips[0];
        const marchClip = findConvoyClip(clips, 'march');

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

export function updateStudioConvoyState(
  state,
  { dt = null, elapsed = 0, phase = 0, moving = false } = {}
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

  const desiredMode = moving && state.marchAction ? 'march' : 'idle';
  if (desiredMode !== state.activeMode && state.idleAction && state.marchAction) {
    const fromAction = state.activeMode === 'march' ? state.marchAction : state.idleAction;
    const toAction = desiredMode === 'march' ? state.marchAction : state.idleAction;
    toAction.enabled = true;
    toAction.reset().setEffectiveWeight(1).play();
    fromAction.crossFadeTo(toAction, 0.25, false);
    state.activeMode = desiredMode;
  }

  if (stepDt > 0) {
    state.mixer.update(stepDt);
  }
}

export function disposeStudioConvoyState(state) {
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
