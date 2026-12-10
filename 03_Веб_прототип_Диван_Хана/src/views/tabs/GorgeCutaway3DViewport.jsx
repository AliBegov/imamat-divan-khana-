// Аппаратное 3D-поле сражения в горном ущелье Кавказа (Three.js WebGL2 + NASA SRTM 176x176 + Triplanar PBR + Bloom):
// террасный каменный аул (16 саклей, брустверы, крытый спуск к воде), осадные редуты и зигзагообразные апроши РИ с турами,
// сомкнутые коробки пехоты и стрелковые цепи мюридов, геологический срез Д. А. Милютина, живая баллистика и ночной бой.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { attachCleanGtaoPass, loadCaucasusPbrPack } from '../../data/caucasusPbrTextures.js';
import {
  playHistoricalSound,
  playSpatialBattleSound,
  suspendSpatialBattleAudio,
  unlockSpatialBattleAudio,
  updateSpatialBattleScape
} from '../../game/audio.js';
import {
  resolveBattleCalloutSpec,
  resolveDioramaHudBadges,
  resolveReplayCameraFocus,
  resolveViewportOverlayCollisions,
  stepDioramaCameraGlide,
  stepFloatingCallouts
} from '../../game/vfxMath3D.js';
import {
  attachCinematicPostFX,
  createBillowingSmokeTexture,
  createBlackPowderSmokeSystem,
  createCaucasusPrecipitationSystem,
  createLayeredValleyMistTexture
} from '../shared/caucasusAtmosphereAndPostFX.js';
import {
  applyAnimatedTroopShader,
  createTroopAnimUniforms,
  updateGlbArticulation
} from '../shared/caucasusTroopAnimation3D.js';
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
  createPhotorealCavalryInstance,
  disposePhotorealCavalryInstance
} from '../shared/caucasusPhotorealCavalry3D.js';
import {
  createPhotorealImperialColumnInstance,
  createPhotorealMuridInfantryInstance,
  createPhotorealSupplyWagonInstance,
  createPhotorealUnicornCannonInstance,
  disposePhotorealCorpsInstance
} from '../shared/caucasusPhotorealColumnsArtillery3D.js';
import {
  createPhotorealBeechAbatisInstance,
  createPhotorealStoneBridgeInstance,
  createPhotorealVainakhTowerInstance,
  disposePhotorealFortressInstance,
  getDetailedSaklyaAssets
} from '../shared/caucasusPhotorealFortresses3D.js';
import {
  disposeStudioFortressState,
  updateStudioFortressState
} from '../shared/caucasusStudioFortresses3D.js';
import {
  createPhotorealSignalBeaconInstance,
  disposePhotorealNatureInstance,
  updatePhotorealSignalBeacons
} from '../shared/caucasusPhotorealNature3D.js';
import {
  createImperialSoldierGeometrySet,
  createMuridWarriorGeometrySet,
  createRidgeTentGeometry,
  createWickerGabionTexture,
  createWovenGabionGeometry
} from '../shared/caucasusFoliageAndUnits3D.js';
import { createCaucasusHeroForestPack } from '../shared/caucasusHeroTrees3D.js';
import {
  createCaucasusHeroRocksPack,
  createCaucasusHeroUndergrowthPack
} from '../shared/caucasusHeroFloraAndRocks3D.js';
import { scatterGrassMeadow, updateGrassMeadow } from '../shared/caucasusGrassMeadow3D.js';
import {
  createHearthSmokeSystem,
  createOrnateBannerMesh,
  createRiverRapidsAndBoulders,
  createSeasonalAtmosphereDriftSystem,
  createSiegeBallisticArcSystem,
  scatterMossyScreeTalus,
  updateOrnateBanners
} from '../shared/caucasusEnvironmentalLife3D.js';
import { createCombatVFXSystem } from '../shared/caucasusCombatVFX3D.js';
import {
  applyBattleTerrainPBRShader,
  buildHighResBattleHeightfield,
  createAkhulgoGeoTextures,
  createCanyonRiverMaterial,
  createGeologicalStrataCanvas,
  createGorgeStrataBumpCanvas,
  createPhotorealSkyDome,
  createSaltyGeoTextures,
  createSeamlessOuterValley
} from './tacticalBattle3DShaders.js';
import { AKHULGO_REAL_GEODATA, sampleAkhulgoRiverDist } from '../../data/akhulgoRealGeoData.js';
import { SALTY_REAL_GEODATA, sampleSaltyRiverDist } from '../../data/saltyRealGeoData.js';
import {
  AKHULGO_CAMERA_PRESETS,
  AKHULGO_TOPO_LABELS,
  buildAkhulgoBattlefieldLayout,
  buildAkhulgoKoysuRapidPoints,
  buildAkhulgoUniqueLandmarks,
  getAkhulgoPresetList
} from './akhulgoFortress3D.js';
import {
  SALTY_CAMERA_PRESETS,
  SALTY_TOPO_LABELS,
  buildSaltyBattlefieldLayout,
  buildSaltyRiverRapidPoints,
  buildSaltyUniqueLandmarks,
  getSaltyPresetList
} from './saltyFortress3D.js';

export default function GorgeCutaway3DViewport({
  cam3D,
  setCam3D,
  selected3DTerrainId = 'salty_1847',
  mortarAngle3D = 58,
  unicornAngle3D = 15,
  siegeState,
  soundEnabled = true,
  stats3D,
  battleFeed = [],
  deployedSector = 'blindage',
  tacticalPaused = false,
  onTogglePause,
  deploymentStance = 'high_ridge',
  stealthPct = 65,
  t = (ru) => ru,
  fallbackCanvasRef,
  onPointerDownFallback,
  onPointerMoveFallback,
  onPointerUpFallback
}) {
  const mountRef = useRef(null);
  const [webglReady, setWebglReady] = useState(true);
  const [battleTimeOfDay, setBattleTimeOfDay] = useState('day');
  const [battleWeather, setBattleWeather] = useState('clear');
  const [spatialAudioOn, setSpatialAudioOn] = useState(true);
  const [activePreset, setActivePreset] = useState('panorama');
  const [tallCinema, setTallCinema] = useState(false);
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
  const [feedOpen, setFeedOpen] = useState(false);
  const [activeReplayBanner, setActiveReplayBanner] = useState(null);
  const [projectedCallouts, setProjectedCallouts] = useState([]);
  const [showTopoLabels, setShowTopoLabels] = useState(true);
  const [projectedTopoLabels, setProjectedTopoLabels] = useState([]);
  const isAkhulgoMode = selected3DTerrainId === 'akhulgo_1839';
  const isSaltyMode = selected3DTerrainId === 'salty_1847';
  const isRealGeoMode = isAkhulgoMode || isSaltyMode;
  const activeGeoCoords = isAkhulgoMode ? AKHULGO_REAL_GEODATA.coords : isSaltyMode ? SALTY_REAL_GEODATA.coords : null;
  const defaultGoalForInit = isAkhulgoMode
    ? AKHULGO_CAMERA_PRESETS.panorama
    : isSaltyMode
      ? SALTY_CAMERA_PRESETS.panorama
      : { yaw: -0.54, pitch: 0.44, zoom: 1.18, panX: -0.4, panZ: 0.0, cutawayRatio: 0.98 };
  const cameraMenuRef = useRef(null);
  const feedMenuRef = useRef(null);
  const sceneApiRef = useRef(null);
  const replayTimerRef = useRef(null);
  const panOffsetRef = useRef({ x: defaultGoalForInit.panX, z: defaultGoalForInit.panZ });
  const camGlideGoalRef = useRef(null);
  const liveCamRef = useRef({
    yaw: isRealGeoMode ? defaultGoalForInit.yaw : (cam3D?.yaw ?? -0.54),
    pitch: isRealGeoMode ? defaultGoalForInit.pitch : (cam3D?.pitch ?? 0.44),
    zoom: isRealGeoMode ? defaultGoalForInit.zoom : (cam3D?.zoom ?? 1.18),
    panX: defaultGoalForInit.panX,
    panZ: defaultGoalForInit.panZ,
    cutawayRatio: cam3D?.cutawayRatio ?? 0.98
  });
  const calloutsRef = useRef([]);
  const calloutSeqRef = useRef(0);

  useEffect(() => {
    const defGoal =
      selected3DTerrainId === 'akhulgo_1839'
        ? AKHULGO_CAMERA_PRESETS.panorama
        : selected3DTerrainId === 'salty_1847'
          ? SALTY_CAMERA_PRESETS.panorama
          : { yaw: -0.54, pitch: 0.44, zoom: 1.18, panX: -0.4, panZ: 0.0, cutawayRatio: 0.98 };
    panOffsetRef.current = { x: defGoal.panX, z: defGoal.panZ };
    liveCamRef.current = { ...defGoal };
    camGlideGoalRef.current = null;
    setActivePreset('panorama');
    if (setCam3D) {
      setCam3D((prev) => ({
        ...prev,
        yaw: defGoal.yaw,
        pitch: defGoal.pitch,
        zoom: defGoal.zoom,
        cutawayRatio: defGoal.cutawayRatio,
        autoRotate: false
      }));
    }
  }, [selected3DTerrainId, setCam3D]);

  useEffect(() => {
    if (!cameraMenuOpen) return undefined;
    const handleOutside = (ev) => {
      if (cameraMenuRef.current && !cameraMenuRef.current.contains(ev.target)) {
        setCameraMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [cameraMenuOpen]);

  useEffect(() => {
    if (!feedOpen) return undefined;
    const handleOutside = (ev) => {
      if (feedMenuRef.current && !feedMenuRef.current.contains(ev.target)) {
        setFeedOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [feedOpen]);

  useEffect(
    () => () => {
      if (replayTimerRef.current) clearTimeout(replayTimerRef.current);
    },
    []
  );

  const latestRef = useRef({
    cam3D,
    mortarAngle3D,
    unicornAngle3D,
    siegeState,
    soundEnabled,
    spatialAudioOn,
    stats3D,
    deployedSector,
    tacticalPaused,
    deploymentStance,
    stealthPct,
    battleTimeOfDay,
    battleWeather,
    activePreset,
    showTopoLabels
  });
  useEffect(() => {
    latestRef.current = {
      cam3D,
      mortarAngle3D,
      unicornAngle3D,
      siegeState,
      soundEnabled,
      spatialAudioOn,
      stats3D,
      deployedSector,
      tacticalPaused,
      deploymentStance,
      stealthPct,
      battleTimeOfDay,
      battleWeather,
      activePreset,
      showTopoLabels
    };
  }, [
    cam3D,
    mortarAngle3D,
    unicornAngle3D,
    siegeState,
    soundEnabled,
    spatialAudioOn,
    stats3D,
    deployedSector,
    tacticalPaused,
    deploymentStance,
    stealthPct,
    battleTimeOfDay,
    battleWeather,
    activePreset,
    showTopoLabels
  ]);

  const GORGE_PRESET_TARGETS = isAkhulgoMode
    ? AKHULGO_CAMERA_PRESETS
    : isSaltyMode
      ? SALTY_CAMERA_PRESETS
      : {
          panorama: { yaw: -0.54, pitch: 0.44, zoom: 1.18, panX: -0.4, panZ: 0.0, cutawayRatio: 0.98 },
          aul: { yaw: -0.35, pitch: 0.36, zoom: 1.55, panX: -5.2, panZ: -0.4, cutawayRatio: 0.98 },
          redoubt: { yaw: 0.58, pitch: 0.48, zoom: 1.95, panX: 8.2, panZ: 0.2, cutawayRatio: 0.98 },
          bridge: { yaw: 0.06, pitch: 0.44, zoom: 2.85, panX: 0.95, panZ: 2.3, cutawayRatio: 0.98 },
          eagle: { yaw: 0.62, pitch: 0.24, zoom: 1.42, panX: -2.0, panZ: -0.6, cutawayRatio: 0.98 },
          cutaway: { yaw: 0.0, pitch: 0.18, zoom: 1.24, panX: -0.8, panZ: 0.8, cutawayRatio: 0.56 }
        };
  const GORGE_PRESET_LIST = isAkhulgoMode
    ? getAkhulgoPresetList(t)
    : isSaltyMode
      ? getSaltyPresetList(t)
      : [
          ['panorama', t('⚔️ Панорама боя', '⚔️ Battle Panorama'), t('⚔️ Панорама', '⚔️ Panorama')],
          ['aul', t('🏰 Аул и сакли', '🏰 Terraced Aul'), t('🏰 Аул', '🏰 Aul')],
          ['redoubt', t('💣 Редуты РИ', '💣 Siege Redoubts'), t('💣 Редуты', '💣 Redoubts')],
          ['bridge', t('🌉 Мост и река', '🌉 Bridge & Gorge'), t('🌉 Мост', '🌉 Bridge')],
          ['eagle', t('🦅 Беркуты', '🦅 Eagles'), t('🦅 Беркуты', '🦅 Eagles')],
          ['cutaway', t('⛏️ Срез сапы', '⛏️ Sap Cutaway'), t('⛏️ Срез сапы', '⛏️ Cutaway')]
        ];

  const applyTacticalPreset = (presetId) => {
    const goal = GORGE_PRESET_TARGETS[presetId];
    if (!goal) return;
    setActivePreset(presetId);
    unlockSpatialBattleAudio(Boolean(latestRef.current.soundEnabled && latestRef.current.spatialAudioOn));
    playHistoricalSound('paper', Boolean(latestRef.current.soundEnabled));
    camGlideGoalRef.current = { ...goal };
    if (setCam3D) {
      setCam3D((prev) => ({ ...prev, autoRotate: false }));
    }
    if (presetId === 'eagle') {
      playSpatialBattleSound('eagle_cry_3d', { x: -2.0, y: 9.2, z: -0.6 }, {
        enabled: Boolean(latestRef.current.soundEnabled && latestRef.current.spatialAudioOn),
        environment: 'gorge'
      });
    }
  };

  const cycleNextTacticalPreset = () => {
    const idx = GORGE_PRESET_LIST.findIndex(([id]) => id === activePreset);
    const nextId = GORGE_PRESET_LIST[(idx + 1) % GORGE_PRESET_LIST.length][0];
    applyTacticalPreset(nextId);
  };

  const focusBattleFeedEntry = (entry) => {
    if (!entry) return;
    const focus = resolveReplayCameraFocus(entry, 'gorge');
    if (focus.presetId) setActivePreset(focus.presetId);
    camGlideGoalRef.current = {
      yaw: focus.yaw,
      pitch: focus.pitch,
      zoom: focus.zoom,
      panX: focus.panX,
      panZ: focus.panZ,
      cutawayRatio: focus.cutawayRatio ?? 0.98
    };
    if (setCam3D) {
      setCam3D((prev) => ({ ...prev, autoRotate: false }));
    }
    playHistoricalSound('paper', Boolean(latestRef.current.soundEnabled));
  };

  const replayBattleFeedEntry = (entry) => {
    if (!entry) return;
    unlockSpatialBattleAudio(Boolean(latestRef.current.soundEnabled && latestRef.current.spatialAudioOn));
    focusBattleFeedEntry(entry);
    if (latestRef.current.tacticalPaused && onTogglePause) {
      onTogglePause();
    }
    const isCutawayShot = entry.type === 'camouflet_3d' || entry.type === 'camouflet';
    const fireReplay = () => {
      sceneApiRef.current?.trigger3DShot?.(
        entry.type,
        entry.angleDeg,
        entry.blockedByDeadZone,
        entry
      );
    };
    if (isCutawayShot) {
      setTimeout(fireReplay, 200);
    } else {
      fireReplay();
    }
    setActiveReplayBanner({
      icon: entry.icon,
      titleRu: entry.titleRu,
      titleEn: entry.titleEn,
      spotRu: entry.spotRu,
      spotEn: entry.spotEn
    });
    if (replayTimerRef.current) clearTimeout(replayTimerRef.current);
    replayTimerRef.current = setTimeout(() => setActiveReplayBanner(null), 3800);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance'
      });
    } catch {
      setWebglReady(false);
      return undefined;
    }

    const devProfile = detectMobileDeviceProfile();
    const width = container.clientWidth || 860;
    const height = container.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, devProfile.maxDpr));
    renderer.setSize(width, height);
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#86a7c0');
    scene.fog = new THREE.FogExp2('#86a7c0', 0.0085);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.35, 360);

    // Пакет реальной CC0-фотограмметрии (скалы, дёрн, грязь, каменная кладка) + PMREM небесный IBL
    let skyUniformsRef = null;
    let riverMatRef = null;
    const pbrPack = loadCaucasusPbrPack(renderer, {
      onSkyReady: (pack) => {
        if (scene) {
          scene.environment = pack.envMap;
        }
        if (skyUniformsRef) {
          skyUniformsRef.uSkyTex.value = pack.skyEquirectTex;
          skyUniformsRef.uHasSkyTex.value = 1.0;
        }
        if (riverMatRef?.uniforms?.uSkyTex) {
          riverMatRef.uniforms.uSkyTex.value = pack.skyEquirectTex;
          riverMatRef.uniforms.uHasSky.value = 1.0;
        }
      }
    });
    scene.environment = pbrPack.envMap;
    scene.environmentIntensity = 0.72;

    // Пост-обработка: контактные тени GTAO + HDR Bloom + SMAA + ACES Output + CinematicGrade
    let composer = null;
    let gtaoPass = null;
    let bloomPass = null;
    let postFx = null;
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      gtaoPass = attachCleanGtaoPass({
        scene,
        camera,
        composer,
        width,
        height,
        clipBox: new THREE.Box3(new THREE.Vector3(-22, -3, -22), new THREE.Vector3(22, 18, 22)),
        blendIntensity: 0.78,
        radius: 0.72
      });
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(256, Math.round(width / 2)), Math.max(256, Math.round(height / 2))),
        0.3,
        0.52,
        0.9
      );
      composer.addPass(bloomPass);
      postFx = attachCinematicPostFX(composer, { width, height });
    } catch {
      composer = null;
      postFx = null;
    }

    const fpsGov = createFpsGovernor({
      renderer,
      composer,
      gtaoPass,
      bloomPass,
      postFx,
      profile: devProfile,
      arenaName: 'gorge_cutaway'
    });

    // Купол реального облачного горного неба CC0 Pure Sky с поддержкой Дня / Заката / Ночи
    const { skyMesh: gorgeSkyDome, skyUniforms } = createPhotorealSkyDome(pbrPack);
    skyUniformsRef = skyUniforms;
    if (pbrPack.skyEquirectTex?.image?.complete && pbrPack.skyEquirectTex?.image?.naturalWidth > 0) {
      skyUniforms.uHasSkyTex.value = 1.0;
    }
    scene.add(gorgeSkyDome);

    // 360° цепь далёких вершин Большого Кавказа, растворяющаяся в атмосферной дымке
    const gorgeRidgeGeo = new THREE.CylinderGeometry(114, 120, 28, 112, 6, true);
    const rPos = gorgeRidgeGeo.attributes.position;
    const rColors = new Float32Array(rPos.count * 3);
    const rCol = new THREE.Color();
    for (let i = 0; i < rPos.count; i++) {
      const rx = rPos.getX(i);
      const ry = rPos.getY(i);
      const rz = rPos.getZ(i);
      const ang = Math.atan2(rz, rx);
      const normH = (ry + 14) / 28;
      if (normH > 0.08) {
        const peakMod =
          Math.sin(ang * 7.0) * 3.6 +
          Math.cos(ang * 13.0 + 0.9) * 2.3 +
          Math.sin(ang * 25.0) * 1.25;
        rPos.setY(i, -14 + normH * (16.2 + peakMod));
      }
      if (normH > 0.72) {
        rCol.set('#d5e2ee');
      } else if (normH > 0.42) {
        rCol.set('#5e6f82');
      } else {
        rCol.set('#3e4e5c');
      }
      rColors[i * 3] = rCol.r;
      rColors[i * 3 + 1] = rCol.g;
      rColors[i * 3 + 2] = rCol.b;
    }
    gorgeRidgeGeo.setAttribute('color', new THREE.BufferAttribute(rColors, 3));
    gorgeRidgeGeo.computeVertexNormals();
    const gorgeRidgeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
      fog: true
    });
    const gorgeRidgeMesh = new THREE.Mesh(gorgeRidgeGeo, gorgeRidgeMat);
    gorgeRidgeMesh.position.y = 4.6;
    scene.add(gorgeRidgeMesh);

    // Постамент штабного зала из кавказского ореха с чеканным латунным кантом
    const dioramaSurroundGeo = new THREE.PlaneGeometry(260, 260);
    dioramaSurroundGeo.rotateX(-Math.PI / 2);
    const dioramaSurroundMat = new THREE.MeshStandardMaterial({
      color: '#120e0b',
      roughness: 0.92,
      metalness: 0.04
    });
    const dioramaSurroundMesh = new THREE.Mesh(dioramaSurroundGeo, dioramaSurroundMat);
    dioramaSurroundMesh.position.y = -0.84;
    dioramaSurroundMesh.receiveShadow = true;
    scene.add(dioramaSurroundMesh);

    const plinthGeo = new THREE.BoxGeometry(36.0, 0.84, 36.0);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#2a170c',
      roughness: 0.54,
      metalness: 0.08
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.y = -0.41;
    plinthMesh.receiveShadow = true;
    plinthMesh.castShadow = true;
    scene.add(plinthMesh);

    const brassTrimGeo = new THREE.BoxGeometry(36.34, 0.15, 36.34);
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: '#d97706',
      roughness: 0.26,
      metalness: 0.82
    });
    const brassTrimMesh = new THREE.Mesh(brassTrimGeo, brassTrimMat);
    brassTrimMesh.position.y = -0.05;
    scene.add(brassTrimMesh);

    // Трёхточечное кинематографическое освещение поля боя (солнце + горный рефлекс + небесный контровой свет)
    const hemi = new THREE.HemisphereLight('#e4f1ff', '#4b3b28', 1.08);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff3d4', 2.45);
    sun.position.set(19, 32, 15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(devProfile.shadowMapSize, devProfile.shadowMapSize);
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.02;
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 22;
    sun.shadow.camera.bottom = -22;
    scene.add(sun);

    const bounceFill = new THREE.DirectionalLight('#ffdca8', 0.48);
    bounceFill.position.set(-16, 12, 18);
    scene.add(bounceFill);

    const skyRim = new THREE.DirectionalLight('#a5d4ff', 0.44);
    skyRim.position.set(-14, 18, -18);
    scene.add(skyRim);

    const aulWarmGlow = new THREE.PointLight('#fb923c', 0.9, 14, 1.5);
    const redoubtBrazierLight = new THREE.PointLight('#f97316', 1.1, 14, 1.5);
    const muzzleFlashLight = new THREE.PointLight('#fde047', 0, 24, 1.35);
    const impactBlastLight = new THREE.PointLight('#fb923c', 0, 28, 1.25);
    scene.add(aulWarmGlow, redoubtBrazierLight, muzzleFlashLight, impactBlastLight);

    // Плоскость геодезического разреза Д. А. Милютина
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 5.6);

    // 1. ВЫСОКОДЕТАЛЬНЫЙ РЕЛЬЕФ УЩЕЛЬЯ NASA SRTM (176x176 вершин + 1:1 геодезические модели Ахульго и Салты + Triplanar PBR)
    const {
      gridSize,
      heights,
      heightScale,
      isForestDefile,
      isAkhulgoReal,
      isSaltyReal,
      waterY,
      sampleHeightAt
    } = buildHighResBattleHeightfield(selected3DTerrainId, 176);

    const isGeoCanyonReal = Boolean(isAkhulgoReal || isSaltyReal);
    const akhulgoGeoTex = isAkhulgoReal
      ? createAkhulgoGeoTextures()
      : isSaltyReal
        ? createSaltyGeoTextures()
        : null;
    const akhLayout = isAkhulgoReal
      ? buildAkhulgoBattlefieldLayout(sampleHeightAt)
      : isSaltyReal
        ? buildSaltyBattlefieldLayout(sampleHeightAt)
        : null;

    const geo = new THREE.PlaneGeometry(34, 34, gridSize - 1, gridSize - 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, heights[i] ?? 1.5);
    }
    geo.computeVertexNormals();

    const gorgeBumpTex = new THREE.CanvasTexture(createGorgeStrataBumpCanvas());
    gorgeBumpTex.wrapS = THREE.RepeatWrapping;
    gorgeBumpTex.wrapT = THREE.RepeatWrapping;
    gorgeBumpTex.repeat.set(7, 7);

    const terrainMat = applyBattleTerrainPBRShader(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.88,
        metalness: 0.02,
        clippingPlanes: [clipPlane],
        side: THREE.DoubleSide
      }),
      {
        heightScale,
        isForest: isForestDefile,
        isAkhulgo: isAkhulgoReal,
        isSaltyReal,
        geoWorldSpan: 34.0,
        geoSatTex: akhulgoGeoTex?.satTex || null,
        geoRiverDistTex: akhulgoGeoTex?.riverDistTex || null,
        waterY,
        pbrPack
      }
    );
    const terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // Бесшовная внешняя горная долина Кавказа (скрывает обрыв карты и чёрный пол в режиме Панорамы боя)
    const outerValleyMesh = createSeamlessOuterValley({
      innerHalfW: 17,
      innerHalfD: 17,
      sampleEdgeHeight: sampleHeightAt,
      isForest: isForestDefile,
      isAkhulgo: isAkhulgoReal,
      isSaltyReal,
      pbrPack
    });
    scene.add(outerValleyMesh);

    // 2. ОБЪЁМНАЯ ГОРНАЯ РЕКА В КАНЬОНЕ (подкова Андийского Койсу на Ахульго или реальное русло Салтинки на Салты)
    const riverMat = createCanyonRiverMaterial([clipPlane], {
      pbrPack,
      isStream: false,
      isAkhulgo: isAkhulgoReal,
      isGeoRiver: isGeoCanyonReal,
      geoRiverDistTex: akhulgoGeoTex?.riverDistTex || null,
      bridgePos: isSaltyReal && akhLayout
        ? new THREE.Vector2(akhLayout.bridgePos.x, akhLayout.bridgePos.z)
        : new THREE.Vector2(0.85, 1.8)
    });
    riverMatRef = riverMat;
    if (pbrPack.skyEquirectTex?.image?.complete && pbrPack.skyEquirectTex?.image?.naturalWidth > 0) {
      riverMat.uniforms.uHasSky.value = 1.0;
    }
    const riverGeo = new THREE.PlaneGeometry(33.8, 33.8, 72, 72);
    const riverMesh = new THREE.Mesh(riverGeo, riverMat);
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.position.y = isGeoCanyonReal ? waterY : 1.18;
    scene.add(riverMesh);

    // 3. ГУСТЫЕ КАВКАЗСКИЕ РОЩИ (на Ахульго — Ашильта, на Салты — сады вокруг аула и террасы Андалала!)
    const isNearAkhulgoLandmark = (x, z, pad = 2.0) => {
      if (!isGeoCanyonReal || !akhLayout) return false;
      const pts = isAkhulgoReal
        ? [
            akhLayout.oldPos,
            akhLayout.newPos,
            akhLayout.surkhaevPos,
            akhLayout.grabbeSouthPos,
            akhLayout.grabbeEastPos,
            { x: AKHULGO_REAL_GEODATA.landmarks.bridge_chasm.wx, z: AKHULGO_REAL_GEODATA.landmarks.bridge_chasm.wz }
          ]
        : [
            akhLayout.oldPos,
            akhLayout.newPos,
            akhLayout.bridgePos,
            akhLayout.vorontsovPos,
            akhLayout.vorontsovSouthPos
          ];
      return pts.some((p) => Math.hypot(x - p.x, z - p.z) < pad);
    };
    const isPointInGorgeRiver = (x, z, margin = 2.2) => {
      if (isForestDefile) return false;
      if (isAkhulgoReal) return sampleAkhulgoRiverDist(x, z) < margin * 0.62;
      if (isSaltyReal) return sampleSaltyRiverDist(x, z) < margin * 0.62;
      const riverAxis = 0.45 + Math.sin(z * 0.22) * 1.05;
      return Math.abs(x - riverAxis) < margin;
    };

    const beechPts = [];
    const pinePts = [];
    const boulderPts = [];
    const targetTrees = isForestDefile ? 210 : isAkhulgoReal ? 56 : isSaltyReal ? 66 : 88;
    for (let tIdx = 0; tIdx < targetTrees * 5 && beechPts.length + pinePts.length < targetTrees; tIdx++) {
      const tx = -16.0 + ((tIdx * 6.73) % 32.0);
      const tz = -16.0 + ((tIdx * 10.91 + Math.floor(tIdx / 7) * 3.7) % 32.0);
      if (isAkhulgoReal) {
        if (tx > -4.2 && tx < 7.8 && tz > -4.8 && tz < 4.8) continue;
        if (isNearAkhulgoLandmark(tx, tz, 2.4)) continue;
        if (isPointInGorgeRiver(tx, tz, 2.3)) continue;
        const inAshiltaOrchard = tx < -3.0 && tz > 3.2;
        if (!inAshiltaOrchard && tIdx % 3 !== 0) continue;
      } else if (isSaltyReal) {
        // Оставляем открытыми северный обрыв Салтинской теснины, сакли Салты и сектор огня батарей Воронцова
        if (tz < -5.8 && tx > -2.0) continue;
        if (isNearAkhulgoLandmark(tx, tz, 2.7)) continue;
        if (isPointInGorgeRiver(tx, tz, 2.2)) continue;
        const inSaltyOrchard = Math.hypot(tx + 1.4, tz - 2.6) < 6.5 || tz > 4.5;
        if (!inSaltyOrchard && tIdx % 3 !== 0) continue;
      } else {
        if (Math.abs(tz) < 3.5 && tx > -9.2 && tx < 11.2) continue;
        if (isPointInGorgeRiver(tx, tz, 2.2)) continue;
      }
      const ty = sampleHeightAt(tx, tz);
      const minTreeY = isGeoCanyonReal ? waterY + 0.85 : 1.45;
      if (ty > minTreeY && ty < heightScale * 0.86) {
        const sc = (isGeoCanyonReal ? 0.36 : 0.46) + (tIdx % 5) * 0.09;
        if (isForestDefile || isSaltyReal || (ty < heightScale * 0.58 && tIdx % 3 !== 0)) {
          beechPts.push({ tx, ty, tz, s: sc });
        } else {
          pinePts.push({ tx, ty, tz, s: sc * 1.04 });
        }
      }
    }
    for (let bIdx = 0; bIdx < (isGeoCanyonReal ? 110 : 85); bIdx++) {
      const bx = -16.2 + ((bIdx * 5.37) % 32.4);
      const bz = -16.2 + ((bIdx * 8.83) % 32.4);
      if (isGeoCanyonReal && (isPointInGorgeRiver(bx, bz, 1.35) || isNearAkhulgoLandmark(bx, bz, 1.9))) continue;
      const by = sampleHeightAt(bx, bz);
      if (by > (isGeoCanyonReal ? waterY + 0.35 : 1.05) && by < heightScale * 0.84) {
        boulderPts.push({ bx, by, bz, s: 0.22 + (bIdx % 4) * 0.12, rot: bIdx * 1.3 });
      }
    }

    // Эталонные ботанические деревья Кавказа (Кавказский грецкий орех + Кавказский кедр, с поддержкой среза Милютина)
    const gorgeWalnutItems = beechPts.map((tp, idx) => ({
      x: tp.tx,
      y: tp.ty - 0.05,
      z: tp.tz,
      scale: tp.s * 0.84,
      rotX: ((idx % 3) - 1) * 0.036,
      rotY: idx * 1.1,
      rotZ: 0,
      tintSeed: idx
    }));
    const gorgeCedarItems = pinePts.map((pp, idx) => ({
      x: pp.tx,
      y: pp.ty - 0.05,
      z: pp.tz,
      scale: pp.s * 0.90,
      rotX: 0,
      rotY: idx * 0.9,
      rotZ: 0,
      tintSeed: idx
    }));
    const gorgeInitSeason = latestRef.current.battleWeather === 'snow' ? 'winter' : 'summer';
    const gorgeHeroForest = createCaucasusHeroForestPack({
      cedarItems: gorgeCedarItems,
      walnutItems: gorgeWalnutItems,
      lod: 'forest',
      variantCount: devProfile.isMobile ? 2 : 3,
      clippingPlanes: [clipPlane],
      windStrength: 0.030,
      sunDirection: sun.position.clone().normalize(),
      castShadow: true,
      receiveShadow: true,
      useCustomDepth: !devProfile.isMobile,
      seasonPhase: gorgeInitSeason
    });

    // 115 кустов эталонного подлеска ущелья (на Ахульго/Салты — горный рододендрон в ложбинах)
    const gorgeFernItems = [];
    const gorgeRhodoItems = [];
    const undergrowthTotal = isGeoCanyonReal ? 68 : 115;
    for (let kIdx = 0; kIdx < undergrowthTotal; kIdx++) {
      const kx = -15.5 + ((kIdx * 4.87 + 1.3) % 31.0);
      const kz = -15.5 + ((kIdx * 9.31 + 2.7) % 31.0);
      if (isGeoCanyonReal && (isPointInGorgeRiver(kx, kz, 1.9) || isNearAkhulgoLandmark(kx, kz, 2.2))) continue;
      const ky = sampleHeightAt(kx, kz);
      if (ky > (isGeoCanyonReal ? waterY + 0.55 : 1.2) && ky < heightScale * 0.78) {
        const sc = (isGeoCanyonReal ? 0.42 : 0.56) + (kIdx % 4) * 0.14;
        const item = { x: kx, y: ky - 0.03, z: kz, scale: sc, rotY: kIdx * 1.37, tintSeed: kIdx };
        if (isGeoCanyonReal || ky > heightScale * 0.42 || kIdx % 3 === 0) gorgeRhodoItems.push(item);
        else gorgeFernItems.push(item);
      }
    }
    const gorgeUndergrowthPack = createCaucasusHeroUndergrowthPack({
      fernItems: gorgeFernItems,
      rhododendronItems: gorgeRhodoItems,
      lod: 'forest',
      variantCount: devProfile.isMobile ? 2 : 3,
      clippingPlanes: [clipPlane],
      windStrength: 0.026,
      sunDirection: sun.position.clone().normalize(),
      castShadow: false,
      receiveShadow: true,
      seasonPhase: gorgeInitSeason
    });

    // Скульптурные колотые известняковые утёсы и валуны теснины (с поддержкой среза Милютина)
    const gorgeOutcropItems = [];
    const gorgeBoulderItems = [];
    boulderPts.forEach((bp, idx) => {
      const item = {
        x: bp.bx,
        y: bp.by - 0.10 * bp.s,
        z: bp.bz,
        scaleX: bp.s * 1.06,
        scaleY: bp.s * 0.86,
        scaleZ: bp.s * 0.92,
        rotX: Math.sin(bp.rot) * 0.10,
        rotY: bp.rot,
        rotZ: Math.cos(bp.rot) * 0.08,
        tintSeed: idx
      };
      if (idx % 2 === 0 || bp.by > heightScale * 0.44) gorgeOutcropItems.push(item);
      else gorgeBoulderItems.push(item);
    });
    if (isGeoCanyonReal) {
      const maxCliffButtresses = devProfile.isMobile ? 42 : 76;
      const maxShoreBoulders = devProfile.isMobile ? 24 : 44;
      let cliffCount = 0;
      let shoreCount = 0;
      const sampleMinStep = 1.35;
      for (let gz = -15.2; gz <= 15.2; gz += sampleMinStep) {
        for (let gx = -15.2; gx <= 15.2; gx += sampleMinStep) {
          const cellSeed = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453);
          const cellFrac = cellSeed - Math.floor(cellSeed);
          const jx = gx + (cellFrac - 0.5) * 0.72;
          const jz = gz + (((cellSeed * 1.73) % 1) - 0.5) * 0.72;
          const y = sampleHeightAt(jx, jz);
          const hx = (sampleHeightAt(jx + 0.45, jz) - sampleHeightAt(jx - 0.45, jz)) / 0.90;
          const hz = (sampleHeightAt(jx, jz + 0.45) - sampleHeightAt(jx, jz - 0.45)) / 0.90;
          const grad = Math.hypot(hx, hz);

          if (
            cliffCount < maxCliffButtresses &&
            grad >= 0.72 &&
            grad <= 3.8 &&
            y > waterY + 0.55 &&
            y < heightScale * 0.90 &&
            !isNearAkhulgoLandmark(jx, jz, 1.35) &&
            !isPointInGorgeRiver(jx, jz, 0.95)
          ) {
            cliffCount += 1;
            const bScale = 0.85 + cellFrac * 0.52;
            gorgeOutcropItems.push({
              x: jx,
              y: y - 0.28,
              z: jz,
              scaleX: 1.25 * bScale,
              scaleY: 0.85 * bScale,
              scaleZ: 0.90 * bScale,
              rotX: 0.08,
              rotY: Math.atan2(hx, hz) + (cellFrac - 0.5) * 0.48,
              rotZ: 0.06,
              tintSeed: cliffCount + 11
            });
          } else if (
            shoreCount < maxShoreBoulders &&
            isPointInGorgeRiver(jx, jz, 2.35) &&
            !isPointInGorgeRiver(jx, jz, 0.78) &&
            y >= waterY - 0.14 &&
            y <= waterY + 0.95
          ) {
            shoreCount += 1;
            const rScale = 0.38 + cellFrac * 0.38;
            gorgeBoulderItems.push({
              x: jx,
              y: y - 0.14,
              z: jz,
              scaleX: rScale * 1.18,
              scaleY: rScale * 0.72,
              scaleZ: rScale * 0.96,
              rotX: 0.05,
              rotY: cellFrac * Math.PI * 2,
              rotZ: 0.04,
              tintSeed: shoreCount + 41
            });
          }
        }
      }
    }
    const gorgeRocksPack = createCaucasusHeroRocksPack({
      outcropItems: gorgeOutcropItems,
      boulderItems: gorgeBoulderItems,
      lod: 'forest',
      variantCount: devProfile.isMobile ? 2 : 3,
      clippingPlanes: [clipPlane],
      mossAmount: isGeoCanyonReal ? 0.15 : 0.34,
      triplanarScale: 0.85,
      castShadow: true,
      receiveShadow: true,
      seasonPhase: gorgeInitSeason
    });

    const dummy = new THREE.Object3D();
    scene.add(gorgeHeroForest.group, gorgeUndergrowthPack.group, gorgeRocksPack.group);

    // 3.1. ЖИВОЙ АЛЬПИЙСКИЙ ЛУГ
    const gorgeMeadow = scatterGrassMeadow({
      sampleHeightAt,
      halfW: 16.6,
      halfD: 16.6,
      count: isGeoCanyonReal ? 14000 : isForestDefile ? 20000 : 26000,
      minY: isGeoCanyonReal ? waterY + 0.55 : 1.32,
      maxY: heightScale * (isForestDefile ? 0.92 : 0.86),
      maxGradient: isGeoCanyonReal ? 0.66 : 1.04,
      scaleMin: isGeoCanyonReal ? 0.17 : 0.21,
      scaleMax: isGeoCanyonReal ? 0.34 : 0.42,
      dryness: isAkhulgoReal ? 0.58 : isSaltyReal ? 0.46 : isForestDefile ? 0.20 : 0.34,
      flowerRatio: isGeoCanyonReal ? 0.04 : 0.065,
      seed: 3,
      clippingPlanes: [clipPlane],
      isMobile: devProfile.isMobileGPU,
      exclude: (x, z) => {
        if (isPointInGorgeRiver(x, z, 1.85)) return true;
        if (isGeoCanyonReal) return isNearAkhulgoLandmark(x, z, 1.9);
        if (Math.hypot((x + 5.6) * 0.6, (z + 0.4) * 0.55) < 1.45) return true;
        if (Math.hypot((x - 7.8) * 0.65, z * 0.55) < 1.55) return true;
        if (Math.abs(z) < 0.85 && x > 1.6 && x < 7.2) return true;
        return false;
      }
    });
    scene.add(gorgeMeadow.group);

    // 3.2. КАМЕННЫЕ ОСЫПИ У ПОДНОЖИЯ СКАЛ И ГРЕБНЕЙ КАНЬОНА
    const gorgeScree = scatterMossyScreeTalus({
      sampleHeightAt,
      halfW: 16.4,
      halfD: 16.4,
      count: 240,
      minY: isGeoCanyonReal ? waterY + 0.32 : 1.28,
      maxY: heightScale * 0.92,
      minGradient: 0.34,
      maxGradient: 0.88,
      scaleMin: 0.34,
      scaleMax: 0.78,
      seed: 47,
      pbrPack,
      clippingPlanes: [clipPlane],
      isMobile: devProfile.isMobileGPU,
      exclude: (x, z) => {
        if (isPointInGorgeRiver(x, z, 1.95)) return true;
        if (isGeoCanyonReal) return isNearAkhulgoLandmark(x, z, 2.0);
        if (Math.hypot((x + 5.6) * 0.62, (z + 0.4) * 0.58) < 2.2) return true;
        if (Math.hypot((x - 7.8) * 0.65, z * 0.58) < 2.2) return true;
        if (Math.abs(z) < 0.95 && x > 1.4 && x < 7.3) return true;
        return false;
      }
    });
    scene.add(gorgeScree.mesh);

    // 3.3. БУРНЫЕ ПОРОГИ РЕКИ: строго по реальной подкове Андийского Койсу (Ахульго) или реальной Салтинке (Салты)
    let gorgeRapids = null;
    if (!isForestDefile) {
      let rapidPts = [];
      if (isAkhulgoReal) {
        rapidPts = buildAkhulgoKoysuRapidPoints(waterY);
      } else if (isSaltyReal) {
        rapidPts = buildSaltyRiverRapidPoints(waterY);
      } else {
        for (let r = 0; r < 24; r++) {
          const rz = -15.2 + (r / 23) * 30.4;
          const axisX = 0.45 + Math.sin(rz * 0.22) * 1.05;
          const lat = ((r % 3) - 1) * 0.54 + Math.sin(r * 2.7) * 0.22;
          const rx = axisX + lat;
          const dxdz = Math.cos(rz * 0.22) * 1.05 * 0.22;
          const flowYaw = Math.atan2(dxdz, 1.0);
          const nearBridge = Math.abs(rz - 1.8) < 1.6;
          rapidPts.push({
            x: rx,
            y: 1.18,
            z: rz,
            scale: nearBridge ? 1.18 : 0.78 + (r % 4) * 0.22,
            flowYaw,
            rapids: nearBridge ? 0.98 : 0.58 + (r % 3) * 0.16
          });
        }
      }
      gorgeRapids = createRiverRapidsAndBoulders({
        points: rapidPts,
        pbrPack,
        clippingPlanes: [clipPlane],
        boulderScaleMult: isGeoCanyonReal ? 0.88 : 1.12,
        wakeScaleMult: isGeoCanyonReal ? 1.05 : 1.42,
        dropletSize: isGeoCanyonReal ? 0.11 : 0.12,
        maxLift: isGeoCanyonReal ? 0.56 : 0.64,
        sprayPerPoint: isGeoCanyonReal ? 10 : 14,
        isMobile: devProfile.isMobileGPU
      });
      scene.add(gorgeRapids.group);
    }

    // 140 фоновых эталонных кедров и орехов на внешних хребтах Кавказа (скрываются в режиме Среза сапы)
    const outerTreesGroup = new THREE.Group();
    const outerPosAttr = outerValleyMesh.geometry.attributes.position;
    const outerTreeCands = [];
    for (let i = 0; i < outerPosAttr.count; i++) {
      const ox = outerPosAttr.getX(i);
      const oy = outerPosAttr.getY(i);
      const oz = outerPosAttr.getZ(i);
      const edgeD = Math.hypot(Math.max(0, Math.abs(ox) - 17), Math.max(0, Math.abs(oz) - 17));
      if (edgeD >= 2.2 && edgeD <= 34.0 && oy > 0.7) {
        outerTreeCands.push({ x: ox, y: oy, z: oz });
      }
    }
    const outerWalnutItems = [];
    const outerCedarItems = [];
    if (outerTreeCands.length > 0) {
      const distCnt = Math.min(140, outerTreeCands.length);
      for (let dIdx = 0; dIdx < distCnt; dIdx++) {
        const cand = outerTreeCands[Math.floor(((dIdx * 0.6180339887) % 1) * outerTreeCands.length)];
        const sc = 0.86 + (dIdx % 5) * 0.14;
        const entry = { x: cand.x, y: cand.y - 0.05, z: cand.z, scale: sc, rotY: dIdx * 1.4, tintSeed: dIdx };
        if (cand.y > 4.2 || dIdx % 3 === 0) outerCedarItems.push(entry);
        else outerWalnutItems.push(entry);
      }
    }
    const outerHeroForest = createCaucasusHeroForestPack({
      cedarItems: outerCedarItems,
      walnutItems: outerWalnutItems,
      lod: 'table',
      variantCount: 2,
      windStrength: 0.020,
      sunDirection: sun.position.clone().normalize(),
      castShadow: false,
      receiveShadow: true,
      useCustomDepth: false,
      seasonPhase: latestRef.current.battleWeather === 'snow' ? 'winter' : 'summer',
      sharedTextures: gorgeHeroForest.textures
    });
    outerTreesGroup.add(outerHeroForest.group);
    scene.add(outerTreesGroup);

    // Опциональная геодезическая сетка SRTM
    const wireframeMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      wireframe: true,
      transparent: true,
      opacity: 0.2,
      clippingPlanes: [clipPlane]
    });
    const wireframeMesh = new THREE.Mesh(geo, wireframeMat);
    wireframeMesh.position.y = 0.03;
    wireframeMesh.visible = false;
    scene.add(wireframeMesh);

    // 4. ГЕОЛОГИЧЕСКАЯ СТЕНА РАЗРЕЗА МИЛЮТИНА С ОСАДОЧНЫМИ ПЛАСТАМИ ПОРОДЫ
    const strataSegs = 128;
    const strataTex = new THREE.CanvasTexture(createGeologicalStrataCanvas());
    strataTex.colorSpace = THREE.SRGBColorSpace;
    strataTex.wrapS = THREE.RepeatWrapping;
    strataTex.wrapT = THREE.ClampToEdgeWrapping;
    strataTex.repeat.set(2.5, 1);

    const strataGeo = new THREE.PlaneGeometry(34, 1, strataSegs, 1);
    const strataMat = new THREE.MeshStandardMaterial({
      map: strataTex,
      bumpMap: gorgeBumpTex,
      bumpScale: 0.28,
      roughness: 0.9,
      metalness: 0.04,
      side: THREE.DoubleSide
    });
    const cutawayWallMesh = new THREE.Mesh(strataGeo, strataMat);
    cutawayWallMesh.receiveShadow = true;
    scene.add(cutawayWallMesh);

    const buildSideWallGeo = (fixedAxis, fixedVal) => {
      const g = new THREE.PlaneGeometry(34, 1, strataSegs, 1);
      const p = g.attributes.position;
      const cols = strataSegs + 1;
      for (let idx = 0; idx < cols; idx++) {
        const coord = -17 + (idx / strataSegs) * 34;
        const wx = fixedAxis === 'x' ? fixedVal : coord;
        const wz = fixedAxis === 'z' ? fixedVal : coord;
        const topY = Math.max(0.12, sampleHeightAt(wx, wz));
        p.setXYZ(idx, wx, topY, wz);
        p.setXYZ(cols + idx, wx, 0.02, wz);
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
      return g;
    };
    const sideStrataMat = new THREE.MeshStandardMaterial({
      map: strataTex,
      bumpMap: gorgeBumpTex,
      bumpScale: 0.24,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.DoubleSide,
      clippingPlanes: [clipPlane]
    });
    const leftWallMesh = new THREE.Mesh(buildSideWallGeo('x', -17), sideStrataMat);
    const rightWallMesh = new THREE.Mesh(buildSideWallGeo('x', 17), sideStrataMat);
    const backWallMesh = new THREE.Mesh(buildSideWallGeo('z', -17), sideStrataMat);
    scene.add(leftWallMesh, rightWallMesh, backWallMesh);

    const updateCutawayStrataWall = (clipZ) => {
      if (clipZ > 16.8) {
        cutawayWallMesh.visible = false;
        return;
      }
      cutawayWallMesh.visible = true;
      const sp = strataGeo.attributes.position;
      const cols = strataSegs + 1;
      for (let ix = 0; ix < cols; ix++) {
        const wx = -17 + (ix / strataSegs) * 34;
        const topY = Math.max(0.22, sampleHeightAt(wx, clipZ));
        sp.setXYZ(ix, wx, topY, clipZ - 0.03);
        sp.setXYZ(cols + ix, wx, 0.03, clipZ - 0.03);
      }
      sp.needsUpdate = true;
      strataGeo.computeVertexNormals();
    };

    // =========================================================================
    // 5. ТЕРРАСНЫЙ КАМЕННЫЙ АУЛ КАВКАЗА (1:1 АХУЛЬГО 1839 ИЛИ 1:1 САЛТЫ 1847) + ОСАДНЫЕ РЕДУТЫ РИ
    // =========================================================================
    const battlefieldStructures = new THREE.Group();
    scene.add(battlefieldStructures);

    const primaryCitadelX = isGeoCanyonReal && akhLayout ? akhLayout.newPos.x : -5.5;
    const primaryCitadelZ = isGeoCanyonReal && akhLayout ? akhLayout.newPos.z : -0.3;
    const primaryBatteryX = isAkhulgoReal && akhLayout
      ? akhLayout.grabbeSouthPos.x
      : isSaltyReal && akhLayout
        ? akhLayout.vorontsovPos.x
        : 7.8;
    const primaryBatteryZ = isAkhulgoReal && akhLayout
      ? akhLayout.grabbeSouthPos.z
      : isSaltyReal && akhLayout
        ? akhLayout.vorontsovPos.z
        : 0.0;
    const citadelY = sampleHeightAt(primaryCitadelX, primaryCitadelZ);
    const batteryY = sampleHeightAt(primaryBatteryX, primaryBatteryZ);
    aulWarmGlow.position.set(primaryCitadelX, citadelY + 1.4, primaryCitadelZ);
    redoubtBrazierLight.position.set(primaryBatteryX, batteryY + 1.2, primaryBatteryZ);

    const disposableBattleGeos = [];
    const disposableBattleMats = [];
    const trackGeo = (g) => {
      disposableBattleGeos.push(g);
      return g;
    };
    const trackMat = (m) => {
      disposableBattleMats.push(m);
      return m;
    };

    const oakTimberMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6d3b16',
        roughness: 0.82,
        clippingPlanes: [clipPlane]
      })
    );
    const saklyaWindowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#f59e0b',
        emissiveIntensity: 1.45,
        roughness: 0.3,
        clippingPlanes: [clipPlane]
      })
    );
    const parapetStoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isGeoCanyonReal ? '#cfc4b0' : '#a39788',
        map: pbrPack.masonryDiff,
        normalMap: pbrPack.masonryNor,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: pbrPack.masonryArm,
        roughness: 0.92,
        metalness: 0.02,
        clippingPlanes: [clipPlane]
      })
    );

    // 5.1. СКУЛЬПТУРНЫЕ ТЕРРАСНЫЕ САКЛИ (1:1 Старое/Новое Ахульго или 1:1 аул Салты!) + БРУСТВЕРЫ + СПУСК К РЕКЕ
    const saklyaLayout =
      isGeoCanyonReal && akhLayout
        ? akhLayout.saklyaLayout
        : [
            [-4.1, -1.1, 1.25, 0.82, 1.05, 0.12],
            [-4.0, 0.35, 1.32, 0.86, 1.12, -0.08],
            [-4.3, 1.65, 1.18, 0.78, 0.98, 0.22],
            [-5.6, -1.75, 1.42, 0.92, 1.18, 0.05],
            [-5.8, 1.25, 1.38, 0.88, 1.15, -0.14],
            [-6.8, -0.85, 1.48, 0.95, 1.22, 0.18],
            [-6.9, 0.55, 1.35, 0.88, 1.1, -0.12],
            [-3.15, -0.45, 1.15, 0.74, 0.96, 0.08],
            [-3.25, 0.95, 1.12, 0.72, 0.92, -0.18],
            [-4.85, -2.55, 1.22, 0.78, 1.02, 0.28],
            [-6.4, -2.35, 1.28, 0.82, 1.04, -0.06],
            [-7.75, -1.65, 1.25, 0.84, 1.06, 0.15],
            [-7.85, 0.15, 1.3, 0.86, 1.08, -0.2],
            [-6.55, 2.25, 1.2, 0.78, 1.0, 0.14],
            [-5.0, 2.65, 1.18, 0.76, 0.96, -0.1],
            [-2.45, -1.35, 1.05, 0.68, 0.88, 0.24]
          ];

    const saklyaBodyGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const rifleFiringPoints = [];
    const detailedSaklya = getDetailedSaklyaAssets();
    const sculptedSaklyaStoneMat = trackMat(detailedSaklya.stoneMat.clone());
    if (isGeoCanyonReal) sculptedSaklyaStoneMat.color.set('#d5cab6');
    sculptedSaklyaStoneMat.clippingPlanes = [clipPlane];
    const sculptedSaklyaTimberMat = trackMat(detailedSaklya.roofTimberMat.clone());
    sculptedSaklyaTimberMat.clippingPlanes = [clipPlane];

    const saklyaStoneInst = new THREE.InstancedMesh(
      detailedSaklya.stoneGeo,
      sculptedSaklyaStoneMat,
      saklyaLayout.length
    );
    const saklyaRoofInst = new THREE.InstancedMesh(
      detailedSaklya.roofTimberGeo,
      sculptedSaklyaTimberMat,
      saklyaLayout.length
    );
    const saklyaWinInst = new THREE.InstancedMesh(
      detailedSaklya.winGeo,
      saklyaWindowMat,
      saklyaLayout.length
    );
    const saklyaPlinthGeo = trackGeo(new THREE.BoxGeometry(1.04, 1.0, 1.04));
    const saklyaPlinthInst = new THREE.InstancedMesh(
      saklyaPlinthGeo,
      parapetStoneMat,
      saklyaLayout.length
    );
    saklyaStoneInst.castShadow = true;
    saklyaStoneInst.receiveShadow = true;
    saklyaRoofInst.castShadow = true;
    saklyaRoofInst.receiveShadow = true;
    saklyaPlinthInst.castShadow = true;
    saklyaPlinthInst.receiveShadow = true;

    const sampleMinFootprintY = (cx, cz, rx, rz) => {
      const ys = [
        sampleHeightAt(cx, cz),
        sampleHeightAt(cx - rx, cz - rz),
        sampleHeightAt(cx + rx, cz - rz),
        sampleHeightAt(cx - rx, cz + rz),
        sampleHeightAt(cx + rx, cz + rz)
      ];
      return {
        centerY: ys[0],
        minY: Math.min(...ys),
        maxY: Math.max(...ys)
      };
    };

    saklyaLayout.forEach(([sx, sz, w, h, d, rotY], sIdx) => {
      const fp = sampleMinFootprintY(sx, sz, w * 0.56, d * 0.56);
      const baseY = fp.centerY - 0.06;
      dummy.position.set(sx, baseY, sz);
      dummy.rotation.set(0, rotY + Math.PI * 0.5, 0);
      dummy.scale.set(d * 1.18, h * 1.32, w * 1.18);
      dummy.updateMatrix();
      saklyaStoneInst.setMatrixAt(sIdx, dummy.matrix);
      saklyaRoofInst.setMatrixAt(sIdx, dummy.matrix);
      saklyaWinInst.setMatrixAt(sIdx, dummy.matrix);

      const plinthBottom = fp.minY - 0.65;
      const plinthTop = baseY + 0.12;
      const plinthH = Math.max(0.55, plinthTop - plinthBottom);
      dummy.position.set(sx, plinthBottom + plinthH * 0.5, sz);
      dummy.scale.set(d * 1.24, plinthH, w * 1.24);
      dummy.updateMatrix();
      saklyaPlinthInst.setMatrixAt(sIdx, dummy.matrix);

      rifleFiringPoints.push(new THREE.Vector3(sx + w * 0.35, baseY + h + 0.34, sz));
    });
    saklyaStoneInst.instanceMatrix.needsUpdate = true;
    saklyaRoofInst.instanceMatrix.needsUpdate = true;
    saklyaWinInst.instanceMatrix.needsUpdate = true;
    saklyaPlinthInst.instanceMatrix.needsUpdate = true;
    battlefieldStructures.add(saklyaPlinthInst, saklyaStoneInst, saklyaRoofInst, saklyaWinInst);

    let akhulgoLandmarksBuilt = null;
    let saltyLandmarksBuilt = null;
    if (isAkhulgoReal) {
      akhulgoLandmarksBuilt = buildAkhulgoUniqueLandmarks({
        sampleHeightAt,
        clippingPlanes: [clipPlane],
        pbrPack,
        trackGeo,
        trackMat
      });
      battlefieldStructures.add(akhulgoLandmarksBuilt.group);
    } else if (isSaltyReal) {
      saltyLandmarksBuilt = buildSaltyUniqueLandmarks({
        sampleHeightAt,
        clippingPlanes: [clipPlane],
        pbrPack,
        trackGeo,
        trackMat
      });
      battlefieldStructures.add(saltyLandmarksBuilt.group);
    }

    // Наземный дубовый накат блиндажа у подножия главной цитадели (число слоёв = blindageLayers)
    const surfaceBlindageGroup = new THREE.Group();
    const surfaceLogGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.075, isGeoCanyonReal ? 1.45 : 2.5, 7));
    surfaceLogGeo.rotateZ(Math.PI / 2);
    const blindageSurfX = isAkhulgoReal && akhLayout
      ? akhLayout.newPos.x + 0.05
      : isSaltyReal && akhLayout
        ? akhLayout.newPos.x
        : -4.65;
    const blindageSurfZ = isAkhulgoReal && akhLayout
      ? akhLayout.newPos.z + 0.35
      : isSaltyReal && akhLayout
        ? akhLayout.newPos.z
        : -0.35;
    const bFp = sampleMinFootprintY(blindageSurfX, blindageSurfZ, isGeoCanyonReal ? 0.82 : 1.25, 0.72);
    const blindageSurfY = bFp.centerY;
    const bPlinthBottom = bFp.minY - 0.65;
    const bPlinthTop = blindageSurfY - 0.08;
    const bPlinthH = Math.max(0.58, bPlinthTop - bPlinthBottom);
    const blindageWidth = isGeoCanyonReal ? 1.56 : 2.62;
    const blindagePlinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(blindageWidth, bPlinthH, 1.46)),
      parapetStoneMat
    );
    blindagePlinth.position.set(blindageSurfX, bPlinthBottom + bPlinthH * 0.5, blindageSurfZ);
    blindagePlinth.castShadow = true;
    blindagePlinth.receiveShadow = true;
    surfaceBlindageGroup.add(blindagePlinth);

    const cheekGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.78, 1.38));
    [-blindageWidth * 0.48, blindageWidth * 0.48].forEach((cxOff) => {
      const cheek = new THREE.Mesh(cheekGeo, parapetStoneMat);
      cheek.position.set(blindageSurfX + cxOff, blindageSurfY + 0.14, blindageSurfZ);
      cheek.castShadow = true;
      cheek.receiveShadow = true;
      surfaceBlindageGroup.add(cheek);
    });

    const cornerPostGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.075, 0.92, 6));
    [-blindageWidth * 0.42, blindageWidth * 0.42].forEach((pxOff) => {
      [-0.56, 0.56].forEach((pzOff) => {
        const post = new THREE.Mesh(cornerPostGeo, oakTimberMat);
        post.position.set(blindageSurfX + pxOff, blindageSurfY + 0.18, blindageSurfZ + pzOff);
        post.castShadow = true;
        surfaceBlindageGroup.add(post);
      });
    });

    for (let layer = 0; layer < 4; layer++) {
      const layerGrp = new THREE.Group();
      layerGrp.name = `surfBlindage_${layer}`;
      for (let k = -3; k <= 3; k++) {
        const logM = new THREE.Mesh(surfaceLogGeo, oakTimberMat);
        logM.position.set(blindageSurfX, blindageSurfY - 0.1 + layer * 0.16, blindageSurfZ + k * 0.18);
        logM.castShadow = true;
        logM.receiveShadow = true;
        layerGrp.add(logM);
      }
      surfaceBlindageGroup.add(layerGrp);
    }
    battlefieldStructures.add(surfaceBlindageGroup);

    // Зубчатая каменная стена-бруствер по гребню скалы и крытый каменный спуск к воде
    const breastworkPts =
      isGeoCanyonReal && akhLayout
        ? akhLayout.breastworkPts
        : [
            [-2.6, -2.4],
            [-2.35, -1.2],
            [-2.25, 0.0],
            [-2.4, 1.2],
            [-2.8, 2.3]
          ];
    breastworkPts.forEach(([bx, bz], bIdx) => {
      const nextPt = breastworkPts[Math.min(breastworkPts.length - 1, bIdx + 1)];
      const prevPt = breastworkPts[Math.max(0, bIdx - 1)];
      const dx = nextPt[0] - prevPt[0];
      const dz = nextPt[1] - prevPt[1];
      const wallYaw = Math.hypot(dx, dz) > 0.01 ? Math.atan2(dx, dz) : 0;
      const wFp = sampleMinFootprintY(bx, bz, 0.42, 0.42);
      const wallTop = wFp.centerY + (isGeoCanyonReal ? 0.46 : 0.56);
      const wallBottom = wFp.minY - 0.55;
      const wallH = Math.max(0.75, wallTop - wallBottom);
      const wallSeg = new THREE.Mesh(saklyaBodyGeo, parapetStoneMat);
      wallSeg.scale.set(isAkhulgoReal ? 0.36 : 0.32, wallH, isGeoCanyonReal ? 0.86 : 1.15);
      wallSeg.position.set(bx, wallBottom + wallH * 0.5, bz);
      wallSeg.rotation.y = wallYaw;
      wallSeg.castShadow = true;
      wallSeg.receiveShadow = true;
      battlefieldStructures.add(wallSeg);
    });

    // Крытый каменный коридор к воде
    if (isGeoCanyonReal && akhLayout) {
      akhLayout.waterGallerySteps.forEach(([wx, wz, rotY]) => {
        const gFp = sampleMinFootprintY(wx, wz, 0.30, 0.30);
        const corrTop = gFp.centerY + 0.38;
        const corrBottom = gFp.minY - 0.55;
        const corrH = Math.max(0.72, corrTop - corrBottom);
        const corr = new THREE.Mesh(saklyaBodyGeo, parapetStoneMat);
        corr.scale.set(0.46, corrH, 0.42);
        corr.position.set(wx, corrBottom + corrH * 0.5, wz);
        corr.rotation.y = rotY;
        corr.castShadow = true;
        corr.receiveShadow = true;
        battlefieldStructures.add(corr);
      });
    } else {
      for (let step = 0; step < 6; step++) {
        const u = step / 5;
        const wx = -2.4 + u * 2.1;
        const wz = -1.6 - u * 0.9;
        const gFp = sampleMinFootprintY(wx, wz, 0.30, 0.30);
        const corrTop = gFp.centerY + 0.42;
        const corrBottom = gFp.minY - 0.55;
        const corrH = Math.max(0.76, corrTop - corrBottom);
        const corr = new THREE.Mesh(saklyaBodyGeo, parapetStoneMat);
        corr.scale.set(0.52, corrH, 0.48);
        corr.position.set(wx, corrBottom + corrH * 0.5, wz);
        corr.rotation.y = -0.38;
        corr.castShadow = true;
        corr.receiveShadow = true;
        battlefieldStructures.add(corr);
      }
    }

    // Лёгкий дымок из очагов каменных саклей (1 draw call GPU billboard)
    const aulChimneys = saklyaLayout
      .filter((_, idx) => idx % 2 === 0 || idx === 3 || idx === 5)
      .map(([sx, sz, , h], idx) => ({
        x: sx + (idx % 2 === 0 ? -0.14 : 0.14),
        y: sampleHeightAt(sx, sz) + h * 1.12 + 0.14,
        z: sz + (idx % 3 === 0 ? 0.12 : -0.1),
        scale: (isGeoCanyonReal ? 0.68 : 0.86) + (idx % 3) * 0.15
      }));
    const gorgeHearthSmoke = createHearthSmokeSystem({
      chimneys: aulChimneys,
      maxChimneys: 14,
      puffsPerChimney: 10,
      baseScale: isGeoCanyonReal ? 0.38 : 0.46,
      riseHeight: 3.15,
      windX: 0.92,
      windZ: 0.34,
      speed: 0.2,
      opacity: 0.48,
      clippingPlanes: [clipPlane]
    });
    scene.add(gorgeHearthSmoke.mesh);

    // Исторические шёлковые знамёна Имамата и полковые знамёна РИ
    const ornateBanners = [];
    const bannerConfigs =
      isGeoCanyonReal && akhLayout
        ? akhLayout.banners
        : [
            { x: -5.1, z: -0.35, hOff: 1.15, faction: 'imamat', w: 0.92, h: 0.54, poleH: 1.72, flyDir: -1 },
            { x: -3.95, z: 0.35, hOff: 0.92, faction: 'imamat', w: 0.82, h: 0.48, poleH: 1.58, flyDir: -1 },
            { x: -6.75, z: -0.85, hOff: 1.0, faction: 'murid_commander', w: 0.86, h: 0.5, poleH: 1.62, flyDir: -1 },
            { x: 7.55, z: -1.65, hOff: 0.34, faction: 'imperial', w: 0.92, h: 0.54, poleH: 1.96, flyDir: 1 },
            { x: 8.35, z: 1.45, hOff: 0.34, faction: 'imperial', w: 0.84, h: 0.48, poleH: 1.82, flyDir: 1 }
          ];
    bannerConfigs.forEach((cfg, bIdx) => {
      const fy = sampleHeightAt(cfg.x, cfg.z) + cfg.hOff;
      const bHandle = createOrnateBannerMesh({
        faction: cfg.faction,
        width: cfg.w,
        height: cfg.h,
        poleHeight: cfg.poleH,
        phase: bIdx * 1.65,
        flyDir: cfg.flyDir,
        clippingPlanes: [clipPlane]
      });
      bHandle.root.position.set(cfg.x, fy, cfg.z);
      bHandle.root.rotation.y = bIdx % 2 === 0 ? 0.18 : -0.14;
      battlefieldStructures.add(bHandle.root);
      ornateBanners.push(bHandle);
    });

    // Золотое тактическое кольцо активного сектора резерва муртазеков
    const sectorRingGeo = trackGeo(new THREE.RingGeometry(0.95, 1.18, 32));
    const sectorRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        clippingPlanes: [clipPlane]
      })
    );
    const sectorHighlightRing = new THREE.Mesh(sectorRingGeo, sectorRingMat);
    sectorHighlightRing.rotation.x = -Math.PI / 2;
    battlefieldStructures.add(sectorHighlightRing);

    // 5.2. ОСАДНЫЕ РЕДУТЫ РИ, ПЛЕТЁНЫЕ ТУРЫ (ГАБИОНЫ), ПАЛАТКИ ЛАГЕРЯ И ЗИГЗАГООБРАЗНЫЕ АПРОШИ
    const earthworkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#73604e',
        map: pbrPack.mudDiff,
        normalMap: pbrPack.mudNor,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.92,
        metalness: 0.02,
        clippingPlanes: [clipPlane]
      })
    );
    const wickerGabionTex = createWickerGabionTexture();
    const gabionMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: wickerGabionTex,
        vertexColors: true,
        roughness: 0.9,
        clippingPlanes: [clipPlane]
      })
    );
    const tentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.82,
        clippingPlanes: [clipPlane]
      })
    );
    const torchFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        clippingPlanes: [clipPlane]
      })
    );

    const activeGunConfigs =
      isGeoCanyonReal && akhLayout
        ? akhLayout.gunConfigs
        : [
            { slot: 'mortar', x: 7.45, z: -1.2, scale: 0.72, aimX: -4.7, aimZ: -0.25 },
            { slot: 'unicorn', x: 7.55, z: 1.4, scale: 0.72, aimX: -4.4, aimZ: 0.25 },
            { slot: 'flank', x: 7.85, z: 0.15, scale: 0.68, aimX: -4.4, aimZ: 0.0 }
          ];

    // Земляные валы и дубовые орудийные платформы батарей РИ
    if (isGeoCanyonReal && akhLayout) {
      activeGunConfigs.forEach((gc) => {
        const dirAng = Math.atan2(gc.aimX - gc.x, gc.aimZ - gc.z);
        const bermX = gc.x + Math.sin(dirAng) * 0.68;
        const bermZ = gc.z + Math.cos(dirAng) * 0.68;
        const berm = new THREE.Mesh(saklyaBodyGeo, earthworkMat);
        berm.scale.set(1.15, 0.56, 0.58);
        berm.position.set(bermX, sampleHeightAt(bermX, bermZ) + 0.14, bermZ);
        berm.rotation.y = dirAng;
        berm.castShadow = true;
        berm.receiveShadow = true;
        battlefieldStructures.add(berm);

        const deck = new THREE.Mesh(saklyaBodyGeo, oakTimberMat);
        deck.scale.set(0.86, 0.12, 1.05);
        deck.position.set(gc.x, sampleHeightAt(gc.x, gc.z) + 0.02, gc.z);
        deck.rotation.y = dirAng;
        deck.receiveShadow = true;
        battlefieldStructures.add(deck);
      });
    } else {
      [-2.1, -0.35, 1.35, 2.65].forEach((rz) => {
        const ry = sampleHeightAt(6.95, rz);
        const berm = new THREE.Mesh(saklyaBodyGeo, earthworkMat);
        berm.scale.set(0.68, 0.62, 1.15);
        berm.position.set(6.95, ry + 0.16, rz);
        berm.rotation.y = 0.06;
        berm.castShadow = true;
        berm.receiveShadow = true;
        battlefieldStructures.add(berm);
      });
      activeGunConfigs.forEach((gc) => {
        const deck = new THREE.Mesh(saklyaBodyGeo, oakTimberMat);
        deck.scale.set(1.05, 0.12, 0.85);
        deck.position.set(gc.x, sampleHeightAt(gc.x, gc.z) + 0.02, gc.z);
        deck.receiveShadow = true;
        battlefieldStructures.add(deck);
      });
    }

    // Плетёные сапёрные туры (габионы) вдоль батарей и зигзагообразных траншей-апрошей
    const gabionPositions = isGeoCanyonReal && akhLayout ? [...akhLayout.gabionPositions] : [];
    if (!isGeoCanyonReal) {
      for (let gz = -2.6; gz <= 2.8; gz += 0.38) {
        if (Math.abs(gz + 1.2) < 0.28 || Math.abs(gz - 1.4) < 0.28) continue;
        gabionPositions.push([6.65, gz]);
      }
    }
    const sapZigZag =
      isGeoCanyonReal && akhLayout
        ? akhLayout.sapZigZag
        : [
            [6.2, -0.6],
            [5.6, -0.1],
            [5.0, 0.45],
            [4.45, 0.05],
            [3.9, -0.45],
            [3.35, 0.0],
            [2.85, 0.48]
          ];
    const trenchFiringPoints = [];
    sapZigZag.forEach(([zx, zz], idx) => {
      gabionPositions.push([zx, zz], [zx + 0.22, zz + 0.26]);
      const zy = sampleHeightAt(zx, zz);
      const trenchCut = new THREE.Mesh(saklyaBodyGeo, earthworkMat);
      trenchCut.scale.set(0.85, 0.22, 0.65);
      trenchCut.position.set(zx + 0.15, zy + 0.02, zz);
      trenchCut.rotation.y = idx % 2 === 0 ? 0.52 : -0.52;
      battlefieldStructures.add(trenchCut);
      trenchFiringPoints.push(new THREE.Vector3(zx, zy + 0.42, zz));

      if (idx % 2 === 0) {
        const flame = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 6, 6)), torchFlameMat);
        flame.position.set(zx - 0.08, zy + 0.46, zz + 0.15);
        battlefieldStructures.add(flame);
      }
    });

    const gabionGeo = trackGeo(createWovenGabionGeometry());
    const gabionsInst = new THREE.InstancedMesh(gabionGeo, gabionMat, gabionPositions.length);
    gabionsInst.castShadow = true;
    gabionsInst.receiveShadow = true;
    gabionPositions.forEach(([gx, gz], idx) => {
      const gy = sampleHeightAt(gx, gz);
      dummy.position.set(gx, gy - 0.02, gz);
      dummy.scale.setScalar(1);
      dummy.rotation.set(0, idx * 0.5, 0);
      dummy.updateMatrix();
      gabionsInst.setMatrixAt(idx, dummy.matrix);
    });
    battlefieldStructures.add(gabionsInst);

    // Двускатные походные шатры осадного лагеря Кавказского корпуса в тылу батарей
    const tentGeo = trackGeo(createRidgeTentGeometry());
    const tentCoords =
      isGeoCanyonReal && akhLayout
        ? akhLayout.tentCoords
        : [
            [11.8, -2.8],
            [12.4, -0.9],
            [12.1, 1.6],
            [10.9, 3.1]
          ];
    tentCoords.forEach(([tx, tz], idx) => {
      const ty = sampleHeightAt(tx, tz);
      const tent = new THREE.Mesh(tentGeo, tentMat);
      tent.position.set(tx, ty - 0.02, tz);
      tent.rotation.y = -Math.PI * 0.48 + idx * 0.18;
      tent.castShadow = true;
      tent.receiveShadow = true;
      battlefieldStructures.add(tent);
    });

    // 5.3. СОМКНУТЫЕ СТРОИ ПЕХОТЫ РИ (74 штыка) И СТРЕЛКОВЫЕ ЦЕПИ ГОРЦЕВ (44 мюрида) — Анатомические InstancedMesh
    const impGeoSet = createImperialSoldierGeometrySet();
    const soldierCoatGeo = trackGeo(impGeoSet.coatGeo);
    const soldierEquipGeo = trackGeo(impGeoSet.equipGeo);
    const soldierMetalGeo = trackGeo(impGeoSet.metalGeo);

    const muridGeoSet = createMuridWarriorGeometrySet();
    const muridCherkGeo = trackGeo(muridGeoSet.cherkeskaGeo);
    const muridPapakhaGeo = trackGeo(muridGeoSet.papakhaAccGeo);
    const muridWeaponGeo = trackGeo(muridGeoSet.weaponGeo);

    const impAnimUniforms = createTroopAnimUniforms({ marchAmount: 0.16 });
    const muridAnimUniforms = createTroopAnimUniforms({ marchAmount: 0.12 });

    const rusCoatMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.74, clippingPlanes: [clipPlane] }),
        { keyTag: 'gorge_imp_coat', sharedUniforms: impAnimUniforms, clipped: true }
      )
    );
    const rusEquipMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.68, clippingPlanes: [clipPlane] }),
        { keyTag: 'gorge_imp_equip', sharedUniforms: impAnimUniforms, clipped: true }
      )
    );
    const steelMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.78, roughness: 0.24, clippingPlanes: [clipPlane] }),
        { keyTag: 'gorge_imp_steel', sharedUniforms: impAnimUniforms, clipped: true }
      )
    );

    const muridCoatMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.76, clippingPlanes: [clipPlane] }),
        { keyTag: 'gorge_murid_coat', sharedUniforms: muridAnimUniforms, clipped: true }
      )
    );
    const papakhaMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.82, clippingPlanes: [clipPlane] }),
        { keyTag: 'gorge_murid_hat', sharedUniforms: muridAnimUniforms, clipped: true }
      )
    );
    const muridSteelMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: 0.72, roughness: 0.26, clippingPlanes: [clipPlane] }),
        { keyTag: 'gorge_murid_steel', sharedUniforms: muridAnimUniforms, clipped: true }
      )
    );

    const imperialTroopCoords = [];
    // Три полковые коробки Кавказского корпуса + расчёты у батарей и в сапе
    const platoonCenters =
      isGeoCanyonReal && akhLayout
        ? akhLayout.platoonCenters
        : [
            [9.4, -1.8, -Math.PI / 2],
            [9.6, 1.5, -Math.PI / 2],
            [11.0, 0.1, -Math.PI / 2]
          ];
    platoonCenters.forEach(([px, pz, faceAng]) => {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 5; c++) {
          imperialTroopCoords.push([px + r * 0.34, pz + (c - 2) * 0.28, faceAng ?? -Math.PI / 2]);
        }
      }
    });
    // 6 артиллеристов орудийной прислуги у трёх батарейных платформ
    const gunnerCrewMeta = [];
    activeGunConfigs.forEach((gc) => {
      const yawToAim = Math.atan2(gc.aimX - gc.x, gc.aimZ - gc.z);
      const backX = -Math.sin(yawToAim);
      const backZ = -Math.cos(yawToAim);
      const rightX = Math.cos(yawToAim);
      const rightZ = -Math.sin(yawToAim);
      [-0.36, 0.36].forEach((sideOff, sideIdx) => {
        const idx = imperialTroopCoords.length;
        const bx = gc.x + backX * 0.36 + rightX * sideOff;
        const bz = gc.z + backZ * 0.36 + rightZ * sideOff;
        imperialTroopCoords.push([bx, bz, yawToAim + (sideIdx === 0 ? 0.25 : -0.25)]);
        gunnerCrewMeta.push({
          idx,
          baseX: bx,
          baseZ: bz,
          gunKey: gc.slot,
          sideIdx,
          yawToAim,
          backX,
          backZ
        });
      });
    });
    sapZigZag.forEach(([zx, zz]) => {
      const fYaw = isAkhulgoReal ? 0.65 : -Math.PI / 2;
      imperialTroopCoords.push([zx + 0.18, zz - 0.12, fYaw]);
      imperialTroopCoords.push([zx + 0.32, zz + 0.14, fYaw]);
    });
    // 4 движущихся сапёра сменяющейся рабочей смены вдоль зигзага апрошей
    const sapperPatrolIndices = [];
    for (let sp = 0; sp < 4; sp++) {
      sapperPatrolIndices.push(imperialTroopCoords.length);
      imperialTroopCoords.push([sapZigZag[0][0], sapZigZag[0][1], -Math.PI / 2]);
    }

    const rusBodies = new THREE.InstancedMesh(soldierCoatGeo, rusCoatMat, imperialTroopCoords.length);
    const rusHeads = new THREE.InstancedMesh(soldierEquipGeo, rusEquipMat, imperialTroopCoords.length);
    const rusBayonets = new THREE.InstancedMesh(soldierMetalGeo, steelMat, imperialTroopCoords.length);
    rusBodies.castShadow = true;
    rusHeads.castShadow = true;
    imperialTroopCoords.forEach(([ix, iz, rotY], idx) => {
      const iy = sampleHeightAt(ix, iz);
      dummy.position.set(ix, iy - 0.02, iz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(0.92);
      dummy.updateMatrix();
      rusBodies.setMatrixAt(idx, dummy.matrix);
      rusHeads.setMatrixAt(idx, dummy.matrix);
      rusBayonets.setMatrixAt(idx, dummy.matrix);
    });
    battlefieldStructures.add(rusBodies, rusHeads, rusBayonets);

    // Горские штуцерники и мюриды на плоских крышах саклей, за каменными брустверами и у спуска к воде
    const muridCoords = [];
    saklyaLayout.forEach(([sx, sz, w, h]) => {
      const sy = sampleHeightAt(sx, sz);
      muridCoords.push([sx + w * 0.26, sy + h + 0.06, sz - 0.18]);
      muridCoords.push([sx + w * 0.26, sy + h + 0.06, sz + 0.2]);
    });
    breastworkPts.forEach(([bx, bz]) => {
      const by = sampleHeightAt(bx - 0.28, bz);
      muridCoords.push([bx - 0.28, by, bz - 0.22]);
      muridCoords.push([bx - 0.28, by, bz + 0.22]);
    });
    // 4 дозорных мюрида, патрулирующих крытый спуск к воде и передовой бруствер
    const muridPatrolIndices = [];
    for (let mp = 0; mp < 4; mp++) {
      muridPatrolIndices.push(muridCoords.length);
      muridCoords.push([-2.4, sampleHeightAt(-2.4, -1.6), -1.6]);
    }

    const muridBodies = new THREE.InstancedMesh(muridCherkGeo, muridCoatMat, muridCoords.length);
    const muridHeads = new THREE.InstancedMesh(muridPapakhaGeo, papakhaMat, muridCoords.length);
    const muridRifles = new THREE.InstancedMesh(muridWeaponGeo, muridSteelMat, muridCoords.length);
    muridBodies.castShadow = true;
    muridHeads.castShadow = true;
    muridCoords.forEach(([mx, my, mz], idx) => {
      dummy.position.set(mx, my - 0.02, mz);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.setScalar(0.94);
      dummy.updateMatrix();
      muridBodies.setMatrixAt(idx, dummy.matrix);
      muridHeads.setMatrixAt(idx, dummy.matrix);
      muridRifles.setMatrixAt(idx, dummy.matrix);
    });
    battlefieldStructures.add(muridBodies, muridHeads, muridRifles);

    // =========================================================================
    // 6. ПОДЗЕМНАЯ ИНЖЕНЕРНАЯ СХЕМА СТРОГО ВНУТРИ СТЕНЫ РАЗРЕЗА (0 ВЫСТУПОВ НАРУЖУ!)
    // =========================================================================
    const undergroundGroup = new THREE.Group();
    const blindageLight = new THREE.PointLight('#fbbf24', 2.4, 9);
    undergroundGroup.add(blindageLight);

    const cavernRecessMat = trackMat(new THREE.MeshBasicMaterial({ color: '#0c0907' }));
    const blindageAssembly = new THREE.Group();
    const cavernBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 1.15, 0.14)), cavernRecessMat);
    blindageAssembly.add(cavernBack);

    // Отдельные круглые дубовые брёвна наката в подземном каземате
    const cutLogGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 8));
    cutLogGeo.rotateZ(Math.PI / 2);
    for (let layerIdx = 0; layerIdx < 4; layerIdx++) {
      const logBeam = new THREE.Mesh(cutLogGeo, oakTimberMat);
      logBeam.position.set(0, 0.56 + layerIdx * 0.15, 0.04);
      logBeam.name = `logLayer_${layerIdx}`;
      blindageAssembly.add(logBeam);
    }
    // Опорные стойки каземата
    [-1.4, 0, 1.4].forEach((px) => {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.1, 0.16)), oakTimberMat);
      post.position.set(px, 0, 0.04);
      blindageAssembly.add(post);
    });

    // Медный сейсмический таз с водой Хаджи-Юсуфа Сафарова внутри каземата
    const copperBasin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.46, 0.34, 0.24, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.88, roughness: 0.22 }))
    );
    copperBasin.position.set(0, -0.38, 0.12);
    blindageAssembly.add(copperBasin);

    const basinRippleMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide
      })
    );
    const basinRipple = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.1, 0.16, 20)), basinRippleMat);
    basinRipple.rotation.x = -Math.PI / 2;
    basinRipple.position.set(0, -0.24, 0.12);
    blindageAssembly.add(basinRipple);
    undergroundGroup.add(blindageAssembly);

    // Арочная подземная минная галерея сапёров РИ с деревянной крепью (строго ниже поверхности скалы!)
    const sapTunnelGroup = new THREE.Group();
    const sapTunnelLight = new THREE.PointLight('#fb923c', 2.4, 9);
    sapTunnelLight.position.set(-1.2, 0.05, 0.35);
    sapTunnelGroup.add(sapTunnelLight);
    const sapShaftMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(7.2, 0.62, 0.14)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#17110d' }))
    );
    sapTunnelGroup.add(sapShaftMesh);

    const sapPropMat = trackMat(new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.78 }));
    const sapLanternMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fb923c' }));
    for (let pIdx = 0; pIdx < 9; pIdx++) {
      const lx = -3.3 + pIdx * 0.82;
      const prop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.54, 0.18)), sapPropMat);
      prop.position.set(lx, 0, 0.02);
      sapTunnelGroup.add(prop);
      if (pIdx % 3 === 0) {
        const lamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 6, 6)), sapLanternMat);
        lamp.position.set(lx + 0.18, 0.14, 0.08);
        sapTunnelGroup.add(lamp);
      }
    }
    // Пороховой минный горн в голове русской сапы
    const mineHeadGlow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.18)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#991b1b', emissive: '#dc2626', emissiveIntensity: 0.9 }))
    );
    mineHeadGlow.position.set(-3.45, -0.05, 0.04);
    sapTunnelGroup.add(mineHeadGlow);
    undergroundGroup.add(sapTunnelGroup);

    // 3D-ударная волна подземного камуфлета
    const camoufletShockMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide
      })
    );
    const camoufletShockRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.35, 0.72, 28)), camoufletShockMat);
    camoufletShockRing.visible = false;
    undergroundGroup.add(camoufletShockRing);
    scene.add(undergroundGroup);

    // Полупрозрачный 3D-конус мёртвой зоны рельефа
    const deadZoneConeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    const deadZoneCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.1, 8.6, 18, 1, true)), deadZoneConeMat);
    deadZoneCone.rotation.z = Math.PI / 2 - 0.24;
    deadZoneCone.position.set(-4.2, citadelY + 0.35, -0.2);
    scene.add(deadZoneCone);

    // =========================================================================
    // 7. ВЫСОКОДЕТАЛИЗИРОВАННЫЕ 3D-ОБЪЕКТЫ УЩЕЛЬЯ (Башни, Герои, Орудия, Колонны, Мост, Маяк и Беркуты)
    // =========================================================================
    const actorsGroup = new THREE.Group();
    const eaglesGroup = new THREE.Group();
    const gorgeBeaconGroup = new THREE.Group();
    scene.add(actorsGroup, eaglesGroup, gorgeBeaconGroup);

    const cannonRefs = { mortar: null, unicorn: null, flank: null };
    const heroRefs = [];
    const marchSupportRefs = [];
    const fortressArchRefs = [];

    if (isAkhulgoReal && akhLayout) {
      // 1) Главная цитадельная башня Нового Ахульго (Имам Шамиль)
      const newCitadelTower = createPhotorealVainakhTowerInstance({
        scale: 1.18,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      newCitadelTower.position.set(akhLayout.newPos.x - 0.35, sampleHeightAt(akhLayout.newPos.x - 0.35, akhLayout.newPos.z - 0.38) - 0.08, akhLayout.newPos.z - 0.38);
      newCitadelTower.rotation.y = 0.24;
      scene.add(newCitadelTower);
      fortressArchRefs.push(newCitadelTower);

      // 2) Знаменитая БАШНЯ СУРХАЕВА прямо на остроконечном пике Щулалъул гохӀ!
      const surkhaevTower = createPhotorealVainakhTowerInstance({
        scale: 1.42,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      surkhaevTower.position.set(akhLayout.surkhaevPos.x, akhLayout.surkhaevPos.y - 0.06, akhLayout.surkhaevPos.z);
      surkhaevTower.rotation.y = -0.35;
      scene.add(surkhaevTower);
      fortressArchRefs.push(surkhaevTower);

      // 3) Дозорная башня Старого Ахульго на западном утёсе
      const oldCragTower = createPhotorealVainakhTowerInstance({
        scale: 0.96,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      oldCragTower.position.set(akhLayout.oldPos.x - 0.12, akhLayout.oldPos.y - 0.08, akhLayout.oldPos.z - 0.16);
      oldCragTower.rotation.y = 0.52;
      scene.add(oldCragTower);
      fortressArchRefs.push(oldCragTower);

      // Сигнальный костёр-маяк прямо у подножия башни Сурхаева на скале Щулалъул гохӀ
      const surBeacon = createPhotorealSignalBeaconInstance({
        isLit: true,
        scale: 1.05,
        castShadow: true,
        clippingPlanes: [clipPlane],
        phase: 0.8
      });
      surBeacon.position.set(
        akhLayout.surkhaevPos.x - 0.62,
        sampleHeightAt(akhLayout.surkhaevPos.x - 0.62, akhLayout.surkhaevPos.z + 0.38),
        akhLayout.surkhaevPos.z + 0.38
      );
      gorgeBeaconGroup.add(surBeacon);

      // Всадники-наибы и отряды мюридов строго на ровных вершинах Старого и Нового Ахульго (без постановки на вертикальные обрывы!)
      [
        { key: 'hero_baysungur', x: akhLayout.oldPos.x - 0.35, z: akhLayout.oldPos.z + 0.55, scale: 0.56, rotY: 0.45 },
        { key: 'hero_shamil', x: akhLayout.newPos.x - 0.35, z: akhLayout.newPos.z + 0.55, scale: 0.58, rotY: 0.15 },
        { key: 'hero_hadji_murat', x: akhLayout.newPos.x + 0.35, z: akhLayout.newPos.z + 0.65, scale: 0.56, rotY: -0.3 }
      ].forEach((hCfg) => {
        const hy = sampleHeightAt(hCfg.x, hCfg.z);
        const heroMount = createPhotorealCavalryInstance(hCfg.key, {
          scale: hCfg.scale,
          castShadow: true,
          clippingPlanes: [clipPlane]
        });
        heroMount.position.set(hCfg.x, hy, hCfg.z);
        heroMount.rotation.y = hCfg.rotY;
        heroMount.userData.baseY = hy;
        actorsGroup.add(heroMount);
        heroRefs.push(heroMount);
      });

      [
        { mx: akhLayout.newPos.x - 0.15, mz: akhLayout.newPos.z + 0.85, sc: 0.54, rotY: 0.25 },
        { mx: akhLayout.oldPos.x + 0.12, mz: akhLayout.oldPos.z + 0.45, sc: 0.52, rotY: 0.15 }
      ].forEach(({ mx, mz, sc, rotY }) => {
        const my = sampleHeightAt(mx, mz);
        const muridDetachment = createPhotorealMuridInfantryInstance({
          scale: sc,
          castShadow: true,
          clippingPlanes: [clipPlane]
        });
        muridDetachment.position.set(mx, my, mz);
        muridDetachment.rotation.y = rotY;
        actorsGroup.add(muridDetachment);
        marchSupportRefs.push(muridDetachment);
      });

      // Засека на пологом южном подступе к батареям Граббе (строго на ровной седловине!)
      [
        { ax: akhLayout.grabbeSouthPos.x + 1.85, az: akhLayout.grabbeSouthPos.z - 0.15, rotY: 0.48 },
        { ax: akhLayout.grabbeSouthPos.x + 2.85, az: akhLayout.grabbeSouthPos.z - 0.42, rotY: 0.35 }
      ].forEach(({ ax, az, rotY }) => {
        const ay = sampleHeightAt(ax, az);
        const gorgeAbatis = createPhotorealBeechAbatisInstance({
          scale: 0.68,
          castShadow: true,
          clippingPlanes: [clipPlane]
        });
        gorgeAbatis.position.set(ax, ay - 0.02, az);
        gorgeAbatis.rotation.y = rotY;
        scene.add(gorgeAbatis);
        fortressArchRefs.push(gorgeAbatis);
      });
    } else if (isSaltyReal && akhLayout) {
      // 1) Боевая дозорная башня восточного бастиона Салты (Хаджи-Юсуф Сафаров)
      const saltyCitadelTower = createPhotorealVainakhTowerInstance({
        scale: 1.28,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      const stX = akhLayout.newPos.x - 0.28;
      const stZ = akhLayout.newPos.z - 0.15;
      saltyCitadelTower.position.set(stX, sampleHeightAt(stX, stZ) - 0.08, stZ);
      saltyCitadelTower.rotation.y = 0.26;
      scene.add(saltyCitadelTower);
      fortressArchRefs.push(saltyCitadelTower);

      // 2) Каменный мост через реальный каньон реки Салтинки (1:1 по координатам спутника!)
      const saltyBridge = createPhotorealStoneBridgeInstance({
        dismantled: false,
        scale: 1.95,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      saltyBridge.position.set(akhLayout.bridgePos.x, waterY + 0.16, akhLayout.bridgePos.z);
      saltyBridge.rotation.y = Math.PI / 2 - 0.16;
      scene.add(saltyBridge);
      fortressArchRefs.push(saltyBridge);

      // 3) Сигнальный маяк на западном хребте Андалала над Салтами
      const saltyBeacon = createPhotorealSignalBeaconInstance({
        isLit: true,
        scale: 1.12,
        castShadow: true,
        clippingPlanes: [clipPlane],
        phase: 0.8
      });
      const sbX = akhLayout.oldPos.x - 3.35;
      const sbZ = akhLayout.oldPos.z - 1.95;
      saltyBeacon.position.set(sbX, sampleHeightAt(sbX, sbZ), sbZ);
      saltyBeacon.rotation.y = 0.35;
      gorgeBeaconGroup.add(saltyBeacon);

      // 4) Всадники-наибы и отряды мюридов на террасах аула Салты
      [
        { key: 'hero_baysungur', x: akhLayout.oldPos.x - 0.95, z: akhLayout.oldPos.z + 1.45, scale: 0.62, rotY: 0.58 },
        { key: 'hero_shamil', x: akhLayout.oldPos.x - 0.65, z: akhLayout.oldPos.z + 1.15, scale: 0.64, rotY: 0.48 },
        { key: 'hero_hadji_murat', x: akhLayout.newPos.x - 0.35, z: akhLayout.newPos.z + 1.35, scale: 0.62, rotY: 0.42 }
      ].forEach((hCfg) => {
        const hy = sampleHeightAt(hCfg.x, hCfg.z);
        const heroMount = createPhotorealCavalryInstance(hCfg.key, {
          scale: hCfg.scale,
          castShadow: true,
          clippingPlanes: [clipPlane]
        });
        heroMount.position.set(hCfg.x, hy, hCfg.z);
        heroMount.rotation.y = hCfg.rotY;
        heroMount.userData.baseY = hy;
        actorsGroup.add(heroMount);
        heroRefs.push(heroMount);
      });

      [
        { mx: akhLayout.newPos.x - 1.25, mz: akhLayout.newPos.z + 0.95, sc: 0.58, rotY: Math.PI / 2 - 0.14 },
        { mx: akhLayout.oldPos.x + 0.45, mz: akhLayout.oldPos.z - 1.25, sc: 0.56, rotY: Math.PI / 2 + 0.22 }
      ].forEach(({ mx, mz, sc, rotY }) => {
        const my = sampleHeightAt(mx, mz);
        const muridDetachment = createPhotorealMuridInfantryInstance({
          scale: sc,
          castShadow: true,
          clippingPlanes: [clipPlane]
        });
        muridDetachment.position.set(mx, my, mz);
        muridDetachment.rotation.y = rotY;
        actorsGroup.add(muridDetachment);
        marchSupportRefs.push(muridDetachment);
      });

      // 5) Засеки перед юго-восточным бруствером Салты
      [
        { ax: akhLayout.newPos.x + 0.42, az: akhLayout.newPos.z + 1.45, rotY: -0.32 },
        { ax: akhLayout.newPos.x + 0.18, az: akhLayout.newPos.z - 1.55, rotY: 0.36 }
      ].forEach(({ ax, az, rotY }) => {
        const ay = sampleHeightAt(ax, az);
        const gorgeAbatis = createPhotorealBeechAbatisInstance({
          scale: 0.78,
          castShadow: true,
          clippingPlanes: [clipPlane]
        });
        gorgeAbatis.position.set(ax, ay - 0.02, az);
        gorgeAbatis.rotation.y = rotY;
        scene.add(gorgeAbatis);
        fortressArchRefs.push(gorgeAbatis);
      });
    } else {
      const citadelTower = createPhotorealVainakhTowerInstance({
        scale: 1.48,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      citadelTower.position.set(-5.55, citadelY - 0.06, -0.35);
      citadelTower.rotation.y = 0.18;
      scene.add(citadelTower);
      fortressArchRefs.push(citadelTower);

      [
        { key: 'hero_baysungur', x: -6.75, z: 3.65, scale: 0.72, rotY: 0.65 },
        { key: 'hero_shamil', x: -5.85, z: 3.72, scale: 0.74, rotY: 0.52 },
        { key: 'hero_hadji_murat', x: -5.05, z: 3.85, scale: 0.72, rotY: 0.42 }
      ].forEach((hCfg) => {
        const hy = sampleHeightAt(hCfg.x, hCfg.z);
        const heroMount = createPhotorealCavalryInstance(hCfg.key, {
          scale: hCfg.scale,
          castShadow: true,
          clippingPlanes: [clipPlane]
        });
        heroMount.position.set(hCfg.x, hy, hCfg.z);
        heroMount.rotation.y = hCfg.rotY;
        heroMount.userData.baseY = hy;
        actorsGroup.add(heroMount);
        heroRefs.push(heroMount);
      });

      [
        { mx: -3.55, mz: 3.45, sc: 0.68, rotY: Math.PI / 2 - 0.18 },
        { mx: -3.95, mz: -2.65, sc: 0.62, rotY: Math.PI / 2 + 0.24 }
      ].forEach(({ mx, mz, sc, rotY }) => {
        const my = sampleHeightAt(mx, mz);
        const muridDetachment = createPhotorealMuridInfantryInstance({
          scale: sc,
          castShadow: true,
          clippingPlanes: [clipPlane]
        });
        muridDetachment.position.set(mx, my, mz);
        muridDetachment.rotation.y = rotY;
        actorsGroup.add(muridDetachment);
        marchSupportRefs.push(muridDetachment);
      });

      [
        { ax: -2.15, az: -2.75, rotY: 0.35 },
        { ax: -2.35, az: 2.65, rotY: -0.4 }
      ].forEach(({ ax, az, rotY }) => {
        const ay = sampleHeightAt(ax, az);
        const gorgeAbatis = createPhotorealBeechAbatisInstance({
          scale: 0.92,
          castShadow: true,
          clippingPlanes: [clipPlane]
        });
        gorgeAbatis.position.set(ax, ay - 0.02, az);
        gorgeAbatis.rotation.y = rotY;
        scene.add(gorgeAbatis);
        fortressArchRefs.push(gorgeAbatis);
      });

      const gorgeBeacon = createPhotorealSignalBeaconInstance({
        isLit: true,
        scale: 1.24,
        castShadow: true,
        clippingPlanes: [clipPlane],
        phase: 0.8
      });
      gorgeBeacon.position.set(-8.8, sampleHeightAt(-8.8, -2.8), -2.8);
      gorgeBeacon.rotation.y = 0.4;
      gorgeBeaconGroup.add(gorgeBeacon);

      const gorgeBridge = createPhotorealStoneBridgeInstance({
        dismantled: false,
        scale: 2.15,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      gorgeBridge.position.set(0.85, 0.78, 1.8);
      gorgeBridge.rotation.y = Math.PI / 2;
      scene.add(gorgeBridge);
      fortressArchRefs.push(gorgeBridge);
    }

    // Осадная батарея бронзовых горных единорогов РИ и колонна резерва с сухарными фургонами
    activeGunConfigs.forEach((gCfg) => {
      const gy = sampleHeightAt(gCfg.x, gCfg.z);
      const yawToTarget = Math.atan2(gCfg.aimX - gCfg.x, gCfg.aimZ - gCfg.z);
      const gun = createPhotorealUnicornCannonInstance({
        variant: 'imperial',
        includeAmmoChest: true,
        scale: gCfg.scale,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      gun.position.set(gCfg.x, gy, gCfg.z);
      gun.rotation.y = isGeoCanyonReal ? yawToTarget : -Math.PI / 2;
      gun.userData.baseX = gCfg.x;
      gun.userData.baseY = gy;
      gun.userData.baseZ = gCfg.z;
      gun.userData.recoilDirX = isGeoCanyonReal ? -Math.sin(yawToTarget) : 1.0;
      gun.userData.recoilDirZ = isGeoCanyonReal ? -Math.cos(yawToTarget) : 0.0;
      actorsGroup.add(gun);
      cannonRefs[gCfg.slot] = gun;
    });

    {
      const colX =
        isAkhulgoReal && akhLayout
          ? akhLayout.grabbeSouthPos.x - 1.2
          : isSaltyReal && akhLayout
            ? akhLayout.vorontsovPos.x + 2.35
            : 10.2;
      const colZ =
        isAkhulgoReal && akhLayout
          ? akhLayout.grabbeSouthPos.z + 2.05
          : isSaltyReal && akhLayout
            ? akhLayout.vorontsovPos.z + 0.25
            : 0.15;
      const colY = sampleHeightAt(colX, colZ);
      const colInst = createPhotorealImperialColumnInstance({
        scale: 0.56,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      colInst.position.set(colX, colY, colZ);
      colInst.rotation.y = isAkhulgoReal ? 0.55 : -Math.PI / 2;
      actorsGroup.add(colInst);
      marchSupportRefs.push(colInst);
    }

    const wagonSpecs =
      isAkhulgoReal && akhLayout
        ? [
            { x: akhLayout.grabbeSouthPos.x - 2.6, z: akhLayout.grabbeSouthPos.z + 2.4, scale: 0.62, rotY: 0.48 },
            { x: akhLayout.grabbeEastPos.x + 1.85, z: akhLayout.grabbeEastPos.z + 1.15, scale: 0.6, rotY: -1.1 }
          ]
        : isSaltyReal && akhLayout
          ? [
              { x: akhLayout.vorontsovPos.x + 3.4, z: akhLayout.vorontsovPos.z - 1.4, scale: 0.64, rotY: -Math.PI / 2 + 0.14 },
              { x: akhLayout.vorontsovSouthPos.x + 2.1, z: akhLayout.vorontsovSouthPos.z + 1.2, scale: 0.62, rotY: -Math.PI / 2 - 0.18 }
            ]
          : [
              { x: 11.6, z: -1.6, scale: 0.68, rotY: -Math.PI / 2 },
              { x: 11.9, z: 1.8, scale: 0.66, rotY: -Math.PI / 2 + 0.25 }
            ];
    wagonSpecs.forEach((wCfg) => {
      const wy = sampleHeightAt(wCfg.x, wCfg.z);
      const wag = createPhotorealSupplyWagonInstance({
        includeDraftHorse: true,
        scale: wCfg.scale,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      wag.position.set(wCfg.x, wy, wCfg.z);
      wag.rotation.y = wCfg.rotY;
      actorsGroup.add(wag);
      marchSupportRefs.push(wag);
    });

    // 4 фотореалистичных кавказских беркута (Aquila chrysaetos) в восходящих потоках над тесниной
    const eagleAnchorX = isAkhulgoReal ? 1.1 : isSaltyReal ? 1.6 : -2.1;
    const eagleAnchorZ = isAkhulgoReal ? -0.4 : isSaltyReal ? -0.3 : -0.7;
    const egScaleMult = isAkhulgoReal ? 0.68 : isSaltyReal ? 0.72 : 1.0;
    const egRadMult = isAkhulgoReal ? 1.55 : isSaltyReal ? 1.42 : 1.0;
    [
      { cx: eagleAnchorX, cz: eagleAnchorZ, rx: 4.8 * egRadMult, rz: 3.5 * egRadMult, baseAlt: citadelY + 3.55, altAmp: 0.52, omega: 0.36, dir: 1, driftRadius: 0.65, phase: 0.45, flapPeriod: 8.8, scale: 1.08 * egScaleMult },
      { cx: eagleAnchorX + 0.7, cz: eagleAnchorZ + 0.5, rx: 5.3 * egRadMult, rz: 3.9 * egRadMult, baseAlt: citadelY + 4.15, altAmp: 0.48, omega: 0.36, dir: 1, driftRadius: 0.6, phase: 1.05, flapPeriod: 9.6, scale: 0.96 * egScaleMult },
      { cx: eagleAnchorX + 3.6, cz: eagleAnchorZ + 2.2, rx: 5.6 * egRadMult, rz: 4.2 * egRadMult, baseAlt: citadelY + 5.2, altAmp: 0.62, omega: 0.31, dir: -1, driftRadius: 0.8, phase: 2.6, flapPeriod: 9.2, scale: 0.92 * egScaleMult },
      { cx: eagleAnchorX - 2.4, cz: eagleAnchorZ + 3.4, rx: 5.0 * egRadMult, rz: 3.8 * egRadMult, baseAlt: citadelY + 5.8, altAmp: 0.58, omega: 0.29, dir: 1, driftRadius: 0.75, phase: 4.2, flapPeriod: 10.0, scale: 0.88 * egScaleMult }
    ].forEach((cfg) => {
      const eagle = createPhotorealGoldenEagleInstance({
        scale: cfg.scale,
        castShadow: true,
        clippingPlanes: [clipPlane]
      });
      eagle.userData.flightCfg = cfg;
      updatePhotorealGoldenEagle(eagle, 0);
      eaglesGroup.add(eagle);
    });

    // Многоярусный слоистый горный туман в Салтинской теснине и у каменного моста
    const mistTex = createLayeredValleyMistTexture();
    const powderSmokeTex = createBillowingSmokeTexture();
    const mistGroup = new THREE.Group();
    mistGroup.userData.excludeFromGtao = true;
    const mistPlaneGeo = trackGeo(new THREE.PlaneGeometry(10.2, 5.6));
    const mistPlaneMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color: '#dbeafe',
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
        side: THREE.DoubleSide,
        clippingPlanes: [clipPlane]
      })
    );
    [
      [0.3, -10.8, 1.72, 1.0],
      [0.5, -5.8, 1.85, 1.05],
      [0.4, -0.8, 1.82, 1.1],
      [0.3, 4.8, 1.78, 1.0],
      [0.2, 9.6, 1.82, 1.05],
      [-2.8, 2.2, 2.55, 0.95],
      [3.6, -3.4, 2.5, 0.95],
      [-1.4, -7.2, 2.75, 1.05],
      [1.8, 1.4, 2.68, 1.08],
      [-3.4, -2.5, 2.95, 0.9],
      [2.6, 6.2, 2.65, 1.0],
      [0.2, -3.2, 2.4, 1.12],
      [0.8, 3.2, 2.45, 1.1],
      [-0.8, 7.6, 2.72, 0.96]
    ].forEach(([mx, mz, my, sMult], idx) => {
      const m = new THREE.Mesh(mistPlaneGeo, mistPlaneMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = idx * 0.65;
      m.scale.setScalar(sMult);
      m.position.set(mx, my, mz);
      m.userData = { baseX: mx, baseZ: mz, phase: idx * 1.18, excludeFromGtao: true };
      mistGroup.add(m);
    });
    scene.add(mistGroup);

    const precipSys = createCaucasusPrecipitationSystem({
      spanX: 38,
      spanY: 16,
      spanZ: 38,
      rainCount: 650,
      snowCount: 800
    });
    scene.add(precipSys.group);

    // Прицельные баллистические дуги мортиры и единорога
    const mortarCurveMesh = new THREE.Line(
      new THREE.BufferGeometry(),
      trackMat(new THREE.LineBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.68 }))
    );
    const unicornCurveMesh = new THREE.Line(
      new THREE.BufferGeometry(),
      trackMat(new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.62 }))
    );
    const aimMarkerGlow = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.18, 10, 10)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#fde047' }))
    );
    scene.add(mortarCurveMesh, unicornCurveMesh, aimMarkerGlow);

    // =========================================================================
    // 8. ОБЪЁМНЫЙ ПОРОХОВОЙ ДЫМ XIX ВЕКА, ТРАССЕРЫ ШТУЦЕРОВ, БОМБЫ И ВЫЛАЗКИ МЮРИДОВ
    // =========================================================================
    const fxGroup = new THREE.Group();
    scene.add(fxGroup);

    const smokeSys = createBlackPowderSmokeSystem({
      parentGroup: fxGroup,
      smokeTex: powderSmokeTex,
      maxParticles: 320,
      clippingPlanes: [clipPlane]
    });
    const combatVfx = createCombatVFXSystem({
      parentGroup: fxGroup,
      smokeSys,
      clippingPlanes: [clipPlane],
      maxTracers: 56,
      maxSlashes: 24,
      maxBlasts: 14,
      maxMuzzles: 28,
      enableFlashLight: false
    });
    const gorgeArcSys = createSiegeBallisticArcSystem({
      parentGroup: fxGroup,
      maxTransientArcs: 10,
      maxShockwaves: 14,
      maxAmbientArcs: 0
    });
    const gorgeAtmDrift = createSeasonalAtmosphereDriftSystem({
      parentGroup: scene,
      spanX: 30,
      spanY: 11,
      spanZ: 22,
      baseY: 0.6,
      count: 280,
      pointSize: 15.0
    });
    const sharedShellGeo = new THREE.SphereGeometry(0.24, 12, 12);

    const activeShells = [];
    const animState = {
      recoilMortar: 0,
      recoilUnicorn: 0,
      recoilFlank: 0,
      blindageShudder: 0,
      cameraShake: 0,
      shockwaveAge: -1,
      lastProcessedSeq: latestRef.current.stats3D?.lastShotEvent?.seq || 0,
      nextAmbientShotAt: 2.4,
      nextSkirmishAt: 0.7,
      nextEagleCryAt: 5.5
    };

    const spawnRifleTracer = (fromVec, toVec, colorHex = '#fde047') => {
      combatVfx.spawnTracer({
        fromX: fromVec.x,
        fromY: fromVec.y,
        fromZ: fromVec.z,
        toX: toVec.x,
        toY: toVec.y,
        toZ: toVec.z,
        speed: 22.0,
        colorHex,
        coreHex: '#fffbeb',
        length: 1.45,
        thickness: 0.048
      });
      combatVfx.spawnMuzzleBlast({
        x: fromVec.x,
        y: fromVec.y + 0.05,
        z: fromVec.z,
        dirX: toVec.x - fromVec.x,
        dirY: toVec.y - fromVec.y + 0.08,
        dirZ: toVec.z - fromVec.z,
        scale: 0.72,
        isCannon: false,
        smokeColor: '#e2e8f0'
      });
    };

    const spawnMuzzleSalvoFX = (mx, my, mz, dirX = -1) => {
      muzzleFlashLight.position.set(mx + dirX * 0.4, my + 0.35, mz);
      muzzleFlashLight.color.set('#fde047');
      muzzleFlashLight.intensity = 10.5;
      combatVfx.spawnMuzzleBlast({
        x: mx + dirX * 0.28,
        y: my + 0.14,
        z: mz,
        dirX,
        dirY: 0.24,
        dirZ: 0,
        scale: 1.25,
        isCannon: true,
        smokeColor: '#e2e8f0'
      });

      for (let s = 0; s < 7; s++) {
        smokeSys.spawnSmoke({
          x: mx + dirX * 0.35,
          y: my + 0.14,
          z: mz + (Math.random() - 0.5) * 0.25,
          vx: dirX * (2.5 + Math.random() * 2.2),
          vy: 0.38 + Math.random() * 1.1,
          vz: (Math.random() - 0.5) * 1.4,
          scale: 0.65 + Math.random() * 0.45,
          grow: 1.8,
          life: 0.48 + Math.random() * 0.22,
          flash: true,
          flashHex: '#fde047',
          colorHex: '#fed7aa',
          maxOpacity: 0.72
        });
      }

      for (let i = 0; i < 14; i++) {
        smokeSys.spawnSmoke({
          x: mx + dirX * (0.4 + Math.random() * 0.65),
          y: my + 0.18 + Math.random() * 0.26,
          z: mz + (Math.random() - 0.5) * 0.5,
          vx: dirX * (0.9 + Math.random() * 1.25),
          vy: 0.58 + Math.random() * 0.85,
          vz: (Math.random() - 0.5) * 0.65,
          scale: 0.58 + Math.random() * 0.42,
          grow: 1.15,
          gravity: -0.06,
          life: 3.2 + Math.random() * 1.6,
          colorHex: i % 2 === 0 ? '#e2e8f0' : '#cbd5e1',
          maxOpacity: 0.58
        });
      }
    };

    const spawnImpactExplosionFX = (ix, iy, iz, kind) => {
      const isCamouflet = kind === 'camouflet';
      const isCliffHit = kind === 'cliff_blocked';
      impactBlastLight.position.set(ix, iy + 0.4, iz + 0.6);
      impactBlastLight.color.set(isCamouflet ? '#f97316' : isCliffHit ? '#ef4444' : '#fbbf24');
      impactBlastLight.intensity = isCamouflet ? 15.0 : 9.0;
      combatVfx.spawnBattleExplosion({
        x: ix,
        y: iy + 0.08,
        z: iz,
        scale: isCamouflet ? 1.55 : isCliffHit ? 0.95 : 1.15,
        colorHex: isCamouflet ? '#f97316' : isCliffHit ? '#ef4444' : '#fbbf24',
        isCamouflet
      });
      gorgeArcSys.spawnImpactShockwave({
        x: ix,
        y: iy,
        z: iz,
        colorHex: isCamouflet ? '#f97316' : isCliffHit ? '#fb7185' : '#fbbf24',
        maxRadius: isCamouflet ? 2.55 : 1.72,
        life: isCamouflet ? 1.05 : 0.84
      });

      const smokeCount = isCamouflet ? 26 : 18;
      for (let i = 0; i < smokeCount; i++) {
        const ang = (i / smokeCount) * Math.PI * 2 + Math.random() * 0.4;
        const spd = (isCamouflet ? 2.2 : 1.55) * (0.45 + Math.random() * 0.8);
        smokeSys.spawnSmoke({
          x: ix + (Math.random() - 0.5) * 0.5,
          y: iy + (Math.random() - 0.5) * 0.35,
          z: iz + (Math.random() - 0.5) * 0.45,
          vx: Math.cos(ang) * spd,
          vy: (isCamouflet ? 1.35 : 1.1) + Math.random() * 1.35,
          vz: Math.sin(ang) * spd * 0.55,
          scale: isCamouflet ? 1.1 : 0.82,
          grow: isCamouflet ? 1.85 : 1.4,
          gravity: -0.06,
          life: (isCamouflet ? 3.2 : 2.6) + Math.random() * 1.3,
          flash: i < 5,
          flashHex: '#f97316',
          colorHex: isCliffHit ? '#d6d3d1' : '#94a3b8',
          maxOpacity: i < 5 ? 0.68 : 0.54
        });
      }

      const debrisCount = isCamouflet ? 16 : 10;
      for (let d = 0; d < debrisCount; d++) {
        smokeSys.spawnDebris({
          x: ix,
          y: iy + 0.1,
          z: iz,
          vx: (Math.random() - 0.5) * 5.6,
          vy: 2.2 + Math.random() * 3.4,
          vz: (Math.random() - 0.5) * 2.8,
          scale: 0.065 + Math.random() * 0.06,
          gravity: 8.8,
          life: 0.85 + Math.random() * 0.4,
          colorHex: isCliffHit ? '#a8a29e' : '#57534e',
          emissiveHex: d % 4 === 0 ? '#ea580c' : '#000000'
        });
      }
      const curSt = latestRef.current;
      playSpatialBattleSound(
        isCamouflet ? 'camouflet_3d' : 'explosion_3d',
        { x: ix, y: iy, z: iz },
        { enabled: Boolean(curSt.soundEnabled && curSt.spatialAudioOn), environment: 'gorge' }
      );
    };

    const buildArcPoints = (angleDeg, startX, startY, startZ, endX, endY, endZ) => {
      const pts = [];
      const steps = 40;
      const apexBoost = Math.tan((Math.min(72, Math.max(8, angleDeg)) * Math.PI) / 180) * 3.2;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = startX + (endX - startX) * u;
        const z = startZ + (endZ - startZ) * u;
        const baseLinY = startY + (endY - startY) * u;
        const arc = 4 * u * (1 - u) * Math.min(8.2, apexBoost);
        pts.push(new THREE.Vector3(x, baseLinY + arc, z));
      }
      return pts;
    };

    const spawnBattleCallout = (wx, wy, wz, eventMeta = {}) => {
      const spec = resolveBattleCalloutSpec(eventMeta);
      const next = [
        ...calloutsRef.current,
        {
          id: ++calloutSeqRef.current,
          worldX: wx,
          worldY: wy,
          worldZ: wz,
          age: 0,
          opacity: 0.01,
          riseY: 0.25,
          ...spec
        }
      ];
      calloutsRef.current = next.length > 4 ? next.slice(next.length - 4) : next;
    };

    const trigger3DShot = (shotType, customAngle, blockedByDeadZone, eventMeta = null) => {
      const st = latestRef.current;
      const audioOn = Boolean(st.soundEnabled && st.spatialAudioOn);
      const baseMeta = {
        ...(eventMeta || {}),
        type: shotType,
        blindageLayers: eventMeta?.blindageLayers ?? st.siegeState?.blindageLayers ?? 3
      };
      if (shotType === 'camouflet_3d' || shotType === 'camouflet') {
        const headWorld = new THREE.Vector3();
        mineHeadGlow.getWorldPosition(headWorld);
        camoufletShockRing.position.copy(undergroundGroup.worldToLocal(headWorld.clone()));
        camoufletShockRing.scale.setScalar(0.3);
        camoufletShockRing.visible = true;
        animState.shockwaveAge = 0;
        animState.cameraShake = 0.42;
        animState.blindageShudder = 0.65;
        spawnImpactExplosionFX(headWorld.x, headWorld.y + 0.35, headWorld.z + 0.25, 'camouflet');
        const surfY = sampleHeightAt(headWorld.x, headWorld.z);
        spawnBattleCallout(headWorld.x, Math.max(headWorld.y + 1.0, surfY + 0.95), headWorld.z, baseMeta);
        return;
      }

      if (shotType === 'sharpshooters') {
        // Залп всех штуцерников с крыш саклей по амбразурам русских орудий!
        muridAnimUniforms.uVolleyPulse.value = 1.15;
        const gMortar = activeGunConfigs[0];
        const gUni = activeGunConfigs[1] || gMortar;
        rifleFiringPoints.forEach((fp, idx) => {
          const gTgt = idx % 2 === 0 ? gMortar : gUni;
          const targetGun = new THREE.Vector3(gTgt.x, sampleHeightAt(gTgt.x, gTgt.z) + 0.45, gTgt.z);
          spawnRifleTracer(fp, targetGun, '#fde047');
        });
        playSpatialBattleSound(
          'rifle_murid_3d',
          { x: primaryCitadelX, y: citadelY + 0.6, z: primaryCitadelZ },
          { enabled: audioOn, environment: 'gorge' }
        );
        playSpatialBattleSound(
          'ricochet_3d',
          { x: gMortar.x, y: batteryY + 0.4, z: gMortar.z },
          { enabled: audioOn, environment: 'gorge' }
        );
        spawnImpactExplosionFX(gMortar.x, sampleHeightAt(gMortar.x, gMortar.z) + 0.4, gMortar.z, 'cliff_blocked');
        spawnImpactExplosionFX(gUni.x, sampleHeightAt(gUni.x, gUni.z) + 0.4, gUni.z, 'cliff_blocked');
        spawnBattleCallout(gMortar.x, sampleHeightAt(gMortar.x, gMortar.z) + 1.45, gMortar.z, baseMeta);
        animState.cameraShake = 0.18;
        return;
      }

      if (shotType === 'night_sortie' || shotType === 'convoy_strike') {
        // Кинжальная вылазка мюридов в передовые апроши или рейд по сухарному обозу РИ!
        muridAnimUniforms.uChargePulse.value = 1.15;
        impAnimUniforms.uVolleyPulse.value = 0.92;
        const wag0 = wagonSpecs[0];
        const wag1 = wagonSpecs[1] || wag0;
        const clashPos = {
          x: shotType === 'convoy_strike' ? wag0.x : primaryBatteryX,
          y: 1.45,
          z: shotType === 'convoy_strike' ? wag0.z : primaryBatteryZ
        };
        playSpatialBattleSound(
          shotType === 'convoy_strike' ? 'explosion_3d' : 'dagger_charge_3d',
          clashPos,
          { enabled: audioOn, environment: 'gorge' }
        );
        playSpatialBattleSound(
          'blade_clash_3d',
          { x: clashPos.x + 0.4, y: 1.35, z: clashPos.z },
          { enabled: audioOn, environment: 'gorge', bypassCooldown: true }
        );
        if (shotType === 'convoy_strike') {
          const cy = sampleHeightAt(wag0.x, wag0.z);
          combatVfx.spawnMeleeClash({ x: wag0.x, y: cy + 0.12, z: wag0.z, count: 6, radius: 1.4 });
          spawnImpactExplosionFX(wag0.x, cy + 0.55, wag0.z, 'camouflet');
          spawnImpactExplosionFX(wag1.x, sampleHeightAt(wag1.x, wag1.z) + 0.55, wag1.z, 'camouflet');
          spawnBattleCallout(wag0.x, cy + 1.65, wag0.z, baseMeta);
          animState.cameraShake = 0.36;
          return;
        }
        combatVfx.spawnMeleeClash({ x: primaryBatteryX, y: batteryY + 0.12, z: primaryBatteryZ, count: 7, radius: 1.6 });
        sapZigZag.forEach(([zx, zz], idx) => {
          const zy = sampleHeightAt(zx, zz);
          if (idx % 2 === 0) {
            spawnImpactExplosionFX(zx, zy + 0.35, zz, 'camouflet');
          }
        });
        spawnImpactExplosionFX(primaryBatteryX, batteryY + 0.5, primaryBatteryZ, 'camouflet');
        const midSap = sapZigZag[Math.floor(sapZigZag.length / 2)] || [primaryBatteryX, primaryBatteryZ];
        spawnBattleCallout(midSap[0], sampleHeightAt(midSap[0], midSap[1]) + 1.6, midSap[1], baseMeta);
        animState.cameraShake = 0.32;
        return;
      }

      const isFlank = shotType === 'flank_3d';
      const isMortar = !isFlank && (shotType === 'mortar_3d' || shotType === 'repair_blindage');
      const angle = customAngle ?? (isMortar ? st.mortarAngle3D || 58 : st.unicornAngle3D || 15);
      const isBlocked = blockedByDeadZone ?? (!isMortar && angle < 28);

      const gCfg = isFlank ? activeGunConfigs[2] : isMortar ? activeGunConfigs[0] : activeGunConfigs[1];
      const startX = gCfg.x;
      const startZ = gCfg.z;
      const startY = sampleHeightAt(startX, startZ) + (isMortar ? 0.72 : 0.62);
      const endX = gCfg.aimX;
      const endZ = gCfg.aimZ;
      const endY = sampleHeightAt(endX, endZ) + (isMortar ? 0.55 : -0.15);

      if (isFlank) animState.recoilFlank = 1.0;
      else if (isMortar) animState.recoilMortar = 1.0;
      else animState.recoilUnicorn = 1.0;
      impAnimUniforms.uVolleyPulse.value = Math.max(impAnimUniforms.uVolleyPulse.value, 0.55);

      const shotDirX = Math.sign(endX - startX) || -1;
      spawnMuzzleSalvoFX(startX, startY, startZ, shotDirX);
      playSpatialBattleSound(
        isMortar ? 'mortar_3d' : 'cannon_3d',
        { x: startX, y: startY, z: startZ },
        { enabled: audioOn, environment: 'gorge' }
      );

      const pts = buildArcPoints(angle, startX, startY, startZ, endX, endY, endZ);
      const shellSpeed = isMortar ? 0.66 : 1.18;
      const arcApexVal = Math.min(8.2, Math.tan((Math.min(72, Math.max(8, angle)) * Math.PI) / 180) * 3.2);
      gorgeArcSys.spawnShellArc({
        from: pts[0],
        to: pts[pts.length - 1],
        apex: arcApexVal,
        colorHex: isMortar ? '#fb923c' : '#fbbf24',
        coreHex: '#fef9c3',
        duration: (isBlocked ? 0.74 : 1.0) / shellSpeed,
        halfWidth: 0.105
      });
      const shellMat = new THREE.MeshStandardMaterial({
        color: '#1c1917',
        emissive: isMortar ? '#fb923c' : '#ef4444',
        emissiveIntensity: 2.2,
        metalness: 0.8,
        roughness: 0.25
      });
      const shellMesh = new THREE.Mesh(sharedShellGeo, shellMat);
      shellMesh.position.copy(pts[0]);
      fxGroup.add(shellMesh);

      activeShells.push({
        mesh: shellMesh,
        mat: shellMat,
        pts,
        progress: 0,
        maxProgress: isBlocked ? 0.74 : 1.0,
        speed: shellSpeed,
        impactKind: isBlocked ? 'cliff_blocked' : 'blindage_hit',
        calloutMeta: {
          ...baseMeta,
          angleDeg: angle,
          blockedByDeadZone: isBlocked
        },
        trailTimer: 0
      });
    };

    sceneApiRef.current = {
      trigger3DShot
    };

    // Управление камерой (ЛКМ — орбита, ПКМ / Shift+ЛКМ — панорама, Колесо — зум)
    let dragging = false;
    let dragMode = 'orbit';
    let prevX = 0;
    let prevY = 0;
    const dom = renderer.domElement;

    const cancelCameraGlide = () => {
      if (!camGlideGoalRef.current) return;
      const cur = liveCamRef.current;
      panOffsetRef.current.x = cur.panX;
      panOffsetRef.current.z = cur.panZ;
      if (setCam3D) {
        setCam3D((prev) => ({
          ...prev,
          yaw: cur.yaw,
          pitch: cur.pitch,
          zoom: cur.zoom,
          cutawayRatio: cur.cutawayRatio
        }));
      }
      camGlideGoalRef.current = null;
    };

    const onDown = (e) => {
      cancelCameraGlide();
      unlockSpatialBattleAudio(Boolean(latestRef.current.soundEnabled && latestRef.current.spatialAudioOn));
      dragging = true;
      dragMode = e.button === 2 || e.shiftKey ? 'pan' : 'orbit';
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      if (dragMode === 'pan') {
        const yaw = latestRef.current.cam3D?.yaw || -0.54;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        panOffsetRef.current.x = Math.max(
          -12,
          Math.min(12, panOffsetRef.current.x - (dx * cosY + dy * sinY * 0.6) * 0.025)
        );
        panOffsetRef.current.z = Math.max(
          -10,
          Math.min(10, panOffsetRef.current.z - (-dx * sinY + dy * cosY * 0.6) * 0.025)
        );
      } else if (setCam3D) {
        setCam3D((prev) => ({
          ...prev,
          autoRotate: false,
          yaw: prev.yaw - dx * 0.0075,
          pitch: Math.max(0.08, Math.min(1.38, prev.pitch + dy * 0.0065))
        }));
      }
    };
    const onUp = () => {
      dragging = false;
    };
    const onContext = (e) => e.preventDefault();
    const onWheel = (e) => {
      e.preventDefault();
      cancelCameraGlide();
      if (!setCam3D) return;
      setCam3D((prev) => ({
        ...prev,
        zoom: Math.max(0.68, Math.min(2.15, prev.zoom - e.deltaY * 0.0011))
      }));
    };

    dom.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    dom.addEventListener('contextmenu', onContext);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const touchControls = attachUnified3DTouchControls(dom, {
      onInteractionStart: () => {
        cancelCameraGlide();
        unlockSpatialBattleAudio(Boolean(latestRef.current.soundEnabled && latestRef.current.spatialAudioOn));
      },
      onOrbit: (dx, dy) => {
        if (!setCam3D) return;
        setCam3D((prev) => ({
          ...prev,
          autoRotate: false,
          yaw: prev.yaw - dx * 0.008,
          pitch: Math.max(0.08, Math.min(1.38, prev.pitch + dy * 0.0068))
        }));
      },
      onPan: (dx, dy) => {
        const yaw = latestRef.current.cam3D?.yaw || -0.54;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        panOffsetRef.current.x = Math.max(
          -12,
          Math.min(12, panOffsetRef.current.x - (dx * cosY + dy * sinY * 0.6) * 0.028)
        );
        panOffsetRef.current.z = Math.max(
          -10,
          Math.min(10, panOffsetRef.current.z - (-dx * sinY + dy * cosY * 0.6) * 0.028)
        );
      },
      onPinchZoom: (pinchDelta) => {
        if (!setCam3D) return;
        setCam3D((prev) => ({
          ...prev,
          zoom: Math.max(0.68, Math.min(2.15, prev.zoom + pinchDelta * 0.0045))
        }));
      }
    });

    const resizeObs = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (gtaoPass) {
        gtaoPass.setSize(Math.max(256, Math.round(w * 0.75)), Math.max(256, Math.round(h * 0.75)));
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.max(256, Math.round(w / 2)), Math.max(256, Math.round(h / 2)));
      }
      if (postFx) {
        postFx.setSize(w, h);
      }
    });
    resizeObs.observe(container);

    let disposed = false;
    let raf = 0;
    let lastTimeOfDayApplied = '';
    let lastMortarAngleBuilt = NaN;
    let lastUnicornAngleBuilt = NaN;
    let cachedMortarPts = [];
    let simTime = 0;
    let calloutSyncTimer = 0;
    let topoSyncTimer = 0;
    let lastTopoSig = '';
    let hadVisibleCallouts = false;
    const calloutProjVec = new THREE.Vector3();
    const topoProjVec = new THREE.Vector3();
    const clock = new THREE.Clock();

    const applyLightingMood = (tod) => {
      if (tod === 'sunset') {
        sun.color.set('#fb923c');
        sun.intensity = 2.45;
        sun.position.set(-22, 13, 14);
        hemi.color.set('#fed7aa');
        hemi.groundColor.set('#2e1a12');
        hemi.intensity = 0.78;
        scene.environmentIntensity = 0.48;
        scene.fog.color.set('#9e5a44');
        scene.fog.density = 0.0085;
        gorgeRidgeMat.color.set('#dba485');
        skyUniforms.uTintColor.value.set('#ffb37a');
        skyUniforms.uHorizonColor.value.set('#c46d4c');
        skyUniforms.uNightFactor.value = 0.14;
        saklyaWindowMat.emissiveIntensity = 2.4;
        aulWarmGlow.intensity = 2.1;
        redoubtBrazierLight.intensity = 2.2;
      } else if (tod === 'night') {
        sun.color.set('#93c5fd');
        sun.intensity = 0.76;
        sun.position.set(14, 28, -12);
        hemi.color.set('#27477a');
        hemi.groundColor.set('#090d16');
        hemi.intensity = 0.48;
        scene.environmentIntensity = 0.24;
        scene.fog.color.set('#0e1726');
        scene.fog.density = 0.0095;
        gorgeRidgeMat.color.set('#4c6078');
        skyUniforms.uTintColor.value.set('#223656');
        skyUniforms.uHorizonColor.value.set('#131e30');
        skyUniforms.uNightFactor.value = 0.88;
        saklyaWindowMat.emissiveIntensity = 3.2;
        aulWarmGlow.intensity = 3.1;
        redoubtBrazierLight.intensity = 3.2;
      } else {
        sun.color.set('#fff2d2');
        sun.intensity = 2.35;
        sun.position.set(19, 32, 15);
        hemi.color.set('#dceeff');
        hemi.groundColor.set('#3a2818');
        hemi.intensity = 0.92;
        scene.environmentIntensity = 0.62;
        scene.fog.color.set('#86a7c0');
        scene.fog.density = 0.0078;
        gorgeRidgeMat.color.set('#e2ecf5');
        skyUniforms.uTintColor.value.set('#ffffff');
        skyUniforms.uHorizonColor.value.set('#9cb8ce');
        skyUniforms.uNightFactor.value = 0.0;
        saklyaWindowMat.emissiveIntensity = 0.95;
        aulWarmGlow.intensity = 0.75;
        redoubtBrazierLight.intensity = 0.9;
      }
      riverMat.uniforms.uSunDir.value.copy(sun.position).normalize();
      riverMat.uniforms.uSunColor.value.copy(sun.color);
    };

    const visGuard = createViewportVisibilityGuard(dom);
    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      if (!visGuard.isActive()) {
        clock.getDelta();
        return;
      }
      const rawDt = Math.min(0.05, clock.getDelta());
      const st = latestRef.current;
      const isPaused = Boolean(st.tacticalPaused);
      const dt = isPaused ? 0 : rawDt;
      simTime += dt;
      const tSec = simTime;

      if (st.battleTimeOfDay !== lastTimeOfDayApplied) {
        lastTimeOfDayApplied = st.battleTimeOfDay;
        applyLightingMood(lastTimeOfDayApplied);
      }

      const curWeather = st.battleWeather || 'clear';
      const baseFog =
        st.battleTimeOfDay === 'sunset' ? 0.0085 : st.battleTimeOfDay === 'night' ? 0.0095 : 0.0078;
      const baseSunInt =
        st.battleTimeOfDay === 'sunset' ? 2.45 : st.battleTimeOfDay === 'night' ? 0.76 : 2.35;
      scene.fog.density = baseFog + (curWeather !== 'clear' ? 0.0018 : 0.0);
      sun.intensity = baseSunInt * (curWeather !== 'clear' ? 0.76 : 1.0);
      mistPlaneMat.opacity = curWeather !== 'clear' ? 0.28 : 0.19;

      riverMat.uniforms.uTime.value = tSec;
      const gorgeWindBoost = curWeather !== 'clear' ? 1.65 : 1.0;
      const gorgeLightScale =
        st.battleTimeOfDay === 'night' ? 0.38 : st.battleTimeOfDay === 'sunset' ? 0.82 : 1.0;
      const gorgeFoamTint =
        st.battleTimeOfDay === 'night' ? '#8fb2d4' : st.battleTimeOfDay === 'sunset' ? '#fce2c4' : '#eef7fc';
      if (gorgeRapids) {
        gorgeRapids.update(tSec, { lightScale: gorgeLightScale, foamTint: gorgeFoamTint });
      }
      gorgeHearthSmoke.update(tSec, {
        timeOfDay: st.battleTimeOfDay,
        windBoost: gorgeWindBoost,
        opacityScale: (st.cam3D?.cutawayRatio ?? 0.98) < 0.92 ? 0.55 : 1.0
      });
      const gorgeForestSeason = st.battleWeather === 'snow' ? 'winter' : 'summer';
      gorgeHeroForest.setSeasonPhase(gorgeForestSeason);
      outerHeroForest.setSeasonPhase(gorgeForestSeason);
      gorgeUndergrowthPack.setSeasonPhase(gorgeForestSeason);
      gorgeRocksPack.setSeasonPhase(gorgeForestSeason);
      gorgeHeroForest.update(tSec, { windStrength: 0.028 * gorgeWindBoost, sunDir: sun.position });
      outerHeroForest.update(tSec, { windStrength: 0.020 * gorgeWindBoost, sunDir: sun.position });
      gorgeUndergrowthPack.update(tSec, { windStrength: 0.026 * gorgeWindBoost, sunDir: sun.position });
      updateGrassMeadow(gorgeMeadow, tSec, gorgeWindBoost);

      impAnimUniforms.uTroopTime.value = tSec;
      muridAnimUniforms.uTroopTime.value = tSec;
      impAnimUniforms.uVolleyPulse.value = Math.max(0, impAnimUniforms.uVolleyPulse.value - dt * 2.4);
      muridAnimUniforms.uVolleyPulse.value = Math.max(0, muridAnimUniforms.uVolleyPulse.value - dt * 2.4);
      muridAnimUniforms.uChargePulse.value = Math.max(0, muridAnimUniforms.uChargePulse.value - dt * 1.4);

      const audioActive = Boolean(st.soundEnabled && st.spatialAudioOn && !isPaused);

      // 1. Новые боевые приказы и живая перестрелка штуцеров и артиллерии (на Паузе бой замирает, но приказы принимаются!)
      const incomingEvt = st.stats3D?.lastShotEvent;
      if (incomingEvt && incomingEvt.seq !== animState.lastProcessedSeq) {
        animState.lastProcessedSeq = incomingEvt.seq;
        animState.nextAmbientShotAt = tSec + 6.5;
        trigger3DShot(incomingEvt.type, incomingEvt.angleDeg, incomingEvt.blockedByDeadZone, incomingEvt);
      } else if (!isPaused && tSec >= animState.nextAmbientShotAt) {
        animState.nextAmbientShotAt = tSec + 5.6;
        const cyc = Math.floor(tSec) % 3;
        trigger3DShot(cyc === 0 ? 'mortar_3d' : cyc === 1 ? 'unicorn_3d' : 'flank_3d');
      }

      if (!isPaused && tSec >= animState.nextSkirmishAt && rifleFiringPoints.length > 0 && trenchFiringPoints.length > 0) {
        animState.nextSkirmishAt = tSec + 0.78 + Math.random() * 0.65;
        const fromAul = Math.random() > 0.42;
        const rp = rifleFiringPoints[Math.floor(Math.random() * rifleFiringPoints.length)];
        const tp = trenchFiringPoints[Math.floor(Math.random() * trenchFiringPoints.length)];
        if (fromAul) {
          spawnRifleTracer(rp, tp, '#fde047');
          muridAnimUniforms.uVolleyPulse.value = Math.max(muridAnimUniforms.uVolleyPulse.value, 0.42);
          playSpatialBattleSound('rifle_murid_3d', rp, { enabled: audioActive, environment: 'gorge' });
          if (Math.random() < 0.32) {
            playSpatialBattleSound('ricochet_3d', tp, { enabled: audioActive, environment: 'gorge' });
          }
        } else {
          spawnRifleTracer(tp, rp, '#fca5a5');
          impAnimUniforms.uVolleyPulse.value = Math.max(impAnimUniforms.uVolleyPulse.value, 0.38);
          playSpatialBattleSound('rifle_imperial_3d', tp, { enabled: audioActive, environment: 'gorge' });
        }
      }

      eaglesGroup.visible = !(isGeoCanyonReal && st.activePreset === 'eagle');
      eaglesGroup.children.forEach((eg, idx) => {
        updatePhotorealGoldenEagle(eg, tSec, idx === 0 ? riverMat.uniforms.uSunDir.value : null);
      });
      updatePhotorealSignalBeacons(gorgeBeaconGroup, tSec, st.battleTimeOfDay);

      if (tSec >= animState.nextEagleCryAt && eaglesGroup.children.length > 0) {
        animState.nextEagleCryAt = tSec + 14.0 + Math.random() * 8.0;
        const leadEagle = eaglesGroup.children[0];
        playSpatialBattleSound('eagle_cry_3d', leadEagle.position, {
          enabled: audioActive,
          environment: 'gorge'
        });
      }

      // 2. Камера + плавный экспоненциальный перелёт ракурсов + сейсмическая микро-дрожь (или сопровождение беркута)
      const cProp = st.cam3D || { yaw: -0.54, pitch: 0.44, zoom: 1.16, cutawayRatio: 0.98, autoRotate: false };
      if (camGlideGoalRef.current) {
        const res = stepDioramaCameraGlide(liveCamRef.current, camGlideGoalRef.current, rawDt, 5.4);
        liveCamRef.current = res.next;
        panOffsetRef.current.x = res.next.panX;
        panOffsetRef.current.z = res.next.panZ;
        if (res.arrived) {
          camGlideGoalRef.current = null;
          if (setCam3D) {
            setCam3D((prev) => ({
              ...prev,
              yaw: res.next.yaw,
              pitch: res.next.pitch,
              zoom: res.next.zoom,
              cutawayRatio: res.next.cutawayRatio,
              autoRotate: false
            }));
          }
        }
      } else {
        liveCamRef.current.yaw = cProp.yaw;
        liveCamRef.current.pitch = cProp.pitch;
        liveCamRef.current.zoom = cProp.zoom;
        liveCamRef.current.panX = panOffsetRef.current.x;
        liveCamRef.current.panZ = panOffsetRef.current.z;
        liveCamRef.current.cutawayRatio = cProp.cutawayRatio ?? 0.98;
      }
      const c = {
        ...cProp,
        yaw: liveCamRef.current.yaw,
        pitch: liveCamRef.current.pitch,
        zoom: liveCamRef.current.zoom,
        cutawayRatio: liveCamRef.current.cutawayRatio
      };
      const liveYaw = c.autoRotate ? c.yaw + tSec * 0.22 : c.yaw;
      const dist = 28.5 / Math.max(0.65, c.zoom || 1.0);
      const horiz = Math.cos(c.pitch) * dist;
      let shakeX = 0;
      let shakeY = 0;
      if (animState.cameraShake > 0.004) {
        shakeX = Math.sin(tSec * 48) * animState.cameraShake;
        shakeY = Math.cos(tSec * 56) * animState.cameraShake * 0.7;
        animState.cameraShake = Math.max(0, animState.cameraShake - dt * 1.1);
      }
      const cutRatio = c.cutawayRatio ?? 0.98;
      const isCutawayActive = cutRatio < 0.92;
      const isEagleFocus =
        !isGeoCanyonReal && !isCutawayActive && st.activePreset === 'eagle' && eaglesGroup.children.length > 0;
      const isBridgeFocus =
        !isGeoCanyonReal &&
        !isCutawayActive &&
        !isEagleFocus &&
        (st.activePreset === 'bridge' || (Math.abs(panOffsetRef.current.x) < 1.8 && c.zoom > 1.38));
      let lookX = panOffsetRef.current.x + shakeX * 0.4;
      let lookZ = panOffsetRef.current.z;
      let lookY =
        (isAkhulgoReal
          ? st.activePreset === 'bridge'
            ? (akhLayout?.surkhaevPos?.y ?? 7.8) + 0.45
            : st.activePreset === 'aul'
              ? citadelY * 0.88
              : st.activePreset === 'eagle'
                ? 3.2
                : citadelY * 0.62
          : isSaltyReal
            ? st.activePreset === 'bridge'
              ? waterY + 1.35
              : st.activePreset === 'aul'
                ? citadelY * 0.88
                : st.activePreset === 'eagle'
                  ? 2.8
                  : citadelY * 0.62
            : isBridgeFocus
              ? 1.65
              : citadelY * 0.56) +
        shakeY * 0.4;
      if (isEagleFocus) {
        const leadPos = eaglesGroup.children[0].position;
        const eagleDist = 3.85 / Math.max(0.65, c.zoom || 1.0);
        const egHoriz = Math.cos(c.pitch) * eagleDist;
        lookX = leadPos.x;
        lookY = leadPos.y - 0.08;
        lookZ = leadPos.z;
        camera.position.set(
          lookX + Math.sin(liveYaw) * egHoriz + shakeX * 0.25,
          Math.max(leadPos.y - 0.85, leadPos.y + Math.sin(c.pitch) * eagleDist) + shakeY * 0.25,
          lookZ + Math.cos(liveYaw) * egHoriz
        );
      } else {
        camera.position.set(
          lookX + Math.sin(liveYaw) * horiz + shakeX,
          (isGeoCanyonReal ? lookY : isBridgeFocus ? 1.55 : 3.8) + Math.sin(c.pitch) * dist + shakeY,
          lookZ + Math.cos(liveYaw) * horiz
        );
      }
      camera.lookAt(lookX, lookY, lookZ);
      gorgeSkyDome.position.copy(camera.position);

      // 3. Геодезический срез скалы + строго подземная привязка каземата и сапы (без выступов над рельефом!)
      // В обычной Панораме боя (cutRatio >= 0.92) ущелье бесшовно продолжается горной долиной; постамент показан только в режиме «Срез сапы»
      outerValleyMesh.visible = !isCutawayActive;
      outerTreesGroup.visible = !isCutawayActive;
      mistGroup.visible = !isCutawayActive;
      precipSys.group.visible = !isCutawayActive && curWeather !== 'clear';
      precipSys.setMode(curWeather);
      if (precipSys.group.visible) precipSys.update(tSec, lookX, lookZ);
      gorgeAtmDrift.update(tSec, {
        seasonPhase: curWeather === 'snow' ? 'winter' : curWeather === 'rain' ? 'autumn' : 'summer',
        weatherMode: curWeather,
        timeOfDay: st.battleTimeOfDay || 'day',
        centerX: lookX,
        centerZ: lookZ,
        visible: !isCutawayActive
      });
      dioramaSurroundMesh.visible = isCutawayActive;
      plinthMesh.visible = isCutawayActive;
      brassTrimMesh.visible = isCutawayActive;
      leftWallMesh.visible = isCutawayActive;
      rightWallMesh.visible = isCutawayActive;
      backWallMesh.visible = isCutawayActive;
      const clipConst = !isCutawayActive ? 24.0 : (cutRatio - 0.5) * 26.0;
      clipPlane.constant = clipConst;
      updateCutawayStrataWall(clipConst);

      if (cutRatio < 0.96 && clipConst >= -15.5 && clipConst <= 15.5) {
        undergroundGroup.visible = true;
        undergroundGroup.position.z = clipConst + 0.06;

        const surfAulAtCut = sampleHeightAt(-5.4, clipConst);
        const blindY = Math.max(0.68, Math.min(surfAulAtCut - 1.05, citadelY - 1.55));
        const shudderOff =
          animState.blindageShudder > 0.005
            ? -Math.abs(Math.sin(tSec * 36)) * animState.blindageShudder * 0.14
            : 0;
        blindageAssembly.position.set(-5.4, blindY + shudderOff, 0);
        blindageLight.position.set(-5.4, blindY + 0.35, 1.2);
        blindageAssembly.visible = surfAulAtCut > 1.65;

        const mineDist = st.siegeState?.russianMineDistance ?? 9.5;
        const sapCenterX = -1.1 + Math.min(6.4, mineDist * 0.38);
        const surfSapAtCut = Math.min(
          sampleHeightAt(sapCenterX - 2.2, clipConst),
          sampleHeightAt(sapCenterX, clipConst),
          sampleHeightAt(sapCenterX + 2.2, clipConst)
        );
        const sapY = Math.max(0.45, surfSapAtCut - 0.62);
        sapTunnelGroup.position.set(sapCenterX, sapY, 0);
        sapTunnelGroup.visible = surfSapAtCut > 1.08;
      } else {
        undergroundGroup.visible = false;
      }

      if (animState.blindageShudder > 0.005) {
        animState.blindageShudder = Math.max(0, animState.blindageShudder - dt * 1.9);
      }

      deadZoneCone.visible = Boolean(c.showDeadZoneCone);
      wireframeMesh.visible = Boolean(c.showWireframeContours);

      // 4. Слои дубовых накатов, подсветка сектора резерва муртазеков и рябь медного таза
      const layersCount = st.siegeState?.blindageLayers ?? 3;
      blindageAssembly.children.forEach((ch) => {
        if (ch.name.startsWith('logLayer_')) {
          ch.visible = Number(ch.name.split('_')[1]) < layersCount;
        }
      });
      surfaceBlindageGroup.children.forEach((ch) => {
        if (ch.name.startsWith('surfBlindage_')) {
          ch.visible = Number(ch.name.split('_')[1]) < layersCount;
        }
      });

      const secId = st.deployedSector || 'blindage';
      const secPos =
        isAkhulgoReal && akhLayout
          ? secId === 'citadel'
            ? [akhLayout.newPos.x, akhLayout.newPos.z]
            : secId === 'water_descent'
              ? [AKHULGO_REAL_GEODATA.landmarks.water_gallery.wx, AKHULGO_REAL_GEODATA.landmarks.water_gallery.wz]
              : secId === 'counter_mine'
                ? [akhLayout.surkhaevPos.x, akhLayout.surkhaevPos.z]
                : [akhLayout.oldPos.x, akhLayout.oldPos.z]
          : isSaltyReal && akhLayout
            ? secId === 'citadel'
              ? [akhLayout.oldPos.x, akhLayout.oldPos.z]
              : secId === 'water_descent'
                ? [akhLayout.bridgePos.x, akhLayout.bridgePos.z]
                : secId === 'counter_mine'
                  ? [akhLayout.newPos.x + 0.9, akhLayout.newPos.z + 0.3]
                  : [akhLayout.newPos.x, akhLayout.newPos.z]
            : secId === 'citadel'
              ? [-5.5, -0.35]
              : secId === 'water_descent'
                ? [-1.4, -2.0]
                : secId === 'counter_mine'
                  ? [-2.8, 0.2]
                  : [-4.65, -0.35];
      sectorHighlightRing.position.set(secPos[0], sampleHeightAt(secPos[0], secPos[1]) + 0.16, secPos[1]);
      sectorHighlightRing.scale.setScalar(0.92 + Math.sin(tSec * 3.5) * 0.08);
      sectorRingMat.color.set(
        st.deploymentStance === 'canopy_stealth'
          ? '#10b981'
          : st.deploymentStance === 'flank_baggage'
          ? '#f97316'
          : st.deploymentStance === 'blindage_bastion'
          ? '#38bdf8'
          : '#fbbf24'
      );

      const mineDist = st.siegeState?.russianMineDistance ?? 9.5;
      const dangerSpeed = mineDist < 5 ? 4.2 : 2.1;
      const ripplePhase = (tSec * dangerSpeed) % 1;
      basinRipple.scale.setScalar(0.45 + ripplePhase * 1.9);
      basinRippleMat.opacity = (1 - ripplePhase) * (mineDist < 5 ? 0.95 : 0.68);

      // 5. Развевающиеся шёлковые знамёна Имамата и РИ (GPU-ветер), дрейф тумана и откат бронзовых орудий
      updateOrnateBanners(ornateBanners, tSec, gorgeWindBoost);

      mistGroup.children.forEach((mp) => {
        mp.position.x = mp.userData.baseX + Math.sin(tSec * 0.28 + mp.userData.phase) * 0.85;
        mp.position.z = mp.userData.baseZ + Math.cos(tSec * 0.22 + mp.userData.phase) * 0.95;
      });

      if (cannonRefs.mortar) {
        const rec = animState.recoilMortar;
        cannonRefs.mortar.position.x = cannonRefs.mortar.userData.baseX + rec * 0.44 * (cannonRefs.mortar.userData.recoilDirX ?? 1);
        cannonRefs.mortar.position.z = (cannonRefs.mortar.userData.baseZ ?? cannonRefs.mortar.position.z) + rec * 0.44 * (cannonRefs.mortar.userData.recoilDirZ ?? 0);
        cannonRefs.mortar.rotation.z = -rec * 0.14;
        updateGlbArticulation(cannonRefs.mortar, {
          elapsed: tSec,
          dt,
          recoil: rec,
          elevRad: (((st.mortarAngle3D || 58) - 18) * Math.PI) / 180 * 0.45
        });
        animState.recoilMortar = Math.max(0, rec - dt * 2.4);
      }
      if (cannonRefs.unicorn) {
        const rec = animState.recoilUnicorn;
        cannonRefs.unicorn.position.x = cannonRefs.unicorn.userData.baseX + rec * 0.40 * (cannonRefs.unicorn.userData.recoilDirX ?? 1);
        cannonRefs.unicorn.position.z = (cannonRefs.unicorn.userData.baseZ ?? cannonRefs.unicorn.position.z) + rec * 0.40 * (cannonRefs.unicorn.userData.recoilDirZ ?? 0);
        cannonRefs.unicorn.rotation.z = -rec * 0.11;
        updateGlbArticulation(cannonRefs.unicorn, {
          elapsed: tSec,
          dt,
          recoil: rec,
          elevRad: (((st.unicornAngle3D || 15) - 12) * Math.PI) / 180 * 0.5
        });
        animState.recoilUnicorn = Math.max(0, rec - dt * 2.6);
      }
      if (cannonRefs.flank) {
        const rec = animState.recoilFlank;
        cannonRefs.flank.position.x = cannonRefs.flank.userData.baseX + rec * 0.38 * (cannonRefs.flank.userData.recoilDirX ?? 1);
        cannonRefs.flank.position.z = (cannonRefs.flank.userData.baseZ ?? cannonRefs.flank.position.z) + rec * 0.38 * (cannonRefs.flank.userData.recoilDirZ ?? 0);
        cannonRefs.flank.rotation.z = -rec * 0.1;
        updateGlbArticulation(cannonRefs.flank, {
          elapsed: tSec,
          dt,
          recoil: rec,
          elevRad: 0.12
        });
        animState.recoilFlank = Math.max(0, rec - dt * 2.5);
      }

      // Живое движение расчётов батарей, сапёров в апрошах и дозорных мюридов у спуска к Койсу
      gunnerCrewMeta.forEach((gm) => {
        const gunRec =
          gm.gunKey === 'mortar'
            ? animState.recoilMortar
            : gm.gunKey === 'unicorn'
            ? animState.recoilUnicorn
            : animState.recoilFlank;
        const reloadLean = gunRec < 0.15 ? Math.sin(tSec * 2.6 + gm.idx) * 0.1 : -gunRec * 0.28;
        const gx = gm.baseX - reloadLean * (gm.backX ?? 1);
        const gz = gm.baseZ - reloadLean * (gm.backZ ?? 0);
        const gy = sampleHeightAt(gx, gz);
        dummy.position.set(gx, gy - 0.02, gz);
        dummy.rotation.set(0, (gm.yawToAim ?? -Math.PI / 2) + (gm.sideIdx === 0 ? 0.28 : -0.28), 0);
        dummy.scale.setScalar(0.92);
        dummy.updateMatrix();
        rusBodies.setMatrixAt(gm.idx, dummy.matrix);
        rusHeads.setMatrixAt(gm.idx, dummy.matrix);
        rusBayonets.setMatrixAt(gm.idx, dummy.matrix);
      });

      sapperPatrolIndices.forEach((instIdx, sSlot) => {
        const pingPong = 1 - Math.abs((((tSec * 0.18 + sSlot * 0.25) % 2) - 1));
        const segFloat = pingPong * (sapZigZag.length - 1);
        const s0 = Math.floor(segFloat);
        const s1 = Math.min(sapZigZag.length - 1, s0 + 1);
        const f = segFloat - s0;
        const px = sapZigZag[s0][0] + (sapZigZag[s1][0] - sapZigZag[s0][0]) * f;
        const pz = sapZigZag[s0][1] + (sapZigZag[s1][1] - sapZigZag[s0][1]) * f;
        const py = sampleHeightAt(px, pz);
        const dirSign = ((tSec * 0.18 + sSlot * 0.25) % 2) < 1 ? 1 : -1;
        const faceYaw =
          Math.atan2(
            (sapZigZag[s1][0] - sapZigZag[s0][0]) * dirSign,
            (sapZigZag[s1][1] - sapZigZag[s0][1]) * dirSign
          );
        dummy.position.set(px, py - 0.01 + Math.abs(Math.sin(tSec * 7.6 + sSlot)) * 0.02, pz);
        dummy.rotation.set(0, faceYaw, 0);
        dummy.scale.setScalar(0.92);
        dummy.updateMatrix();
        rusBodies.setMatrixAt(instIdx, dummy.matrix);
        rusHeads.setMatrixAt(instIdx, dummy.matrix);
        rusBayonets.setMatrixAt(instIdx, dummy.matrix);
      });
      rusBodies.instanceMatrix.needsUpdate = true;
      rusHeads.instanceMatrix.needsUpdate = true;
      rusBayonets.instanceMatrix.needsUpdate = true;

      muridPatrolIndices.forEach((instIdx, mSlot) => {
        const rawT = (tSec * 0.22 + mSlot * 0.27) % 2;
        const u = rawT < 1 ? rawT : 2 - rawT;
        const pAx =
          isAkhulgoReal && akhLayout
            ? akhLayout.newPos.x + 1.05
            : isSaltyReal && akhLayout
              ? akhLayout.newPos.x + 0.18
              : -2.55;
        const pAz =
          isAkhulgoReal && akhLayout
            ? akhLayout.newPos.z - 0.35
            : isSaltyReal && akhLayout
              ? akhLayout.newPos.z - 0.95
              : -1.55;
        const pDx = isAkhulgoReal ? 1.38 : isSaltyReal ? 0.35 : 2.15;
        const pDz = isAkhulgoReal ? -0.58 : isSaltyReal ? 1.65 : -0.92;
        const mx = pAx + u * pDx;
        const mz = pAz + u * pDz;
        const my = sampleHeightAt(mx, mz);
        const dirSign = rawT < 1 ? 1 : -1;
        dummy.position.set(mx, my - 0.01 + Math.abs(Math.sin(tSec * 7.8 + mSlot)) * 0.022, mz);
        dummy.rotation.set(0, Math.atan2(pDx * dirSign, pDz * dirSign), 0);
        dummy.scale.setScalar(0.94);
        dummy.updateMatrix();
        muridBodies.setMatrixAt(instIdx, dummy.matrix);
        muridHeads.setMatrixAt(instIdx, dummy.matrix);
        muridRifles.setMatrixAt(instIdx, dummy.matrix);
      });
      muridBodies.instanceMatrix.needsUpdate = true;
      muridHeads.instanceMatrix.needsUpdate = true;
      muridRifles.instanceMatrix.needsUpdate = true;

      heroRefs.forEach((hr, idx) => {
        hr.position.y = hr.userData.baseY;
        updateGlbArticulation(hr, {
          elapsed: tSec,
          dt,
          phase: idx * 1.9,
          moving: false,
          selected: true,
          chargePulse: muridAnimUniforms.uChargePulse.value
        });
      });

      marchSupportRefs.forEach((mr, idx) => {
        updateGlbArticulation(mr, {
          elapsed: tSec,
          dt,
          phase: idx * 1.3,
          moving: idx === 0,
          volleyPulse: Math.max(muridAnimUniforms.uVolleyPulse.value, impAnimUniforms.uVolleyPulse.value),
          chargePulse: muridAnimUniforms.uChargePulse.value
        });
      });

      const studioSeason = curWeather === 'snow' ? 'winter' : curWeather === 'rain' ? 'autumn' : 'summer';
      if (akhulgoLandmarksBuilt?.studioMosqueState) {
        updateStudioFortressState(akhulgoLandmarksBuilt.studioMosqueState, {
          timeOfDay: 'day',
          seasonPhase: studioSeason
        });
      }
      if (saltyLandmarksBuilt?.studioMosqueState) {
        updateStudioFortressState(saltyLandmarksBuilt.studioMosqueState, {
          timeOfDay: 'day',
          seasonPhase: studioSeason
        });
      }

      const clampedRiverZ = Math.max(-14, Math.min(14, lookZ));
      updateSpatialBattleScape({
        enabled: audioActive,
        mode: isForestDefile ? 'forest' : 'gorge',
        camera,
        riverPoint: isForestDefile
          ? { x: 0.0, y: 1.2, z: clampedRiverZ }
          : { x: 0.45 + Math.sin(clampedRiverZ * 0.22) * 1.05, y: 1.18, z: clampedRiverZ },
        weatherMode: isCutawayActive ? 'clear' : curWeather,
        seasonPhase: curWeather === 'snow' ? 'winter' : curWeather === 'rain' ? 'autumn' : 'summer'
      });

      // 6. Затухание вспышек, полёт трассеров штуцеров, бомб и клубов дыма
      muzzleFlashLight.intensity *= 0.82;
      impactBlastLight.intensity *= 0.86;
      if (animState.shockwaveAge >= 0) {
        animState.shockwaveAge += dt;
        const prog = animState.shockwaveAge / 0.85;
        if (prog >= 1) {
          camoufletShockRing.visible = false;
          animState.shockwaveAge = -1;
        } else {
          camoufletShockRing.scale.setScalar(0.4 + prog * 4.8);
          camoufletShockMat.opacity = (1 - prog) * 0.9;
        }
      }

      for (let s = activeShells.length - 1; s >= 0; s--) {
        const sh = activeShells[s];
        sh.progress += dt * sh.speed;
        sh.trailTimer += dt;
        const clampedU = Math.min(sh.maxProgress, sh.progress);
        const fIdx = clampedU * (sh.pts.length - 1);
        const i0 = Math.floor(fIdx);
        const i1 = Math.min(sh.pts.length - 1, i0 + 1);
        const frac = fIdx - i0;
        sh.mesh.position.lerpVectors(sh.pts[i0], sh.pts[i1], frac);

        if (sh.trailTimer > 0.042) {
          sh.trailTimer = 0;
          smokeSys.spawnSmoke({
            x: sh.mesh.position.x,
            y: sh.mesh.position.y,
            z: sh.mesh.position.z,
            vx: (Math.random() - 0.5) * 0.3,
            vy: 0.35 + Math.random() * 0.3,
            vz: (Math.random() - 0.5) * 0.3,
            scale: 0.44,
            grow: 1.0,
            gravity: -0.05,
            life: 1.25,
            flash: true,
            flashHex: '#f59e0b',
            colorHex: '#e2e8f0',
            maxOpacity: 0.44
          });
        }

        if (sh.progress >= sh.maxProgress) {
          const hitPos = sh.mesh.position.clone();
          spawnImpactExplosionFX(hitPos.x, hitPos.y, hitPos.z, sh.impactKind);
          if (sh.calloutMeta) {
            spawnBattleCallout(hitPos.x, hitPos.y + 1.05, hitPos.z, sh.calloutMeta);
          }
          if (sh.impactKind === 'blindage_hit') {
            animState.blindageShudder = 1.0;
            animState.cameraShake = Math.max(animState.cameraShake, 0.24);
          } else {
            animState.cameraShake = Math.max(animState.cameraShake, 0.16);
          }
          fxGroup.remove(sh.mesh);
          sh.mat.dispose();
          activeShells.splice(s, 1);
        }
      }

      smokeSys.update(dt, camera, -0.22, 0.08);
      combatVfx.update(dt);
      gorgeArcSys.update(dt, tSec);

      // 7. Прицельные дуги мортиры и единорога (перестраиваются ТОЛЬКО при изменении угла наводки — 0 лишних GPU-буферов!)
      const curMortarAng = st.mortarAngle3D || 58;
      if (curMortarAng !== lastMortarAngleBuilt) {
        lastMortarAngleBuilt = curMortarAng;
        const gm = activeGunConfigs[0];
        cachedMortarPts = buildArcPoints(
          curMortarAng,
          gm.x,
          sampleHeightAt(gm.x, gm.z) + 0.72,
          gm.z,
          gm.aimX,
          sampleHeightAt(gm.aimX, gm.aimZ) + 0.55,
          gm.aimZ
        );
        mortarCurveMesh.geometry.dispose();
        mortarCurveMesh.geometry = new THREE.BufferGeometry().setFromPoints(cachedMortarPts);
      }

      const curUnicornAng = st.unicornAngle3D || 15;
      if (curUnicornAng !== lastUnicornAngleBuilt) {
        lastUnicornAngleBuilt = curUnicornAng;
        const gu = activeGunConfigs[1] || activeGunConfigs[0];
        const unicornPts = buildArcPoints(
          curUnicornAng,
          gu.x,
          sampleHeightAt(gu.x, gu.z) + 0.62,
          gu.z,
          gu.aimX,
          sampleHeightAt(gu.aimX, gu.aimZ) - 0.15,
          gu.aimZ
        );
        unicornCurveMesh.geometry.dispose();
        unicornCurveMesh.geometry = new THREE.BufferGeometry().setFromPoints(unicornPts);
      }

      const flyIdx = Math.floor(((tSec * 0.62) % 1) * Math.max(1, cachedMortarPts.length - 1));
      if (cachedMortarPts[flyIdx]) {
        aimMarkerGlow.position.copy(cachedMortarPts[flyIdx]);
      }

      if (postFx) {
        postFx.update({
          elapsed: tSec,
          camera,
          sunDir: riverMat.uniforms.uSunDir.value,
          sunColor: sun.color,
          weatherMode: isCutawayActive ? 'clear' : curWeather
        });
      }

      if (calloutsRef.current.length > 0) {
        calloutsRef.current = stepFloatingCallouts(calloutsRef.current, dt, 4);
      }
      calloutSyncTimer += rawDt;
      if (calloutSyncTimer >= 0.055 && (calloutsRef.current.length > 0 || hadVisibleCallouts)) {
        calloutSyncTimer = 0;
        const cw = dom.clientWidth || width;
        const ch = dom.clientHeight || height;
        const nextProjected = [];
        for (let ci = 0; ci < calloutsRef.current.length; ci++) {
          const co = calloutsRef.current[ci];
          calloutProjVec.set(co.worldX, co.worldY + (co.riseY || 0), co.worldZ).project(camera);
          if (calloutProjVec.z < 1.0 && Math.abs(calloutProjVec.x) < 0.98 && Math.abs(calloutProjVec.y) < 0.94) {
            nextProjected.push({
              id: co.id,
              icon: co.icon,
              titleRu: co.titleRu,
              titleEn: co.titleEn,
              detailRu: co.detailRu,
              detailEn: co.detailEn,
              tone: co.tone,
              opacity: co.opacity,
              x: Math.max(96, Math.min(cw - 96, (calloutProjVec.x * 0.5 + 0.5) * cw)),
              y: Math.max(88, Math.min(ch - 56, (-calloutProjVec.y * 0.5 + 0.5) * ch))
            });
          }
        }
        const resolvedCallouts = resolveViewportOverlayCollisions(
          nextProjected.map((item) => ({
            ...item,
            text: `${item.titleRu} ${item.detailRu}`,
            height: 46
          })),
          { width: cw, height: ch, minX: 96, maxX: cw - 96, minY: 54, maxY: ch - 68, gapX: 14, gapY: 8 }
        );
        hadVisibleCallouts = resolvedCallouts.length > 0;
        setProjectedCallouts(resolvedCallouts);
      }

      // Проекция историко-геодезических ориентиров 1:1 (Ахульго 1839 и Салты 1847, с анти-наложением)
      topoSyncTimer += rawDt;
      if (isGeoCanyonReal && topoSyncTimer >= 0.09) {
        topoSyncTimer = 0;
        if (!st.showTopoLabels || isCutawayActive) {
          if (lastTopoSig !== 'off') {
            lastTopoSig = 'off';
            setProjectedTopoLabels([]);
          }
        } else {
          const cw = dom.clientWidth || width;
          const ch = dom.clientHeight || height;
          const rawPlaced = [];
          const activeTopoList = isAkhulgoReal ? AKHULGO_TOPO_LABELS : SALTY_TOPO_LABELS;
          for (let li = 0; li < activeTopoList.length; li++) {
            const lb = activeTopoList[li];
            const wy = lb.useWaterY
              ? waterY + lb.yOff
              : lb.useRimY && akhulgoLandmarksBuilt
                ? akhulgoLandmarksBuilt.bridgeCenter.y + 0.65
                : sampleHeightAt(lb.wx, lb.wz) + lb.yOff;
            topoProjVec.set(lb.wx, wy, lb.wz).project(camera);
            if (topoProjVec.z >= 1.0 || Math.abs(topoProjVec.x) > 0.94 || Math.abs(topoProjVec.y) > 0.9) continue;
            const sx = Math.max(72, Math.min(cw - 72, (topoProjVec.x * 0.5 + 0.5) * cw));
            const sy = Math.max(48, Math.min(ch - 60, (-topoProjVec.y * 0.5 + 0.5) * ch));
            rawPlaced.push({ id: lb.id, ru: lb.ru, en: lb.en, tone: lb.tone, text: lb.ru, x: sx, y: sy, height: 28 });
          }
          const placed = resolveViewportOverlayCollisions(rawPlaced, {
            width: cw,
            height: ch,
            minX: 72,
            maxX: cw - 72,
            minY: 48,
            maxY: ch - 60,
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

      fpsGov.tick(rawDt);
      dom.dataset.camZoom = String((c.zoom || 1.16).toFixed(3));
      dom.dataset.camYaw = String(liveYaw.toFixed(3));
      dom.dataset.camPanX = String((panOffsetRef.current.x || 0).toFixed(2));
      dom.dataset.camCutaway = String(cutRatio.toFixed(2));

      if (composer && !fpsGov.shouldBypassComposer()) {
        try {
          composer.render();
        } catch {
          composer = null;
          renderer.render(scene, camera);
        }
      } else {
        renderer.render(scene, camera);
      }
    };
    animate();

    return () => {
      disposed = true;
      suspendSpatialBattleAudio();
      cancelAnimationFrame(raf);
      visGuard.dispose();
      resizeObs.disconnect();
      touchControls.dispose();
      dom.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      dom.removeEventListener('contextmenu', onContext);
      dom.removeEventListener('wheel', onWheel);
      smokeSys.dispose();
      combatVfx.dispose();
      gorgeArcSys.dispose();
      gorgeAtmDrift.dispose();
      precipSys.dispose();
      powderSmokeTex.dispose();
      mistTex.dispose();
      activeShells.forEach((sh) => sh.mat.dispose());
      eaglesGroup.children.forEach(disposePhotorealEagleInstance);
      heroRefs.forEach(disposePhotorealCavalryInstance);
      Object.values(cannonRefs).forEach((c) => c && disposePhotorealCorpsInstance(c));
      marchSupportRefs.forEach(disposePhotorealCorpsInstance);
      fortressArchRefs.forEach(disposePhotorealFortressInstance);
      if (akhulgoLandmarksBuilt?.studioMosqueState) {
        disposeStudioFortressState(akhulgoLandmarksBuilt.studioMosqueState);
      }
      if (saltyLandmarksBuilt?.studioMosqueState) {
        disposeStudioFortressState(saltyLandmarksBuilt.studioMosqueState);
      }
      gorgeBeaconGroup.children.forEach(disposePhotorealNatureInstance);
      disposableBattleGeos.forEach((g) => g.dispose());
      disposableBattleMats.forEach((m) => m.dispose());
      sharedShellGeo.dispose();
      gorgeSkyDome.geometry.dispose();
      gorgeSkyDome.material.dispose();
      outerValleyMesh.geometry.dispose();
      outerValleyMesh.material.dispose();
      gorgeRidgeGeo.dispose();
      gorgeRidgeMat.dispose();
      dioramaSurroundGeo.dispose();
      dioramaSurroundMat.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      brassTrimGeo.dispose();
      brassTrimMat.dispose();
      gorgeBumpTex.dispose();
      strataTex.dispose();
      if (akhulgoGeoTex) {
        akhulgoGeoTex.satTex.dispose();
        akhulgoGeoTex.riverDistTex.dispose();
      }
      terrainMat.dispose();
      riverGeo.dispose();
      riverMat.dispose();
      wireframeMat.dispose();
      strataMat.dispose();
      sideStrataMat.dispose();
      leftWallMesh.geometry.dispose();
      rightWallMesh.geometry.dispose();
      backWallMesh.geometry.dispose();
      outerHeroForest.dispose();
      gorgeHeroForest.dispose();
      gorgeUndergrowthPack.dispose();
      gorgeRocksPack.dispose();
      wickerGabionTex.dispose();
      gorgeMeadow.dispose();
      gorgeScree.dispose();
      if (gorgeRapids) gorgeRapids.dispose();
      gorgeHearthSmoke.dispose();
      ornateBanners.forEach((b) => b.dispose());
      geo.dispose();
      strataGeo.dispose();
      mortarCurveMesh.geometry.dispose();
      unicornCurveMesh.geometry.dispose();
      scene.traverse((obj) => {
        if (obj.isInstancedMesh) obj.dispose();
      });
      if (gtaoPass) gtaoPass.dispose();
      if (postFx) postFx.dispose();
      if (composer) composer.dispose();
      fpsGov?.dispose?.();
      pbrPack.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, [selected3DTerrainId, setCam3D]);

  if (!webglReady) {
    return (
      <canvas
        ref={fallbackCanvasRef}
        width={820}
        height={460}
        onMouseDown={(e) => onPointerDownFallback && onPointerDownFallback(e.clientX, e.clientY)}
        onMouseMove={(e) => onPointerMoveFallback && onPointerMoveFallback(e.clientX, e.clientY)}
        onMouseUp={onPointerUpFallback}
        onMouseLeave={onPointerUpFallback}
        className="w-full h-auto block cursor-grab active:cursor-grabbing select-none"
      />
    );
  }

  const dioramaHud = resolveDioramaHudBadges({
    timeOfDay: battleTimeOfDay,
    weatherMode: battleWeather
  });
  const activePresetMeta =
    GORGE_PRESET_LIST.find(([id]) => id === activePreset) || GORGE_PRESET_LIST[0];
  const gorgeFeed = (battleFeed || []).filter((item) => item.arena === 'gorge');
  const latestGorgeFeed = gorgeFeed[0] || null;

  return (
    <div
      className={`relative w-full overflow-hidden ${
        tallCinema ? 'h-[480px] sm:h-[640px]' : 'h-[360px] sm:h-[510px]'
      } max-h-[74dvh] lg:max-h-none transition-all duration-300 select-none`}
    >
      <div ref={mountRef} className="w-full h-full block cursor-grab active:cursor-grabbing" />

      {/* 1:1 геодезические ориентиры реальных твердынь (Ахульго 1839 и Салты 1847 по SRTM DEM + ESRI 1:1) */}
      {isRealGeoMode && activeGeoCoords && (
        <>
          <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5 pointer-events-auto">
            <div
              className="px-2 py-0.5 rounded-md bg-[#120e0a]/84 backdrop-blur-md border border-amber-500/40 text-[9.5px] font-serif text-amber-200/95 shadow-md hidden sm:flex items-center gap-1"
              title={
                isAkhulgoMode
                  ? t(
                      'Реальный рельеф NASA SRTM + спутник ESRI 1:1 (Унцукульский р-н, Дагестан)',
                      'Real NASA SRTM DEM + ESRI Satellite 1:1 (Untsukulsky District, Dagestan)'
                    )
                  : t(
                      'Реальный рельеф NASA SRTM + спутник ESRI 1:1 (Гунибский р-н, Андалал, Дагестан)',
                      'Real NASA SRTM DEM + ESRI Satellite 1:1 (Gunibsky District, Andalal, Dagestan)'
                    )
              }
            >
              <span>🛰️</span>
              <span className="hud-num">
                {t(activeGeoCoords.labelRu, activeGeoCoords.labelEn)}
              </span>
              <span className="text-emerald-300 font-bold">• 1:1</span>
            </div>
            <button
              type="button"
              onClick={() => setShowTopoLabels((v) => !v)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-serif font-bold border backdrop-blur-md shadow-md cursor-pointer transition ${
                showTopoLabels
                  ? 'bg-amber-500/25 text-amber-100 border-amber-400/60'
                  : 'bg-[#120e0a]/84 text-stone-300 border-stone-600/60'
              }`}
              title={
                isAkhulgoMode
                  ? t('Показать или скрыть географические подписи Ахульго', 'Toggle Mount Akhulgo landmark labels')
                  : t('Показать или скрыть географические подписи Салты', 'Toggle Salty Gorge landmark labels')
              }
            >
              🏷️ {t('Ориентиры', 'Landmarks')}
            </button>
          </div>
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
                        : lb.tone === 'water'
                          ? 'bg-sky-950/82 border-sky-400/65 text-sky-100'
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
        </>
      )}

      {/* Всплывающие боевые 3D-сводки прямо над точкой разрыва снаряда, камуфлета или вылазки */}
      <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
        {projectedCallouts.map((co) => (
          <div
            key={co.id}
            style={{
              left: `${co.x}px`,
              top: `${co.y}px`,
              opacity: co.opacity,
              transform: 'translate(-50%, -100%)'
            }}
            className={`hud-3d-pill absolute px-2.5 py-1 rounded-lg border backdrop-blur-md text-center whitespace-nowrap ${
              co.tone === 'gold'
                ? 'bg-amber-950/92 border-amber-400 text-amber-100 ring-1 ring-amber-400/50'
                : co.tone === 'emerald'
                ? 'bg-emerald-950/92 border-emerald-400 text-emerald-100'
                : co.tone === 'sky'
                ? 'bg-sky-950/92 border-sky-400 text-sky-100'
                : co.tone === 'crimson'
                ? 'bg-rose-950/92 border-rose-400 text-rose-100'
                : 'bg-[#1a130b]/92 border-amber-500/75 text-amber-100'
            }`}
          >
            <div className="text-[10.5px] font-serif font-extrabold leading-tight">
              {co.icon} {t(co.titleRu, co.titleEn)}
            </div>
            <div className="text-[9.5px] hud-num font-bold opacity-90 leading-tight">
              {t(co.detailRu, co.detailEn)}
            </div>
          </div>
        ))}
      </div>

      {/* Индикатор Тактической Паузы (Space) или активного 3D-повтора залпа */}
      {tacticalPaused ? (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-lg bg-amber-500/95 border border-amber-200 text-stone-950 font-serif font-extrabold text-[11px] uppercase tracking-wider shadow-xl pointer-events-none animate-pulse whitespace-nowrap">
          ⏸ {t('ТАКТИЧЕСКАЯ ПАУЗА — ОСМОТР И ПРИКАЗЫ (SPACE)', 'TACTICAL PAUSE — INSPECT & ORDER (SPACE)')}
        </div>
      ) : activeReplayBanner ? (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-lg bg-[#181108]/95 border border-amber-400/85 text-amber-100 font-serif font-extrabold text-[10.5px] shadow-xl pointer-events-none whitespace-nowrap flex items-center gap-1.5">
          <span className="text-amber-400">🎬 {t('ПОВТОР:', 'REPLAY:')}</span>
          <span>
            {activeReplayBanner.icon} {t(activeReplayBanner.titleRu, activeReplayBanner.titleEn)}
          </span>
          <span className="text-[9.5px] text-amber-300/85 hidden sm:inline">
            • {t(activeReplayBanner.spotRu, activeReplayBanner.spotEn)}
          </span>
        </div>
      ) : null}

      {/* Компактная нижняя панель HUD 3D-ущелья: ракурсы, время суток, погода в 1 клик + Пауза */}
      <div className="absolute bottom-2 left-2 right-2 z-20 flex items-end justify-between gap-2 pointer-events-none">
        <div ref={cameraMenuRef} className="pointer-events-auto relative flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setCameraMenuOpen((v) => !v)}
            className={`px-2.5 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg flex items-center gap-1.5 ${
              cameraMenuOpen
                ? 'bg-amber-400 text-stone-950 border-amber-200'
                : 'bg-[#120e0a]/90 hover:bg-[#1d1711]/95 text-amber-200 border-amber-500/45'
            }`}
            title={t('Ракурсы камеры ущелья, освещение, погода и 3D-звук', 'Gorge camera presets, lighting, weather & 3D audio')}
          >
            <span>📷 {activePresetMeta[2]}</span>
            <span className="text-[9.5px] opacity-80">{cameraMenuOpen ? '▾' : '▴'}</span>
          </button>

          <button
            type="button"
            onClick={cycleNextTacticalPreset}
            className="px-2 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg bg-[#120e0a]/88 hover:bg-[#1d1711]/95 text-amber-100 border-amber-500/40"
            title={t('Плавно перелететь к следующему кинематографическому ракурсу ущелья', 'Smoothly glide to the next cinematic gorge viewpoint')}
          >
            🎬 <span className="hidden sm:inline">{t('Ракурс ↻', 'Angle ↻')}</span>
            <span className="sm:hidden">↻</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHistoricalSound('paper', soundEnabled);
              setBattleTimeOfDay(dioramaHud.nextTimeOfDay);
            }}
            className={`px-2 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg ${
              battleTimeOfDay === 'night'
                ? 'bg-slate-900/92 hover:bg-slate-800 text-sky-200 border-sky-400/55'
                : battleTimeOfDay === 'sunset'
                ? 'bg-amber-950/90 hover:bg-amber-900 text-orange-200 border-orange-400/60'
                : 'bg-[#120e0a]/88 hover:bg-[#1d1711]/95 text-amber-200 border-amber-500/40'
            }`}
            title={t('Переключить время суток в 3D-ущелье: День / Закат / Ночь', 'Cycle 3D gorge lighting: Day / Sunset / Night')}
          >
            {dioramaHud.tod.icon} <span className="hidden sm:inline">{t(dioramaHud.tod.ru, dioramaHud.tod.en)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHistoricalSound('paper', soundEnabled);
              setBattleWeather(dioramaHud.nextWeatherMode);
            }}
            className={`px-2 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg ${
              battleWeather === 'snow'
                ? 'bg-slate-800/92 hover:bg-slate-700 text-sky-100 border-sky-300/65'
                : battleWeather === 'rain'
                ? 'bg-sky-950/92 hover:bg-sky-900 text-sky-200 border-sky-400/60'
                : 'bg-[#120e0a]/88 hover:bg-[#1d1711]/95 text-sky-200 border-sky-500/40'
            }`}
            title={t('Переключить погоду в 3D-ущелье: Ясно / Ливень / Снег', 'Cycle 3D gorge weather: Clear / Rain / Snow')}
          >
            {dioramaHud.weather.icon} <span className="hidden sm:inline">{t(dioramaHud.weather.ru, dioramaHud.weather.en)}</span>
          </button>

          {onTogglePause && (
            <button
              type="button"
              onClick={onTogglePause}
              className={`px-2.5 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg ${
                tacticalPaused
                  ? 'bg-amber-400 text-stone-950 border-amber-200'
                  : 'bg-[#120e0a]/90 hover:bg-[#1d1711]/95 text-amber-200 border-amber-500/45'
              }`}
              title={t('Тактическая пауза (пробел Space)', 'Tactical Pause (Spacebar)')}
            >
              {tacticalPaused ? t('▶ В бой', '▶ Resume') : t('⏸ Пауза', '⏸ Pause')}
            </button>
          )}

          {cameraMenuOpen && (
            <div className="absolute left-0 bottom-full mb-2 w-[min(90vw,360px)] bg-[#120e0a]/96 backdrop-blur-xl border border-amber-500/55 rounded-xl p-2.5 shadow-2xl space-y-2 text-[10.5px] z-30">
              <div className="flex items-center justify-between border-b border-stone-800 pb-1">
                <span className="text-[10px] font-serif uppercase tracking-wider text-amber-300 font-bold">
                  📷 {t('Ракурсы и атмосфера 3D-ущелья', '3D Gorge Camera & Atmosphere')}
                </span>
                <button
                  type="button"
                  onClick={() => setCameraMenuOpen(false)}
                  className="text-stone-400 hover:text-white text-[10px] px-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {GORGE_PRESET_LIST.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      applyTacticalPreset(id);
                      setCameraMenuOpen(false);
                    }}
                    className={`px-2 py-1 rounded font-serif font-bold cursor-pointer transition text-left truncate ${
                      activePreset === id
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-stone-900/90 hover:bg-stone-800 text-amber-200 border border-amber-500/25'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="pt-1.5 border-t border-stone-800 flex flex-wrap items-center gap-1">
                {[
                  ['day', '☀️', t('День', 'Day')],
                  ['sunset', '🌅', t('Закат', 'Sunset')],
                  ['night', '🌙', t('Ночь', 'Night')]
                ].map(([todId, icon, label]) => (
                  <button
                    key={todId}
                    type="button"
                    title={label}
                    onClick={() => setBattleTimeOfDay(todId)}
                    className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                      battleTimeOfDay === todId
                        ? 'bg-amber-400 text-stone-950 border-amber-200 shadow'
                        : 'bg-stone-900/90 hover:bg-stone-800 text-amber-200 border-amber-500/25'
                    }`}
                  >
                    {icon} {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setBattleWeather((prev) => (prev === 'clear' ? 'rain' : prev === 'rain' ? 'snow' : 'clear'))}
                  className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                    battleWeather === 'rain'
                      ? 'bg-sky-700 text-sky-100 border-sky-400'
                      : battleWeather === 'snow'
                      ? 'bg-slate-200 text-slate-950 border-white'
                      : 'bg-stone-900/90 hover:bg-stone-800 text-sky-200 border-sky-500/25'
                  }`}
                >
                  {battleWeather === 'rain' ? t('🌧️ Ливень', '🌧️ Rain') : battleWeather === 'snow' ? t('❄️ Снег', '❄️ Snow') : t('🌤️ Ясно', '🌤️ Clear')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSpatialAudioOn((prev) => {
                      const next = !prev;
                      if (next) unlockSpatialBattleAudio(true);
                      else suspendSpatialBattleAudio();
                      return next;
                    });
                  }}
                  className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                    soundEnabled && spatialAudioOn
                      ? 'bg-amber-500/25 text-amber-200 border-amber-400/60'
                      : 'bg-stone-900/90 text-stone-400 border-stone-700'
                  }`}
                >
                  {soundEnabled && spatialAudioOn ? '🔊 3D' : '🔇 3D'}
                </button>
                <button
                  type="button"
                  onClick={() => setTallCinema((prev) => !prev)}
                  className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                    tallCinema
                      ? 'bg-emerald-500 text-stone-950 border-emerald-300'
                      : 'bg-stone-900 hover:bg-stone-800 text-emerald-200 border-emerald-500/35'
                  }`}
                >
                  {tallCinema ? t('🗗 Компактно', '🗗 Compact') : t('🖥️ Крупный план', '🖥️ Cinema')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Правый нижний HUD 3D-ущелья: 1-клик повтор последнего залпа и живой журнал боевых сводок */}
        <div ref={feedMenuRef} className="pointer-events-auto relative flex items-center gap-1.5 shrink-0">
          {latestGorgeFeed && (
            <button
              type="button"
              onClick={() => replayBattleFeedEntry(latestGorgeFeed)}
              className="px-2.5 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg bg-amber-500/20 hover:bg-amber-400 hover:text-stone-950 text-amber-100 border-amber-400/65 flex items-center gap-1"
              title={t(
                `Повторить последний залп и сфокусироваться: ${latestGorgeFeed.titleRu}`,
                `Replay latest strike & focus camera: ${latestGorgeFeed.titleEn}`
              )}
            >
              <span>↻</span>
              <span className="hidden sm:inline">{t('Повтор', 'Replay')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setFeedOpen((v) => !v)}
            className={`px-2.5 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg flex items-center gap-1 ${
              feedOpen
                ? 'bg-amber-400 text-stone-950 border-amber-200'
                : 'bg-[#120e0a]/90 hover:bg-[#1d1711]/95 text-amber-200 border-amber-500/45'
            }`}
            title={t('Живой журнал боевых сводок с повтором и наведением камеры', 'Live combat feed with instant 3D replay & focus')}
          >
            <span>📜</span>
            <span className="hidden sm:inline">{t('Сводка', 'Feed')}</span>
            <span className="hud-num px-1 py-0.2 rounded bg-black/35 text-[9.5px]">
              {gorgeFeed.length}
            </span>
          </button>

          {feedOpen && (
            <div className="absolute right-0 bottom-full mb-2 w-[min(90vw,350px)] max-h-[255px] overflow-y-auto bg-[#120e0a]/96 backdrop-blur-xl border border-amber-500/55 rounded-xl p-2.5 shadow-2xl space-y-1.5 text-[10.5px] z-30">
              <div className="flex items-center justify-between border-b border-stone-800 pb-1">
                <span className="text-[10px] font-serif uppercase tracking-wider text-amber-300 font-bold">
                  📜 {t('Живой журнал боя (3D-Ущелье)', 'Live Combat Feed (3D Gorge)')}
                </span>
                <button
                  type="button"
                  onClick={() => setFeedOpen(false)}
                  className="text-stone-400 hover:text-white text-[10px] px-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              {gorgeFeed.length === 0 ? (
                <div className="py-2 space-y-2 text-stone-300">
                  <p className="text-[10.5px] leading-snug">
                    {t(
                      'Отдайте боевой приказ или произведите выстрел — каждая сводка запишется здесь для мгновенного повтора и фокуса камеры.',
                      'Issue a tactical order or fire a battery — each strike logs here for instant 3D camera focus and replay.'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        applyTacticalPreset('cutaway');
                        setFeedOpen(false);
                      }}
                      className="px-2 py-1 rounded bg-stone-900 hover:bg-stone-800 border border-amber-500/35 text-amber-200 font-serif font-bold text-[10px] cursor-pointer"
                    >
                      ⛏️ {t('Осмотреть сапу', 'Inspect Sap')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        applyTacticalPreset('redoubt');
                        setFeedOpen(false);
                      }}
                      className="px-2 py-1 rounded bg-stone-900 hover:bg-stone-800 border border-amber-500/35 text-amber-200 font-serif font-bold text-[10px] cursor-pointer"
                    >
                      💣 {t('Редуты РИ', 'Siege Redoubts')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {gorgeFeed.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg bg-stone-900/90 border border-amber-500/25 p-2 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <div className="font-serif font-extrabold text-amber-100 leading-tight truncate">
                            {ev.icon} {t(ev.titleRu, ev.titleEn)}
                          </div>
                          <div className="text-[9.5px] text-stone-300 hud-num leading-snug">
                            {t(ev.detailRu, ev.detailEn)}
                          </div>
                        </div>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 whitespace-nowrap shrink-0">
                          {t(ev.spotRu, ev.spotEn)}
                        </span>
                      </div>
                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => focusBattleFeedEntry(ev)}
                          className="px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-100 font-serif font-bold text-[9.5px] cursor-pointer transition"
                        >
                          🎯 {t('Точка', 'Focus')}
                        </button>
                        <button
                          type="button"
                          onClick={() => replayBattleFeedEntry(ev)}
                          className="px-2 py-0.5 rounded bg-amber-500/25 hover:bg-amber-400 hover:text-stone-950 border border-amber-400/60 text-amber-100 font-serif font-bold text-[9.5px] cursor-pointer transition"
                        >
                          ↻ {t('Повторить залп', 'Replay Volley')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
