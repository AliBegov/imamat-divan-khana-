import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const STUDIO_ARTILLERY_URLS = {
  imamat: './models/Artillery_Unicorn_Imamat_Studio_v1.glb',
  murid: './models/Artillery_Unicorn_Imamat_Studio_v1.glb',
  imperial: './models/Artillery_Unicorn_Imperial_Studio_v1.glb'
};

const _artilleryPromiseCache = new Map();
let _sharedArtilleryLoader = null;

function getSharedArtilleryLoader() {
  if (!_sharedArtilleryLoader) {
    _sharedArtilleryLoader = new GLTFLoader();
  }
  return _sharedArtilleryLoader;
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

function tuneArtilleryMaterials(scene) {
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
      mat.needsUpdate = true;
    });
  });
}

/**
 * Loads and caches a studio artillery GLTF asset in browser environments.
 * Safe to import in Node unit tests (does not access window/fetch at import time).
 */
export function loadStudioArtilleryGltf(variant = 'imperial') {
  const url = STUDIO_ARTILLERY_URLS[variant] || STUDIO_ARTILLERY_URLS.imperial;
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('loadStudioArtilleryGltf requires a browser environment'));
  }
  if (_artilleryPromiseCache.has(url)) {
    return _artilleryPromiseCache.get(url);
  }
  const loader = getSharedArtilleryLoader();
  const promise = new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        if (gltf?.scene) {
          tuneArtilleryMaterials(gltf.scene);
        }
        resolve(gltf);
      },
      undefined,
      (err) => {
        _artilleryPromiseCache.delete(url);
        reject(err);
      }
    );
  });
  _artilleryPromiseCache.set(url, promise);
  return promise;
}

function findArtilleryClip(clips, keyword) {
  if (!Array.isArray(clips) || clips.length === 0) return null;
  const kw = keyword.toLowerCase();
  return clips.find((c) => (c?.name || '').toLowerCase().includes(kw)) || null;
}

/**
 * Asynchronously clones and attaches a studio GLB artillery battery into `hostGroup`.
 */
export function attachStudioArtilleryToGroup(
  hostGroup,
  variant = 'imperial',
  {
    castShadow = true,
    clippingPlanes = null,
    includeAmmoChest = true,
    includeCrew = true,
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
    recoilAction: null,
    lastRecoil: 0,
    recoilPlaying: false,
    lastElapsed: null,
    phaseOffsetApplied: false,
    clonedMaterials: [],
    disposed: false,
    ready: false
  };

  if (typeof window === 'undefined') {
    return state;
  }

  loadStudioArtilleryGltf(variant)
    .then((gltf) => {
      if (state.disposed || !gltf?.scene) return;

      const model = SkeletonUtils.clone(gltf.scene);
      // Blender -Y muzzle exports to glTF +Z forward, matching legacy cannon +Z forward axis.
      model.rotation.y = 0;
      model.scale.setScalar(0.82);
      model.position.y = 0;

      const pickData = typeof getPickUserData === 'function' ? getPickUserData() : null;
      const hasClipping = Array.isArray(clippingPlanes) && clippingPlanes.length > 0;

      model.traverse((obj) => {
        if (pickData && typeof pickData === 'object') {
          obj.userData = { ...obj.userData, ...pickData };
        }
        const nm = obj.name || '';
        if (!includeAmmoChest && nm.startsWith('AmmoChest_')) {
          obj.visible = false;
        }
        if (!includeCrew && nm.startsWith('Crew_')) {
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
        const idleClip = findArtilleryClip(clips, 'idle') || clips[0];
        const recoilClip = findArtilleryClip(clips, 'recoil');

        const idleAction = mixer.clipAction(idleClip);
        idleAction.reset().setEffectiveWeight(1).play();
        state.idleAction = idleAction;

        if (recoilClip && recoilClip !== idleClip) {
          const recoilAction = mixer.clipAction(recoilClip);
          recoilAction.setLoop(THREE.LoopOnce, 1);
          recoilAction.clampWhenFinished = false;
          recoilAction.enabled = false;
          state.recoilAction = recoilAction;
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

export function updateStudioArtilleryState(
  state,
  { dt = null, elapsed = 0, phase = 0, moving = false, recoil = 0 } = {}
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

  if (state.recoilAction && state.idleAction) {
    if (recoil > 0.15 && state.lastRecoil <= 0.15) {
      state.recoilPlaying = true;
      state.recoilAction.enabled = true;
      state.recoilAction.reset().setEffectiveWeight(1).play();
      state.idleAction.crossFadeTo(state.recoilAction, 0.08, false);
    } else if (
      state.recoilPlaying &&
      recoil <= 0.05 &&
      !state.recoilAction.isRunning()
    ) {
      state.recoilPlaying = false;
      state.idleAction.enabled = true;
      state.idleAction.reset().setEffectiveWeight(1).play();
      state.recoilAction.crossFadeTo(state.idleAction, 0.25, false);
    }
  }
  state.lastRecoil = recoil;

  if (stepDt > 0) {
    state.mixer.update(stepDt);
  }
}

export function disposeStudioArtilleryState(state) {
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
  state.recoilAction = null;
  state.ready = false;
}
