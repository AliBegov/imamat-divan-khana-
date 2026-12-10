import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  HERO_TREE_SPECIES,
  createHeroCedarGeometrySet,
  createHeroWalnutGeometrySet
} from '../src/views/shared/caucasusHeroTrees3D.js';
import {
  STUDIO_CONVOY_URLS,
  attachStudioConvoyToGroup,
  updateStudioConvoyState,
  disposeStudioConvoyState
} from '../src/views/shared/caucasusStudioConvoy3D.js';
import {
  STUDIO_FORTRESS_URLS,
  attachStudioFortressToGroup,
  updateStudioFortressState,
  disposeStudioFortressState
} from '../src/views/shared/caucasusStudioFortresses3D.js';
import { createCombatVFXSystem } from '../src/views/shared/caucasusCombatVFX3D.js';
import * as THREE from 'three';
import {
  AKHULGO_REAL_GEODATA,
  decodeAkhulgoRealDem,
  sampleAkhulgoRiverDist
} from '../src/data/akhulgoRealGeoData.js';
import {
  buildHighResBattleHeightfield
} from '../src/views/tabs/tacticalBattle3DShaders.js';
import { resolveViewportOverlayCollisions } from '../src/game/vfxMath3D.js';
import {
  CAUCASUS_RIVER_DEFS,
  buildPhotorealRiverRibbonGeometry,
  createPhotorealDistantRidgeMaterial,
  createPhotorealRiverMaterial,
  samplePhotorealCaucasusWorld,
  snapBridgeToRiverChannel
} from '../src/views/map/caucasusPhotorealShaders.js';
import {
  AKHULGO_CAMERA_PRESETS,
  AKHULGO_TOPO_LABELS,
  buildAkhulgoBattlefieldLayout,
  buildAkhulgoKoysuRapidPoints
} from '../src/views/tabs/akhulgoFortress3D.js';
import {
  TARGET_RESOLUTION_MATRIX,
  auditBilingualDataCatalog,
  detectCyrillicLeaksInEnglishText,
  evaluateResolutionMatrixGate5,
  localizeLogEntry
} from '../src/game/localizationQaEngine.js';
import {
  STEAM_APP_ID,
  STEAM_CLOUD_MAX_SLOT_BYTES,
  STEAM_STORE_CAPSULE_SPECS,
  buildSteamRichPresence,
  detectSteamRuntimeEnvironment,
  loadSteamCloudManifest,
  resolveCloudSaveConflict,
  syncAchievementsToSteam,
  syncSaveToSteamCloud,
  triggerSteamOverlay,
  validateSteamCapsuleManifest
} from '../src/game/steamworksBridge.js';
import {
  NEXT_FEST_DEMO_CONFIG,
  detectNextFestDemoMode,
  evaluateGate6LaunchReadiness,
  evaluateNextFestDemoProgress,
  tagDemoSaveForFullVersionCarryOver
} from '../src/game/nextFestDemoEngine.js';

import {
  CAMPAIGN_SCENARIOS,
  IMPERIAL_GENERALS,
  INITIAL_HISTORICAL_CRISES,
  INITIAL_NAIBATES,
  INITIAL_NIZAMS,
  SEASON_CLIMATE_MODIFIERS
} from '../src/data/campaignData.js';
import {
  GUNIB_SECTORS,
  GUNIB_WAVE_META,
  computeGunibRimIntegrity,
  createInitialGunibState,
  evaluateGunibVictoryStatus,
  executeGunibPlateauAction
} from '../src/game/gunibPlateauEngine.js';
import {
  HISTORICAL_CHALLENGES,
  computeChallengeCompletionStats,
  evaluateChallengeResult,
  getChallengeById,
  loadChallengeMedals,
  saveChallengeMedal
} from '../src/game/historicalChallenges.js';
import {
  GRAPHICS_QUALITY_ORDER,
  GRAPHICS_QUALITY_PROFILES,
  classifyGpuRendererTier,
  detectRecommendedGraphicsTier,
  getLive3DFpsSnapshot,
  loadGraphicsQualityProfile,
  reportLive3DFps,
  resetGraphicsQualityStateForTests,
  resolveEffectiveGraphicsSettings,
  setGraphicsQualityProfile,
  subscribeGraphicsQuality,
  subscribeLive3DFps
} from '../src/game/graphicsQualityEngine.js';
import {
  buildCommanderSealHtml,
  buildDiplomaticDispatchMd,
  buildSteamAnnouncementMd,
  buildTrailerEdl,
  buildTrailerSrt
} from '../src/game/exportArtifactsBuilders.js';
import {
  MOD_FILE_EXTENSION,
  MOD_PACKAGE_SCHEMA_VERSION,
  POST_CRIMEAN_ACT5_CRISES,
  POST_CRIMEAN_BRANCH_IDS,
  buildCommunityModPreset,
  buildModCrisesQueue,
  createDefaultPostCrimeanConfig,
  createSamplePostCrimeanDilemma,
  evaluateModFourBranchBalance,
  serializeCommunityModPackage,
  validateAndNormalizeModPackage
} from '../src/game/modBuilderEngine.js';
import { getInitialEpisodeIdForScenario } from '../src/data/historicalEpisodes.js';
import {
  INITIAL_IMPERIAL_COLUMNS,
  INITIAL_LIVE_FIELD_UNITS,
  INITIAL_RIVER_BRIDGES
} from '../src/data/theaterEntities.js';
import { SEASONS, SEASONS_EN, STEAM_TRAILER_STORYBOARD_SHOTS } from '../src/data/appContent.js';
import {
  appendBattleFeedHistory,
  buildTacticalDebriefSummary,
  buildTerrainRibbonGeometryData,
  computeParabolicArcPoint,
  computeSpatialWeatherAudioProfile,
  createBattleFeedEntry,
  resolveBattleCalloutSpec,
  resolveDioramaHudBadges,
  resolveHudWeatherPillMeta,
  resolveReplayCameraFocus,
  resolveSeasonalAtmosphereConfig,
  sampleTerrainRoutePoints,
  selectPrimary3DHotspot,
  stepDioramaCameraGlide,
  stepFloatingCallouts,
  stepOrbitCameraGlide
} from '../src/game/vfxMath3D.js';
import {
  CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859,
  CRIMEAN_WINDOW_DIRECTIVES,
  POST_CRIMEAN_LEGACIES,
  buildAlQarakhiAarJson,
  buildAlQarakhiAarMarkdown,
  computeBaseTurnEconomy,
  computeCampaignAudit,
  computeCrimeanBranchVerdictBridge,
  computeLeaderStress,
  computeNextNaibatesState,
  computeNizamModifiers,
  computeOrderExecutionBreakdown,
  computeOttomanLogisticsBreakdown,
  computePostCrimeanAftermath,
  createFreshTurnActionQuota,
  cycleSeasonPhase,
  evaluateCampaignClimax,
  getSeasonMixValue,
  refreshFieldUnitsForNewTurn,
  resolveEnvoysForTurn,
  resolveSeasonPhaseForTurn,
  runCampaignBalanceAudit
} from '../src/game/turnEngine.js';
import {
  rankVulnerableNaibates,
  resolveImperialAiDirective,
  selectEpochGeneralIdx,
  selectTurnHotspotFocus,
  stepImperialColumnsForTurn
} from '../src/game/aiGenerals.js';
import {
  SAVE_FILE_FORMAT,
  SAVE_SCHEMA_VERSION,
  buildCampaignSavePayload,
  buildImamatSaveFilename,
  getLatestSaveSummary,
  hasAnySavedCampaign,
  listSaveSlotsMeta,
  readSaveSlot,
  serializeImamatSaveFile,
  validateAndMigrateSavePayload,
  writeSaveSlot
} from '../src/game/saveSystem.js';
import {
  TACTICAL_STANCES,
  computeAutoResolveForecast,
  computeNextStealthAfterAction,
  computeTacticalModifiers,
  getTacticalStanceById,
  resolveConvoyStrikeOutcome
} from '../src/game/tacticalBattleEngine.js';
import {
  NORTHERN_FOG_PASSES,
  activateSingleKunakRing,
  buildReadableAiIntentVectors,
  buildReconSources,
  computeFogPassSectors,
  evaluatePointVisibility
} from '../src/game/reconIntelEngine.js';
import {
  FELT_SHAME_BADGE,
  HISTORICAL_DILEMMAS_32,
  KUBACHI_25_ORDERS_CATALOG,
  POST_CRIMEAN_ENDGAME_DILEMMAS,
  applyOrderAwardToNaibate,
  computeNaibPoliticalProfile,
  pickNextHistoricalDilemma,
  resolveDueDelayedConsequences,
  runScenarioMonteCarloSuite,
  scheduleDelayedConsequence
} from '../src/game/naibPoliticsEngine.js';
import {
  EMBEDDED_AMBIENCE_LOOPS,
  EMBEDDED_SCORE_LOOPS,
  resolveNatureSceneMix
} from '../src/data/embeddedAmbienceAndScoreAssets.js';
import {
  EMBEDDED_SFX_BANK,
  SFX_CUE_GROUPS,
  selectStudioSfxTake
} from '../src/data/embeddedSfxAssets.js';
import {
  ADAPTIVE_MUSIC_LAYERS,
  AUDIO_MIXER_STORAGE_KEY,
  DEFAULT_AUDIO_MIXER_CONFIG,
  FOLEY_SOUNDBOARD_CATALOG,
  computeBusGains,
  computeCombatMusicSurgeWeights,
  computeMountainWindGustFactor,
  computeSpatialAcousticParams,
  loadAudioMixerConfig,
  normalizeAudioMixerConfig,
  resolveAdaptiveMusicState,
  resolveTactileCueForAction,
  saveAudioMixerConfig
} from '../src/game/adaptiveAudioEngine.js';
import {
  FEEDBACK_CATEGORIES,
  FIRST_5_TURNS_MILESTONES,
  PLAYTEST_BUILD_TAG,
  buildGitHubIssuePrefillUrl,
  buildPlaytestBugReportSnapshot,
  computeFirst5TurnsFunnel,
  evaluateWaveReadiness,
  formatPlaytestReportMarkdown,
  loadLocalFeedbackReports,
  saveLocalFeedbackReport
} from '../src/game/playtestFeedbackEngine.js';
import {
  HERO_FLORA_AND_ROCKS_META,
  createHeroFernGeometry,
  createHeroMountainRockGeometry,
  createHeroRhododendronGeometry
} from '../src/views/shared/caucasusHeroFloraAndRocks3D.js';
import {
  LABEL_DENSITY_MODES,
  compactMapLabelText,
  cycleLabelDensityMode,
  getLabelDensityMeta,
  resolveProjectedLabelLayout
} from '../src/game/mapLabelDeclutter.js';
import {
  GUNIB_REAL_GEODATA,
  decodeGunibRealDem,
  sampleGunibMesaMask,
  sampleGunibRealY
} from '../src/data/gunibRealGeoData.js';
import {
  SALTY_REAL_GEODATA,
  decodeSaltyRealDem,
  sampleSaltyRiverDist
} from '../src/data/saltyRealGeoData.js';
import {
  SALTY_CAMERA_PRESETS,
  SALTY_TOPO_LABELS,
  buildSaltyBattlefieldLayout,
  buildSaltyRiverRapidPoints
} from '../src/views/tabs/saltyFortress3D.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

// ============================================================================
// SUITE 1: turnEngine.js — Nizams, Stress, Audit, Economy & Climax
// ============================================================================

test('1. computeNizamModifiers aggregates enacted nizams and caps greed/pride reduction at 70%', () => {
  const mocked = [
    {
      enacted: true,
      modifiers: {
        stressReduction: 5,
        globalImanBonus: 4,
        greedPenaltyReduction: 45,
        pridePenaltyReduction: 40,
        powderPerTurnBonus: 6,
        provisionsPerTurnBonus: 20,
        silverPerTurnBonus: 15
      }
    },
    {
      enacted: true,
      modifiers: {
        stressReduction: 7,
        globalImanBonus: 3,
        greedPenaltyReduction: 40,
        pridePenaltyReduction: 50,
        powderPerTurnBonus: 4,
        provisionsPerTurnBonus: 10,
        silverPerTurnBonus: 25
      }
    }
  ];
  const mods = computeNizamModifiers(mocked);
  assert.equal(mods.stressReduction, 12);
  assert.equal(mods.globalImanBonus, 7);
  assert.equal(mods.greedPenaltyReduction, 70);
  assert.equal(mods.pridePenaltyReduction, 70);
  assert.equal(mods.powderPerTurnBonus, 10);
  assert.equal(mods.provisionsPerTurnBonus, 30);
  assert.equal(mods.silverPerTurnBonus, 40);
});

test('2. computeNizamModifiers ignores non-enacted nizams', () => {
  const noneEnacted = INITIAL_NIZAMS.map((n) => ({ ...n, enacted: false }));
  const mods = computeNizamModifiers(noneEnacted);
  assert.equal(mods.stressReduction, 0);
  assert.equal(mods.powderPerTurnBonus, 0);
});

test('3. computeLeaderStress flags isZulmat at >= 80 and clamps to [12, 98]', () => {
  const crisisNaibates = INITIAL_NAIBATES.map((n) => ({
    ...n,
    imperialPressure: 95,
    gunpowder: 10,
    traits: { ...n.traits, pride: 92, iman: 45 }
  }));
  const high = computeLeaderStress({
    naibates: crisisNaibates,
    ottomanSupport: 0,
    stressReduction: 0,
    zulmatClearedCount: 0
  });
  assert.equal(high.totalStress, 98);
  assert.equal(high.isZulmat, true);

  const calmNaibates = INITIAL_NAIBATES.map((n) => ({
    ...n,
    imperialPressure: 15,
    gunpowder: 80,
    traits: { ...n.traits, pride: 30, iman: 90 }
  }));
  const low = computeLeaderStress({
    naibates: calmNaibates,
    ottomanSupport: 100,
    stressReduction: 20,
    zulmatClearedCount: 3
  });
  assert.equal(low.totalStress, 12);
  assert.equal(low.isZulmat, false);
});

test('4. computeLeaderStress drops with Ottoman support, Nizams and Khalwat clearances', () => {
  const base = computeLeaderStress({
    naibates: INITIAL_NAIBATES,
    ottomanSupport: 0,
    stressReduction: 0,
    zulmatClearedCount: 0
  });
  const mitigated = computeLeaderStress({
    naibates: INITIAL_NAIBATES,
    ottomanSupport: 50,
    stressReduction: 12,
    zulmatClearedCount: 1
  });
  assert.ok(mitigated.totalStress < base.totalStress);
});

test('5. computeCampaignAudit returns accurate garrison, sieges, iman and bounded victoryScore', () => {
  const audit = computeCampaignAudit({
    naibates: INITIAL_NAIBATES,
    nizams: INITIAL_NIZAMS,
    globalImanBonus: 5,
    totalStress: 35
  });
  const expectedGarrison = INITIAL_NAIBATES.reduce((s, n) => s + n.garrison + n.murtazeks, 0);
  assert.equal(audit.totalGarrison, expectedGarrison);
  assert.equal(audit.besiegedCount, INITIAL_NAIBATES.filter((n) => n.underSiege).length);
  assert.ok(audit.victoryScore >= 10 && audit.victoryScore <= 100);
});

test('6. computeBaseTurnEconomy applies winter climate flag and seasonal mods', () => {
  const summer = computeBaseTurnEconomy({
    nextTurnNum: 2,
    nizamModifiers: computeNizamModifiers(INITIAL_NIZAMS),
    seasonClimate: SEASON_CLIMATE_MODIFIERS[0],
    naibates: INITIAL_NAIBATES
  });
  const winter = computeBaseTurnEconomy({
    nextTurnNum: 4,
    nizamModifiers: computeNizamModifiers(INITIAL_NIZAMS),
    seasonClimate: { powderMod: -4, provisionsMod: -40, imperialPressureMod: -6 },
    naibates: INITIAL_NAIBATES
  });
  assert.equal(summer.isWinterClimate, false);
  assert.equal(winter.isWinterClimate, true);
  assert.ok(winter.provisionsDelta < summer.provisionsDelta);
});

test('7. computeBaseTurnEconomy activates late-war upkeep and Shali forest-clearing drain on turns 7-12', () => {
  const early = computeBaseTurnEconomy({
    nextTurnNum: 3,
    nizamModifiers: computeNizamModifiers([]),
    seasonClimate: { powderMod: 0, provisionsMod: 0, imperialPressureMod: 0 },
    naibates: INITIAL_NAIBATES
  });
  const late = computeBaseTurnEconomy({
    nextTurnNum: 10,
    nizamModifiers: computeNizamModifiers([]),
    seasonClimate: { powderMod: 0, provisionsMod: 0, imperialPressureMod: 0 },
    naibates: INITIAL_NAIBATES
  });
  assert.equal(early.lateWarSilverUpkeep, 0);
  assert.equal(early.clearingGrainPenalty, 0);
  assert.ok(late.lateWarSilverUpkeep > 0);
  assert.ok(late.lateWarPowderUpkeep > 0);
  assert.ok(late.clearingGrainPenalty > 0);
  assert.ok(late.silverDelta < early.silverDelta);
});

test('8. evaluateCampaignClimax checks turn >= 5 threshold, triumph and Upper Gunib last stand', () => {
  assert.equal(
    evaluateCampaignClimax({
      nextTurnNum: 4,
      nextSiegesCount: 9,
      nextAuthTotal: 15,
      victoryScore: 20
    }),
    null
  );
  const lastStand = evaluateCampaignClimax({
    nextTurnNum: 6,
    nextSiegesCount: 8,
    nextAuthTotal: 40,
    victoryScore: 30
  });
  assert.equal(lastStand?.outcome, 'last_stand');
  const triumph = evaluateCampaignClimax({
    nextTurnNum: 7,
    nextSiegesCount: 1,
    nextAuthTotal: 88,
    victoryScore: 84
  });
  assert.equal(triumph?.outcome, 'triumph');
});

// ============================================================================
// SUITE 2: turnEngine.js — P_exec, Field Units, Envoys & Naibates Step
// ============================================================================

test('9. computeOrderExecutionBreakdown penalizes low silver greed and rewards generous subsidy', () => {
  const greedyNaib = {
    imperialPressure: 50,
    travelTurns: 2,
    traits: { iman: 65, courage: 70, greed: 80, pride: 50 }
  };
  const lowSilver = computeOrderExecutionBreakdown({
    naibate: greedyNaib,
    attachedSilver: 0,
    attachedPowder: 15
  });
  const highSilver = computeOrderExecutionBreakdown({
    naibate: greedyNaib,
    attachedSilver: 60,
    attachedPowder: 15
  });
  assert.ok(lowSilver.greedPenalty > highSilver.greedPenalty);
  assert.ok(highSilver.chance > lowSilver.chance);
});

test('10. computeOrderExecutionBreakdown applies -8 stress penalty above 75% stress and relic/memory bonuses', () => {
  const naib = INITIAL_NAIBATES[0];
  const calm = computeOrderExecutionBreakdown({
    naibate: naib,
    totalStress: 40,
    attachedSilver: 30,
    attachedPowder: 15,
    relicObedienceBonus: 5,
    naibMemory: { obedienceMod: 6 }
  });
  const stressed = computeOrderExecutionBreakdown({
    naibate: naib,
    totalStress: 82,
    attachedSilver: 30,
    attachedPowder: 15,
    relicObedienceBonus: 0,
    naibMemory: { obedienceMod: -4 }
  });
  assert.equal(calm.stressPenalty, 0);
  assert.equal(stressed.stressPenalty, 8);
  assert.ok(calm.chance > stressed.chance);
});

test('11. computeOrderExecutionBreakdown scales convoy intercept risk on fast_road and heavy powder loads', () => {
  const naib = { imperialPressure: 70, travelTurns: 3, traits: { iman: 70, courage: 70, greed: 30, pride: 30 } };
  const lightTrail = computeOrderExecutionBreakdown({
    naibate: naib,
    attachedPowder: 15,
    routeMode: 'mountain_trail'
  });
  const heavyRoad = computeOrderExecutionBreakdown({
    naibate: naib,
    attachedPowder: 45,
    routeMode: 'fast_road',
    generalMod: { interceptRiskBonus: 8 }
  });
  assert.equal(lightTrail.convoyInterceptPenalty, 0);
  assert.equal(heavyRoad.convoyInterceptPenalty, 16);
  assert.equal(heavyRoad.estimatedTravelTurns, 2);
  assert.ok(heavyRoad.interceptRisk > lightTrail.interceptRisk);
});

test('12. refreshFieldUnitsForNewTurn restores MP, heals +38 near friendly base vs +12 afar, wakes camped units', () => {
  const friendlyAul = { id: 'vedeno', underSiege: false, coords: { x: 225, y: 195 } };
  const units = [
    { id: 'u_near', x: 230, y: 198, mp: 10, maxMp: 150, sabers: 400, maxSabers: 500, status: 'idle' },
    { id: 'u_far', x: 600, y: 400, mp: 0, maxMp: 140, sabers: 400, maxSabers: 500, status: 'idle' },
    {
      id: 'u_camp',
      x: 300,
      y: 250,
      targetX: 380,
      targetY: 260,
      waypoints: [{ x: 340, y: 255 }, { x: 380, y: 260 }],
      mp: 0,
      maxMp: 120,
      sabers: 300,
      maxSabers: 300,
      status: 'camped'
    }
  ];
  const next = refreshFieldUnitsForNewTurn({ units, naibates: [friendlyAul] });
  assert.equal(next[0].mp, 150);
  assert.equal(next[0].sabers, 438);
  assert.equal(next[1].mp, 140);
  assert.equal(next[1].sabers, 412);
  assert.equal(next[2].status, 'moving');
  assert.equal(next[2].mp, 120);
});

test('13. resolveEnvoysForTurn decrements turnsLeft for multi-turn envoys without premature resolution', () => {
  const res = resolveEnvoysForTurn({
    activeEnvoys: [
      { id: 'e1', turnsLeft: 2, targetId: 'gergebil', targetName: 'Гергебиль', naibName: 'Идрис', orderTitle: 'Укрепить', orderType: 'fortify', powder: 30, interceptRisk: 50, execChance: 80 }
    ],
    nextTurnNum: 2,
    rng: () => 0.01
  });
  assert.equal(res.remainingEnvoys.length, 1);
  assert.equal(res.remainingEnvoys[0].turnsLeft, 1);
  assert.equal(res.logs.length, 0);
});

test('14. resolveEnvoysForTurn intercepts envoy when rng roll is below interceptRisk', () => {
  const res = resolveEnvoysForTurn({
    activeEnvoys: [
      { id: 'e2', turnsLeft: 1, targetId: 'gergebil', targetName: 'Гергебиль', naibName: 'Идрис', orderTitle: 'Укрепить', orderType: 'fortify', powder: 30, interceptRisk: 35, execChance: 90 }
    ],
    nextTurnNum: 3,
    rng: () => 0.1
  });
  assert.equal(res.turnInterceptedCount, 1);
  assert.equal(res.turnObeyedCount, 0);
  assert.equal(res.remainingEnvoys.length, 0);
  assert.equal(res.logs.length, 1);
});

test('15. resolveEnvoysForTurn applies fortify siege break and zakat treasury/provisions yields faithfully', () => {
  const rolls = [0.95, 0.2, 0.95, 0.2];
  let idx = 0;
  const res = resolveEnvoysForTurn({
    activeEnvoys: [
      { id: 'e_fort', turnsLeft: 1, targetId: 'salty', targetName: 'Салты', naibName: 'Юсуф', orderTitle: 'Завалы', orderType: 'fortify', powder: 30, interceptRisk: 10, execChance: 85 },
      { id: 'e_zak', turnsLeft: 1, targetId: 'vedeno', targetName: 'Ведено', naibName: 'Шамиль', orderTitle: 'Закят', orderType: 'zakat', powder: 0, interceptRisk: 10, execChance: 85 }
    ],
    nextTurnNum: 4,
    rng: () => rolls[idx++]
  });
  assert.equal(res.turnObeyedCount, 2);
  assert.equal(res.updatedNaibatesMap.salty.clearSiege, true);
  assert.equal(res.updatedNaibatesMap.salty.imperialPressureDelta, -24);
  assert.equal(res.silverBonus, 135);
  assert.equal(res.provisionsBonus, 160);
  assert.equal(res.powderBonus, 10);
});

test('16. resolveEnvoysForTurn penalizes Imam authority by -3 when naib refuses order', () => {
  const rolls = [0.99, 0.99];
  let idx = 0;
  const res = resolveEnvoysForTurn({
    activeEnvoys: [
      { id: 'e_ref', turnsLeft: 1, targetId: 'khunzakh', targetName: 'Хунзах', naibName: 'Хаджи-Мурат', orderTitle: 'Набег', orderType: 'raid', powder: 15, interceptRisk: 10, execChance: 55 }
    ],
    nextTurnNum: 5,
    rng: () => rolls[idx++]
  });
  assert.equal(res.turnRefusedCount, 1);
  assert.equal(res.authorityDelta, -3);
  assert.equal(res.updatedNaibatesMap.khunzakh.powderDelta, 15);
});

test('17. computeNextNaibatesState handles winter snowbound pass, lit beacon relief, emergency powder and schism', () => {
  const testNaibs = [
    {
      id: 'khunzakh',
      name: 'Авария и Хунзах',
      naibName: 'Хаджи-Мурат',
      coords: { x: 220, y: 240 },
      imperialPressure: 86,
      underSiege: true,
      siegeTurns: 2,
      gunpowder: 12,
      provisions: 200,
      terraceYield: 50,
      pastureAccess: true,
      garrison: 1200,
      murtazeks: 400,
      traits: { iman: 70, courage: 90, greed: 30, pride: 82 }
    },
    {
      id: 'gunib',
      name: 'Гуниб',
      naibName: 'Наиб Гуниба',
      coords: { x: 460, y: 290 },
      imperialPressure: 40,
      underSiege: false,
      siegeTurns: 0,
      gunpowder: 50,
      provisions: 200,
      terraceYield: 50,
      pastureAccess: true,
      garrison: 900,
      murtazeks: 250,
      traits: { iman: 85, courage: 85, greed: 20, pride: 45 }
    }
  ];
  const res = computeNextNaibatesState({
    naibates: testNaibs,
    isWinterClimate: true,
    signalBeacons: [{ id: 'b1', x: 465, y: 295, isLit: true }],
    availableCentralPowder: 100,
    nextTurnNum: 5,
    rng: () => 0.5
  });
  const khunzakh = res.nextNaibates.find((n) => n.id === 'khunzakh');
  const gunib = res.nextNaibates.find((n) => n.id === 'gunib');
  assert.equal(khunzakh.snowbound, true);
  assert.equal(gunib.snowbound, false);
  assert.equal(res.emergencyPowderSupport, 2);
  assert.equal(khunzakh.estranged, true);
  assert.equal(khunzakh.murtazeks, 320);
  assert.equal(res.authorityDelta, -3);
});

// ============================================================================
// SUITE 3: aiGenerals.js — Operational AI & Imperial Columns
// ============================================================================

test('18. selectEpochGeneralIdx advances commanders across eras and respects lock/1839 scenario', () => {
  assert.equal(selectEpochGeneralIdx({ activeScenarioId: 'camp_1839', nextTurnNum: 2 }), 1);
  assert.equal(selectEpochGeneralIdx({ activeScenarioId: 'camp_1845', nextTurnNum: 3 }), 0);
  assert.equal(selectEpochGeneralIdx({ activeScenarioId: 'camp_1845', nextTurnNum: 6 }), 2);
  assert.equal(selectEpochGeneralIdx({ activeScenarioId: 'camp_1845', nextTurnNum: 10 }), 3);
  assert.equal(
    selectEpochGeneralIdx({ activeScenarioId: 'camp_1845', nextTurnNum: 10, currentGeneralIdx: 1, aiDoctrineLocked: true }),
    1
  );
});

test('19. rankVulnerableNaibates prioritizes preferred high-pressure weak targets and excludes struck region', () => {
  const gen = IMPERIAL_GENERALS[0];
  const ranked = rankVulnerableNaibates({
    naibates: INITIAL_NAIBATES,
    general: gen,
    excludeNaibateId: INITIAL_NAIBATES[0].id
  });
  assert.equal(ranked.some((n) => n.id === INITIAL_NAIBATES[0].id), false);
  assert.equal(ranked.length, INITIAL_NAIBATES.length - 1);
});

test('20. selectTurnHotspotFocus prioritizes besieged naibate, falls back to visible active column', () => {
  const besiegedFocus = selectTurnHotspotFocus({
    naibates: [{ id: 'salty', name: 'Салты', underSiege: true, coords: { x: 430, y: 260 } }],
    liveImperialColumns: [{ id: 'c1', x: 200, y: 120, fogHidden: false, status: 'advancing' }],
    nextTurnNum: 3
  });
  assert.equal(besiegedFocus.mx, 430);
  assert.equal(besiegedFocus.my, 260);

  const colFocus = selectTurnHotspotFocus({
    naibates: [{ id: 'salty', name: 'Салты', underSiege: false, coords: { x: 430, y: 260 } }],
    liveImperialColumns: [
      { id: 'c_fog', x: 100, y: 100, fogHidden: true, status: 'advancing' },
      { id: 'c_vis', x: 215, y: 135, nameRu: 'Воронцов', nameEn: 'Vorontsov', fogHidden: false, status: 'advancing' }
    ],
    nextTurnNum: 4
  });
  assert.equal(colFocus.mx, 215);
  assert.equal(colFocus.my, 135);
});

test('21. stepImperialColumnsForTurn inflicts -14% supply-cut attrition and forces retreat at <= 1150 bayonets', () => {
  const col = {
    ...INITIAL_IMPERIAL_COLUMNS[0],
    x: 260,
    y: 160,
    originX: 260,
    originY: 48,
    bayonets: 1250,
    supplyCut: true,
    status: 'advancing'
  };
  const blockingUnit = { id: 'unit_hadji_murat', x: 260, y: 105, sabers: 680 };
  const step = stepImperialColumnsForTurn({
    columns: [col],
    naibates: INITIAL_NAIBATES,
    liveUnits: [blockingUnit],
    isWinterClimate: false,
    difficultyWeight: 1.0,
    nextTurnNum: 4,
    computePath: (x1, y1, x2, y2) => [{ x: x1, y: y1 }, { x: x2, y: y2 }]
  });
  assert.equal(step.nextColumns[0].bayonets, 1075);
  assert.equal(step.nextColumns[0].status, 'retreating');
});

test('22. stepImperialColumnsForTurn detects friendly cavalry corridor blockade automatically', () => {
  const col = {
    ...INITIAL_IMPERIAL_COLUMNS[0],
    x: 300,
    y: 200,
    originX: 300,
    originY: 50,
    bayonets: 2500,
    supplyCut: false,
    status: 'advancing'
  };
  const blocker = { id: 'unit_baysungur', x: 305, y: 125, sabers: 500 };
  const step = stepImperialColumnsForTurn({
    columns: [col],
    naibates: INITIAL_NAIBATES,
    liveUnits: [blocker],
    isWinterClimate: false,
    difficultyWeight: 1.0,
    nextTurnNum: 3
  });
  assert.equal(step.nextColumns[0].supplyCut, true);
  assert.ok(step.nextColumns[0].bayonets < 2500);
});

test('23. stepImperialColumnsForTurn reopens supply road via Cossack escort when unblocked strong column in summer', () => {
  const col = {
    ...INITIAL_IMPERIAL_COLUMNS[0],
    x: 300,
    y: 200,
    originX: 300,
    originY: 50,
    bayonets: 2200,
    supplyCut: true,
    status: 'advancing'
  };
  const step = stepImperialColumnsForTurn({
    columns: [col],
    naibates: INITIAL_NAIBATES,
    liveUnits: [],
    isWinterClimate: false,
    difficultyWeight: 1.0,
    nextTurnNum: 3
  });
  assert.equal(step.nextColumns[0].supplyCut, false);
  assert.equal(step.logs.length, 1);
});

test('24. stepImperialColumnsForTurn reinforces advancing column by +220 on convoy arrival and replenishes retreating column at fort', () => {
  const advancing = {
    ...INITIAL_IMPERIAL_COLUMNS[0],
    id: 'c_adv',
    x: 300,
    y: 180,
    originX: 300,
    originY: 50,
    bayonets: 2000,
    maxBayonets: 4000,
    convoyProgress: 0.78,
    supplyCut: false,
    status: 'advancing'
  };
  const retreatingAtFort = {
    ...INITIAL_IMPERIAL_COLUMNS[0],
    id: 'c_ret',
    x: 305,
    y: 55,
    originX: 300,
    originY: 50,
    bayonets: 1100,
    maxBayonets: 4000,
    status: 'retreating'
  };
  const step = stepImperialColumnsForTurn({
    columns: [advancing, retreatingAtFort],
    naibates: INITIAL_NAIBATES,
    liveUnits: [],
    isWinterClimate: false,
    difficultyWeight: 1.0,
    nextTurnNum: 5,
    computePath: (x1, y1, x2, y2) => [{ x: x1, y: y1 }, { x: x2, y: y2 }]
  });
  assert.equal(step.nextColumns[0].bayonets, 2220);
  assert.equal(step.nextColumns[0].convoyProgress, 0.24);
  assert.equal(step.nextColumns[1].status, 'advancing');
  assert.equal(step.nextColumns[1].bayonets, 1420);
});

test('25. resolveImperialAiDirective counts down and executes strike with winter 3-turn cooldown', () => {
  const countdown = resolveImperialAiDirective({
    imperialAi: { generalIdx: 0, targetNaibateId: 'vedeno', turnsUntilStrike: 2, columnStrength: 3600 },
    naibates: INITIAL_NAIBATES,
    imperialGenerals: IMPERIAL_GENERALS,
    nextTurnNum: 2,
    isWinterClimate: false
  });
  assert.equal(countdown.aiStrikeTargetId, null);
  assert.equal(countdown.nextImperialAi.turnsUntilStrike, 1);

  const strike = resolveImperialAiDirective({
    imperialAi: { generalIdx: 0, targetNaibateId: 'vedeno', turnsUntilStrike: 1, columnStrength: 3600 },
    naibates: INITIAL_NAIBATES,
    imperialGenerals: IMPERIAL_GENERALS,
    nextTurnNum: 5,
    isWinterClimate: true
  });
  assert.equal(strike.aiStrikeTargetId, 'vedeno');
  assert.equal(strike.nextImperialAi.turnsUntilStrike, 3);
  assert.notEqual(strike.nextImperialAi.targetNaibateId, 'vedeno');
  assert.equal(strike.logs.length, 1);
});

// ============================================================================
// SUITE 4: saveSystem.js — Slots, Autosave, Migration & .imamat-save I/O
// ============================================================================

test('26. buildCampaignSavePayload emits canonical v2 schema and caps chronicle to 50 entries', () => {
  const bigChronicle = Array.from({ length: 80 }, (_, i) => ({ id: `c-${i}`, turn: i + 1 }));
  const payload = buildCampaignSavePayload(
    {
      turn: 6,
      activeScenarioId: 'camp_1845',
      resources: { gunpowder: 210, provisions: 1300, silver: 700, authority: 82, ottomanSupport: 30 },
      naibates: INITIAL_NAIBATES,
      nizams: INITIAL_NIZAMS,
      chronicle: bigChronicle
    },
    { seasons: SEASONS, seasonsEn: SEASONS_EN, now: new Date('2026-11-26T18:00:00Z') }
  );
  assert.equal(payload.schemaVersion, SAVE_SCHEMA_VERSION);
  assert.equal(payload.format, SAVE_FILE_FORMAT);
  assert.equal(payload.turn, 6);
  assert.equal(payload.chronicle.length, 50);
  assert.ok(payload.seasonShortRu.length > 0);
  assert.ok(payload.seasonShortEn.length > 0);
});

test('27. writeSaveSlot, readSaveSlot, listSaveSlotsMeta and getLatestSaveSummary round-trip cleanly', () => {
  const storage = createMemoryStorage();
  const payload = buildCampaignSavePayload(
    {
      turn: 9,
      activeScenarioId: 'camp_1845',
      resources: { gunpowder: 180, provisions: 990, silver: 540, authority: 78, ottomanSupport: 25 },
      naibates: INITIAL_NAIBATES,
      nizams: INITIAL_NIZAMS
    },
    { seasons: SEASONS, seasonsEn: SEASONS_EN }
  );
  const w = writeSaveSlot(2, payload, { storage, updateLatest: true });
  assert.equal(w.ok, true);
  assert.ok(readSaveSlot(2, { storage }));
  const meta = listSaveSlotsMeta('ru', { storage });
  const slot2 = meta.find((s) => s.id === 2);
  assert.equal(slot2.exists, true);
  assert.equal(slot2.turn, 9);
  assert.equal(hasAnySavedCampaign(meta, { storage }), true);
  assert.equal(getLatestSaveSummary('en', { storage }), 'Turn #9');
});

test('28. serializeImamatSaveFile + validateAndMigrateSavePayload perform lossless round-trip', () => {
  const payload = buildCampaignSavePayload(
    {
      turn: 11,
      activeScenarioId: 'camp_1845',
      resources: { gunpowder: 245, provisions: 1510, silver: 890, authority: 91, ottomanSupport: 44 },
      naibates: INITIAL_NAIBATES,
      nizams: INITIAL_NIZAMS,
      liveFieldUnits: INITIAL_LIVE_FIELD_UNITS,
      liveImperialColumns: INITIAL_IMPERIAL_COLUMNS,
      imperialAi: { generalIdx: 2, targetNaibateId: 'salty', turnsUntilStrike: 2, columnStrength: 4100 }
    },
    { seasons: SEASONS, seasonsEn: SEASONS_EN }
  );
  const fileText = serializeImamatSaveFile(payload);
  const parsed = validateAndMigrateSavePayload(fileText, {
    initialRiverBridges: INITIAL_RIVER_BRIDGES
  });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.data.turn, 11);
  assert.equal(parsed.data.resources.gunpowder, 245);
  assert.equal(parsed.data.imperialAi.targetNaibateId, 'salty');
  assert.equal(parsed.data.liveFieldUnits.length, INITIAL_LIVE_FIELD_UNITS.length);
});

test('29. validateAndMigrateSavePayload upgrades legacy v1 UE5 JSON saves into v2 schema', () => {
  const legacyV1 = {
    schemaVersion: 'UImamatSaveGame_UE5_5_v1',
    currentTurn: 7,
    centralGunpowderPoods: 165,
    centralProvisionsMeasures: 1120,
    baitAlMalSilverRubles: 490,
    shamilAuthorityPercent: 77,
    ottomanSupportPercent: 34,
    completedKhalwatSessions: 2,
    imperialAI: { generalIdx: 1, targetNaibateId: 'gergebil', turnsUntilStrike: 1 },
    savedNaibates: INITIAL_NAIBATES,
    savedNizams: INITIAL_NIZAMS,
    savedActiveEnvoys: []
  };
  const res = validateAndMigrateSavePayload(JSON.stringify(legacyV1));
  assert.equal(res.ok, true);
  assert.equal(res.migratedFrom, 'UImamatSaveGame_UE5_5_v1');
  assert.equal(res.data.schemaVersion, SAVE_SCHEMA_VERSION);
  assert.equal(res.data.turn, 7);
  assert.equal(res.data.resources.gunpowder, 165);
  assert.equal(res.data.zulmatClearedCount, 2);
  assert.equal(res.data.imperialAi.targetNaibateId, 'gergebil');
});

test('30. validateAndMigrateSavePayload migrates riverBridges to canonical SRTM coords while keeping blown status', () => {
  const bridge = INITIAL_RIVER_BRIDGES[0];
  const oldSave = {
    turn: 4,
    resources: { gunpowder: 195, provisions: 1200, silver: 600, authority: 80 },
    naibates: INITIAL_NAIBATES,
    riverBridges: [{ id: bridge.id, x: 1, y: 1, status: 'blown' }]
  };
  const res = validateAndMigrateSavePayload(oldSave, {
    initialRiverBridges: INITIAL_RIVER_BRIDGES
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.riverBridges[0].x, bridge.x);
  assert.equal(res.data.riverBridges[0].y, bridge.y);
  assert.equal(res.data.riverBridges[0].status, 'blown');
});

test('31. validateAndMigrateSavePayload safely rejects corrupt JSON and incomplete payloads', () => {
  assert.equal(validateAndMigrateSavePayload('{broken json').ok, false);
  assert.equal(validateAndMigrateSavePayload('[]').ok, false);
  assert.equal(validateAndMigrateSavePayload({ turn: 0, resources: {}, naibates: INITIAL_NAIBATES }).ok, false);
  assert.equal(validateAndMigrateSavePayload({ turn: 2, naibates: INITIAL_NAIBATES }).ok, false);
  assert.equal(validateAndMigrateSavePayload({ turn: 2, resources: {}, naibates: [] }).ok, false);
});

test('32. buildImamatSaveFilename and createFreshTurnActionQuota return canonical defaults', () => {
  assert.equal(
    buildImamatSaveFilename({ activeScenarioId: 'camp_1845', turn: 7 }),
    'Imamat_camp_1845_Turn7.imamat-save'
  );
  const quota = createFreshTurnActionQuota();
  assert.equal(quota.sealsRemaining, 3);
  assert.equal(quota.maxSeals, 3);
  assert.equal(quota.envoysSent, 0);
});

test('33. cycleSeasonPhase cycles cleanly across all 4 Caucasus seasons (spring->summer->autumn->winter->spring)', () => {
  assert.equal(cycleSeasonPhase('spring'), 'summer');
  assert.equal(cycleSeasonPhase('summer'), 'autumn');
  assert.equal(cycleSeasonPhase('autumn'), 'winter');
  assert.equal(cycleSeasonPhase('winter'), 'spring');
  assert.equal(cycleSeasonPhase('unknown'), 'summer');
});

test('34. resolveSeasonPhaseForTurn maps campaign months to all 4 seasons and respects blizzard override', () => {
  assert.equal(resolveSeasonPhaseForTurn(0, 'eagles_clouds'), 'summer');
  assert.equal(resolveSeasonPhaseForTurn(2, 'eagles_clouds'), 'autumn');
  assert.equal(resolveSeasonPhaseForTurn(4, 'eagles_clouds'), 'winter');
  assert.equal(resolveSeasonPhaseForTurn(6, 'eagles_clouds'), 'spring');
  assert.equal(resolveSeasonPhaseForTurn(0, 'snow_blizzard'), 'winter');
});

test('35. getSeasonMixValue returns canonical WebGL2 shader mix values for all 4 seasons', () => {
  assert.equal(getSeasonMixValue('spring'), -1.0);
  assert.equal(getSeasonMixValue('summer'), 0.0);
  assert.equal(getSeasonMixValue('autumn'), 1.0);
  assert.equal(getSeasonMixValue('winter'), 2.0);
});

test('36. TACTICAL_STANCES exposes all 4 deployment postures and falls back safely', () => {
  assert.equal(TACTICAL_STANCES.length, 4);
  assert.equal(getTacticalStanceById('canopy_stealth').stealthBase, 100);
  assert.equal(getTacticalStanceById('flank_baggage').spoilsMult, 1.55);
  assert.equal(getTacticalStanceById('nonexistent').id, 'high_ridge');
});

test('37. computeTacticalModifiers rewards high-ground elevation and hidden forest stealth', () => {
  const hiddenRidge = computeTacticalModifiers({
    stanceId: 'canopy_stealth',
    stealthPct: 90,
    elevationMeters: 1680,
    gazyrCharges: 15,
    garrisonMorale: 88,
    enemyMorale: 68,
    supplyCut: true
  });
  const exposedLow = computeTacticalModifiers({
    stanceId: 'flank_baggage',
    stealthPct: 15,
    elevationMeters: 1050,
    gazyrCharges: 15,
    garrisonMorale: 70,
    enemyMorale: 85,
    supplyCut: false
  });
  assert.equal(hiddenRidge.isAmbushHidden, true);
  assert.equal(exposedLow.isAmbushHidden, false);
  assert.ok(hiddenRidge.fireEffectiveness > exposedLow.fireEffectiveness + 0.35);
  assert.ok(hiddenRidge.casualtyMultiplier < exposedLow.casualtyMultiplier * 0.6);
});

test('38. computeTacticalModifiers triggers forced shashka melee bonus when 18 gazyrs reach 0', () => {
  const depleted = computeTacticalModifiers({
    stanceId: 'high_ridge',
    stealthPct: 30,
    gazyrCharges: 0,
    maxGazyrCharges: 18
  });
  const loaded = computeTacticalModifiers({
    stanceId: 'high_ridge',
    stealthPct: 30,
    gazyrCharges: 18,
    maxGazyrCharges: 18
  });
  assert.equal(depleted.forcedMelee, true);
  assert.equal(loaded.forcedMelee, false);
  assert.ok(depleted.meleeShockEffectiveness > loaded.meleeShockEffectiveness);
});

test('39. computeNextStealthAfterAction degrades stealth on gunfire and restores concealment on abatis felling', () => {
  const afterVolley = computeNextStealthAfterAction(90, 'crossfire', 'canopy_stealth');
  assert.ok(afterVolley < 90);
  const afterAbatis = computeNextStealthAfterAction(afterVolley, 'fell_beeches', 'canopy_stealth');
  assert.ok(afterAbatis > afterVolley);
  const clampedHigh = computeNextStealthAfterAction(95, 'fell_beeches', 'canopy_stealth');
  assert.equal(clampedHigh, 100);
});

test('40. resolveConvoyStrikeOutcome boosts powder/silver spoils when convoy is trapped behind barricades', () => {
  const modsFlank = computeTacticalModifiers({ stanceId: 'flank_baggage', stealthPct: 80 });
  const trapped = resolveConvoyStrikeOutcome({
    echelon: { strength: 700, cohesion: 45 },
    barricades: 3,
    modifiers: modsFlank,
    battleDoctrine: 'lava_charge'
  });
  const openRoad = resolveConvoyStrikeOutcome({
    echelon: { strength: 700, cohesion: 85 },
    barricades: 0,
    modifiers: computeTacticalModifiers({ stanceId: 'high_ridge', stealthPct: 20 }),
    battleDoctrine: 'ridge_snipers'
  });
  assert.equal(trapped.seversSupplyLine, true);
  assert.ok(trapped.powderCaptured > openRoad.powderCaptured * 1.5);
  assert.ok(trapped.silverCaptured > openRoad.silverCaptured * 1.4);
  assert.ok(trapped.cohesionDrop > openRoad.cohesionDrop);
});

test('41. computeAutoResolveForecast predicts higher win odds & lower losses with stealth, elevation & supply cut', () => {
  const strongPlan = computeAutoResolveForecast({
    tacticalMode: 'forest_spline',
    stanceId: 'canopy_stealth',
    stealthPct: 95,
    elevationMeters: 1650,
    gazyrCharges: 18,
    garrisonMorale: 90,
    russianMorale: 62,
    fortification: 4,
    supplyCut: true,
    splineSegments: [{ barricades: 3 }, { barricades: 2 }],
    splineEchelons: [{ cohesion: 48 }, { cohesion: 52 }]
  });
  const weakPlan = computeAutoResolveForecast({
    tacticalMode: 'forest_spline',
    stanceId: 'flank_baggage',
    stealthPct: 10,
    elevationMeters: 1050,
    gazyrCharges: 2,
    garrisonMorale: 58,
    russianMorale: 92,
    fortification: 1,
    supplyCut: false,
    splineSegments: [{ barricades: 0 }, { barricades: 0 }],
    splineEchelons: [{ cohesion: 90 }, { cohesion: 92 }]
  });
  assert.ok(strongPlan.winOdds >= 72);
  assert.equal(strongPlan.isDecisiveVictory, true);
  assert.ok(strongPlan.winOdds > weakPlan.winOdds + 25);
  assert.ok(strongPlan.totalGarrisonCasualties < weakPlan.totalGarrisonCasualties);
});

test('42. computeAutoResolveForecast propagates convoy supply severance on flank_baggage stance', () => {
  const res = computeAutoResolveForecast({
    tacticalMode: 'milyutin_siege',
    stanceId: 'flank_baggage',
    stealthPct: 65,
    gazyrCharges: 12,
    garrisonMorale: 82,
    russianMorale: 76
  });
  assert.equal(res.seversSupplyLine, true);
  assert.ok(res.totalCapturedPowder > 0);
  assert.ok(res.totalCapturedSilver > 0);
  assert.equal(res.remainingGazyrs, 12 - res.gazyrsSpent);
});

test('43. buildReconSources aggregates naibates, cavalry, lit beacons and active kunak rings only', () => {
  const sources = buildReconSources({
    naibates: [INITIAL_NAIBATES[0]],
    liveFieldUnits: [INITIAL_LIVE_FIELD_UNITS[0]],
    signalBeacons: [
      { id: 'b1', x: 300, y: 120, isLit: true, badgeRu: 'Маяк 1' },
      { id: 'b2', x: 400, y: 120, isLit: false, badgeRu: 'Маяк 2' }
    ],
    kunakSpyRings: [
      { id: 'k1', x: 364, y: 96, active: true, badgeRu: 'Кунаки 1' },
      { id: 'k2', x: 526, y: 136, active: false, badgeRu: 'Кунаки 2' }
    ]
  });
  assert.ok(sources.some((s) => s.kind === 'beacon' && s.id === 'b1'));
  assert.equal(sources.some((s) => s.id === 'b2'), false);
  assert.ok(sources.some((s) => s.kind === 'kunak' && s.id === 'k1'));
  assert.equal(sources.some((s) => s.id === 'k2'), false);
});

test('44. evaluatePointVisibility reveals points inside scout radius and shrouds northern passes beyond range', () => {
  const sources = [{ x: 225, y: 195, r: 86, kind: 'capital' }];
  const near = evaluatePointVisibility(230, 190, sources);
  const farPass = evaluatePointVisibility(545, 94, sources);
  assert.equal(near.revealed, true);
  assert.ok(near.clarity > 0.8);
  assert.equal(farPass.revealed, false);
  assert.equal(farPass.fogOpacity, 1.0);
});

test('45. computeFogPassSectors detects hidden enemy column movement behind shrouded passes', () => {
  const sources = [{ x: 132, y: 66, r: 90, kind: 'kunak' }];
  const cols = [
    { id: 'col_vorontsov', x: 356, y: 96, fogHidden: true, status: 'advancing' },
    { id: 'col_freitag', x: 124, y: 68, fogHidden: false, status: 'advancing' }
  ];
  const passes = computeFogPassSectors(sources, cols);
  assert.equal(passes.length, NORTHERN_FOG_PASSES.length);
  const grozPass = passes.find((p) => p.id === 'pass_sunzha_groznaya');
  const vnezPass = passes.find((p) => p.id === 'pass_vnezapnaya_andi');
  assert.equal(grozPass.revealed, true);
  assert.equal(vnezPass.revealed, false);
  assert.equal(vnezPass.hasHiddenThreat, true);
});

test('46. buildReadableAiIntentVectors produces primary general directive and scouted column thrust arrows', () => {
  const kunaks = [
    { id: 'spy_groznaya_ring', x: 196, y: 94, active: true },
    { id: 'spy_vnezapnaya_ring', x: 364, y: 96, active: false }
  ];
  const sources = buildReconSources({
    naibates: INITIAL_NAIBATES,
    liveFieldUnits: INITIAL_LIVE_FIELD_UNITS,
    kunakSpyRings: kunaks
  });
  const cols = INITIAL_IMPERIAL_COLUMNS.map((c) => ({
    ...c,
    fogHidden: !evaluatePointVisibility(c.x, c.y, sources).revealed
  }));
  const intel = buildReadableAiIntentVectors({
    imperialAi: {
      generalIdx: 0,
      targetNaibateId: 'karata',
      turnsUntilStrike: 2,
      columnStrength: 4200,
      scouted: true
    },
    imperialGenerals: IMPERIAL_GENERALS,
    liveImperialColumns: cols,
    naibates: INITIAL_NAIBATES,
    reconSources: sources,
    kunakSpyRings: kunaks
  });
  const primary = intel.vectors.find((v) => v.isPrimaryDirective);
  assert.ok(primary);
  assert.equal(primary.generalId, 'vorontsov');
  assert.equal(primary.targetNaibateId, 'karata');
  assert.equal(primary.turnsUntilStrike, 2);
  assert.ok(intel.vectors.length >= 2);
  assert.ok(intel.hiddenColumnsCount >= 1);
  assert.ok(intel.coveragePct >= 12 && intel.coveragePct <= 100);
});

test('47. buildReadableAiIntentVectors lifts fog and increases coverage when kunak spy rings activate', () => {
  const dormantKunaks = [
    { id: 'k1', x: 196, y: 94, active: false },
    { id: 'k2', x: 364, y: 96, active: false },
    { id: 'k3', x: 526, y: 136, active: false }
  ];
  const activeKunaks = dormantKunaks.map((k) => ({ ...k, active: true }));
  const srcBefore = buildReconSources({ naibates: INITIAL_NAIBATES, kunakSpyRings: dormantKunaks });
  const srcAfter = buildReconSources({ naibates: INITIAL_NAIBATES, kunakSpyRings: activeKunaks });
  const colsBefore = INITIAL_IMPERIAL_COLUMNS.map((c) => ({
    ...c,
    fogHidden: !evaluatePointVisibility(c.x, c.y, srcBefore).revealed
  }));
  const colsAfter = INITIAL_IMPERIAL_COLUMNS.map((c) => ({
    ...c,
    fogHidden: !evaluatePointVisibility(c.x, c.y, srcAfter).revealed
  }));
  const before = buildReadableAiIntentVectors({
    imperialAi: { generalIdx: 0, targetNaibateId: 'karata', turnsUntilStrike: 1, scouted: false },
    imperialGenerals: IMPERIAL_GENERALS,
    liveImperialColumns: colsBefore,
    naibates: INITIAL_NAIBATES,
    reconSources: srcBefore,
    kunakSpyRings: dormantKunaks
  });
  const after = buildReadableAiIntentVectors({
    imperialAi: { generalIdx: 0, targetNaibateId: 'karata', turnsUntilStrike: 1, scouted: false },
    imperialGenerals: IMPERIAL_GENERALS,
    liveImperialColumns: colsAfter,
    naibates: INITIAL_NAIBATES,
    reconSources: srcAfter,
    kunakSpyRings: activeKunaks
  });
  assert.ok(after.coveragePct > before.coveragePct);
  assert.ok(after.revealedColumnsCount > before.revealedColumnsCount);
  assert.equal(after.hiddenColumnsCount, 0);
});

test('48. activateSingleKunakRing enforces silver cost and activates dormant spy ring cleanly', () => {
  const rings = [
    { id: 'r1', active: false, badgeRu: 'Кунаки' },
    { id: 'r2', active: true, badgeRu: 'Грозная' }
  ];
  const lowSilver = activateSingleKunakRing({ kunakSpyRings: rings, ringId: 'r1', silver: 20, costSilver: 45 });
  assert.equal(lowSilver.ok, false);
  assert.equal(lowSilver.reason, 'insufficient_silver');

  const already = activateSingleKunakRing({ kunakSpyRings: rings, ringId: 'r2', silver: 200, costSilver: 45 });
  assert.equal(already.ok, false);
  assert.equal(already.reason, 'already_active');

  const ok = activateSingleKunakRing({ kunakSpyRings: rings, ringId: 'r1', silver: 200, costSilver: 45 });
  assert.equal(ok.ok, true);
  assert.equal(ok.spentSilver, 45);
  assert.equal(ok.nextRings.find((r) => r.id === 'r1').active, true);
});

test('49. buildReadableAiIntentVectors marks imminent strike urgency when turnsUntilStrike <= 1', () => {
  const intel = buildReadableAiIntentVectors({
    imperialAi: { generalIdx: 2, targetNaibateId: 'shali', turnsUntilStrike: 1, columnStrength: 4500, scouted: true },
    imperialGenerals: IMPERIAL_GENERALS,
    liveImperialColumns: [],
    naibates: INITIAL_NAIBATES,
    reconSources: [{ x: 115, y: 40, r: 100, kind: 'kunak' }],
    kunakSpyRings: []
  });
  const primary = intel.vectors[0];
  assert.equal(primary.urgency, 'imminent');
  assert.equal(primary.generalId, 'freytag');
  assert.equal(primary.intelState, 'confirmed');
});

// ============================================================================
// СПРИНТ 7 (ФАЗА 3 / GATE 3): ПОЛИТИКА НАИБОВ, 25 ОРДЕНОВ, 32 ДИЛЕММЫ И 3 СЦЕНАРИЯ
// ============================================================================
test('50. KUBACHI_25_ORDERS_CATALOG contains all 25 unique museum orders plus disciplinary Felt Badge', () => {
  assert.equal(KUBACHI_25_ORDERS_CATALOG.length, 25);
  const uniqueIds = new Set(KUBACHI_25_ORDERS_CATALOG.map((o) => o.id));
  assert.equal(uniqueIds.size, 25);
  for (let tier = 1; tier <= 4; tier += 1) {
    assert.ok(KUBACHI_25_ORDERS_CATALOG.filter((o) => o.tier === tier).length >= 5);
  }
  assert.ok(KUBACHI_25_ORDERS_CATALOG.every((o) => o.silverCost > 0 && o.imanBonus > 0 && o.gloryBonus > 0));
  assert.equal(FELT_SHAME_BADGE.isDisciplinary, true);
  assert.equal(FELT_SHAME_BADGE.silverCost, 0);
  assert.ok(FELT_SHAME_BADGE.ambitionDelta < 0);
});

test('51. computeNaibPoliticalProfile derives Loyalty, Ambition, Glory, and schismRisk from traits and rivalries', () => {
  const loyalNaib = {
    id: 'vedeno',
    garrison: 900,
    murtazeks: 120,
    trustScore: 2,
    ordersAwarded: ['Большая фестончатая звезда Мудира', 'Серебряный полумесяц «Хиляль»'],
    traits: { iman: 92, courage: 88, pride: 30 }
  };
  const proudRival = {
    id: 'khunzakh',
    garrison: 1400,
    murtazeks: 220,
    trustScore: -2,
    estranged: true,
    ordersAwarded: [],
    traits: { iman: 48, courage: 92, pride: 90 }
  };
  const rivalries = [{ naibAId: 'khunzakh', naibBId: 'teletl', tension: 80, resolved: false }];

  const pLoyal = computeNaibPoliticalProfile(loyalNaib, rivalries);
  const pRival = computeNaibPoliticalProfile(proudRival, rivalries);

  assert.ok(pLoyal.loyalty >= 80);
  assert.ok(pLoyal.glory >= 70);
  assert.equal(pLoyal.stanceId, 'proud_champion');
  assert.ok(pLoyal.orderExecutionMod > 0);

  assert.ok(pRival.ambition >= 80);
  assert.ok(pRival.schismRisk >= 55);
  assert.equal(pRival.stanceId, 'schism_risk');
  assert.ok(pRival.orderExecutionMod < 0);
});

test('52. applyOrderAwardToNaibate applies direct gameplay impact for Kubachi orders and Felt Shame Badge', () => {
  const baseNaib = {
    ...INITIAL_NAIBATES[0],
    trustScore: 0,
    ordersAwarded: [],
    imperialPressure: 62,
    traits: { iman: 74, courage: 85, pride: 72 }
  };
  const mudirStar = KUBACHI_25_ORDERS_CATALOG.find((o) => o.id === 'order_mudir');
  const resAward = applyOrderAwardToNaibate(baseNaib, mudirStar);
  assert.equal(resAward.isDisciplinary, false);
  assert.ok(resAward.nextNaibate.traits.iman > baseNaib.traits.iman);
  assert.ok(resAward.nextNaibate.traits.pride < baseNaib.traits.pride);
  assert.ok(resAward.nextNaibate.garrison > baseNaib.garrison);
  assert.ok(resAward.nextNaibate.gunpowder > baseNaib.gunpowder);
  assert.ok(resAward.nextNaibate.imperialPressure < baseNaib.imperialPressure);
  assert.equal(resAward.squadronVetDelta, 2);

  const profBefore = computeNaibPoliticalProfile(baseNaib);
  const profAfter = computeNaibPoliticalProfile(resAward.nextNaibate);
  assert.ok(profAfter.loyalty > profBefore.loyalty);
  assert.ok(profAfter.glory > profBefore.glory);

  const resFelt = applyOrderAwardToNaibate(baseNaib, FELT_SHAME_BADGE);
  assert.equal(resFelt.isDisciplinary, true);
  assert.ok(resFelt.nextNaibate.traits.pride < baseNaib.traits.pride);
  assert.ok(resFelt.nextNaibate.politicsDeltas.ambition < 0);
  assert.ok(resFelt.authorityDelta > 0);
});

test('53. HISTORICAL_DILEMMAS_32 has 32 unique bilingual dilemmas where every choice schedules a 2-4 turn delayed echo', () => {
  assert.equal(HISTORICAL_DILEMMAS_32.length, 32);
  const ids = new Set(HISTORICAL_DILEMMAS_32.map((d) => d.id));
  assert.equal(ids.size, 32);
  HISTORICAL_DILEMMAS_32.forEach((d) => {
    assert.ok(d.titleRu && d.titleEn);
    assert.ok(Array.isArray(d.choices) && d.choices.length >= 2);
    d.choices.forEach((ch) => {
      assert.ok(ch.delayedEffect, `Choice ${ch.id} in ${d.id} must have delayedEffect`);
      assert.ok(ch.delayedEffect.delayTurns >= 2 && ch.delayedEffect.delayTurns <= 4);
      assert.ok(ch.delayPreviewRu && ch.delayPreviewEn);
    });
  });
});

test('54. scheduleDelayedConsequence and resolveDueDelayedConsequences fire exactly on dueTurn and update state', () => {
  const dilemma = HISTORICAL_DILEMMAS_32[0]; // delayTurns = 2 on choices[0]
  const choice = dilemma.choices[0];
  let queue = scheduleDelayedConsequence([], { turn: 3, packet: dilemma, choice });
  assert.equal(queue.length, 1);
  assert.equal(queue[0].dueTurn, 5);

  // Turn 4: not due yet
  const early = resolveDueDelayedConsequences({
    queue,
    nextTurn: 4,
    naibates: INITIAL_NAIBATES,
    resources: { gunpowder: 150, provisions: 1000, silver: 500, authority: 80, ottomanSupport: 40 }
  });
  assert.equal(early.firedEffects.length, 0);
  assert.equal(early.remainingQueue.length, 1);

  // Turn 5: fires cleanly
  const fired = resolveDueDelayedConsequences({
    queue,
    nextTurn: 5,
    naibates: INITIAL_NAIBATES,
    resources: { gunpowder: 150, provisions: 1000, silver: 500, authority: 80, ottomanSupport: 40 }
  });
  assert.equal(fired.firedEffects.length, 1);
  assert.equal(fired.remainingQueue.length, 0);
  assert.equal(fired.logs.length, 1);
  const vedenoBefore = INITIAL_NAIBATES.find((n) => n.id === 'vedeno');
  const vedenoAfter = fired.nextNaibates.find((n) => n.id === 'vedeno');
  assert.equal(vedenoAfter.garrison, vedenoBefore.garrison + 140);
  assert.equal(fired.nextResources.authority, 83);
});

test('55. pickNextHistoricalDilemma prioritizes scenario-tagged dilemmas and avoids repeating resolved IDs', () => {
  const first = pickNextHistoricalDilemma({
    naibates: INITIAL_NAIBATES,
    resources: { gunpowder: 165, provisions: 1080, silver: 520, authority: 84, ottomanSupport: 42 },
    turn: 1,
    resolvedIds: [],
    activeScenarioId: 'camp_1847'
  });
  assert.ok(first.scenarios.includes('camp_1847'));

  const second = pickNextHistoricalDilemma({
    naibates: INITIAL_NAIBATES,
    resources: { gunpowder: 165, provisions: 1080, silver: 520, authority: 84, ottomanSupport: 42 },
    turn: 2,
    resolvedIds: [first.id],
    activeScenarioId: 'camp_1847'
  });
  assert.notEqual(second.id, first.id);
});

test('56. CAMPAIGN_SCENARIOS exposes all 3 flagship scenarios (1845 Dargo, 1839 Akhulgo, 1847-1849 Siege War)', () => {
  const flagships = CAMPAIGN_SCENARIOS.filter((s) => s.flagship).map((s) => s.id);
  assert.deepEqual(flagships.sort(), ['camp_1839', 'camp_1845', 'camp_1847']);
  const siege47 = CAMPAIGN_SCENARIOS.find((s) => s.id === 'camp_1847');
  assert.equal(siege47.generalIdx, 1);
  assert.equal(selectEpochGeneralIdx({ activeScenarioId: 'camp_1847', nextTurnNum: 3 }), 1);
  assert.equal(getInitialEpisodeIdForScenario('camp_1847'), 'ep_1847_siege_war');
});

test('57. saveSystem persists delayedConsequences and resolvedPacketIds through export and migration', () => {
  const sampleQueue = [{ id: 'echo-1', dueTurn: 6, effect: { titleRu: 'Тест', powderDelta: 15 } }];
  const payload = buildCampaignSavePayload({
    turn: 4,
    activeScenarioId: 'camp_1847',
    resources: { gunpowder: 165, provisions: 1080, silver: 520, authority: 84, ottomanSupport: 42 },
    naibates: INITIAL_NAIBATES,
    delayedConsequences: sampleQueue,
    resolvedPacketIds: ['dil_01_kubachi_silver']
  });
  const checked = validateAndMigrateSavePayload(JSON.stringify(payload));
  assert.equal(checked.ok, true);
  assert.equal(checked.data.activeScenarioId, 'camp_1847');
  assert.equal(checked.data.delayedConsequences.length, 1);
  assert.equal(checked.data.delayedConsequences[0].dueTurn, 6);
  assert.deepEqual(checked.data.resolvedPacketIds, ['dil_01_kubachi_silver']);
});

test('58. runScenarioMonteCarloSuite produces balanced difficulty curves and diversity across 3 flagship scenarios', () => {
  const mc = runScenarioMonteCarloSuite({
    scenarios: CAMPAIGN_SCENARIOS,
    initialNaibates: INITIAL_NAIBATES,
    runsPerScenario: 300,
    maxTurns: 12,
    seed: 18450706
  });
  assert.equal(mc.scenariosTested, 3);
  assert.equal(mc.uniqueOrdersUsed, 25);
  assert.ok(mc.uniqueDilemmasTriggered >= 24);
  assert.equal(mc.difficultyOrderingOk, true);
  assert.equal(mc.varianceOk, true);
});

// ============================================================================
// СПРИНТ 8 (ФАЗА 4 / GATE 4): 3-СЛОЙНЫЙ АДАПТИВНЫЙ ЗВУК, ФОЛИ И GAME FEEL
// ============================================================================
test('59. ADAPTIVE_MUSIC_LAYERS exposes all 3 Caucasian score layers (Council, March, Battle) with ascending BPM', () => {
  assert.equal(ADAPTIVE_MUSIC_LAYERS.length, 3);
  assert.deepEqual(
    ADAPTIVE_MUSIC_LAYERS.map((l) => l.id),
    ['council', 'march', 'battle']
  );
  assert.ok(ADAPTIVE_MUSIC_LAYERS[0].bpm < ADAPTIVE_MUSIC_LAYERS[1].bpm);
  assert.ok(ADAPTIVE_MUSIC_LAYERS[1].bpm < ADAPTIVE_MUSIC_LAYERS[2].bpm);
});

test('60. resolveAdaptiveMusicState transitions cleanly from Council to March to Battle based on live tension', () => {
  const council = resolveAdaptiveMusicState({ activeTab: 'diplomacy', siegesCount: 0 });
  assert.equal(council.layer, 'council');
  assert.equal(council.stemWeights.council, 1.0);
  assert.equal(council.stemWeights.march, 0);
  assert.equal(council.stemWeights.battle, 0);

  const march = resolveAdaptiveMusicState({ activeTab: 'map', activeEnvoysCount: 1, siegesCount: 0 });
  assert.equal(march.layer, 'march');
  assert.equal(march.stemWeights.march, 1.0);
  assert.ok(march.stemWeights.council > 0);

  const battle = resolveAdaptiveMusicState({ activeTab: 'siege', hasTacticalEncounter: true });
  assert.equal(battle.layer, 'battle');
  assert.equal(battle.stemWeights.battle, 1.0);
  assert.ok(battle.stemWeights.march > 0);
});

test('61. resolveAdaptiveMusicState honors manual mixer layer override cleanly', () => {
  const forced = resolveAdaptiveMusicState({ activeTab: 'diplomacy', overrideLayer: 'battle' });
  assert.equal(forced.layer, 'battle');
  assert.equal(forced.isOverridden, true);
  assert.equal(forced.stemWeights.battle, 1.0);
});

test('62. computeBusGains enforces mute, musicEnabled toggle, and independent 4-bus scaling', () => {
  const muted = computeBusGains(DEFAULT_AUDIO_MIXER_CONFIG, false);
  assert.deepEqual(muted, { master: 0, music: 0, sfx: 0, ambient: 0 });

  const noMusic = computeBusGains({ ...DEFAULT_AUDIO_MIXER_CONFIG, musicEnabled: false }, true);
  assert.equal(noMusic.music, 0);
  assert.ok(noMusic.sfx > 0);
  assert.ok(noMusic.ambient > 0);

  const full = computeBusGains({ masterVolume: 1.0, musicVolume: 0.6, sfxVolume: 0.8, ambientVolume: 0.5, musicEnabled: true }, true);
  assert.equal(full.music, 0.6);
  assert.equal(full.sfx, 0.8);
  assert.equal(full.ambient, 0.5);
});

test('63. loadAudioMixerConfig and saveAudioMixerConfig persist and normalize values safely', () => {
  const storage = createMemoryStorage();
  const saved = saveAudioMixerConfig(
    { masterVolume: 9.9, musicVolume: -2, sfxVolume: 1.1, musicLayerOverride: 'march', hapticsEnabled: false },
    storage
  );
  assert.equal(saved.masterVolume, 1.5);
  assert.equal(saved.musicVolume, 0);
  assert.equal(saved.sfxVolume, 1.1);
  assert.equal(saved.musicLayerOverride, 'march');
  assert.equal(saved.hapticsEnabled, false);

  const loaded = loadAudioMixerConfig(storage);
  assert.deepEqual(loaded, saved);
  assert.ok(storage.getItem(AUDIO_MIXER_STORAGE_KEY));

  const badOverride = normalizeAudioMixerConfig({ musicLayerOverride: 'invalid' });
  assert.equal(badOverride.musicLayerOverride, 'auto');
});

test('64. FOLEY_SOUNDBOARD_CATALOG covers all signature historical Caucasus foley cues', () => {
  const ids = new Set(FOLEY_SOUNDBOARD_CATALOG.map((f) => f.id));
  assert.ok(FOLEY_SOUNDBOARD_CATALOG.length >= 14);
  ['seal', 'silver_chime', 'gallop', 'cannon', 'cannon_echo', 'rifle', 'blade', 'horn', 'basin_ping', 'ui_tick'].forEach(
    (reqId) => assert.ok(ids.has(reqId), `Missing foley id ${reqId}`)
  );
});

test('65. resolveTactileCueForAction maps strategic actions to instant sound and visual micro-feedback', () => {
  const cannon = resolveTactileCueForAction('cannon_salvo');
  assert.equal(cannon.soundId, 'cannon');
  assert.equal(cannon.shakeClass, 'hud-map-shake-heavy');

  const award = resolveTactileCueForAction('order_award');
  assert.equal(award.soundId, 'silver_chime');
  assert.equal(award.flashClass, 'hud-silver-flash');

  const seal = resolveTactileCueForAction('seal_decree');
  assert.equal(seal.soundId, 'seal');
  assert.equal(seal.flashClass, 'hud-seal-stamp');
});

test('66. Adaptive music & tactile resolution executes well under Gate 4 50ms latency budget', () => {
  const t0 = performance.now();
  for (let i = 0; i < 200; i += 1) {
    resolveAdaptiveMusicState({ activeTab: i % 2 === 0 ? 'map' : 'siege', siegesCount: i % 3 });
    resolveTactileCueForAction(i % 2 === 0 ? 'order_award' : 'cannon_salvo');
  }
  const avgMs = (performance.now() - t0) / 200;
  assert.ok(avgMs < 1.0, `Expected <1ms per decision, got ${avgMs}`);
});

// ============================================================================
// СПРИНТ 9 (ФАЗА 5): ИНФРАСТРУКТУРА «СЛЕПЫХ» ПЛЕЙТЕСТОВ ВОЛН 1–2 И ВОРОНКА 5 ХОДОВ
// ============================================================================
test('67. FIRST_5_TURNS_MILESTONES and FEEDBACK_CATEGORIES define complete blind playtest taxonomy', () => {
  assert.equal(FIRST_5_TURNS_MILESTONES.length, 5);
  assert.equal(FEEDBACK_CATEGORIES.length, 4);
  assert.ok(FEEDBACK_CATEGORIES.some((c) => c.id === 'bug'));
  assert.ok(FEEDBACK_CATEGORIES.some((c) => c.id === 'ux_clarity'));
});

test('68. computeFirst5TurnsFunnel tracks step-by-step progress from Turn 1 to Turn 5 milestone', () => {
  const fresh = computeFirst5TurnsFunnel({ turn: 1, sessionStartMs: 1000, nowMs: 19000 });
  assert.equal(fresh.completedCount, 0);
  assert.equal(fresh.reachedTurn5, false);
  assert.equal(fresh.progressPct, 0);
  assert.equal(fresh.sessionDurationSec, 18);

  const mid = computeFirst5TurnsFunnel({
    turn: 2,
    reconActivated: true,
    envoysSentCount: 1,
    resolvedDilemmasCount: 1,
    sessionStartMs: 1000,
    nowMs: 301000
  });
  assert.equal(mid.completedCount, 4);
  assert.equal(mid.reachedTurn5, false);
  assert.equal(mid.sessionDurationMin, 5);

  const complete = computeFirst5TurnsFunnel({
    turn: 5,
    reconActivated: true,
    envoysSentCount: 2,
    ordersAwardedCount: 1
  });
  assert.equal(complete.completedCount, 5);
  assert.equal(complete.reachedTurn5, true);
  assert.equal(complete.allOnboardingDone, true);
  assert.equal(complete.progressPct, 100);
});

test('69. buildPlaytestBugReportSnapshot captures full diagnostic state without PII', () => {
  const funnel = computeFirst5TurnsFunnel({ turn: 3, reconActivated: true, envoysSentCount: 1 });
  const snap = buildPlaytestBugReportSnapshot({
    category: 'ux_clarity',
    severity: 'major',
    summary: 'Не сразу заметил контрмину под Чохом',
    details: 'Хотелось бы более яркую стрелку',
    ratingClarity: 4,
    ratingFun: 5,
    lang: 'ru',
    activeScenarioId: 'camp_1847',
    turn: 3,
    resources: { gunpowder: 140, provisions: 980, silver: 410, authority: 82 },
    naibates: INITIAL_NAIBATES,
    delayedConsequences: [{ id: 'e1', dueTurn: 5 }],
    resolvedPacketIds: ['dil_01_kubachi_silver', 'dil_02_pirogov_salty'],
    funnel,
    lastActionLatencyMs: 2.4,
    recentErrors: []
  });
  assert.equal(snap.buildVersion, PLAYTEST_BUILD_TAG);
  assert.equal(snap.category, 'ux_clarity');
  assert.equal(snap.context.scenarioId, 'camp_1847');
  assert.equal(snap.context.dilemmasResolved, 2);
  assert.equal(snap.context.delayedEchoesQueued, 1);
  assert.equal(snap.context.runtimeErrorsCount, 0);
  assert.equal(snap.ratings.first5MinClarity, 4);
  assert.equal(snap.ratings.funAndImmersion, 5);
});

test('70. formatPlaytestReportMarkdown and buildGitHubIssuePrefillUrl generate valid shareable GitHub Issue URLs', () => {
  const snap = buildPlaytestBugReportSnapshot({
    category: 'bug',
    severity: 'blocker',
    summary: 'Тестовый репорт',
    activeScenarioId: 'camp_1845',
    turn: 4,
    resources: { gunpowder: 150, provisions: 1200, silver: 500, authority: 85 }
  });
  const md = formatPlaytestReportMarkdown(snap);
  assert.ok(md.includes('camp_1845'));
  assert.ok(md.includes('Runtime JS Errors: `0`'));
  const url = buildGitHubIssuePrefillUrl(snap);
  assert.ok(url.startsWith('https://github.com/AliBegov/imamat-divan-khana-/issues/new?'));
  assert.ok(url.includes('labels=bug'));
  assert.ok(url.length < 4000);
});

test('71. saveLocalFeedbackReport and loadLocalFeedbackReports persist tester notes cleanly in storage', () => {
  const storage = createMemoryStorage();
  const r1 = buildPlaytestBugReportSnapshot({ category: 'idea', summary: 'Добавить шорткат на разведку' });
  const r2 = buildPlaytestBugReportSnapshot({ category: 'balance', summary: 'Ахульго напряжённое и классное' });
  saveLocalFeedbackReport(r1, storage);
  const after = saveLocalFeedbackReport(r2, storage);
  assert.equal(after.length, 2);
  const loaded = loadLocalFeedbackReports(storage);
  assert.equal(loaded[0].summary, 'Ахульго напряжённое и классное');
  assert.equal(loaded[1].summary, 'Добавить шорткат на разведку');
});

test('72. evaluateWaveReadiness computes Gate 5 KPIs (Turn 5 rate, blockers, clarity & fun averages)', () => {
  const reports = [
    buildPlaytestBugReportSnapshot({
      severity: 'minor',
      ratingClarity: 5,
      ratingFun: 5,
      funnel: { completedCount: 5, totalCount: 5, reachedTurn5: true, sessionDurationMin: 28 }
    }),
    buildPlaytestBugReportSnapshot({
      severity: 'minor',
      ratingClarity: 4,
      ratingFun: 5,
      funnel: { completedCount: 5, totalCount: 5, reachedTurn5: true, sessionDurationMin: 32 }
    }),
    buildPlaytestBugReportSnapshot({
      severity: 'minor',
      ratingClarity: 3,
      ratingFun: 4,
      funnel: { completedCount: 3, totalCount: 5, reachedTurn5: false, sessionDurationMin: 18 }
    })
  ];
  const kpi = evaluateWaveReadiness(reports);
  assert.equal(kpi.totalReports, 3);
  assert.equal(kpi.blockerCount, 0);
  assert.equal(kpi.turn5CompletionPct, 66.7);
  assert.equal(kpi.avgClarity, 4);
  assert.equal(kpi.avgFun, 4.67);
  assert.equal(kpi.avgSessionMin, 26);
});

test('73. buildPlaytestBugReportSnapshot captures runtime JS error stack entries capped to last 5', () => {
  const errs = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7'];
  const snap = buildPlaytestBugReportSnapshot({ recentErrors: errs });
  assert.equal(snap.context.runtimeErrorsCount, 7);
  assert.equal(snap.context.recentErrors.length, 5);
  assert.equal(snap.context.recentErrors[4], 'e7');
});

test('74. computeFirst5TurnsFunnel handles missing or zero session timestamps safely', () => {
  const safe = computeFirst5TurnsFunnel({ turn: 1, sessionStartMs: 0, nowMs: 5000 });
  assert.equal(safe.sessionDurationSec, 0);
  assert.equal(safe.sessionDurationMin, 0);
  assert.ok(safe.nextHintRu.length > 10 && safe.nextHintEn.length > 10);
});

// ============================================================================
// СПРИНТ 10 (ФАЗА 5 / GATE 5): АУДИТ RU/EN ЛОКАЛИЗАЦИИ И МАТРИЦА РАЗРЕШЕНИЙ
// ============================================================================
test('75. TARGET_RESOLUTION_MATRIX covers Steam Deck 1280x800 through 4K UHD 3840x2160', () => {
  assert.equal(TARGET_RESOLUTION_MATRIX.length, 5);
  assert.equal(TARGET_RESOLUTION_MATRIX[0].width, 1280);
  assert.equal(TARGET_RESOLUTION_MATRIX[0].height, 800);
  assert.equal(TARGET_RESOLUTION_MATRIX[4].width, 3840);
  assert.equal(TARGET_RESOLUTION_MATRIX[4].height, 2160);
  for (let i = 1; i < TARGET_RESOLUTION_MATRIX.length; i += 1) {
    assert.ok(TARGET_RESOLUTION_MATRIX[i].width > TARGET_RESOLUTION_MATRIX[i - 1].width);
    assert.ok(TARGET_RESOLUTION_MATRIX[i].minCanvasWidth >= TARGET_RESOLUTION_MATRIX[i - 1].minCanvasWidth);
  }
});

test('76. detectCyrillicLeaksInEnglishText flags leaked Russian words while allowing language switcher labels', () => {
  const clean = detectCyrillicLeaksInEnglishText('Imamat: Divan-Khana\nTurn 1 • Jul\nРусский\nFeedback\n2.4 ms');
  assert.equal(clean.ok, true);
  assert.equal(clean.leakCount, 0);

  const dirty = detectCyrillicLeaksInEnglishText('Combat HQ\nАул Салты (Осада)\n2.4 мс\nDefender Morale');
  assert.equal(dirty.ok, false);
  assert.equal(dirty.leakCount, 2);
  assert.ok(dirty.leakedLines.some((l) => l.includes('Аул Салты')));
  assert.ok(dirty.leakedLines.some((l) => l.includes('2.4 мс')));
});

test('77. auditBilingualDataCatalog verifies 100% EN translations across scenarios, Imperial generals, and naibates', () => {
  const scenAudit = auditBilingualDataCatalog(CAMPAIGN_SCENARIOS, [
    ['yearLabel', 'yearLabelEn'],
    ['subtitle', 'subtitleEn'],
    ['goalDesc', 'goalDescEn']
  ]);
  assert.equal(scenAudit.ok, true, `Scenario EN issues: ${JSON.stringify(scenAudit)}`);

  const genAudit = auditBilingualDataCatalog(IMPERIAL_GENERALS, [
    ['shortLabelRu', 'shortLabelEn'],
    ['name', 'nameEn'],
    ['role', 'roleEn'],
    ['doctrineName', 'doctrineNameEn'],
    ['desc', 'descEn']
  ]);
  assert.equal(genAudit.ok, true, `Generals EN issues: ${JSON.stringify(genAudit)}`);

  const naibAudit = auditBilingualDataCatalog(INITIAL_NAIBATES, [
    ['name', 'nameEn'],
    ['region', 'regionEn'],
    ['naibName', 'naibNameEn'],
    ['naibTitle', 'naibTitleEn'],
    ['bio', 'bioEn']
  ]);
  assert.equal(naibAudit.ok, true, `Naibates EN issues: ${JSON.stringify(naibAudit)}`);
});

test('78. auditBilingualDataCatalog verifies 100% EN coverage across 25 Kubachi orders, 32 dilemmas, audio & playtest catalogs', () => {
  const ordersAudit = auditBilingualDataCatalog(KUBACHI_25_ORDERS_CATALOG, [
    ['name', 'nameEn'],
    ['metalRu', 'metalEn'],
    ['arabicMotto', 'arabicMottoEn'],
    ['shape', 'shapeEn'],
    ['perkRu', 'perkEn']
  ]);
  assert.equal(ordersAudit.ok, true, `Orders EN issues: ${JSON.stringify(ordersAudit)}`);

  const dilAudit = auditBilingualDataCatalog(HISTORICAL_DILEMMAS_32, [
    ['senderRu', 'senderEn'],
    ['urgencyRu', 'urgencyEn'],
    ['titleRu', 'titleEn'],
    ['descRu', 'descEn']
  ]);
  assert.equal(dilAudit.ok, true, `Dilemmas EN issues: ${JSON.stringify(dilAudit)}`);

  const musicAudit = auditBilingualDataCatalog(ADAPTIVE_MUSIC_LAYERS, [
    ['nameRu', 'nameEn'],
    ['shortRu', 'shortEn'],
    ['scaleRu', 'scaleEn'],
    ['descRu', 'descEn']
  ]);
  assert.equal(musicAudit.ok, true, `Music EN issues: ${JSON.stringify(musicAudit)}`);

  const foleyAudit = auditBilingualDataCatalog(FOLEY_SOUNDBOARD_CATALOG, [['labelRu', 'labelEn']]);
  assert.equal(foleyAudit.ok, true, `Foley EN issues: ${JSON.stringify(foleyAudit)}`);

  const funnelAudit = auditBilingualDataCatalog(FIRST_5_TURNS_MILESTONES, [
    ['shortRu', 'shortEn'],
    ['hintRu', 'hintEn']
  ]);
  assert.equal(funnelAudit.ok, true, `Funnel EN issues: ${JSON.stringify(funnelAudit)}`);

  const catAudit = auditBilingualDataCatalog(FEEDBACK_CATEGORIES, [['labelRu', 'labelEn']]);
  assert.equal(catAudit.ok, true, `Feedback categories EN issues: ${JSON.stringify(catAudit)}`);
});

test('79. evaluateResolutionMatrixGate5 enforces 0px overflow and compact header budgets from Steam Deck to 4K', () => {
  const passEval = evaluateResolutionMatrixGate5([
    { id: 'steam_deck', innerWidth: 1280, overflowX: 0, headerHeight: 76, canvasWidth: 860 },
    { id: 'laptop_1440', innerWidth: 1440, overflowX: 0, headerHeight: 75, canvasWidth: 960 },
    { id: 'macbook_1540', innerWidth: 1540, overflowX: 0, headerHeight: 75, canvasWidth: 1030 },
    { id: 'full_hd', innerWidth: 1920, overflowX: 0, headerHeight: 75, canvasWidth: 1240 },
    { id: 'uhd_4k', innerWidth: 3840, overflowX: 0, headerHeight: 75, canvasWidth: 1240 }
  ]);
  assert.equal(passEval.pass, true);
  assert.equal(passEval.failures.length, 0);

  const failEval = evaluateResolutionMatrixGate5([
    { id: 'steam_deck', innerWidth: 1280, overflowX: 12, headerHeight: 111, canvasWidth: 680 }
  ]);
  assert.equal(failEval.pass, false);
  assert.equal(failEval.failures.length, 3);
});

test('80. localizeLogEntry resolves bilingual siege/ambush log objects cleanly in RU and EN', () => {
  const bilingual = { ru: 'День 14-й осады', en: 'Siege Day 14' };
  const tRu = (ru) => ru;
  const tEn = (_ru, en) => en;
  assert.equal(localizeLogEntry(bilingual, tRu), 'День 14-й осады');
  assert.equal(localizeLogEntry(bilingual, tEn), 'Siege Day 14');
  assert.equal(localizeLogEntry('Plain fallback', tEn), 'Plain fallback');
  assert.equal(localizeLogEntry(null, tEn), '');
});

// ============================================================================
// СПРИНТ 11 (ФАЗА 6): STEAM-УПАКОВКА MAC/WIN, STEAMWORKS SDK И СТРАНИЦА STEAM
// ============================================================================
test('81. detectSteamRuntimeEnvironment distinguishes Steamworks Electron, Desktop Cloud Mirror, macOS App & Web', () => {
  const web = detectSteamRuntimeEnvironment({});
  assert.equal(web.mode, 'web_standalone');
  assert.equal(web.connected, false);
  assert.equal(web.appId, STEAM_APP_ID);

  const mac = detectSteamRuntimeEnvironment({ imamatSteamBridge: { mode: 'macos_native_app' } });
  assert.equal(mac.mode, 'macos_native_app');
  assert.equal(mac.cloudEnabled, true);

  const steam = detectSteamRuntimeEnvironment({
    imamatSteamBridge: { mode: 'steamworks', appId: 3481840, personaName: 'Shamil1845', overlayAvailable: true }
  });
  assert.equal(steam.mode, 'steamworks_electron');
  assert.equal(steam.connected, true);
  assert.equal(steam.overlayAvailable, true);
  assert.equal(steam.personaName, 'Shamil1845');
});

test('82. buildSteamRichPresence formats localized RU and EN presence for Divan-Khana and 3D Tactical Battles', () => {
  const mapRu = buildSteamRichPresence({
    activeScenarioId: 'camp_1847',
    turn: 5,
    authority: 82,
    underSiegeCount: 2,
    activeTab: 'map',
    lang: 'ru'
  });
  assert.equal(mapRu.steamDisplayKey, '#Status_DivanKhana');
  assert.ok(mapRu.text.includes('Салты и Чох 1847') && mapRu.text.includes('Ход 5') && mapRu.text.includes('Осад: 2'));

  const battleEn = buildSteamRichPresence({
    activeScenarioId: 'camp_1845',
    turn: 3,
    authority: 79,
    activeTab: 'siege',
    lang: 'en'
  });
  assert.equal(battleEn.steamDisplayKey, '#Status_TacticalBattle');
  assert.ok(battleEn.text.includes('Dargo 1845') && battleEn.text.includes('3D Tactical Battle'));
});

test('83. syncAchievementsToSteam deduplicates synced unlocks and pushes newly earned IDs to native Steamworks bridge', () => {
  const storage = createMemoryStorage();
  const pushed = [];
  const fakeBridge = {
    mode: 'steamworks',
    unlockAchievement: (id) => pushed.push(id)
  };
  const achs = [
    { id: 'ACH_BISCUIT_EXPEDITION_1845', titleRu: 'Сухарная', titleEn: 'Biscuit', unlocked: true },
    { id: 'ACH_COPPER_BASIN_SAFAROV', titleRu: 'Таз', titleEn: 'Basin', unlocked: false }
  ];

  const first = syncAchievementsToSteam(achs, { bridge: fakeBridge, storage });
  assert.equal(first.newlyUnlocked.length, 1);
  assert.deepEqual(pushed, ['ACH_BISCUIT_EXPEDITION_1845']);

  const second = syncAchievementsToSteam(achs, { bridge: fakeBridge, storage });
  assert.equal(second.newlyUnlocked.length, 0);
  assert.equal(second.totalSynced, 1);
  assert.equal(pushed.length, 1);

  achs[1].unlocked = true;
  const third = syncAchievementsToSteam(achs, { bridge: fakeBridge, storage });
  assert.equal(third.newlyUnlocked.length, 1);
  assert.equal(third.totalSynced, 2);
  assert.deepEqual(pushed, ['ACH_BISCUIT_EXPEDITION_1845', 'ACH_COPPER_BASIN_SAFAROV']);
});

test('84. syncSaveToSteamCloud writes .imamat-save via bridge, updates manifest, and tracks Steam Cloud quota', () => {
  const storage = createMemoryStorage();
  const written = [];
  const fakeBridge = {
    mode: 'macos_native_app',
    writeCloudSave: (filename, json) => written.push({ filename, len: json.length })
  };
  const payload = buildCampaignSavePayload({
    turn: 6,
    activeScenarioId: 'camp_1845',
    resources: { gunpowder: 180, provisions: 1200, silver: 540, authority: 85, ottomanSupport: 44 },
    naibates: INITIAL_NAIBATES
  });

  const res = syncSaveToSteamCloud('imamat_save_slot_1', payload, { bridge: fakeBridge, storage });
  assert.equal(res.ok, true);
  assert.equal(res.filename, 'imamat_save_slot_1.imamat-save');
  assert.equal(res.transport, 'macos_native_app');
  assert.ok(res.bytes > 200);
  assert.equal(written.length, 1);

  const manifest = loadSteamCloudManifest(storage);
  assert.equal(manifest.slots.imamat_save_slot_1.turn, 6);
  assert.equal(manifest.totalBytes, res.bytes);
});

test('85. syncSaveToSteamCloud rejects oversized or invalid payloads safely', () => {
  assert.equal(syncSaveToSteamCloud('', null).ok, false);
  const giant = { turn: 1, blob: 'x'.repeat(STEAM_CLOUD_MAX_SLOT_BYTES + 100) };
  const over = syncSaveToSteamCloud('slot_over', giant, { bridge: null, storage: createMemoryStorage() });
  assert.equal(over.ok, false);
  assert.equal(over.reason, 'slot_exceeds_limit');
});

test('86. resolveCloudSaveConflict deterministically chooses newer timestamp or higher campaign turn', () => {
  const older = { turn: 4, savedIso: '2026-11-27T10:00:00.000Z' };
  const newer = { turn: 5, savedIso: '2026-11-27T11:30:00.000Z' };
  assert.equal(resolveCloudSaveConflict(older, newer).winner, 'cloud');
  assert.equal(resolveCloudSaveConflict(newer, older).winner, 'local');

  const sameTsLow = { turn: 3, savedIso: '2026-11-27T12:00:00.000Z' };
  const sameTsHigh = { turn: 7, savedIso: '2026-11-27T12:00:00.000Z' };
  assert.equal(resolveCloudSaveConflict(sameTsLow, sameTsHigh).winner, 'cloud');
  assert.equal(resolveCloudSaveConflict(sameTsHigh, sameTsHigh).winner, 'equal');
});

test('87. triggerSteamOverlay activates Steamworks overlay when connected and returns clean RU/EN fallback on web', () => {
  const called = [];
  const openRes = triggerSteamOverlay('Achievements', {
    bridge: { openSteamOverlay: (t) => { called.push(t); return true; } }
  });
  assert.equal(openRes.opened, true);
  assert.deepEqual(called, ['Achievements']);

  const webRes = triggerSteamOverlay('Store', { bridge: null });
  assert.equal(webRes.opened, false);
  assert.ok(webRes.hintRu.includes('Shift+Tab') && webRes.hintEn.includes('Shift+Tab'));
});

test('88. validateSteamCapsuleManifest verifies exact pixel dimensions of all 7 Valve Steam Store capsules', () => {
  const validList = STEAM_STORE_CAPSULE_SPECS.map((s) => ({
    id: s.id,
    width: s.width,
    height: s.height
  }));
  const pass = validateSteamCapsuleManifest(validList);
  assert.equal(pass.pass, true);
  assert.equal(pass.checkedCount, 7);

  const badList = validList.slice(0, 6).map((c) => (c.id === 'header_capsule' ? { ...c, width: 460 } : c));
  const fail = validateSteamCapsuleManifest(badList);
  assert.equal(fail.pass, false);
  assert.ok(fail.missing.includes('library_logo'));
  assert.ok(fail.wrongDimensions.some((e) => e.includes('header_capsule')));
});

// ============================================================================
// СПРИНТ 12 (ФАЗА 6 / QUALITY GATE 6): STEAM NEXT FEST DEMO -> РЕЛИЗ v1.0
// ============================================================================
test('89. NEXT_FEST_DEMO_CONFIG defines Dargo 1845 8-turn playable demo & wishlist KPI targets', () => {
  assert.equal(NEXT_FEST_DEMO_CONFIG.scenarioId, 'camp_1845');
  assert.equal(NEXT_FEST_DEMO_CONFIG.maxTurns, 8);
  assert.equal(NEXT_FEST_DEMO_CONFIG.demoAppId, 3481850);
  assert.equal(NEXT_FEST_DEMO_CONFIG.releaseVersion, '1.0.0');
  assert.ok(NEXT_FEST_DEMO_CONFIG.wishlistTargetMin >= 5000);
  assert.ok(NEXT_FEST_DEMO_CONFIG.positiveRatingTargetPct >= 85);
});

test('90. detectNextFestDemoMode activates cleanly via URL query flags or Steam Demo AppID 3481850', () => {
  assert.equal(detectNextFestDemoMode('?demo=nextfest', null), true);
  assert.equal(detectNextFestDemoMode('?lang=en&mode=demo', null), true);
  assert.equal(detectNextFestDemoMode('', 3481850), true);
  assert.equal(detectNextFestDemoMode('', 3481840), false);
  assert.equal(detectNextFestDemoMode('?lang=en', null), false);
});

test('91. evaluateNextFestDemoProgress tracks 8-turn cap, 4 milestones, and S/A/B/C commander grade', () => {
  const start = evaluateNextFestDemoProgress({ demoActive: true, turn: 1, authority: 86, naibates: INITIAL_NAIBATES });
  assert.equal(start.demoComplete, false);
  assert.equal(start.turnsRemaining, 8);
  assert.equal(start.totalMilestones, 4);

  const triumph = evaluateNextFestDemoProgress({
    demoActive: true,
    turn: 9,
    ambushCompleted: true,
    envoysSentCount: 5,
    ordersAwardedCount: 2,
    resolvedDilemmasCount: 2,
    authority: 92,
    naibates: INITIAL_NAIBATES.map((n) => ({ ...n, underSiege: false })),
    unlockedAchievementsCount: 7
  });
  assert.equal(triumph.demoComplete, true);
  assert.equal(triumph.clampedTurn, 8);
  assert.equal(triumph.completedMilestones, 4);
  assert.equal(triumph.commanderGrade, 'S');
  assert.ok(triumph.finalScore >= 85);
  assert.equal(triumph.rankTitleEn, 'Mudir of the Dargo Victory');
});

test('92. evaluateNextFestDemoProgress grades lower scores cleanly into A, B, and C tiers', () => {
  const gradeA = evaluateNextFestDemoProgress({
    demoActive: true,
    turn: 8,
    ambushCompleted: true,
    authority: 72,
    ordersAwardedCount: 1,
    naibates: INITIAL_NAIBATES
  });
  assert.equal(gradeA.commanderGrade, 'A');

  const gradeC = evaluateNextFestDemoProgress({
    demoActive: true,
    turn: 2,
    ambushCompleted: false,
    authority: 40,
    naibates: INITIAL_NAIBATES
  });
  assert.equal(gradeC.commanderGrade, 'C');
});

test('93. tagDemoSaveForFullVersionCarryOver tags .imamat-save for lossless migration into full v1.0', () => {
  const base = buildCampaignSavePayload({
    turn: 8,
    activeScenarioId: 'camp_1845',
    resources: { gunpowder: 175, provisions: 1120, silver: 590, authority: 88, ottomanSupport: 46 },
    naibates: INITIAL_NAIBATES
  });
  const tagged = tagDemoSaveForFullVersionCarryOver(base, new Date('2026-11-28T00:00:00.000Z'));
  assert.equal(tagged.demoCarryOver, true);
  assert.equal(tagged.carryOverCompatibleWith, 'v1.0');
  assert.equal(tagged.demoSource, 'steam_next_fest_dargo_1845_8turns');

  // Must pass canonical saveSystem v2 validator seamlessly!
  const migrated = validateAndMigrateSavePayload(serializeImamatSaveFile(tagged));
  assert.equal(migrated.ok, true);
  assert.equal(migrated.data.turn, 8);
  assert.equal(migrated.data.demoCarryOver, true);
});

test('94. evaluateGate6LaunchReadiness passes all 12 criteria when v1.0 launch conditions are met', () => {
  const pass = evaluateGate6LaunchReadiness({
    unitTestsPassed: 96,
    unitTestsTotal: 96,
    eslintErrors: 0,
    chromeJsErrors: 0,
    enCyrillicLeaks: 0,
    resolutionMatrixPass: true,
    steamCapsulesValid: true,
    steamVdfsReady: true,
    desktopMacReady: true,
    desktopWinReady: true,
    trailer60sReady: true,
    nextFestDemoReady: true,
    creatorKitReady: true
  });
  assert.equal(pass.pass, true);
  assert.equal(pass.passedCount, 12);
  assert.equal(pass.totalCount, 12);
  assert.equal(pass.verdict, 'GATE_6_PASS_V1_LAUNCH_READY');
});

test('95. evaluateGate6LaunchReadiness blocks v1.0 launch verdict on any single failing quality criterion', () => {
  const fail = evaluateGate6LaunchReadiness({
    unitTestsPassed: 95,
    unitTestsTotal: 96,
    eslintErrors: 0,
    chromeJsErrors: 0,
    enCyrillicLeaks: 1,
    resolutionMatrixPass: true,
    steamCapsulesValid: true,
    steamVdfsReady: true,
    desktopMacReady: true,
    desktopWinReady: true,
    trailer60sReady: true,
    nextFestDemoReady: true,
    creatorKitReady: true
  });
  assert.equal(fail.pass, false);
  assert.equal(fail.passedCount, 10);
  assert.equal(fail.verdict, 'GATE_6_INCOMPLETE');
});

test('96. Next Fest Demo bilingual labels and Gate 6 check items contain zero Cyrillic leaks in English', () => {
  const prog = evaluateNextFestDemoProgress({ demoActive: true, turn: 8, ambushCompleted: true, authority: 90 });
  const gate6 = evaluateGate6LaunchReadiness({ unitTestsPassed: 96, unitTestsTotal: 96 });
  const enBundle = [
    NEXT_FEST_DEMO_CONFIG.scenarioTitleEn,
    NEXT_FEST_DEMO_CONFIG.includedAmbushTitleEn,
    prog.rankTitleEn,
    ...prog.milestones.map((m) => m.labelEn),
    ...gate6.checks.map((c) => c.labelEn)
  ].join('\n');
  const audit = detectCyrillicLeaksInEnglishText(enBundle);
  assert.equal(audit.ok, true, `EN leaks in Next Fest Demo: ${JSON.stringify(audit.leakedLines)}`);
});

test('97. computeOttomanLogisticsBreakdown models blockade asymmetry (gold > munitions), Crimean War window and political friction', () => {
  const blockade = computeOttomanLogisticsBreakdown({
    ottomanSupport: 78,
    activeScenarioId: 'camp_1845',
    activeEpisodeId: 'ep_1845_dargo',
    isWinterClimate: false,
    naibates: INITIAL_NAIBATES
  });
  const crimean = computeOttomanLogisticsBreakdown({
    ottomanSupport: 92,
    activeScenarioId: 'camp_1853',
    activeEpisodeId: 'ep_1853_crimean_michik',
    isWinterClimate: false,
    naibates: INITIAL_NAIBATES
  });
  const winter = computeOttomanLogisticsBreakdown({
    ottomanSupport: 78,
    activeScenarioId: 'camp_1845',
    activeEpisodeId: 'ep_1845_dargo',
    isWinterClimate: true,
    naibates: INITIAL_NAIBATES
  });
  assert.ok(blockade.goldDeliveryPct > blockade.munitionsDeliveryPct);
  assert.ok(blockade.munitionsDeliveryPct <= 40);
  assert.ok(blockade.secondFrontReliefPct <= 14);
  assert.equal(blockade.politicalFrictionStress, 2);
  assert.ok(crimean.munitionsDeliveryPct > blockade.munitionsDeliveryPct + 15);
  assert.ok(crimean.secondFrontReliefPct >= 25);
  assert.equal(crimean.politicalFrictionStress, 4);
  assert.ok(winter.deliveredPowder < blockade.deliveredPowder);
});

test('98. computeBaseTurnEconomy accounts for army grain consumption, Ottoman deliveries and Shali breadbasket mitigation', () => {
  const shaliBesieged = INITIAL_NAIBATES.map((n) => (n.id === 'shali' ? { ...n, underSiege: true } : n));
  const shaliHeld = INITIAL_NAIBATES.map((n) => (n.id === 'shali' ? { ...n, underSiege: false } : n));
  const ecoBesieged = computeBaseTurnEconomy({
    nextTurnNum: 12,
    nizamModifiers: computeNizamModifiers([]),
    seasonClimate: { powderMod: 0, provisionsMod: 0, imperialPressureMod: 0 },
    naibates: shaliBesieged,
    ottomanSupport: 0
  });
  const ecoHeldOttoman = computeBaseTurnEconomy({
    nextTurnNum: 12,
    nizamModifiers: computeNizamModifiers([]),
    seasonClimate: { powderMod: 0, provisionsMod: 0, imperialPressureMod: 0 },
    naibates: shaliHeld,
    ottomanSupport: 80
  });
  assert.ok(ecoBesieged.armyProvisionsConsumption > 100);
  assert.equal(ecoBesieged.shaliBreadbasketHeld, false);
  assert.equal(ecoHeldOttoman.shaliBreadbasketHeld, true);
  assert.ok(ecoHeldOttoman.clearingGrainPenalty < ecoBesieged.clearingGrainPenalty);
  assert.ok(ecoHeldOttoman.silverDelta > ecoBesieged.silverDelta);
  assert.ok(ecoHeldOttoman.powderDelta > ecoBesieged.powderDelta);
});

test('99. Famine (<250 provisions) raises leader stress by +12 and reduces Naib order execution by -10%', () => {
  const fedStress = computeLeaderStress({
    naibates: INITIAL_NAIBATES,
    ottomanSupport: 40,
    stressReduction: 10,
    provisions: 900
  });
  const famineStress = computeLeaderStress({
    naibates: INITIAL_NAIBATES,
    ottomanSupport: 40,
    stressReduction: 10,
    provisions: 120
  });
  assert.equal(fedStress.isFamine, false);
  assert.equal(famineStress.isFamine, true);
  assert.equal(famineStress.famineStressPenalty, 12);
  assert.equal(famineStress.totalStress - fedStress.totalStress, 12);

  const fedOrder = computeOrderExecutionBreakdown({
    naibate: INITIAL_NAIBATES[0],
    nizamModifiers: computeNizamModifiers([]),
    attachedSilver: 30,
    attachedPowder: 15,
    isFamine: false
  });
  const famineOrder = computeOrderExecutionBreakdown({
    naibate: INITIAL_NAIBATES[0],
    nizamModifiers: computeNizamModifiers([]),
    attachedSilver: 30,
    attachedPowder: 15,
    isFamine: true
  });
  assert.equal(famineOrder.faminePenalty, 10);
  assert.equal(fedOrder.chance - famineOrder.chance, 10);
});

test('100. computeNextNaibatesState applies Ottoman second-front strike relief and famine pressure drift', () => {
  const baseStep = computeNextNaibatesState({
    naibates: INITIAL_NAIBATES,
    aiStrikeTargetId: 'karata',
    scaledStrikePressure: 20,
    nextTurnNum: 5,
    isFamine: false,
    secondFrontReliefPct: 0,
    rng: () => 0.5
  });
  const relievedStep = computeNextNaibatesState({
    naibates: INITIAL_NAIBATES,
    aiStrikeTargetId: 'karata',
    scaledStrikePressure: 20,
    nextTurnNum: 5,
    isFamine: false,
    secondFrontReliefPct: 30,
    rng: () => 0.5
  });
  const famineStep = computeNextNaibatesState({
    naibates: INITIAL_NAIBATES,
    aiStrikeTargetId: 'karata',
    scaledStrikePressure: 20,
    nextTurnNum: 5,
    isFamine: true,
    secondFrontReliefPct: 0,
    rng: () => 0.5
  });
  const pBaseKarata = baseStep.nextNaibates.find((n) => n.id === 'karata').imperialPressure;
  const pRelievedKarata = relievedStep.nextNaibates.find((n) => n.id === 'karata').imperialPressure;
  const pBaseGunib = baseStep.nextNaibates.find((n) => n.id === 'gunib').imperialPressure;
  const pFamineGunib = famineStep.nextNaibates.find((n) => n.id === 'gunib').imperialPressure;
  assert.ok(pRelievedKarata < pBaseKarata);
  assert.ok(pFamineGunib > pBaseGunib);
});

test('101. Crimean Window opens on Turns 7-8 (March-September 1855) in 1845 campaign and closes on Turn 9 after Treaty of Paris', () => {
  const t1 = computeOttomanLogisticsBreakdown({ ottomanSupport: 65, activeScenarioId: 'camp_1845', turn: 1, naibates: INITIAL_NAIBATES });
  const t6 = computeOttomanLogisticsBreakdown({ ottomanSupport: 65, activeScenarioId: 'camp_1845', turn: 6, naibates: INITIAL_NAIBATES });
  const t7 = computeOttomanLogisticsBreakdown({ ottomanSupport: 65, activeScenarioId: 'camp_1845', turn: 7, naibates: INITIAL_NAIBATES });
  const t8 = computeOttomanLogisticsBreakdown({ ottomanSupport: 65, activeScenarioId: 'camp_1845', turn: 8, naibates: INITIAL_NAIBATES });
  const t9 = computeOttomanLogisticsBreakdown({ ottomanSupport: 65, activeScenarioId: 'camp_1845', turn: 9, naibates: INITIAL_NAIBATES });
  assert.equal(t1.isCrimeanWindow, false);
  assert.equal(t6.isCrimeanWindow, false);
  assert.equal(t7.isCrimeanWindow, true);
  assert.equal(t8.isCrimeanWindow, true);
  assert.equal(t9.isCrimeanWindow, false);
  assert.ok(t7.munitionsDeliveryPct > t1.munitionsDeliveryPct);
});

test('102. All 3 Crimean Window directives enforce authentic gains and trade-offs with 100% bilingual coverage', () => {
  assert.equal(CRIMEAN_WINDOW_DIRECTIVES.length, 3);
  const enAudit = auditBilingualDataCatalog(CRIMEAN_WINDOW_DIRECTIVES, [
    ['titleRu', 'titleEn'],
    ['shortRu', 'shortEn'],
    ['descRu', 'descEn'],
    ['prosRu', 'prosEn'],
    ['consRu', 'consEn']
  ]);
  assert.equal(enAudit.ok, true, `Crimean directives EN issues: ${JSON.stringify(enAudit)}`);

  const heldNaibates = INITIAL_NAIBATES.map((n) => (n.id === 'shali' ? { ...n, underSiege: false } : n));
  const base = computeOttomanLogisticsBreakdown({ ottomanSupport: 72, activeScenarioId: 'camp_1845', turn: 7, naibates: heldNaibates });
  const corridor = computeOttomanLogisticsBreakdown({ ottomanSupport: 72, activeScenarioId: 'camp_1845', turn: 7, crimeanDirective: 'black_sea_corridor', naibates: heldNaibates });
  const kakheti = computeOttomanLogisticsBreakdown({ ottomanSupport: 72, activeScenarioId: 'camp_1845', turn: 7, crimeanDirective: 'kakheti_tiflis_thrust', naibates: heldNaibates });
  const shali = computeOttomanLogisticsBreakdown({ ottomanSupport: 72, activeScenarioId: 'camp_1845', turn: 7, crimeanDirective: 'shali_fortress_rear', naibates: heldNaibates });

  assert.ok(corridor.munitionsDeliveryPct > base.munitionsDeliveryPct);
  assert.ok(corridor.politicalFrictionStress > base.politicalFrictionStress);
  assert.ok(kakheti.secondFrontReliefPct > base.secondFrontReliefPct);
  assert.equal(kakheti.directivePowderDelta, -18);
  assert.equal(kakheti.directiveProvisionsDelta, -45);
  assert.equal(shali.directiveProvisionsDelta, 85);
  assert.equal(shali.directiveStressDelta, -5);
  assert.ok(shali.secondFrontReliefPct < base.secondFrontReliefPct);
});

test('103. Save payload round-trips crimeanDirective cleanly across serialize and validate', () => {
  const payload = buildCampaignSavePayload({
    turn: 7,
    activeScenarioId: 'camp_1845',
    resources: { gunpowder: 180, provisions: 900, silver: 500, authority: 82, ottomanSupport: 64 },
    naibates: INITIAL_NAIBATES,
    nizams: [],
    courtCases: [],
    crises: [],
    crimeanDirective: 'shali_fortress_rear'
  });
  const json = serializeImamatSaveFile(payload);
  const migrated = validateAndMigrateSavePayload(json);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.data.crimeanDirective, 'shali_fortress_rear');
});

test('104. POST_CRIMEAN_LEGACIES (4 branches) & POST_CRIMEAN_ENDGAME_DILEMMAS (6 events) have 100% EN localization and valid 2-3 turn echoes', () => {
  const legacyList = Object.values(POST_CRIMEAN_LEGACIES);
  assert.equal(legacyList.length, 4);
  const legAudit = auditBilingualDataCatalog(legacyList, [
    ['titleRu', 'titleEn'],
    ['shortRu', 'shortEn'],
    ['descRu', 'descEn'],
    ['prosRu', 'prosEn'],
    ['consRu', 'consEn'],
    ['triumphEpilogueRu', 'triumphEpilogueEn'],
    ['lastStandEpilogueRu', 'lastStandEpilogueEn']
  ]);
  assert.equal(legAudit.ok, true, `Post-Crimean legacy EN issues: ${JSON.stringify(legAudit)}`);

  const previewAudit = auditBilingualDataCatalog(CRIMEAN_WINDOW_DIRECTIVES, [
    ['aftermathPreviewRu', 'aftermathPreviewEn']
  ]);
  assert.equal(previewAudit.ok, true, `Aftermath preview EN issues: ${JSON.stringify(previewAudit)}`);

  assert.equal(POST_CRIMEAN_ENDGAME_DILEMMAS.length, 6);
  const dilAudit = auditBilingualDataCatalog(POST_CRIMEAN_ENDGAME_DILEMMAS, [
    ['senderRu', 'senderEn'],
    ['urgencyRu', 'urgencyEn'],
    ['titleRu', 'titleEn'],
    ['descRu', 'descEn']
  ]);
  assert.equal(dilAudit.ok, true, `Endgame dilemma EN issues: ${JSON.stringify(dilAudit)}`);

  POST_CRIMEAN_ENDGAME_DILEMMAS.forEach((d) => {
    assert.ok(Array.isArray(d.choices) && d.choices.length >= 2);
    d.choices.forEach((ch) => {
      assert.equal(detectCyrillicLeaksInEnglishText(ch.labelEn).leakCount, 0, `Cyrillic leak in ${d.id}/${ch.id} labelEn`);
      assert.equal(detectCyrillicLeaksInEnglishText(ch.delayPreviewEn).leakCount, 0, `Cyrillic leak in ${d.id}/${ch.id} delayPreviewEn`);
      assert.ok(ch.delayedEffect && ch.delayedEffect.delayTurns >= 2 && ch.delayedEffect.delayTurns <= 3);
      assert.equal(detectCyrillicLeaksInEnglishText(ch.delayedEffect.titleEn).leakCount, 0);
      assert.equal(detectCyrillicLeaksInEnglishText(ch.delayedEffect.textEn).leakCount, 0);
    });
  });
});

test('105. computePostCrimeanAftermath activates on Turn 9+ (1856-1859) with balanced asymmetric branch trade-offs', () => {
  const pre = computePostCrimeanAftermath({ turn: 8, activeScenarioId: 'camp_1845', crimeanDirective: 'black_sea_corridor', shaliHeld: true });
  assert.equal(pre.isPostCrimeanEra, false);
  assert.equal(pre.powderDelta, 0);

  const cor = computePostCrimeanAftermath({ turn: 9, activeScenarioId: 'camp_1845', crimeanDirective: 'black_sea_corridor', shaliHeld: true });
  assert.equal(cor.isPostCrimeanEra, true);
  assert.equal(cor.legacyId, 'black_sea_corridor');
  assert.ok(cor.powderDelta > 0 && cor.strikePressurePctDelta < 0);
  assert.ok(cor.frictionDelta > 0 && cor.munitionsPctDelta < 0);

  const kakhEarly = computePostCrimeanAftermath({ turn: 10, activeScenarioId: 'camp_1845', crimeanDirective: 'kakheti_tiflis_thrust', shaliHeld: true });
  const kakhLate = computePostCrimeanAftermath({ turn: 14, activeScenarioId: 'camp_1845', crimeanDirective: 'kakheti_tiflis_thrust', shaliHeld: true });
  assert.ok(kakhEarly.strikePressurePctDelta < 0 && kakhEarly.silverDelta > 0);
  assert.equal(kakhLate.silverDelta, 0);
  assert.ok(kakhEarly.provisionsDelta < 0 && kakhEarly.stressDelta > 0);

  const shaliHeld = computePostCrimeanAftermath({ turn: 10, activeScenarioId: 'camp_1845', crimeanDirective: 'shali_fortress_rear', shaliHeld: true });
  const shaliSieged = computePostCrimeanAftermath({ turn: 10, activeScenarioId: 'camp_1845', crimeanDirective: 'shali_fortress_rear', shaliHeld: false });
  assert.ok(shaliHeld.provisionsDelta > shaliSieged.provisionsDelta && shaliSieged.provisionsDelta > 0);
  assert.ok(shaliHeld.clearingPenaltyMult < 1.0 && shaliHeld.stressDelta < 0);
  assert.ok(shaliHeld.strikePressurePctDelta > 0 && shaliHeld.powderDelta < 0);

  const missedEarly = computePostCrimeanAftermath({ turn: 9, activeScenarioId: 'camp_1845', crimeanDirective: null, shaliHeld: true });
  const missedLate = computePostCrimeanAftermath({ turn: 13, activeScenarioId: 'camp_1845', crimeanDirective: null, shaliHeld: true });
  assert.equal(missedEarly.legacyId, 'historical_missed');
  assert.equal(missedEarly.stressDelta, 2);
  assert.equal(missedLate.stressDelta, 0);
});

test('106. Turn 10 economy, leader stress, and Baryatinsky strike integrate post-Crimean legacies accurately', () => {
  const heldNaibs = INITIAL_NAIBATES.map((n) => (n.id === 'shali' ? { ...n, underSiege: false } : n));
  const ecoMissed = computeBaseTurnEconomy({ nextTurnNum: 10, nizamModifiers: computeNizamModifiers([]), naibates: heldNaibs, ottomanSupport: 68, activeScenarioId: 'camp_1845', crimeanDirective: null });
  const ecoCorridor = computeBaseTurnEconomy({ nextTurnNum: 10, nizamModifiers: computeNizamModifiers([]), naibates: heldNaibs, ottomanSupport: 68, activeScenarioId: 'camp_1845', crimeanDirective: 'black_sea_corridor' });
  const ecoShali = computeBaseTurnEconomy({ nextTurnNum: 10, nizamModifiers: computeNizamModifiers([]), naibates: heldNaibs, ottomanSupport: 68, activeScenarioId: 'camp_1845', crimeanDirective: 'shali_fortress_rear' });
  const ecoKakheti = computeBaseTurnEconomy({ nextTurnNum: 10, nizamModifiers: computeNizamModifiers([]), naibates: heldNaibs, ottomanSupport: 68, activeScenarioId: 'camp_1845', crimeanDirective: 'kakheti_tiflis_thrust' });

  assert.ok(ecoCorridor.powderDelta > ecoMissed.powderDelta);
  assert.ok(ecoShali.provisionsDelta > ecoMissed.provisionsDelta);
  assert.ok(ecoShali.clearingGrainPenalty < ecoMissed.clearingGrainPenalty);
  assert.ok(ecoKakheti.provisionsDelta < ecoMissed.provisionsDelta);
  assert.ok(ecoKakheti.silverDelta > ecoMissed.silverDelta);

  const stressBase = computeLeaderStress({ naibates: heldNaibs, ottomanSupport: 68, provisions: 600 });
  const stressShali = computeLeaderStress({ naibates: heldNaibs, ottomanSupport: 68, provisions: 600, postCrimeanStressDelta: ecoShali.postCrimeanAftermath.stressDelta, postCrimeanFrictionDelta: ecoShali.postCrimeanAftermath.frictionDelta });
  const stressCorridor = computeLeaderStress({ naibates: heldNaibs, ottomanSupport: 68, provisions: 600, postCrimeanStressDelta: ecoCorridor.postCrimeanAftermath.stressDelta, postCrimeanFrictionDelta: ecoCorridor.postCrimeanAftermath.frictionDelta });
  assert.ok(stressShali.totalStress < stressBase.totalStress);
  assert.ok(stressCorridor.totalStress > stressBase.totalStress);

  const strikeKakheti = computeNextNaibatesState({ naibates: heldNaibs, aiStrikeTargetId: 'vedeno', scaledStrikePressure: 24, nextTurnNum: 10, postCrimeanStrikePctDelta: ecoKakheti.postCrimeanAftermath.strikePressurePctDelta, rng: () => 0.5 });
  const strikeShali = computeNextNaibatesState({ naibates: heldNaibs, aiStrikeTargetId: 'vedeno', scaledStrikePressure: 24, nextTurnNum: 10, postCrimeanStrikePctDelta: ecoShali.postCrimeanAftermath.strikePressurePctDelta, rng: () => 0.5 });
  assert.ok(
    strikeKakheti.nextNaibates.find((n) => n.id === 'vedeno').imperialPressure <
      strikeShali.nextNaibates.find((n) => n.id === 'vedeno').imperialPressure
  );
});

test('107. pickNextHistoricalDilemma serves branching 1856 Treaty of Paris, 1857 Evdokimov Argun, and 1859 Gunib Council packets', () => {
  const res = { gunpowder: 180, provisions: 900, silver: 500, authority: 80, ottomanSupport: 65 };
  const pCor = pickNextHistoricalDilemma({ naibates: INITIAL_NAIBATES, resources: res, turn: 9, resolvedIds: [], activeScenarioId: 'camp_1845', crimeanDirective: 'black_sea_corridor' });
  const pKakh = pickNextHistoricalDilemma({ naibates: INITIAL_NAIBATES, resources: res, turn: 9, resolvedIds: [], activeScenarioId: 'camp_1845', crimeanDirective: 'kakheti_tiflis_thrust' });
  const pShali = pickNextHistoricalDilemma({ naibates: INITIAL_NAIBATES, resources: res, turn: 9, resolvedIds: [], activeScenarioId: 'camp_1845', crimeanDirective: 'shali_fortress_rear' });
  const pMiss = pickNextHistoricalDilemma({ naibates: INITIAL_NAIBATES, resources: res, turn: 9, resolvedIds: [], activeScenarioId: 'camp_1845', crimeanDirective: null });
  assert.equal(pCor.id, 'post_1856_paris_corridor');
  assert.equal(pKakh.id, 'post_1856_alazani_reckoning');
  assert.equal(pShali.id, 'post_1856_shali_granaries');
  assert.equal(pMiss.id, 'post_1856_paris_disillusion');

  const pArgun = pickNextHistoricalDilemma({ naibates: INITIAL_NAIBATES, resources: res, turn: 11, resolvedIds: ['post_1856_shali_granaries'], activeScenarioId: 'camp_1845', crimeanDirective: 'shali_fortress_rear' });
  assert.equal(pArgun.id, 'post_1857_evdokimov_argun');

  const pGunib = pickNextHistoricalDilemma({ naibates: INITIAL_NAIBATES, resources: res, turn: 16, resolvedIds: ['post_1856_shali_granaries', 'post_1857_evdokimov_argun'], activeScenarioId: 'camp_1845', crimeanDirective: 'shali_fortress_rear' });
  assert.equal(pGunib.id, 'post_1859_vedeno_gunib_council');

  // After resolving all post-Crimean milestones, falls back cleanly to standard pool without repeating
  const pFallback = pickNextHistoricalDilemma({ naibates: INITIAL_NAIBATES, resources: res, turn: 17, resolvedIds: ['post_1859_vedeno_gunib_council'], activeScenarioId: 'camp_1845', crimeanDirective: 'shali_fortress_rear' });
  assert.notEqual(pFallback.id, 'post_1859_vedeno_gunib_council');
});

test('108. evaluateCampaignClimax tailors 1856-1859 Triumph and Gunib Last Stand summaries to the chosen Crimean directive', () => {
  const triumphCorridor = evaluateCampaignClimax({
    nextTurnNum: 12,
    nextSiegesCount: 1,
    nextAuthTotal: 90,
    victoryScore: 86,
    crimeanDirective: 'black_sea_corridor'
  });
  const lastStandShali = evaluateCampaignClimax({
    nextTurnNum: 18,
    nextSiegesCount: 8,
    nextAuthTotal: 45,
    victoryScore: 30,
    crimeanDirective: 'shali_fortress_rear'
  });
  assert.equal(triumphCorridor.outcome, 'triumph');
  assert.equal(triumphCorridor.postCrimeanLegacyId, 'black_sea_corridor');
  assert.ok(triumphCorridor.summaryRu.includes('штуцеры'));
  assert.ok(triumphCorridor.summaryEn.includes('Crimean Window'));
  assert.equal(detectCyrillicLeaksInEnglishText(triumphCorridor.summaryEn).leakCount, 0);

  assert.equal(lastStandShali.outcome, 'last_stand');
  assert.equal(lastStandShali.postCrimeanLegacyId, 'shali_fortress_rear');
  assert.ok(lastStandShali.summaryRu.includes('Шали'));
  assert.ok(lastStandShali.summaryEn.includes('Shali'));
  assert.equal(detectCyrillicLeaksInEnglishText(lastStandShali.summaryEn).leakCount, 0);
});

test('109. CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859 holds 4 canonical Baryatinsky branches with 100% EN coverage and authentic ordering', () => {
  assert.equal(CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859.length, 4);
  const enAudit = auditBilingualDataCatalog(CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859, [
    ['labelRu', 'labelEn'],
    ['shortRu', 'shortEn'],
    ['roleRu', 'roleEn']
  ]);
  assert.equal(enAudit.ok, true, `Benchmark EN issues: ${JSON.stringify(enAudit)}`);

  const byId = Object.fromEntries(CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859.map((b) => [b.id, b]));
  assert.ok(byId.black_sea_corridor.masterPowderT20 > byId.historical_missed.masterPowderT20);
  assert.ok(byId.kakheti_tiflis_thrust.masterSurvivalPct > byId.historical_missed.masterSurvivalPct);
  assert.ok(byId.kakheti_tiflis_thrust.masterSiegesT20 < byId.historical_missed.masterSiegesT20);
  assert.ok(byId.shali_fortress_rear.militaryZulmatPct < byId.historical_missed.militaryZulmatPct);
  assert.ok(byId.shali_fortress_rear.militaryStressT20 < byId.kakheti_tiflis_thrust.militaryStressT20);
});

test('110. computeCrimeanBranchVerdictBridge maps live campaign phase, directive, legacy, and bifurcations accurately', () => {
  const pre = computeCrimeanBranchVerdictBridge({ crimeanDirective: null, turn: 3, activeScenarioId: 'camp_1845' });
  assert.equal(pre.branchId, 'historical_missed');
  assert.equal(pre.isCrimeanWindow, false);
  assert.equal(pre.isPostCrimeanEra, false);

  const openCorridor = computeCrimeanBranchVerdictBridge({ crimeanDirective: 'black_sea_corridor', turn: 7, activeScenarioId: 'camp_1845' });
  assert.equal(openCorridor.branchId, 'black_sea_corridor');
  assert.equal(openCorridor.isDirectiveSealed, true);
  assert.equal(openCorridor.isCrimeanWindow, true);
  assert.equal(openCorridor.recommendedBifurcations.cf_ottoman_crimea, true);

  const postShali = computeCrimeanBranchVerdictBridge({ crimeanDirective: 'shali_fortress_rear', turn: 10, activeScenarioId: 'camp_1845' });
  assert.equal(postShali.isPostCrimeanEra, true);
  assert.equal(postShali.legacy.id, 'shali_fortress_rear');
  assert.equal(postShali.recommendedBifurcations.cf_shali_granary, true);
  assert.equal(detectCyrillicLeaksInEnglishText(postShali.phaseStatusEn).leakCount, 0);
});

test('111. buildAlQarakhiAarMarkdown generates complete RU and EN AAR reports with 1853-1859 matrix and 0 EN Cyrillic leaks', () => {
  const sampleHistory = [
    {
      turn: 1,
      seasonRu: SEASONS[0],
      seasonEn: SEASONS_EN[0],
      generalNameRu: 'Кн. М. С. Воронцов',
      generalNameEn: 'Prince M. S. Vorontsov',
      vedenoPowder: 195,
      regionalPowder: 495,
      silver: 680,
      provisions: 1420,
      totalGarrison: 19820,
      totalStress: 29,
      victoryScore: 78,
      siegesCount: 1,
      eventRu: 'Созыв Государственного Совета Диван-хана',
      eventEn: 'State Council Divan-Khana convened'
    },
    {
      turn: 9,
      seasonRu: SEASONS[8],
      seasonEn: SEASONS_EN[8],
      generalNameRu: 'Кн. А. И. Барятинский',
      generalNameEn: 'Prince A. I. Baryatinsky',
      vedenoPowder: 240,
      regionalPowder: 520,
      silver: 950,
      provisions: 1120,
      totalGarrison: 19400,
      totalStress: 34,
      victoryScore: 81,
      siegesCount: 2,
      eventRu: 'Парижский мир 1856 г.: Алазанский шок Тифлиса',
      eventEn: '1856 Treaty of Paris: Alazani Shock in Tiflis'
    }
  ];
  const seal = { rankRu: 'Сердар-ы Экрем', rankEn: 'Serdar-i Ekrem', sealHash: 'SHM-1856-A9' };

  const mdRu = buildAlQarakhiAarMarkdown({
    activeScenarioId: 'camp_1845',
    campaignHistoryLog: sampleHistory,
    crimeanDirective: 'kakheti_tiflis_thrust',
    turn: 9,
    sealSummary: seal,
    lang: 'ru',
    exportedAtIso: '2026-12-04T17:00:00Z'
  });
  const mdEn = buildAlQarakhiAarMarkdown({
    activeScenarioId: 'camp_1845',
    campaignHistoryLog: sampleHistory,
    crimeanDirective: 'kakheti_tiflis_thrust',
    turn: 9,
    sealSummary: seal,
    lang: 'en',
    exportedAtIso: '2026-12-04T17:00:00Z'
  });

  assert.ok(mdRu.includes('ХРОНОГРАФ АЛЬ-КАРАХИ'));
  assert.ok(mdRu.includes('Удар на Кахетию и Тифлис'));
  assert.ok(mdRu.includes('70.4%'));
  assert.ok(mdEn.includes('AL-QARAKHI CHRONOGRAPH'));
  assert.ok(mdEn.includes('Kakheti–Tiflis Offensive'));
  assert.ok(mdEn.includes('70.4%'));
  assert.equal(detectCyrillicLeaksInEnglishText(mdEn).leakCount, 0, `EN AAR Markdown Cyrillic leaks: ${JSON.stringify(detectCyrillicLeaksInEnglishText(mdEn).leakedLines)}`);
});

test('112. buildAlQarakhiAarJson emits canonical ImamatCampaignReplay_v2.0 schema with 4-branch 1853-1859 benchmark metadata', () => {
  const jsonObj = buildAlQarakhiAarJson({
    activeScenarioId: 'camp_1845',
    campaignHistoryLog: [{ turn: 9, victoryScore: 81 }],
    crimeanDirective: 'black_sea_corridor',
    turn: 9,
    sealSummary: { sealHash: 'SHM-TEST' },
    exportedAtIso: '2026-12-04T17:00:00Z'
  });
  assert.equal(jsonObj.schemaVersion, 'ImamatCampaignReplay_v2.0');
  assert.equal(jsonObj.crimeanWindow1853_1859.activeBranchId, 'black_sea_corridor');
  assert.equal(jsonObj.crimeanWindow1853_1859.isPostCrimeanEra, true);
  assert.equal(jsonObj.crimeanWindow1853_1859.activeBenchmark.masterPowderT20, 230.2);
  assert.equal(jsonObj.crimeanWindow1853_1859.allFourBranchesBenchmark.length, 4);
  assert.equal(jsonObj.commanderSeal.sealHash, 'SHM-TEST');
});

test('113. resolveSeasonalAtmosphereConfig returns distinct wind, fog density, and mist profiles across all 4 seasons and blizzard', () => {
  const summer = resolveSeasonalAtmosphereConfig({ seasonPhase: 'summer', weatherMode: 'clear', timeOfDay: 'day' });
  const winter = resolveSeasonalAtmosphereConfig({ seasonPhase: 'winter', weatherMode: 'snow', timeOfDay: 'day' });
  const rain = resolveSeasonalAtmosphereConfig({ seasonPhase: 'autumn', weatherMode: 'rain', timeOfDay: 'sunset' });
  const autumn = resolveSeasonalAtmosphereConfig({ seasonPhase: 'autumn', weatherMode: 'clear', timeOfDay: 'day' });
  const spring = resolveSeasonalAtmosphereConfig({ seasonPhase: 'spring', weatherMode: 'clear', timeOfDay: 'day' });

  assert.equal(summer.modeId, 'summer_embers');
  assert.equal(winter.modeId, 'winter_blizzard');
  assert.equal(rain.modeId, 'mountain_rain_mist');
  assert.equal(autumn.modeId, 'autumn_leaves');
  assert.equal(spring.modeId, 'spring_valley_mist');

  assert.ok(winter.fogDensityMult > summer.fogDensityMult);
  assert.ok(winter.mistOpacityMult > summer.mistOpacityMult);
  assert.ok(winter.windStrength > summer.windStrength);
  assert.ok(rain.fogDensityMult > summer.fogDensityMult);
});

test('114. computeParabolicArcPoint accurately hits endpoints at u=0/1 and peaks at u=0.5 with exact apex height', () => {
  const from = { x: 0, y: 1, z: 0 };
  const to = { x: 10, y: 3, z: -4 };
  const p0 = computeParabolicArcPoint(from, to, 4.5, 0);
  const pMid = computeParabolicArcPoint(from, to, 4.5, 0.5);
  const p1 = computeParabolicArcPoint(from, to, 4.5, 1);

  assert.deepEqual(p0, from);
  assert.deepEqual(p1, to);
  assert.equal(pMid.x, 5);
  assert.equal(pMid.z, -2);
  assert.ok(Math.abs(pMid.y - 6.5) < 1e-6);
});

test('115. buildTerrainRibbonGeometryData generates valid terrain-hugging quad strips and monotonic UV distance', () => {
  const pts = [
    { x: 0, y: 1, z: 0 },
    { x: 3, y: 1.5, z: 0 },
    { x: 6, y: 2, z: 4 }
  ];
  const res = buildTerrainRibbonGeometryData(pts, 0.25, 0.2);
  assert.equal(res.positions.length, pts.length * 2 * 3);
  assert.equal(res.uvs.length, pts.length * 2 * 2);
  assert.equal(res.indices.length, (pts.length - 1) * 6);
  assert.ok(Math.abs(res.totalLength - 8) < 1e-6);
  // First pair lies on y = 1 + 0.2 = 1.2, symmetric in Z around 0
  assert.ok(Math.abs(res.positions[1] - 1.2) < 1e-6);
  assert.ok(Math.abs(res.positions[2] + res.positions[5]) < 1e-6);
  assert.ok(res.uvs[res.uvs.length - 2] > res.uvs[0]);

  const empty = buildTerrainRibbonGeometryData([{ x: 0, y: 0, z: 0 }]);
  assert.equal(empty.positions.length, 0);
});

test('116. sampleTerrainRoutePoints subdivides long column marches and queries terrain elevation accurately', () => {
  const raw = [
    { x: 0, z: 0 },
    { x: 10, z: 0 }
  ];
  const sampled = sampleTerrainRoutePoints(raw, (x) => x * 0.2, 6);
  assert.ok(sampled.length >= 4 && sampled.length <= 7);
  assert.equal(sampled[0].x, 0);
  assert.equal(sampled[0].y, 0);
  assert.equal(sampled[sampled.length - 1].x, 10);
  assert.ok(Math.abs(sampled[sampled.length - 1].y - 2.0) < 1e-6);
});

test('117. computeSpatialWeatherAudioProfile creates authentic seasonal wind, blizzard, rain, and snowmelt river acoustic profiles', () => {
  const summer = computeSpatialWeatherAudioProfile({ seasonPhase: 'summer', weatherMode: 'clear', mode: 'strategic' });
  const winterBlizz = computeSpatialWeatherAudioProfile({ seasonPhase: 'winter', weatherMode: 'snow', mode: 'strategic' });
  const rain = computeSpatialWeatherAudioProfile({ seasonPhase: 'autumn', weatherMode: 'rain', mode: 'strategic' });
  const spring = computeSpatialWeatherAudioProfile({ seasonPhase: 'spring', weatherMode: 'clear', mode: 'strategic' });

  assert.ok(winterBlizz.windGain > summer.windGain * 4);
  assert.ok(winterBlizz.windFreqHz < summer.windFreqHz);
  assert.ok(winterBlizz.riverGainMult < summer.riverGainMult);
  assert.ok(rain.precipGain > winterBlizz.precipGain);
  assert.ok(rain.precipFreqHz > winterBlizz.precipFreqHz);
  assert.ok(spring.riverGainMult > summer.riverGainMult);
});

test('118. stepOrbitCameraGlide smoothly damps camera orbit with shortest-angle yaw wrap and settles cleanly', () => {
  let cam = { yaw: 3.0, pitch: 0.76, radius: 47.5, targetX: 0, targetZ: 0 };
  const goal = { yaw: -3.0, pitch: 0.52, radius: 26.0, targetX: 10, targetZ: -6 };

  const step1 = stepOrbitCameraGlide(cam, goal, 0.05, 5.5);
  assert.equal(step1.arrived, false);
  // Shortest path from +3.0 to -3.0 rad wraps past +PI (so yaw moves upward toward +PI, not downward through 0!)
  assert.ok(step1.next.yaw > 3.0);
  assert.ok(step1.next.targetX > 0 && step1.next.targetX < 10);
  assert.ok(step1.next.radius < 47.5 && step1.next.radius > 26.0);

  let cur = cam;
  let settled = false;
  for (let i = 0; i < 60; i += 1) {
    const r = stepOrbitCameraGlide(cur, goal, 0.05, 5.5);
    cur = r.next;
    if (r.arrived) {
      settled = true;
      break;
    }
  }
  assert.equal(settled, true);
  assert.equal(cur.targetX, goal.targetX);
  assert.equal(cur.radius, goal.radius);
});

test('119. resolveHudWeatherPillMeta returns 100% bilingual RU/EN labels and tooltips across all seasons and weather modes', () => {
  const combos = [
    { seasonPhase: 'summer', effectiveWeather: 'clear', weatherMode3D: 'auto' },
    { seasonPhase: 'spring', effectiveWeather: 'clear', weatherMode3D: 'auto' },
    { seasonPhase: 'autumn', effectiveWeather: 'rain', weatherMode3D: 'auto' },
    { seasonPhase: 'winter', effectiveWeather: 'snow', weatherMode3D: 'snow' }
  ];
  combos.forEach((c) => {
    const meta = resolveHudWeatherPillMeta(c);
    assert.ok(meta.fullRu && meta.fullEn && meta.shortRu && meta.shortEn);
    assert.ok(meta.tooltipRu && meta.tooltipEn);
    assert.equal(detectCyrillicLeaksInEnglishText(meta.fullEn).leakCount, 0);
    assert.equal(detectCyrillicLeaksInEnglishText(meta.shortEn).leakCount, 0);
    assert.equal(detectCyrillicLeaksInEnglishText(meta.tooltipEn).leakCount, 0);
  });
  const blizz = resolveHudWeatherPillMeta({ seasonPhase: 'winter', effectiveWeather: 'snow', weatherMode3D: 'snow' });
  assert.equal(blizz.tone, 'winter');
  assert.equal(blizz.isManualOverride, true);
});

test('120. selectPrimary3DHotspot picks highest-pressure besieged naibate first, falling back to visible Imperial column', () => {
  const naibs = [
    { id: 'shali', name: 'Шали', nameEn: 'Shali', underSiege: true, imperialPressure: 82, coords: { x: 240, y: 180 } },
    { id: 'gergebil', name: 'Гергебиль', nameEn: 'Gergebil', underSiege: true, imperialPressure: 91, coords: { x: 460, y: 240 } }
  ];
  const hSiege = selectPrimary3DHotspot({ naibates: naibs, liveImperialColumns: [] });
  assert.equal(hSiege.kind, 'siege');
  assert.equal(hSiege.id, 'gergebil');
  assert.equal(detectCyrillicLeaksInEnglishText(hSiege.labelEn).leakCount, 0);

  const quietNaibs = naibs.map((n) => ({ ...n, underSiege: false }));
  const cols = [
    { id: 'col_1', nameRu: 'Колонна Воронцова', nameEn: 'Vorontsov Column', commanderRu: 'Кн. Воронцов', commanderEn: 'Prince Vorontsov', fogHidden: false, status: 'advancing', x: 300, y: 150 }
  ];
  const hCol = selectPrimary3DHotspot({ naibates: quietNaibs, liveImperialColumns: cols });
  assert.equal(hCol.kind, 'column');
  assert.equal(hCol.id, 'col_1');
  assert.equal(detectCyrillicLeaksInEnglishText(hCol.labelEn).leakCount, 0);
});

test('121. stepDioramaCameraGlide smoothly interpolates diorama yaw (mod 2pi), pitch, zoom, pan, and cutawayRatio to clean arrival', () => {
  const start = { yaw: 3.05, pitch: 0.44, zoom: 1.18, panX: -0.4, panZ: 0.0, cutawayRatio: 0.98 };
  const goal = { yaw: -3.05, pitch: 0.18, zoom: 1.24, panX: -0.8, panZ: 0.8, cutawayRatio: 0.56 };

  const step1 = stepDioramaCameraGlide(start, goal, 0.05, 5.4);
  assert.equal(step1.arrived, false);
  // Shortest yaw path crosses +PI rather than reversing through 0
  assert.ok(step1.next.yaw > 3.05);
  assert.ok(step1.next.cutawayRatio < 0.98 && step1.next.cutawayRatio > 0.56);
  assert.ok(step1.next.panZ > 0 && step1.next.panZ < 0.8);

  let cur = start;
  let settled = false;
  for (let i = 0; i < 70; i += 1) {
    const r = stepDioramaCameraGlide(cur, goal, 0.05, 5.4);
    cur = r.next;
    if (r.arrived) {
      settled = true;
      break;
    }
  }
  assert.equal(settled, true);
  assert.equal(cur.yaw, goal.yaw);
  assert.equal(cur.cutawayRatio, goal.cutawayRatio);
  assert.equal(cur.panX, goal.panX);
});

test('122. resolveBattleCalloutSpec generates accurate 100% bilingual RU/EN callouts across Gorge and Forest combat events', () => {
  const events = [
    { type: 'camouflet_3d', minePushed: 5.5, moraleDrop: 20, isCounterStrike: true },
    { type: 'mortar_3d', angleDeg: 58, blindageLayers: 3 },
    { type: 'unicorn_3d', angleDeg: 15, blockedByDeadZone: true, blindageLayers: 3 },
    { type: 'sharpshooters', pressureDrop: 12, moraleDrop: 11 },
    { type: 'repair_blindage', blindageLayers: 4 },
    { type: 'night_sortie', pressureDrop: 19, powderCaptured: 18, silverCaptured: 72 },
    { type: 'fell_beeches', cohesionDrop: 14, isAmbushHidden: true },
    { type: 'crossfire', enemyCasualties: 162, cohesionDrop: 22, isAmbushHidden: true },
    { type: 'dagger_charge', enemyCasualties: 264, powderCaptured: 23, silverCaptured: 85 },
    { type: 'convoy_strike', powderCaptured: 26, silverCaptured: 95, pressureDrop: 15 }
  ];
  events.forEach((ev) => {
    const spec = resolveBattleCalloutSpec(ev);
    assert.ok(spec.icon && spec.titleRu && spec.titleEn && spec.detailRu && spec.detailEn);
    assert.equal(detectCyrillicLeaksInEnglishText(spec.titleEn).leakCount, 0, `Leak in ${ev.type} titleEn: ${spec.titleEn}`);
    assert.equal(detectCyrillicLeaksInEnglishText(spec.detailEn).leakCount, 0, `Leak in ${ev.type} detailEn: ${spec.detailEn}`);
  });
  assert.equal(resolveBattleCalloutSpec({ type: 'unicorn_3d', angleDeg: 15, blockedByDeadZone: true }).tone, 'sky');
  assert.ok(resolveBattleCalloutSpec({ type: 'crossfire', enemyCasualties: 162, cohesionDrop: 22 }).detailEn.includes('-162'));
});

test('123. stepFloatingCallouts advances upward drift, handles fade-in/fade-out, drops expired entries, and enforces maxCount', () => {
  const initial = Array.from({ length: 6 }, (_, i) => ({
    id: i + 1,
    age: i === 0 ? 3.35 : 0,
    duration: 3.4,
    riseY: 0.25,
    opacity: 0
  }));
  const stepped = stepFloatingCallouts(initial, 0.1, 4);
  // First item expired (3.35 + 0.1 >= 3.4), remaining 5 capped to 4
  assert.equal(stepped.length, 4);
  assert.equal(stepped[0].id, 3);
  assert.ok(stepped[0].opacity > 0 && stepped[0].opacity <= 1);
  assert.ok(stepped[0].riseY > 0.25);

  const nearEnd = stepFloatingCallouts([{ id: 9, age: 3.1, duration: 3.4 }], 0.1, 4);
  assert.equal(nearEnd.length, 1);
  assert.ok(nearEnd[0].opacity < 0.7);
});

test('124. resolveDioramaHudBadges cycles Day->Sunset->Night and Clear->Rain->Snow with 0 Cyrillic leaks in EN', () => {
  const combos = [
    ['day', 'clear', 'sunset', 'rain'],
    ['sunset', 'rain', 'night', 'snow'],
    ['night', 'snow', 'day', 'clear']
  ];
  combos.forEach(([tod, w, expTod, expW]) => {
    const hud = resolveDioramaHudBadges({ timeOfDay: tod, weatherMode: w });
    assert.equal(hud.nextTimeOfDay, expTod);
    assert.equal(hud.nextWeatherMode, expW);
    assert.equal(detectCyrillicLeaksInEnglishText(hud.tod.en).leakCount, 0);
    assert.equal(detectCyrillicLeaksInEnglishText(hud.weather.en).leakCount, 0);
  });
});

test('125. EMBEDDED_SFX_BANK ships 24 valid base64 MP3 studio recordings with valid audio headers', () => {
  const keys = Object.keys(EMBEDDED_SFX_BANK);
  assert.equal(keys.length, 24);
  keys.forEach((key) => {
    const uri = EMBEDDED_SFX_BANK[key];
    assert.ok(uri.startsWith('data:audio/mpeg;base64,'), `${key} missing audio/mpeg data URI prefix`);
    const raw = Buffer.from(uri.slice('data:audio/mpeg;base64,'.length), 'base64');
    assert.ok(raw.length > 2500, `${key} MP3 payload unexpectedly tiny (${raw.length} B)`);
    // Valid MP3 frame sync (0xFF 0xE0..0xFF) or ID3v2 header ("ID3")
    const hasId3 = raw[0] === 0x49 && raw[1] === 0x44 && raw[2] === 0x33;
    const hasMp3Sync = raw[0] === 0xff && (raw[1] & 0xe0) === 0xe0;
    assert.ok(hasId3 || hasMp3Sync, `${key} does not start with valid ID3 or MP3 frame header`);
  });
});

test('126. SFX_CUE_GROUPS covers all core battle, cavalry, artillery, and foley cues with valid bank references', () => {
  const requiredCues = [
    'cannon',
    'cannon_3d',
    'mortar_3d',
    'explosion_3d',
    'camouflet_3d',
    'gallop',
    'cavalry',
    'rifle',
    'rifle_murid_3d',
    'rifle_imperial_3d',
    'ricochet_3d',
    'blade',
    'horn',
    'felling_axes_3d',
    'eagle_cry_3d',
    'thunder',
    'silver_chime',
    'paper',
    'seal'
  ];
  requiredCues.forEach((cue) => {
    const grp = SFX_CUE_GROUPS[cue];
    assert.ok(grp, `Missing SFX_CUE_GROUPS entry for ${cue}`);
    assert.ok(Array.isArray(grp.keys) && grp.keys.length >= 1);
    grp.keys.forEach((k) => {
      assert.ok(EMBEDDED_SFX_BANK[k], `Cue ${cue} references missing bank key ${k}`);
    });
    assert.ok(grp.gain > 0 && grp.gain <= 1.2);
    assert.ok(grp.pitchMin >= 0.8 && grp.pitchMax <= 1.2 && grp.pitchMin <= grp.pitchMax);
  });
  assert.ok(SFX_CUE_GROUPS.gallop.keys.length >= 3, 'Cavalry gallop should have 3 distinct studio variations');
  assert.ok(SFX_CUE_GROUPS.cannon_3d.keys.length >= 2, 'Cannon 3D should have multi-take variations');
  assert.ok(SFX_CUE_GROUPS.explosion_3d.keys.length >= 2, 'Explosion 3D should have multi-take variations');
});

test('127. selectStudioSfxTake cycles multi-take variations via round-robin with bounded pitch jitter', () => {
  const cursor = new Map();
  const g1 = selectStudioSfxTake('gallop', cursor, () => 0.0);
  const g2 = selectStudioSfxTake('gallop', cursor, () => 0.5);
  const g3 = selectStudioSfxTake('gallop', cursor, () => 1.0);
  const g4 = selectStudioSfxTake('gallop', cursor, () => 0.25);

  assert.equal(g1.sampleKey, 'gallop_1');
  assert.equal(g2.sampleKey, 'gallop_2');
  assert.equal(g3.sampleKey, 'gallop_3');
  assert.equal(g4.sampleKey, 'gallop_1');
  assert.equal(g1.playbackRate, SFX_CUE_GROUPS.gallop.pitchMin);
  assert.equal(g3.playbackRate, SFX_CUE_GROUPS.gallop.pitchMax);
  assert.equal(selectStudioSfxTake('nonexistent_cue', cursor), null);
});

test('128. FOLEY_SOUNDBOARD_CATALOG battle and march cues resolve cleanly to studio recordings', () => {
  const delegatedMap = {
    cannon_echo: 'cannon_3d',
    rifle_ricochet: 'rifle_murid_3d',
    felling_axes: 'felling_axes_3d',
    eagle_cry: 'eagle_cry_3d'
  };
  const studioChecked = FOLEY_SOUNDBOARD_CATALOG.filter(
    (item) => item.category === 'battle' || item.category === 'march'
  );
  assert.ok(studioChecked.length >= 9);
  studioChecked.forEach((item) => {
    const resolvedCue = delegatedMap[item.id] || item.id;
    assert.ok(
      SFX_CUE_GROUPS[resolvedCue],
      `Soundboard cue ${item.id} (${resolvedCue}) is not wired to the studio CC0 SFX bank`
    );
  });
});

test('129. EMBEDDED_AMBIENCE_LOOPS ships 6 real CC0 nature recordings with valid MP3 headers', () => {
  const expected = ['amb_river', 'amb_stream', 'amb_wind', 'amb_blizzard', 'amb_rain', 'amb_hearth'];
  assert.deepEqual(Object.keys(EMBEDDED_AMBIENCE_LOOPS).sort(), expected.sort());
  expected.forEach((key) => {
    const uri = EMBEDDED_AMBIENCE_LOOPS[key];
    assert.ok(uri.startsWith('data:audio/mpeg;base64,'), `${key} missing data URI prefix`);
    const raw = Buffer.from(uri.slice('data:audio/mpeg;base64,'.length), 'base64');
    assert.ok(raw.length > 35000, `${key} nature loop unexpectedly small (${raw.length} B)`);
    const hasId3 = raw[0] === 0x49 && raw[1] === 0x44 && raw[2] === 0x33;
    const hasMp3Sync = raw[0] === 0xff && (raw[1] & 0xe0) === 0xe0;
    assert.ok(hasId3 || hasMp3Sync, `${key} missing valid ID3/MP3 frame header`);
  });
});

test('130. EMBEDDED_SCORE_LOOPS ships 3 seamless CC0 orchestral cinema score stems with valid MP3 headers', () => {
  const expected = ['score_council', 'score_march', 'score_battle'];
  assert.deepEqual(Object.keys(EMBEDDED_SCORE_LOOPS).sort(), expected.sort());
  expected.forEach((key) => {
    const uri = EMBEDDED_SCORE_LOOPS[key];
    assert.ok(uri.startsWith('data:audio/mpeg;base64,'), `${key} missing data URI prefix`);
    const raw = Buffer.from(uri.slice('data:audio/mpeg;base64,'.length), 'base64');
    assert.ok(raw.length > 150000, `${key} score loop unexpectedly small (${raw.length} B)`);
    const hasId3 = raw[0] === 0x49 && raw[1] === 0x44 && raw[2] === 0x33;
    const hasMp3Sync = raw[0] === 0xff && (raw[1] & 0xe0) === 0xe0;
    assert.ok(hasId3 || hasMp3Sync, `${key} missing valid ID3/MP3 frame header`);
  });
});

test('131. resolveNatureSceneMix routes indoor hearth vs 3D Gorge river vs 3D Forest stream vs Winter blizzard intelligently', () => {
  const indoor = resolveNatureSceneMix({ activeTab: 'council', seasonPhase: 'summer', weatherMode: 'clear' });
  const gorge = resolveNatureSceneMix({ mode3D: 'gorge', seasonPhase: 'summer', weatherMode: 'clear' });
  const forest = resolveNatureSceneMix({ mode3D: 'forest', seasonPhase: 'autumn', weatherMode: 'rain' });
  const winterMap = resolveNatureSceneMix({ activeTab: 'map', seasonPhase: 'winter', weatherMode: 'snow' });

  assert.equal(indoor.isOutdoor, false);
  assert.ok(indoor.hearthGain > 0.15 && indoor.riverGain === 0 && indoor.streamGain === 0);
  assert.ok(indoor.windLowpassHz < 1000, 'Indoor wind must be muffled behind chamber stone walls');

  assert.equal(gorge.isOutdoor, true);
  assert.ok(gorge.riverGain > 0.25 && gorge.streamGain === 0 && gorge.hearthGain === 0);

  assert.equal(forest.isOutdoor, true);
  assert.ok(forest.streamGain > 0.25 && forest.rainGain > 0.25 && forest.riverGain === 0);

  assert.equal(winterMap.isOutdoor, true);
  assert.ok(winterMap.blizzardGain > 0.25 && winterMap.streamGain < 0.1);
});

test('132. ADAPTIVE_MUSIC_LAYERS neutral orchestral metadata is 100% EN Cyrillic-free', () => {
  assert.equal(ADAPTIVE_MUSIC_LAYERS.length, 3);
  const audit = auditBilingualDataCatalog(ADAPTIVE_MUSIC_LAYERS, [
    ['nameRu', 'nameEn'],
    ['shortRu', 'shortEn'],
    ['scaleRu', 'scaleEn'],
    ['descRu', 'descEn']
  ]);
  assert.equal(audit.ok, true, `ADAPTIVE_MUSIC_LAYERS EN audit issues: ${JSON.stringify(audit)}`);
});

test('133. createBattleFeedEntry & appendBattleFeedHistory normalize RU/EN feed entries without duplicates or EN leaks', () => {
  const gorgeEntry = createBattleFeedEntry(
    { seq: 11, type: 'camouflet_3d', minePushed: 5.5, moraleDrop: 14, isCounterStrike: true, ts: 1000 },
    { arena: 'gorge', day: 3 }
  );
  const forestEntry = createBattleFeedEntry(
    {
      seq: 12,
      type: 'crossfire',
      sectorIdx: 3,
      enemyCasualties: 180,
      cohesionDrop: 24,
      isAmbushHidden: true,
      ts: 2000
    },
    { arena: 'forest', day: 2, sectorNameRu: 'Буковая теснина', sectorNameEn: 'Beech Defile' }
  );

  assert.equal(gorgeEntry.arena, 'gorge');
  assert.equal(gorgeEntry.spotRu, 'Срез сапы');
  assert.equal(gorgeEntry.spotEn, 'Sap Cutaway');
  assert.equal(forestEntry.arena, 'forest');
  assert.equal(forestEntry.sectorIdx, 3);
  assert.ok(forestEntry.spotEn.includes('#4') && forestEntry.spotEn.includes('Beech Defile'));

  [gorgeEntry, forestEntry].forEach((entry) => {
    assert.equal(detectCyrillicLeaksInEnglishText(entry.titleEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(entry.detailEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(entry.spotEn).ok, true);
  });

  let hist = appendBattleFeedHistory([], gorgeEntry, 3);
  hist = appendBattleFeedHistory(hist, gorgeEntry, 3); // duplicate seq ignored
  assert.equal(hist.length, 1);
  hist = appendBattleFeedHistory(hist, forestEntry, 3);
  assert.equal(hist.length, 2);
  assert.equal(hist[0].seq, 12);
  const capped = [1, 2, 3, 4].reduce(
    (acc, n) => appendBattleFeedHistory(acc, createBattleFeedEntry({ seq: 20 + n, type: 'mortar_3d' }, { arena: 'gorge' }), 3),
    hist
  );
  assert.equal(capped.length, 3);
  assert.equal(capped[0].seq, 24);
});

test('134. resolveReplayCameraFocus returns exact gorge cutaway/redoubt/convoy and forest road targets', () => {
  const camFocus = resolveReplayCameraFocus({ type: 'camouflet_3d' }, 'gorge');
  assert.equal(camFocus.presetId, 'cutaway');
  assert.ok(camFocus.cutawayRatio < 0.7, 'Camouflet replay must open geological rock cutaway');

  const sniperFocus = resolveReplayCameraFocus({ type: 'sharpshooters' }, 'gorge');
  assert.equal(sniperFocus.presetId, 'redoubt');
  assert.ok(sniperFocus.panX > 4.0);

  const convoyFocus = resolveReplayCameraFocus({ type: 'convoy_strike' }, 'gorge');
  assert.ok(convoyFocus.panX > 9.0, 'Convoy strike focus must pan to Imperial supply wagons');

  const forestFocus = resolveReplayCameraFocus({ type: 'dagger_charge', sectorIdx: 4 }, 'forest');
  assert.equal(forestFocus.arena, 'forest');
  assert.equal(forestFocus.sectorIdx, 4);
  assert.equal(forestFocus.panX, 11.2);
  assert.equal(forestFocus.presetId, 'convoy');
  assert.ok(forestFocus.zoom >= 1.55);
});

test('135. buildTacticalDebriefSummary computes exact victory FTacticalBattleResult preview, grade & hospital mitigation', () => {
  const feed = [
    createBattleFeedEntry({ seq: 1, type: 'camouflet_3d', minePushed: 5.5, moraleDrop: 14 }, { arena: 'gorge' })
  ];
  const summary = buildTacticalDebriefSummary({
    tacticalMode: 'milyutin_siege',
    activeTacticalNaibate: {
      id: 'gergebil',
      name: 'Гергебиль',
      nameEn: 'Gergebil',
      naibName: 'Идрис Гергебильский',
      naibNameEn: 'Idris of Gergebil',
      imperialPressure: 86
    },
    tacticalBattleSession: {
      expendedPowderPoods: 6,
      capturedPowderPoods: 24,
      capturedSilverRubles: 90,
      garrisonCasualties: 20,
      pressureDropAccum: 26
    },
    siegeState: { russianMorale: 42 },
    convoyStruckInBattle: true,
    engagedColumn: { nameRu: 'Колонна Аргутинского', nameEn: 'Argutinsky Column', bayonets: 2100 },
    engagedUnit: { nameRu: 'Сотня муртазеков', nameEn: 'Murtazek Squadron' },
    inHospitalZone: true,
    battleFeed: feed,
    stats3D: { camoufletsDetonated: 1, deadZoneBlocked: 2 }
  });

  assert.equal(summary.isVictory, true);
  assert.equal(summary.grade, 'S');
  assert.equal(summary.pressureDrop, 26);
  assert.equal(summary.nextPressure, 60);
  assert.equal(summary.clearsSiege, true);
  assert.equal(summary.enemyLoss, 620 + 26 * 9);
  assert.equal(summary.enemyRemainingBayonets, 2100 - (620 + 26 * 9));
  assert.equal(summary.enemyForcedRetreat, true);
  assert.equal(summary.seversSupplyLine, true);
  assert.equal(summary.netPowderDelta, 18);
  assert.equal(summary.hospitalMitigated, true);
  assert.equal(summary.squadSaberLoss, 8);
  assert.equal(summary.authorityDelta, 5);
  assert.equal(summary.imanDelta, 6);
  assert.equal(summary.capturesUnicorn, true);
  assert.ok(summary.highlights.length >= 2);
  assert.equal(detectCyrillicLeaksInEnglishText(summary.verdictTitleEn).ok, true);
  assert.equal(detectCyrillicLeaksInEnglishText(summary.readinessHintEn).ok, true);
});

test('136. buildTacticalDebriefSummary handles rearguard hold readiness hint and auto-resolve overrides cleanly', () => {
  const hold = buildTacticalDebriefSummary({
    tacticalMode: 'forest_spline',
    activeTacticalNaibate: { name: 'Ичкерия', nameEn: 'Ichkeria', imperialPressure: 72 },
    tacticalBattleSession: { pressureDropAccum: 9, expendedPowderPoods: 4, capturedPowderPoods: 0, garrisonCasualties: 30 },
    siegeState: { russianMorale: 80 },
    splineEchelons: [{ cohesion: 84 }, { cohesion: 76 }]
  });
  assert.equal(hold.isVictory, false);
  assert.equal(hold.grade, 'C');
  assert.equal(hold.authorityDelta, -4);
  assert.ok(hold.readinessHintRu.includes('9%'), 'Hold hint must report remaining pressure drop needed');
  assert.equal(detectCyrillicLeaksInEnglishText(hold.readinessHintEn).ok, true);

  const auto = buildTacticalDebriefSummary({
    tacticalMode: 'milyutin_siege',
    activeTacticalNaibate: { name: 'Салты', nameEn: 'Salty', imperialPressure: 82 },
    tacticalBattleSession: { expendedPowderPoods: 4 },
    autoResolveOverride: {
      winOdds: 78,
      isVictory: true,
      totalPressureDrop: 24,
      totalCapturedPowder: 18,
      totalCapturedSilver: 60,
      totalGarrisonCasualties: 18,
      estimatedEnemyLoss: 840,
      seversSupplyLine: false
    }
  });
  assert.equal(auto.isAuto, true);
  assert.equal(auto.isVictory, true);
  assert.equal(auto.enemyLoss, 840);
  assert.equal(auto.netPowderDelta, 14);
  assert.equal(auto.modeLabelEn, 'Auto-Resolve (Tactical Command)');
});

test('137. Mod Builder 2.0 presets & postCrimeanConfig defaults cover all 4 branches & 5 eras with 0 EN Cyrillic leaks', () => {
  const def = createDefaultPostCrimeanConfig();
  assert.equal(def.startingBranchMode, 'player_choice');
  assert.equal(def.startInPostCrimeanEra, false);
  assert.deepEqual(Object.keys(def.branchOverrides).sort(), [...POST_CRIMEAN_BRANCH_IDS].sort());
  assert.equal(Object.keys(def.crisisOverrides).length, POST_CRIMEAN_ACT5_CRISES.length);

  const post1856 = buildCommunityModPreset('post_paris_1856', INITIAL_NAIBATES);
  assert.equal(post1856.postCrimeanConfig.startInPostCrimeanEra, true);
  assert.equal(post1856.postCrimeanConfig.startingBranchMode, 'black_sea_corridor');
  assert.equal(post1856.postCrimeanConfig.customDilemmas.length, 1);

  ['akhulgo_1839', 'golden_age_1843', 'historical_1845', 'post_paris_1856', 'baryatinsky_1857'].forEach(
    (presetId) => {
      const pr = buildCommunityModPreset(presetId, INITIAL_NAIBATES);
      assert.equal(pr.naibates.length, INITIAL_NAIBATES.length);
      assert.equal(detectCyrillicLeaksInEnglishText(pr.titleEn).ok, true);
      assert.equal(detectCyrillicLeaksInEnglishText(pr.yearLabelEn).ok, true);
    }
  );
  const dil = createSamplePostCrimeanDilemma(1);
  assert.equal(detectCyrillicLeaksInEnglishText(dil.titleEn).ok, true);
  assert.equal(detectCyrillicLeaksInEnglishText(dil.contextEn).ok, true);
  assert.equal(detectCyrillicLeaksInEnglishText(dil.optionA.labelEn).ok, true);
  assert.equal(detectCyrillicLeaksInEnglishText(dil.optionB.labelEn).ok, true);
});

test('138. evaluateModFourBranchBalance projects accurate 4-branch survival, detects branch skew & hardcore mods', () => {
  const canon = buildCommunityModPreset('historical_1845', INITIAL_NAIBATES);
  const canonPreview = evaluateModFourBranchBalance(canon);
  assert.equal(canonPreview.branches.length, 4);
  assert.equal(canonPreview.verdictId, 'balanced');
  assert.ok(canonPreview.healthScore >= 80, `Expected canon health >= 80, got ${canonPreview.healthScore}`);
  assert.equal(detectCyrillicLeaksInEnglishText(canonPreview.verdictEn).ok, true);
  assert.equal(detectCyrillicLeaksInEnglishText(canonPreview.adviceEn).ok, true);

  // Skew one single branch heavily to trigger branch imbalance detection
  const skewed = buildCommunityModPreset('historical_1845', INITIAL_NAIBATES);
  skewed.postCrimeanConfig.branchOverrides.black_sea_corridor.powderDelta = 24;
  skewed.postCrimeanConfig.branchOverrides.black_sea_corridor.strikePressurePctDelta = -20;
  const skewedPreview = evaluateModFourBranchBalance(skewed);
  assert.equal(skewedPreview.verdictId, 'skewed');
  assert.ok(skewedPreview.branchSpreadPct > 22);

  // Extreme 1857 Baryatinsky preset registers hardcore survival challenge
  const hard = buildCommunityModPreset('baryatinsky_1857', INITIAL_NAIBATES);
  const hardPreview = evaluateModFourBranchBalance(hard);
  assert.equal(hardPreview.verdictId, 'hardcore');
  assert.ok(hardPreview.avgMasterSurvivalPct < canonPreview.avgMasterSurvivalPct - 20);
});

test('139. serializeCommunityModPackage & validateAndNormalizeModPackage handle .imamat-mod.json round-trip & v1 migration', () => {
  const post1856 = buildCommunityModPreset('post_paris_1856', INITIAL_NAIBATES);
  const pkg = serializeCommunityModPackage(post1856);
  assert.ok(pkg.filename.endsWith(MOD_FILE_EXTENSION));
  assert.equal(pkg.payload.schemaVersion, MOD_PACKAGE_SCHEMA_VERSION);
  assert.equal(pkg.payload.fourBranchBalancePreview.branches.length, 4);

  const reimported = validateAndNormalizeModPackage(pkg.json, INITIAL_NAIBATES);
  assert.equal(reimported.ok, true);
  assert.equal(reimported.migratedFromV1, false);
  assert.equal(reimported.draft.modId, post1856.modId);
  assert.equal(reimported.draft.postCrimeanConfig.startingBranchMode, 'black_sea_corridor');
  assert.equal(reimported.draft.postCrimeanConfig.customDilemmas.length, 1);

  // Legacy v1 UE5 JSON auto-migration
  const legacyV1 = JSON.stringify({
    schemaVersion: 'ImamatCustomScenarioMod_UE5_5_v1',
    modId: 'Mod_Legacy_1845',
    titleRu: 'Легаси мод',
    titleEn: 'Legacy Mod',
    initialResources: { gunpowder: 220, provisions: 1500, silver: 700, authority: 88, ottomanSupport: 50 },
    DT_Naibates_1845: INITIAL_NAIBATES
  });
  const migrated = validateAndNormalizeModPackage(legacyV1, INITIAL_NAIBATES);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migratedFromV1, true);
  assert.ok(migrated.draft.postCrimeanConfig.branchOverrides.black_sea_corridor);

  // Safe rejection of corrupt or schema-invalid payloads
  assert.equal(validateAndNormalizeModPackage('{bad-json', INITIAL_NAIBATES).ok, false);
  assert.equal(validateAndNormalizeModPackage('{"modId":"empty"}', INITIAL_NAIBATES).ok, false);
});

test('140. buildModCrisesQueue applies Act V enable/turn overrides and injects bilingual community dilemmas', () => {
  const post1856 = buildCommunityModPreset('post_paris_1856', INITIAL_NAIBATES);
  post1856.postCrimeanConfig.crisisOverrides.crisis_gunib_council_1859.enabled = false;
  post1856.postCrimeanConfig.crisisOverrides.crisis_paris_baryatinsky_1856.unlockTurn = 2;

  const queue = buildModCrisesQueue(INITIAL_HISTORICAL_CRISES, post1856.postCrimeanConfig);
  assert.equal(queue.some((c) => c.id === 'crisis_gunib_council_1859'), false);
  const paris = queue.find((c) => c.id === 'crisis_paris_baryatinsky_1856');
  assert.equal(paris?.unlockTurn, 2);

  const custom = queue.find((c) => c.isCommunityModDilemma);
  assert.ok(custom, 'Custom 1856-1859 community dilemma must be injected into live crises queue');
  assert.equal(custom.options.length, 2);
  assert.equal(detectCyrillicLeaksInEnglishText(custom.titleEn).ok, true);
  assert.equal(detectCyrillicLeaksInEnglishText(custom.actBadgeEn).ok, true);
  assert.equal(detectCyrillicLeaksInEnglishText(custom.options[0].effectSummaryEn).ok, true);
});

test('141. computePostCrimeanAftermath & computeBaseTurnEconomy honor Mod Builder 2.0 branch overrides live', () => {
  const customOverrides = createDefaultPostCrimeanConfig().branchOverrides;
  customOverrides.black_sea_corridor.powderDelta = 14;
  customOverrides.black_sea_corridor.strikePressurePctDelta = -12;

  const aft = computePostCrimeanAftermath({
    turn: 1,
    activeScenarioId: 'camp_1845',
    crimeanDirective: 'black_sea_corridor',
    shaliHeld: true,
    postCrimeanOverrides: customOverrides,
    forcePostCrimeanEra: true
  });
  assert.equal(aft.isPostCrimeanEra, true);
  assert.equal(aft.powderDelta, 14);
  assert.equal(aft.strikePressurePctDelta, -12);

  const ecoCanon = computeBaseTurnEconomy({
    nextTurnNum: 10,
    nizamModifiers: { powderPerTurnBonus: 0, provisionsPerTurnBonus: 0, silverPerTurnBonus: 0 },
    seasonClimate: { powderMod: 0, provisionsMod: 0, imperialPressureMod: 0 },
    naibates: INITIAL_NAIBATES,
    ottomanSupport: 48,
    crimeanDirective: 'black_sea_corridor'
  });
  const ecoMod = computeBaseTurnEconomy({
    nextTurnNum: 10,
    nizamModifiers: { powderPerTurnBonus: 0, provisionsPerTurnBonus: 0, silverPerTurnBonus: 0 },
    seasonClimate: { powderMod: 0, provisionsMod: 0, imperialPressureMod: 0 },
    naibates: INITIAL_NAIBATES,
    ottomanSupport: 48,
    crimeanDirective: 'black_sea_corridor',
    postCrimeanOverrides: customOverrides
  });
  assert.equal(ecoMod.powderDelta - ecoCanon.powderDelta, 9, 'Custom +14 vs canon +5 must add exactly +9 powder/turn');
});

const REPO_ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('142. STEAM_TRAILER_STORYBOARD_SHOTS (v2.6) syncs 4-branch 1853-1859, 3D VFX, Audio 5.1 & Mod Builder 2.0 with 0 EN leaks', () => {
  assert.equal(STEAM_TRAILER_STORYBOARD_SHOTS.length, 6);
  const allEn = STEAM_TRAILER_STORYBOARD_SHOTS.map(
    (s) => `${s.titleEn} ${s.audioLayerEn} ${s.voiceoverEn}`
  ).join(' ');
  assert.ok(allEn.includes('4-Season') || allEn.includes('4 seasons') || allEn.includes('winter blizzards'));
  assert.ok(allEn.includes('Audio 5.1'));
  assert.ok(allEn.includes('Replay'));
  assert.ok(allEn.includes('FTacticalBattleResult'));
  assert.ok(allEn.includes('1853–1859') && allEn.includes('Mod Builder 2.0'));
  assert.ok(allEn.includes('Steam Next Fest'));

  STEAM_TRAILER_STORYBOARD_SHOTS.forEach((shot) => {
    assert.equal(detectCyrillicLeaksInEnglishText(shot.titleEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(shot.audioLayerEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(shot.voiceoverEn).ok, true);
  });
});

test('143. UE5 DT_CrimeanWindow_1853_1856 & DT_PostCrimeanBranches_1856_1859 match turnEngine 4-branch math & benchmarks', () => {
  const dtDir = path.join(REPO_ROOT_DIR, '04_UE5_ImamatWargame', 'Content', 'DataTables');
  const dirRows = JSON.parse(fs.readFileSync(path.join(dtDir, 'DT_CrimeanWindow_1853_1856.json'), 'utf8'));
  const branchRows = JSON.parse(fs.readFileSync(path.join(dtDir, 'DT_PostCrimeanBranches_1856_1859.json'), 'utf8'));

  assert.equal(dirRows.length, CRIMEAN_WINDOW_DIRECTIVES.length);
  assert.equal(branchRows.length, 4);

  CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859.forEach((bench) => {
    const ueRow = branchRows.find((r) => r.BranchID === bench.id);
    assert.ok(ueRow, `Missing UE5 row for branch ${bench.id}`);
    assert.equal(ueRow.MonteCarloMasterSurvivalPct, bench.masterSurvivalPct);
    assert.equal(ueRow.MonteCarloMilitarySurvivalPct, bench.militarySurvivalPct);
    const leg = POST_CRIMEAN_LEGACIES[bench.id];
    assert.equal(ueRow.PowderDeltaPerTurn, leg.powderDelta);
    assert.equal(ueRow.StrikePressurePctDelta, leg.strikePressurePctDelta);
    assert.equal(ueRow.ClearingPenaltyMult, leg.clearingPenaltyMult);
    assert.equal(detectCyrillicLeaksInEnglishText(ueRow.TitleEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(ueRow.TriumphEpilogueEn).ok, true);
  });
});

test('144. UE5 ST_ImamatMaster_RU_EN ships >= 90 synced RU/EN rows incl. 1853-1859, Audio 5.1, Replays & Mod Builder 2.0', () => {
  const stPath = path.join(
    REPO_ROOT_DIR,
    '04_UE5_ImamatWargame',
    'Content',
    'DataTables',
    'ST_ImamatMaster_RU_EN.json'
  );
  const rows = JSON.parse(fs.readFileSync(stPath, 'utf8'));
  assert.ok(rows.length >= 90, `Expected >= 90 String Table rows, got ${rows.length}`);
  const keys = new Set(rows.map((r) => r.Key || r.Name));
  [
    'CRIMEAN_DIR_01_BLACK_SEA',
    'POST_CRIMEAN_02_TRABZON',
    'POST_CRIMEAN_03_ALAZANI',
    'POST_CRIMEAN_04_SHALI_GRANARY',
    'AUDIO_51_STUDIO_ENGINE',
    'TACTICAL_LIVE_FEED_REPLAY',
    'TACTICAL_DEBRIEF_RESULT_CARD',
    'MOD_BUILDER_20_STUDIO',
    'NEXT_FEST_DEMO_HOOK'
  ].forEach((k) => assert.ok(keys.has(k), `Missing UE5 String Table key: ${k}`));

  rows.forEach((r) => {
    assert.equal(
      detectCyrillicLeaksInEnglishText(r.TranslationEN || '').ok,
      true,
      `Cyrillic leak in UE5 StringTable EN row ${r.Key}: ${r.TranslationEN}`
    );
  });
});

test('145. Steam Workshop .imamat-mod.json flagship & 60s Trailer Timeline v2.6 validate cleanly', () => {
  const modPath = path.join(
    REPO_ROOT_DIR,
    '05_Steam_Release_and_Playtest_Kit',
    'Workshop_Mods',
    'Mod_1856_PostParis_Crossroads.imamat-mod.json'
  );
  const rawMod = fs.readFileSync(modPath, 'utf8');
  const validated = validateAndNormalizeModPackage(rawMod, INITIAL_NAIBATES);
  assert.equal(validated.ok, true);
  assert.equal(validated.migratedFromV1, false);
  assert.equal(validated.draft.postCrimeanConfig.startingBranchMode, 'black_sea_corridor');
  assert.equal(validated.draft.postCrimeanConfig.customDilemmas.length, 1);

  const timelinePath = path.join(
    REPO_ROOT_DIR,
    '05_Steam_Release_and_Playtest_Kit',
    'Trailer_PostProduction',
    'Imamat_Steam_Trailer_60s_Timeline.json'
  );
  const tl = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
  assert.equal(tl.schemaVersion, 'ImamatTrailerPostProd_v2.6');
  assert.equal(tl.shotsCount, 6);
  tl.shots.forEach((s) => {
    assert.equal(detectCyrillicLeaksInEnglishText(s.titleEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(s.voEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(s.lowerThirdEn).ok, true);
  });
});

test('146. Upper Gunib 1859 plateau catalog & createInitialGunibState honor 4 Crimean branches with 0 EN leaks', () => {
  assert.equal(GUNIB_SECTORS.length, 4);
  assert.equal(GUNIB_WAVE_META.length, 4);

  GUNIB_SECTORS.forEach((s) => {
    assert.equal(detectCyrillicLeaksInEnglishText(s.shortEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(s.nameEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(s.loreEn).ok, true);
  });
  GUNIB_WAVE_META.forEach((w) => {
    assert.equal(detectCyrillicLeaksInEnglishText(w.titleEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(w.briefEn).ok, true);
  });

  const stTrabzon = createInitialGunibState({ postCrimeanBranch: 'trabzon_arsenal' });
  const stParis = createInitialGunibState({ postCrimeanBranch: 'paris_neutrality' });
  assert.ok(stTrabzon.powderReserve > stParis.powderReserve);
  assert.equal(stTrabzon.columns.length, 3);
  assert.equal(computeGunibRimIntegrity(stTrabzon), 97);
  assert.equal(detectCyrillicLeaksInEnglishText(stTrabzon.lastActionSummaryEn).ok, true);
});

test('147. executeGunibPlateauAction drives all 5 plateau orders, resource guards & victory outcomes', () => {
  let st = createInitialGunibState({ postCrimeanBranch: 'alazani_offensive' });
  const r1 = executeGunibPlateauAction(st, 'rock_avalanche', 'gates', { gazyrCharges: 18 });
  assert.equal(r1.blocked, false);
  assert.equal(r1.resultDelta.powderUsed, 0);
  assert.equal(r1.feedEvent.replayKind, 'gunib_avalanche');
  assert.equal(detectCyrillicLeaksInEnglishText(r1.feedEvent.titleEn).ok, true);
  assert.equal(detectCyrillicLeaksInEnglishText(r1.feedEvent.subtitleEn).ok, true);
  st = r1.nextState;
  assert.equal(st.bouldersRemaining, 3);

  const r2 = executeGunibPlateauAction(st, 'plateau_canister', 'cliff_trail', { gazyrCharges: 18 });
  assert.equal(r2.blocked, false);
  assert.equal(r2.resultDelta.powderUsed, 4);
  st = r2.nextState;

  const r3 = executeGunibPlateauAction(st, 'fog_sniper_screen', 'birch_grove', { gazyrCharges: 18 });
  assert.equal(r3.blocked, false);
  assert.equal(r3.resultDelta.gazyrUsed, 2);
  st = r3.nextState;

  const r4 = executeGunibPlateauAction(st, 'kindjal_countercharge', 'gates', { gazyrCharges: 16 });
  assert.equal(r4.blocked, false);
  st = r4.nextState;

  // Проверка блокировки при нехватке газырей
  const blockedSniper = executeGunibPlateauAction(st, 'fog_sniper_screen', 'gates', { gazyrCharges: 1 });
  assert.equal(blockedSniper.blocked, true);

  // Проверка развязки в Берёзовой роще (прорыв при высокой морали ветви alazani_offensive)
  const r5 = executeGunibPlateauAction(st, 'parley_or_breakout', 'birch_grove', { gazyrCharges: 14 });
  assert.equal(r5.blocked, false);
  const verdict = evaluateGunibVictoryStatus(r5.nextState);
  assert.equal(verdict.isVictory, true);
  assert.ok(['repelled_storm', 'mountain_breakout', 'honorable_parley'].includes(verdict.outcomeKey));
  assert.equal(detectCyrillicLeaksInEnglishText(verdict.headlineEn).ok, true);
  assert.equal(detectCyrillicLeaksInEnglishText(verdict.epilogueEn).ok, true);
});

test('148. resolveReplayCameraFocus & buildTacticalDebriefSummary support Upper Gunib 3D plateau natively', () => {
  const focus = resolveReplayCameraFocus({ arena: 'gunib', sectorId: 'cliff_trail', replayKind: 'gunib_avalanche' }, 'gunib');
  assert.equal(focus.arena, 'gunib');
  assert.equal(focus.presetId, 'cliff_trail');
  assert.ok(Math.abs(focus.panZ - -6.2) < 1e-6);

  let st = createInitialGunibState({ postCrimeanBranch: 'shali_consolidation' });
  st = executeGunibPlateauAction(st, 'rock_avalanche', 'gates', { gazyrCharges: 18 }).nextState;
  st = executeGunibPlateauAction(st, 'plateau_canister', 'cliff_trail', { gazyrCharges: 18 }).nextState;
  st = executeGunibPlateauAction(st, 'parley_or_breakout', 'birch_grove', { gazyrCharges: 18 }).nextState;

  const summary = buildTacticalDebriefSummary({
    tacticalMode: 'gunib_plateau',
    activeTacticalNaibate: INITIAL_NAIBATES[0],
    tacticalBattleSession: {
      pressureDropAccum: st.pressureDropAccum,
      capturedPowderPoods: 8,
      capturedSilverRubles: 420,
      expendedPowderPoods: 4,
      garrisonCasualties: st.totalCasualties
    },
    gunibState: st
  });
  assert.equal(summary.isVictory, true);
  assert.ok(summary.modeLabelRu.includes('Верхний Гуниб'));
  assert.ok(summary.modeLabelEn.includes('Upper Gunib'));
  assert.equal(detectCyrillicLeaksInEnglishText(summary.modeLabelEn).ok, true);
});

test('149. HISTORICAL_CHALLENGES covers all 5 trials across all 3 tactical 3D arenas with 0 EN Cyrillic leaks', () => {
  assert.equal(HISTORICAL_CHALLENGES.length, 5);
  const arenas = new Set(HISTORICAL_CHALLENGES.map((c) => c.arenaMode));
  assert.equal(arenas.has('milyutin_siege'), true);
  assert.equal(arenas.has('forest_spline'), true);
  assert.equal(arenas.has('gunib_plateau'), true);

  HISTORICAL_CHALLENGES.forEach((ch) => {
    assert.ok(getChallengeById(ch.id));
    [ch.difficultyEn, ch.badgeEn, ch.titleEn, ch.subtitleEn, ch.objectiveEn, ch.sRankCriteriaEn].forEach((str) => {
      assert.equal(detectCyrillicLeaksInEnglishText(str).ok, true, `Cyrillic leak in ${ch.id}: ${str}`);
    });
  });
});

test('150. evaluateChallengeResult & saveChallengeMedal preserve best S/A/B/C rank and compute commander mastery tier', () => {
  const mem = {};
  const mockStorage = {
    getItem: (k) => mem[k] || null,
    setItem: (k, v) => {
      mem[k] = String(v);
    }
  };

  const dargoGold = evaluateChallengeResult('trial_dargo_1845', {
    isVictory: true,
    pressureDrop: 28,
    finalCasualties: 22,
    enemyLoss: 850,
    severMapSupplyLine: true
  });
  assert.equal(dargoGold.grade, 'S');
  assert.equal(dargoGold.completed, true);
  assert.equal(detectCyrillicLeaksInEnglishText(dargoGold.nextTipEn).ok, true);

  saveChallengeMedal('trial_dargo_1845', dargoGold, mockStorage);
  // Повторное прохождение с более слабым рангом B не должно ухудшать сохранённый ранг S
  saveChallengeMedal(
    'trial_dargo_1845',
    { completed: true, grade: 'B', score: 300, completedAt: '2026-12-06T12:00:00Z' },
    mockStorage
  );
  const loaded = loadChallengeMedals(mockStorage);
  assert.equal(loaded.trial_dargo_1845.grade, 'S');
  assert.equal(loaded.trial_dargo_1845.attempts, 2);

  // Проходим все 5 испытаний на ранг S → звание «Великий Мудир Имамата (5/5 S)»
  HISTORICAL_CHALLENGES.forEach((ch) => {
    saveChallengeMedal(ch.id, { completed: true, grade: 'S', score: 1200 }, mockStorage);
  });
  const stats = computeChallengeCompletionStats(loadChallengeMedals(mockStorage));
  assert.equal(stats.completedCount, 5);
  assert.equal(stats.goldSCount, 5);
  assert.ok(stats.tierRu.includes('5/5 S'));
  assert.equal(detectCyrillicLeaksInEnglishText(stats.tierEn).ok, true);
});

test('151. GRAPHICS_QUALITY_PROFILES & detectRecommendedGraphicsTier classify mobile/laptop/desktop with 0 EN leaks', () => {
  assert.deepEqual(GRAPHICS_QUALITY_ORDER, ['auto', 'ultra', 'balanced', 'mobile']);
  GRAPHICS_QUALITY_ORDER.forEach((id) => {
    const prof = GRAPHICS_QUALITY_PROFILES[id];
    assert.ok(prof);
    assert.equal(detectCyrillicLeaksInEnglishText(prof.labelEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(prof.shortEn).ok, true);
    assert.equal(detectCyrillicLeaksInEnglishText(prof.descEn).ok, true);
  });

  const mobileTier = detectRecommendedGraphicsTier({
    window: { innerWidth: 390, innerHeight: 844, matchMedia: () => ({ matches: true }) },
    navigator: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', hardwareConcurrency: 6, deviceMemory: 4 }
  });
  const laptopTier = detectRecommendedGraphicsTier({
    window: { innerWidth: 1366, innerHeight: 768, matchMedia: () => ({ matches: false }) },
    navigator: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', hardwareConcurrency: 4, deviceMemory: 4 }
  });
  const desktopTier = detectRecommendedGraphicsTier({
    window: { innerWidth: 1920, innerHeight: 1080, matchMedia: () => ({ matches: false }) },
    navigator: { userAgent: 'Mozilla/5.0 (Macintosh; Apple Silicon)', hardwareConcurrency: 10, deviceMemory: 16 }
  });

  assert.equal(mobileTier, 'mobile');
  assert.equal(laptopTier, 'balanced');
  assert.equal(desktopTier, 'ultra');
});

test('152. graphicsQualityEngine pub/sub, persistence & live FPS telemetry propagate live across all 4 WebGL2 scenes', () => {
  resetGraphicsQualityStateForTests();
  const mem = {};
  const mockStore = {
    getItem: (k) => mem[k] || null,
    setItem: (k, v) => {
      mem[k] = String(v);
    }
  };

  let receivedProfile = null;
  const unsubQ = subscribeGraphicsQuality((eff) => {
    receivedProfile = eff;
  });
  const effMob = setGraphicsQualityProfile('mobile', mockStore);
  assert.equal(effMob.effectiveTier, 'mobile');
  assert.equal(effMob.gtaoEnabled, false);
  assert.equal(effMob.bloomEnabled, false);
  assert.equal(effMob.maxDpr, 1.2);
  assert.equal(receivedProfile?.effectiveTier, 'mobile');
  assert.equal(loadGraphicsQualityProfile(mockStore), 'mobile');

  const effUltra = resolveEffectiveGraphicsSettings('ultra');
  assert.equal(effUltra.gtaoEnabled, true);
  assert.equal(effUltra.bloomEnabled, true);
  assert.equal(effUltra.maxDpr, 2.0);
  unsubQ();

  let lastFpsEvt = null;
  const unsubFps = subscribeLive3DFps((snap) => {
    lastFpsEvt = snap;
  });
  reportLive3DFps(58.6, 'gunib_plateau');
  assert.equal(getLive3DFpsSnapshot().fps, 59);
  assert.equal(lastFpsEvt?.arena, 'gunib_plateau');
  unsubFps();
  resetGraphicsQualityStateForTests();
});

test('153. exportArtifactsBuilders generate valid HTML Diploma, SRT/EDL, Steam v2.7 Announcement & Firman', () => {
  const html = buildCommanderSealHtml({
    lang: 'ru',
    seal: {
      sealHash: 'SHM-2026-V27',
      rankRu: 'Великий Мудир',
      rankEn: 'Grand Mudir',
      medalRu: 'Звезда Шамиля',
      medalEn: 'Star of Shamil',
      lastSnap: { victoryScore: 91, vedenoPowder: 180, regionalPowder: 420, totalStress: 32, siegesCount: 1 }
    },
    general: IMPERIAL_GENERALS[0],
    historyLength: 14
  });
  assert.ok(html.includes('SHM-2026-V27'));
  assert.ok(html.includes('600 пуд.'));

  const srtEn = buildTrailerSrt(STEAM_TRAILER_STORYBOARD_SHOTS, 'en');
  assert.ok(srtEn.includes('00:00:00,000 --> 00:00:10,000'));
  assert.equal(detectCyrillicLeaksInEnglishText(srtEn).ok, true);

  const edl = buildTrailerEdl(STEAM_TRAILER_STORYBOARD_SHOTS);
  assert.ok(edl.includes('TITLE: IMAMAT_DIVAN_KHANA_STEAM_TRAILER_60S'));
  assert.ok(edl.includes('SHOT_06'));

  const md = buildSteamAnnouncementMd({
    turn: 8,
    victoryScore: 84,
    controlledCount: 9,
    gunpowder: 210,
    activeDoctrineObj: IMPERIAL_GENERALS[0],
    sealSummary: { sealHash: 'SHM-TEST', rankRu: 'Мудир', rankEn: 'Mudir' },
    shots: STEAM_TRAILER_STORYBOARD_SHOTS
  });
  assert.ok(md.includes('Vertical Slice v2.7'));
  assert.ok(md.includes('Upper Gunib'));

  const firman = buildDiplomaticDispatchMd({
    dispatch: {
      id: 'd1',
      year: 1853,
      recipientRu: 'Султан',
      recipientEn: 'Sultan',
      routeRu: 'Трабзон',
      routeEn: 'Trabzon',
      archiveCipher: 'BOA-1853',
      arabicHeader: 'بسم الله',
      excerptRu: 'Текст',
      excerptEn: 'Text',
      effectSummaryRu: 'Эффект',
      effectSummaryEn: 'Effect'
    },
    preview: { chance: 82, escortBonus: 14, toneBonus: 12 },
    sealSummary: { sealHash: 'SHM-DIP' }
  });
  assert.ok(firman.includes('BOA-1853'));
  assert.ok(firman.includes('82%'));
});

test('154. index.html includes instant-paint #imamat-boot-splash before JS bundle mount', () => {
  const indexHtmlPath = path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана', 'index.html');
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  assert.ok(html.includes('id="imamat-boot-splash"'));
  assert.ok(html.indexOf('id="imamat-boot-splash"') < html.indexOf('/src/main.jsx'));
});

test('155. createHeroCedarGeometrySet generates valid right-handed tiered Cedar geometry for hero and forest LODs across 3 variants', () => {
  assert.equal(HERO_TREE_SPECIES.cedar.id, 'cedar');
  assert.equal(HERO_TREE_SPECIES.cedar.variantCount, 3);

  const hero0 = createHeroCedarGeometrySet({ variant: 0, lod: 'hero' });
  const hero1 = createHeroCedarGeometrySet({ variant: 1, lod: 'hero' });
  const forest0 = createHeroCedarGeometrySet({ variant: 0, lod: 'forest' });

  for (const attr of ['position', 'normal', 'uv', 'color', 'aWind', 'aSnowUp']) {
    assert.ok(hero0.trunkGeo.attributes[attr], `Cedar trunk missing ${attr}`);
    assert.ok(hero0.foliageGeo.attributes[attr], `Cedar foliage missing ${attr}`);
  }
  const heroTris = hero0.trunkGeo.index.count / 3 + hero0.foliageGeo.index.count / 3;
  const forestTris = forest0.trunkGeo.index.count / 3 + forest0.foliageGeo.index.count / 3;
  assert.ok(heroTris > 6000 && heroTris < 14000, `Unexpected Cedar hero tris: ${heroTris}`);
  assert.ok(forestTris < heroTris, `Forest LOD (${forestTris}) must be lighter than Hero LOD (${heroTris})`);
  assert.ok(hero0.trunkGeo.boundingBox.max.y > 2.0, 'Cedar trunk should reach > 2.0 world height');
  assert.ok(hero0.foliageGeo.boundingBox.max.y > 2.1, 'Cedar crown should top > 2.1 world height');
  // Variants must be deterministically distinct
  assert.notEqual(hero0.foliageGeo.attributes.position.getX(10), hero1.foliageGeo.attributes.position.getX(10));

  hero0.trunkGeo.dispose();
  hero0.foliageGeo.dispose();
  hero1.trunkGeo.dispose();
  hero1.foliageGeo.dispose();
  forest0.trunkGeo.dispose();
  forest0.foliageGeo.dispose();
});

test('156. createHeroWalnutGeometrySet generates wide-domed 7-limb Caucasian Walnut geometry for hero and forest LODs across 3 variants', () => {
  assert.equal(HERO_TREE_SPECIES.walnut.id, 'walnut');
  assert.equal(HERO_TREE_SPECIES.walnut.latin, 'Juglans regia');

  const hero0 = createHeroWalnutGeometrySet({ variant: 0, lod: 'hero' });
  const hero2 = createHeroWalnutGeometrySet({ variant: 2, lod: 'hero' });
  const forest0 = createHeroWalnutGeometrySet({ variant: 0, lod: 'forest' });

  for (const attr of ['position', 'normal', 'uv', 'color', 'aWind', 'aSnowUp']) {
    assert.ok(hero0.trunkGeo.attributes[attr], `Walnut trunk missing ${attr}`);
    assert.ok(hero0.foliageGeo.attributes[attr], `Walnut foliage missing ${attr}`);
  }
  const heroTris = hero0.trunkGeo.index.count / 3 + hero0.foliageGeo.index.count / 3;
  const forestTris = forest0.trunkGeo.index.count / 3 + forest0.foliageGeo.index.count / 3;
  assert.ok(heroTris > 5000 && heroTris < 12000, `Unexpected Walnut hero tris: ${heroTris}`);
  assert.ok(forestTris < heroTris, `Forest LOD (${forestTris}) must be lighter than Hero LOD (${heroTris})`);
  const spreadX = hero0.foliageGeo.boundingBox.max.x - hero0.foliageGeo.boundingBox.min.x;
  assert.ok(spreadX > 2.0, `Walnut crown spread (${spreadX}) should form a wide spreading dome`);
  assert.notEqual(hero0.foliageGeo.attributes.position.getX(12), hero2.foliageGeo.attributes.position.getX(12));

  hero0.trunkGeo.dispose();
  hero0.foliageGeo.dispose();
  hero2.trunkGeo.dispose();
  hero2.foliageGeo.dispose();
  forest0.trunkGeo.dispose();
  forest0.foliageGeo.dispose();
});

test('157. Hero Cedar & Walnut table LOD meets GPU budget and is wired across all 4 WebGL2 scenes', () => {
  const cedarTable = createHeroCedarGeometrySet({ variant: 0, lod: 'table' });
  const walnutTable = createHeroWalnutGeometrySet({ variant: 0, lod: 'table' });
  const cedarTableTris = cedarTable.trunkGeo.index.count / 3 + cedarTable.foliageGeo.index.count / 3;
  const walnutTableTris = walnutTable.trunkGeo.index.count / 3 + walnutTable.foliageGeo.index.count / 3;
  assert.ok(cedarTableTris > 400 && cedarTableTris < 1300, `Cedar table LOD tris out of budget: ${cedarTableTris}`);
  assert.ok(walnutTableTris > 350 && walnutTableTris < 1100, `Walnut table LOD tris out of budget: ${walnutTableTris}`);
  cedarTable.trunkGeo.dispose();
  cedarTable.foliageGeo.dispose();
  walnutTable.trunkGeo.dispose();
  walnutTable.foliageGeo.dispose();

  const scenes = [
    'src/views/map/CaucasusTable3DViewport.jsx',
    'src/views/tabs/GorgeCutaway3DViewport.jsx',
    'src/views/tabs/ForestAmbush3DViewport.jsx',
    'src/views/tabs/GunibPlateau3DViewport.jsx'
  ];
  for (const rel of scenes) {
    const code = fs.readFileSync(path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана', rel), 'utf8');
    assert.ok(code.includes('createCaucasusHeroForestPack'), `${rel} must use createCaucasusHeroForestPack`);
  }
});

test('158. Hero Undergrowth (Caucasian Fern & Rhododendron) generates valid curved 3D geometry across forest and table LODs', () => {
  assert.equal(HERO_FLORA_AND_ROCKS_META.fern.id, 'fern');
  assert.equal(HERO_FLORA_AND_ROCKS_META.rhododendron.id, 'rhododendron');
  assert.equal(HERO_FLORA_AND_ROCKS_META.limestoneRock.id, 'limestone_rock');

  const fernForest0 = createHeroFernGeometry({ variant: 0, lod: 'forest' });
  const fernForest1 = createHeroFernGeometry({ variant: 1, lod: 'forest' });
  const fernTable0 = createHeroFernGeometry({ variant: 0, lod: 'table' });
  const rhodoForest0 = createHeroRhododendronGeometry({ variant: 0, lod: 'forest' });
  const rhodoTable0 = createHeroRhododendronGeometry({ variant: 0, lod: 'table' });

  for (const geo of [fernForest0, fernTable0, rhodoForest0, rhodoTable0]) {
    for (const attr of ['position', 'normal', 'uv', 'color', 'aWind', 'aSnowUp']) {
      assert.ok(geo.attributes[attr], `Undergrowth geometry missing ${attr}`);
    }
    assert.ok(geo.index && geo.index.count > 0, 'Undergrowth geometry must be indexed');
  }
  assert.ok(fernTable0.index.count < fernForest0.index.count, 'Fern table LOD must be lighter than forest LOD');
  assert.ok(rhodoTable0.index.count < rhodoForest0.index.count, 'Rhododendron table LOD must be lighter than forest LOD');
  assert.notEqual(fernForest0.attributes.position.getX(6), fernForest1.attributes.position.getX(6));

  fernForest0.dispose();
  fernForest1.dispose();
  fernTable0.dispose();
  rhodoForest0.dispose();
  rhodoTable0.dispose();
});

test('159. Hero Stratified Limestone Rocks generate valid outcrop/boulder/crag geometry and both packs are wired across all 4 WebGL2 scenes', () => {
  for (const style of ['outcrop', 'boulder', 'crag']) {
    const g0 = createHeroMountainRockGeometry({ style, variant: 0, lod: 'forest' });
    const g1 = createHeroMountainRockGeometry({ style, variant: 1, lod: 'forest' });
    const gt = createHeroMountainRockGeometry({ style, variant: 0, lod: 'table' });
    for (const attr of ['position', 'normal', 'uv', 'color']) {
      assert.ok(g0.attributes[attr], `Limestone ${style} missing ${attr}`);
    }
    assert.ok(g0.boundingBox.min.y < 0.0, `Limestone ${style} must have a sunk root skirt to avoid floating`);
    assert.ok(g0.boundingBox.max.y > 0.3, `Limestone ${style} must have positive height above ground`);
    assert.notEqual(g0.attributes.position.getX(4), g1.attributes.position.getX(4));
    g0.dispose();
    g1.dispose();
    gt.dispose();
  }

  const scenes = [
    'src/views/map/CaucasusTable3DViewport.jsx',
    'src/views/tabs/GorgeCutaway3DViewport.jsx',
    'src/views/tabs/ForestAmbush3DViewport.jsx',
    'src/views/tabs/GunibPlateau3DViewport.jsx'
  ];
  for (const rel of scenes) {
    const code = fs.readFileSync(path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана', rel), 'utf8');
    assert.ok(code.includes('createCaucasusHeroUndergrowthPack'), `${rel} must use createCaucasusHeroUndergrowthPack`);
    assert.ok(code.includes('createCaucasusHeroRocksPack'), `${rel} must use createCaucasusHeroRocksPack`);
  }
});

test('160. Mountain water caustics/ACES shader, stratified limestone cliffs, and Upper Gunib volumetric cloud sea & stone architecture are wired cleanly', () => {
  const shaderCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/tacticalBattle3DShaders.js'),
    'utf8'
  );
  assert.ok(shaderCode.includes('causticA') && shaderCode.includes('tonemapping_fragment'), 'River shader must include caustics and ACES tonemapping');
  assert.ok(shaderCode.includes('paleLimestone') && shaderCode.includes('strataFissure'), 'Battle terrain shader must include steep Dagestan limestone cliff strata');

  const gunibCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/GunibPlateau3DViewport.jsx'),
    'utf8'
  );
  assert.ok(gunibCode.includes('createCloudDeckMaterial') && gunibCode.includes('uMesaMaskTex'), 'Gunib must use volumetric 360 cloud sea shader');
  assert.ok(gunibCode.includes('buildCrenellatedWall') && gunibCode.includes('buildMountainSaklya'), 'Gunib must build crenellated gate walls and mountain saklyas');
  assert.ok(gunibCode.includes('minaretShaft') && gunibCode.includes('createHearthSmokeSystem'), 'Gunib must include Mosque minaret and rising hearth smoke');
});

test('161. mapLabelDeclutter solves 2D label collisions with leader stems, mobile compaction, safe top HUD zone & concise siege hotspot', () => {
  assert.deepEqual(LABEL_DENSITY_MODES, ['smart', 'all', 'minimal']);
  assert.equal(cycleLabelDensityMode('smart'), 'all');
  assert.equal(cycleLabelDensityMode('all'), 'minimal');
  assert.equal(cycleLabelDensityMode('minimal'), 'smart');
  assert.equal(getLabelDensityMeta('minimal').shortEn, 'Clean');

  const compact = compactMapLabelText('Кн. М. С. Воронцов → Карата • 2х (4200)', 22);
  assert.ok(compact.length <= 22 && compact.includes('Воронцов'), `Unexpected compact label: ${compact}`);

  // 4 densely packed labels projected on the exact same pixel -> solver must separate them with 0 overlaps & nudged stems
  const stacked = [
    { key: 'a', priority: 1, depth: 0.4, rawSx: 195, rawSy: 150, textRu: '★ ЧАПАР (180)', textEn: '★ CHAPAR (180)' },
    { key: 'b', priority: 1, depth: 0.5, rawSx: 196, rawSy: 151, textRu: '★★ БАЙСУНГУР (840)', textEn: '★★ BAYSUNGUR (840)' },
    { key: 'c', priority: 2, depth: 0.6, rawSx: 194, rawSy: 149, textRu: 'Ичкерия', textEn: 'Ichkeria' },
    { key: 'd', priority: 2, depth: 0.7, rawSx: 195, rawSy: 45, textRu: 'Верхний HUD-тест', textEn: 'Top HUD test' }
  ];
  const res = resolveProjectedLabelLayout(stacked, {
    viewportW: 390,
    viewportH: 430,
    cameraRadius: 36,
    labelMode: 'smart',
    lang: 'ru'
  });
  assert.ok(res.labels.length >= 3, `Expected at least 3 placed labels, got ${res.labels.length}`);
  assert.ok(res.labels.some((l) => l.nudged), 'Nudged labels should carry leader-stem metadata');
  // Every placed label must respect mobile 96px top safe zone and have 0 AABB overlaps
  for (let i = 0; i < res.labels.length; i++) {
    const a = res.labels[i];
    assert.ok(a.sy - a.boxH >= 96, `Label ${a.key} entered top HUD safe zone (top=${a.sy - a.boxH})`);
    for (let j = i + 1; j < res.labels.length; j++) {
      const b = res.labels[j];
      const ox = Math.abs(a.sx - b.sx) < a.halfW + b.halfW;
      const oy = a.sy - a.boxH < b.sy && a.sy > b.sy - b.boxH;
      assert.equal(ox && oy, false, `Labels ${a.key} and ${b.key} overlapped!`);
    }
  }
  const minimalRes = resolveProjectedLabelLayout(stacked, { viewportW: 390, viewportH: 430, labelMode: 'minimal' });
  assert.ok(minimalRes.labels.every((l) => l.prio <= 1), 'Minimal mode must only display priority-1 labels');

  // Hotspot concise name should extract town name from parentheses instead of "Большая"
  const hs = selectPrimary3DHotspot({
    naibates: [{ id: 'shali', name: 'Большая Чечня (Шали)', nameEn: 'Greater Chechnya (Shali)', underSiege: true, imperialPressure: 80, coords: { x: 200, y: 150 } }],
    liveImperialColumns: []
  });
  assert.equal(hs.shortRu, 'Шали');
  assert.equal(hs.shortEn, 'Shali');
});

test('162. Low-end GPU classifier, mobile composer bypass, adaptive foliage texture tiers & visibility guard are wired across all 4 WebGL2 scenes', () => {
  assert.equal(classifyGpuRendererTier('Google SwiftShader'), 'mobile');
  assert.equal(classifyGpuRendererTier('ARM Mali-G52'), 'mobile');
  assert.equal(classifyGpuRendererTier('Intel(R) UHD Graphics 620'), 'balanced');
  assert.equal(classifyGpuRendererTier('Apple M3 Max'), null);

  const mobEff = resolveEffectiveGraphicsSettings('mobile');
  const ultEff = resolveEffectiveGraphicsSettings('ultra');
  assert.equal(mobEff.bypassComposer, true);
  assert.equal(mobEff.foliageTexSize, 512);
  assert.equal(ultEff.bypassComposer, false);
  assert.equal(ultEff.foliageTexSize, 1024);

  const scenes = [
    'src/views/map/CaucasusTable3DViewport.jsx',
    'src/views/tabs/GorgeCutaway3DViewport.jsx',
    'src/views/tabs/ForestAmbush3DViewport.jsx',
    'src/views/tabs/GunibPlateau3DViewport.jsx'
  ];
  for (const rel of scenes) {
    const code = fs.readFileSync(path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана', rel), 'utf8');
    assert.ok(code.includes('createViewportVisibilityGuard'), `${rel} must pause GPU when hidden/offscreen`);
    assert.ok(code.includes('shouldBypassComposer'), `${rel} must bypass EffectComposer on mobile/low tier`);
  }
});

test('163. 1:1 real geospatial Mount Akhulgo DEM (129x129), Koysu horseshoe distance field & twin-crag heightfield match real coordinates', () => {
  assert.equal(AKHULGO_REAL_GEODATA.id, 'akhulgo_1839');
  assert.equal(AKHULGO_REAL_GEODATA.gridSize, 129);
  assert.ok(Math.abs(AKHULGO_REAL_GEODATA.coords.lat - 42.77778) < 0.002);
  assert.ok(Math.abs(AKHULGO_REAL_GEODATA.coords.lon - 46.74278) < 0.002);
  assert.ok(AKHULGO_REAL_GEODATA.koysuPolylineWorld.length >= 20, 'Koysu horseshoe must have >= 20 geodetic polyline vertices');
  for (const k of ['old_akhulgo', 'new_akhulgo', 'bridge_chasm', 'surkhaev_peak', 'water_gallery', 'grabbe_south', 'grabbe_east']) {
    assert.ok(AKHULGO_REAL_GEODATA.landmarks[k], `Missing landmark ${k}`);
  }

  const dec = decodeAkhulgoRealDem();
  assert.equal(dec.heights.length, 129 * 129);
  assert.equal(dec.riverDist.length, 129 * 129);
  assert.equal(dec.satRgb.length, 65 * 65 * 3);
  for (let i = 0; i < dec.heights.length; i += 97) {
    assert.ok(Number.isFinite(dec.heights[i]) && dec.heights[i] >= 0 && dec.heights[i] <= 1);
  }

  // Distance field right on northern bend of Andiyskoye Koysu must be near 0, and far from river on southern plateau
  const [koysuX, koysuZ] = AKHULGO_REAL_GEODATA.koysuPolylineWorld[12];
  assert.ok(sampleAkhulgoRiverDist(koysuX, koysuZ) < 0.25, 'River centerline point must have riverDist < 0.25');
  assert.ok(sampleAkhulgoRiverDist(-10.0, 7.6) > 2.5, 'Ashilta southern ridge must be far from Koysu river');

  // High-res heightfield for akhulgo_1839 must form twin cliff citadels + Surkhaev spire cleanly separated by deep Ashiltinka chasm
  const hf = buildHighResBattleHeightfield('akhulgo_1839', 129);
  assert.equal(hf.isAkhulgoReal, true);
  assert.ok(hf.waterY > 0.8 && hf.waterY < 2.0, `Unexpected waterY=${hf.waterY}`);
  const lm = AKHULGO_REAL_GEODATA.landmarks;
  const oldH = hf.sampleHeightAt(lm.old_akhulgo.wx, lm.old_akhulgo.wz);
  const newH = hf.sampleHeightAt(lm.new_akhulgo.wx, lm.new_akhulgo.wz);
  const surH = hf.sampleHeightAt(lm.surkhaev_peak.wx, lm.surkhaev_peak.wz);
  const chasmH = hf.sampleHeightAt(lm.bridge_chasm.wx, lm.bridge_chasm.wz);
  const riverH = hf.sampleHeightAt(koysuX, koysuZ);
  assert.ok(riverH < hf.waterY, `Koysu riverbed (${riverH.toFixed(2)}) must lie below waterY (${hf.waterY.toFixed(2)})`);
  assert.ok(oldH > hf.waterY + 4.5, `Old Akhulgo cliff (${oldH.toFixed(2)}) must tower above river`);
  assert.ok(newH > hf.waterY + 4.8, `New Akhulgo cliff (${newH.toFixed(2)}) must tower above river`);
  assert.ok(surH > hf.waterY + 5.0, `Surkhaev spire (${surH.toFixed(2)}) must crown the southern neck`);
  assert.ok(chasmH < oldH - 3.5 && chasmH < newH - 3.5, `Ashiltinka chasm (${chasmH.toFixed(2)}) must cut deeply between Old (${oldH.toFixed(2)}) and New (${newH.toFixed(2)}) Akhulgo`);
});

test('164. Akhulgo 1839 historic fortress layout, camera presets, Koysu rapids & GorgeCutaway3DViewport wiring are complete and bilingual', () => {
  const hf = buildHighResBattleHeightfield('akhulgo_1839', 129);
  const layout = buildAkhulgoBattlefieldLayout(hf.sampleHeightAt);
  assert.ok(layout.saklyaLayout.length >= 16, 'Both Old & New Akhulgo must have >= 16 stepped saklyas');
  assert.equal(layout.gunConfigs.length, 3);
  assert.ok(layout.waterGallerySteps.length >= 6);
  assert.ok(layout.banners.length >= 5);

  const rapids = buildAkhulgoKoysuRapidPoints(hf.waterY);
  assert.ok(rapids.length >= 6 && rapids.length <= 14, `Expected natural irregular rapids count, got ${rapids.length}`);
  assert.ok(AKHULGO_CAMERA_PRESETS.panorama && AKHULGO_CAMERA_PRESETS.eagle && AKHULGO_CAMERA_PRESETS.aul);
  for (const lb of AKHULGO_TOPO_LABELS) {
    assert.equal(detectCyrillicLeaksInEnglishText(lb.en).ok, true, `English Akhulgo label leak: ${lb.en}`);
  }

  const gorgeCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/GorgeCutaway3DViewport.jsx'),
    'utf8'
  );
  assert.ok(gorgeCode.includes('createAkhulgoGeoTextures'), 'Gorge viewport must build Akhulgo GPU satellite & river textures');
  assert.ok(gorgeCode.includes('buildAkhulgoUniqueLandmarks'), 'Gorge viewport must build Ashiltinka bridge, Mosque & Surkhaev plinth');
  assert.ok(gorgeCode.includes('AKHULGO_TOPO_LABELS'), 'Gorge viewport must project Akhulgo landmark pills');
});

test('165. 1:1 real geospatial Upper Gunib Plateau DEM (129x129), arrowhead mesa mask & GunibPlateau3DViewport wiring match real coordinates', () => {
  assert.equal(GUNIB_REAL_GEODATA.id, 'gunib_1859');
  assert.equal(GUNIB_REAL_GEODATA.gridSize, 129);
  assert.ok(Math.abs(GUNIB_REAL_GEODATA.coords.lat - 42.4005) < 0.002);
  assert.ok(Math.abs(GUNIB_REAL_GEODATA.coords.lon - 46.9215) < 0.002);
  assert.ok(GUNIB_REAL_GEODATA.maxElevM > 2300, 'Upper Gunib DEM must reach Mount Mayak (>2300m)');
  for (const k of ['mayak_peak', 'birch_grove', 'besedka_shamil', 'upper_aul', 'cliff_trail', 'gates', 'south_cliff']) {
    assert.ok(GUNIB_REAL_GEODATA.landmarks[k], `Missing Gunib landmark ${k}`);
  }

  const dec = decodeGunibRealDem();
  assert.equal(dec.heights.length, 129 * 129);
  assert.equal(dec.mesaMask.length, 129 * 129);
  assert.equal(dec.satRgb.length, 65 * 65 * 3);
  for (let i = 0; i < dec.heights.length; i += 97) {
    assert.ok(Number.isFinite(dec.heights[i]) && dec.heights[i] >= 0 && dec.heights[i] <= 1);
  }

  const lm = GUNIB_REAL_GEODATA.landmarks;
  const mayakY = sampleGunibRealY(lm.mayak_peak.wx, lm.mayak_peak.wz);
  const aulY = sampleGunibRealY(lm.upper_aul.wx, lm.upper_aul.wz);
  const gatesY = sampleGunibRealY(lm.gates.wx, lm.gates.wz);
  assert.ok(mayakY > aulY + 3.5, `Mount Mayak (${mayakY.toFixed(2)}) must tower over Old Gunib (${aulY.toFixed(2)})`);
  assert.ok(aulY > gatesY + 0.8, `Old Gunib (${aulY.toFixed(2)}) must slope down toward Gunib Gates (${gatesY.toFixed(2)})`);
  assert.ok(gatesY > GUNIB_REAL_GEODATA.cloudSeaY, `Gunib Gates (${gatesY.toFixed(2)}) must rise above cloudSeaY (${GUNIB_REAL_GEODATA.cloudSeaY})`);
  assert.ok(sampleGunibMesaMask(lm.upper_aul.wx, lm.upper_aul.wz) > 0.65, 'Old Gunib interior must be inside mesa mask');
  assert.ok(sampleGunibMesaMask(lm.birch_grove.wx, lm.birch_grove.wz) > 0.65, 'Birch Grove must be inside mesa mask');
  assert.ok(sampleGunibMesaMask(21.5, -18.5) < 0.3, 'Surrounding Karakoysu valley must lie outside mesa mask');

  const gunibCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/GunibPlateau3DViewport.jsx'),
    'utf8'
  );
  assert.ok(gunibCode.includes('createGunibGeoTextures'), 'Gunib viewport must build GPU satellite & mesa-mask textures');
  assert.ok(gunibCode.includes('sampleGunibRealY'), 'Gunib viewport must sample 1:1 real Gunib DEM');
  assert.ok(gunibCode.includes('uMesaMaskTex'), 'Gunib volumetric cloud sea must wrap around exact 1:1 mesa mask');
  assert.ok(gunibCode.includes('GUNIB_TOPO_LABELS'), 'Gunib viewport must project 1:1 landmark pills');
  assert.ok(gunibCode.includes('besedka_shamil'), 'Gunib viewport must construct Shamil Pavilion');
  assert.ok(gunibCode.includes('glideRes?.next'), 'Gunib camera glide must unwrap stepDioramaCameraGlide().next');
});

test('166. 1:1 real geospatial Salty (1847) DEM (129x129), Saltinka canyon, emerald-domed mosque & GorgeCutaway3DViewport wiring are complete and bilingual', () => {
  assert.equal(SALTY_REAL_GEODATA.id, 'salty_1847');
  assert.equal(SALTY_REAL_GEODATA.gridSize, 129);
  assert.ok(Math.abs(SALTY_REAL_GEODATA.coords.lat - 42.3953) < 0.002);
  assert.ok(Math.abs(SALTY_REAL_GEODATA.coords.lon - 47.0708) < 0.002);
  assert.ok(SALTY_REAL_GEODATA.saltinkaPolylineWorld.length >= 12, 'Saltinka polyline must have >= 12 geodetic vertices');
  for (const k of ['salty_aul', 'blindage_bastion', 'salty_bridge', 'vorontsov_battery', 'vorontsov_south', 'north_escarpment']) {
    assert.ok(SALTY_REAL_GEODATA.landmarks[k], `Missing Salty landmark ${k}`);
  }

  const dec = decodeSaltyRealDem();
  assert.equal(dec.heights.length, 129 * 129);
  assert.equal(dec.riverDist.length, 129 * 129);
  assert.equal(dec.satRgb.length, 65 * 65 * 3);

  const [rx, rz] = SALTY_REAL_GEODATA.saltinkaPolylineWorld[6];
  assert.ok(sampleSaltyRiverDist(rx, rz) < 0.25, 'Saltinka riverbed centerline must have riverDist < 0.25');
  assert.ok(sampleSaltyRiverDist(-12.0, 10.0) > 2.5, 'Western Andalal hills must be far from Saltinka channel');

  const hf = buildHighResBattleHeightfield('salty_1847', 129);
  assert.equal(hf.isSaltyReal, true);
  assert.ok(hf.waterY > 0.3 && hf.waterY < 1.5, `Unexpected Salty waterY=${hf.waterY}`);
  const lm = SALTY_REAL_GEODATA.landmarks;
  const riverH = hf.sampleHeightAt(rx, rz);
  const aulH = hf.sampleHeightAt(lm.salty_aul.wx, lm.salty_aul.wz);
  const vorH = hf.sampleHeightAt(lm.vorontsov_battery.wx, lm.vorontsov_battery.wz);
  assert.ok(riverH < hf.waterY, `Saltinka riverbed (${riverH.toFixed(2)}) must lie below waterY (${hf.waterY.toFixed(2)})`);
  assert.ok(aulH > hf.waterY + 3.2, `Salty aul (${aulH.toFixed(2)}) must stand high above Saltinka canyon`);
  assert.ok(vorH > hf.waterY + 3.0, `Vorontsov battery (${vorH.toFixed(2)}) must command eastern plateau`);

  const layout = buildSaltyBattlefieldLayout(hf.sampleHeightAt);
  assert.ok(layout.saklyaLayout.length >= 16);
  assert.equal(layout.gunConfigs.length, 3);
  assert.ok(layout.waterGallerySteps.length >= 6);
  assert.ok(layout.banners.length >= 5);

  const rapids = buildSaltyRiverRapidPoints(hf.waterY);
  assert.ok(rapids.length >= 5 && rapids.length <= 12);
  assert.ok(SALTY_CAMERA_PRESETS.panorama && SALTY_CAMERA_PRESETS.eagle && SALTY_CAMERA_PRESETS.aul);
  for (const lb of SALTY_TOPO_LABELS) {
    assert.equal(detectCyrillicLeaksInEnglishText(lb.en).ok, true, `English Salty label leak: ${lb.en}`);
  }

  const gorgeCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/GorgeCutaway3DViewport.jsx'),
    'utf8'
  );
  assert.ok(gorgeCode.includes('createSaltyGeoTextures'), 'Gorge viewport must build Salty GPU satellite & river textures');
  assert.ok(gorgeCode.includes('buildSaltyUniqueLandmarks'), 'Gorge viewport must build emerald-domed Salta Mosque');
  assert.ok(gorgeCode.includes('SALTY_TOPO_LABELS'), 'Gorge viewport must project Salty landmark pills');
});

test('167. Photoreal terrain PBR micro-relief, talus scree, and 360° Caucasus horizon ridge shaders are wired across all 4 scenes', () => {
  const matTable = createPhotorealDistantRidgeMaterial({ color: '#d8e6f2', variant: 'table' });
  const matGunib = createPhotorealDistantRidgeMaterial({ color: '#eef2f6', variant: 'gunib' });
  const matForest = createPhotorealDistantRidgeMaterial({ color: '#dce8e6', variant: 'forest', isForest: true });

  [matTable, matGunib, matForest].forEach((m) => {
    assert.equal(m.isMeshStandardMaterial, true);
    assert.equal(typeof m.onBeforeCompile, 'function');
    assert.ok(m.userData?.shaderUniforms?.uHazeColor);
  });
  assert.notEqual(matTable.customProgramCacheKey(), matGunib.customProgramCacheKey());
  assert.notEqual(matGunib.customProgramCacheKey(), matForest.customProgramCacheKey());

  const battleShaders = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/tacticalBattle3DShaders.js'),
    'utf8'
  );
  assert.ok(battleShaders.includes('screeApron'), 'Battle terrain shader must include talus scree apron');
  assert.ok(battleShaders.includes('surfGrad'), 'Battle terrain shader must apply screen-space strata surfGrad bump');
  assert.ok(battleShaders.includes('satGradedTurf'), 'Satellite ortho must preserve high-frequency PBR turf micro-detail');

  const tableShaders = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/map/caucasusPhotorealShaders.js'),
    'utf8'
  );
  assert.ok(tableShaders.includes('export function createPhotorealDistantRidgeMaterial'));
  assert.ok(/imamat_dagestan_real_srtm_terrain_v1\d/.test(tableShaders));

  for (const rel of [
    'src/views/map/CaucasusTable3DViewport.jsx',
    'src/views/tabs/GunibPlateau3DViewport.jsx',
    'src/views/tabs/ForestAmbush3DViewport.jsx'
  ]) {
    const code = fs.readFileSync(path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана', rel), 'utf8');
    assert.ok(code.includes('createPhotorealDistantRidgeMaterial'), `${rel} must wire photoreal distant ridge material`);
  }
});

test('168. Akhulgo (1839) and Salty (1847) 3D canyon buttresses, shoreline boulders, rich river rapids, and zero-gap slope-anchored architecture', () => {
  const saltyRapids = buildSaltyRiverRapidPoints(1.0);
  const akhulgoRapids = buildAkhulgoKoysuRapidPoints(1.0);
  assert.ok(saltyRapids.length >= 8 && saltyRapids.length <= 12, `Expected >= 8 Salty rapids, got ${saltyRapids.length}`);
  assert.ok(akhulgoRapids.length >= 10 && akhulgoRapids.length <= 14, `Expected >= 10 Akhulgo rapids, got ${akhulgoRapids.length}`);

  const gorgeCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/GorgeCutaway3DViewport.jsx'),
    'utf8'
  );
  for (const sym of ['maxCliffButtresses', 'maxShoreBoulders', 'saklyaPlinthInst', 'blindagePlinth', 'sampleMinFootprintY']) {
    assert.ok(gorgeCode.includes(sym), `GorgeCutaway3DViewport must implement ${sym}`);
  }

  for (const rel of [
    'src/views/tabs/saltyFortress3D.js',
    'src/views/tabs/akhulgoFortress3D.js'
  ]) {
    const code = fs.readFileSync(path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана', rel), 'utf8');
    assert.ok(code.includes('mosquePlinth'), `${rel} must anchor mosque on limestone plinth`);
  }
});

test('169. Upper Gunib (1859) limestone rim buttresses, serpentine cobblestone road, pedestal braziers, zero-gap plinths & crisp above-cloud horizon', () => {
  const matGunibNoFog = createPhotorealDistantRidgeMaterial({
    color: '#f2e6dc',
    variant: 'gunib',
    fog: false
  });
  assert.equal(matGunibNoFog.fog, false);
  assert.ok(matGunibNoFog.userData?.shaderUniforms?.uPeakContrast?.value > 1.0);
  assert.ok(matGunibNoFog.customProgramCacheKey().includes('nofog'));

  const gunibCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/GunibPlateau3DViewport.jsx'),
    'utf8'
  );
  for (const sym of [
    'maxRimButtresses',
    'gunibRoadMesh',
    'gunibRoadParapets',
    'sampleMinGunibFootprintY',
    'mosquePlinth',
    'brazierPedestal',
    'horizonMat.userData.shaderUniforms.uHazeColor'
  ]) {
    assert.ok(gunibCode.includes(sym), `GunibPlateau3DViewport must implement ${sym}`);
  }
});

test('170. Caucasus 3D Strategic Table canyons, riverbank boulders, steppe meadow tufts, military tracks & crisp 360 Greater Caucasus horizon', () => {
  const matTableNoFog = createPhotorealDistantRidgeMaterial({
    color: '#e4effa',
    variant: 'table',
    fog: false
  });
  assert.equal(matTableNoFog.fog, false);
  assert.ok(matTableNoFog.userData?.shaderUniforms?.uPeakContrast?.value > 1.0);

  const tableShaders = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/map/caucasusPhotorealShaders.js'),
    'utf8'
  );
  assert.ok(tableShaders.includes('imamat_dagestan_real_srtm_terrain_v11'));
  assert.ok(tableShaders.includes('trailShoulder') && tableShaders.includes('dryShingle'));

  const tableCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/map/CaucasusTable3DViewport.jsx'),
    'utf8'
  );
  for (const sym of [
    'maxTableCanyonCrags',
    'maxTableBankBoulders',
    'tableCragItems',
    'ridgeMat.userData.shaderUniforms.uHazeColor',
    'minY: 0.26'
  ]) {
    assert.ok(tableCode.includes(sym), `CaucasusTable3DViewport must implement ${sym}`);
  }
});

test('171. Ichkeria 3D Forest Ambush wheel ruts, rainwater puddles, mossy fallen logs & volumetric sunbeams', () => {
  const battleShaders = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/tacticalBattle3DShaders.js'),
    'utf8'
  );
  for (const sym of ['wheelRutMask', 'roadPuddleMask', 'leafLitterMask', '_v8']) {
    assert.ok(battleShaders.includes(sym), `tacticalBattle3DShaders must implement ${sym}`);
  }

  const forestCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/ForestAmbush3DViewport.jsx'),
    'utf8'
  );
  for (const sym of [
    'forestRoadPuddles',
    'forestFallenLogs',
    'forestSunShafts',
    'uShaftOpacity',
    'horizonMat.userData.shaderUniforms.uHazeColor'
  ]) {
    assert.ok(forestCode.includes(sym), `ForestAmbush3DViewport must implement ${sym}`);
  }
});

test('172. Studio Convoy GLB integration (Imperial biscuit wagons & Imamat mountain arba with twin draft horses)', () => {
  assert.equal(STUDIO_CONVOY_URLS.imperial, './models/Convoy_Wagon_Imperial_Studio_v1.glb');
  assert.equal(STUDIO_CONVOY_URLS.imamat, './models/Convoy_Wagon_Imamat_Studio_v1.glb');
  assert.equal(STUDIO_CONVOY_URLS.murid, './models/Convoy_Wagon_Imamat_Studio_v1.glb');

  for (const rel of [
    'public/models/Convoy_Wagon_Imperial_Studio_v1.glb',
    'public/models/Convoy_Wagon_Imamat_Studio_v1.glb'
  ]) {
    const absPath = path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана', rel);
    assert.ok(fs.existsSync(absPath), `Missing studio convoy GLB: ${rel}`);
    assert.ok(fs.statSync(absPath).size > 1_000_000, `Studio convoy GLB too small: ${rel}`);
  }

  // Node safety check: attach/update/dispose must cleanly no-op without window
  const dummyState = attachStudioConvoyToGroup({}, 'imperial');
  assert.equal(dummyState.ready, false);
  updateStudioConvoyState(dummyState, { dt: 0.016, elapsed: 1.0, moving: true });
  disposeStudioConvoyState(dummyState);
  assert.equal(dummyState.disposed, true);

  const sharedCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/shared/caucasusPhotorealColumnsArtillery3D.js'),
    'utf8'
  );
  for (const sym of [
    'attachStudioConvoyToGroup',
    'updateStudioConvoyState',
    'disposeStudioConvoyState',
    'studioConvoyState',
    'fallbackGroup.visible = false'
  ]) {
    assert.ok(sharedCode.includes(sym), `caucasusPhotorealColumnsArtillery3D must wire ${sym}`);
  }
});

test('173. Combat VFX engine (tracers, muzzle blasts, slash arcs, explosions, shake) & 4-viewport wiring', () => {
  const parentGroup = new THREE.Group();
  const smokeCalls = [];
  const debrisCalls = [];
  const smokeSys = {
    spawnSmoke(opts) {
      smokeCalls.push(opts);
    },
    spawnDebris(opts) {
      debrisCalls.push(opts);
    }
  };
  const vfx = createCombatVFXSystem({
    parentGroup,
    smokeSys,
    maxTracers: 16,
    maxSlashes: 12,
    maxBlasts: 8,
    maxMuzzles: 10,
    maxSparks: 64,
    enableFlashLight: true
  });

  let impactFired = false;
  vfx.spawnMuzzleBlast({ x: 0, y: 1, z: 0, dirX: 1, dirY: 0, dirZ: 0, isCannon: true, scale: 1.4 });
  vfx.spawnTracer({
    fromX: 0,
    fromY: 1,
    fromZ: 0,
    toX: 4,
    toY: 1,
    toZ: 0,
    speed: 20,
    onImpact: () => {
      impactFired = true;
    }
  });
  vfx.spawnBladeSlashArc({ x: 2, y: 1, z: 0, yaw: 0.4 });
  vfx.spawnMeleeClash({ x: 2, y: 1, z: 0, count: 3, radius: 1.0 });
  vfx.spawnBattleExplosion({ x: 4, y: 1, z: 0, scale: 1.35, isCamouflet: true });

  const shakeVec = new THREE.Vector3();
  for (let i = 0; i < 20; i++) {
    vfx.update(0.025);
  }
  vfx.getCameraShakeOffset(shakeVec);
  assert.ok(smokeCalls.length > 0, 'Combat VFX must trigger powder/explosion smoke puffs');
  assert.ok(debrisCalls.length > 0, 'Combat VFX must trigger explosion debris when supported');
  assert.equal(impactFired, true, 'Tracer must fire onImpact callback on target arrival');
  assert.ok(Number.isFinite(shakeVec.x) && Number.isFinite(shakeVec.y), 'Camera shake offset must be finite');

  // Verify partial smokeSys without spawnDebris also succeeds without throwing
  const bareVfx = createCombatVFXSystem({
    parentGroup,
    smokeSys: { spawnSmoke() {} },
    maxTracers: 4,
    maxSlashes: 4,
    maxBlasts: 4,
    maxMuzzles: 4,
    maxSparks: 8,
    enableFlashLight: false
  });
  bareVfx.spawnBattleExplosion({ x: 1, y: 1, z: 1, scale: 1.0, isCamouflet: false });
  bareVfx.update(0.016);
  bareVfx.dispose();

  vfx.dispose();

  const studioInfantryCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/shared/caucasusStudioInfantry3D.js'),
    'utf8'
  );
  assert.ok(studioInfantryCode.includes('volleyPulse'), 'caucasusStudioInfantry3D must react to volleyPulse');
  assert.ok(studioInfantryCode.includes('chargePulse'), 'caucasusStudioInfantry3D must react to chargePulse');

  for (const rel of [
    '03_Веб_прототип_Диван_Хана/src/views/tabs/ForestAmbush3DViewport.jsx',
    '03_Веб_прототип_Диван_Хана/src/views/tabs/GorgeCutaway3DViewport.jsx',
    '03_Веб_прототип_Диван_Хана/src/views/tabs/GunibPlateau3DViewport.jsx',
    '03_Веб_прототип_Диван_Хана/src/views/map/CaucasusTable3DViewport.jsx'
  ]) {
    const vpCode = fs.readFileSync(path.join(REPO_ROOT_DIR, rel), 'utf8');
    assert.ok(vpCode.includes('createCombatVFXSystem'), `${rel} must use createCombatVFXSystem`);
    assert.ok(vpCode.includes('combatVfx.dispose()'), `${rel} must dispose combatVfx`);
  }
});

test('174. Studio Caucasus Architecture & Fortifications GLB integration (Tower, Salty Mosque, Imperial Star, Imamat Capital)', () => {
  assert.equal(STUDIO_FORTRESS_URLS.tower, './models/Fortress_Vainakh_Tower_Studio_v1.glb');
  assert.equal(STUDIO_FORTRESS_URLS.mosque, './models/Fortress_Salty_Mosque_Studio_v1.glb');
  assert.equal(STUDIO_FORTRESS_URLS.imperial, './models/Fortress_Imperial_Bastion_Studio_v1.glb');
  assert.equal(STUDIO_FORTRESS_URLS.capital, './models/Fortress_Imamat_Capital_Studio_v1.glb');

  for (const rel of [
    'public/models/Fortress_Vainakh_Tower_Studio_v1.glb',
    'public/models/Fortress_Salty_Mosque_Studio_v1.glb',
    'public/models/Fortress_Imperial_Bastion_Studio_v1.glb',
    'public/models/Fortress_Imamat_Capital_Studio_v1.glb'
  ]) {
    const absPath = path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана', rel);
    assert.ok(fs.existsSync(absPath), `Missing studio fortress GLB: ${rel}`);
    assert.ok(fs.statSync(absPath).size > 500_000, `Studio fortress GLB too small: ${rel}`);
  }

  // Node safety check: attach/update/dispose must cleanly no-op without window
  const dummyState = attachStudioFortressToGroup({}, 'imperial');
  assert.equal(dummyState.ready, false);
  updateStudioFortressState(dummyState, { timeOfDay: 'night', seasonPhase: 'winter' });
  disposeStudioFortressState(dummyState);
  assert.equal(dummyState.disposed, true);

  const fortressesCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/shared/caucasusPhotorealFortresses3D.js'),
    'utf8'
  );
  for (const sym of [
    'attachStudioFortressToGroup',
    'updateStudioFortressState',
    'disposeStudioFortressState',
    'studioFortressState',
    'fallbackGroup.visible = false',
    'flagAnchorPos'
  ]) {
    assert.ok(fortressesCode.includes(sym), `caucasusPhotorealFortresses3D must wire ${sym}`);
  }

  for (const rel of [
    '03_Веб_прототип_Диван_Хана/src/views/tabs/saltyFortress3D.js',
    '03_Веб_прототип_Диван_Хана/src/views/tabs/akhulgoFortress3D.js',
    '03_Веб_прототип_Диван_Хана/src/views/tabs/GunibPlateau3DViewport.jsx'
  ]) {
    const code = fs.readFileSync(path.join(REPO_ROOT_DIR, rel), 'utf8');
    assert.ok(code.includes('attachStudioFortressToGroup'), `${rel} must integrate studio mosque GLB`);
    assert.ok(code.includes('mosqueFallbackGrp.visible = false'), `${rel} must hide fallback on studio load`);
  }
});

test('175. UI/UX tactical polish: 2D overlay collision solver, 1-5 battle hotkeys, non-blocking toast & readable cards', () => {
  // Overlapping clustered labels must separate cleanly inside safe viewport bounds
  const clustered = [
    { id: 'a', x: 420, y: 210, text: 'Берёзовая роща Радде', height: 28 },
    { id: 'b', x: 424, y: 212, text: 'Старый Гуниб и Мечеть', height: 28 },
    { id: 'c', x: 428, y: 214, text: 'Беседка Шамиля', height: 28 }
  ];
  const resolved = resolveViewportOverlayCollisions(clustered, {
    width: 900,
    height: 460,
    minX: 72,
    maxX: 828,
    minY: 48,
    maxY: 400,
    gapX: 12,
    gapY: 6
  });
  assert.equal(resolved.length, 3);
  for (let i = 0; i < resolved.length; i++) {
    assert.ok(resolved[i].y >= 48 && resolved[i].y <= 400, 'Resolved overlay Y must stay inside safe bounds');
    for (let j = i + 1; j < resolved.length; j++) {
      const dy = Math.abs(resolved[i].y - resolved[j].y);
      const dx = Math.abs(resolved[i].x - resolved[j].x);
      assert.ok(dy >= 28 || dx >= 140, `Expected separated boxes, got dx=${dx}, dy=${dy}`);
    }
  }

  const gameHudCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/hud/GameHUD.jsx'),
    'utf8'
  );
  assert.ok(gameHudCode.includes('top-[88px] right-4'), 'ToastBanner must use non-blocking top-right placement');
  assert.ok(gameHudCode.includes('pointer-events-none'), 'ToastBanner outer wrapper must not block canvas clicks');
  assert.ok(gameHudCode.includes('e.defaultPrevented'), 'useGameHotkeys must respect defaultPrevented from SiegeTab 1-5 hotkeys');

  const cssCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/index.css'),
    'utf8'
  );
  for (const cls of ['.tactical-order-card', '.hud-kbd', '.hud-3d-pill']) {
    assert.ok(cssCode.includes(cls), `index.css must define ${cls}`);
  }

  const siegeTabCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/SiegeTab.jsx'),
    'utf8'
  );
  assert.ok(siegeTabCode.includes('onOrderHotkey'), 'SiegeTab must register 1-5 order hotkeys');
  assert.ok(siegeTabCode.includes('tactical-order-card'), 'SiegeTab must apply .tactical-order-card');
  assert.ok(siegeTabCode.includes('hud-kbd'), 'SiegeTab must render .hud-kbd badges');
});

test('176. Spatial battle audio upgrade: canyon slapback echo, air absorption, wind gusts, Gunib profile & combat surge', () => {
  // 1. Air absorption & canyon slapback scaling
  const nearGorge = computeSpatialAcousticParams({ distance: 5, environment: 'gorge', type: 'cannon_3d' });
  const farGorge = computeSpatialAcousticParams({ distance: 46, environment: 'gorge', type: 'cannon_3d' });
  const nearForest = computeSpatialAcousticParams({ distance: 5, environment: 'forest', type: 'blade_clash_3d' });
  const gunibAva = computeSpatialAcousticParams({ distance: 16, environment: 'gunib', type: 'avalanche_3d' });
  const gunibCan = computeSpatialAcousticParams({ distance: 12, environment: 'gunib', type: 'canister_3d' });

  assert.ok(
    farGorge.airLowpassHz < nearGorge.airLowpassHz * 0.4,
    `Far gorge shot should muffle highs (${farGorge.airLowpassHz} vs ${nearGorge.airLowpassHz})`
  );
  assert.ok(
    nearGorge.echoSendScale > nearForest.echoSendScale * 3,
    'Gorge rocky walls must produce stronger echo send than dense beech forest'
  );
  assert.equal(gunibAva.isHighPriority, true);
  assert.equal(gunibCan.isHighPriority, true);
  assert.equal(nearForest.isHighPriority, true);

  // 2. Mountain wind gust modulation across modes & time
  let gunibMin = 99;
  let gunibMax = 0;
  let forestMin = 99;
  let forestMax = 0;
  for (let t = 0; t <= 40; t += 0.5) {
    const g = computeMountainWindGustFactor(t, { mode: 'gunib', weatherMode: 'snow', seasonPhase: 'winter' });
    const f = computeMountainWindGustFactor(t, { mode: 'forest', weatherMode: 'clear', seasonPhase: 'summer' });
    assert.ok(Number.isFinite(g.gainMult) && g.gainMult >= 0.68 && g.gainMult <= 1.52);
    assert.ok(Number.isFinite(g.filterMult) && g.filterMult >= 0.78 && g.filterMult <= 1.38);
    assert.ok(Number.isFinite(g.blizzardMult) && g.blizzardMult >= 0.75 && g.blizzardMult <= 1.45);
    gunibMin = Math.min(gunibMin, g.gainMult);
    gunibMax = Math.max(gunibMax, g.gainMult);
    forestMin = Math.min(forestMin, f.gainMult);
    forestMax = Math.max(forestMax, f.gainMult);
  }
  assert.ok(gunibMax - gunibMin > forestMax - forestMin, 'High-altitude Gunib wind gusts must modulate wider than forest');

  // 3. Adaptive combat music surge
  const calmSurge = computeCombatMusicSurgeWeights({ council: 0.72, march: 1.0, battle: 0.0 }, 0);
  const peakSurge = computeCombatMusicSurgeWeights({ council: 0.72, march: 1.0, battle: 0.0 }, 0.9);
  assert.ok(peakSurge.stemWeights.battle > calmSurge.stemWeights.battle + 0.3);
  assert.ok(peakSurge.stemWeights.council < calmSurge.stemWeights.council);
  assert.ok(peakSurge.warmthCutoffHz > calmSurge.warmthCutoffHz + 2500);

  // 4. Dedicated high-altitude Gunib ambience profile
  const gunibAmb = resolveNatureSceneMix({ mode3D: 'gunib', seasonPhase: 'autumn', weatherMode: 'clear' });
  assert.equal(gunibAmb.isOutdoor, true);
  assert.ok(gunibAmb.windGain >= 0.24, `Gunib windGain expected >= 0.24, got ${gunibAmb.windGain}`);
  assert.ok(gunibAmb.windLowpassHz >= 5000, `Gunib windLowpassHz expected >= 5000, got ${gunibAmb.windLowpassHz}`);

  // 5. Audio engine & all 4 3D viewports wiring check
  const audioCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/game/audio.js'),
    'utf8'
  );
  for (const token of [
    'canyonEchoInput',
    'airFilter',
    'blade_clash_3d',
    'avalanche_3d',
    'canister_3d',
    'salvo_launch_3d',
    'notifyCombatAudioIntensity',
    'getAudioEngineDiagnostics'
  ]) {
    assert.ok(audioCode.includes(token), `audio.js must include ${token}`);
  }

  const gunibCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/GunibPlateau3DViewport.jsx'),
    'utf8'
  );
  assert.ok(gunibCode.includes("mode: 'gunib'"), 'GunibPlateau3DViewport must use gunib audio scape mode');
  assert.ok(gunibCode.includes('avalanche_3d') && gunibCode.includes('canister_3d') && gunibCode.includes('blade_clash_3d'));

  const forestCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/ForestAmbush3DViewport.jsx'),
    'utf8'
  );
  assert.ok(forestCode.includes('blade_clash_3d') && forestCode.includes('cannon_3d'));

  const gorgeCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/tabs/GorgeCutaway3DViewport.jsx'),
    'utf8'
  );
  assert.ok(gorgeCode.includes('blade_clash_3d'));

  const tableCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/views/map/CaucasusTable3DViewport.jsx'),
    'utf8'
  );
  assert.ok(tableCode.includes('salvo_launch_3d') && tableCode.includes('blade_clash_3d'));
});

test('177. Gameplay balance audit: AI anti-saturation, Hard flank probe, difficulty curve, Gunib 4-wave pace & App wiring', () => {
  // 1. Campaign progression audit across Story (0.85x), Standard (1.0x), and Hard (1.25x)
  const audit = runCampaignBalanceAudit({
    scenarios: CAMPAIGN_SCENARIOS,
    initialNaibates: INITIAL_NAIBATES,
    imperialGenerals: IMPERIAL_GENERALS,
    maxTurns: 16
  });
  assert.equal(audit.difficultyOrderingOk, true, `Difficulty curve must scale monotonically: ${JSON.stringify(audit.matrix)}`);
  assert.equal(audit.noLimboOk, true, `Every campaign trajectory must resolve by turn 16: ${JSON.stringify(audit.matrix)}`);
  assert.equal(audit.activePowderOk, true, 'Active standard player must preserve positive central powder through turn 14');
  assert.equal(audit.passiveLosesVsActive, true, 'Passive neglect must score lower than active defense');
  assert.equal(audit.passed, true);

  // 2. AI anti-saturation & low-powder vulnerability targeting
  const saturatedVsExposed = [
    { id: 'sat', imperialPressure: 95, underSiege: true, siegeTurns: 3, garrison: 1200, gunpowder: 45 },
    { id: 'exp', imperialPressure: 68, underSiege: false, siegeTurns: 0, garrison: 1000, gunpowder: 12 }
  ];
  const ranked = rankVulnerableNaibates({ naibates: saturatedVsExposed, general: null });
  assert.equal(ranked[0].id, 'exp', 'AI must avoid hammering a 95% long-besieged sector over an exposed low-powder naibate');

  // 3. Hard difficulty triggers secondary flanking probe outside winter
  const hardDirective = resolveImperialAiDirective({
    imperialAi: { generalIdx: 0, targetNaibateId: 'vedeno', turnsUntilStrike: 1, columnStrength: 3800 },
    naibates: INITIAL_NAIBATES,
    imperialGenerals: IMPERIAL_GENERALS,
    nextTurnNum: 4,
    isWinterClimate: false,
    difficultyWeight: 1.25
  });
  assert.ok(hardDirective.secondaryProbeTargetId, 'Hard AI must schedule a secondary flanking probe outside winter');
  assert.ok(hardDirective.secondaryProbePressure >= 4);

  // 4. Upper Gunib 1859 cannot be cheesed on wave 2 with 2 boulder drops and scales harder on Hard
  let stStd = createInitialGunibState({ difficulty: 'standard' });
  const r1 = executeGunibPlateauAction(stStd, 'rock_avalanche', 'gates');
  const r2 = executeGunibPlateauAction(r1.nextState, 'rock_avalanche', 'cliff_trail');
  const vAfter2 = evaluateGunibVictoryStatus(r2.nextState);
  assert.equal(vAfter2.isVictory, false, 'Two boulder avalanches must not end Upper Gunib in wave 2');

  let stStory = createInitialGunibState({ difficulty: 'story' });
  let stHard = createInitialGunibState({ difficulty: 'hard' });
  stStory = executeGunibPlateauAction(stStory, 'rock_avalanche', 'gates').nextState;
  stHard = executeGunibPlateauAction(stHard, 'rock_avalanche', 'gates').nextState;
  assert.ok(
    computeGunibRimIntegrity(stHard) < computeGunibRimIntegrity(stStory),
    'Untargeted Imperial assault columns must inflict heavier rim damage on Hard than Story'
  );

  // 5. App.jsx live wiring checks (fresh victoryScore audit, difficultyWeight forwarding, Crimean->Gunib mapping)
  const appCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/App.jsx'),
    'utf8'
  );
  assert.ok(appCode.includes('nextCampaignAudit'), 'handleNextTurn must evaluate fresh post-turn campaign audit');
  assert.ok(appCode.includes('secondaryProbeTargetId: aiStep.secondaryProbeTargetId'), 'handleNextTurn must forward Hard flank probe');
  assert.ok(appCode.includes("crimeanDirective === 'black_sea_corridor'"), 'handleResetGunibBattle must map canonical Crimean directives');
});

test('178. Bundle optimization & code-splitting: Vite manualChunks, lazy audio bank & React.lazy viewports/tabs/modals', () => {
  const viteCfg = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/vite.config.js'),
    'utf8'
  );
  for (const chunkName of [
    'manualChunks',
    'vendor-react',
    'vendor-three',
    'vendor-icons',
    'assets-audio-bank',
    'assets-media-portraits',
    'assets-3d-sculpted',
    'data-campaign'
  ]) {
    assert.ok(viteCfg.includes(chunkName), `vite.config.js must define chunk ${chunkName}`);
  }

  const audioCode = fs.readFileSync(
    path.join(REPO_ROOT_DIR, '03_Веб_прототип_Диван_Хана/src/game/audio.js'),
    'utf8'
  );
  assert.ok(audioCode.includes('ensureAudioBankLoaded'), 'audio.js must lazy-load studio audio bank');
  assert.ok(audioCode.includes("import('../data/embeddedSfxAssets.js')"), 'audio.js must dynamically import embeddedSfxAssets');
  assert.ok(audioCode.includes("import('../data/embeddedAmbienceAndScoreAssets.js')"), 'audio.js must dynamically import embeddedAmbienceAndScoreAssets');
  assert.equal(
    /^import\s+.*embeddedSfxAssets/m.test(audioCode),
    false,
    'audio.js must not statically import embeddedSfxAssets on boot'
  );

  for (const rel of [
    '03_Веб_прототип_Диван_Хана/src/App.jsx',
    '03_Веб_прототип_Диван_Хана/src/views/tabs/MapTab.jsx',
    '03_Веб_прототип_Диван_Хана/src/views/tabs/SiegeTab.jsx',
    '03_Веб_прототип_Диван_Хана/src/views/tabs/Tactical3DTab.jsx'
  ]) {
    const code = fs.readFileSync(path.join(REPO_ROOT_DIR, rel), 'utf8');
    assert.ok(code.includes('lazy(() => import('), `${rel} must use React.lazy dynamic imports`);
    assert.ok(code.includes('<Suspense'), `${rel} must wrap lazy chunks in Suspense`);
  }
});

test('179. Caucasus rivers never dip underground or fade dry at confluences and all 4 bridges clear terrain', () => {
  const segX = 384;
  const segZ = 256;
  const terrainY = new Float32Array((segX + 1) * (segZ + 1));
  for (let iz = 0; iz <= segZ; iz++) {
    const my = (iz / segZ) * 460;
    for (let ix = 0; ix <= segX; ix++) {
      const mx = (ix / segX) * 700;
      terrainY[iz * (segX + 1) + ix] = samplePhotorealCaucasusWorld(mx, my).wy;
    }
  }
  const sampleTerrainTri = (mx, my) => {
    const fx = Math.max(0, Math.min(segX - 1e-4, (mx / 700) * segX));
    const fz = Math.max(0, Math.min(segZ - 1e-4, (my / 460) * segZ));
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const h00 = terrainY[iz * (segX + 1) + ix];
    const h10 = terrainY[iz * (segX + 1) + ix + 1];
    const h01 = terrainY[(iz + 1) * (segX + 1) + ix];
    const h11 = terrainY[(iz + 1) * (segX + 1) + ix + 1];
    if (tx + tz <= 1) return h00 + tx * (h10 - h00) + tz * (h01 - h00);
    return h11 + (1 - tx) * (h01 - h11) + (1 - tz) * (h10 - h11);
  };

  for (const rd of CAUCASUS_RIVER_DEFS) {
    const samples = 180;
    const geo = buildPhotorealRiverRibbonGeometry(rd.pts, rd.hw, samples);
    const pos = geo.attributes.position;
    let maxStepClimb = 0;
    for (let i = 0; i <= samples; i++) {
      for (let c = 1; c <= 3; c++) {
        const idx = i * 5 + c;
        const wx = pos.getX(idx);
        const wy = pos.getY(idx);
        const wz = pos.getZ(idx);
        const triY = sampleTerrainTri(wx * 10 + 350, wz * 10 + 230);
        assert.ok(
          wy - triY > 0.02,
          `River ${rd.id} sample ${i} col ${c} clipped terrain (diff=${(wy - triY).toFixed(3)})`
        );
      }
      if (i > 0) {
        const climb = pos.getY(i * 5 + 2) - pos.getY((i - 1) * 5 + 2);
        if (climb > maxStepClimb) maxStepClimb = climb;
      }
    }
    assert.ok(
      maxStepClimb <= 0.025,
      `River ${rd.id} climbed uphill unexpectedly (maxStepClimb=${maxStepClimb.toFixed(4)})`
    );
  }

  const riverMat = createPhotorealRiverMaterial();
  assert.equal(
    riverMat.fragmentShader.includes('smoothstep(0.95, 1.0, vProgress)'),
    false,
    'River fragment shader must not fade out river mouths into dry land'
  );

  for (const br of [
    { id: 'bridge_sunzha_goyta', riverId: 'sunzha', x: 68, y: 99 },
    { id: 'bridge_chanty_argun', riverId: 'argun', x: 84, y: 162 },
    { id: 'bridge_salatau_sulak', riverId: 'andi_koisu', x: 395, y: 87 },
    { id: 'bridge_salty_karakoysu', riverId: 'kara_koisu', x: 512, y: 240 }
  ]) {
    const snap = snapBridgeToRiverChannel(br.x, br.y, br.riverId, br.id);
    const centerTerrY = samplePhotorealCaucasusWorld(snap.mx, snap.my).wy;
    assert.ok(
      centerTerrY < snap.waterY - 0.03,
      `${br.id} lacks open riverbed clearance (centerTerrY=${centerTerrY.toFixed(3)}, waterY=${snap.waterY.toFixed(3)})`
    );
    const sy = Math.sin(snap.bridgeYaw);
    const cy = Math.cos(snap.bridgeYaw);
    const deckSpan = 1.77 * snap.archSpanScale;
    const baseY = Math.max(0.08, snap.waterY - 0.04);
    const deckEndY = baseY + 0.101 * snap.archSpanScale;
    const deckCrownY = baseY + 0.846 * snap.archSpanScale;
    let maxBankY = -Infinity;
    for (const frac of [-1.0, -0.7, 0.7, 1.0]) {
      const zOff = frac * deckSpan;
      const bankY = samplePhotorealCaucasusWorld(
        (snap.wx + sy * zOff) * 10 + 350,
        (snap.wz + cy * zOff) * 10 + 230
      ).wy;
      if (bankY > maxBankY) maxBankY = bankY;
      if (Math.abs(frac) === 1.0) {
        assert.ok(
          Math.abs(bankY - deckEndY) < 0.45,
          `${br.id} end abutment at frac=${frac} mismatched deckEndY (${bankY.toFixed(3)} vs ${deckEndY.toFixed(3)})`
        );
      }
    }
    assert.ok(
      maxBankY < deckCrownY - 0.15,
      `${br.id} buried by steep bank (${maxBankY.toFixed(3)} vs crown ${deckCrownY.toFixed(3)})`
    );
  }
});
