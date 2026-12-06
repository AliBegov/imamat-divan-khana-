// Резервный 2D-рендерер геодезического 3D-разреза ущелья Милютина (вынесено из App.jsx).
// Запускается автоматически, если WebGL2 недоступен на устройстве пользователя.
export function startGorgeFallback2DLoop({
  canvas,
  cam3D,
  dragStateRef,
  projectilesRef,
  explosionsRef,
  lang,
  sampleMountainHeight,
  siegeState,
  mortarAngle3D,
  unicornAngle3D,
  setStats3D
}) {
  if (!canvas) return undefined;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  let animFrameId;
  let currentYaw = cam3D.yaw;

  const renderLoop = () => {
    const nowMs = Date.now();
    if (cam3D.autoRotate && !dragStateRef.current.isDragging) {
      currentYaw += 0.0042;
    } else {
      currentYaw = cam3D.yaw;
    }

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // 1. Атмосферное кавказское горное небо с низким закатно-золотистым солнцем и альпийской дымкой
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, '#0a1220');
    skyGrad.addColorStop(0.28, '#172740');
    skyGrad.addColorStop(0.54, '#2d3b4e');
    skyGrad.addColorStop(0.76, '#3d352e');
    skyGrad.addColorStop(1, '#12100e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Мягкое солнечное гало со стороны высокогорных хребтов Дагестана
    const sunX = width * 0.22;
    const sunY = height * 0.19;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, width * 0.34);
    sunGlow.addColorStop(0, 'rgba(254, 243, 199, 0.42)');
    sunGlow.addColorStop(0.32, 'rgba(251, 191, 36, 0.16)');
    sunGlow.addColorStop(0.7, 'rgba(180, 83, 9, 0.05)');
    sunGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, width, height * 0.65);

    // Далёкие заснеженные пики Главного Кавказского хребта (задний план)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, height * 0.36);
    const farPeaks = [
      [0.05, 0.25],
      [0.14, 0.18],
      [0.23, 0.26],
      [0.33, 0.14],
      [0.44, 0.24],
      [0.56, 0.12],
      [0.68, 0.23],
      [0.8, 0.16],
      [0.91, 0.25],
      [1.0, 0.19]
    ];
    farPeaks.forEach(([rx, ry]) => ctx.lineTo(width * rx, height * ry));
    ctx.lineTo(width, height * 0.46);
    ctx.lineTo(0, height * 0.46);
    ctx.closePath();
    const peakGrad = ctx.createLinearGradient(0, height * 0.12, 0, height * 0.44);
    peakGrad.addColorStop(0, 'rgba(241, 245, 249, 0.34)');
    peakGrad.addColorStop(0.38, 'rgba(148, 163, 184, 0.22)');
    peakGrad.addColorStop(1, 'rgba(30, 41, 59, 0.04)');
    ctx.fillStyle = peakGrad;
    ctx.fill();

    // Средний план отрогов в сизой пороховой и горной дымке
    ctx.beginPath();
    ctx.moveTo(0, height * 0.42);
    const midRidges = [
      [0.1, 0.31],
      [0.24, 0.35],
      [0.39, 0.27],
      [0.52, 0.34],
      [0.66, 0.28],
      [0.82, 0.35],
      [1.0, 0.29]
    ];
    midRidges.forEach(([rx, ry]) => ctx.lineTo(width * rx, height * ry));
    ctx.lineTo(width, height * 0.52);
    ctx.lineTo(0, height * 0.52);
    ctx.closePath();
    const midGrad = ctx.createLinearGradient(0, height * 0.27, 0, height * 0.52);
    midGrad.addColorStop(0, 'rgba(71, 85, 105, 0.36)');
    midGrad.addColorStop(1, 'rgba(28, 25, 23, 0.08)');
    ctx.fillStyle = midGrad;
    ctx.fill();
    ctx.restore();

    const cosY = Math.cos(currentYaw);
    const sinY = Math.sin(currentYaw);
    const cosP = Math.cos(cam3D.pitch);
    const sinP = Math.sin(cam3D.pitch);
    const fovScale = 435 * cam3D.zoom;

    // 3D -> 2D матричная перспективная проекция
    const project3D = (wx, wy, wz) => {
      const rx = wx * cosY - wz * sinY;
      const rz = wx * sinY + wz * cosY;
      const ry = wy * cosP - rz * sinP;
      const depth = wy * sinP + rz * cosP + 22.5;
      const invZ = fovScale / Math.max(2.0, depth);
      return {
        sx: width * 0.5 + rx * invZ,
        sy: height * 0.55 - ry * invZ,
        depth,
        scale: invZ
      };
    };

    // 2. Высокодетализированный скульптурный рельеф (step = 0.52) без грубых CAD-швов
    const maxZLimit = -6.0 + cam3D.cutawayRatio * 14.0;
    const step = 0.52;
    const quads = [];

    // Вектор солнца (сверху-слева-сзади в сторону известнякового обрыва)
    const sunDirX = -0.56;
    const sunDirY = 0.74;
    const sunDirZ = -0.37;

    for (let x = -7.5; x < 7.5; x += step) {
      for (let z = -6.0; z < maxZLimit; z += step) {
        const zNext = Math.min(z + step, maxZLimit);
        const xNext = Math.min(x + step, 7.5);
        const dzActual = Math.max(0.08, zNext - z);
        const dxActual = Math.max(0.08, xNext - x);

        const y00 = sampleMountainHeight(x, z);
        const y10 = sampleMountainHeight(xNext, z);
        const y11 = sampleMountainHeight(xNext, zNext);
        const y01 = sampleMountainHeight(x, zNext);

        const p00 = project3D(x, y00, z);
        const p10 = project3D(xNext, y10, z);
        const p11 = project3D(xNext, y11, zNext);
        const p01 = project3D(x, y01, zNext);

        const avgY = (y00 + y10 + y11 + y01) * 0.25;
        const dxH = (y10 - y00 + (y11 - y01)) * (0.5 / dxActual);
        const dzH = (y01 - y00 + (y11 - y10)) * (0.5 / dzActual);
        const slopeMag = Math.hypot(dxH, dzH);
        const avgDepth = (p00.depth + p10.depth + p11.depth + p01.depth) * 0.25;

        // Нормаль грани n = normalize(-dxH, 1, -dzH) и ламбертово + полусферическое небесное освещение
        const invNorm = 1.0 / Math.sqrt(dxH * dxH + 1.0 + dzH * dzH);
        const nx = -dxH * invNorm;
        const ny = invNorm;
        const nz = -dzH * invNorm;
        const nDotL = Math.max(0, nx * sunDirX + ny * sunDirY + nz * sunDirZ);
        const skyAmbient = 0.36 + 0.22 * ny;
        const shade = Math.max(0.46, Math.min(1.34, skyAmbient + nDotL * 0.78));
        const fogFactor = Math.max(0, Math.min(0.28, (avgDepth - 24.5) * 0.018));

        const tint = (r, g, b) => {
          const litR = r * shade * (1 - fogFactor) + 52 * fogFactor;
          const litG = g * shade * (1 - fogFactor) + 64 * fogFactor;
          const litB = b * shade * (1 - fogFactor) + 82 * fogFactor;
          return `rgb(${Math.min(255, Math.round(litR))}, ${Math.min(255, Math.round(litG))}, ${Math.min(255, Math.round(litB))})`;
        };

        let fillCol;
        if (x < -4.95 && avgY < -1.68) {
          // Бурный бирюзовый поток Андийского / Аварского Койсу с пеной на порогах
          const wave = Math.sin(nowMs * 0.0045 + z * 2.4 + x * 1.5);
          const foam = wave > 0.42 ? 38 : wave > 0.1 ? 14 : 0;
          fillCol = tint(22 + foam, 132 + foam, 168 + foam);
        } else if (slopeMag > 1.24) {
          // Отвесный дагестанский слоистый известняк (тёплая охра и светлый доломит)
          const strataBand = Math.sin(avgY * 5.6 + x * 0.45) * 11;
          fillCol = tint(136 + strataBand, 121 + strataBand * 0.85, 98 + strataBand * 0.7);
        } else if (avgY > 1.48 && x < 1.55) {
          // Верхнее террасное плато аула (сухая каменная кладка и вытоптанный сланец)
          const terraceVar = ((Math.floor((x + 8) * 2) + Math.floor((z + 8) * 2)) % 2) * 6;
          fillCol = tint(114 + terraceVar, 98 + terraceVar, 74 + terraceVar);
        } else if (x > 2.25) {
          // Осадная долина: субальпийский дёрн + рыжие земляные брустверы русских сап
          const inSapperTrenchZone = Math.abs(z - 0.1) < 0.85 && x > 2.35 && x < 6.0;
          if (inSapperTrenchZone) {
            fillCol = tint(98, 76, 52);
          } else {
            const grassVar = Math.sin(x * 1.3 + z * 1.1) * 6;
            fillCol = tint(62 + grassVar, 84 + grassVar, 54);
          }
        } else {
          // Каменистые осыпи и склоны предгорья
          fillCol = tint(86, 78, 66);
        }

        quads.push({
          p00,
          p10,
          p11,
          p01,
          avgDepth,
          fillCol,
          avgY
        });
      }
    }

    // Сортировка полигонов рельефа по глубине (алгоритм художника)
    quads.sort((a, b) => b.avgDepth - a.avgDepth);

    const showMesh = Boolean(cam3D.showWireframeContours);
    quads.forEach((q) => {
      ctx.beginPath();
      ctx.moveTo(q.p00.sx, q.p00.sy);
      ctx.lineTo(q.p10.sx, q.p10.sy);
      ctx.lineTo(q.p11.sx, q.p11.sy);
      ctx.lineTo(q.p01.sx, q.p01.sy);
      ctx.closePath();
      ctx.fillStyle = q.fillCol;
      ctx.fill();

      if (showMesh) {
        ctx.strokeStyle =
          q.avgY > 1.5 ? 'rgba(251, 191, 36, 0.24)' : 'rgba(214, 211, 209, 0.14)';
        ctx.lineWidth = 0.55;
        ctx.stroke();
      } else {
        // Бесшовная спайка смежных граней тем же цветом заливки (0 пиксельных зазоров и 0 CAD-сетки)
        ctx.strokeStyle = q.fillCol;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }
    });

    // Лёгкая туманная дымка на дне каньона реки Койсу
    const canyonMistCenter = project3D(-5.8, -1.5, 0);
    const mistGrad = ctx.createRadialGradient(
      canyonMistCenter.sx,
      canyonMistCenter.sy,
      6,
      canyonMistCenter.sx,
      canyonMistCenter.sy,
      95 * cam3D.zoom
    );
    mistGrad.addColorStop(0, 'rgba(186, 230, 253, 0.16)');
    mistGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = mistGrad;
    ctx.beginPath();
    ctx.arc(canyonMistCenter.sx, canyonMistCenter.sy, 95 * cam3D.zoom, 0, Math.PI * 2);
    ctx.fill();

    // 3. Передняя стенка ГЕОДЕЗИЧЕСКОГО РАЗРЕЗА СКАЛЫ МИЛЮТИНА (при Z = maxZLimit) с осадочными породами
    ctx.beginPath();
    const baseCutY = -3.45;
    const firstBottom = project3D(-7.5, baseCutY, maxZLimit);
    ctx.moveTo(firstBottom.sx, firstBottom.sy);
    for (let x = -7.5; x <= 7.5; x += 0.28) {
      const topP = project3D(x, sampleMountainHeight(x, maxZLimit), maxZLimit);
      ctx.lineTo(topP.sx, topP.sy);
    }
    const lastBottom = project3D(7.5, baseCutY, maxZLimit);
    ctx.lineTo(lastBottom.sx, lastBottom.sy);
    ctx.closePath();
    const cutGrad = ctx.createLinearGradient(0, height * 0.32, 0, height * 0.88);
    cutGrad.addColorStop(0, 'rgba(92, 77, 60, 0.97)');
    cutGrad.addColorStop(0.38, 'rgba(63, 52, 41, 0.98)');
    cutGrad.addColorStop(0.75, 'rgba(39, 32, 26, 0.99)');
    cutGrad.addColorStop(1, 'rgba(22, 18, 15, 0.99)');
    ctx.fillStyle = cutGrad;
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Слои известняка, сланца и песчаника на геологическом срезе
    [-0.25, -0.85, -1.45, -2.1, -2.75].forEach((layerY, lIdx) => {
      ctx.beginPath();
      for (let x = -7.0; x <= 7.0; x += 0.5) {
        const surfY = sampleMountainHeight(x, maxZLimit);
        const clampedY = Math.min(surfY - 0.16, layerY + Math.sin(x * 0.85 + lIdx * 1.3) * 0.09);
        const lp = project3D(x, clampedY, maxZLimit + 0.02);
        if (x === -7.0) ctx.moveTo(lp.sx, lp.sy);
        else ctx.lineTo(lp.sx, lp.sy);
      }
      ctx.strokeStyle = lIdx % 2 === 0 ? 'rgba(214, 211, 209, 0.22)' : 'rgba(180, 83, 9, 0.2)';
      ctx.lineWidth = 1.05;
      ctx.stroke();
    });

    // 4. Подземные минные галереи в плоскости разреза с дубовыми крепями и масляными фонарями
    const sapperHeadX = 1.0 + (siegeState.russianMineDistance - 1.5) * 0.32;
    const sapStart = project3D(5.8, -1.25, maxZLimit + 0.08);
    const sapEnd = project3D(sapperHeadX, -1.15, maxZLimit + 0.08);

    // Тёмный свод русской минной галереи + контурная подсветка
    ctx.beginPath();
    ctx.moveTo(sapStart.sx, sapStart.sy);
    ctx.lineTo(sapEnd.sx, sapEnd.sy);
    ctx.strokeStyle = '#14110f';
    ctx.lineWidth = 11 * cam3D.zoom;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.82)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Деревянные стойки сапёрной крепи и тёплый свет фонарей в забое
    for (let tx = 5.5; tx >= sapperHeadX; tx -= 0.55) {
      const tp = project3D(tx, -1.2, maxZLimit + 0.09);
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(tp.sx, tp.sy - 5 * cam3D.zoom);
      ctx.lineTo(tp.sx, tp.sy + 5 * cam3D.zoom);
      ctx.stroke();
    }
    const sapLanternGlow = ctx.createRadialGradient(
      sapEnd.sx,
      sapEnd.sy,
      1,
      sapEnd.sx,
      sapEnd.sy,
      22 * cam3D.zoom
    );
    sapLanternGlow.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
    sapLanternGlow.addColorStop(0.45, 'rgba(245, 158, 11, 0.25)');
    sapLanternGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = sapLanternGlow;
    ctx.beginPath();
    ctx.arc(sapEnd.sx, sapEnd.sy, 22 * cam3D.zoom, 0, Math.PI * 2);
    ctx.fill();

    // Контрминная галерея защитников Хаджи-Юсуфа Сафарова с пороховым горном
    const counterStart = project3D(-0.95, -1.05, maxZLimit + 0.08);
    const counterEnd = project3D(0.95, -1.12, maxZLimit + 0.08);
    ctx.beginPath();
    ctx.moveTo(counterStart.sx, counterStart.sy);
    ctx.lineTo(counterEnd.sx, counterEnd.sy);
    ctx.strokeStyle = '#14110f';
    ctx.lineWidth = 10.5 * cam3D.zoom;
    ctx.stroke();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Пороховые бочонки в камере камуфлета
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(counterEnd.sx - 3 * cam3D.zoom, counterEnd.sy, 3.6 * cam3D.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Медный таз с водой Хаджи-Юсуфа Сафарова в подземном каземате над контрминой
    const basinPos = project3D(-0.2, -0.35, maxZLimit + 0.1);
    const basinGlow = ctx.createRadialGradient(
      basinPos.sx,
      basinPos.sy,
      1,
      basinPos.sx,
      basinPos.sy,
      18 * cam3D.zoom
    );
    basinGlow.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
    basinGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = basinGlow;
    ctx.beginPath();
    ctx.arc(basinPos.sx, basinPos.sy, 18 * cam3D.zoom, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#c2410c';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(basinPos.sx, basinPos.sy, 9.5 * cam3D.zoom, 4.8 * cam3D.zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const waterRipple = ((nowMs * 0.015) % 7.5) + 1.5;
    ctx.beginPath();
    ctx.ellipse(
      basinPos.sx,
      basinPos.sy,
      waterRipple * cam3D.zoom,
      waterRipple * 0.45 * cam3D.zoom,
      0,
      0,
      Math.PI * 2
    );
    ctx.strokeStyle = siegeState.russianMineDistance <= 4 ? '#f87171' : '#7dd3fc';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Сейсмические волны от кирок сапёров к медному тазу Хаджи-Юсуфа
    const pulseRadius = ((nowMs * 0.026) % 26) + 4;
    ctx.beginPath();
    ctx.arc(sapEnd.sx, sapEnd.sy, pulseRadius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.58)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sapEnd.sx, sapEnd.sy, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#fef08a';
    ctx.fill();

    // 5. Каменные сакли аула, боевая башня и многослойные дубовые блиндажи на скальном плато
    const saklyaNodes = [
      {
        x: -1.8,
        z: -0.6,
        label: lang === 'en' ? 'Citadel & Mosque (Tier III)' : 'Цитадель и Мечеть (Ярус III)',
        isTower: true,
        labelOffsetY: 34,
        labelOffsetX: 0
      },
      {
        x: -0.4,
        z: 0.4,
        label:
          lang === 'en'
            ? `Blindage (${siegeState.blindageLayers} log layers)`
            : `Блиндаж (${siegeState.blindageLayers} наката брёвен)`,
        isTower: false,
        labelOffsetY: 18,
        labelOffsetX: 30
      },
      {
        x: -3.1,
        z: -1.2,
        label: lang === 'en' ? 'Powder Magazine' : 'Пороховой погреб',
        isTower: false,
        labelOffsetY: -16,
        labelOffsetX: -24
      }
    ];

    saklyaNodes.forEach((node) => {
      if (node.z > maxZLimit) return;
      const groundY = sampleMountainHeight(node.x, node.z);
      const hBox = node.isTower ? 1.38 : 0.76;
      const pBase = project3D(node.x, groundY, node.z);
      const pTop = project3D(node.x, groundY + hBox, node.z);

      const boxW = (node.isTower ? 23 : 29) * cam3D.zoom;
      const boxH = Math.max(13, pBase.sy - pTop.sy);
      const leftX = pTop.sx - boxW * 0.5;

      // Тень у основания каменной кладки
      ctx.fillStyle = 'rgba(12, 10, 9, 0.45)';
      ctx.beginPath();
      ctx.ellipse(pBase.sx, pBase.sy + 2, boxW * 0.62, 4 * cam3D.zoom, 0, 0, Math.PI * 2);
      ctx.fill();

      // Освещённая солнечная и теневая грани кавказской каменной кладки
      ctx.fillStyle = node.isTower ? '#b08d62' : '#968773';
      ctx.fillRect(leftX, pTop.sy, boxW * 0.66, boxH);
      ctx.fillStyle = node.isTower ? '#6e5439' : '#5c5247';
      ctx.fillRect(leftX + boxW * 0.66, pTop.sy, boxW * 0.34, boxH);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
      ctx.lineWidth = 1.0;
      ctx.strokeRect(leftX, pTop.sy, boxW, boxH);

      // Зубцы боевой башни и тёплый отсвет огня в бойницах
      if (node.isTower) {
        for (let cr = 0; cr < 3; cr++) {
          ctx.fillStyle = '#b08d62';
          ctx.fillRect(
            leftX + cr * (boxW * 0.36),
            pTop.sy - 3.5 * cam3D.zoom,
            boxW * 0.24,
            3.5 * cam3D.zoom
          );
        }
      }
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(leftX + boxW * 0.18, pTop.sy + boxH * 0.34, 3.2 * cam3D.zoom, 5 * cam3D.zoom);
      ctx.fillRect(leftX + boxW * 0.44, pTop.sy + boxH * 0.34, 3.2 * cam3D.zoom, 5 * cam3D.zoom);

      // Развевающееся зелёное знамя Имамата над главной башней Цитадели
      if (node.isTower) {
        const bannerWave = Math.sin(nowMs * 0.004) * 2.2 * cam3D.zoom;
        ctx.beginPath();
        ctx.moveTo(pTop.sx, pTop.sy - 3 * cam3D.zoom);
        ctx.lineTo(pTop.sx, pTop.sy - 20 * cam3D.zoom);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(pTop.sx, pTop.sy - 20 * cam3D.zoom);
        ctx.quadraticCurveTo(
          pTop.sx + 6 * cam3D.zoom,
          pTop.sy - 21 * cam3D.zoom + bannerWave,
          pTop.sx + 13 * cam3D.zoom,
          pTop.sy - 18.5 * cam3D.zoom
        );
        ctx.lineTo(pTop.sx + 12.5 * cam3D.zoom, pTop.sy - 12 * cam3D.zoom);
        ctx.quadraticCurveTo(
          pTop.sx + 6 * cam3D.zoom,
          pTop.sy - 14 * cam3D.zoom + bannerWave,
          pTop.sx,
          pTop.sy - 13 * cam3D.zoom
        );
        ctx.closePath();
        ctx.fillStyle = '#059669';
        ctx.fill();
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // Объёмные бревенчатые накаты поверх блиндажа с торцевыми спилами дуба
      for (let l = 0; l < siegeState.blindageLayers; l++) {
        const ly = pTop.sy - l * 3.8 * cam3D.zoom;
        ctx.beginPath();
        ctx.moveTo(pTop.sx - boxW * 0.62, ly);
        ctx.lineTo(pTop.sx + boxW * 0.62, ly);
        ctx.strokeStyle = l % 2 === 0 ? '#78350f' : '#92400e';
        ctx.lineWidth = 3.2 * cam3D.zoom;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pTop.sx - boxW * 0.62, ly, 1.7 * cam3D.zoom, 0, Math.PI * 2);
        ctx.arc(pTop.sx + boxW * 0.62, ly, 1.7 * cam3D.zoom, 0, Math.PI * 2);
        ctx.fillStyle = '#d97706';
        ctx.fill();
      }

      ctx.font = 'bold 10px Georgia, serif';
      ctx.textAlign = 'center';
      const labelX = pTop.sx + (node.labelOffsetX || 0) * cam3D.zoom;
      const labelY =
        node.labelOffsetY < 0
          ? pBase.sy + Math.abs(node.labelOffsetY) * cam3D.zoom
          : pTop.sy - (node.labelOffsetY || 18) * cam3D.zoom;
      const textWidth = ctx.measureText(node.label).width;
      ctx.fillStyle = 'rgba(17, 14, 11, 0.88)';
      ctx.fillRect(labelX - textWidth * 0.5 - 6, labelY - 10.5, textWidth + 12, 15);
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.65)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(labelX - textWidth * 0.5 - 6, labelY - 10.5, textWidth + 12, 15);
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(node.label, labelX, labelY);
    });

    // Крытый бревенчатый спуск за водой к реке Койсу (Ахульго / Салты)
    const waterTop = project3D(-2.5, sampleMountainHeight(-2.5, 0), 0);
    const waterBot = project3D(-6.1, sampleMountainHeight(-6.1, 0), 0);
    ctx.beginPath();
    ctx.moveTo(waterTop.sx, waterTop.sy);
    ctx.lineTo(waterBot.sx, waterBot.sy);
    ctx.strokeStyle = '#5c2d0c';
    ctx.lineWidth = 5.5 * cam3D.zoom;
    ctx.stroke();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 6. Позиции русских осадных батарей с плетёными турами, лафетами и клубами порохового дыма
    const mortarPos = project3D(7.2, sampleMountainHeight(7.2, -1.4), -1.4);
    const unicornPos = project3D(7.2, sampleMountainHeight(7.2, 1.2), 1.2);

    [
      {
        p: mortarPos,
        angle: mortarAngle3D,
        label: lang === 'en' ? `Mortars (${mortarAngle3D}°)` : `Мортиры (${mortarAngle3D}°)`,
        col: '#f59e0b',
        phase: 0
      },
      {
        p: unicornPos,
        angle: unicornAngle3D,
        label: lang === 'en' ? `Unicorns (${unicornAngle3D}°)` : `Единороги (${unicornAngle3D}°)`,
        col: '#ef4444',
        phase: 1.7
      }
    ].forEach((bat) => {
      const rad = (bat.angle * Math.PI) / 180;
      const barrelLen = 14.5 * cam3D.zoom;

      // Земляной бруствер и 2 плетёных сапёрных тура (габиона)
      [-14, -8.5].forEach((gx) => {
        ctx.fillStyle = '#6b5a45';
        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 0.9;
        ctx.fillRect(
          bat.p.sx + gx * cam3D.zoom,
          bat.p.sy - 4.5 * cam3D.zoom,
          4.8 * cam3D.zoom,
          9.5 * cam3D.zoom
        );
        ctx.strokeRect(
          bat.p.sx + gx * cam3D.zoom,
          bat.p.sy - 4.5 * cam3D.zoom,
          4.8 * cam3D.zoom,
          9.5 * cam3D.zoom
        );
      });

      // Дрейфующий пороховой дымок у дульного среза батареи
      const smokeCycle = ((nowMs * 0.0007 + bat.phase) % 1);
      const muzzleX = bat.p.sx - Math.cos(rad) * barrelLen;
      const muzzleY = bat.p.sy - Math.sin(rad) * barrelLen;
      ctx.beginPath();
      ctx.arc(
        muzzleX - smokeCycle * 16 * cam3D.zoom,
        muzzleY - smokeCycle * 11 * cam3D.zoom,
        (5 + smokeCycle * 11) * cam3D.zoom,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = `rgba(231, 229, 228, ${(1 - smokeCycle) * 0.28})`;
      ctx.fill();

      // Литой бронзовый ствол мортиры / единорога
      ctx.beginPath();
      ctx.moveTo(bat.p.sx, bat.p.sy);
      ctx.lineTo(muzzleX, muzzleY);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4.4 * cam3D.zoom;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Деревянный лафет и колесо со спицами
      ctx.beginPath();
      ctx.arc(bat.p.sx, bat.p.sy + 2 * cam3D.zoom, 5.8 * cam3D.zoom, 0, Math.PI * 2);
      ctx.fillStyle = '#292524';
      ctx.fill();
      ctx.strokeStyle = bat.col;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const bTextW = ctx.measureText(bat.label).width;
      ctx.fillStyle = 'rgba(17, 14, 11, 0.85)';
      ctx.fillRect(bat.p.sx - bTextW * 0.5 - 5, bat.p.sy - 26 * cam3D.zoom, bTextW + 10, 14);
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(bat.p.sx - bTextW * 0.5 - 5, bat.p.sy - 26 * cam3D.zoom, bTextW + 10, 14);
      ctx.fillStyle = '#fecaca';
      ctx.font = 'bold 10px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(bat.label, bat.p.sx, bat.p.sy - 16 * cam3D.zoom);
    });

    // Визуализация конуса МЁРТВОЙ ЗОНЫ настильного огня за перегибом скалы
    if (cam3D.showDeadZoneCone) {
      const crestP = project3D(1.1, sampleMountainHeight(1.1, 0.2), 0.2);
      const shadowP1 = project3D(-1.9, sampleMountainHeight(-1.9, 0.2) + 0.9, 0.2);
      const shadowP2 = project3D(-1.9, sampleMountainHeight(-1.9, 0.2), 0.2);
      ctx.beginPath();
      ctx.moveTo(crestP.sx, crestP.sy);
      ctx.lineTo(shadowP1.sx, shadowP1.sy);
      ctx.lineTo(shadowP2.sx, shadowP2.sy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.52)';
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 7. Летящие 3D-бомбы мортир и гранаты единорогов с огненным фитилём
    for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
      const pr = projectilesRef.current[i];
      pr.trail.push({ x: pr.x, y: pr.y, z: pr.z });
      if (pr.trail.length > 28) pr.trail.shift();

      pr.x += pr.vx;
      pr.y += pr.vy;
      pr.z += pr.vz;
      pr.vy -= pr.gravity;

      ctx.beginPath();
      pr.trail.forEach((pt, idx) => {
        const tp = project3D(pt.x, pt.y, pt.z);
        if (idx === 0) ctx.moveTo(tp.sx, tp.sy);
        else ctx.lineTo(tp.sx, tp.sy);
      });
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const curP = project3D(pr.x, pr.y, pr.z);
      ctx.beginPath();
      ctx.arc(curP.sx, curP.sy, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(curP.sx, curP.sy, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a';
      ctx.fill();

      const terrainH = sampleMountainHeight(pr.x, pr.z);
      if (pr.y <= terrainH || pr.x < -7.5) {
        const hitCliffWall = pr.x > 0.35 && pr.x < 3.4;
        explosionsRef.current.push({
          x: pr.x,
          y: Math.max(pr.y, terrainH),
          z: pr.z,
          radius: 0.15,
          maxRadius: pr.type === 'mortar_3d' ? 2.1 : 1.35,
          alpha: 1.0,
          color: hitCliffWall ? '#ef4444' : '#fbbf24',
          isUnderground: false
        });

        if (hitCliffWall && pr.type === 'unicorn_3d') {
          setStats3D((prev) => ({
            ...prev,
            deadZoneBlocked: prev.deadZoneBlocked + 1,
            lastShotReport: `Ядро горного единорога (${unicornAngle3D}°) врезалось в отвесный известняковый обрыв! Сакли 2-го и 3-го яруса остались в МЁРТВОЙ ЗОНЕ рельефа.`,
            lastShotReportEn: `Mountain Unicorn cannonball (${unicornAngle3D}°) struck the sheer limestone cliff! Tier II & III saklyas remain inside the DEAD ZONE.`
          }));
        } else {
          setStats3D((prev) => ({
            ...prev,
            mortarHits: prev.mortarHits + 1,
            lastShotReport: `Навесная пудовая бомба (${mortarAngle3D}°) перелетела гребень скалы и разорвалась на бревенчатом накате блиндажа (${siegeState.blindageLayers} слоя брёвен погасили удар).`,
            lastShotReportEn: `Plunging pood mortar bomb (${mortarAngle3D}°) cleared the cliff crest and detonated atop the timber blindage (${siegeState.blindageLayers} oak layers absorbed the blast).`
          }));
        }

        projectilesRef.current.splice(i, 1);
      }
    }

    // 8. Многослойные 3D-разрывы бомб и подземных камуфлетов с клубами дыма
    for (let i = explosionsRef.current.length - 1; i >= 0; i--) {
      const ex = explosionsRef.current[i];
      ex.radius += 0.12;
      ex.alpha -= 0.03;
      const ep = project3D(ex.x, ex.y, ex.z);
      const rPx = ex.radius * 14.5 * cam3D.zoom;
      ctx.beginPath();
      ctx.arc(ep.sx, ep.sy, rPx * 1.25, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(120, 113, 108, ${Math.max(0, ex.alpha * 0.45)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ep.sx, ep.sy, rPx, 0, Math.PI * 2);
      ctx.fillStyle = ex.isUnderground
        ? `rgba(245, 158, 11, ${Math.max(0, ex.alpha)})`
        : `rgba(239, 68, 68, ${Math.max(0, ex.alpha)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ep.sx, ep.sy, rPx * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(254, 249, 195, ${Math.max(0, ex.alpha)})`;
      ctx.fill();
      if (ex.alpha <= 0) {
        explosionsRef.current.splice(i, 1);
      }
    }

    // Подпись плоскости разреза Милютина в латунной картуши внизу среза
    const cutLabelPos = project3D(1.8, -2.62, maxZLimit);
    const cutTitle =
      lang === 'en'
        ? `MILYUTIN GEODESIC CUTAWAY PLANE • Sap: ${siegeState.russianMineDistance} sazh. to tower`
        : `ПЛОСКОСТЬ ГЕОДЕЗИЧЕСКОГО РАЗРЕЗА МИЛЮТИНА • Сапа: ${siegeState.russianMineDistance} саж. до башни`;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    const cutW = ctx.measureText(cutTitle).width;
    ctx.fillStyle = 'rgba(17, 14, 11, 0.86)';
    ctx.fillRect(cutLabelPos.sx - cutW * 0.5 - 8, cutLabelPos.sy - 12, cutW + 16, 17);
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cutLabelPos.sx - cutW * 0.5 - 8, cutLabelPos.sy - 12, cutW + 16, 17);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(cutTitle, cutLabelPos.sx, cutLabelPos.sy);

    animFrameId = requestAnimationFrame(renderLoop);
  };

  animFrameId = requestAnimationFrame(renderLoop);
  return () => cancelAnimationFrame(animFrameId);
}
