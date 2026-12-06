// Окно «TrailerPrevizModal» — 60-секундный интерактивный превиз Steam Next Fest (v2.6)
// Синхронизировано с 4-ветвевой механикой 1853–1859 гг., 3D VFX, Audio 5.1 и Mod Builder 2.0
import { STEAM_TRAILER_STORYBOARD_SHOTS } from '../../data/appContent.js';
import { playHistoricalSound } from '../../game/audio.js';

export default function TrailerPrevizModal({
  handleExportSteamAnnouncementMd,
  handleExportTrailerEdl,
  handleExportTrailerSrt,
  setActiveTab,
  setShowTrailerPrevizModal,
  setTrailerAutoPlaying,
  setTrailerShotIdx,
  soundEnabled,
  t,
  trailerAutoPlaying,
  trailerShotIdx
}) {
  const shot = STEAM_TRAILER_STORYBOARD_SHOTS[trailerShotIdx] || STEAM_TRAILER_STORYBOARD_SHOTS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('60-секундный превиз трейлера Steam Next Fest', '60-Second Steam Next Fest Trailer Previz')}
    >
      <div className="bg-[#121620] border border-fuchsia-500/50 rounded-2xl max-w-5xl w-full max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden">
        <div className="shrink-0 p-3.5 sm:p-4 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2 bg-[#171c28]">
          <div className="min-w-0">
            <span className="text-[10px] font-mono uppercase tracking-wider text-fuchsia-300 block">
              {t(
                'Steam Next Fest • Превиз трейлера 60с (v2.6) • 4 ветви 1853–1859 + 3D VFX + Звук 5.1',
                'Steam Next Fest • 60s Trailer Previz (v2.6) • 4 Branches 1853–1859 + 3D VFX + Audio 5.1'
              )}
            </span>
            <h2 className="text-sm sm:text-lg font-bold font-serif text-stone-100 leading-snug">
              🎬 {t('Интерактивный превиз и раскадровка 60-секундного трейлера Steam', 'Interactive 60-Second Steam Gameplay Trailer Storyboard & Previz')}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleExportTrailerSrt('ru')}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 font-mono text-[11px] font-bold cursor-pointer"
              title={t('Скачать русские субтитры трейлера в формате SubRip (.srt)', 'Download Russian trailer subtitles in SubRip (.srt) format')}
            >
              📝 SRT (RU)
            </button>
            <button
              type="button"
              onClick={() => handleExportTrailerSrt('en')}
              className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/50 text-sky-200 font-mono text-[11px] font-bold cursor-pointer"
              title={t('Скачать английские субтитры трейлера в формате SubRip (.srt)', 'Download English trailer subtitles in SubRip (.srt) format')}
            >
              📝 SRT (EN)
            </button>
            <button
              type="button"
              onClick={handleExportTrailerEdl}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-200 font-mono text-[11px] font-bold cursor-pointer"
              title={t('Скачать монтажный лист CMX3600 (.edl) для DaVinci Resolve и Premiere Pro', 'Download CMX3600 Edit Decision List (.edl) for DaVinci Resolve & Premiere Pro')}
            >
              🎞️ CMX3600 (.edl)
            </button>
            <button
              type="button"
              onClick={handleExportSteamAnnouncementMd}
              className="px-2.5 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/50 text-violet-200 font-mono text-[11px] font-bold cursor-pointer"
              title={t('Скачать двуязычный пресс-релиз и анонс для сообщества Steam (Markdown + BBCode RU/EN)', 'Download bilingual Steam Community Announcement & Press Release (Markdown + BBCode RU/EN)')}
            >
              📰 {t('Анонс Steam (.md)', 'Steam News (.md)')}
            </button>
            <button
              type="button"
              onClick={() => {
                const nextPlay = !trailerAutoPlaying;
                setTrailerAutoPlaying(nextPlay);
                if (nextPlay) playHistoricalSound(shot.soundCue, soundEnabled);
              }}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-extrabold cursor-pointer transition ${
                trailerAutoPlaying
                  ? 'bg-rose-500 text-stone-950'
                  : 'bg-fuchsia-500 hover:bg-fuchsia-400 text-stone-950'
              }`}
            >
              {trailerAutoPlaying
                ? `⏸ ${t('Пауза превиза', 'Pause Previz')}`
                : `▶ ${t('Авто-превиз (6 кадров)', 'Auto-Play 6-Shot Previz')}`}
            </button>
            <button
              type="button"
              onClick={() => {
                setTrailerAutoPlaying(false);
                setShowTrailerPrevizModal(false);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-mono text-xs font-bold cursor-pointer"
            >
              {t('Закрыть ✕', 'Close ✕')}
            </button>
          </div>
        </div>

        <div className="flex-1 p-3.5 sm:p-4 overflow-y-auto space-y-4">
          {/* Кинематографический видоискатель UE5 CineCameraActor (2.39:1 Anamorphic Scope) */}
          <div className="p-3 rounded-xl bg-[#07090e] border border-stone-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-fuchsia-300 font-bold">
                🎥 REC • {shot.timecode} • {shot.cameraLens}
              </span>
              <span className="text-emerald-300 break-all">{shot.ue5ActorRef}</span>
            </div>

            <svg viewBox="0 0 800 250" className="w-full h-auto rounded-lg border border-stone-800 bg-[#080b11] select-none">
              <defs>
                <linearGradient id="trailerSky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0b101b" />
                  <stop offset="100%" stopColor="#192132" />
                </linearGradient>
              </defs>
              <rect x="0" y="0" width="800" height="250" fill="url(#trailerSky)" />
              <line x1="266" y1="0" x2="266" y2="250" stroke="#ffffff" strokeOpacity="0.08" strokeDasharray="4,4" />
              <line x1="533" y1="0" x2="533" y2="250" stroke="#ffffff" strokeOpacity="0.08" strokeDasharray="4,4" />
              <line x1="0" y1="83" x2="800" y2="83" stroke="#ffffff" strokeOpacity="0.08" strokeDasharray="4,4" />
              <line x1="0" y1="166" x2="800" y2="166" stroke="#ffffff" strokeOpacity="0.08" strokeDasharray="4,4" />

              <polygon
                points="0,210 95,140 190,168 310,92 430,148 545,86 670,136 800,104 800,250 0,250"
                fill="#111827"
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeOpacity="0.45"
              />

              {shot.shotIdx === 0 && (
                <g>
                  <rect x="195" y="54" width="410" height="126" rx="10" fill="#1c1917" stroke="#f59e0b" strokeWidth="2" />
                  <path d="M 225 142 Q 330 98 440 132 T 580 105" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="7,4" />
                  <circle cx="240" cy="84" r="14" fill="#fbbf24" fillOpacity="0.32" />
                  <circle cx="240" cy="84" r="5" fill="#fef08a" />
                  <text x="400" y="96" textAnchor="middle" fill="#fcd34d" fontSize="14" fontFamily="serif" fontWeight="bold">
                    {t('3D-СТОЛ КАВКАЗА • 4 СЕЗОНА ПОГОДЫ (1845–1859)', '3D CAUCASUS TABLE • 4-SEASON WEATHER (1845–1859)')}
                  </text>
                  <text x="400" y="122" textAnchor="middle" fill="#bae6fd" fontSize="11" fontFamily="monospace">
                    {t('🌱 ВЕСНА  •  🌿 ЛЕТО  •  🍂 ОСЕНЬ  •  ❄️ ЗИМНЯЯ ПУРГА', '🌱 SPRING  •  🌿 SUMMER  •  🍂 AUTUMN  •  ❄️ WINTER BLIZZARD')}
                  </text>
                  <text x="400" y="162" textAnchor="middle" fill="#a7f3d0" fontSize="10.5" fontFamily="monospace">
                    {t('СВЕТЯЩИЕСЯ 3D-ЛЕНТЫ МАРША • ОЧАГ И КИНО-ОРКЕСТР 5.1', 'GLOWING 3D MARCH RIBBONS • HEARTH & CINEMA ORCHESTRA 5.1')}
                  </text>
                </g>
              )}
              {shot.shotIdx === 1 && (
                <g>
                  <polygon points="378,46 422,46 446,70 446,114 422,138 378,138 354,114 354,70" fill="#1c1917" stroke="#f59e0b" strokeWidth="3" />
                  <text x="400" y="96" textAnchor="middle" fill="#fcd34d" fontSize="13" fontWeight="bold">عَبْدُهُ شَامِيل</text>
                  <path d="M 160 154 Q 300 96 450 138 T 665 106" fill="none" stroke="#34d399" strokeWidth="2.8" strokeDasharray="6,4" />
                  <text x="400" y="172" textAnchor="middle" fill="#fde68a" fontSize="11" fontFamily="monospace">
                    {t('P(exec) ПОВИНОВЕНИЕ НАИБОВ • ЗВУК 5.1: 33 СТУДИЙНЫЕ ЗАПИСИ CC0 + 3D HRTF', 'P(exec) NAIB OBEDIENCE • AUDIO 5.1: 33 CC0 STUDIO RECORDINGS + 3D HRTF')}
                  </text>
                </g>
              )}
              {shot.shotIdx === 2 && (
                <g>
                  <line x1="400" y1="26" x2="400" y2="188" stroke="#f43f5e" strokeWidth="2.5" strokeDasharray="4,3" />
                  <path d="M 615 150 Q 430 22 250 132" fill="none" stroke="#fb923c" strokeWidth="2.8" strokeDasharray="6,3" />
                  <circle cx="462" cy="136" r="28" fill="none" stroke="#38bdf8" strokeWidth="2" />
                  <circle cx="462" cy="136" r="15" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3,2" />
                  <rect x="200" y="76" width="168" height="30" rx="6" fill="#451a03" stroke="#fbbf24" strokeWidth="1.5" />
                  <text x="284" y="95" textAnchor="middle" fill="#fef3c7" fontSize="10.5" fontFamily="monospace" fontWeight="bold">
                    {t('🔥 КАМУФЛЕТ! • ↻ ПОВТОР', '🔥 CAMOUFLET! • ↻ REPLAY')}
                  </text>
                  <text x="400" y="46" textAnchor="middle" fill="#fda4af" fontSize="11" fontFamily="monospace">
                    {t('3D-РАЗРЕЗ МИЛЮТИНА • ДУГИ МОРТИР • 1-КЛИК ПОВТОР ЗАЛПА', 'MILYUTIN 3D CUTAWAY • MORTAR ARCS • 1-CLICK VOLLEY REPLAY')}
                  </text>
                </g>
              )}
              {shot.shotIdx === 3 && (
                <g>
                  {Array.from({ length: 18 }).map((_, gi) => (
                    <rect
                      key={gi}
                      x={220 + gi * 20}
                      y={76}
                      width="12"
                      height="48"
                      rx="3"
                      fill={gi >= 15 ? '#f59e0b' : '#10b981'}
                      stroke="#090c12"
                    />
                  ))}
                  <text x="400" y="60" textAnchor="middle" fill="#6ee7b7" fontSize="11" fontFamily="monospace">
                    {t('18 НАГРУДНЫХ ГАЗЫРЕЙ • 3D БУКОВЫЙ ЛЕС ИЧКЕРИИ', '18 CHEST GAZYRS • ICHKERIA 3D BEECH FOREST AMBUSH')}
                  </text>
                  <rect x="190" y="138" width="420" height="34" rx="6" fill="#052e16" stroke="#34d399" strokeWidth="1.5" />
                  <text x="400" y="159" textAnchor="middle" fill="#d1fae5" fontSize="10.5" fontFamily="monospace" fontWeight="bold">
                    {t('🏆 РАНГ S • РАЗБОР БОЯ → FTacticalBattleResult', '🏆 RANK S • TACTICAL DEBRIEF → FTacticalBattleResult')}
                  </text>
                </g>
              )}
              {shot.shotIdx === 4 && (
                <g>
                  <rect x="105" y="42" width="590" height="142" rx="10" fill="#0f172a" stroke="#818cf8" strokeWidth="2" />
                  <text x="400" y="70" textAnchor="middle" fill="#c7d2fe" fontSize="12" fontFamily="monospace" fontWeight="bold">
                    {t('4 ПОСТ-КРЫМСКИЕ ВЕТВИ (1853–1859) • 24 000 ПАРТИЙ МОНТЕ-КАРЛО', '4 POST-CRIMEAN BRANCHES (1853–1859) • 24,000 MONTE CARLO RUNS')}
                  </text>
                  <text x="400" y="102" textAnchor="middle" fill="#fcd34d" fontSize="11" fontFamily="monospace">
                    {t('📜 Париж 64.0%   •   ⛵ Трабзон 67.2%   •   ⚔️ Алазань 70.4%   •   🌾 Шали 61.6%', '📜 Paris 64.0%   •   ⛵ Trabzon 67.2%   •   ⚔️ Alazani 70.4%   •   🌾 Shali 61.6%')}
                  </text>
                  <rect x="145" y="122" width="510" height="40" rx="6" fill="#1e1b4b" stroke="#f97316" strokeWidth="1.5" />
                  <text x="400" y="146" textAnchor="middle" fill="#fed7aa" fontSize="10.5" fontFamily="monospace" fontWeight="bold">
                    {t('🛠️ MOD BUILDER 2.0 • ЖИВОЙ БАЛАНС 4 ВЕТВЕЙ • .imamat-mod.json', '🛠️ MOD BUILDER 2.0 • LIVE 4-BRANCH BALANCE • .imamat-mod.json')}
                  </text>
                </g>
              )}
              {shot.shotIdx === 5 && (
                <g>
                  <rect x="110" y="54" width="580" height="124" rx="10" fill="#131824" stroke="#f59e0b" strokeWidth="2.5" />
                  <text x="400" y="98" textAnchor="middle" fill="#fcd34d" fontSize="20" fontFamily="serif" fontWeight="bold">
                    {t('ИМАМАТ: ДИВАН-ХАНА (1834–1859)', 'THE IMAMAT: DIVAN-KHANA (1834–1859)')}
                  </text>
                  <text x="400" y="130" textAnchor="middle" fill="#34d399" fontSize="11.5" fontFamily="monospace" fontWeight="bold">
                    {t('STEAM NEXT FEST ДЕМО • VERTICAL SLICE v2.6 • ДОБАВЬТЕ В ЖЕЛАЕМОЕ', 'STEAM NEXT FEST DEMO • VERTICAL SLICE v2.6 • WISHLIST ON STEAM')}
                  </text>
                  <text x="400" y="156" textAnchor="middle" fill="#cbd5e1" fontSize="10.5" fontFamily="monospace">
                    {t('UE 5.5 C++20 • 20 SRTM • 33 CC0 АУДИО • 24 000 СИМУЛЯЦИЙ', 'UE 5.5 C++20 • 20 SRTM • 33 CC0 AUDIO • 24,000 SIMULATIONS')}
                  </text>
                </g>
              )}

              <rect x="26" y="196" width="748" height="42" rx="6" fill="#000000" fillOpacity="0.82" stroke="#374151" />
              <text x="400" y="221" textAnchor="middle" fill="#f5f5f4" fontSize="11.5" fontFamily="serif">
                {t(shot.voiceoverRu, shot.voiceoverEn)}
              </text>
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
              <span className="font-mono text-amber-300">
                🔊 {t('Акустическая дорожка:', 'Audio Track Cue:')} {t(shot.audioLayerRu, shot.audioLayerEn)}
              </span>
              <button
                type="button"
                onClick={() => {
                  setTrailerAutoPlaying(false);
                  setActiveTab(shot.targetTab);
                  setShowTrailerPrevizModal(false);
                }}
                className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-mono text-xs font-extrabold cursor-pointer"
              >
                🕹️ {t('Перейти к этой сцене в игре →', 'Jump to Live In-Game Scene →')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {STEAM_TRAILER_STORYBOARD_SHOTS.map((s, idx) => (
              <button
                key={s.shotIdx}
                type="button"
                onClick={() => {
                  setTrailerShotIdx(idx);
                  playHistoricalSound(s.soundCue, soundEnabled);
                }}
                className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                  idx === trailerShotIdx
                    ? 'bg-fuchsia-950/35 border-fuchsia-400 shadow-lg'
                    : 'bg-stone-900/80 border-stone-800 hover:border-stone-700'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                  <span className="text-fuchsia-300 font-bold">{s.timecode}</span>
                  <span className="text-stone-400">{s.cameraLens.split('•')[0]}</span>
                </div>
                <div className="text-xs font-serif font-bold text-stone-100">{t(s.titleRu, s.titleEn)}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
