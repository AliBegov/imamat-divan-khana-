// Аппаратная 3D-арена «Верхний Гуниб (август 1859): Плато-крепость 2350 м» (Three.js WebGL2 + Triplanar PBR + Bloom + Cloud Sea):
// возвышенное известняковое плато над морем облаков, 4 тактических сектора (Гунибские ворота, Кегерский обрыв,
// Аул и Мечеть, Берёзовая роща), 3 наступающие колонны Барятинского, 3D-камнепады, залпы картечи,
// студийный 3D HRTF-звук, живая лента сводок и 1-клик 3D-повторы залпов.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { loadCaucasusPbrPack } from '../../data/caucasusPbrTextures.js';
import {
  playHistoricalSound,
  playSpatialBattleSound,
  suspendSpatialBattleAudio,
  unlockSpatialBattleAudio,
  updateSpatialBattleScape
} from '../../game/audio.js';
import { GUNIB_SECTORS } from '../../game/gunibPlateauEngine.js';
import {
  resolveReplayCameraFocus,
  stepDioramaCameraGlide,
  stepFloatingCallouts
} from '../../game/vfxMath3D.js';
import {
  attachCinematicPostFX,
  createBillowingSmokeTexture,
  createBlackPowderSmokeSystem,
  createLayeredValleyMistTexture
} from '../shared/caucasusAtmosphereAndPostFX.js';
import {
  attachUnified3DTouchControls,
  createFpsGovernor,
  detectMobileDeviceProfile
} from '../shared/caucasusMobileTouchAndPerf.js';
import {
  createPhotorealGoldenEagleInstance,
  disposePhotorealEagleInstance,
  updatePhotorealGoldenEagle
} from '../shared/caucasusPhotorealEagles3D.js';
import {
  createPhotorealImperialColumnInstance,
  createPhotorealMuridInfantryInstance,
  createPhotorealUnicornCannonInstance,
  disposePhotorealCorpsInstance
} from '../shared/caucasusPhotorealColumnsArtillery3D.js';
import {
  createPhotorealVainakhTowerInstance,
  disposePhotorealFortressInstance
} from '../shared/caucasusPhotorealFortresses3D.js';
import {
  createOrnateBannerMesh,
  createSeasonalAtmosphereDriftSystem,
  createSiegeBallisticArcSystem,
  createVolleyBurstSystem,
  updateOrnateBanners
} from '../shared/caucasusEnvironmentalLife3D.js';
import {
  applyBattleTerrainPBRShader,
  createGorgeStrataBumpCanvas,
  createPhotorealSkyDome,
  createSeamlessOuterValley
} from './tacticalBattle3DShaders.js';
import {
  createCaucasusHeroForestPack,
  createHeroFoliageMaterial,
  createHeroWalnutGeometrySet
} from '../shared/caucasusHeroTrees3D.js';
import {
  createCaucasusHeroRocksPack,
  createCaucasusHeroUndergrowthPack,
  createHeroMountainRockGeometry
} from '../shared/caucasusHeroFloraAndRocks3D.js';
import { scatterGrassMeadow, updateGrassMeadow } from '../shared/caucasusGrassMeadow3D.js';

// Процедурный геодезический профиль Верхнегунибского плато (2350 м) с резкими известняковыми уступами
function sampleGunibY(wx, wz) {
  const ang = Math.atan2(wz, wx);
  // Ломаный контур природной горной крепости Гуниб (не гладкий овал, а скалистые мысы и расселины)
  const cragOutline =
    1.0 +
    Math.sin(ang * 3.0 + 0.6) * 0.09 +
    Math.cos(ang * 5.0 - 0.4) * 0.055 +
    Math.sin(ang * 9.0 + 1.1) * 0.028;
  const rx = wx / (10.8 * cragOutline);
  const rz = wz / (8.9 * cragOutline);
  const r = Math.hypot(rx, rz);

  // Ровная вершина плато с отвесным известняковым обрывом по периметру
  const mesaDrop = 1.0 / (1.0 + Math.exp((r - 0.96) * 10.2));
  let h = -0.45 + mesaDrop * 6.45;

  // Известняковая ступенчатость на вертикальных стенах обрыва
  if (r > 0.82 && r < 1.25) {
    h += Math.sin(h * 2.8) * 0.16;
  }

  // Восточный серпантин Гунибских ворот (удобный склон для штурмовой колонны)
  const gateDist = Math.hypot((wx - 9.8) / 3.4, (wz - 1.8) / 2.6);
  const gateRamp = Math.exp(-gateDist * gateDist) * 2.35;
  h += gateRamp * (1.0 - mesaDrop * 0.62);

  // Центральный гребень Верхнего аула и мечети (+0.72 м на плато)
  const aulBump = Math.exp(-((wx - 0.6) * (wx - 0.6) + (wz - 0.4) * (wz - 0.4)) / 18.0) * 0.72;
  h += aulBump * mesaDrop;

  // Лёгкая ложбина у родника в Берёзовой роще (запад)
  const groveDip = Math.exp(-((wx + 7.4) * (wx + 7.4) + (wz - 2.1) * (wz - 2.1)) / 11.0) * 0.32;
  h -= groveDip * mesaDrop;

  // Микрорельеф скальных известняковых уступов
  const cragNoise =
    Math.sin(wx * 0.62 + wz * 0.34) * 0.24 +
    Math.cos(wx * 1.18 - wz * 0.91) * 0.14 +
    Math.sin(wx * 0.27 - wz * 0.45) * 0.19;
  h += cragNoise * (0.32 + (1.0 - mesaDrop) * 0.68);

  // Дальнее кольцо хребтов Дагестана за долиной Кара-Койсу
  if (r > 1.55) {
    const outerRim = Math.min(1, (r - 1.55) / 1.45);
    const farPeaks =
      (2.1 + Math.sin(ang * 5.0 + 0.7) * 1.35 + Math.cos(wx * 0.24) * 0.75) *
      outerRim *
      outerRim;
    h += farPeaks;
  }

  return h;
}

// Координаты наступающих колонн вдоль 3 горных подходов по live distance (100 = долина, 0 = гребень)
function sampleAssaultColumnPos(col) {
  const frac = Math.max(0.06, Math.min(1.0, (col?.distance ?? 75) / 100));
  if (col?.sectorId === 'gates') {
    const wx = 8.8 + frac * 8.2;
    const wz = 1.6 + Math.sin(frac * 4.2) * 1.8;
    return [wx, sampleGunibY(wx, wz), wz];
  }
  if (col?.sectorId === 'cliff_trail') {
    const wx = -0.8 + Math.sin(frac * 3.1) * 1.5;
    const wz = -8.2 - frac * 7.6;
    return [wx, sampleGunibY(wx, wz), wz];
  }
  const wx = -8.4 - frac * 7.8;
  const wz = 2.0 + Math.cos(frac * 3.2) * 1.6;
  return [wx, sampleGunibY(wx, wz), wz];
}

const GUNIB_CAMERA_PRESETS = {
  panorama: { yaw: -0.54, pitch: 0.46, zoom: 1.0, panX: 0.0, panZ: 0.2 },
  gates: { yaw: 0.92, pitch: 0.42, zoom: 1.24, panX: 6.4, panZ: 1.4 },
  cliff_trail: { yaw: 0.08, pitch: 0.46, zoom: 1.22, panX: -0.6, panZ: -6.2 },
  upper_aul: { yaw: -0.52, pitch: 0.44, zoom: 1.18, panX: 0.4, panZ: 0.4 },
  birch_grove: { yaw: -1.18, pitch: 0.4, zoom: 1.2, panX: -6.2, panZ: 1.8 }
};

export default function GunibPlateau3DViewport({
  gunibState,
  selectedSectorId = 'gates',
  setSelectedSectorId,
  battleFeed = [],
  lastGunibEvent = null,
  soundEnabled = true,
  tacticalPaused = false,
  onTogglePause,
  t = (ru) => ru
}) {
  const mountRef = useRef(null);
  const [webglReady, setWebglReady] = useState(true);
  const [lightingMode, setLightingMode] = useState('dawn_mist'); // 'dawn_mist' | 'day' | 'mist' | 'night'
  const [spatialAudioOn, setSpatialAudioOn] = useState(true);
  const [activePreset, setActivePreset] = useState('panorama');
  const [tallCinema, setTallCinema] = useState(false);
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
  const [feedOpen, setFeedOpen] = useState(false);
  const [activeReplayBanner, setActiveReplayBanner] = useState(null);
  const [floatingCallouts, setFloatingCallouts] = useState([]);

  const cameraMenuRef = useRef(null);
  const feedMenuRef = useRef(null);
  const replayTimerRef = useRef(null);
  const camGoalRef = useRef({ ...GUNIB_CAMERA_PRESETS.panorama });
  const gunibStateRef = useRef(gunibState);
  const lightingModeRef = useRef(lightingMode);
  const pausedRef = useRef(tacticalPaused);
  const spatialAudioRef = useRef(spatialAudioOn);
  const soundEnabledRef = useRef(soundEnabled);
  const triggerVfxRef = useRef(null);
  const lastEventSeqRef = useRef(0);

  useEffect(() => {
    gunibStateRef.current = gunibState;
  }, [gunibState]);

  useEffect(() => {
    lightingModeRef.current = lightingMode;
  }, [lightingMode]);

  useEffect(() => {
    pausedRef.current = tacticalPaused;
  }, [tacticalPaused]);

  useEffect(() => {
    spatialAudioRef.current = spatialAudioOn;
    soundEnabledRef.current = soundEnabled;
  }, [spatialAudioOn, soundEnabled]);

  // Закрытие выпадающих панелей по клику снаружи
  useEffect(() => {
    if (!cameraMenuOpen && !feedOpen) return undefined;
    const onOutside = (ev) => {
      if (cameraMenuOpen && cameraMenuRef.current && !cameraMenuRef.current.contains(ev.target)) {
        setCameraMenuOpen(false);
      }
      if (feedOpen && feedMenuRef.current && !feedMenuRef.current.contains(ev.target)) {
        setFeedOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [cameraMenuOpen, feedOpen]);

  // Горячая клавиша Space — тактическая пауза
  useEffect(() => {
    if (!onTogglePause) return undefined;
    const onKey = (ev) => {
      if (ev.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(ev.target?.tagName)) {
        ev.preventDefault();
        onTogglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onTogglePause]);

  // Срабатывание 3D VFX при каждом новом боевом приказе на плато
  useEffect(() => {
    if (!lastGunibEvent || !lastGunibEvent.seq || lastGunibEvent.seq === lastEventSeqRef.current) return;
    lastEventSeqRef.current = lastGunibEvent.seq;
    const focus = resolveReplayCameraFocus(lastGunibEvent, 'gunib');
    camGoalRef.current = {
      yaw: focus.yaw,
      pitch: focus.pitch,
      zoom: focus.zoom,
      panX: focus.panX,
      panZ: focus.panZ
    };
    setActivePreset(focus.presetId || 'panorama');
    triggerVfxRef.current?.(lastGunibEvent);
  }, [lastGunibEvent]);

  // Фокусировка камеры по кнопке «Точка» в журнале
  const handleFocusFeedEntry = (entry) => {
    const focus = resolveReplayCameraFocus(entry, 'gunib');
    camGoalRef.current = {
      yaw: focus.yaw,
      pitch: focus.pitch,
      zoom: focus.zoom,
      panX: focus.panX,
      panZ: focus.panZ
    };
    setActivePreset(focus.presetId || 'panorama');
    if (entry.sectorId && setSelectedSectorId) setSelectedSectorId(entry.sectorId);
    playHistoricalSound('paper', soundEnabled);
  };

  // 1-клик 3D-повтор залпа/камнепада без расхода боезапаса
  const handleReplayFeedEntry = (entry) => {
    if (tacticalPaused && onTogglePause) onTogglePause();
    handleFocusFeedEntry(entry);
    triggerVfxRef.current?.({
      ...entry,
      isReplay: true
    });
    if (replayTimerRef.current) clearTimeout(replayTimerRef.current);
    setActiveReplayBanner({
      titleRu: entry.titleRu || 'Залп на плато Гуниб',
      titleEn: entry.titleEn || 'Gunib Plateau Salvo'
    });
    replayTimerRef.current = setTimeout(() => {
      setActiveReplayBanner(null);
    }, 3800);
  };

  useEffect(() => () => {
    if (replayTimerRef.current) clearTimeout(replayTimerRef.current);
  }, []);

  // Главный жизненный цикл Three.js WebGL2 сцены Верхнего Гуниба
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
        preserveDrawingBuffer: true
      });
    } catch {
      setWebglReady(false);
      return undefined;
    }

    const mobileProfile = detectMobileDeviceProfile();
    const initW = Math.max(320, container.clientWidth || 960);
    const initH = Math.max(280, container.clientHeight || 500);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileProfile.isMobile ? 1.5 : 2));
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const trackedGeos = [];
    const trackedMats = [];
    const trackedTex = [];
    const trackGeo = (g) => {
      trackedGeos.push(g);
      return g;
    };
    const trackMat = (m) => {
      trackedMats.push(m);
      return m;
    };
    const trackTex = (tx) => {
      trackedTex.push(tx);
      return tx;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfa892);
    scene.fog = new THREE.FogExp2(0xd8b49c, 0.0115);

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.35, 420);
    const curCam = { ...camGoalRef.current };

    // Post-processing: RenderPass + UnrealBloomPass + Cinematic ACES PostFX
    let composer = null;
    let bloomPass = null;
    let postFx = null;
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.3, 0.58, 0.84);
      composer.addPass(bloomPass);
      postFx = attachCinematicPostFX(composer, { width: initW, height: initH });
    } catch {
      composer = null;
      bloomPass = null;
      postFx = null;
    }

    // Освещение: рассвет над горами Дагестана
    const hemiLight = new THREE.HemisphereLight(0xf6c6a4, 0x3b3532, 0.92);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffbe86, 2.35);
    sunLight.position.set(24, 18, 12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(mobileProfile.isMobile ? 1024 : 2048, mobileProfile.isMobile ? 1024 : 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 75;
    sunLight.shadow.camera.left = -24;
    sunLight.shadow.camera.right = 24;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimFillLight = new THREE.DirectionalLight(0x88b4e8, 0.62);
    rimFillLight.position.set(-20, 14, -18);
    scene.add(rimFillLight);

    // Фотореалистичный купол неба и PMREM-освещение IBL (CC0 Pure Sky)
    let skyUniformsRef = null;
    const pbrPack = loadCaucasusPbrPack(renderer, {
      onSkyReady: (pack) => {
        if (scene) scene.environment = pack.envMap;
        if (skyUniformsRef) skyUniformsRef.uHasSkyTex.value = 1.0;
      }
    });
    const { skyMesh, skyUniforms } = createPhotorealSkyDome(pbrPack);
    skyUniformsRef = skyUniforms;
    if (pbrPack?.skyEquirectTex?.image?.complete && pbrPack.skyEquirectTex.image.naturalWidth > 0) {
      skyUniforms.uHasSkyTex.value = 1.0;
    }
    scene.add(skyMesh);
    trackGeo(skyMesh.geometry);
    trackMat(skyMesh.material);

    // Бесшовная горная долина и снежный горизонт Большого Кавказа вокруг плато
    const outerValley = createSeamlessOuterValley({
      innerHalfW: 24,
      innerHalfD: 24,
      sampleEdgeHeight: sampleGunibY,
      isForest: false,
      pbrPack
    });
    trackGeo(outerValley.geometry);
    trackMat(outerValley.material);
    scene.add(outerValley);

    const horizonGeo = trackGeo(new THREE.CylinderGeometry(118, 124, 34, 96, 5, true));
    const hPos = horizonGeo.attributes.position;
    const hCols = new Float32Array(hPos.count * 3);
    const hCol = new THREE.Color();
    for (let i = 0; i < hPos.count; i++) {
      const hx = hPos.getX(i);
      const hy = hPos.getY(i);
      const hz = hPos.getZ(i);
      const ang = Math.atan2(hz, hx);
      const normH = (hy + 17) / 34;
      if (normH > 0.1) {
        const ridge = Math.sin(ang * 5.0 + 0.4) * 4.2 + Math.cos(ang * 9.0) * 2.4 + Math.sin(ang * 17.0) * 1.1;
        hPos.setY(i, -17 + normH * (20.0 + ridge));
      }
      if (normH > 0.72) hCol.set('#efe8e2');
      else if (normH > 0.4) hCol.set('#6e686b');
      else hCol.set('#3d3b42');
      hCols[i * 3] = hCol.r;
      hCols[i * 3 + 1] = hCol.g;
      hCols[i * 3 + 2] = hCol.b;
    }
    horizonGeo.setAttribute('color', new THREE.BufferAttribute(hCols, 3));
    horizonGeo.computeVertexNormals();
    const horizonMesh = new THREE.Mesh(
      horizonGeo,
      trackMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, side: THREE.DoubleSide }))
    );
    horizonMesh.position.y = 5.5;
    scene.add(horizonMesh);

    // 1. ВЫСОКОДЕТАЛЬНОЕ МЕЗА-ПЛАТО ВЕРХНЕГО ГУНИБА (128×128, Triplanar PBR)
    const gridN = mobileProfile.isMobile ? 92 : 128;
    const terrainSize = 48;
    const terrainGeo = trackGeo(new THREE.PlaneGeometry(terrainSize, terrainSize, gridN, gridN));
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const tmpColor = new THREE.Color();
    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wz = posAttr.getZ(i);
      const wy = sampleGunibY(wx, wz);
      posAttr.setY(i, wy);

      // Цветовая маска для PBR-шейдера (зелёный альпийский луг наверху, слоистый известняк на обрывах)
      if (wy > 5.3) {
        tmpColor.setRGB(0.28 + Math.sin(wx * 0.4) * 0.04, 0.44 + Math.cos(wz * 0.35) * 0.04, 0.21);
      } else if (wy > 1.8) {
        tmpColor.setRGB(0.54, 0.48, 0.41);
      } else {
        tmpColor.setRGB(0.32, 0.34, 0.29);
      }
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const strataCanvas = createGorgeStrataBumpCanvas();
    const strataTex = trackTex(new THREE.CanvasTexture(strataCanvas));
    strataTex.wrapS = THREE.RepeatWrapping;
    strataTex.wrapT = THREE.RepeatWrapping;
    strataTex.repeat.set(6, 6);

    const terrainMat = trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.04,
        bumpMap: strataTex,
        bumpScale: 0.28
      })
    );
    applyBattleTerrainPBRShader(terrainMat, {
      heightScale: 7.4,
      isForest: false,
      pbrPack
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    scene.add(terrainMesh);

    // 2. ОБЛАЧНОЕ МОРЕ ПОД ПЛАТО (фирменная деталь высоты 2350 м!)
    const mistTex = trackTex(createLayeredValleyMistTexture());
    const cloudSeaGroup = new THREE.Group();
    const cloudGeo = trackGeo(new THREE.PlaneGeometry(14.5, 9.5));
    const cloudMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color: 0xf4e3d7,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const cloudPlanes = [];
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const rad = 12.2 + (i % 3) * 4.4;
      const cMesh = new THREE.Mesh(cloudGeo, cloudMat);
      cMesh.rotation.x = -Math.PI / 2;
      cMesh.rotation.z = ang * 0.7;
      cMesh.position.set(Math.cos(ang) * rad, 1.35 + (i % 4) * 0.38, Math.sin(ang) * rad);
      cloudSeaGroup.add(cMesh);
      cloudPlanes.push({ mesh: cMesh, ang, rad, speed: 0.018 + (i % 5) * 0.004, baseY: cMesh.position.y });
    }
    scene.add(cloudSeaGroup);

    // 3. ЗНАКОВЫЕ ОБЪЕКТЫ ПЛАТО ВЕРХНИЙ ГУНИБ
    const landmarkGroup = new THREE.Group();
    scene.add(landmarkGroup);

    const stoneWallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8b7e6b, roughness: 0.92, metalness: 0.05 })
    );
    const roofMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5c5043, roughness: 0.94, metalness: 0.04 })
    );

    // 3a. Каменная стена и Гунибские ворота (Восток)
    const wallLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.45, 3.2)), stoneWallMat);
    wallLeft.position.set(8.6, sampleGunibY(8.6, 0.1) + 0.55, 0.1);
    wallLeft.rotation.y = 0.22;
    wallLeft.castShadow = true;
    wallLeft.receiveShadow = true;
    landmarkGroup.add(wallLeft);

    const wallRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.45, 3.0)), stoneWallMat);
    wallRight.position.set(8.1, sampleGunibY(8.1, 3.6) + 0.55, 3.6);
    wallRight.rotation.y = -0.18;
    wallRight.castShadow = true;
    wallRight.receiveShadow = true;
    landmarkGroup.add(wallRight);

    // 3b. Аул Верхний Гуниб и Мечеть на гребне (Центр)
    const aulHouses = [
      [0.2, 0.2, 2.2, 1.15, 1.6],
      [-1.5, -0.7, 1.8, 0.95, 1.4],
      [1.8, -0.9, 1.9, 1.0, 1.4],
      [-0.6, 1.9, 1.7, 0.9, 1.3],
      [1.4, 1.6, 1.6, 0.85, 1.3]
    ];
    aulHouses.forEach(([hx, hz, w, h, d]) => {
      const hy = sampleGunibY(hx, hz);
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), stoneWallMat);
      box.position.set(hx, hy + h * 0.45, hz);
      box.castShadow = true;
      box.receiveShadow = true;
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.14, 0.12, d + 0.14)), roofMat);
      roof.position.set(hx, hy + h * 0.95, hz);
      landmarkGroup.add(box, roof);
    });

    const gunibTower = createPhotorealVainakhTowerInstance({ scale: 0.95, castShadow: true });
    gunibTower.position.set(0.6, sampleGunibY(0.6, -1.6) - 0.12, -1.6);
    landmarkGroup.add(gunibTower);

    // 3c. 3 трофейных горных единорога на гребне плато
    const gunibCannons = [];
    [
      { x: 7.4, z: 1.7, rot: Math.PI * 0.48 },
      { x: -0.4, z: -6.4, rot: 0.08 },
      { x: -6.2, z: 1.9, rot: -Math.PI * 0.52 }
    ].forEach((cfg) => {
      const gun = createPhotorealUnicornCannonInstance({
        variant: 'murid',
        includeAmmoChest: true,
        scale: 0.78,
        castShadow: true
      });
      gun.position.set(cfg.x, sampleGunibY(cfg.x, cfg.z) + 0.04, cfg.z);
      gun.rotation.y = cfg.rot;
      landmarkGroup.add(gun);
      gunibCannons.push(gun);
    });

    // 3d. Озеленение плато Верхний Гуниб (2350 м): эталонные Кавказские кедры на обрывах, вековые орехи у аула и обновлённая Берёзовая роща
    const gunibCedarItems = [];
    const gunibWalnutItems = [];
    for (let i = 0; i < 240 && gunibCedarItems.length + gunibWalnutItems.length < 96; i++) {
      const s1 = Math.sin(i * 127.1 + 4.3) * 43758.5453;
      const s2 = Math.sin(i * 311.7 + 9.1) * 24634.6345;
      const rx = (s1 - Math.floor(s1)) * 2 - 1;
      const rz = (s2 - Math.floor(s2)) * 2 - 1;
      const wx = rx * 14.2;
      const wz = rz * 11.8;
      // Обходим Берёзовую рощу (-7.2, 1.9), площадь Аул/Мечеть (0, -0.4), Гунибские ворота (7.6, 0.8) и Кегерский пост (0.8, 6.2)
      if (Math.hypot(wx + 7.2, wz - 1.9) < 3.6) continue;
      if (Math.hypot(wx, wz + 0.4) < 3.1) continue;
      if (Math.hypot(wx - 7.6, wz - 0.8) < 2.8) continue;
      if (Math.hypot(wx - 0.8, wz - 6.2) < 2.4) continue;
      const wy = sampleGunibY(wx, wz);
      // Сажаем строго на вершине плато (wy >= 5.15) либо у пологих подножий (wy <= 1.65) — ноль деревьев на 80° отвесном обрыве!
      if (wy < 0.25 || (wy > 1.65 && wy < 5.15)) continue;
      const grad = Math.hypot(
        sampleGunibY(wx + 0.45, wz) - sampleGunibY(wx - 0.45, wz),
        sampleGunibY(wx, wz + 0.45) - sampleGunibY(wx, wz - 0.45)
      );
      if (grad > 0.78) continue;
      const sc = 0.68 + ((i * 0.37) % 1) * 0.42;
      const item = {
        x: wx,
        y: wy - 0.06,
        z: wz,
        scaleX: sc,
        scaleY: sc * (0.94 + (i % 4) * 0.06),
        scaleZ: sc,
        rotY: i * 1.37,
        tintSeed: i
      };
      // Высокие известняковые края плато и горные склоны — Кавказские кедры; защищённые террасы аула — Грецкий орех
      const distCenter = Math.hypot(wx / 10.2, wz / 8.4);
      if (distCenter > 0.62 || wy < 4.9 || i % 3 === 0) {
        if (gunibCedarItems.length < 66) gunibCedarItems.push(item);
      } else if (gunibWalnutItems.length < 30) {
        gunibWalnutItems.push(item);
      }
    }

    const gunibHeroForest = createCaucasusHeroForestPack({
      cedarItems: gunibCedarItems,
      walnutItems: gunibWalnutItems,
      lod: 'forest',
      variantCount: mobileProfile.isMobile ? 2 : 3,
      windStrength: 0.032,
      sunDirection: sunLight.position.clone().normalize(),
      castShadow: true,
      receiveShadow: true,
      useCustomDepth: !mobileProfile.isMobile,
      seasonPhase: 'summer'
    });
    landmarkGroup.add(gunibHeroForest.group);

    // Высокогорные кедры и орехи на дальних хребтах вокруг Гуниба (переиспользуют 1024² текстуры без дублирования!)
    const gunibOuterPos = outerValley.geometry.attributes.position;
    const gunibOuterCands = [];
    for (let i = 0; i < gunibOuterPos.count; i++) {
      const ox = gunibOuterPos.getX(i);
      const oy = gunibOuterPos.getY(i);
      const oz = gunibOuterPos.getZ(i);
      const edgeD = Math.hypot(ox, oz);
      if (edgeD >= 18.0 && edgeD <= 58.0 && oy > 0.6 && oy < 14.5) {
        gunibOuterCands.push({ x: ox, y: oy, z: oz });
      }
    }
    const gunibOuterCedars = [];
    const gunibOuterWalnuts = [];
    if (gunibOuterCands.length > 0) {
      const distCnt = Math.min(110, gunibOuterCands.length);
      for (let dIdx = 0; dIdx < distCnt; dIdx++) {
        const cand = gunibOuterCands[Math.floor(((dIdx * 0.6180339887) % 1) * gunibOuterCands.length)];
        const sc = 0.92 + (dIdx % 5) * 0.16;
        const entry = { x: cand.x, y: cand.y - 0.06, z: cand.z, scale: sc, rotY: dIdx * 1.4, tintSeed: dIdx };
        if (cand.y > 4.2 || dIdx % 2 === 0) gunibOuterCedars.push(entry);
        else gunibOuterWalnuts.push(entry);
      }
    }
    const gunibOuterForest = createCaucasusHeroForestPack({
      cedarItems: gunibOuterCedars,
      walnutItems: gunibOuterWalnuts,
      lod: 'table',
      variantCount: 2,
      windStrength: 0.022,
      sunDirection: sunLight.position.clone().normalize(),
      castShadow: false,
      receiveShadow: true,
      useCustomDepth: false,
      seasonPhase: 'summer',
      sharedTextures: gunibHeroForest.textures
    });
    scene.add(gunibOuterForest.group);

    // Историческая Берёзовая роща на западной террасе и Камень переговоров (белоствольные кроны на базе 1024² PBR)
    const birchGeoSet = createHeroWalnutGeometrySet({ variant: 1, lod: 'forest' });
    trackGeo(birchGeoSet.trunkGeo);
    trackGeo(birchGeoSet.foliageGeo);
    const birchTrunkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xece6dc,
        normalMap: gunibHeroForest.textures.walnutBark.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.74,
        vertexColors: true
      })
    );
    const birchCrownMat = trackMat(
      createHeroFoliageMaterial({
        foliageTextures: gunibHeroForest.textures.walnutFoliage,
        species: 'walnut',
        windStrength: 0.036,
        sunDirection: sunLight.position.clone().normalize()
      })
    );
    const birchCoords = [];
    for (let i = 0; i < 28; i++) {
      const a = i * 2.399;
      const dist = 0.85 + (i % 6) * 0.56;
      const bx = -7.2 + Math.cos(a) * dist;
      const bz = 1.9 + Math.sin(a) * dist;
      const by = sampleGunibY(bx, bz);
      if (by < 5.1) continue;
      birchCoords.push({ bx, by, bz, scale: 0.56 + (i % 4) * 0.10, rot: a });
    }
    if (birchCoords.length > 0) {
      const dummy = new THREE.Object3D();
      const bTrunks = new THREE.InstancedMesh(birchGeoSet.trunkGeo, birchTrunkMat, birchCoords.length);
      const bCrowns = new THREE.InstancedMesh(birchGeoSet.foliageGeo, birchCrownMat, birchCoords.length);
      bTrunks.castShadow = true;
      bCrowns.castShadow = true;
      bCrowns.receiveShadow = true;
      if (birchCrownMat.userData.customDepthMaterial) {
        bCrowns.customDepthMaterial = birchCrownMat.userData.customDepthMaterial;
      }
      const tintA = new THREE.Color(0xf6f9e4);
      const tintB = new THREE.Color(0xfff4d6);
      const tintC = new THREE.Color(0xe6f2dc);
      birchCoords.forEach((item, idx) => {
        dummy.position.set(item.bx, item.by - 0.05, item.bz);
        dummy.rotation.set(0, item.rot, 0);
        dummy.scale.set(item.scale * 0.72, item.scale * 0.94, item.scale * 0.72);
        dummy.updateMatrix();
        bTrunks.setMatrixAt(idx, dummy.matrix);
        bCrowns.setMatrixAt(idx, dummy.matrix);
        bCrowns.setColorAt(idx, idx % 3 === 0 ? tintA : idx % 3 === 1 ? tintB : tintC);
      });
      bTrunks.instanceMatrix.needsUpdate = true;
      bCrowns.instanceMatrix.needsUpdate = true;
      if (bCrowns.instanceColor) bCrowns.instanceColor.needsUpdate = true;
      landmarkGroup.add(bTrunks, bCrowns);
    }

    // Колышущийся альпийский луг наверху плато Верхний Гуниб
    const plateauMeadow = scatterGrassMeadow({
      sampleHeightAt: sampleGunibY,
      halfW: 11.5,
      halfD: 9.8,
      count: mobileProfile.isMobile ? 4200 : 8800,
      minY: 5.2,
      maxGradient: 0.68,
      scaleMin: 0.2,
      scaleMax: 0.42
    });
    if (plateauMeadow?.mesh) scene.add(plateauMeadow.mesh);

    // Эталонный высокогорный подлесок Верхнего Гуниба (1024² Кавказский рододендрон + папоротник) и слоистые скалы
    const gunibRhodoItems = [];
    const gunibFernItems = [];
    for (let i = 0; i < 320 && gunibRhodoItems.length + gunibFernItems.length < 104; i++) {
      const s1 = Math.sin(i * 89.17 + 1.4) * 43758.5453;
      const s2 = Math.sin(i * 193.41 + 5.7) * 24634.6345;
      const s3 = Math.sin(i * 307.11 + 2.3) * 19231.1173;
      const rx = s1 - Math.floor(s1);
      const rz = s2 - Math.floor(s2);
      const rs = s3 - Math.floor(s3);
      const wx = -13.5 + rx * 27.0;
      const wz = -11.5 + rz * 23.0;
      if (Math.hypot(wx, wz) < 2.8) continue;
      if (Math.hypot(wx - 7.6, wz - 0.8) < 2.7) continue;
      if (Math.hypot(wx + 7.6, wz - 2.2) < 1.55) continue;
      if (Math.hypot(wx + 0.6, wz + 6.9) < 2.0) continue;
      const wy = sampleGunibY(wx, wz);
      if (wy < 0.35 || (wy > 1.65 && wy < 5.15)) continue;
      const grad = Math.hypot(
        sampleGunibY(wx + 0.42, wz) - sampleGunibY(wx - 0.42, wz),
        sampleGunibY(wx, wz + 0.42) - sampleGunibY(wx, wz - 0.42)
      );
      if (grad > 0.72) continue;
      const nearBirchGrove = Math.hypot(wx + 7.2, wz - 1.9) < 4.2;
      const sc = 0.72 + rs * 0.44;
      if ((nearBirchGrove || i % 3 === 0) && gunibFernItems.length < 36) {
        gunibFernItems.push({
          x: wx,
          y: wy - 0.03,
          z: wz,
          scaleX: sc * 0.95,
          scaleY: sc * 0.88,
          scaleZ: sc * 0.95,
          rotY: rx * Math.PI * 2,
          tintSeed: i
        });
      } else if (gunibRhodoItems.length < 68) {
        gunibRhodoItems.push({
          x: wx,
          y: wy - 0.04,
          z: wz,
          scaleX: sc * (0.88 + rx * 0.22),
          scaleY: sc * (0.80 + rs * 0.22),
          scaleZ: sc * (0.88 + rz * 0.22),
          rotY: rx * Math.PI * 2,
          tintSeed: i
        });
      }
    }
    const gunibUndergrowthPack = createCaucasusHeroUndergrowthPack({
      fernItems: gunibFernItems,
      rhododendronItems: gunibRhodoItems,
      lod: 'forest',
      variantCount: mobileProfile.isMobile ? 2 : 3,
      windStrength: 0.028,
      sunDirection: sunLight.position.clone().normalize(),
      castShadow: !mobileProfile.isMobile,
      receiveShadow: true,
      seasonPhase: 'summer'
    });
    landmarkGroup.add(gunibUndergrowthPack.group);

    // Колотые известняковые выходы Дагестана строго на плато и у дальних подножий (без «висящих» камней на обрыве!)
    const gunibOutcropItems = [];
    const gunibBoulderItems = [];
    const gunibCragItems = [];
    for (let i = 0; i < 420 && gunibOutcropItems.length + gunibBoulderItems.length + gunibCragItems.length < 78; i++) {
      const s1 = Math.sin(i * 127.1 + 4.3) * 43758.5453;
      const s2 = Math.sin(i * 269.5 + 1.9) * 24634.6345;
      const s3 = Math.sin(i * 383.3 + 7.1) * 18371.4123;
      const rx = s1 - Math.floor(s1);
      const rz = s2 - Math.floor(s2);
      const rs = s3 - Math.floor(s3);
      const wx = -15.6 + rx * 31.2;
      const wz = -13.4 + rz * 26.8;
      if (Math.hypot(wx, wz) < 3.1) continue;
      if (Math.hypot(wx - 7.6, wz - 0.8) < 2.9) continue;
      if (Math.hypot(wx + 7.6, wz - 2.2) < 1.85) continue;
      if (Math.hypot(wx + 0.6, wz + 6.9) < 2.3) continue;
      const wy = sampleGunibY(wx, wz);
      const distCenter = Math.hypot(wx / 10.6, wz / 8.8);
      const onPlateauTop = wy >= 5.55 && distCenter <= 0.84;
      const onFoothill = wy >= 0.45 && wy <= 1.35 && distCenter >= 1.28;
      if (!onPlateauTop && !onFoothill) continue;
      const grad = Math.hypot(
        sampleGunibY(wx + 0.48, wz) - sampleGunibY(wx - 0.48, wz),
        sampleGunibY(wx, wz + 0.48) - sampleGunibY(wx, wz - 0.48)
      );
      if (grad > 0.44) continue;
      const sc = 0.36 + rs * 0.28;
      if ((distCenter > 0.56 || onFoothill) && gunibOutcropItems.length < 32) {
        gunibOutcropItems.push({
          x: wx,
          y: wy - 0.06,
          z: wz,
          scaleX: sc * (1.08 + rx * 0.22),
          scaleY: sc * (0.86 + rs * 0.24),
          scaleZ: sc * (0.94 + rz * 0.18),
          rotY: rx * Math.PI * 2,
          tintSeed: i
        });
      } else if (onPlateauTop && gunibBoulderItems.length < 26) {
        gunibBoulderItems.push({
          x: wx,
          y: wy - 0.03,
          z: wz,
          scaleX: sc * 0.78,
          scaleY: sc * 0.58,
          scaleZ: sc * 0.74,
          rotY: rx * Math.PI * 2,
          tintSeed: i + 40
        });
      } else if (onFoothill && gunibCragItems.length < 20) {
        gunibCragItems.push({
          x: wx,
          y: wy - 0.04,
          z: wz,
          scaleX: sc * 0.82,
          scaleY: sc * 0.68,
          scaleZ: sc * 0.78,
          rotY: rx * Math.PI * 2,
          tintSeed: i + 80
        });
      }
    }
    const gunibRocksPack = createCaucasusHeroRocksPack({
      outcropItems: gunibOutcropItems,
      boulderItems: gunibBoulderItems,
      cragItems: gunibCragItems,
      lod: 'forest',
      variantCount: mobileProfile.isMobile ? 2 : 3,
      mossAmount: 0.28,
      wetness: 0.03,
      triplanarScale: 0.90,
      castShadow: true,
      receiveShadow: true,
      seasonPhase: 'summer'
    });
    landmarkGroup.add(gunibRocksPack.group);

    // Плоский известняковый Камень переговоров в центре Берёзовой рощи и два сигнальных жаровника у Гунибских ворот
    const parleyStoneGeo = trackGeo(createHeroMountainRockGeometry({ style: 'boulder', variant: 0, lod: 'forest' }));
    const parleyStone = new THREE.Mesh(parleyStoneGeo, gunibRocksPack.material);
    parleyStone.scale.set(0.92, 0.38, 0.84);
    parleyStone.position.set(-7.6, sampleGunibY(-7.6, 2.2) - 0.04, 2.2);
    parleyStone.castShadow = true;
    parleyStone.receiveShadow = true;
    landmarkGroup.add(parleyStone);

    const brazierEmberMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffa040 })
    );
    [
      [8.3, 1.0],
      [8.0, 2.6]
    ].forEach(([fx, fz]) => {
      const fy = sampleGunibY(fx, fz);
      const ember = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), brazierEmberMat);
      ember.position.set(fx, fy + 0.75, fz);
      landmarkGroup.add(ember);
    });

    // 3e. Обороняющиеся отряды мюридов и знамёна Имамата
    const banners = [];
    const muridSquads = [];
    [
      { x: 0.9, z: 0.4, faction: 'murid_commander', w: 1.25, h: 0.72, poleH: 2.55 },
      { x: 7.7, z: 1.2, faction: 'imamat', w: 0.92, h: 0.54, poleH: 2.05 },
      { x: -0.9, z: -6.9, faction: 'imamat', w: 0.9, h: 0.52, poleH: 2.0 }
    ].forEach((cfg, idx) => {
      const bHandle = createOrnateBannerMesh({
        faction: cfg.faction,
        width: cfg.w,
        height: cfg.h,
        poleHeight: cfg.poleH,
        phase: idx * 1.9,
        flyDir: 1
      });
      bHandle.root.position.set(cfg.x, sampleGunibY(cfg.x, cfg.z) - 0.04, cfg.z);
      scene.add(bHandle.root);
      banners.push(bHandle);
    });

    [
      [7.1, 2.2, 0.4],
      [-0.6, -6.9, 0.0],
      [-6.8, 1.6, -0.5],
      [1.2, 0.9, 0.2]
    ].forEach(([mx, mz, rot]) => {
      const sq = createPhotorealMuridInfantryInstance({ scale: 0.62, castShadow: true });
      sq.position.set(mx, sampleGunibY(mx, mz) + 0.02, mz);
      sq.rotation.y = rot;
      landmarkGroup.add(sq);
      muridSquads.push(sq);
    });

    // 3f. Парящие кавказские беркуты над плато
    const eagles = [0, 1, 2].map((idx) => {
      const eagle = createPhotorealGoldenEagleInstance({ scale: 0.72 + idx * 0.08, castShadow: false });
      scene.add(eagle);
      return { obj: eagle, radius: 9.5 + idx * 3.2, speed: 0.24 + idx * 0.05, phase: idx * 2.1, alt: 10.6 + idx * 1.3 };
    });

    // 4. ДИНАМИЧЕСКИЕ ШТУРМОВЫЕ КОЛОННЫ БАРЯТИНСКОГО (перемещаются по live distance!)
    const columnMeshes = {};
    (gunibStateRef.current?.columns || []).forEach((col) => {
      const grp = new THREE.Group();
      const impCol = createPhotorealImperialColumnInstance({ scale: 0.72, castShadow: true });
      grp.add(impCol);
      const impBanner = createOrnateBannerMesh({
        faction: 'imperial',
        width: 0.82,
        height: 0.48,
        poleHeight: 1.9,
        phase: 1.2,
        flyDir: -1
      });
      impBanner.root.position.set(0, 0.1, 0);
      grp.add(impBanner.root);
      banners.push(impBanner);
      const [cx, cy, cz] = sampleAssaultColumnPos(col);
      grp.position.set(cx, cy + 0.05, cz);
      grp.lookAt(0, cy + 2.0, 0);
      scene.add(grp);
      columnMeshes[col.id] = { grp, impCol };
    });

    // 5. КОЛЬЦО ПОДСВЕТКИ ВЫБРАННОГО СЕКТОРА ПЛАТО
    const ringGeo = trackGeo(new THREE.RingGeometry(1.45, 1.9, 32));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide
      })
    );
    const sectorRing = new THREE.Mesh(ringGeo, ringMat);
    scene.add(sectorRing);

    // 6. ПОРОХОВОЙ ДЫМ, ДУГИ КАРТЕЧИ, ШТУЦЕРНЫЕ ТРАССЕРЫ И 3D-КАМНЕПАД
    const vfxGroup = new THREE.Group();
    scene.add(vfxGroup);
    const powderSmokeTex = trackTex(createBillowingSmokeTexture());
    const smokeSys = createBlackPowderSmokeSystem({
      parentGroup: vfxGroup,
      smokeTex: powderSmokeTex,
      maxParticles: 240
    });
    const volleySys = createVolleyBurstSystem({
      parentGroup: vfxGroup,
      maxFlashes: 24,
      maxSparks: 120
    });
    const arcSys = createSiegeBallisticArcSystem({
      parentGroup: vfxGroup,
      maxTransientArcs: 8,
      maxShockwaves: 12,
      maxAmbientArcs: 0
    });
    const driftSys = createSeasonalAtmosphereDriftSystem({
      parentGroup: scene,
      spanX: 34,
      spanY: 12,
      spanZ: 28,
      baseY: 2.0,
      count: 220,
      pointSize: 13.5
    });

    // Катящиеся 3D-глыбы слоистого известняка для камнепада (rock_avalanche)
    const boulderGeo = trackGeo(createHeroMountainRockGeometry({ style: 'crag', variant: 0, lod: 'forest' }));
    const activeBoulders = [];
    const spawnAvalanche = (origin, target) => {
      for (let i = 0; i < 12; i++) {
        const mesh = new THREE.Mesh(boulderGeo, gunibRocksPack.material);
        mesh.scale.setScalar(0.54 + (i % 4) * 0.20);
        mesh.castShadow = true;
        const ox = origin[0] + (Math.random() - 0.5) * 1.6;
        const oz = origin[2] + (Math.random() - 0.5) * 1.6;
        mesh.position.set(ox, origin[1] + 0.4, oz);
        vfxGroup.add(mesh);
        const dir = new THREE.Vector3(target[0] - ox, 0, target[2] - oz).normalize();
        activeBoulders.push({
          mesh,
          vx: dir.x * (5.2 + Math.random() * 2.8),
          vz: dir.z * (5.2 + Math.random() * 2.8),
          vy: 1.4 + Math.random() * 1.2,
          life: 1.9 + Math.random() * 0.6,
          spinX: (Math.random() - 0.5) * 9,
          spinZ: (Math.random() - 0.5) * 9
        });
      }
    };

    // Проекция 3D-точки для всплывающего бейджа
    const pushProjectedCallout = (worldPos, titleRu, titleEn, colorHex = '#fbbf24') => {
      const v = new THREE.Vector3(worldPos[0], worldPos[1] + 1.8, worldPos[2]).project(camera);
      const sx = Math.max(14, Math.min(86, (v.x * 0.5 + 0.5) * 100));
      const sy = Math.max(16, Math.min(76, (-v.y * 0.5 + 0.5) * 100));
      setFloatingCallouts((prev) => [
        ...prev.slice(-3),
        {
          id: `gunib-co-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          xPct: sx,
          yPct: sy,
          age: 0,
          ttl: 2.6,
          titleRu,
          titleEn,
          color: colorHex
        }
      ]);
    };

    // Единый пускатель 3D VFX + 3D HRTF-звука для живого приказа и 1-клик повтора
    triggerVfxRef.current = (ev) => {
      const sec = GUNIB_SECTORS.find((s) => s.id === ev.sectorId) || GUNIB_SECTORS[0];
      const origin = sec.worldPos;
      const targetCol =
        (gunibStateRef.current?.columns || []).find((c) => c.sectorId === sec.id) ||
        gunibStateRef.current?.columns?.[0];
      const targetPos = targetCol ? sampleAssaultColumnPos(targetCol) : [origin[0] * 1.45, 2.2, origin[2] * 1.45];
      const kind = ev.replayKind || ev.type || 'gunib_canister';

      if (kind === 'gunib_avalanche') {
        spawnAvalanche(origin, targetPos);
        for (let i = 0; i < 6; i++) {
          smokeSys.spawnSmoke({
            x: targetPos[0] + (Math.random() - 0.5) * 2.2,
            y: targetPos[1] + 0.5,
            z: targetPos[2] + (Math.random() - 0.5) * 2.2,
            scale: 1.15,
            colorHex: '#c9bc9f',
            flash: i === 0
          });
        }
        arcSys.spawnImpactShockwave({
          x: targetPos[0],
          y: targetPos[1] + 0.25,
          z: targetPos[2],
          color: 0xd97706,
          maxRadius: 3.8,
          life: 0.9
        });
      } else if (kind === 'gunib_canister') {
        arcSys.spawnShellArc({
          from: { x: origin[0], y: origin[1] + 0.65, z: origin[2] },
          to: { x: targetPos[0], y: targetPos[1] + 0.4, z: targetPos[2] },
          apex: 2.6,
          duration: 0.72,
          color: 0xfb923c
        });
        volleySys.spawnVolleyBurst({
          x: origin[0],
          y: origin[1] + 0.65,
          z: origin[2],
          dirX: targetPos[0] - origin[0],
          dirY: targetPos[1] - origin[1],
          dirZ: targetPos[2] - origin[2],
          count: 8,
          color: 0xfb923c
        });
        for (let i = 0; i < 6; i++) {
          smokeSys.spawnSmoke({
            x: targetPos[0] + (Math.random() - 0.5) * 1.8,
            y: targetPos[1] + 0.5,
            z: targetPos[2] + (Math.random() - 0.5) * 1.8,
            scale: 1.25,
            colorHex: '#4b433b',
            flash: i < 2
          });
        }
        arcSys.spawnImpactShockwave({
          x: targetPos[0],
          y: targetPos[1] + 0.25,
          z: targetPos[2],
          color: 0xfb7185,
          maxRadius: 3.4,
          life: 0.85
        });
      } else {
        volleySys.spawnVolleyBurst({
          x: origin[0],
          y: origin[1] + 0.6,
          z: origin[2],
          dirX: targetPos[0] - origin[0],
          dirY: targetPos[1] - origin[1],
          dirZ: targetPos[2] - origin[2],
          count: 10,
          color: 0xfbbf24
        });
        smokeSys.spawnSmoke({
          x: origin[0],
          y: origin[1] + 0.65,
          z: origin[2],
          scale: 0.95,
          colorHex: '#d8d3c8',
          flash: true
        });
      }

      if (soundEnabledRef.current) {
        if (spatialAudioRef.current) {
          unlockSpatialBattleAudio(true);
          const spatialCue =
            kind === 'gunib_avalanche'
              ? 'camouflet_3d'
              : kind === 'gunib_canister'
              ? 'cannon_3d'
              : 'rifle_murid_3d';
          playSpatialBattleSound(
            spatialCue,
            { x: origin[0] * 0.25, y: origin[1] * 0.2, z: origin[2] * 0.25 },
            { enabled: true, environment: 'gorge' }
          );
        } else {
          playHistoricalSound(ev.soundCue || 'cannon', true);
        }
      }

      pushProjectedCallout(
        targetPos,
        ev.titleRu || 'Залп с плато Гуниб',
        ev.titleEn || 'Gunib Plateau Salvo',
        kind === 'gunib_avalanche' ? '#f59e0b' : kind === 'gunib_canister' ? '#fb7185' : '#34d399'
      );
    };

    // Сенсорное и мышиное вращение камеры
    const touchControls = attachUnified3DTouchControls(renderer.domElement, {
      onOrbit: (dx, dy) => {
        camGoalRef.current.yaw -= dx * 0.0065;
        camGoalRef.current.pitch = Math.max(0.22, Math.min(1.18, camGoalRef.current.pitch + dy * 0.005));
      },
      onZoom: (delta) => {
        camGoalRef.current.zoom = Math.max(0.68, Math.min(1.85, camGoalRef.current.zoom * (1 - delta * 0.0012)));
      },
      onPan: (dx, dz) => {
        camGoalRef.current.panX = Math.max(-10, Math.min(10, camGoalRef.current.panX - dx * 0.018));
        camGoalRef.current.panZ = Math.max(-10, Math.min(10, camGoalRef.current.panZ - dz * 0.018));
      }
    });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth || 960);
      const h = Math.max(280, container.clientHeight || 500);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    const fpsGov = createFpsGovernor({
      renderer,
      composer,
      bloomPass,
      postFx,
      profile: mobileProfile,
      arenaName: 'gunib_plateau'
    });
    const sunDirTmp = new THREE.Vector3();
    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      fpsGov.tick(rawDt);
      const dt = pausedRef.current ? 0 : rawDt;
      elapsed += dt;

      // Плавный облёт камеры к целевому ракурсу
      const nextCam = stepDioramaCameraGlide(curCam, camGoalRef.current, rawDt, 5.4);
      Object.assign(curCam, nextCam);
      const dist = 24.5 / Math.max(0.55, curCam.zoom);
      camera.position.set(
        curCam.panX + Math.sin(curCam.yaw) * Math.cos(curCam.pitch) * dist,
        5.8 + Math.sin(curCam.pitch) * dist,
        curCam.panZ + Math.cos(curCam.yaw) * Math.cos(curCam.pitch) * dist
      );
      camera.lookAt(curCam.panX, 4.7, curCam.panZ);
      skyMesh.position.copy(camera.position);

      // Динамический свет и купол неба по выбранному времени суток / погоде
      const lm = lightingModeRef.current;
      if (lm === 'night') {
        sunLight.color.setHex(0x7ca2e8);
        sunLight.intensity = 0.92;
        hemiLight.color.setHex(0x3a4d78);
        scene.fog.color.setHex(0x162034);
        scene.fog.density = 0.0135;
        skyUniforms.uHorizonColor.value.set('#223250');
        skyUniforms.uTintColor.value.set('#4c648f');
        skyUniforms.uNightFactor.value = 0.92;
        cloudMat.color.setHex(0x526585);
        cloudMat.opacity = 0.28;
      } else if (lm === 'mist') {
        sunLight.color.setHex(0xdfe6ee);
        sunLight.intensity = 1.5;
        hemiLight.color.setHex(0xcbd6e2);
        scene.fog.color.setHex(0xb8c5d0);
        scene.fog.density = 0.0195;
        skyUniforms.uHorizonColor.value.set('#c4d0da');
        skyUniforms.uTintColor.value.set('#dce4ec');
        skyUniforms.uNightFactor.value = 0.0;
        cloudMat.color.setHex(0xe8eef4);
        cloudMat.opacity = 0.46;
      } else if (lm === 'day') {
        sunLight.color.setHex(0xfff1d6);
        sunLight.intensity = 2.45;
        hemiLight.color.setHex(0x9bc4ec);
        scene.fog.color.setHex(0x9cb9d4);
        scene.fog.density = 0.0085;
        skyUniforms.uHorizonColor.value.set('#9ec2dc');
        skyUniforms.uTintColor.value.set('#ffffff');
        skyUniforms.uNightFactor.value = 0.0;
        cloudMat.color.setHex(0xf4f7fa);
        cloudMat.opacity = 0.26;
      } else {
        // Фирменный золотисто-розовый рассвет над облаками (25 августа 1859)
        sunLight.color.setHex(0xffb87a);
        sunLight.intensity = 2.38;
        hemiLight.color.setHex(0xf4c2a1);
        scene.fog.color.setHex(0xd4ad96);
        scene.fog.density = 0.011;
        skyUniforms.uHorizonColor.value.set('#e8b28c');
        skyUniforms.uTintColor.value.set('#ffd9ba');
        skyUniforms.uNightFactor.value = 0.0;
        cloudMat.color.setHex(0xf6dfd0);
        cloudMat.opacity = 0.34;
      }

      // Плывущее море облаков под обрывом
      for (let i = 0; i < cloudPlanes.length; i++) {
        const cp = cloudPlanes[i];
        cp.ang += cp.speed * dt;
        cp.mesh.position.set(
          Math.cos(cp.ang) * cp.rad,
          cp.baseY + Math.sin(elapsed * 0.6 + i) * 0.16,
          Math.sin(cp.ang) * cp.rad
        );
      }

      // Обновляем живые позиции 3 штурмовых колонн Барятинского
      const liveCols = gunibStateRef.current?.columns || [];
      for (let i = 0; i < liveCols.length; i++) {
        const col = liveCols[i];
        const entry = columnMeshes[col.id];
        if (!entry) continue;
        const [tx, ty, tz] = sampleAssaultColumnPos(col);
        entry.grp.position.lerp(new THREE.Vector3(tx, ty + 0.05, tz), Math.min(1, rawDt * 3.8));
        entry.grp.lookAt(0, ty + 2.1, 0);
        entry.grp.visible = !col.repelled || col.distance < 96;
      }

      // Кольцо подсветки выбранного сектора плато
      const activeSec =
        GUNIB_SECTORS.find((s) => s.id === (gunibStateRef.current?.selectedSectorId || 'gates')) || GUNIB_SECTORS[0];
      sectorRing.position.set(activeSec.worldPos[0], activeSec.worldPos[1] + 0.12, activeSec.worldPos[2]);
      const pulse = 1.0 + Math.sin(elapsed * 3.6) * 0.08;
      sectorRing.scale.set(pulse, pulse, 1);

      // Парящие беркуты и развевающиеся знамёна
      sunDirTmp.copy(sunLight.position).normalize();
      eagles.forEach((eg, idx) => {
        const a = elapsed * eg.speed + eg.phase;
        eg.obj.position.set(Math.cos(a) * eg.radius, eg.alt + Math.sin(a * 2.0) * 0.4, Math.sin(a) * eg.radius);
        eg.obj.rotation.y = -a;
        updatePhotorealGoldenEagle(eg.obj, elapsed, idx === 0 ? sunDirTmp : null);
      });
      updateOrnateBanners(banners, elapsed, 1.15);
      gunibHeroForest.update(elapsed, { windStrength: 0.032, sunDir: sunLight.position });
      gunibOuterForest.update(elapsed, { windStrength: 0.022, sunDir: sunLight.position });
      gunibUndergrowthPack.update(elapsed, { windStrength: 0.028, sunDir: sunLight.position });
      if (birchCrownMat.userData?.heroTreeUniforms) {
        birchCrownMat.userData.heroTreeUniforms.uTime.value = elapsed;
        birchCrownMat.userData.heroTreeUniforms.uSunDir.value.copy(sunLight.position).normalize();
      }
      if (plateauMeadow) updateGrassMeadow(plateauMeadow, elapsed, 1.12);

      // Физика катящихся 3D-валунов камнепада
      for (let i = activeBoulders.length - 1; i >= 0; i--) {
        const b = activeBoulders[i];
        b.life -= dt;
        b.vy -= 12.5 * dt;
        b.mesh.position.x += b.vx * dt;
        b.mesh.position.z += b.vz * dt;
        b.mesh.position.y += b.vy * dt;
        const groundY = sampleGunibY(b.mesh.position.x, b.mesh.position.z) + 0.25;
        if (b.mesh.position.y < groundY) {
          b.mesh.position.y = groundY;
          b.vy = Math.abs(b.vy) * 0.32;
        }
        b.mesh.rotation.x += b.spinX * dt;
        b.mesh.rotation.z += b.spinZ * dt;
        if (b.life <= 0) {
          vfxGroup.remove(b.mesh);
          activeBoulders.splice(i, 1);
        }
      }

      smokeSys.update(dt, camera, 0.26, 0.05);
      volleySys.update(dt);
      arcSys.update(dt, elapsed);
      driftSys.update(elapsed, {
        seasonPhase: 'autumn',
        weatherMode: lm === 'mist' ? 'mist' : 'clear',
        timeOfDay: lm === 'night' ? 'night' : 'day'
      });

      if (soundEnabledRef.current && spatialAudioRef.current) {
        updateSpatialBattleScape({
          enabled: !pausedRef.current,
          mode: 'gorge',
          camera,
          riverPoint: { x: 0, y: 0.4, z: 14 },
          weatherMode: lm === 'mist' ? 'mist' : 'clear'
        });
      }

      setFloatingCallouts((prev) => (prev.length ? stepFloatingCallouts(prev, rawDt, 4) : prev));
      if (composer) composer.render();
      else renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      touchControls?.dispose?.();
      suspendSpatialBattleAudio();
      eagles.forEach((eg) => disposePhotorealEagleInstance(eg.obj));
      disposePhotorealFortressInstance(gunibTower);
      gunibCannons.forEach((g) => disposePhotorealCorpsInstance(g));
      muridSquads.forEach((s) => disposePhotorealCorpsInstance(s));
      Object.values(columnMeshes).forEach((e) => disposePhotorealCorpsInstance(e.impCol));
      birchCrownMat.userData?.customDepthMaterial?.dispose?.();
      gunibOuterForest.dispose();
      gunibHeroForest.dispose();
      gunibUndergrowthPack.dispose();
      gunibRocksPack.dispose();
      trackedGeos.forEach((g) => g.dispose?.());
      trackedMats.forEach((m) => m.dispose?.());
      trackedTex.forEach((tx) => tx.dispose?.());
      plateauMeadow?.dispose?.();
      pbrPack?.dispose?.();
      composer?.dispose?.();
      fpsGov?.dispose?.();
      renderer.dispose();
    };
  }, []);

  const gunibFeedEntries = (battleFeed || []).filter((e) => e.arena === 'gunib');
  const latestFeedEntry = gunibFeedEntries[0] || null;

  return (
    <div
      className={`relative w-full rounded-xl overflow-hidden border border-amber-500/45 bg-[#120f0d] shadow-2xl select-none transition-all ${
        tallCinema ? 'h-[560px] sm:h-[640px]' : 'h-[400px] sm:h-[470px]'
      }`}
    >
      {/* 3D WebGL2 Canvas Mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {!webglReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#14100d] text-amber-200 font-serif text-sm p-6 text-center">
          {t(
            'WebGL2 недоступен — тактический пульт обороны Верхнего Гуниба работает в режиме расчёта.',
            'WebGL2 unavailable — Upper Gunib tactical command runs in calculation mode.'
          )}
        </div>
      )}

      {/* Единая верхняя строка HUD (адаптивно без перекрытий на мобильных 430px) */}
      <div className="absolute top-2.5 inset-x-2.5 z-20 flex flex-wrap items-start justify-between gap-1.5 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <span className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-[#120e0b]/90 backdrop-blur border border-amber-500/45 text-[11px] font-serif font-bold text-amber-200 shadow-lg">
            🏔️ {t('Верхний Гуниб • 2350 м', 'Upper Gunib • 2,350m')}
          </span>
          <div className="flex items-center gap-1 bg-[#120e0b]/85 backdrop-blur border border-stone-700/80 rounded-lg p-0.5 text-[10px] font-mono">
            {[
              ['dawn_mist', '🌅', 'Рассвет', 'Dawn'],
              ['day', '☀️', 'День', 'Day'],
              ['mist', '🌫️', 'Туман', 'Mist'],
              ['night', '🌙', 'Ночь', 'Night']
            ].map(([id, ico, ru, en]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLightingMode(id)}
                className={`px-1.5 py-0.5 rounded cursor-pointer transition ${
                  lightingMode === id
                    ? 'bg-amber-400 text-stone-950 font-bold'
                    : 'text-stone-300 hover:text-amber-200'
                }`}
                title={t(ru, en)}
              >
                {ico} <span className="hidden sm:inline">{t(ru, en)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Правая панель: Камера, 3D-звук, Пауза */}
        <div ref={cameraMenuRef} className="relative flex items-center gap-1.5 pointer-events-auto">
          {onTogglePause && (
            <button
              type="button"
              onClick={onTogglePause}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-mono font-bold border cursor-pointer transition ${
                tacticalPaused
                  ? 'bg-amber-400 text-stone-950 border-amber-200'
                  : 'bg-[#120e0b]/88 text-stone-200 border-stone-700 hover:border-amber-500/50'
              }`}
            >
              {tacticalPaused ? `▶ ${t('Пауза', 'Paused')}` : `⏸ ${t('Пауза', 'Pause')}`}
            </button>
          )}
          <button
            type="button"
            onClick={() => setSpatialAudioOn((v) => !v)}
            className={`px-2 py-1 rounded-lg text-[10.5px] font-mono font-bold border cursor-pointer transition ${
              spatialAudioOn
                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50'
                : 'bg-[#120e0b]/88 text-stone-400 border-stone-700'
            }`}
          >
            {spatialAudioOn ? '🔊 3D' : '🔇 3D'}
          </button>
          <button
            type="button"
            onClick={() => setCameraMenuOpen((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-[#120e0b]/90 hover:bg-stone-800 border border-amber-500/45 text-amber-200 text-[10.5px] font-serif font-bold cursor-pointer"
          >
            🎥 {t('Камера', 'Camera')} ▾
          </button>

          {cameraMenuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-52 bg-[#14100d]/96 backdrop-blur-xl border border-amber-500/50 rounded-xl p-2 shadow-2xl space-y-1 text-[11px] z-30">
              {[
                ['panorama', '🏔️ Панорама плато (2350 м)', '🏔️ Plateau Panorama (2,350m)'],
                ['gates', '🚪 Гунибские ворота', '🚪 Gunib Gates'],
                ['cliff_trail', '🧗 Кегерский обрыв', '🧗 Keger Precipice'],
                ['upper_aul', '🕌 Аул и Мечеть', '🕌 Upper Aul & Mosque'],
                ['birch_grove', '🌿 Берёзовая роща', '🌿 Birch Grove']
              ].map(([id, ru, en]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    const preset = GUNIB_CAMERA_PRESETS[id] || GUNIB_CAMERA_PRESETS.panorama;
                    camGoalRef.current = { ...preset };
                    setActivePreset(id);
                    if (id !== 'panorama' && setSelectedSectorId) setSelectedSectorId(id);
                    setCameraMenuOpen(false);
                  }}
                  className={`w-full text-left px-2 py-1 rounded cursor-pointer transition ${
                    activePreset === id
                      ? 'bg-amber-400 text-stone-950 font-bold'
                      : 'text-stone-200 hover:bg-stone-800'
                  }`}
                >
                  {t(ru, en)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setTallCinema((v) => !v);
                  setCameraMenuOpen(false);
                }}
                className="w-full text-left px-2 py-1 rounded border-t border-stone-800 pt-1.5 text-sky-300 hover:bg-stone-800 cursor-pointer"
              >
                {tallCinema ? t('⊟ Обычная высота', '⊟ Standard Height') : t('⊞ Кино-режим 3D', '⊞ Tall Cinema Mode')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Плашка активного 3D-повтора залпа / камнепада */}
      {activeReplayBanner && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-amber-500/95 text-stone-950 font-mono text-[11px] font-extrabold shadow-xl border border-amber-200">
          🎬 {t('ПОВТОР:', 'REPLAY:')} {t(activeReplayBanner.titleRu, activeReplayBanner.titleEn)}
        </div>
      )}

      {/* Всплывающие 3D-сводки залпов (разнесены по вертикали, без наложения) */}
      {floatingCallouts.map((co, idx) => (
        <div
          key={co.id}
          className="absolute z-10 pointer-events-none px-2.5 py-1 rounded-lg bg-[#120e0b]/92 border text-[10.5px] font-mono font-bold shadow-xl whitespace-nowrap"
          style={{
            left: `${co.xPct}%`,
            top: `${Math.max(14, co.yPct - co.age * 7 - idx * 7)}%`,
            transform: 'translate(-50%, -50%)',
            borderColor: co.color,
            color: co.color,
            opacity: Math.max(0, 1 - co.age / co.ttl)
          }}
        >
          {t(co.titleRu, co.titleEn)}
        </div>
      ))}

      {/* Нижняя левая панель быстрого выбора 4 секторов плато */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap gap-1 max-w-[66%]">
        {GUNIB_SECTORS.map((sec) => {
          const isSel = selectedSectorId === sec.id;
          const secData = gunibState?.sectors?.[sec.id];
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                setSelectedSectorId?.(sec.id);
                camGoalRef.current = { ...GUNIB_CAMERA_PRESETS[sec.id] };
                setActivePreset(sec.id);
              }}
              className={`px-2 py-1 rounded-lg text-[10px] font-serif font-bold border cursor-pointer transition backdrop-blur ${
                isSel
                  ? 'bg-amber-400 text-stone-950 border-amber-200 shadow'
                  : 'bg-[#120e0b]/85 text-stone-200 border-stone-700/90 hover:border-amber-400/60'
              }`}
            >
              {t(sec.shortRu, sec.shortEn)}{' '}
              <span className={isSel ? 'text-stone-900 font-mono' : 'text-emerald-300 font-mono'}>
                {secData?.integrity ?? 100}%
              </span>
            </button>
          );
        })}
      </div>

      {/* Нижний правый HUD: 1-клик Повтор + Живой журнал боя */}
      <div ref={feedMenuRef} className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5">
        {latestFeedEntry && (
          <button
            type="button"
            onClick={() => handleReplayFeedEntry(latestFeedEntry)}
            className="px-2.5 py-1 rounded-lg bg-amber-500/90 hover:bg-amber-400 text-stone-950 text-[10.5px] font-mono font-extrabold shadow-lg cursor-pointer"
          >
            ↻ {t('Повтор', 'Replay')}
          </button>
        )}
        <button
          type="button"
          onClick={() => setFeedOpen((v) => !v)}
          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-mono font-bold border cursor-pointer backdrop-blur ${
            feedOpen
              ? 'bg-amber-400 text-stone-950 border-amber-200'
              : 'bg-[#120e0b]/90 text-amber-200 border-amber-500/45 hover:bg-stone-800'
          }`}
        >
          📜 {t('Сводка', 'Feed')} ({gunibFeedEntries.length})
        </button>

        {feedOpen && (
          <div className="absolute right-0 bottom-full mb-2 w-[min(90vw,340px)] max-h-64 overflow-y-auto bg-[#120e0b]/96 backdrop-blur-xl border border-amber-500/50 rounded-xl p-2.5 shadow-2xl space-y-2 z-30 text-[11px]">
            <div className="flex items-center justify-between border-b border-stone-800 pb-1">
              <span className="font-serif font-bold text-amber-300 uppercase text-[10px]">
                📜 {t('Живой журнал обороны Гуниба', 'Upper Gunib Live Combat Feed')}
              </span>
              <button
                type="button"
                onClick={() => setFeedOpen(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            {gunibFeedEntries.length === 0 ? (
              <div className="text-stone-400 text-[10.5px] py-2">
                {t(
                  'Отдайте первый приказ на плато — здесь появятся сводки с кнопкой 3D-повтора.',
                  'Issue your first order on the plateau — live entries with 3D replay will appear here.'
                )}
              </div>
            ) : (
              gunibFeedEntries.map((ev) => (
                <div
                  key={ev.id || ev.seq}
                  className="p-2 rounded-lg bg-stone-900/90 border border-stone-800 space-y-1.5"
                >
                  <div className="font-serif font-bold text-amber-200 leading-snug">
                    {t(ev.titleRu, ev.titleEn)}
                  </div>
                  <div className="text-[10px] text-stone-300 leading-snug">
                    {t(ev.detailRu || ev.subtitleRu, ev.detailEn || ev.subtitleEn)}
                  </div>
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleFocusFeedEntry(ev)}
                      className="px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-sky-200 font-mono text-[10px] cursor-pointer"
                    >
                      🎯 {t('Точка', 'Focus')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReplayFeedEntry(ev)}
                      className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/45 text-amber-200 font-mono text-[10px] font-bold cursor-pointer"
                    >
                      ↻ {t('Повторить залп', 'Replay Volley')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
