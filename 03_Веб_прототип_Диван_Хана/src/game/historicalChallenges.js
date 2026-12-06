// Чистый движок режима «5 Испытаний Имамата» (Steam Next Fest Quick-Play Trials)
// 5 коротких 5–10-минутных исторических сценариев (1839–1859) с прямым входом во все 3 тактические 3D-арены
// (3D-Ущелье, 3D Буковый лес Ичкерии, 3D Плато Верхний Гуниб), критериями медалей S/A/B/C и хранением рекордов.

export const CHALLENGE_STORAGE_KEY = 'imamat_divan_khana_trials_v1';

export const HISTORICAL_CHALLENGES = [
  {
    id: 'trial_akhulgo_1839',
    order: 1,
    year: 1839,
    durationMin: '5–7',
    difficulty: 'hard',
    difficultyRu: 'Тяжёлое',
    difficultyEn: 'Hard',
    arenaMode: 'milyutin_siege',
    terrainId: 'akhulgo_1839',
    naibateId: 'gimry',
    postCrimeanBranch: null,
    artAsset: 'Diorama_Siege_Cutaway_Blindage_1847.jpg',
    portraitKey: 'Shamil',
    badgeRu: '3D-Ущелье • Скала Ахульго',
    badgeEn: '3D Gorge • Akhulgo Crag',
    titleRu: '1. Ахульго (1839): 80 дней на двух скалах',
    titleEn: '1. Akhulgo (1839): 80 Days on Twin Crags',
    subtitleRu: 'Осада генерала Граббе на излучине Андийского Койсу: мало пороха, обрыв и минные галереи.',
    subtitleEn: 'Gen. Grabbe’s siege on the Andi Koysu bend: scarce powder, sheer cliffs and sapper galleries.',
    objectiveRu: 'Сорвите подкоп Граббе камуфлетом, удержите накаты блиндажей (≥3) и снизьте натиск на ≥18%.',
    objectiveEn: 'Collapse Grabbe’s sap with a camouflet, hold ≥3 blindage layers and drop pressure by ≥18%.',
    sRankCriteriaRu: 'Ранг S: Победа + натиск -24% и потери гарнизона ≤45 мюридов',
    sRankCriteriaEn: 'Rank S: Victory + pressure -24% and garrison losses ≤45 murids',
    initialOverrides: {
      gunpowder: 16,
      imperialPressure: 86,
      russianMorale: 82,
      russianMineDistance: 24,
      blindageLayers: 3
    }
  },
  {
    id: 'trial_dargo_1845',
    order: 2,
    year: 1845,
    durationMin: '5–8',
    difficulty: 'standard',
    difficultyRu: 'Стандарт',
    difficultyEn: 'Standard',
    arenaMode: 'forest_spline',
    terrainId: 'salty_1847',
    naibateId: 'benoy',
    postCrimeanBranch: null,
    artAsset: 'KeyArt_Dargo_BeechForest_Ambush_1845.jpg',
    portraitKey: 'Baysungur',
    badgeRu: '3D Буковый лес • Дарго',
    badgeEn: '3D Beech Forest • Dargo',
    titleRu: '2. Дарго (1845): Сухарная экспедиция',
    titleEn: '2. Dargo (1845): The Biscuit Expedition',
    subtitleRu: 'Вековой буковый лес хребта Речель: отрежьте обоз кн. Воронцова и разбейте 3 эшелона в засаде.',
    subtitleEn: 'Primeval beech forest of Rechel Ridge: torch Vorontsov’s biscuit convoy and shatter 3 echelons.',
    objectiveRu: 'Подожгите сухарный обоз в дефиле и опустите среднюю стойкость колонны РИ ≤52%.',
    objectiveEn: 'Torch the biscuit supply convoy in the defile and drop Imperial column cohesion ≤52%.',
    sRankCriteriaRu: 'Ранг S: Победа + сожжённый обоз + скрытность засады',
    sRankCriteriaEn: 'Rank S: Victory + torched supply convoy + stealth ambush',
    initialOverrides: {
      gunpowder: 22,
      imperialPressure: 78
    }
  },
  {
    id: 'trial_salty_1847',
    order: 3,
    year: 1847,
    durationMin: '5–7',
    difficulty: 'standard',
    difficultyRu: 'Стандарт',
    difficultyEn: 'Standard',
    arenaMode: 'milyutin_siege',
    terrainId: 'salty_1847',
    naibateId: 'salty',
    postCrimeanBranch: null,
    artAsset: 'KeyArt_Salty_Siege_CopperBasin_1847.jpg',
    portraitKey: 'Yusuf',
    badgeRu: '3D-Ущелье • Салты',
    badgeEn: '3D Gorge • Salty',
    titleRu: '3. Салты (1847): Медный таз Хаджи-Юсуфа',
    titleEn: '3. Salty (1847): Hajji Yusuf’s Copper Basin',
    subtitleRu: 'Инженерная дуэль Сафарова против пудовых мортир Аргутинского и полевого лазарета Пирогова.',
    subtitleEn: 'Safarov’s subterranean duel against Argutinsky’s pood mortars and Pirogov’s field hospital.',
    objectiveRu: 'Услышьте вибрацию медного таза, взорвите контрминный горн и отбросьте штурм Салтов.',
    objectiveEn: 'Read the copper basin ripples, detonate a counter-mine camouflet and break the Salty siege.',
    sRankCriteriaRu: 'Ранг S: Победа + подрыв камуфлета + натиск -22%',
    sRankCriteriaEn: 'Rank S: Victory + camouflet blast + pressure -22%',
    initialOverrides: {
      gunpowder: 24,
      imperialPressure: 82,
      russianMorale: 78,
      russianMineDistance: 20,
      blindageLayers: 3
    }
  },
  {
    id: 'trial_alazani_1854',
    order: 4,
    year: 1854,
    durationMin: '6–8',
    difficulty: 'hard',
    difficultyRu: 'Крымское окно',
    difficultyEn: 'Crimean Window',
    arenaMode: 'forest_spline',
    terrainId: 'chokh_1849',
    naibateId: 'vedeno',
    postCrimeanBranch: 'alazani_offensive',
    artAsset: 'KeyArt_Michik_1855_Jamaluddin_Exchange.jpg',
    portraitKey: 'Ghazi',
    badgeRu: '3D Буковый лес • 1854',
    badgeEn: '3D Beech Forest • 1854',
    titleRu: '4. Алазань (1854): Удар Крымского окна',
    titleEn: '4. Alazani (1854): Crimean Window Raid',
    subtitleRu: 'Стремительный рейд Гази-Мухаммада в период Крымской войны: ограниченный порох и темп.',
    subtitleEn: 'Ghazi-Muhammad’s lightning Crimean War raid: strict powder economy and relentless tempo.',
    objectiveRu: 'Разбейте колонну прикрытия с минимальным расходом пороха и захватите обоз.',
    objectiveEn: 'Break the screening column under strict powder discipline and seize the supply train.',
    sRankCriteriaRu: 'Ранг S: Победа + расход пороха ≤8 пуд. + трофейный обоз',
    sRankCriteriaEn: 'Rank S: Victory + powder expended ≤8 poods + captured convoy',
    initialOverrides: {
      gunpowder: 15,
      imperialPressure: 80
    }
  },
  {
    id: 'trial_gunib_1859',
    order: 5,
    year: 1859,
    durationMin: '6–10',
    difficulty: 'legendary',
    difficultyRu: 'Финал эпохи',
    difficultyEn: 'Era Climax',
    arenaMode: 'gunib_plateau',
    terrainId: 'gunib_1859',
    naibateId: 'chokh',
    postCrimeanBranch: 'shali_consolidation',
    artAsset: 'Epilogue_Kaluga_And_Medina_1859_1871.jpg',
    portraitKey: 'Baryatinsky',
    badgeRu: '3D Плато Гуниб • 2350 м',
    badgeEn: '3D Gunib Plateau • 2,350m',
    titleRu: '5. Верхний Гуниб (1859): Плато-крепость',
    titleEn: '5. Upper Gunib (1859): Fortress Plateau',
    subtitleRu: 'Август 1859 года: 400 последних мюридов на высоте 2350 м против 40-тысячного кольца Барятинского.',
    subtitleEn: 'August 1859: 400 final murids at 2,350m facing Baryatinsky’s 40,000-man encirclement.',
    objectiveRu: 'Удержите 4 рубежа обрыва (Ворота, Кегер, Аул, Роща), сбросьте штурм или решите судьбу Имамата.',
    objectiveEn: 'Hold all 4 cliff sectors (Gates, Keger, Aul, Grove), repel the assault or seal the Imamate’s fate.',
    sRankCriteriaRu: 'Ранг S: Целостность обрыва ≥75% + отброшено ≥2 колонны + потери ≤65',
    sRankCriteriaEn: 'Rank S: Rim integrity ≥75% + ≥2 columns repelled + losses ≤65',
    initialOverrides: {
      gunpowder: 24,
      imperialPressure: 88
    }
  }
];

const GRADE_RANK = { S: 4, A: 3, B: 2, C: 1, none: 0 };

export function getChallengeById(challengeId) {
  return HISTORICAL_CHALLENGES.find((c) => c.id === challengeId) || null;
}

export function evaluateChallengeResult(challengeId, debriefSummary = {}, gunibState = null, stats3D = null) {
  const challenge = getChallengeById(challengeId);
  if (!challenge) {
    return {
      completed: false,
      grade: 'C',
      score: 0,
      summaryRu: 'Неизвестное испытание.',
      summaryEn: 'Unknown trial.'
    };
  }

  const isVictory = Boolean(debriefSummary.isVictory);
  const pressureDrop = Number(debriefSummary.pressureDrop || 0);
  const casualties = Number(debriefSummary.finalCasualties || 0);
  const expendedPowder = Number(debriefSummary.expendedPowder || 0);
  const seversSupply = Boolean(debriefSummary.severMapSupplyLine);
  const camouflets = Number(stats3D?.camoufletsDetonated || 0);

  let grade = 'C';
  let bonusPoints = 0;

  if (challenge.id === 'trial_gunib_1859' && gunibState) {
    const sectors = Object.values(gunibState.sectors || {});
    const rim = sectors.length
      ? Math.round(sectors.reduce((acc, s) => acc + (s.integrity || 0), 0) / sectors.length)
      : 70;
    const repelled = (gunibState.columns || []).filter((c) => c.repelled || c.cohesion <= 26 || c.distance >= 95).length;
    if (isVictory && rim >= 75 && (gunibState.totalCasualties || 0) <= 65 && repelled >= 2) {
      grade = 'S';
      bonusPoints = 350;
    } else if (isVictory && rim >= 60) {
      grade = 'A';
      bonusPoints = 220;
    } else if (isVictory || gunibState.parleyStatus === 'honorable_parley' || pressureDrop >= 14) {
      grade = 'B';
      bonusPoints = 120;
    }
  } else if (challenge.id === 'trial_akhulgo_1839') {
    if (isVictory && pressureDrop >= 24 && casualties <= 45) {
      grade = 'S';
      bonusPoints = 320;
    } else if (isVictory) {
      grade = 'A';
      bonusPoints = 200;
    } else if (pressureDrop >= 12) {
      grade = 'B';
      bonusPoints = 100;
    }
  } else if (challenge.id === 'trial_dargo_1845') {
    if (isVictory && seversSupply) {
      grade = 'S';
      bonusPoints = 320;
    } else if (isVictory) {
      grade = 'A';
      bonusPoints = 210;
    } else if (seversSupply || pressureDrop >= 12) {
      grade = 'B';
      bonusPoints = 110;
    }
  } else if (challenge.id === 'trial_salty_1847') {
    if (isVictory && (camouflets >= 1 || pressureDrop >= 22)) {
      grade = 'S';
      bonusPoints = 320;
    } else if (isVictory) {
      grade = 'A';
      bonusPoints = 200;
    } else if (pressureDrop >= 12) {
      grade = 'B';
      bonusPoints = 100;
    }
  } else if (challenge.id === 'trial_alazani_1854') {
    if (isVictory && expendedPowder <= 8 && seversSupply) {
      grade = 'S';
      bonusPoints = 340;
    } else if (isVictory && expendedPowder <= 12) {
      grade = 'A';
      bonusPoints = 220;
    } else if (isVictory || pressureDrop >= 12) {
      grade = 'B';
      bonusPoints = 110;
    }
  } else {
    grade = debriefSummary.grade || (isVictory ? 'A' : 'B');
  }

  const completed = Boolean(isVictory || grade === 'B' || grade === 'A' || grade === 'S');
  const score = Math.max(
    100,
    Math.round(Number(debriefSummary.enemyLoss || 0) + pressureDrop * 15 + bonusPoints - casualties * 2)
  );

  const nextTipRu =
    grade === 'S'
      ? 'Эталонный тактический результат (Золотой ранг S) — испытание пройдено безупречно!'
      : challenge.sRankCriteriaRu;
  const nextTipEn =
    grade === 'S'
      ? 'Masterwork tactical execution (Gold Rank S) — trial conquered flawlessly!'
      : challenge.sRankCriteriaEn;

  return {
    challengeId: challenge.id,
    completed,
    grade,
    score,
    enemyLoss: Number(debriefSummary.enemyLoss || 0),
    pressureDrop,
    completedAt: new Date().toISOString(),
    nextTipRu,
    nextTipEn
  };
}

export function loadChallengeMedals(storage = null) {
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return {};
  try {
    const raw = store.getItem(CHALLENGE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveChallengeMedal(challengeId, evalResult, storage = null) {
  const prev = loadChallengeMedals(storage);
  const existing = prev[challengeId];
  const prevRank = GRADE_RANK[existing?.grade || 'none'] || 0;
  const newRank = GRADE_RANK[evalResult?.grade || 'none'] || 0;
  const bestGrade = newRank >= prevRank ? evalResult.grade : existing.grade;
  const bestScore = Math.max(existing?.score || 0, evalResult?.score || 0);

  const next = {
    ...prev,
    [challengeId]: {
      grade: bestGrade,
      score: bestScore,
      completed: Boolean(existing?.completed || evalResult?.completed),
      attempts: (existing?.attempts || 0) + 1,
      updatedAt: evalResult?.completedAt || new Date().toISOString()
    }
  };

  const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (store) {
    try {
      store.setItem(CHALLENGE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Игнорируем переполнение приватного режима браузера
    }
  }
  return next;
}

export function computeChallengeCompletionStats(medals = {}) {
  const total = HISTORICAL_CHALLENGES.length;
  let completedCount = 0;
  let goldSCount = 0;
  let totalScore = 0;

  HISTORICAL_CHALLENGES.forEach((ch) => {
    const rec = medals[ch.id];
    if (rec?.completed) completedCount += 1;
    if (rec?.grade === 'S') goldSCount += 1;
    totalScore += Number(rec?.score || 0);
  });

  const tierRu =
    goldSCount === total
      ? 'Великий Мудир Имамата (5/5 S)'
      : completedCount === total
      ? 'Ветеран всех 5 Испытаний'
      : completedCount >= 3
      ? 'Опытный Наиб Кавказа'
      : completedCount >= 1
      ? 'Сотник муртазеков'
      : 'Готов к первому испытанию';

  const tierEn =
    goldSCount === total
      ? 'Grand Mudir of the Imamate (5/5 S)'
      : completedCount === total
      ? 'Veteran of All 5 Trials'
      : completedCount >= 3
      ? 'Seasoned Caucasus Naib'
      : completedCount >= 1
      ? 'Murtazek Centurion'
      : 'Ready for First Trial';

  return {
    total,
    completedCount,
    goldSCount,
    totalScore,
    tierRu,
    tierEn
  };
}
