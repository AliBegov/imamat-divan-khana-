import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const WEB_ROOT = process.cwd();
const GODOT_ROOT = path.resolve(WEB_ROOT, '../07_Godot4_Imamat');

const loadMod = (rel) => import(pathToFileURL(path.join(WEB_ROOT, rel)).href);

const [
  campaignMod,
  theaterMod,
  heroArcsMod,
  relicsMod,
  episodesMod,
  sfxMod,
  ambMod,
  pbrMod,
  akhMod,
  salMod,
  gunMod,
  shadersMod
] = await Promise.all([
  loadMod('src/data/campaignData.js'),
  loadMod('src/data/theaterEntities.js'),
  loadMod('src/data/heroArcs.js'),
  loadMod('src/data/imamatRelics.js'),
  loadMod('src/data/historicalEpisodes.js'),
  loadMod('src/data/embeddedSfxAssets.js'),
  loadMod('src/data/embeddedAmbienceAndScoreAssets.js'),
  loadMod('src/data/caucasusPbrTextures.js'),
  loadMod('src/data/akhulgoRealGeoData.js'),
  loadMod('src/data/saltyRealGeoData.js'),
  loadMod('src/data/gunibRealGeoData.js'),
  loadMod('src/views/map/caucasusPhotorealShaders.js')
]);

const {
  CAMPAIGN_SCENARIOS,
  EPILOGUE_CHAPTERS,
  HISTORICAL_FIGURES_ARCHIVE,
  IMPERIAL_GENERALS,
  INITIAL_ARSENAL_ITEMS,
  INITIAL_NAIBATES,
  INITIAL_NIZAMS,
  NAIB_ORDER_TYPES,
  SEASON_CLIMATE_MODIFIERS,
  TARIKAT_PRACTICES
} = campaignMod;
const {
  INITIAL_CORDON_FORTRESSES,
  INITIAL_IMPERIAL_COLUMNS,
  INITIAL_LIVE_FIELD_UNITS,
  INITIAL_MAP_FORTIFICATIONS,
  INITIAL_RIVER_BRIDGES,
  INITIAL_SIGNAL_BEACONS,
  INITIAL_SUPPLY_CARAVANS
} = theaterMod;
const { HERO_STORY_ARCS } = heroArcsMod;
const { IMAMAT_RELICS_CATALOG } = relicsMod;
const { HISTORICAL_EPISODES } = episodesMod;
const { EMBEDDED_SFX_BANK } = sfxMod;
const { EMBEDDED_AMBIENCE_LOOPS, EMBEDDED_SCORE_LOOPS } = ambMod;
const { AKHULGO_REAL_GEODATA } = akhMod;
const { SALTY_REAL_GEODATA } = salMod;
const { GUNIB_REAL_GEODATA } = gunMod;
const {
  CAUCASUS_RIVER_DEFS,
  CAUCASUS_ROAD_DEFS,
  buildPhotorealRiverRibbonGeometry,
  samplePhotorealCaucasusWorld,
  snapBridgeToRiverChannel
} = shadersMod;

const DATA_DIR = path.join(GODOT_ROOT, 'data');
const AUDIO_SFX_DIR = path.join(GODOT_ROOT, 'assets/audio/sfx');
const AUDIO_AMB_DIR = path.join(GODOT_ROOT, 'assets/audio/ambience');
const AUDIO_MUS_DIR = path.join(GODOT_ROOT, 'assets/audio/music');
const PBR_DIR = path.join(GODOT_ROOT, 'assets/textures/pbr');

for (const d of [DATA_DIR, AUDIO_SFX_DIR, AUDIO_AMB_DIR, AUDIO_MUS_DIR, PBR_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

function roundNum(v, digits = 4) {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

function decodeDataUriToFile(uri, outPath) {
  const commaIdx = uri.indexOf(',');
  if (commaIdx < 0) return 0;
  const b64 = uri.slice(commaIdx + 1);
  const buf = Buffer.from(b64, 'base64');
  fs.writeFileSync(outPath, buf);
  return buf.length;
}

const enrichPoint = (obj) => {
  const mx = obj.x ?? obj.coords?.x ?? 350;
  const my = obj.y ?? obj.coords?.y ?? 230;
  const w = samplePhotorealCaucasusWorld(mx, my);
  return {
    ...obj,
    wx: roundNum(w.wx),
    wy: roundNum(w.wy),
    wz: roundNum(w.wz)
  };
};

// 1. Export campaign & historical data JSON
const naibatesEnriched = INITIAL_NAIBATES.map(enrichPoint);

fs.writeFileSync(
  path.join(DATA_DIR, 'campaign_data.json'),
  JSON.stringify(
    {
      scenarios: CAMPAIGN_SCENARIOS,
      naibates: naibatesEnriched,
      imperial_generals: IMPERIAL_GENERALS,
      nizams: INITIAL_NIZAMS,
      season_climate_modifiers: SEASON_CLIMATE_MODIFIERS,
      tarikat_practices: TARIKAT_PRACTICES,
      arsenal_items: INITIAL_ARSENAL_ITEMS,
      naib_order_types: NAIB_ORDER_TYPES,
      historical_figures: HISTORICAL_FIGURES_ARCHIVE,
      epilogue_chapters: EPILOGUE_CHAPTERS,
      hero_arcs: HERO_STORY_ARCS,
      relics: IMAMAT_RELICS_CATALOG,
      historical_episodes: HISTORICAL_EPISODES
    },
    null,
    2
  ),
  'utf8'
);

// 2. Export theater entities enriched with exact 3D world placement & snapped bridges
const bridgesEnriched = INITIAL_RIVER_BRIDGES.map((br) => {
  const sn = snapBridgeToRiverChannel(br.x, br.y, br.riverId, br.id);
  return {
    ...br,
    wx: roundNum(sn.wx),
    wy: roundNum(Math.max(0.08, sn.waterY - 0.04)),
    water_y: roundNum(sn.waterY),
    wz: roundNum(sn.wz),
    snapped_mx: roundNum(sn.mx, 2),
    snapped_my: roundNum(sn.my, 2),
    bridge_yaw: roundNum(sn.bridgeYaw, 5),
    arch_span_scale: roundNum(sn.archSpanScale, 4)
  };
});

fs.writeFileSync(
  path.join(DATA_DIR, 'theater_entities.json'),
  JSON.stringify(
    {
      naibates: naibatesEnriched,
      cordon_fortresses: INITIAL_CORDON_FORTRESSES.map(enrichPoint),
      river_bridges: bridgesEnriched,
      signal_beacons: INITIAL_SIGNAL_BEACONS.map(enrichPoint),
      field_units: INITIAL_LIVE_FIELD_UNITS.map(enrichPoint),
      imperial_columns: INITIAL_IMPERIAL_COLUMNS.map(enrichPoint),
      map_fortifications: INITIAL_MAP_FORTIFICATIONS.map(enrichPoint),
      supply_caravans: INITIAL_SUPPLY_CARAVANS,
      roads: CAUCASUS_ROAD_DEFS
    },
    null,
    2
  ),
  'utf8'
);

// 3. Export 361x241 Caucasus geomorphic terrain heightfield + RGBA masks (post-Iteration #50!)
const GRID_W = 361;
const GRID_H = 241;
const heightBuf = new Float32Array(GRID_W * GRID_H);
const maskBuf = new Uint8Array(GRID_W * GRID_H * 4);
let minY = Infinity;
let maxY = -Infinity;

for (let gz = 0; gz < GRID_H; gz++) {
  const my = (gz / (GRID_H - 1)) * 460.0;
  for (let gx = 0; gx < GRID_W; gx++) {
    const mx = (gx / (GRID_W - 1)) * 700.0;
    const s = samplePhotorealCaucasusWorld(mx, my);
    const idx = gz * GRID_W + gx;
    heightBuf[idx] = s.wy;
    if (s.wy < minY) minY = s.wy;
    if (s.wy > maxY) maxY = s.wy;

    const mIdx = idx * 4;
    maskBuf[mIdx] = Math.max(0, Math.min(255, Math.round((s.riverMask || 0) * 255)));
    maskBuf[mIdx + 1] = Math.max(0, Math.min(255, Math.round((s.roadMask || 0) * 255)));
    maskBuf[mIdx + 2] = Math.max(0, Math.min(255, Math.round((s.tpi ?? 0.5) * 255)));
    maskBuf[mIdx + 3] = Math.max(0, Math.min(255, Math.round((s.elev / 4200.0) * 255)));
  }
}

fs.writeFileSync(
  path.join(DATA_DIR, 'caucasus_terrain_grid.bin'),
  Buffer.from(heightBuf.buffer, heightBuf.byteOffset, heightBuf.byteLength)
);
fs.writeFileSync(
  path.join(DATA_DIR, 'caucasus_masks_grid.bin'),
  Buffer.from(maskBuf.buffer, maskBuf.byteOffset, maskBuf.byteLength)
);

const clearings = [
  ...naibatesEnriched.map((n) => ({ wx: n.wx, wz: n.wz, r: 2.2 })),
  ...INITIAL_CORDON_FORTRESSES.map((f) => {
    const w = samplePhotorealCaucasusWorld(f.x, f.y);
    return { wx: roundNum(w.wx), wz: roundNum(w.wz), r: 2.1 };
  }),
  ...bridgesEnriched.map((b) => ({ wx: b.wx, wz: b.wz, r: 2.3 }))
];

fs.writeFileSync(
  path.join(DATA_DIR, 'caucasus_terrain_meta.json'),
  JSON.stringify(
    {
      grid_w: GRID_W,
      grid_h: GRID_H,
      world_w: 70.0,
      world_d: 46.0,
      min_y: roundNum(minY, 4),
      max_y: roundNum(maxY, 4),
      clearings
    },
    null,
    2
  ),
  'utf8'
);

// 4. Export all 7 river ribbon geometries built directly from Iteration #50 shader engine
const riverPayload = CAUCASUS_RIVER_DEFS.map((rd) => {
  const samples = 180;
  const geo = buildPhotorealRiverRibbonGeometry(rd.pts, rd.hw, samples);
  const pos = Array.from(geo.attributes.position.array, (v) => roundNum(v, 4));
  const uv = Array.from(geo.attributes.uv.array, (v) => roundNum(v, 4));
  const rapids = Array.from(geo.attributes.aRapids.array, (v) => roundNum(v, 4));
  const progress = Array.from(geo.attributes.aProgress.array, (v) => roundNum(v, 4));
  const indices = Array.from(geo.index.array);
  return {
    id: rd.id,
    hw: rd.hw,
    positions: pos,
    uvs: uv,
    rapids,
    progress,
    indices
  };
});
fs.writeFileSync(path.join(DATA_DIR, 'caucasus_rivers.json'), JSON.stringify(riverPayload), 'utf8');

// 5. Export audio bank (24 SFX + 6 Ambience + 3 Music stems)
let audioCount = 0;
for (const [key, uri] of Object.entries(EMBEDDED_SFX_BANK)) {
  decodeDataUriToFile(uri, path.join(AUDIO_SFX_DIR, `${key}.mp3`));
  audioCount++;
}
for (const [key, uri] of Object.entries(EMBEDDED_AMBIENCE_LOOPS)) {
  decodeDataUriToFile(uri, path.join(AUDIO_AMB_DIR, `${key}.mp3`));
  audioCount++;
}
for (const [key, uri] of Object.entries(EMBEDDED_SCORE_LOOPS)) {
  decodeDataUriToFile(uri, path.join(AUDIO_MUS_DIR, `${key}.mp3`));
  audioCount++;
}

// 6. Export CC0 PBR textures
const pbrFiles = {};
for (const [exportKey, val] of Object.entries(pbrMod)) {
  if (typeof val === 'string' && exportKey.startsWith('PBR_') && exportKey.endsWith('_URI')) {
    const cleanName = exportKey.replace(/^PBR_/, '').replace(/_URI$/, '').toLowerCase();
    const outName = `${cleanName}.jpg`;
    const bytes = decodeDataUriToFile(val, path.join(PBR_DIR, outName));
    pbrFiles[cleanName] = { file: outName, bytes };
  }
}

// 7. Export tactical 1:1 DEM heightfields, masks & arena metadata (for Stage 3 battles)
const TACTICAL_DIR = path.join(DATA_DIR, 'tactical');
fs.mkdirSync(TACTICAL_DIR, { recursive: true });

function exportRealTacticalDem(arenaId, geo, opts = {}) {
  const g = geo.gridSize || 129;
  const worldSpan = geo.worldSpan || 34.0;
  const baseY = typeof geo.baseY === 'number' ? geo.baseY : 0.0;
  const hScale = geo.heightScale || 12.0;

  const hBytes = Buffer.from(geo.heightU16Base64, 'base64');
  const hView = new DataView(hBytes.buffer, hBytes.byteOffset, hBytes.byteLength);
  const hOut = new Float32Array(g * g);
  let minYVal = Infinity;
  let maxYVal = -Infinity;
  for (let i = 0; i < g * g; i++) {
    const norm = hView.getUint16(i * 2, true) / 65535.0;
    const wy = baseY + norm * hScale;
    hOut[i] = wy;
    if (wy < minYVal) minYVal = wy;
    if (wy > maxYVal) maxYVal = wy;
  }

  const maskSrc = Buffer.from(
    geo.riverDistU8Base64 || geo.mesaMaskU8Base64 || '',
    'base64'
  );
  const satG = geo.satTintGrid || 65;
  const satSrc = Buffer.from(geo.satTintRgbBase64 || '', 'base64');
  const mOut = new Uint8Array(g * g * 4);

  for (let gz = 0; gz < g; gz++) {
    const v = gz / (g - 1);
    const sz = Math.min(satG - 1, Math.round(v * (satG - 1)));
    for (let gx = 0; gx < g; gx++) {
      const u = gx / (g - 1);
      const sx = Math.min(satG - 1, Math.round(u * (satG - 1)));
      const idx = gz * g + gx;
      const sIdx = (sz * satG + sx) * 3;
      const mIdx = idx * 4;
      mOut[mIdx] = maskSrc.length > idx ? maskSrc[idx] : 128;
      mOut[mIdx + 1] = satSrc.length > sIdx + 2 ? satSrc[sIdx] : 112;
      mOut[mIdx + 2] = satSrc.length > sIdx + 2 ? satSrc[sIdx + 1] : 122;
      mOut[mIdx + 3] = satSrc.length > sIdx + 2 ? satSrc[sIdx + 2] : 96;
    }
  }

  fs.writeFileSync(
    path.join(TACTICAL_DIR, `${arenaId}_height.bin`),
    Buffer.from(hOut.buffer, hOut.byteOffset, hOut.byteLength)
  );
  fs.writeFileSync(
    path.join(TACTICAL_DIR, `${arenaId}_mask.bin`),
    Buffer.from(mOut.buffer, mOut.byteOffset, mOut.byteLength)
  );

  return {
    id: arenaId,
    grid_size: g,
    world_span: worldSpan,
    min_y: roundNum(minYVal, 3),
    max_y: roundNum(maxYVal, 3),
    water_y: typeof geo.waterNorm === 'number' ? roundNum(baseY + geo.waterNorm * hScale, 3) : null,
    cloud_sea_y: typeof geo.cloudSeaY === 'number' ? roundNum(geo.cloudSeaY, 3) : null,
    landmarks: geo.landmarks || {},
    ...opts
  };
}

function exportIchkeriaAmbushDem() {
  const g = 129;
  const worldSpan = 38.0;
  const hOut = new Float32Array(g * g);
  const mOut = new Uint8Array(g * g * 4);
  let minYVal = Infinity;
  let maxYVal = -Infinity;

  for (let gz = 0; gz < g; gz++) {
    const wz = -worldSpan * 0.5 + (gz / (g - 1)) * worldSpan;
    for (let gx = 0; gx < g; gx++) {
      const wx = -worldSpan * 0.5 + (gx / (g - 1)) * worldSpan;
      // S-curved forest road canyon along Z axis & recessed forest stream
      const roadCenterX = Math.sin(wz * 0.14) * 3.8 + Math.cos(wz * 0.07) * 1.4;
      const distRoad = Math.abs(wx - roadCenterX);
      const roadMask = Math.max(0, Math.min(1, 1.0 - Math.max(0, distRoad - 1.45) / 1.8));
      const streamCenterX = roadCenterX - 6.8 + Math.sin(wz * 0.19) * 1.1;
      const distStream = Math.abs(wx - streamCenterX);
      const streamMask = Math.max(0, Math.min(1, 1.0 - Math.max(0, distStream - 0.9) / 1.3));

      // Steep flanking beech ridges rising away from the convoy floor
      const valleyFloor = 0.88 + Math.sin(wz * 0.12) * 0.12;
      const ridgeRise =
        Math.pow(Math.min(1.0, Math.max(0, distRoad - 2.6) / 12.5), 1.32) * 6.2;
      const microUndulation =
        Math.sin(wx * 0.42 + wz * 0.31) * 0.24 + Math.cos(wx * 0.85 - wz * 0.55) * 0.12;
      const y = Math.max(0.18, valleyFloor + ridgeRise + microUndulation - roadMask * 0.12 - streamMask * 0.85);

      const idx = gz * g + gx;
      hOut[idx] = y;
      if (y < minYVal) minYVal = y;
      if (y > maxYVal) maxYVal = y;

      const mIdx = idx * 4;
      mOut[mIdx] = Math.round(roadMask * 255);
      mOut[mIdx + 1] = Math.round(streamMask * 255);
      mOut[mIdx + 2] = Math.round(Math.min(1.0, ridgeRise / 6.0) * 255);
      mOut[mIdx + 3] = Math.round(Math.min(1.0, y / 7.5) * 255);
    }
  }

  fs.writeFileSync(
    path.join(TACTICAL_DIR, 'ichkeria_height.bin'),
    Buffer.from(hOut.buffer, hOut.byteOffset, hOut.byteLength)
  );
  fs.writeFileSync(
    path.join(TACTICAL_DIR, 'ichkeria_mask.bin'),
    Buffer.from(mOut.buffer, mOut.byteOffset, mOut.byteLength)
  );

  return {
    id: 'ichkeria',
    grid_size: g,
    world_span: worldSpan,
    min_y: roundNum(minYVal, 3),
    max_y: roundNum(maxYVal, 3),
    water_y: 0.26,
    cloud_sea_y: null,
    arena_mode: 1,
    has_river: true,
    has_cloud_sea: false,
    canyon_echo: true,
    ambience_key: 'amb_stream',
    titleRu: 'Лес Ичкерии (1845): Сухарный поход в Дарго',
    subtitleRu: 'Буковая чаща, завалы и обозная колонна кн. Воронцова',
    defenderPos: [-10.5, 4.2, -3.5],
    defenderFlankPos: [10.2, 4.0, 2.5],
    attackerPos: [0.4, 0.72, -1.5],
    camera: { yaw: 0.52, pitch: 0.44, radius: 22.5, target: [0.0, 1.8, -0.5] },
    landmarks: {
      convoy_trap: { wx: 0.4, wz: -1.5 },
      west_ridge: { wx: -10.5, wz: -3.5 },
      east_ridge: { wx: 10.2, wz: 2.5 }
    }
  };
}

const tacticalMeta = {
  akhulgo: exportRealTacticalDem('akhulgo', AKHULGO_REAL_GEODATA, {
    arena_mode: 0,
    has_river: true,
    has_cloud_sea: false,
    canyon_echo: true,
    ambience_key: 'amb_river',
    titleRu: 'Штурм Ахульго (1839): Скала над Койсу',
    subtitleRu: 'Старое и Новое Ахульго, Сурхаева башня и осадные батареи ген. Граббе',
    defenderPos: [2.3, 6.2, 1.2],
    defenderFlankPos: [-1.5, 5.8, -1.6],
    attackerPos: [-4.2, 4.5, 5.2],
    camera: { yaw: -0.78, pitch: 0.56, radius: 19.5, target: [1.5, 4.2, 0.4] }
  }),
  salty: exportRealTacticalDem('salty', SALTY_REAL_GEODATA, {
    arena_mode: 0,
    has_river: true,
    has_cloud_sea: false,
    canyon_echo: true,
    ambience_key: 'amb_river',
    titleRu: 'Осада Салты (1847): Минная и артиллерийская дуэль',
    subtitleRu: 'Медный таз Салтинского каньона, блиндажи мюридов и батареи Воронцова',
    defenderPos: [-1.1, 5.4, -0.6],
    defenderFlankPos: [1.3, 5.2, -0.4],
    attackerPos: [8.2, 5.0, -1.7],
    camera: { yaw: 0.85, pitch: 0.44, radius: 20.5, target: [2.2, 3.8, -0.5] }
  }),
  ichkeria: exportIchkeriaAmbushDem(),
  gunib: exportRealTacticalDem('gunib', GUNIB_REAL_GEODATA, {
    arena_mode: 2,
    has_river: false,
    has_cloud_sea: true,
    canyon_echo: false,
    ambience_key: 'amb_wind',
    titleRu: 'Верхний Гуниб (1859): Последний оплот над облаками',
    subtitleRu: 'Плато-крепость 2350 м, Гунибские ворота, Кегерский обрыв и кольцо Барятинского',
    defenderPos: [2.6, 5.2, -0.2],
    defenderFlankPos: [-0.2, 7.8, -10.3],
    attackerPos: [13.9, 3.3, 6.5],
    camera: { yaw: 0.72, pitch: 0.40, radius: 26.0, target: [3.5, 4.6, 0.2] }
  })
};

fs.writeFileSync(
  path.join(TACTICAL_DIR, 'tactical_arenas_meta.json'),
  JSON.stringify(tacticalMeta, null, 2),
  'utf8'
);

// Summary meta file kept for Stage 1 reference
fs.writeFileSync(
  path.join(DATA_DIR, 'tactical_dems_meta.json'),
  JSON.stringify(
    {
      akhulgo_1839: {
        name: AKHULGO_REAL_GEODATA?.name || 'Mount Akhulgo (1839)',
        grid_size: AKHULGO_REAL_GEODATA?.gridSize || 129,
        world_size_m: AKHULGO_REAL_GEODATA?.worldSizeMeters || 1840
      },
      salty_1847: {
        name: SALTY_REAL_GEODATA?.name || 'Salty Gorge (1847)',
        grid_size: SALTY_REAL_GEODATA?.gridSize || 129,
        world_size_m: SALTY_REAL_GEODATA?.worldSizeMeters || 2460
      },
      gunib_1859: {
        name: GUNIB_REAL_GEODATA?.name || 'Upper Gunib Plateau (1859)',
        grid_size: GUNIB_REAL_GEODATA?.gridSize || 129,
        world_size_m: GUNIB_REAL_GEODATA?.worldSizeMeters || 8090
      }
    },
    null,
    2
  ),
  'utf8'
);

console.log(
  JSON.stringify({
    exported: true,
    grid: `${GRID_W}x${GRID_H}`,
    elevRangeY: [roundNum(minY, 3), roundNum(maxY, 3)],
    rivers: riverPayload.length,
    bridges: bridgesEnriched.length,
    naibates: naibatesEnriched.length,
    forts: INITIAL_CORDON_FORTRESSES.length,
    audioFiles: audioCount,
    pbrTextures: Object.keys(pbrFiles).length
  })
);
