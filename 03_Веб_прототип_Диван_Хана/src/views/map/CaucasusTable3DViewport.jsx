// ============================================================================
// ЖИВОЙ 3D-ДАГЕСТАН И КАВКАЗ (Three.js WebGL2 + NASA SRTM 30м DEM 384x256 + Triplanar GLSL PBR)
// Реальная спутниковая топография Дагестана и Восточного Кавказа (196 608 треугольников):
// Сулакский каньон, столовые плато Хунзаха и Верхнего Гуниба, куэсты Андалала и Чоха,
// Богосский массив (4152 м), Главный Кавказский хребет, 7 рек по реальным тальвегам SRTM,
// берег Каспия, каскадные каменные аулы, леса Ичкерии и Дагестана, физическое небо и облака.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { attachCleanGtaoPass, loadCaucasusPbrPack } from '../../data/caucasusPbrTextures.js';
import {
  attachCinematicPostFX,
  createBillowingSmokeTexture,
  createBlackPowderSmokeSystem,
  createCaucasusPrecipitationSystem,
  createLayeredValleyMistTexture
} from '../shared/caucasusAtmosphereAndPostFX.js';
import { createCaucasusHeroForestPack } from '../shared/caucasusHeroTrees3D.js';
import {
  createCaucasusHeroRocksPack,
  createCaucasusHeroUndergrowthPack
} from '../shared/caucasusHeroFloraAndRocks3D.js';
import {
  playHistoricalSound,
  playSpatialBattleSound,
  suspendSpatialBattleAudio,
  unlockSpatialBattleAudio,
  updateSpatialBattleScape
} from '../../game/audio.js';
import { updateGlbArticulation } from '../shared/caucasusTroopAnimation3D.js';
import {
  attachUnified3DTouchControls,
  createFpsGovernor,
  createViewportVisibilityGuard,
  detectMobileDeviceProfile
} from '../shared/caucasusMobileTouchAndPerf.js';
import {
  cycleLabelDensityMode,
  getLabelDensityMeta,
  resolveProjectedLabelLayout
} from '../../game/mapLabelDeclutter.js';
import {
  createPhotorealGoldenEagleInstance,
  disposePhotorealEagleInstance,
  updatePhotorealGoldenEagle
} from '../shared/caucasusPhotorealEagles3D.js';
import {
  createPhotorealCavalryInstance,
  updatePhotorealCavalry,
  disposePhotorealCavalryInstance
} from '../shared/caucasusPhotorealCavalry3D.js';
import {
  createPhotorealImperialColumnInstance,
  createPhotorealSupplyWagonInstance,
  createPhotorealUnicornCannonInstance,
  disposePhotorealCorpsInstance
} from '../shared/caucasusPhotorealColumnsArtillery3D.js';
import {
  createPhotorealBeechAbatisInstance,
  createPhotorealImamatCapitalInstance,
  createPhotorealImperialFortressInstance,
  createPhotorealStoneBridgeInstance,
  createPhotorealVainakhTowerInstance,
  disposePhotorealFortressInstance,
  getDetailedSaklyaAssets,
  updatePhotorealFortressFlags
} from '../shared/caucasusPhotorealFortresses3D.js';
import {
  createPhotorealSignalBeaconInstance,
  createRiverBoulderFoamWakeGeometry,
  createRiverBoulderFoamWakeMaterial,
  createRiverRapidBoulderGeometry,
  disposePhotorealNatureInstance,
  updatePhotorealSignalBeacons
} from '../shared/caucasusPhotorealNature3D.js';
import { scatterGrassMeadow, updateGrassMeadow } from '../shared/caucasusGrassMeadow3D.js';
import {
  createHearthSmokeSystem,
  createMarchRibbonFlowSystem,
  createRiverSpraySplashSystem,
  createSeasonalAtmosphereDriftSystem,
  createSiegeBallisticArcSystem,
  scatterMossyScreeTalus
} from '../shared/caucasusEnvironmentalLife3D.js';
import { createCombatVFXSystem } from '../shared/caucasusCombatVFX3D.js';
import {
  resolveHudWeatherPillMeta,
  selectPrimary3DHotspot,
  stepOrbitCameraGlide
} from '../../game/vfxMath3D.js';
import {
  CAUCASUS_RIVER_DEFS,
  buildPhotorealRiverRibbonGeometry,
  createExtendedCaucasusSurroundMaterial,
  createPhotorealCaucasusTerrainMaterial,
  createPhotorealDistantRidgeMaterial,
  createPhotorealRiverMaterial,
  createPhotorealSkyMaterial,
  sampleCaucasusRiverRapidPoints,
  samplePhotorealCaucasusWorld,
  snapBridgeToRiverChannel
} from './caucasusPhotorealShaders.js';

// Перевод игровых координат карты (0..700, 0..460) в мировые 3D-координаты стола (-35..+35, -23..+23)
function mapToWorld(mx, my) {
  return samplePhotorealCaucasusWorld(mx, my);
}

// Генерация процедурной PBR-карты микрорельефа слоистого известняка и каменной кладки (512x512)
function createProceduralBumpCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const img = ctx.createImageData(512, 512);
  const d = img.data;
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const n1 = Math.sin(x * 0.19 + y * 0.11) * Math.cos(y * 0.23 - x * 0.07);
      const n2 = Math.sin(x * 0.63 - y * 0.47) * 0.5;
      const strata = Math.sin(y * 0.41 + n1 * 2.4) * 0.38;
      const grain = ((x * 73856093) ^ (y * 19349663)) & 31;
      const val = Math.max(0, Math.min(255, Math.round(128 + (n1 + n2 + strata) * 44 + (grain - 16))));
      const idx = (y * 512 + x) * 4;
      d[idx] = val;
      d[idx + 1] = val;
      d[idx + 2] = val;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export default function CaucasusTable3DViewport({
  attachedPowder = 30,
  battleMemorials = [],
  capitalLabelEn = 'Dargo-Vedeno',
  capitalLabelRu = 'Дарго-Ведено',
  capitalNaibateId = 'vedeno',
  cordonFortresses = [],
  crimeanDirective = null,
  dioramaTimeOfDay = 'day',
  externalCameraCmd = null,
  fullScreenTableMode = false,
  handleActivateKunakSpyNetwork,
  handleActivateSingleKunakRing,
  handleCycleSeason3D,
  handleCycleTimeOfDay,
  handleEnterTacticalDiorama,
  handleIgniteAllSignalBeacons,
  handleInterceptImperialColumn,
  handleSendEnvoy,
  handleSeverColumnSupplyLine,
  handleStrategicMapClick,
  handleToggleRiverBridge,
  handleToggleSignalBeacon,
  imperialHeldIds = [],
  kunakSpyRings = [],
  leaderStressData = null,
  liveFieldUnits = [],
  liveImperialColumns = [],
  naibates = [],
  orderExecutionCalc = null,
  ottomanLogistics = null,
  reconIntel = null,
  reconSources = [],
  resources = null,
  riverBridges = [],
  seasonPhase = 'summer',
  selectedNaibate = null,
  selectedNaibateId,
  selectedUnitId,
  setActiveTab = null,
  setHoveredMapInfo,
  setSelectedNaibateId,
  setSelectedUnitId,
  signalBeacons = [],
  soundEnabled = true,
  t,
  weatherOverlayEnabled = true
}) {
  const mountRef = useRef(null);
  const salvoCommandRef = useRef(0);
  const trackedEagleIdxRef = useRef(0);
  const trackedRiderIdxRef = useRef(0);
  const trackedCorpsIdxRef = useRef(0);
  const trackedFortIdxRef = useRef(0);
  const trackedNatureIdxRef = useRef(0);
  const [cameraPresetLabel, setCameraPresetLabel] = useState('theatre');
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
  const [showIntelOverlay3D, setShowIntelOverlay3D] = useState(true);
  const [intelPanelOpen, setIntelPanelOpen] = useState(false);
  const [labelDensityMode, setLabelDensityMode] = useState('smart');
  const [weatherMode3D, setWeatherMode3D] = useState('auto');
  const [hudLabels, setHudLabels] = useState([]);
  const [hoverPreview, setHoverPreview] = useState(null);
  const [hoverCursor, setHoverCursor] = useState('grab');
  const orbitRef = useRef({
    yaw: 0.0,
    pitch: 0.76,
    radius: 47.5,
    targetX: 0,
    targetZ: -0.4,
    isDragging: false,
    dragButton: 0,
    lastX: 0,
    lastY: 0,
    movedPx: 0
  });
  const cameraGlideGoalRef = useRef(null);

  const glideCameraTo = (goal) => {
    cameraGlideGoalRef.current = { ...goal };
  };

  // Синхронизация внешних кнопок зума/сброса/панорамы из верхней панели MapTab (плавный перелёт камеры)
  const lastExtSeqRef = useRef(0);
  useEffect(() => {
    if (!externalCameraCmd || !externalCameraCmd.seq || externalCameraCmd.seq === lastExtSeqRef.current) {
      return;
    }
    lastExtSeqRef.current = externalCameraCmd.seq;
    const o = orbitRef.current;
    if (externalCameraCmd.type === 'zoom_in') {
      glideCameraTo({
        yaw: o.yaw,
        pitch: o.pitch,
        radius: Math.max(18, o.radius - 8.5),
        targetX: o.targetX,
        targetZ: o.targetZ
      });
    } else if (externalCameraCmd.type === 'zoom_out') {
      glideCameraTo({
        yaw: o.yaw,
        pitch: o.pitch,
        radius: Math.min(80, o.radius + 8.5),
        targetX: o.targetX,
        targetZ: o.targetZ
      });
    } else if (externalCameraCmd.type === 'reset') {
      glideCameraTo({
        yaw: 0.0,
        pitch: 0.76,
        radius: 47.5,
        targetX: 0,
        targetZ: -0.4
      });
      setCameraPresetLabel('theatre');
    } else if (externalCameraCmd.type === 'pan') {
      cameraGlideGoalRef.current = null;
      o.targetX = Math.max(-28, Math.min(28, o.targetX + (externalCameraCmd.dx || 0) * 0.08));
      o.targetZ = Math.max(-20, Math.min(20, o.targetZ + (externalCameraCmd.dy || 0) * 0.08));
    } else if (externalCameraCmd.type === 'focus_point') {
      const wx = Math.max(-28, Math.min(28, ((externalCameraCmd.mx ?? 350) - 350) / 10));
      const wz = Math.max(-20, Math.min(20, ((externalCameraCmd.my ?? 230) - 230) / 10));
      glideCameraTo({
        yaw: o.yaw,
        pitch: 0.52,
        radius: Math.min(o.radius, 25.5),
        targetX: wx,
        targetZ: wz
      });
      setCameraPresetLabel('focus');
    } else if (externalCameraCmd.type === 'turn_focus') {
      const curPreset = latestPropsRef.current.cameraPresetLabel;
      if (
        curPreset !== 'riders' &&
        curPreset !== 'columns' &&
        curPreset !== 'fortresses' &&
        curPreset !== 'nature' &&
        curPreset !== 'eagles'
      ) {
        const wx = Math.max(-18, Math.min(18, (((externalCameraCmd.mx ?? 350) - 350) / 10) * 0.55));
        const wz = Math.max(-12, Math.min(12, (((externalCameraCmd.my ?? 230) - 230) / 10) * 0.55));
        glideCameraTo({
          yaw: o.yaw,
          pitch: o.pitch,
          radius: Math.max(32, Math.min(48, o.radius)),
          targetX: o.targetX * 0.45 + wx * 0.55,
          targetZ: o.targetZ * 0.45 + wz * 0.55
        });
      }
    }
  }, [externalCameraCmd]);

  // Храним актуальные пропсы в ref для плавного игрового цикла 60–120 FPS без пересоздания WebGLRenderer
  const latestPropsRef = useRef({
    cameraPresetLabel,
    naibates,
    capitalNaibateId,
    capitalLabelRu,
    capitalLabelEn,
    imperialHeldIds,
    seasonPhase,
    labelDensityMode,
    showIntelOverlay3D,
    intelPanelOpen,
    weatherMode3D,
    liveFieldUnits,
    liveImperialColumns,
    kunakSpyRings,
    reconIntel,
    reconSources,
    cordonFortresses,
    crimeanDirective,
    leaderStressData,
    ottomanLogistics,
    resources,
    riverBridges,
    signalBeacons,
    battleMemorials,
    selectedNaibateId,
    selectedUnitId,
    dioramaTimeOfDay,
    weatherOverlayEnabled,
    soundEnabled,
    setSelectedNaibateId,
    setSelectedUnitId,
    setHoveredMapInfo,
    handleActivateSingleKunakRing,
    handleInterceptImperialColumn,
    handleSeverColumnSupplyLine,
    handleToggleRiverBridge,
    handleToggleSignalBeacon,
    handleStrategicMapClick
  });
  useEffect(() => {
    latestPropsRef.current = {
      cameraPresetLabel,
      naibates,
      capitalNaibateId,
      capitalLabelRu,
      capitalLabelEn,
      imperialHeldIds,
      seasonPhase,
      labelDensityMode,
      showIntelOverlay3D,
      intelPanelOpen,
      weatherMode3D,
      liveFieldUnits,
      liveImperialColumns,
      kunakSpyRings,
      reconIntel,
      reconSources,
      cordonFortresses,
      crimeanDirective,
      leaderStressData,
      ottomanLogistics,
      resources,
      riverBridges,
      signalBeacons,
      battleMemorials,
      selectedNaibateId,
      selectedUnitId,
      dioramaTimeOfDay,
      weatherOverlayEnabled,
      soundEnabled,
      setSelectedNaibateId,
      setSelectedUnitId,
      setHoveredMapInfo,
      handleActivateSingleKunakRing,
      handleInterceptImperialColumn,
      handleSeverColumnSupplyLine,
      handleToggleRiverBridge,
      handleToggleSignalBeacon,
      handleStrategicMapClick
    };
  });

  const applyCameraPreset = (preset) => {
    const o = orbitRef.current;
    setCameraPresetLabel(preset);
    if (preset === 'theatre') {
      glideCameraTo({ yaw: 0.0, pitch: 0.76, radius: 47.5, targetX: 0, targetZ: -0.4 });
    } else if (preset === 'heroes') {
      glideCameraTo({ yaw: 2.78, pitch: 0.5, radius: 21.5, targetX: -11.5, targetZ: -1.8 });
    } else if (preset === 'dargo') {
      glideCameraTo({ yaw: 2.62, pitch: 0.54, radius: 28, targetX: -10.5, targetZ: -3.5 });
    } else if (preset === 'avaria') {
      glideCameraTo({ yaw: -2.84, pitch: 0.44, radius: 22.5, targetX: 8.8, targetZ: 0.8 });
    } else if (preset === 'cordon') {
      glideCameraTo({ yaw: 3.08, pitch: 0.46, radius: 43, targetX: -2.0, targetZ: -6.0 });
    } else if (preset === 'eagles') {
      cameraGlideGoalRef.current = null;
      if (cameraPresetLabel === 'eagles') {
        trackedEagleIdxRef.current = (trackedEagleIdxRef.current + 1) % 9;
      }
      o.yaw = 0.52;
      o.pitch = 0.34;
      o.radius = 2.05;
      o.targetX = 4.5;
      o.targetZ = -1.8;
      playSpatialBattleSound('eagle_cry_3d', { x: 4.5, y: 9.2, z: -1.8 }, {
        enabled: Boolean(latestPropsRef.current.soundEnabled),
        environment: 'gorge'
      });
    } else if (preset === 'riders') {
      const heroOrder = { unit_hadji_murat: 0, unit_baysungur: 1, unit_chapar_vedeno: 2 };
      const mounted = (latestPropsRef.current.liveFieldUnits || [])
        .filter((u) => {
          const nm = `${u.nameRu || ''} ${u.badgeRu || ''}`.toLowerCase();
          return (
            u.type !== 'artillery' &&
            !nm.includes('оруд') &&
            !nm.includes('артил') &&
            u.type !== 'wagon' &&
            !nm.includes('обоз')
          );
        })
        .sort((a, b) => (heroOrder[a.id] ?? 9) - (heroOrder[b.id] ?? 9));
      if (mounted.length > 0) {
        if (cameraPresetLabel === 'riders') {
          trackedRiderIdxRef.current = (trackedRiderIdxRef.current + 1) % mounted.length;
        } else {
          trackedRiderIdxRef.current = 0;
        }
        const targetU = mounted[trackedRiderIdxRef.current];
        if (targetU && latestPropsRef.current.setSelectedUnitId) {
          latestPropsRef.current.setSelectedUnitId(targetU.id);
        }
      }
      o.yaw = -0.68;
      o.pitch = 0.17;
      o.radius = 4.15;
      playHistoricalSound('gallop', latestPropsRef.current.soundEnabled);
    } else if (preset === 'columns') {
      if (cameraPresetLabel === 'columns') {
        trackedCorpsIdxRef.current = (trackedCorpsIdxRef.current + 1) % 12;
      } else {
        trackedCorpsIdxRef.current = 0;
      }
      o.yaw = -0.58;
      o.pitch = 0.22;
      o.radius = 3.65;
      playHistoricalSound('paper', latestPropsRef.current.soundEnabled);
    } else if (preset === 'fortresses') {
      if (cameraPresetLabel === 'fortresses') {
        trackedFortIdxRef.current = (trackedFortIdxRef.current + 1) % 14;
      } else {
        trackedFortIdxRef.current = 0;
      }
      o.yaw = 0.56;
      o.pitch = 0.30;
      o.radius = 5.45;
      playHistoricalSound('seal', latestPropsRef.current.soundEnabled);
    } else if (preset === 'nature') {
      const totalNature = 6 + (latestPropsRef.current.riverBridges?.length || 0);
      if (cameraPresetLabel === 'nature') {
        trackedNatureIdxRef.current = (trackedNatureIdxRef.current + 1) % totalNature;
      } else {
        trackedNatureIdxRef.current = 0;
      }
      const nIdx = trackedNatureIdxRef.current;
      if (nIdx === 0 || nIdx === 3 || nIdx === 5) {
        // Сигнальные сторожевые маяки с огнём и дымом
        o.yaw = 0.64;
        o.pitch = 0.25;
        o.radius = 3.45;
      } else if (nIdx === 1 || nIdx === 4) {
        // Пенистые горные пороги Койсу и Аргуна (вдоль оси ущелья, прямо над водой!)
        o.yaw = 0.14;
        o.pitch = 0.44;
        o.radius = 4.15;
      } else if (nIdx >= 6) {
        // Каменные сводчатые мосты строго над руслами рек Сунжи, Аргуна, Сулака и Кара-Койсу
        o.yaw = 0.0;
        o.pitch = 0.44;
        o.radius = 5.2;
      } else {
        // Горный буково-сосновый лес, подлесок и скальные обрывы
        o.yaw = 0.56;
        o.pitch = 0.34;
        o.radius = 4.35;
      }
      playHistoricalSound('paper', latestPropsRef.current.soundEnabled);
    }
  };

  const triggerManualBatterySalvo = () => {
    salvoCommandRef.current += 1;
    playHistoricalSound('cannon', latestPropsRef.current.soundEnabled);
  };

  const fpsGovRef = useRef(null);
  const [perfMode3D, setPerfMode3D] = useState('auto');
  const [isTouchUi] = useState(() => detectMobileDeviceProfile().isTouch);
  const handleCyclePerfMode = () => {
    const next = perfMode3D === 'auto' ? 'perf60' : perfMode3D === 'perf60' ? 'ultra' : 'auto';
    setPerfMode3D(next);
    if (fpsGovRef.current) fpsGovRef.current.setQualityMode(next);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      return undefined;
    }

    const devProfile = detectMobileDeviceProfile();
    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, devProfile.maxDpr));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#9dc0dc');
    scene.fog = new THREE.FogExp2('#9dc0dc', 0.0021);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.18, 680);

    // Пакет CC0-фотограмметрии Кавказа и небесный PMREM IBL
    let skyUniformsRef = null;
    let riverMatRef = null;
    const pbrPack = loadCaucasusPbrPack(renderer, {
      onSkyReady: (pack) => {
        if (scene) scene.environment = pack.envMap;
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
    scene.environmentIntensity = 0.62;

    // Постобработка: RenderPass + контактные тени GTAOPass + UnrealBloomPass + SMAAPass + OutputPass + CinematicGradePass
    let composer = null;
    let gtaoPass = null;
    let bloomPass = null;
    let postFx = null;
    try {
      composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);
      gtaoPass = attachCleanGtaoPass({
        scene,
        camera,
        composer,
        width,
        height,
        clipBox: new THREE.Box3(new THREE.Vector3(-42, -3, -30), new THREE.Vector3(42, 22, 30)),
        blendIntensity: 0.72,
        radius: 0.85,
        distanceExponent: 1.4,
        thickness: 1.0
      });
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(256, Math.round(width / 2)), Math.max(256, Math.round(height / 2))),
        0.2,
        0.36,
        0.93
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
      arenaName: 'caucasus_table'
    });
    fpsGovRef.current = fpsGov;

    // 0. Фотореалистичный небосвод Кавказа (CC0 Pure Sky облака + Рэлей–Ми + звёзды ночью)
    const skyGeo = new THREE.SphereGeometry(310, 48, 28);
    const { skyMat, skyUniforms } = createPhotorealSkyMaterial(pbrPack);
    skyUniformsRef = skyUniforms;
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Дальняя многослойная панорама заснеженных вершин Большого Кавказа по горизонту (360°)
    const ridgeGeo = new THREE.CylinderGeometry(172, 182, 42, 160, 8, true);
    const rPos = ridgeGeo.attributes.position;
    const rColors = new Float32Array(rPos.count * 3);
    const rcTmp = new THREE.Color();
    for (let i = 0; i < rPos.count; i++) {
      const rx = rPos.getX(i);
      const ry = rPos.getY(i);
      const rz = rPos.getZ(i);
      const ang = Math.atan2(rz, rx);
      // На юге (положительный Z) высится стена Главного хребта, на севере — плавная дымка степи
      const southWeight = 0.32 + 0.78 * Math.max(0, Math.sin(ang));
      const jagged =
        (Math.pow(1.0 - Math.abs(Math.sin(ang * 6.0 + 0.4)), 1.55) * 0.52 +
          Math.pow(1.0 - Math.abs(Math.cos(ang * 15.0 + 1.1)), 1.5) * 0.34 +
          Math.abs(Math.sin(ang * 31.0 - 0.8)) * 0.14 +
          0.26) *
        southWeight;
      const normY = (ry + 21) / 42;
      const finalY = -3.0 + normY * (4.2 + jagged * 22.0);
      rPos.setY(i, finalY);
      if (normY > 0.62 && southWeight > 0.52) {
        rcTmp.set('#e2ecf5');
      } else if (normY > 0.36) {
        rcTmp.set('#647e99');
      } else {
        rcTmp.set('#475e75');
      }
      rColors[i * 3] = rcTmp.r;
      rColors[i * 3 + 1] = rcTmp.g;
      rColors[i * 3 + 2] = rcTmp.b;
    }
    ridgeGeo.setAttribute('color', new THREE.BufferAttribute(rColors, 3));
    ridgeGeo.computeVertexNormals();
    const ridgeMat = createPhotorealDistantRidgeMaterial({
      color: '#e4effa',
      variant: 'table',
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.96,
      fog: false
    });
    const distantRidgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
    scene.add(distantRidgeMesh);

    // Физически сбалансированное горное освещение с мягкими тенями 2048x2048
    const hemiLight = new THREE.HemisphereLight('#dbeafe', '#574736', 1.04);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff5de', 2.42);
    sunLight.position.set(-34, 42, -18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(devProfile.shadowMapSize, devProfile.shadowMapSize);
    sunLight.shadow.bias = -0.00032;
    sunLight.shadow.normalBias = 0.02;
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -42;
    sunLight.shadow.camera.right = 42;
    sunLight.shadow.camera.top = 30;
    sunLight.shadow.camera.bottom = -30;
    scene.add(sunLight);

    // Мягкий контровой свет от снежных склонов (Fill Light для читаемости теневых каньонов)
    const bounceLight = new THREE.DirectionalLight('#93c5fd', 0.42);
    bounceLight.position.set(28, 22, 26);
    scene.add(bounceLight);

    // Деликатный фронтальный свет на южный геологический срез макета (убирает чернильную тень разреза)
    const frontRimLight = new THREE.DirectionalLight('#cbd5e1', 0.58);
    frontRimLight.position.set(0, 18, 44);
    scene.add(frontRimLight);

    const oilLampLight = new THREE.PointLight('#fb923c', 0.35, 64, 1.5);
    oilLampLight.position.set(-24, 20, 12);
    scene.add(oilLampLight);

    const salvoFlashLight = new THREE.PointLight('#fde047', 0.0, 26, 1.35);
    scene.add(salvoFlashLight);

    const lightningLight = new THREE.DirectionalLight('#bae6fd', 0.0);
    lightningLight.position.set(14, 48, -10);
    scene.add(lightningLight);

    // 1. Бесшовная континентальная панорама вокруг карты Дагестана и Кавказа (0-й ряд сшит с границей 70x46 — без рамы и обрыва!)
    const segX = 384;
    const segZ = 256;
    const buildSeamlessSurroundGeo = () => {
      const halfW = 35.0;
      const halfD = 23.0;
      const ringCount = 24;
      const edgeSamples = [];
      for (let i = 0; i < segX; i++) edgeSamples.push({ bx: -halfW + (i / segX) * (halfW * 2), bz: -halfD });
      for (let i = 0; i < segZ; i++) edgeSamples.push({ bx: halfW, bz: -halfD + (i / segZ) * (halfD * 2) });
      for (let i = 0; i < segX; i++) edgeSamples.push({ bx: halfW - (i / segX) * (halfW * 2), bz: halfD });
      for (let i = 0; i < segZ; i++) edgeSamples.push({ bx: -halfW, bz: halfD - (i / segZ) * (halfD * 2) });

      const P = edgeSamples.length;
      const edgeHeights = new Float32Array(P);
      for (let p = 0; p < P; p++) {
        const mx = Math.max(0, Math.min(700, edgeSamples[p].bx * 10 + 350));
        const my = Math.max(0, Math.min(460, edgeSamples[p].bz * 10 + 230));
        edgeHeights[p] = mapToWorld(mx, my).wy;
      }

      const smooth = (e0, e1, v) => {
        const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
        return t * t * (3 - 2 * t);
      };

      const verts = new Float32Array((ringCount + 1) * P * 3);
      const uvs = new Float32Array((ringCount + 1) * P * 2);
      const indices = [];

      for (let r = 0; r <= ringCount; r++) {
        const dist = 158.0 * Math.pow(r / ringCount, 1.75);
        const blendEdge = Math.exp(-dist / 13.5);
        for (let p = 0; p < P; p++) {
          const { bx, bz } = edgeSamples[p];
          const wx = bx + (bx / halfW) * dist;
          const wz = bz + (bz / halfD) * dist;

          // Бесшовное продолжение реального Каспия на востоке и отрогов Главного Кавказского хребта на юге
          const isEdgeSea = edgeHeights[p] <= 0.065 && bx >= halfW - 0.15;
          const caspianCoast =
            37.8 + Math.sin(wz * 0.055) * 3.8 + smooth(-6.0, 18.0, wz) * 5.2;
          const seaDrop = isEdgeSea ? 1.0 : smooth(caspianCoast - 2.4, caspianCoast + 4.8, wx);
          const southMtn = smooth(21.0, 96.0, wz);
          const westFoot = smooth(-35.0, -98.0, wx);
          const ridgeWave =
            0.55 +
            0.35 * Math.sin(wx * 0.085 + 0.6) * Math.cos(wz * 0.072) +
            0.22 * Math.sin((wx + wz) * 0.14);
          let farH =
            0.34 +
            southMtn * (3.8 + 5.2 * Math.max(0, ridgeWave)) +
            westFoot * (1.2 + 2.0 * Math.max(0, ridgeWave)) +
            0.22 * Math.sin(wx * 0.11) * Math.cos(wz * 0.11);
          farH = isEdgeSea ? 0.04 : farH * (1.0 - seaDrop * 0.96) + seaDrop * 0.04;

          const wy = r === 0 ? edgeHeights[p] : isEdgeSea ? 0.04 : edgeHeights[p] * blendEdge + farH * (1.0 - blendEdge);
          const vIdx = r * P + p;
          verts[vIdx * 3] = wx;
          verts[vIdx * 3 + 1] = wy;
          verts[vIdx * 3 + 2] = wz;
          uvs[vIdx * 2] = wx * 0.02 + 0.5;
          uvs[vIdx * 2 + 1] = wz * 0.02 + 0.5;

          if (r < ringCount) {
            const next = (p + 1) % P;
            const i0 = r * P + p;
            const i1 = r * P + next;
            const o0 = (r + 1) * P + p;
            const o1 = (r + 1) * P + next;
            indices.push(i0, i1, o1, i0, o1, o0);
          }
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    };

    const initialPhase = latestPropsRef.current.seasonPhase || 'summer';

    const deskSurroundGeo = buildSeamlessSurroundGeo();
    const deskSurroundMat = createExtendedCaucasusSurroundMaterial({ pbrPack, edgeMap: null });
    const surroundUniforms = deskSurroundMat.userData.shaderUniforms;
    const deskSurround = new THREE.Mesh(deskSurroundGeo, deskSurroundMat);
    deskSurround.receiveShadow = true;
    scene.add(deskSurround);

    // 2. Ультрадетальный 3D-рельеф Дагестана и Кавказа NASA SRTM 30м (384x256 = 196 608 тр. + литологический GLSL PBR)
    const terrainGeo = new THREE.PlaneGeometry(70, 46, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    const terrainMeta = new Float32Array(posAttr.count * 4);

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const mx = vx * 10 + 350;
      const my = vz * 10 + 230;
      const w = mapToWorld(mx, my);
      posAttr.setY(i, w.wy);

      terrainMeta[i * 4] = Math.max(0.0, Math.min(1.0, (w.elev + 20) / 4180));
      terrainMeta[i * 4 + 1] = w.riverMask;
      terrainMeta[i * 4 + 2] = w.roadMask;
      terrainMeta[i * 4 + 3] = w.tpi ?? 0.5;
    }
    terrainGeo.setAttribute('aTerrainMeta', new THREE.BufferAttribute(terrainMeta, 4));
    terrainGeo.computeVertexNormals();

    // Выравниваем граничные нормали 70x46 и 0-го ряда окружения для идеально бесшовного освещения без складки
    const tNormAttr = terrainGeo.attributes.normal;
    const sNormAttr = deskSurroundGeo.attributes.normal;
    const perimeterMapIndices = [];
    for (let i = 0; i < segX; i++) perimeterMapIndices.push(i);
    for (let i = 0; i < segZ; i++) perimeterMapIndices.push(i * (segX + 1) + segX);
    for (let i = 0; i < segX; i++) perimeterMapIndices.push(segZ * (segX + 1) + (segX - i));
    for (let i = 0; i < segZ; i++) perimeterMapIndices.push((segZ - i) * (segX + 1));
    for (let p = 0; p < perimeterMapIndices.length; p++) {
      const ti = perimeterMapIndices[p];
      const nx = tNormAttr.getX(ti) + sNormAttr.getX(p);
      const ny = tNormAttr.getY(ti) + sNormAttr.getY(p);
      const nz = tNormAttr.getZ(ti) + sNormAttr.getZ(p);
      const len = Math.hypot(nx, ny, nz) || 1;
      tNormAttr.setXYZ(ti, nx / len, ny / len, nz / len);
      sNormAttr.setXYZ(p, nx / len, ny / len, nz / len);
    }
    tNormAttr.needsUpdate = true;
    sNormAttr.needsUpdate = true;

    const bumpTex = new THREE.CanvasTexture(createProceduralBumpCanvas());
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(9, 6);

    const terrainMat = createPhotorealCaucasusTerrainMaterial({
      summerMap: null,
      bumpMap: bumpTex,
      pbrPack
    });
    const terrainUniforms = terrainMat.userData.shaderUniforms;
    terrainUniforms.uSeasonMix.value =
      initialPhase === 'winter'
        ? 2.0
        : initialPhase === 'autumn'
        ? 1.0
        : initialPhase === 'spring'
        ? -1.0
        : 0.0;

    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    terrainMesh.userData = { kind: 'terrain' };
    scene.add(terrainMesh);

    // 2.5. Объёмные GLSL-реки Кавказа с преломлением русла, отражением неба и пенными порогами
    const riverMat = createPhotorealRiverMaterial({ pbrPack });
    riverMatRef = riverMat;
    if (pbrPack.skyEquirectTex?.image?.complete && pbrPack.skyEquirectTex?.image?.naturalWidth > 0) {
      riverMat.uniforms.uHasSky.value = 1.0;
    }
    const riversGroup = new THREE.Group();
    const riverGeos = [];
    CAUCASUS_RIVER_DEFS.forEach((rd) => {
      const rGeo = buildPhotorealRiverRibbonGeometry(rd.pts, rd.hw, 180);
      riverGeos.push(rGeo);
      const rMesh = new THREE.Mesh(rGeo, riverMat);
      riversGroup.add(rMesh);
    });
    scene.add(riversGroup);

    // 3. Многопородные леса Кавказа (2200+ InstancedMesh): восточные буки Ичкерии, горные сосны Дагестана,
    // пойменные рощи Терека/Сунжи, альпийский подлесок, слоистые известняковые утёсы и валуны речных порогов!
    const settlementClearings = [
      [410, 245],
      [255, 155],
      [145, 125],
      [325, 225],
      [495, 215],
      [425, 330],
      [545, 355],
      [215, 245],
      [495, 285],
      [585, 255],
      [192, 118],
      [315, 212],
      [304, 206],
      [388, 124],
      [492, 272],
      [68, 99],
      [84, 162],
      [395, 87],
      [512, 240]
    ];
    const isNearSettlement = (mx, my, minR = 11.5) =>
      settlementClearings.some(([sx, sy]) => Math.hypot(mx - sx, my - sy) < minR);

    // Густые восточно-буковые леса Чечни/Ичкерии и северных предгорий (внутренний куэстовый Дагестан остаётся открытым известняковым нагорьем!)
    const beechPositions = [];
    for (let i = 0; i < 2100 && beechPositions.length < 940; i++) {
      const mx = 44 + ((i * 73 + Math.floor(i / 9) * 31 + (i % 7) * 5) % 480);
      const my = 76 + ((i * 47 + Math.floor(i / 11) * 23 + (i % 5) * 7) % 224);
      const inHumidBelt = mx < 342 || (my < 158 && mx < 515);
      if (!inHumidBelt) continue;
      const w = mapToWorld(mx, my);
      const effSlope = Math.max(w.terr.slopeDeg, w.meshSlopeDeg || 0);
      if (
        w.elev > 220 &&
        w.elev < (mx < 342 ? 2020 : 1220) &&
        effSlope < 32 &&
        w.riverMask < 0.24 &&
        w.roadMask < 0.40 &&
        !isNearSettlement(mx, my, 12.5)
      ) {
        beechPositions.push({
          wx: w.wx,
          wy: w.wy,
          wz: w.wz,
          scale: 0.44 + (i % 6) * 0.075,
          tintSeed: (i * 19) % 100
        });
      }
    }

    // Горная кавказская сосна Коха: естественные компактные рощи на северных уступах (внутренние куэсты Дагестана остаются открытыми!)
    const pinePositions = [];
    for (let i = 0; i < 2100 && pinePositions.length < 340; i++) {
      const mx = 195 + ((i * 89 + Math.floor(i / 7) * 29) % 455);
      const my = 104 + ((i * 59 + Math.floor(i / 8) * 19) % 268);
      // Кластерная мозаика сосновых рощ (Верхний Гуниб, северные лощины хребтов) вместо равномерной россыпи по всем известняковым плато!
      const groveCluster = Math.sin(mx * 0.052 + 0.8) * Math.cos(my * 0.058 - 0.4);
      if (mx > 348 && groveCluster < 0.24) continue;
      const w = mapToWorld(mx, my);
      const effSlope = Math.max(w.terr.slopeDeg, w.meshSlopeDeg || 0);
      if (
        w.elev > 1180 &&
        w.elev < 2520 &&
        effSlope < 34 &&
        w.riverMask < 0.22 &&
        w.roadMask < 0.40 &&
        !isNearSettlement(mx, my, 12.5)
      ) {
        pinePositions.push({
          wx: w.wx,
          wy: w.wy,
          wz: w.wz,
          scale: 0.46 + (i % 5) * 0.088,
          tintSeed: (i * 13) % 100
        });
      }
    }

    // Пойменные рощи вдоль Терека, Сунжи и нижнего Аргуна (строго выше уровня Каспия и только на пологих берегах!)
    const riparianPositions = [];
    for (let i = 0; i < 820 && riparianPositions.length < 220; i++) {
      const mx = 24 + ((i * 61 + Math.floor(i / 6) * 17) % 585);
      const my = 18 + ((i * 29 + Math.floor(i / 5) * 13) % 94);
      const w = mapToWorld(mx, my);
      const effSlope = Math.max(w.terr.slopeDeg, w.meshSlopeDeg || 0);
      if (
        w.elev > 25 &&
        w.riverMask > 0.16 &&
        w.riverMask < 0.50 &&
        effSlope < 24 &&
        w.roadMask < 0.45 &&
        !isNearSettlement(mx, my, 9.5)
      ) {
        riparianPositions.push({
          wx: w.wx,
          wy: w.wy,
          wz: w.wz,
          scale: 0.38 + (i % 4) * 0.068,
          tintSeed: (i * 23) % 100
        });
      }
    }

    // Горный подлесок (кавказский рододендрон и папоротник строго на пологих лесных опушках — 0 кустов на отвесных стенах каньонов!)
    const undergrowthPositions = [];
    for (let i = 0; i < 1450 && undergrowthPositions.length < 360; i++) {
      const mx = 52 + ((i * 97 + Math.floor(i / 7) * 37 + (i % 5) * 11) % 540);
      const my = 72 + ((i * 53 + Math.floor(i / 9) * 29) % 256);
      const w = mapToWorld(mx, my);
      const effSlope = Math.max(w.terr.slopeDeg, w.meshSlopeDeg || 0);
      const inGreenNiche = mx < 348 || (my < 162 && mx < 510);
      if (
        inGreenNiche &&
        w.elev > 220 &&
        w.elev < 1980 &&
        effSlope < 22 &&
        w.riverMask < 0.24 &&
        w.roadMask < 0.44 &&
        !isNearSettlement(mx, my, 10.5)
      ) {
        undergrowthPositions.push({
          wx: w.wx,
          wy: w.wy,
          wz: w.wz,
          scale: 0.36 + (i % 5) * 0.085,
          tintSeed: (i * 31) % 100
        });
      }
    }

    // Скульптурные слоистые известняковые утёсы на крутых обрывах куэст (строго ниже снеговой линии и с глубоким заглублением!)
    const boulderPositions = [];
    for (let i = 0; i < 820 && boulderPositions.length < 280; i++) {
      const mx = 70 + ((i * 113 + Math.floor(i / 5) * 19) % 575);
      const my = 96 + ((i * 67 + Math.floor(i / 6) * 37) % 305);
      const w = mapToWorld(mx, my);
      const effSlope = Math.max(w.terr.slopeDeg, w.meshSlopeDeg || 0);
      if (
        w.elev > 620 &&
        w.elev < 2520 &&
        effSlope >= 22 &&
        effSlope <= 36 &&
        w.riverMask < 0.10 &&
        w.roadMask < 0.32 &&
        !isNearSettlement(mx, my, 10.5)
      ) {
        boulderPositions.push({
          wx: w.wx,
          wy: w.wy,
          wz: w.wz,
          scale: 0.38 + (i % 5) * 0.13,
          rot: i * 1.37
        });
      }
    }

    // Мокрые речные валуны и V-образные пенистые буруны строго в руслах реальных 7 рек Дагестана и Чечни (с отступом от всех мостов!)
    const initialBridgeDefs =
      latestPropsRef.current.riverBridges && latestPropsRef.current.riverBridges.length > 0
        ? latestPropsRef.current.riverBridges
        : [
            { id: 'bridge_sunzha_goyta', riverId: 'sunzha', x: 68, y: 99 },
            { id: 'bridge_chanty_argun', riverId: 'argun', x: 84, y: 162 },
            { id: 'bridge_salatau_sulak', riverId: 'andi_koisu', x: 395, y: 87 },
            { id: 'bridge_salty_karakoysu', riverId: 'kara_koisu', x: 512, y: 240 }
          ];
    const bridgeAvoidPts = initialBridgeDefs.map((br) => {
      const sn = snapBridgeToRiverChannel(br.x, br.y, br.riverId, br.id);
      return { wx: sn.wx, wz: sn.wz, r: 2.35 };
    });
    const riverRapidPoints = sampleCaucasusRiverRapidPoints(CAUCASUS_RIVER_DEFS, {
      avoidWorldPts: bridgeAvoidPts
    });

    // Подбираем лучшие обзорные точки для пресета «🌲 Природа и Реки» строго по реальным порогам Сулакского каньона и Аргуна
    const pickRapidShowcase = (riverId, targetProg) => {
      let best = null;
      let bestScore = Infinity;
      riverRapidPoints.forEach((rp) => {
        if (rp.riverId !== riverId) return;
        const sc = Math.abs(rp.prog - targetProg);
        if (sc < bestScore) {
          bestScore = sc;
          best = rp;
        }
      });
      return best || { ...mapToWorld(422, 118), flowYaw: 2.76 };
    };
    const andiKoisuRapidSpot = pickRapidShowcase('andi_koisu', 0.66);
    const argunRapidSpot = pickRapidShowcase('argun', 0.48);

    const avoidShowcaseWorld = [
      ...settlementClearings.map(([mx, my]) => mapToWorld(mx, my)),
      mapToWorld(272, 204),
      mapToWorld(432, 174),
      mapToWorld(192, 118)
    ];
    let forestCliffShowcaseSpot = mapToWorld(278, 178);
    let bestForestScore = -1;
    boulderPositions.forEach((bp) => {
      if (bp.wy > 3.15 || bp.wy < 0.75) return; // зелёный горно-лесной пояс (ниже снега, выше равнины)
      const wProbe = mapToWorld(bp.wx * 10 + 350, bp.wz * 10 + 230);
      if (wProbe.riverMask > 0.10 || wProbe.terr.slopeDeg > 36) return;
      if (avoidShowcaseWorld.some((a) => Math.hypot(bp.wx - a.wx, bp.wz - a.wz) < 5.2)) return;
      let nBeech = 0;
      let nPine = 0;
      let nBush = 0;
      let nRock = 0;
      for (let i = 0; i < beechPositions.length; i++) {
        if (Math.hypot(beechPositions[i].wx - bp.wx, beechPositions[i].wz - bp.wz) < 4.5) nBeech++;
      }
      for (let i = 0; i < pinePositions.length; i++) {
        if (Math.hypot(pinePositions[i].wx - bp.wx, pinePositions[i].wz - bp.wz) < 4.5) nPine++;
      }
      for (let i = 0; i < undergrowthPositions.length; i++) {
        if (Math.hypot(undergrowthPositions[i].wx - bp.wx, undergrowthPositions[i].wz - bp.wz) < 4.5) nBush++;
      }
      for (let i = 0; i < boulderPositions.length; i++) {
        if (Math.hypot(boulderPositions[i].wx - bp.wx, boulderPositions[i].wz - bp.wz) < 4.2) nRock++;
      }
      if (nBeech >= 1 && nPine >= 1) {
        const sc =
          Math.min(nBeech, 7) * 3.2 +
          Math.min(nPine, 7) * 3.0 +
          Math.min(nBush, 5) * 2.0 +
          Math.min(nRock, 4) * 2.2;
        if (sc > bestForestScore) {
          bestForestScore = sc;
          forestCliffShowcaseSpot = { wx: bp.wx, wy: bp.wy, wz: bp.wz };
        }
      }
    });

    const allBroadleaf = [...beechPositions, ...riparianPositions];

    // Эталонные ботанические леса Кавказа (Кавказский грецкий орех + Кавказский кедр, 1024² PBR + Normal + SSS + снег по лапам)
    const tableWalnutItems = allBroadleaf.map((tp, idx) => {
      const sc = tp.scale * 0.76;
      return {
        x: tp.wx,
        y: tp.wy - 0.09,
        z: tp.wz,
        scaleX: sc * 1.04,
        scaleY: sc * (0.96 + (idx % 3) * 0.05),
        scaleZ: sc * 1.04,
        rotX: ((idx % 3) - 1) * 0.032,
        rotY: idx * 0.95,
        rotZ: (((idx + 1) % 3) - 1) * 0.032,
        tintSeed: tp.tintSeed
      };
    });
    const tableCedarItems = pinePositions.map((pp, idx) => {
      const sc = pp.scale * 0.84;
      return {
        x: pp.wx,
        y: pp.wy - 0.09,
        z: pp.wz,
        scaleX: sc * 0.96,
        scaleY: sc * (0.96 + (idx % 3) * 0.10),
        scaleZ: sc * 0.96,
        rotX: ((idx % 3) - 1) * 0.028,
        rotY: idx * 0.73,
        rotZ: 0,
        tintSeed: pp.tintSeed
      };
    });
    const heroForestPack = createCaucasusHeroForestPack({
      cedarItems: tableCedarItems,
      walnutItems: tableWalnutItems,
      lod: 'table',
      variantCount: devProfile.isMobile ? 2 : 3,
      windStrength: 0.024,
      sunDirection: sunLight.position.clone().normalize(),
      castShadow: true,
      receiveShadow: true,
      useCustomDepth: !devProfile.isMobile,
      seasonPhase: initialPhase
    });

    // Эталонный подлесок Кавказа (3D-розетки папоротника в долинах + глянцевый рододендрон на горных уступах)
    const tableFernItems = [];
    const tableRhodoItems = [];
    undergrowthPositions.forEach((up, idx) => {
      const sc = up.scale * 0.86;
      const item = {
        x: up.wx,
        y: up.wy - 0.05,
        z: up.wz,
        scaleX: sc * 1.08,
        scaleY: sc * 0.96,
        scaleZ: sc * 1.08,
        rotY: idx * 1.21,
        tintSeed: up.tintSeed
      };
      if (up.wy > 3.2 || idx % 3 === 0) tableRhodoItems.push(item);
      else tableFernItems.push(item);
    });
    const heroUndergrowthPack = createCaucasusHeroUndergrowthPack({
      fernItems: tableFernItems,
      rhododendronItems: tableRhodoItems,
      lod: 'table',
      variantCount: devProfile.isMobile ? 2 : 3,
      windStrength: 0.018,
      sunDirection: sunLight.position.clone().normalize(),
      castShadow: false,
      receiveShadow: true,
      seasonPhase: initialPhase
    });

    // Скульптурные кавказские колотые известняковые скалы и валуны (Triplanar PBR + островковой мох + зимний снег!)
    const tableOutcropItems = [];
    const tableBoulderItems = [];
    const tableCragItems = [];
    boulderPositions.forEach((bp, idx) => {
      const entry = {
        x: bp.wx,
        y: bp.wy - 0.22 * bp.scale,
        z: bp.wz,
        scaleX: bp.scale * 1.08,
        scaleY: bp.scale * 0.84,
        scaleZ: bp.scale * 0.94,
        rotX: Math.sin(bp.rot) * 0.10,
        rotY: bp.rot,
        rotZ: Math.cos(bp.rot) * 0.08,
        tintSeed: idx
      };
      if (idx % 2 === 0 || bp.wy > 4.2) tableOutcropItems.push(entry);
      else tableBoulderItems.push(entry);
    });
    const tableClearingWorld = settlementClearings.map(([mx, my]) => mapToWorld(mx, my));
    const maxTableCanyonCrags = devProfile.isMobile ? 52 : 108;
    const maxTableBankBoulders = devProfile.isMobile ? 28 : 56;
    let tableCanyonCragsCount = 0;
    let tableBankBouldersCount = 0;
    for (let gz = -16.0; gz <= 20.5; gz += 2.2) {
      for (let gx = -31.0; gx <= 31.0; gx += 2.2) {
        const seed = Math.abs(Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453);
        const frac = seed - Math.floor(seed);
        const jx = gx + (frac - 0.5) * 1.1;
        const jz = gz + (((seed * 1.73) % 1) - 0.5) * 1.1;
        const wProbe = mapToWorld(jx * 10 + 350, jz * 10 + 230);
        let nearTown = false;
        for (let t = 0; t < tableClearingWorld.length; t++) {
          if (Math.hypot(jx - tableClearingWorld[t].wx, jz - tableClearingWorld[t].wz) < 2.3) {
            nearTown = true;
            break;
          }
        }
        if (nearTown) continue;

        const hx =
          (mapToWorld((jx + 0.6) * 10 + 350, jz * 10 + 230).wy -
            mapToWorld((jx - 0.6) * 10 + 350, jz * 10 + 230).wy) /
          1.2;
        const hz =
          (mapToWorld(jx * 10 + 350, (jz + 0.6) * 10 + 230).wy -
            mapToWorld(jx * 10 + 350, (jz - 0.6) * 10 + 230).wy) /
          1.2;
        const grad = Math.hypot(hx, hz);

        if (
          tableCanyonCragsCount < maxTableCanyonCrags &&
          jz > -11.5 &&
          grad >= 0.34 &&
          wProbe.wy >= 1.25 &&
          wProbe.wy <= 6.8 &&
          wProbe.riverMask < 0.35
        ) {
          tableCanyonCragsCount += 1;
          const entry = {
            x: jx,
            y: wProbe.wy - 0.24,
            z: jz,
            scaleX: 0.85 + frac * 0.60,
            scaleY: 0.65 + ((seed * 2.13) % 1) * 0.53,
            scaleZ: 0.75 + ((seed * 3.07) % 1) * 0.50,
            rotX: 0.08,
            rotY: Math.atan2(hx, hz) + (frac - 0.5) * 0.45,
            rotZ: 0.05,
            tintSeed: tableCanyonCragsCount + 90
          };
          if (tableCanyonCragsCount % 2 === 0) tableOutcropItems.push(entry);
          else tableCragItems.push(entry);
        } else if (
          tableBankBouldersCount < maxTableBankBoulders &&
          wProbe.riverMask >= 0.26 &&
          wProbe.riverMask <= 0.68 &&
          wProbe.wy >= 0.16 &&
          wProbe.wy <= 4.5
        ) {
          tableBankBouldersCount += 1;
          const bSc = 0.24 + frac * 0.28;
          tableBoulderItems.push({
            x: jx,
            y: wProbe.wy - 0.10,
            z: jz,
            scaleX: bSc * 1.15,
            scaleY: bSc * 0.78,
            scaleZ: bSc * 1.02,
            rotX: 0.04,
            rotY: frac * Math.PI * 2,
            rotZ: 0.04,
            tintSeed: tableBankBouldersCount + 190
          });
        }
      }
    }
    const heroRocksPack = createCaucasusHeroRocksPack({
      outcropItems: tableOutcropItems,
      boulderItems: tableBoulderItems,
      cragItems: tableCragItems,
      lod: 'table',
      variantCount: devProfile.isMobile ? 2 : 3,
      mossAmount: 0.30,
      triplanarScale: 0.82,
      castShadow: true,
      receiveShadow: true,
      seasonPhase: initialPhase
    });

    const riverBoulderGeo = createRiverRapidBoulderGeometry();
    const riverBoulderMat = new THREE.MeshStandardMaterial({
      color: '#868e93',
      map: pbrPack.rockDiff,
      normalMap: pbrPack.rockNor,
      normalScale: new THREE.Vector2(0.86, 0.86),
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.08
    });
    const riverBoulderInstanced = new THREE.InstancedMesh(
      riverBoulderGeo,
      riverBoulderMat,
      Math.max(1, riverRapidPoints.length)
    );
    riverBoulderInstanced.castShadow = false;
    riverBoulderInstanced.receiveShadow = true;

    const riverFoamWakeGeo = createRiverBoulderFoamWakeGeometry();
    const riverFoamWakeMat = createRiverBoulderFoamWakeMaterial();
    const riverFoamWakeInstanced = new THREE.InstancedMesh(
      riverFoamWakeGeo,
      riverFoamWakeMat,
      Math.max(1, riverRapidPoints.length)
    );
    riverFoamWakeInstanced.userData.excludeFromGtao = true;
    riverFoamWakeInstanced.renderOrder = 2;

    const dummy = new THREE.Object3D();

    riverRapidPoints.forEach((rp, idx) => {
      // Мокрый речной валун уверенно выступает над поверхностью бурной воды (не накрывается пеной!)
      dummy.rotation.order = 'XYZ';
      dummy.position.set(rp.wx, rp.wy + 0.03 * rp.scale, rp.wz);
      dummy.scale.set(rp.scale * 1.15, rp.scale * 1.05, rp.scale * 1.02);
      dummy.rotation.set(0, rp.flowYaw + (idx % 5) * 0.42, 0);
      dummy.updateMatrix();
      riverBoulderInstanced.setMatrixAt(idx, dummy.matrix);

      // Пенный V-бурун строго наклонён по продольному уклону русла (slopePitch) и никогда не выходит за берега!
      const wSc = rp.scale * (0.78 + rp.rapids * 0.34);
      dummy.rotation.order = 'YXZ';
      dummy.position.set(rp.wx, rp.wy + 0.012, rp.wz);
      dummy.scale.set(wSc, 1.0, wSc * (0.95 + rp.rapids * 0.32));
      dummy.rotation.set(rp.slopePitch || 0, rp.flowYaw, 0);
      dummy.updateMatrix();
      riverFoamWakeInstanced.setMatrixAt(idx, dummy.matrix);
    });
    dummy.rotation.order = 'XYZ';

    // Сезонная палитра эталонных лесов, подлеска и слоистых скал (Весна / Лето / Золотая осень / Зима со снегом)
    const applySeasonalFoliagePalette = (phase) => {
      heroForestPack.setSeasonPhase(phase);
      heroUndergrowthPack.setSeasonPhase(phase);
      heroRocksPack.setSeasonPhase(phase);

      terrainUniforms.uSeasonMix.value =
        phase === 'winter' ? 2.0 : phase === 'autumn' ? 1.0 : phase === 'spring' ? -1.0 : 0.0;
      riverMat.uniforms.uSeasonMix.value = terrainUniforms.uSeasonMix.value;
      surroundUniforms.uSeasonMix.value = terrainUniforms.uSeasonMix.value;
    };
    applySeasonalFoliagePalette(initialPhase);

    scene.add(
      heroForestPack.group,
      heroUndergrowthPack.group,
      heroRocksPack.group,
      riverBoulderInstanced,
      riverFoamWakeInstanced
    );

    // 3.4. Альпийские луга и полевые цветы на долинах и плато 3D-стола Кавказа
    const tableSettlementW = settlementClearings.map(([mx, my]) => mapToWorld(mx, my));
    const tableMeadow = scatterGrassMeadow({
      sampleHeightAt: (wx, wz) => mapToWorld(wx * 10 + 350, wz * 10 + 230).wy,
      halfW: 32.5,
      halfD: 21.5,
      count: 14500,
      minY: 0.26,
      maxY: 2.65,
      maxGradient: 0.42,
      scaleMin: 0.24,
      scaleMax: 0.44,
      dryness: 0.28,
      flowerRatio: 0.05,
      seed: 19,
      windStrength: 0.75,
      isMobile: devProfile.isMobileGPU,
      exclude: (wx, wz) => {
        if (wz < -21.5) return true;
        const wProbe = mapToWorld(wx * 10 + 350, wz * 10 + 230);
        if (wProbe.riverMask > 0.22 || wProbe.roadMask > 0.32) return true;
        for (let i = 0; i < tableSettlementW.length; i++) {
          const sw = tableSettlementW[i];
          if (Math.hypot(wx - sw.wx, wz - sw.wz) < 2.2) return true;
        }
        return false;
      }
    });
    tableMeadow.group.visible = initialPhase !== 'winter';
    scene.add(tableMeadow.group);

    // 3.4b. Мшистые каменные осыпи у подножия крутых горных куэст Дагестана и Чечни
    const tableScree = scatterMossyScreeTalus({
      sampleHeightAt: (wx, wz) => mapToWorld(wx * 10 + 350, wz * 10 + 230).wy,
      halfW: 32.0,
      halfD: 20.0,
      count: 340,
      minY: 1.0,
      maxY: 5.2,
      minGradient: 0.3,
      maxGradient: 0.82,
      scaleMin: 0.34,
      scaleMax: 0.72,
      seed: 89,
      pbrPack,
      isMobile: devProfile.isMobileGPU,
      exclude: (wx, wz) => {
        if (wz < -11.2) return true;
        const wProbe = mapToWorld(wx * 10 + 350, wz * 10 + 230);
        if (wProbe.riverMask > 0.16) return true;
        for (let i = 0; i < tableSettlementW.length; i++) {
          const sw = tableSettlementW[i];
          if (Math.hypot(wx - sw.wx, wz - sw.wz) < 2.4) return true;
        }
        return false;
      }
    });
    scene.add(tableScree.mesh);

    // 3.4c. Искрящиеся брызги и водяная пыль над бурными порогами Койсу, Аргуна, Сунжи и Терека (1 draw call)
    const tableSprayEmitters = riverRapidPoints
      .filter((rp, idx) => (rp.rapids ?? 0.5) > 0.32 && idx % 2 === 0)
      .slice(0, 52)
      .map((rp) => ({
        x: rp.wx,
        y: rp.wy + 0.04,
        z: rp.wz,
        vx: Math.sin(rp.flowYaw || 0) * (0.3 + (rp.rapids ?? 0.5) * 0.35),
        vz: Math.cos(rp.flowYaw || 0) * (0.3 + (rp.rapids ?? 0.5) * 0.35),
        intensity: (rp.rapids ?? 0.6) * Math.max(0.7, rp.scale || 1.0)
      }));
    const tableRiverSpray = createRiverSpraySplashSystem({
      emitters: tableSprayEmitters,
      dropletsPerEmitter: 8,
      dropletSize: 0.125,
      maxLift: 0.48,
      spread: 0.24,
      isMobile: devProfile.isMobileGPU
    });
    scene.add(tableRiverSpray.mesh);

    // 3.4d. Лёгкий дымок из очагов мирных горных саклей Имамата (обновляется динамически в syncStaticStructures)
    const tableHearthSmoke = createHearthSmokeSystem({
      chimneys: [],
      maxChimneys: 48,
      puffsPerChimney: 8,
      baseScale: 0.38,
      riseHeight: 2.45,
      windX: 0.72,
      windZ: 0.28,
      speed: 0.19,
      opacity: 0.50
    });
    scene.add(tableHearthSmoke.mesh);

    // 3.5. Двухъярусная слоистая дымка в глубоких речных теснинах Койсу, Аргуна и Ичкерии (строго ниже порога Bloom)
    const mistTex = createLayeredValleyMistTexture();
    const valleyMistGroup = new THREE.Group();
    valleyMistGroup.userData.excludeFromGtao = true;
    const mistGeo = new THREE.PlaneGeometry(9.4, 5.2);
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      color: '#cfe0ef',
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mistAnchors = [
      [181, 215, 0.34, 1.0],
      [172, 152, 0.36, 1.0],
      [382, 222, 0.38, 1.05],
      [408, 156, 0.34, 0.95],
      [458, 232, 0.38, 1.1],
      [448, 172, 0.36, 1.0],
      [508, 238, 0.4, 1.05],
      [356, 290, 0.38, 1.15],
      [212, 184, 0.92, 1.18],
      [285, 228, 0.88, 1.1],
      [395, 190, 0.96, 1.15],
      [432, 260, 0.92, 1.2],
      [482, 205, 0.95, 1.12],
      [536, 268, 0.98, 1.15],
      [318, 264, 0.9, 1.08],
      [246, 210, 0.94, 1.16]
    ];
    mistAnchors.forEach(([mx, my, yOff, sMult], idx) => {
      const { wx, wy, wz } = mapToWorld(mx, my);
      const mPlane = new THREE.Mesh(mistGeo, mistMat);
      mPlane.rotation.x = -Math.PI / 2;
      mPlane.rotation.z = idx * 0.62;
      mPlane.scale.setScalar(sMult);
      mPlane.position.set(wx, wy + yOff, wz);
      mPlane.userData = { baseX: wx, baseZ: wz, phase: idx * 1.15, excludeFromGtao: true };
      valleyMistGroup.add(mPlane);
    });
    scene.add(valleyMistGroup);

    // 4. Слои сцены: статические укрепления и террасные аулы (сакли), войска (60 FPS), маршруты и эффекты боя
    const staticLayer = new THREE.Group();
    const mobileLayer = new THREE.Group();
    const routeLayer = new THREE.Group();
    const fxLayer = new THREE.Group();
    const eaglesGroup = new THREE.Group();
    scene.add(staticLayer, mobileLayer, routeLayer, fxLayer, eaglesGroup);

    // 9 ультра-детализированных кавказских беркутов (Aquila chrysaetos) с поштучно вылепленными 3D-перьями (доступен клик по любому орлу!)
    const eaglePickables = [];
    [
      { cx: 4.5, cz: -1.8, rx: 5.2, rz: 4.0, baseAlt: 8.6, altAmp: 0.68, omega: 0.33, dir: 1, driftRadius: 0.85, phase: 0.35, flapPeriod: 9.2, scale: 1.14 },
      { cx: 5.2, cz: -1.3, rx: 5.7, rz: 4.4, baseAlt: 9.05, altAmp: 0.62, omega: 0.33, dir: 1, driftRadius: 0.8, phase: 0.92, flapPeriod: 9.8, scale: 1.04 },
      { cx: -11.5, cz: -2.4, rx: 6.2, rz: 4.6, baseAlt: 9.1, altAmp: 0.76, omega: 0.31, dir: -1, driftRadius: 1.1, phase: 1.8, flapPeriod: 8.8, scale: 1.12 },
      { cx: -10.6, cz: -1.9, rx: 6.6, rz: 4.9, baseAlt: 9.55, altAmp: 0.7, omega: 0.31, dir: -1, driftRadius: 1.0, phase: 2.38, flapPeriod: 9.6, scale: 1.02 },
      { cx: 9.6, cz: 3.6, rx: 5.8, rz: 4.3, baseAlt: 9.9, altAmp: 0.75, omega: 0.29, dir: 1, driftRadius: 1.05, phase: 2.9, flapPeriod: 10.2, scale: 1.1 },
      { cx: 14.2, cz: 5.8, rx: 5.4, rz: 4.1, baseAlt: 10.3, altAmp: 0.72, omega: 0.33, dir: -1, driftRadius: 0.95, phase: 4.1, flapPeriod: 9.4, scale: 1.06 },
      { cx: -16.0, cz: 8.8, rx: 6.6, rz: 4.9, baseAlt: 11.1, altAmp: 0.84, omega: 0.27, dir: 1, driftRadius: 1.2, phase: 5.0, flapPeriod: 10.6, scale: 1.14 },
      { cx: -1.6, cz: 4.6, rx: 5.5, rz: 4.2, baseAlt: 9.5, altAmp: 0.68, omega: 0.32, dir: -1, driftRadius: 0.95, phase: 6.1, flapPeriod: 9.2, scale: 1.06 },
      { cx: 11.8, cz: -4.2, rx: 5.3, rz: 4.0, baseAlt: 9.2, altAmp: 0.66, omega: 0.3, dir: 1, driftRadius: 0.9, phase: 4.8, flapPeriod: 9.5, scale: 1.08 }
    ].forEach((cfg, eagleIdx) => {
      const eagle = createPhotorealGoldenEagleInstance({ scale: cfg.scale, castShadow: true });
      eagle.userData.flightCfg = cfg;
      eagle.traverse((ch) => {
        if (ch.isMesh) {
          ch.userData = { kind: 'eagle', eagleIdx };
          eaglePickables.push(ch);
        }
      });
      updatePhotorealGoldenEagle(eagle, 0);
      eaglesGroup.add(eagle);
    });

    // Материал светящихся окон саклей (динамически зажигается на закате и ночью — 0 лишних геометрий)
    const sharedSaklyaWinMat = new THREE.MeshStandardMaterial({
      color: '#231c16',
      emissive: '#f59e0b',
      emissiveIntensity: 0.0,
      roughness: 0.45
    });

    // Деликатные тактические кольца выбора (тонкая латунная/изумрудная/алая насечка вместо грубых плоских кругов)
    const sharedCapitalHaloGeo = new THREE.RingGeometry(1.62, 1.78, 48);
    const sharedNaibHaloGeo = new THREE.RingGeometry(1.32, 1.46, 44);
    const sharedBeaconHaloGeo = new THREE.RingGeometry(0.68, 0.84, 32);
    const sharedObeliskGeo = new THREE.ConeGeometry(0.28, 1.25, 4);

    // Маршрутная лента с предвыделенным GPU-буфером (0 аллокаций на кадр!) + пульсирующее кольцо перевала
    const MAX_ROUTE_PTS = 32;
    const activeRoutePositions = new Float32Array(MAX_ROUTE_PTS * 3);
    const activeRoutePosAttr = new THREE.BufferAttribute(activeRoutePositions, 3);
    activeRoutePosAttr.setUsage(THREE.DynamicDrawUsage);
    const activeRouteGeo = new THREE.BufferGeometry();
    activeRouteGeo.setAttribute('position', activeRoutePosAttr);
    activeRouteGeo.setDrawRange(0, 0);
    const activeRouteLine = new THREE.Line(
      activeRouteGeo,
      new THREE.LineBasicMaterial({ color: '#34d399', transparent: true, opacity: 0.92 })
    );
    activeRouteLine.visible = false;
    const routeTargetBeaconGeo = new THREE.RingGeometry(0.52, 0.78, 32);
    const routeTargetBeaconMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
      depthWrite: false
    });
    const routeTargetBeacon = new THREE.Mesh(routeTargetBeaconGeo, routeTargetBeaconMat);
    routeTargetBeacon.rotation.x = -Math.PI / 2;
    routeTargetBeacon.visible = false;

    // Интерактивный 3D-превью марша и тактический прицел при наведении курсора (Total War / Civ VI)
    const HOVER_ARC_PTS = 22;
    const hoverArcPositions = new Float32Array(HOVER_ARC_PTS * 3);
    const hoverArcPosAttr = new THREE.BufferAttribute(hoverArcPositions, 3);
    hoverArcPosAttr.setUsage(THREE.DynamicDrawUsage);
    const hoverArcGeo = new THREE.BufferGeometry();
    hoverArcGeo.setAttribute('position', hoverArcPosAttr);
    hoverArcGeo.setDrawRange(0, 0);
    const hoverArcMat = new THREE.LineBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.8
    });
    const hoverArcLine = new THREE.Line(hoverArcGeo, hoverArcMat);
    hoverArcLine.visible = false;

    const hoverReticleGeo = new THREE.RingGeometry(0.42, 0.64, 28);
    const hoverReticleMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false
    });
    const hoverReticleMesh = new THREE.Mesh(hoverReticleGeo, hoverReticleMat);
    hoverReticleMesh.rotation.x = -Math.PI / 2;
    hoverReticleMesh.visible = false;

    routeLayer.add(activeRouteLine, routeTargetBeacon, hoverArcLine, hoverReticleMesh);

    // =========================================================================
    // СПРИНТ 6: СЛОЙ РАЗВЕДКИ — 3D-СТРЕЛКИ НАМЕРЕНИЙ ГЕНЕРАЛОВ РИ, ТУМАН ВОЙНЫ И КУНАКИ
    // =========================================================================
    const intelLayer = new THREE.Group();
    intelLayer.userData.excludeFromGtao = true;
    scene.add(intelLayer);

    const aiIntentGroup = new THREE.Group();
    aiIntentGroup.userData.excludeFromGtao = true;
    const fogOfWarGroup = new THREE.Group();
    fogOfWarGroup.userData.excludeFromGtao = true;
    const kunakReconGroup = new THREE.Group();
    kunakReconGroup.userData.excludeFromGtao = true;
    intelLayer.add(aiIntentGroup, fogOfWarGroup, kunakReconGroup);

    // Мягкая текстура плотного горного тумана войны за северными перевалами
    const fogCloudCanvas = document.createElement('canvas');
    fogCloudCanvas.width = 128;
    fogCloudCanvas.height = 128;
    const fCtx = fogCloudCanvas.getContext('2d');
    const fGrad = fCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
    fGrad.addColorStop(0.0, 'rgba(20, 31, 48, 0.94)');
    fGrad.addColorStop(0.42, 'rgba(38, 54, 78, 0.72)');
    fGrad.addColorStop(0.75, 'rgba(71, 92, 118, 0.28)');
    fGrad.addColorStop(1.0, 'rgba(100, 116, 139, 0.0)');
    fCtx.fillStyle = fGrad;
    fCtx.fillRect(0, 0, 128, 128);
    const fogCloudTex = new THREE.CanvasTexture(fogCloudCanvas);
    fogCloudTex.colorSpace = THREE.SRGBColorSpace;

    const sharedFogPlaneGeo = new THREE.PlaneGeometry(1, 1);
    const sharedIntentPulseGeo = new THREE.SphereGeometry(0.2, 8, 8);
    const sharedIntentTargetRingGeo = new THREE.RingGeometry(1.45, 1.88, 36);
    const sharedKunakOrbGeo = new THREE.OctahedronGeometry(0.3, 0);
    const sharedKunakRingGeo = new THREE.RingGeometry(0.75, 0.96, 28);
    const sharedReconRadiusGeo = new THREE.RingGeometry(0.95, 1.0, 48);

    const aiIntentDisposables = [];
    const aiIntentAnimItems = [];
    const kunakDisposables = [];
    const fogPassRegistry = new Map();
    let lastIntentSig = '';
    let lastKunakSig = '';
    const intentLabels = [];

    const clearGroupDisposables = (grp, arr) => {
      while (grp.children.length > 0) {
        grp.remove(grp.children[0]);
      }
      while (arr.length > 0) {
        const d = arr.pop();
        if (d && typeof d.dispose === 'function') d.dispose();
      }
    };

    const syncIntelOverlays = () => {
      const p = latestPropsRef.current;
      const intel = p.reconIntel;
      const showOn = Boolean(p.showIntelOverlay3D);
      const vectors = intel?.vectors || [];
      const intentSig = [
        showOn ? 1 : 0,
        vectors
          .map(
            (v) =>
              `${v.id}:${Math.round(v.fromX)},${Math.round(v.fromY)}->${Math.round(v.toX)},${Math.round(v.toY)}:${v.turnsUntilStrike}:${v.urgency}:${v.supplyCut ? 1 : 0}`
          )
          .join('|')
      ].join('#');

      if (intentSig !== lastIntentSig) {
        lastIntentSig = intentSig;
        clearGroupDisposables(aiIntentGroup, aiIntentDisposables);
        aiIntentAnimItems.length = 0;
        intentLabels.length = 0;

        if (showOn) {
          vectors.forEach((v, vIdx) => {
            const pts = [];
            const segs = 18;
            const startW = mapToWorld(v.fromX, v.fromY);
            const endW = mapToWorld(v.toX, v.toY);
            const distW = Math.hypot(endW.wx - startW.wx, endW.wz - startW.wz);
            const arcLift = Math.min(4.2, Math.max(1.6, distW * 0.16));

            for (let s = 0; s <= segs; s++) {
              const u = s / segs;
              const mx = v.fromX + (v.toX - v.fromX) * u;
              const my = v.fromY + (v.toY - v.fromY) * u;
              const w = mapToWorld(mx, my);
              const elev = w.wy + 0.95 + Math.sin(u * Math.PI) * arcLift;
              pts.push(new THREE.Vector3(w.wx, elev, w.wz));
            }

            const curve = new THREE.CatmullRomCurve3(pts);
            const isPrim = Boolean(v.isPrimaryDirective);
            const isImminent = v.urgency === 'imminent';
            const tubeGeo = new THREE.TubeGeometry(curve, 32, isPrim ? 0.145 : 0.085, 8, false);
            const tubeMat = new THREE.MeshStandardMaterial({
              color: isPrim ? (isImminent ? '#ef4444' : '#f97316') : '#f43f5e',
              emissive: isPrim ? (isImminent ? '#dc2626' : '#ea580c') : '#be123c',
              emissiveIntensity: isPrim ? 0.92 : 0.65,
              transparent: true,
              opacity: isPrim ? 0.9 : 0.74,
              roughness: 0.35
            });
            aiIntentDisposables.push(tubeGeo, tubeMat);
            const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
            tubeMesh.userData.excludeFromGtao = true;
            aiIntentGroup.add(tubeMesh);

            // Скульптурный 3D-наконечник стрелы намерения ИИ, направленный по касательной к цели
            const tipGeo = new THREE.ConeGeometry(isPrim ? 0.44 : 0.28, isPrim ? 1.1 : 0.72, 12);
            const tipMat = new THREE.MeshStandardMaterial({
              color: isPrim ? '#fde047' : '#fda4af',
              emissive: isPrim ? '#ef4444' : '#e11d48',
              emissiveIntensity: 0.95,
              roughness: 0.28
            });
            aiIntentDisposables.push(tipGeo, tipMat);
            const tipMesh = new THREE.Mesh(tipGeo, tipMat);
            const tipPos = curve.getPointAt(0.95);
            const tipTan = curve.getTangentAt(0.95).normalize();
            tipMesh.position.copy(tipPos);
            tipMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipTan);
            tipMesh.userData.excludeFromGtao = true;
            aiIntentGroup.add(tipMesh);

            // Бегущие световые импульсы вдоль дуги (показывают направление и темп марша РИ!)
            const pulseCount = isPrim ? 3 : 2;
            const pulseMat = new THREE.MeshBasicMaterial({
              color: isPrim ? '#fef08a' : '#fecdd3',
              transparent: true,
              opacity: 0.95
            });
            aiIntentDisposables.push(pulseMat);
            const pulses = [];
            for (let k = 0; k < pulseCount; k++) {
              const pm = new THREE.Mesh(sharedIntentPulseGeo, pulseMat);
              pm.scale.setScalar(isPrim ? 1.15 : 0.78);
              pm.userData.excludeFromGtao = true;
              aiIntentGroup.add(pm);
              pulses.push(pm);
            }

            // Пульсирующее кольцо угрозы на целевом наибстве главной директивы
            let targetRing = null;
            if (isPrim) {
              const trMat = new THREE.MeshBasicMaterial({
                color: isImminent ? '#ef4444' : '#fb923c',
                transparent: true,
                opacity: 0.85,
                side: THREE.DoubleSide,
                depthWrite: false
              });
              aiIntentDisposables.push(trMat);
              targetRing = new THREE.Mesh(sharedIntentTargetRingGeo, trMat);
              targetRing.rotation.x = -Math.PI / 2;
              targetRing.position.set(endW.wx, endW.wy + 0.14, endW.wz);
              targetRing.userData.excludeFromGtao = true;
              aiIntentGroup.add(targetRing);
            }

            aiIntentAnimItems.push({
              curve,
              pulses,
              targetRing,
              speed: isImminent ? 0.52 : 0.34,
              phase: vIdx * 0.37
            });

            const midPt = curve.getPointAt(0.52);
            const shortGenRu = (v.generalNameRu || '').replace(/^\d{4}(?:\/\d{2})?:\s*/, '');
            const shortGenEn = (v.generalNameEn || '').replace(/^\d{4}(?:\/\d{2})?:\s*/, '');
            const tgtRu = (v.targetNameRu || '').split(' ')[0];
            const tgtEn = (v.targetNameEn || '').split(' ')[0];
            intentLabels.push({
              key: `intent-lb-${v.id}`,
              wx: midPt.x,
              wy: midPt.y + (isPrim ? 0.85 : 0.55),
              wz: midPt.z,
              priority: isPrim ? 1 : 2,
              tone: isPrim ? 'ai_intent' : 'ai_col_intent',
              textRu: isPrim
                ? `🎯 ${shortGenRu} → ${tgtRu} • ${isImminent ? 'УДАР!' : `${v.turnsUntilStrike}х`} (${v.bayonets})`
                : `↗ ${shortGenRu} → ${tgtRu} (~${v.turnsUntilStrike}х)`,
              textEn: isPrim
                ? `🎯 ${shortGenEn} → ${tgtEn} • ${isImminent ? 'STRIKE!' : `${v.turnsUntilStrike}t`} (${v.bayonets})`
                : `↗ ${shortGenEn} → ${tgtEn} (~${v.turnsUntilStrike}t)`,
              onClick: () => {
                if (v.targetNaibateId && p.setSelectedNaibateId) {
                  p.setSelectedNaibateId(v.targetNaibateId);
                }
                const o = orbitRef.current;
                o.targetX = Math.max(-24, Math.min(24, endW.wx));
                o.targetZ = Math.max(-18, Math.min(18, endW.wz));
                o.radius = Math.min(o.radius, 30);
              }
            });
          });
        }
      }

      // 3D-маркеры сети тайных кунаков и радиусов разведки
      const kunaks = p.kunakSpyRings || [];
      const kunakSig = [
        showOn ? 1 : 0,
        p.intelPanelOpen ? 1 : 0,
        kunaks.map((k) => `${k.id}:${k.active ? 1 : 0}`).join(','),
        (p.signalBeacons || []).map((b) => `${b.id}:${b.isLit ? 1 : 0}`).join(',')
      ].join('#');
      if (kunakSig !== lastKunakSig) {
        lastKunakSig = kunakSig;
        clearGroupDisposables(kunakReconGroup, kunakDisposables);
        if (showOn) {
          kunaks.forEach((k) => {
            const kw = mapToWorld(k.x, k.y);
            const ringMat = new THREE.MeshBasicMaterial({
              color: k.active ? '#2dd4bf' : '#fbbf24',
              transparent: true,
              opacity: k.active ? 0.68 : 0.55,
              side: THREE.DoubleSide,
              depthWrite: false
            });
            const orbMat = new THREE.MeshStandardMaterial({
              color: k.active ? '#14b8a6' : '#f59e0b',
              emissive: k.active ? '#0d9488' : '#b45309',
              emissiveIntensity: 0.85,
              roughness: 0.3
            });
            kunakDisposables.push(ringMat, orbMat);
            const kRing = new THREE.Mesh(sharedKunakRingGeo, ringMat);
            kRing.rotation.x = -Math.PI / 2;
            kRing.position.set(kw.wx, kw.wy + 0.12, kw.wz);
            kRing.userData.excludeFromGtao = true;
            const kOrb = new THREE.Mesh(sharedKunakOrbGeo, orbMat);
            kOrb.position.set(kw.wx, kw.wy + 0.85, kw.wz);
            kOrb.userData.excludeFromGtao = true;
            kunakReconGroup.add(kRing, kOrb);

            if (k.active && p.intelPanelOpen) {
              const radMat = new THREE.MeshBasicMaterial({
                color: '#2dd4bf',
                transparent: true,
                opacity: 0.32,
                side: THREE.DoubleSide,
                depthWrite: false
              });
              kunakDisposables.push(radMat);
              const radMesh = new THREE.Mesh(sharedReconRadiusGeo, radMat);
              radMesh.rotation.x = -Math.PI / 2;
              radMesh.scale.setScalar(10.4);
              radMesh.position.set(kw.wx, kw.wy + 0.14, kw.wz);
              radMesh.userData.excludeFromGtao = true;
              kunakReconGroup.add(radMesh);
            }
          });
        }
      }
    };

    const precipSys = createCaucasusPrecipitationSystem({
      spanX: 72,
      spanY: 20,
      spanZ: 48,
      rainCount: 780,
      snowCount: 920
    });
    scene.add(precipSys.group);

    // =========================================================================
    // ПУЛ КЛУБЯЩЕГОСЯ ПОРОХОВОГО ДЫМА XIX ВЕКА, ПЫЛИ ИЗ-ПОД КОПЫТ И ЯДЕР
    // =========================================================================
    const powderSmokeTex = createBillowingSmokeTexture();
    const smokeSys = createBlackPowderSmokeSystem({
      parentGroup: fxLayer,
      smokeTex: powderSmokeTex,
      maxParticles: 300
    });
    const marchRibbonSys = createMarchRibbonFlowSystem({ parentGroup: fxLayer });
    const siegeArcSys = createSiegeBallisticArcSystem({
      parentGroup: fxLayer,
      maxTransientArcs: 12,
      maxShockwaves: 16,
      maxAmbientArcs: 6
    });
    const combatVfx = createCombatVFXSystem({
      parentGroup: fxLayer,
      smokeSys,
      maxTracers: 48,
      maxSlashes: 18,
      maxBlasts: 16,
      maxMuzzles: 22,
      maxSparks: 180,
      enableFlashLight: false
    });
    const tableCombatShakeTmp = new THREE.Vector3();
    let tableVolleyPulse = 0;
    const seasonalDriftSys = createSeasonalAtmosphereDriftSystem({
      parentGroup: fxLayer,
      spanX: 66,
      spanY: 8.2,
      spanZ: 44,
      baseY: 0.7,
      count: 380,
      pointSize: 13.5
    });
    const tmpAtmFogCol = new THREE.Color();
    const sampleWorldY = (wx, wz) =>
      mapToWorld(
        Math.max(0, Math.min(700, wx * 10 + 350)),
        Math.max(0, Math.min(460, wz * 10 + 230))
      ).wy;
    const sharedShellGeo = new THREE.SphereGeometry(0.18, 10, 10);
    const activeTableShells = [];

    const fireArtilleryArc3D = (fromW, toW, isFriendly = true) => {
      tableVolleyPulse = 1.0;
      playSpatialBattleSound(
        'salvo_launch_3d',
        { x: fromW.wx, y: fromW.wy + 0.65, z: fromW.wz },
        { enabled: Boolean(latestPropsRef.current.soundEnabled), environment: 'strategic' }
      );
      salvoFlashLight.position.set(fromW.wx, fromW.wy + 0.85, fromW.wz);
      salvoFlashLight.color.set('#fde047');
      salvoFlashLight.intensity = 6.5;
      combatVfx.spawnMuzzleBlast({
        x: fromW.wx,
        y: fromW.wy + 0.56,
        z: fromW.wz,
        dirX: toW.wx - fromW.wx,
        dirY: toW.wy - fromW.wy,
        dirZ: toW.wz - fromW.wz,
        scale: 1.25,
        isCannon: true
      });
      for (let ti = 0; ti < 2; ti++) {
        combatVfx.spawnTracer({
          fromX: fromW.wx + (ti - 0.5) * 0.25,
          fromY: fromW.wy + 0.58,
          fromZ: fromW.wz + (ti - 0.5) * 0.25,
          toX: toW.wx + (Math.random() - 0.5) * 0.7,
          toY: toW.wy + 0.45,
          toZ: toW.wz + (Math.random() - 0.5) * 0.7,
          speed: 17.5 + ti * 2.5,
          colorHex: isFriendly ? '#fde047' : '#fb7185',
          coreHex: '#fffbeb',
          length: 1.35,
          thickness: 0.048
        });
      }

      for (let i = 0; i < 14; i++) {
        smokeSys.spawnSmoke({
          x: fromW.wx + (Math.random() - 0.5) * 0.48,
          y: fromW.wy + 0.36 + Math.random() * 0.25,
          z: fromW.wz + (Math.random() - 0.5) * 0.48,
          vx: (toW.wx - fromW.wx) * 0.08 + (Math.random() - 0.5) * 0.6,
          vy: 0.52 + Math.random() * 0.72,
          vz: (toW.wz - fromW.wz) * 0.08 + (Math.random() - 0.5) * 0.6,
          scale: 0.46 + Math.random() * 0.3,
          grow: 1.18,
          life: 2.8 + Math.random() * 1.4,
          flash: i < 3,
          colorHex: i < 3 ? '#f5f5f4' : '#cbd5e1',
          flashHex: '#fbbf24',
          maxOpacity: i < 3 ? 0.72 : 0.56
        });
      }

      const shellMat = new THREE.MeshStandardMaterial({
        color: '#1c1917',
        emissive: isFriendly ? '#fbbf24' : '#ef4444',
        emissiveIntensity: 1.9,
        metalness: 0.75,
        roughness: 0.25
      });
      const shellMesh = new THREE.Mesh(sharedShellGeo, shellMat);
      shellMesh.position.set(fromW.wx, fromW.wy + 0.55, fromW.wz);
      fxLayer.add(shellMesh);

      const dist = Math.hypot(toW.wx - fromW.wx, toW.wz - fromW.wz);
      const arcFrom = new THREE.Vector3(fromW.wx, fromW.wy + 0.55, fromW.wz);
      const arcTo = new THREE.Vector3(toW.wx, toW.wy + 0.55, toW.wz);
      const arcApex = Math.min(7.2, Math.max(2.1, dist * 0.3));
      siegeArcSys.spawnShellArc({
        from: arcFrom,
        to: arcTo,
        apex: arcApex,
        colorHex: isFriendly ? '#fbbf24' : '#f43f5e',
        coreHex: isFriendly ? '#fef9c3' : '#fed7aa',
        duration: 1.0 / 0.85,
        halfWidth: 0.115
      });
      activeTableShells.push({
        mesh: shellMesh,
        mat: shellMat,
        from: arcFrom,
        to: arcTo,
        apex: arcApex,
        isFriendly: Boolean(isFriendly),
        progress: 0,
        speed: 0.85,
        trailTimer: 0
      });
    };

    let disposed = false;
    let lastStaticSig = '';
    let lastSeasonApplied = initialPhase;
    let lastHandledSalvoCmd = salvoCommandRef.current;

    const staticPickables = [];
    const mobilePickables = [];
    const staticLabels = [];
    const staticDisposableMats = [];
    const resolvedBeaconPositions = new Map();
    const unitRegistry = new Map();
    const ceremonialCapitalHeroes = [];
    let lastCapitalHeroKey = '';
    const columnRegistry = new Map();
    const sharedUnitRingGeo = new THREE.RingGeometry(1.04, 1.2, 36);
    const sharedLegendOuterRingGeo = new THREE.RingGeometry(1.42, 1.58, 40);
    const sharedLegendStarGeo = new THREE.RingGeometry(0.68, 0.92, 8);
    const sharedLegendCrownGeo = new THREE.OctahedronGeometry(0.24, 0);
    const sharedLegendGoldMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 0.95,
      metalness: 0.88,
      roughness: 0.22,
      side: THREE.DoubleSide
    });
    const sharedLegendAuraMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const clearStaticDisposables = () => {
      while (staticDisposableMats.length > 0) {
        const m = staticDisposableMats.pop();
        if (m && typeof m.dispose === 'function') m.dispose();
      }
    };

    // Построение статических сооружений: цитадели + каскадные каменные сакли вокруг каждого наибства,
    // бастионные земляные валы крепостей кордона, мосты, сигнальные башни и мемориалы
    const syncStaticStructures = () => {
      if (disposed) return;
      const p = latestPropsRef.current;
      const capId = p.capitalNaibateId || 'vedeno';
      const impHeldSet = new Set(p.imperialHeldIds || []);
      const isFamineNow = Boolean(
        p.leaderStressData?.isFamine || (p.resources && Number(p.resources.provisions) < 250)
      );
      const lowFoodWarning = Boolean(
        !isFamineNow && p.resources && Number(p.resources.provisions) < 420
      );
      const ottomanFrictionNow = Number(p.ottomanLogistics?.politicalFrictionStress || 0);
      const postCrimeanLegacyNow = p.ottomanLogistics?.postCrimeanAftermath?.legacyId || '';
      const sig = [
        capId,
        p.capitalLabelRu || '',
        (p.imperialHeldIds || []).join(','),
        p.selectedNaibateId || '',
        isFamineNow ? 1 : lowFoodWarning ? 2 : 0,
        ottomanFrictionNow,
        p.crimeanDirective || '',
        postCrimeanLegacyNow,
        (p.naibates || [])
          .map(
            (n) =>
              `${n.id}:${n.underSiege ? 1 : 0}:${n.snowbound ? 1 : 0}:${n.estranged ? 1 : 0}:${
                typeof n.loyalty === 'number' && n.loyalty < 45 ? 1 : 0
              }`
          )
          .join(','),
        (p.riverBridges || []).map((b) => `${b.id}:${b.status}`).join(','),
        (p.signalBeacons || []).map((b) => `${b.id}:${b.isLit ? 1 : 0}`).join(','),
        (p.battleMemorials || []).length
      ].join('|');

      if (sig === lastStaticSig) return;
      lastStaticSig = sig;

      clearStaticDisposables();
      while (staticLayer.children.length > 0) {
        const ch = staticLayer.children[0];
        if (ch.isInstancedMesh) ch.dispose();
        disposePhotorealFortressInstance(ch);
        disposePhotorealNatureInstance(ch);
        staticLayer.remove(ch);
      }
      staticPickables.length = 0;
      staticLabels.length = 0;

      // Собираем каскады террасных каменных саклей вокруг всех наибств за 1 общий InstancedMesh-проход
      const saklyaPlacements = [];
      const hearthChimneys = [];

      // 1. Боевые вайнахские/аварские башни наибств + Столица Имамата Дарго-Ведено + кварталы саклей с айванами
      (p.naibates || []).forEach((n, nIdx) => {
        const isCapital = n.id === capId;
        const isImpHeld = impHeldSet.has(n.id);
        if (!n.coords) return;
        const { wx, wy, wz } = mapToWorld(n.coords.x, n.coords.y);
        const isSel = n.id === p.selectedNaibateId;
        const inst = isImpHeld
          ? createPhotorealImperialFortressInstance({ scale: isSel ? 1.05 : 0.94, castShadow: true })
          : isCapital
          ? createPhotorealImamatCapitalInstance({ scale: isSel ? 1.24 : 1.12, castShadow: true })
          : createPhotorealVainakhTowerInstance({ scale: isSel ? 1.16 : 1.02, castShadow: true });
        inst.position.set(wx, wy, wz);
        inst.rotation.y = (nIdx * 0.72) % (Math.PI * 2);
        inst.traverse((ch) => {
          if (ch.isMesh) {
            ch.castShadow = true;
            ch.receiveShadow = true;
            ch.userData = { ...ch.userData, kind: 'naibate', id: n.id, raw: n };
            staticPickables.push(ch);
          }
        });

        // Каскадные каменные сакли на склонах вокруг башни/цитадели наибства
        if (!isImpHeld) {
          const houseCount = isCapital ? 18 : 11;
          for (let h = 0; h < houseCount; h++) {
            const tier = h < 7 ? 0 : 1;
            const ang = (h / (tier === 0 ? 7 : houseCount - 7)) * Math.PI * 2 + nIdx * 0.67 + tier * 0.42;
            const rad = (isCapital ? 1.72 : 1.04) + tier * 0.56 + ((h * 13) % 5) * 0.06;
            const hx = wx + Math.cos(ang) * rad;
            const hz = wz + Math.sin(ang) * rad;
            const hw = mapToWorld(hx * 10 + 350, hz * 10 + 230);
            if (hw.riverMask < 0.4) {
              const sY = 0.92 + ((h * 11) % 4) * 0.18;
              saklyaPlacements.push({
                x: hx,
                y: hw.wy,
                z: hz,
                rotY: -ang + Math.PI * 0.5 + (((h + nIdx) % 3) - 1) * 0.16,
                scaleX: 0.92 + ((h * 7) % 5) * 0.11,
                scaleY: sY,
                scaleZ: 0.92 + ((h * 5) % 5) * 0.1
              });
              // Мирные сакли (не в огне осады) дымят лёгким жилым дымком из очагов
              if (!n.underSiege && (h === 1 || h === 4 || (isCapital && (h === 8 || h === 12)))) {
                hearthChimneys.push({
                  x: hx,
                  y: hw.wy + sY * 0.56 + 0.16,
                  z: hz,
                  scale: isCapital ? 1.08 : 0.92
                });
              }
            }
          }
        }

        const isShali = n.id === 'shali' && !isImpHeld;
        const shaliGranaryCrisis = isShali && (isFamineNow || lowFoodWarning || n.underSiege);
        const shaliPostCrimeanCache =
          isShali &&
          !n.underSiege &&
          postCrimeanLegacyNow === 'shali_fortress_rear';
        const shaliRearBoost =
          isShali &&
          !n.underSiege &&
          ((p.ottomanLogistics?.isCrimeanWindow && p.crimeanDirective === 'shali_fortress_rear') ||
            shaliPostCrimeanCache);
        const isDissentNaib =
          !isImpHeld &&
          (Boolean(n.estranged) ||
            (typeof n.loyalty === 'number' && n.loyalty < 45) ||
            (ottomanFrictionNow > 0 && (n.traits?.pride ?? 0) >= 82 && (n.traits?.iman ?? 100) < 82));

        if (isCapital || isSel || n.underSiege || isImpHeld) {
          const haloMat = new THREE.MeshBasicMaterial({
            color:
              isImpHeld || n.underSiege
                ? '#ef4444'
                : isCapital && !isSel
                ? '#10b981'
                : '#fbbf24',
            transparent: true,
            opacity: isSel ? 0.82 : 0.62,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          staticDisposableMats.push(haloMat);
          const halo = new THREE.Mesh(
            isCapital ? sharedCapitalHaloGeo : sharedNaibHaloGeo,
            haloMat
          );
          halo.rotation.x = -Math.PI / 2;
          halo.position.set(wx, wy + 0.08, wz);
          staticLayer.add(halo);
        }

        // Стратегические 3D-маркеры на столе: угроза голода в житнице Шали и очаги трений наибов
        if (shaliGranaryCrisis || shaliRearBoost) {
          const granaryMat = new THREE.MeshBasicMaterial({
            color: isFamineNow ? '#fb7185' : shaliGranaryCrisis ? '#f59e0b' : '#34d399',
            transparent: true,
            opacity: isFamineNow ? 0.86 : 0.72,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          staticDisposableMats.push(granaryMat);
          const granaryRing = new THREE.Mesh(sharedCapitalHaloGeo, granaryMat);
          granaryRing.rotation.x = -Math.PI / 2;
          granaryRing.scale.setScalar(1.22);
          granaryRing.position.set(wx, wy + 0.11, wz);
          granaryRing.userData.excludeFromGtao = true;
          staticLayer.add(granaryRing);
        }
        if (isDissentNaib) {
          const dissentMat = new THREE.MeshBasicMaterial({
            color: n.estranged ? '#f97316' : '#c084fc',
            transparent: true,
            opacity: 0.76,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          staticDisposableMats.push(dissentMat);
          const dissentRing = new THREE.Mesh(sharedCapitalHaloGeo, dissentMat);
          dissentRing.rotation.x = -Math.PI / 2;
          dissentRing.scale.setScalar(1.16);
          dissentRing.position.set(wx, wy + 0.10, wz);
          dissentRing.userData.excludeFromGtao = true;
          staticLayer.add(dissentRing);
        }

        staticLayer.add(inst);
        const priority =
          isCapital || isSel || n.underSiege || isImpHeld || shaliGranaryCrisis || isDissentNaib
            ? 1
            : 2;
        const extraTagRu = isShali
          ? isFamineNow
            ? ' • 🌾 ГОЛОД'
            : n.underSiege
            ? ' • 🌾 Житница!'
            : shaliPostCrimeanCache
            ? ' • 🌾 +60'
            : shaliRearBoost
            ? ' • 🌾 +85'
            : ''
          : isDissentNaib
          ? n.estranged
            ? ' • ⚠ Разлад'
            : ' • ⚡ Трение'
          : '';
        const extraTagEn = isShali
          ? isFamineNow
            ? ' • 🌾 FAMINE'
            : n.underSiege
            ? ' • 🌾 Granary!'
            : shaliPostCrimeanCache
            ? ' • 🌾 +60'
            : shaliRearBoost
            ? ' • 🌾 +85'
            : ''
          : isDissentNaib
          ? n.estranged
            ? ' • ⚠ Dissent'
            : ' • ⚡ Friction'
          : '';
        staticLabels.push({
          key: `nb-${n.id}`,
          wx,
          wy: wy + (isCapital ? 3.55 : 3.18),
          wz,
          priority,
          tone:
            isImpHeld || n.underSiege || (isShali && isFamineNow)
              ? 'siege'
              : isSel || isCapital || shaliGranaryCrisis || isDissentNaib
              ? 'selected'
              : 'naib',
          textRu: `${
            isImpHeld ? '🦅 Гарнизон РИ: ' : n.underSiege ? '🔥 ' : isCapital ? '★ ' : n.snowbound ? '❄ ' : ''
          }${isCapital ? p.capitalLabelRu || 'Дарго-Ведено' : n.name.split(' ')[0]}${extraTagRu}`,
          textEn: `${
            isImpHeld ? '🦅 Imp. Fort: ' : n.underSiege ? '🔥 ' : isCapital ? '★ ' : n.snowbound ? '❄ ' : ''
          }${isCapital ? p.capitalLabelEn || 'Dargo-Vedeno' : (n.nameEn || n.name).split(' ')[0]}${extraTagEn}`,
          onClick: () => p.setSelectedNaibateId && p.setSelectedNaibateId(n.id)
        });
      });

      if (saklyaPlacements.length > 0) {
        const saklyaPack = getDetailedSaklyaAssets();
        const saklyaBodies = new THREE.InstancedMesh(
          saklyaPack.stoneGeo,
          saklyaPack.stoneMat,
          saklyaPlacements.length
        );
        const saklyaRoofs = new THREE.InstancedMesh(
          saklyaPack.roofTimberGeo,
          saklyaPack.roofTimberMat,
          saklyaPlacements.length
        );
        const saklyaWins = new THREE.InstancedMesh(
          saklyaPack.winGeo,
          sharedSaklyaWinMat,
          saklyaPlacements.length
        );
        saklyaBodies.castShadow = true;
        saklyaBodies.receiveShadow = true;
        saklyaRoofs.castShadow = true;
        saklyaRoofs.receiveShadow = true;

        const sDummy = new THREE.Object3D();
        saklyaPlacements.forEach((sp, idx) => {
          sDummy.position.set(sp.x, sp.y - 0.02, sp.z);
          sDummy.rotation.set(0, sp.rotY, 0);
          sDummy.scale.set(sp.scaleX, sp.scaleY, sp.scaleZ);
          sDummy.updateMatrix();
          saklyaBodies.setMatrixAt(idx, sDummy.matrix);
          saklyaRoofs.setMatrixAt(idx, sDummy.matrix);
          saklyaWins.setMatrixAt(idx, sDummy.matrix);
        });
        staticLayer.add(saklyaBodies, saklyaRoofs, saklyaWins);
      }
      tableHearthSmoke.setChimneys(hearthChimneys);

      // 2. Звёздчатые бастионные крепости Кавказской линии (Вобан + амбразурные орудия + штаб + блокгауз)
      (p.cordonFortresses || []).forEach((fort, fIdx) => {
        const { wx, wy, wz } = mapToWorld(fort.x, fort.y);
        const inst = createPhotorealImperialFortressInstance({
          scale: 1.06,
          castShadow: true
        });
        inst.position.set(wx, wy, wz);
        inst.rotation.y = fIdx * 0.48;
        staticLayer.add(inst);
      });

      // 2.5. Скульптурные буковые лесные засеки Ичкерии и подступов к Дарго-Ведено (Blender 4.2.9 LTS)
      [
        { mx: 214, my: 184, rotY: 0.45, scale: 0.92 },
        { mx: 248, my: 162, rotY: -0.35, scale: 0.96 },
        { mx: 174, my: 205, rotY: 0.92, scale: 0.88 },
        { mx: 282, my: 194, rotY: -0.62, scale: 0.90 }
      ].forEach((ab) => {
        const { wx, wy, wz } = mapToWorld(ab.mx, ab.my);
        const abInst = createPhotorealBeechAbatisInstance({
          scale: ab.scale,
          castShadow: true
        });
        abInst.position.set(wx, wy - 0.03, wz);
        abInst.rotation.y = ab.rotY;
        staticLayer.add(abInst);
      });

      // 3. Каменные сводчатые арочные мосты строго НАД руслами реальных SRTM-рек (перпендикулярно течению, устои на обоих берегах!)
      (p.riverBridges || []).forEach((br) => {
        const snap = snapBridgeToRiverChannel(br.x, br.y, br.riverId, br.id);
        const isDismantled = br.status === 'dismantled';
        const inst = createPhotorealStoneBridgeInstance({
          dismantled: isDismantled,
          scale: snap.archSpanScale,
          castShadow: true
        });
        inst.position.set(snap.wx, Math.max(0.08, snap.waterY - 0.14), snap.wz);
        inst.rotation.y = snap.bridgeYaw;
        inst.traverse((ch) => {
          if (ch.isMesh) {
            ch.castShadow = true;
            ch.receiveShadow = true;
            ch.userData = { ...ch.userData, kind: 'bridge', id: br.id, raw: br };
            staticPickables.push(ch);
          }
        });
        staticLayer.add(inst);
        staticLabels.push({
          key: `br-${br.id}`,
          wx: snap.wx,
          wy: snap.waterY + 1.55,
          wz: snap.wz,
          priority: isDismantled ? 2 : 3,
          tone: isDismantled ? 'siege' : 'convoy',
          textRu: `${isDismantled ? '💥' : '🌉'} ${br.badgeRu}`,
          textEn: `${isDismantled ? '💥' : '🌉'} ${br.badgeEn}`,
          onClick: () => p.handleToggleRiverBridge && p.handleToggleRiverBridge(br.id)
        });
      });

      // 4. Сигнальные сторожевые маяки-вежи на вершинах хребтов (каменный цоколь, ступени, сруб, живой GLSL-огонь)
      // Автоматический отступ от башен наибств и крепостей исключает пересечение маяка с боевыми башнями
      resolvedBeaconPositions.clear();
      const towerObstacles = [
        ...(p.naibates || []).filter((n) => n.coords).map((n) => ({ mx: n.coords.x, my: n.coords.y })),
        ...(p.cordonFortresses || []).map((f) => ({ mx: f.x, my: f.y }))
      ];
      (p.signalBeacons || []).forEach((b, bIdx) => {
        let bx = b.x;
        let by = b.y;
        towerObstacles.forEach((ob) => {
          const dx = bx - ob.mx;
          const dy = by - ob.my;
          const dist = Math.hypot(dx, dy);
          if (dist < 26) {
            const nx = dist > 0.1 ? dx / dist : -0.7;
            const ny = dist > 0.1 ? dy / dist : -0.7;
            bx = ob.mx + nx * 28;
            by = ob.my + ny * 28;
          }
        });
        const resolved = mapToWorld(bx, by);
        const { wx, wy, wz } = resolved;
        resolvedBeaconPositions.set(b.id, { wx, wy, wz, mx: bx, my: by });
        const inst = createPhotorealSignalBeaconInstance({
          isLit: Boolean(b.isLit),
          scale: 1.26,
          castShadow: true,
          phase: bIdx * 1.73
        });
        inst.position.set(wx, wy, wz);
        inst.rotation.y = (bIdx * 1.15) % (Math.PI * 2);
        inst.traverse((ch) => {
          if (ch.isMesh && !ch.userData?.excludeFromGtao) {
            ch.userData = { ...ch.userData, kind: 'beacon', id: b.id, raw: b };
            staticPickables.push(ch);
          }
        });
        staticLayer.add(inst);
        if (b.isLit) {
          const glowMat = new THREE.MeshBasicMaterial({
            color: '#fb923c',
            transparent: true,
            opacity: 0.38,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          staticDisposableMats.push(glowMat);
          const glowRing = new THREE.Mesh(sharedBeaconHaloGeo, glowMat);
          glowRing.rotation.x = -Math.PI / 2;
          glowRing.position.set(wx, wy + 0.06, wz);
          glowRing.userData.excludeFromGtao = true;
          staticLayer.add(glowRing);
        }
        staticLabels.push({
          key: `bcn-${b.id}`,
          wx,
          wy: wy + 2.05,
          wz,
          priority: 3,
          tone: b.isLit ? 'convoy' : 'default',
          textRu: `${b.isLit ? '🔥' : '🪨'} ${b.badgeRu}`,
          textEn: `${b.isLit ? '🔥' : '🪨'} ${b.badgeEn}`,
          onClick: () => p.handleToggleSignalBeacon && p.handleToggleSignalBeacon(b.id)
        });
      });

      // 5. Мемориалы славы на местах минувших сражений (с отступом от сигнальных маяков и башен — без пересечений!)
      (p.battleMemorials || []).forEach((mem) => {
        let mx = mem.x ?? 350;
        let my = mem.y ?? 230;
        resolvedBeaconPositions.forEach((bp) => {
          const dx = mx - bp.mx;
          const dy = my - bp.my;
          const dist = Math.hypot(dx, dy);
          if (dist < 22) {
            const nx = dist > 0.1 ? dx / dist : 0.78;
            const ny = dist > 0.1 ? dy / dist : 0.62;
            mx = bp.mx + nx * 25;
            my = bp.my + ny * 25;
          }
        });
        const { wx, wy, wz } = mapToWorld(mx, my);
        const isVictoryMem = mem.won !== false;
        const dateRu = mem.year || mem.seasonRu || '1845 г.';
        const dateEn = mem.year || mem.seasonEn || '1845';
        const obMat = new THREE.MeshStandardMaterial({
          color: isVictoryMem ? '#d99b26' : '#94a3b8',
          emissive: isVictoryMem ? '#92400e' : '#000000',
          emissiveIntensity: isVictoryMem ? 0.35 : 0,
          metalness: 0.72,
          roughness: 0.28
        });
        staticDisposableMats.push(obMat);
        const obelisk = new THREE.Mesh(sharedObeliskGeo, obMat);
        obelisk.position.set(wx, wy + 0.62, wz);
        obelisk.castShadow = true;
        staticLayer.add(obelisk);
        staticLabels.push({
          key: `mem-${mem.id}`,
          wx,
          wy: wy + 1.62,
          wz,
          priority: 3,
          tone: isVictoryMem ? 'convoy' : 'default',
          textRu: `${isVictoryMem ? '⚔' : '🕯'} ${mem.titleRu} (${dateRu})`,
          textEn: `${isVictoryMem ? '⚔' : '🕯'} ${mem.titleEn || mem.titleRu} (${dateEn})`,
          onClick: () => {}
        });
      });
    };

    const rebuildPickablesList = () => {
      mobilePickables.length = 0;
      unitRegistry.forEach((ent) => {
        ent.meshes.forEach((m) => mobilePickables.push(m));
      });
      columnRegistry.forEach((ent) => {
        ent.meshes.forEach((m) => mobilePickables.push(m));
        ent.convoyMeshes.forEach((m) => mobilePickables.push(m));
      });
    };

    // Мгновенная синхронная сборка всех процедурных фотореалистичных укреплений, саклей, мостов и маяков (0 мс ожидания GLB!)
    syncStaticStructures();

    // Управление 3D-камерой (Orbit + Pan + Wheel Zoom + Raycast клик)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onPointerDown = (e) => {
      unlockSpatialBattleAudio(Boolean(latestPropsRef.current.soundEnabled));
      const o = orbitRef.current;
      o.isDragging = true;
      o.dragButton = e.button;
      o.lastX = e.clientX;
      o.lastY = e.clientY;
      o.movedPx = 0;
    };

    let lastHoverTs = 0;
    let lastHoverKey = '';
    const updateHoverArc = (fromMx, fromMy, toMx, toMy, colorHex) => {
      hoverArcMat.color.set(colorHex);
      hoverReticleMat.color.set(colorHex);
      const endW = mapToWorld(toMx, toMy);
      hoverReticleMesh.position.set(endW.wx, endW.wy + 0.14, endW.wz);
      hoverReticleMesh.visible = true;
      for (let i = 0; i < HOVER_ARC_PTS; i++) {
        const u = i / (HOVER_ARC_PTS - 1);
        const mx = fromMx + (toMx - fromMx) * u;
        const my = fromMy + (toMy - fromMy) * u;
        const w = mapToWorld(mx, my);
        const arcLift = Math.sin(u * Math.PI) * 0.42;
        hoverArcPositions[i * 3] = w.wx;
        hoverArcPositions[i * 3 + 1] = w.wy + 0.24 + arcLift;
        hoverArcPositions[i * 3 + 2] = w.wz;
      }
      hoverArcPosAttr.needsUpdate = true;
      hoverArcGeo.setDrawRange(0, HOVER_ARC_PTS);
      hoverArcLine.visible = true;
    };

    const clearHoverVisuals = () => {
      hoverArcLine.visible = false;
      hoverReticleMesh.visible = false;
      if (lastHoverKey !== '') {
        lastHoverKey = '';
        setHoverPreview(null);
        setHoverCursor('grab');
        if (latestPropsRef.current.setHoveredMapInfo) {
          latestPropsRef.current.setHoveredMapInfo(null);
        }
      }
    };

    const onPointerLeaveCanvas = () => {
      clearHoverVisuals();
    };

    const onPointerMove = (e) => {
      const o = orbitRef.current;
      if (!o.isDragging) {
        const now = performance.now();
        if (now - lastHoverTs < 42) return;
        lastHoverTs = now;
        const rect = renderer.domElement.getBoundingClientRect();
        if (
          !rect.width ||
          !rect.height ||
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        ) {
          clearHoverVisuals();
          return;
        }
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const p = latestPropsRef.current;
        const selUnit =
          (p.liveFieldUnits || []).find((u) => u.id === p.selectedUnitId) ||
          (p.liveFieldUnits || [])[0] ||
          null;

        const pickHits = raycaster.intersectObjects([...mobilePickables, ...staticPickables], false);
        if (pickHits.length > 0) {
          const ud = pickHits[0].object.userData || {};
          if (ud.kind === 'column' && ud.raw) {
            const c = ud.raw;
            if (selUnit) updateHoverArc(selUnit.x, selUnit.y, c.x, c.y, '#ef4444');
            const key = `col:${c.id}`;
            if (key !== lastHoverKey) {
              lastHoverKey = key;
              setHoverCursor('crosshair');
              const info = {
                tone: 'enemy',
                icon: '⚔️',
                titleRu: `Перехват: ${c.nameRu || c.badgeRu}`,
                titleEn: `Intercept: ${c.nameEn || c.badgeEn}`,
                detailRu: `${c.bayonets || 0} шт.${c.supplyCut ? ' • Обоз перерезан' : ''}`,
                detailEn: `${c.bayonets || 0} bayonets${c.supplyCut ? ' • Supply cut' : ''}`,
                actionRu: 'ЛКМ — атаковать колонну',
                actionEn: 'LMB — intercept column'
              };
              setHoverPreview(info);
              p.setHoveredMapInfo && p.setHoveredMapInfo(info);
            }
            return;
          }
          if (ud.kind === 'convoy' && ud.raw) {
            const c = ud.raw;
            if (selUnit) updateHoverArc(selUnit.x, selUnit.y, c.x, c.y, '#f59e0b');
            const key = `conv:${c.id}`;
            if (key !== lastHoverKey) {
              lastHoverKey = key;
              setHoverCursor('crosshair');
              const info = {
                tone: 'convoy',
                icon: '✂️',
                titleRu: `Сухарный обоз: ${c.badgeRu || c.nameRu}`,
                titleEn: `Supply Train: ${c.badgeEn || c.nameEn}`,
                detailRu: 'Удар по тылу (+22п пороха, -14% штыков РИ/ход)',
                detailEn: 'Rear strike (+22p powder, -14% enemy bayonets/turn)',
                actionRu: 'ЛКМ — перерезать обоз',
                actionEn: 'LMB — sever supply line'
              };
              setHoverPreview(info);
              p.setHoveredMapInfo && p.setHoveredMapInfo(info);
            }
            return;
          }
          if (ud.kind === 'naibate' && ud.raw) {
            const n = ud.raw;
            if (selUnit && n.coords) updateHoverArc(selUnit.x, selUnit.y, n.coords.x, n.coords.y, n.underSiege ? '#f87171' : '#fbbf24');
            const key = `naib:${n.id}:${n.underSiege ? 1 : 0}`;
            if (key !== lastHoverKey) {
              lastHoverKey = key;
              setHoverCursor('pointer');
              const info = {
                tone: n.underSiege ? 'enemy' : 'naibate',
                icon: n.underSiege ? '🔥' : '🏰',
                titleRu: `${n.name} (${n.naibName})`,
                titleEn: `${n.nameEn || n.name} (${n.naibNameEn || n.naibName})`,
                detailRu: `Гарнизон ${n.garrison} • Порох ${n.gunpowder}п${n.underSiege ? ' • В ОСАДЕ' : ''}`,
                detailEn: `Garrison ${n.garrison} • Powder ${n.gunpowder}p${n.underSiege ? ' • BESIEGED' : ''}`,
                actionRu: 'ЛКМ — выбрать наибство',
                actionEn: 'LMB — select naibate'
              };
              setHoverPreview(info);
              p.setHoveredMapInfo && p.setHoveredMapInfo(info);
            }
            return;
          }
          if (ud.kind === 'unit' && ud.raw) {
            const u = ud.raw;
            hoverArcLine.visible = false;
            const uw = mapToWorld(u.x, u.y);
            hoverReticleMat.color.set('#34d399');
            hoverReticleMesh.position.set(uw.wx, uw.wy + 0.14, uw.wz);
            hoverReticleMesh.visible = true;
            const key = `unit:${u.id}`;
            if (key !== lastHoverKey) {
              lastHoverKey = key;
              setHoverCursor('pointer');
              const info = {
                tone: 'unit',
                icon: '🐎',
                titleRu: u.nameRu || u.badgeRu,
                titleEn: u.nameEn || u.badgeEn,
                detailRu: `${u.sabers ?? 300} сабель • ОХ ${Math.round(u.mp ?? 100)}/${u.maxMp || 150}`,
                detailEn: `${u.sabers ?? 300} sabers • MP ${Math.round(u.mp ?? 100)}/${u.maxMp || 150}`,
                actionRu: 'ЛКМ — возглавить отряд',
                actionEn: 'LMB — select squadron'
              };
              setHoverPreview(info);
              p.setHoveredMapInfo && p.setHoveredMapInfo(info);
            }
            return;
          }
          if (ud.kind === 'bridge' || ud.kind === 'beacon') {
            hoverArcLine.visible = false;
            const pt = pickHits[0].point;
            hoverReticleMat.color.set('#38bdf8');
            hoverReticleMesh.position.set(pt.x, pt.y + 0.14, pt.z);
            hoverReticleMesh.visible = true;
            const key = `${ud.kind}:${ud.id}`;
            if (key !== lastHoverKey) {
              lastHoverKey = key;
              setHoverCursor('pointer');
              const info =
                ud.kind === 'bridge'
                  ? {
                      tone: 'terrain',
                      icon: '🌉',
                      titleRu: 'Горный мост переправы',
                      titleEn: 'Mountain River Bridge',
                      detailRu: 'Подрыв задержит царские колонны на переправе',
                      detailEn: 'Demolishing slows Imperial columns at the crossing',
                      actionRu: 'ЛКМ — переключить мост',
                      actionEn: 'LMB — toggle bridge'
                    }
                  : {
                      tone: 'terrain',
                      icon: '🔥',
                      titleRu: 'Сигнальная башня-маяк',
                      titleEn: 'Signal Watchtower Beacon',
                      detailRu: 'Рассеивает туман войны и ускоряет чапаров',
                      detailEn: 'Reveals fog of war & accelerates couriers',
                      actionRu: 'ЛКМ — зажечь / погасить маяк',
                      actionEn: 'LMB — toggle signal beacon'
                    };
              setHoverPreview(info);
              p.setHoveredMapInfo && p.setHoveredMapInfo(info);
            }
            return;
          }
        }

        const terrHits = raycaster.intersectObject(terrainMesh, false);
        if (terrHits.length > 0 && selUnit) {
          const pt = terrHits[0].point;
          const mx = Math.max(8, Math.min(692, Math.round(pt.x * 10 + 350)));
          const my = Math.max(8, Math.min(452, Math.round(pt.z * 10 + 230)));
          const dist = Math.hypot(mx - selUnit.x, my - selUnit.y);
          const curMp = Math.max(0, Math.round(selUnit.mp ?? selUnit.maxMp ?? 150));
          const maxMp = selUnit.maxMp || 150;
          const estMp = Math.max(8, Math.round(dist * 0.92));
          const turnsReq = estMp <= curMp ? 1 : Math.max(2, Math.ceil(estMp / maxMp));
          const elevM = Math.round(Math.max(120, pt.y * 540 + 260));
          const arcColor = turnsReq === 1 ? '#34d399' : '#fbbf24';
          updateHoverArc(selUnit.x, selUnit.y, mx, my, arcColor);
          const qKey = `terr:${Math.round(mx / 10)}:${Math.round(my / 10)}:${selUnit.id}`;
          if (qKey !== lastHoverKey) {
            lastHoverKey = qKey;
            setHoverCursor('crosshair');
            const info = {
              tone: turnsReq === 1 ? 'march_ok' : 'march_far',
              icon: '🐎',
              titleRu: `Марш: ${selUnit.badgeRu}`,
              titleEn: `March: ${selUnit.badgeEn}`,
              detailRu: `Высота ~${elevM}м • ~${estMp} ОХ (${turnsReq === 1 ? 'за 1 ход' : `~${turnsReq} хода`})`,
              detailEn: `Elev ~${elevM}m • ~${estMp} MP (${turnsReq === 1 ? '1 turn' : `~${turnsReq} turns`})`,
              actionRu: 'ЛКМ — отправить в поход',
              actionEn: 'LMB — order march'
            };
            setHoverPreview(info);
            p.setHoveredMapInfo && p.setHoveredMapInfo(info);
          }
          return;
        }
        clearHoverVisuals();
        return;
      }
      clearHoverVisuals();
      const dx = e.clientX - o.lastX;
      const dy = e.clientY - o.lastY;
      o.lastX = e.clientX;
      o.lastY = e.clientY;
      o.movedPx += Math.hypot(dx, dy);

      if (o.dragButton === 2 || e.shiftKey) {
        const curPreset = latestPropsRef.current.cameraPresetLabel;
        if (
          curPreset === 'eagles' ||
          curPreset === 'riders' ||
          curPreset === 'columns' ||
          curPreset === 'fortresses' ||
          curPreset === 'nature'
        ) {
          o.radius = Math.max(22, o.radius);
          setCameraPresetLabel('focus');
        }
        const panScale = o.radius * 0.0018;
        o.targetX = Math.max(-28, Math.min(28, o.targetX - dx * Math.cos(o.yaw) * panScale));
        o.targetZ = Math.max(-20, Math.min(20, o.targetZ - dy * panScale));
      } else {
        const curPreset = latestPropsRef.current.cameraPresetLabel;
        const minPitch =
          curPreset === 'eagles'
            ? -0.22
            : curPreset === 'riders' || curPreset === 'columns' || curPreset === 'fortresses' || curPreset === 'nature'
            ? 0.06
            : 0.24;
        o.yaw -= dx * 0.0065;
        o.pitch = Math.max(minPitch, Math.min(1.36, o.pitch + dy * 0.0055));
      }
    };

    const handleRaycastAt = (clientX, clientY) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const p = latestPropsRef.current;
      const allPickables = [...eaglePickables, ...mobilePickables, ...staticPickables];
      const hits = raycaster.intersectObjects(allPickables, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData || {};
        if (ud.kind === 'eagle') {
          trackedEagleIdxRef.current = ud.eagleIdx ?? 0;
          const o = orbitRef.current;
          o.yaw = 0.52;
          o.pitch = 0.34;
          o.radius = 2.05;
          setCameraPresetLabel('eagles');
          playSpatialBattleSound('eagle_cry_3d', hits[0].point, {
            enabled: Boolean(p.soundEnabled),
            environment: 'gorge'
          });
          return;
        }
        if (ud.kind === 'naibate' && p.setSelectedNaibateId) {
          p.setSelectedNaibateId(ud.id);
          return;
        }
        if (ud.kind === 'unit' && p.setSelectedUnitId) {
          p.setSelectedUnitId(ud.id);
          if (p.cameraPresetLabel === 'riders') {
            const heroOrder = { unit_hadji_murat: 0, unit_baysungur: 1, unit_chapar_vedeno: 2 };
            const mounted = (p.liveFieldUnits || [])
              .filter((u) => {
                const nm = `${u.nameRu || ''} ${u.badgeRu || ''}`.toLowerCase();
                return (
                  u.type !== 'artillery' &&
                  !nm.includes('оруд') &&
                  !nm.includes('артил') &&
                  u.type !== 'wagon' &&
                  !nm.includes('обоз')
                );
              })
              .sort((a, b) => (heroOrder[a.id] ?? 9) - (heroOrder[b.id] ?? 9));
            const mIdx = mounted.findIndex((u) => u.id === ud.id);
            if (mIdx >= 0) trackedRiderIdxRef.current = mIdx;
          }
          return;
        }
        if (ud.kind === 'column' && p.handleInterceptImperialColumn) {
          p.handleInterceptImperialColumn(ud.id);
          return;
        }
        if (ud.kind === 'convoy' && p.handleSeverColumnSupplyLine) {
          p.handleSeverColumnSupplyLine(ud.id);
          return;
        }
        if (ud.kind === 'bridge' && p.handleToggleRiverBridge) {
          p.handleToggleRiverBridge(ud.id);
          return;
        }
        if (ud.kind === 'beacon' && p.handleToggleSignalBeacon) {
          p.handleToggleSignalBeacon(ud.id);
          return;
        }
      }

      // Клик / тап по 3D-рельефу отправляет выбранный отряд в поход с 3D-галопом и пылью из-под копыт!
      const terrHits = raycaster.intersectObject(terrainMesh, false);
      if (terrHits.length > 0 && p.handleStrategicMapClick) {
        const pt = terrHits[0].point;
        const mx = Math.round(pt.x * 10 + 350);
        const my = Math.round(pt.z * 10 + 230);
        for (let k = 0; k < 6; k++) {
          smokeSys.spawnSmoke({
            x: pt.x + (Math.random() - 0.5) * 0.36,
            y: pt.y + 0.16,
            z: pt.z + (Math.random() - 0.5) * 0.36,
            vx: (Math.random() - 0.5) * 0.72,
            vy: 0.48 + Math.random() * 0.45,
            vz: (Math.random() - 0.5) * 0.72,
            scale: 0.34,
            grow: 0.85,
            life: 1.0,
            flash: true,
            flashHex: '#34d399',
            colorHex: '#d97706',
            maxOpacity: 0.62
          });
        }
        p.handleStrategicMapClick(mx, my);
      }
    };

    const onPointerUp = (e) => {
      const o = orbitRef.current;
      const wasClick = o.isDragging && o.movedPx < 6 && o.dragButton === 0;
      o.isDragging = false;
      if (!wasClick) return;
      handleRaycastAt(e.clientX, e.clientY);
    };

    const onWheel = (e) => {
      e.preventDefault();
      cameraGlideGoalRef.current = null;
      const o = orbitRef.current;
      const curPreset = latestPropsRef.current.cameraPresetLabel;
      const isMacroCam =
        curPreset === 'eagles' ||
        curPreset === 'riders' ||
        curPreset === 'columns' ||
        curPreset === 'fortresses' ||
        curPreset === 'nature';
      const minR = isMacroCam ? 1.15 : 17;
      const wheelStep = isMacroCam ? 0.008 : 0.04;
      o.radius = Math.max(minR, Math.min(82, o.radius + e.deltaY * wheelStep));
    };

    const onContextMenu = (e) => e.preventDefault();

    const domEl = renderer.domElement;
    domEl.addEventListener('mousedown', onPointerDown);
    domEl.addEventListener('mouseleave', onPointerLeaveCanvas);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });
    domEl.addEventListener('contextmenu', onContextMenu);

    const touchControls = attachUnified3DTouchControls(domEl, {
      onInteractionStart: () => {
        cameraGlideGoalRef.current = null;
        unlockSpatialBattleAudio(Boolean(latestPropsRef.current.soundEnabled));
      },
      onOrbit: (dx, dy) => {
        const o = orbitRef.current;
        const curPreset = latestPropsRef.current.cameraPresetLabel;
        const minPitch =
          curPreset === 'eagles'
            ? -0.22
            : curPreset === 'riders' || curPreset === 'columns' || curPreset === 'fortresses' || curPreset === 'nature'
            ? 0.06
            : 0.24;
        o.yaw -= dx * 0.0072;
        o.pitch = Math.max(minPitch, Math.min(1.36, o.pitch + dy * 0.0062));
      },
      onPan: (dx, dy) => {
        const o = orbitRef.current;
        const curPreset = latestPropsRef.current.cameraPresetLabel;
        if (
          curPreset === 'eagles' ||
          curPreset === 'riders' ||
          curPreset === 'columns' ||
          curPreset === 'fortresses' ||
          curPreset === 'nature'
        ) {
          o.radius = Math.max(22, o.radius);
          setCameraPresetLabel('focus');
        }
        const panScale = o.radius * 0.0022;
        o.targetX = Math.max(-28, Math.min(28, o.targetX - dx * Math.cos(o.yaw) * panScale));
        o.targetZ = Math.max(-20, Math.min(20, o.targetZ - dy * panScale));
      },
      onPinchZoom: (pinchDelta) => {
        const o = orbitRef.current;
        const curPreset = latestPropsRef.current.cameraPresetLabel;
        const isMacroCam =
          curPreset === 'eagles' ||
          curPreset === 'riders' ||
          curPreset === 'columns' ||
          curPreset === 'fortresses' ||
          curPreset === 'nature';
        const minR = isMacroCam ? 1.15 : 17;
        const pinchScale = isMacroCam ? 0.03 : 0.14;
        o.radius = Math.max(minR, Math.min(82, o.radius - pinchDelta * pinchScale));
      },
      onTap: (cx, cy) => handleRaycastAt(cx, cy),
      onLongPress: (cx, cy) => handleRaycastAt(cx, cy)
    });

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (gtaoPass) {
        gtaoPass.setSize(Math.max(256, Math.round(w * 0.75)), Math.max(256, Math.round(h * 0.75)));
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.max(256, Math.round(w / 2)), Math.max(256, Math.round(h / 2)));
      }
      if (postFx) {
        postFx.setSize(w, h);
      }
    };
    window.addEventListener('resize', onResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined' && container
        ? new ResizeObserver(() => onResize())
        : null;
    if (resizeObs && container) {
      resizeObs.observe(container);
    }

    // Главный цикл 3D-рендера (60–120 FPS) + пауза при скрытой вкладке / уходе холста за экран
    const visGuard = createViewportVisibilityGuard(domEl);
    let rafId = 0;
    let frameNum = 0;
    let lastLabelSig = '';
    let ambientSiegeTimer = 1.6;
    let smokePlumeTimer = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    const sunDirTmp = new THREE.Vector3();

    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      if (!visGuard.isActive()) {
        clock.getDelta();
        return;
      }
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      frameNum++;

      const p = latestPropsRef.current;
      if (p.seasonPhase && p.seasonPhase !== lastSeasonApplied) {
        lastSeasonApplied = p.seasonPhase;
        applySeasonalFoliagePalette(lastSeasonApplied);
      }
      if (frameNum % 15 === 0) {
        syncStaticStructures();
      }

      // 0. Бегущие тени облаков на рельефе, живые пороги горных рек, буруны у валунов и дрейф тумана в теснинах
      terrainUniforms.uTime.value = elapsed;
      riverMat.uniforms.uTime.value = elapsed;
      riverFoamWakeMat.uniforms.uTime.value = elapsed;
      skyUniforms.uTime.value = elapsed;
      surroundUniforms.uTime.value = elapsed;
      const tableWindBoost = p.weatherMode3D === 'rain' || p.weatherMode3D === 'snow' ? 1.45 : 0.88;
      heroForestPack.update(elapsed, { windStrength: 0.024 * tableWindBoost, sunDir: sunLight.position });
      heroUndergrowthPack.update(elapsed, { windStrength: 0.018 * tableWindBoost, sunDir: sunLight.position });
      tableMeadow.group.visible = (p.seasonPhase || 'summer') !== 'winter';
      if (tableMeadow.group.visible) {
        updateGrassMeadow(tableMeadow, elapsed, tableWindBoost);
      }
      tableHearthSmoke.update(elapsed, {
        timeOfDay: p.dioramaTimeOfDay || 'day',
        windBoost: tableWindBoost,
        opacityScale: (p.seasonPhase || 'summer') === 'winter' ? 1.18 : 1.0
      });
      valleyMistGroup.children.forEach((mp) => {
        const ud = mp.userData;
        mp.position.x = ud.baseX + Math.sin(elapsed * 0.24 + ud.phase) * 0.95;
        mp.position.z = ud.baseZ + Math.cos(elapsed * 0.19 + ud.phase) * 0.65;
      });

      // 1. Ручной залп всех горных батарей Имамата (кнопка «💥 Залп батарей (3D)»)
      if (salvoCommandRef.current !== lastHandledSalvoCmd) {
        lastHandledSalvoCmd = salvoCommandRef.current;
        const visibleCols = (p.liveImperialColumns || []).filter((c) => !c.fogHidden);
        const targetCol = visibleCols[0] || { x: 185, y: 112 };
        const targetW = mapToWorld(targetCol.x, targetCol.y);

        const talkhig = (p.liveFieldUnits || []).find((u) => u.id === 'unit_talkhig_artillery');
        if (talkhig) {
          fireArtilleryArc3D(mapToWorld(talkhig.x, talkhig.y), targetW, true);
          const ent = unitRegistry.get(talkhig.id);
          if (ent) ent.recoil = 1.0;
        }
        const capId = p.capitalNaibateId || 'vedeno';
        const capNaib = (p.naibates || []).find((n) => n.id === capId);
        if (capNaib?.coords) {
          fireArtilleryArc3D(mapToWorld(capNaib.coords.x, capNaib.coords.y), targetW, true);
        }
      }

      // 2. Автоматическая живая перестрелка над осаждёнными аулами + дым пожаров и костров
      ambientSiegeTimer -= dt;
      smokePlumeTimer -= dt;
      if (ambientSiegeTimer <= 0) {
        ambientSiegeTimer = 2.8 + Math.random() * 1.4;
        const besieged = (p.naibates || []).filter((n) => n.underSiege && n.coords);
        const visCols = (p.liveImperialColumns || []).filter((c) => !c.fogHidden);
        if (besieged.length > 0) {
          const nb = besieged[Math.floor(Math.random() * besieged.length)];
          const nbW = mapToWorld(nb.coords.x, nb.coords.y);
          const srcCol = visCols[0];
          const fromW = srcCol
            ? mapToWorld(srcCol.x, srcCol.y)
            : { wx: nbW.wx + 3.8, wy: nbW.wy + 0.2, wz: nbW.wz - 3.6 };
          if (Math.random() > 0.4) {
            fireArtilleryArc3D(fromW, nbW, false);
          } else {
            fireArtilleryArc3D(nbW, fromW, true);
          }
        }
      }

      if (smokePlumeTimer <= 0) {
        smokePlumeTimer = 0.16;
        (p.naibates || []).forEach((n) => {
          if (!n.underSiege || !n.coords) return;
          const { wx, wy, wz } = mapToWorld(n.coords.x, n.coords.y);
          // Густой двухслойный дым осад и пожаров над осаждённым аулом + редкие угли/вспышки
          smokeSys.spawnSmoke({
            x: wx + (Math.random() - 0.5) * 0.78,
            y: wy + 1.80,
            z: wz + (Math.random() - 0.5) * 0.78,
            vx: 0.30 + (Math.random() - 0.5) * 0.22,
            vy: 0.88 + Math.random() * 0.48,
            vz: (Math.random() - 0.5) * 0.22,
            scale: 0.50,
            grow: 1.04,
            life: 3.4,
            flash: Math.random() > 0.70,
            flashHex: '#ea580c',
            colorHex: '#475569',
            maxOpacity: 0.58
          });
        });
        (p.signalBeacons || []).forEach((b) => {
          if (!b.isLit) return;
          const bPos = resolvedBeaconPositions.get(b.id) || mapToWorld(b.x, b.y);
          // Высокий столб густого горного сигнального дыма, уносимого ветром с вершины хребта
          smokeSys.spawnSmoke({
            x: bPos.wx + (Math.random() - 0.5) * 0.16,
            y: bPos.wy + 1.88,
            z: bPos.wz + (Math.random() - 0.5) * 0.16,
            vx: 0.28 + (Math.random() - 0.5) * 0.08,
            vy: 1.05 + Math.random() * 0.36,
            vz: -0.09 + (Math.random() - 0.5) * 0.08,
            scale: 0.36 + Math.random() * 0.10,
            grow: 0.92,
            life: 2.85,
            flash: Math.random() > 0.52,
            flashHex: '#ea580c',
            colorHex: '#64748b',
            maxOpacity: 0.62
          });
        });
      }

      // 3. Плавная 60 FPS кинематика сотен Имамата: галоп коней, пыль из-под копыт и 3D-маршрут по перевалам
      const dynamicLabels = [];
      let registryChanged = false;

      {
        const seenUnitIds = new Set();
        let activeMarchUnit = null;

        (p.liveFieldUnits || []).forEach((u, idx) => {
          seenUnitIds.add(u.id);
          const isHero =
            u.id === 'unit_hadji_murat' ||
            u.id === 'unit_baysungur' ||
            u.id === 'unit_shamil' ||
            u.modelKey === 'hero_shamil';
          const isCannon = u.id === 'unit_talkhig_artillery';
          const isWagon = u.id === 'unit_powder_caravan';
          const key =
            u.id === 'unit_shamil' || u.modelKey === 'hero_shamil'
              ? 'hero_shamil'
              : u.id === 'unit_murtazek' || u.modelKey === 'hero_murtazek'
              ? 'hero_murtazek'
              : u.id === 'unit_hadji_murat'
              ? 'hero_hadji_murat'
              : u.id === 'unit_baysungur'
              ? 'hero_baysungur'
              : isCannon
              ? 'unicorn_cannon'
              : isWagon
              ? 'supply_wagon'
              : 'cavalry_naib';

          const targetW = mapToWorld(u.x, u.y);
          const isCavalryKey =
            key === 'hero_shamil' ||
            key === 'hero_hadji_murat' ||
            key === 'hero_baysungur' ||
            key === 'hero_murtazek' ||
            key === 'cavalry_naib';
          const isPhotorealCorpsKey = key === 'unicorn_cannon' || key === 'supply_wagon';
          let ent = unitRegistry.get(u.id);
          if (!ent) {
            const root = new THREE.Group();
            const inner = isCavalryKey
              ? createPhotorealCavalryInstance(key, { scale: 1.0, castShadow: true })
              : key === 'unicorn_cannon'
              ? createPhotorealUnicornCannonInstance({
                  variant: 'imamat',
                  includeAmmoChest: true,
                  scale: 1.12,
                  castShadow: true
                })
              : createPhotorealSupplyWagonInstance({
                  variant: 'imamat',
                  includeDraftHorse: true,
                  scale: 0.96,
                  castShadow: true
                });
            const meshes = [];
            inner.traverse((ch) => {
              if (ch.isMesh) {
                ch.castShadow = true;
                ch.receiveShadow = true;
                ch.userData = { ...ch.userData, kind: 'unit', id: u.id, raw: u };
                meshes.push(ch);
              }
            });
            const ringMat = new THREE.MeshBasicMaterial({
              color: '#34d399',
              transparent: true,
              opacity: 0.74,
              depthWrite: false,
              side: THREE.DoubleSide
            });
            const ring = new THREE.Mesh(sharedUnitRingGeo, ringMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.07;

            const legendGroup = new THREE.Group();
            const legendOuter = new THREE.Mesh(sharedLegendOuterRingGeo, sharedLegendAuraMat);
            legendOuter.rotation.x = -Math.PI / 2;
            legendOuter.position.y = 0.085;
            const legendStar = new THREE.Mesh(sharedLegendStarGeo, sharedLegendGoldMat);
            legendStar.rotation.x = -Math.PI / 2;
            legendStar.position.y = 0.1;
            const legendCrown = new THREE.Mesh(sharedLegendCrownGeo, sharedLegendGoldMat);
            legendCrown.position.y = 2.62;
            legendGroup.add(legendOuter, legendStar, legendCrown);
            legendGroup.visible = false;

            // Ночной факел всадника (включается при ночных вылазках)
            const nightTorch = new THREE.PointLight('#fb923c', 0, 9.5, 1.6);
            nightTorch.position.set(0, 1.6, 0.3);
            root.add(inner, ring, legendGroup, nightTorch);
            root.position.set(targetW.wx, targetW.wy, targetW.wz);
            mobileLayer.add(root);
            ent = {
              root,
              inner,
              isPhotorealCavalry: isCavalryKey,
              isPhotorealCorps: isPhotorealCorpsKey,
              ring,
              ringMat,
              legendGroup,
              legendStar,
              legendCrown,
              nightTorch,
              meshes,
              wx: targetW.wx,
              wy: targetW.wy,
              wz: targetW.wz,
              rotY: Math.PI + ((u.headingDeg || 0) * Math.PI) / 180,
              dustCooldown: 0,
              recoil: 0,
              seed: idx * 1.7
            };
            unitRegistry.set(u.id, ent);
            registryChanged = true;
          }

          if (!ent) return;

          const dx = targetW.wx - ent.wx;
          const dz = targetW.wz - ent.wz;
          const distDelta = Math.hypot(dx, dz);
          const lerpFactor = Math.min(1, dt * 8.5);
          ent.wx += dx * lerpFactor;
          ent.wz += dz * lerpFactor;
          const groundNow = mapToWorld(ent.wx * 10 + 350, ent.wz * 10 + 230).wy;
          ent.wy += (groundNow - ent.wy) * Math.min(1, dt * 12);

          const desiredRotY =
            distDelta > 0.02
              ? Math.atan2(-dx, -dz) + Math.PI
              : Math.PI + ((u.headingDeg || 0) * Math.PI) / 180;
          ent.rotY += (desiredRotY - ent.rotY) * Math.min(1, dt * 7);

          const isSel = u.id === p.selectedUnitId;
          const isMoving = u.status === 'moving' || distDelta > 0.025;
          ent.root.position.set(ent.wx, ent.wy, ent.wz);
          ent.inner.rotation.y = ent.rotY;
          ent.inner.scale.setScalar(isHero ? (isSel ? 1.28 : 1.15) : isSel ? 1.15 : 0.98);

          if (ent.nightTorch) {
            ent.nightTorch.intensity =
              p.dioramaTimeOfDay === 'night' && (isHero || isSel || isMoving)
                ? 2.2 + Math.sin(elapsed * 9 + ent.seed) * 0.45
                : 0;
          }

          if (ent.recoil > 0.01) {
            ent.inner.position.z = ent.recoil * 0.35;
            ent.recoil = Math.max(0, ent.recoil - dt * 2.5);
          } else {
            ent.inner.position.z = 0;
          }

          if (isMoving) {
            if (ent.isPhotorealCavalry || ent.isPhotorealCorps) {
              ent.inner.position.y = 0;
              ent.inner.rotation.x = 0;
            } else if (!isCannon && !isWagon) {
              const stride = elapsed * 13.0 + ent.seed;
              ent.inner.position.y = Math.abs(Math.sin(stride)) * 0.22;
              ent.inner.rotation.x = Math.sin(stride) * 0.11;
            } else {
              ent.inner.position.y = Math.abs(Math.sin(elapsed * 17.0 + ent.seed)) * 0.06;
              ent.inner.rotation.x = 0;
            }
            ent.dustCooldown -= dt;
            if (ent.dustCooldown <= 0) {
              ent.dustCooldown = 0.08;
              smokeSys.spawnSmoke({
                x: ent.wx + (Math.random() - 0.5) * 0.32,
                y: ent.wy + 0.13,
                z: ent.wz + (Math.random() - 0.5) * 0.32,
                vx: (Math.random() - 0.5) * 0.42,
                vy: 0.28 + Math.random() * 0.26,
                vz: (Math.random() - 0.5) * 0.42,
                scale: 0.26 + Math.random() * 0.14,
                grow: 0.65,
                life: 0.9,
                colorHex: p.seasonPhase === 'winter' ? '#cbd5e1' : '#b8a68e',
                maxOpacity: 0.45
              });
            }
          } else {
            ent.inner.position.y =
              ent.isPhotorealCavalry || ent.isPhotorealCorps
                ? 0
                : Math.sin(elapsed * 2.4 + ent.seed) * 0.025;
            ent.inner.rotation.x = 0;
          }
          let cavSlopePitch = 0;
          let cavSlopeRoll = 0;
          if (ent.isPhotorealCavalry) {
            const curMapX = ent.wx * 10 + 350;
            const curMapY = ent.wz * 10 + 230;
            const fwdX = Math.sin(ent.rotY);
            const fwdZ = Math.cos(ent.rotY);
            const leftX = Math.cos(ent.rotY);
            const leftZ = -Math.sin(ent.rotY);
            const dW = 0.56;
            const dL = 0.34;
            const hFwd = mapToWorld(
              Math.max(0, Math.min(700, curMapX + fwdX * dW * 10)),
              Math.max(0, Math.min(460, curMapY + fwdZ * dW * 10))
            ).wy;
            const hBack = mapToWorld(
              Math.max(0, Math.min(700, curMapX - fwdX * dW * 10)),
              Math.max(0, Math.min(460, curMapY - fwdZ * dW * 10))
            ).wy;
            const hLeft = mapToWorld(
              Math.max(0, Math.min(700, curMapX + leftX * dL * 10)),
              Math.max(0, Math.min(460, curMapY + leftZ * dL * 10))
            ).wy;
            const hRight = mapToWorld(
              Math.max(0, Math.min(700, curMapX - leftX * dL * 10)),
              Math.max(0, Math.min(460, curMapY - leftZ * dL * 10))
            ).wy;
            const tgtPitch = Math.max(-0.34, Math.min(0.34, -Math.atan2(hFwd - hBack, 2 * dW)));
            const tgtRoll = Math.max(-0.28, Math.min(0.28, Math.atan2(hLeft - hRight, 2 * dL)));
            ent.slopePitch = (ent.slopePitch ?? tgtPitch) + (tgtPitch - (ent.slopePitch ?? tgtPitch)) * Math.min(1, dt * 8);
            ent.slopeRoll = (ent.slopeRoll ?? tgtRoll) + (tgtRoll - (ent.slopeRoll ?? tgtRoll)) * Math.min(1, dt * 8);
            cavSlopePitch = ent.slopePitch;
            cavSlopeRoll = ent.slopeRoll;
          }
          updateGlbArticulation(ent.inner, {
            elapsed,
            dt,
            phase: ent.seed,
            moving: isMoving,
            selected: isSel,
            recoil: ent.recoil,
            slopePitch: cavSlopePitch,
            slopeRoll: cavSlopeRoll
          });

          ent.ring.visible = isSel || isHero || Boolean(u.legendaryHero);
          if (ent.ring.visible) {
            ent.ringMat.color.set(
              u.legendaryHero
                ? '#fbbf24'
                : isSel
                ? '#34d399'
                : u.id === 'unit_hadji_murat'
                ? '#ef4444'
                : '#10b981'
            );
          }

          if (ent.legendGroup) {
            ent.legendGroup.visible = Boolean(u.legendaryHero);
            if (u.legendaryHero) {
              ent.legendStar.rotation.z = elapsed * 0.85 + ent.seed;
              ent.legendCrown.rotation.y = elapsed * 1.45;
              ent.legendCrown.position.y =
                (isHero ? 2.65 : 2.32) + Math.sin(elapsed * 2.8 + ent.seed) * 0.1;
            }
          }

          if (
            (isSel || isMoving) &&
            Number.isFinite(u.targetX) &&
            Number.isFinite(u.targetY) &&
            Math.hypot(u.targetX - u.x, u.targetY - u.y) > 8
          ) {
            activeMarchUnit = u;
          }

          const stars = u.vetXp ? '★'.repeat(Math.min(3, u.vetXp)) + ' ' : '';
          const crownPrefix = u.legendaryHero ? '👑 ' : '';
          dynamicLabels.push({
            key: `un-${u.id}`,
            wx: ent.wx,
            wy: ent.wy + (u.legendaryHero ? 3.2 : isHero ? 2.9 : 2.55),
            wz: ent.wz,
            priority: isSel || isHero || u.legendaryHero || isMoving ? 1 : 2,
            tone: u.legendaryHero ? 'legend_hero' : isSel ? 'unit_sel' : 'unit',
            textRu: `${crownPrefix}${isMoving ? '🏇 ' : ''}${stars}${u.badgeRu} (${u.sabers ?? 180})`,
            textEn: `${crownPrefix}${isMoving ? '🏇 ' : ''}${stars}${u.badgeEn} (${u.sabers ?? 180})`,
            onClick: () => p.setSelectedUnitId && p.setSelectedUnitId(u.id)
          });
        });

        unitRegistry.forEach((ent, id) => {
          if (!seenUnitIds.has(id)) {
            mobileLayer.remove(ent.root);
            ent.ringMat.dispose();
            if (ent.isPhotorealCavalry) {
              disposePhotorealCavalryInstance(ent.inner);
            }
            if (ent.isPhotorealCorps) {
              disposePhotorealCorpsInstance(ent.inner);
            }
            unitRegistry.delete(id);
            registryChanged = true;
          }
        });

        const activeCapId = p.capitalNaibateId || 'vedeno';
        const activeCapNaib = (p.naibates || []).find((n) => n.id === activeCapId && n.coords);
        const capHeroSig = activeCapNaib ? `${activeCapId}:${activeCapNaib.coords.x},${activeCapNaib.coords.y}` : '';
        if (capHeroSig !== lastCapitalHeroKey) {
          lastCapitalHeroKey = capHeroSig;
          while (ceremonialCapitalHeroes.length > 0) {
            const oldH = ceremonialCapitalHeroes.pop();
            mobileLayer.remove(oldH.mesh);
            disposePhotorealCavalryInstance(oldH.mesh);
          }
          if (activeCapNaib) {
            [
              { key: 'hero_shamil', dx: 15, dy: 14, rotY: -0.35, scale: 0.96, phase: 0.2 },
              { key: 'hero_murtazek', dx: -16, dy: 13, rotY: 0.28, scale: 0.90, phase: 1.7 }
            ].forEach((cfg) => {
              const cw = mapToWorld(activeCapNaib.coords.x + cfg.dx, activeCapNaib.coords.y + cfg.dy);
              const mesh = createPhotorealCavalryInstance(cfg.key, {
                scale: cfg.scale,
                castShadow: true
              });
              mesh.position.set(cw.wx, cw.wy + 0.01, cw.wz);
              mesh.rotation.y = cfg.rotY;
              mobileLayer.add(mesh);
              ceremonialCapitalHeroes.push({ mesh, phase: cfg.phase });
            });
          }
        }
        ceremonialCapitalHeroes.forEach((h) => {
          updatePhotorealCavalry(h.mesh, { elapsed, dt, phase: h.phase, moving: false });
        });

        const activeRibbonKeys = new Set();
        if (activeMarchUnit) {
          const rawPts =
            activeMarchUnit.waypoints && activeMarchUnit.waypoints.length > 1
              ? activeMarchUnit.waypoints.slice(activeMarchUnit.waypointIdx || 0)
              : [
                  { x: activeMarchUnit.x, y: activeMarchUnit.y },
                  { x: activeMarchUnit.targetX, y: activeMarchUnit.targetY }
                ];
          let ptCount = 0;
          const startW = mapToWorld(activeMarchUnit.x, activeMarchUnit.y);
          const ribbonPts = [{ x: startW.wx, z: startW.wz }];
          activeRoutePositions[0] = startW.wx;
          activeRoutePositions[1] = startW.wy + 0.24;
          activeRoutePositions[2] = startW.wz;
          ptCount = 1;
          for (let ri = 0; ri < rawPts.length && ptCount < MAX_ROUTE_PTS; ri++) {
            const w = mapToWorld(rawPts[ri].x, rawPts[ri].y);
            activeRoutePositions[ptCount * 3] = w.wx;
            activeRoutePositions[ptCount * 3 + 1] = w.wy + 0.25;
            activeRoutePositions[ptCount * 3 + 2] = w.wz;
            ribbonPts.push({ x: w.wx, z: w.wz });
            ptCount++;
          }
          activeRoutePosAttr.needsUpdate = true;
          activeRouteGeo.setDrawRange(0, ptCount);
          activeRouteLine.visible = true;

          activeRibbonKeys.add('imamat_march');
          marchRibbonSys.setRibbon('imamat_march', {
            rawPoints: ribbonPts,
            sampleY: sampleWorldY,
            colorHex: '#10b981',
            accentHex: '#fef08a',
            halfWidth: 0.28,
            yOffset: 0.21,
            speed: 1.85,
            opacity: 0.86,
            dashed: false,
            signature: ribbonPts.map((pt) => `${pt.x.toFixed(1)},${pt.z.toFixed(1)}`).join('|')
          });

          const destW = mapToWorld(activeMarchUnit.targetX, activeMarchUnit.targetY);
          routeTargetBeacon.position.set(destW.wx, destW.wy + 0.11, destW.wz);
          routeTargetBeacon.scale.setScalar(0.85 + Math.sin(elapsed * 5.0) * 0.18);
          routeTargetBeacon.visible = true;
        } else {
          activeRouteLine.visible = false;
          routeTargetBeacon.visible = false;
        }

        // 4. Плавное движение колонн РИ и сухарных обозов
        const seenColIds = new Set();
        (p.liveImperialColumns || []).forEach((col, idx) => {
          if (col.fogHidden) return;
          seenColIds.add(col.id);
          const colW = mapToWorld(col.x, col.y);
          const origX = col.originX ?? 260;
          const origY = col.originY ?? 48;
          const ratio = col.supplyCut ? 0.5 : Math.max(0.2, Math.min(0.9, col.convoyProgress ?? 0.45));
          const origW = mapToWorld(origX, origY);
          const rawRoadDx = colW.wx - origW.wx;
          const rawRoadDz = colW.wz - origW.wz;
          const rawRoadDist = Math.hypot(rawRoadDx, rawRoadDz);
          let rawConvWx = origW.wx + rawRoadDx * ratio;
          let rawConvWz = origW.wz + rawRoadDz * ratio;
          if (rawRoadDist > 0.2 && rawRoadDist < 5.8) {
            const ux = rawRoadDx / rawRoadDist;
            const uz = rawRoadDz / rawRoadDist;
            const backDist = Math.max(2.15, rawRoadDist * (1 - ratio));
            rawConvWx = colW.wx - ux * backDist;
            rawConvWz = colW.wz - uz * backDist;
            // Если звёздчатые бастионы крепости слишком близко, выводим обоз на чистую обочину дороги рядом с колонной!
            if (Math.hypot(rawConvWx - origW.wx, rawConvWz - origW.wz) < 2.45) {
              rawConvWx = colW.wx - ux * 1.45 - uz * 2.05;
              rawConvWz = colW.wz - uz * 1.45 + ux * 2.05;
            }
          }
          const convW = mapToWorld(
            Math.max(0, Math.min(700, rawConvWx * 10 + 350)),
            Math.max(0, Math.min(460, rawConvWz * 10 + 230))
          );

          let cent = columnRegistry.get(col.id);
          if (!cent) {
            const colRoot = createPhotorealImperialColumnInstance({
              scale: 1.05,
              castShadow: true
            });
            const meshes = [];
            colRoot.traverse((ch) => {
              if (ch.isMesh) {
                ch.castShadow = true;
                ch.receiveShadow = true;
                ch.userData = { ...ch.userData, kind: 'column', id: col.id, raw: col };
                meshes.push(ch);
              }
            });

            const convoyRoot = createPhotorealSupplyWagonInstance({
              includeDraftHorse: true,
              scale: 0.94,
              castShadow: true
            });
            const convoyMeshes = [];
            convoyRoot.traverse((ch) => {
              if (ch.isMesh) {
                ch.castShadow = true;
                ch.receiveShadow = true;
                ch.userData = { ...ch.userData, kind: 'convoy', id: col.id, raw: col };
                convoyMeshes.push(ch);
              }
            });

            const lineMat = new THREE.LineBasicMaterial({
              color: '#f59e0b',
              transparent: true,
              opacity: 0.72
            });
            const supplyPositions = new Float32Array(9);
            const supplyPosAttr = new THREE.BufferAttribute(supplyPositions, 3);
            supplyPosAttr.setUsage(THREE.DynamicDrawUsage);
            const supplyGeo = new THREE.BufferGeometry();
            supplyGeo.setAttribute('position', supplyPosAttr);
            const supplyLine = new THREE.Line(supplyGeo, lineMat);

            const initMarchYaw = Math.atan2(colW.wx - origW.wx, colW.wz - origW.wz);
            colRoot.rotation.y = initMarchYaw;

            mobileLayer.add(colRoot, convoyRoot, supplyLine);
            cent = {
              colRoot,
              convoyRoot,
              supplyLine,
              supplyPositions,
              supplyPosAttr,
              lineMat,
              meshes,
              convoyMeshes,
              wx: colW.wx,
              wy: colW.wy,
              wz: colW.wz,
              rotY: initMarchYaw,
              cwx: convW.wx,
              cwy: convW.wy,
              cwz: convW.wz,
              seed: idx * 2.1
            };
            columnRegistry.set(col.id, cent);
            registryChanged = true;
          }

          if (!cent) return;
          const clerp = Math.min(1, dt * 6.5);
          const cdx = colW.wx - cent.wx;
          const cdz = colW.wz - cent.wz;
          cent.wx += cdx * clerp;
          cent.wy += (colW.wy - cent.wy) * clerp;
          cent.wz += cdz * clerp;
          const marchVecX = Math.hypot(cdx, cdz) > 0.02 ? cdx : colW.wx - origW.wx;
          const marchVecZ = Math.hypot(cdx, cdz) > 0.02 ? cdz : colW.wz - origW.wz;
          if (Math.hypot(marchVecX, marchVecZ) > 0.01) {
            cent.rotY = Math.atan2(marchVecX, marchVecZ);
          }
          const colMoving = Math.hypot(cdx, cdz) > 0.015 || !col.supplyCut;
          cent.colRoot.position.set(cent.wx, cent.wy, cent.wz);
          cent.colRoot.rotation.y = cent.rotY;
          updateGlbArticulation(cent.colRoot, {
            elapsed,
            dt,
            phase: cent.seed,
            moving: colMoving
          });

          cent.cwx += (convW.wx - cent.cwx) * clerp;
          cent.cwy += (convW.wy - cent.cwy) * clerp;
          cent.cwz += (convW.wz - cent.cwz) * clerp;
          cent.convoyRoot.visible = !col.supplyCut;
          if (!col.supplyCut) {
            cent.convoyRoot.position.set(cent.cwx, cent.cwy, cent.cwz);
            cent.convoyRoot.lookAt(cent.wx, cent.cwy, cent.wz);
            updateGlbArticulation(cent.convoyRoot, {
              elapsed,
              dt,
              phase: cent.seed + 0.8,
              moving: true
            });
          }

          cent.lineMat.color.set(col.supplyCut ? '#ef4444' : '#d97706');
          const sp = cent.supplyPositions;
          sp[0] = origW.wx;
          sp[1] = origW.wy + 0.16;
          sp[2] = origW.wz;
          sp[3] = cent.cwx;
          sp[4] = cent.cwy + 0.2;
          sp[5] = cent.cwz;
          sp[6] = cent.wx;
          sp[7] = cent.wy + 0.16;
          sp[8] = cent.wz;
          cent.supplyPosAttr.needsUpdate = true;

          // 3D-лента линии снабжения (обоз -> колонна) и багровая стрела вектора наступления колонны РИ
          const supKey = `col_sup_${col.id}`;
          activeRibbonKeys.add(supKey);
          marchRibbonSys.setRibbon(supKey, {
            rawPoints: [
              { x: origW.wx, z: origW.wz },
              { x: cent.cwx, z: cent.cwz },
              { x: cent.wx, z: cent.wz }
            ],
            sampleY: sampleWorldY,
            colorHex: col.supplyCut ? '#ef4444' : '#d97706',
            accentHex: col.supplyCut ? '#fca5a5' : '#fde68a',
            halfWidth: 0.17,
            yOffset: 0.16,
            speed: col.supplyCut ? 0.5 : 1.15,
            opacity: col.supplyCut ? 0.62 : 0.68,
            dashed: true,
            signature: `${origW.wx.toFixed(1)},${origW.wz.toFixed(1)}|${cent.wx.toFixed(1)},${cent.wz.toFixed(1)}|${col.supplyCut ? 1 : 0}`
          });

          if (col.status !== 'retreating' && col.status !== 'routed' && col.targetNaibateId) {
            const tgtNb = (p.naibates || []).find((n) => n.id === col.targetNaibateId && n.coords);
            if (tgtNb) {
              const tgtW = mapToWorld(tgtNb.coords.x, tgtNb.coords.y);
              if (Math.hypot(tgtW.wx - cent.wx, tgtW.wz - cent.wz) > 1.8) {
                const advKey = `col_adv_${col.id}`;
                activeRibbonKeys.add(advKey);
                marchRibbonSys.setRibbon(advKey, {
                  rawPoints: [
                    { x: cent.wx, z: cent.wz },
                    { x: tgtW.wx, z: tgtW.wz }
                  ],
                  sampleY: sampleWorldY,
                  colorHex: '#e11d48',
                  accentHex: '#fecdd3',
                  halfWidth: 0.22,
                  yOffset: 0.19,
                  speed: 1.45,
                  opacity: 0.68,
                  dashed: false,
                  signature: `${cent.wx.toFixed(1)},${cent.wz.toFixed(1)}->${tgtW.wx.toFixed(1)},${tgtW.wz.toFixed(1)}`
                });
              }
            }
          }

          dynamicLabels.push({
            key: `col-${col.id}`,
            wx: cent.wx,
            wy: cent.wy + 2.32,
            wz: cent.wz,
            priority: 1,
            tone: 'enemy',
            textRu: `⚔ ${col.badgeRu} (${col.bayonets})`,
            textEn: `⚔ ${col.badgeEn} (${col.bayonets})`,
            onClick: () => p.handleInterceptImperialColumn && p.handleInterceptImperialColumn(col.id)
          });

          if (!col.supplyCut) {
            dynamicLabels.push({
              key: `conv-${col.id}`,
              wx: cent.cwx,
              wy: cent.cwy + 1.52,
              wz: cent.cwz,
              priority: 2,
              tone: 'convoy',
              textRu: `🥖 Обоз ${Math.round(ratio * 100)}%`,
              textEn: `🥖 Convoy ${Math.round(ratio * 100)}%`,
              onClick: () => p.handleSeverColumnSupplyLine && p.handleSeverColumnSupplyLine(col.id)
            });
          }
        });

        columnRegistry.forEach((cent, id) => {
          if (!seenColIds.has(id)) {
            mobileLayer.remove(cent.colRoot, cent.convoyRoot, cent.supplyLine);
            disposePhotorealCorpsInstance(cent.colRoot);
            disposePhotorealCorpsInstance(cent.convoyRoot);
            cent.supplyLine.geometry.dispose();
            cent.lineMat.dispose();
            columnRegistry.delete(id);
            registryChanged = true;
          }
        });

        if (registryChanged) {
          rebuildPickablesList();
        }

        // 4.5. Спринт 6: Анимация 3D-стрелок намерений ИИ и объёмного тумана войны за перевалами
        syncIntelOverlays();
        const showIntel = Boolean(p.showIntelOverlay3D);
        aiIntentAnimItems.forEach((item) => {
          item.pulses.forEach((pm, kIdx) => {
            const u = (elapsed * item.speed + item.phase + kIdx / item.pulses.length) % 1;
            const pt = item.curve.getPointAt(u);
            pm.position.copy(pt);
          });
          if (item.targetRing) {
            const pulseSc = 0.88 + Math.sin(elapsed * 4.4 + item.phase) * 0.16;
            item.targetRing.scale.setScalar(pulseSc);
          }
        });

        const fogPasses = p.reconIntel?.fogPassSectors || [];
        fogPasses.forEach((fp, fpIdx) => {
          let bank = fogPassRegistry.get(fp.id);
          if (!bank) {
            const fw = mapToWorld(fp.x, fp.y);
            const mat = new THREE.MeshBasicMaterial({
              map: fogCloudTex,
              transparent: true,
              opacity: 0,
              depthWrite: false,
              side: THREE.DoubleSide
            });
            const puffs = [];
            [
              { dx: 0, dz: 0, dy: 2.15, sc: fp.radius * 0.195 },
              { dx: -2.1, dz: 1.05, dy: 2.48, sc: fp.radius * 0.155 },
              { dx: 2.2, dz: -0.95, dy: 2.35, sc: fp.radius * 0.165 }
            ].forEach((cfg, pIdx) => {
              const mesh = new THREE.Mesh(sharedFogPlaneGeo, mat);
              mesh.rotation.x = -Math.PI / 2;
              mesh.rotation.z = fpIdx * 0.8 + pIdx * 1.4;
              mesh.scale.set(cfg.sc, cfg.sc * 0.86, 1);
              mesh.position.set(fw.wx + cfg.dx, fw.wy + cfg.dy, fw.wz + cfg.dz);
              mesh.userData.excludeFromGtao = true;
              fogOfWarGroup.add(mesh);
              puffs.push({ mesh, baseX: fw.wx + cfg.dx, baseZ: fw.wz + cfg.dz, phase: fpIdx * 1.3 + pIdx * 2.1 });
            });
            bank = { mat, puffs, fw, curOpacity: 0 };
            fogPassRegistry.set(fp.id, bank);
          }
          const targetOp = showIntel && orbitRef.current.radius > 16 ? fp.fogOpacity * 0.64 : 0;
          bank.curOpacity += (targetOp - bank.curOpacity) * Math.min(1, dt * 3.5);
          bank.mat.opacity = bank.curOpacity;
          const visNow = bank.curOpacity > 0.02;
          bank.puffs.forEach((pf) => {
            pf.mesh.visible = visNow;
            if (visNow) {
              pf.mesh.position.x = pf.baseX + Math.sin(elapsed * 0.24 + pf.phase) * 0.72;
              pf.mesh.position.z = pf.baseZ + Math.cos(elapsed * 0.19 + pf.phase) * 0.55;
            }
          });
          if (showIntel && !fp.revealed && fp.hasHiddenThreat) {
            dynamicLabels.push({
              key: `fog-warn-${fp.id}`,
              wx: bank.fw.wx,
              wy: bank.fw.wy + 2.75,
              wz: bank.fw.wz,
              priority: 2,
              tone: 'fog_warn',
              textRu: `🌫️ ? Скрытая колонна (${fp.nameRu.split(' ')[0]})`,
              textEn: `🌫️ ? Hidden Column (${fp.nameEn.split(' ')[0]})`,
              onClick: () => setIntelPanelOpen(true)
            });
          }
        });

        if (showIntel && p.intelPanelOpen) {
          (p.kunakSpyRings || []).forEach((k) => {
            if (k.active) return;
            const kw = mapToWorld(k.x, k.y);
            dynamicLabels.push({
              key: `kunak-dormant-${k.id}`,
              wx: kw.wx,
              wy: kw.wy + 1.9,
              wz: kw.wz,
              priority: 1,
              tone: 'kunak',
              textRu: `🕵️ ${k.badgeRu} (45₽)`,
              textEn: `🕵️ ${k.badgeEn} (45r)`,
              onClick: () => p.handleActivateSingleKunakRing && p.handleActivateSingleKunakRing(k.id)
            });
          });
        }
        marchRibbonSys.hideUnused(activeRibbonKeys);
      }

      // 5. Полёт живых 3D-ядер между батареями, светящиеся дуги осад и ударные кольца взрывов
      marchRibbonSys.update(elapsed);

      if (frameNum % 20 === 0) {
        const visColsForSiege = (p.liveImperialColumns || []).filter((c) => !c.fogHidden);
        const ambientArcs = (p.naibates || [])
          .filter((n) => n.underSiege && n.coords)
          .slice(0, 5)
          .map((nb) => {
            const nbW = mapToWorld(nb.coords.x, nb.coords.y);
            let bestColW = null;
            let bestDist = Infinity;
            visColsForSiege.forEach((c) => {
              const cw = mapToWorld(c.x, c.y);
              const d = Math.hypot(cw.wx - nbW.wx, cw.wz - nbW.wz);
              if (d < bestDist && d > 1.6 && d < 28) {
                bestDist = d;
                bestColW = cw;
              }
            });
            const srcW = bestColW || {
              wx: nbW.wx + 3.8,
              wy: sampleWorldY(nbW.wx + 3.8, nbW.wz - 3.4),
              wz: nbW.wz - 3.4
            };
            const dArc = Math.hypot(nbW.wx - srcW.wx, nbW.wz - srcW.wz);
            return {
              from: { x: srcW.wx, y: srcW.wy + 0.45, z: srcW.wz },
              to: { x: nbW.wx, y: nbW.wy + 0.45, z: nbW.wz },
              apex: Math.min(6.4, Math.max(2.0, dArc * 0.28)),
              halfWidth: 0.08
            };
          });
        siegeArcSys.setAmbientSiegeArcs(ambientArcs);
      }

      salvoFlashLight.intensity *= 0.84;
      for (let s = activeTableShells.length - 1; s >= 0; s--) {
        const sh = activeTableShells[s];
        sh.progress += dt * sh.speed;
        sh.trailTimer += dt;
        const u = Math.min(1, sh.progress);
        sh.mesh.position.lerpVectors(sh.from, sh.to, u);
        sh.mesh.position.y += Math.sin(u * Math.PI) * sh.apex;

        if (sh.trailTimer > 0.055) {
          sh.trailTimer = 0;
          smokeSys.spawnSmoke({
            x: sh.mesh.position.x,
            y: sh.mesh.position.y,
            z: sh.mesh.position.z,
            vx: 0,
            vy: 0.22,
            vz: 0,
            scale: 0.24,
            grow: 0.58,
            life: 0.9,
            flash: true,
            flashHex: '#d97706',
            colorHex: '#cbd5e1',
            maxOpacity: 0.44
          });
        }

        if (sh.progress >= 1) {
          const hit = sh.to;
          playSpatialBattleSound('explosion_3d', hit, {
            enabled: Boolean(p.soundEnabled),
            environment: 'strategic'
          });
          playSpatialBattleSound('blade_clash_3d', hit, {
            enabled: Boolean(p.soundEnabled),
            environment: 'strategic',
            volume: 0.55
          });
          salvoFlashLight.position.set(hit.x, hit.y + 0.8, hit.z);
          salvoFlashLight.color.set('#fb923c');
          salvoFlashLight.intensity = 7.4;
          siegeArcSys.spawnImpactShockwave({
            x: hit.x,
            y: hit.y - 0.35,
            z: hit.z,
            colorHex: sh.isFriendly ? '#fbbf24' : '#fb7185',
            maxRadius: 1.85,
            life: 0.92
          });
          combatVfx.spawnBattleExplosion({
            x: hit.x,
            y: hit.y + 0.28,
            z: hit.z,
            scale: 1.38,
            colorHex: sh.isFriendly ? '#fb923c' : '#f43f5e'
          });
          combatVfx.spawnMeleeClash({
            x: hit.x,
            y: hit.y + 0.45,
            z: hit.z,
            count: 3,
            radius: 0.95
          });
          for (let k = 0; k < 14; k++) {
            smokeSys.spawnSmoke({
              x: hit.x + (Math.random() - 0.5) * 0.52,
              y: hit.y + 0.22,
              z: hit.z + (Math.random() - 0.5) * 0.52,
              vx: (Math.random() - 0.5) * 1.35,
              vy: 0.72 + Math.random() * 0.95,
              vz: (Math.random() - 0.5) * 1.35,
              scale: 0.48 + Math.random() * 0.24,
              grow: 1.15,
              life: 2.6 + Math.random() * 1.4,
              flash: k < 4,
              flashHex: '#fb923c',
              colorHex: k < 4 ? '#e2e8f0' : '#94a3b8',
              maxOpacity: k < 4 ? 0.68 : 0.52
            });
          }
          fxLayer.remove(sh.mesh);
          sh.mat.dispose();
          activeTableShells.splice(s, 1);
        }
      }

      // 6. Анимация клубящегося порохового дыма, дорожной пыли и светящихся дуг осад
      tableVolleyPulse = Math.max(0, tableVolleyPulse - dt * 1.5);
      smokeSys.update(dt, camera, 0.28, 0.06);
      combatVfx.update(dt);
      siegeArcSys.update(dt, elapsed);

      // 7. Динамическое физическое освещение и горная погода Кавказа
      const effWeather =
        p.weatherMode3D === 'auto'
          ? p.seasonPhase === 'winter'
            ? 'snow'
            : (p.seasonPhase === 'autumn' || p.seasonPhase === 'spring') && p.weatherOverlayEnabled
            ? 'rain'
            : 'clear'
          : p.weatherMode3D || 'clear';

      if (p.dioramaTimeOfDay === 'sunset') {
        sunLight.color.set('#ff9d5c');
        sunLight.intensity = 2.35;
        sunLight.position.set(-46, 15, 16);
        hemiLight.color.set('#fed7aa');
        hemiLight.groundColor.set('#3b2316');
        hemiLight.intensity = 0.84;
        bounceLight.color.set('#f97316');
        bounceLight.intensity = 0.28;
        frontRimLight.color.set('#fdba74');
        frontRimLight.intensity = 0.42;
        oilLampLight.intensity = 0.75;
        skyUniforms.topColor.value.set('#1a1838');
        skyUniforms.midColor.value.set('#8c3c29');
        skyUniforms.horizonColor.value.set('#e69453');
        skyUniforms.sunGlowColor.value.set('#ffb26b');
        skyUniforms.cloudTint.value.set('#f7b786');
        skyUniforms.nightStarMix.value = 0.16;
        scene.fog.color.set('#7a4b3a');
        scene.fog.density = 0.0029;
        ridgeMat.color.set('#d99b78');
        if (ridgeMat.userData?.shaderUniforms?.uHazeColor) {
          ridgeMat.userData.shaderUniforms.uHazeColor.value.set('#e69453');
        }
        surroundUniforms.uTint.value.set('#f5b88e');
        mistMat.color.set('#f5cba7');
        mistMat.opacity = 0.19;
        sharedSaklyaWinMat.color.set('#fde68a');
        sharedSaklyaWinMat.emissiveIntensity = 1.45;
        terrainUniforms.uCloudShadowStrength.value = 0.26;
        riverMat.uniforms.uLightScale.value = 0.68;
        riverMat.uniforms.uSunColor.value.set('#ffb36b');
        riverMat.uniforms.uSkyTint.value.set('#e89961');
        if (bloomPass) bloomPass.strength = 0.28;
      } else if (p.dioramaTimeOfDay === 'night') {
        sunLight.color.set('#93c5fd');
        sunLight.intensity = 1.05;
        sunLight.position.set(26, 36, -22);
        hemiLight.color.set('#60a5fa');
        hemiLight.groundColor.set('#141e2e');
        hemiLight.intensity = 0.54;
        bounceLight.color.set('#38bdf8');
        bounceLight.intensity = 0.22;
        frontRimLight.color.set('#60a5fa');
        frontRimLight.intensity = 0.28;
        oilLampLight.intensity = 1.05;
        skyUniforms.topColor.value.set('#030814');
        skyUniforms.midColor.value.set('#0c1b30');
        skyUniforms.horizonColor.value.set('#1d3352');
        skyUniforms.sunGlowColor.value.set('#93c5fd');
        skyUniforms.cloudTint.value.set('#273b56');
        skyUniforms.nightStarMix.value = 1.0;
        scene.fog.color.set('#0f1d30');
        scene.fog.density = 0.0034;
        ridgeMat.color.set('#476282');
        if (ridgeMat.userData?.shaderUniforms?.uHazeColor) {
          ridgeMat.userData.shaderUniforms.uHazeColor.value.set('#1d3352');
        }
        surroundUniforms.uTint.value.set('#3b597d');
        mistMat.color.set('#7aa2c9');
        mistMat.opacity = 0.14;
        sharedSaklyaWinMat.color.set('#fde68a');
        sharedSaklyaWinMat.emissiveIntensity = 2.35;
        terrainUniforms.uCloudShadowStrength.value = 0.14;
        riverMat.uniforms.uLightScale.value = 0.26;
        riverMat.uniforms.uSunColor.value.set('#bae6fd');
        riverMat.uniforms.uSkyTint.value.set('#38bdf8');
        if (bloomPass) bloomPass.strength = 0.34;
      } else {
        sunLight.color.set('#fff5de');
        sunLight.intensity = 2.42;
        sunLight.position.set(-34, 42, -18);
        hemiLight.color.set('#dbeafe');
        hemiLight.groundColor.set('#574736');
        hemiLight.intensity = 1.06;
        bounceLight.color.set('#93c5fd');
        bounceLight.intensity = 0.44;
        frontRimLight.color.set('#cbd5e1');
        frontRimLight.intensity = 0.58;
        oilLampLight.intensity = 0.28;
        skyUniforms.topColor.value.set('#1b4d86');
        skyUniforms.midColor.value.set('#528ec8');
        skyUniforms.horizonColor.value.set('#c5dced');
        skyUniforms.sunGlowColor.value.set('#fff2cf');
        skyUniforms.cloudTint.value.set('#f1f5f9');
        skyUniforms.nightStarMix.value = 0.0;
        scene.fog.color.set('#a8c5de');
        scene.fog.density = 0.0022;
        ridgeMat.color.set('#e4effa');
        if (ridgeMat.userData?.shaderUniforms?.uHazeColor) {
          ridgeMat.userData.shaderUniforms.uHazeColor.value.set('#c5dced');
        }
        surroundUniforms.uTint.value.set('#ffffff');
        mistMat.color.set('#b8d2e8');
        mistMat.opacity = 0.11;
        sharedSaklyaWinMat.color.set('#231c16');
        sharedSaklyaWinMat.emissiveIntensity = 0.0;
        terrainUniforms.uCloudShadowStrength.value = 0.22;
        riverMat.uniforms.uLightScale.value = 1.0;
        riverMat.uniforms.uSunColor.value.set('#fff3d6');
        riverMat.uniforms.uSkyTint.value.set('#7dd3fc');
        if (bloomPass) bloomPass.strength = 0.2;
      }

      if (effWeather === 'rain' || effWeather === 'snow') {
        scene.fog.density += 0.0011;
        sunLight.intensity *= 0.78;
        mistMat.opacity = Math.min(0.22, mistMat.opacity + 0.05);
      }

      sunDirTmp.copy(sunLight.position).normalize();
      terrainUniforms.uSunDir.value.copy(sunDirTmp);
      riverMat.uniforms.uSunDir.value.copy(sunDirTmp);
      riverFoamWakeMat.uniforms.uLightScale.value = riverMat.uniforms.uLightScale.value;
      const tableFoamHex =
        p.dioramaTimeOfDay === 'sunset'
          ? '#fde2c4'
          : p.dioramaTimeOfDay === 'night'
          ? '#93c5fd'
          : '#eef7fc';
      riverFoamWakeMat.uniforms.uFoamTint.value.set(tableFoamHex);
      tableRiverSpray.update(elapsed, riverMat.uniforms.uLightScale.value, tableFoamHex);
      skyUniforms.sunDir.value.copy(sunDirTmp);

      if (p.weatherOverlayEnabled && Math.sin(elapsed * 2.7) > 0.988) {
        lightningLight.intensity = 2.2;
      } else {
        lightningLight.intensity *= 0.82;
      }

      eaglesGroup.children.forEach((eg, idx) => {
        updatePhotorealGoldenEagle(eg, elapsed, idx === 0 ? sunDirTmp : null);
      });
      updatePhotorealFortressFlags(staticLayer, elapsed, p.dioramaTimeOfDay, p.seasonPhase);
      updatePhotorealSignalBeacons(staticLayer, elapsed, p.dioramaTimeOfDay);

      const o = orbitRef.current;
      if (o.isDragging) {
        cameraGlideGoalRef.current = null;
      } else if (cameraGlideGoalRef.current) {
        const glideRes = stepOrbitCameraGlide(o, cameraGlideGoalRef.current, dt, 5.4);
        o.yaw = glideRes.next.yaw;
        o.pitch = glideRes.next.pitch;
        o.radius = glideRes.next.radius;
        o.targetX = glideRes.next.targetX;
        o.targetZ = glideRes.next.targetZ;
        if (glideRes.arrived) cameraGlideGoalRef.current = null;
      }
      const atmCfg = seasonalDriftSys.update(elapsed, {
        seasonPhase: p.seasonPhase || 'summer',
        weatherMode: effWeather,
        timeOfDay: p.dioramaTimeOfDay || 'day',
        centerX: o.targetX,
        centerZ: o.targetZ,
        visible: o.radius > 10.2
      });
      if (atmCfg) {
        scene.fog.density *= atmCfg.fogDensityMult;
        scene.fog.color.lerp(tmpAtmFogCol.set(atmCfg.fogTintHex), 0.42);
        mistMat.opacity = Math.min(0.32, mistMat.opacity * atmCfg.mistOpacityMult);
      }

      // В макро-режимах (у русла рек / маяков / всадников) мягко растворяем плоские слои тумана, чтобы они не резали стены каньонов
      valleyMistGroup.visible = o.radius > 11.5;
      precipSys.setMode(effWeather);
      precipSys.update(elapsed, o.targetX, o.targetZ);

      // 8. Камера с защитой от пересечения с рельефом хребтов (или макро-сопровождение беркута / конного всадника)
      const horiz = Math.cos(o.pitch) * o.radius;
      if (p.cameraPresetLabel === 'eagles' && eaglesGroup.children.length > 0) {
        const egIdx = Math.max(0, Math.min(eaglesGroup.children.length - 1, trackedEagleIdxRef.current || 0));
        const trackedEgObj = eaglesGroup.children[egIdx];
        const leadEg = trackedEgObj.position;
        const chaseYaw = trackedEgObj.rotation.y + Math.PI + o.yaw;
        const camX = leadEg.x + Math.sin(chaseYaw) * horiz;
        const camZ = leadEg.z + Math.cos(chaseYaw) * horiz;
        const camY = Math.max(leadEg.y - 0.75, leadEg.y + Math.sin(o.pitch) * o.radius);
        camera.position.set(camX, camY, camZ);
        camera.lookAt(leadEg.x, leadEg.y - 0.04, leadEg.z);
      } else if (p.cameraPresetLabel === 'riders' && unitRegistry.size > 0) {
        const heroOrder = { unit_hadji_murat: 0, unit_baysungur: 1, unit_chapar_vedeno: 2 };
        const mountedIds = (p.liveFieldUnits || [])
          .filter((u) => {
            const nm = `${u.nameRu || ''} ${u.badgeRu || ''}`.toLowerCase();
            return (
              u.type !== 'artillery' &&
              !nm.includes('оруд') &&
              !nm.includes('артил') &&
              u.type !== 'wagon' &&
              !nm.includes('обоз')
            );
          })
          .sort((a, b) => (heroOrder[a.id] ?? 9) - (heroOrder[b.id] ?? 9))
          .map((u) => u.id);
        const rIdx = mountedIds.length > 0 ? (trackedRiderIdxRef.current || 0) % mountedIds.length : 0;
        const targetId = mountedIds[rIdx] || Array.from(unitRegistry.keys())[0];
        const rEnt = unitRegistry.get(targetId);
        if (rEnt) {
          const riderScale = rEnt.inner.scale.x || 1.15;
          const lookY = rEnt.wy + 1.46 * riderScale;
          const riderWorldYaw = rEnt.rotY + o.yaw;
          const camX = rEnt.wx + Math.sin(riderWorldYaw) * horiz;
          const camZ = rEnt.wz + Math.cos(riderWorldYaw) * horiz;
          const camGround = mapToWorld(
            Math.max(0, Math.min(700, camX * 10 + 350)),
            Math.max(0, Math.min(460, camZ * 10 + 230))
          ).wy;
          const camY = Math.max(camGround + 0.35, lookY + Math.sin(o.pitch) * o.radius);
          camera.position.set(camX, camY, camZ);
          camera.lookAt(rEnt.wx, lookY, rEnt.wz);
        }
      } else if (p.cameraPresetLabel === 'columns') {
        // 1-й клик -> головная пехотная колонна РИ; 2-й клик -> сухарный фургон с упряжным конём; 3-й клик -> горный единорог Талхига; далее остальные колонны/обозы
        const colList = [];
        const convList = [];
        columnRegistry.forEach((cent) => {
          colList.push({
            wx: cent.wx,
            wy: cent.wy,
            wz: cent.wz,
            rotY: cent.rotY || 0,
            lookH: 1.12
          });
          if (cent.convoyRoot.visible) {
            convList.push({
              wx: cent.cwx,
              wy: cent.cwy,
              wz: cent.cwz,
              rotY: Math.atan2(cent.wx - cent.cwx, cent.wz - cent.cwz),
              lookH: 0.72
            });
          }
        });

        const corpsTargets = [];
        if (colList.length > 0) corpsTargets.push(colList[0]);
        if (convList.length > 0) corpsTargets.push(convList[0]);

        const talkhigEnt = unitRegistry.get('unit_talkhig_artillery');
        if (talkhigEnt) {
          corpsTargets.push({
            wx: talkhigEnt.wx,
            wy: talkhigEnt.wy,
            wz: talkhigEnt.wz,
            rotY: talkhigEnt.rotY || 0,
            lookH: 0.56
          });
        }
        for (let i = 1; i < colList.length; i++) corpsTargets.push(colList[i]);
        for (let i = 1; i < convList.length; i++) corpsTargets.push(convList[i]);

        const caravanEnt = unitRegistry.get('unit_powder_caravan');
        if (caravanEnt) {
          corpsTargets.push({
            wx: caravanEnt.wx,
            wy: caravanEnt.wy,
            wz: caravanEnt.wz,
            rotY: caravanEnt.rotY || 0,
            lookH: 0.72
          });
        }

        if (corpsTargets.length > 0) {
          const tgt = corpsTargets[(trackedCorpsIdxRef.current || 0) % corpsTargets.length];
          const lookY = tgt.wy + tgt.lookH;
          const worldYaw = tgt.rotY + o.yaw;
          const camX = tgt.wx + Math.sin(worldYaw) * horiz;
          const camZ = tgt.wz + Math.cos(worldYaw) * horiz;
          const camGround = mapToWorld(
            Math.max(0, Math.min(700, camX * 10 + 350)),
            Math.max(0, Math.min(460, camZ * 10 + 230))
          ).wy;
          const camY = Math.max(camGround + 0.32, lookY + Math.sin(o.pitch) * o.radius);
          camera.position.set(camX, camY, camZ);
          camera.lookAt(tgt.wx, lookY, tgt.wz);
        }
      } else if (p.cameraPresetLabel === 'fortresses') {
        // 1-й клик -> Столица Дарго-Ведено; 2-й клик -> Звёздчатая крепость Грозная; 3-й клик -> Боевая башня аула; далее остальные крепости и наибства!
        const fortTargets = [];
        const capId = p.capitalNaibateId || 'vedeno';
        const capN = (p.naibates || []).find((n) => n.id === capId && n.coords);
        if (capN) {
          const cw = mapToWorld(capN.coords.x, capN.coords.y);
          fortTargets.push({ wx: cw.wx, wy: cw.wy, wz: cw.wz, lookH: 1.48 });
        }
        const forts = p.cordonFortresses || [];
        if (forts.length > 0) {
          const fw = mapToWorld(forts[0].x, forts[0].y);
          fortTargets.push({ wx: fw.wx, wy: fw.wy, wz: fw.wz, lookH: 1.32 });
        }
        const otherNaibs = (p.naibates || []).filter((n) => n.id !== capId && n.coords);
        if (otherNaibs.length > 0) {
          const nw = mapToWorld(otherNaibs[0].coords.x, otherNaibs[0].coords.y);
          fortTargets.push({ wx: nw.wx, wy: nw.wy, wz: nw.wz, lookH: 1.48 });
        }
        for (let i = 1; i < forts.length; i++) {
          const fw = mapToWorld(forts[i].x, forts[i].y);
          fortTargets.push({ wx: fw.wx, wy: fw.wy, wz: fw.wz, lookH: 1.32 });
        }
        for (let i = 1; i < otherNaibs.length; i++) {
          const nw = mapToWorld(otherNaibs[i].coords.x, otherNaibs[i].coords.y);
          fortTargets.push({ wx: nw.wx, wy: nw.wy, wz: nw.wz, lookH: 1.48 });
        }

        if (fortTargets.length > 0) {
          const tgt = fortTargets[(trackedFortIdxRef.current || 0) % fortTargets.length];
          const lookY = tgt.wy + tgt.lookH;
          const camX = tgt.wx + Math.sin(o.yaw) * horiz;
          const camZ = tgt.wz + Math.cos(o.yaw) * horiz;
          const camGround = mapToWorld(
            Math.max(0, Math.min(700, camX * 10 + 350)),
            Math.max(0, Math.min(460, camZ * 10 + 230))
          ).wy;
          const camY = Math.max(camGround + 0.45, lookY + Math.sin(o.pitch) * o.radius);
          camera.position.set(camX, camY, camZ);
          camera.lookAt(tgt.wx, lookY, tgt.wz);
        }
      } else if (p.cameraPresetLabel === 'nature') {
        // 1 -> Зажжённый сигнальный маяк Качкалык; 2 -> Пенистые пороги Андийского Койсу (вдоль русла каньона);
        // 3 -> Буково-сосновый лес, подлесок и скальные утёсы; 4 -> Костёр Анди; 5 -> Пороги Аргуна; 6 -> Вежа Салатау
        const beacons = p.signalBeacons || [];
        const litBeacons = beacons.filter((b) => b.isLit);
        const unlitBeacons = beacons.filter((b) => !b.isLit);
        const firstLit = litBeacons[0] || beacons[0] || { id: 'beacon_kachkalyk', x: 192, y: 118 };
        const secondLit = litBeacons[1] || beacons[1] || { id: 'beacon_andi_gates', x: 315, y: 212 };
        const unlitOne = unlitBeacons[0] || beacons[2] || { id: 'beacon_salatau', x: 388, y: 124 };
        const posOfBeacon = (b) => resolvedBeaconPositions.get(b.id) || mapToWorld(b.x, b.y);

        const bridgeTargets = (p.riverBridges || []).map((br) => {
          const sn = snapBridgeToRiverChannel(br.x, br.y, br.riverId, br.id);
          return {
            wx: sn.wx,
            wy: sn.waterY,
            wz: sn.wz,
            lookH: 0.42,
            baseYaw: sn.bridgeYaw + 0.62
          };
        });
        const natureTargets = [
          { ...posOfBeacon(firstLit), lookH: 0.96, baseYaw: 0 },
          { ...andiKoisuRapidSpot, lookH: 0.14, baseYaw: andiKoisuRapidSpot.flowYaw || 2.76 },
          { ...forestCliffShowcaseSpot, lookH: 0.42, baseYaw: 0 },
          { ...posOfBeacon(secondLit), lookH: 0.96, baseYaw: 0 },
          { ...argunRapidSpot, lookH: 0.14, baseYaw: argunRapidSpot.flowYaw || 3.28 },
          { ...posOfBeacon(unlitOne), lookH: 0.88, baseYaw: 0 },
          ...bridgeTargets
        ];
        const tgt = natureTargets[(trackedNatureIdxRef.current || 0) % natureTargets.length];
        const lookY = tgt.wy + tgt.lookH;
        const worldYaw = (tgt.baseYaw || 0) + o.yaw;
        const camX = tgt.wx + Math.sin(worldYaw) * horiz;
        const camZ = tgt.wz + Math.cos(worldYaw) * horiz;
        const camGround = mapToWorld(
          Math.max(0, Math.min(700, camX * 10 + 350)),
          Math.max(0, Math.min(460, camZ * 10 + 230))
        ).wy;
        const camY = Math.max(camGround + 0.42, lookY + Math.sin(o.pitch) * o.radius);
        camera.position.set(camX, camY, camZ);
        camera.lookAt(tgt.wx, lookY, tgt.wz);
      } else {
        const camX = o.targetX + Math.sin(o.yaw) * horiz;
        const camZ = o.targetZ + Math.cos(o.yaw) * horiz;
        const camGround = mapToWorld(
          Math.max(0, Math.min(700, camX * 10 + 350)),
          Math.max(0, Math.min(460, camZ * 10 + 230))
        ).wy;
        const camY = Math.max(camGround + 3.2, Math.sin(o.pitch) * o.radius);
        camera.position.set(camX, camY, camZ);
        camera.lookAt(o.targetX, 1.4, o.targetZ);
      }
      combatVfx.getCameraShakeOffset(tableCombatShakeTmp);
      camera.position.addScaledVector(tableCombatShakeTmp, 0.55);
      skyDome.position.copy(camera.position);

      updateSpatialBattleScape({
        enabled: Boolean(p.soundEnabled),
        mode: 'strategic',
        camera,
        riverPoint: { x: 12.5, y: 1.4, z: 2.0 },
        weatherMode: effWeather,
        seasonPhase: p.seasonPhase || 'summer'
      });

      if (postFx) {
        postFx.update({
          elapsed,
          camera,
          sunDir: sunDirTmp,
          sunColor: sunLight.color,
          weatherMode: effWeather
        });
      }

      fpsGov.tick(dt);
      if (frameNum % 6 === 0) {
        domEl.dataset.camRadius = o.radius.toFixed(2);
        domEl.dataset.camYaw = o.yaw.toFixed(3);
      }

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

      // 9. Умная 2D-компоновка тактических подписей с анти-наложением, выносными линиями и dirty-кэшем (без лишних ре-рендеров)
      if (frameNum % 3 === 0) {
        const allAnchors = [...staticLabels, ...dynamicLabels, ...intentLabels];
        if (allAnchors.length > 0) {
          const w = renderer.domElement.clientWidth || width;
          const h = renderer.domElement.clientHeight || height;
          const rawCandidates = [];
          for (let i = 0; i < allAnchors.length; i++) {
            const lb = allAnchors[i];
            projVec.set(lb.wx, lb.wy, lb.wz).project(camera);
            if (projVec.z < 1 && projVec.x > -0.96 && projVec.x < 0.96 && projVec.y > -0.92 && projVec.y < 0.92) {
              rawCandidates.push({
                ...lb,
                prio: lb.priority || 2,
                depth: projVec.z,
                rawSx: (projVec.x * 0.5 + 0.5) * w,
                rawSy: (-projVec.y * 0.5 + 0.5) * h
              });
            }
          }
          const layout = resolveProjectedLabelLayout(rawCandidates, {
            viewportW: w,
            viewportH: h,
            cameraRadius: o.radius,
            labelMode: p.labelDensityMode || 'smart',
            lang: p.lang === 'en' ? 'en' : 'ru'
          });
          if (layout.signature !== lastLabelSig) {
            lastLabelSig = layout.signature;
            setHudLabels(layout.labels);
          }
        }
      }
    };
    animate();

    return () => {
      disposed = true;
      suspendSpatialBattleAudio();
      cancelAnimationFrame(rafId);
      visGuard.dispose();
      fpsGovRef.current = null;
      touchControls.dispose();
      domEl.removeEventListener('mousedown', onPointerDown);
      domEl.removeEventListener('mouseleave', onPointerLeaveCanvas);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('resize', onResize);
      if (resizeObs) resizeObs.disconnect();
      clearStaticDisposables();
      staticLayer.children.forEach((ch) => {
        if (ch.isInstancedMesh) ch.dispose();
        disposePhotorealFortressInstance(ch);
        disposePhotorealNatureInstance(ch);
      });
      eaglesGroup.children.forEach((eg) => disposePhotorealEagleInstance(eg));
      smokeSys.dispose();
      powderSmokeTex.dispose();
      precipSys.dispose();
      activeTableShells.forEach((sh) => sh.mat.dispose());
      unitRegistry.forEach((ent) => {
        ent.ringMat.dispose();
        if (ent.isPhotorealCavalry) {
          disposePhotorealCavalryInstance(ent.inner);
        }
        if (ent.isPhotorealCorps) {
          disposePhotorealCorpsInstance(ent.inner);
        }
      });
      ceremonialCapitalHeroes.forEach((h) => disposePhotorealCavalryInstance(h.mesh));
      ceremonialCapitalHeroes.length = 0;
      columnRegistry.forEach((cent) => {
        disposePhotorealCorpsInstance(cent.colRoot);
        disposePhotorealCorpsInstance(cent.convoyRoot);
        cent.supplyLine.geometry.dispose();
        cent.lineMat.dispose();
      });
      activeRouteLine.geometry.dispose();
      activeRouteLine.material.dispose();
      routeTargetBeaconGeo.dispose();
      routeTargetBeaconMat.dispose();
      hoverArcGeo.dispose();
      hoverArcMat.dispose();
      hoverReticleGeo.dispose();
      hoverReticleMat.dispose();
      clearGroupDisposables(aiIntentGroup, aiIntentDisposables);
      clearGroupDisposables(kunakReconGroup, kunakDisposables);
      fogPassRegistry.forEach((b) => b.mat.dispose());
      fogPassRegistry.clear();
      fogCloudTex.dispose();
      sharedFogPlaneGeo.dispose();
      sharedIntentPulseGeo.dispose();
      sharedIntentTargetRingGeo.dispose();
      sharedKunakOrbGeo.dispose();
      sharedKunakRingGeo.dispose();
      sharedReconRadiusGeo.dispose();
      riverGeos.forEach((rg) => rg.dispose());
      riverMat.dispose();
      bumpTex.dispose();
      terrainMat.dispose();
      deskSurroundGeo.dispose();
      deskSurroundMat.dispose();
      if (gtaoPass) gtaoPass.dispose();
      if (postFx) postFx.dispose();
      if (composer) composer.dispose();
      fpsGov?.dispose?.();
      pbrPack.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      ridgeGeo.dispose();
      ridgeMat.dispose();
      mistTex.dispose();
      mistGeo.dispose();
      mistMat.dispose();
      heroForestPack.dispose();
      heroUndergrowthPack.dispose();
      heroRocksPack.dispose();
      riverBoulderInstanced.dispose();
      riverFoamWakeInstanced.dispose();
      tableMeadow.dispose();
      tableScree.dispose();
      tableRiverSpray.dispose();
      tableHearthSmoke.dispose();
      marchRibbonSys.dispose();
      siegeArcSys.dispose();
      combatVfx.dispose();
      seasonalDriftSys.dispose();
      riverBoulderGeo.dispose();
      riverBoulderMat.dispose();
      riverFoamWakeGeo.dispose();
      riverFoamWakeMat.dispose();
      sharedSaklyaWinMat.dispose();
      sharedCapitalHaloGeo.dispose();
      sharedNaibHaloGeo.dispose();
      sharedBeaconHaloGeo.dispose();
      sharedObeliskGeo.dispose();
      sharedUnitRingGeo.dispose();
      sharedShellGeo.dispose();
      sharedLegendOuterRingGeo.dispose();
      sharedLegendStarGeo.dispose();
      sharedLegendCrownGeo.dispose();
      sharedLegendGoldMat.dispose();
      sharedLegendAuraMat.dispose();
      terrainGeo.dispose();
      renderer.dispose();
    };
  }, []);

  const CAMERA_PRESETS = [
    ['theatre', t('🏔️ Обзор Кавказа', '🏔️ Caucasus Overview')],
    ['heroes', t('👑 Герои и Столица', '👑 Heroes & Capital')],
    ['dargo', t('🌲 Леса Ичкерии', '🌲 Ichkeria Forests')],
    ['avaria', t('⛰️ Плато Аварии', '⛰️ Avaria Plateau')],
    ['cordon', t('🏰 Кордон Терека', '🏰 Terek Cordon')],
    ['riders', t('🐎 Всадники', '🐎 Riders')],
    ['columns', t('⚔️ Колонны и Орудия', '⚔️ Columns & Guns')],
    ['fortresses', t('🏛️ Крепости и Аулы', '🏛️ Fortresses & Auls')],
    ['nature', t('🌊 Природа и Реки', '🌊 Nature & Rivers')],
    ['eagles', t('🦅 Беркуты', '🦅 Eagles')]
  ];
  const activePresetTitle =
    CAMERA_PRESETS.find(([id]) => id === cameraPresetLabel)?.[1] ||
    t('🏔️ Обзор Кавказа', '🏔️ Caucasus Overview');
  const activeUnit =
    (liveFieldUnits || []).find((u) => u.id === selectedUnitId) ||
    (liveFieldUnits || [])[0] ||
    null;
  const effectiveHudWeather =
    weatherMode3D === 'auto'
      ? seasonPhase === 'winter'
        ? 'snow'
        : (seasonPhase === 'autumn' || seasonPhase === 'spring') && weatherOverlayEnabled
        ? 'rain'
        : 'clear'
      : weatherMode3D || 'clear';
  const hudWeatherMeta = resolveHudWeatherPillMeta({
    seasonPhase: seasonPhase || 'summer',
    effectiveWeather: effectiveHudWeather,
    weatherMode3D
  });
  const primaryHotspot = selectPrimary3DHotspot({ naibates, liveImperialColumns });
  const focusHotspotSmoothly = () => {
    if (!primaryHotspot) return;
    unlockSpatialBattleAudio(Boolean(soundEnabled));
    playHistoricalSound('paper', soundEnabled);
    if (primaryHotspot.kind === 'siege' && setSelectedNaibateId) {
      setSelectedNaibateId(primaryHotspot.id);
    }
    const hw = mapToWorld(primaryHotspot.mx, primaryHotspot.my);
    setCameraPresetLabel('focus');
    glideCameraTo({
      yaw: orbitRef.current.yaw,
      pitch: 0.54,
      radius: Math.min(orbitRef.current.radius, 27.5),
      targetX: Math.max(-24, Math.min(24, hw.wx)),
      targetZ: Math.max(-18, Math.min(18, hw.wz))
    });
  };

  return (
    <div
      className={`relative isolate w-full rounded-xl overflow-hidden border-2 border-amber-500/60 bg-[#1a2b3d] shadow-2xl select-none transition-[height] duration-300 ${
        fullScreenTableMode
          ? 'h-[calc(100dvh-215px)] min-h-[540px]'
          : 'h-[430px] sm:h-[580px] lg:h-[640px] max-h-[76dvh] lg:max-h-none'
      }`}
    >
      <div
        ref={mountRef}
        className={`w-full h-full ${
          hoverCursor === 'crosshair'
            ? 'cursor-crosshair'
            : hoverCursor === 'pointer'
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* Проекционные тактические шильдики поверх 3D-фигурок .glb с 2D анти-наложением и выносными линиями */}
      <div className="absolute inset-0 z-[5] pointer-events-none overflow-hidden">
        <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
          {hudLabels
            .filter((lb) => lb.nudged)
            .map((lb) => {
              const stroke =
                lb.tone === 'siege' || lb.tone === 'enemy' || lb.tone === 'ai_intent'
                  ? 'rgba(248, 113, 113, 0.72)'
                  : lb.tone === 'unit' || lb.tone === 'unit_sel'
                  ? 'rgba(52, 211, 153, 0.72)'
                  : 'rgba(251, 191, 36, 0.68)';
              return (
                <g key={`stem-${lb.key}`}>
                  <line
                    x1={lb.anchorX}
                    y1={lb.anchorY}
                    x2={lb.sx}
                    y2={lb.sy - 2}
                    stroke={stroke}
                    strokeWidth="1.2"
                    strokeDasharray="2.5 2"
                  />
                  <circle cx={lb.anchorX} cy={lb.anchorY} r="2.6" fill={stroke} stroke="#0a0d12" strokeWidth="1" />
                </g>
              );
            })}
        </svg>
        {hudLabels.map((lb) => (
          <button
            key={lb.key}
            type="button"
            onClick={lb.onClick}
            style={{ transform: `translate(${lb.sx}px, ${lb.sy}px) translate(-50%, -100%)` }}
            className={`pointer-events-auto absolute left-0 top-0 px-2 py-0.5 rounded-md text-[9.5px] sm:text-[10px] leading-tight font-serif font-bold tracking-tight whitespace-nowrap border shadow-[0_2px_10px_rgba(0,0,0,0.65)] backdrop-blur-md cursor-pointer transition-colors ${
              lb.tone === 'siege'
                ? 'bg-red-950/92 border-red-400 text-red-100'
                : lb.tone === 'ai_intent'
                ? 'bg-gradient-to-r from-red-950/95 via-rose-900/95 to-amber-950/95 border-amber-400 text-amber-100 ring-1 ring-red-500/70 font-extrabold shadow-xl'
                : lb.tone === 'ai_col_intent'
                ? 'bg-rose-950/90 border-rose-400/80 text-rose-200'
                : lb.tone === 'fog_warn'
                ? 'bg-slate-900/92 border-sky-400/70 text-sky-200'
                : lb.tone === 'kunak'
                ? 'bg-teal-950/95 border-teal-400 text-teal-100 font-extrabold shadow-lg'
                : lb.tone === 'legend_hero'
                ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-stone-950 border-amber-100 ring-1 ring-amber-300 font-extrabold shadow-lg'
                : lb.tone === 'selected'
                ? 'bg-amber-500 text-stone-950 border-amber-200'
                : lb.tone === 'enemy'
                ? 'bg-rose-950/92 border-rose-400/85 text-rose-100'
                : lb.tone === 'convoy'
                ? 'bg-amber-950/92 border-amber-400/85 text-amber-200'
                : lb.tone === 'unit_sel'
                ? 'bg-emerald-500 text-stone-950 border-emerald-200'
                : lb.tone === 'unit'
                ? 'bg-emerald-950/92 border-emerald-400/80 text-emerald-100'
                : 'bg-[#0a0d12]/90 border-amber-500/50 text-amber-100'
            }`}
          >
            {lb.displayText || t(lb.textRu, lb.textEn)}
          </button>
        ))}
      </div>

      {/* Минималистичный верхний HUD 3D-камеры (95% горного рельефа всегда свободны от кнопок) */}
      <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex items-start justify-between gap-2 pointer-events-none">
        {/* Левый угол: переключатель ракурсов, живой индикатор погоды/сезона и кнопка плавного фокуса на горячую точку */}
        <div className="pointer-events-auto relative min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCameraMenuOpen((v) => !v)}
              className={`px-2.5 py-1.5 sm:py-1 min-h-[34px] sm:min-h-0 rounded-lg font-serif font-bold text-[11px] whitespace-nowrap cursor-pointer transition border backdrop-blur-md shadow-lg flex items-center gap-1.5 ${
                cameraMenuOpen
                  ? 'bg-amber-500 text-stone-950 border-amber-200'
                  : 'bg-[#120e0a]/85 hover:bg-[#1b1510]/95 text-amber-200 border-amber-500/45'
              }`}
              title={t('Выбрать кинематографичный ракурс, сезон, погоду и профиль 3D-графики', 'Choose camera preset, season, weather & 3D quality')}
            >
              <span>{activePresetTitle}</span>
              <span className="text-[9.5px] opacity-80">{cameraMenuOpen ? '▴' : '▾'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                unlockSpatialBattleAudio(Boolean(soundEnabled));
                playHistoricalSound('paper', soundEnabled);
                if (handleCycleSeason3D) handleCycleSeason3D();
              }}
              className={`px-2.5 sm:px-2 py-1.5 sm:py-1 min-h-[34px] sm:min-h-0 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap cursor-pointer transition border backdrop-blur-md shadow-lg ${
                hudWeatherMeta.tone === 'winter'
                  ? 'bg-slate-900/90 hover:bg-slate-800 text-sky-100 border-sky-300/60'
                  : hudWeatherMeta.tone === 'rain'
                  ? 'bg-sky-950/90 hover:bg-sky-900 text-sky-200 border-sky-400/55'
                  : hudWeatherMeta.tone === 'autumn'
                  ? 'bg-amber-950/88 hover:bg-amber-900 text-amber-200 border-amber-400/55'
                  : hudWeatherMeta.tone === 'spring'
                  ? 'bg-emerald-950/88 hover:bg-emerald-900 text-lime-200 border-lime-400/50'
                  : 'bg-[#120e0a]/85 hover:bg-[#1b1510]/95 text-emerald-200 border-emerald-500/45'
              }`}
              title={t(hudWeatherMeta.tooltipRu, hudWeatherMeta.tooltipEn)}
            >
              <span>{hudWeatherMeta.icon} </span>
              <span className="hidden sm:inline">{t(hudWeatherMeta.fullRu, hudWeatherMeta.fullEn)}</span>
              <span className="sm:hidden">{t(hudWeatherMeta.shortRu, hudWeatherMeta.shortEn)}</span>
            </button>

            {primaryHotspot && (
              <button
                type="button"
                onClick={focusHotspotSmoothly}
                className={`px-2.5 sm:px-2 py-1.5 sm:py-1 min-h-[34px] sm:min-h-0 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap cursor-pointer transition border backdrop-blur-md shadow-lg ${
                  primaryHotspot.kind === 'siege'
                    ? 'bg-rose-950/90 hover:bg-rose-900 text-rose-100 border-rose-400/65'
                    : 'bg-amber-950/90 hover:bg-amber-900 text-amber-100 border-amber-400/60'
                }`}
                title={t(
                  `Плавный перелёт 3D-камеры к горячей точке: ${primaryHotspot.labelRu}`,
                  `Smoothly glide 3D camera to hotspot: ${primaryHotspot.labelEn}`
                )}
              >
                <span>🎯 </span>
                <span className="hidden md:inline">{t(primaryHotspot.labelRu, primaryHotspot.labelEn)}</span>
                <span className="md:hidden">{t(primaryHotspot.shortRu, primaryHotspot.shortEn)}</span>
              </button>
            )}
          </div>

          {cameraMenuOpen && (
            <div className="mt-1.5 w-[min(88vw,340px)] bg-[#120e0a]/95 backdrop-blur-xl border border-amber-500/50 rounded-xl p-2.5 shadow-2xl space-y-2 text-[10.5px]">
              <div className="flex items-center justify-between border-b border-stone-800 pb-1">
                <span className="text-[10px] font-serif uppercase tracking-wider text-amber-300 font-bold">
                  📷 {t('Ракурсы 3D-камеры Кавказа', 'Caucasus 3D Camera Presets')}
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
                {CAMERA_PRESETS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      applyCameraPreset(id);
                    }}
                    className={`px-2 py-1 rounded font-serif font-bold cursor-pointer transition text-left truncate ${
                      cameraPresetLabel === id
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-stone-900/90 hover:bg-stone-800 text-amber-200 border border-amber-500/25'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="pt-1.5 border-t border-stone-800 flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLabelDensityMode((prev) => cycleLabelDensityMode(prev))}
                  className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                    labelDensityMode === 'all'
                      ? 'bg-sky-500 text-stone-950 border-sky-300'
                      : labelDensityMode === 'minimal'
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/55'
                      : 'bg-stone-900/90 hover:bg-stone-800 text-sky-200 border-sky-500/35'
                  }`}
                  title={t(
                    'Режим подписей на 3D-карте: Умный LOD / Все ярлыки / Чистая карта',
                    '3D Map Labels Mode: Smart LOD / All Labels / Clean Map'
                  )}
                >
                  {t(getLabelDensityMeta(labelDensityMode).labelRu, getLabelDensityMeta(labelDensityMode).labelEn)}
                </button>
                {handleCycleSeason3D && (
                  <button
                    type="button"
                    onClick={handleCycleSeason3D}
                    className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                      seasonPhase === 'winter'
                        ? 'bg-sky-200 text-slate-950 border-white shadow'
                        : seasonPhase === 'autumn'
                        ? 'bg-amber-900/90 hover:bg-amber-800 text-amber-100 border-amber-400/60'
                        : seasonPhase === 'spring'
                        ? 'bg-lime-900/90 hover:bg-lime-800 text-lime-100 border-lime-400/60'
                        : 'bg-stone-900/90 hover:bg-stone-800 text-emerald-200 border-emerald-500/40'
                    }`}
                  >
                    {seasonPhase === 'winter'
                      ? t('❄️ Зима', '❄️ Winter')
                      : seasonPhase === 'autumn'
                      ? t('🍂 Осень', '🍂 Autumn')
                      : seasonPhase === 'spring'
                      ? t('🌱 Весна', '🌱 Spring')
                      : t('🌿 Лето', '🌿 Summer')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setWeatherMode3D((prev) =>
                      prev === 'auto' ? 'rain' : prev === 'rain' ? 'snow' : prev === 'snow' ? 'clear' : 'auto'
                    )
                  }
                  className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                    weatherMode3D === 'rain'
                      ? 'bg-sky-700 text-sky-100 border-sky-400'
                      : weatherMode3D === 'snow'
                      ? 'bg-slate-200 text-slate-950 border-white'
                      : 'bg-stone-900/90 hover:bg-stone-800 text-sky-200 border-sky-500/35'
                  }`}
                >
                  {weatherMode3D === 'rain'
                    ? t('🌧️ Ливень', '🌧️ Rain')
                    : weatherMode3D === 'snow'
                    ? t('🌨️ Метель', '🌨️ Snow')
                    : weatherMode3D === 'clear'
                    ? t('🌤️ Ясно', '🌤️ Clear')
                    : t('🌦️ Авто', '🌦️ Auto')}
                </button>
                <button
                  type="button"
                  onClick={handleCyclePerfMode}
                  className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                    perfMode3D === 'ultra'
                      ? 'bg-amber-400 text-stone-950 border-amber-200'
                      : perfMode3D === 'perf60'
                      ? 'bg-emerald-500 text-stone-950 border-emerald-200'
                      : 'bg-stone-900/90 hover:bg-stone-800 text-emerald-200 border-emerald-500/35'
                  }`}
                >
                  {perfMode3D === 'ultra'
                    ? t('💎 Ультра', '💎 Ultra')
                    : perfMode3D === 'perf60'
                    ? t('⚡ 60 FPS', '⚡ 60 FPS')
                    : t('⚡ Авто', '⚡ Auto')}
                </button>
                {handleCycleTimeOfDay && (
                  <button
                    type="button"
                    onClick={handleCycleTimeOfDay}
                    className="px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border bg-stone-900/90 hover:bg-stone-800 text-amber-200 border-amber-500/40"
                    title={t('Переключить освещение Кавказа: День / Закат / Ночь', 'Cycle Caucasus lighting: Day / Sunset / Night')}
                  >
                    {dioramaTimeOfDay === 'sunset'
                      ? t('🌅 Закат', '🌅 Sunset')
                      : dioramaTimeOfDay === 'night'
                      ? t('🌙 Ночь', '🌙 Night')
                      : t('☀️ День', '☀️ Day')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={triggerManualBatterySalvo}
                  className="bg-gradient-to-r from-amber-600/95 to-orange-600/95 hover:from-amber-500 hover:to-orange-500 text-stone-950 font-serif font-extrabold px-2 py-0.5 rounded cursor-pointer transition"
                  title={t('Артиллерийский залп с 3D-дымом и вспышками на перевалах', 'Fire 3D artillery salvo across the passes')}
                >
                  💥 {t('Залп (3D)', '3D Salvo')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Строка под верхним HUD: живой прогноз приказа при наведении на 3D-рельеф, колонну, обоз или аул (без обрезания текста) */}
        {hoverPreview && !cameraMenuOpen && (
          <div
            className={`absolute top-11 left-1/2 -translate-x-1/2 z-10 hidden md:flex items-center gap-2 px-3 py-1 rounded-lg backdrop-blur-md border shadow-xl text-[10.5px] max-w-[min(92%,680px)] whitespace-nowrap hud-3d-pill ${
              hoverPreview.tone === 'enemy'
                ? 'bg-rose-950/92 border-rose-400/75 text-rose-100'
                : hoverPreview.tone === 'convoy' || hoverPreview.tone === 'march_far'
                ? 'bg-amber-950/92 border-amber-400/75 text-amber-100'
                : 'bg-[#0c1411]/92 border-emerald-400/65 text-emerald-100'
            }`}
          >
            <span className="text-xs shrink-0">{hoverPreview.icon}</span>
            <span className="font-serif font-bold">
              {t(hoverPreview.titleRu, hoverPreview.titleEn)}
            </span>
            <span className="text-stone-300 font-mono text-[9.5px] hidden lg:inline">
              • {t(hoverPreview.detailRu, hoverPreview.detailEn)}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-black/50 border border-white/15 text-[9.5px] font-mono font-bold shrink-0">
              {t(hoverPreview.actionRu, hoverPreview.actionEn)}
            </span>
          </div>
        )}

        {/* Правый угол: компактные стратегические индикаторы (Голод / Крымское окно) и всплывающая кнопка «Разведка» */}
        <div className="pointer-events-auto relative shrink-0 flex flex-wrap items-center justify-end gap-1.5">
          {leaderStressData?.isFamine && (
            <button
              type="button"
              onClick={() => {
                if (setSelectedNaibateId) setSelectedNaibateId('shali');
                const shali = (naibates || []).find((n) => n.id === 'shali');
                if (shali?.coords) {
                  const sw = mapToWorld(shali.coords.x, shali.coords.y);
                  setCameraPresetLabel('focus');
                  glideCameraTo({
                    yaw: orbitRef.current.yaw,
                    pitch: 0.54,
                    radius: Math.min(orbitRef.current.radius, 28),
                    targetX: Math.max(-24, Math.min(24, sw.wx)),
                    targetZ: Math.max(-18, Math.min(18, sw.wz))
                  });
                }
              }}
              className="px-2 py-1 rounded-lg font-serif font-bold text-[10.5px] cursor-pointer transition border backdrop-blur-md shadow-lg bg-rose-950/92 hover:bg-rose-900 text-rose-100 border-rose-400/75 animate-pulse"
              title={t(
                'Голод в горах (<250 мер): нажмите, чтобы перейти к житнице Шали',
                'Mountain famine (<250 m): click to focus Shali Granary'
              )}
            >
              🌾 {t('Голод!', 'Famine!')}
            </button>
          )}
          {ottomanLogistics?.isCrimeanWindow && (
            <button
              type="button"
              onClick={() => setActiveTab && setActiveTab('diplomacy')}
              className={`px-2 py-1 rounded-lg font-serif font-bold text-[10.5px] cursor-pointer transition border backdrop-blur-md shadow-lg ${
                ottomanLogistics.activeDirective
                  ? 'bg-emerald-950/90 hover:bg-emerald-900 text-emerald-200 border-emerald-400/65'
                  : 'bg-amber-950/92 hover:bg-amber-900 text-amber-200 border-amber-400/75'
              }`}
              title={t(
                'Крымское окно (1853–1856): открыть вкладку дипломатии для выбора стратегического курса',
                'Crimean War Window (1853–1856): open Diplomacy to seal your strategic directive'
              )}
            >
              ⚓{' '}
              {ottomanLogistics.activeDirective
                ? t(ottomanLogistics.activeDirective.shortRu, ottomanLogistics.activeDirective.shortEn)
                : t('Крым 1853!', 'Crimea 1853!')}
            </button>
          )}
          {!ottomanLogistics?.isCrimeanWindow &&
            ottomanLogistics?.postCrimeanAftermath?.isPostCrimeanEra &&
            ottomanLogistics.postCrimeanAftermath.legacy && (
              <button
                type="button"
                onClick={() => setActiveTab && setActiveTab('diplomacy')}
                className="px-2 py-1 rounded-lg font-serif font-bold text-[10.5px] cursor-pointer transition border backdrop-blur-md shadow-lg bg-amber-950/88 hover:bg-amber-900 text-amber-200 border-amber-400/55"
                title={t(
                  `Наследие 1856–1859 гг.: ${ottomanLogistics.postCrimeanAftermath.legacy.titleRu}`,
                  `1856–1859 Legacy: ${ottomanLogistics.postCrimeanAftermath.legacy.titleEn}`
                )}
              >
                {ottomanLogistics.postCrimeanAftermath.legacy.icon}{' '}
                1856:{' '}
                {t(
                  ottomanLogistics.postCrimeanAftermath.legacy.shortRu,
                  ottomanLogistics.postCrimeanAftermath.legacy.shortEn
                )}
              </button>
            )}
          {reconIntel && (
            <button
              type="button"
              onClick={() => setIntelPanelOpen((v) => !v)}
              className={`relative px-2.5 py-1.5 sm:py-1 min-h-[34px] sm:min-h-0 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg flex items-center gap-1 ${
                intelPanelOpen
                  ? 'bg-teal-500 text-stone-950 border-teal-200'
                  : reconIntel.hiddenColumnsCount > 0
                  ? 'bg-[#1a1012]/90 hover:bg-[#261418]/95 text-amber-200 border-rose-400/65'
                  : 'bg-[#0e1918]/88 hover:bg-[#132624]/95 text-teal-200 border-teal-400/55'
              }`}
              title={t(
                'Штаб разведки ИИ: намерения генералов РИ, туман войны за перевалами и сеть кунаков',
                'AI Intelligence HQ: Imperial general intents, mountain fog of war & kunak spy rings'
              )}
            >
              <span className="whitespace-nowrap">
                👁️ {t(`Разведка ${reconIntel.coveragePct}%`, `Intel ${reconIntel.coveragePct}%`)}
              </span>
              {reconIntel.hiddenColumnsCount > 0 && (
                <span className="px-1 rounded bg-rose-600 text-white text-[9px] hud-num font-extrabold whitespace-nowrap shrink-0">
                  ?{reconIntel.hiddenColumnsCount}
                </span>
              )}
            </button>
          )}

          {/* Выпадающий «Штаб разведки ИИ» (Спринт 6): директива генерала РИ, туман перевалов и кунаки */}
          {intelPanelOpen && reconIntel && (
            <div className="absolute right-0 top-9 w-[min(90vw,345px)] bg-[#0f1318]/96 backdrop-blur-xl border border-teal-400/50 rounded-xl p-3 shadow-2xl space-y-2.5 text-[10.5px] z-30">
              <div className="flex items-center justify-between border-b border-stone-800 pb-1.5">
                <span className="font-serif uppercase tracking-wider text-teal-300 font-bold">
                  👁️ {t('Штаб разведки ИИ и туман перевалов', 'AI Intelligence & Mountain Fog HQ')}
                </span>
                <button
                  type="button"
                  onClick={() => setIntelPanelOpen(false)}
                  className="text-stone-400 hover:text-white text-[11px] px-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {reconIntel.vectors[0] && (
                <div className="bg-rose-950/55 border border-rose-400/45 rounded-lg p-2 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-serif font-bold text-amber-200 truncate">
                      🎯 {t(reconIntel.vectors[0].generalNameRu, reconIntel.vectors[0].generalNameEn)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-red-600/90 text-white text-[9.5px] hud-num font-extrabold shrink-0">
                      {reconIntel.vectors[0].turnsUntilStrike <= 1
                        ? t('УДАР НА ХОДУ!', 'IMMINENT!')
                        : t(`Через ${reconIntel.vectors[0].turnsUntilStrike} х.`, `In ${reconIntel.vectors[0].turnsUntilStrike}t`)}
                    </span>
                  </div>
                  <div className="text-[10px] text-rose-100">
                    {t('Цель удара:', 'Target:')}{' '}
                    <strong className="text-amber-300">
                      {t(reconIntel.vectors[0].targetNameRu, reconIntel.vectors[0].targetNameEn)}
                    </strong>{' '}
                    • <span className="hud-num">{reconIntel.vectors[0].bayonets} {t('шт.', 'bay.')}</span>
                  </div>
                  <div className="text-[9.5px] text-stone-300 italic">
                    {t(reconIntel.vectors[0].doctrineRu, reconIntel.vectors[0].doctrineEn)}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 text-center hud-num">
                <div className="bg-stone-900/90 border border-stone-800 rounded-lg px-2 py-1">
                  <div className="text-[9px] text-stone-400 font-sans">{t('Колонны раскрыты', 'Columns Scouted')}</div>
                  <div className="font-bold text-emerald-300">
                    {reconIntel.revealedColumnsCount}/{reconIntel.revealedColumnsCount + reconIntel.hiddenColumnsCount}
                  </div>
                </div>
                <div className="bg-stone-900/90 border border-stone-800 rounded-lg px-2 py-1">
                  <div className="text-[9px] text-stone-400 font-sans">{t('В тумане перевалов', 'Hidden in Fog')}</div>
                  <div className={`font-bold ${reconIntel.hiddenColumnsCount > 0 ? 'text-rose-300' : 'text-teal-300'}`}>
                    {reconIntel.hiddenColumnsCount > 0
                      ? `${reconIntel.hiddenColumnsCount} ${t('скрыто', 'hidden')}`
                      : t('0 • Ясно', '0 • Clear')}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[9.5px] font-serif uppercase tracking-wider text-amber-300 font-bold">
                  🕵️ {t('Сети тайных кунаков (рассеивают туман):', 'Kunak Spy Rings (lift mountain fog):')}
                </div>
                <div className="space-y-1">
                  {(kunakSpyRings || []).map((ring) => (
                    <div
                      key={ring.id}
                      className="flex items-center justify-between gap-2 bg-stone-900/80 border border-stone-800 rounded-lg px-2 py-1"
                    >
                      <span className="truncate text-stone-200 font-serif font-semibold">
                        {ring.active ? '✅' : '🌫️'} {t(ring.badgeRu, ring.badgeEn)}
                      </span>
                      {ring.active ? (
                        <span className="text-[9.5px] text-teal-300 font-mono shrink-0">
                          {t('Активна', 'Active')}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleActivateSingleKunakRing && handleActivateSingleKunakRing(ring.id)}
                          className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-serif font-extrabold text-[9.5px] cursor-pointer shrink-0 transition"
                        >
                          {t('Поднять (45₽)', 'Activate (45r)')}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-1.5 border-t border-stone-800 flex flex-wrap items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowIntelOverlay3D((v) => !v)}
                  className={`px-2 py-1 rounded font-serif font-bold text-[10px] cursor-pointer border transition ${
                    showIntelOverlay3D
                      ? 'bg-teal-500/25 border-teal-400 text-teal-200'
                      : 'bg-stone-900 border-stone-700 text-stone-400'
                  }`}
                >
                  {showIntelOverlay3D
                    ? t('👁️ 3D-стрелки и туман: ВКЛ', '👁️ 3D Arrows & Fog: ON')
                    : t('👁️ 3D-стрелки и туман: ВЫКЛ', '👁️ 3D Arrows & Fog: OFF')}
                </button>
                <div className="flex items-center gap-1">
                  {handleIgniteAllSignalBeacons && (
                    <button
                      type="button"
                      onClick={handleIgniteAllSignalBeacons}
                      className="px-2 py-1 rounded bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/55 text-orange-200 font-serif font-bold text-[10px] cursor-pointer transition"
                      title={t('Зажечь сигнальные маяки на перевалах', 'Ignite ridge signal beacons')}
                    >
                      🔥 {t('Маяки', 'Beacons')}
                    </button>
                  )}
                  {handleActivateKunakSpyNetwork && reconIntel.activeKunaksCount < reconIntel.totalKunaksCount && (
                    <button
                      type="button"
                      onClick={handleActivateKunakSpyNetwork}
                      className="px-2 py-1 rounded bg-teal-500 hover:bg-teal-400 text-stone-950 font-serif font-extrabold text-[10px] cursor-pointer transition"
                    >
                      🕵️ {t('Все сети', 'All Rings')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Нижняя тактическая полоса поверх 3D-стола: в полноэкранном режиме быстрые приказы, в обычном — чистый вид 3D-рельефа */}
      <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex flex-wrap items-end justify-between gap-2 pointer-events-none">
        {/* Левый нижний угол: быстрые приказы показываются только в полноэкранном режиме стола (когда правая карточка скрыта) */}
        {fullScreenTableMode && selectedNaibate && (
          <div className="pointer-events-auto hidden sm:flex items-center gap-1.5 bg-[#0e0b08]/88 backdrop-blur-md border border-amber-500/45 rounded-xl px-2.5 py-1.5 shadow-xl text-[10.5px]">
            <div className="pr-2 border-r border-stone-700/80">
              <div className="font-serif font-bold text-amber-200 leading-tight flex items-center gap-1">
                <span>{selectedNaibate.underSiege ? '🔥' : '🏰'}</span>
                <span>{t(selectedNaibate.name, selectedNaibate.nameEn || selectedNaibate.name)}</span>
                {orderExecutionCalc && (
                  <span className="hud-num text-[9.5px] text-emerald-300 font-bold">
                    • {orderExecutionCalc.chance}%
                  </span>
                )}
              </div>
              {activeUnit && (
                <div className="text-[9.5px] text-stone-400 font-mono leading-tight">
                  🐎 {t(activeUnit.badgeRu, activeUnit.badgeEn)} • {t('ОХ', 'MP')}{' '}
                  {Math.round(activeUnit.mp ?? activeUnit.maxMp ?? 150)}/{activeUnit.maxMp || 150}
                </div>
              )}
            </div>
            {handleSendEnvoy && (
              <button
                type="button"
                onClick={handleSendEnvoy}
                className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/55 text-amber-100 font-serif font-bold cursor-pointer transition"
                title={t('Отправить гонца с порохом выбранному наибу', 'Dispatch courier with powder to selected naib')}
              >
                🐎 {t(`Гонец (${attachedPowder}п)`, `Courier (${attachedPowder}p)`)}
              </button>
            )}
            {handleStrategicMapClick && selectedNaibate.coords && (
              <button
                type="button"
                onClick={() => handleStrategicMapClick(selectedNaibate.coords.x, selectedNaibate.coords.y)}
                className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/55 text-emerald-100 font-serif font-bold cursor-pointer transition"
                title={t('Отправить выбранный отряд к этому наибству', 'March selected squadron to this naibate')}
              >
                🎯 {t('Марш', 'March')}
              </button>
            )}
            {handleEnterTacticalDiorama && (
              <button
                type="button"
                onClick={() => handleEnterTacticalDiorama(selectedNaibate)}
                className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/55 text-rose-100 font-serif font-bold cursor-pointer transition"
                title={t('Лично возглавить тактический бой / оборону этого аула', 'Personally command the tactical battle / defense')}
              >
                ⚔️ {t('Бой', 'Battle')}
              </button>
            )}
          </div>
        )}

        {/* Правый нижний угол: компактная подсказка управления камерой */}
        <div className="hidden xl:block ml-auto bg-[#120e0a]/80 backdrop-blur-sm border border-amber-500/30 rounded-lg px-2.5 py-1 text-[9.5px] text-stone-300 font-serif">
          {isTouchUi
            ? t('👆 1 палец — обзор • 2 — зум • Тап — марш', '👆 1 finger — orbit • 2 — zoom • Tap — march')
            : t('ЛКМ — приказ • Зажать ЛКМ — обзор • ПКМ — сдвиг • Колесо — зум', 'LMB — order • Drag LMB — orbit • RMB — pan • Wheel — zoom')}
        </div>
      </div>
    </div>
  );
}
