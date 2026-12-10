// ============================================================================
// ЧИСТЫЙ ДВИЖОК ХОДА И МАТЕМАТИКА ДИВАН-ХАНЫ (Спринт 2 — Фаза 1 / Gate 1)
// Нулевая зависимость от React/DOM: 100% детерминируемые формулы для игры и unit-тестов.
// Синхронизировано с C++ UImamatGameInstance / FOrderProbabilityBreakdown.
// ============================================================================
import { resolveImperialAiDirective } from './aiGenerals.js';

export function createFreshTurnActionQuota() {
  return {
    sealsRemaining: 3,
    maxSeals: 3,
    envoysSent: 0,
    maxEnvoysPerTurn: 2,
    nizamsEnacted: 0,
    maxNizamsPerTurn: 1,
    courtCasesResolved: 0,
    maxCourtCasesPerTurn: 1,
    stateOrdersUsed: 0,
    maxStateOrdersPerTurn: 1,
    tacticalMovesUsed: 0,
    maxTacticalMovesPerTurn: 4,
    crisesResolved: 0,
    maxCrisesPerTurn: 1
  };
}

// Суммарные модификаторы от принятых Низамов Шамиля
export function computeNizamModifiers(nizams = []) {
  return (nizams || [])
    .filter((n) => n && n.enacted)
    .reduce(
      (acc, n) => ({
        stressReduction: Math.min(24, acc.stressReduction + (n.modifiers?.stressReduction || 0)),
        globalImanBonus: acc.globalImanBonus + (n.modifiers?.globalImanBonus || 0),
        greedPenaltyReduction: Math.min(
          70,
          acc.greedPenaltyReduction + (n.modifiers?.greedPenaltyReduction || 0)
        ),
        pridePenaltyReduction: Math.min(
          70,
          acc.pridePenaltyReduction + (n.modifiers?.pridePenaltyReduction || 0)
        ),
        powderPerTurnBonus: acc.powderPerTurnBonus + (n.modifiers?.powderPerTurnBonus || 0),
        provisionsPerTurnBonus:
          acc.provisionsPerTurnBonus + (n.modifiers?.provisionsPerTurnBonus || 0),
        silverPerTurnBonus: acc.silverPerTurnBonus + (n.modifiers?.silverPerTurnBonus || 0)
      }),
      {
        stressReduction: 0,
        globalImanBonus: 0,
        greedPenaltyReduction: 0,
        pridePenaltyReduction: 0,
        powderPerTurnBonus: 0,
        provisionsPerTurnBonus: 0,
        silverPerTurnBonus: 0
      }
    );
}

// Объективная физическая модель османской логистики и Черноморской блокады (1845–1859):
// - Золото/серебро компактно (1 пуд золота ~13 000 руб.): сквозь блокаду проходит 58–70% (до 85% в Крымскую войну).
// - Порох, капсюли, свинец и штуцеры (фелюги Трабзона + 500 км вьючных троп): 26–35% в блокаде, до ~63% в Крымскую войну.
// - Зерно вьюками через горы армию не прокормит — провиант на ~95% зависит от удержания житницы Шали и горных террас.
// Три исторические стратегические директивы Имамата в «Крымское окно» (Восточная война 1853–1856 гг.)
// Каждая имеет честный выигрыш и ощутимую цену (без «кнопки победы»).
export const CRIMEAN_WINDOW_DIRECTIVES = [
  {
    id: 'black_sea_corridor',
    icon: '⛵',
    titleRu: 'Прорыв блокады к Черноморью',
    titleEn: 'Black Sea Corridor (Trabzon–Circassia)',
    shortRu: 'Прорыв блокады',
    shortEn: 'Blockade Corridor',
    descRu:
      'Направить фелюги Трабзона и отряды Мухаммад-Амина на прорыв морской блокады: максимум пороха, штуцеров и золота, но усиливает трение с наибами-изоляционистами.',
    descEn:
      'Commit Trabzon feluccas & Muhammad-Amin’s Circassian wing to breach the blockade: maximum powder, rifles & gold, at the cost of higher isolationist Naib friction.',
    prosRu: '+14% доставка боеприпасов, +10% золота',
    prosEn: '+14% munitions delivery, +10% gold',
    consRu: '+3 стресса трений с наибами',
    consEn: '+3 Naib political friction stress',
    aftermathPreviewRu: '1856–1859: +5 пуд. пороха/ход и −4% натиска Барятинского, но +4 трений наибов и жёстче морская блокада (−6%)',
    aftermathPreviewEn: '1856–1859: +5 powder/turn & −4% Baryatinsky strike, but +4 Naib friction & tighter post-Paris blockade (−6%)',
    munitionsPctDelta: 14,
    goldPctDelta: 10,
    secondFrontDelta: 0,
    powderDelta: 0,
    provisionsHeldBonus: 0,
    provisionsSiegedBonus: 0,
    silverBonus: 0,
    stressDelta: 0,
    frictionDelta: 3
  },
  {
    id: 'kakheti_tiflis_thrust',
    icon: '⚔️',
    titleRu: 'Удар на Кахетию и Тифлис (Алазань)',
    titleEn: 'Kakheti–Tiflis Offensive (Alazani)',
    shortRu: 'Удар на Тифлис',
    shortEn: 'Tiflis Thrust',
    descRu:
      'Рейд за Главный хребет навстречу Анатолийскому фронту: сковывает царские полки (−12% натиска РИ) и приносит трофеи (+90₽), но сжигает порох и провиант.',
    descEn:
      'Strike across the Main Ridge to pin Imperial regiments (−12% pressure) & seize booty (+90r/turn), while draining powder, provisions & raising campaign strain.',
    prosRu: '−12% натиска РИ (до −42%), +90₽ трофеев/ход',
    prosEn: '−12% Imperial pressure (up to −42%), +90r booty/turn',
    consRu: '−18 пуд. пороха, −45 мер провианта, +3 стресса',
    consEn: '−18 poods powder, −45 provisions, +3 stress',
    aftermathPreviewRu: '1856–1859: Тифлис держит заслоны (−9% натиска Барятинского, +40₽ до 1857 г.), но −36 провианта и +5 стресса усталости',
    aftermathPreviewEn: '1856–1859: Tiflis holds screening garrisons (−9% Baryatinsky strike, +40r through 1857), but −36 grain & +5 fatigue stress',
    munitionsPctDelta: 0,
    goldPctDelta: 0,
    secondFrontDelta: 12,
    powderDelta: -18,
    provisionsHeldBonus: -45,
    provisionsSiegedBonus: -45,
    silverBonus: 90,
    stressDelta: 3,
    frictionDelta: 0
  },
  {
    id: 'shali_fortress_rear',
    icon: '🌾',
    titleRu: 'Укрепление тыла и житницы Шали',
    titleEn: 'Fortify Rear & Shali Granary',
    shortRu: 'Тыл и Шали',
    shortEn: 'Shali Rear',
    descRu:
      'Использовать передышку для создания подземных зернохранилищ в Шали и снятия усталости перед 1856 г.: хлеб и согласие наибов вместо рискованного похода.',
    descEn:
      'Use the Crimean respite to build subterranean granaries in Shali & ease war fatigue before 1856: strong grain & Naib unity, forfeiting part of Ottoman front relief.',
    prosRu: '+85 мер провианта (Шали) / +35, −5 стресса, −2 трений',
    prosEn: '+85 grain (Shali held) / +35, −5 stress, −2 Naib friction',
    consRu: '−8% отвлечения 2-го фронта, −10% морских боеприпасов',
    consEn: '−8% 2nd-front relief, −10% maritime munitions',
    aftermathPreviewRu: '1856–1859: подземные ямы Шали (+60/+30 хлеба, −20% урона просек, −6 стресса), но Барятинский бьёт нераздельной армией (+4% натиск, −2 пороха)',
    aftermathPreviewEn: '1856–1859: Shali subterranean caches (+60/+30 grain, −20% clearing drain, −6 stress), but undivided Baryatinsky strike (+4% pressure, −2 powder)',
    munitionsPctDelta: -10,
    goldPctDelta: 0,
    secondFrontDelta: -8,
    powderDelta: 0,
    provisionsHeldBonus: 85,
    provisionsSiegedBonus: 35,
    silverBonus: 0,
    stressDelta: -5,
    frictionDelta: -2
  }
];

// Долгосрочное историческое наследие «Крымского окна» после Парижского мира (Ходы 9–20, 1856–1859 гг., эпоха кн. Барятинского)
export const POST_CRIMEAN_LEGACIES = {
  black_sea_corridor: {
    id: 'black_sea_corridor',
    icon: '⛵',
    titleRu: 'Наследие трабзонских арсеналов и спор старейшин',
    titleEn: 'Legacy of Trabzon Rifle Arsenals & Elder Backlash',
    shortRu: 'Арсеналы Трабзона',
    shortEn: 'Trabzon Arsenals',
    descRu:
      'Накопленные в 1854–1855 гг. штуцеры, капсюли и свинцовые формы смягчают огневой перевес новых 6-линейных винтовок Барятинского. Но после Парижского мира царские крейсеры наглухо закрыли бухты, а наибы-традиционалисты ропщут на надежды, возлагавшиеся на Порту.',
    descEn:
      'English rifled muskets, percussion caps & lead moulds stockpiled in 1854–1855 blunt Baryatinsky’s new 6-line rifle edge. Yet after the Treaty of Paris Imperial cruisers seal the coves tightly, and traditionalist Naibs resent prior reliance on Istanbul.',
    prosRu: '+5 пуд. пороха/ход (запас капсюлей), −4% натиска Барятинского',
    prosEn: '+5 poods powder/turn (cap reserves), −4% Baryatinsky strike',
    consRu: '+4 стресса трений наибов, −6% морской доставки в блокаде',
    consEn: '+4 Naib political friction stress, −6% blockade munitions delivery',
    powderDelta: 5,
    provisionsHeldDelta: 0,
    provisionsSiegedDelta: 0,
    silverDeltaEarly: 0,
    stressDelta: 0,
    frictionDelta: 4,
    strikePressurePctDelta: -4,
    clearingPenaltyMult: 1.0,
    munitionsPctDelta: -6,
    triumphEpilogueRu:
      'Завезённые в Крымское окно штуцеры и капсюли лишили армию кн. Барятинского огневого монополизма в ущельях Чечни и Аварии.',
    triumphEpilogueEn:
      'Rifled muskets and percussion caps secured during the Crimean Window denied Prince Baryatinsky firepower supremacy across the gorges of Chechnya and Avaria.',
    lastStandEpilogueRu:
      'Даже на скале Гуниба последние сотни отстреливались штуцерами из трабзонских обозов 1855 года, но раскол среди старейшин ускорил сжатие блокады.',
    lastStandEpilogueEn:
      'Even on Gunib plateau the last squadrons held off assaults with Trabzon rifles from 1855, yet elder divisions hastened the tightening blockade.'
  },
  kakheti_tiflis_thrust: {
    id: 'kakheti_tiflis_thrust',
    icon: '⚔️',
    titleRu: 'Алазанский шок Тифлиса и перенапряжение тыла',
    titleEn: 'Alazani Shock in Tiflis & Strained Highland Rear',
    shortRu: 'Алазанский заслон',
    shortEn: 'Alazani Deterrent',
    descRu:
      'Дерзкий удар 1855 года за Главный хребет вынудил кн. Барятинского держать крупные заслоны у Тифлиса и Военно-Грузинской дороги, ослабив напор на Чечню. Однако поход истощил конский состав, поля и силы самого Имамата.',
    descEn:
      'The daring 1855 thrust across the Main Ridge forced Prince Baryatinsky to keep heavy screening corps guarding Tiflis and the Georgian Military Road, blunting his push into Chechnya — at the cost of exhausted mounts, fields, and rising campaign strain.',
    prosRu: '−9% натиска и эскалации Барятинского, +40₽ трофеев (ходы 9–12)',
    prosEn: '−9% Baryatinsky strike & escalation, +40r trophy yield (turns 9–12)',
    consRu: '−36 мер провианта/ход, +5 стресса усталости кампании',
    consEn: '−36 provisions/turn, +5 campaign fatigue stress',
    powderDelta: 0,
    provisionsHeldDelta: -36,
    provisionsSiegedDelta: -36,
    silverDeltaEarly: 40,
    stressDelta: 5,
    frictionDelta: 0,
    strikePressurePctDelta: -9,
    clearingPenaltyMult: 1.0,
    munitionsPctDelta: 0,
    triumphEpilogueRu:
      'Угроза Тифлису после Алазанского похода 1855 года расковала южный фланг и вынудила Петербург искать почётный договор.',
    triumphEpilogueEn:
      'The lingering threat to Tiflis after the 1855 Alazani campaign pinned Imperial reserves and forced St. Petersburg toward an honorable settlement.',
    lastStandEpilogueRu:
      'Алазанский прорыв 1855 года на годы задержал наступление Барятинского, но истощённый тыл и нехватка хлеба привели остатки войска на Верхний Гуниб.',
    lastStandEpilogueEn:
      'The 1855 Alazani offensive delayed Baryatinsky’s advance for years, yet exhausted grain stores and fatigue finally compressed the survivors onto Upper Gunib.'
  },
  shali_fortress_rear: {
    id: 'shali_fortress_rear',
    icon: '🌾',
    titleRu: 'Подземные житницы Шали и сплочённый Диван',
    titleEn: 'Subterranean Shali Granaries & United Divan',
    shortRu: 'Житницы Шали',
    shortEn: 'Shali Granaries',
    descRu:
      'Подземные зерновые ямы в Большой Чечне и передышка 1855 года спасают горы от голода и удерживают единство наибов под просеками Евдокимова. Но нетронутый южный фронт позволил Барятинскому обрушить всю армию прямо на Чечню и Ведено.',
    descEn:
      'Subterranean grain pits in Greater Chechnya and the 1855 respite shield the highlands from famine and preserve Naib unity beneath Evdokimov’s clearings. Yet an unthreatened southern front lets Baryatinsky hurl his full undivided army directly at Chechnya and Vedeno.',
    prosRu: '+60/+30 хлеба/ход, −20% урона просек, −6 стресса Имама',
    prosEn: '+60/+30 grain/turn, −20% clearing drain, −6 leader stress',
    consRu: '+4% к удару Барятинского (нераздельная армия), −2 пуд. пороха/ход',
    consEn: '+4% Baryatinsky strike (undivided army), −2 poods powder/turn',
    powderDelta: -2,
    provisionsHeldDelta: 60,
    provisionsSiegedDelta: 30,
    silverDeltaEarly: 0,
    stressDelta: -6,
    frictionDelta: 0,
    strikePressurePctDelta: 4,
    clearingPenaltyMult: 0.8,
    munitionsPctDelta: 0,
    triumphEpilogueRu:
      'Созданные в 1855 году подземные житницы Шали и согласие наибов сорвали расчёт Барятинского на голодную блокаду гор.',
    triumphEpilogueEn:
      'Subterranean granaries dug in 1855 and steadfast Naib unity defeated Baryatinsky’s strategy of starving the highlands into submission.',
    lastStandEpilogueRu:
      'Запасы Шали позволили аулам выдержать годы просек без голодного бунта, но вся мощь нераздельной 200-тысячной армии всё же дошла до скалы Гуниб.',
    lastStandEpilogueEn:
      'Shali’s hidden stores spared the auls from famine mutiny through years of clearings, yet the undivided weight of the 200,000-man army still reached Gunib.'
  },
  historical_missed: {
    id: 'historical_missed',
    icon: '📜',
    titleRu: 'Исторический путь: упущенное Крымское окно (1856)',
    titleEn: 'Historical Path: Unseized Crimean Window (1856)',
    shortRu: 'После Парижа',
    shortEn: 'Post-Paris 1856',
    descRu:
      'Как и в подлинной истории, Парижский трактат 30 марта 1856 г. обошёл Кавказ молчанием. Имамат вступает в противостояние с армией кн. Барятинского без морского моста и без заблаговременных запасов — полагаясь лишь на волю и Низам.',
    descEn:
      'As in real history, the March 30, 1856 Treaty of Paris passed over the Caucasus in silence. The Imamate faces Prince Baryatinsky’s fresh corps with neither maritime stockpiles nor fortified subterranean reserves — relying on willpower and the Nizam.',
    prosRu: 'Нет скрытых штрафов по пороху, хлебу или перекосу фронта',
    prosEn: 'No extra powder drain, grain penalty, or front distortion',
    consRu: '+2 стресса разочарования в Порте (ходы 9–11), нет бонусов 1855 г.',
    consEn: '+2 post-Paris disillusionment stress (turns 9–11), no 1855 strategic dividend',
    powderDelta: 0,
    provisionsHeldDelta: 0,
    provisionsSiegedDelta: 0,
    silverDeltaEarly: 0,
    stressDelta: 2,
    frictionDelta: 0,
    strikePressurePctDelta: 0,
    clearingPenaltyMult: 1.0,
    munitionsPctDelta: 0,
    triumphEpilogueRu:
      'Вопреки молчанию Парижского конгресса 1856 года, Имамат выстоял собственными силами благодаря Кодексу Низамов и пороховым мельницам.',
    triumphEpilogueEn:
      'Despite the silence of the 1856 Congress of Paris, the Imamate prevailed through its own Nizam Code and highland powder mills.',
    lastStandEpilogueRu:
      'Неиспользованный шанс Восточной войны повторил исторический ход событий: после 1856 года перевес 200-тысячной армии стал необратимым.',
    lastStandEpilogueEn:
      'The unseized Eastern War window mirrored history: after 1856 the weight of the 200,000-strong army became overwhelming.'
  }
};

export function computePostCrimeanAftermath({
  turn = 1,
  activeScenarioId = 'camp_1845',
  activeEpisodeId = 'ep_1845_dargo',
  crimeanDirective = null,
  shaliHeld = true,
  postCrimeanOverrides = null,
  forcePostCrimeanEra = false
} = {}) {
  const tNum = Number(turn) || 1;
  const isPostCrimeanEra =
    Boolean(forcePostCrimeanEra) ||
    (activeScenarioId === 'camp_1845' && tNum >= 9) ||
    activeScenarioId === 'camp_1857' ||
    activeScenarioId === 'camp_1859' ||
    activeEpisodeId === 'ep_1857_gunib';

  if (!isPostCrimeanEra) {
    return {
      isPostCrimeanEra: false,
      legacyId: null,
      legacy: null,
      powderDelta: 0,
      provisionsDelta: 0,
      silverDelta: 0,
      stressDelta: 0,
      frictionDelta: 0,
      strikePressurePctDelta: 0,
      clearingPenaltyMult: 1.0,
      munitionsPctDelta: 0
    };
  }

  const baseLegacy =
    (crimeanDirective && POST_CRIMEAN_LEGACIES[crimeanDirective]) ||
    POST_CRIMEAN_LEGACIES.historical_missed;
  const customOv =
    postCrimeanOverrides && typeof postCrimeanOverrides === 'object'
      ? postCrimeanOverrides[baseLegacy.id] || null
      : null;
  const legacy = customOv
    ? {
        ...baseLegacy,
        powderDelta: customOv.powderDelta ?? baseLegacy.powderDelta,
        provisionsHeldDelta: customOv.provisionsHeldDelta ?? baseLegacy.provisionsHeldDelta,
        provisionsSiegedDelta:
          customOv.provisionsHeldDelta !== undefined
            ? Math.round(customOv.provisionsHeldDelta * 0.5)
            : baseLegacy.provisionsSiegedDelta,
        strikePressurePctDelta:
          customOv.strikePressurePctDelta ?? baseLegacy.strikePressurePctDelta,
        clearingPenaltyMult: customOv.clearingPenaltyMult ?? baseLegacy.clearingPenaltyMult,
        stressDelta: customOv.stressDelta ?? baseLegacy.stressDelta,
        frictionDelta: customOv.frictionDelta ?? baseLegacy.frictionDelta
      }
    : baseLegacy;
  const stressDelta =
    legacy.id === 'historical_missed' && !customOv
      ? tNum <= 11
        ? legacy.stressDelta
        : 0
      : legacy.stressDelta;
  const silverDelta = tNum <= 12 ? legacy.silverDeltaEarly || 0 : 0;
  const provisionsDelta = shaliHeld
    ? legacy.provisionsHeldDelta || 0
    : legacy.provisionsSiegedDelta || 0;

  return {
    isPostCrimeanEra: true,
    legacyId: legacy.id,
    legacy,
    powderDelta: legacy.powderDelta || 0,
    provisionsDelta,
    silverDelta,
    stressDelta,
    frictionDelta: legacy.frictionDelta || 0,
    strikePressurePctDelta: legacy.strikePressurePctDelta || 0,
    clearingPenaltyMult: legacy.clearingPenaltyMult ?? 1.0,
    munitionsPctDelta: legacy.munitionsPctDelta || 0
  };
}

export function computeOttomanLogisticsBreakdown({
  ottomanSupport = 0,
  activeScenarioId = 'camp_1845',
  activeEpisodeId = 'ep_1845_dargo',
  turn = 0,
  crimeanDirective = null,
  isWinterClimate = false,
  naibates = [],
  postCrimeanOverrides = null,
  forcePostCrimeanEra = false
} = {}) {
  const support = Math.max(0, Math.min(100, Number(ottomanSupport) || 0));
  const isCrimeanWindow =
    activeEpisodeId === 'ep_1853_crimean_michik' ||
    activeScenarioId === 'camp_1853' ||
    (activeScenarioId === 'camp_1845' && Number(turn) >= 7 && Number(turn) <= 8);
  const activeDirective =
    isCrimeanWindow && crimeanDirective
      ? CRIMEAN_WINDOW_DIRECTIVES.find((d) => d.id === crimeanDirective) || null
      : null;
  const shaliNaibate = (naibates || []).find((n) => n && n.id === 'shali');
  const shaliHeld = Boolean(shaliNaibate && !shaliNaibate.underSiege);
  const postCrimeanAftermath = computePostCrimeanAftermath({
    turn,
    activeScenarioId,
    activeEpisodeId,
    crimeanDirective,
    shaliHeld,
    postCrimeanOverrides,
    forcePostCrimeanEra
  });

  const goldDeliveryPct = Math.max(
    40,
    Math.min(
      95,
      58 +
        (support >= 60 ? 12 : 0) +
        (isCrimeanWindow ? 15 : 0) +
        (activeDirective?.goldPctDelta || 0) -
        (isWinterClimate ? 12 : 0)
    )
  );
  const munitionsDeliveryPct = Math.max(
    16,
    Math.min(
      82,
      26 +
        (support >= 65 ? 9 : Math.round(support * 0.1)) +
        (isCrimeanWindow ? 28 : 0) +
        (activeDirective?.munitionsPctDelta || 0) +
        (postCrimeanAftermath.munitionsPctDelta || 0) -
        (isWinterClimate ? 10 : 0)
    )
  );

  const supportTier = support >= 25 ? Math.min(1, (support - 25) / 75) : 0;
  const winterMult = isWinterClimate ? 0.65 : 1.0;

  const shippedSilver = Math.round(supportTier * (isCrimeanWindow ? 220 : 175));
  const shippedPowder = Math.round(supportTier * (isCrimeanWindow ? 62 : 44));
  const shippedGrain = support >= 55 ? Math.round(supportTier * (isCrimeanWindow ? 55 : 28)) : 0;

  const deliveredSilver = Math.round(shippedSilver * (goldDeliveryPct / 100) * winterMult);
  const deliveredPowder = Math.round(shippedPowder * (munitionsDeliveryPct / 100) * winterMult);
  const deliveredGrain = Math.round(shippedGrain * (munitionsDeliveryPct / 100) * winterMult);

  const baseRelief =
    support >= 50
      ? Math.min(
          isCrimeanWindow ? 30 : 14,
          Math.round((support - 45) * 0.32 + (isCrimeanWindow ? 14 : 0))
        )
      : isCrimeanWindow && activeDirective?.secondFrontDelta > 0
      ? 6
      : 0;
  const secondFrontReliefPct = Math.max(
    0,
    Math.min(42, baseRelief + (activeDirective?.secondFrontDelta || 0))
  );

  const baseFriction = support >= 85 ? 4 : support >= 68 ? 2 : 0;
  const politicalFrictionStress = Math.max(
    0,
    baseFriction +
      (activeDirective?.frictionDelta || 0) +
      (postCrimeanAftermath.frictionDelta || 0)
  );
  const directivePowderDelta = activeDirective?.powderDelta || 0;
  const directiveProvisionsDelta = activeDirective
    ? shaliHeld
      ? activeDirective.provisionsHeldBonus
      : activeDirective.provisionsSiegedBonus
    : 0;
  const directiveSilverBonus = activeDirective?.silverBonus || 0;
  const directiveStressDelta = activeDirective?.stressDelta || 0;

  return {
    support,
    isCrimeanWindow,
    activeDirectiveId: activeDirective ? activeDirective.id : null,
    activeDirective,
    postCrimeanAftermath,
    isWinterClimate: Boolean(isWinterClimate),
    shaliHeld,
    goldDeliveryPct,
    munitionsDeliveryPct,
    shippedSilver,
    shippedPowder,
    shippedGrain,
    deliveredSilver,
    deliveredPowder,
    deliveredGrain,
    secondFrontReliefPct,
    politicalFrictionStress,
    directivePowderDelta,
    directiveProvisionsDelta,
    directiveSilverBonus,
    directiveStressDelta,
    directiveFrictionDelta: activeDirective?.frictionDelta || 0
  };
}

// Математическая модель давления и нагрузки на Имама (включая флаг кризиса «Зульмат» >= 80%, голод и расколы)
export function computeLeaderStress({
  naibates = [],
  ottomanSupport = 0,
  stressReduction = 0,
  zulmatClearedCount = 0,
  provisions = null,
  crimeanStressDelta = 0,
  crimeanFrictionDelta = 0,
  postCrimeanStressDelta = 0,
  postCrimeanFrictionDelta = 0
}) {
  const count = Math.max(1, naibates.length);
  const avgPressure =
    naibates.reduce((sum, n) => sum + (n.imperialPressure || 0), 0) / count;
  const lowPowderCount = naibates.filter((n) => (n.gunpowder ?? 0) < 35).length;
  const highPrideCount = naibates.filter(
    (n) => (n.traits?.pride ?? 0) > 80 && (n.traits?.iman ?? 100) < 75
  ).length;
  const estrangedCount = naibates.filter((n) => Boolean(n.estranged)).length;
  const isFamine = provisions !== null && provisions !== undefined && Number(provisions) < 250;
  const famineStressPenalty = isFamine ? 12 : 0;
  const ottomanFriction = Math.max(
    0,
    (ottomanSupport >= 85 ? 4 : ottomanSupport >= 68 ? 2 : 0) +
      (crimeanFrictionDelta || 0) +
      (postCrimeanFrictionDelta || 0)
  );

  const rawStress =
    avgPressure * 0.55 +
    lowPowderCount * 7.5 +
    highPrideCount * 8 +
    estrangedCount * 5 +
    famineStressPenalty +
    ottomanFriction +
    (crimeanStressDelta || 0) +
    (postCrimeanStressDelta || 0) -
    ottomanSupport * 0.22 -
    stressReduction -
    zulmatClearedCount * 9;
  const totalStress = Math.max(12, Math.min(98, Math.round(rawStress)));
  return {
    totalStress,
    isZulmat: totalStress >= 80,
    avgPressure: Math.round(avgPressure),
    lowPowderCount,
    highPrideCount,
    estrangedCount,
    isFamine,
    famineStressPenalty,
    ottomanFriction
  };
}

// Интегральный индекс военной устойчивости и прогресса кампании
export function computeCampaignAudit({
  naibates = [],
  nizams = [],
  globalImanBonus = 0,
  totalStress = 30
}) {
  const count = Math.max(1, naibates.length);
  const totalGarrison = naibates.reduce(
    (s, n) => s + (n.garrison || 0) + (n.murtazeks || 0),
    0
  );
  const besiegedCount = naibates.filter((n) => n.underSiege).length;
  const enactedNizamsCount = nizams.filter((n) => n.enacted).length;
  const avgIman = Math.round(
    naibates.reduce(
      (s, n) => s + Math.min(100, (n.traits?.iman || 0) + globalImanBonus),
      0
    ) / count
  );
  const victoryScore = Math.min(
    100,
    Math.max(
      10,
      Math.round(
        avgIman * 0.35 +
          (100 - totalStress) * 0.25 +
          enactedNizamsCount * 2.5 +
          (7 - besiegedCount) * 4
      )
    )
  );
  return {
    totalGarrison,
    besiegedCount,
    enactedNizamsCount,
    avgIman,
    victoryScore
  };
}

// Математическая формула вероятности честного исполнения приказа наибом (P_exec) — 1-в-1 с FOrderProbabilityBreakdown
export function computeOrderExecutionBreakdown({
  naibate,
  nizamModifiers,
  attachedSilver = 0,
  attachedPowder = 0,
  orderType = 'raid',
  routeMode = 'mountain_trail',
  totalStress = 30,
  generalMod = { interceptRiskBonus: 0 },
  relicObedienceBonus = 0,
  naibMemory = { obedienceMod: 0 },
  isFamine = false
}) {
  const traits = naibate?.traits || { iman: 60, courage: 60, greed: 30, pride: 40 };
  const mods = nizamModifiers || {
    globalImanBonus: 0,
    greedPenaltyReduction: 0,
    pridePenaltyReduction: 0
  };
  const effectiveIman = Math.min(100, traits.iman + (mods.globalImanBonus || 0));
  const baseImanContribution = +(effectiveIman * 0.52).toFixed(1);
  const baseCourageContribution = +(traits.courage * 0.34).toFixed(1);
  const basePositive = baseImanContribution + baseCourageContribution;
  const greedFactor =
    traits.greed *
    0.28 *
    (1 - (mods.greedPenaltyReduction || 0) / 100) *
    (attachedSilver < 30 ? 1.25 : 0.45);
  const prideFactor =
    traits.pride *
    0.22 *
    (1 - (mods.pridePenaltyReduction || 0) / 100) *
    (orderType === 'zakat' ? 1.2 : 0.75);
  const supplyBonus = Math.min(22, attachedPowder * 0.42 + attachedSilver * 0.12);
  const stressPenalty = totalStress > 75 ? 8 : 0;
  const faminePenalty = isFamine ? 10 : 0;
  const memoryMod = naibMemory?.obedienceMod || 0;

  const chance = Math.round(
    Math.max(
      25,
      Math.min(
        98,
        basePositive +
          supplyBonus +
          memoryMod +
          relicObedienceBonus -
          greedFactor -
          prideFactor -
          stressPenalty -
          faminePenalty
      )
    )
  );
  const convoyInterceptPenalty = attachedPowder >= 45 ? 16 : attachedPowder >= 30 ? 8 : 0;
  const imperialPressure = naibate?.imperialPressure || 0;
  const baseInterceptRisk =
    routeMode === 'fast_road'
      ? Math.min(45, Math.round(imperialPressure * 0.38))
      : Math.max(4, Math.round(imperialPressure * 0.12));
  const interceptRisk = Math.max(
    2,
    Math.min(
      routeMode === 'fast_road' ? 68 : 48,
      baseInterceptRisk + convoyInterceptPenalty + (generalMod?.interceptRiskBonus || 0)
    )
  );
  const travelTurns = naibate?.travelTurns || 2;
  const estimatedTravelTurns =
    routeMode === 'fast_road' ? Math.max(1, travelTurns - 1) : Math.max(1, travelTurns);

  return {
    chance,
    interceptRisk,
    convoyInterceptPenalty,
    effectiveIman,
    baseImanContribution,
    baseCourageContribution,
    greedPenalty: +greedFactor.toFixed(1),
    pridePenalty: +prideFactor.toFixed(1),
    supplyBonus: +supplyBonus.toFixed(1),
    stressPenalty,
    faminePenalty,
    memoryMod,
    relicBonus: relicObedienceBonus,
    estimatedTravelTurns
  };
}

// Расчёт базовой экономики хода (сезоны, низамы, содержание войска, расход зерна армией, просеки и османская логистика)
export function computeBaseTurnEconomy({
  nextTurnNum,
  nizamModifiers,
  seasonClimate,
  doctrineModifiers = { provisionsModPerTurn: 0 },
  naibates = [],
  ottomanSupport = 0,
  activeScenarioId = 'camp_1845',
  activeEpisodeId = 'ep_1845_dargo',
  crimeanDirective = null,
  postCrimeanOverrides = null,
  forcePostCrimeanEra = false
}) {
  const mods = nizamModifiers || {
    powderPerTurnBonus: 0,
    provisionsPerTurnBonus: 0,
    silverPerTurnBonus: 0
  };
  const climate = seasonClimate || {
    powderMod: 0,
    provisionsMod: 0,
    imperialPressureMod: 0
  };
  const isWinterClimate =
    (climate.imperialPressureMod || 0) < 0 || (climate.provisionsMod || 0) < -25;

  const ottomanLogistics = computeOttomanLogisticsBreakdown({
    ottomanSupport,
    activeScenarioId,
    activeEpisodeId,
    turn: nextTurnNum,
    crimeanDirective,
    isWinterClimate,
    naibates,
    postCrimeanOverrides,
    forcePostCrimeanEra
  });

  const totalMurtazeksUpkeepPool = naibates.reduce((s, n) => s + (n.murtazeks || 0), 0);
  const totalArmyPool = naibates.reduce((s, n) => s + (n.garrison || 0) + (n.murtazeks || 0), 0);
  // Реальное потребление продовольствия полевыми частями и осадными гарнизонами (~20 тыс. бойцов)
  const armyProvisionsConsumption = Math.round(totalArmyPool * 0.0078);

  const postAftermath = ottomanLogistics.postCrimeanAftermath || {
    isPostCrimeanEra: false,
    powderDelta: 0,
    provisionsDelta: 0,
    silverDelta: 0,
    clearingPenaltyMult: 1.0
  };

  let powderDelta =
    8 +
    (mods.powderPerTurnBonus || 0) +
    (climate.powderMod || 0) +
    ottomanLogistics.deliveredPowder +
    ottomanLogistics.directivePowderDelta +
    (postAftermath.powderDelta || 0);
  let provisionsDelta =
    110 +
    (mods.provisionsPerTurnBonus || 0) +
    (climate.provisionsMod || 0) +
    (doctrineModifiers.provisionsModPerTurn || 0) +
    ottomanLogistics.deliveredGrain +
    ottomanLogistics.directiveProvisionsDelta +
    (postAftermath.provisionsDelta || 0) -
    armyProvisionsConsumption;
  let silverDelta =
    52 +
    (mods.silverPerTurnBonus || 0) +
    ottomanLogistics.deliveredSilver +
    ottomanLogistics.directiveSilverBonus +
    (postAftermath.silverDelta || 0);

  const lateWarTurnOffset = Math.max(0, nextTurnNum - 6);
  let lateWarSilverUpkeep = 0;
  let lateWarPowderUpkeep = 0;
  let clearingGrainPenalty = 0;

  if (lateWarTurnOffset > 0) {
    lateWarSilverUpkeep = Math.min(
      88,
      Math.round(totalMurtazeksUpkeepPool * 0.011 + lateWarTurnOffset * 4.5)
    );
    lateWarPowderUpkeep = Math.min(12, 2 + Math.floor(lateWarTurnOffset * 1.1));
    // Удержание житницы Большой Чечни (Шали без осады) снижает потери зерна от вырубки на 45%
    const rawClearingPenalty = nextTurnNum >= 8 ? Math.min(95, 28 + (nextTurnNum - 7) * 7) : 0;
    const baseClearing = ottomanLogistics.shaliHeld
      ? Math.round(rawClearingPenalty * 0.55)
      : rawClearingPenalty;
    clearingGrainPenalty = Math.round(baseClearing * (postAftermath.clearingPenaltyMult ?? 1.0));
    powderDelta -= lateWarPowderUpkeep;
    provisionsDelta -= clearingGrainPenalty;
    silverDelta -= lateWarSilverUpkeep;
  }

  return {
    powderDelta,
    provisionsDelta,
    silverDelta,
    isWinterClimate,
    lateWarSilverUpkeep,
    lateWarPowderUpkeep,
    clearingGrainPenalty,
    armyProvisionsConsumption,
    shaliBreadbasketHeld: ottomanLogistics.shaliHeld,
    ottomanLogistics,
    postCrimeanAftermath: postAftermath
  };
}

// Пошаговое восстановление очков марша (MP) и пополнение сабель у аулов и лазаретов
export function refreshFieldUnitsForNewTurn({
  units = [],
  naibates = [],
  fieldHospitals = [],
  sampleHospitalBonusAtPoint = () => ({ inHospitalZone: false })
}) {
  return units.map((u) => {
    const fullMp = u.maxMp || 150;
    const maxSab = u.maxSabers ?? 500;
    const curSab = u.sabers ?? maxSab;
    const nearFriendlyBase =
      naibates.some(
        (n) => !n.underSiege && n.coords && Math.hypot(n.coords.x - u.x, n.coords.y - u.y) <= 55
      ) || Boolean(sampleHospitalBonusAtPoint(u.x, u.y, fieldHospitals)?.inHospitalZone);
    const nextSabers =
      u.status === 'idle' && nearFriendlyBase
        ? Math.min(maxSab, curSab + 38)
        : Math.min(maxSab, curSab + 12);
    const hasPendingRoute =
      u.status === 'camped' &&
      Array.isArray(u.waypoints) &&
      u.waypoints.length > 0 &&
      Math.hypot((u.targetX ?? u.x) - u.x, (u.targetY ?? u.y) - u.y) > 5;
    return {
      ...u,
      mp: fullMp,
      sabers: nextSabers,
      hesitationMult: 1.0,
      status: hasPendingRoute ? 'moving' : u.status === 'camped' ? 'idle' : u.status
    };
  });
}

// Продвижение и разрешение конных гонцов (с поддержкой инъекции rng для unit-тестов)
export function resolveEnvoysForTurn({ activeEnvoys = [], nextTurnNum = 2, rng = Math.random }) {
  const remainingEnvoys = [];
  const updatedNaibatesMap = {};
  const resolvedRegionsThisTurn = new Set();
  const logs = [];
  let turnInterceptedCount = 0;
  let turnObeyedCount = 0;
  let turnRefusedCount = 0;
  let powderBonus = 0;
  let provisionsBonus = 0;
  let silverBonus = 0;
  let authorityDelta = 0;

  activeEnvoys.forEach((env) => {
    if (env.turnsLeft > 1) {
      remainingEnvoys.push({ ...env, turnsLeft: env.turnsLeft - 1 });
      return;
    }

    const intercepted = rng() * 100 < env.interceptRisk;
    if (intercepted) {
      turnInterceptedCount += 1;
      logs.push({
        id: `log-int-${env.id}`,
        turn: nextTurnNum,
        category: 'envoy',
        sender: 'Разведка кордонной линии',
        senderEn: 'Cordon Line Reconnaissance',
        title: `Гонец в округ «${env.targetName}» перехвачен казачьим разъездом!`,
        titleEn: `Envoy to “${env.targetName}” Intercepted by Cossack Patrol!`,
        text: `Мюрид, везший приказ «${env.orderTitle}» и ${env.powder} пуд. пороха наибу ${env.naibName}, попал в засаду пластунов на переправе.`,
        textEn: `The mounted murid carrying order “${env.orderTitle}” and ${env.powder} poods of powder to Naib ${env.naibName} was ambushed at the river crossing.`
      });
      return;
    }

    const executed = rng() * 100 < env.execChance;
    const mod = updatedNaibatesMap[env.targetId] || {
      powderDelta: 0,
      imperialPressureDelta: 0,
      garrisonDelta: 0,
      murtazeksDelta: 0,
      imanDelta: 0,
      prideDelta: 0,
      clearSiege: false
    };
    mod.powderDelta += env.powder || 0;

    if (executed) {
      turnObeyedCount += 1;
      resolvedRegionsThisTurn.add(env.targetId);
      if (env.orderType === 'raid') {
        mod.imperialPressureDelta -= 18;
        mod.imanDelta += 4;
        powderBonus += 12;
        silverBonus += 65;
      } else if (env.orderType === 'fortify') {
        mod.imperialPressureDelta -= 24;
        mod.clearSiege = true;
        mod.imanDelta += 5;
      } else if (env.orderType === 'zakat') {
        silverBonus += 135;
        provisionsBonus += 160;
        powderBonus += 10;
      } else if (env.orderType === 'mobilize') {
        mod.garrisonDelta += 220;
        mod.murtazeksDelta += 90;
        mod.imperialPressureDelta -= 12;
      }
      updatedNaibatesMap[env.targetId] = mod;
      logs.push({
        id: `log-ok-${env.id}`,
        turn: nextTurnNum,
        category: 'envoy',
        sender: `Ответное письмо наиба: ${env.naibName} (${env.targetName})`,
        senderEn: `Naib’s Reply Letter: ${env.naibName} (${env.targetName})`,
        title: `Приказ Имама «${env.orderTitle}» исполнен в точности!`,
        titleEn: `Imam’s Order “${env.orderTitle}” Executed Faithfully!`,
        text: `«Во имя Аллаха Милостивого! Твой гонец доставил печать и ${env.powder} пудов пороха. Сотни муртазеков исполнили повеление Диван-ханы!»`,
        textEn: `“In the Name of Allah, the Merciful! Your envoy delivered the seal and ${env.powder} poods of powder. Our Murtazek squadrons have fulfilled the Divan-Khana’s command!”`
      });
    } else {
      turnRefusedCount += 1;
      updatedNaibatesMap[env.targetId] = mod;
      authorityDelta -= 3;
      logs.push({
        id: `log-fail-${env.id}`,
        turn: nextTurnNum,
        category: 'envoy',
        sender: `Уклончивое донесение: ${env.naibName} (${env.targetName})`,
        senderEn: `Evasive Report: ${env.naibName} (${env.targetName})`,
        title: `Наиб ${env.naibName} уклонился от приказа «${env.orderTitle}»`,
        titleEn: `Naib ${env.naibName} Evaded Order “${env.orderTitle}”`,
        text: `Из-за высокой гордыни или нехватки жалования наиб оставил присланные ${env.powder} пуд. пороха в своём ауле, сославшись на непогоду на перевалах.`,
        textEn: `Due to high pride or insufficient stipends, the Naib retained the ${env.powder} poods of powder in his own aul, citing impassable mountain weather.`
      });
    }
  });

  return {
    remainingEnvoys,
    updatedNaibatesMap,
    resolvedRegionsThisTurn,
    logs,
    turnInterceptedCount,
    turnObeyedCount,
    turnRefusedCount,
    powderBonus,
    provisionsBonus,
    silverBonus,
    authorityDelta
  };
}

// Пересчёт состояния всех наибств на новый ход (осады, перевалы в снегу, раскол, пороховой резерв, голод и 2-й фронт)
export function computeNextNaibatesState({
  naibates = [],
  updatedNaibatesMap = {},
  resolvedRegionsThisTurn = new Set(),
  aiStrikeTargetId = null,
  scaledStrikePressure = 18,
  secondaryProbeTargetId = null,
  secondaryProbePressure = 0,
  aiPowderDrain = -10,
  seasonClimate = { imperialPressureMod: 0 },
  isWinterClimate = false,
  signalBeacons = [],
  activeRelicBonuses = {},
  availableCentralPowder = 200,
  nextTurnNum = 2,
  isFamine = false,
  secondFrontReliefPct = 0,
  postCrimeanStrikePctDelta = 0,
  difficultyWeight = 1.0,
  rng = Math.random
}) {
  let emergencyPowderSupport = 0;
  let authorityDelta = 0;
  const logs = [];
  const clampedDiff = Math.max(0.8, Math.min(1.3, difficultyWeight || 1.0));
  const reliefFactor = Math.max(0, Math.min(0.4, (secondFrontReliefPct || 0) / 100));
  const postCrimeanStrikeMult = Math.max(0.75, Math.min(1.2, 1 + (postCrimeanStrikePctDelta || 0) / 100));
  // Поздняя эскалация Кавказской армии на ходах 9–20 (рост группировки со 100 тыс. к 250 тыс. штыков)
  const lateEscalationDrift =
    nextTurnNum >= 9
      ? Math.min(2.6, (nextTurnNum - 8) * 0.24 * postCrimeanStrikeMult * clampedDiff)
      : 0;

  const nextNaibates = naibates.map((n) => {
    const mod = updatedNaibatesMap[n.id] || {};
    const aiStrikeBonus =
      n.id === aiStrikeTargetId
        ? Math.round(scaledStrikePressure * (1 - reliefFactor) * postCrimeanStrikeMult)
        : n.id === secondaryProbeTargetId && secondaryProbePressure > 0
          ? Math.round(secondaryProbePressure * (1 - reliefFactor) * postCrimeanStrikeMult)
          : 0;
    const regionalAiPowderDrain = n.id === aiStrikeTargetId ? aiPowderDrain : 0;
    const isResolvedHere = resolvedRegionsThisTurn.has(n.id);
    const localMurtazekScreen =
      !n.underSiege &&
      (n.traits?.iman ?? 0) >= 78 &&
      (n.gunpowder ?? 0) >= 28 &&
      (n.murtazeks ?? 0) >= 450 &&
      !isFamine
        ? -1.3
        : 0;
    const passiveDrift =
      !isResolvedHere && n.id !== aiStrikeTargetId
        ? ((rng() * 3.7 -
            0.5 +
            (seasonClimate.imperialPressureMod || 0) * 0.45) *
            clampedDiff +
            lateEscalationDrift) *
            (1 - reliefFactor * 0.6) +
          (isFamine ? 2.2 : 0) +
          localMurtazekScreen
        : 0;
    const nextPressure = Math.max(
      15,
      Math.min(
        96,
        Math.round(
          n.imperialPressure + passiveDrift + (mod.imperialPressureDelta || 0) + aiStrikeBonus
        )
      )
    );
    const nextUnderSiege = mod.clearSiege ? false : nextPressure >= 80;
    const powderBurn = nextUnderSiege ? 6 : 3;
    let nextPowder = Math.max(
      4,
      n.gunpowder - powderBurn + (mod.powderDelta || 0) + regionalAiPowderDrain
    );
    if (nextPowder < 24 && availableCentralPowder - emergencyPowderSupport >= 12) {
      nextPowder += 2;
      emergencyPowderSupport += 2;
    }
    const isHighlandPass = ['khunzakh', 'karata', 'gunib', 'gidatl'].includes(n.id);
    const hasLitBeaconNearPass = signalBeacons.some(
      (b) => b.isLit && n.coords && Math.hypot(b.x - n.coords.x, b.y - n.coords.y) <= 130
    );
    const isSnowboundPass = Boolean(isWinterClimate && isHighlandPass && !hasLitBeaconNearPass);
    const snowDriftDrain = isSnowboundPass
      ? Math.round(-25 * (activeRelicBonuses.winterAttritionMult ?? 1.0))
      : 0;
    const pastureBonus = n.pastureAccess ? 25 : -15;
    const nextProvisions = Math.max(
      80,
      n.provisions + Math.round(n.terraceYield * 0.4) + pastureBonus + snowDriftDrain - 20
    );

    const nextSiegeTurns = nextUnderSiege ? (n.siegeTurns || 0) + 1 : 0;
    const nextIman = Math.min(100, Math.max(20, n.traits.iman + (mod.imanDelta || 0)));
    const nextPride = Math.min(
      100,
      Math.max(
        10,
        n.traits.pride + (mod.prideDelta || 0) + (nextUnderSiege && !isResolvedHere ? 3 : 0)
      )
    );
    const isEstranged =
      !isResolvedHere &&
      ((nextUnderSiege && nextSiegeTurns >= 2 && nextPowder <= 14) ||
        (nextPride >= 84 && nextIman <= 48));

    let schismMurtazekPenalty = 0;
    if (isEstranged && nextTurnNum >= 4) {
      schismMurtazekPenalty = -80;
      authorityDelta -= 3;
      logs.push({
        id: `log-schism-${n.id}-${nextTurnNum}`,
        turn: nextTurnNum,
        category: 'envoy',
        sender: `Тревожная весть мухтасиба (${n.name})`,
        senderEn: `Urgent Muhtasib Warning (${n.nameEn || n.name})`,
        title: `⚠️ Раскол и брожение в наибстве «${n.name}» (${n.naibName})!`,
        titleEn: `⚠️ Schism & Unrest in “${n.nameEn || n.name}” (${n.naibNameEn || n.naibName})!`,
        text: `Оставшись без пороха в блокаде или при уязвлённой гордости (${nextPride}), часть сотен разошлась по аулам (-80 муртазеков). Срочно направьте гонца или разрешите сургучный пакет!`,
        textEn: `Left without powder under blockade or stung by wounded pride (${nextPride}), squadrons dispersed (-80 murtazeks). Dispatch an envoy or resolve the sealed packet urgently!`
      });
    }

    return {
      ...n,
      imperialPressure: nextPressure,
      underSiege: nextUnderSiege,
      siegeTurns: nextSiegeTurns,
      estranged: isEstranged,
      trustScore: isEstranged ? Math.max(-3, (n.trustScore ?? 0) - 1) : n.trustScore ?? 0,
      lastMemoryRu: isEstranged
        ? `Обижен отсутствием пороховой подмоги при осаде (${nextSiegeTurns} ход.)`
        : n.lastMemoryRu,
      lastMemoryEn: isEstranged
        ? `Resents lack of powder relief during siege (${nextSiegeTurns} turns)`
        : n.lastMemoryEn,
      snowbound: isSnowboundPass,
      gunpowder: nextPowder,
      provisions: nextProvisions,
      garrison: Math.max(400, n.garrison + (mod.garrisonDelta || 0)),
      murtazeks: Math.max(100, n.murtazeks + (mod.murtazeksDelta || 0) + schismMurtazekPenalty),
      traits: {
        ...n.traits,
        iman: nextIman,
        pride: nextPride
      }
    };
  });

  return {
    nextNaibates,
    emergencyPowderSupport,
    authorityDelta,
    logs
  };
}

// Проверка условий исторической кульминации (Триумф Имамата или Последний рубеж на Гунибе)
export function evaluateCampaignClimax({
  nextTurnNum,
  nextSiegesCount,
  nextAuthTotal,
  victoryScore,
  climaxDismissed = false,
  suppressed = false,
  crimeanDirective = null
}) {
  if (nextTurnNum < 5 || climaxDismissed || suppressed) return null;
  const legacy =
    nextTurnNum >= 9 || crimeanDirective
      ? (crimeanDirective && POST_CRIMEAN_LEGACIES[crimeanDirective]) ||
        (nextTurnNum >= 9 ? POST_CRIMEAN_LEGACIES.historical_missed : null)
      : null;

  const makeLastStandPayload = () => ({
    outcome: 'last_stand',
    turn: nextTurnNum,
    victoryScore,
    postCrimeanLegacyId: legacy?.id || null,
    postCrimeanLegacyTitleRu: legacy?.titleRu || null,
    postCrimeanLegacyTitleEn: legacy?.titleEn || null,
    titleRu: 'Последний рубеж на скале Верхний Гуниб',
    titleEn: 'The Final Stand on Upper Gunib Plateau',
    summaryRu:
      'Кольцо двухсоттысячной Кавказской армии сомкнулось вокруг горных аулов. Подобно 25 августа 1859 года, перед Имамом встаёт выбор между безнадёжным боем последних сотен и почётным миром ради спасения семей горцев.' +
      (legacy ? ` ${legacy.lastStandEpilogueRu}` : ''),
    summaryEn:
      'The ring of the 200,000-strong Caucasus Army has closed around the highland auls. As on August 25, 1859, the Imam faces the fateful choice between a final stand and an honorable peace to spare the mountaineer families.' +
      (legacy ? ` ${legacy.lastStandEpilogueEn}` : '')
  });

  if (
    nextSiegesCount >= 8 ||
    nextAuthTotal <= 20 ||
    (nextTurnNum >= 14 && (nextSiegesCount >= 5 || victoryScore < 62))
  ) {
    return makeLastStandPayload();
  }
  if (
    (nextSiegesCount <= 1 && nextAuthTotal >= 85 && victoryScore >= 82) ||
    (nextTurnNum >= 14 && nextSiegesCount <= 2 && nextAuthTotal >= 80 && victoryScore >= 64)
  ) {
    return {
      outcome: 'triumph',
      turn: nextTurnNum,
      victoryScore,
      postCrimeanLegacyId: legacy?.id || null,
      postCrimeanLegacyTitleRu: legacy?.titleRu || null,
      postCrimeanLegacyTitleEn: legacy?.titleEn || null,
      titleRu: 'Исторический Триумф Северо-Кавказского Имамата!',
      titleEn: 'Historical Triumph of the Caucasian Imamate!',
      summaryRu:
        'Экспедиционные колонны отброшены за Терек и Сулак с перерезанными обозами, арсеналы Ведено и Гуниба полны пороха, а единство наибов по Кодексу Низамов вынудило Петербург признать неприступность горной державы.' +
        (legacy ? ` ${legacy.triumphEpilogueRu}` : ''),
      summaryEn:
        'Expeditionary columns have been driven back across the Terek and Sulak with severed supply lines, Vedeno’s arsenals stand full, and the unity of the Naibs under the Nizam Code has secured the survival of the highland state.' +
        (legacy ? ` ${legacy.triumphEpilogueEn}` : '')
    };
  }
  if (nextTurnNum >= 16) {
    return makeLastStandPayload();
  }
  return null;
}

// ============================================================================
// 4-СЕЗОННЫЙ КАЛЕНДАРЬ КАВКАЗА (ВЕСНА / ЛЕТО / ОСЕНЬ / ЗИМА — СПРИНТ 4)
// ============================================================================
export const SEASON_CYCLE_ORDER = ['spring', 'summer', 'autumn', 'winter'];

export function resolveSeasonPhaseForTurn(monthIdx = 0, effectiveSkyWeather = 'eagles_clouds') {
  if (effectiveSkyWeather === 'snow_blizzard') return 'winter';
  const m = ((Math.floor(monthIdx) % 12) + 12) % 12;
  // Кампания 1845 начинается в начале лета (monthIdx 0..1 — лето, 2..3 — осень, 4..5 — зима, 6..7 — весна)
  if (m === 0 || m === 1 || m === 8 || m === 9) return 'summer';
  if (m === 2 || m === 3 || m === 10) return 'autumn';
  if (m === 4 || m === 5 || m === 11) return 'winter';
  return 'spring';
}

export function cycleSeasonPhase(currentPhase = 'summer') {
  const idx = SEASON_CYCLE_ORDER.indexOf(currentPhase);
  return SEASON_CYCLE_ORDER[(idx === -1 ? 1 : idx + 1) % SEASON_CYCLE_ORDER.length];
}

export function getSeasonMixValue(seasonPhase = 'summer') {
  if (seasonPhase === 'spring') return -1.0;
  if (seasonPhase === 'autumn') return 1.0;
  if (seasonPhase === 'winter') return 2.0;
  return 0.0;
}

// ============================================================================
// ЭТАЛОННЫЙ БАЛАНС 4 ВЕТВЕЙ КРЫМСКОГО ОКНА (1853–1859) ПРОТИВ БАРЯТИНСКОГО
// (4 × 1 000 кампаний из headless_balance_sim.py: 500 Master + 500 Military на ветвь)
// ============================================================================
export const CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859 = [
  {
    id: 'historical_missed',
    icon: '📜',
    labelRu: 'Исторический путь (окно не использовано)',
    labelEn: 'Historical Path (Unseized Window)',
    shortRu: 'Исторический путь',
    shortEn: 'Historical Path',
    roleRu: 'Базовая линия 1856 г. без бонусов и перекосов',
    roleEn: '1856 baseline with no bonuses or extra trade-offs',
    masterSurvivalPct: 64.0,
    militarySurvivalPct: 32.4,
    militaryZulmatPct: 2.4,
    masterPowderT20: 206.3,
    masterSiegesT20: 2.87,
    militaryStressT20: 46.7,
    logitDelta: 0.0,
    treatyDelta: 0.0,
    recommendedBifurcations: {
      cf_hadji_murad: false,
      cf_ottoman_crimea: false,
      cf_kabarda_circassia: false,
      cf_shali_granary: false,
      cf_safarov_rifles: false,
      cf_muhtasib_justice: false,
      cf_daniyal_samur: false,
      cf_jamaluddin_diplomacy: false
    }
  },
  {
    id: 'black_sea_corridor',
    icon: '⛵',
    labelRu: 'Прорыв блокады к Черноморью (Трабзон)',
    labelEn: 'Black Sea Corridor (Trabzon–Circassia)',
    shortRu: 'Арсеналы Трабзона',
    shortEn: 'Trabzon Arsenals',
    roleRu: 'Рекордный арсенал пороха (230.2 п.), но +4 трений наибов',
    roleEn: 'Highest T20 powder arsenal (230.2 p.), at +4 Naib friction',
    masterSurvivalPct: 67.2,
    militarySurvivalPct: 34.0,
    militaryZulmatPct: 2.8,
    masterPowderT20: 230.2,
    masterSiegesT20: 2.66,
    militaryStressT20: 46.1,
    logitDelta: 0.15,
    treatyDelta: 0.08,
    recommendedBifurcations: {
      cf_hadji_murad: true,
      cf_ottoman_crimea: true,
      cf_kabarda_circassia: true,
      cf_shali_granary: false,
      cf_safarov_rifles: true,
      cf_muhtasib_justice: false,
      cf_daniyal_samur: false,
      cf_jamaluddin_diplomacy: false
    }
  },
  {
    id: 'kakheti_tiflis_thrust',
    icon: '⚔️',
    labelRu: 'Удар на Кахетию и Тифлис (Алазань)',
    labelEn: 'Kakheti–Tiflis Offensive (Alazani)',
    shortRu: 'Алазанский заслон',
    shortEn: 'Alazani Deterrent',
    roleRu: 'Минимум осад (2.47) и высшее выживание, но пик стресса (49.6%)',
    roleEn: 'Lowest sieges (2.47) & peak survival, yet highest strain (49.6%)',
    masterSurvivalPct: 70.4,
    militarySurvivalPct: 42.0,
    militaryZulmatPct: 3.2,
    masterPowderT20: 201.5,
    masterSiegesT20: 2.47,
    militaryStressT20: 49.6,
    logitDelta: 0.28,
    treatyDelta: 0.18,
    recommendedBifurcations: {
      cf_hadji_murad: true,
      cf_ottoman_crimea: true,
      cf_kabarda_circassia: false,
      cf_shali_granary: false,
      cf_safarov_rifles: false,
      cf_muhtasib_justice: false,
      cf_daniyal_samur: true,
      cf_jamaluddin_diplomacy: true
    }
  },
  {
    id: 'shali_fortress_rear',
    icon: '🌾',
    labelRu: 'Укрепление тыла и житницы Шали',
    labelEn: 'Fortify Rear & Shali Granary',
    shortRu: 'Житницы Шали',
    shortEn: 'Shali Granaries',
    roleRu: 'В 4× ниже риск Зульмата (0.6%) и минимум стресса, но плотнее осады (3.03)',
    roleEn: '4× lower Zulmat risk (0.6%) & lowest stress, yet heavier sieges (3.03)',
    masterSurvivalPct: 61.6,
    militarySurvivalPct: 30.0,
    militaryZulmatPct: 0.6,
    masterPowderT20: 191.9,
    masterSiegesT20: 3.03,
    militaryStressT20: 43.3,
    logitDelta: -0.06,
    treatyDelta: 0.0,
    recommendedBifurcations: {
      cf_hadji_murad: true,
      cf_ottoman_crimea: false,
      cf_kabarda_circassia: false,
      cf_shali_granary: true,
      cf_safarov_rifles: false,
      cf_muhtasib_justice: true,
      cf_daniyal_samur: false,
      cf_jamaluddin_diplomacy: false
    }
  }
];

export function computeCrimeanBranchVerdictBridge({
  crimeanDirective = null,
  turn = 1,
  activeScenarioId = 'camp_1845',
  activeEpisodeId = 'ep_1845_dargo',
  shaliHeld = true
} = {}) {
  const branchId =
    crimeanDirective && POST_CRIMEAN_LEGACIES[crimeanDirective]
      ? crimeanDirective
      : 'historical_missed';
  const benchmark =
    CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859.find((b) => b.id === branchId) ||
    CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859[0];
  const directive = CRIMEAN_WINDOW_DIRECTIVES.find((d) => d.id === branchId) || null;
  const legacy = POST_CRIMEAN_LEGACIES[branchId] || POST_CRIMEAN_LEGACIES.historical_missed;
  const aftermath = computePostCrimeanAftermath({
    turn,
    activeScenarioId,
    activeEpisodeId,
    crimeanDirective,
    shaliHeld
  });
  const isCrimeanWindow =
    activeEpisodeId === 'ep_1853_crimean_michik' ||
    activeScenarioId === 'camp_1853' ||
    (activeScenarioId === 'camp_1845' && Number(turn) >= 7 && Number(turn) <= 8);

  const phaseStatusRu = aftermath.isPostCrimeanEra
    ? 'Наследие 1856–1859 активно (эпоха Барятинского)'
    : isCrimeanWindow
    ? 'Крымское окно открыто (1853–1856)'
    : 'До открытия Крымского окна (Ход 7)';
  const phaseStatusEn = aftermath.isPostCrimeanEra
    ? '1856–1859 Legacy Active (Baryatinsky Era)'
    : isCrimeanWindow
    ? 'Crimean Window Open (1853–1856)'
    : 'Before Crimean Window (Opens Turn 7)';

  return {
    branchId,
    isDirectiveSealed: Boolean(directive),
    isCrimeanWindow,
    isPostCrimeanEra: aftermath.isPostCrimeanEra,
    phaseStatusRu,
    phaseStatusEn,
    directive,
    legacy,
    benchmark,
    aftermath,
    recommendedBifurcations: { ...benchmark.recommendedBifurcations }
  };
}

export function buildAlQarakhiAarMarkdown({
  activeScenarioId = 'camp_1845',
  campaignHistoryLog = [],
  crimeanDirective = null,
  turn = 1,
  activeEpisodeId = 'ep_1845_dargo',
  shaliHeld = true,
  sealSummary = null,
  lang = 'ru',
  exportedAtIso = new Date().toISOString()
} = {}) {
  const isEn = lang === 'en';
  const bridge = computeCrimeanBranchVerdictBridge({
    crimeanDirective,
    turn: Math.max(Number(turn) || 1, campaignHistoryLog.length || 1),
    activeScenarioId,
    activeEpisodeId,
    shaliHeld
  });
  const bm = bridge.benchmark;
  const leg = bridge.legacy;

  const lines = isEn
    ? [
        `# 📜 AL-QARAKHI CHRONOGRAPH — AFTER-ACTION REPORT (AAR)`,
        `- **Scenario / Campaign:** ${activeScenarioId}`,
        `- **Recorded Turns:** ${campaignHistoryLog.length}`,
        `- **Exported (UTC):** ${exportedAtIso}`,
        ...(sealSummary
          ? [`- **Commander Seal:** ${sealSummary.rankEn || sealSummary.rankRu} (${sealSummary.sealHash || 'SEAL'})`]
          : []),
        `- **Crimean Window (1853–1856) Course:** ${bm.icon} ${bm.labelEn} (${bridge.phaseStatusEn})`,
        `- **1856–1859 Post-Crimean Legacy:** ${leg.titleEn} — ▲ ${leg.prosEn} | ▼ ${leg.consEn}`,
        `- **Monte Carlo Baryatinsky Benchmark (this branch):** Master ${bm.masterSurvivalPct}% | Military ${bm.militarySurvivalPct}% | Zulmat ${bm.militaryZulmatPct}% | T20 Powder ${bm.masterPowderT20} p. | T20 Sieges ${bm.masterSiegesT20}/10`,
        ``,
        `## ⚓ 1853–1859 Crimean Window 4-Branch Monte Carlo Reference (vs. Prince Baryatinsky, 4 × 1,000 runs)`,
        `| Branch (1853–1856) | Master Survival | Military Survival | Zulmat (Mil.) | T20 Powder | T20 Sieges | Strategic Trade-Off |`,
        `| :--- | :---: | :---: | :---: | :---: | :---: | :--- |`,
        ...CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859.map(
          (row) =>
            `| ${row.id === bridge.branchId ? '**' : ''}${row.icon} ${row.labelEn}${row.id === bridge.branchId ? ' (Active)**' : ''} | ${row.masterSurvivalPct.toFixed(1)}% | ${row.militarySurvivalPct.toFixed(1)}% | ${row.militaryZulmatPct.toFixed(1)}% | ${row.masterPowderT20.toFixed(1)} p. | ${row.masterSiegesT20.toFixed(2)}/10 | ${row.roleEn} |`
        ),
        ``,
        `## 📈 Turn-by-Turn Campaign Trajectory`,
        `| Turn | Season | Imperial Commander | Vedeno Powder | Regional Powder | Treasury (rub.) | Army | Strain | Resilience | Key Chronicle Event |`,
        `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |`,
        ...campaignHistoryLog.map(
          (h) =>
            `| **${h.turn}** | ${h.seasonEn || h.seasonRu} | ${h.generalNameEn || h.generalNameRu} | ${h.vedenoPowder} p. | ${h.regionalPowder} p. | ${h.silver} | ${h.totalGarrison} | ${h.totalStress}% | **${h.victoryScore}%** | ${h.eventEn || h.eventRu} |`
        )
      ]
    : [
        `# 📜 ХРОНОГРАФ АЛЬ-КАРАХИ — AFTER-ACTION REPORT (AAR)`,
        `- **Сценарий / Кампания:** ${activeScenarioId}`,
        `- **Пройдено ходов в летописи:** ${campaignHistoryLog.length}`,
        `- **Дата выгрузки (UTC):** ${exportedAtIso}`,
        ...(sealSummary
          ? [`- **Грамота Диван-ханы:** ${sealSummary.rankRu} (${sealSummary.sealHash || 'SEAL'})`]
          : []),
        `- **Курс Крымского окна (1853–1856):** ${bm.icon} ${bm.labelRu} (${bridge.phaseStatusRu})`,
        `- **Наследие 1856–1859 гг.:** ${leg.titleRu} — ▲ ${leg.prosRu} | ▼ ${leg.consRu}`,
        `- **Эталон Монте-Карло против кн. Барятинского (эта ветвь):** Master ${bm.masterSurvivalPct}% | Military ${bm.militarySurvivalPct}% | Зульмат ${bm.militaryZulmatPct}% | Порох T20 ${bm.masterPowderT20} п. | Осад T20 ${bm.masterSiegesT20}/10`,
        ``,
        `## ⚓ Сравнительная таблица 4 ветвей Крымского окна (1853–1859) против кн. Барятинского (4 × 1 000 партий)`,
        `| Ветвь (1853–1856) | Выживание (Master) | Выживание (Mil.) | Зульмат (Mil.) | Порох T20 | Осад T20 | Профиль и цена выбора |`,
        `| :--- | :---: | :---: | :---: | :---: | :---: | :--- |`,
        ...CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859.map(
          (row) =>
            `| ${row.id === bridge.branchId ? '**' : ''}${row.icon} ${row.labelRu}${row.id === bridge.branchId ? ' (Активна)**' : ''} | ${row.masterSurvivalPct.toFixed(1)}% | ${row.militarySurvivalPct.toFixed(1)}% | ${row.militaryZulmatPct.toFixed(1)}% | ${row.masterPowderT20.toFixed(1)} п. | ${row.masterSiegesT20.toFixed(2)}/10 | ${row.roleRu} |`
        ),
        ``,
        `## 📈 Пошаговая траектория кампании`,
        `| Ход | Сезон | Командующий РИ | Порох Ведено | Порох Округов | Казна (руб.) | Войско | Стресс | Устойчивость | Ключевое событие |`,
        `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |`,
        ...campaignHistoryLog.map(
          (h) =>
            `| **${h.turn}** | ${h.seasonRu} | ${h.generalNameRu} | ${h.vedenoPowder} п. | ${h.regionalPowder} п. | ${h.silver} | ${h.totalGarrison} | ${h.totalStress}% | **${h.victoryScore}%** | ${h.eventRu} |`
        )
      ];
  return lines.join('\n');
}

export function buildAlQarakhiAarJson({
  activeScenarioId = 'camp_1845',
  campaignHistoryLog = [],
  crimeanDirective = null,
  turn = 1,
  activeEpisodeId = 'ep_1845_dargo',
  shaliHeld = true,
  sealSummary = null,
  exportedAtIso = new Date().toISOString()
} = {}) {
  const bridge = computeCrimeanBranchVerdictBridge({
    crimeanDirective,
    turn: Math.max(Number(turn) || 1, campaignHistoryLog.length || 1),
    activeScenarioId,
    activeEpisodeId,
    shaliHeld
  });
  return {
    schemaVersion: 'ImamatCampaignReplay_v2.0',
    exportedAtUtc: exportedAtIso,
    activeScenarioId,
    totalTurnsRecorded: campaignHistoryLog.length,
    commanderSeal: sealSummary || null,
    crimeanWindow1853_1859: {
      activeBranchId: bridge.branchId,
      isDirectiveSealed: bridge.isDirectiveSealed,
      isCrimeanWindow: bridge.isCrimeanWindow,
      isPostCrimeanEra: bridge.isPostCrimeanEra,
      legacyId: bridge.legacy.id,
      legacyTitleRu: bridge.legacy.titleRu,
      legacyTitleEn: bridge.legacy.titleEn,
      activeBenchmark: bridge.benchmark,
      allFourBranchesBenchmark: CRIMEAN_MONTE_CARLO_BENCHMARKS_1853_1859
    },
    snapshots: campaignHistoryLog
  };
}

/**
 * Детерминированный аудит кривой сложности и баланса кампании по реальному пошаговому движку
 * (Story 0.85x / Standard 1.0x / Hard 1.25x для пассивного и активного прохождения до Гуниба).
 */
export function runCampaignBalanceAudit({
  scenarios = [],
  initialNaibates = [],
  imperialGenerals = [],
  maxTurns = 16
} = {}) {
  const scen = scenarios.find((s) => s.id === 'camp_1845') || scenarios[0] || {
    id: 'camp_1845',
    pressureModifier: 0,
    initialResources: { gunpowder: 195, provisions: 1420, silver: 680, authority: 86, ottomanSupport: 48 }
  };
  const tiers = [
    { id: 'story', weight: 0.85 },
    { id: 'standard', weight: 1.0 },
    { id: 'hard', weight: 1.25 }
  ];
  const styles = ['passive', 'active'];
  const matrix = [];

  for (const tier of tiers) {
    for (const style of styles) {
      let naibs = initialNaibates.map((n) => {
        const p = Math.max(15, Math.min(88, (n.imperialPressure || 50) + (scen.pressureModifier || 0)));
        return {
          ...n,
          imperialPressure: p,
          underSiege: p >= 80,
          traits: { ...(n.traits || { iman: 78, courage: 80, pride: 45 }) }
        };
      });
      let powder = scen.initialResources?.gunpowder ?? 195;
      let provisions = scen.initialResources?.provisions ?? 1420;
      let silver = scen.initialResources?.silver ?? 680;
      let auth = scen.initialResources?.authority ?? 86;
      const ottoman = scen.initialResources?.ottomanSupport ?? 48;
      let ai = {
        generalIdx: 0,
        targetNaibateId: naibs[0]?.id || 'vedeno',
        turnsUntilStrike: 2,
        columnStrength: 3800
      };
      let climax = null;
      let lastAudit = { besiegedCount: naibs.filter((n) => n.underSiege).length, victoryScore: 72 };
      let turn14Powder = powder;

      for (let t = 2; t <= maxTurns; t += 1) {
        const season =
          t % 4 === 3
            ? { powderMod: -4, provisionsMod: -45, imperialPressureMod: -2 }
            : { powderMod: 0, provisionsMod: 10, imperialPressureMod: 1 };
        const eco = computeBaseTurnEconomy({
          nextTurnNum: t,
          seasonClimate: season,
          naibates: naibs,
          ottomanSupport: ottoman,
          activeScenarioId: scen.id
        });
        powder = Math.max(0, powder + eco.powderDelta);
        provisions = Math.max(0, provisions + eco.provisionsDelta);
        silver = Math.max(0, silver + eco.silverDelta);

        const updatedMap = {};
        const resolved = new Set();
        if (style === 'active') {
          const hot = [...naibs].sort((a, b) => b.imperialPressure - a.imperialPressure)[0];
          if (hot && powder >= 16) {
            powder -= 16;
            updatedMap[hot.id] = {
              powderDelta: 12,
              imperialPressureDelta: -22,
              clearSiege: true,
              imanDelta: 3,
              prideDelta: 0,
              garrisonDelta: 0,
              murtazeksDelta: 0
            };
            resolved.add(hot.id);
          }
        }

        const aiStep = resolveImperialAiDirective({
          imperialAi: ai,
          naibates: naibs,
          imperialGenerals,
          activeScenarioId: scen.id,
          nextTurnNum: t,
          isWinterClimate: eco.isWinterClimate,
          difficultyWeight: tier.weight
        });
        ai = aiStep.nextImperialAi;

        const nStep = computeNextNaibatesState({
          naibates: naibs,
          updatedNaibatesMap: updatedMap,
          resolvedRegionsThisTurn: resolved,
          aiStrikeTargetId: aiStep.aiStrikeTargetId,
          scaledStrikePressure: aiStep.scaledStrikePressure,
          secondaryProbeTargetId: aiStep.secondaryProbeTargetId,
          secondaryProbePressure: aiStep.secondaryProbePressure,
          aiPowderDrain: aiStep.aiPowderDrain,
          seasonClimate: season,
          isWinterClimate: eco.isWinterClimate,
          availableCentralPowder: powder,
          nextTurnNum: t,
          isFamine: provisions < 250,
          difficultyWeight: tier.weight,
          rng: () => 0.5
        });
        naibs = nStep.nextNaibates;
        powder = Math.max(0, powder - nStep.emergencyPowderSupport);
        auth = Math.max(15, Math.min(100, auth + nStep.authorityDelta));

        const stress = computeLeaderStress({
          naibates: naibs,
          ottomanSupport: ottoman,
          provisions
        });
        lastAudit = computeCampaignAudit({
          naibates: naibs,
          nizams: style === 'active' ? [{ enacted: true }, { enacted: true }, { enacted: true }] : [],
          globalImanBonus: style === 'active' ? 6 : 0,
          totalStress: stress.totalStress
        });
        if (t === 14) turn14Powder = powder;
        if (!climax) {
          const cl = evaluateCampaignClimax({
            nextTurnNum: t,
            nextSiegesCount: lastAudit.besiegedCount,
            nextAuthTotal: auth,
            victoryScore: lastAudit.victoryScore
          });
          if (cl) {
            climax = { turn: t, outcome: cl.outcome, victoryScore: lastAudit.victoryScore };
          }
        }
      }

      const avgPressure = Math.round(
        naibs.reduce((s, n) => s + (n.imperialPressure || 0), 0) / Math.max(1, naibs.length)
      );
      matrix.push({
        difficulty: tier.id,
        weight: tier.weight,
        style,
        climax,
        finalTurnScore: lastAudit.victoryScore,
        finalSieges: lastAudit.besiegedCount,
        avgPressure,
        finalPowder: powder,
        turn14Powder,
        finalAuth: auth
      });
    }
  }

  const activeStory = matrix.find((m) => m.difficulty === 'story' && m.style === 'active');
  const activeStd = matrix.find((m) => m.difficulty === 'standard' && m.style === 'active');
  const activeHard = matrix.find((m) => m.difficulty === 'hard' && m.style === 'active');
  const passiveStd = matrix.find((m) => m.difficulty === 'standard' && m.style === 'passive');

  const difficultyOrderingOk = Boolean(
    activeStory &&
      activeStd &&
      activeHard &&
      activeHard.avgPressure >= activeStd.avgPressure &&
      activeStd.avgPressure >= activeStory.avgPressure &&
      activeStory.finalTurnScore >= activeHard.finalTurnScore
  );
  const noLimboOk = matrix.every((m) => Boolean(m.climax));
  const activePowderOk = Boolean(activeStd && activeStd.turn14Powder > 0);
  const passiveLosesVsActive = Boolean(
    passiveStd && activeStd && activeStd.finalTurnScore > passiveStd.finalTurnScore
  );

  return {
    matrix,
    difficultyOrderingOk,
    noLimboOk,
    activePowderOk,
    passiveLosesVsActive,
    passed: difficultyOrderingOk && noLimboOk && activePowderOk && passiveLosesVsActive
  };
}
