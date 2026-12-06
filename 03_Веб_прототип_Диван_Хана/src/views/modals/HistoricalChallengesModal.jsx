// Модальное окно режима «5 Испытаний Имамата (1839–1859)» — быстрые 5–10-минутные тактические сценарии
// с прямым запуском всех 3 тактических 3D-арен (Ущелье, Буковый лес, Плато Верхний Гуниб) и медалями S/A/B/C.
import { useEffect } from 'react';
import { resolveMediaAsset } from '../../data/embeddedMediaAssets.js';
import {
  computeChallengeCompletionStats,
  HISTORICAL_CHALLENGES
} from '../../game/historicalChallenges.js';
import { playHistoricalSound } from '../../game/audio.js';
import { findPortrait, PortraitMedallion } from '../hud/GameHUD.jsx';

export default function HistoricalChallengesModal({
  activeChallengeId = null,
  challengeMedals = {},
  onLaunchChallenge,
  onClose,
  soundEnabled = true,
  t = (ru) => ru
}) {
  useEffect(() => {
    const onKey = (ev) => {
      if (ev.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const stats = computeChallengeCompletionStats(challengeMedals);

  const gradeBadgeStyle = (grade) => {
    if (grade === 'S') return 'bg-amber-400 text-stone-950 border-amber-200';
    if (grade === 'A') return 'bg-emerald-500/25 text-emerald-200 border-emerald-400';
    if (grade === 'B') return 'bg-sky-500/25 text-sky-200 border-sky-400';
    if (grade === 'C') return 'bg-stone-700/80 text-stone-200 border-stone-500';
    return 'bg-stone-900/90 text-stone-400 border-stone-700';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('5 Испытаний Имамата (1839–1859)', '5 Trials of the Imamate (1839–1859)')}
    >
      <div className="relative w-full max-w-5xl max-h-[92dvh] flex flex-col overflow-hidden hud-walnut-bezel bg-[#13100d]/98 border-2 border-amber-500/75 rounded-2xl shadow-2xl">
        {/* Фиксированная шапка с общим прогрессом и рангом */}
        <div className="shrink-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-amber-500/25 px-4 sm:px-5 pt-4 pb-3 bg-gradient-to-r from-[#17120e] via-[#1c1610] to-[#12161e]">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider">
              <span className="px-2 py-0.5 rounded bg-amber-400 text-stone-950 font-extrabold">
                🏆 {t('БЫСТРЫЕ 3D-ИСПЫТАНИЯ • STEAM NEXT FEST', 'QUICK 3D TRIALS • STEAM NEXT FEST')}
              </span>
              <span className="text-emerald-300 font-bold">
                {stats.completedCount}/{stats.total} {t('пройдено', 'cleared')} • {stats.goldSCount}× S
              </span>
            </div>
            <h2 className="text-base sm:text-xl font-serif font-extrabold text-amber-100 leading-tight">
              {t('5 Исторических Испытаний Имамата (1839–1859)', '5 Historical Trials of the Imamate (1839–1859)')}
            </h2>
            <p className="text-[11.5px] text-stone-300 max-w-3xl">
              {t(
                'Короткие 5–10-минутные сражения с мгновенным входом во все 3 тактические 3D-арены (Ущелье, Буковый лес и Плато Верхний Гуниб 2350 м). Заслужите золотой ранг S в каждом сражении.',
                'Focused 5–10 minute scenarios with instant entry into all 3 tactical 3D arenas (Gorge, Beech Forest, and Upper Gunib Plateau 2,350m). Earn Gold Rank S in every engagement.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="px-3 py-1.5 rounded-xl bg-stone-950/90 border border-amber-500/40 text-right">
              <div className="text-[9.5px] font-mono uppercase text-stone-400">
                {t('Звание полководца', 'Commander Tier')}
              </div>
              <div className="text-xs font-serif font-bold text-amber-300">
                {t(stats.tierRu, stats.tierEn)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playHistoricalSound('paper', soundEnabled);
                onClose?.();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 hover:text-white text-xs font-mono cursor-pointer"
              aria-label={t('Закрыть окно испытаний', 'Close trials modal')}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Прокручиваемая сетка 5 карточек испытаний */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {HISTORICAL_CHALLENGES.map((ch) => {
              const medal = challengeMedals[ch.id] || null;
              const isGunib = ch.arenaMode === 'gunib_plateau';
              const isActive = activeChallengeId === ch.id;
              const portraitSrc = findPortrait(ch.portraitKey);

              return (
                <div
                  key={ch.id}
                  className={`relative rounded-xl overflow-hidden border transition flex flex-col justify-between bg-[#16120e] ${
                    isGunib
                      ? 'md:col-span-2 border-amber-400/75 shadow-[0_0_24px_rgba(245,158,11,0.18)]'
                      : isActive
                      ? 'border-emerald-400/80'
                      : 'border-stone-700/90 hover:border-amber-500/60'
                  }`}
                >
                  {/* Фоновый исторический арт в верхней части карточки */}
                  <div className="relative p-3.5 pb-2.5 overflow-hidden">
                    <div className="absolute inset-0 pointer-events-none">
                      <img
                        src={resolveMediaAsset(ch.artAsset)}
                        alt=""
                        className="w-full h-full object-cover opacity-22"
                        draggable={false}
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#120e0b]/96 via-[#15110d]/88 to-[#120e0b]/92" />
                    </div>

                    <div className="relative z-10 flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <PortraitMedallion
                          src={portraitSrc}
                          name={ch.portraitKey}
                          color={isGunib ? '#f59e0b' : '#10b981'}
                          size={44}
                          selected={isGunib}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold border ${
                                isGunib
                                  ? 'bg-amber-400/20 text-amber-200 border-amber-400/60'
                                  : ch.arenaMode === 'forest_spline'
                                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50'
                                  : 'bg-sky-500/20 text-sky-200 border-sky-500/50'
                              }`}
                            >
                              {t(ch.badgeRu, ch.badgeEn)}
                            </span>
                            <span className="text-stone-400">
                              ⏱ {ch.durationMin} {t('мин', 'min')} • {t(ch.difficultyRu, ch.difficultyEn)}
                            </span>
                            {isGunib && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/60 text-rose-200 font-extrabold">
                                ★ {t('НОВАЯ 3D-АРЕНА', 'NEW 3D ARENA')}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm sm:text-base font-serif font-extrabold text-amber-100 mt-1 leading-snug">
                            {t(ch.titleRu, ch.titleEn)}
                          </h3>
                          <p className="text-[11px] text-stone-300 mt-0.5 leading-snug">
                            {t(ch.subtitleRu, ch.subtitleEn)}
                          </p>
                        </div>
                      </div>

                      {/* Бейдж лучшей медали S/A/B/C */}
                      <div
                        className={`shrink-0 w-11 h-11 rounded-xl border-2 flex flex-col items-center justify-center ${gradeBadgeStyle(
                          medal?.grade
                        )}`}
                      >
                        <span className="text-[8px] font-mono uppercase opacity-80 leading-none">
                          {medal?.grade ? t('РАНГ', 'RANK') : t('НЕТ', 'NEW')}
                        </span>
                        <span className="text-base font-serif font-black leading-none mt-0.5">
                          {medal?.grade || '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Цели испытания и кнопка мгновенного старта */}
                  <div className="px-3.5 pb-3 pt-2 bg-[#110e0b]/95 border-t border-stone-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="space-y-0.5 text-[11px] min-w-0">
                      <div className="text-stone-200 leading-snug">
                        <strong className="text-emerald-300">{t('Задача:', 'Objective:')}</strong>{' '}
                        {t(ch.objectiveRu, ch.objectiveEn)}
                      </div>
                      <div className="text-[10.5px] font-mono text-amber-300/90">
                        🏅 {t(ch.sRankCriteriaRu, ch.sRankCriteriaEn)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playHistoricalSound('horn', soundEnabled);
                        onLaunchChallenge?.(ch);
                      }}
                      className={`shrink-0 px-3.5 py-2 rounded-xl font-serif font-extrabold text-xs cursor-pointer transition shadow-lg ${
                        isGunib
                          ? 'bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-stone-950'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                      }`}
                    >
                      ⚔️ {medal?.completed ? t('Улучшить ранг →', 'Replay for S →') : t('В бой →', 'Launch Trial →')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Фиксированный футер окна */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-t border-amber-500/25 bg-[#100d0a] text-[11px] font-mono text-stone-400">
          <span>
            {t(
              `Суммарный счёт испытаний: ${stats.totalScore} • Рекорды сохраняются локально`,
              `Total Trials Score: ${stats.totalScore} • Medals saved locally`
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              playHistoricalSound('paper', soundEnabled);
              onClose?.();
            }}
            className="px-3 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold cursor-pointer"
          >
            {t('Вернуться в кампанию', 'Return to Campaign')}
          </button>
        </div>
      </div>
    </div>
  );
}
