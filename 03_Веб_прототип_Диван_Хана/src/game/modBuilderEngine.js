// ============================================================================
// MOD BUILDER 2.0 ENGINE — 1856–1859 ПОСТ-КРЫМСКИЕ ВЕТВИ, ЖИВОЙ БАЛАНС ПО 4 ВЕТВЯМ
// И ЭКСПОРТ/ИМПОРТ СЦЕНАРИЕВ СООБЩЕСТВА (.imamat-mod.json)
// Чистый модуль без зависимостей от React / DOM — 100% покрыт Node unit-тестами.
// ============================================================================

import {
  CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859,
  POST_CRIMEAN_LEGACIES
} from './turnEngine.js';

export const MOD_PACKAGE_SCHEMA_VERSION = 'ImamatCommunityMod_v2';
export const MOD_FILE_EXTENSION = '.imamat-mod.json';

export const POST_CRIMEAN_BRANCH_IDS = [
  'historical_missed',
  'black_sea_corridor',
  'kakheti_tiflis_thrust',
  'shali_fortress_rear'
];

export const POST_CRIMEAN_ACT5_CRISES = [
  {
    id: 'crisis_jamaluddin_karata_1856',
    defaultTurn: 11,
    yearRu: '1856–1858',
    yearEn: '1856–1858',
    labelRu: 'Карата: Угасание Джемалуддина и русский врач',
    labelEn: 'Karata: Jamaluddin’s Fading & the Russian Physician'
  },
  {
    id: 'crisis_paris_baryatinsky_1856',
    defaultTurn: 12,
    yearRu: '1856–1857',
    yearEn: '1856–1857',
    labelRu: 'Парижский мир: 200 000 штыков Барятинского и Минье',
    labelEn: 'Treaty of Paris: Baryatinsky’s 200k Army & Minié Rifles'
  },
  {
    id: 'crisis_vedeno_siege_1859',
    defaultTurn: 14,
    yearRu: '1859',
    yearEn: '1859',
    labelRu: 'Ведено: Огненное кольцо и эвакуация Диван-ханы',
    labelEn: 'Vedeno: Ring of Fire & Divan-Khana Evacuation'
  },
  {
    id: 'crisis_gunib_council_1859',
    defaultTurn: 15,
    yearRu: '1859',
    yearEn: '1859',
    labelRu: 'Верхний Гуниб: Последний совет в берёзовой роще',
    labelEn: 'Upper Gunib: Final Council in the Birch Grove'
  }
];

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

/**
 * Возвращает канонические настройки 4 пост-крымских ветвей (1856–1859)
 * и расписание кризисов Акта V для чистого старта Mod Builder 2.0.
 */
export function createDefaultPostCrimeanConfig() {
  const branchOverrides = {};
  POST_CRIMEAN_BRANCH_IDS.forEach((id) => {
    const leg = POST_CRIMEAN_LEGACIES[id];
    branchOverrides[id] = {
      powderDelta: leg?.powderDelta ?? 0,
      provisionsHeldDelta: leg?.provisionsHeldDelta ?? 0,
      strikePressurePctDelta: leg?.strikePressurePctDelta ?? 0,
      clearingPenaltyMult: leg?.clearingPenaltyMult ?? 1.0,
      stressDelta: leg?.stressDelta ?? 0,
      frictionDelta: leg?.frictionDelta ?? 0
    };
  });

  const crisisOverrides = {};
  POST_CRIMEAN_ACT5_CRISES.forEach((c) => {
    crisisOverrides[c.id] = {
      enabled: true,
      unlockTurn: c.defaultTurn
    };
  });

  return {
    startingBranchMode: 'player_choice', // 'player_choice' | one of POST_CRIMEAN_BRANCH_IDS
    startInPostCrimeanEra: false,
    branchOverrides,
    crisisOverrides,
    customDilemmas: []
  };
}

/**
 * Создаёт готовую двуязычную шаблонную дилемму 1856–1859 гг. для редактора модов.
 */
export function createSamplePostCrimeanDilemma(index = 1) {
  const idx = Math.max(1, Math.round(Number(index) || 1));
  return {
    id: `mod_dilemma_1856_${idx}`,
    unlockTurn: Math.min(18, 2 + idx * 2),
    branchCondition: 'any', // 'any' | one of POST_CRIMEAN_BRANCH_IDS
    yearRu: '1857 г. (1274 г. х.)',
    yearEn: '1857 (1274 AH)',
    titleRu:
      idx === 1
        ? 'Тайный караван капсюлей из Сухума и спор старейшин'
        : `Пост-крымская дилемма Диван-ханы #${idx} (1856–1859)`,
    titleEn:
      idx === 1
        ? 'Clandestine Percussion-Cap Caravan from Sukhum & Elder Debate'
        : `Post-Crimean Divan-Khana Dilemma #${idx} (1856–1859)`,
    contextRu:
      'После Парижского мира царские крейсеры перекрыли бухты, но убыхские проводники предлагают провести вьючный караван штуцеров и капсюлей через зимние перевалы в обмен на серебро Байт аль-маль.',
    contextEn:
      'After the Treaty of Paris Imperial cruisers sealed the coves, yet Ubykh guides offer to run a pack caravan of rifled carbines and percussion caps over winter passes in exchange for Bayt al-Mal silver.',
    optionA: {
      labelRu: 'Оплатить караван из казны и вооружить нарезными штуцерами отряды Чечни',
      labelEn: 'Fund the caravan from treasury and equip Chechen squadrons with rifled carbines',
      powderDelta: 35,
      silverDelta: -110,
      provisionsDelta: 0,
      authorityDelta: 4,
      pressureDelta: -10
    },
    optionB: {
      labelRu: 'Сберечь серебро для хлебных запасов и укрепления подземных житниц Шали',
      labelEn: 'Preserve silver for grain stockpiles and fortify subterranean granaries in Shali',
      powderDelta: 0,
      silverDelta: 45,
      provisionsDelta: 220,
      authorityDelta: 6,
      pressureDelta: -4
    }
  };
}

/**
 * Нормализует блок postCrimeanConfig (безопасно для legacy v1 модов и ручного JSON).
 */
export function normalizePostCrimeanConfig(raw = null) {
  const base = createDefaultPostCrimeanConfig();
  if (!raw || typeof raw !== 'object') return base;

  const startingBranchMode =
    raw.startingBranchMode === 'player_choice' ||
    POST_CRIMEAN_BRANCH_IDS.includes(raw.startingBranchMode)
      ? raw.startingBranchMode
      : 'player_choice';

  const branchOverrides = { ...base.branchOverrides };
  if (raw.branchOverrides && typeof raw.branchOverrides === 'object') {
    POST_CRIMEAN_BRANCH_IDS.forEach((id) => {
      const src = raw.branchOverrides[id];
      if (!src || typeof src !== 'object') return;
      const def = base.branchOverrides[id];
      branchOverrides[id] = {
        powderDelta: Math.round(clampNum(src.powderDelta, -20, 25, def.powderDelta)),
        provisionsHeldDelta: Math.round(
          clampNum(src.provisionsHeldDelta, -100, 140, def.provisionsHeldDelta)
        ),
        strikePressurePctDelta: Math.round(
          clampNum(src.strikePressurePctDelta, -22, 18, def.strikePressurePctDelta)
        ),
        clearingPenaltyMult: +clampNum(
          src.clearingPenaltyMult,
          0.5,
          1.5,
          def.clearingPenaltyMult
        ).toFixed(2),
        stressDelta: Math.round(clampNum(src.stressDelta, -14, 14, def.stressDelta)),
        frictionDelta: Math.round(clampNum(src.frictionDelta, -10, 14, def.frictionDelta))
      };
    });
  }

  const crisisOverrides = { ...base.crisisOverrides };
  if (raw.crisisOverrides && typeof raw.crisisOverrides === 'object') {
    POST_CRIMEAN_ACT5_CRISES.forEach((c) => {
      const src = raw.crisisOverrides[c.id];
      if (!src || typeof src !== 'object') return;
      crisisOverrides[c.id] = {
        enabled: src.enabled !== false,
        unlockTurn: Math.round(clampNum(src.unlockTurn, 1, 20, c.defaultTurn))
      };
    });
  }

  const customDilemmas = Array.isArray(raw.customDilemmas)
    ? raw.customDilemmas
        .filter((d) => d && typeof d === 'object')
        .slice(0, 6)
        .map((d, i) => {
          const tpl = createSamplePostCrimeanDilemma(i + 1);
          const optA = d.optionA && typeof d.optionA === 'object' ? d.optionA : tpl.optionA;
          const optB = d.optionB && typeof d.optionB === 'object' ? d.optionB : tpl.optionB;
          const cond =
            d.branchCondition === 'any' || POST_CRIMEAN_BRANCH_IDS.includes(d.branchCondition)
              ? d.branchCondition
              : 'any';
          return {
            id: String(d.id || `mod_dilemma_1856_${i + 1}`).slice(0, 48),
            unlockTurn: Math.round(clampNum(d.unlockTurn, 1, 20, tpl.unlockTurn)),
            branchCondition: cond,
            yearRu: String(d.yearRu || tpl.yearRu).slice(0, 60),
            yearEn: String(d.yearEn || d.yearRu || tpl.yearEn).slice(0, 60),
            titleRu: String(d.titleRu || tpl.titleRu).slice(0, 140),
            titleEn: String(d.titleEn || d.titleRu || tpl.titleEn).slice(0, 140),
            contextRu: String(d.contextRu || tpl.contextRu).slice(0, 420),
            contextEn: String(d.contextEn || d.contextRu || tpl.contextEn).slice(0, 420),
            optionA: {
              labelRu: String(optA.labelRu || tpl.optionA.labelRu).slice(0, 160),
              labelEn: String(optA.labelEn || optA.labelRu || tpl.optionA.labelEn).slice(0, 160),
              powderDelta: Math.round(clampNum(optA.powderDelta, -80, 120, tpl.optionA.powderDelta)),
              silverDelta: Math.round(clampNum(optA.silverDelta, -300, 300, tpl.optionA.silverDelta)),
              provisionsDelta: Math.round(
                clampNum(optA.provisionsDelta, -400, 500, tpl.optionA.provisionsDelta)
              ),
              authorityDelta: Math.round(
                clampNum(optA.authorityDelta, -20, 25, tpl.optionA.authorityDelta)
              ),
              pressureDelta: Math.round(
                clampNum(optA.pressureDelta, -30, 25, tpl.optionA.pressureDelta)
              )
            },
            optionB: {
              labelRu: String(optB.labelRu || tpl.optionB.labelRu).slice(0, 160),
              labelEn: String(optB.labelEn || optB.labelRu || tpl.optionB.labelEn).slice(0, 160),
              powderDelta: Math.round(clampNum(optB.powderDelta, -80, 120, tpl.optionB.powderDelta)),
              silverDelta: Math.round(clampNum(optB.silverDelta, -300, 300, tpl.optionB.silverDelta)),
              provisionsDelta: Math.round(
                clampNum(optB.provisionsDelta, -400, 500, tpl.optionB.provisionsDelta)
              ),
              authorityDelta: Math.round(
                clampNum(optB.authorityDelta, -20, 25, tpl.optionB.authorityDelta)
              ),
              pressureDelta: Math.round(
                clampNum(optB.pressureDelta, -30, 25, tpl.optionB.pressureDelta)
              )
            }
          };
        })
    : [];

  return {
    startingBranchMode,
    startInPostCrimeanEra: Boolean(raw.startInPostCrimeanEra),
    branchOverrides,
    crisisOverrides,
    customDilemmas
  };
}

/**
 * 5 эталонных пресетов Steam Workshop / сообщества (включая новый пост-крымский 1856 г.).
 */
export function buildCommunityModPreset(presetType, baseNaibates = []) {
  const cloneNaibs = (fn = (n) => n) =>
    (baseNaibates || []).map((n) => {
      const next = fn({ ...n, traits: { ...(n.traits || {}) } });
      return { ...next, traits: { ...(next.traits || {}) } };
    });

  const basePost = createDefaultPostCrimeanConfig();

  if (presetType === 'akhulgo_1839') {
    return {
      modId: 'Mod_1839_Akhulgo_Siege',
      author: 'Divan-Khana Community Kit',
      titleRu: '1839: Осада Ахульго (Генерал П. Х. Граббе)',
      titleEn: '1839: Siege of Akhulgo (Gen. P. Kh. Grabbe)',
      yearLabel: '1839 г. — 80 дней обороны скалы Ахульго',
      yearLabelEn: '1839 — 80-Day Defense of Mount Akhulgo',
      generalIdx: 1,
      resources: { gunpowder: 110, provisions: 680, silver: 310, authority: 82, ottomanSupport: 25 },
      naibates: cloneNaibs((n) => ({
        ...n,
        gunpowder: Math.max(18, n.gunpowder - 12),
        imperialPressure: Math.min(92, n.imperialPressure + 16),
        underSiege: n.id === 'gunib' || n.id === 'karata' || n.imperialPressure + 16 >= 78,
        traits: { ...n.traits, courage: Math.min(100, (n.traits?.courage ?? 75) + 6) }
      })),
      postCrimeanConfig: basePost
    };
  }

  if (presetType === 'abundant_powder_1843' || presetType === 'golden_age_1843') {
    return {
      modId: 'Mod_1843_Avaria_Uprising',
      author: 'Divan-Khana Community Kit',
      titleRu: '1843: Сверкающий Газават и освобождение Аварии',
      titleEn: '1843: The Shining Ghazawat & Liberation of Avaria',
      yearLabel: '1843 г. — Золотой век Имамата (Ген. Р. К. Фрейтаг)',
      yearLabelEn: '1843 — Golden Age of the Imamate (Gen. R. K. Freytag)',
      generalIdx: 2,
      resources: { gunpowder: 345, provisions: 1950, silver: 1120, authority: 95, ottomanSupport: 70 },
      naibates: cloneNaibs((n) => ({
        ...n,
        gunpowder: n.gunpowder + 30,
        murtazeks: n.murtazeks + 120,
        imperialPressure: Math.max(20, n.imperialPressure - 15),
        underSiege: false,
        traits: { ...n.traits, iman: Math.min(100, (n.traits?.iman ?? 75) + 8) }
      })),
      postCrimeanConfig: basePost
    };
  }

  if (presetType === 'post_paris_1856') {
    const post1856 = createDefaultPostCrimeanConfig();
    post1856.startInPostCrimeanEra = true;
    post1856.startingBranchMode = 'black_sea_corridor';
    post1856.branchOverrides.black_sea_corridor = {
      ...post1856.branchOverrides.black_sea_corridor,
      powderDelta: 8,
      strikePressurePctDelta: -6
    };
    post1856.crisisOverrides = {
      crisis_jamaluddin_karata_1856: { enabled: true, unlockTurn: 2 },
      crisis_paris_baryatinsky_1856: { enabled: true, unlockTurn: 3 },
      crisis_vedeno_siege_1859: { enabled: true, unlockTurn: 6 },
      crisis_gunib_council_1859: { enabled: true, unlockTurn: 8 }
    };
    post1856.customDilemmas = [createSamplePostCrimeanDilemma(1)];

    return {
      modId: 'Mod_1856_PostParis_Crossroads',
      author: 'Divan-Khana Community Kit',
      titleRu: '1856: Перепутье Парижского мира (4 пост-крымские ветви)',
      titleEn: '1856: Post-Paris Crossroads (4 Post-Crimean Branches)',
      yearLabel: '1856–1859 гг. — Наследие Крымского окна',
      yearLabelEn: '1856–1859 — Legacy of the Crimean Window',
      generalIdx: 3,
      resources: { gunpowder: 165, provisions: 1150, silver: 540, authority: 82, ottomanSupport: 40 },
      naibates: cloneNaibs((n) => ({
        ...n,
        gunpowder: Math.max(16, n.gunpowder - 4),
        imperialPressure: Math.min(88, n.imperialPressure + 10),
        underSiege: n.imperialPressure + 10 >= 78
      })),
      postCrimeanConfig: post1856
    };
  }

  if (presetType === 'extreme_siege_1859' || presetType === 'baryatinsky_1857') {
    const post1857 = createDefaultPostCrimeanConfig();
    post1857.startInPostCrimeanEra = true;
    post1857.startingBranchMode = 'historical_missed';
    post1857.crisisOverrides = {
      crisis_jamaluddin_karata_1856: { enabled: true, unlockTurn: 1 },
      crisis_paris_baryatinsky_1856: { enabled: true, unlockTurn: 2 },
      crisis_vedeno_siege_1859: { enabled: true, unlockTurn: 4 },
      crisis_gunib_council_1859: { enabled: true, unlockTurn: 6 }
    };

    return {
      modId: 'Mod_1857_Baryatinsky_Endgame',
      author: 'Divan-Khana Community Kit',
      titleRu: '1857–1859: Просеки Барятинского и оборона Ведено',
      titleEn: '1857–1859: Baryatinsky’s Clearings & Defense of Vedeno',
      yearLabel: '1857–1859 гг. — Системная блокада просек',
      yearLabelEn: '1857–1859 — Systemic Blockade & Clearings',
      generalIdx: 3,
      resources: { gunpowder: 85, provisions: 520, silver: 210, authority: 74, ottomanSupport: 15 },
      naibates: cloneNaibs((n) => ({
        ...n,
        gunpowder: Math.max(12, n.gunpowder - 18),
        imperialPressure: Math.min(94, n.imperialPressure + 20),
        underSiege: n.imperialPressure + 20 >= 78
      })),
      postCrimeanConfig: post1857
    };
  }

  return {
    modId: 'custom_imamat_1845_mod',
    author: 'Divan-Khana Community Kit',
    titleRu: '1845: Даргинский поход М. С. Воронцова (Канон)',
    titleEn: '1845: Vorontsov’s Dargo Expedition (Canon)',
    yearLabel: '1845 г. — Даргинский поход (Эталон)',
    yearLabelEn: '1845 — Dargo Expedition (Reference)',
    generalIdx: 0,
    resources: { gunpowder: 195, provisions: 1420, silver: 680, authority: 86, ottomanSupport: 48 },
    naibates: cloneNaibs(),
    postCrimeanConfig: basePost
  };
}

/**
 * Живой предпросмотр баланса мода по всем 4 пост-крымским ветвям (1856–1859)
 * на базе 4 000 эталонных кампаний Monte Carlo (CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859).
 */
export function evaluateModFourBranchBalance(modDraft = {}) {
  const res = modDraft.resources || {
    gunpowder: 195,
    provisions: 1420,
    silver: 680,
    authority: 86,
    ottomanSupport: 48
  };
  const naibs = Array.isArray(modDraft.naibates) ? modDraft.naibates : [];
  const postCfg = normalizePostCrimeanConfig(modDraft.postCrimeanConfig);
  const genIdx = clampNum(modDraft.generalIdx, 0, 3, 0);

  const count = Math.max(1, naibs.length);
  const avgPressure =
    naibs.length > 0
      ? naibs.reduce((s, n) => s + (Number(n.imperialPressure) || 55), 0) / count
      : 55;
  const totalGarrison = naibs.reduce(
    (s, n) => s + (Number(n.garrison) || 0) + (Number(n.murtazeks) || 0),
    0
  );
  const avgIman =
    naibs.length > 0
      ? naibs.reduce((s, n) => s + (Number(n.traits?.iman) || 76), 0) / count
      : 76;
  const siegesAtStart = naibs.filter(
    (n) => Boolean(n.underSiege) || (Number(n.imperialPressure) || 0) >= 80
  ).length;

  // Структурная дельта относительно канона 1845 г. (powder 195, prov 1420, silver 680, auth 86, ott 48, press ~58)
  const powderFactor = ((Number(res.gunpowder) || 195) - 195) * 0.045;
  const provFactor = ((Number(res.provisions) || 1420) - 1420) * 0.008;
  const silverFactor = ((Number(res.silver) || 680) - 680) * 0.006;
  const authFactor = ((Number(res.authority) || 86) - 86) * 0.22;
  const ottFactor = ((Number(res.ottomanSupport) || 48) - 48) * 0.09;
  const pressureFactor = (58 - avgPressure) * 0.55;
  const garrisonFactor = naibs.length > 0 ? ((totalGarrison - 15000) / 1000) * 1.15 : 0;
  const imanFactor = (avgIman - 76) * 0.18;
  // Доктрина командующего РИ: Граббе/Барятинский жёстче Воронцова/Фрейтага
  const generalPenalty = genIdx === 3 ? -4.5 : genIdx === 1 ? -3.0 : genIdx === 2 ? -1.0 : 0.0;
  const eraPenalty = postCfg.startInPostCrimeanEra ? -2.8 : 0.0;

  const baseSurvivalShift =
    powderFactor +
    provFactor +
    silverFactor +
    authFactor +
    ottFactor +
    pressureFactor +
    garrisonFactor +
    imanFactor +
    generalPenalty +
    eraPenalty;

  const activeAct5Count = POST_CRIMEAN_ACT5_CRISES.filter(
    (c) => postCfg.crisisOverrides[c.id]?.enabled !== false
  ).length;
  const customDilemmasCount = postCfg.customDilemmas.length;

  const branches = CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859.map((bench) => {
    const legDef = POST_CRIMEAN_LEGACIES[bench.id] || POST_CRIMEAN_LEGACIES.historical_missed;
    const ov = postCfg.branchOverrides[bench.id] || {};

    // Дельта кастомных правок ветви относительно канонического POST_CRIMEAN_LEGACIES[bench.id]
    const dPowder = (ov.powderDelta ?? legDef.powderDelta ?? 0) - (legDef.powderDelta ?? 0);
    const dProv =
      (ov.provisionsHeldDelta ?? legDef.provisionsHeldDelta ?? 0) -
      (legDef.provisionsHeldDelta ?? 0);
    const dStrike =
      (ov.strikePressurePctDelta ?? legDef.strikePressurePctDelta ?? 0) -
      (legDef.strikePressurePctDelta ?? 0);
    const dClearing =
      (ov.clearingPenaltyMult ?? legDef.clearingPenaltyMult ?? 1.0) -
      (legDef.clearingPenaltyMult ?? 1.0);
    const dStress = (ov.stressDelta ?? legDef.stressDelta ?? 0) - (legDef.stressDelta ?? 0);
    const dFriction = (ov.frictionDelta ?? legDef.frictionDelta ?? 0) - (legDef.frictionDelta ?? 0);

    // Вклад пользовательских дилемм, применимых к этой ветви
    const matchingDilemmas = postCfg.customDilemmas.filter(
      (d) => d.branchCondition === 'any' || d.branchCondition === bench.id
    );
    const dilemmaLift = matchingDilemmas.reduce((acc, d) => {
      const bestChoiceScore = Math.max(
        (d.optionA.powderDelta || 0) * 0.04 +
          (d.optionA.provisionsDelta || 0) * 0.006 -
          (d.optionA.pressureDelta || 0) * 0.14 +
          (d.optionA.authorityDelta || 0) * 0.12,
        (d.optionB.powderDelta || 0) * 0.04 +
          (d.optionB.provisionsDelta || 0) * 0.006 -
          (d.optionB.pressureDelta || 0) * 0.14 +
          (d.optionB.authorityDelta || 0) * 0.12
      );
      return acc + clampNum(bestChoiceScore, -4.0, 5.5, 0);
    }, 0);

    const branchOverrideShift =
      dPowder * 0.82 +
      dProv * 0.065 -
      dStrike * 1.12 -
      dClearing * 10.5 -
      dStress * 0.92 -
      dFriction * 0.68 +
      dilemmaLift;

    const totalShift = baseSurvivalShift + branchOverrideShift;

    const masterSurvivalPct = +clampNum(bench.masterSurvivalPct + totalShift, 4.0, 97.5, 64.0).toFixed(1);
    const militarySurvivalPct = +clampNum(
      bench.militarySurvivalPct + totalShift * 0.92,
      2.0,
      94.0,
      32.0
    ).toFixed(1);
    const masterDeltaVsCanon = +(masterSurvivalPct - bench.masterSurvivalPct).toFixed(1);
    const militaryDeltaVsCanon = +(militarySurvivalPct - bench.militarySurvivalPct).toFixed(1);

    const powderT20 = +clampNum(
      bench.masterPowderT20 + ((Number(res.gunpowder) || 195) - 195) * 0.55 + dPowder * 7.5,
      15.0,
      460.0,
      200.0
    ).toFixed(1);
    const siegesT20 = +clampNum(
      bench.masterSiegesT20 + (avgPressure - 58) * 0.045 + dStrike * 0.08 + dClearing * 0.7 - dilemmaLift * 0.04,
      0.3,
      9.4,
      2.8
    ).toFixed(2);
    const stressT20 = +clampNum(
      bench.militaryStressT20 + (86 - (Number(res.authority) || 86)) * 0.35 + dStress * 1.45 + dFriction * 0.85,
      16.0,
      96.0,
      46.0
    ).toFixed(1);
    const zulmatPct = +clampNum(
      bench.militaryZulmatPct + Math.max(0, stressT20 - bench.militaryStressT20) * 0.42 - Math.max(0, bench.militaryStressT20 - stressT20) * 0.14,
      0.2,
      88.0,
      2.4
    ).toFixed(1);

    let tier = 'balanced';
    let tierLabelRu = 'Баланс';
    let tierLabelEn = 'Balanced';
    if (masterSurvivalPct < 35) {
      tier = 'extreme';
      tierLabelRu = 'Экстрим';
      tierLabelEn = 'Extreme';
    } else if (masterSurvivalPct < 52) {
      tier = 'hardcore';
      tierLabelRu = 'Хардкор';
      tierLabelEn = 'Hardcore';
    } else if (masterSurvivalPct > 82) {
      tier = 'generous';
      tierLabelRu = 'Льготный';
      tierLabelEn = 'Generous';
    }

    return {
      id: bench.id,
      icon: bench.icon,
      shortRu: bench.shortRu,
      shortEn: bench.shortEn,
      labelRu: bench.labelRu,
      labelEn: bench.labelEn,
      isSelectedDefault: postCfg.startingBranchMode === bench.id,
      masterSurvivalPct,
      masterDeltaVsCanon,
      militarySurvivalPct,
      militaryDeltaVsCanon,
      powderT20,
      siegesT20,
      stressT20,
      zulmatPct,
      matchingDilemmasCount: matchingDilemmas.length,
      tier,
      tierLabelRu,
      tierLabelEn
    };
  });

  const survivals = branches.map((b) => b.masterSurvivalPct);
  const avgMasterSurvivalPct = +(survivals.reduce((s, v) => s + v, 0) / branches.length).toFixed(1);
  const avgMilitarySurvivalPct = +(
    branches.reduce((s, b) => s + b.militarySurvivalPct, 0) / branches.length
  ).toFixed(1);
  const branchSpreadPct = +(Math.max(...survivals) - Math.min(...survivals)).toFixed(1);

  // Оценка здоровья баланса мода (0..100): оптимум — выживаемость 52..78% и разброс ветвей <= 18%
  const survPenalty =
    avgMasterSurvivalPct < 45
      ? (45 - avgMasterSurvivalPct) * 1.4
      : avgMasterSurvivalPct > 80
      ? (avgMasterSurvivalPct - 80) * 1.5
      : 0;
  const spreadPenalty = branchSpreadPct > 18 ? (branchSpreadPct - 18) * 1.6 : 0;
  const healthScore = Math.round(clampNum(100 - survPenalty - spreadPenalty, 15, 100, 88));

  let verdictId = 'balanced';
  let verdictRu = '⚖️ Турнирный баланс (все 4 ветви жизнеспособны)';
  let verdictEn = '⚖️ Tournament-Grade Balance (All 4 Branches Viable)';
  let adviceRu =
    'Разброс между 4 ветвями 1856–1859 гг. сохраняет историческую драму без «кнопки победы».';
  let adviceEn =
    'The spread across all 4 1856–1859 branches preserves historical tension with no dominant auto-win path.';

  if (branchSpreadPct > 22) {
    verdictId = 'skewed';
    verdictRu = `⚠️ Перекос между ветвями (разброс ${branchSpreadPct}%)`;
    verdictEn = `⚠️ Branch Imbalance Detected (${branchSpreadPct}% Spread)`;
    adviceRu =
      'Одна из пост-крымских ветвей заметно вырывается вперёд — выровняйте модификаторы пороха или удара Барятинского.';
    adviceEn =
      'One post-Crimean branch heavily outpaces the others — tighten powder or Baryatinsky strike modifiers.';
  } else if (avgMasterSurvivalPct < 42) {
    verdictId = 'hardcore';
    verdictRu = '🔥 Хардкорная осада (выживание на грани Гуниба)';
    verdictEn = '🔥 Hardcore Siege (Gunib-Tier Survival Challenge)';
    adviceRu =
      'Высочайшее давление и дефицит пороха — сценарий идеален для опытных стратегов и режима Ironman.';
    adviceEn =
      'Extreme pressure and tight powder reserves — built for veteran strategists and Ironman runs.';
  } else if (avgMasterSurvivalPct > 82) {
    verdictId = 'generous';
    verdictRu = '🌿 Песочница / Льготный старт';
    verdictEn = '🌿 Sandbox / Generous Starting Reserves';
    adviceRu =
      'Имамат легко удерживает все 4 ветви — при желании усильте натиск Барятинского (+4..+8%) или просеки Шали.';
    adviceEn =
      'The Imamate holds all 4 branches comfortably — raise Baryatinsky strike (+4..+8%) or Shali clearing drain for tension.';
  }

  return {
    branches,
    avgMasterSurvivalPct,
    avgMilitarySurvivalPct,
    branchSpreadPct,
    healthScore,
    verdictId,
    verdictRu,
    verdictEn,
    adviceRu,
    adviceEn,
    activeAct5Count,
    customDilemmasCount,
    totalGarrison,
    avgPressure: +avgPressure.toFixed(1),
    siegesAtStart
  };
}

/**
 * Генерирует безопасное имя файла сообщества `<modId>.imamat-mod.json`.
 */
export function buildCommunityModFilename(modId = 'Imamat_CustomScenario_Mod') {
  const safe = String(modId || 'Imamat_CustomScenario_Mod')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return `${safe || 'Imamat_CustomScenario_Mod'}${MOD_FILE_EXTENSION}`;
}

/**
 * Сериализует черновик Mod Builder 2.0 в канонический пакет сообщества `.imamat-mod.json`.
 */
export function serializeCommunityModPackage(modDraft = {}) {
  const postCrimeanConfig = normalizePostCrimeanConfig(modDraft.postCrimeanConfig);
  const preview = evaluateModFourBranchBalance({ ...modDraft, postCrimeanConfig });

  const payload = {
    schemaVersion: MOD_PACKAGE_SCHEMA_VERSION,
    format: 'imamat-mod',
    exportedAtUtc: new Date().toISOString(),
    modId: modDraft.modId || 'Imamat_CustomScenario_Mod',
    author: modDraft.author || 'Divan-Khana Strategist',
    titleRu: modDraft.titleRu || 'Пользовательский сценарий Имамата',
    titleEn: modDraft.titleEn || modDraft.titleRu || 'Custom Imamate Scenario',
    yearLabel: modDraft.yearLabel || '1845–1859 гг.',
    yearLabelEn: modDraft.yearLabelEn || modDraft.yearLabel || '1845–1859',
    generalIdx: clampNum(modDraft.generalIdx, 0, 3, 0),
    initialResources: {
      gunpowder: Math.round(clampNum(modDraft.resources?.gunpowder, 20, 600, 195)),
      provisions: Math.round(clampNum(modDraft.resources?.provisions, 100, 4000, 1420)),
      silver: Math.round(clampNum(modDraft.resources?.silver, 50, 3500, 680)),
      authority: Math.round(clampNum(modDraft.resources?.authority, 20, 100, 86)),
      ottomanSupport: Math.round(clampNum(modDraft.resources?.ottomanSupport, 0, 100, 48))
    },
    DT_Naibates_1845: Array.isArray(modDraft.naibates) ? modDraft.naibates : [],
    postCrimeanConfig,
    fourBranchBalancePreview: {
      healthScore: preview.healthScore,
      verdictId: preview.verdictId,
      avgMasterSurvivalPct: preview.avgMasterSurvivalPct,
      branchSpreadPct: preview.branchSpreadPct,
      branches: preview.branches.map((b) => ({
        id: b.id,
        masterSurvivalPct: b.masterSurvivalPct,
        militarySurvivalPct: b.militarySurvivalPct,
        powderT20: b.powderT20,
        siegesT20: b.siegesT20,
        zulmatPct: b.zulmatPct
      }))
    }
  };

  return {
    filename: buildCommunityModFilename(payload.modId),
    payload,
    json: JSON.stringify(payload, null, 2)
  };
}

/**
 * Проверяет, мигрирует (включая legacy v1 UE5 JSON) и нормализует пакет `.imamat-mod.json`.
 */
export function validateAndNormalizeModPackage(rawInput, fallbackNaibates = []) {
  let parsed = rawInput;
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return {
        ok: false,
        errorRu: 'Поле импорта пусто: вставьте JSON или выберите файл .imamat-mod.json.',
        errorEn: 'Import payload is empty: paste JSON or choose a .imamat-mod.json file.'
      };
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        errorRu: 'Ошибка разбора JSON: проверьте корректность синтаксиса файла .imamat-mod.json.',
        errorEn: 'JSON parse error: please check the syntax of your .imamat-mod.json package.'
      };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errorRu: 'Некорректная структура мода: корневой элемент должен быть JSON-объектом.',
      errorEn: 'Invalid mod structure: root payload must be a JSON object.'
    };
  }

  const importedNaibates = Array.isArray(parsed.DT_Naibates_1845)
    ? parsed.DT_Naibates_1845
    : Array.isArray(parsed.naibates)
    ? parsed.naibates
    : null;

  if (!importedNaibates || importedNaibates.length === 0) {
    return {
      ok: false,
      errorRu: 'Ошибка схемы: файл не содержит массива DT_Naibates_1845 или naibates.',
      errorEn: 'Schema error: package does not contain a valid DT_Naibates_1845 or naibates array.'
    };
  }

  const warningsRu = [];
  const warningsEn = [];
  const migratedFromV1 = parsed.schemaVersion !== MOD_PACKAGE_SCHEMA_VERSION;
  if (migratedFromV1) {
    warningsRu.push(
      'Схема v1 автоматически обновлена до Mod Builder 2.0 (добавлены канонические настройки 4 пост-крымских ветвей 1856–1859).'
    );
    warningsEn.push(
      'Legacy v1 schema auto-migrated to Mod Builder 2.0 (canonical 1856–1859 4-branch defaults attached).'
    );
  }

  const normalizedNaibates = importedNaibates.map((n, idx) => {
    const base =
      (fallbackNaibates || []).find((f) => f.id === n.id) ||
      (fallbackNaibates || [])[idx] ||
      {};
    const traitsSrc = n.traits && typeof n.traits === 'object' ? n.traits : {};
    const baseTraits = base.traits && typeof base.traits === 'object' ? base.traits : {};
    const pressure = Math.round(clampNum(n.imperialPressure, 10, 96, base.imperialPressure ?? 55));
    return {
      ...base,
      ...n,
      id: String(n.id || base.id || `naibate_${idx + 1}`),
      name: String(n.name || base.name || `Наибство #${idx + 1}`),
      nameEn: String(n.nameEn || base.nameEn || n.name || `Naibate #${idx + 1}`),
      naibName: String(n.naibName || base.naibName || 'Наиб округа'),
      naibNameEn: String(n.naibNameEn || base.naibNameEn || n.naibName || 'District Naib'),
      garrison: Math.round(clampNum(n.garrison, 200, 4500, base.garrison ?? 1200)),
      murtazeks: Math.round(clampNum(n.murtazeks, 50, 2000, base.murtazeks ?? 400)),
      gunpowder: Math.round(clampNum(n.gunpowder, 4, 220, base.gunpowder ?? 30)),
      provisions: Math.round(clampNum(n.provisions, 60, 1800, base.provisions ?? 350)),
      terraceYield: Math.round(clampNum(n.terraceYield, 15, 100, base.terraceYield ?? 65)),
      imperialPressure: pressure,
      underSiege: typeof n.underSiege === 'boolean' ? n.underSiege : pressure >= 80,
      traits: {
        ...baseTraits,
        ...traitsSrc,
        iman: Math.round(clampNum(traitsSrc.iman, 10, 100, baseTraits.iman ?? 76)),
        courage: Math.round(clampNum(traitsSrc.courage, 10, 100, baseTraits.courage ?? 78)),
        pride: Math.round(clampNum(traitsSrc.pride, 10, 100, baseTraits.pride ?? 50))
      }
    };
  });

  const srcRes = parsed.initialResources || parsed.resources || {};
  const draft = {
    modId: String(parsed.modId || 'Imported_Community_Mod').slice(0, 64),
    author: String(parsed.author || 'Community Strategist').slice(0, 64),
    titleRu: String(parsed.titleRu || parsed.titleEn || parsed.modId || 'Импортированный мод').slice(
      0,
      120
    ),
    titleEn: String(parsed.titleEn || parsed.titleRu || parsed.modId || 'Imported Community Mod').slice(
      0,
      120
    ),
    yearLabel: String(parsed.yearLabel || '1845–1859 гг.').slice(0, 80),
    yearLabelEn: String(parsed.yearLabelEn || parsed.yearLabel || '1845–1859').slice(0, 80),
    generalIdx: Math.round(clampNum(parsed.generalIdx, 0, 3, 0)),
    resources: {
      gunpowder: Math.round(clampNum(srcRes.gunpowder, 20, 600, 195)),
      provisions: Math.round(clampNum(srcRes.provisions, 100, 4000, 1420)),
      silver: Math.round(clampNum(srcRes.silver, 50, 3500, 680)),
      authority: Math.round(clampNum(srcRes.authority, 20, 100, 86)),
      ottomanSupport: Math.round(clampNum(srcRes.ottomanSupport, 0, 100, 48))
    },
    naibates: normalizedNaibates,
    postCrimeanConfig: normalizePostCrimeanConfig(parsed.postCrimeanConfig)
  };

  return {
    ok: true,
    migratedFromV1,
    warningsRu,
    warningsEn,
    draft
  };
}

/**
 * Строит актуальную очередь исторических кризисов и пользовательских пост-крымских дилемм
 * (1856–1859) при применении сценария Mod Builder 2.0 в живую кампанию.
 */
export function buildModCrisesQueue(baseCrises = [], postCrimeanConfig = null) {
  const cfg = normalizePostCrimeanConfig(postCrimeanConfig);
  const filteredBase = (baseCrises || [])
    .filter((c) => {
      const ov = cfg.crisisOverrides[c.id];
      return !ov || ov.enabled !== false;
    })
    .map((c) => {
      const ov = cfg.crisisOverrides[c.id];
      return {
        ...c,
        resolved: false,
        chosenOption: null,
        chosenOptionEn: null,
        unlockTurn: ov ? ov.unlockTurn : c.unlockTurn
      };
    });

  const formatEffectSummary = (opt, isEn) => {
    const parts = [];
    if (opt.powderDelta) {
      parts.push(
        isEn
          ? `Powder ${opt.powderDelta > 0 ? '+' : ''}${opt.powderDelta} p.`
          : `Порох ${opt.powderDelta > 0 ? '+' : ''}${opt.powderDelta} п.`
      );
    }
    if (opt.silverDelta) {
      parts.push(
        isEn
          ? `Silver ${opt.silverDelta > 0 ? '+' : ''}${opt.silverDelta} r.`
          : `Серебро ${opt.silverDelta > 0 ? '+' : ''}${opt.silverDelta}₽`
      );
    }
    if (opt.provisionsDelta) {
      parts.push(
        isEn
          ? `Grain ${opt.provisionsDelta > 0 ? '+' : ''}${opt.provisionsDelta} m.`
          : `Провиант ${opt.provisionsDelta > 0 ? '+' : ''}${opt.provisionsDelta} м.`
      );
    }
    if (opt.authorityDelta) {
      parts.push(
        isEn
          ? `Authority ${opt.authorityDelta > 0 ? '+' : ''}${opt.authorityDelta}%`
          : `Авторитет ${opt.authorityDelta > 0 ? '+' : ''}${opt.authorityDelta}%`
      );
    }
    if (opt.pressureDelta) {
      parts.push(
        isEn
          ? `Pressure ${opt.pressureDelta > 0 ? '+' : ''}${opt.pressureDelta}%`
          : `Натиск ${opt.pressureDelta > 0 ? '+' : ''}${opt.pressureDelta}%`
      );
    }
    return parts.join(' | ') || (isEn ? 'Strategic shift' : 'Стратегический эффект');
  };

  const customConverted = cfg.customDilemmas.map((d) => {
    const branchMeta =
      d.branchCondition !== 'any' ? POST_CRIMEAN_LEGACIES[d.branchCondition] : null;
    return {
      id: d.id,
      unlockTurn: d.unlockTurn,
      actNumber: 5,
      isCommunityModDilemma: true,
      branchCondition: d.branchCondition,
      actBadgeRu: `МОД 2.0 • ХОД ${d.unlockTurn}${branchMeta ? ` • ${branchMeta.shortRu.toUpperCase()}` : ' • ПОСТ-КРЫМ 1856–1859'}`,
      actBadgeEn: `MOD 2.0 • TURN ${d.unlockTurn}${branchMeta ? ` • ${branchMeta.shortEn.toUpperCase()}` : ' • POST-CRIMEAN 1856–1859'}`,
      year: d.yearRu,
      yearEn: d.yearEn,
      title: d.titleRu,
      titleEn: d.titleEn,
      sceneArt: 'Crisis_Shali_Forest_Clearing_1850.jpg',
      sceneCaption: `Событие пользовательского мода (${d.yearRu})`,
      sceneCaptionEn: `Community Mod Event (${d.yearEn})`,
      actors: ['Имам Шамиль', 'Диван-хана'],
      historicalContext: d.contextRu,
      historicalContextEn: d.contextEn,
      dramaticDialogues: [],
      fateConsequenceRu: branchMeta
        ? `Пользовательская дилемма ветви «${branchMeta.shortRu}».`
        : 'Пользовательская пост-крымская дилемма сообщества (1856–1859).',
      fateConsequenceEn: branchMeta
        ? `Community dilemma linked to the “${branchMeta.shortEn}” branch.`
        : 'Community post-Crimean dilemma (1856–1859).',
      resolved: false,
      chosenOption: null,
      chosenOptionEn: null,
      options: [
        {
          id: `${d.id}_opt_a`,
          label: d.optionA.labelRu,
          labelEn: d.optionA.labelEn,
          effectSummary: formatEffectSummary(d.optionA, false),
          effectSummaryEn: formatEffectSummary(d.optionA, true),
          powderDelta: d.optionA.powderDelta,
          silverDelta: d.optionA.silverDelta,
          provisionsDelta: d.optionA.provisionsDelta,
          authorityDelta: d.optionA.authorityDelta,
          targetNaibId: 'shali',
          imanDelta: 4,
          prideDelta: 0,
          murtazeksBonus: 0,
          pressureDelta: d.optionA.pressureDelta
        },
        {
          id: `${d.id}_opt_b`,
          label: d.optionB.labelRu,
          labelEn: d.optionB.labelEn,
          effectSummary: formatEffectSummary(d.optionB, false),
          effectSummaryEn: formatEffectSummary(d.optionB, true),
          powderDelta: d.optionB.powderDelta,
          silverDelta: d.optionB.silverDelta,
          provisionsDelta: d.optionB.provisionsDelta,
          authorityDelta: d.optionB.authorityDelta,
          targetNaibId: 'vedeno',
          imanDelta: 4,
          prideDelta: 0,
          murtazeksBonus: 0,
          pressureDelta: d.optionB.pressureDelta
        }
      ]
    };
  });

  return [...filteredBase, ...customConverted].sort(
    (a, b) => (a.unlockTurn || 99) - (b.unlockTurn || 99)
  );
}
