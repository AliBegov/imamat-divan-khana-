// Чистый расчётный движок 3-й тактической 3D-арены «Верхний Гуниб (август 1859): Плато-крепость 2350 м»
// Управляет 4 секторами обрывистого плато, 3 штурмовыми колоннами кн. А. И. Барятинского,
// 4 волнами штурма (от предрассветного тумана до развязки в Берёзовой роще), 5 тактическими приказами
// и привязкой развязки к 4 пост-крымским ветвям кампании (1856–1859).

export const GUNIB_SECTORS = [
  {
    id: 'gates',
    shortRu: 'Гунибские ворота',
    shortEn: 'Gunib Gates',
    nameRu: 'Гунибские ворота и каменная стена (Восток)',
    nameEn: 'Gunib Gates & Stone Wall (East)',
    loreRu: 'Единственный конный серпантин на плато, перегороженный каменным валом и батареей из двух трофейных орудий.',
    loreEn: 'The sole mounted switchback onto the plateau, barred by a stone rampart and a two-gun captured battery.',
    elevationM: 2180,
    worldPos: [8.4, 5.4, 1.8],
    cameraPreset: { yaw: 0.92, pitch: 0.42, zoom: 1.18, targetX: 6.4, targetY: 4.5, targetZ: 1.4 }
  },
  {
    id: 'cliff_trail',
    shortRu: 'Кегерский обрыв',
    shortEn: 'Keger Precipice',
    nameRu: 'Кегерская скальная тропа (Северный обрыв)',
    nameEn: 'Keger Cliff Trail (North Precipice)',
    loreRu: 'Отвесный известняковый карниз высотой 200 саженей, куда роты охотников Барятинского карабкались на верёвках в тумане.',
    loreEn: 'A sheer 400-meter limestone cliff where Baryatinsky’s volunteer stormers scaled ropes under dawn mist.',
    elevationM: 2290,
    worldPos: [-0.8, 5.9, -7.8],
    cameraPreset: { yaw: 0.08, pitch: 0.46, zoom: 1.16, targetX: -0.6, targetY: 4.9, targetZ: -6.2 }
  },
  {
    id: 'upper_aul',
    shortRu: 'Аул и Мечеть',
    shortEn: 'Upper Aul & Mosque',
    nameRu: 'Аул Верхний Гуниб и гребневая батарея',
    nameEn: 'Upper Gunib Aul & Crest Battery',
    loreRu: 'Каменные террасы последнего аула Имамата: ~400 верных мюридов, знамя Шамиля и пороховой погреб.',
    loreEn: 'Stone terraces of the Imamate’s last stronghold: ~400 steadfast murids, Shamil’s banner and the powder vault.',
    elevationM: 2350,
    worldPos: [0.6, 6.4, 0.4],
    cameraPreset: { yaw: -0.52, pitch: 0.44, zoom: 1.12, targetX: 0.4, targetY: 5.8, targetZ: 0.4 }
  },
  {
    id: 'birch_grove',
    shortRu: 'Берёзовая роща',
    shortEn: 'Birch Grove',
    nameRu: 'Берёзовая роща и Западный карниз',
    nameEn: 'Birch Grove & Western Ledge',
    loreRu: 'Высокогорная берёзовая роща у родника: отсюда открыта горная тропа на прорыв или путь к почётным переговорам.',
    loreEn: 'High-altitude birch grove beside the spring: either the breakout ridge trail or the clearing of honorable parley.',
    elevationM: 2310,
    worldPos: [-7.9, 6.0, 2.2],
    cameraPreset: { yaw: -1.18, pitch: 0.4, zoom: 1.15, targetX: -6.2, targetY: 5.2, targetZ: 1.8 }
  }
];

export const GUNIB_WAVE_META = [
  {
    wave: 1,
    timeOfDay: 'dawn_mist',
    titleRu: 'Волна 1/4: Предрассветный туман (25 августа 1859)',
    titleEn: 'Wave 1/4: Pre-Dawn Mist (25 August 1859)',
    briefRu: 'Охотники Апшеронского полка подтягивают лестницы к Кегерскому обрыву и Гунибским воротам.',
    briefEn: 'Apsheron volunteer stormers haul scaling ladders toward Keger Precipice and Gunib Gates.'
  },
  {
    wave: 2,
    timeOfDay: 'day',
    titleRu: 'Волна 2/4: Кольцо Барятинского (40 000 штыков вокруг горы)',
    titleEn: 'Wave 2/4: Baryatinsky’s Ring (40,000 Bayonets Below)',
    briefRu: 'Горные батареи с Кегера открывают навесной огонь; штурмовые колонны идут на оба фланга плато.',
    briefEn: 'Mountain batteries on Keger Ridge open plunging fire; assault columns push both plateau flanks.'
  },
  {
    wave: 3,
    timeOfDay: 'mist',
    titleRu: 'Волна 3/4: Прорыв сквозь облачное море',
    titleEn: 'Wave 3/4: Breakthrough Through the Cloud Sea',
    briefRu: 'Колонны вплотную подходят к каменной стене. Каждый пуд пороха и каждый камнепад решают судьбу аула.',
    briefEn: 'Columns close on the stone rampart. Every pood of powder and every boulder slide decides the aul’s fate.'
  },
  {
    wave: 4,
    timeOfDay: 'dawn_mist',
    titleRu: 'Волна 4/4: Решающий час у Берёзовой рощи',
    titleEn: 'Wave 4/4: Decisive Hour at the Birch Grove',
    briefRu: 'Периметр сотрясается. Отбейте последний приступ или вынесите историческое решение о судьбе Имамата.',
    briefEn: 'The rim shudders. Repel the final storm or pronounce the historical decision on the Imamate’s fate.'
  }
];

const BRANCH_MODIFIERS = {
  paris_neutrality: {
    bonusMorale: 4,
    bonusPowder: 4,
    parleyBonus: 18,
    labelRu: 'Парижский нейтралитет (1856)',
    labelEn: 'Paris Neutrality (1856)'
  },
  trabzon_arsenal: {
    bonusMorale: 2,
    bonusPowder: 10,
    parleyBonus: 6,
    labelRu: 'Трабзонский арсенал (1856)',
    labelEn: 'Trabzon Arsenal (1856)'
  },
  alazani_offensive: {
    bonusMorale: 8,
    bonusPowder: 4,
    parleyBonus: 0,
    labelRu: 'Алазанский натиск (1856)',
    labelEn: 'Alazani Offensive (1856)'
  },
  shali_consolidation: {
    bonusMorale: 5,
    bonusPowder: 6,
    parleyBonus: 10,
    labelRu: 'Шалинская консолидация (1856)',
    labelEn: 'Shali Consolidation (1856)'
  }
};

export function createInitialGunibState({
  postCrimeanBranch = 'shali_consolidation',
  difficulty = 'standard',
  extraPowder = 0
} = {}) {
  const bMod = BRANCH_MODIFIERS[postCrimeanBranch] || BRANCH_MODIFIERS.shali_consolidation;
  const diffScale = difficulty === 'hard' ? 1.18 : difficulty === 'story' ? 0.84 : 1.0;

  return {
    wave: 1,
    maxWaves: 4,
    actionsTaken: 0,
    difficulty,
    diffScale,
    selectedSectorId: 'gates',
    postCrimeanBranch,
    branchLabelRu: bMod.labelRu,
    branchLabelEn: bMod.labelEn,
    muridDefenders: 400,
    initialDefenders: 400,
    plateauMorale: Math.min(100, 84 + bMod.bonusMorale),
    imperialResolve: Math.min(96, Math.round(78 * diffScale)),
    bouldersRemaining: 4,
    canisterSalvosRemaining: 4,
    powderReserve: Math.max(8, 18 + bMod.bonusPowder + extraPowder),
    expendedPowder: 0,
    totalEnemyLoss: 0,
    totalCasualties: 0,
    pressureDropAccum: 0,
    parleyStatus: 'none', // 'none' | 'honorable_parley' | 'mountain_breakout' | 'repelled_storm'
    sectors: {
      gates: { integrity: 100, threat: 52, fortified: true },
      cliff_trail: { integrity: 92, threat: 60, fortified: false },
      upper_aul: { integrity: 100, threat: 28, fortified: true },
      birch_grove: { integrity: 96, threat: 34, fortified: false }
    },
    columns: [
      {
        id: 'apsheron_col',
        sectorId: 'gates',
        nameRu: 'Апшеронская штурмовая колонна',
        nameEn: 'Apsheron Assault Column',
        bayonets: Math.round(1850 * diffScale),
        maxBayonets: Math.round(1850 * diffScale),
        distance: 76, // 100 = подножие, 0 = прорыв на плато
        cohesion: 84,
        repelled: false
      },
      {
        id: 'dagestan_hunters',
        sectorId: 'cliff_trail',
        nameRu: 'Охотники Кегерского обрыва',
        nameEn: 'Keger Cliff Volunteer Stormers',
        bayonets: Math.round(1150 * diffScale),
        maxBayonets: Math.round(1150 * diffScale),
        distance: 68,
        cohesion: 80,
        repelled: false
      },
      {
        id: 'west_flank_col',
        sectorId: 'birch_grove',
        nameRu: 'Обходной отряд к Берёзовой роще',
        nameEn: 'Birch Grove Flanking Detachment',
        bayonets: Math.round(1250 * diffScale),
        maxBayonets: Math.round(1250 * diffScale),
        distance: 84,
        cohesion: 76,
        repelled: false
      }
    ],
    lastActionSummaryRu: 'Плато Верхний Гуниб (2350 м) окутано рассветным туманом. Выберите сектор обрыва и отдайте приказ.',
    lastActionSummaryEn: 'Upper Gunib Plateau (2,350m) rises above the dawn cloud sea. Select a rim sector and issue your order.'
  };
}

export function computeGunibRimIntegrity(state) {
  const vals = Object.values(state?.sectors || {});
  if (!vals.length) return 100;
  return Math.round(vals.reduce((acc, s) => acc + (s.integrity ?? 0), 0) / vals.length);
}

export function evaluateGunibVictoryStatus(state) {
  if (!state) {
    return {
      isVictory: false,
      readyToConclude: false,
      outcomeKey: 'ongoing',
      grade: 'C',
      progressPct: 10,
      headlineRu: 'Оборона Верхнего Гуниба продолжается',
      headlineEn: 'Defense of Upper Gunib Ongoing',
      epilogueRu: '',
      epilogueEn: ''
    };
  }
  const rimIntegrity = computeGunibRimIntegrity(state);
  const cols = state.columns || [];
  const repelledCount = cols.filter((c) => c.repelled || c.cohesion <= 26 || c.distance >= 95).length;
  const resolveDrop = Math.max(0, 82 - (state.imperialResolve ?? 78));
  const progressPct = Math.min(
    100,
    Math.max(
      10,
      Math.round(
        Math.max(
          (state.pressureDropAccum / 24) * 100,
          (resolveDrop / 36) * 100,
          (repelledCount / Math.max(1, cols.length)) * 100,
          state.parleyStatus !== 'none' ? 100 : ((state.wave - 1) / state.maxWaves) * 85
        )
      )
    )
  );

  const isRepelledVictory =
    state.parleyStatus === 'repelled_storm' ||
    repelledCount >= cols.length ||
    (state.wave >= 3 && state.imperialResolve <= 34 && rimIntegrity >= 55) ||
    (state.wave >= 4 && state.pressureDropAccum >= 30 && rimIntegrity >= 50);

  const isBreakout = state.parleyStatus === 'mountain_breakout';
  const isParley = state.parleyStatus === 'honorable_parley';
  const isVictory = Boolean(isRepelledVictory || isBreakout || (isParley && rimIntegrity >= 60));
  const readyToConclude = Boolean(isVictory || isParley || state.wave >= state.maxWaves || rimIntegrity <= 35);

  let grade = 'C';
  if (isVictory && rimIntegrity >= 75 && (state.totalCasualties || 0) <= 65 && repelledCount >= 2) {
    grade = 'S';
  } else if (isVictory && rimIntegrity >= 60) {
    grade = 'A';
  } else if (isVictory || isParley || state.pressureDropAccum >= 14) {
    grade = 'B';
  }

  let outcomeKey = 'ongoing';
  let headlineRu = 'Битва за плато Верхний Гуниб (2350 м)';
  let headlineEn = 'Battle for Upper Gunib Plateau (2,350m)';
  let epilogueRu = 'Удерживайте 4 рубежа обрыва: отбросьте штурмовые колонны Барятинского или примите решение в Берёзовой роще.';
  let epilogueEn = 'Hold all 4 rim sectors: throw back Baryatinsky’s columns or decide the Imamate’s fate at the Birch Grove.';

  if (isRepelledVictory) {
    outcomeKey = 'repelled_storm';
    headlineRu = '★ ШТУРМ ВЕРХНЕГО ГУНИБА ОТБИТ! ПЛАТО УСТОЯЛО!';
    headlineEn = '★ UPPER GUNIB STORM REPELLED! THE PLATEAU STANDS!';
    epilogueRu =
      'Камнепады и картечь с высоты 2350 м сбросили апшеронские колонны обратно в долину Кара-Койсу. Князь Барятинский вынужден приостановить общий штурм и предложить переговоры на равных.';
    epilogueEn =
      'Boulder slides and canister from 2,350m hurled the Apsheron columns back into the Kara-Koysu valley. Prince Baryatinsky must halt the general assault and seek parley on equal terms.';
  } else if (isBreakout) {
    outcomeKey = 'mountain_breakout';
    headlineRu = '🦅 ПРОРЫВ С ПЛАТО ГУНИБА СКВОЗЬ ТУМАН!';
    headlineEn = '🦅 BREAKOUT FROM GUNIB PLATEAU THROUGH THE MIST!';
    epilogueRu =
      'Прикрываясь последним залпом батареи у ворот, конный отряд Шамиля и Байсунгура прорвал западное кольцо у Берёзовой рощи, сохранив знамя Имамата в высокогорье.';
    epilogueEn =
      'Under cover of the gate battery’s final salvo, Shamil and Baysungur’s riders punched through the western cordon by the Birch Grove, carrying the Imamate’s banner back into the high peaks.';
  } else if (isParley) {
    outcomeKey = 'honorable_parley';
    headlineRu = '📜 ПОЧЁТНЫЙ МИР В БЕРЁЗОВОЙ РОЩЕ (25 АВГУСТА 1859)';
    headlineEn = '📜 HONORABLE PARLEY AT THE BIRCH GROVE (25 AUGUST 1859)';
    epilogueRu =
      'Сохранив жизни оставшихся мюридов и семей аула, Имам Шамиль с достоинством вышел к камню в Берёзовой роще с условием безопасности горцев, свободного вероисповедания и паломничества в Медину.';
    epilogueEn =
      'Preserving the surviving murids and aul families, Imam Shamil stepped forth with dignity to the Birch Grove stone, securing highland safety, freedom of worship, and eventual pilgrimage to Medina.';
  }

  return {
    isVictory,
    readyToConclude,
    outcomeKey,
    grade,
    rimIntegrity,
    repelledCount,
    progressPct,
    headlineRu,
    headlineEn,
    epilogueRu,
    epilogueEn
  };
}

/**
 * Исполняет один тактический приказ на плато Верхний Гуниб и продвигает штурмовую волну Барятинского.
 * Возвращает { nextState, feedEvent, resultDelta } — полностью детерминировано.
 */
export function executeGunibPlateauAction(state, actionType, targetSectorId = null, { gazyrCharges = 18 } = {}) {
  const sectorId = targetSectorId || state.selectedSectorId || 'gates';
  const sectorMeta = GUNIB_SECTORS.find((s) => s.id === sectorId) || GUNIB_SECTORS[0];
  const nextSectors = {};
  Object.keys(state.sectors).forEach((k) => {
    nextSectors[k] = { ...state.sectors[k] };
  });
  let nextColumns = state.columns.map((c) => ({ ...c }));

  // Выбираем колонну на целевом секторе, либо ближайшую активную колонну
  let primaryColIdx = nextColumns.findIndex((c) => c.sectorId === sectorId && !c.repelled);
  if (primaryColIdx === -1) {
    let minDist = Infinity;
    nextColumns.forEach((c, idx) => {
      if (!c.repelled && c.distance < minDist) {
        minDist = c.distance;
        primaryColIdx = idx;
      }
    });
  }
  if (primaryColIdx === -1) primaryColIdx = 0;

  let powderUsed = 0;
  let gazyrUsed = 0;
  let bouldersUsed = 0;
  let canisterUsed = 0;
  let enemyLoss = 0;
  let casualties = 8;
  let pressureDrop = 4;
  let resolveDrop = 6;
  let moraleDelta = 2;
  let soundCue = 'volley';
  let replayKind = 'rifle_volley';
  let parleyStatus = state.parleyStatus;
  let titleRu = '';
  let titleEn = '';
  let subtitleRu = '';
  let subtitleEn = '';

  const col = nextColumns[primaryColIdx];

  if (actionType === 'plateau_canister') {
    if (state.powderReserve < 4 || state.canisterSalvosRemaining <= 0) {
      return {
        blocked: true,
        reasonRu: 'Закончилась картечь или порох (<4 пуд.) — примените камнепад или кинжальный контрудар!',
        reasonEn: 'Out of canister or powder (<4 poods) — unleash a boulder avalanche or kindjal countercharge!'
      };
    }
    powderUsed = 4;
    canisterUsed = 1;
    enemyLoss = 250;
    casualties = 6;
    pressureDrop = 7;
    resolveDrop = 10;
    moraleDelta = 4;
    soundCue = 'cannon';
    replayKind = 'gunib_canister';
    col.bayonets = Math.max(220, col.bayonets - enemyLoss);
    col.cohesion = Math.max(12, col.cohesion - 24);
    col.distance = Math.min(100, col.distance + 22);
    if (col.cohesion <= 26 || col.distance >= 95) col.repelled = true;
    nextSectors[sectorId].threat = Math.max(12, nextSectors[sectorId].threat - 24);
    titleRu = `💥 Картечь с уступа — ${sectorMeta.shortRu}`;
    titleEn = `💥 Ledge Canister Salvo — ${sectorMeta.shortEn}`;
    subtitleRu = `-${enemyLoss} шт. РИ • Колонна отброшена (+22 саж.) • -4п пороха`;
    subtitleEn = `-${enemyLoss} bayonets • Column thrown back (+22 sazh.) • -4p powder`;
  } else if (actionType === 'rock_avalanche') {
    if (state.bouldersRemaining <= 0) {
      return {
        blocked: true,
        reasonRu: 'Подготовленные каменные завалы на карнизе уже сброшены!',
        reasonEn: 'All prepared limestone rock piles on the ledge have been unleashed!'
      };
    }
    bouldersUsed = 1;
    const isSteep = sectorId === 'gates' || sectorId === 'cliff_trail';
    enemyLoss = isSteep ? 265 : 180;
    casualties = 4;
    pressureDrop = isSteep ? 6 : 5;
    resolveDrop = isSteep ? 9 : 7;
    moraleDelta = 5;
    soundCue = 'camouflet';
    replayKind = 'gunib_avalanche';
    col.bayonets = Math.max(200, col.bayonets - enemyLoss);
    col.cohesion = Math.max(10, col.cohesion - (isSteep ? 24 : 16));
    col.distance = Math.min(100, col.distance + (isSteep ? 22 : 15));
    if (col.cohesion <= 26 || col.distance >= 95) col.repelled = true;
    nextSectors[sectorId].threat = Math.max(10, nextSectors[sectorId].threat - 28);
    titleRu = `🪨 Камнепад в теснину — ${sectorMeta.shortRu}`;
    titleEn = `🪨 Limestone Avalanche — ${sectorMeta.shortEn}`;
    subtitleRu = `0 пуд. пороха • -${enemyLoss} шт. РИ • Лестницы сметены со скалы!`;
    subtitleEn = `0 powder • -${enemyLoss} bayonets • Scaling ladders swept off the cliff!`;
  } else if (actionType === 'fog_sniper_screen') {
    if (gazyrCharges < 2) {
      return {
        blocked: true,
        reasonRu: 'Не хватает газырей (<2) — пополните патронташ или ударьте в шашки!',
        reasonEn: 'Not enough gazyrs (<2) — reload bandolier or launch a kindjal charge!'
      };
    }
    gazyrUsed = 2;
    powderUsed = 2;
    enemyLoss = 195;
    casualties = 5;
    pressureDrop = 6;
    resolveDrop = 10;
    moraleDelta = 5;
    soundCue = 'volley';
    replayKind = 'rifle_volley';
    // Бьёт по выбранной колонне и дополнительно прижимает охотников на Кегерском обрыве
    col.bayonets = Math.max(220, col.bayonets - enemyLoss);
    col.cohesion = Math.max(14, col.cohesion - 22);
    col.distance = Math.min(100, col.distance + 16);
    if (col.cohesion <= 26 || col.distance >= 95) col.repelled = true;
    nextSectors[sectorId].threat = Math.max(14, nextSectors[sectorId].threat - 18);
    nextSectors[sectorId].integrity = Math.min(100, nextSectors[sectorId].integrity + 4);
    titleRu = `🎯 Штуцерная завеса в тумане — ${sectorMeta.shortRu}`;
    titleEn = `🎯 Mist Rifle Screen — ${sectorMeta.shortEn}`;
    subtitleRu = `-${enemyLoss} шт. РИ • Дух плато +5% • -2 газыря`;
    subtitleEn = `-${enemyLoss} bayonets • Plateau morale +5% • -2 gazyrs`;
  } else if (actionType === 'kindjal_countercharge') {
    enemyLoss = 240;
    casualties = 16;
    pressureDrop = 8;
    resolveDrop = 12;
    moraleDelta = 6;
    soundCue = 'saber';
    replayKind = 'kindjal_charge';
    col.bayonets = Math.max(200, col.bayonets - enemyLoss);
    col.cohesion = Math.max(10, col.cohesion - 28);
    col.distance = Math.min(100, col.distance + 22);
    if (col.cohesion <= 26 || col.distance >= 95) col.repelled = true;
    nextSectors[sectorId].threat = Math.max(10, nextSectors[sectorId].threat - 26);
    titleRu = `⚔️ Кинжальный контрудар — ${sectorMeta.shortRu}`;
    titleEn = `⚔️ Kindjal Countercharge — ${sectorMeta.shortEn}`;
    subtitleRu = `-${enemyLoss} шт. РИ • Сброс с гребня (+22 саж.) • Потери ${casualties}`;
    subtitleEn = `-${enemyLoss} bayonets • Crest shock (+22 sazh.) • ${casualties} losses`;
  } else if (actionType === 'parley_or_breakout') {
    const rim = computeGunibRimIntegrity({ sectors: nextSectors });
    const bMod = BRANCH_MODIFIERS[state.postCrimeanBranch] || BRANCH_MODIFIERS.shali_consolidation;
    const isBreakoutBranch =
      state.postCrimeanBranch === 'alazani_offensive' || state.postCrimeanBranch === 'trabzon_arsenal';
    const wantBreakout = sectorId === 'birch_grove' ? isBreakoutBranch && state.plateauMorale >= 76 : rim >= 78 && state.plateauMorale >= 82;

    if (wantBreakout) {
      parleyStatus = 'mountain_breakout';
      enemyLoss = 210;
      casualties = 12;
      pressureDrop = 10;
      resolveDrop = 14;
      moraleDelta = 8;
      soundCue = 'horn';
      replayKind = 'gunib_breakout';
      titleRu = '🦅 Прорыв с плато у Берёзовой рощи!';
      titleEn = '🦅 Mountain Breakout from Birch Grove!';
      subtitleRu = `Ветвь «${bMod.labelRu}» открыла западный гребень: -${enemyLoss} шт. РИ, знамя спасено!`;
      subtitleEn = `“${bMod.labelEn}” opened the western ridge: -${enemyLoss} bayonets, banner saved!`;
    } else {
      parleyStatus = 'honorable_parley';
      enemyLoss = 90;
      casualties = 0;
      pressureDrop = 8 + Math.round(bMod.parleyBonus / 4);
      resolveDrop = 12;
      moraleDelta = 6;
      soundCue = 'seal';
      replayKind = 'gunib_parley';
      titleRu = '📜 Почётные переговоры в Берёзовой роще';
      titleEn = '📜 Honorable Parley at Birch Grove';
      subtitleRu = `Ветвь «${bMod.labelRu}» • Семьи и гарнизон спасены без лишнего кровопролития`;
      subtitleEn = `“${bMod.labelEn}” • Families & garrison preserved with honor`;
    }
  } else {
    return {
      blocked: true,
      reasonRu: 'Неизвестный приказ на плато Гуниб.',
      reasonEn: 'Unknown Upper Gunib plateau order.'
    };
  }

  // Ответное продвижение уцелевших штурмовых колонн РИ (если бой не завершён)
  if (parleyStatus === 'none') {
    const gunibDiffScale = state.diffScale || (state.difficulty === 'hard' ? 1.18 : state.difficulty === 'story' ? 0.84 : 1.0);
    nextColumns = nextColumns.map((c, idx) => {
      if (c.repelled) return c;
      if (idx === primaryColIdx) return c;
      const stepAdv = Math.round((10 + state.wave * 2) * gunibDiffScale);
      const nextDist = Math.max(8, c.distance - stepAdv);
      const sec = nextSectors[c.sectorId];
      if (sec) {
        const dmg = Math.round((nextDist <= 28 ? 12 : 6) * gunibDiffScale);
        sec.integrity = Math.max(20, sec.integrity - dmg);
        sec.threat = Math.min(95, sec.threat + Math.round(11 * gunibDiffScale));
      }
      return { ...c, distance: nextDist };
    });
  }

  const allRepelled = nextColumns.every((c) => c.repelled || c.cohesion <= 26 || c.distance >= 95);
  if (allRepelled && parleyStatus === 'none') {
    parleyStatus = 'repelled_storm';
  }

  const nextActions = state.actionsTaken + 1;
  const nextWave = Math.min(state.maxWaves, 1 + Math.floor(nextActions / 2));

  const nextState = {
    ...state,
    wave: nextWave,
    actionsTaken: nextActions,
    selectedSectorId: sectorId,
    muridDefenders: Math.max(60, state.muridDefenders - casualties),
    plateauMorale: Math.min(100, Math.max(25, state.plateauMorale + moraleDelta - (nextWave > state.wave ? 3 : 0))),
    imperialResolve: Math.max(15, state.imperialResolve - resolveDrop),
    bouldersRemaining: Math.max(0, state.bouldersRemaining - bouldersUsed),
    canisterSalvosRemaining: Math.max(0, state.canisterSalvosRemaining - canisterUsed),
    powderReserve: Math.max(0, state.powderReserve - powderUsed),
    expendedPowder: state.expendedPowder + powderUsed,
    totalEnemyLoss: state.totalEnemyLoss + enemyLoss,
    totalCasualties: state.totalCasualties + casualties,
    pressureDropAccum: state.pressureDropAccum + pressureDrop,
    parleyStatus,
    sectors: nextSectors,
    columns: nextColumns,
    lastActionSummaryRu: `${titleRu}: ${subtitleRu}`,
    lastActionSummaryEn: `${titleEn}: ${subtitleEn}`
  };

  const feedEvent = {
    seq: Date.now() + nextActions,
    arena: 'gunib',
    replayKind,
    sectorId,
    worldPos: sectorMeta.worldPos,
    titleRu,
    titleEn,
    subtitleRu,
    subtitleEn,
    soundCue,
    pressureDrop,
    enemyLoss
  };

  return {
    blocked: false,
    nextState,
    feedEvent,
    resultDelta: {
      powderUsed,
      gazyrUsed,
      enemyLoss,
      casualties,
      pressureDrop,
      capturedPowder: enemyLoss >= 240 ? 4 : 2,
      capturedSilver: Math.round(enemyLoss * 1.4),
      soundCue
    }
  };
}
