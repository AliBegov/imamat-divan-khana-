// Окно «ModBuilderModal» (Mod Builder 2.0):
// 1. Кампания, ресурсы и 10 наибств | 2. Пост-крымские ветви и дилеммы 1856–1859 гг.
// 3. Живой предпросмотр баланса по 4 ветвям | 4. Экспорт/импорт пакетов сообщества (.imamat-mod.json)
import { useMemo, useRef, useState } from 'react';
import { IMPERIAL_GENERALS } from '../../data/campaignData.js';
import { POST_CRIMEAN_LEGACIES } from '../../game/turnEngine.js';
import {
  POST_CRIMEAN_ACT5_CRISES,
  POST_CRIMEAN_BRANCH_IDS,
  createDefaultPostCrimeanConfig,
  createSamplePostCrimeanDilemma,
  evaluateModFourBranchBalance,
  normalizePostCrimeanConfig,
  serializeCommunityModPackage
} from '../../game/modBuilderEngine.js';

export default function ModBuilderModal({
  activeModNaibate,
  handleApplyCustomModScenario,
  handleApplyModPreset,
  handleExportCustomModJson,
  handleImportCustomModJson,
  handleUpdateModNaibate,
  modDraft,
  modImportJsonText,
  modSelectedNaibateId,
  setModDraft,
  setModImportJsonText,
  setModSelectedNaibateId,
  setShowModBuilderModal,
  t
}) {
  const [builderTab, setBuilderTab] = useState('campaign'); // 'campaign' | 'post_crimean' | 'balance' | 'package'
  const [selectedBranchId, setSelectedBranchId] = useState('black_sea_corridor');
  const [copyFeedback, setCopyFeedback] = useState(false);
  const fileInputRef = useRef(null);

  const postCfg = useMemo(
    () => normalizePostCrimeanConfig(modDraft?.postCrimeanConfig),
    [modDraft?.postCrimeanConfig]
  );

  const balancePreview = useMemo(
    () => evaluateModFourBranchBalance({ ...modDraft, postCrimeanConfig: postCfg }),
    [modDraft, postCfg]
  );

  const packagePreview = useMemo(
    () => serializeCommunityModPackage({ ...modDraft, postCrimeanConfig: postCfg }),
    [modDraft, postCfg]
  );

  const updatePostCrimean = (updater) => {
    setModDraft((prev) => {
      const cur = normalizePostCrimeanConfig(prev.postCrimeanConfig);
      const next = typeof updater === 'function' ? updater(cur) : { ...cur, ...updater };
      return { ...prev, postCrimeanConfig: next };
    });
  };

  const updateBranchOverride = (branchId, field, value) => {
    updatePostCrimean((cur) => ({
      ...cur,
      branchOverrides: {
        ...cur.branchOverrides,
        [branchId]: {
          ...cur.branchOverrides[branchId],
          [field]: value
        }
      }
    }));
  };

  const resetBranchToCanon = (branchId) => {
    const def = createDefaultPostCrimeanConfig().branchOverrides[branchId];
    if (!def) return;
    updatePostCrimean((cur) => ({
      ...cur,
      branchOverrides: {
        ...cur.branchOverrides,
        [branchId]: { ...def }
      }
    }));
  };

  const handleAddCustomDilemma = () => {
    updatePostCrimean((cur) => {
      if (cur.customDilemmas.length >= 6) return cur;
      return {
        ...cur,
        customDilemmas: [
          ...cur.customDilemmas,
          createSamplePostCrimeanDilemma(cur.customDilemmas.length + 1)
        ]
      };
    });
  };

  const handleUpdateDilemma = (idx, patch) => {
    updatePostCrimean((cur) => ({
      ...cur,
      customDilemmas: cur.customDilemmas.map((d, i) => (i === idx ? { ...d, ...patch } : d))
    }));
  };

  const handleUpdateDilemmaOpt = (idx, optKey, patch) => {
    updatePostCrimean((cur) => ({
      ...cur,
      customDilemmas: cur.customDilemmas.map((d, i) =>
        i === idx ? { ...d, [optKey]: { ...d[optKey], ...patch } } : d
      )
    }));
  };

  const handleRemoveDilemma = (idx) => {
    updatePostCrimean((cur) => ({
      ...cur,
      customDilemmas: cur.customDilemmas.filter((_, i) => i !== idx)
    }));
  };

  const handleFileImportChange = (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setModImportJsonText(content);
      handleImportCustomModJson(content);
    };
    reader.readAsText(file, 'utf-8');
    ev.target.value = '';
  };

  const handleCopyJsonToClipboard = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(packagePreview.json).catch(() => {});
    }
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 1800);
  };

  const activeBranchLegacy =
    POST_CRIMEAN_LEGACIES[selectedBranchId] || POST_CRIMEAN_LEGACIES.historical_missed;
  const activeBranchOv = postCfg.branchOverrides[selectedBranchId] || {};

  const healthBadgeTone =
    balancePreview.verdictId === 'balanced'
      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
      : balancePreview.verdictId === 'skewed'
      ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
      : balancePreview.verdictId === 'hardcore'
      ? 'bg-orange-500/20 border-orange-400/60 text-orange-200'
      : 'bg-sky-500/20 border-sky-400/60 text-sky-200';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('Конструктор сценариев и модов 2.0', 'Mod Builder 2.0 Scenario Studio')}
    >
      <div className="bg-[#131720] border border-orange-500/55 rounded-2xl max-w-5xl w-full max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden">
        {/* Фиксированная шапка с живым индикатором 4-ветвевого баланса */}
        <div className="shrink-0 p-3.5 sm:p-4 border-b border-stone-800 bg-[#171c26] space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-orange-400 block">
                {t(
                  'Mod Builder 2.0 • 1845–1859 (4 пост-крымские ветви) • Формат: .imamat-mod.json',
                  'Mod Builder 2.0 • 1845–1859 (4 Post-Crimean Branches) • Format: .imamat-mod.json'
                )}
              </span>
              <h2 className="text-sm sm:text-lg font-bold font-serif text-stone-100 leading-snug">
                🛠️ {t('Конструктор сценариев и модов 2.0 (Mod Builder)', 'Scenario & Mod Studio 2.0 (Mod Builder)')}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setBuilderTab('balance')}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold cursor-pointer transition ${healthBadgeTone}`}
                title={t('Открыть подробный живой баланс по 4 ветвям 1856–1859 гг.', 'Inspect detailed live 4-branch balance forecast')}
              >
                ⚖️ {t('Баланс', 'Balance')}: {balancePreview.healthScore}/100 •{' '}
                {balancePreview.avgMasterSurvivalPct}%
              </button>
              <button
                type="button"
                onClick={() => setShowModBuilderModal(false)}
                className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-mono text-xs font-bold cursor-pointer"
              >
                {t('Закрыть ✕', 'Close ✕')}
              </button>
            </div>
          </div>

          {/* 4 вкладки редактора */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'campaign', icon: '🗺️', ru: '1. Кампания и 10 наибств', en: '1. Campaign & 10 Naibates' },
              {
                id: 'post_crimean',
                icon: '🌿',
                ru: `2. Ветви и дилеммы 1856–1859 (${postCfg.customDilemmas.length})`,
                en: `2. 1856–1859 Branches & Dilemmas (${postCfg.customDilemmas.length})`
              },
              {
                id: 'balance',
                icon: '📊',
                ru: '3. Живой баланс (4 ветви)',
                en: '3. Live 4-Branch Balance'
              },
              {
                id: 'package',
                icon: '📦',
                ru: '4. Пакет .imamat-mod.json',
                en: '4. .imamat-mod.json Package'
              }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBuilderTab(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-serif font-bold border cursor-pointer transition ${
                  builderTab === tab.id
                    ? 'bg-orange-500 text-stone-950 border-orange-300 shadow'
                    : 'bg-stone-900/90 hover:bg-stone-800 text-stone-300 border-stone-700'
                }`}
              >
                {tab.icon} {t(tab.ru, tab.en)}
              </button>
            ))}
          </div>
        </div>

        {/* Прокручиваемая рабочая область */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
          {/* ВКЛАДКА 1: КАМПАНИЯ, ПРЕСЕТЫ И 10 НАИБСТВ */}
          {builderTab === 'campaign' && (
            <>
              <div className="p-3 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-stone-300">
                    {t('5 эталонных пресетов сообщества (1839–1859):', '5 Reference Community Presets (1839–1859):')}
                  </span>
                  <span className="text-[10.5px] font-mono text-stone-400">
                    {t('Гарнизон:', 'Garrison:')} {balancePreview.totalGarrison} •{' '}
                    {t('Ср. натиск:', 'Avg Pressure:')} {balancePreview.avgPressure}%
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'akhulgo_1839', icon: '🏔️', cls: 'text-sky-300', ru: '1839: Ахульго (Граббе)', en: '1839: Akhulgo (Grabbe)' },
                    { id: 'golden_age_1843', icon: '⚔️', cls: 'text-emerald-300', ru: '1843: Золотой век (Фрейтаг)', en: '1843: Golden Age (Freytag)' },
                    { id: 'historical_1845', icon: '📜', cls: 'text-amber-300', ru: '1845: Дарго (Воронцов)', en: '1845: Dargo (Vorontsov)' },
                    { id: 'post_paris_1856', icon: '⚖️', cls: 'text-orange-300 border-orange-500/45', ru: '1856: После Парижа (4 ветви)', en: '1856: Post-Paris (4 Branches)' },
                    { id: 'baryatinsky_1857', icon: '🔥', cls: 'text-rose-300', ru: '1857: Просеки (Барятинский)', en: '1857: Clearings (Baryatinsky)' }
                  ].map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => handleApplyModPreset(pr.id)}
                      className={`px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 font-mono text-[11px] cursor-pointer transition ${pr.cls}`}
                    >
                      {pr.icon} {t(pr.ru, pr.en)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 p-3.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-3">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-orange-300">
                    {t('1. Параметры кампании и казны Байт аль-маль', '1. Campaign Metadata & Bayt al-Mal Treasury')}
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div>
                      <label className="text-stone-400 block mb-1">{t('Название сценария (RU):', 'Scenario Title (RU):')}</label>
                      <input
                        type="text"
                        value={modDraft.titleRu}
                        onChange={(e) => setModDraft((p) => ({ ...p, titleRu: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded bg-[#0c0f14] border border-stone-700 text-stone-200 font-mono text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-stone-400 block mb-1">{t('Название (EN):', 'Title (EN):')}</label>
                        <input
                          type="text"
                          value={modDraft.titleEn || ''}
                          onChange={(e) => setModDraft((p) => ({ ...p, titleEn: e.target.value }))}
                          className="w-full px-2.5 py-1.5 rounded bg-[#0c0f14] border border-stone-700 text-stone-200 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-stone-400 block mb-1">{t('ID пакета / Автор:', 'Mod ID / Author:')}</label>
                        <input
                          type="text"
                          value={modDraft.modId || ''}
                          onChange={(e) => setModDraft((p) => ({ ...p, modId: e.target.value }))}
                          className="w-full px-2.5 py-1.5 rounded bg-[#0c0f14] border border-stone-700 text-amber-300 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-stone-400 block mb-1">{t('Хронологическая метка:', 'Epoch Label:')}</label>
                        <input
                          type="text"
                          value={modDraft.yearLabel}
                          onChange={(e) =>
                            setModDraft((p) => ({
                              ...p,
                              yearLabel: e.target.value,
                              yearLabelEn: p.yearLabelEn === p.yearLabel ? e.target.value : p.yearLabelEn
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded bg-[#0c0f14] border border-stone-700 text-amber-300 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-stone-400 block mb-1">{t('Командующий РИ (4 доктрины):', 'Imperial Commander (4 Doctrines):')}</label>
                        <select
                          value={modDraft.generalIdx}
                          onChange={(e) => setModDraft((p) => ({ ...p, generalIdx: parseInt(e.target.value, 10) || 0 }))}
                          className="w-full px-2 py-1.5 rounded bg-[#0c0f14] border border-stone-700 text-stone-200 font-mono text-xs"
                        >
                          {IMPERIAL_GENERALS.map((gen, gIdx) => (
                            <option key={gen.id} value={gIdx}>
                              {t(gen.shortLabelRu, gen.shortLabelEn)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {[
                      { key: 'gunpowder', labelRu: 'Арсенал Ведено: Порох (пудов)', labelEn: 'Vedeno Central Powder (Poods)', min: 30, max: 500, step: 5 },
                      { key: 'provisions', labelRu: 'Закрома террас: Зерно (мер)', labelEn: 'Terrace Provisions (Measures)', min: 200, max: 3000, step: 50 },
                      { key: 'silver', labelRu: 'Казна Байт аль-маль (руб. серебром)', labelEn: 'Bayt al-Mal Silver (Rubles)', min: 100, max: 2500, step: 25 },
                      { key: 'authority', labelRu: 'Авторитет Диван-ханы (%)', labelEn: 'Divan-Khana Authority (%)', min: 30, max: 100, step: 2 },
                      { key: 'ottomanSupport', labelRu: 'Дипломатия Стамбула (%)', labelEn: 'Sublime Porte Support (%)', min: 5, max: 100, step: 5 }
                    ].map((res) => (
                      <div key={res.key} className="pt-0.5">
                        <div className="flex justify-between text-[11px] font-mono">
                          <span className="text-stone-300">{t(res.labelRu, res.labelEn)}</span>
                          <span className="text-amber-300 font-bold">{modDraft.resources[res.key]}</span>
                        </div>
                        <input
                          type="range"
                          min={res.min}
                          max={res.max}
                          step={res.step}
                          value={modDraft.resources[res.key]}
                          onChange={(e) =>
                            setModDraft((p) => ({
                              ...p,
                              resources: {
                                ...p.resources,
                                [res.key]: parseInt(e.target.value, 10)
                              }
                            }))
                          }
                          className="w-full accent-orange-400 cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-7 p-3.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                      {t('2. Редактор 10 наибств (DT_Naibates_1845)', '2. 10 Naibates Inspector & Editor (DT_Naibates_1845)')}
                    </h3>
                    <select
                      value={modSelectedNaibateId}
                      onChange={(e) => setModSelectedNaibateId(e.target.value)}
                      className="px-2.5 py-1.5 rounded bg-[#0c0f14] border border-emerald-500/40 text-emerald-200 font-mono text-xs max-w-full"
                    >
                      {modDraft.naibates.map((n) => (
                        <option key={n.id} value={n.id}>
                          {t(n.name, n.nameEn || n.name)} — {t(n.naibName, n.naibNameEn || n.naibName)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {activeModNaibate && (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-stone-400 block mb-1">{t('Имя наиба (RU / EN):', 'Naib Commander Name:')}</label>
                          <input
                            type="text"
                            value={t(activeModNaibate.naibName, activeModNaibate.naibNameEn || activeModNaibate.naibName)}
                            onChange={(e) =>
                              handleUpdateModNaibate(activeModNaibate.id, {
                                naibName: e.target.value,
                                naibNameEn: e.target.value
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded bg-[#0c0f14] border border-stone-700 text-stone-200 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-stone-400 block mb-1">
                            {t('Психология: Иман / Смелость / Гордыня', 'Psychology: Iman / Courage / Pride')}
                          </label>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[
                              { k: 'iman', ru: 'Иман', en: 'Iman' },
                              { k: 'courage', ru: 'Смелость', en: 'Courage' },
                              { k: 'pride', ru: 'Гордыня', en: 'Pride' }
                            ].map((tr) => (
                              <div key={tr.k} className="bg-[#0c0f14] border border-stone-800 rounded px-2 py-1">
                                <span className="text-[10px] text-stone-400 block">
                                  {t(tr.ru, tr.en)}: {activeModNaibate.traits[tr.k]}
                                </span>
                                <input
                                  type="range"
                                  min="10"
                                  max="100"
                                  value={activeModNaibate.traits[tr.k]}
                                  onChange={(e) =>
                                    handleUpdateModNaibate(activeModNaibate.id, {
                                      traits: { [tr.k]: parseInt(e.target.value, 10) }
                                    })
                                  }
                                  className="w-full accent-amber-400 cursor-pointer"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {[
                          { key: 'garrison', labelRu: 'Пеший гарнизон (штыков)', labelEn: 'Infantry Garrison', min: 300, max: 3500, step: 50 },
                          { key: 'murtazeks', labelRu: 'Конные муртазеки (сабель)', labelEn: 'Murtazek Cavalry (Sabres)', min: 100, max: 1500, step: 25 },
                          { key: 'gunpowder', labelRu: 'Пороховой погреб (пудов)', labelEn: 'Local Powder Stock (Poods)', min: 5, max: 180, step: 5 },
                          { key: 'provisions', labelRu: 'Провиант аула (мер)', labelEn: 'Local Provisions (Measures)', min: 100, max: 1200, step: 25 },
                          { key: 'terraceYield', labelRu: 'Урожайность террас (%)', labelEn: 'Terrace Yield (%)', min: 20, max: 100, step: 5 },
                          { key: 'imperialPressure', labelRu: 'Натиск войск РИ (%)', labelEn: 'Imperial Pressure (%)', min: 10, max: 96, step: 2 }
                        ].map((attr) => (
                          <div key={attr.key} className="p-2.5 rounded-lg bg-[#0c0f14] border border-stone-800">
                            <div className="flex justify-between text-[11px] font-mono mb-1">
                              <span className="text-stone-300">{t(attr.labelRu, attr.labelEn)}</span>
                              <span className="text-emerald-300 font-bold">{activeModNaibate[attr.key]}</span>
                            </div>
                            <input
                              type="range"
                              min={attr.min}
                              max={attr.max}
                              step={attr.step || 1}
                              value={activeModNaibate[attr.key]}
                              onChange={(e) =>
                                handleUpdateModNaibate(activeModNaibate.id, {
                                  [attr.key]: parseInt(e.target.value, 10)
                                })
                              }
                              className="w-full accent-emerald-400 cursor-pointer"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ВКЛАДКА 2: НАСТРОЙКА ПОСТ-КРЫМСКИХ ВЕТВЕЙ И ДИЛЕММ 1856–1859 ГГ. */}
          {builderTab === 'post_crimean' && (
            <div className="space-y-4">
              {/* Стартовая эпоха и закрепление ветви Крымского окна */}
              <div className="p-3.5 rounded-xl bg-stone-900/90 border border-orange-500/35 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-orange-300 block font-bold">
                    🧭 {t('Ветвь Крымского окна (1853–1856 → 1856–1859)', 'Crimean Window Branch (1853–1856 → 1856–1859)')}
                  </label>
                  <select
                    value={postCfg.startingBranchMode}
                    onChange={(e) => updatePostCrimean({ startingBranchMode: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded bg-[#0c0f14] border border-orange-500/40 text-amber-100 font-mono text-xs"
                  >
                    <option value="player_choice">
                      {t('Выбор игрока в Ходы 7–8 (Каноническая развилка)', 'Player Choice on Turns 7–8 (Canonical Crossroads)')}
                    </option>
                    {POST_CRIMEAN_BRANCH_IDS.map((id) => {
                      const leg = POST_CRIMEAN_LEGACIES[id];
                      return (
                        <option key={id} value={id}>
                          {leg.icon} {t(leg.shortRu, leg.shortEn)} — {t(leg.titleRu, leg.titleEn)}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-lg bg-[#0c0f14] border border-stone-800 p-2.5">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(postCfg.startInPostCrimeanEra)}
                      onChange={(e) => updatePostCrimean({ startInPostCrimeanEra: e.target.checked })}
                      className="mt-0.5 accent-orange-400 cursor-pointer"
                    />
                    <span className="text-[11.5px] text-stone-200 leading-snug">
                      <strong className="text-amber-200 block">
                        {t('Старт сразу в пост-крымской эпохе (1856–1859 гг.)', 'Start Directly in Post-Crimean Era (1856–1859)')}
                      </strong>
                      {t(
                        'Активирует наследие выбранной ветви, 6-линейные винтовки и просеки кн. Барятинского уже с Хода 1.',
                        'Activates the selected branch legacy, 6-line Minié rifles, and Prince Baryatinsky’s clearings from Turn 1.'
                      )}
                    </span>
                  </label>
                </div>
              </div>

              {/* Тонкая настройка модификаторов каждой из 4 пост-крымских ветвей */}
              <div className="p-3.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-amber-300">
                    ⚖️ {t('Тонкая настройка 4 пост-крымских ветвей (1856–1859)', 'Fine-Tune All 4 Post-Crimean Branches (1856–1859)')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => resetBranchToCanon(selectedBranchId)}
                    className="px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-300 font-mono text-[10.5px] cursor-pointer"
                  >
                    ↺ {t('Сбросить ветвь к канону', 'Reset Branch to Canon')}
                  </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                  {POST_CRIMEAN_BRANCH_IDS.map((id) => {
                    const leg = POST_CRIMEAN_LEGACIES[id];
                    const bForecast = balancePreview.branches.find((b) => b.id === id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedBranchId(id)}
                        className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                          selectedBranchId === id
                            ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                            : 'bg-[#0c0f14] hover:bg-stone-800 border-stone-800 text-stone-300'
                        }`}
                      >
                        <div className="font-serif font-bold text-[11px] truncate">
                          {leg.icon} {t(leg.shortRu, leg.shortEn)}
                        </div>
                        <div className="text-[10px] font-mono text-emerald-300 mt-0.5">
                          {t('Выжив.:', 'Surv.:')} {bForecast?.masterSurvivalPct}%
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="text-[11px] text-stone-300 bg-[#0c0f14] border border-stone-800 rounded-lg px-3 py-2 leading-snug">
                  <strong className="text-amber-200">
                    {activeBranchLegacy.icon} {t(activeBranchLegacy.titleRu, activeBranchLegacy.titleEn)}:
                  </strong>{' '}
                  {t(activeBranchLegacy.descRu, activeBranchLegacy.descEn)}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  {[
                    { key: 'powderDelta', ru: 'Порох / ход (пуд.)', en: 'Powder / Turn (poods)', min: -20, max: 25, step: 1 },
                    { key: 'provisionsHeldDelta', ru: 'Провиант Шали / ход', en: 'Shali Grain / Turn', min: -100, max: 140, step: 5 },
                    { key: 'strikePressurePctDelta', ru: 'Удар Барятинского (%)', en: 'Baryatinsky Strike (%)', min: -22, max: 18, step: 1 },
                    { key: 'clearingPenaltyMult', ru: 'Множитель просек Шали', en: 'Clearing Drain Mult', min: 0.5, max: 1.5, step: 0.05 },
                    { key: 'stressDelta', ru: 'Стресс Имама / ход', en: 'Leader Stress / Turn', min: -14, max: 14, step: 1 },
                    { key: 'frictionDelta', ru: 'Трения наибов / ход', en: 'Naib Friction / Turn', min: -10, max: 14, step: 1 }
                  ].map((sl) => {
                    const val = activeBranchOv[sl.key] ?? 0;
                    return (
                      <div key={sl.key} className="p-2.5 rounded-lg bg-[#0c0f14] border border-stone-800">
                        <div className="flex justify-between text-[11px] font-mono mb-1">
                          <span className="text-stone-300">{t(sl.ru, sl.en)}</span>
                          <span className="text-amber-300 font-bold">
                            {sl.key === 'clearingPenaltyMult'
                              ? `×${Number(val).toFixed(2)}`
                              : `${val > 0 ? '+' : ''}${val}`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={sl.min}
                          max={sl.max}
                          step={sl.step}
                          value={val}
                          onChange={(e) =>
                            updateBranchOverride(
                              selectedBranchId,
                              sl.key,
                              sl.key === 'clearingPenaltyMult'
                                ? parseFloat(e.target.value)
                                : parseInt(e.target.value, 10)
                            )
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Расписание кризисов Акта V (1856–1859) и конструктор дилемм сообщества */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 p-3.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2.5">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-sky-300">
                    📅 {t('Кризисы Акта V (1856–1859)', 'Act V Historical Crises (1856–1859)')}
                  </h3>
                  <div className="space-y-2 text-xs">
                    {POST_CRIMEAN_ACT5_CRISES.map((cr) => {
                      const ov = postCfg.crisisOverrides[cr.id] || { enabled: true, unlockTurn: cr.defaultTurn };
                      return (
                        <div
                          key={cr.id}
                          className="p-2.5 rounded-lg bg-[#0c0f14] border border-stone-800 flex items-center justify-between gap-2"
                        >
                          <label className="flex items-start gap-2 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              checked={ov.enabled !== false}
                              onChange={(e) =>
                                updatePostCrimean((cur) => ({
                                  ...cur,
                                  crisisOverrides: {
                                    ...cur.crisisOverrides,
                                    [cr.id]: { ...ov, enabled: e.target.checked }
                                  }
                                }))
                              }
                              className="mt-0.5 accent-sky-400 cursor-pointer shrink-0"
                            />
                            <span className="min-w-0">
                              <span className="text-[11px] font-bold text-stone-200 block leading-snug">
                                {t(cr.labelRu, cr.labelEn)}
                              </span>
                              <span className="text-[10px] font-mono text-stone-400">
                                {t(cr.yearRu, cr.yearEn)}
                              </span>
                            </span>
                          </label>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[10px] font-mono text-stone-400">{t('Ход', 'Turn')}</span>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={ov.unlockTurn}
                              disabled={ov.enabled === false}
                              onChange={(e) =>
                                updatePostCrimean((cur) => ({
                                  ...cur,
                                  crisisOverrides: {
                                    ...cur.crisisOverrides,
                                    [cr.id]: {
                                      ...ov,
                                      unlockTurn: Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1))
                                    }
                                  }
                                }))
                              }
                              className="w-12 px-1.5 py-0.5 rounded bg-stone-900 border border-stone-700 text-sky-300 font-mono text-xs text-center disabled:opacity-40"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-7 p-3.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-emerald-300">
                      ✍️ {t('Пользовательские дилеммы 1856–1859 гг.', 'Custom Post-Crimean Dilemmas (1856–1859)')}
                    </h3>
                    <button
                      type="button"
                      onClick={handleAddCustomDilemma}
                      disabled={postCfg.customDilemmas.length >= 6}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 font-mono text-[11px] font-bold cursor-pointer disabled:opacity-40"
                    >
                      + {t('Добавить дилемму 1856–1859', 'Add 1856–1859 Dilemma')}
                    </button>
                  </div>

                  {postCfg.customDilemmas.length === 0 ? (
                    <div className="p-3 rounded-lg bg-[#0c0f14] border border-dashed border-stone-700 text-[11px] text-stone-400">
                      {t(
                        'Пока нет пользовательских дилемм. Нажмите «+ Добавить дилемму 1856–1859», чтобы встроить своё событие Диван-ханы с двумя вариантами выбора и привязкой к ветви.',
                        'No custom dilemmas yet. Click “+ Add 1856–1859 Dilemma” to inject your own Divan-Khana event with two choices and branch conditions.'
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                      {postCfg.customDilemmas.map((dil, idx) => (
                        <div
                          key={dil.id}
                          className="p-2.5 rounded-lg bg-[#0c0f14] border border-emerald-500/30 space-y-2 text-[11px]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-mono font-bold text-emerald-300">
                              #{idx + 1} • {dil.id}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={dil.branchCondition}
                                onChange={(e) => handleUpdateDilemma(idx, { branchCondition: e.target.value })}
                                className="px-1.5 py-0.5 rounded bg-stone-900 border border-stone-700 text-amber-200 font-mono text-[10px]"
                              >
                                <option value="any">{t('Любая ветвь', 'Any Branch')}</option>
                                {POST_CRIMEAN_BRANCH_IDS.map((bid) => (
                                  <option key={bid} value={bid}>
                                    {POST_CRIMEAN_LEGACIES[bid].icon}{' '}
                                    {t(POST_CRIMEAN_LEGACIES[bid].shortRu, POST_CRIMEAN_LEGACIES[bid].shortEn)}
                                  </option>
                                ))}
                              </select>
                              <label className="flex items-center gap-1 text-[10px] font-mono text-stone-400">
                                {t('Ход', 'Turn')}
                                <input
                                  type="number"
                                  min={1}
                                  max={20}
                                  value={dil.unlockTurn}
                                  onChange={(e) =>
                                    handleUpdateDilemma(idx, {
                                      unlockTurn: Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1))
                                    })
                                  }
                                  className="w-11 px-1 py-0.5 rounded bg-stone-900 border border-stone-700 text-emerald-300 text-center"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => handleRemoveDilemma(idx)}
                                className="px-1.5 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 font-mono text-[10px] cursor-pointer"
                              >
                                ✕
                              </button>
                            </div>
                          </div>

                          <input
                            type="text"
                            value={t(dil.titleRu, dil.titleEn)}
                            onChange={(e) =>
                              handleUpdateDilemma(idx, {
                                titleRu: e.target.value,
                                titleEn: e.target.value
                              })
                            }
                            placeholder={t('Заголовок дилеммы...', 'Dilemma headline...')}
                            className="w-full px-2 py-1 rounded bg-stone-900 border border-stone-700 text-stone-100 font-serif font-bold text-xs"
                          />

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {['optionA', 'optionB'].map((optKey, oIdx) => {
                              const opt = dil[optKey];
                              return (
                                <div key={optKey} className="p-2 rounded bg-stone-950 border border-stone-800 space-y-1.5">
                                  <div className="text-[10px] font-mono text-amber-300 font-bold">
                                    {oIdx === 0 ? t('Вариант А', 'Option A') : t('Вариант Б', 'Option B')}
                                  </div>
                                  <input
                                    type="text"
                                    value={t(opt.labelRu, opt.labelEn)}
                                    onChange={(e) =>
                                      handleUpdateDilemmaOpt(idx, optKey, {
                                        labelRu: e.target.value,
                                        labelEn: e.target.value
                                      })
                                    }
                                    className="w-full px-1.5 py-1 rounded bg-stone-900 border border-stone-700 text-stone-200 text-[10.5px]"
                                  />
                                  <div className="grid grid-cols-3 gap-1 text-[10px] font-mono">
                                    {[
                                      { k: 'powderDelta', ru: 'Порох', en: 'Powd.' },
                                      { k: 'silverDelta', ru: 'Казна', en: 'Silv.' },
                                      { k: 'pressureDelta', ru: 'Натиск', en: 'Press.' }
                                    ].map((fld) => (
                                      <label key={fld.k} className="block text-stone-400">
                                        {t(fld.ru, fld.en)}
                                        <input
                                          type="number"
                                          value={opt[fld.k]}
                                          onChange={(e) =>
                                            handleUpdateDilemmaOpt(idx, optKey, {
                                              [fld.k]: parseInt(e.target.value, 10) || 0
                                            })
                                          }
                                          className="w-full mt-0.5 px-1 py-0.5 rounded bg-stone-900 border border-stone-700 text-amber-200"
                                        />
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ВКЛАДКА 3: ЖИВОЙ ПРЕДПРОСМОТР БАЛАНСА МОДА ПО 4 ВЕТВЯМ */}
          {builderTab === 'balance' && (
            <div className="space-y-4">
              <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${healthBadgeTone}`}>
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs sm:text-sm font-serif font-extrabold">
                    {t(balancePreview.verdictRu, balancePreview.verdictEn)}
                  </div>
                  <p className="text-[11px] opacity-90 leading-snug">
                    {t(balancePreview.adviceRu, balancePreview.adviceEn)}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono text-xs">
                  <div className="text-center px-2.5 py-1 rounded-lg bg-black/30">
                    <div className="text-[9.5px] opacity-80">{t('ИНДЕКС', 'SCORE')}</div>
                    <div className="text-base font-extrabold">{balancePreview.healthScore}/100</div>
                  </div>
                  <div className="text-center px-2.5 py-1 rounded-lg bg-black/30">
                    <div className="text-[9.5px] opacity-80">{t('РАЗБРОС 4 ВЕТВЕЙ', '4-BRANCH SPREAD')}</div>
                    <div className="text-base font-extrabold">{balancePreview.branchSpreadPct}%</div>
                  </div>
                </div>
              </div>

              {/* 4 карточки ветвей с визуальными шкалами выживаемости */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {balancePreview.branches.map((br) => {
                  const deltaSign = br.masterDeltaVsCanon > 0 ? '+' : '';
                  const tierCls =
                    br.tier === 'balanced'
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                      : br.tier === 'hardcore'
                      ? 'bg-orange-500/20 text-orange-200 border-orange-400/50'
                      : br.tier === 'extreme'
                      ? 'bg-rose-500/20 text-rose-200 border-rose-400/50'
                      : 'bg-sky-500/20 text-sky-200 border-sky-400/50';
                  return (
                    <div
                      key={br.id}
                      className={`p-3.5 rounded-xl bg-stone-900/95 border space-y-2.5 ${
                        br.isSelectedDefault ? 'border-amber-400 ring-1 ring-amber-400/40' : 'border-stone-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-serif font-extrabold text-stone-100 text-xs sm:text-sm leading-tight">
                            {br.icon} {t(br.labelRu, br.labelEn)}
                          </div>
                          {br.isSelectedDefault && (
                            <span className="inline-block mt-0.5 text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/40">
                              ★ {t('Стартовая ветвь мода', 'Mod Starting Branch')}
                            </span>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border shrink-0 ${tierCls}`}>
                          {t(br.tierLabelRu, br.tierLabelEn)}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-[11px] font-mono">
                        <div>
                          <div className="flex justify-between mb-0.5">
                            <span className="text-stone-300">{t('Выживаемость (Мастер ИИ):', 'Master AI Survival:')}</span>
                            <span className="font-bold text-emerald-300">
                              {br.masterSurvivalPct}%{' '}
                              <span className={br.masterDeltaVsCanon >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                ({deltaSign}
                                {br.masterDeltaVsCanon}%)
                              </span>
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-stone-950 overflow-hidden border border-stone-800">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-200"
                              style={{ width: `${Math.min(100, Math.max(4, br.masterSurvivalPct))}%` }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between mb-0.5">
                            <span className="text-stone-400">{t('Выживаемость (Военный ИИ):', 'Military AI Survival:')}</span>
                            <span className="text-sky-300 font-bold">{br.militarySurvivalPct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-stone-950 overflow-hidden border border-stone-800">
                            <div
                              className="h-full bg-sky-400 transition-all duration-200"
                              style={{ width: `${Math.min(100, Math.max(3, br.militarySurvivalPct))}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 pt-1 text-center font-mono text-[10px]">
                        <div className="rounded bg-[#0c0f14] border border-stone-800 py-1 px-1">
                          <div className="text-stone-400">{t('Порох T20', 'Powd. T20')}</div>
                          <div className="text-amber-300 font-bold">{br.powderT20}</div>
                        </div>
                        <div className="rounded bg-[#0c0f14] border border-stone-800 py-1 px-1">
                          <div className="text-stone-400">{t('Осады', 'Sieges')}</div>
                          <div className="text-rose-300 font-bold">{br.siegesT20}</div>
                        </div>
                        <div className="rounded bg-[#0c0f14] border border-stone-800 py-1 px-1">
                          <div className="text-stone-400">{t('Стресс', 'Stress')}</div>
                          <div className="text-orange-300 font-bold">{br.stressT20}%</div>
                        </div>
                        <div className="rounded bg-[#0c0f14] border border-stone-800 py-1 px-1">
                          <div className="text-stone-400">{t('Зульмат', 'Zulmat')}</div>
                          <div className="text-purple-300 font-bold">{br.zulmatPct}%</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3 rounded-xl bg-[#0c0f14] border border-stone-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-300">
                <span>
                  {t('Активных кризисов Акта V:', 'Active Act V Crises:')} <strong className="text-sky-300">{balancePreview.activeAct5Count}/4</strong> •{' '}
                  {t('Дилемм сообщества:', 'Community Dilemmas:')} <strong className="text-emerald-300">{balancePreview.customDilemmasCount}</strong> •{' '}
                  {t('Осад на старте:', 'Starting Sieges:')} <strong className="text-rose-300">{balancePreview.siegesAtStart}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setBuilderTab('post_crimean')}
                  className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 font-bold cursor-pointer"
                >
                  ⚙️ {t('Подкрутить ветви 1856–1859', 'Tune 1856–1859 Branches')}
                </button>
              </div>
            </div>
          )}

          {/* ВКЛАДКА 4: ЭКСПОРТ И ИМПОРТ СЦЕНАРИЕВ СООБЩЕСТВА (.imamat-mod.json) */}
          {builderTab === 'package' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-stone-900/90 border border-amber-500/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-amber-300 font-bold">
                      📤 {t('Экспорт пакета сообщества (.imamat-mod.json)', 'Export Community Mod Package (.imamat-mod.json)')}
                    </h3>
                    <p className="text-[11px] text-stone-400">
                      {t('Файл:', 'File:')} <code className="text-emerald-300">{packagePreview.filename}</code> •{' '}
                      {t('Схема:', 'Schema:')} <code className="text-amber-200">{packagePreview.payload.schemaVersion}</code>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCopyJsonToClipboard}
                      className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-200 font-mono text-xs font-bold cursor-pointer"
                    >
                      {copyFeedback ? t('✓ Скопировано', '✓ Copied') : t('📋 Копировать JSON', '📋 Copy JSON')}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCustomModJson}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-mono text-xs font-bold cursor-pointer"
                    >
                      ⬇️ {t('Скачать .imamat-mod.json', 'Download .imamat-mod.json')}
                    </button>
                  </div>
                </div>
                <pre className="p-2.5 rounded-lg bg-[#07090c] border border-stone-800 text-amber-200/90 font-mono text-[10px] max-h-40 overflow-auto whitespace-pre-wrap break-all">
                  {packagePreview.json.slice(0, 1400)}
                  {packagePreview.json.length > 1400 ? `\n... (${packagePreview.json.length} bytes total)` : ''}
                </pre>
              </div>

              <div className="p-3.5 rounded-xl bg-[#0c0f14] border border-sky-500/35 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-sky-300 font-bold">
                    📥 {t('Импорт сценария сообщества (.imamat-mod.json или legacy v1 JSON):', 'Import Community Scenario (.imamat-mod.json or legacy v1 JSON):')}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".imamat-mod.json,.json,application/json"
                      onChange={handleFileImportChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 font-mono text-xs font-bold cursor-pointer"
                    >
                      📁 {t('Выбрать .imamat-mod.json', 'Choose .imamat-mod.json')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleImportCustomModJson()}
                      className="px-3 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 font-mono text-xs font-bold cursor-pointer"
                    >
                      📂 {t('Загрузить JSON в конструктор', 'Load JSON into Builder')}
                    </button>
                  </div>
                </div>
                <textarea
                  rows={5}
                  value={modImportJsonText}
                  onChange={(e) => setModImportJsonText(e.target.value)}
                  placeholder='{"schemaVersion": "ImamatCommunityMod_v2", "format": "imamat-mod", "modId": "Mod_1856_PostParis_Crossroads", ...}'
                  className="w-full p-2.5 rounded-lg bg-[#07090c] border border-stone-800 text-emerald-300 font-mono text-[11px]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Фиксированный нижний футер с главными действиями */}
        <div className="shrink-0 p-3 sm:p-3.5 border-t border-stone-800 bg-[#171c26] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="text-[10.5px] font-mono text-stone-400">
            {t(
              `Стартовая ветвь: ${
                postCfg.startingBranchMode === 'player_choice'
                  ? 'выбор игрока (ходы 7–8)'
                  : POST_CRIMEAN_LEGACIES[postCfg.startingBranchMode]?.shortRu
              } • Дилемм: ${postCfg.customDilemmas.length}`,
              `Starting Branch: ${
                postCfg.startingBranchMode === 'player_choice'
                  ? 'player choice (turns 7–8)'
                  : POST_CRIMEAN_LEGACIES[postCfg.startingBranchMode]?.shortEn
              } • Dilemmas: ${postCfg.customDilemmas.length}`
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCustomModJson}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-mono text-xs font-bold cursor-pointer"
            >
              ⬇️ {t('Экспорт .imamat-mod.json', 'Export .imamat-mod.json')}
            </button>
            <button
              type="button"
              onClick={handleApplyCustomModScenario}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-mono text-xs font-extrabold cursor-pointer shadow"
            >
              ▶ {t('Применить сценарий в игру', 'Apply Scenario to Live Game')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
