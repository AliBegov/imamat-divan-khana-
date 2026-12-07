import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  createHeroTreeShowcaseAsset,
  createCedarFoliageTextures,
  createWalnutFoliageTextures
} from './views/shared/caucasusHeroTrees3D.js';
import {
  createBeechFoliageAtlasTexture,
  createConiferBoughAtlasTexture,
  createRealisticBeechCanopyGeometry,
  createRealisticConiferGeometry,
  createRealisticTrunkGeometry,
  createFoliageCardMaterial
} from './views/shared/caucasusFoliageAndUnits3D.js';
import { createBarkPbrMaterials } from './views/shared/caucasusPhotorealNature3D.js';

const container = document.getElementById('viewport');
const statCedarEl = document.getElementById('stat-cedar');
const statWalnutEl = document.getElementById('stat-walnut');
const atlasPanel = document.getElementById('atlas-panel');
const speciesTagsEl = document.getElementById('species-tags');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#8ea0ae', 0.018);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.08, 180);
camera.position.set(0.0, 2.55, 6.8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 0.9;
controls.maxDistance = 18.0;
controls.target.set(0, 1.38, 0);

// ============================================================================
// ПРОЦЕДУРНОЕ КАВКАЗСКОЕ НЕБО + PMREM IBL ДЛЯ ЕСТЕСТВЕННЫХ БЛИКОВ НА ЛИСТВЕ
// ============================================================================
const skyUniforms = {
  uTopColor: { value: new THREE.Color('#285587') },
  uMidColor: { value: new THREE.Color('#7ca3c4') },
  uHorizonColor: { value: new THREE.Color('#e6d2b5') },
  uGroundColor: { value: new THREE.Color('#3b4636') },
  uSunDir: { value: new THREE.Vector3(0.62, 0.44, 0.65).normalize() },
  uSunColor: { value: new THREE.Color('#ffebc4') }
};

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: skyUniforms,
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uTopColor;
    uniform vec3 uMidColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uGroundColor;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      float h = clamp(d.y, -1.0, 1.0);
      vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, max(0.0, h)));
      col = mix(col, uTopColor, smoothstep(0.24, 0.85, max(0.0, h)));
      col = mix(uGroundColor, col, smoothstep(-0.18, 0.02, h));
      float sunCos = max(0.0, dot(d, normalize(uSunDir)));
      col += uSunColor * (pow(sunCos, 16.0) * 0.34 + pow(sunCos, 240.0) * 1.45);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
});

const skyDome = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 20), skyMat);
scene.add(skyDome);

const pmremGen = new THREE.PMREMGenerator(renderer);
let envTarget = null;
function rebuildSkyEnvironment() {
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 14), skyMat);
  envScene.add(envSky);
  const nextTarget = pmremGen.fromScene(envScene, 0.03);
  if (envTarget) envTarget.dispose();
  envTarget = nextTarget;
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.72;
  envSky.geometry.dispose();
}

// ============================================================================
// СВЕТ (СОЛНЦЕ + ПОЛУСФЕРА НЕБА + КОНТРОВЫЙ ОРЕОЛ ДЛЯ SSS)
// ============================================================================
const sunLight = new THREE.DirectionalLight('#fff0d2', 2.85);
sunLight.position.set(7.5, 6.2, 7.8);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 1.0;
sunLight.shadow.camera.far = 28.0;
sunLight.shadow.camera.left = -6.5;
sunLight.shadow.camera.right = 6.5;
sunLight.shadow.camera.top = 6.5;
sunLight.shadow.camera.bottom = -4.5;
sunLight.shadow.bias = -0.00055;
sunLight.shadow.normalBias = 0.02;
scene.add(sunLight);

const hemiLight = new THREE.HemisphereLight('#a8c8e8', '#424730', 0.92);
scene.add(hemiLight);

const rimLight = new THREE.DirectionalLight('#cbe0ff', 0.58);
rimLight.position.set(-6.5, 4.2, -6.0);
scene.add(rimLight);

// ============================================================================
// КАВКАЗСКИЙ ГОРНЫЙ ПОДИУМ (ПОЧВА, МОХ, ИЗВЕСТНЯКОВЫЕ ВАЛУНЫ, ПУЧКИ ТРАВЫ)
// ============================================================================
function buildGroundTextures() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const dd = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + dd) * ux * uy;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const n1 = noise(u * 12, v * 12);
      const n2 = noise(u * 28 + 3.1, v * 28 + 1.7);
      const n3 = noise(u * 64, v * 64);
      const m = n1 * 0.55 + n2 * 0.30 + n3 * 0.15;
      const moss = Math.max(0, Math.min(1, (n1 - 0.35) * 2.1));
      const r = Math.round(78 + m * 46 - moss * 14);
      const g = Math.round(88 + m * 44 + moss * 22);
      const b = Math.round(58 + m * 24 - moss * 12);
      const o = (y * size + x) * 4;
      d[o] = Math.max(20, Math.min(240, r));
      d[o + 1] = Math.max(24, Math.min(240, g));
      d[o + 2] = Math.max(18, Math.min(220, b));
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = 8;
  return tex;
}

const groundTex = buildGroundTextures();
const groundGeo = new THREE.PlaneGeometry(76, 76, 96, 96);
groundGeo.rotateX(-Math.PI * 0.5);
const gPos = groundGeo.attributes.position;
const gUv = groundGeo.attributes.uv;
for (let i = 0; i < gPos.count; i++) {
  const gx = gPos.getX(i);
  const gz = gPos.getZ(i);
  const r = Math.hypot(gx, gz);
  const rim = Math.max(0, r - 6.0);
  const hills =
    rim > 0
      ? (Math.sin(gx * 0.14 + 0.6) * Math.cos(gz * 0.12 - 0.3) * 0.65 +
          Math.sin(gx * 0.27 - gz * 0.19) * 0.35 +
          0.35) *
        Math.min(5.2, rim * 0.16)
      : 0;
  const micro = Math.sin(gx * 1.15 + gz * 0.85) * 0.025 * Math.min(1, r * 0.3);
  gPos.setY(i, hills + micro);
  gUv.setXY(i, gx * 0.16, gz * 0.16);
}
groundGeo.computeVertexNormals();
const groundMat = new THREE.MeshStandardMaterial({
  map: groundTex,
  roughness: 0.94,
  metalness: 0.0
});
const groundMesh = new THREE.Mesh(groundGeo, groundMat);
groundMesh.receiveShadow = true;
scene.add(groundMesh);

// Деликатные естественные пучки горного разнотравья у подножия корней и камней (без колец)
function addRootGrassTufts() {
  const bladeGeo = new THREE.PlaneGeometry(0.036, 0.14, 1, 2);
  bladeGeo.translate(0, 0.07, 0);
  const bp = bladeGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const y = bp.getY(i);
    if (y > 0.11) bp.setX(i, bp.getX(i) * 0.12);
    bp.setZ(i, y * y * 1.4);
  }
  bladeGeo.computeVertexNormals();
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#6e8446',
    roughness: 0.88,
    side: THREE.DoubleSide
  });
  const count = 480;
  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, count);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const hash1 = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };
  for (let i = 0; i < count; i++) {
    const gx = (hash1(i * 3.17 + 1.1) - 0.5) * 9.6;
    const gz = (hash1(i * 7.43 + 2.9) - 0.5) * 7.2;
    const ang = hash1(i * 11.31 + 5.7) * Math.PI * 2;
    dummy.position.set(gx, 0.0, gz);
    dummy.rotation.set(
      (hash1(i * 5.23) - 0.5) * 0.45,
      ang,
      (hash1(i * 9.71) - 0.5) * 0.35
    );
    const sc = 0.55 + hash1(i * 13.19) * 0.85;
    dummy.scale.set(sc, sc * (0.75 + hash1(i * 17.3) * 0.5), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.23 + (hash1(i * 19.7) - 0.5) * 0.06, 0.30, 0.28 + hash1(i * 23.1) * 0.12);
    grassInst.setColorAt(i, col);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.receiveShadow = true;
  scene.add(grassInst);
}
addRootGrassTufts();

// Несколько горных известняковых камней у подножия для масштаба и опоры корней
const rockMat = new THREE.MeshStandardMaterial({ color: '#7d7a72', roughness: 0.9, metalness: 0.02 });
const rockCoords = [
  [-2.35, 0.06, 0.62, 0.34, 0.18, 0.26, 0.4],
  [-1.02, 0.05, -0.58, 0.28, 0.14, 0.22, 1.2],
  [2.52, 0.07, 0.52, 0.38, 0.20, 0.30, 2.1],
  [0.95, 0.05, 0.72, 0.24, 0.12, 0.20, 0.9],
  [0.05, 0.05, -0.82, 0.32, 0.15, 0.24, 1.8]
];
rockCoords.forEach(([x, y, z, sx, sy, sz, ry]) => {
  const rg = new THREE.DodecahedronGeometry(1, 1);
  const rp = rg.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const k = 0.85 + Math.sin(rp.getX(i) * 4.3 + rp.getY(i) * 3.1) * 0.16;
    rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k, rp.getZ(i) * k);
  }
  rg.computeVertexNormals();
  const rm = new THREE.Mesh(rg, rockMat);
  rm.position.set(x, y, z);
  rm.scale.set(sx, sy, sz);
  rm.rotation.y = ry;
  rm.castShadow = true;
  rm.receiveShadow = true;
  scene.add(rm);
});

// ============================================================================
// ГЕРОЙСКИЕ ДЕРЕВЬЯ (НОВЫЙ КАВКАЗСКИЙ КЕДР + НОВЫЙ ГРЕЦКИЙ ОРЕХ) + СРАВНЕНИЕ «БЫЛО»
// ============================================================================
const heroGroup = new THREE.Group();
scene.add(heroGroup);

let cedarAsset = null;
let walnutAsset = null;
let currentVariant = 0;
let skeletonOnly = false;
let compareMode = false;

const legacyGroup = new THREE.Group();
legacyGroup.visible = false;
scene.add(legacyGroup);

function buildLegacyComparisonTrees() {
  const oldBark = createBarkPbrMaterials();
  const oldPineAtlas = createConiferBoughAtlasTexture();
  const oldBeechAtlas = createBeechFoliageAtlasTexture();

  const oldPineTrunk = new THREE.Mesh(createRealisticTrunkGeometry({ isPine: true }), oldBark.pineBarkMat);
  const oldPineCrown = new THREE.Mesh(
    createRealisticConiferGeometry(),
    createFoliageCardMaterial({ map: oldPineAtlas, isPine: true, windStrength: 0.015 })
  );
  oldPineCrown.material.color.set('#385b35');
  oldPineTrunk.castShadow = true;
  oldPineCrown.castShadow = true;
  const oldPine = new THREE.Group();
  oldPine.add(oldPineTrunk, oldPineCrown);
  oldPine.position.set(-2.95, 0, -0.2);
  oldPine.scale.setScalar(1.38);

  const oldBeechTrunk = new THREE.Mesh(createRealisticTrunkGeometry({ isPine: false }), oldBark.beechBarkMat);
  const oldBeechCrown = new THREE.Mesh(
    createRealisticBeechCanopyGeometry(),
    createFoliageCardMaterial({ map: oldBeechAtlas, isPine: false, windStrength: 0.02 })
  );
  oldBeechCrown.material.color.set('#5e8f42');
  oldBeechTrunk.castShadow = true;
  oldBeechCrown.castShadow = true;
  const oldBeech = new THREE.Group();
  oldBeech.add(oldBeechTrunk, oldBeechCrown);
  oldBeech.position.set(1.05, 0, -0.2);
  oldBeech.scale.setScalar(1.38);

  legacyGroup.add(oldPine, oldBeech);
}
buildLegacyComparisonTrees();

function spawnHeroTrees(variant = 0) {
  if (cedarAsset) {
    heroGroup.remove(cedarAsset.group);
    cedarAsset.dispose();
  }
  if (walnutAsset) {
    heroGroup.remove(walnutAsset.group);
    walnutAsset.dispose();
  }

  const sunDir = sunLight.position.clone().normalize();
  cedarAsset = createHeroTreeShowcaseAsset({ species: 'cedar', variant, scale: 1.38, sunDirection: sunDir });
  walnutAsset = createHeroTreeShowcaseAsset({ species: 'walnut', variant, scale: 1.38, sunDirection: sunDir });

  updateLayoutPositions();
  cedarAsset.foliageMesh.visible = !skeletonOnly;
  walnutAsset.foliageMesh.visible = !skeletonOnly;
  heroGroup.add(cedarAsset.group, walnutAsset.group);

  statCedarEl.textContent = `${cedarAsset.stats.trunkTris.toLocaleString('ru-RU')} ствол + ${cedarAsset.stats.foliageTris.toLocaleString('ru-RU')} хвоя (${cedarAsset.stats.totalTris.toLocaleString('ru-RU')} △)`;
  statWalnutEl.textContent = `${walnutAsset.stats.trunkTris.toLocaleString('ru-RU')} ствол + ${walnutAsset.stats.foliageTris.toLocaleString('ru-RU')} листва (${walnutAsset.stats.totalTris.toLocaleString('ru-RU')} △)`;
}

function updateLayoutPositions() {
  if (!cedarAsset || !walnutAsset) return;
  if (compareMode) {
    // [Старая ель -2.95] [НОВЫЙ КЕДР -1.15] | [Старый бук +1.05] [НОВЫЙ ОРЕХ +2.95]
    cedarAsset.group.position.set(-1.10, 0, 0.25);
    walnutAsset.group.position.set(3.05, 0, 0.25);
    legacyGroup.visible = true;
    speciesTagsEl.innerHTML = `
      <div class="sp-pill">❌ Было: старая ель → ✅ <b>Новый Кавказский кедр</b></div>
      <div class="sp-pill">❌ Было: старый бук → ✅ <b>Новый Грецкий орех</b></div>
    `;
  } else {
    cedarAsset.group.position.set(-1.62, 0, 0);
    walnutAsset.group.position.set(1.62, 0, 0);
    legacyGroup.visible = false;
    speciesTagsEl.innerHTML = `
      <div class="sp-pill">🌲 Кавказский кедр / сосна <span>Pinus kochiana / Cedrus</span></div>
      <div class="sp-pill">🌳 Кавказский грецкий орех <span>Juglans regia</span></div>
    `;
  }
}

// ============================================================================
// ПРЕСЕТЫ КАМЕРЫ, СВЕТА, СЕЗОНОВ И АТЛАСОВ 1024²
// ============================================================================
const LIGHT_PRESETS = {
  golden: {
    sunPos: [7.8, 5.2, 7.6],
    sunColor: '#ffdfb0',
    sunInt: 3.15,
    hemiSky: '#98bbe0',
    hemiGnd: '#48402e',
    hemiInt: 0.86,
    rimColor: '#9ec4f0',
    rimInt: 0.62,
    top: '#244d7e',
    mid: '#799ec2',
    horizon: '#eccaa0',
    fog: '#b2b4b2',
    exposure: 1.08
  },
  noon: {
    sunPos: [5.0, 10.5, 6.2],
    sunColor: '#fff8ec',
    sunInt: 2.95,
    hemiSky: '#b7d6f5',
    hemiGnd: '#485236',
    hemiInt: 1.02,
    rimColor: '#d2e6ff',
    rimInt: 0.45,
    top: '#215da0',
    mid: '#7db1dc',
    horizon: '#dce8f2',
    fog: '#b8cad8',
    exposure: 1.02
  },
  mist: {
    sunPos: [8.4, 3.6, -5.8],
    sunColor: '#ffdcb4',
    sunInt: 2.55,
    hemiSky: '#b5c8d8',
    hemiGnd: '#3e4738',
    hemiInt: 1.06,
    rimColor: '#ffe3bf',
    rimInt: 0.72,
    top: '#4e6c88',
    mid: '#9db1c0',
    horizon: '#dfdcd2',
    fog: '#bcc7cc',
    exposure: 1.08
  },
  overcast: {
    sunPos: [4.2, 8.8, 4.8],
    sunColor: '#e4ecf4',
    sunInt: 1.55,
    hemiSky: '#c6d2dc',
    hemiGnd: '#474c3d',
    hemiInt: 1.38,
    rimColor: '#c8d6e4',
    rimInt: 0.48,
    top: '#6b7c8c',
    mid: '#9ba8b4',
    horizon: '#cfd6dc',
    fog: '#bac4cc',
    exposure: 1.04
  }
};

function applyLightPreset(id) {
  const p = LIGHT_PRESETS[id] || LIGHT_PRESETS.golden;
  sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
  sunLight.color.set(p.sunColor);
  sunLight.intensity = p.sunInt;
  hemiLight.color.set(p.hemiSky);
  hemiLight.groundColor.set(p.hemiGnd);
  hemiLight.intensity = p.hemiInt;
  rimLight.color.set(p.rimColor);
  rimLight.intensity = p.rimInt;

  skyUniforms.uTopColor.value.set(p.top);
  skyUniforms.uMidColor.value.set(p.mid);
  skyUniforms.uHorizonColor.value.set(p.horizon);
  skyUniforms.uSunDir.value.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]).normalize();
  skyUniforms.uSunColor.value.set(p.sunColor);
  scene.fog.color.set(p.fog);
  renderer.toneMappingExposure = p.exposure;
  rebuildSkyEnvironment();

  document.querySelectorAll('[data-light]').forEach((b) => b.classList.toggle('active', b.dataset.light === id));
}

const SEASON_STATE = { id: 'summer', autumnMix: 0.0, snowMix: 0.0 };
function applySeason(id) {
  SEASON_STATE.id = id;
  if (id === 'autumn') {
    SEASON_STATE.autumnMix = 1.0;
    SEASON_STATE.snowMix = 0.0;
    groundMat.color.set('#b89f78');
  } else if (id === 'winter') {
    SEASON_STATE.autumnMix = 0.25;
    SEASON_STATE.snowMix = 1.0;
    groundMat.color.set('#d5dee8');
  } else {
    SEASON_STATE.autumnMix = 0.0;
    SEASON_STATE.snowMix = 0.0;
    groundMat.color.set('#ffffff');
  }
  document.querySelectorAll('[data-season]').forEach((b) => b.classList.toggle('active', b.dataset.season === id));
}

const CAM_PRESETS = {
  duo: { pos: [0.0, 2.38, 6.75], target: [0.0, 1.56, 0.0], compare: false },
  cedar: { pos: [-1.62, 2.15, 4.35], target: [-1.62, 1.66, 0.0], compare: false },
  walnut: { pos: [1.62, 2.02, 4.45], target: [1.62, 1.50, 0.0], compare: false },
  bark: { pos: [0.0, 1.28, 3.35], target: [0.0, 0.96, 0.0], compare: false },
  macro: { pos: [0.92, 2.08, 2.15], target: [1.55, 1.72, 0.15], compare: false },
  top: { pos: [0.0, 6.95, 3.85], target: [0.0, 1.25, 0.0], compare: false },
  compare: { pos: [0.1, 2.38, 8.25], target: [0.1, 1.48, 0.0], compare: true }
};

function applyCamPreset(id) {
  const c = CAM_PRESETS[id] || CAM_PRESETS.duo;
  compareMode = Boolean(c.compare);
  updateLayoutPositions();
  camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
  controls.target.set(c.target[0], c.target[1], c.target[2]);
  controls.update();
  document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('active', b.dataset.cam === id));
}

// Заполняем превью сгенерированных 1024×1024 ботанических атласов и карт нормалей
function populateAtlasPreviews() {
  const cTex = createCedarFoliageTextures();
  const wTex = createWalnutFoliageTextures();
  const items = [
    { label: 'Хвоя кедра (1024² Albedo)', src: cTex.map.image.toDataURL('image/png') },
    { label: 'Хвоя кедра (1024² Normal)', src: cTex.normalMap.image.toDataURL('image/png') },
    { label: 'Лист ореха (1024² Albedo)', src: wTex.map.image.toDataURL('image/png') },
    { label: 'Лист ореха (1024² Normal)', src: wTex.normalMap.image.toDataURL('image/png') }
  ];
  atlasPanel.innerHTML = items
    .map((it) => `<div class="atlas-box"><img src="${it.src}" alt="${it.label}" /><small>${it.label}</small></div>`)
    .join('');
  cTex.dispose();
  wTex.dispose();
}

// Привязка кнопок HUD
document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => applyCamPreset(btn.dataset.cam));
});
document.querySelectorAll('[data-light]').forEach((btn) => {
  btn.addEventListener('click', () => applyLightPreset(btn.dataset.light));
});
document.querySelectorAll('[data-season]').forEach((btn) => {
  btn.addEventListener('click', () => applySeason(btn.dataset.season));
});

const btnVariant = document.getElementById('btn-variant');
btnVariant.addEventListener('click', () => {
  currentVariant = (currentVariant + 1) % 3;
  btnVariant.textContent = `Вариант #${currentVariant + 1}`;
  spawnHeroTrees(currentVariant);
});

const btnSkeleton = document.getElementById('btn-skeleton');
btnSkeleton.addEventListener('click', () => {
  skeletonOnly = !skeletonOnly;
  btnSkeleton.classList.toggle('active', skeletonOnly);
  if (cedarAsset) cedarAsset.foliageMesh.visible = !skeletonOnly;
  if (walnutAsset) walnutAsset.foliageMesh.visible = !skeletonOnly;
});

const btnAtlas = document.getElementById('btn-atlas');
let atlasBuilt = false;
btnAtlas.addEventListener('click', () => {
  if (!atlasBuilt) {
    populateAtlasPreviews();
    atlasBuilt = true;
  }
  const vis = atlasPanel.classList.toggle('visible');
  btnAtlas.classList.toggle('active', vis);
});

const windSlider = document.getElementById('wind-slider');

// Инициализация
applyLightPreset('golden');
applySeason('summer');
spawnHeroTrees(0);
applyCamPreset('duo');

let elapsed = 0;
let lastTs = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  elapsed += dt;
  const wind = Number(windSlider.value || 0.7) * 0.045;
  const sunDir = sunLight.position.clone().normalize();
  cedarAsset?.update(elapsed, { windStrength: wind, autumnMix: SEASON_STATE.autumnMix, snowMix: SEASON_STATE.snowMix, sunDir });
  walnutAsset?.update(elapsed, { windStrength: wind, autumnMix: SEASON_STATE.autumnMix, snowMix: SEASON_STATE.snowMix, sunDir });
  controls.update();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Хук для автоматической GPU-съёмки контрольных ракурсов
window.__TREE_STUDIO__ = {
  setCam: (id) => {
    applyCamPreset(id);
    renderer.render(scene, camera);
  },
  setCustomCam: (pos, target) => {
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    renderer.render(scene, camera);
  },
  setLight: (id) => {
    applyLightPreset(id);
    renderer.render(scene, camera);
  },
  setSeason: (id) => {
    applySeason(id);
    const sunDir = sunLight.position.clone().normalize();
    cedarAsset?.update(elapsed, { windStrength: 0.02, autumnMix: SEASON_STATE.autumnMix, snowMix: SEASON_STATE.snowMix, sunDir });
    walnutAsset?.update(elapsed, { windStrength: 0.02, autumnMix: SEASON_STATE.autumnMix, snowMix: SEASON_STATE.snowMix, sunDir });
    renderer.render(scene, camera);
  },
  setSkeleton: (flag) => {
    skeletonOnly = Boolean(flag);
    btnSkeleton.classList.toggle('active', skeletonOnly);
    if (cedarAsset) cedarAsset.foliageMesh.visible = !skeletonOnly;
    if (walnutAsset) walnutAsset.foliageMesh.visible = !skeletonOnly;
    renderer.render(scene, camera);
  },
  setAtlas: (flag) => {
    if (flag && !atlasBuilt) {
      populateAtlasPreviews();
      atlasBuilt = true;
    }
    atlasPanel.classList.toggle('visible', Boolean(flag));
    btnAtlas.classList.toggle('active', Boolean(flag));
  },
  setVariant: (v) => {
    currentVariant = v % 3;
    btnVariant.textContent = `Вариант #${currentVariant + 1}`;
    spawnHeroTrees(currentVariant);
    renderer.render(scene, camera);
  },
  getStats: () => ({
    cedar: cedarAsset?.stats,
    walnut: walnutAsset?.stats
  })
};
