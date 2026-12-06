// Итоговая карточка разбора тактического сражения перед передачей FTacticalBattleResult в Диван-хану
import { useEffect } from 'react';
import { playHistoricalSound } from '../../game/audio.js';

export default function TacticalDebriefModal({
  summary,
  activeChallenge = null,
  challengeEvaluation = null,
  onConfirmTransmit,
  onReturnToBattle,
  soundEnabled = true,
  t = (ru) => ru
}) {
  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key === 'Escape') {
        onReturnToBattle?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onReturnToBattle]);

  if (!summary) return null;

  const isVictory = Boolean(summary.isVictory);
  const netPowderSign = summary.netPowderDelta >= 0 ? '+' : '';
  const authSign = summary.authorityDelta >= 0 ? '+' : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('Итоговый разбор боя перед передачей FTacticalBattleResult', 'Tactical Battle Debrief before FTacticalBattleResult')}
    >
      <div
        className={`relative w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden hud-walnut-bezel bg-[#13100d]/98 border-2 rounded-2xl shadow-2xl ${
          isVictory ? 'border-emerald-400/80' : 'border-amber-500/75'
        }`}
      >
        {/* Шапка карточки разбора и тактическая оценка */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-amber-500/25 px-4 sm:px-5 pt-4 pb-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider">
              <span
                className={`px-2 py-0.5 rounded font-serif font-extrabold ${
                  isVictory
                    ? 'bg-emerald-400 text-stone-950'
                    : 'bg-amber-500/25 border border-amber-400/60 text-amber-200'
                }`}
              >
                {isVictory ? t('🏆 ПОБЕДА', '🏆 VICTORY') : t('⚔️ АРЬЕРГАРД', '⚔️ REARGUARD')}
              </span>
              <span className="text-stone-400">
                {t(summary.modeLabelRu, summary.modeLabelEn)}
              </span>
              <span className="text-amber-400/85">• FTacticalBattleResult</span>
            </div>
            <h3 className="text-base sm:text-lg font-serif font-extrabold text-amber-100 leading-snug break-words">
              {t(summary.verdictTitleRu, summary.verdictTitleEn)}
            </h3>
            <p className="text-[11px] text-stone-300">
              {t('Комендант рубежа:', 'Sector Commander:')}{' '}
              <strong className="text-amber-200">
                {t(summary.commanderRu, summary.commanderEn)}
              </strong>
              {summary.engagedColumnNameRu && (
                <>
                  {' '}• {t('Противник:', 'Opposing Force:')}{' '}
                  <strong className="text-rose-200">
                    {t(summary.engagedColumnNameRu, summary.engagedColumnNameEn)}
                  </strong>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`w-11 h-11 rounded-xl border-2 flex flex-col items-center justify-center shadow-inner ${
                summary.grade === 'S'
                  ? 'bg-amber-400/20 border-amber-300 text-amber-200'
                  : summary.grade === 'A'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-stone-800/90 border-stone-500 text-stone-200'
              }`}
              title={t('Тактическая оценка операции', 'Tactical Operation Rating')}
            >
              <span className="text-[8px] font-mono uppercase opacity-80 leading-none">
                {t('РАНГ', 'RANK')}
              </span>
              <span className="text-lg font-serif font-black leading-none">{summary.grade}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                playHistoricalSound('paper', soundEnabled);
                onReturnToBattle?.();
              }}
              className="px-2 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 hover:text-white text-xs cursor-pointer"
              aria-label={t('Закрыть карточку разбора', 'Close debrief card')}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Прокручиваемое тело карточки разбора */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-3">
        {/* Наградная плашка режима «5 Испытаний Имамата» (если бой идёт в режиме Испытания) */}
        {activeChallenge && challengeEvaluation && (
          <div className="rounded-xl bg-gradient-to-r from-amber-950/75 via-[#1d150c] to-emerald-950/65 border border-amber-400/70 p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-lg">
            <div className="min-w-0 space-y-0.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 font-extrabold">
                🏆 {t('ИСПЫТАНИЕ ИМАМАТА', 'IMAMATE TRIAL')}: {t(activeChallenge.titleRu, activeChallenge.titleEn)}
              </div>
              <div className="text-[11px] text-stone-200 leading-snug">
                {t(challengeEvaluation.nextTipRu, challengeEvaluation.nextTipEn)}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2.5 py-1 rounded-lg bg-stone-950/90 border border-amber-500/45 text-[11px] font-mono text-amber-200 font-bold">
                {t('Счёт:', 'Score:')} {challengeEvaluation.score}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-stone-950 font-serif font-black text-xs">
                {t('МЕДАЛЬ', 'MEDAL')} {challengeEvaluation.grade}
              </span>
            </div>
          </div>
        )}
        {/* 4-карточная сводка стратегических последствий на 3D-карте Кавказа */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
          <div className="rounded-xl bg-stone-950/85 border border-rose-500/35 p-2.5 space-y-1">
            <div className="text-[10px] font-serif uppercase tracking-wider text-rose-300 font-bold">
              🎯 {t('Урон колонне РИ', 'Imperial Column Impact')}
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-stone-300">{t('Потери штыков:', 'Bayonet Losses:')}</span>
              <span className="text-sm font-extrabold hud-num text-rose-200">
                -{summary.enemyLoss} {t('шт.', 'bay.')}
              </span>
            </div>
            {summary.enemyRemainingBayonets !== null && (
              <div className="text-[10.5px] text-stone-400 hud-num">
                {t('Остаток колонны:', 'Remaining Column:')}{' '}
                <strong className="text-stone-200">{summary.enemyRemainingBayonets}</strong>{' '}
                {summary.enemyForcedRetreat ? (
                  <span className="text-emerald-300 font-bold">
                    • {t('↩ Отступает к форту', '↩ Retreating to Fort')}
                  </span>
                ) : (
                  <span className="text-amber-300">
                    • {t('Остановлена на ходу', 'Halted this turn')}
                  </span>
                )}
              </div>
            )}
            {summary.seversSupplyLine && (
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 text-[10px] font-bold">
                🥖 {t('Обоз колонны отрезан на 3D-карте!', 'Supply convoy severed on 3D map!')}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-stone-950/85 border border-emerald-500/35 p-2.5 space-y-1">
            <div className="text-[10px] font-serif uppercase tracking-wider text-emerald-300 font-bold">
              ⛰️ {t('Натиск и осада наибства', 'Naibate Pressure & Siege')}
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-stone-300">{t('Снижение натиска:', 'Pressure Drop:')}</span>
              <span className="text-sm font-extrabold hud-num text-emerald-300">
                -{summary.pressureDrop}%
              </span>
            </div>
            <div className="text-[10.5px] text-stone-400 hud-num">
              {t('Натиск округа:', 'District Pressure:')}{' '}
              <strong className="text-stone-200">
                {summary.currentPressure}% → {summary.nextPressure}%
              </strong>
            </div>
            <div
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                summary.clearsSiege
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
              }`}
            >
              {summary.clearsSiege
                ? t('✓ Осада снята с округа', '✓ District Siege Lifted')
                : t('⚠ Угроза осады сохраняется', '⚠ Siege Pressure Remains')}
            </div>
          </div>

          <div className="rounded-xl bg-stone-950/85 border border-amber-500/35 p-2.5 space-y-1">
            <div className="text-[10px] font-serif uppercase tracking-wider text-amber-300 font-bold">
              💰 {t('Трофеи и баланс пороха', 'Spoils & Powder Balance')}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1.5 hud-num">
              <span className="text-stone-300">{t('Порох (итог):', 'Net Powder:')}</span>
              <span
                className={`font-extrabold ${
                  summary.netPowderDelta >= 0 ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {netPowderSign}
                {summary.netPowderDelta} {t('пуд.', 'p.')} (+{summary.capturedPowder} / -{summary.expendedPowder})
              </span>
            </div>
            <div className="flex items-center justify-between gap-1.5 hud-num">
              <span className="text-stone-300">{t('Захвачено серебра:', 'Silver Seized:')}</span>
              <span className="font-extrabold text-amber-200">
                +{summary.capturedSilver} {t('₽', 'r')}
              </span>
            </div>
            <div className="text-[10px] text-stone-300 flex flex-wrap gap-1.5 pt-0.5">
              <span
                className={`px-1.5 py-0.5 rounded border ${
                  summary.authorityDelta >= 0
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                }`}
              >
                {t('Авторитет', 'Authority')} {authSign}
                {summary.authorityDelta}%
              </span>
              {summary.imanDelta > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-200">
                  {t('Иман наиба', 'Naib Iman')} +{summary.imanDelta}%
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-stone-950/85 border border-sky-500/35 p-2.5 space-y-1">
            <div className="text-[10px] font-serif uppercase tracking-wider text-sky-300 font-bold">
              ⚔️ {t('Гарнизон и полевая сотня', 'Garrison & Field Squadron')}
            </div>
            <div className="flex items-center justify-between gap-2 hud-num">
              <span className="text-stone-300">{t('Потери гарнизона:', 'Garrison Losses:')}</span>
              <span className="font-extrabold text-rose-200">
                -{summary.garrisonCasualties} {t('мюр.', 'mur.')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 hud-num">
              <span className="text-stone-300">{t('Потери сотни на карте:', 'Map Squadron Loss:')}</span>
              <span className="font-bold text-amber-200">
                -{summary.squadSaberLoss} {t('саб.', 'sab.')}
              </span>
            </div>
            <div className="flex flex-wrap gap-1 pt-0.5 text-[10px]">
              {summary.hospitalMitigated && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold">
                  🏥 {t('Лазарет -40%', 'Hospital -40%')}
                </span>
              )}
              {summary.earnsVeteranStar && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 font-bold">
                  ★ {t('+1 ранг и +1 единорог', '+1★ Rank & +1 Unicorn')}
                </span>
              )}
              {summary.unlocksCopperBasinRelic && (
                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/50 text-purple-200 font-bold">
                  🏺 {t('Реликвия: Медный таз', 'Relic: Copper Basin')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Ключевые эпизоды сражения из живой ленты сводок */}
        {summary.highlights && summary.highlights.length > 0 && (
          <div className="rounded-xl bg-[#1a1510]/90 border border-amber-500/25 p-2.5 space-y-1.5">
            <div className="text-[10px] font-serif uppercase tracking-wider text-amber-300 font-bold">
              📜 {t('Ключевые эпизоды боя', 'Key Battle Moments')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {summary.highlights.map((hl, idx) => (
                <div
                  key={idx}
                  className="rounded-lg bg-stone-950/80 border border-stone-800 px-2 py-1.5 text-[10.5px] text-stone-200 leading-snug"
                >
                  <span className="mr-1">{hl.icon}</span>
                  <span>{t(hl.ru, hl.en)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Тактическое наставление (особенно полезно при раннем завершении до победы) */}
        <div
          className={`rounded-xl px-3 py-2 text-[11px] leading-snug border ${
            isVictory
              ? 'bg-emerald-950/55 border-emerald-500/40 text-emerald-100'
              : 'bg-amber-950/55 border-amber-500/45 text-amber-100'
          }`}
        >
          {isVictory ? '✓ ' : '💡 '}
          {t(summary.readinessHintRu, summary.readinessHintEn)}
        </div>
        </div>

        {/* Фиксированный нижний блок подтверждения: всегда виден на мобильных и десктопе */}
        <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 px-4 sm:px-5 py-3 border-t border-amber-500/25 bg-[#110e0b]/95">
          <button
            type="button"
            onClick={() => {
              playHistoricalSound('paper', soundEnabled);
              onReturnToBattle?.();
            }}
            className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-600 text-stone-200 font-serif font-bold text-xs cursor-pointer transition text-center"
          >
            ↩ {t('Вернуться в бой', 'Return to Battle')}
          </button>

          <button
            type="button"
            onClick={() => onConfirmTransmit?.()}
            className={`px-4 py-2 rounded-xl font-serif font-extrabold text-xs cursor-pointer transition shadow-lg text-center ${
              isVictory
                ? 'bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-stone-950'
                : 'bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950'
            }`}
          >
            📜 {t('Передать FTacticalBattleResult в Диван-хану →', 'Transmit FTacticalBattleResult to Divan-Khana →')}
          </button>
        </div>
      </div>
    </div>
  );
}
