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
  resolveViewportOverlayCollisions,
  stepDioramaCameraGlide,
  stepFloatingCallouts
} from '../../game/vfxMath3D.js';
import {
  attachCinematicPostFX,
  createBillowingSmokeTexture,
  createBlackPowderSmokeSystem
} from '../shared/caucasusAtmosphereAndPostFX.js';
import {
  attachUnified3DTouchControls,
  createFpsGovernor,
  createViewportVisibilityGuard,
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
  updatePhotorealCorpsAsset,
  disposePhotorealCorpsInstance
} from '../shared/caucasusPhotorealColumnsArtillery3D.js';
import {
  createPhotorealVainakhTowerInstance,
  disposePhotorealFortressInstance
} from '../shared/caucasusPhotorealFortresses3D.js';
import {
  attachStudioFortressToGroup,
  disposeStudioFortressState,
  updateStudioFortressState
} from '../shared/caucasusStudioFortresses3D.js';
import {
  createPhotorealCavalryInstance,
  updatePhotorealCavalry,
  disposePhotorealCavalryInstance
} from '../shared/caucasusPhotorealCavalry3D.js';
import {
  createHearthSmokeSystem,
  createOrnateBannerMesh,
  createSeasonalAtmosphereDriftSystem,
  createSiegeBallisticArcSystem,
  updateOrnateBanners
} from '../shared/caucasusEnvironmentalLife3D.js';
import { createCombatVFXSystem } from '../shared/caucasusCombatVFX3D.js';
import {
  applyBattleTerrainPBRShader,
  createGorgeStrataBumpCanvas,
  createGunibGeoTextures,
  createPhotorealSkyDome,
  createSeamlessOuterValley
} from './tacticalBattle3DShaders.js';
import { createPhotorealDistantRidgeMaterial } from '../map/caucasusPhotorealShaders.js';
import {
  GUNIB_REAL_GEODATA,
  sampleGunibMesaMask,
  sampleGunibRealY
} from '../../data/gunibRealGeoData.js';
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

// 1:1 реальный геодезический рельеф плато Верхний Гуниб (NASA SRTM 129x129 + ESRI спутник, 42°24′02″N 46°55′17″E)
function sampleGunibY(wx, wz) {
  return sampleGunibRealY(wx, wz);
}

const GUNIB_LM = GUNIB_REAL_GEODATA.landmarks;
const GUNIB_SECTOR_ANCHORS = Object.freeze({
  gates: [GUNIB_LM.gates.wx - 0.8, GUNIB_LM.gates.wz - 0.5],
  cliff_trail: [GUNIB_LM.cliff_trail.wx, GUNIB_LM.cliff_trail.wz + 0.7],
  upper_aul: [GUNIB_LM.upper_aul.wx, GUNIB_LM.upper_aul.wz],
  birch_grove: [GUNIB_LM.birch_grove.wx, GUNIB_LM.birch_grove.wz]
});

function getGunibSectorWorldPos(sectorId) {
  const [sx, sz] = GUNIB_SECTOR_ANCHORS[sectorId] || GUNIB_SECTOR_ANCHORS.gates;
  return [sx, sampleGunibY(sx, sz), sz];
}

// Координаты наступающих колонн вдоль 3 реальных подходов к плато Гуниб по live distance (100 = долина, 0 = гребень)
function sampleAssaultColumnPos(col) {
  const frac = Math.max(0.06, Math.min(1.0, (col?.distance ?? 75) / 100));
  if (col?.sectorId === 'gates') {
    const wx = GUNIB_LM.gates.wx + frac * 6.2;
    const wz = GUNIB_LM.gates.wz + frac * 3.1 + Math.sin(frac * 4.0) * 0.9;
    return [wx, sampleGunibY(wx, wz), wz];
  }
  if (col?.sectorId === 'cliff_trail') {
    const wx = GUNIB_LM.cliff_trail.wx + Math.sin(frac * 3.1) * 1.4;
    const wz = GUNIB_LM.cliff_trail.wz - 0.8 - frac * 7.8;
    return [wx, sampleGunibY(wx, wz), wz];
  }
  const wx = GUNIB_LM.south_cliff.wx - 3.6 - frac * 2.2 + Math.cos(frac * 3.0) * 1.1;
  const wz = GUNIB_LM.south_cliff.wz + 1.8 + frac * 8.4;
  return [wx, sampleGunibY(wx, wz), wz];
}

const GUNIB_CAMERA_PRESETS = {
  // Драматический юго-восточный панорамный ракурс: клиновидный нос Гунибских ворот на переднем плане,
  // Старый Гуниб, Берёзовая роща в центре и могучая вершина Горы Маяк (2352 м) в глубине над морем облаков!
  panorama: { yaw: 0.52, pitch: 0.43, zoom: 0.72, panX: -0.6, panZ: 0.9 },
  gates: { yaw: 0.86, pitch: 0.4, zoom: 1.42, panX: GUNIB_LM.gates.wx - 0.8, panZ: GUNIB_LM.gates.wz - 0.4 },
  cliff_trail: { yaw: 0.14, pitch: 0.44, zoom: 1.28, panX: GUNIB_LM.cliff_trail.wx, panZ: GUNIB_LM.cliff_trail.wz + 0.5 },
  upper_aul: { yaw: -0.44, pitch: 0.4, zoom: 1.44, panX: GUNIB_LM.upper_aul.wx, panZ: GUNIB_LM.upper_aul.wz },
  birch_grove: { yaw: -0.92, pitch: 0.38, zoom: 1.32, panX: GUNIB_LM.birch_grove.wx, panZ: GUNIB_LM.birch_grove.wz },
  mayak: { yaw: -0.68, pitch: 0.3, zoom: 1.15, panX: GUNIB_LM.mayak_peak.wx + 3.5, panZ: GUNIB_LM.mayak_peak.wz },
  // Истинный спутниковый вид сверху 1:1 (Север строго наверху — точная клиновидная крепость Гуниб!)
  satellite: { yaw: 0.0, pitch: 1.32, zoom: 0.56, panX: -0.5, panZ: -0.2 }
};

const GUNIB_TOPO_LABELS = Object.freeze([
  { id: 'mayak_peak', wx: GUNIB_LM.mayak_peak.wx + 1.4, wz: GUNIB_LM.mayak_peak.wz, yOff: 1.9, ru: 'Гора Маяк (2352 м)', en: 'Mount Mayak (2,352m)', tone: 'gold' },
  { id: 'birch_grove', wx: GUNIB_LM.birch_grove.wx, wz: GUNIB_LM.birch_grove.wz, yOff: 1.8, ru: 'Берёзовая роща Радде', en: 'Radde Birch Grove', tone: 'imamat' },
  { id: 'besedka_shamil', wx: GUNIB_LM.besedka_shamil.wx, wz: GUNIB_LM.besedka_shamil.wz, yOff: 1.65, ru: 'Беседка Шамиля', en: "Shamil's Pavilion", tone: 'stone' },
  { id: 'upper_aul', wx: GUNIB_LM.upper_aul.wx, wz: GUNIB_LM.upper_aul.wz, yOff: 2.85, ru: 'Старый Гуниб и Мечеть', en: 'Old Gunib & Mosque', tone: 'imamat' },
  { id: 'cliff_trail', wx: GUNIB_LM.cliff_trail.wx, wz: GUNIB_LM.cliff_trail.wz, yOff: 1.75, ru: 'Кегерский обрыв', en: 'Keger North Precipice', tone: 'imperial' },
  { id: 'gates', wx: GUNIB_LM.gates.wx - 0.8, wz: GUNIB_LM.gates.wz - 0.5, yOff: 2.35, ru: 'Гунибские ворота', en: 'Gunib Gates', tone: 'gold' }
]);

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
  const [showTopoLabels, setShowTopoLabels] = useState(true);
  const [projectedTopoLabels, setProjectedTopoLabels] = useState([]);

  const cameraMenuRef = useRef(null);
  const feedMenuRef = useRef(null);
  const replayTimerRef = useRef(null);
  const camGoalRef = useRef({ ...GUNIB_CAMERA_PRESETS.panorama });
  const gunibStateRef = useRef(gunibState);
  const lightingModeRef = useRef(lightingMode);
  const pausedRef = useRef(tacticalPaused);
  const spatialAudioRef = useRef(spatialAudioOn);
  const soundEnabledRef = useRef(soundEnabled);
  const showTopoLabelsRef = useRef(showTopoLabels);
  const activePresetRef = useRef(activePreset);
  const triggerVfxRef = useRef(null);
  const lastEventSeqRef = useRef(0);

  useEffect(() => {
    showTopoLabelsRef.current = showTopoLabels;
  }, [showTopoLabels]);

  useEffect(() => {
    activePresetRef.current = activePreset;
  }, [activePreset]);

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

    // 1:1 реальные спутниковые текстуры Верхнего Гуниба (ESRI World Imagery 65×65 + маска клиновидного плато 129×129)
    const gunibGeoTex = createGunibGeoTextures();
    trackTex(gunibGeoTex.satTex);
    trackTex(gunibGeoTex.mesaMaskTex);

    // Бесшовная горная долина и снежный горизонт Большого Кавказа вокруг плато
    const outerValley = createSeamlessOuterValley({
      innerHalfW: 24,
      innerHalfD: 24,
      sampleEdgeHeight: sampleGunibY,
      isForest: false,
      isGunibReal: true,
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
    const horizonMat = trackMat(
      createPhotorealDistantRidgeMaterial({
        color: '#f2e6dc',
        variant: 'gunib',
        side: THREE.DoubleSide,
        fog: false
      })
    );
    const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
    horizonMesh.position.y = 5.5;
    scene.add(horizonMesh);

    // 1. 1:1 ГЕОДЕЗИЧЕСКОЕ ПЛАТО ВЕРХНИЙ ГУНИБ (128×128, NASA SRTM + Спутник ESRI + Triplanar PBR)
    const gridN = mobileProfile.isMobile ? 96 : 128;
    const terrainSize = 48;
    const terrainGeo = trackGeo(new THREE.PlaneGeometry(terrainSize, terrainSize, gridN, gridN));
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wz = posAttr.getZ(i);
      posAttr.setY(i, sampleGunibY(wx, wz));
    }
    terrainGeo.computeVertexNormals();

    const strataCanvas = createGorgeStrataBumpCanvas();
    const strataTex = trackTex(new THREE.CanvasTexture(strataCanvas));
    strataTex.wrapS = THREE.RepeatWrapping;
    strataTex.wrapT = THREE.RepeatWrapping;
    strataTex.repeat.set(6, 6);

    const terrainMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.9,
        metalness: 0.02,
        bumpMap: strataTex,
        bumpScale: 0.24
      })
    );
    applyBattleTerrainPBRShader(terrainMat, {
      heightScale: GUNIB_REAL_GEODATA.heightScale,
      isForest: false,
      isGunibReal: true,
      geoWorldSpan: GUNIB_REAL_GEODATA.worldSpan,
      geoSatTex: gunibGeoTex.satTex,
      waterY: 1.5,
      pbrPack
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    scene.add(terrainMesh);

    // 2. ОБЪЁМНОЕ 360° GLSL-МОРЕ ОБЛАКОВ ПОД ПЛАТО (точно огибает реальный клиновидный обрыв Верхнего Гуниба!)
    const cloudSeaGroup = new THREE.Group();
    const cloudUniforms = {
      uTime: { value: 0.0 },
      uSunDir: { value: sunLight.position.clone().normalize() },
      uLitColor: { value: new THREE.Color('#ffe2c6') },
      uShadowColor: { value: new THREE.Color('#96889d') },
      uDensity: { value: 0.72 }
    };
    const createCloudDeckMaterial = (layerPhase, layerScale, layerAlpha) =>
      trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: cloudUniforms.uTime,
            uSunDir: cloudUniforms.uSunDir,
            uLitColor: cloudUniforms.uLitColor,
            uShadowColor: cloudUniforms.uShadowColor,
            uDensity: cloudUniforms.uDensity,
            uMesaMaskTex: { value: gunibGeoTex.mesaMaskTex },
            uLayerPhase: { value: layerPhase },
            uLayerScale: { value: layerScale },
            uLayerAlpha: { value: layerAlpha }
          },
          vertexShader: `
            #include <common>
            uniform float uTime;
            uniform float uLayerPhase;
            varying vec3 vWorldPos;
            void main() {
              vec3 pos = position;
              vec4 wp = modelMatrix * vec4(pos, 1.0);
              float billow = sin(wp.x * 0.13 + uTime * 0.22 + uLayerPhase) * cos(wp.z * 0.11 - uTime * 0.17);
              wp.y += billow * 0.40;
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            #include <common>
            uniform float uTime;
            uniform vec3 uSunDir;
            uniform vec3 uLitColor;
            uniform vec3 uShadowColor;
            uniform float uDensity;
            uniform sampler2D uMesaMaskTex;
            uniform float uLayerPhase;
            uniform float uLayerScale;
            uniform float uLayerAlpha;
            varying vec3 vWorldPos;

            float cHash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float cNoise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              vec2 u = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x),
                mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x),
                u.y
              );
            }
            float cFbm(vec2 p) {
              float v = 0.0;
              float a = 0.52;
              mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
              for (int i = 0; i < 4; i++) {
                v += a * cNoise(p);
                p = rot * p * 2.04 + vec2(1.7, 9.2);
                a *= 0.48;
              }
              return v;
            }

            void main() {
              // Точное 1:1 огибание реального клиновидного известнякового массива Гуниба с мягким высотным затуханием у склонов
              vec2 mUv = clamp((vWorldPos.xz + vec2(24.0)) / 48.0, 0.0, 1.0);
              float inBox = smoothstep(24.0, 19.5, abs(vWorldPos.x)) * smoothstep(24.0, 19.5, abs(vWorldPos.z));
              vec4 maskData = texture2D(uMesaMaskTex, mUv);
              float mesaInside = maskData.r * inBox;
              float groundY = -0.65 + maskData.g * 11.40;
              float terrainClearance = mix(1.0, 1.0 - smoothstep(vWorldPos.y - 2.1, vWorldPos.y - 0.35, groundY), inBox);
              float outerR = length(vWorldPos.xz);
              float edgeNoise = (cFbm(vWorldPos.xz * 0.14 + vec2(uLayerPhase * 2.1, -uTime * 0.04)) - 0.5) * 6.5;
              float innerFade = (1.0 - smoothstep(0.14, 0.48, mesaInside - edgeNoise * 0.015)) * terrainClearance;
              float outerFade = 1.0 - smoothstep(23.0, 46.0, outerR + edgeNoise);
              float ringMask = innerFade * outerFade;
              if (ringMask < 0.008) discard;

              vec2 drift = vec2(uTime * (0.28 + uLayerPhase * 0.06), -uTime * 0.16);
              vec2 p = vWorldPos.xz * uLayerScale + drift + vec2(uLayerPhase * 4.7, -uLayerPhase * 3.1);
              vec2 warp = vec2(cFbm(p * 0.72), cFbm(p * 0.72 + vec2(5.2, 1.3)));
              float dens = cFbm(p + (warp - 0.5) * 1.45);
              float puffs = smoothstep(0.26, 0.78, dens);

              float densSun = cFbm(p + (warp - 0.5) * 1.45 + normalize(uSunDir.xz) * 0.32);
              float topRim = clamp((dens - densSun) * 2.4 + 0.54, 0.0, 1.0);
              float sunLift = clamp(puffs * 0.55 + topRim * 0.45, 0.0, 1.0);
              vec3 cloudCol = mix(uShadowColor, uLitColor, sunLift);

              float alpha = clamp(puffs * ringMask * uDensity * uLayerAlpha, 0.0, 0.80);
              if (alpha < 0.015) discard;
              gl_FragColor = vec4(cloudCol, alpha);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `
        })
      );

    const cloudPlaneGeo = trackGeo(new THREE.PlaneGeometry(118.0, 118.0, 64, 64));
    cloudPlaneGeo.rotateX(-Math.PI / 2);
    const cloudLower = new THREE.Mesh(cloudPlaneGeo, createCloudDeckMaterial(0.0, 0.068, 0.68));
    cloudLower.position.y = 1.68;
    cloudLower.renderOrder = 1;
    const cloudUpper = new THREE.Mesh(cloudPlaneGeo, createCloudDeckMaterial(1.4, 0.098, 0.44));
    cloudUpper.position.y = 2.24;
    cloudUpper.renderOrder = 2;
    cloudSeaGroup.add(cloudLower, cloudUpper);
    scene.add(cloudSeaGroup);

    // 3. ЗНАКОВЫЕ ОБЪЕКТЫ ПЛАТО ВЕРХНИЙ ГУНИБ (КАМЕННАЯ КЛАДКА PBR, ЗУБЦЫ ВОРОТ, ТЕРРАСНЫЕ САКЛИ, МЕЧЕТЬ И МИНАРЕТ)
    const landmarkGroup = new THREE.Group();
    scene.add(landmarkGroup);

    const stoneWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#dfd9cc',
        map: pbrPack?.rockDiff || pbrPack?.masonryDiff || null,
        normalMap: pbrPack?.masonryNor || null,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: pbrPack?.masonryArm || null,
        roughness: 0.92,
        metalness: 0.02
      })
    );
    const roofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#736759',
        map: pbrPack?.mudDiff || null,
        normalMap: pbrPack?.mudNor || null,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.95,
        metalness: 0.02
      })
    );
    const timberMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#4d3726', roughness: 0.88, metalness: 0.02 })
    );
    const windowGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffe09e',
        emissive: '#f59e0b',
        emissiveIntensity: 1.15,
        roughness: 0.35
      })
    );
    const crescentGoldMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#f5c954', roughness: 0.28, metalness: 0.85 })
    );

    // 3a. Укреплённые Гунибские ворота (Восток): зубчатые каменные стены, бастионные пилоны и арка проезда
    const sampleMinGunibFootprintY = (cx, cz, rx, rz) => {
      const ys = [
        sampleGunibY(cx, cz),
        sampleGunibY(cx - rx, cz - rz),
        sampleGunibY(cx + rx, cz - rz),
        sampleGunibY(cx - rx, cz + rz),
        sampleGunibY(cx + rx, cz + rz)
      ];
      return {
        centerY: ys[0],
        minY: Math.min(...ys),
        maxY: Math.max(...ys)
      };
    };

    const buildCrenellatedWall = (wx, wz, length, height, thickness, rotY) => {
      const grp = new THREE.Group();
      const wFp = sampleMinGunibFootprintY(wx, wz, length * 0.45, length * 0.45);
      const wy = wFp.centerY;
      grp.position.set(wx, wy, wz);
      grp.rotation.y = rotY;
      const bodyBottomRel = wFp.minY - 0.60 - wy;
      const bodyTopRel = height;
      const bodyH = Math.max(height + 0.45, bodyTopRel - bodyBottomRel);
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(thickness, bodyH, length)), stoneWallMat);
      body.position.y = bodyBottomRel + bodyH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      grp.add(body);
      const coping = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(thickness + 0.10, 0.12, length + 0.08)), roofMat);
      coping.position.y = height + 0.04;
      grp.add(coping);
      const merlonCount = Math.max(3, Math.floor(length / 0.62));
      for (let m = 0; m < merlonCount; m++) {
        const mz = -length * 0.42 + (m / Math.max(1, merlonCount - 1)) * length * 0.84;
        const merlon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(thickness * 0.65, 0.34, 0.34)), stoneWallMat);
        merlon.position.set(thickness * 0.16, height + 0.22, mz);
        merlon.castShadow = true;
        grp.add(merlon);
      }
      landmarkGroup.add(grp);
    };
    const gX = GUNIB_LM.gates.wx - 0.8;
    const gZ = GUNIB_LM.gates.wz - 0.5;
    buildCrenellatedWall(gX + 0.5, gZ - 1.55, 2.6, 1.32, 0.86, 0.52);
    buildCrenellatedWall(gX - 0.5, gZ + 1.45, 2.4, 1.32, 0.86, 0.25);

    // Каменный портал и перемычка самих Гунибских ворот (Ворота Шамиля на восточном мысу плато!)
    const gateGroup = new THREE.Group();
    const gFp = sampleMinGunibFootprintY(gX, gZ, 0.9, 1.1);
    const gateY = gFp.centerY;
    gateGroup.position.set(gX, gateY, gZ);
    gateGroup.rotation.y = 0.42;
    const pylonBottomRel = gFp.minY - 0.65 - gateY;
    const pylonTopRel = 1.95;
    const pylonH = Math.max(2.15, pylonTopRel - pylonBottomRel);
    [-0.78, 0.78].forEach((pz) => {
      const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.08, pylonH, 0.56)), stoneWallMat);
      pylon.position.set(0, pylonBottomRel + pylonH * 0.5, pz);
      pylon.castShadow = true;
      pylon.receiveShadow = true;
      gateGroup.add(pylon);
    });
    const gateSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.22, 1.62)), stoneWallMat);
    gateSill.position.set(0, -0.06, 0);
    gateSill.receiveShadow = true;
    gateGroup.add(gateSill);
    const gateArchLintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.58, 2.16)), stoneWallMat);
    gateArchLintel.position.set(0, 1.98, 0);
    gateArchLintel.castShadow = true;
    gateGroup.add(gateArchLintel);
    const gateTimberBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.16, 1.56)), timberMat);
    gateTimberBeam.position.set(0, 1.66, 0);
    gateGroup.add(gateTimberBeam);
    [-0.72, 0.0, 0.72].forEach((mz) => {
      const topMerlon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.32, 0.38)), stoneWallMat);
      topMerlon.position.set(0.18, 2.40, mz);
      topMerlon.castShadow = true;
      gateGroup.add(topMerlon);
    });
    landmarkGroup.add(gateGroup);

    // 3b. Террасный каменный Аул Старый Верхний Гуниб + Соборная Мечеть + Беседка Шамиля + Тур Горы Маяк (2352 м)
    const aulChimneys = [];
    const buildMountainSaklya = (hx, hz, w, h, d, rotY = 0) => {
      const sFp = sampleMinGunibFootprintY(hx, hz, w * 0.52, d * 0.52);
      const hy = sFp.centerY;
      const grp = new THREE.Group();
      grp.position.set(hx, hy, hz);
      grp.rotation.y = rotY;
      const plinthBottomRel = sFp.minY - 0.65 - hy;
      const plinthH = Math.max(0.55, 0.14 - plinthBottomRel);
      const saklyaPlinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w + 0.16, plinthH, d + 0.16)),
        stoneWallMat
      );
      saklyaPlinth.position.y = plinthBottomRel + plinthH * 0.5;
      saklyaPlinth.castShadow = true;
      saklyaPlinth.receiveShadow = true;
      grp.add(saklyaPlinth);
      const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h + 0.48, d)), stoneWallMat);
      body.position.y = h * 0.5 - 0.22;
      body.castShadow = true;
      body.receiveShadow = true;
      grp.add(body);
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.22, 0.14, d + 0.22)), roofMat);
      roof.position.y = h + 0.05;
      roof.castShadow = true;
      roof.receiveShadow = true;
      grp.add(roof);
      const beamCount = Math.max(3, Math.round(w * 2.2));
      for (let b = 0; b < beamCount; b++) {
        const bx = -w * 0.42 + (b / Math.max(1, beamCount - 1)) * w * 0.84;
        const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.08, d + 0.38)), timberMat);
        beam.position.set(bx, h - 0.04, 0);
        grp.add(beam);
      }
      const loggiaRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.78, 0.09, 0.08)), timberMat);
      loggiaRail.position.set(0, h * 0.52, d * 0.5 + 0.14);
      grp.add(loggiaRail);
      [-w * 0.36, 0, w * 0.36].forEach((px) => {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, h * 0.96, 0.07)), timberMat);
        post.position.set(px, h * 0.5, d * 0.5 + 0.14);
        grp.add(post);
      });
      [-w * 0.24, w * 0.24].forEach((wx) => {
        const winFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.28, 0.06)), windowGlowMat);
        winFront.position.set(wx, h * 0.62, d * 0.5 + 0.01);
        const winBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.24, 0.06)), windowGlowMat);
        winBack.position.set(wx, h * 0.60, -d * 0.5 - 0.01);
        grp.add(winFront, winBack);
      });
      const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.36, 0.24)), stoneWallMat);
      chimney.position.set(w * 0.28, h + 0.24, -d * 0.22);
      grp.add(chimney);
      aulChimneys.push({ x: hx + w * 0.24, y: hy + h + 0.44, z: hz - d * 0.18 });
      landmarkGroup.add(grp);
    };

    const aulX = GUNIB_LM.upper_aul.wx;
    const aulZ = GUNIB_LM.upper_aul.wz;
    [
      [aulX - 1.75, aulZ - 0.95, 1.78, 0.94, 1.32, 0.24],
      [aulX + 1.85, aulZ - 0.85, 1.85, 0.98, 1.36, -0.22],
      [aulX - 0.92, aulZ + 1.82, 1.68, 0.90, 1.24, 0.14],
      [aulX + 1.55, aulZ + 1.55, 1.62, 0.86, 1.22, -0.18],
      [aulX + 3.25, aulZ + 0.65, 1.52, 0.82, 1.16, 0.36]
    ].forEach(([hx, hz, w, h, d, ry]) => buildMountainSaklya(hx, hz, w, h, d, ry));

    // Соборная каменная Мечеть Старого Верхнего Гуниба с арочным портиком и восьмигранным минаретом
    const mosqueGroup = new THREE.Group();
    const mFp = sampleMinGunibFootprintY(aulX, aulZ, 1.18, 0.90);
    const mosqueY = mFp.centerY;
    mosqueGroup.position.set(aulX, mosqueY, aulZ);
    mosqueGroup.rotation.y = 0.28;
    const mPlinthBottomRel = mFp.minY - 0.65 - mosqueY;
    const mPlinthH = Math.max(0.70, 0.16 - mPlinthBottomRel);
    const mosquePlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.44, mPlinthH, 1.88)), stoneWallMat);
    mosquePlinth.position.y = mPlinthBottomRel + mPlinthH * 0.5;
    mosquePlinth.castShadow = true;
    mosquePlinth.receiveShadow = true;
    mosqueGroup.add(mosquePlinth);
    const mosqueFallbackGrp = new THREE.Group();
    mosqueGroup.add(mosqueFallbackGrp);
    const mosqueHall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.25, 1.52, 1.68)), stoneWallMat);
    mosqueHall.position.y = 0.62;
    mosqueHall.castShadow = true;
    mosqueHall.receiveShadow = true;
    const mosqueCornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.46, 0.16, 1.88)), roofMat);
    mosqueCornice.position.y = 1.42;
    mosqueCornice.castShadow = true;
    const mosqueDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.66, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), roofMat);
    mosqueDome.position.set(0, 1.46, 0);
    mosqueDome.castShadow = true;
    const domeFinial = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.04, 0.42, 8)), crescentGoldMat);
    domeFinial.position.set(0, 2.26, 0);
    [-0.68, 0.0, 0.68].forEach((ax) => {
      const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.48, 0.08)), windowGlowMat);
      win.position.set(ax, 0.72, 0.85);
      mosqueFallbackGrp.add(win);
    });
    const minaretBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.95, 0.64)), stoneWallMat);
    minaretBase.position.set(-1.08, 0.35, 0.62);
    minaretBase.castShadow = true;
    const minaretShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.21, 0.29, 2.35, 8)), stoneWallMat);
    minaretShaft.position.set(-1.08, 1.95, 0.62);
    minaretShaft.castShadow = true;
    const minaretBalcony = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.33, 0.27, 0.22, 8)), timberMat);
    minaretBalcony.position.set(-1.08, 2.86, 0.62);
    const minaretCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.25, 0.64, 8)), roofMat);
    minaretCap.position.set(-1.08, 3.38, 0.62);
    minaretCap.castShadow = true;
    const minaretFinial = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.03, 0.38, 6)), crescentGoldMat);
    minaretFinial.position.set(-1.08, 3.84, 0.62);
    mosqueFallbackGrp.add(
      mosqueHall,
      mosqueCornice,
      mosqueDome,
      domeFinial,
      minaretBase,
      minaretShaft,
      minaretBalcony,
      minaretCap,
      minaretFinial
    );
    const mosqueStudioHost = new THREE.Group();
    mosqueGroup.add(mosqueStudioHost);
    const gunibMosqueStudioState = attachStudioFortressToGroup(mosqueStudioHost, 'mosque', {
      scale: 0.35,
      yOffset: -0.05,
      onReady: () => {
        mosqueFallbackGrp.visible = false;
      }
    });
    landmarkGroup.add(mosqueGroup);

    // Знаменитая Беседка Шамиля (ротонда на поляне Верхнего Гуниба — 25 августа 1859 г.)
    const besX = GUNIB_LM.besedka_shamil.wx;
    const besZ = GUNIB_LM.besedka_shamil.wz;
    const besGrp = new THREE.Group();
    const besFp = sampleMinGunibFootprintY(besX, besZ, 0.95, 0.95);
    const besY = besFp.centerY;
    besGrp.position.set(besX, besY, besZ);
    const besBottomRel = besFp.minY - 0.65 - besY;
    const besH = Math.max(0.55, 0.22 - besBottomRel);
    const besPlinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.18, besH, 8)), stoneWallMat);
    besPlinth.position.y = besBottomRel + besH * 0.5;
    besPlinth.castShadow = true;
    besPlinth.receiveShadow = true;
    besGrp.add(besPlinth);
    for (let c = 0; c < 6; c++) {
      const ca = (c / 6) * Math.PI * 2;
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 1.05, 8)), stoneWallMat);
      col.position.set(Math.cos(ca) * 0.72, 0.72, Math.sin(ca) * 0.72);
      col.castShadow = true;
      besGrp.add(col);
    }
    const besRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.05, 0.52, 8)), roofMat);
    besRoof.position.y = 1.48;
    besRoof.castShadow = true;
    besGrp.add(besRoof);
    landmarkGroup.add(besGrp);

    // Каменная сторожевая башня-маяк на западной вершине Горы Маяк (2352 м)
    const mayakX = GUNIB_LM.mayak_peak.wx + 1.4;
    const mayakZ = GUNIB_LM.mayak_peak.wz;
    const mayakTower = createPhotorealVainakhTowerInstance({ scale: 1.05, castShadow: true });
    mayakTower.position.set(mayakX, sampleGunibY(mayakX, mayakZ) - 0.14, mayakZ);
    landmarkGroup.add(mayakTower);

    // Лёгкий дымок из очагов каменных саклей аула Верхний Гуниб
    const gunibHearthSmoke = createHearthSmokeSystem({
      chimneys: aulChimneys,
      maxChimneys: 8,
      puffsPerChimney: 7,
      baseScale: 0.26,
      riseHeight: 1.85,
      windX: 0.62,
      windZ: -0.22,
      speed: 0.20,
      opacity: 0.38
    });
    scene.add(gunibHearthSmoke.mesh);

    const gunibTower = createPhotorealVainakhTowerInstance({ scale: 0.96, castShadow: true });
    gunibTower.position.set(aulX + 0.55, sampleGunibY(aulX + 0.55, aulZ - 1.85) - 0.14, aulZ - 1.85);
    landmarkGroup.add(gunibTower);

    // 3b-bis. Мощёный военный серпантин от подъёма к Гунибским воротам до аула и Беседки Шамиля + каменные тумбы откоса
    const roadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(gX + 3.8, 0, gZ + 1.4),
      new THREE.Vector3(gX + 1.8, 0, gZ + 0.6),
      new THREE.Vector3(gX, 0, gZ),
      new THREE.Vector3(aulX + 5.2, 0, aulZ + 2.8),
      new THREE.Vector3(aulX + 2.2, 0, aulZ + 1.8),
      new THREE.Vector3(aulX + 0.6, 0, aulZ + 1.0),
      new THREE.Vector3(besX + 0.8, 0, besZ + 0.9),
      new THREE.Vector3(GUNIB_LM.birch_grove.wx + 1.2, 0, GUNIB_LM.birch_grove.wz + 1.2)
    ]);
    const roadSegs = 68;
    const roadHalfW = 0.54;
    const roadPos = new Float32Array((roadSegs + 1) * 2 * 3);
    const roadUvs = new Float32Array((roadSegs + 1) * 2 * 2);
    const roadIndices = [];
    const parapetAnchors = [];
    for (let s = 0; s <= roadSegs; s++) {
      const u = s / roadSegs;
      const pt = roadCurve.getPointAt(u);
      const tan = roadCurve.getTangentAt(u);
      const nx = -tan.z;
      const nz = tan.x;
      const nLen = Math.hypot(nx, nz) || 1;
      const px = nx / nLen;
      const pz = nz / nLen;
      const lx = pt.x - px * roadHalfW;
      const lz = pt.z - pz * roadHalfW;
      const rx = pt.x + px * roadHalfW;
      const rz = pt.z + pz * roadHalfW;
      const ly = sampleGunibY(lx, lz) + 0.045;
      const ry = sampleGunibY(rx, rz) + 0.045;

      const vBase = s * 2;
      roadPos[vBase * 3] = lx;
      roadPos[vBase * 3 + 1] = ly;
      roadPos[vBase * 3 + 2] = lz;
      roadPos[(vBase + 1) * 3] = rx;
      roadPos[(vBase + 1) * 3 + 1] = ry;
      roadPos[(vBase + 1) * 3 + 2] = rz;

      roadUvs[vBase * 2] = 0;
      roadUvs[vBase * 2 + 1] = u * 14.0;
      roadUvs[(vBase + 1) * 2] = 1;
      roadUvs[(vBase + 1) * 2 + 1] = u * 14.0;

      if (s < roadSegs) {
        roadIndices.push(vBase, vBase + 2, vBase + 1, vBase + 1, vBase + 2, vBase + 3);
      }
      if (u >= 0.04 && u <= 0.58 && s % 3 === 0) {
        const useLeft = ly <= ry;
        const cx = useLeft ? lx - px * 0.14 : rx + px * 0.14;
        const cz = useLeft ? lz - pz * 0.14 : rz + pz * 0.14;
        const cy = sampleGunibY(cx, cz);
        parapetAnchors.push({ x: cx, y: cy, z: cz, yaw: Math.atan2(tan.x, tan.z) });
      }
    }
    const roadGeo = trackGeo(new THREE.BufferGeometry());
    roadGeo.setAttribute('position', new THREE.BufferAttribute(roadPos, 3));
    roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();
    const gunibRoadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#b8ab96',
        map: pbrPack?.masonryDiff || pbrPack?.rockDiff || null,
        normalMap: pbrPack?.masonryNor || pbrPack?.rockNor || null,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.90,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      })
    );
    const gunibRoadMesh = new THREE.Mesh(roadGeo, gunibRoadMat);
    gunibRoadMesh.receiveShadow = true;
    landmarkGroup.add(gunibRoadMesh);

    if (parapetAnchors.length > 0) {
      const curbGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.44, 0.34));
      const gunibRoadParapets = new THREE.InstancedMesh(curbGeo, stoneWallMat, parapetAnchors.length);
      gunibRoadParapets.castShadow = true;
      gunibRoadParapets.receiveShadow = true;
      const pDummy = new THREE.Object3D();
      parapetAnchors.forEach((anc, idx) => {
        pDummy.position.set(anc.x, anc.y + 0.02, anc.z);
        pDummy.rotation.set(0, anc.yaw, 0);
        pDummy.updateMatrix();
        gunibRoadParapets.setMatrixAt(idx, pDummy.matrix);
      });
      gunibRoadParapets.instanceMatrix.needsUpdate = true;
      landmarkGroup.add(gunibRoadParapets);
    }

    // 3c. 3 трофейных горных единорога на гребне реального плато (Ворота, Кегерский обрыв, Берёзовая роща)
    const gunibCannons = [];
    [
      { x: gX - 0.9, z: gZ - 0.2, rot: Math.PI * 0.64 },
      { x: GUNIB_LM.cliff_trail.wx + 0.2, z: GUNIB_LM.cliff_trail.wz + 0.8, rot: 0.08 },
      { x: GUNIB_LM.birch_grove.wx + 0.8, z: GUNIB_LM.birch_grove.wz + 2.6, rot: Math.PI * 0.95 }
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

    // 3c-bis. Имам Шамиль и сотник муртазеков у Беседки Шамиля на плато Гуниб
    const gunibHeroes = [];
    [
      { key: 'hero_shamil', x: besX - 1.35, z: besZ + 1.25, scale: 0.78, rotY: 0.42, phase: 0.3 },
      { key: 'hero_murtazek', x: besX + 1.45, z: besZ + 1.05, scale: 0.74, rotY: -0.25, phase: 1.9 }
    ].forEach((hCfg) => {
      const heroMount = createPhotorealCavalryInstance(hCfg.key, {
        scale: hCfg.scale,
        castShadow: true
      });
      heroMount.position.set(hCfg.x, sampleGunibY(hCfg.x, hCfg.z) + 0.02, hCfg.z);
      heroMount.rotation.y = hCfg.rotY;
      landmarkGroup.add(heroMount);
      gunibHeroes.push({ mesh: heroMount, phase: hCfg.phase });
    });

    // 3d. Озеленение реального плато Верхний Гуниб (2352 м): сосново-кедровый пояс и знаменитая Берёзовая роща Радде
    const birchX = GUNIB_LM.birch_grove.wx;
    const birchZ = GUNIB_LM.birch_grove.wz;
    const gunibCedarItems = [];
    const gunibWalnutItems = [];
    for (let i = 0; i < 420 && gunibCedarItems.length + gunibWalnutItems.length < 110; i++) {
      const s1 = Math.sin(i * 127.1 + 4.3) * 43758.5453;
      const s2 = Math.sin(i * 311.7 + 9.1) * 24634.6345;
      const rx = (s1 - Math.floor(s1)) * 2 - 1;
      const rz = (s2 - Math.floor(s2)) * 2 - 1;
      const wx = rx * 20.5;
      const wz = rz * 17.5;
      if (Math.hypot(wx - birchX, wz - birchZ) < 3.4) continue;
      if (Math.hypot(wx - aulX, wz - aulZ) < 3.4) continue;
      if (Math.hypot(wx - gX, wz - gZ) < 3.0) continue;
      if (Math.hypot(wx - besX, wz - besZ) < 2.2) continue;
      if (Math.hypot(wx - mayakX, wz - mayakZ) < 2.4) continue;
      const mVal = sampleGunibMesaMask(wx, wz);
      const wy = sampleGunibY(wx, wz);
      // Сажаем строго внутри зелёной чаши плато (mVal > 0.56) — 0 деревьев в облачном море и на отвесных скалах!
      if (mVal < 0.56 || wy < 3.2) continue;
      if (wy > 9.4) continue; // на голом альпийском пике Горы Маяк (2352 м) деревьев нет
      const grad = Math.hypot(
        sampleGunibY(wx + 0.5, wz) - sampleGunibY(wx - 0.5, wz),
        sampleGunibY(wx, wz + 0.5) - sampleGunibY(wx, wz - 0.5)
      );
      if (grad > 0.62) continue;
      const sc = 0.58 + ((i * 0.37) % 1) * 0.36;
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
      if (wy > 5.8 || i % 3 !== 0) {
        if (gunibCedarItems.length < 76) gunibCedarItems.push(item);
      } else if (gunibWalnutItems.length < 34) {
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
      if (edgeD >= 23.0 && edgeD <= 58.0 && oy > 2.8 && oy < 14.5) {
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
    for (let i = 0; i < 34; i++) {
      const a = i * 2.399;
      const dist = 0.75 + (i % 7) * 0.62;
      const bx = birchX + Math.cos(a) * dist;
      const bz = birchZ + Math.sin(a) * dist;
      if (sampleGunibMesaMask(bx, bz) < 0.52) continue;
      const by = sampleGunibY(bx, bz);
      birchCoords.push({ bx, by, bz, scale: 0.50 + (i % 4) * 0.09, rot: a });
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

    // Колышущийся альпийский луг наверху реального плато Верхний Гуниб
    const plateauMeadow = scatterGrassMeadow({
      sampleHeightAt: sampleGunibY,
      halfW: 21.5,
      halfD: 16.5,
      count: mobileProfile.isMobile ? 4200 : 9600,
      minY: 3.1,
      maxY: 9.6,
      maxGradient: 0.62,
      scaleMin: 0.18,
      scaleMax: 0.36,
      exclude: (x, z) =>
        sampleGunibMesaMask(x, z) < 0.54 ||
        Math.hypot(x - aulX, z - aulZ) < 2.8 ||
        Math.hypot(x - gX, z - gZ) < 2.2
    });
    if (plateauMeadow?.mesh) scene.add(plateauMeadow.mesh);

    // Эталонный высокогорный подлесок Верхнего Гуниба (1024² Кавказский рододендрон + папоротник) и слоистые скалы
    const gunibRhodoItems = [];
    const gunibFernItems = [];
    for (let i = 0; i < 360 && gunibRhodoItems.length + gunibFernItems.length < 104; i++) {
      const s1 = Math.sin(i * 89.17 + 1.4) * 43758.5453;
      const s2 = Math.sin(i * 193.41 + 5.7) * 24634.6345;
      const s3 = Math.sin(i * 307.11 + 2.3) * 19231.1173;
      const rx = s1 - Math.floor(s1);
      const rz = s2 - Math.floor(s2);
      const rs = s3 - Math.floor(s3);
      const wx = -21.0 + rx * 42.0;
      const wz = -16.0 + rz * 32.0;
      if (sampleGunibMesaMask(wx, wz) < 0.54) continue;
      if (Math.hypot(wx - aulX, wz - aulZ) < 3.0) continue;
      if (Math.hypot(wx - gX, wz - gZ) < 2.6) continue;
      if (Math.hypot(wx - besX, wz - besZ) < 1.8) continue;
      const wy = sampleGunibY(wx, wz);
      if (wy < 3.2 || wy > 9.4) continue;
      const grad = Math.hypot(
        sampleGunibY(wx + 0.45, wz) - sampleGunibY(wx - 0.45, wz),
        sampleGunibY(wx, wz + 0.45) - sampleGunibY(wx, wz - 0.45)
      );
      if (grad > 0.65) continue;
      const nearBirchGrove = Math.hypot(wx - birchX, wz - birchZ) < 4.5;
      const sc = 0.64 + rs * 0.40;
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

    // Колотые известняковые выходы Дагестана строго на реальном плато (без «висящих» камней на отвесах!)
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
      const wx = -21.5 + rx * 43.0;
      const wz = -16.5 + rz * 33.0;
      if (Math.hypot(wx - aulX, wz - aulZ) < 3.2) continue;
      if (Math.hypot(wx - gX, wz - gZ) < 2.8) continue;
      if (Math.hypot(wx - besX, wz - besZ) < 2.0) continue;
      const mVal = sampleGunibMesaMask(wx, wz);
      const wy = sampleGunibY(wx, wz);
      const onPlateauTop = mVal >= 0.56 && wy >= 3.4;
      const onFoothill = mVal <= 0.22 && wy >= 0.5 && wy <= 2.4;
      if (!onPlateauTop && !onFoothill) continue;
      const grad = Math.hypot(
        sampleGunibY(wx + 0.5, wz) - sampleGunibY(wx - 0.5, wz),
        sampleGunibY(wx, wz + 0.5) - sampleGunibY(wx, wz - 0.5)
      );
      if (grad > 0.48) continue;
      const sc = 0.36 + rs * 0.28;
      if ((mVal < 0.72 || onFoothill) && gunibOutcropItems.length < 32) {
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

    // Венец выступающих 3D-скальных контрфорсов вдоль крутых известняковых обрывов плато Верхний Гуниб
    const maxRimButtresses = mobileProfile.isMobile ? 42 : 78;
    let gunibRimButtresses = 0;
    for (let gz = -17.0; gz <= 17.0 && gunibRimButtresses < maxRimButtresses; gz += 1.75) {
      for (let gx = -22.0; gx <= 22.0 && gunibRimButtresses < maxRimButtresses; gx += 1.75) {
        const seed = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453);
        const frac = seed - Math.floor(seed);
        const jx = gx + (frac - 0.5) * 0.85;
        const jz = gz + (((seed * 1.73) % 1) - 0.5) * 0.85;
        const mVal = sampleGunibMesaMask(jx, jz);
        if (mVal < 0.22 || mVal > 0.64) continue;
        if (
          Math.hypot(jx - aulX, jz - aulZ) < 2.8 ||
          Math.hypot(jx - gX, jz - gZ) < 2.6 ||
          Math.hypot(jx - besX, jz - besZ) < 2.6 ||
          Math.hypot(jx - mayakX, jz - mayakZ) < 2.6
        ) {
          continue;
        }
        const wy = sampleGunibY(jx, jz);
        if (wy < 2.2 || wy > 10.6) continue;
        const hx = (sampleGunibY(jx + 0.55, jz) - sampleGunibY(jx - 0.55, jz)) / 1.1;
        const hz = (sampleGunibY(jx, jz + 0.55) - sampleGunibY(jx, jz - 0.55)) / 1.1;
        const grad = Math.hypot(hx, hz);
        if (grad < 0.52 || grad > 3.6) continue;

        gunibRimButtresses += 1;
        const entry = {
          x: jx,
          y: wy - 0.34,
          z: jz,
          scaleX: 1.15 + frac * 0.70,
          scaleY: 0.85 + ((seed * 2.17) % 1) * 0.60,
          scaleZ: 0.90 + ((seed * 3.11) % 1) * 0.50,
          rotX: 0.08,
          rotY: Math.atan2(hx, hz) + (frac - 0.5) * 0.52,
          rotZ: 0.05,
          tintSeed: gunibRimButtresses + 120
        };
        if (gunibRimButtresses % 2 === 0) gunibOutcropItems.push(entry);
        else gunibCragItems.push(entry);
      }
    }
    const gunibRocksPack = createCaucasusHeroRocksPack({
      outcropItems: gunibOutcropItems,
      boulderItems: gunibBoulderItems,
      cragItems: gunibCragItems,
      lod: 'forest',
      variantCount: mobileProfile.isMobile ? 2 : 3,
      mossAmount: 0.24,
      wetness: 0.03,
      triplanarScale: 0.90,
      castShadow: true,
      receiveShadow: true,
      seasonPhase: 'summer'
    });
    landmarkGroup.add(gunibRocksPack.group);

    // Плоский известняковый Камень переговоров у Беседки Шамиля и два сигнальных жаровника у Гунибских ворот
    const parleyStoneGeo = trackGeo(createHeroMountainRockGeometry({ style: 'boulder', variant: 0, lod: 'forest' }));
    const parleyStone = new THREE.Mesh(parleyStoneGeo, gunibRocksPack.material);
    parleyStone.scale.set(0.88, 0.36, 0.80);
    parleyStone.position.set(besX - 1.35, sampleGunibY(besX - 1.35, besZ + 0.55) - 0.04, besZ + 0.55);
    parleyStone.castShadow = true;
    parleyStone.receiveShadow = true;
    landmarkGroup.add(parleyStone);

    const brazierEmberMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffa040 })
    );
    const brazierBowlMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1f2328', roughness: 0.72, metalness: 0.65 })
    );
    [
      [gX + 0.3, gZ - 0.85],
      [gX - 0.3, gZ + 0.85]
    ].forEach(([fx, fz]) => {
      const fy = sampleGunibY(fx, fz);
      const brazierGrp = new THREE.Group();
      brazierGrp.position.set(fx, fy, fz);
      const brazierPedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.72, 8)), stoneWallMat);
      brazierPedestal.position.y = 0.11;
      brazierPedestal.castShadow = true;
      brazierPedestal.receiveShadow = true;
      const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.14, 0.18, 8)), brazierBowlMat);
      bowl.position.y = 0.54;
      bowl.castShadow = true;
      const ember = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 8, 8)), brazierEmberMat);
      ember.position.y = 0.64;
      brazierGrp.add(brazierPedestal, bowl, ember);
      landmarkGroup.add(brazierGrp);
    });

    // 3e. Обороняющиеся отряды мюридов и знамёна Имамата на реальных позициях плато
    const banners = [];
    const muridSquads = [];
    [
      { x: aulX + 0.8, z: aulZ + 0.5, faction: 'murid_commander', w: 1.25, h: 0.72, poleH: 2.55 },
      { x: gX - 0.4, z: gZ - 0.6, faction: 'imamat', w: 0.92, h: 0.54, poleH: 2.05 },
      { x: GUNIB_LM.cliff_trail.wx - 0.4, z: GUNIB_LM.cliff_trail.wz + 0.9, faction: 'imamat', w: 0.9, h: 0.52, poleH: 2.0 },
      { x: mayakX + 0.6, z: mayakZ + 0.4, faction: 'imamat', w: 0.95, h: 0.54, poleH: 2.2 }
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
      [gX - 1.2, gZ + 0.3, 0.4],
      [GUNIB_LM.cliff_trail.wx + 0.4, GUNIB_LM.cliff_trail.wz + 1.1, 0.0],
      [birchX + 0.9, birchZ + 1.4, -0.5],
      [aulX + 1.1, aulZ + 0.9, 0.2]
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
    const combatVfx = createCombatVFXSystem({
      parentGroup: vfxGroup,
      smokeSys,
      maxTracers: 56,
      maxSlashes: 24,
      maxBlasts: 14,
      maxMuzzles: 24,
      maxSparks: 190,
      enableFlashLight: true
    });
    const arcSys = createSiegeBallisticArcSystem({
      parentGroup: vfxGroup,
      maxTransientArcs: 8,
      maxShockwaves: 12,
      maxAmbientArcs: 0
    });
    const combatShakeTmp = new THREE.Vector3();
    let gunibVolleyTimer = 0;
    let gunibChargeTimer = 0;
    let gunibRecoilTimer = 0;
    let ambientSkirmishCd = 1.4;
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
      const origin = getGunibSectorWorldPos(sec.id);
      const targetCol =
        (gunibStateRef.current?.columns || []).find((c) => c.sectorId === sec.id) ||
        gunibStateRef.current?.columns?.[0];
      const targetPos = targetCol ? sampleAssaultColumnPos(targetCol) : [origin[0] * 1.25, 2.2, origin[2] * 1.25];
      const kind = ev.replayKind || ev.type || 'gunib_canister';

      if (kind === 'gunib_avalanche') {
        spawnAvalanche(origin, targetPos);
        gunibVolleyTimer = Math.max(gunibVolleyTimer, 0.95);
        gunibChargeTimer = Math.max(gunibChargeTimer, 1.35);
        combatVfx.spawnBattleExplosion({
          x: targetPos[0],
          y: targetPos[1] + 0.75,
          z: targetPos[2],
          scale: 2.25,
          colorHex: '#f97316',
          isCamouflet: true
        });
        for (let i = 0; i < 6; i++) {
          smokeSys.spawnSmoke({
            x: targetPos[0] + (Math.random() - 0.5) * 2.2,
            y: targetPos[1] + 0.5,
            z: targetPos[2] + (Math.random() - 0.5) * 2.2,
            scale: 1.2,
            colorHex: '#c9bc9f',
            flash: i === 0
          });
        }
        arcSys.spawnImpactShockwave({
          x: targetPos[0],
          y: targetPos[1] + 0.25,
          z: targetPos[2],
          colorHex: '#d97706',
          maxRadius: 3.8,
          life: 0.9
        });
      } else if (kind === 'gunib_canister') {
        gunibRecoilTimer = 0.85;
        gunibVolleyTimer = Math.max(gunibVolleyTimer, 1.0);
        arcSys.spawnShellArc({
          from: { x: origin[0], y: origin[1] + 0.65, z: origin[2] },
          to: { x: targetPos[0], y: targetPos[1] + 0.4, z: targetPos[2] },
          apex: 2.6,
          duration: 0.72,
          colorHex: '#fb923c'
        });
        combatVfx.spawnMuzzleBlast({
          x: origin[0],
          y: origin[1] + 0.95,
          z: origin[2],
          dirX: targetPos[0] - origin[0],
          dirY: targetPos[1] - origin[1],
          dirZ: targetPos[2] - origin[2],
          scale: 2.15,
          isCannon: true
        });
        for (let ti = 0; ti < 6; ti++) {
          const spreadX = (ti - 2.5) * 0.52 + (Math.random() - 0.5) * 0.35;
          const spreadZ = (Math.random() - 0.5) * 1.05;
          combatVfx.spawnTracer({
            fromX: origin[0],
            fromY: origin[1] + 0.95,
            fromZ: origin[2],
            toX: targetPos[0] + spreadX,
            toY: targetPos[1] + 0.65 + (Math.random() - 0.5) * 0.25,
            toZ: targetPos[2] + spreadZ,
            speed: 17 + Math.random() * 4,
            colorHex: '#fb923c',
            coreHex: '#fffbeb',
            length: 2.35,
            thickness: 0.095,
            onImpact: ti === 2
              ? () => {
                  combatVfx.spawnBattleExplosion({
                    x: targetPos[0],
                    y: targetPos[1] + 0.65,
                    z: targetPos[2],
                    scale: 2.2,
                    colorHex: '#f97316'
                  });
                }
              : null
          });
        }
        arcSys.spawnImpactShockwave({
          x: targetPos[0],
          y: targetPos[1] + 0.25,
          z: targetPos[2],
          colorHex: '#fb7185',
          maxRadius: 3.4,
          life: 0.85
        });
      } else {
        gunibVolleyTimer = 1.05;
        gunibChargeTimer = Math.max(gunibChargeTimer, 1.15);
        combatVfx.spawnMuzzleBlast({
          x: origin[0],
          y: origin[1] + 0.92,
          z: origin[2],
          dirX: targetPos[0] - origin[0],
          dirY: targetPos[1] - origin[1],
          dirZ: targetPos[2] - origin[2],
          scale: 1.75,
          isCannon: false
        });
        for (let ti = 0; ti < 5; ti++) {
          combatVfx.spawnTracer({
            fromX: origin[0] + (Math.random() - 0.5) * 0.5,
            fromY: origin[1] + 0.92,
            fromZ: origin[2] + (Math.random() - 0.5) * 0.5,
            toX: targetPos[0] + (Math.random() - 0.5) * 1.1,
            toY: targetPos[1] + 0.68,
            toZ: targetPos[2] + (Math.random() - 0.5) * 1.1,
            speed: 18 + Math.random() * 4,
            colorHex: '#fde047',
            coreHex: '#fffbeb',
            length: 2.1,
            thickness: 0.082
          });
        }
        combatVfx.spawnMeleeClash({
          x: targetPos[0],
          y: targetPos[1] + 0.9,
          z: targetPos[2],
          count: 5,
          radius: 1.85
        });
      }

      if (soundEnabledRef.current) {
        if (spatialAudioRef.current) {
          unlockSpatialBattleAudio(true);
          const posOrigin = { x: origin[0] * 0.25, y: origin[1] * 0.2, z: origin[2] * 0.25 };
          const posTarget = { x: targetPos[0] * 0.25, y: targetPos[1] * 0.2, z: targetPos[2] * 0.25 };
          if (kind === 'gunib_avalanche') {
            playSpatialBattleSound('avalanche_3d', posTarget, {
              enabled: true,
              environment: 'gunib',
              bypassCooldown: true
            });
          } else if (kind === 'gunib_canister') {
            playSpatialBattleSound('canister_3d', posOrigin, {
              enabled: true,
              environment: 'gunib',
              bypassCooldown: true
            });
          } else {
            playSpatialBattleSound('rifle_murid_3d', posOrigin, {
              enabled: true,
              environment: 'gunib'
            });
            playSpatialBattleSound('blade_clash_3d', posTarget, {
              enabled: true,
              environment: 'gunib',
              bypassCooldown: true
            });
          }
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
      postFx?.setSize?.(w, h);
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
    const visGuard = createViewportVisibilityGuard(renderer.domElement);
    const sunDirTmp = new THREE.Vector3();
    const topoProjTmp = new THREE.Vector3();
    let topoSyncTimer = 0;
    let lastTopoSig = '';
    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (!visGuard.isActive()) {
        lastTs = now;
        return;
      }
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      fpsGov.tick(rawDt);
      const dt = pausedRef.current ? 0 : rawDt;
      elapsed += dt;

      // Плавный облёт камеры к целевому ракурсу
      const glideRes = stepDioramaCameraGlide(curCam, camGoalRef.current, rawDt, 5.4);
      if (glideRes?.next) Object.assign(curCam, glideRes.next);
      const isSatTopDown = activePresetRef.current === 'satellite';
      const dist = (isSatTopDown ? 29.0 : 25.5) / Math.max(0.5, curCam.zoom);
      const targetBaseY = isSatTopDown ? 4.4 : Math.max(3.4, Math.min(9.2, sampleGunibY(curCam.panX, curCam.panZ) + 0.6));
      camera.position.set(
        curCam.panX + Math.sin(curCam.yaw) * Math.cos(curCam.pitch) * dist,
        targetBaseY + 1.2 + Math.sin(curCam.pitch) * dist,
        curCam.panZ + Math.cos(curCam.yaw) * Math.cos(curCam.pitch) * dist
      );
      camera.lookAt(curCam.panX, targetBaseY, curCam.panZ);
      combatVfx.getCameraShakeOffset(combatShakeTmp);
      camera.position.add(combatShakeTmp);
      skyMesh.position.copy(camera.position);

      gunibVolleyTimer = Math.max(0, gunibVolleyTimer - dt * 1.65);
      gunibChargeTimer = Math.max(0, gunibChargeTimer - dt * 0.95);
      gunibRecoilTimer = Math.max(0, gunibRecoilTimer - dt * 2.1);

      ambientSkirmishCd -= dt;
      if (ambientSkirmishCd <= 0 && dt > 0) {
        ambientSkirmishCd = 1.85 + Math.random() * 1.15;
        const rimOrigin = getGunibSectorWorldPos(Math.random() < 0.5 ? 'gates' : 'cliff_trail');
        const colIdx = Math.floor(Math.random() * Math.max(1, columnMeshes.length));
        const targetCol = columnMeshes[colIdx];
        const tx = targetCol ? targetCol.group.position.x : rimOrigin[0] + 4.5;
        const ty = targetCol ? targetCol.group.position.y + 0.65 : rimOrigin[1] - 0.5;
        const tz = targetCol ? targetCol.group.position.z : rimOrigin[2] + 4.5;
        combatVfx.spawnMuzzleBlast({
          x: rimOrigin[0],
          y: rimOrigin[1] + 0.68,
          z: rimOrigin[2],
          dirX: tx - rimOrigin[0],
          dirY: ty - rimOrigin[1],
          dirZ: tz - rimOrigin[2],
          scale: 0.95,
          isCannon: false
        });
        combatVfx.spawnTracer({
          fromX: rimOrigin[0],
          fromY: rimOrigin[1] + 0.68,
          fromZ: rimOrigin[2],
          toX: tx + (Math.random() - 0.5) * 0.8,
          toY: ty,
          toZ: tz + (Math.random() - 0.5) * 0.8,
          speed: 19,
          colorHex: '#fde047',
          coreHex: '#fffbeb',
          length: 1.25,
          thickness: 0.042
        });
      }

      // Динамический свет и купол неба по выбранному времени суток / погоде
      const lm = lightingModeRef.current;
      updateStudioFortressState(gunibMosqueStudioState, {
        timeOfDay: lm === 'night' ? 'night' : lm === 'mist' ? 'sunset' : 'day',
        seasonPhase: 'autumn'
      });
      if (lm === 'night') {
        sunLight.color.setHex(0x7ca2e8);
        sunLight.intensity = 0.92;
        hemiLight.color.setHex(0x3a4d78);
        scene.fog.color.setHex(0x162034);
        scene.fog.density = 0.0135;
        skyUniforms.uHorizonColor.value.set('#223250');
        skyUniforms.uTintColor.value.set('#4c648f');
        skyUniforms.uNightFactor.value = 0.92;
        cloudUniforms.uLitColor.value.set('#63799c');
        cloudUniforms.uShadowColor.value.set('#222e48');
        cloudUniforms.uDensity.value = 0.62;
        horizonMat.color.set('#283a58');
        horizonMat.userData.shaderUniforms.uHazeColor.value.set('#223250');
      } else if (lm === 'mist') {
        sunLight.color.setHex(0xdfe6ee);
        sunLight.intensity = 1.5;
        hemiLight.color.setHex(0xcbd6e2);
        scene.fog.color.setHex(0xb8c5d0);
        scene.fog.density = 0.0195;
        skyUniforms.uHorizonColor.value.set('#c4d0da');
        skyUniforms.uTintColor.value.set('#dce4ec');
        skyUniforms.uNightFactor.value = 0.0;
        cloudUniforms.uLitColor.value.set('#eef4f8');
        cloudUniforms.uShadowColor.value.set('#9caab8');
        cloudUniforms.uDensity.value = 0.94;
        horizonMat.color.set('#cbd6e0');
        horizonMat.userData.shaderUniforms.uHazeColor.value.set('#c4d0da');
      } else if (lm === 'day') {
        sunLight.color.setHex(0xfff1d6);
        sunLight.intensity = 2.65;
        hemiLight.color.setHex(0x9bc4ec);
        scene.fog.color.setHex(0x9cb9d4);
        scene.fog.density = 0.0054;
        skyUniforms.uHorizonColor.value.set('#9ec2dc');
        skyUniforms.uTintColor.value.set('#ffffff');
        skyUniforms.uNightFactor.value = 0.0;
        cloudUniforms.uLitColor.value.set('#f8fbfe');
        cloudUniforms.uShadowColor.value.set('#96acc2');
        cloudUniforms.uDensity.value = isSatTopDown ? 0.32 : 0.62;
        horizonMat.color.set('#e8f1fa');
        horizonMat.userData.shaderUniforms.uHazeColor.value.set('#9ec2dc');
      } else {
        // Фирменный золотисто-розовый рассвет над облаками (25 августа 1859)
        sunLight.color.setHex(0xffc288);
        sunLight.intensity = 2.58;
        hemiLight.color.setHex(0xf4c6a6);
        scene.fog.color.setHex(0xd4ad96);
        scene.fog.density = 0.0072;
        skyUniforms.uHorizonColor.value.set('#e8b28c');
        skyUniforms.uTintColor.value.set('#ffd9ba');
        skyUniforms.uNightFactor.value = 0.0;
        cloudUniforms.uLitColor.value.set('#ffe2c6');
        cloudUniforms.uShadowColor.value.set('#96889d');
        cloudUniforms.uDensity.value = isSatTopDown ? 0.34 : 0.74;
        horizonMat.color.set('#f6d5be');
        horizonMat.userData.shaderUniforms.uHazeColor.value.set('#e8b28c');
      }

      // Бесшовное течение объёмного моря облаков (в спутниковом виде 1:1 сверху облака скрыты для чистой геодезии) и дымка саклей
      cloudSeaGroup.visible = !isSatTopDown;
      cloudUniforms.uTime.value = elapsed;
      cloudUniforms.uSunDir.value.copy(sunLight.position).normalize();
      gunibHearthSmoke.update(elapsed, {
        windBoost: lm === 'mist' ? 0.72 : 1.05,
        opacity: lm === 'night' ? 0.24 : 0.38
      });

      // Обновляем живые позиции 3 штурмовых колонн Барятинского
      const liveCols = gunibStateRef.current?.columns || [];
      for (let i = 0; i < liveCols.length; i++) {
        const col = liveCols[i];
        const entry = columnMeshes[col.id];
        if (!entry) continue;
        const [tx, ty, tz] = sampleAssaultColumnPos(col);
        entry.grp.position.lerp(new THREE.Vector3(tx, ty + 0.05, tz), Math.min(1, rawDt * 3.8));
        entry.grp.lookAt(aulX, ty + 2.1, aulZ);
        entry.grp.visible = !col.repelled || col.distance < 96;
        updatePhotorealCorpsAsset(entry.impCol, {
          elapsed,
          dt,
          phase: i * 1.3,
          moving: !col.repelled && (col.distance ?? 100) > 2,
          volleyPulse: Math.min(1, gunibVolleyTimer * 0.7),
          chargePulse: Math.min(1, gunibChargeTimer * 0.85)
        });
      }

      // Кольцо подсветки выбранного сектора плато (в реальных 1:1 координатах!)
      const activeSecId = gunibStateRef.current?.selectedSectorId || 'gates';
      const activeSecPos = getGunibSectorWorldPos(activeSecId);
      sectorRing.position.set(activeSecPos[0], activeSecPos[1] + 0.14, activeSecPos[2]);
      const pulse = 1.0 + Math.sin(elapsed * 3.6) * 0.08;
      sectorRing.scale.set(pulse, pulse, 1);

      // Парящие беркуты (скрыты в спутниковом виде сверху 1:1) и развевающиеся знамёна
      sunDirTmp.copy(sunLight.position).normalize();
      eagles.forEach((eg, idx) => {
        eg.obj.visible = !isSatTopDown;
        const a = elapsed * eg.speed + eg.phase;
        eg.obj.position.set(Math.cos(a) * eg.radius, eg.alt + Math.sin(a * 2.0) * 0.4, Math.sin(a) * eg.radius);
        eg.obj.rotation.y = -a;
        updatePhotorealGoldenEagle(eg.obj, elapsed, idx === 0 ? sunDirTmp : null);
      });
      updateOrnateBanners(banners, elapsed, 1.15);
      const curVolley = Math.min(1, gunibVolleyTimer);
      const curCharge = Math.min(1, gunibChargeTimer);
      const curRecoil = Math.min(1, gunibRecoilTimer);
      gunibHeroes.forEach((h) =>
        updatePhotorealCavalry(h.mesh, {
          elapsed,
          dt,
          phase: h.phase,
          moving: curCharge > 0.15,
          chargePulse: curCharge
        })
      );
      gunibCannons.forEach((g, idx) =>
        updatePhotorealCorpsAsset(g, {
          elapsed,
          dt,
          phase: idx * 1.4,
          moving: false,
          recoil: curRecoil,
          volleyPulse: curVolley
        })
      );
      muridSquads.forEach((sq, idx) =>
        updatePhotorealCorpsAsset(sq, {
          elapsed,
          dt,
          phase: idx * 1.1,
          moving: curCharge > 0.15,
          volleyPulse: curVolley,
          chargePulse: curCharge
        })
      );
      gunibHeroForest.update(elapsed, { windStrength: 0.032, sunDir: sunLight.position });
      gunibOuterForest.update(elapsed, { windStrength: 0.022, sunDir: sunLight.position });
      gunibUndergrowthPack.update(elapsed, { windStrength: 0.028, sunDir: sunLight.position });
      if (birchCrownMat.userData?.heroTreeUniforms) {
        birchCrownMat.userData.heroTreeUniforms.uTime.value = elapsed;
        birchCrownMat.userData.heroTreeUniforms.uSunDir.value.copy(sunLight.position).normalize();
      }
      if (plateauMeadow) updateGrassMeadow(plateauMeadow, elapsed, 1.12);

      // Проекция 1:1 географических ориентиров Верхнего Гуниба (с защитой от наложений и лишних рендеров)
      topoSyncTimer += rawDt;
      if (topoSyncTimer >= 0.09) {
        topoSyncTimer = 0;
        if (!showTopoLabelsRef.current) {
          if (lastTopoSig !== 'off') {
            lastTopoSig = 'off';
            setProjectedTopoLabels([]);
          }
        } else {
          const cw = renderer.domElement.clientWidth || initW;
          const ch = renderer.domElement.clientHeight || initH;
          const rawPlaced = [];
          for (let li = 0; li < GUNIB_TOPO_LABELS.length; li++) {
            const lb = GUNIB_TOPO_LABELS[li];
            const wy = sampleGunibY(lb.wx, lb.wz) + lb.yOff;
            topoProjTmp.set(lb.wx, wy, lb.wz).project(camera);
            if (topoProjTmp.z >= 1.0 || Math.abs(topoProjTmp.x) > 0.94 || Math.abs(topoProjTmp.y) > 0.9) continue;
            const sx = Math.max(72, Math.min(cw - 72, (topoProjTmp.x * 0.5 + 0.5) * cw));
            const sy = Math.max(48, Math.min(ch - 58, (-topoProjTmp.y * 0.5 + 0.5) * ch));
            rawPlaced.push({ id: lb.id, ru: lb.ru, en: lb.en, tone: lb.tone, text: lb.ru, x: sx, y: sy, height: 28 });
          }
          const placed = resolveViewportOverlayCollisions(rawPlaced, {
            width: cw,
            height: ch,
            minX: 72,
            maxX: cw - 72,
            minY: 48,
            maxY: ch - 58,
            gapX: 12,
            gapY: 6
          });
          const sig = placed.map((p) => `${p.id}:${p.x},${p.y}`).join('|');
          if (sig !== lastTopoSig) {
            lastTopoSig = sig;
            setProjectedTopoLabels(placed);
          }
        }
      }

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
      combatVfx.update(dt);
      arcSys.update(dt, elapsed);
      driftSys.update(elapsed, {
        seasonPhase: 'autumn',
        weatherMode: lm === 'mist' ? 'mist' : 'clear',
        timeOfDay: lm === 'night' ? 'night' : 'day'
      });

      if (soundEnabledRef.current && spatialAudioRef.current) {
        updateSpatialBattleScape({
          enabled: !pausedRef.current,
          mode: 'gunib',
          camera,
          riverPoint: { x: 0, y: 0.4, z: 14 },
          weatherMode: lm === 'mist' ? 'mist' : 'clear',
          seasonPhase: 'autumn'
        });
      }

      if (postFx) {
        postFx.update({
          elapsed,
          camera,
          sunDir: sunDirTmp,
          sunColor: sunLight.color,
          weatherMode: lm === 'mist' ? 'rain' : 'clear'
        });
      }
      setFloatingCallouts((prev) => (prev.length ? stepFloatingCallouts(prev, rawDt, 4) : prev));
      if (composer && !fpsGov.shouldBypassComposer()) composer.render();
      else renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      visGuard.dispose();
      resizeObs.disconnect();
      touchControls?.dispose?.();
      suspendSpatialBattleAudio();
      eagles.forEach((eg) => disposePhotorealEagleInstance(eg.obj));
      disposePhotorealFortressInstance(gunibTower);
      disposePhotorealFortressInstance(mayakTower);
      disposeStudioFortressState(gunibMosqueStudioState);
      gunibCannons.forEach((g) => disposePhotorealCorpsInstance(g));
      gunibHeroes.forEach((h) => disposePhotorealCavalryInstance(h.mesh));
      muridSquads.forEach((s) => disposePhotorealCorpsInstance(s));
      Object.values(columnMeshes).forEach((e) => disposePhotorealCorpsInstance(e.impCol));
      birchCrownMat.userData?.customDepthMaterial?.dispose?.();
      combatVfx.dispose();
      smokeSys.dispose();
      arcSys.dispose();
      driftSys.dispose();
      gunibOuterForest.dispose();
      gunibHeroForest.dispose();
      gunibUndergrowthPack.dispose();
      gunibRocksPack.dispose();
      gunibHearthSmoke.dispose();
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
        tallCinema ? 'h-[560px] sm:h-[640px]' : 'h-[340px] sm:h-[390px]'
      }`}
    >
      {/* 3D WebGL2 Canvas Mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* 1:1 географические ориентиры плато Верхний Гуниб */}
      {showTopoLabels && projectedTopoLabels.length > 0 && (
        <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
          {projectedTopoLabels.map((lb) => (
            <div
              key={lb.id}
              style={{
                left: `${lb.x}px`,
                top: `${lb.y}px`,
                transform: 'translate(-50%, -100%)'
              }}
              className={`hud-3d-pill absolute px-2 py-0.5 rounded-md border backdrop-blur-md text-[10px] font-serif font-bold whitespace-nowrap ${
                lb.tone === 'gold'
                  ? 'bg-amber-950/82 border-amber-400/70 text-amber-100'
                  : lb.tone === 'imamat'
                    ? 'bg-emerald-950/82 border-emerald-400/65 text-emerald-100'
                    : lb.tone === 'imperial'
                      ? 'bg-rose-950/82 border-rose-400/65 text-rose-100'
                      : 'bg-[#18130d]/82 border-stone-400/60 text-stone-100'
              }`}
            >
              {t(lb.ru, lb.en)}
            </div>
          ))}
        </div>
      )}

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
          <span
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#120e0b]/90 backdrop-blur border border-amber-500/45 text-[10.5px] font-serif font-bold text-amber-200 shadow-lg"
            title={t(
              'Реальный рельеф NASA SRTM + спутник ESRI 1:1 (Гунибский р-н, Дагестан)',
              'Real NASA SRTM DEM + ESRI Satellite 1:1 (Gunibsky District, Dagestan)'
            )}
          >
            <span>🛰️</span>
            <span className="hud-num">
              {t(GUNIB_REAL_GEODATA.coords.labelRu, GUNIB_REAL_GEODATA.coords.labelEn)}
            </span>
            <span className="text-emerald-300">• 1:1</span>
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
          <button
            type="button"
            onClick={() => setShowTopoLabels((v) => !v)}
            className={`px-2 py-1 rounded-lg text-[10px] font-serif font-bold border backdrop-blur cursor-pointer transition ${
              showTopoLabels
                ? 'bg-amber-500/25 text-amber-100 border-amber-400/60'
                : 'bg-[#120e0b]/85 text-stone-300 border-stone-700'
            }`}
            title={t('Показать или скрыть географические ориентиры Верхнего Гуниба', 'Toggle Upper Gunib landmark labels')}
          >
            🏷️ <span className="hidden md:inline">{t('Ориентиры', 'Landmarks')}</span>
          </button>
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
            <div className="absolute right-0 top-full mt-1.5 w-56 bg-[#14100d]/96 backdrop-blur-xl border border-amber-500/50 rounded-xl p-2 shadow-2xl space-y-1 text-[11px] z-30">
              {[
                ['panorama', '🏔️ Панорама плато (2352 м)', '🏔️ Plateau Panorama (2,352m)'],
                ['satellite', '🛰️ Спутник 1:1 (сверху)', '🛰️ Satellite Top-Down 1:1'],
                ['gates', '🚪 Гунибские ворота', '🚪 Gunib Gates'],
                ['cliff_trail', '🧗 Кегерский обрыв', '🧗 Keger Precipice'],
                ['upper_aul', '🕌 Старый Гуниб и Мечеть', '🕌 Old Gunib & Mosque'],
                ['birch_grove', '🌿 Берёзовая роща Радде', '🌿 Radde Birch Grove'],
                ['mayak', '🗼 Гора Маяк (2352 м)', '🗼 Mount Mayak (2,352m)']
              ].map(([id, ru, en]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    const preset = GUNIB_CAMERA_PRESETS[id] || GUNIB_CAMERA_PRESETS.panorama;
                    camGoalRef.current = { ...preset };
                    setActivePreset(id);
                    if (['gates', 'cliff_trail', 'upper_aul', 'birch_grove'].includes(id) && setSelectedSectorId) {
                      setSelectedSectorId(id);
                    }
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
