// Историко-геодезическая 3D-реконструкция осады аула Салты (июль–сентябрь 1847 г.)
// Построена строго по реальным координатам 42°23′43″ с. ш., 47°04′15″ в. д. (SRTM DEM + спутник ESRI):
//  • Трёхъярусный аул Салты на западном амфитеатре Андалала + Соборная мечеть Салты (изумрудный купол и минарет)
//  • Восточный бастион и подземный блиндаж Хаджи-Юсуфа Сафарова над каньоном реки Салтинки
//  • Каменный мост через Салтинку и крытый каменный спуск за водой
//  • Брешь-батареи, зигзагообразные сапы и лагерь кн. М. С. Воронцова на восточном плато
//  • Северный известняково-сланцевый обрыв Салтинской теснины
import * as THREE from 'three';
import { SALTY_REAL_GEODATA } from '../../data/saltyRealGeoData.js';
import { attachStudioFortressToGroup } from '../shared/caucasusStudioFortresses3D.js';

export const SALTY_CAMERA_PRESETS = Object.freeze({
  // Юго-западная панорама: аул Салты и изумрудная мечеть слева, каньон и мост через Салтинку в центре,
  // батареи и сапы кн. Воронцова справа, и могучая северная известняково-сланцевая стена теснины на заднем плане!
  panorama: { yaw: -0.34, pitch: 0.44, zoom: 0.94, panX: 2.2, panZ: 0.2, cutawayRatio: 0.98 },
  aul: { yaw: -0.42, pitch: 0.36, zoom: 1.62, panX: -0.4, panZ: -0.5, cutawayRatio: 0.98 },
  redoubt: { yaw: 0.54, pitch: 0.44, zoom: 1.52, panX: 7.4, panZ: -0.6, cutawayRatio: 0.98 },
  bridge: { yaw: -0.18, pitch: 0.38, zoom: 2.15, panX: 2.6, panZ: 0.1, cutawayRatio: 0.98 },
  // Истинный спутниковый вид сверху 1:1 (Север строго наверху — 1:1 совпадение с ESRI ортофото!)
  eagle: { yaw: 0.0, pitch: 1.32, zoom: 0.66, panX: 0.2, panZ: -0.2, cutawayRatio: 0.98 },
  cutaway: { yaw: 0.0, pitch: 0.2, zoom: 1.18, panX: 1.2, panZ: 0.0, cutawayRatio: 0.54 }
});

export function getSaltyPresetList(t) {
  return [
    ['panorama', t('⚔️ Панорама Салты (1847)', '⚔️ Salty Panorama (1847)'), t('🏔️ Салты', '🏔️ Salty')],
    ['aul', t('🏰 Аул Салты и Мечеть', '🏰 Salty Aul & Mosque'), t('🏰 Аул', '🏰 Aul')],
    ['redoubt', t('💣 Батареи Воронцова', '💣 Vorontsov Batteries'), t('💣 Батареи', '💣 Batteries')],
    ['bridge', t('🌉 Мост через Салтинку', '🌉 Saltinka Bridge'), t('🌉 Мост', '🌉 Bridge')],
    ['eagle', t('🛰️ Спутник 1:1 (сверху)', '🛰️ Satellite Top-Down'), t('🛰️ Спутник', '🛰️ Satellite')],
    ['cutaway', t('⛏️ Срез сапы и блиндажа', '⛏️ Sap & Blindage Cutaway'), t('⛏️ Срез', '⛏️ Cutaway')]
  ];
}

export const SALTY_TOPO_LABELS = Object.freeze([
  {
    id: 'salty_aul',
    wx: SALTY_REAL_GEODATA.landmarks.salty_aul.wx,
    wz: SALTY_REAL_GEODATA.landmarks.salty_aul.wz,
    yOff: 2.45,
    ru: 'Аул Салты (бастион Андалала)',
    en: 'Salty Aul (Andalal Bastion)',
    tone: 'imamat'
  },
  {
    id: 'blindage_bastion',
    wx: SALTY_REAL_GEODATA.landmarks.blindage_bastion.wx,
    wz: SALTY_REAL_GEODATA.landmarks.blindage_bastion.wz,
    yOff: 1.85,
    ru: 'Блиндаж Хаджи-Юсуфа',
    en: 'Hadji-Yusuf Blindage',
    tone: 'gold'
  },
  {
    id: 'salty_bridge',
    wx: SALTY_REAL_GEODATA.landmarks.salty_bridge.wx,
    wz: SALTY_REAL_GEODATA.landmarks.salty_bridge.wz,
    yOff: 1.65,
    useWaterY: true,
    ru: 'Мост и р. Салтинка',
    en: 'Saltinka River & Bridge',
    tone: 'water'
  },
  {
    id: 'vorontsov_battery',
    wx: SALTY_REAL_GEODATA.landmarks.vorontsov_battery.wx,
    wz: SALTY_REAL_GEODATA.landmarks.vorontsov_battery.wz,
    yOff: 1.65,
    ru: 'Брешь-батарея кн. Воронцова',
    en: 'Prince Vorontsov Battery',
    tone: 'imperial'
  },
  {
    id: 'north_escarpment',
    wx: SALTY_REAL_GEODATA.landmarks.north_escarpment.wx,
    wz: SALTY_REAL_GEODATA.landmarks.north_escarpment.wz,
    yOff: 1.85,
    ru: 'Салтинская теснина (обрыв)',
    en: 'Salty Gorge Escarpment',
    tone: 'stone'
  }
]);

/**
 * Естественные редкие перекаты вдоль реального спутникового русла реки Салтинки.
 */
export function buildSaltyRiverRapidPoints(waterY) {
  const poly = SALTY_REAL_GEODATA.saltinkaPolylineWorld;
  const bendIndices = [1, 2, 4, 5, 7, 8, 10, 11];
  const pts = [];
  bendIndices.forEach((idx, k) => {
    if (idx >= poly.length - 1) return;
    const [ax, az] = poly[idx];
    const [bx, bz] = poly[idx + 1];
    const segLen = Math.hypot(bx - ax, bz - az);
    const flowYaw = Math.atan2(bx - ax, bz - az);
    const perpX = -(bz - az) / Math.max(0.01, segLen);
    const perpZ = (bx - ax) / Math.max(0.01, segLen);
    pts.push({
      x: (ax + bx) * 0.5 + perpX * (k % 2 === 0 ? 0.20 : -0.20),
      y: waterY + 0.01,
      z: (az + bz) * 0.5 + perpZ * (k % 2 === 0 ? 0.20 : -0.20),
      scale: 0.68 + (k % 3) * 0.14,
      flowYaw,
      rapids: 0.64 + (k % 2) * 0.18
    });
  });
  return pts;
}

/**
 * Полный историко-геодезический расклад аула Салты (1847), бастиона Хаджи-Юсуфа и осадных батарей Воронцова.
 */
export function buildSaltyBattlefieldLayout(sampleHeightAt) {
  const lm = SALTY_REAL_GEODATA.landmarks;
  const aulX = lm.salty_aul.wx; // -1.09
  const aulZ = lm.salty_aul.wz; // -0.61
  const bastX = lm.blindage_bastion.wx; // +1.29
  const bastZ = lm.blindage_bastion.wz; // -0.41
  const brX = lm.salty_bridge.wx; // +2.79
  const brZ = lm.salty_bridge.wz; // +0.07
  const vorNX = lm.vorontsov_battery.wx; // +8.23
  const vorNZ = lm.vorontsov_battery.wz; // -1.77
  const vorSX = lm.vorontsov_south.wx; // +9.01
  const vorSZ = lm.vorontsov_south.wz; // +3.91

  // 16 террасных саклей аула Салты по реальному амфитеатру западного берега Салтинки
  const saklyaLayout = [
    [aulX - 1.85, aulZ - 1.25, 1.05, 0.72, 0.92, 0.18],
    [aulX - 1.95, aulZ + 0.15, 1.12, 0.76, 0.96, -0.10],
    [aulX - 1.55, aulZ + 1.45, 1.02, 0.70, 0.88, 0.22],
    [aulX - 0.65, aulZ - 1.65, 1.18, 0.80, 1.02, 0.08],
    [aulX - 0.72, aulZ - 0.35, 1.22, 0.84, 1.04, -0.12],
    [aulX - 0.55, aulZ + 1.05, 1.14, 0.78, 0.96, 0.14],
    [aulX + 0.45, aulZ - 1.55, 1.08, 0.74, 0.92, -0.06],
    [aulX + 0.38, aulZ + 0.65, 1.12, 0.76, 0.94, 0.16],
    [aulX + 1.18, aulZ - 1.35, 1.02, 0.70, 0.88, 0.25],
    [aulX + 1.32, aulZ + 0.68, 0.98, 0.68, 0.84, -0.18],
    [aulX - 2.65, aulZ - 0.65, 0.98, 0.68, 0.86, 0.12],
    [aulX - 2.55, aulZ + 0.85, 0.96, 0.66, 0.84, -0.14],
    [aulX - 1.25, aulZ - 2.35, 0.95, 0.65, 0.82, 0.28],
    [aulX + 0.15, aulZ - 2.45, 0.96, 0.66, 0.84, -0.08],
    [aulX - 0.25, aulZ + 2.05, 0.94, 0.64, 0.82, 0.15],
    [aulX + 1.65, aulZ - 0.95, 0.92, 0.62, 0.80, 0.22]
  ];

  // Зубчатая стена-бруствер по восточному краю Салты перед каньоном Салтинки
  const breastworkPts = [
    [bastX + 0.55, bastZ - 1.65],
    [bastX + 0.68, bastZ - 0.72],
    [bastX + 0.62, bastZ + 0.22],
    [bastX + 0.28, bastZ + 1.12],
    [bastX - 0.38, bastZ + 1.92]
  ];

  // Крытый каменный спуск за водой от бастиона Хаджи-Юсуфа к реке Салтинке
  const waterGallerySteps = [];
  for (let s = 0; s < 6; s++) {
    const u = s / 5;
    waterGallerySteps.push([
      bastX + 0.48 + u * 1.15,
      bastZ - 0.35 + u * 0.42,
      -0.34
    ]);
  }

  // 3 осадные батареи кн. М. С. Воронцова (северная мортирная, центральная брешь-батарея, южная фланговая)
  const gunConfigs = [
    { slot: 'mortar', x: vorNX - 0.25, z: vorNZ - 0.55, scale: 0.72, aimX: bastX, aimZ: bastZ },
    { slot: 'unicorn', x: vorNX + 0.15, z: vorNZ + 1.15, scale: 0.72, aimX: aulX + 0.2, aimZ: aulZ },
    { slot: 'flank', x: vorSX - 0.45, z: vorSZ - 0.35, scale: 0.68, aimX: bastX, aimZ: bastZ + 0.4 }
  ];

  // Зигзаг русских сапёрных апрошей с восточного плато к мосту через Салтинку
  const sapZigZag = [
    [vorNX - 1.05, vorNZ + 0.15],
    [vorNX - 1.85, vorNZ + 0.65],
    [vorNX - 2.65, vorNZ + 0.22],
    [vorNX - 3.35, vorNZ + 0.85],
    [vorNX - 4.05, vorNZ + 0.45],
    [vorNX - 4.65, vorNZ + 1.05]
  ];

  const tentCoords = [
    [vorNX + 2.85, vorNZ - 1.15],
    [vorNX + 3.45, vorNZ + 0.45],
    [vorSX + 1.85, vorSZ + 0.85],
    [vorSX + 2.45, vorSZ - 0.95]
  ];

  const platoonCenters = [
    [vorNX + 1.45, vorNZ - 0.95, Math.atan2(bastX - vorNX, bastZ - vorNZ)],
    [vorNX + 1.75, vorNZ + 1.25, Math.atan2(bastX - vorNX, bastZ - vorNZ)],
    [vorSX + 0.95, vorSZ + 0.65, Math.atan2(bastX - vorSX, bastZ - vorSZ)]
  ];

  const banners = [
    { x: aulX - 0.35, z: aulZ - 0.15, hOff: 1.25, faction: 'imamat', w: 0.92, h: 0.54, poleH: 1.75, flyDir: -1 },
    { x: bastX + 0.15, z: bastZ - 0.1, hOff: 1.12, faction: 'murid_commander', w: 0.86, h: 0.5, poleH: 1.65, flyDir: -1 },
    { x: aulX - 1.65, z: aulZ + 0.2, hOff: 0.96, faction: 'imamat', w: 0.82, h: 0.48, poleH: 1.56, flyDir: -1 },
    { x: vorNX + 0.35, z: vorNZ - 1.15, hOff: 0.36, faction: 'imperial', w: 0.92, h: 0.54, poleH: 1.94, flyDir: 1 },
    { x: vorSX + 0.25, z: vorSZ + 0.45, hOff: 0.36, faction: 'imperial', w: 0.84, h: 0.48, poleH: 1.82, flyDir: 1 }
  ];

  const gabionPositions = [];
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    gabionPositions.push([vorNX - 0.85, vorNZ + 0.25 + i * 0.44]);
  }
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    gabionPositions.push([vorSX - 0.95, vorSZ - 0.25 + i * 0.42]);
  }

  return {
    oldPos: { x: aulX, y: sampleHeightAt(aulX, aulZ), z: aulZ },
    newPos: { x: bastX, y: sampleHeightAt(bastX, bastZ), z: bastZ },
    bridgePos: { x: brX, y: sampleHeightAt(brX, brZ), z: brZ },
    vorontsovPos: { x: vorNX, y: sampleHeightAt(vorNX, vorNZ), z: vorNZ },
    vorontsovSouthPos: { x: vorSX, y: sampleHeightAt(vorSX, vorSZ), z: vorSZ },
    saklyaLayout,
    breastworkPts,
    waterGallerySteps,
    gunConfigs,
    sapZigZag,
    tentCoords,
    platoonCenters,
    banners,
    gabionPositions
  };
}

/**
 * Создаёт знаковые постройки аула Салты (1847):
 *  1. Соборная мечеть Салты (светло-кремовый известняк + узнаваемый изумрудный купол и стройный минарет, по реальному фото!)
 *  2. Укреплённые каменные подпорные террасы Андалала вдоль восточного бастиона
 */
export function buildSaltyUniqueLandmarks({
  sampleHeightAt,
  clippingPlanes = [],
  pbrPack = null,
  trackGeo,
  trackMat
}) {
  const group = new THREE.Group();
  const lm = SALTY_REAL_GEODATA.landmarks;
  const mx = lm.salty_aul.wx + 0.12;
  const mz = lm.salty_aul.wz - 0.22;
  const my = sampleHeightAt(mx, mz);

  const creamLimestoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d8ceb8',
      map: pbrPack?.masonryDiff || null,
      normalMap: pbrPack?.masonryNor || null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: pbrPack?.masonryArm || null,
      roughness: 0.88,
      metalness: 0.02,
      clippingPlanes
    })
  );
  const emeraldDomeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e7454',
      roughness: 0.44,
      metalness: 0.32,
      clippingPlanes
    })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f5b841',
      roughness: 0.24,
      metalness: 0.88,
      clippingPlanes
    })
  );

  // Соборная мечеть Салты (по реальному фото «Салта Мечеть» — светлый камень, изумрудный купол, высокий минарет + каменный цоколь на склоне)
  const mMinY = Math.min(
    my,
    sampleHeightAt(mx - 0.76, mz - 0.66),
    sampleHeightAt(mx + 0.76, mz - 0.66),
    sampleHeightAt(mx - 0.76, mz + 0.66),
    sampleHeightAt(mx + 0.76, mz + 0.66)
  );
  const plinthBottomRel = mMinY - 0.65 - (my - 0.1);
  const plinthH = Math.max(0.65, 0.14 - plinthBottomRel);

  const mosqueGrp = new THREE.Group();
  mosqueGrp.position.set(mx, my - 0.1, mz);
  mosqueGrp.rotation.y = 0.24;

  const mosquePlinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.66, plinthH, 1.44)),
    creamLimestoneMat
  );
  mosquePlinth.position.y = plinthBottomRel + plinthH * 0.5;
  mosquePlinth.castShadow = true;
  mosquePlinth.receiveShadow = true;
  mosqueGrp.add(mosquePlinth);

  const mosqueFallbackGrp = new THREE.Group();
  mosqueGrp.add(mosqueFallbackGrp);

  const terraceWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.94, 0.24, 1.72)),
    creamLimestoneMat
  );
  terraceWall.position.y = -0.02;
  terraceWall.castShadow = true;
  terraceWall.receiveShadow = true;
  mosqueFallbackGrp.add(terraceWall);

  const hall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 1.02, 1.24)), creamLimestoneMat);
  hall.position.y = 0.51;
  hall.castShadow = true;
  hall.receiveShadow = true;
  mosqueFallbackGrp.add(hall);

  const dome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.56, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    emeraldDomeMat
  );
  dome.position.y = 0.98;
  dome.castShadow = true;
  mosqueFallbackGrp.add(dome);

  const minaretShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 2.35, 8)), creamLimestoneMat);
  minaretShaft.position.set(0.68, 1.18, -0.44);
  minaretShaft.castShadow = true;
  mosqueFallbackGrp.add(minaretShaft);

  const minaretCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.20, 12, 10)),
    emeraldDomeMat
  );
  minaretCap.position.set(0.68, 2.44, -0.44);
  mosqueFallbackGrp.add(minaretCap);

  const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), goldMat);
  finial.position.set(0.68, 2.70, -0.44);
  mosqueFallbackGrp.add(finial);

  const mosqueStudioHost = new THREE.Group();
  mosqueGrp.add(mosqueStudioHost);
  const studioMosqueState = attachStudioFortressToGroup(mosqueStudioHost, 'mosque', {
    scale: 0.32,
    yOffset: -0.04,
    clippingPlanes,
    onReady: () => {
      mosqueFallbackGrp.visible = false;
    }
  });
  mosqueGrp.userData.photorealFortressRig = { studioFortressState: studioMosqueState };

  group.add(mosqueGrp);
  return {
    group,
    mosqueGrp,
    studioMosqueState,
    mosquePos: new THREE.Vector3(mx, my, mz)
  };
}
