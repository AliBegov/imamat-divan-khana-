// Движок 2D-компоновки, анти-наложения и адаптивной читаемости подписей поверх 3D-карты Кавказа:
// 1. Строгий приоритетный порядок (выбранный объект/осада -> отряды/угроза РИ -> аулы -> ориентиры);
// 2. Двумерный спиральный поиск свободной позиции (вертикальный + горизонтальный сдвиг) с защитой верхнего HUD;
// 3. Сохранение координат исходного 3D-якоря (anchorX/anchorY) для отрисовки тонкой выносной линии при сдвиге;
// 4. Адаптивное сокращение длинных подписей на узких мобильных экранах + dirty-сигнатура (без лишних ре-рендеров).

export const LABEL_DENSITY_MODES = ['smart', 'all', 'minimal'];

export function cycleLabelDensityMode(current = 'smart') {
  const idx = LABEL_DENSITY_MODES.indexOf(current);
  return LABEL_DENSITY_MODES[(idx + 1) % LABEL_DENSITY_MODES.length];
}

export function getLabelDensityMeta(mode = 'smart') {
  if (mode === 'all') {
    return {
      id: 'all',
      shortRu: 'Все',
      shortEn: 'All',
      labelRu: '🏷️ Все ярлыки',
      labelEn: '🏷️ All Labels'
    };
  }
  if (mode === 'minimal') {
    return {
      id: 'minimal',
      shortRu: 'Штаб',
      shortEn: 'Clean',
      labelRu: '🏷️ Чистая карта',
      labelEn: '🏷️ Clean Map'
    };
  }
  return {
    id: 'smart',
    shortRu: 'Умный LOD',
    shortEn: 'Smart LOD',
    labelRu: '🏷️ Умный LOD',
    labelEn: '🏷️ Smart LOD'
  };
}

/**
 * Компактно сокращает длинную подпись на узком экране (например, убирает титул «Кн. М. С.» и лишние скобки),
 * сохраняя ключевую тактическую информацию (командир, направление, численность).
 */
export function compactMapLabelText(rawText = '', maxChars = 24) {
  const text = String(rawText || '').trim();
  if (!text || text.length <= maxChars) return text;
  let compact = text
    .replace(/Кн\.\s*М\.\s*С\.\s*/g, '')
    .replace(/Gen\.\s*Prince\s*/gi, '')
    .replace(/•\s*\d+х\s*/g, '')
    .replace(/\s*\(Июнь 1845 г\.\)/g, '')
    .replace(/\s*\(June 1845\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (compact.length <= maxChars) return compact;
  return `${compact.slice(0, Math.max(8, maxChars - 1)).trim()}…`;
}

const NUDGE_OFFSETS = [
  [0, 0],
  [0, -28],
  [0, 28],
  [-48, 0],
  [48, 0],
  [0, -54],
  [0, 54],
  [-56, -28],
  [56, -28],
  [-56, 28],
  [56, 28],
  [-92, 0],
  [92, 0]
];

/**
 * Решает раскладку 2D-проекций 3D-подписей без перекрытий друг друга и верхнего HUD.
 * Возвращает { labels, droppedCount, signature }.
 */
export function resolveProjectedLabelLayout(
  candidates = [],
  {
    viewportW = 1000,
    viewportH = 600,
    cameraRadius = 38,
    labelMode = 'smart',
    lang = 'ru',
    topSafeY = null,
    bottomSafeY = 14,
    sideMargin = 8,
    padX = 8,
    padY = 5
  } = {}
) {
  const w = Math.max(260, Number(viewportW) || 1000);
  const h = Math.max(220, Number(viewportH) || 600);
  const isPhone = w < 480;
  const isCompact = w < 720;

  // Защитная зона сверху: на телефоне HUD складывается в 2 ряда (~94px), на десктопе — 1 ряд (~62px)
  const safeTop = topSafeY !== null ? topSafeY : isPhone ? 96 : isCompact ? 80 : 62;
  const safeBottom = h - Math.max(10, bottomSafeY);

  const maxPriority =
    labelMode === 'all'
      ? 3
      : labelMode === 'minimal'
      ? 1
      : cameraRadius <= 29
      ? 3
      : cameraRadius <= 46
      ? 2
      : 1;

  const maxVisible =
    labelMode === 'all'
      ? isPhone
        ? 12
        : 28
      : labelMode === 'minimal'
      ? isPhone
        ? 4
        : 7
      : isPhone
      ? 6
      : isCompact
      ? 9
      : 14;

  const maxChars = isPhone ? 21 : isCompact ? 28 : 42;
  const boxH = isPhone ? 22 : 24;

  const filtered = [];
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c) continue;
    const prio = Number.isFinite(c.prio) ? c.prio : Number.isFinite(c.priority) ? c.priority : 2;
    if (prio > maxPriority) continue;

    const rawLabel = lang === 'en' ? c.textEn || c.textRu || '' : c.textRu || c.textEn || '';
    const displayText = isCompact ? compactMapLabelText(rawLabel, maxChars) : rawLabel;
    const charW = isPhone ? 6.4 : 7.0;
    const estW = Math.min(w - sideMargin * 2, Math.max(56, Math.round(displayText.length * charW + 24)));
    const halfW = estW * 0.5;

    const anchorX = Math.round(c.rawSx ?? c.sx ?? 0);
    const anchorY = Math.round(c.rawSy ?? c.sy ?? 0);
    const clampedSx = Math.round(Math.max(halfW + sideMargin, Math.min(w - halfW - sideMargin, anchorX)));
    const clampedSy = Math.round(Math.max(safeTop + boxH, Math.min(safeBottom, anchorY)));

    filtered.push({
      ...c,
      prio,
      depth: Number.isFinite(c.depth) ? c.depth : 0.5,
      displayText,
      anchorX,
      anchorY,
      sx: clampedSx,
      sy: clampedSy,
      halfW,
      boxH
    });
  }

  // Сортируем строго по важности (prio 1 — главные: выбранные, осада, угроза РИ), затем по глубине к камере
  filtered.sort((a, b) => a.prio - b.prio || a.depth - b.depth);

  const placed = [];
  let droppedCount = 0;

  const overlapsAny = (cx, cy, halfW, hBox) =>
    placed.some((pl) => {
      const dx = Math.abs(pl.sx - cx);
      if (dx >= pl.halfW + halfW + padX) return false;
      const topA = cy - hBox;
      const botA = cy;
      const topB = pl.sy - pl.boxH;
      const botB = pl.sy;
      return topA < botB + padY && botA + padY > topB;
    });

  for (let i = 0; i < filtered.length; i++) {
    const cand = filtered[i];
    if (placed.length >= maxVisible) {
      droppedCount++;
      continue;
    }

    let chosenX = null;
    let chosenY = null;
    for (let oi = 0; oi < NUDGE_OFFSETS.length; oi++) {
      const [ox, oy] = NUDGE_OFFSETS[oi];
      const tryX = Math.round(Math.max(cand.halfW + sideMargin, Math.min(w - cand.halfW - sideMargin, cand.sx + ox)));
      const tryY = Math.round(cand.sy + oy);
      if (tryY < safeTop + cand.boxH || tryY > safeBottom) continue;
      if (!overlapsAny(tryX, tryY, cand.halfW, cand.boxH)) {
        chosenX = tryX;
        chosenY = tryY;
        break;
      }
    }

    if (chosenX !== null && chosenY !== null) {
      const shiftDist = Math.hypot(chosenX - cand.anchorX, chosenY - cand.anchorY);
      const anchorInView =
        cand.anchorX >= 4 && cand.anchorX <= w - 4 && cand.anchorY >= safeTop - 16 && cand.anchorY <= h - 4;
      placed.push({
        ...cand,
        sx: chosenX,
        sy: chosenY,
        nudged: anchorInView && shiftDist >= 14 && shiftDist <= 130
      });
    } else {
      droppedCount++;
    }
  }

  // Dirty-сигнатура с шагом 2px — убирает холостые ре-рендеры React при неподвижной 3D-камере
  const signature = placed
    .map((lb) => `${lb.key}:${lb.sx >> 1},${lb.sy >> 1}:${lb.displayText}`)
    .join('|');

  return { labels: placed, droppedCount, signature };
}
