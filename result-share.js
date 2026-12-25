/* ==========================================================================
   SCP QUIZ ROYALE — RESULT SHARE & 1:1 FAITHFUL SCREENSHOT EXPORT ENGINE
   - Renders the exact live Result screen artwork (Crown/Ribbon, Stage 5 Jester,
     NEW BEST sticker, R-Spade playing-card frame, ornate stats plaque) at full
     resolution (PC 1600x900 / Mobile 900x1600) WITHOUT action or share buttons.
   - Uses pre-bundled Data URI assets (data/result-share-assets.js) so Canvas
     export NEVER taints on file:// or http://.
   - X (Twitter): attaches the PNG image via Web Share Level 2 when supported,
     or copies/downloads the PNG + opens the X Web Intent composer directly.
   - Instagram: saves/copies the PNG + caption and opens https://www.instagram.com/
     directly so the player can post right away.
   ========================================================================== */

(() => {
  'use strict';

  const INSTAGRAM_DIRECT_URL = 'https://www.instagram.com/';

  // Pre-decoded Data URI image cache (never taints Canvas even on file://)
  let cachedImagesPromise = null;

  function loadImageSrc(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(() => resolve(img)).catch(() => resolve(img));
        } else {
          resolve(img);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function getCachedAssetImages() {
    if (cachedImagesPromise) return cachedImagesPromise;
    const bundle = window.RESULT_SHARE_ASSETS || {};
    const keys = [
      'framePc',
      'frameSp',
      'plaque',
      'crown',
      'ribbon',
      'newBest',
      's5JesterPc',
      's5JesterSp',
    ];
    cachedImagesPromise = Promise.all(keys.map((k) => loadImageSrc(bundle[k]))).then((imgs) => {
      const map = {};
      keys.forEach((k, i) => { map[k] = imgs[i]; });
      return map;
    });
    return cachedImagesPromise;
  }

  // Warm up Data URI image cache immediately so click-time PNG generation stays within user activation!
  if (typeof window !== 'undefined' && window.RESULT_SHARE_ASSETS) {
    getCachedAssetImages();
  }

  function buildResultUrl(data = {}) {
    try {
      const url = new URL(window.location.href);
      url.search = '';
      url.hash = '';
      const mode = data.isLounge ? 'lounge' : (Number(data.stageId) === 5 ? 'stage5' : 'stage');
      url.searchParams.set('result', '1');
      url.searchParams.set('mode', mode);
      if (mode === 'lounge') {
        url.searchParams.set('diff', String(data.difficulty || 'easy').toLowerCase());
      } else {
        url.searchParams.set('stage', String(Math.max(1, Math.min(5, Number(data.stageId) || 2))));
        if (mode === 'stage') {
          url.searchParams.set('hearts', String(Math.max(0, Number(data.heartsLeft ?? 2))));
        }
      }
      url.searchParams.set('correct', String(Math.max(0, Number(data.correctCount ?? 3))));
      url.searchParams.set('total', String(Math.max(1, Number(data.totalCount ?? 4))));
      url.searchParams.set('time', String(data.timeText || '00:42'));
      url.searchParams.set('newbest', data.isNewBest ? '1' : '0');
      return url.toString();
    } catch (_) {
      return window.location.href;
    }
  }

  function buildShareText(data = {}) {
    const correct = Math.max(0, Number(data.correctCount ?? 3));
    const total = Math.max(1, Number(data.totalCount ?? 4));
    const acc = typeof data.accuracyPct === 'number'
      ? data.accuracyPct
      : Math.round((correct / total) * 100);
    const timeText = data.timeText || '00:42';
    const newBestLine = data.isNewBest ? '\n★ NEW BEST 更新！' : '';

    if (data.isLounge) {
      const diff = String(data.difficultyLabel || data.difficulty || 'EASY').toUpperCase();
      return `【SCP QUIZ ROYALE】LOUNGE（${diff}）に挑戦！☕🃏\nスコア：${correct} / ${total}（正答率 ${acc}%）｜ タイム：${timeText}${newBestLine}\n#SCPQuizRoyale #クイズ`;
    }

    if (Number(data.stageId) === 5) {
      return `【SCP QUIZ ROYALE】STAGE 5「${data.stageName || 'オール・イン: ジョーカー'}」に挑戦！🃏👑\nスコア：${correct} / ${total}（正答率 ${acc}%）｜ タイム：${timeText}${newBestLine}\n#SCPQuizRoyale #クイズ`;
    }

    const maxH = Math.max(1, Number(data.maxHearts || 3));
    const leftH = Math.max(0, Math.min(maxH, Number(data.heartsLeft ?? 2)));
    const heartsStr = '♥'.repeat(leftH) + '♡'.repeat(maxH - leftH);
    const stageLabel = data.stageLabel || `STAGE ${data.stageId || 2}`;
    const stageName = data.stageName || 'ジャック・カルテット';
    return `【SCP QUIZ ROYALE】${stageLabel}「${stageName}」クリア！🃏✨\nスコア：${correct} / ${total} ｜ 残ライフ：${heartsStr} ｜ タイム：${timeText}${newBestLine}\n#SCPQuizRoyale #クイズ`;
  }

  function buildTwitterIntentUrl(data = {}) {
    const text = buildShareText(data);
    const resultUrl = buildResultUrl(data);
    const params = new URLSearchParams();
    params.set('text', text);
    if (/^https?:\/\//i.test(resultUrl)) {
      params.set('url', resultUrl);
    }
    return `https://twitter.com/intent/tweet?${params.toString()}`;
  }

  function legacyCopy(text) {
    const previousFocus = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;inset-inline-start:0;opacity:0;pointer-events:none';
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } catch (_) {
      return false;
    } finally {
      field.remove();
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    }
  }

  async function copyText(text) {
    if (!text) return false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        return legacyCopy(text);
      }
    }
    return legacyCopy(text);
  }

  function withTimeout(promise, ms, fallbackVal) {
    return Promise.race([
      promise,
      new Promise((resolve) => setTimeout(() => resolve(fallbackVal), ms)),
    ]);
  }

  async function copyImageToClipboard(blob, fallbackText = '') {
    const attempt = (async () => {
      if (blob && typeof ClipboardItem === 'function' && navigator.clipboard && typeof navigator.clipboard.write === 'function') {
        if (fallbackText) {
          try {
            await navigator.clipboard.write([
              new ClipboardItem({
                'image/png': blob,
                'text/plain': new Blob([fallbackText], { type: 'text/plain' }),
              }),
            ]);
            return { imageCopied: true, textCopied: true };
          } catch (_) {}
        }
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob }),
          ]);
          return { imageCopied: true, textCopied: false };
        } catch (_) {}
      }

      const textCopied = fallbackText ? await copyText(fallbackText) : false;
      return { imageCopied: false, textCopied };
    })();

    return withTimeout(attempt, 450, { imageCopied: false, textCopied: false });
  }

  function buildScreenshotFilename(data = {}, device = 'pc') {
    const suffix = data.isLounge
      ? `lounge-${String(data.difficulty || 'easy').toLowerCase()}`
      : `stage${Number(data.stageId) || 2}`;
    const score = `${Number(data.correctCount ?? 3)}of${Number(data.totalCount ?? 4)}`;
    return `scp-quiz-result-${suffix}-${score}-${device}.png`;
  }

  function drawImageContain(ctx, img, x, y, w, h, shadow) {
    if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) return false;
    const ir = img.naturalWidth / img.naturalHeight;
    const br = w / h;
    let dw = w;
    let dh = h;
    let dx = x;
    let dy = y;
    if (ir > br) {
      dh = w / ir;
      dy = y + (h - dh) / 2;
    } else {
      dw = h * ir;
      dx = x + (w - dw) / 2;
    }
    ctx.save();
    if (shadow) {
      ctx.shadowColor = shadow.color;
      ctx.shadowBlur = shadow.blur;
      ctx.shadowOffsetX = shadow.ox || 0;
      ctx.shadowOffsetY = shadow.oy || 0;
    }
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
    return true;
  }

  function drawHeartVector(ctx, cx, cy, size, alive) {
    ctx.save();
    ctx.translate(cx - size * 0.5, cy - size * 0.453);
    const s = size / 64;
    ctx.scale(s, s);
    if (alive) {
      ctx.fillStyle = '#dc244c';
      ctx.beginPath();
      ctx.moveTo(32, 54);
      ctx.bezierCurveTo(14.8, 40.8, 3.6, 28.8, 5.9, 17.6);
      ctx.bezierCurveTo(8.4, 5.0, 24.4, 4.2, 32, 14.9);
      ctx.bezierCurveTo(39.6, 4.2, 55.6, 5.0, 58.1, 17.6);
      ctx.bezierCurveTo(60.4, 28.8, 49.2, 40.8, 32, 54);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#8b8f96';
      ctx.beginPath();
      ctx.moveTo(30.2, 14.4);
      ctx.bezierCurveTo(25.0, 3.8, 7.8, 4.4, 5.2, 17.8);
      ctx.bezierCurveTo(2.9, 29.0, 14.6, 41.2, 30.8, 53.6);
      ctx.lineTo(26.2, 39.2);
      ctx.lineTo(32.2, 30.8);
      ctx.lineTo(25.4, 22.6);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(33.8, 14.4);
      ctx.bezierCurveTo(39.0, 3.8, 56.2, 4.4, 58.8, 17.8);
      ctx.bezierCurveTo(61.1, 29.0, 49.4, 41.2, 33.2, 53.6);
      ctx.lineTo(30.6, 40.0);
      ctx.lineTo(36.6, 31.6);
      ctx.lineTo(29.8, 23.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStopwatchVector(ctx, cx, cy, w, h) {
    ctx.save();
    ctx.translate(cx - w * 0.5, cy - h * 0.5);
    const sx = w / 56;
    const sy = h / 64;
    ctx.scale(sx, sy);
    ctx.fillStyle = '#152259';
    ctx.strokeStyle = '#152259';
    ctx.beginPath();
    ctx.roundRect(20.5, 4, 15, 5.2, 2.2);
    ctx.fill();
    ctx.fillRect(25.5, 9, 5, 5);
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(44.5, 17.5);
    ctx.lineTo(49.2, 13.2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(28, 36, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 4.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(28, 23.5);
    ctx.lineTo(28, 36);
    ctx.lineTo(36.5, 41.2);
    ctx.stroke();
    ctx.fillStyle = '#152259';
    ctx.beginPath();
    ctx.arc(28, 36, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function paintResultCardCanvas(canvas, assets, detailStageEl, data, device, allowDomFallback) {
    const isPC = device !== 'mobile';
    const W = isPC ? 1600 : 900;
    const H = isPC ? 900 : 1600;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const detailMode = data.isLounge ? 'lounge' : (Number(data.stageId) === 5 ? 'stage5' : 'stage');

    const pickImg = (assetKey, domSelector) => {
      if (assets && assets[assetKey]) return assets[assetKey];
      if (allowDomFallback && detailStageEl && domSelector) {
        const el = detailStageEl.querySelector(domSelector);
        if (el && el.complete && el.naturalWidth) return el;
      }
      return null;
    };

    // 1. Matte white playing-card stock + exact .detail-surface-fx radial warm glow & subtle edge vignette
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const glowCx = W * (isPC ? 0.28 : 0.50);
    const glowCy = H * (isPC ? 0.42 : 0.30);
    const glowRx = W * (isPC ? 0.68 : 0.80);
    const glowRy = H * (isPC ? 0.60 : 0.44);
    ctx.translate(glowCx, glowCy);
    ctx.scale(1, glowRy / glowRx);
    const warmGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, glowRx * 0.66);
    warmGrad.addColorStop(0, isPC ? 'rgba(255, 245, 206, 0.30)' : 'rgba(255, 245, 206, 0.32)');
    warmGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = warmGrad;
    ctx.beginPath();
    ctx.arc(0, 0, glowRx * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(W * 0.5, H * 0.5);
    ctx.scale(1, H / W);
    const vigR = W * 0.96;
    const vigGrad = ctx.createRadialGradient(0, 0, vigR * 0.66, 0, 0, vigR);
    vigGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    vigGrad.addColorStop(1, isPC ? 'rgba(20, 31, 86, 0.042)' : 'rgba(20, 31, 86, 0.048)');
    ctx.fillStyle = vigGrad;
    ctx.fillRect(-W, -W, W * 2, W * 2);
    ctx.restore();

    // 2. Exact Playing-Card R-Spade Border Frame SVG (frame-result-pc.svg / frame-result-sp.svg)
    const frameImg = pickImg(isPC ? 'framePc' : 'frameSp', '.detail-frame-svg');
    if (frameImg) {
      ctx.drawImage(frameImg, 0, 0, W, H);
    }

    // 3. Exact Hero Artwork (1:1 CSS Coordinates + Drop Shadow)
    if (detailMode === 'stage5') {
      const jesterImg = pickImg(isPC ? 's5JesterPc' : 's5JesterSp', '.detail-s5-jester img');
      const shadow = { color: 'rgba(20, 31, 86, 0.14)', blur: H * 0.011, oy: H * 0.007 };
      if (isPC) {
        drawImageContain(ctx, jesterImg, W * 0.0980, H * 0.0871, W * 0.3800, H * 0.4409, shadow);
      } else {
        drawImageContain(ctx, jesterImg, W * 0.1564, H * 0.1260, W * 0.6862, H * 0.3020, shadow);
      }
    } else {
      const crownImg = pickImg('crown', '.detail-crown img');
      const ribbonImg = pickImg('ribbon', '.detail-ribbon img');
      const ribbonShadow = { color: 'rgba(20, 31, 86, 0.16)', blur: H * 0.011, oy: H * 0.007 };
      if (isPC) {
        // Ribbon sits at z-index 14 behind Crown (z-index 15)
        drawImageContain(ctx, ribbonImg, W * 0.1010, H * 0.2969, W * 0.3750, H * 0.2187, ribbonShadow);
        drawImageContain(ctx, crownImg, W * 0.2220, H * 0.1244, W * 0.1330, H * 0.1573);
      } else {
        drawImageContain(ctx, ribbonImg, W * 0.1660, H * 0.2195, W * 0.6680, H * 0.1235, ribbonShadow);
        drawImageContain(ctx, crownImg, W * 0.3840, H * 0.1210, W * 0.2320, H * 0.0865);
      }
    }

    // 4. Exact Heading (Stage Code + Stage Name, OR LOUNGE + Difficulty Pill)
    const headX = isPC ? W * 0.2885 : W * 0.50;
    const headTop = isPC
      ? (detailMode === 'stage5' ? H * 0.4740 : H * 0.4760)
      : (detailMode === 'stage5' ? H * 0.4245 : H * 0.3210);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#152259';
    if (detailMode === 'lounge') {
      const titleFs = Math.round(W * (isPC ? 0.030 : 0.0515));
      ctx.font = isPC
        ? `900 ${titleFs}px "Inter", "Noto Sans JP", sans-serif`
        : `800 ${titleFs}px "Playfair Display", Georgia, serif`;
      ctx.fillText('LOUNGE', headX, headTop);

      const diffText = String(data.difficultyLabel || data.difficulty || 'EASY').toUpperCase();
      const pillFs = Math.round(W * (isPC ? 0.019 : 0.0345));
      ctx.font = `800 ${pillFs}px "Inter", sans-serif`;
      const tw = ctx.measureText(diffText).width;
      const pillPadX = W * (isPC ? 0.0195 : 0.043);
      const pillPadY = H * (isPC ? 0.0072 : 0.0055);
      const pillH = pillFs + pillPadY * 2;
      const pillW = tw + pillPadX * 2;
      const pillY = headTop + titleFs * 1.14 + H * 0.006;

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#152259';
      ctx.lineWidth = Math.max(2.2, H * (isPC ? 0.0028 : 0.0019));
      ctx.beginPath();
      ctx.roundRect(headX - pillW * 0.5, pillY, pillW, pillH, pillH * 0.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#152259';
      ctx.textBaseline = 'middle';
      ctx.fillText(diffText, headX, pillY + pillH * 0.52);
    } else {
      const codeFs = Math.round(W * (isPC ? 0.0225 : 0.0405));
      const nameFs = Math.round(W * (isPC ? 0.0265 : 0.0485));
      const gapY = H * (isPC ? 0.0045 : (detailMode === 'stage5' ? 0.0045 : 0.0028));
      ctx.font = `800 ${codeFs}px "Inter", "Noto Sans JP", sans-serif`;
      ctx.fillText(data.stageLabel || `STAGE ${data.stageId || 2}`, headX, headTop);
      ctx.font = `900 ${nameFs}px "Noto Sans JP", "Inter", sans-serif`;
      ctx.fillText(data.stageName || 'ジャック・カルテット', headX, headTop + codeFs * 1.12 + gapY);
    }
    ctx.restore();

    // 5. Exact Hero Score Fraction (matching .detail-score-wrap & .detail-score-fraction)
    const correct = Math.max(0, Number(data.correctCount ?? 3));
    const total = Math.max(1, Number(data.totalCount ?? 4));
    const isWide = total >= 10 || correct >= 10;
    const scoreX = isPC ? W * 0.3010 : W * 0.50;
    const scoreTop = isPC
      ? (detailMode === 'stage5' ? H * 0.6340 : H * 0.6300)
      : (detailMode === 'stage5' ? H * 0.5180 : H * 0.4090);
    const numFs = Math.round(W * (isPC ? (isWide ? 0.130 : 0.160) : (isWide ? 0.228 : 0.284)));
    const slashFs = Math.round(numFs * 0.66);
    const denFs = Math.round(numFs * 0.70);

    ctx.save();
    ctx.fillStyle = '#152259';
    ctx.textBaseline = 'alphabetic';
    const numStr = String(correct);
    const denStr = String(total);

    ctx.font = `900 ${numFs}px "Playfair Display", Georgia, "Times New Roman", serif`;
    const numW = ctx.measureText(numStr).width;
    ctx.font = `800 ${slashFs}px "Inter", Georgia, serif`;
    const slashW = ctx.measureText('/').width;
    ctx.font = `900 ${denFs}px "Playfair Display", Georgia, "Times New Roman", serif`;
    const denW = ctx.measureText(denStr).width;

    const gap1 = numFs * 0.04;
    const gap2 = numFs * 0.025;
    const totalScoreW = numW + gap1 + slashW + gap2 + denW;
    const baseLineY = scoreTop + numFs * 0.80;
    let curX = scoreX - totalScoreW * 0.5;

    ctx.textAlign = 'left';
    ctx.font = `900 ${numFs}px "Playfair Display", Georgia, "Times New Roman", serif`;
    ctx.fillText(numStr, curX, baseLineY);
    curX += numW + gap1;

    ctx.save();
    ctx.translate(curX + slashW * 0.5, baseLineY - numFs * 0.08);
    ctx.transform(1, 0, -0.07, 1, 0, 0);
    ctx.font = `800 ${slashFs}px "Inter", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('/', 0, 0);
    ctx.restore();
    curX += slashW + gap2;

    ctx.font = `900 ${denFs}px "Playfair Display", Georgia, "Times New Roman", serif`;
    ctx.fillText(denStr, curX, baseLineY);
    ctx.restore();

    // 6. Exact ★ NEW BEST ★ Sticker (only when isNewBest, exact CSS coordinates + drop shadow)
    if (data.isNewBest) {
      const nbX = isPC
        ? (detailMode === 'stage' ? W * 0.3260 : W * 0.3440)
        : (detailMode === 'stage' ? W * 0.5620 : W * 0.5680);
      const nbY = isPC
        ? (detailMode === 'stage' ? H * 0.5960 : (detailMode === 'stage5' ? H * 0.5900 : H * 0.5860))
        : (detailMode === 'stage' ? H * 0.3900 : (detailMode === 'stage5' ? H * 0.4860 : H * 0.3920));
      const nbW = W * (isPC ? 0.1350 : 0.2380);
      const nbH = H * (isPC ? 0.1093 : 0.0610);
      const nbImg = pickImg('newBest', '#detail-new-best img');
      const nbShadow = { color: 'rgba(20, 31, 86, 0.18)', blur: H * 0.007, oy: H * 0.004 };
      drawImageContain(ctx, nbImg, nbX, nbY, nbW, nbH, nbShadow);
    }

    // 7. Exact Stats Plaque (Hearts OR 正答率 | Stopwatch + Time) — NO action/share buttons!
    const colX = W * (isPC ? 0.5385 : 0.1858);
    const colW = W * (isPC ? 0.3515 : 0.6284);
    const plaqueH = colW * (132 / 700);
    const plaqueY = isPC
      ? H * 0.4320
      : (detailMode === 'stage5' ? H * 0.7200 : (detailMode === 'lounge' ? H * 0.6650 : H * 0.6250));

    const plaqueImg = pickImg('plaque', '.detail-stats-plaque-bg');
    if (plaqueImg) {
      ctx.drawImage(plaqueImg, colX, plaqueY, colW, plaqueH);
    }

    const innerPadX = colW * 0.06;
    const innerX = colX + innerPadX;
    const innerW = colW - innerPadX * 2;
    const midX = colX + colW * 0.5;
    const midY = plaqueY + plaqueH * 0.5;

    // Divider
    ctx.save();
    ctx.fillStyle = 'rgba(21, 34, 89, 0.72)';
    const divW = Math.max(1.8, W * 0.0014);
    ctx.fillRect(midX - divW * 0.5, plaqueY + plaqueH * 0.26, divW, plaqueH * 0.48);
    ctx.restore();

    // Left cell: Hearts (Stage 1–4) OR 正答率 (Stage 5 & Lounge)
    const leftCenterX = innerX + (midX - innerX) * 0.5;
    if (detailMode === 'stage') {
      const maxH = Math.max(1, Number(data.maxHearts || 3));
      const leftH = Math.max(0, Math.min(maxH, Number(data.heartsLeft ?? 2)));
      const lostCount = maxH - leftH;
      const heartSize = W * (isPC ? 0.0345 : 0.064);
      const heartGap = W * (isPC ? 0.0075 : 0.0155);
      const totalHW = maxH * heartSize + (maxH - 1) * heartGap;
      let hx = leftCenterX - totalHW * 0.5 + heartSize * 0.5;
      for (let i = 0; i < maxH; i++) {
        drawHeartVector(ctx, hx, midY, heartSize, i >= lostCount);
        hx += heartSize + heartGap;
      }
    } else {
      const acc = typeof data.accuracyPct === 'number'
        ? data.accuracyPct
        : Math.round((correct / total) * 100);
      const lblFs = Math.round(W * (isPC ? 0.0175 : 0.032));
      const valFs = Math.round(W * (isPC ? 0.0285 : 0.051));
      ctx.save();
      ctx.fillStyle = '#152259';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${lblFs}px "Noto Sans JP", sans-serif`;
      const lw = ctx.measureText('正答率').width;
      ctx.font = `900 ${valFs}px "Inter", sans-serif`;
      const vw = ctx.measureText(`${acc}%`).width;
      const gap = W * (isPC ? 0.0055 : 0.013);
      const sx = leftCenterX - (lw + gap + vw) * 0.5;
      ctx.textAlign = 'left';
      ctx.font = `800 ${lblFs}px "Noto Sans JP", sans-serif`;
      ctx.fillText('正答率', sx, midY + valFs * 0.05);
      ctx.font = `900 ${valFs}px "Inter", sans-serif`;
      ctx.fillText(`${acc}%`, sx + lw + gap, midY + valFs * 0.02);
      ctx.restore();
    }

    // Right cell: Stopwatch + Time
    const rightCenterX = midX + (innerX + innerW - midX) * 0.5;
    const timeStr = String(data.timeText || '00:42');
    const timeFs = Math.round(W * (isPC ? 0.0275 : 0.0495));
    const watchW = W * (isPC ? 0.0295 : 0.053);
    const watchH = W * (isPC ? 0.0335 : 0.060);
    const tGap = W * (isPC ? 0.0085 : 0.0165);
    ctx.save();
    ctx.font = `800 ${timeFs}px "Inter", sans-serif`;
    const timeW = ctx.measureText(timeStr).width;
    const startX = rightCenterX - (watchW + tGap + timeW) * 0.5;
    drawStopwatchVector(ctx, startX + watchW * 0.5, midY - watchH * 0.04, watchW, watchH);
    ctx.fillStyle = '#0e1017';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(timeStr, startX + watchW + tGap, midY + timeFs * 0.03);
    ctx.restore();
  }

  function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('PNG export failed'));
        }, 'image/png');
      } catch (err) {
        reject(err);
      }
    });
  }

  async function renderResultScreenshotBlob(detailStageEl, data = {}, device = 'pc') {
    if (document.fonts && document.fonts.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 450)),
      ]);
    }

    const assets = await getCachedAssetImages();

    // Primary pass: untainted pre-bundled Data URI WebP/SVG assets (1:1 faithful on BOTH file:// and http://!)
    const primaryCanvas = document.createElement('canvas');
    try {
      paintResultCardCanvas(primaryCanvas, assets, detailStageEl, data, device, false);
      return await canvasToPngBlob(primaryCanvas);
    } catch (_) {
      // Secondary fallback: try live DOM images if Data URI bundle was unavailable on http://
      const fallbackCanvas = document.createElement('canvas');
      paintResultCardCanvas(fallbackCanvas, assets, detailStageEl, data, device, true);
      return await canvasToPngBlob(fallbackCanvas);
    }
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  // Pre-rendered PNG cache keyed by result payload so SNS clicks can download, copy & open links SYNCHRONOUSLY (zero popup-blocker risk!)
  let preRenderedCache = null;

  function buildCacheKey(data = {}, device = 'pc') {
    return JSON.stringify([
      device,
      Boolean(data.isLounge),
      data.difficulty || '',
      data.difficultyLabel || '',
      Number(data.stageId) || 0,
      data.stageLabel || '',
      data.stageName || '',
      Number(data.correctCount ?? 0),
      Number(data.totalCount ?? 1),
      Number(data.heartsLeft ?? 0),
      Number(data.maxHearts ?? 3),
      data.accuracyPct ?? null,
      data.timeText || '',
      Boolean(data.isNewBest),
    ]);
  }

  function prepareScreenshot(detailStageEl, data = {}, device = 'pc') {
    const key = buildCacheKey(data, device);
    const filename = buildScreenshotFilename(data, device);
    if (preRenderedCache && preRenderedCache.key === key && preRenderedCache.blob) {
      return Promise.resolve(preRenderedCache);
    }
    return renderResultScreenshotBlob(detailStageEl, data, device)
      .then((blob) => {
        preRenderedCache = { key, blob, filename };
        return preRenderedCache;
      })
      .catch(() => null);
  }

  async function saveScreenshot(detailStageEl, data = {}, device = 'pc') {
    const key = buildCacheKey(data, device);
    const filename = buildScreenshotFilename(data, device);
    const blob = (preRenderedCache && preRenderedCache.key === key && preRenderedCache.blob)
      ? preRenderedCache.blob
      : await renderResultScreenshotBlob(detailStageEl, data, device);
    preRenderedCache = { key, blob, filename };
    downloadBlob(blob, filename);
    return { filename, size: blob.size, blob };
  }

  // X (Twitter) Share — ALWAYS opens X intent URL directly & synchronously inside user click,
  // while saving + copying the exact result PNG image for immediate attachment!
  function shareToTwitter(detailStageEl, data = {}, device = 'pc') {
    const intentUrl = buildTwitterIntentUrl(data);
    const key = buildCacheKey(data, device);
    const filename = buildScreenshotFilename(data, device);
    const cachedBlob = (preRenderedCache && preRenderedCache.key === key && preRenderedCache.blob)
      ? preRenderedCache.blob
      : null;

    let clipPromise = Promise.resolve({ imageCopied: false, textCopied: false });
    if (cachedBlob) {
      clipPromise = copyImageToClipboard(cachedBlob);
      downloadBlob(cachedBlob, filename);
    } else {
      renderResultScreenshotBlob(detailStageEl, data, device)
        .then((blob) => {
          preRenderedCache = { key, blob, filename };
          downloadBlob(blob, filename);
        })
        .catch(() => {});
    }

    // Open X compose link synchronously in the click event so popup blockers never block navigation!
    window.open(intentUrl, '_blank', 'noopener,noreferrer');

    return clipPromise.then((clipRes) => ({
      method: 'direct-twitter-link',
      intentUrl,
      filename,
      size: cachedBlob ? cachedBlob.size : 0,
      imageCopied: Boolean(clipRes && clipRes.imageCopied),
    }));
  }

  // Instagram Share — ALWAYS opens Instagram link directly & synchronously inside user click,
  // while saving + copying the exact result PNG image & caption for immediate posting!
  function shareToInstagram(detailStageEl, data = {}, device = 'pc') {
    const key = buildCacheKey(data, device);
    const filename = buildScreenshotFilename(data, device);
    const text = buildShareText(data);
    const url = buildResultUrl(data);
    const fullCaption = /^https?:\/\//i.test(url) ? `${text}\n${url}` : text;
    const cachedBlob = (preRenderedCache && preRenderedCache.key === key && preRenderedCache.blob)
      ? preRenderedCache.blob
      : null;

    let clipPromise = Promise.resolve({ imageCopied: false, textCopied: false });
    if (cachedBlob) {
      clipPromise = copyImageToClipboard(cachedBlob, fullCaption);
      downloadBlob(cachedBlob, filename);
    } else {
      clipPromise = copyText(fullCaption).then((textCopied) => ({ imageCopied: false, textCopied }));
      renderResultScreenshotBlob(detailStageEl, data, device)
        .then((blob) => {
          preRenderedCache = { key, blob, filename };
          downloadBlob(blob, filename);
        })
        .catch(() => {});
    }

    // Open Instagram directly & synchronously inside the click event!
    window.open(INSTAGRAM_DIRECT_URL, '_blank', 'noopener,noreferrer');

    return clipPromise.then((clipRes) => ({
      method: 'direct-instagram-link',
      url: INSTAGRAM_DIRECT_URL,
      filename,
      size: cachedBlob ? cachedBlob.size : 0,
      imageCopied: Boolean(clipRes && clipRes.imageCopied),
      textCopied: Boolean(clipRes && clipRes.textCopied),
    }));
  }

  window.ResultShare = {
    INSTAGRAM_DIRECT_URL,
    buildResultUrl,
    buildShareText,
    buildTwitterIntentUrl,
    buildScreenshotFilename,
    copyText,
    copyImageToClipboard,
    prepareScreenshot,
    renderResultScreenshotBlob,
    saveScreenshot,
    shareToInstagram,
    shareToTwitter,
  };
})();
