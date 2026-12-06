// Чистые генераторы экспортных артефактов Диван-ханы (Грамота Шамиля HTML, SRT/EDL трейлера,
// Анонс Steam Community MD/BBCode, Дипломатический фирман MD) + единый безопасный загрузчик Blob.

export function downloadTextArtifact(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

export function buildCommanderSealHtml({ lang = 'ru', seal, general, historyLength = 1 }) {
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <title>Грамота Диван-ханы с печатью Имама Шамиля — ${seal.sealHash}</title>
  <style>
    body { background: #090c12; color: #f5f5f4; font-family: Georgia, serif; padding: 32px; display: flex; justify-content: center; }
    .scroll-card { max-width: 820px; width: 100%; background: linear-gradient(145deg, #131822, #0d1118); border: 2px solid #d97706; border-radius: 18px; padding: 32px; box-shadow: 0 24px 60px rgba(0,0,0,0.85); }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 6px; background: rgba(245,158,11,0.18); border: 1px solid #f59e0b; color: #fcd34d; font-size: 11px; font-weight: bold; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0; }
    .box { background: #090c12; border: 1px solid #27272a; border-radius: 10px; padding: 12px; }
    .seal-wrap { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-top: 24px; padding-top: 20px; border-top: 1px solid #27272a; }
  </style>
</head>
<body>
  <div class="scroll-card">
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
      <span class="badge mono">DIVAN-KHANA OFFICIAL COMMANDER'S DIPLOMA • 1261 AH / 1845 AD</span>
      <span class="mono" style="font-size:12px; color:#34d399;">HASH: ${seal.sealHash}</span>
    </div>
    <h1 style="color:#fcd34d; margin: 16px 0 6px; font-size: 26px;">📜 Именная Грамота Государственного Совета Диван-ханы</h1>
    <p style="color:#a8a29e; margin: 0 0 18px; font-size: 14px;">Выдана во славу обороны горных твердынь Дагестана и Чечни • Столица Дарго-Ведено</p>
    <div style="background:#0b0f17; border:1px solid rgba(16,185,129,0.4); border-radius:12px; padding:16px;">
      <div class="mono" style="font-size:11px; color:#6ee7b7; text-transform:uppercase;">Присвоенный полководческий ранг / Awarded Commander Rank:</div>
      <div style="font-size:20px; font-weight:bold; color:#ecfdf5; margin-top:4px;">🏆 ${seal.rankRu}</div>
      <div style="font-size:14px; color:#a7f3d0; margin-top:2px;">${seal.rankEn}</div>
      <div class="mono" style="font-size:12px; color:#fcd34d; margin-top:8px;">★ Награда Кодекса Низамов: ${seal.medalRu} (${seal.medalEn})</div>
    </div>
    <div class="grid mono">
      <div class="box"><div style="font-size:11px; color:#9ca3af;">Ходов летописи</div><div style="font-size:18px; font-weight:bold; color:#fcd34d;">${historyLength}</div></div>
      <div class="box"><div style="font-size:11px; color:#9ca3af;">Индекс устойчивости</div><div style="font-size:18px; font-weight:bold; color:#34d399;">${seal.lastSnap.victoryScore}%</div></div>
      <div class="box"><div style="font-size:11px; color:#9ca3af;">Порох (Ведено + Округа)</div><div style="font-size:18px; font-weight:bold; color:#38bdf8;">${seal.lastSnap.vedenoPowder + seal.lastSnap.regionalPowder} пуд.</div></div>
      <div class="box"><div style="font-size:11px; color:#9ca3af;">Стресс Имама / Осады</div><div style="font-size:18px; font-weight:bold; color:#fb7185;">${seal.lastSnap.totalStress}% (${seal.lastSnap.siegesCount} осад)</div></div>
    </div>
    <div class="seal-wrap">
      <div>
        <div class="mono" style="font-size:12px; color:#d6d3d1;">Противостоящая доктрина РИ: <strong>${general.name} (${general.nameEn})</strong></div>
        <div class="mono" style="font-size:11px; color:#9ca3af; margin-top:4px;">Скреплено восьмиугольным серебряным перстнем Имама Шамиля и хроникой Мухаммед-Тахира аль-Карахи</div>
      </div>
      <svg width="110" height="110" viewBox="0 0 120 120">
        <polygon points="38,6 82,6 114,38 114,82 82,114 38,114 6,82 6,38" fill="#1c1917" stroke="#f59e0b" stroke-width="3.5"/>
        <polygon points="42,13 78,13 107,42 107,78 78,107 42,107 13,78 13,42" fill="none" stroke="#fcd34d" stroke-width="1.2" stroke-dasharray="3,2"/>
        <text x="60" y="46" text-anchor="middle" fill="#fcd34d" font-size="13" font-weight="bold">عَبْدُهُ شَامِيل</text>
        <text x="60" y="66" text-anchor="middle" fill="#e7e5e4" font-size="9" font-family="monospace">SHAMIL SEAL</text>
        <text x="60" y="82" text-anchor="middle" fill="#34d399" font-size="9" font-family="monospace">1255 AH</text>
      </svg>
    </div>
  </div>
</body>
</html>`;
}

export function buildTrailerSrt(shots = [], targetLang = 'ru') {
  const srtTimecodes = [
    ['00:00:00,000', '00:00:10,000'],
    ['00:00:10,000', '00:00:20,000'],
    ['00:00:20,000', '00:00:32,000'],
    ['00:00:32,000', '00:00:44,000'],
    ['00:00:44,000', '00:00:52,000'],
    ['00:00:52,000', '00:01:00,000']
  ];
  return shots
    .map((s, idx) => {
      const [tIn, tOut] = srtTimecodes[idx] || ['00:00:00,000', '00:00:10,000'];
      const vo = targetLang === 'en' ? s.voiceoverEn : s.voiceoverRu;
      const title = targetLang === 'en' ? s.titleEn : s.titleRu;
      return `${idx + 1}\n${tIn} --> ${tOut}\n${vo}\n[${title}]\n`;
    })
    .join('\n');
}

export function buildTrailerEdl(shots = []) {
  const edlSpans = [
    ['01:00:00:00', '01:00:10:00', '00:00:00:00', '00:00:10:00'],
    ['01:00:10:00', '01:00:20:00', '00:00:10:00', '00:00:20:00'],
    ['01:00:20:00', '01:00:32:00', '00:00:20:00', '00:00:32:00'],
    ['01:00:32:00', '01:00:44:00', '00:00:32:00', '00:00:44:00'],
    ['01:00:44:00', '01:00:52:00', '00:00:44:00', '00:00:52:00'],
    ['01:00:52:00', '01:01:00:00', '00:00:52:00', '00:01:00:00']
  ];
  const lines = ['TITLE: IMAMAT_DIVAN_KHANA_STEAM_TRAILER_60S', 'FCM: NON-DROP FRAME', ''];
  shots.forEach((s, idx) => {
    const [srcIn, srcOut, recIn, recOut] = edlSpans[idx] || edlSpans[0];
    const eventNum = String(idx + 1).padStart(3, '0');
    const reel = `SHOT_0${idx + 1}`;
    lines.push(`${eventNum}  ${reel}  V     C        ${srcIn} ${srcOut} ${recIn} ${recOut}`);
    lines.push(`* FROM CLIP NAME: LS_SteamTrailer_Shot0${idx + 1}.exr`);
    lines.push(`* COMMENT: LENS: ${s.cameraLens} | ACTOR: ${s.ue5ActorRef}`);
    lines.push(`* AUDIO_TRACK_CUE: ${s.audioLayerEn}`);
    lines.push(`* SUBTITLE_RU: ${s.voiceoverRu}`);
    lines.push(`* SUBTITLE_EN: ${s.voiceoverEn}`);
    lines.push('');
  });
  return lines.join('\n');
}

export function buildSteamAnnouncementMd({
  turn = 1,
  victoryScore = 75,
  controlledCount = 8,
  gunpowder = 180,
  activeDoctrineObj,
  sealSummary,
  shots = []
}) {
  return [
    `# 🦅 ИМАМАТ: ДИВАН-ХАНА (1845) — Пресс-релиз и Анонс сообщества Steam / Steam Community Announcement`,
    ``,
    `* **Версия билда / Build Version:** \`Vertical Slice v2.7 (3 Tactical 3D Arenas • 5 Trials • 4 Crimean Branches • Studio Audio 5.1)\``,
    `* **Текущая кампания / Active Campaign:** Ход ${turn}/20 • Очки Победы $S_{\\text{win}} = ${victoryScore}/100$ • Свободных наибств: ${controlledCount}/10 • Порох Ведено: ${gunpowder} пуд.`,
    `* **Доктрина ИИ Отдельного Кавказского корпуса / Active Imperial AI Doctrine:** ${activeDoctrineObj.name} (${activeDoctrineObj.doctrineName}) / ${activeDoctrineObj.nameEn} (${activeDoctrineObj.doctrineNameEn})`,
    `* **Криптографический штамп грамоты Шамиля / Octagonal Signet Hash:** \`${sealSummary.sealHash}\` (${sealSummary.rankRu} / ${sealSummary.rankEn})`,
    ``,
    `---`,
    ``,
    `## 🇷🇺 ЧАСТЬ I: Анонс для Steam Events & Announcements (Русская версия + BBCode)`,
    ``,
    `[h1]ИМАМАТ: ДИВАН-ХАНА — Асимметричная гранд-стратегия и безгексовый 3D-варгейм (Vertical Slice v2.7)[/h1]`,
    `[b]Ведено, 1845 год.[/b] На дубовом столе государственного совета Диван-ханы разложены карты 10 горных наибств Дагестана и Чечни, перья казначея Хаджиясула и бронзовые циркули главного инженера Хаджи-Юсуфа Сафарова.`,
    ``,
    `[h2]Ключевые особенности Vertical Slice v2.7:[/h2]`,
    `[list]`,
    `[*] [b]Непрямое командование и 4 пост-крымские ветви (1853–1859):[/b] Каждый указ проходит через логистическую формулу повиновения наиба $P_{\\text{exec}} \\in [5\\%, 98\\%]$, а решения Крымского окна определяют финал кампании.`,
    `[*] [b]Три тактические 3D-арены (20 SRTM):[/b] 3D-разрез ущелья Милютина, Буковый лес Ичкерии (18 газырей) и новая 3D-арена [b]Верхний Гуниб (1859 • 2350 м)[/b] с 1-клик повторами залпов и карточкой разбора [b]FTacticalBattleResult[/b].`,
    `[*] [b]Режим «5 Исторических Испытаний» и Mod Builder 2.0:[/b] 5 коротких сценариев на медали S/A/B/C + редактор сценариев сообщества [b].imamat-mod.json[/b] с живым балансом по 24 000 симуляций Monte Carlo.`,
    `[*] [b]Студийный Звук 5.1 (33 CC0 + 3D HRTF) и авто-профили 60 FPS:[/b] 24 студийных фоли, 6 природных петель Кавказа, 3 нейтральных оркестровых стема и переключение 3D-качества (Авто / Ультра / Средняя / Мобильная).`,
    `[/list]`,
    ``,
    `---`,
    ``,
    `## 🇬🇧 PART II: Steam Community Announcement & Press Release (English Version + BBCode)`,
    ``,
    `[h1]IMAMAT: DIVAN-KHANA — Asymmetric Grand Strategy & Hexless 3D Wargame (Vertical Slice v2.7)[/h1]`,
    `[b]Vedeno, 1845.[/b] Across the oak command table of the Divan-Khana state council lie topographic maps of 10 mountain Naibates across Dagestan and Chechnya, alongside the brass dividers of chief military engineer Hajji-Yusuf Safarov.`,
    ``,
    `[h2]Key Highlights of Vertical Slice v2.7:[/h2]`,
    `[list]`,
    `[*] [b]Indirect Command & 4 Post-Crimean Branches (1853–1859):[/b] Every sealed dispatch is governed by the Naib obedience logistic equation $P_{\\text{exec}} \\in [5\\%, 98\\%]$, while Crimean War directives reshape the 1856–1859 endgame.`,
    `[*] [b]3 Tactical 3D Arenas (20 SRTM):[/b] Col. Milyutin's Gorge Cutaway, Ichkeria Beech Forest (18 chest gazyrs), and the new [b]Upper Gunib Plateau (1859 • 2,350m)[/b] with 1-click 3D volley replays & [b]FTacticalBattleResult[/b] debriefs.`,
    `[*] [b]5 Historical Trials & Mod Builder 2.0:[/b] Quick-play S/A/B/C medal trials plus [b].imamat-mod.json[/b] community modding backed by 24,000 Monte Carlo campaigns.`,
    `[*] [b]Studio Audio Engine 5.1 (33 CC0 + 3D HRTF) & 60 FPS Quality Profiles:[/b] Real studio combat foley, Caucasus nature ambience, orchestral stems & live WebGL2 Auto/Ultra/Balanced/Mobile scaling.`,
    `[/list]`,
    ``,
    `---`,
    ``,
    `### 📊 Сводка 60-секундной раскадровки трейлера / 60s Trailer Shot Breakdown`,
    ...shots.map(
      (s) => `- **${s.code} (${s.timecode}) — ${s.titleRu} / ${s.titleEn}:** \`${s.cameraLens}\` • Actor: \`${s.ue5ActorRef}\``
    ),
    ``
  ].join('\n');
}

export function buildDiplomaticDispatchMd({ dispatch, preview, sealSummary }) {
  return [
    `# 📜 ДИПЛОМАТИЧЕСКАЯ ДЕПЕША ДИВАН-ХАНЫ (${dispatch.year}) / DIVAN-KHANA DIPLOMATIC FIRMAN`,
    ``,
    `* **Адресат / Recipient:** ${dispatch.recipientRu} / ${dispatch.recipientEn}`,
    `* **Маршрут доставки / Courier Route:** ${dispatch.routeRu} / ${dispatch.routeEn}`,
    `* **Архивный шифр первоисточника / Archival Cipher:** \`${dispatch.archiveCipher}\``,
    `* **Арабский титул / Arabic Incipit:** ${dispatch.arabicHeader}`,
    `* **Расчётная вероятность прорыва блокады $P_{\\text{dip}}$:** \`${preview.chance}%\` (Эскорт: +${preview.escortBonus}%, Протокол: ${preview.toneBonus >= 0 ? '+' : ''}${preview.toneBonus}%)`,
    `* **Криптографический оттиск восьмиугольной печати Шамиля:** \`${sealSummary.sealHash}\``,
    ``,
    `---`,
    ``,
    `## 🇷🇺 Текст дипломатической грамоты (Русский перевод)`,
    `> ${dispatch.excerptRu}`,
    ``,
    `**Стратегический эффект:** ${dispatch.effectSummaryRu}`,
    ``,
    `## 🇬🇧 Diplomatic Dispatch Text (English Translation)`,
    `> ${dispatch.excerptEn}`,
    ``,
    `**Strategic Effect:** ${dispatch.effectSummaryEn}`,
    ``
  ].join('\n');
}
