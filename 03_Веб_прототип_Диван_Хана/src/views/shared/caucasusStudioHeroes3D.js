import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const STUDIO_HERO_URLS = {
  hero_shamil: './models/Hero_Shamil_Studio_v2.glb',
  hero_hadji_murat: './models/Hero_Hadji_Murat_Studio_v2.glb',
  hero_baysungur: './models/Hero_Baysungur_Studio_v2.glb',
  hero_murtazek: './models/Hero_Murtazek_Studio_v2.glb',
  cavalry_naib: './models/Hero_Murtazek_Studio_v2.glb'
};

const _gltfPromiseCache = new Map();
let _sharedLoader = null;

function getSharedLoader() {
  if (!_sharedLoader) {
    _sharedLoader = new GLTFLoader();
  }
  return _sharedLoader;
}

function isAlphaOrHairMaterial(mat, meshName = '') {
  const mn = (mat?.name || '').toLowerCase();
  const on = (meshName || '').toLowerCase();
  if (mat?.transparent || (mat?.alphaTest || 0) > 0) return true;
  return (
    mn.includes('hair') ||
    mn.includes('mane') ||
    mn.includes('tail') ||
    mn.includes('beard') ||
    mn.includes('fur') ||
    mn.includes('card') ||
    on.includes('hair') ||
    on.includes('mane') ||
    on.includes('tail') ||
    on.includes('beard')
  );
}

function tuneLoadedGltfMaterials(scene) {
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat) => {
      if (!mat) return;
      if ('clearcoat' in mat) mat.clearcoat = 0;
      if ('clearcoatRoughness' in mat) mat.clearcoatRoughness = 1;
      if (isAlphaOrHairMaterial(mat, obj.name)) {
        mat.side = THREE.DoubleSide;
        if (mat.alphaTest > 0) {
          mat.transparent = false;
          mat.depthWrite = true;
        }
      }
      mat.needsUpdate = true;
    });
  });
}

/**
 * Loads and caches a studio hero GLTF asset in browser environments.
 * Safe to import in Node/unit tests (does not touch window/fetch at import time).
 */
export function loadStudioHeroGltf(variantKey) {
  const url = STUDIO_HERO_URLS[variantKey];
  if (!url) {
    return Promise.reject(new Error(`Unknown studio hero variant: ${variantKey}`));
  }
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('loadStudioHeroGltf requires a browser environment'));
  }
  if (_gltfPromiseCache.has(url)) {
    return _gltfPromiseCache.get(url);
  }
  const loader = getSharedLoader();
  const promise = new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        if (gltf?.scene) {
          tuneLoadedGltfMaterials(gltf.scene);
        }
        resolve(gltf);
      },
      undefined,
      (err) => {
        _gltfPromiseCache.delete(url);
        reject(err);
      }
    );
  });
  _gltfPromiseCache.set(url, promise);
  return promise;
}

function findAnimationClip(clips, keyword) {
  if (!Array.isArray(clips) || clips.length === 0) return null;
  const kw = keyword.toLowerCase();
  return clips.find((c) => (c?.name || '').toLowerCase().includes(kw)) || null;
}

/**
 * Asynchronously clones and attaches a studio GLB hero model into `hostGroup`.
 * Returns a state handle synchronously for update/disposal lifecycle management.
 */
export function attachStudioHeroToGroup(
  hostGroup,
  variantKey,
  {
    castShadow = true,
    clippingPlanes = null,
    getPickUserData = null,
    onReady = null,
    onError = null
  } = {}
) {
  const state = {
    variantKey,
    hostGroup,
    model: null,
    mixer: null,
    idleAction: null,
    gallopAction: null,
    activeMode: 'idle',
    lastElapsed: null,
    phaseOffsetApplied: false,
    clonedMaterials: [],
    disposed: false,
    ready: false
  };

  if (!STUDIO_HERO_URLS[variantKey] || typeof window === 'undefined') {
    return state;
  }

  loadStudioHeroGltf(variantKey)
    .then((gltf) => {
      if (state.disposed || !gltf?.scene) return;

      const model = SkeletonUtils.clone(gltf.scene);
      // Голова коня в студийном GLB уже смотрит в +Z (как и процедурная конница и все сцены игры),
      // поэтому дополнительный разворот на 180° не нужен — иначе всадники едут задом наперёд.
      model.rotation.y = 0;
      model.scale.setScalar(0.92);
      model.position.y = -0.025;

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
        const idleClip = findAnimationClip(clips, 'idle') || clips[0];
        const gallopClip = findAnimationClip(clips, 'gallop') || idleClip;

        const idleAction = mixer.clipAction(idleClip);
        const gallopAction =
          gallopClip === idleClip ? idleAction : mixer.clipAction(gallopClip);

        idleAction.reset().setEffectiveWeight(1).play();
        if (gallopAction !== idleAction) {
          gallopAction.reset().setEffectiveWeight(0).play();
        }

        state.mixer = mixer;
        state.idleAction = idleAction;
        state.gallopAction = gallopAction;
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

export function updateStudioHeroState(
  state,
  { dt = null, elapsed = 0, phase = 0, moving = false, chargePulse = 0 } = {}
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
    const phaseJitter = Math.abs(phase % 1) * 1.6;
    if (phaseJitter > 0) {
      state.mixer.update(phaseJitter);
    }
  }

  const isCharging = chargePulse > 0.15;
  const useGallop = moving || isCharging;
  if (state.idleAction && state.gallopAction && state.idleAction !== state.gallopAction) {
    const targetMode = useGallop ? 'gallop' : 'idle';
    if (state.activeMode !== targetMode) {
      state.activeMode = targetMode;
      const fadeSec = isCharging ? 0.14 : 0.25;
      if (useGallop) {
        state.gallopAction.enabled = true;
        state.gallopAction.setEffectiveWeight(1);
        state.idleAction.crossFadeTo(state.gallopAction, fadeSec, false);
      } else {
        state.idleAction.enabled = true;
        state.idleAction.setEffectiveWeight(1);
        state.gallopAction.crossFadeTo(state.idleAction, fadeSec, false);
      }
    }
    state.gallopAction.timeScale = isCharging ? 1.25 : 1.0;
  }

  if (stepDt > 0) {
    state.mixer.update(stepDt);
  }
}

export function disposeStudioHeroState(state) {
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
  state.gallopAction = null;
  state.ready = false;
}
