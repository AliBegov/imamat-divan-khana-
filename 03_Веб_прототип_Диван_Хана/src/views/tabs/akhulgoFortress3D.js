// Историко-геодезическая 3D-реконструкция осады горы Ахульго (июнь–август 1839 г.)
// Построена строго по реальным координатам 42°46′40″ с. ш., 46°44′34″ в. д. (SRTM DEM + спутник ESRI):
//  • Старое Ахульго (западный утёс) и Новое Ахульго (восточная цитадель Шамиля с мечетью и саклями)
//  • Подвесной бревенчатый мост через 225-метровую пропасть реки Ашильтинки
//  • Остроконечная скала Щулалъул гохӀ с башней Сурхаева на южном перешейке
//  • Скальные пещеры-блиндажи, крытый спуск за водой к Андийскому Койсу
//  • Южная и восточная осадные батареи генерала П. Х. Граббе
import * as THREE from 'three';
import { AKHULGO_REAL_GEODATA } from '../../data/akhulgoRealGeoData.js';
import { attachStudioFortressToGroup } from '../shared/caucasusStudioFortresses3D.js';

export const AKHULGO_CAMERA_PRESETS = Object.freeze({
  // Юго-западный панорамный ракурс: чётко разводит Старое Ахульго (слева), мост над Ашильтинкой (центр),
  // Новое Ахульго с мечетью (справа-вглубь), остроконечный пик башни Сурхаева (передний план справа) и всю подкову Койсу!
  panorama: { yaw: -0.72, pitch: 0.44, zoom: 0.92, panX: 1.05, panZ: 0.25, cutawayRatio: 0.98 },
  aul: { yaw: -0.58, pitch: 0.36, zoom: 1.62, panX: 0.95, panZ: -1.1, cutawayRatio: 0.98 },
  bridge: { yaw: 0.78, pitch: 0.24, zoom: 1.72, panX: 2.31, panZ: 2.55, cutawayRatio: 0.98 },
  redoubt: { yaw: 0.56, pitch: 0.42, zoom: 1.38, panX: -2.4, panZ: 4.2, cutawayRatio: 0.98 },
  // Истинный спутниковый вид сверху 1:1 (Север строго наверху — вся подкова Андийского Койсу в кадре!)
  eagle: { yaw: 0.0, pitch: 1.32, zoom: 0.72, panX: 0.15, panZ: 0.15, cutawayRatio: 0.98 },
  cutaway: { yaw: 0.0, pitch: 0.22, zoom: 1.18, panX: 1.2, panZ: -0.4, cutawayRatio: 0.54 }
});

export function getAkhulgoPresetList(t) {
  return [
    ['panorama', t('🏔️ Панорама Ахульго', '🏔️ Akhulgo Panorama'), t('🏔️ Ахульго', '🏔️ Akhulgo')],
    ['aul', t('🏰 Старое и Новое Ахульго', '🏰 Old & New Akhulgo'), t('🏰 Оба утёса', '🏰 Twin Crags')],
    ['bridge', t('🗼 Башня Сурхаева', '🗼 Surkhaev Tower'), t('🗼 Сурхаев', '🗼 Surkhaev')],
    ['redoubt', t('💣 Батареи Граббе', '💣 Grabbe Batteries'), t('💣 Граббе', '💣 Grabbe')],
    ['eagle', t('🛰️ Спутник 1:1 (сверху)', '🛰️ Satellite Top-Down'), t('🛰️ Спутник', '🛰️ Satellite')],
    ['cutaway', t('⛏️ Срез сапы', '⛏️ Sap Cutaway'), t('⛏️ Срез', '⛏️ Cutaway')]
  ];
}

export const AKHULGO_TOPO_LABELS = Object.freeze([
  {
    id: 'old_akhulgo',
    wx: AKHULGO_REAL_GEODATA.landmarks.old_akhulgo.wx,
    wz: AKHULGO_REAL_GEODATA.landmarks.old_akhulgo.wz,
    yOff: 1.65,
    ru: 'Старое Ахульго',
    en: 'Old Akhulgo',
    tone: 'imamat'
  },
  {
    id: 'new_akhulgo',
    wx: AKHULGO_REAL_GEODATA.landmarks.new_akhulgo.wx,
    wz: AKHULGO_REAL_GEODATA.landmarks.new_akhulgo.wz,
    yOff: 2.45,
    ru: 'Новое Ахульго (Шамиль)',
    en: 'New Akhulgo (Shamil)',
    tone: 'imamat'
  },
  {
    id: 'surkhaev_peak',
    wx: AKHULGO_REAL_GEODATA.landmarks.surkhaev_peak.wx,
    wz: AKHULGO_REAL_GEODATA.landmarks.surkhaev_peak.wz,
    yOff: 2.85,
    ru: 'Башня Сурхаева (Щулалъул гохӀ)',
    en: 'Surkhaev Tower Spire',
    tone: 'gold'
  },
  {
    id: 'bridge_chasm',
    wx: AKHULGO_REAL_GEODATA.landmarks.bridge_chasm.wx,
    wz: AKHULGO_REAL_GEODATA.landmarks.bridge_chasm.wz,
    yOff: 4.5,
    useRimY: true,
    ru: 'Мост через Ашильтинку',
    en: 'Ashiltinka Chasm Bridge',
    tone: 'stone'
  },
  {
    id: 'koysu_bend',
    wx: -6.2,
    wz: -0.45,
    yOff: 0.45,
    useWaterY: true,
    ru: 'р. Андийское Койсу',
    en: 'Andiyskoye Koysu River',
    tone: 'water'
  },
  {
    id: 'grabbe_south',
    wx: AKHULGO_REAL_GEODATA.landmarks.grabbe_south.wx,
    wz: AKHULGO_REAL_GEODATA.landmarks.grabbe_south.wz,
    yOff: 1.45,
    ru: 'Батарея ген. Граббе',
    en: "Gen. Grabbe's Battery",
    tone: 'imperial'
  }
]);

/**
 * Формирует естественные редкие скопления валунов-перекатов на излучинах и устье Ашильтинки
 * вдоль реальной спутниковой подковы Андийского Койсу (без «шагающей цепочки» точек).
 */
export function buildAkhulgoKoysuRapidPoints(waterY) {
  const poly = AKHULGO_REAL_GEODATA.koysuPolylineWorld;
  const bendIndices = [3, 5, 7, 9, 11, 13, 15, 17, 19, 21];
  const pts = [];
  bendIndices.forEach((idx, k) => {
    if (idx >= poly.length - 1) return;
    const [ax, az] = poly[idx];
    const [bx, bz] = poly[idx + 1];
    const segLen = Math.hypot(bx - ax, bz - az);
    const flowYaw = Math.atan2(bx - ax, bz - az);
    const perpX = -(bz - az) / Math.max(0.01, segLen);
    const perpZ = (bx - ax) / Math.max(0.01, segLen);
    const px = (ax + bx) * 0.5;
    const pz = (az + bz) * 0.5;
    const side = (k % 2 === 0 ? 1 : -1) * 0.22;
    pts.push({
      x: px + perpX * side,
      y: waterY + 0.01,
      z: pz + perpZ * side,
      scale: 0.68 + (k % 3) * 0.15,
      flowYaw,
      rapids: 0.62 + (k % 2) * 0.18
    });
  });
  return pts;
}

/**
 * Возвращает полный историко-геодезический расклад сооружений, войск, батарей и огневых точек
 * для горы Ахульго (1839) с опорой на реальный рельеф `sampleHeightAt`.
 */
export function buildAkhulgoBattlefieldLayout(sampleHeightAt) {
  const lm = AKHULGO_REAL_GEODATA.landmarks;
  const oldX = lm.old_akhulgo.wx; // -1.53
  const oldZ = lm.old_akhulgo.wz; // -1.63
  const newX = lm.new_akhulgo.wx; // +3.23
  const newZ = lm.new_akhulgo.wz; // -1.02
  const surX = lm.surkhaev_peak.wx; // +2.31
  const surZ = lm.surkhaev_peak.wz; // +2.79
  const grabSX = lm.grabbe_south.wx; // -4.25
  const grabSZ = lm.grabbe_south.wz; // +5.17
  const grabEX = lm.grabbe_east.wx; // +9.69
  const grabEZ = lm.grabbe_east.wz; // +3.81

  // 1. Сакли Старого Ахульго (8 террасных каменных домов на западном утёсе)
  // и Нового Ахульго (10 каменных саклей цитадели Шамиля на восточном утёсе)
  const saklyaLayout = [
    // Старое Ахульго (Нух гьечӀеб гохӀ — западный утёс)
    [oldX - 0.62, oldZ - 0.42, 0.74, 0.56, 0.66, 0.25],
    [oldX + 0.08, oldZ - 0.58, 0.80, 0.60, 0.68, -0.12],
    [oldX - 0.75, oldZ + 0.28, 0.76, 0.58, 0.66, 0.18],
    [oldX - 0.05, oldZ + 0.14, 0.84, 0.64, 0.72, 0.06],
    [oldX + 0.55, oldZ - 0.08, 0.74, 0.55, 0.64, -0.22],
    [oldX - 0.42, oldZ + 0.88, 0.72, 0.54, 0.62, 0.30],
    [oldX + 0.28, oldZ + 0.68, 0.70, 0.52, 0.60, -0.14],
    [oldX - 1.12, oldZ - 0.12, 0.66, 0.50, 0.58, 0.42],
    // Новое Ахульго (АхӀул гохӀ — восточная цитадель Шамиля)
    [newX - 0.65, newZ - 0.55, 0.86, 0.66, 0.74, 0.12],
    [newX + 0.10, newZ - 0.68, 0.82, 0.62, 0.72, -0.16],
    [newX + 0.78, newZ - 0.32, 0.78, 0.58, 0.68, 0.24],
    [newX - 0.78, newZ + 0.18, 0.84, 0.62, 0.72, -0.08],
    [newX + 0.65, newZ + 0.34, 0.82, 0.60, 0.70, 0.15],
    [newX - 0.22, newZ + 0.74, 0.86, 0.64, 0.74, -0.12],
    [newX + 0.48, newZ + 0.96, 0.76, 0.58, 0.66, 0.20],
    [newX - 0.84, newZ + 0.86, 0.74, 0.56, 0.64, -0.24],
    [newX + 1.05, newZ + 0.05, 0.70, 0.52, 0.62, 0.32],
    [newX - 0.18, newZ - 1.15, 0.72, 0.54, 0.62, 0.05]
  ];

  // 2. Каменные брустверы по краям обоих утёсов и вокруг скалы башни Сурхаева
  const breastworkPts = [
    [oldX - 1.15, oldZ + 0.62],
    [oldX - 0.55, oldZ + 1.25],
    [oldX + 0.38, oldZ + 1.05],
    [newX - 1.05, newZ + 1.25],
    [newX - 0.15, newZ + 1.38],
    [newX + 0.82, newZ + 1.22],
    [surX - 0.68, surZ + 0.48],
    [surX + 0.02, surZ + 0.74],
    [surX + 0.68, surZ + 0.44]
  ];

  // 3. Крытый каменный спуск за водой от Нового Ахульго вниз к Андийскому Койсу
  const waterGallerySteps = [];
  for (let s = 0; s < 7; s++) {
    const u = s / 6;
    const gx = newX + 1.05 + u * 1.48;
    const gz = newZ - 0.35 - u * 0.62 + Math.sin(u * Math.PI * 2.0) * 0.22;
    waterGallerySteps.push([gx, gz, -0.45 + Math.cos(u * Math.PI * 2.0) * 0.25]);
  }

  // 4. Осадные батареи генерала Граббе (южная главная на подступах к перешейку + восточная фланговая за Койсу)
  const gunConfigs = [
    {
      slot: 'mortar',
      x: grabSX + 0.55,
      z: grabSZ - 0.25,
      scale: 0.72,
      aimX: newX,
      aimZ: newZ
    },
    {
      slot: 'unicorn',
      x: grabSX - 0.75,
      z: grabSZ + 0.35,
      scale: 0.72,
      aimX: surX,
      aimZ: surZ
    },
    {
      slot: 'flank',
      x: grabEX - 0.25,
      z: grabEZ - 0.35,
      scale: 0.68,
      aimX: newX,
      aimZ: newZ
    }
  ];

  // Зигзаг сапёрных апрошей от южной батареи Граббе к перешейку башни Сурхаева
  const sapZigZag = [
    [grabSX + 1.25, grabSZ - 0.55],
    [grabSX + 1.95, grabSZ - 0.95],
    [grabSX + 2.55, grabSZ - 0.52],
    [grabSX + 3.25, grabSZ - 1.02],
    [grabSX + 3.85, grabSZ - 0.68],
    [grabSX + 4.45, grabSZ - 1.18]
  ];

  // Лагерные шатры Граббе за южной и восточной батареями
  const tentCoords = [
    [grabSX - 2.3, grabSZ + 1.75],
    [grabSX - 1.1, grabSZ + 2.45],
    [grabSX + 0.4, grabSZ + 2.65],
    [grabEX + 1.55, grabEZ + 1.45],
    [grabEX + 2.25, grabEZ + 0.25]
  ];

  // Коробки пехоты Кавказского корпуса на южных высотах и правом фланге
  const platoonCenters = [
    [grabSX - 1.45, grabSZ + 1.15, Math.atan2(surX - grabSX, surZ - grabSZ)],
    [grabSX + 1.25, grabSZ + 1.35, Math.atan2(surX - grabSX, surZ - grabSZ)],
    [grabEX + 0.85, grabEZ + 0.85, Math.atan2(newX - grabEX, newZ - grabEZ)]
  ];

  // Исторические знамёна (Старое Ахульго, Новое Ахульго, Башня Сурхаева, батареи Граббе)
  const banners = [
    { x: newX - 0.12, z: newZ - 0.12, hOff: 1.45, faction: 'imamat', w: 0.92, h: 0.54, poleH: 1.78, flyDir: -1 },
    { x: oldX - 0.08, z: oldZ - 0.12, hOff: 1.05, faction: 'imamat', w: 0.82, h: 0.48, poleH: 1.56, flyDir: -1 },
    { x: surX + 0.05, z: surZ + 0.02, hOff: 2.38, faction: 'murid_commander', w: 0.84, h: 0.48, poleH: 1.52, flyDir: -1 },
    { x: grabSX - 0.25, z: grabSZ + 0.55, hOff: 0.36, faction: 'imperial', w: 0.88, h: 0.52, poleH: 1.88, flyDir: 1 },
    { x: grabEX + 0.35, z: grabEZ + 0.25, hOff: 0.36, faction: 'imperial', w: 0.82, h: 0.48, poleH: 1.76, flyDir: 1 }
  ];

  // Габионы вокруг южной и восточной батарей Граббе
  const gabionPositions = [];
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    gabionPositions.push([grabSX + 0.25 + i * 0.42, grabSZ - 0.72 + i * 0.16]);
  }
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    gabionPositions.push([grabEX - 0.78 + i * 0.14, grabEZ - 0.42 + i * 0.42]);
  }

  return {
    oldPos: { x: oldX, y: sampleHeightAt(oldX, oldZ), z: oldZ },
    newPos: { x: newX, y: sampleHeightAt(newX, newZ), z: newZ },
    surkhaevPos: { x: surX, y: sampleHeightAt(surX, surZ), z: surZ },
    grabbeSouthPos: { x: grabSX, y: sampleHeightAt(grabSX, grabSZ), z: grabSZ },
    grabbeEastPos: { x: grabEX, y: sampleHeightAt(grabEX, grabEZ), z: grabEZ },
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
 * Создаёт уникальные знаковые постройки 1839 года специально для горы Ахульго:
 *  1. Деревянный подвесной/балочный мост между Старым и Новым Ахульго над пропастью Ашильтинки
 *  2. Мечеть с восьмигранным минаретом на вершине Нового Ахульго (цитадель Шамиля)
 *  3. Каменный цоколь башни Сурхаева на остроконечном пике Щулалъул гохӀ
 *  4. Скальные пещеры-блиндажи в отвесных стенах Старого и Нового Ахульго
 */
export function buildAkhulgoUniqueLandmarks({
  sampleHeightAt,
  clippingPlanes = [],
  pbrPack = null,
  trackGeo,
  trackMat
}) {
  const group = new THREE.Group();
  const lm = AKHULGO_REAL_GEODATA.landmarks;
  const oldX = lm.old_akhulgo.wx;
  const oldZ = lm.old_akhulgo.wz;
  const newX = lm.new_akhulgo.wx;
  const newZ = lm.new_akhulgo.wz;
  const surX = lm.surkhaev_peak.wx;
  const surZ = lm.surkhaev_peak.wz;

  const limestoneWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cbc0ad',
      map: pbrPack?.masonryDiff || null,
      normalMap: pbrPack?.masonryNor || null,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughnessMap: pbrPack?.masonryArm || null,
      roughness: 0.9,
      metalness: 0.02,
      clippingPlanes
    })
  );
  const darkTimberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5b3417',
      roughness: 0.86,
      metalness: 0.04,
      clippingPlanes
    })
  );
  const ropeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#8f7553',
      roughness: 0.92,
      clippingPlanes
    })
  );
  const domeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#6e7b78',
      roughness: 0.56,
      metalness: 0.26,
      clippingPlanes
    })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f5b841',
      roughness: 0.25,
      metalness: 0.88,
      clippingPlanes
    })
  );
  const caveDarkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#0e0b08',
      clippingPlanes
    })
  );

  // -------------------------------------------------------------------------
  // 1. ЗНАМЕНИТЫЙ ПОДВЕСНОЙ / БАЛОЧНЫЙ МОСТ ЧЕРЕЗ УЩЕЛЬЕ АШИЛЬТИНКИ
  //    (соединяет край Старого Ахульго с краем Нового Ахульго над 225-метровой бездной!)
  // -------------------------------------------------------------------------
  const ax = -0.35;
  const az = -1.22;
  const bx = 2.02;
  const bz = -0.96;
  const oldRimY = sampleHeightAt(oldX + 0.55, oldZ + 0.28);
  const newRimY = sampleHeightAt(newX - 0.72, newZ + 0.08);
  const deckBaseY = Math.min(oldRimY, newRimY) - 0.18;

  const spanVec = new THREE.Vector3(bx - ax, 0, bz - az);
  const spanLen = spanVec.length();
  const bridgeYaw = Math.atan2(spanVec.x, spanVec.z);

  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set((ax + bx) * 0.5, deckBaseY, (az + bz) * 0.5);
  bridgeGroup.rotation.y = bridgeYaw - Math.PI / 2;

  // Каменные устои-быки на обоих обрывах (глубоко врезаны в скалу — 0 висения в воздухе!)
  const abutGeo = trackGeo(new THREE.BoxGeometry(0.62, 2.2, 0.82));
  [-spanLen * 0.5 - 0.12, spanLen * 0.5 + 0.12].forEach((endX) => {
    const abut = new THREE.Mesh(abutGeo, limestoneWallMat);
    abut.position.set(endX, -0.95, 0);
    abut.castShadow = true;
    abut.receiveShadow = true;
    bridgeGroup.add(abut);

    // Опорные столбы-пилоны для канатных поручней на каждом берегу
    [-0.3, 0.3].forEach((sideZ) => {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.72, 0.11)), darkTimberMat);
      post.position.set(endX * 0.92, 0.34, sideZ);
      post.castShadow = true;
      bridgeGroup.add(post);
    });
  });

  // Две продольные несущие балки с лёгким естественным провесом над пропастью + 18 поперечных настильных досок
  const plankCount = 18;
  const plankGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.06, 0.58));
  for (let p = 0; p < plankCount; p++) {
    const u = (p + 0.5) / plankCount;
    const px = -spanLen * 0.5 + u * spanLen;
    const sag = -Math.sin(u * Math.PI) * 0.18;
    const plank = new THREE.Mesh(plankGeo, darkTimberMat);
    plank.position.set(px, sag, 0);
    plank.rotation.z = -Math.cos(u * Math.PI) * 0.12;
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
  }

  // Несущие канаты-перила и продольные подкосы
  [-0.27, 0.27].forEach((sideZ) => {
    const railPts = [];
    const deckPts = [];
    for (let s = 0; s <= 12; s++) {
      const u = s / 12;
      const px = -spanLen * 0.5 + u * spanLen;
      const sag = -Math.sin(u * Math.PI) * 0.18;
      deckPts.push(new THREE.Vector3(px, sag - 0.04, sideZ * 0.88));
      railPts.push(new THREE.Vector3(px, 0.52 + sag * 1.45, sideZ));
    }
    const deckCurve = new THREE.CatmullRomCurve3(deckPts);
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const deckBeam = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(deckCurve, 16, 0.042, 6, false)), darkTimberMat);
    const railRope = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(railCurve, 16, 0.026, 6, false)), ropeMat);
    deckBeam.castShadow = true;
    bridgeGroup.add(deckBeam, railRope);
  });

  // Диагональные деревянные подкосы от каменных устоев вверх к мосту (характерный дагестанский консольный мост!)
  [-1, 1].forEach((dirSign) => {
    [-0.22, 0.22].forEach((sideZ) => {
      const brace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.045, 1.15, 6)), darkTimberMat);
      brace.position.set(dirSign * (spanLen * 0.5 - 0.34), -0.44, sideZ);
      brace.rotation.z = dirSign * 0.72;
      brace.castShadow = true;
      bridgeGroup.add(brace);
    });
  });
  group.add(bridgeGroup);

  // -------------------------------------------------------------------------
  // 2. МЕЧЕТЬ ИМАМА ШАМИЛЯ НА ВЕРШИНЕ НОВОГО АХУЛЬГО (палевый дагестанский известняк)
  // -------------------------------------------------------------------------
  const mosqueX = newX + 0.06;
  const mosqueZ = newZ - 0.04;
  const mosqueY = sampleHeightAt(mosqueX, mosqueZ);
  const mMinY = Math.min(
    mosqueY,
    sampleHeightAt(mosqueX - 0.66, mosqueZ - 0.58),
    sampleHeightAt(mosqueX + 0.66, mosqueZ - 0.58),
    sampleHeightAt(mosqueX - 0.66, mosqueZ + 0.58),
    sampleHeightAt(mosqueX + 0.66, mosqueZ + 0.58)
  );
  const plinthBottomRel = mMinY - 0.65 - (mosqueY - 0.08);
  const plinthH = Math.max(0.65, 0.12 - plinthBottomRel);

  const mosqueGrp = new THREE.Group();
  mosqueGrp.position.set(mosqueX, mosqueY - 0.08, mosqueZ);
  mosqueGrp.rotation.y = 0.22;

  const mosquePlinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.38, plinthH, 1.22)),
    limestoneWallMat
  );
  mosquePlinth.position.y = plinthBottomRel + plinthH * 0.5;
  mosquePlinth.castShadow = true;
  mosquePlinth.receiveShadow = true;
  mosqueGrp.add(mosquePlinth);

  const mosqueFallbackGrp = new THREE.Group();
  mosqueGrp.add(mosqueFallbackGrp);

  const hallMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.18, 0.88, 1.02)), limestoneWallMat);
  hallMesh.position.y = 0.44;
  hallMesh.castShadow = true;
  hallMesh.receiveShadow = true;
  mosqueFallbackGrp.add(hallMesh);

  const domeMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.46, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    domeMat
  );
  domeMesh.position.y = 0.84;
  domeMesh.castShadow = true;
  mosqueFallbackGrp.add(domeMesh);

  // Восьмигранный аварский минарет с золочёным полумесяцем-навершием
  const minShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.21, 1.85, 8)), limestoneWallMat);
  minShaft.position.set(-0.56, 0.92, -0.42);
  minShaft.castShadow = true;
  mosqueFallbackGrp.add(minShaft);

  const minCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.19, 0.36, 8)), domeMat);
  minCap.position.set(-0.56, 2.02, -0.42);
  mosqueFallbackGrp.add(minCap);

  const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), goldMat);
  finial.position.set(-0.56, 2.24, -0.42);
  mosqueFallbackGrp.add(finial);

  const mosqueStudioHost = new THREE.Group();
  mosqueGrp.add(mosqueStudioHost);
  const studioMosqueState = attachStudioFortressToGroup(mosqueStudioHost, 'mosque', {
    scale: 0.27,
    yOffset: -0.04,
    clippingPlanes,
    onReady: () => {
      mosqueFallbackGrp.visible = false;
    }
  });
  mosqueGrp.userData.photorealFortressRig = { studioFortressState: studioMosqueState };

  group.add(mosqueGrp);

  // -------------------------------------------------------------------------
  // 3. КАМЕННЫЙ ФУНДАМЕНТ-ЦОКОЛЬ И КРУГОВОЙ БАСТИОН БАШНИ СУРХАЕВА НА ПИКЕ ЩУЛАЛЪУЛ ГОХӀ
  // -------------------------------------------------------------------------
  const surY = sampleHeightAt(surX, surZ);
  const surPlinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 1.05, 1.35, 8)), limestoneWallMat);
  surPlinth.position.set(surX, surY - 0.56, surZ);
  surPlinth.castShadow = true;
  surPlinth.receiveShadow = true;
  group.add(surPlinth);

  const surParapet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.92, 0.98, 0.38, 10, 1, true)), limestoneWallMat);
  surParapet.position.set(surX, surY + 0.14, surZ);
  surParapet.castShadow = true;
  group.add(surParapet);

  // -------------------------------------------------------------------------
  // 4. СКАЛЬНЫЕ ПЕЩЕРЫ-БЛИНДАЖИ В ОТВЕСНЫХ СТЕНАХ СТАРОГО И НОВОГО АХУЛЬГО
  //    (исторические пещерные укрытия от 80-дневной бомбардировки Граббе!)
  // -------------------------------------------------------------------------
  const caveSpecs = [
    { x: oldX + 0.88, z: oldZ + 0.15, yDrop: 1.05, rotY: Math.PI * 0.48 },
    { x: oldX - 0.92, z: oldZ + 0.72, yDrop: 0.95, rotY: -Math.PI * 0.32 },
    { x: newX - 1.05, z: newZ + 0.25, yDrop: 1.15, rotY: -Math.PI * 0.46 },
    { x: newX + 1.12, z: newZ + 0.45, yDrop: 1.08, rotY: Math.PI * 0.42 },
    { x: newX - 0.15, z: newZ + 1.48, yDrop: 0.92, rotY: 0.08 }
  ];
  const caveHoleGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.46, 0.44));
  const caveLintelGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.13, 0.52));
  const caveJambGeo = trackGeo(new THREE.BoxGeometry(0.10, 0.48, 0.50));
  caveSpecs.forEach((cv) => {
    const cy = Math.max(2.4, sampleHeightAt(cv.x, cv.z) - cv.yDrop * 0.35);
    const cvGrp = new THREE.Group();
    cvGrp.position.set(cv.x, cy, cv.z);
    cvGrp.rotation.y = cv.rotY;
    const hole = new THREE.Mesh(caveHoleGeo, caveDarkMat);
    const lintel = new THREE.Mesh(caveLintelGeo, darkTimberMat);
    lintel.position.set(0, 0.25, 0.02);
    lintel.castShadow = true;
    const jambL = new THREE.Mesh(caveJambGeo, darkTimberMat);
    jambL.position.set(-0.29, 0, 0.02);
    const jambR = new THREE.Mesh(caveJambGeo, darkTimberMat);
    jambR.position.set(0.29, 0, 0.02);
    cvGrp.add(hole, lintel, jambL, jambR);
    group.add(cvGrp);
  });

  return {
    group,
    mosqueGrp,
    studioMosqueState,
    bridgeCenter: new THREE.Vector3((ax + bx) * 0.5, deckBaseY + 0.15, (az + bz) * 0.5),
    mosquePos: new THREE.Vector3(mosqueX, mosqueY, mosqueZ),
    surkhaevTopY: surY
  };
}
