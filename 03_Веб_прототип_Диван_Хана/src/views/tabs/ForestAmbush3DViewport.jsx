// Аппаратное 3D-поле лесной засады в Ичкерии (Three.js WebGL2 + NASA SRTM 152x152 + Triplanar PBR + Bloom):
// вековой буковый лес на хребте Речель (июль 1845 г.), извилистая лесная дорога к Дарго, поваленные буковые засеки,
// растянутый сухарный обоз и колонны пехоты РИ, перекрёстный штуцерный огонь мюридов с обоих лесистых гребней.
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
  createPhotorealVainakhTowerInstance,
  disposePhotorealFortressInstance
} from '../shared/caucasusPhotorealFortresses3D.js';
import {
  createImperialSoldierGeometrySet,
  createMuridWarriorGeometrySet
} from '../shared/caucasusFoliageAndUnits3D.js';
import { createCaucasusHeroForestPack } from '../shared/caucasusHeroTrees3D.js';
import {
  createCaucasusHeroRocksPack,
  createCaucasusHeroUndergrowthPack
} from '../shared/caucasusHeroFloraAndRocks3D.js';
import { scatterGrassMeadow, updateGrassMeadow } from '../shared/caucasusGrassMeadow3D.js';
import {
  createOrnateBannerMesh,
  createRiverRapidsAndBoulders,
  createSeasonalAtmosphereDriftSystem,
  createSiegeBallisticArcSystem,
  createVolleyBurstSystem,
  scatterMossyScreeTalus,
  updateOrnateBanners
} from '../shared/caucasusEnvironmentalLife3D.js';
import { createCombatVFXSystem } from '../shared/caucasusCombatVFX3D.js';
import {
  applyBattleTerrainPBRShader,
  buildHighResBattleHeightfield,
  createCanyonRiverMaterial,
  createGorgeStrataBumpCanvas,
  createPhotorealSkyDome,
  createSeamlessOuterValley
} from './tacticalBattle3DShaders.js';
import { createPhotorealDistantRidgeMaterial } from '../map/caucasusPhotorealShaders.js';

const SECTOR_WORLD_X = [-11.2, -5.6, 0.0, 5.6, 11.2];

function sampleRoadZ(wx) {
  return Math.sin(wx * 0.24) * 2.8 + Math.cos(wx * 0.11) * 1.2;
}

function sampleRoadTangentAngle(wx) {
  const dzDx = Math.cos(wx * 0.24) * 0.24 * 2.8 - Math.sin(wx * 0.11) * 0.11 * 1.2;
  return Math.atan2(dzDx, 1.0);
}

export default function ForestAmbush3DViewport({
  splineSegments = [],
  splineEchelons = [],
  selectedSplineIdx = 0,
  setSelectedSplineIdx,
  soundEnabled = true,
  stats3D,
  battleFeed = [],
  tacticalPaused = false,
  onTogglePause,
  deploymentStance = 'canopy_stealth',
  stealthPct = 85,
  t = (ru) => ru
}) {
  const mountRef = useRef(null);
  const [webglReady, setWebglReady] = useState(true);
  const [forestTimeOfDay, setForestTimeOfDay] = useState('day');
  const [forestWeather, setForestWeather] = useState('clear');
  const [spatialAudioOn, setSpatialAudioOn] = useState(true);
  const [activePreset, setActivePreset] = useState('defile');
  const [tallCinema, setTallCinema] = useState(false);
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
  const [feedOpen, setFeedOpen] = useState(false);
  const [activeReplayBanner, setActiveReplayBanner] = useState(null);
  const cameraMenuRef = useRef(null);
  const feedMenuRef = useRef(null);
  const replayTimerRef = useRef(null);
  const [projectedBadges, setProjectedBadges] = useState([]);
  const [projectedCallouts, setProjectedCallouts] = useState([]);
  const camGlideGoalRef = useRef(null);
  const calloutsRef = useRef([]);
  const calloutSeqRef = useRef(0);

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

  const cameraCtrlRef = useRef({
    yaw: -0.24,
    pitch: 0.56,
    zoom: 1.24,
    panX: -0.4,
    panZ: 0.3,
    autoRotate: false
  });

  const sceneApiRef = useRef(null);
  const latestPropsRef = useRef({
    activePreset,
    splineSegments,
    splineEchelons,
    selectedSplineIdx,
    soundEnabled,
    spatialAudioOn,
    stats3D,
    tacticalPaused,
    deploymentStance,
    stealthPct,
    forestTimeOfDay,
    forestWeather
  });

  useEffect(() => {
    latestPropsRef.current = {
      activePreset,
      splineSegments,
      splineEchelons,
      selectedSplineIdx,
      soundEnabled,
      spatialAudioOn,
      stats3D,
      tacticalPaused,
      deploymentStance,
      stealthPct,
      forestTimeOfDay,
      forestWeather
    };
  }, [
    activePreset,
    splineSegments,
    splineEchelons,
    selectedSplineIdx,
    soundEnabled,
    spatialAudioOn,
    stats3D,
    tacticalPaused,
    deploymentStance,
    stealthPct,
    forestTimeOfDay,
    forestWeather
  ]);

  const FOREST_PRESETS = [
    { id: 'defile', ru: '🌲 Панорама Речель', en: '🌲 Rechel Panorama', shortRu: '🌲 Речель', shortEn: '🌲 Rechel' },
    { id: 'convoy', ru: '🥖 Обоз в западне', en: '🥖 Trapped Convoy', shortRu: '🥖 Обоз', shortEn: '🥖 Convoy' },
    { id: 'ridge', ru: '🏔️ Гребень мюридов', en: '🏔️ Murid Ridge', shortRu: '🏔️ Гребень', shortEn: '🏔️ Ridge' },
    { id: 'eagle', ru: '🦅 Беркуты', en: '🦅 Eagles', shortRu: '🦅 Беркуты', shortEn: '🦅 Eagles' },
    { id: 'top', ru: '🗺️ С высоты', en: '🗺️ Tactical Top', shortRu: '🗺️ Сверху', shortEn: '🗺️ Top' }
  ];

  const applyCameraPreset = (presetId) => {
    setActivePreset(presetId);
    unlockSpatialBattleAudio(Boolean(latestPropsRef.current.soundEnabled && latestPropsRef.current.spatialAudioOn));
    playHistoricalSound('paper', Boolean(latestPropsRef.current.soundEnabled));
    if (presetId === 'defile') {
      camGlideGoalRef.current = { yaw: -0.24, pitch: 0.56, zoom: 1.24, panX: -0.4, panZ: 0.3 };
    } else if (presetId === 'convoy') {
      const selX = SECTOR_WORLD_X[selectedSplineIdx] ?? 0;
      camGlideGoalRef.current = { yaw: -0.18, pitch: 0.44, zoom: 1.62, panX: selX, panZ: sampleRoadZ(selX) };
    } else if (presetId === 'ridge') {
      camGlideGoalRef.current = { yaw: 0.38, pitch: 0.42, zoom: 1.38, panX: -1.2, panZ: -0.6 };
    } else if (presetId === 'eagle') {
      camGlideGoalRef.current = { yaw: 0.46, pitch: 0.25, zoom: 1.42, panX: -0.8, panZ: 0.4 };
      playSpatialBattleSound('eagle_cry_3d', { x: -0.8, y: 8.35, z: 0.4 }, {
        enabled: Boolean(latestPropsRef.current.soundEnabled && latestPropsRef.current.spatialAudioOn),
        environment: 'forest'
      });
    } else if (presetId === 'top') {
      camGlideGoalRef.current = { yaw: 0.0, pitch: 1.18, zoom: 1.02, panX: 0.0, panZ: 0.0 };
    }
  };

  const cycleNextForestPreset = () => {
    const idx = FOREST_PRESETS.findIndex((p) => p.id === activePreset);
    const next = FOREST_PRESETS[(idx + 1) % FOREST_PRESETS.length];
    applyCameraPreset(next.id);
  };

  const focusForestSectorSmoothly = (sectorIdx) => {
    if (setSelectedSplineIdx) setSelectedSplineIdx(sectorIdx);
    const sx = SECTOR_WORLD_X[sectorIdx] ?? 0;
    const c = cameraCtrlRef.current;
    camGlideGoalRef.current = {
      yaw: c.yaw,
      pitch: Math.max(0.38, Math.min(0.64, c.pitch)),
      zoom: Math.max(c.zoom, 1.36),
      panX: sx,
      panZ: sampleRoadZ(sx)
    };
  };

  const focusBattleFeedEntry = (entry) => {
    if (!entry) return;
    const focus = resolveReplayCameraFocus(entry, 'forest');
    if (setSelectedSplineIdx && Number.isFinite(focus.sectorIdx)) {
      setSelectedSplineIdx(focus.sectorIdx);
    }
    if (focus.presetId) setActivePreset(focus.presetId);
    camGlideGoalRef.current = {
      yaw: focus.yaw,
      pitch: focus.pitch,
      zoom: focus.zoom,
      panX: focus.panX,
      panZ: focus.panZ
    };
    playHistoricalSound('paper', Boolean(latestPropsRef.current.soundEnabled));
  };

  const replayBattleFeedEntry = (entry) => {
    if (!entry) return;
    unlockSpatialBattleAudio(
      Boolean(latestPropsRef.current.soundEnabled && latestPropsRef.current.spatialAudioOn)
    );
    const focus = resolveReplayCameraFocus(entry, 'forest');
    focusBattleFeedEntry(entry);
    if (latestPropsRef.current.tacticalPaused && onTogglePause) {
      onTogglePause();
    }
    sceneApiRef.current?.triggerAmbushSpectacle?.(entry.type, focus.sectorIdx, entry);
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
        alpha: false,
        powerPreference: 'high-performance'
      });
    } catch {
      setWebglReady(false);
      return undefined;
    }

    const devProfile = detectMobileDeviceProfile();
    const initW = Math.max(320, container.clientWidth || 760);
    const initH = Math.max(260, container.clientHeight || 420);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, devProfile.maxDpr));
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#86a79e');
    scene.fog = new THREE.FogExp2('#86a79e', 0.0076);

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.4, 360);

    // Пакет CC0-фотограмметрии Кавказа и небесный IBL (PMREM Pure Sky)
    let skyUniformsRef = null;
    let streamMatRef = null;
    const pbrPack = loadCaucasusPbrPack(renderer, {
      onSkyReady: (pack) => {
        if (scene) {
          scene.environment = pack.envMap;
        }
        if (skyUniformsRef) {
          skyUniformsRef.uSkyTex.value = pack.skyEquirectTex;
          skyUniformsRef.uHasSkyTex.value = 1.0;
        }
        if (streamMatRef?.uniforms) {
          streamMatRef.uniforms.uSkyTex.value = pack.skyEquirectTex;
          streamMatRef.uniforms.uHasSky.value = 1.0;
        }
      }
    });
    scene.environment = pbrPack.envMap;
    scene.environmentIntensity = 0.58;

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
        width: initW,
        height: initH,
        clipBox: new THREE.Box3(new THREE.Vector3(-22, -2, -18), new THREE.Vector3(22, 16, 18)),
        blendIntensity: 0.76,
        radius: 0.68
      });
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(256, Math.round(initW / 2)), Math.max(256, Math.round(initH / 2))),
        0.2,
        0.5,
        0.88
      );
      composer.addPass(bloomPass);
      postFx = attachCinematicPostFX(composer, { width: initW, height: initH });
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
      arenaName: 'forest_ambush'
    });

    const disposableGeometries = [];
    const disposableMaterials = [];
    const disposableTextures = [];
    const trackGeo = (g) => {
      disposableGeometries.push(g);
      return g;
    };
    const trackMat = (m) => {
      disposableMaterials.push(m);
      return m;
    };
    const trackTex = (tx) => {
      disposableTextures.push(tx);
      return tx;
    };

    // Освещение букового ущелья Ичкерии (3 точки + IBL неба)
    const hemiLight = new THREE.HemisphereLight(0xd2ecd8, 0x354028, 1.08);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff2d2, 2.38);
    sunLight.position.set(16, 26, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = devProfile.shadowMapSize;
    sunLight.shadow.mapSize.height = devProfile.shadowMapSize;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 76;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const canopyRimLight = new THREE.DirectionalLight(0x86efac, 0.56);
    canopyRimLight.position.set(-18, 14, -14);
    scene.add(canopyRimLight);

    const forestBounceLight = new THREE.DirectionalLight(0xffdfb2, 0.46);
    forestBounceLight.position.set(-12, 11, 16);
    scene.add(forestBounceLight);

    const ambushFireLight = new THREE.PointLight(0xff8c28, 1.3, 18);
    ambushFireLight.position.set(0, 4.2, 0);
    scene.add(ambushFireLight);

    // 1. ВЫСОКОДЕТАЛЬНЫЙ РЕЛЬЕФ ХРЕБТА РЕЧЕЛЬ И ЛЕСНОЙ ТЕСНИНЫ ДАРГО (152x116)
    const baseField = buildHighResBattleHeightfield('dargo_1845', 152);
    const gridX = 152;
    const gridZ = 116;
    const worldW = 34;
    const worldD = 26;
    const heights = new Float32Array(gridX * gridZ);

    for (let gz = 0; gz < gridZ; gz++) {
      const wz = -worldD * 0.5 + (gz / (gridZ - 1)) * worldD;
      for (let gx = 0; gx < gridX; gx++) {
        const wx = -worldW * 0.5 + (gx / (gridX - 1)) * worldW;
        let h = baseField.sampleHeightAt(wx, wz) * 0.68;

        // Общий уклон хребта Речель слева направо к Дарго + крутые лесистые гребни по бокам тропы
        const rZ = sampleRoadZ(wx);
        const distRoad = Math.abs(wz - rZ);
        const ridgeSlope = (1.0 - (wx + 17) / 34) * 2.35;
        const roadElevation = 2.05 + ridgeSlope + Math.sin(wx * 0.35) * 0.18;

        // Крутой северный лесной гребень Ичкерии (задний план) и пологий берег ручья на переднем плане (открытый обзор камеры)
        const flankRise =
          wz < rZ
            ? Math.min(4.8, Math.pow(Math.max(0, (rZ - wz - 1.55) / 5.8), 1.25) * 4.5)
            : Math.min(0.85, Math.pow(Math.max(0, (wz - rZ - 1.65) / 7.5), 1.1) * 0.85);

        // Русло лесного ручья в южной лощине (мягкое русло без резких обрывов у края планшета)
        const streamCenter = Math.min(worldD * 0.5 - 2.2, rZ + 5.6);
        const distStream = Math.abs(wz - streamCenter);

        h = h * 0.38 + roadElevation + flankRise;

        // Вырезаем накатанную лесную дорогу с колеями сухарного обоза
        if (distRoad < 2.35) {
          const roadBlend = Math.cos((distRoad / 2.35) * (Math.PI * 0.5));
          const rut = distRoad < 0.85 ? Math.cos(distRoad * 5.2) * 0.04 : 0;
          h = h * (1 - roadBlend * 0.9) + (roadElevation - 0.14 + rut) * (roadBlend * 0.9);
        }

        if (distStream < 1.55) {
          const sBlend = Math.cos((distStream / 1.55) * (Math.PI * 0.5));
          h -= sBlend * sBlend * 0.52;
        }

        heights[gz * gridX + gx] = Math.max(0.75, h);
      }
    }

    const sampleForestY = (wx, wz) => {
      const u = Math.max(0, Math.min(1, (wx + worldW * 0.5) / worldW));
      const v = Math.max(0, Math.min(1, (wz + worldD * 0.5) / worldD));
      const fx = u * (gridX - 1);
      const fz = v * (gridZ - 1);
      const ix = Math.min(gridX - 2, Math.floor(fx));
      const iz = Math.min(gridZ - 2, Math.floor(fz));
      const tx = fx - ix;
      const tz = fz - iz;
      const h00 = heights[iz * gridX + ix];
      const h10 = heights[iz * gridX + ix + 1];
      const h01 = heights[(iz + 1) * gridX + ix];
      const h11 = heights[(iz + 1) * gridX + ix + 1];
      const hx0 = h00 + (h10 - h00) * tx;
      const hx1 = h01 + (h11 - h01) * tx;
      return hx0 + (hx1 - hx0) * tz;
    };

    const terrainGeo = trackGeo(new THREE.PlaneGeometry(worldW, worldD, gridX - 1, gridZ - 1));
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position;
    for (let i = 0; i < tPos.count; i++) {
      const wx = tPos.getX(i);
      const wz = tPos.getZ(i);
      tPos.setY(i, sampleForestY(wx, wz));
    }
    terrainGeo.computeVertexNormals();

    const bumpTex = trackTex(new THREE.CanvasTexture(createGorgeStrataBumpCanvas()));
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(8, 6);

    const terrainMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        bumpMap: bumpTex,
        bumpScale: 0.24,
        roughness: 0.88,
        metalness: 0.03
      })
    );
    applyBattleTerrainPBRShader(terrainMat, { heightScale: 8.6, isForest: true, pbrPack });

    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.castShadow = true;
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // Купол реального облачного неба CC0 Pure Sky и бесшовная лесная долина Большого Кавказа до горизонта
    const { skyMesh: forestSkyDome, skyUniforms } = createPhotorealSkyDome(pbrPack);
    skyUniformsRef = skyUniforms;
    if (pbrPack.skyEquirectTex?.image?.complete && pbrPack.skyEquirectTex?.image?.naturalWidth > 0) {
      skyUniforms.uHasSkyTex.value = 1.0;
    }
    trackGeo(forestSkyDome.geometry);
    trackMat(forestSkyDome.material);
    scene.add(forestSkyDome);

    const outerForestMesh = createSeamlessOuterValley({
      innerHalfW: worldW * 0.5,
      innerHalfD: worldD * 0.5,
      sampleEdgeHeight: sampleForestY,
      isForest: true,
      pbrPack
    });
    trackGeo(outerForestMesh.geometry);
    trackMat(outerForestMesh.material);
    scene.add(outerForestMesh);

    const horizonGeo = trackGeo(new THREE.CylinderGeometry(116, 122, 28, 112, 6, true));
    const hPos = horizonGeo.attributes.position;
    const hCols = new Float32Array(hPos.count * 3);
    const hColor = new THREE.Color();
    for (let i = 0; i < hPos.count; i++) {
      const hx = hPos.getX(i);
      const hy = hPos.getY(i);
      const hz = hPos.getZ(i);
      const ang = Math.atan2(hz, hx);
      const normH = (hy + 14) / 28;
      if (normH > 0.1) {
        const wave = Math.sin(ang * 6.0) * 3.1 + Math.cos(ang * 11.0 + 0.7) * 1.9 + Math.sin(ang * 21.0) * 0.9;
        hPos.setY(i, -14 + normH * (16.0 + wave));
      }
      if (normH > 0.78) hColor.set('#dce6ef');
      else if (normH > 0.42) hColor.set('#446055');
      else hColor.set('#2c3f38');
      hCols[i * 3] = hColor.r;
      hCols[i * 3 + 1] = hColor.g;
      hCols[i * 3 + 2] = hColor.b;
    }
    horizonGeo.setAttribute('color', new THREE.BufferAttribute(hCols, 3));
    horizonGeo.computeVertexNormals();
    const horizonMat = trackMat(
      createPhotorealDistantRidgeMaterial({
        color: '#dce8e6',
        variant: 'forest',
        isForest: true,
        side: THREE.DoubleSide,
        fog: false
      })
    );
    const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
    horizonMesh.position.y = 4.6;
    scene.add(horizonMesh);

    // 3 фотореалистичных кавказских беркута (Aquila chrysaetos), кружащих над пологом букового леса Речель
    const forestEaglesGroup = new THREE.Group();
    scene.add(forestEaglesGroup);
    [
      { cx: -0.8, cz: 0.4, rx: 5.2, rz: 3.8, baseAlt: 8.35, altAmp: 0.48, omega: 0.34, dir: 1, driftRadius: 0.72, phase: 0.4, flapPeriod: 9.0, scale: 1.06 },
      { cx: 0.1, cz: 0.9, rx: 5.6, rz: 4.1, baseAlt: 8.85, altAmp: 0.44, omega: 0.34, dir: 1, driftRadius: 0.68, phase: 1.02, flapPeriod: 9.8, scale: 0.94 },
      { cx: -6.4, cz: -1.2, rx: 6.0, rz: 4.4, baseAlt: 9.45, altAmp: 0.56, omega: 0.29, dir: -1, driftRadius: 0.88, phase: 3.1, flapPeriod: 10.2, scale: 0.9 }
    ].forEach((cfg) => {
      const eagle = createPhotorealGoldenEagleInstance({ scale: cfg.scale, castShadow: true });
      eagle.userData.flightCfg = cfg;
      updatePhotorealGoldenEagle(eagle, 0);
      forestEaglesGroup.add(eagle);
    });

    // 2. ГОРНЫЙ РУЧЕЙ ИЧКЕРИИ (ПРЕЛОМЛЕНИЕ ПО КАМЕННОМУ ДНУ, СНЕЛЛИУС-ГЛУБИНА, НЕБО И БУРУНЫ) И ГАТИ
    const streamGeo = trackGeo(new THREE.PlaneGeometry(worldW + 0.6, 1.48, 92, 12));
    streamGeo.rotateX(-Math.PI / 2);
    const sPos = streamGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const wx = sPos.getX(i);
      const localZ = sPos.getZ(i);
      const clampedX = Math.max(-worldW * 0.495, Math.min(worldW * 0.495, wx));
      const centerZ = Math.min(worldD * 0.5 - 1.85, sampleRoadZ(clampedX) + 5.6);
      const wz = centerZ + localZ;
      sPos.setZ(i, wz);
      sPos.setY(i, sampleForestY(clampedX, centerZ) + 0.11);
    }
    streamGeo.computeVertexNormals();
    const streamMat = trackMat(createCanyonRiverMaterial([], { pbrPack, isStream: true }));
    streamMatRef = streamMat;
    if (pbrPack.skyEquirectTex?.image?.complete && pbrPack.skyEquirectTex?.image?.naturalWidth > 0) {
      streamMat.uniforms.uHasSky.value = 1.0;
    }
    const streamMesh = new THREE.Mesh(streamGeo, streamMat);
    scene.add(streamMesh);

    // 2.1. ПОРОГИ ЛЕСНОГО РУЧЬЯ ИЧКЕРИИ: МОКРЫЕ ВАЛУНЫ, V-БУРУНЫ ПЕНЫ И ИСКРЯЩИЕСЯ БРЫЗГИ
    const streamRapidPts = [];
    for (let r = 0; r < 18; r++) {
      const rx = -14.2 + (r / 17) * 28.4;
      const clampedX = Math.max(-worldW * 0.495, Math.min(worldW * 0.495, rx));
      const centerZ = Math.min(worldD * 0.5 - 1.85, sampleRoadZ(clampedX) + 5.6);
      const latZ = ((r % 3) - 1) * 0.24 + Math.sin(r * 3.1) * 0.1;
      const rz = centerZ + latZ;
      const nextX = Math.min(worldW * 0.495, clampedX + 0.35);
      const nextZ = Math.min(worldD * 0.5 - 1.85, sampleRoadZ(nextX) + 5.6);
      const flowYaw = Math.atan2(nextX - clampedX, nextZ - centerZ);
      streamRapidPts.push({
        x: rx,
        y: sampleForestY(clampedX, centerZ) + 0.11,
        z: rz,
        scale: 0.62 + (r % 4) * 0.15,
        flowYaw,
        rapids: 0.62 + (r % 3) * 0.16
      });
    }
    const forestRapids = createRiverRapidsAndBoulders({
      points: streamRapidPts,
      pbrPack,
      boulderScaleMult: 0.92,
      wakeScaleMult: 1.04,
      dropletSize: 0.068,
      maxLift: 0.34,
      sprayPerPoint: 10,
      isMobile: devProfile.isMobileGPU
    });
    scene.add(forestRapids.group);

    // Бревенчатая гать (corduroy log road) на сырых низинах лесной тропы
    const corduroyGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.85, 6));
    corduroyGeo.rotateX(Math.PI / 2);
    const corduroyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92 })
    );
    const corduroyInst = new THREE.InstancedMesh(corduroyGeo, corduroyMat, 48);
    corduroyInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 48; i++) {
      const cluster = i < 24 ? -8.4 + (i / 24) * 3.1 : 2.3 + ((i - 24) / 24) * 3.2;
      const rz = sampleRoadZ(cluster);
      const ang = sampleRoadTangentAngle(cluster);
      dummy.position.set(cluster, sampleForestY(cluster, rz) + 0.03, rz);
      dummy.rotation.set(0, -ang, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      corduroyInst.setMatrixAt(i, dummy.matrix);
    }
    corduroyInst.instanceMatrix.needsUpdate = true;
    scene.add(corduroyInst);

    // Зеркальные дождевые лужи в разбитых обозных колеях между бревенчатыми гатями
    const puddleGeo = trackGeo(new THREE.CircleGeometry(0.46, 12));
    puddleGeo.rotateX(-Math.PI / 2);
    const puddleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2b3938',
        roughness: 0.08,
        metalness: 0.34,
        transparent: true,
        opacity: 0.74,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3
      })
    );
    const forestRoadPuddles = new THREE.Group();
    const puddleXs = [-12.6, -10.8, -9.3, -4.4, -2.6, -0.7, 1.2, 6.4, 8.8, 11.4];
    puddleXs.forEach((px, pIdx) => {
      const rutSide = pIdx % 2 === 0 ? 0.48 : -0.48;
      const pz = sampleRoadZ(px) + rutSide;
      const py = sampleForestY(px, pz) + 0.025;
      const ang = sampleRoadTangentAngle(px);
      const puddleMesh = new THREE.Mesh(puddleGeo, puddleMat);
      puddleMesh.position.set(px, py, pz);
      puddleMesh.rotation.y = -ang + ((pIdx % 3) - 1) * 0.14;
      puddleMesh.scale.set(1.38 + (pIdx % 3) * 0.24, 1.0, 0.56 + (pIdx % 2) * 0.14);
      puddleMesh.receiveShadow = true;
      forestRoadPuddles.add(puddleMesh);
    });
    scene.add(forestRoadPuddles);

    // 3. ВЕКОВОЙ ИЧКЕРИЙСКИЙ БУКОВЫЙ И ХВОЙНЫЙ ЛЕС (310 ДЕРЕВЬЕВ + ЗАМШЕЛЫЕ ВАЛУНЫ)
    const beechPositions = [];
    const pinePositions = [];
    for (let i = 0; i < 520; i++) {
      const s1 = Math.sin(i * 73.17 + 1.9) * 43758.5453;
      const s2 = Math.sin(i * 191.31 + 4.7) * 24634.6345;
      const s3 = Math.sin(i * 317.91 + 8.2) * 19283.7123;
      const rx = s1 - Math.floor(s1);
      const rz = s2 - Math.floor(s2);
      const rs = s3 - Math.floor(s3);

      const wx = -16.1 + rx * 32.2;
      const wz = -12.2 + rz * 23.2;
      const rZ = sampleRoadZ(wx);
      const sCenter = Math.min(worldD * 0.5 - 2.2, rZ + 5.6);
      // Открытый тактический коридор дороги и переднего сектора камеры (Total War diorama sightline)
      if (wz > rZ - 3.05 && wz < rZ + 3.45) continue;
      if (wz >= rZ + 3.45 && Math.abs(wx) < 11.4) continue;
      if (Math.abs(wz - sCenter) < 1.35) continue;

      const wy = sampleForestY(wx, wz);
      const scale = (wz > rZ ? 0.52 : 0.66) + rs * 0.44;
      if ((wy > 5.4 && rs > 0.38) || i % 4 === 0) {
        if (pinePositions.length < 95) pinePositions.push({ wx, wy, wz, scale, seed: rs });
      } else if (beechPositions.length < 215) {
        beechPositions.push({ wx, wy, wz, scale, seed: rs });
      }
    }

    // Эталонные ботанические леса Ичкерии: Кавказский грецкий орех + высокогорный Кавказский кедр (1024² PBR + SSS)
    const forestWalnutItems = beechPositions.map((p, idx) => {
      const sc = p.scale * 1.18;
      return {
        x: p.wx,
        y: p.wy - 0.06,
        z: p.wz,
        scaleX: sc * (0.94 + p.seed * 0.14),
        scaleY: sc,
        scaleZ: sc * (0.94 + p.seed * 0.14),
        rotX: (p.seed - 0.5) * 0.08,
        rotY: p.seed * Math.PI * 2,
        rotZ: (0.5 - p.seed) * 0.08,
        tintSeed: idx
      };
    });
    const forestCedarItems = pinePositions.map((p, idx) => {
      const sc = p.scale * 1.26;
      return {
        x: p.wx,
        y: p.wy - 0.06,
        z: p.wz,
        scaleX: sc,
        scaleY: sc * (0.96 + p.seed * 0.16),
        scaleZ: sc,
        rotX: 0,
        rotY: p.seed * Math.PI * 2,
        rotZ: 0,
        tintSeed: idx
      };
    });
    const forestHeroPack = createCaucasusHeroForestPack({
      cedarItems: forestCedarItems,
      walnutItems: forestWalnutItems,
      lod: 'forest',
      variantCount: devProfile.isMobile ? 2 : 3,
      windStrength: 0.032,
      sunDirection: sunLight.position.clone().normalize(),
      castShadow: true,
      receiveShadow: true,
      useCustomDepth: !devProfile.isMobile,
      seasonPhase: latestPropsRef.current.forestWeather === 'snow' ? 'winter' : 'summer'
    });
    scene.add(forestHeroPack.group);

    // Эталонный лесной подлесок Ичкерии: 1024² Кавказский горный папоротник + цветущий Кавказский рододендрон
    const forestFernItems = [];
    const forestRhodoItems = [];
    for (let i = 0; i < 420 && forestFernItems.length + forestRhodoItems.length < 190; i++) {
      const s1 = Math.sin(i * 97.31 + 3.1) * 43758.5453;
      const s2 = Math.sin(i * 211.73 + 6.4) * 24634.6345;
      const s3 = Math.sin(i * 313.17 + 1.9) * 19531.2311;
      const rx = s1 - Math.floor(s1);
      const rz = s2 - Math.floor(s2);
      const rs = s3 - Math.floor(s3);
      const wx = -15.4 + rx * 30.8;
      const wz = -11.8 + rz * 22.4;
      const rZ = sampleRoadZ(wx);
      if (Math.abs(wz - rZ) < 1.82) continue;
      const sCenter = Math.min(worldD * 0.5 - 2.2, rZ + 5.6);
      if (Math.abs(wz - sCenter) < 0.72) continue;
      const wy = sampleForestY(wx, wz);
      const nearStream = Math.abs(wz - sCenter) < 3.4;
      const sc = 0.84 + rs * 0.52;
      const isRhodo = !nearStream && (wy > 2.35 || i % 3 === 0) && forestRhodoItems.length < 68;
      if (isRhodo) {
        forestRhodoItems.push({
          x: wx,
          y: wy - 0.04,
          z: wz,
          scaleX: sc * (0.86 + rx * 0.22),
          scaleY: sc * (0.82 + rs * 0.24),
          scaleZ: sc * (0.86 + rz * 0.22),
          rotY: rx * Math.PI * 2,
          tintSeed: i
        });
      } else if (forestFernItems.length < 126) {
        forestFernItems.push({
          x: wx,
          y: wy - 0.03,
          z: wz,
          scaleX: sc * (0.94 + rx * 0.22),
          scaleY: sc * (0.90 + rs * 0.24),
          scaleZ: sc * (0.94 + rz * 0.22),
          rotY: rx * Math.PI * 2,
          tintSeed: i
        });
      }
    }
    const forestUndergrowthPack = createCaucasusHeroUndergrowthPack({
      fernItems: forestFernItems,
      rhododendronItems: forestRhodoItems,
      lod: 'forest',
      variantCount: devProfile.isMobile ? 2 : 3,
      windStrength: 0.026,
      sunDirection: sunLight.position.clone().normalize(),
      castShadow: !devProfile.isMobile,
      receiveShadow: true,
      seasonPhase: latestPropsRef.current.forestWeather === 'snow' ? 'winter' : 'summer'
    });
    scene.add(forestUndergrowthPack.group);

    // Лесная трава и полевые цветы на опушках Ичкерии (тропа и русло ручья остаются чистыми)
    const forestMeadow = scatterGrassMeadow({
      sampleHeightAt: sampleForestY,
      halfW: worldW * 0.5 - 0.3,
      halfD: worldD * 0.5 - 0.3,
      count: 22000,
      minY: 0.8,
      maxGradient: 1.05,
      scaleMin: 0.22,
      scaleMax: 0.44,
      dryness: 0.18,
      flowerRatio: 0.055,
      seed: 7,
      isMobile: devProfile.isMobileGPU,
      lushPalette: ['#578b3a', '#659942', '#4d7c32', '#70a248', '#46742e'],
      exclude: (x, z) => {
        const rZ = sampleRoadZ(x);
        if (Math.abs(z - rZ) < 1.25) return true;
        const sCenter = Math.min(worldD * 0.5 - 2.2, rZ + 5.6);
        return Math.abs(z - sCenter) < 0.9;
      }
    });
    scene.add(forestMeadow.group);

    // Продолжение эталонного орехово-кедрового леса на внешние склоны Ичкерии (бесшовный горизонт)
    const outerPos = outerForestMesh.geometry.attributes.position;
    const outerCandidates = [];
    for (let i = 0; i < outerPos.count; i++) {
      const ovx = outerPos.getX(i);
      const ovy = outerPos.getY(i);
      const ovz = outerPos.getZ(i);
      const dxEdge = Math.max(0, Math.abs(ovx) - worldW * 0.5);
      const dzEdge = Math.max(0, Math.abs(ovz) - worldD * 0.5);
      const edgeDist = Math.hypot(dxEdge, dzEdge);
      if (edgeDist >= 1.8 && edgeDist <= 38.0 && ovy > 0.4) {
        outerCandidates.push({ x: ovx, y: ovy, z: ovz, edgeDist });
      }
    }
    const outerWalnutItems = [];
    const outerCedarItems = [];
    if (outerCandidates.length > 0) {
      const distCount = Math.min(240, outerCandidates.length);
      for (let dIdx = 0; dIdx < distCount; dIdx++) {
        const pick = Math.floor(((dIdx * 0.6180339887) % 1) * outerCandidates.length);
        const cand = outerCandidates[pick];
        const sc = (0.95 + (dIdx % 5) * 0.16) * 1.20;
        const item = {
          x: cand.x,
          y: cand.y - 0.06,
          z: cand.z,
          scaleX: sc * 1.04,
          scaleY: sc,
          scaleZ: sc * 1.04,
          rotY: dIdx * 1.4,
          tintSeed: dIdx
        };
        if (cand.y > 4.6 || dIdx % 3 === 0) outerCedarItems.push(item);
        else outerWalnutItems.push(item);
      }
    }
    const outerHeroForest = createCaucasusHeroForestPack({
      cedarItems: outerCedarItems,
      walnutItems: outerWalnutItems,
      lod: 'table',
      variantCount: 2,
      windStrength: 0.022,
      sunDirection: sunLight.position.clone().normalize(),
      castShadow: false,
      receiveShadow: true,
      useCustomDepth: false,
      seasonPhase: latestPropsRef.current.forestWeather === 'snow' ? 'winter' : 'summer',
      sharedTextures: forestHeroPack.textures
    });
    scene.add(outerHeroForest.group);

    // Эталонные колотые известняковые скалы, валуны-укрытия мюридов и речные камни на гребнях Ичкерии
    const forestBoulderItems = [];
    const forestOutcropItems = [];
    const forestCragItems = [];
    for (let i = 0; i < 44; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const wx = -14.8 + (i / 44) * 29.6;
      const wz = sampleRoadZ(wx) + side * (2.05 + (i % 5) * 0.46);
      const wy = sampleForestY(wx, wz);
      const sc = 0.28 + (i % 4) * 0.08;
      forestBoulderItems.push({
        x: wx,
        y: wy - 0.02,
        z: wz,
        scaleX: sc * (1.02 + (i % 3) * 0.14),
        scaleY: sc * (0.72 + (i % 3) * 0.12),
        scaleZ: sc * (0.94 + (i % 5) * 0.08),
        rotX: ((i % 7) - 3) * 0.05,
        rotY: i * 1.37,
        rotZ: ((i % 5) - 2) * 0.05,
        tintSeed: i
      });
    }
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const wx = -14.2 + (i / 28) * 28.4;
      const rZ = sampleRoadZ(wx);
      const wz = rZ + side * (4.4 + (i % 4) * 1.35);
      const sCenter = Math.min(worldD * 0.5 - 2.2, rZ + 5.6);
      if (Math.abs(wz - sCenter) < 1.85 || wz > worldD * 0.36 || wz < -worldD * 0.45) continue;
      const wy = sampleForestY(wx, wz);
      const sc = 0.44 + (i % 4) * 0.14;
      forestOutcropItems.push({
        x: wx,
        y: wy - 0.05,
        z: wz,
        scaleX: sc * (1.10 + (i % 3) * 0.14),
        scaleY: sc * (0.92 + (i % 3) * 0.16),
        scaleZ: sc * (0.94 + (i % 2) * 0.14),
        rotX: 0,
        rotY: i * 1.83,
        rotZ: 0,
        tintSeed: i + 50
      });
    }
    for (let i = 0; i < 26; i++) {
      const wx = -14.4 + (i / 26) * 28.8;
      const rZ = sampleRoadZ(wx);
      const sCenter = Math.min(worldD * 0.5 - 2.2, rZ + 5.6);
      const wz = sCenter + (i % 2 === 0 ? -1 : 1) * (0.98 + (i % 3) * 0.34);
      if (Math.abs(wz - rZ) < 1.9 || wz > worldD * 0.42) continue;
      const wy = sampleForestY(wx, wz);
      const sc = 0.26 + (i % 4) * 0.08;
      forestCragItems.push({
        x: wx,
        y: wy - 0.03,
        z: wz,
        scaleX: sc * 1.12,
        scaleY: sc * 0.76,
        scaleZ: sc,
        rotY: i * 2.11,
        tintSeed: i + 100
      });
    }
    const forestRocksPack = createCaucasusHeroRocksPack({
      outcropItems: forestOutcropItems,
      boulderItems: forestBoulderItems,
      cragItems: forestCragItems,
      lod: 'forest',
      variantCount: devProfile.isMobile ? 2 : 3,
      mossAmount: 0.56,
      wetness: 0.14,
      triplanarScale: 0.85,
      castShadow: true,
      receiveShadow: true,
      seasonPhase: latestPropsRef.current.forestWeather === 'snow' ? 'winter' : 'summer'
    });
    scene.add(forestRocksPack.group);

    // Замшелые валежники бука и коряги на лесной подстилке
    const fallenLogCount = devProfile.isMobile ? 12 : 22;
    const fallenLogGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.125, 1.95, 7));
    fallenLogGeo.rotateZ(Math.PI / 2);
    const fPos = fallenLogGeo.attributes.position;
    for (let v = 0; v < fPos.count; v++) {
      const fx = fPos.getX(v);
      const fy = fPos.getY(v);
      fPos.setY(v, fy + Math.sin((fx / 0.98) * Math.PI * 0.5) * 0.04);
    }
    fallenLogGeo.computeVertexNormals();
    const fallenLogMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#8f8468',
        map: pbrPack?.rockDiff || null,
        normalMap: pbrPack?.rockNor || null,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.94,
        metalness: 0.02
      })
    );
    const forestFallenLogs = new THREE.InstancedMesh(fallenLogGeo, fallenLogMat, fallenLogCount);
    forestFallenLogs.castShadow = true;
    forestFallenLogs.receiveShadow = true;
    const logDummy = new THREE.Object3D();
    const logXAxis = new THREE.Vector3(1, 0, 0);
    const logDir = new THREE.Vector3();
    let placedLogs = 0;
    for (let i = 0; i < 90 && placedLogs < fallenLogCount; i++) {
      const s1 = Math.sin(i * 113.7 + 2.3) * 43758.5453;
      const s2 = Math.sin(i * 257.1 + 5.1) * 24634.6345;
      const fx = -14.5 + (s1 - Math.floor(s1)) * 29.0;
      const fz = -11.5 + (s2 - Math.floor(s2)) * 20.5;
      const rZ = sampleRoadZ(fx);
      const streamZ = Math.min(worldD * 0.5 - 1.85, rZ + 5.6);
      if (Math.abs(fz - rZ) < 2.45) continue;
      if (Math.abs(fz - streamZ) < 1.55) continue;
      const sc = 0.74 + ((i * 0.37) % 1) * 0.44;
      const yaw = ((s1 * 3.1) % 1) * Math.PI * 2;
      const halfL = 0.95 * sc;
      const dx = Math.cos(yaw) * halfL;
      const dz = Math.sin(yaw) * halfL;
      const y1 = sampleForestY(fx - dx, fz - dz);
      const y2 = sampleForestY(fx + dx, fz + dz);
      const fyMid = sampleForestY(fx, fz);
      const yEndsMid = (y1 + y2) * 0.5;
      if (Math.abs(y2 - y1) > 0.68 || Math.abs(fyMid - yEndsMid) > 0.14) continue;
      logDir.set(2 * dx, y2 - y1, 2 * dz).normalize();
      logDummy.position.set(fx, Math.min(fyMid, yEndsMid) - 0.025, fz);
      logDummy.quaternion.setFromUnitVectors(logXAxis, logDir);
      logDummy.scale.set(sc, sc * 0.88, sc * 0.88);
      logDummy.updateMatrix();
      forestFallenLogs.setMatrixAt(placedLogs, logDummy.matrix);
      placedLogs += 1;
    }
    forestFallenLogs.count = placedLogs;
    forestFallenLogs.instanceMatrix.needsUpdate = true;
    scene.add(forestFallenLogs);

    // 3.3. МШИСТЫЕ КАМЕННЫЕ ОСЫПИ НА ЛЕСНЫХ ОВРАГАХ И БЕРЕГАХ РУЧЬЯ ИЧКЕРИИ
    const forestScree = scatterMossyScreeTalus({
      sampleHeightAt: sampleForestY,
      halfW: worldW * 0.47,
      halfD: worldD * 0.46,
      count: 185,
      minY: 0.35,
      maxY: 6.2,
      minGradient: 0.24,
      maxGradient: 0.92,
      scaleMin: 0.34,
      scaleMax: 0.78,
      seed: 63,
      pbrPack,
      isMobile: devProfile.isMobileGPU,
      exclude: (x, z) => {
        const rz = sampleRoadZ(x);
        if (Math.abs(z - rz) < 1.85) return true;
        const streamZ = Math.min(worldD * 0.5 - 1.85, rz + 5.6);
        if (Math.abs(z - streamZ) < 0.85) return true;
        return false;
      }
    });
    scene.add(forestScree.mesh);

    // 3.4. Объёмные лучи солнца сквозь просветы в пологе букового леса Ичкерии
    const sunShaftUniforms = {
      uTime: { value: 0.0 },
      uShaftColor: { value: new THREE.Color('#fff2c6') },
      uShaftOpacity: { value: 0.14 }
    };
    const sunShaftMat = trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: sunShaftUniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uShaftColor;
          uniform float uShaftOpacity;
          varying vec2 vUv;
          void main() {
            float horizBell = pow(max(0.0, sin(vUv.x * 3.14159265)), 2.2);
            float vertFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
            float dust = 0.84 + 0.16 * sin(vUv.y * 14.0 - uTime * 0.9 + vUv.x * 6.0);
            float alpha = horizBell * vertFade * dust * uShaftOpacity;
            if (alpha < 0.002) discard;
            gl_FragColor = vec4(uShaftColor, alpha);
          }
        `
      })
    );
    const sunShaftGeo = trackGeo(new THREE.PlaneGeometry(2.6, 13.5));
    const forestSunShafts = new THREE.Group();
    const shaftSpecs = [
      { x: -11.4, zOff: -2.2, tiltZ: 0.34, yaw: -0.25, w: 1.05 },
      { x: -8.6, zOff: -1.8, tiltZ: 0.36, yaw: -0.18, w: 0.95 },
      { x: -5.2, zOff: -2.6, tiltZ: 0.35, yaw: -0.22, w: 1.15 },
      { x: -2.4, zOff: -1.6, tiltZ: 0.33, yaw: -0.14, w: 0.90 },
      { x: 0.4, zOff: -2.4, tiltZ: 0.36, yaw: -0.20, w: 1.20 },
      { x: 3.1, zOff: -1.7, tiltZ: 0.34, yaw: -0.16, w: 0.95 },
      { x: 5.8, zOff: -2.8, tiltZ: 0.37, yaw: -0.24, w: 1.10 },
      { x: 8.6, zOff: -1.9, tiltZ: 0.34, yaw: -0.18, w: 1.00 },
      { x: 11.2, zOff: -2.5, tiltZ: 0.35, yaw: -0.22, w: 1.15 },
      { x: 13.4, zOff: -1.8, tiltZ: 0.36, yaw: -0.15, w: 0.92 }
    ];
    shaftSpecs.forEach((sh) => {
      const sz = sampleRoadZ(sh.x) + sh.zOff;
      const sy = sampleForestY(sh.x, sz);
      const beam = new THREE.Mesh(sunShaftGeo, sunShaftMat);
      beam.position.set(sh.x, sy + 4.8, sz);
      beam.rotation.set(0.18, sh.yaw, sh.tiltZ);
      beam.scale.set(sh.w, 1.0, 1.0);
      forestSunShafts.add(beam);
    });
    scene.add(forestSunShafts);

    // 4. СТРЕЛКОВЫЕ ЦЕПИ ГОРЦЕВ БАЙСУНГУРА НА ОБОИХ ЛЕСНЫХ ГРЕБНЯХ (46 АНАТОМИЧЕСКИХ СТРЕЛКОВ + ЗНАМЯ ИМАМАТА)
    const {
      cherkeskaGeo: highlandTorsoGeo,
      papakhaAccGeo: highlandHeadGeo,
      weaponGeo: rifleGeo
    } = createMuridWarriorGeometrySet();
    trackGeo(highlandTorsoGeo);
    trackGeo(highlandHeadGeo);
    trackGeo(rifleGeo);
    const forestMuridUniforms = createTroopAnimUniforms({ marchAmount: 0.14 });
    const cherkeskaMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.78 }),
        { keyTag: 'forest_murid_coat', sharedUniforms: forestMuridUniforms }
      )
    );
    const papakhaMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.82 }),
        { keyTag: 'forest_murid_hat', sharedUniforms: forestMuridUniforms }
      )
    );
    const muridWeaponMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          metalness: 0.68,
          roughness: 0.28
        }),
        { keyTag: 'forest_murid_weap', sharedUniforms: forestMuridUniforms }
      )
    );

    const muridPositions = [];
    const muridCount = 46;
    const mTorso = new THREE.InstancedMesh(highlandTorsoGeo, cherkeskaMat, muridCount);
    const mPapakha = new THREE.InstancedMesh(highlandHeadGeo, papakhaMat, muridCount);
    const mRifles = new THREE.InstancedMesh(rifleGeo, muridWeaponMat, muridCount);
    mTorso.castShadow = true;
    mTorso.receiveShadow = true;
    mPapakha.castShadow = true;

    for (let i = 0; i < muridCount; i++) {
      const side = i % 3 === 0 ? 1 : -1;
      const wx = -13.6 + (i / (muridCount - 1)) * 27.2;
      const rZ = sampleRoadZ(wx);
      const wz = rZ + side * (2.55 + (i % 4) * 0.65);
      const wy = sampleForestY(wx, wz);
      // +Z геометрии направлен на дорогу: северный склон (side < 0) стреляет на юг (0), южный — на север (PI)
      const aimYaw = (side < 0 ? 0 : Math.PI) + Math.sin(i * 17.3) * 0.18;
      const sc = 1.04 + (i % 3) * 0.05;
      muridPositions.push({ wx, wy, wz, side, aimYaw, sc });

      dummy.position.set(wx, wy - 0.02, wz);
      dummy.rotation.set(0.06 * -side, aimYaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      mTorso.setMatrixAt(i, dummy.matrix);
      mPapakha.setMatrixAt(i, dummy.matrix);
      mRifles.setMatrixAt(i, dummy.matrix);
    }
    mTorso.instanceMatrix.needsUpdate = true;
    mPapakha.instanceMatrix.needsUpdate = true;
    mRifles.instanceMatrix.needsUpdate = true;
    scene.add(mTorso, mPapakha, mRifles);

    // Исторические шёлковые знамёна Имамата на гребнях засады Байсунгура и полковой штандарт конвоя РИ (GPU-ветер)
    const forestBanners = [];
    [
      { x: -2.4, zOff: -4.1, faction: 'murid_commander', w: 1.18, h: 0.68, poleH: 2.28, flyDir: 1 },
      { x: 6.4, zOff: -4.4, faction: 'imamat', w: 0.96, h: 0.56, poleH: 1.98, flyDir: 1 },
      { x: -4.6, zOff: 1.45, faction: 'imperial', w: 0.88, h: 0.52, poleH: 1.85, flyDir: -1 }
    ].forEach((cfg, idx) => {
      const bz = sampleRoadZ(cfg.x) + cfg.zOff;
      const by = sampleForestY(cfg.x, bz);
      const bHandle = createOrnateBannerMesh({
        faction: cfg.faction,
        width: cfg.w,
        height: cfg.h,
        poleHeight: cfg.poleH,
        phase: idx * 2.15,
        flyDir: cfg.flyDir
      });
      bHandle.root.position.set(cfg.x, by - 0.04, bz);
      bHandle.root.rotation.y = idx === 2 ? -0.22 : 0.16;
      scene.add(bHandle.root);
      forestBanners.push(bHandle);
    });

    // Скульптурная вайнахская сторожевая башня Ичкерии на дальнем северном утёсе (Blender 4.2.9 LTS)
    const ridgeWatchtower = createPhotorealVainakhTowerInstance({
      scale: 0.96,
      castShadow: true
    });
    const twX = -11.6;
    const twZ = sampleRoadZ(twX) - 6.1;
    ridgeWatchtower.position.set(twX, sampleForestY(twX, twZ) - 0.14, twZ);
    ridgeWatchtower.rotation.y = 0.35;
    scene.add(ridgeWatchtower);

    // Многослойная стелющаяся дымка в лесных лощинах Ичкерии и система осадков
    const mistTex = trackTex(createLayeredValleyMistTexture());
    const powderSmokeTex = trackTex(createBillowingSmokeTexture());
    const mistGroup = new THREE.Group();
    mistGroup.userData.excludeFromGtao = true;
    const mistPlaneGeo = trackGeo(new THREE.PlaneGeometry(7.2, 3.8));
    const mistMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: mistTex,
        color: 0xcce8d8,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const mistSprites = [];
    for (let i = 0; i < 22; i++) {
      const mPlane = new THREE.Mesh(mistPlaneGeo, mistMat);
      const wx = -15.2 + i * 1.45;
      const wz = sampleRoadZ(wx) + (i % 3 === 0 ? -1.8 : i % 3 === 1 ? 2.4 : 4.2);
      mPlane.rotation.x = -Math.PI / 2;
      mPlane.rotation.z = i * 0.55;
      mPlane.position.set(wx, sampleForestY(wx, wz) + 0.48 + (i % 3) * 0.34, wz);
      mPlane.userData = { excludeFromGtao: true };
      mistGroup.add(mPlane);
      mistSprites.push({ mesh: mPlane, baseX: wx, baseZ: wz, phase: i * 0.72 });
    }
    scene.add(mistGroup);

    const precipSys = createCaucasusPrecipitationSystem({
      spanX: 38,
      spanY: 15,
      spanZ: 28,
      rainCount: 650,
      snowCount: 780
    });
    scene.add(precipSys.group);

    // 5. ДИНАМИЧЕСКАЯ ГРУППА СЕКТОРОВ #1..#5: СКУЛЬПТУРНЫЕ БУКОВЫЕ ЗАСЕКИ (BLENDER), ЭШЕЛОНЫ ОБОЗА РИ, МЮРИДЫ И КОЛЬЦА
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    let disposed = false;

    const {
      coatGeo: rusCoatGeo,
      equipGeo: rusHeadGeo,
      metalGeo: bayonetGeo
    } = createImperialSoldierGeometrySet();
    trackGeo(rusCoatGeo);
    trackGeo(rusHeadGeo);
    trackGeo(bayonetGeo);
    const forestImpUniforms = createTroopAnimUniforms({ marchAmount: 0.34 });
    const rusCoatMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.76 }),
        { keyTag: 'forest_imp_coat', sharedUniforms: forestImpUniforms }
      )
    );
    const rusShakoMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.70 }),
        { keyTag: 'forest_imp_hat', sharedUniforms: forestImpUniforms }
      )
    );
    const steelBayonetMat = trackMat(
      applyAnimatedTroopShader(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          metalness: 0.78,
          roughness: 0.24
        }),
        { keyTag: 'forest_imp_steel', sharedUniforms: forestImpUniforms }
      )
    );

    const ringGeo = trackGeo(new THREE.RingGeometry(1.45, 1.72, 36));
    ringGeo.rotateX(-Math.PI / 2);
    const ringSelectedMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92
      })
    );
    const ringIdleMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45
      })
    );
    const stanceAuraGeo = trackGeo(new THREE.RingGeometry(1.05, 1.26, 32));
    stanceAuraGeo.rotateX(-Math.PI / 2);
    const stanceStealthMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75
      })
    );
    const stanceHighGroundMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78
      })
    );
    const stanceFlankMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78
      })
    );

    const dynamicRiggedGlbs = [];
    const dynamicWheelMeshes = [];

    const rebuildDynamicSectors = () => {
      if (disposed) return;
      while (dynamicGroup.children.length > 0) {
        const ch = dynamicGroup.children[0];
        ch.traverse((sub) => {
          if (sub.isInstancedMesh) sub.dispose();
          disposePhotorealCavalryInstance(sub);
          disposePhotorealCorpsInstance(sub);
          disposePhotorealFortressInstance(sub);
        });
        dynamicGroup.remove(ch);
      }
      dynamicRiggedGlbs.length = 0;
      dynamicWheelMeshes.length = 0;
      const {
        splineSegments: segs,
        splineEchelons: echs,
        selectedSplineIdx: selIdx,
        deploymentStance: depStance = 'canopy_stealth',
        stealthPct: stPct = 85
      } = latestPropsRef.current;

      // Анатомический скакун Байсунгура + скульптурные сотни мюридов (Blender 4.2.9 LTS) в выбранной расстановке!
      const cmdX = SECTOR_WORLD_X[selIdx] ?? 0;
      const stanceNorthOff =
        depStance === 'high_ridge'
          ? -4.4
          : depStance === 'flank_baggage'
          ? -2.35
          : depStance === 'blindage_bastion'
          ? -3.55
          : -3.25;
      const cmdZ = sampleRoadZ(cmdX) + stanceNorthOff;
      const cmdY = sampleForestY(cmdX, cmdZ);
      {
        const heroMount = createPhotorealCavalryInstance('hero_baysungur', {
          scale: 0.72,
          castShadow: true
        });
        heroMount.position.set(cmdX, cmdY + 0.02, cmdZ);
        heroMount.rotation.y = 0.25;
        dynamicGroup.add(heroMount);
        dynamicRiggedGlbs.push({ obj: heroMount, moving: false, selected: true, phase: 0.4 });

        const auraMat =
          depStance === 'flank_baggage'
            ? stanceFlankMat
            : depStance === 'high_ridge'
            ? stanceHighGroundMat
            : stPct >= 60
            ? stanceStealthMat
            : stanceHighGroundMat;
        const cmdAura = new THREE.Mesh(stanceAuraGeo, auraMat);
        cmdAura.position.set(cmdX, cmdY + 0.1, cmdZ);
        dynamicGroup.add(cmdAura);

        // 2 скульптурных пеших отряда мюридов Имамата (Blender) по флангам засады
        [
          { dx: -1.75, dz: stanceNorthOff + 0.35, rotY: 0.15 },
          { dx: 1.75, dz: depStance === 'flank_baggage' ? 2.45 : stanceNorthOff + 0.45, rotY: depStance === 'flank_baggage' ? Math.PI - 0.18 : -0.18 }
        ].forEach((mCfg, mIdx) => {
          const mx = Math.max(-14.5, Math.min(14.5, cmdX + mCfg.dx));
          const mz = sampleRoadZ(mx) + mCfg.dz;
          const my = sampleForestY(mx, mz);
          const muridSq = createPhotorealMuridInfantryInstance({
            scale: 0.64,
            castShadow: true
          });
          muridSq.position.set(mx, my + 0.01, mz);
          muridSq.rotation.y = mCfg.rotY;
          dynamicGroup.add(muridSq);
          dynamicRiggedGlbs.push({ obj: muridSq, moving: false, selected: false, phase: 1.1 + mIdx * 1.4 });
        });

        // В расстановке «Глубокие блиндажи» перед позицией мюридов возводится фланговая буковая засека
        if (depStance === 'blindage_bastion') {
          const bastAbatis = createPhotorealBeechAbatisInstance({ scale: 0.92, castShadow: true });
          const bz = cmdZ + 1.05;
          bastAbatis.position.set(cmdX, sampleForestY(cmdX, bz) + 0.02, bz);
          bastAbatis.rotation.y = -sampleRoadTangentAngle(cmdX);
          dynamicGroup.add(bastAbatis);
        }
      }

      segs.forEach((seg, idx) => {
        const sx = SECTOR_WORLD_X[idx] ?? -11.2 + idx * 5.6;
        const sz = sampleRoadZ(sx);
        const sy = sampleForestY(sx, sz);
        const roadAngle = sampleRoadTangentAngle(sx);
        const isSel = idx === selIdx;

        // Тактическое кольцо участка на земле
        const ring = new THREE.Mesh(ringGeo, isSel ? ringSelectedMat : ringIdleMat);
        ring.position.set(sx, sy + 0.08, sz);
        dynamicGroup.add(ring);

        // Скульптурные буковые лесные засеки (Blender 4.2.9 LTS) поперёк лесной тропы пропорционально seg.barricades
        const countBarricades = Math.min(5, seg.barricades || 0);
        for (let b = 0; b < countBarricades; b++) {
          const offsetX = sx + 1.05 + b * 0.48;
          const bZ = sampleRoadZ(offsetX) + (b % 2 === 0 ? -0.18 : 0.22);
          const bY = sampleForestY(offsetX, bZ);
          const abatis = createPhotorealBeechAbatisInstance({
            scale: 1.02 + (b % 2) * 0.14,
            castShadow: true
          });
          abatis.position.set(offsetX, bY - 0.02, bZ);
          abatis.rotation.y = -roadAngle + Math.PI * 0.5 + (b % 2 === 0 ? 0.24 : -0.22);
          dynamicGroup.add(abatis);
        }

        // Растянутый эшелон «Сухарной экспедиции» Воронцова (фургоны с упряжным конём, орудия и скульптурная егерская колонна)
        const echelon = echs.find((e) => e.segmentIdx === idx);
        if (echelon) {
          const echGroup = new THREE.Group();
          dynamicGroup.add(echGroup);
          const canCreep = countBarricades === 0;

          // Скульптурная егерская колонна прикрытия (Blender 4.2.9 LTS) в авангарде эшелона
          {
            const colX = sx - 1.95;
            const colZ = sampleRoadZ(colX) + 0.14;
            const colY = sampleForestY(colX, colZ);
            const impCol = createPhotorealImperialColumnInstance({
              scale: 0.54,
              castShadow: true
            });
            impCol.position.set(colX, colY + 0.01, colZ);
            impCol.rotation.y = -sampleRoadTangentAngle(colX) + Math.PI * 0.5;
            echGroup.add(impCol);
            dynamicRiggedGlbs.push({ obj: impCol, moving: canCreep, selected: false, phase: idx * 1.1 });
          }

          // 2 сухарные фургонные повозки Воронцова с упряжным конём в русской дуге
          for (let w = 0; w < 2; w++) {
            const wx = sx - 0.95 + w * 1.55;
            const wz = sampleRoadZ(wx) + (w === 0 ? -0.16 : 0.18);
            const wy = sampleForestY(wx, wz);
            const wAngle = sampleRoadTangentAngle(wx) + (echelon.cohesion < 50 ? (w === 0 ? 0.22 : -0.28) : 0);

            const wagon = createPhotorealSupplyWagonInstance({
              includeDraftHorse: w === 1, // головная повозка (справа по ходу +X) с упряжным конём!
              scale: 0.72,
              castShadow: true
            });
            wagon.position.set(wx, wy + 0.01, wz);
            wagon.rotation.y = -wAngle + Math.PI * 0.5;
            echGroup.add(wagon);
            dynamicRiggedGlbs.push({ obj: wagon, moving: canCreep, selected: false, phase: idx + w });
          }

          // Полковые горные бронзовые единороги эшелона
          const gunCount = Math.min(2, echelon.guns || 0);
          for (let g = 0; g < gunCount; g++) {
            const gx = sx - 0.25 + g * 0.95;
            const gz = sampleRoadZ(gx) + (g === 0 ? 0.56 : -0.56);
            const gy = sampleForestY(gx, gz);
            const cannon = createPhotorealUnicornCannonInstance({
              variant: 'imperial',
              includeAmmoChest: false,
              scale: 0.68,
              castShadow: true
            });
            cannon.position.set(gx, gy + 0.01, gz);
            cannon.rotation.y = g === 0 ? 0.2 : Math.PI - 0.2;
            echGroup.add(cannon);
            dynamicRiggedGlbs.push({ obj: cannon, moving: canCreep, selected: false, phase: idx + g * 1.5 });
          }

          // Пехота прикрытия колонны (строй рассыпается по мере падения Cohesion)
          const soldierCount = Math.max(8, Math.min(24, Math.round(echelon.strength / 36)));
          const disorder = Math.max(0, (100 - echelon.cohesion) / 100);
          const sCoats = new THREE.InstancedMesh(rusCoatGeo, rusCoatMat, soldierCount);
          const sShakos = new THREE.InstancedMesh(rusHeadGeo, rusShakoMat, soldierCount);
          const sBayonets = new THREE.InstancedMesh(bayonetGeo, steelBayonetMat, soldierCount);
          sCoats.castShadow = true;
          sCoats.receiveShadow = true;
          sShakos.castShadow = true;

          for (let s = 0; s < soldierCount; s++) {
            const row = Math.floor(s / 4);
            const col = s % 4;
            const jitterX = Math.sin(s * 19.7 + idx) * 0.45 * disorder;
            const jitterZ = Math.cos(s * 31.3 + idx) * 0.55 * disorder;
            const px = sx - 1.7 + row * 0.52 + jitterX;
            const pz = sampleRoadZ(px) - 0.72 + col * 0.48 + jitterZ;
            const py = sampleForestY(px, pz);
            const faceOut = -roadAngle + (col < 2 ? Math.PI : 0);

            dummy.position.set(px, py - 0.02, pz);
            dummy.rotation.set(0, faceOut + jitterX * 0.6, 0);
            dummy.scale.setScalar(1.06);
            dummy.updateMatrix();
            sCoats.setMatrixAt(s, dummy.matrix);
            sShakos.setMatrixAt(s, dummy.matrix);
            sBayonets.setMatrixAt(s, dummy.matrix);
          }
          sCoats.instanceMatrix.needsUpdate = true;
          sShakos.instanceMatrix.needsUpdate = true;
          sBayonets.instanceMatrix.needsUpdate = true;
          echGroup.add(sCoats, sShakos, sBayonets);
        }
      });
    };

    rebuildDynamicSectors();

    // 6. ПЕРЕКРЁСТНЫЕ ШТУЦЕРНЫЕ ТРАССЕРЫ, КЛУБЯЩИЙСЯ ПОРОХОВОЙ ДЫМ XIX ВЕКА И БОЕВОЙ VFX
    const smokeGroup = new THREE.Group();
    scene.add(smokeGroup);
    const smokeSys = createBlackPowderSmokeSystem({
      parentGroup: smokeGroup,
      smokeTex: powderSmokeTex,
      maxParticles: 300
    });
    const combatVfx = createCombatVFXSystem({
      parentGroup: smokeGroup,
      smokeSys,
      maxTracers: 64,
      maxSlashes: 28,
      maxBlasts: 14,
      maxMuzzles: 28,
      enableFlashLight: true
    });
    const forestArcSys = createSiegeBallisticArcSystem({
      parentGroup: smokeGroup,
      maxTransientArcs: 8,
      maxShockwaves: 12,
      maxAmbientArcs: 0
    });
    const forestAtmDrift = createSeasonalAtmosphereDriftSystem({
      parentGroup: scene,
      spanX: 34,
      spanY: 10,
      spanZ: 24,
      baseY: 0.45,
      count: 300,
      pointSize: 15.5
    });

    const spawnSmokePuff = (x, y, z, scale = 0.75, colorHex = '#cbd5e1', flash = false) => {
      const hexStr =
        typeof colorHex === 'number' ? `#${colorHex.toString(16).padStart(6, '0')}` : colorHex;
      smokeSys.spawnSmoke({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 0.35,
        vy: 0.32 + Math.random() * 0.28,
        vz: (Math.random() - 0.5) * 0.35,
        scale,
        grow: 0.85,
        life: 2.8 + Math.random() * 1.8,
        flash,
        flashHex: '#fde047',
        colorHex: hexStr,
        maxOpacity: 0.52
      });
    };

    const spawnCrossfireTracer = (fromX, fromY, fromZ, toX, toY, toZ, isMurid = true) => {
      combatVfx.spawnTracer({
        fromX,
        fromY,
        fromZ,
        toX,
        toY,
        toZ,
        speed: isMurid ? 19.5 : 18.0,
        colorHex: isMurid ? '#fde047' : '#fca5a5',
        coreHex: '#fffbeb',
        length: isMurid ? 1.95 : 1.75,
        thickness: isMurid ? 0.078 : 0.072
      });
      combatVfx.spawnMuzzleBlast({
        x: fromX,
        y: fromY + 0.06,
        z: fromZ,
        dirX: toX - fromX,
        dirY: toY - fromY + 0.06,
        dirZ: toZ - fromZ,
        scale: isMurid ? 1.05 : 0.92,
        isCannon: false,
        smokeColor: '#d1d5db'
      });
    };

    let chargeWaveTimer = 0;
    let cannonRecoilTimer = 0;
    const shakeOffsetVec = new THREE.Vector3();

    const spawnForestCallout = (wx, wy, wz, eventMeta = {}) => {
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

    const triggerAmbushSpectacle = (actionType, sectorIdx, eventMeta = null) => {
      const sx = SECTOR_WORLD_X[sectorIdx] ?? 0;
      const sz = sampleRoadZ(sx);
      const sy = sampleForestY(sx, sz);
      const pCur = latestPropsRef.current;
      const audioOn = Boolean(pCur.soundEnabled && pCur.spatialAudioOn);
      spawnForestCallout(sx, sy + 2.25, sz, {
        ...(eventMeta || {}),
        type: actionType
      });

      if (actionType === 'fell_beeches') {
        playSpatialBattleSound(
          'felling_axes_3d',
          { x: sx, y: sy + 0.5, z: sz },
          { enabled: audioOn, environment: 'forest' }
        );
        for (let i = 0; i < 12; i++) {
          spawnSmokePuff(
            sx + 0.9 + (Math.random() - 0.5) * 1.6,
            sy + 0.35 + Math.random() * 0.5,
            sz + (Math.random() - 0.5) * 1.8,
            1.25,
            '#a89882',
            false
          );
        }
        forestArcSys.spawnImpactShockwave({
          x: sx + 0.7,
          y: sy,
          z: sz,
          colorHex: '#d6c4a8',
          maxRadius: 2.1,
          life: 0.85
        });
      } else if (actionType === 'crossfire') {
        forestMuridUniforms.uVolleyPulse.value = 1.2;
        forestImpUniforms.uVolleyPulse.value = 0.7;
        forestArcSys.spawnImpactShockwave({
          x: sx,
          y: sy,
          z: sz,
          colorHex: '#fbbf24',
          maxRadius: 1.8,
          life: 0.78
        });
        playSpatialBattleSound(
          'rifle_murid_3d',
          { x: sx - 1.2, y: sy + 0.8, z: sz - 2.6 },
          { enabled: audioOn, environment: 'forest' }
        );
        playSpatialBattleSound(
          'ricochet_3d',
          { x: sx + 0.6, y: sy + 0.5, z: sz },
          { enabled: audioOn, environment: 'forest' }
        );
        for (let i = 0; i < 18; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const fx = sx + (Math.random() - 0.5) * 4.6;
          const fz = sampleRoadZ(fx) + side * (2.6 + Math.random() * 1.8);
          const fy = sampleForestY(fx, fz) + 0.38;
          spawnCrossfireTracer(
            fx,
            fy,
            fz,
            sx + (Math.random() - 0.5) * 2.2,
            sy + 0.35,
            sz + (Math.random() - 0.5) * 1.1,
            true
          );
        }
        // Ответный дымный залп егерей вдоль дороги
        for (let i = 0; i < 8; i++) {
          const rx = sx + (Math.random() - 0.5) * 3.0;
          const rz = sampleRoadZ(rx) + (Math.random() - 0.5) * 0.5;
          const ry = sampleForestY(rx, rz) + 0.36;
          const dirZ = (i % 2 === 0 ? -1 : 1) * 3.2;
          spawnCrossfireTracer(rx, ry, rz, rx + (Math.random() - 0.5) * 1.5, ry + 0.4, rz + dirZ, false);
        }
      } else if (actionType === 'dagger_charge' || actionType === 'convoy_strike') {
        chargeWaveTimer = 1.25;
        forestMuridUniforms.uChargePulse.value = 1.35;
        forestImpUniforms.uVolleyPulse.value = 1.05;
        forestArcSys.spawnImpactShockwave({
          x: sx,
          y: sy,
          z: sz,
          colorHex: actionType === 'convoy_strike' ? '#f97316' : '#fbbf24',
          maxRadius: actionType === 'convoy_strike' ? 2.6 : 2.1,
          life: 0.92
        });
        combatVfx.spawnMeleeClash({ x: sx, y: sy + 0.08, z: sz, count: 6, radius: 1.45 });
        if (actionType === 'convoy_strike') {
          cannonRecoilTimer = 0.85;
          combatVfx.spawnMuzzleBlast({
            x: sx - 3.6,
            y: sampleForestY(sx - 3.6, sz - 2.6) + 0.72,
            z: sz - 2.6,
            dirX: 3.6,
            dirY: 0.25,
            dirZ: 2.6,
            scale: 1.25,
            isCannon: true
          });
          combatVfx.spawnBattleExplosion({
            x: sx,
            y: sy + 0.25,
            z: sz,
            scale: 1.72,
            colorHex: '#f97316'
          });
          forestArcSys.spawnShellArc({
            from: { x: sx - 3.6, y: sampleForestY(sx - 3.6, sz - 2.6) + 0.75, z: sz - 2.6 },
            to: { x: sx, y: sy + 0.35, z: sz },
            apex: 2.35,
            colorHex: '#fb923c',
            coreHex: '#fef08a',
            duration: 0.75,
            halfWidth: 0.095
          });
        }
        if (actionType === 'convoy_strike') {
          playSpatialBattleSound(
            'cannon_3d',
            { x: sx - 3.6, y: sy + 0.72, z: sz - 2.6 },
            { enabled: audioOn, environment: 'forest' }
          );
          playSpatialBattleSound(
            'explosion_3d',
            { x: sx, y: sy + 0.6, z: sz },
            { enabled: audioOn, environment: 'forest', bypassCooldown: true }
          );
          playSpatialBattleSound(
            'blade_clash_3d',
            { x: sx + 0.5, y: sy + 0.55, z: sz + 0.4 },
            { enabled: audioOn, environment: 'forest', bypassCooldown: true }
          );
        } else {
          playSpatialBattleSound(
            'dagger_charge_3d',
            { x: sx, y: sy + 0.6, z: sz },
            { enabled: audioOn, environment: 'forest' }
          );
          playSpatialBattleSound(
            'blade_clash_3d',
            { x: sx + 0.4, y: sy + 0.55, z: sz },
            { enabled: audioOn, environment: 'forest', bypassCooldown: true }
          );
        }
        const burstCount = actionType === 'convoy_strike' ? 18 : 14;
        for (let i = 0; i < burstCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const fx = sx + (Math.random() - 0.5) * 3.0;
          const fz = sampleRoadZ(fx) + side * 2.4;
          const fy = sampleForestY(fx, fz) + 0.35;
          spawnCrossfireTracer(fx, fy, fz, sx, sy + 0.3, sz, true);
          spawnSmokePuff(
            sx + (Math.random() - 0.5) * 2.1,
            sy + 0.4 + Math.random() * 0.45,
            sz + (Math.random() - 0.5) * 1.4,
            actionType === 'convoy_strike' ? 1.45 : 1.2,
            actionType === 'convoy_strike' && i % 2 === 0 ? '#f97316' : '#e2e8f0',
            true
          );
        }
      }
    };

    sceneApiRef.current = {
      rebuildDynamicSectors,
      triggerAmbushSpectacle
    };

    // Управление камерой (ЛКМ — орбита, ПКМ / Shift+ЛКМ — панорама, колесо — зум, клик — выбор сектора #1..#5)
    const dragState = {
      active: false,
      panMode: false,
      moved: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0
    };
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const pickSectorAt = (clientX, clientY) => {
      if (!setSelectedSplineIdx) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(terrainMesh, false);
      if (hits.length > 0) {
        const hitPt = hits[0].point;
        let bestIdx = -1;
        let bestDist = 4.2;
        SECTOR_WORLD_X.forEach((sx, idx) => {
          const d = Math.hypot(hitPt.x - sx, hitPt.z - sampleRoadZ(sx));
          if (d < bestDist) {
            bestDist = d;
            bestIdx = idx;
          }
        });
        if (bestIdx >= 0) setSelectedSplineIdx(bestIdx);
      }
    };

    const onPointerDown = (e) => {
      if (e.pointerType === 'touch') return;
      camGlideGoalRef.current = null;
      const pCur = latestPropsRef.current;
      unlockSpatialBattleAudio(Boolean(pCur.soundEnabled && pCur.spatialAudioOn));
      dragState.active = true;
      dragState.panMode = e.button === 2 || e.shiftKey;
      dragState.moved = false;
      dragState.startX = e.clientX;
      dragState.startY = e.clientY;
      dragState.lastX = e.clientX;
      dragState.lastY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    };

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch' || !dragState.active) return;
      const dx = e.clientX - dragState.lastX;
      const dy = e.clientY - dragState.lastY;
      dragState.lastX = e.clientX;
      dragState.lastY = e.clientY;
      if (Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 5) {
        dragState.moved = true;
      }
      const c = cameraCtrlRef.current;
      if (dragState.panMode) {
        const cosY = Math.cos(c.yaw);
        const sinY = Math.sin(c.yaw);
        c.panX = Math.max(-12, Math.min(12, c.panX - (dx * cosY + dy * sinY) * 0.025));
        c.panZ = Math.max(-8, Math.min(8, c.panZ - (-dx * sinY + dy * cosY) * 0.025));
      } else {
        c.yaw -= dx * 0.0065;
        c.pitch = Math.max(0.16, Math.min(1.32, c.pitch + dy * 0.0055));
      }
    };

    const onPointerUp = (e) => {
      if (e.pointerType === 'touch') return;
      if (dragState.active && !dragState.moved) {
        pickSectorAt(e.clientX, e.clientY);
      }
      dragState.active = false;
      renderer.domElement.style.cursor = 'grab';
    };

    const onWheel = (e) => {
      e.preventDefault();
      camGlideGoalRef.current = null;
      const c = cameraCtrlRef.current;
      c.zoom = Math.max(0.75, Math.min(1.85, c.zoom + (e.deltaY < 0 ? 0.08 : -0.08)));
    };
    const onContextMenu = (e) => e.preventDefault();

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    const touchControls = attachUnified3DTouchControls(renderer.domElement, {
      onInteractionStart: () => {
        camGlideGoalRef.current = null;
        const pCur = latestPropsRef.current;
        unlockSpatialBattleAudio(Boolean(pCur.soundEnabled && pCur.spatialAudioOn));
      },
      onOrbit: (dx, dy) => {
        const c = cameraCtrlRef.current;
        c.yaw -= dx * 0.0072;
        c.pitch = Math.max(0.16, Math.min(1.32, c.pitch + dy * 0.0062));
      },
      onPan: (dx, dy) => {
        const c = cameraCtrlRef.current;
        const cosY = Math.cos(c.yaw);
        const sinY = Math.sin(c.yaw);
        c.panX = Math.max(-12, Math.min(12, c.panX - (dx * cosY + dy * sinY) * 0.028));
        c.panZ = Math.max(-8, Math.min(8, c.panZ - (-dx * sinY + dy * cosY) * 0.028));
      },
      onPinchZoom: (pinchDelta) => {
        const c = cameraCtrlRef.current;
        c.zoom = Math.max(0.75, Math.min(1.85, c.zoom + pinchDelta * 0.0042));
      },
      onTap: (cx, cy) => pickSectorAt(cx, cy),
      onLongPress: (cx, cy) => pickSectorAt(cx, cy)
    });

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.floor(entry.contentRect.width));
        const h = Math.max(260, Math.floor(entry.contentRect.height));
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
      }
    });
    resizeObserver.observe(container);

    // Главный цикл 60 FPS (поддержка Тактической Паузы Space: бой замирает, 3D-камера свободна!)
    let rafId = 0;
    let prevTime = performance.now();
    let simElapsed = 0;
    let ambientSkirmishTimer = 0;
    let badgeSyncTimer = 0;
    let hadVisibleCallouts = false;
    let lastHandledShotSeq = latestPropsRef.current.stats3D?.lastShotEvent?.seq || 0;
    const projVec = new THREE.Vector3();
    const sunDirTmp = new THREE.Vector3();

    const visGuard = createViewportVisibilityGuard(renderer.domElement);
    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (!visGuard.isActive()) {
        prevTime = now;
        return;
      }
      const rawDt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const {
        forestTimeOfDay: tod,
        forestWeather: fWeather = 'clear',
        soundEnabled: sndOn,
        spatialAudioOn: spOn,
        stats3D: st3,
        selectedSplineIdx: selIdx,
        tacticalPaused: isPaused = false
      } = latestPropsRef.current;
      const dt = isPaused ? 0 : rawDt;
      simElapsed += dt;
      const elapsed = simElapsed;
      const audioActive = Boolean(sndOn && spOn && !isPaused);

      forestMuridUniforms.uTroopTime.value = elapsed;
      forestImpUniforms.uTroopTime.value = elapsed;
      forestMuridUniforms.uVolleyPulse.value = Math.max(0, forestMuridUniforms.uVolleyPulse.value - dt * 2.4);
      forestImpUniforms.uVolleyPulse.value = Math.max(0, forestImpUniforms.uVolleyPulse.value - dt * 2.4);
      forestMuridUniforms.uChargePulse.value = Math.max(0, forestMuridUniforms.uChargePulse.value - dt * 1.2);

      // Время суток в лесу + синхронизация атмосферного тумана, горного горизонта, солнечных лучей и облачного неба
      sunShaftUniforms.uTime.value = elapsed;
      if (tod === 'sunset') {
        scene.background.set('#9d5b44');
        scene.fog.color.set('#9d5b44');
        scene.fog.density = 0.0092;
        scene.environmentIntensity = 0.45;
        horizonMat.color.set('#dba485');
        if (horizonMat.userData?.shaderUniforms?.uHazeColor) {
          horizonMat.userData.shaderUniforms.uHazeColor.value.set('#c66f4e');
        }
        skyUniforms.uTintColor.value.set('#ffb478');
        skyUniforms.uHorizonColor.value.set('#c66f4e');
        skyUniforms.uNightFactor.value = 0.14;
        sunLight.color.setHex(0xff9e5e);
        sunLight.intensity = 2.05;
        sunLight.position.set(-20, 11, 14);
        hemiLight.intensity = 0.68;
        sunShaftUniforms.uShaftColor.value.set('#ff9c54');
        sunShaftUniforms.uShaftOpacity.value = fWeather === 'clear' ? 0.21 : 0.055;
        if (bloomPass) bloomPass.strength = 0.28;
      } else if (tod === 'night') {
        scene.background.set('#0c1722');
        scene.fog.color.set('#0c1722');
        scene.fog.density = 0.0096;
        scene.environmentIntensity = 0.24;
        horizonMat.color.set('#3e546d');
        if (horizonMat.userData?.shaderUniforms?.uHazeColor) {
          horizonMat.userData.shaderUniforms.uHazeColor.value.set('#121d2d');
        }
        skyUniforms.uTintColor.value.set('#223656');
        skyUniforms.uHorizonColor.value.set('#121d2d');
        skyUniforms.uNightFactor.value = 0.88;
        sunLight.color.setHex(0x7aa2d4);
        sunLight.intensity = 0.85;
        sunLight.position.set(12, 22, -12);
        hemiLight.intensity = 0.42;
        sunShaftUniforms.uShaftColor.value.set('#5a88c8');
        sunShaftUniforms.uShaftOpacity.value = fWeather === 'clear' ? 0.025 : 0.006;
        if (bloomPass) bloomPass.strength = 0.4;
      } else {
        scene.background.set('#86a79e');
        scene.fog.color.set('#86a79e');
        scene.fog.density = 0.0076;
        scene.environmentIntensity = 0.58;
        horizonMat.color.set('#dce8e6');
        if (horizonMat.userData?.shaderUniforms?.uHazeColor) {
          horizonMat.userData.shaderUniforms.uHazeColor.value.set('#96b7ad');
        }
        skyUniforms.uTintColor.value.set('#ffffff');
        skyUniforms.uHorizonColor.value.set('#96b7ad');
        skyUniforms.uNightFactor.value = 0.0;
        sunLight.color.setHex(0xfff2d2);
        sunLight.intensity = 2.28;
        sunLight.position.set(16, 26, 14);
        hemiLight.intensity = 0.96;
        sunShaftUniforms.uShaftColor.value.set('#fff2c6');
        sunShaftUniforms.uShaftOpacity.value = fWeather === 'clear' ? 0.14 : 0.035;
        if (bloomPass) bloomPass.strength = 0.2;
      }

      if (fWeather !== 'clear') {
        scene.fog.density += 0.0022;
        sunLight.intensity *= 0.75;
        mistMat.opacity = 0.24;
      } else {
        mistMat.opacity = 0.14;
      }

      const selX = SECTOR_WORLD_X[selIdx] ?? 0;
      ambushFireLight.position.set(selX, sampleForestY(selX, sampleRoadZ(selX)) + 2.4, sampleRoadZ(selX));
      ambushFireLight.intensity = 1.2 + Math.sin(elapsed * 9.0) * 0.35;

      // Реакция на приказы игрока (1. Рубить завал / 2. Перекрёстный залп / 3. Кинжальная атака)
      const shotEv = st3?.lastShotEvent;
      if (shotEv && shotEv.seq && shotEv.seq !== lastHandledShotSeq) {
        lastHandledShotSeq = shotEv.seq;
        triggerAmbushSpectacle(shotEv.type, shotEv.sectorIdx ?? selIdx, shotEv);
      }

      // Непрерывная перестрелка в буковом лесу вокруг эшелонов Воронцова
      ambientSkirmishTimer += dt;
      if (ambientSkirmishTimer > 0.38 && muridPositions.length > 0) {
        ambientSkirmishTimer = 0;
        const m = muridPositions[Math.floor(Math.random() * muridPositions.length)];
        const targetX = m.wx + (Math.random() - 0.5) * 2.4;
        const targetZ = sampleRoadZ(targetX) + (Math.random() - 0.5) * 0.9;
        const targetY = sampleForestY(targetX, targetZ) + 0.32;
        const isMuridShot = Math.random() > 0.25;
        spawnCrossfireTracer(m.wx, m.wy + 0.36, m.wz, targetX, targetY, targetZ, isMuridShot);
        if (isMuridShot) {
          forestMuridUniforms.uVolleyPulse.value = Math.max(forestMuridUniforms.uVolleyPulse.value, 0.36);
          playSpatialBattleSound(
            'rifle_murid_3d',
            { x: m.wx, y: m.wy + 0.4, z: m.wz },
            { enabled: audioActive, environment: 'forest' }
          );
          if (Math.random() < 0.25) {
            playSpatialBattleSound(
              'ricochet_3d',
              { x: targetX, y: targetY, z: targetZ },
              { enabled: audioActive, environment: 'forest' }
            );
          }
        } else {
          forestImpUniforms.uVolleyPulse.value = Math.max(forestImpUniforms.uVolleyPulse.value, 0.35);
          playSpatialBattleSound(
            'rifle_imperial_3d',
            { x: targetX, y: targetY, z: targetZ },
            { enabled: audioActive, environment: 'forest' }
          );
        }
      }

      // Живой бросок мюридов вниз со склонов к обозу при кинжальной атаке
      if (chargeWaveTimer > 0.001) {
        chargeWaveTimer = Math.max(0, chargeWaveTimer - dt * 0.46);
        const surge = Math.sin(chargeWaveTimer * Math.PI) * 1.15;
        for (let i = 0; i < muridPositions.length; i++) {
          const mp = muridPositions[i];
          const curZ = mp.wz - mp.side * surge;
          const curY = sampleForestY(mp.wx, curZ);
          dummy.position.set(mp.wx, curY - 0.02 + Math.abs(Math.sin(elapsed * 8.5 + i)) * 0.025, curZ);
          dummy.rotation.set(0.06 * -mp.side, mp.aimYaw, 0);
          dummy.scale.setScalar(mp.sc);
          dummy.updateMatrix();
          mTorso.setMatrixAt(i, dummy.matrix);
          mPapakha.setMatrixAt(i, dummy.matrix);
          mRifles.setMatrixAt(i, dummy.matrix);
        }
        mTorso.instanceMatrix.needsUpdate = true;
        mPapakha.instanceMatrix.needsUpdate = true;
        mRifles.instanceMatrix.needsUpdate = true;
      }

      if (cannonRecoilTimer > 0) {
        cannonRecoilTimer = Math.max(0, cannonRecoilTimer - dt);
      }
      const curVolley = Math.max(forestMuridUniforms.uVolleyPulse.value, forestImpUniforms.uVolleyPulse.value);
      const curCharge = forestMuridUniforms.uChargePulse.value;
      const curRecoil = cannonRecoilTimer > 0 ? Math.sin(Math.min(1, cannonRecoilTimer / 0.85) * Math.PI) : 0;

      dynamicRiggedGlbs.forEach((item) => {
        updateGlbArticulation(item.obj, {
          elapsed,
          dt,
          phase: item.phase,
          moving: item.moving,
          selected: item.selected,
          recoil: curRecoil,
          volleyPulse: curVolley,
          chargePulse: curCharge
        });
      });
      dynamicWheelMeshes.forEach((wItem, wIdx) => {
        wItem.mesh.rotation.z = wItem.moving
          ? -elapsed * 2.2 + wIdx * 0.3
          : Math.sin(elapsed * 1.6 + wIdx) * 0.06;
      });

      // Анимация воды ручья, порогов с брызгами, листвы, шёлковых знамён и тумана
      const forestWindBoost = fWeather !== 'clear' ? 1.6 : 0.92;
      const forestLightScale = tod === 'night' ? 0.36 : tod === 'sunset' ? 0.82 : 1.0;
      const forestFoamTint = tod === 'night' ? '#8eb2d2' : tod === 'sunset' ? '#fce0c0' : '#eef7fc';
      if (streamMat.uniforms?.uTime) {
        streamMat.uniforms.uTime.value = elapsed;
      }
      forestRapids.update(elapsed, { lightScale: forestLightScale, foamTint: forestFoamTint });
      const forestSeason = fWeather === 'snow' ? 'winter' : 'summer';
      forestHeroPack.setSeasonPhase(forestSeason);
      outerHeroForest.setSeasonPhase(forestSeason);
      forestHeroPack.update(elapsed, { windStrength: 0.030 * forestWindBoost, sunDir: sunLight.position });
      outerHeroForest.update(elapsed, { windStrength: 0.022 * forestWindBoost, sunDir: sunLight.position });
      forestUndergrowthPack.setSeasonPhase(forestSeason);
      forestRocksPack.setSeasonPhase(forestSeason);
      forestUndergrowthPack.update(elapsed, { windStrength: 0.026 * forestWindBoost, sunDir: sunLight.position });
      updateGrassMeadow(forestMeadow, elapsed, forestWindBoost);
      updateOrnateBanners(forestBanners, elapsed, forestWindBoost);

      mistSprites.forEach((m) => {
        m.mesh.position.x = m.baseX + Math.sin(elapsed * 0.28 + m.phase) * 0.85;
        m.mesh.position.z = m.baseZ + Math.cos(elapsed * 0.21 + m.phase) * 0.65;
      });

      // Обновление трассеров, клубящегося порохового дыма, боевого VFX и лесных осадков
      smokeSys.update(dt, camera, 0.26, 0.05);
      combatVfx.update(dt, camera);

      sunDirTmp.copy(sunLight.position).normalize();
      forestEaglesGroup.children.forEach((eg, idx) => {
        updatePhotorealGoldenEagle(eg, elapsed, idx === 0 ? sunDirTmp : null);
      });

      // Камера + плавный экспоненциальный перелёт ракурсов и секторов (работает и на Паузе!)
      if (camGlideGoalRef.current) {
        const gRes = stepDioramaCameraGlide(cameraCtrlRef.current, camGlideGoalRef.current, rawDt, 5.4);
        cameraCtrlRef.current.yaw = gRes.next.yaw;
        cameraCtrlRef.current.pitch = gRes.next.pitch;
        cameraCtrlRef.current.zoom = gRes.next.zoom;
        cameraCtrlRef.current.panX = gRes.next.panX;
        cameraCtrlRef.current.panZ = gRes.next.panZ;
        if (gRes.arrived) {
          camGlideGoalRef.current = null;
        }
      }
      const c = cameraCtrlRef.current;
      if (latestPropsRef.current.activePreset === 'eagle' && forestEaglesGroup.children.length > 0) {
        const leadPos = forestEaglesGroup.children[0].position;
        const egDist = 3.85 / Math.max(0.65, c.zoom);
        const camX = leadPos.x + Math.sin(c.yaw) * Math.cos(c.pitch) * egDist;
        const camZ = leadPos.z + Math.cos(c.yaw) * Math.cos(c.pitch) * egDist;
        const camY = Math.max(leadPos.y - 0.8, leadPos.y + Math.sin(c.pitch) * egDist);
        camera.position.set(camX, camY, camZ);
        camera.lookAt(leadPos.x, leadPos.y - 0.1, leadPos.z);
      } else {
        const dist = 24.5 / c.zoom;
        const lookY = sampleForestY(c.panX, c.panZ) + 0.75;
        const camX = c.panX + Math.sin(c.yaw) * Math.cos(c.pitch) * dist;
        const camZ = c.panZ + Math.cos(c.yaw) * Math.cos(c.pitch) * dist;
        const minSafeY = sampleForestY(camX, camZ) + 4.2;
        const camY = Math.max(minSafeY, lookY + Math.sin(c.pitch) * dist);
        combatVfx.getCameraShakeOffset(shakeOffsetVec);
        camera.position.set(camX + shakeOffsetVec.x, camY + shakeOffsetVec.y, c.panZ < -999 ? camZ : camZ + shakeOffsetVec.z);
        camera.lookAt(c.panX, lookY, c.panZ);
      }
      forestSkyDome.position.copy(camera.position);

      const streamZ = Math.min(worldD * 0.5 - 2.2, sampleRoadZ(c.panX) + 5.6);
      updateSpatialBattleScape({
        enabled: audioActive,
        mode: 'forest',
        camera,
        riverPoint: { x: c.panX, y: sampleForestY(c.panX, streamZ), z: streamZ },
        weatherMode: fWeather,
        seasonPhase: fWeather === 'snow' ? 'winter' : 'autumn'
      });

      precipSys.setMode(fWeather);
      precipSys.update(elapsed, c.panX, c.panZ);
      forestArcSys.update(dt, elapsed);
      forestAtmDrift.update(elapsed, {
        seasonPhase: fWeather === 'snow' ? 'winter' : 'autumn',
        weatherMode: fWeather,
        timeOfDay: tod || 'day',
        centerX: c.panX,
        centerZ: c.panZ,
        visible: true
      });

      if (postFx) {
        postFx.update({
          elapsed,
          camera,
          sunDir: sunDirTmp,
          sunColor: sunLight.color,
          weatherMode: fWeather
        });
      }

      if (calloutsRef.current.length > 0) {
        calloutsRef.current = stepFloatingCallouts(calloutsRef.current, dt, 4);
      }

      // Проекция экранных координат плашек 5 участков сплайна и всплывающих боевых сводок (~14 Гц)
      badgeSyncTimer += rawDt;
      if (badgeSyncTimer > 0.07) {
        badgeSyncTimer = 0;
        const w = renderer.domElement.clientWidth || initW;
        const h = renderer.domElement.clientHeight || initH;
        const nextBadges = SECTOR_WORLD_X.map((sx, idx) => {
          const sz = sampleRoadZ(sx);
          const sy = sampleForestY(sx, sz) + 1.55;
          projVec.set(sx, sy, sz).project(camera);
          return {
            idx,
            visible: projVec.z < 1.0 && Math.abs(projVec.x) < 0.96 && Math.abs(projVec.y) < 0.92,
            x: (projVec.x * 0.5 + 0.5) * w,
            y: (-projVec.y * 0.5 + 0.5) * h
          };
        });
        setProjectedBadges(nextBadges);

        if (calloutsRef.current.length > 0 || hadVisibleCallouts) {
          const nextCallouts = [];
          for (let ci = 0; ci < calloutsRef.current.length; ci++) {
            const co = calloutsRef.current[ci];
            projVec.set(co.worldX, co.worldY + (co.riseY || 0), co.worldZ).project(camera);
            if (projVec.z < 1.0 && Math.abs(projVec.x) < 0.98 && Math.abs(projVec.y) < 0.94) {
              nextCallouts.push({
                id: co.id,
                icon: co.icon,
                titleRu: co.titleRu,
                titleEn: co.titleEn,
                detailRu: co.detailRu,
                detailEn: co.detailEn,
                tone: co.tone,
                opacity: co.opacity,
                x: Math.max(96, Math.min(w - 96, (projVec.x * 0.5 + 0.5) * w)),
                y: Math.max(84, Math.min(h - 56, (-projVec.y * 0.5 + 0.5) * h))
              });
            }
          }
          const resolvedCallouts = resolveViewportOverlayCollisions(
            nextCallouts.map((item) => ({
              ...item,
              text: `${item.titleRu} ${item.detailRu}`,
              height: 46
            })),
            { width: w, height: h, minX: 96, maxX: w - 96, minY: 50, maxY: h - 68, gapX: 14, gapY: 8 }
          );
          hadVisibleCallouts = resolvedCallouts.length > 0;
          setProjectedCallouts(resolvedCallouts);
        }
      }

      fpsGov.tick(rawDt);
      renderer.domElement.dataset.camZoom = String(cameraCtrlRef.current.zoom.toFixed(3));
      renderer.domElement.dataset.camYaw = String(cameraCtrlRef.current.yaw.toFixed(3));
      renderer.domElement.dataset.camPanX = String(cameraCtrlRef.current.panX.toFixed(2));
      renderer.domElement.dataset.camPitch = String(cameraCtrlRef.current.pitch.toFixed(3));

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

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      suspendSpatialBattleAudio();
      cancelAnimationFrame(rafId);
      visGuard.dispose();
      resizeObserver.disconnect();
      touchControls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      sceneApiRef.current = null;
      smokeSys.dispose();
      combatVfx.dispose();
      forestArcSys.dispose();
      forestAtmDrift.dispose();
      precipSys.dispose();
      if (gtaoPass) gtaoPass.dispose();
      if (postFx) postFx.dispose();
      if (composer) composer.dispose();
      fpsGov?.dispose?.();
      pbrPack.dispose();
      outerHeroForest.dispose();
      forestHeroPack.dispose();
      forestUndergrowthPack.dispose();
      forestRocksPack.dispose();
      forestMeadow.dispose();
      forestScree.dispose();
      forestRapids.dispose();
      forestBanners.forEach((b) => b.dispose());
      scene.traverse((sub) => {
        if (sub.isInstancedMesh) sub.dispose();
        disposePhotorealCavalryInstance(sub);
        disposePhotorealCorpsInstance(sub);
        disposePhotorealFortressInstance(sub);
        disposePhotorealEagleInstance(sub);
      });
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableTextures.forEach((tx) => tx.dispose());
      renderer.dispose();
    };
  }, [setSelectedSplineIdx]);

  // Перестраиваем 3D-засеки, мюридов и эшелоны при изменении состояния боя или расстановки
  useEffect(() => {
    if (sceneApiRef.current?.rebuildDynamicSectors) {
      sceneApiRef.current.rebuildDynamicSectors();
    }
  }, [splineSegments, splineEchelons, selectedSplineIdx, deploymentStance, stealthPct]);

  if (!webglReady) {
    return (
      <div className="p-6 text-center text-xs text-stone-300 bg-[#0b120d]">
        {t('WebGL недоступен — переключитесь на 2D-схему сплайна.', 'WebGL unavailable — switch to 2D spline diagram.')}
      </div>
    );
  }

  const forestHud = resolveDioramaHudBadges({
    timeOfDay: forestTimeOfDay,
    weatherMode: forestWeather
  });
  const activeForestPreset = FOREST_PRESETS.find((p) => p.id === activePreset) || FOREST_PRESETS[0];

  return (
    <div
      className={`relative w-full overflow-hidden select-none transition-all duration-300 ${
        tallCinema ? 'h-[480px] sm:h-[640px]' : 'h-[330px] sm:h-[405px]'
      } max-h-[74dvh] lg:max-h-none`}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Всплывающие боевые 3D-сводки прямо над сектором засады (потери, завал, трофеи) */}
      <div className="absolute inset-0 z-[15] pointer-events-none overflow-hidden">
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
                : co.tone === 'crimson'
                ? 'bg-rose-950/92 border-rose-400 text-rose-100'
                : 'bg-[#09120e]/92 border-emerald-400/75 text-emerald-100'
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

      {/* Телеметрия высоты и лесной скрытности + индикатор Тактической Паузы (Space) */}
      <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#090f0c]/88 border border-emerald-500/45 rounded-lg px-2.5 py-1 text-[10.5px] backdrop-blur-sm shadow-lg">
          <span className="font-serif font-bold text-emerald-300">
            {stealthPct >= 60 ? '🌿 ' + t('СКРЫТЫ В БУКАХ', 'HIDDEN IN CANOPY') : '👁️ ' + t('ОБНАРУЖЕНЫ', 'SPOTTED')}
          </span>
          <span className="hud-num font-bold text-amber-200">{stealthPct}%</span>
          <span className="text-stone-500">•</span>
          <span className="text-sky-200 hud-num">
            ⛰️{' '}
            {t(
              splineSegments[selectedSplineIdx]?.elevation || '1480 м',
              splineSegments[selectedSplineIdx]?.elevationEn ||
                (splineSegments[selectedSplineIdx]?.elevation || '1480 м').replace(' м', ' m')
            )}
          </span>
        </div>

        {tacticalPaused ? (
          <div className="px-3 py-1 rounded-lg bg-amber-500/95 border border-amber-200 text-stone-950 font-serif font-extrabold text-[11px] uppercase tracking-wider shadow-xl animate-pulse">
            ⏸ {t('ТАКТИЧЕСКАЯ ПАУЗА — ОСМОТР И ПРИКАЗЫ (SPACE)', 'TACTICAL PAUSE — INSPECT & ORDER (SPACE)')}
          </div>
        ) : activeReplayBanner ? (
          <div className="px-3 py-1 rounded-lg bg-[#09150f]/95 border border-emerald-400/85 text-emerald-100 font-serif font-extrabold text-[10.5px] shadow-xl flex items-center gap-1.5">
            <span className="text-amber-300">🎬 {t('ПОВТОР:', 'REPLAY:')}</span>
            <span>
              {activeReplayBanner.icon} {t(activeReplayBanner.titleRu, activeReplayBanner.titleEn)}
            </span>
            <span className="text-[9.5px] text-emerald-300/85 hidden sm:inline">
              • {t(activeReplayBanner.spotRu, activeReplayBanner.spotEn)}
            </span>
          </div>
        ) : null}
      </div>

      {/* Интерактивные тактические маркеры 5 участков Ичкерийской лесной тропы поверх 3D-дороги */}
      {projectedBadges.map((b) => {
        if (!b.visible) return null;
        const seg = splineSegments[b.idx];
        if (!seg) return null;
        const ech = splineEchelons.find((e) => e.segmentIdx === b.idx);
        const isSel = b.idx === selectedSplineIdx;
        return (
          <button
            key={seg.id || b.idx}
            type="button"
            onClick={() => focusForestSectorSmoothly(b.idx)}
            style={{
              left: `${b.x}px`,
              top: `${b.y}px`,
              transform: 'translate(-50%, -50%)'
            }}
            className={`absolute z-10 px-2 py-1 rounded-lg border text-left backdrop-blur-sm cursor-pointer transition shadow-lg ${
              isSel
                ? 'bg-emerald-950/92 border-emerald-400 ring-1 ring-emerald-300/60 scale-105'
                : ech
                ? 'bg-rose-950/88 border-rose-400/75 hover:border-amber-300'
                : 'bg-[#0b110e]/85 border-amber-500/45 hover:border-emerald-400/70'
            }`}
          >
            <div className="flex items-center gap-1.5 text-[10px] font-serif font-bold text-stone-100 whitespace-nowrap">
              <span className={isSel ? 'text-emerald-300' : 'text-amber-300'}>
                #{b.idx + 1}
              </span>
              <span>{t('Завал:', 'Abatis:')} {seg.barricades}</span>
            </div>
            {ech && (
              <div className="text-[9.5px] hud-num font-bold text-rose-200 whitespace-nowrap">
                🥖 {ech.strength} {t('шт.', 'bay.')} • {t('Строй', 'Coh.')} {ech.cohesion}%
              </div>
            )}
          </button>
        );
      })}

      {/* Компактная нижняя панель HUD букового леса: ракурсы, время суток, погода в 1 клик + Пауза */}
      <div className="absolute bottom-2 left-2 right-2 z-20 flex items-end justify-between gap-2 pointer-events-none">
        <div ref={cameraMenuRef} className="pointer-events-auto relative flex flex-wrap items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setCameraMenuOpen((v) => !v)}
            className={`px-2.5 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg flex items-center gap-1.5 ${
              cameraMenuOpen
                ? 'bg-emerald-400 text-stone-950 border-emerald-200'
                : 'bg-[#090f0c]/90 hover:bg-[#101c16]/95 text-emerald-200 border-emerald-500/45'
            }`}
            title={t('Ракурсы камеры леса, освещение, погода и 3D-звук', 'Forest camera presets, lighting, weather & 3D audio')}
          >
            <span>{t(activeForestPreset.shortRu, activeForestPreset.shortEn)}</span>
            <span className="text-[9.5px] opacity-80">{cameraMenuOpen ? '▾' : '▴'}</span>
          </button>

          <button
            type="button"
            onClick={cycleNextForestPreset}
            className="px-2 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg bg-[#090f0c]/88 hover:bg-[#101c16]/95 text-emerald-100 border-emerald-500/40"
            title={t('Плавно перелететь к следующему кинематографическому ракурсу букового леса', 'Smoothly glide to the next cinematic forest viewpoint')}
          >
            🎬 <span className="hidden sm:inline">{t('Ракурс ↻', 'Angle ↻')}</span>
            <span className="sm:hidden">↻</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHistoricalSound('paper', soundEnabled);
              setForestTimeOfDay(forestHud.nextTimeOfDay);
            }}
            className={`px-2 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg ${
              forestTimeOfDay === 'night'
                ? 'bg-slate-900/92 hover:bg-slate-800 text-sky-200 border-sky-400/55'
                : forestTimeOfDay === 'sunset'
                ? 'bg-amber-950/90 hover:bg-amber-900 text-orange-200 border-orange-400/60'
                : 'bg-[#090f0c]/88 hover:bg-[#101c16]/95 text-amber-200 border-amber-500/40'
            }`}
            title={t('Переключить время суток в буковом лесу: День / Закат / Ночь', 'Cycle forest lighting: Day / Sunset / Night')}
          >
            {forestHud.tod.icon} <span className="hidden sm:inline">{t(forestHud.tod.ru, forestHud.tod.en)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHistoricalSound('paper', soundEnabled);
              setForestWeather(forestHud.nextWeatherMode);
            }}
            className={`px-2 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg ${
              forestWeather === 'snow'
                ? 'bg-slate-800/92 hover:bg-slate-700 text-sky-100 border-sky-300/65'
                : forestWeather === 'rain'
                ? 'bg-sky-950/92 hover:bg-sky-900 text-sky-200 border-sky-400/60'
                : 'bg-[#090f0c]/88 hover:bg-[#101c16]/95 text-sky-200 border-sky-500/40'
            }`}
            title={t('Переключить погоду в буковом лесу: Ясно / Ливень / Снег', 'Cycle forest weather: Clear / Rain / Snow')}
          >
            {forestHud.weather.icon} <span className="hidden sm:inline">{t(forestHud.weather.ru, forestHud.weather.en)}</span>
          </button>

          {onTogglePause && (
            <button
              type="button"
              onClick={onTogglePause}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-serif font-bold whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg ${
                tacticalPaused
                  ? 'bg-amber-400 text-stone-950 border-amber-200'
                  : 'bg-[#090f0c]/90 text-amber-200 border-amber-500/40 hover:bg-stone-800'
              }`}
              title={t('Тактическая пауза (пробел Space)', 'Tactical Pause (Spacebar)')}
            >
              {tacticalPaused ? t('▶ В бой', '▶ Resume') : t('⏸ Пауза', '⏸ Pause')}
            </button>
          )}

          {cameraMenuOpen && (
            <div className="absolute left-0 bottom-full mb-2 w-[min(90vw,360px)] bg-[#090f0c]/96 backdrop-blur-xl border border-emerald-500/55 rounded-xl p-2.5 shadow-2xl space-y-2 text-[10.5px] z-30">
              <div className="flex items-center justify-between border-b border-stone-800 pb-1">
                <span className="text-[10px] font-serif uppercase tracking-wider text-emerald-300 font-bold">
                  🌲 {t('Ракурсы и атмосфера букового леса', 'Beech Forest Camera & Atmosphere')}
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
                {FOREST_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => {
                      applyCameraPreset(pr.id);
                      setCameraMenuOpen(false);
                    }}
                    className={`px-2 py-1 rounded font-serif font-bold cursor-pointer transition text-left truncate ${
                      activePreset === pr.id
                        ? 'bg-emerald-500 text-stone-950 shadow'
                        : 'bg-stone-900/90 hover:bg-stone-800 text-emerald-200 border border-emerald-500/25'
                    }`}
                  >
                    {t(pr.ru, pr.en)}
                  </button>
                ))}
              </div>
              <div className="pt-1.5 border-t border-stone-800 flex flex-wrap items-center gap-1">
                {[
                  { id: 'day', icon: '☀️', ru: 'День', en: 'Day' },
                  { id: 'sunset', icon: '🌅', ru: 'Закат', en: 'Sunset' },
                  { id: 'night', icon: '🌙', ru: 'Ночь', en: 'Night' }
                ].map((tm) => (
                  <button
                    key={tm.id}
                    type="button"
                    onClick={() => setForestTimeOfDay(tm.id)}
                    className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                      forestTimeOfDay === tm.id
                        ? 'bg-amber-400 text-stone-950 border-amber-200'
                        : 'bg-stone-900/90 text-stone-300 border-stone-700 hover:bg-stone-800'
                    }`}
                  >
                    {tm.icon} {t(tm.ru, tm.en)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setForestWeather((prev) => (prev === 'clear' ? 'rain' : prev === 'rain' ? 'snow' : 'clear'))}
                  className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                    forestWeather === 'rain'
                      ? 'bg-sky-700 text-sky-100 border-sky-400'
                      : forestWeather === 'snow'
                      ? 'bg-slate-200 text-slate-950 border-white'
                      : 'bg-stone-900/90 text-sky-200 border-sky-500/30 hover:bg-stone-800'
                  }`}
                >
                  {forestWeather === 'rain' ? t('🌧️ Ливень', '🌧️ Rain') : forestWeather === 'snow' ? t('❄️ Снег', '❄️ Snow') : t('🌤️ Ясно', '🌤️ Clear')}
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
                      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                      : 'bg-stone-900/90 text-stone-400 border-stone-700'
                  }`}
                >
                  {soundEnabled && spatialAudioOn ? '🔊 3D' : '🔇 3D'}
                </button>
                <button
                  type="button"
                  onClick={() => setTallCinema((v) => !v)}
                  className={`px-2 py-0.5 rounded font-serif font-bold cursor-pointer transition border ${
                    tallCinema
                      ? 'bg-sky-400 text-stone-950 border-sky-200'
                      : 'bg-stone-900/90 text-sky-200 border-sky-500/30 hover:bg-stone-800'
                  }`}
                >
                  {tallCinema ? t('🗗 Компактно', '🗗 Compact') : t('🖥️ Крупный план', '🖥️ Cinema')}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Правый нижний HUD 3D-леса: 1-клик повтор последней засады и живой журнал боевых сводок */}
        {(() => {
          const forestFeed = (battleFeed || []).filter((item) => item.arena === 'forest');
          const latestForestFeed = forestFeed[0] || null;
          return (
            <div ref={feedMenuRef} className="pointer-events-auto relative flex items-center gap-1.5 shrink-0">
              {latestForestFeed && (
                <button
                  type="button"
                  onClick={() => replayBattleFeedEntry(latestForestFeed)}
                  className="px-2.5 py-1 rounded-lg font-serif font-bold text-[10.5px] whitespace-nowrap shrink-0 cursor-pointer transition border backdrop-blur-md shadow-lg bg-emerald-500/20 hover:bg-emerald-400 hover:text-stone-950 text-emerald-100 border-emerald-400/65 flex items-center gap-1"
                  title={t(
                    `Повторить последний удар и сфокусироваться: ${latestForestFeed.titleRu}`,
                    `Replay latest strike & focus camera: ${latestForestFeed.titleEn}`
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
                    ? 'bg-emerald-400 text-stone-950 border-emerald-200'
                    : 'bg-[#090f0c]/90 hover:bg-[#101c16]/95 text-emerald-200 border-emerald-500/45'
                }`}
                title={t('Живой журнал лесной засады с повтором и наведением камеры', 'Live forest ambush feed with instant 3D replay & focus')}
              >
                <span>📜</span>
                <span className="hidden sm:inline">{t('Сводка', 'Feed')}</span>
                <span className="hud-num px-1 py-0.2 rounded bg-black/35 text-[9.5px]">
                  {forestFeed.length}
                </span>
              </button>

              {feedOpen && (
                <div className="absolute right-0 bottom-full mb-2 w-[min(90vw,350px)] max-h-[255px] overflow-y-auto bg-[#090f0c]/96 backdrop-blur-xl border border-emerald-500/55 rounded-xl p-2.5 shadow-2xl space-y-1.5 text-[10.5px] z-30">
                  <div className="flex items-center justify-between border-b border-stone-800 pb-1">
                    <span className="text-[10px] font-serif uppercase tracking-wider text-emerald-300 font-bold">
                      📜 {t('Живой журнал боя (Буковый лес)', 'Live Combat Feed (Beech Forest)')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFeedOpen(false)}
                      className="text-stone-400 hover:text-white text-[10px] px-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  {forestFeed.length === 0 ? (
                    <div className="py-2 space-y-2 text-stone-300">
                      <p className="text-[10.5px] leading-snug">
                        {t(
                          'Повалите буки, дайте перекрёстный залп или ударьте по обозу — сводка запишется здесь для мгновенного повтора и фокуса сектора.',
                          'Fell beeches, open crossfire, or raid the convoy — each strike logs here for instant 3D sector focus and replay.'
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          focusForestSectorSmoothly(selectedSplineIdx);
                          setFeedOpen(false);
                        }}
                        className="px-2 py-1 rounded bg-stone-900 hover:bg-stone-800 border border-emerald-500/35 text-emerald-200 font-serif font-bold text-[10px] cursor-pointer"
                      >
                        🎯 {t(`Фокус на секторе #${selectedSplineIdx + 1}`, `Focus Sector #${selectedSplineIdx + 1}`)}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {forestFeed.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-lg bg-stone-900/90 border border-emerald-500/25 p-2 space-y-1"
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <div className="min-w-0">
                              <div className="font-serif font-extrabold text-emerald-100 leading-tight truncate">
                                {ev.icon} {t(ev.titleRu, ev.titleEn)}
                              </div>
                              <div className="text-[9.5px] text-stone-300 hud-num leading-snug">
                                {t(ev.detailRu, ev.detailEn)}
                              </div>
                            </div>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 whitespace-nowrap shrink-0">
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
                              className="px-2 py-0.5 rounded bg-emerald-500/25 hover:bg-emerald-400 hover:text-stone-950 border border-emerald-400/60 text-emerald-100 font-serif font-bold text-[9.5px] cursor-pointer transition"
                            >
                              ↻ {t('Повторить залп', 'Replay Strike')}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
