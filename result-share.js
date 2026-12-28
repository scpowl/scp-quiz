/* ==========================================================================
   SCP QUIZ ROYALE — RESULT SHARE & 1:1 FAITHFUL SCREENSHOT EXPORT ENGINE
   - Renders the exact live Result screen artwork (Crown/Ribbon, Stage 5 Jester,
     NEW BEST sticker, R-Spade playing-card frame, ornate stats plaque) at full
     resolution (PC 1600x900 / Mobile 900x1600) WITHOUT action or share buttons.
   - Uses pre-bundled Data URI assets (data/result-share-assets.js) so Canvas
     export NEVER taints on file:// or http://.
   - X (Twitter): opens the X Web Intent composer directly with share text + URL
     (no image attachment or automatic download).
   - LINE: opens the LINE Share URL directly with share text + URL.
   ========================================================================== */

(() => {
  'use strict';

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
      const mode = data.isLounge ? 'lounge' : (Number(data.stageId) === 4 ? 'stage5' : 'stage');
      url.searchParams.set('result', '1');
      url.searchParams.set('mode', mode);
      if (mode === 'lounge') {
        url.searchParams.set('diff', String(data.difficulty || 'easy').toLowerCase());
      } else {
        url.searchParams.set('stage', String(Math.max(1, Math.min(4, Number(data.stageId) || 1))));
        if (mode === 'stage') {
          url.searchParams.set('hearts', String(Math.max(0, Number(data.heartsLeft ?? 2))));
          if (Number(data.maxHearts) === 1) {
            url.searchParams.set('maxhearts', '1');
          }
        }
      }
      url.searchParams.set('correct', String(Math.max(0, Number(data.correctCount ?? 3))));
      url.searchParams.set('total', String(Math.max(1, Number(data.totalCount ?? 4))));
      const passRate = typeof data.passRatePct === 'number' && Number.isFinite(data.passRatePct)
        ? Math.max(0, Math.min(100, Math.round(data.passRatePct)))
        : 0;
      url.searchParams.set('passrate', String(passRate));
      url.searchParams.set('time', String(data.timeText || '00:42'));
      url.searchParams.set('newbest', data.isNewBest ? '1' : '0');
      if (data.noHintClear) url.searchParams.set('nohint', '1');
      if (data.oneLifeClear) url.searchParams.set('onelife', '1');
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
    const passRate = typeof data.passRatePct === 'number' && Number.isFinite(data.passRatePct)
      ? Math.max(0, Math.min(100, Math.round(data.passRatePct)))
      : 0;
    const timeText = data.timeText || '00:42';
    const medals = [];
    if (data.noHintClear) medals.push('🏅ノーヒントクリア');
    if (data.oneLifeClear) medals.push('🏅ワンライフ');
    const medalLine = medals.length ? `\n${medals.join(' ')}` : '';
    const newBestLine = data.isNewBest ? '\n★ NEW BEST 更新！' : '';

    if (data.isLounge) {
      const diff = String(data.difficultyLabel || data.difficulty || 'EASY').toUpperCase();
      return `【SCP QUIZ ROYALE】LOUNGE（${diff}）に挑戦！☕🃏\nスコア：${correct} / ${total}（正答率 ${acc}% ｜ パス率 ${passRate}%）｜ タイム：${timeText}${medalLine}${newBestLine}\n#SCPQuizRoyale #クイズ`;
    }

    if (Number(data.stageId) === 4) {
      return `【SCP QUIZ ROYALE】STAGE 4「${data.stageName || 'オール・イン: ジョーカー'}」に挑戦！🃏👑\nスコア：${correct} / ${total}（正答率 ${acc}% ｜ パス率 ${passRate}%）｜ タイム：${timeText}${medalLine}${newBestLine}\n#SCPQuizRoyale #クイズ`;
    }

    const maxH = Math.max(1, Number(data.maxHearts || 3));
    const leftH = Math.max(0, Math.min(maxH, Number(data.heartsLeft ?? 2)));
    const heartsStr = '♥'.repeat(leftH) + '♡'.repeat(maxH - leftH);
    const stageLabel = data.stageLabel || `STAGE ${data.stageId || 1}`;
    const stageName = data.stageName || 'ジャック・カルテット';
    return `【SCP QUIZ ROYALE】${stageLabel}「${stageName}」クリア！🃏✨\nスコア：${correct} / ${total} ｜ 残ライフ：${heartsStr} ｜ パス率：${passRate}% ｜ タイム：${timeText}${medalLine}${newBestLine}\n#SCPQuizRoyale #クイズ`;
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

  function buildLineShareUrl(data = {}) {
    const text = buildShareText(data);
    const resultUrl = buildResultUrl(data);
    const fullText = /^https?:\/\//i.test(resultUrl) ? `${text}\n${resultUrl}` : text;
    return `https://line.me/R/share?text=${encodeURIComponent(fullText)}`;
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

  function traceScallopPath(ctx, cx, cy, R, A, N) {
    const pts = [];
    const steps = N * 4;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
      const r = R + A * Math.cos(N * (a + Math.PI / 2));
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    ctx.beginPath();
    for (let i = 0; i < steps; i++) {
      const p0 = pts[(i - 1 + steps) % steps];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % steps];
      const p3 = pts[(i + 2) % steps];
      const c1x = p1[0] + (p2[0] - p0[0]) / 6;
      const c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6;
      const c2y = p2[1] - (p3[1] - p1[1]) / 6;
      if (i === 0) ctx.moveTo(p1[0], p1[1]);
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2[0], p2[1]);
    }
    ctx.closePath();
  }

  function drawCurvedRibbonText(ctx, text, fontSize, letterSpacing) {
    const chars = Array.from(text);
    ctx.font = `900 ${fontSize}px "Noto Sans JP", "Inter", sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Quadratic curve M(32,163) Q(100,145) (168,163)
    const p0 = [32, 163];
    const p1 = [100, 145];
    const p2 = [168, 163];
    const evalPt = (t) => {
      const mt = 1 - t;
      return [
        mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
        mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
      ];
    };
    const evalTan = (t) => {
      const mt = 1 - t;
      return [
        2 * mt * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]),
        2 * mt * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]),
      ];
    };

    // Approximate arc length table
    const samples = 80;
    const cumLen = [0];
    let prev = evalPt(0);
    for (let i = 1; i <= samples; i++) {
      const cur = evalPt(i / samples);
      cumLen.push(cumLen[i - 1] + Math.hypot(cur[0] - prev[0], cur[1] - prev[1]));
      prev = cur;
    }
    const totalArc = cumLen[samples];
    const tAtArc = (s) => {
      const clamped = Math.max(0, Math.min(totalArc, s));
      for (let i = 1; i <= samples; i++) {
        if (cumLen[i] >= clamped) {
          const span = cumLen[i] - cumLen[i - 1] || 1;
          return ((i - 1) + (clamped - cumLen[i - 1]) / span) / samples;
        }
      }
      return 1;
    };

    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + letterSpacing * Math.max(0, chars.length - 1);
    let cursor = (totalArc - totalW) * 0.5;
    for (let i = 0; i < chars.length; i++) {
      const mid = cursor + widths[i] * 0.5;
      const t = tAtArc(mid);
      const [x, y] = evalPt(t);
      const [dx, dy] = evalTan(t);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
      cursor += widths[i] + letterSpacing;
    }
  }

  function drawClearMedalVector(ctx, cx, cy, width, kind) {
    const isNoHint = kind === 'nohint';
    const gold = '#f2c43a';
    const goldRim = '#dba822';
    const body = isNoHint ? '#18285c' : '#e2263b';
    const tail = isNoHint ? '#111d46' : '#bd1b2e';
    const fold = isNoHint ? '#0b1433' : '#8e1322';
    const emblemStroke = isNoHint ? '#111d46' : '#961927';
    const scale = width / 200;
    const h = 198 * scale;

    ctx.save();
    ctx.shadowColor = 'rgba(20, 31, 86, 0.16)';
    ctx.shadowBlur = width * 0.06;
    ctx.shadowOffsetY = width * 0.03;
    ctx.translate(cx - width * 0.5, cy - h * 0.5);
    ctx.scale(scale, scale);

    // Outer gold scalloped seal
    traceScallopPath(ctx, 100, 86, 68.5, 4.2, 8);
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = goldRim;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner colored scalloped body
    traceScallopPath(ctx, 100, 86, 62.2, 3.5, 8);
    ctx.fillStyle = body;
    ctx.fill();

    // Inner gold ring
    ctx.beginPath();
    ctx.arc(100, 86, 50.5, 0, Math.PI * 2);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Center emblem
    ctx.fillStyle = gold;
    ctx.strokeStyle = emblemStroke;
    ctx.lineJoin = 'round';
    if (isNoHint) {
      const pts = [
        [100, 50], [105.4, 71.2], [118.2, 65.8], [112.8, 78.6],
        [134, 84], [112.8, 89.4], [118.2, 102.2], [105.4, 96.8],
        [100, 118], [94.6, 96.8], [81.8, 102.2], [87.2, 89.4],
        [66, 84], [87.2, 78.6], [81.8, 65.8], [94.6, 71.2],
      ];
      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    } else {
      // Crown
      ctx.beginPath();
      ctx.moveTo(84.5, 67);
      ctx.lineTo(79.5, 53.5);
      ctx.lineTo(92, 61.5);
      ctx.lineTo(100, 49.5);
      ctx.lineTo(108, 61.5);
      ctx.lineTo(120.5, 53.5);
      ctx.lineTo(115.5, 67);
      ctx.quadraticCurveTo(100, 71.5, 84.5, 67);
      ctx.closePath();
      ctx.lineWidth = 2.2;
      ctx.fill();
      ctx.stroke();

      [[79.5, 52.5, 2.7], [100, 48.5, 3.0], [120.5, 52.5, 2.7]].forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.lineWidth = 1.8;
        ctx.fill();
        ctx.stroke();
      });

      // Heart
      ctx.beginPath();
      ctx.moveTo(100, 117.5);
      ctx.bezierCurveTo(85.5, 106.5, 75, 96.5, 76.5, 86.5);
      ctx.bezierCurveTo(78, 77.2, 90, 74.5, 100, 84.2);
      ctx.bezierCurveTo(110, 74.5, 122, 77.2, 123.5, 86.5);
      ctx.bezierCurveTo(125, 96.5, 114.5, 106.5, 100, 117.5);
      ctx.closePath();
      ctx.lineWidth = 2.3;
      ctx.fill();
      ctx.stroke();
    }

    // Notched ribbon tails
    ctx.fillStyle = tail;
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(44, 149); ctx.lineTo(10, 159); ctx.lineTo(21, 172); ctx.lineTo(13, 187); ctx.lineTo(54, 174);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(156, 149); ctx.lineTo(190, 159); ctx.lineTo(179, 172); ctx.lineTo(187, 187); ctx.lineTo(146, 174);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Fold shadows
    ctx.fillStyle = fold;
    ctx.beginPath(); ctx.moveTo(34, 174); ctx.lineTo(54, 174); ctx.lineTo(54, 162); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(166, 174); ctx.lineTo(146, 174); ctx.lineTo(146, 162); ctx.closePath(); ctx.fill();

    // Front arched banner
    ctx.fillStyle = body;
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(27, 151);
    ctx.quadraticCurveTo(100, 132, 173, 151);
    ctx.lineTo(167, 178);
    ctx.quadraticCurveTo(100, 159, 33, 178);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Curved ribbon text
    if (isNoHint) {
      drawCurvedRibbonText(ctx, 'ノーヒントクリア', 14.0, -0.3);
    } else {
      drawCurvedRibbonText(ctx, 'ワンライフ', 16.2, 0.8);
    }

    ctx.restore();
  }

  function paintResultCardCanvas(canvas, assets, detailStageEl, data, device, allowDomFallback) {
    const isPC = device !== 'mobile';
    const W = isPC ? 1600 : 900;
    const H = isPC ? 900 : 1600;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const detailMode = data.isLounge ? 'lounge' : (Number(data.stageId) === 4 ? 'stage5' : 'stage');
    const medalKinds = [];
    if (data.noHintClear) medalKinds.push('nohint');
    if (data.oneLifeClear) medalKinds.push('onelife');
    const hasMedals = medalKinds.length > 0;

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
      } else if (hasMedals) {
        drawImageContain(ctx, jesterImg, W * 0.2550, H * 0.0980, W * 0.4900, H * 0.2180, shadow);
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
      } else if (hasMedals) {
        drawImageContain(ctx, ribbonImg, W * 0.2575, H * 0.1640, W * 0.4850, H * 0.0900, ribbonShadow);
        drawImageContain(ctx, crownImg, W * 0.4180, H * 0.1000, W * 0.1640, H * 0.0600);
      } else {
        drawImageContain(ctx, ribbonImg, W * 0.1660, H * 0.2195, W * 0.6680, H * 0.1235, ribbonShadow);
        drawImageContain(ctx, crownImg, W * 0.3840, H * 0.1210, W * 0.2320, H * 0.0865);
      }
    }

    // 4. Exact Heading (Stage Code + Stage Name, OR LOUNGE + Difficulty Pill)
    const headX = isPC ? W * 0.2885 : W * 0.50;
    const headTop = isPC
      ? (detailMode === 'stage5' ? H * 0.4740 : H * 0.4760)
      : (hasMedals
          ? (detailMode === 'stage5' ? H * 0.3200 : H * 0.2490)
          : (detailMode === 'stage5' ? H * 0.4245 : H * 0.3210));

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
      const codeFs = Math.round(W * (isPC ? 0.0225 : (hasMedals ? 0.0345 : 0.0405)));
      const nameFs = Math.round(W * (isPC ? 0.0265 : (hasMedals ? 0.0410 : 0.0485)));
      const gapY = H * (isPC ? 0.0045 : (detailMode === 'stage5' ? 0.0045 : 0.0024));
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
      : (hasMedals
          ? (detailMode === 'stage5' ? H * 0.3980 : H * 0.3240)
          : (detailMode === 'stage5' ? H * 0.5180 : H * 0.4090));
    const numFs = Math.round(W * (isPC ? (isWide ? 0.130 : 0.160) : (hasMedals ? (isWide ? 0.188 : 0.222) : (isWide ? 0.228 : 0.284))));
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
        : (hasMedals ? W * 0.5560 : (detailMode === 'stage' ? W * 0.5620 : W * 0.5680));
      const nbY = isPC
        ? (detailMode === 'stage' ? H * 0.5960 : (detailMode === 'stage5' ? H * 0.5900 : H * 0.5860))
        : (hasMedals
            ? (detailMode === 'stage5' ? H * 0.3760 : H * 0.3090)
            : (detailMode === 'stage' ? H * 0.3900 : (detailMode === 'stage5' ? H * 0.4860 : H * 0.3920)));
      const nbW = W * (isPC ? 0.1350 : (hasMedals ? 0.2020 : 0.2380));
      const nbH = H * (isPC ? 0.1093 : (hasMedals ? 0.0520 : 0.0610));
      const nbImg = pickImg('newBest', '#detail-new-best img');
      const nbShadow = { color: 'rgba(20, 31, 86, 0.18)', blur: H * 0.007, oy: H * 0.004 };
      drawImageContain(ctx, nbImg, nbX, nbY, nbW, nbH, nbShadow);
    }

    // 6B. Clear Medals (ノーヒントクリア & ワンライフ) right above the Stats Plaque!
    const colX = W * (isPC ? 0.5385 : 0.1725);
    const colW = W * (isPC ? 0.3515 : 0.6550);
    const plaqueH = colW * (isPC ? (132 / 700) : (146 / 700));
    const plaqueY = isPC
      ? (hasMedals ? H * 0.5400 : H * 0.4320)
      : (hasMedals
          ? H * 0.6900
          : (detailMode === 'stage5' ? H * 0.7200 : (detailMode === 'lounge' ? H * 0.6650 : H * 0.6250)));

    if (hasMedals) {
      const medalW = W * (isPC ? 0.145 : 0.255);
      const medalH = medalW * (198 / 200);
      const medalGap = W * (isPC ? 0.025 : 0.042);
      const totalMW = medalKinds.length * medalW + (medalKinds.length - 1) * medalGap;
      const colCenterX = colX + colW * 0.5;
      const medalCy = plaqueY - H * (isPC ? 0.036 : 0.028) - medalH * 0.5;
      let mx = colCenterX - totalMW * 0.5 + medalW * 0.5;
      medalKinds.forEach((kind) => {
        drawClearMedalVector(ctx, mx, medalCy, medalW, kind);
        mx += medalW + medalGap;
      });
    }

    // 7. Exact 3-Column Stats Plaque (Hearts/正答率 | パス率 | Stopwatch + Time) — NO action/share buttons!
    const plaqueImg = pickImg('plaque', '.detail-stats-plaque-bg');
    if (plaqueImg) {
      ctx.drawImage(plaqueImg, colX, plaqueY, colW, plaqueH);
    }

    const innerPadX = colW * 0.036;
    const innerX = colX + innerPadX;
    const innerW = colW - innerPadX * 2;
    const cellW = innerW / 3;
    const div1X = innerX + cellW;
    const div2X = innerX + cellW * 2;
    const midY = plaqueY + plaqueH * 0.5;

    // Two Dividers
    ctx.save();
    ctx.fillStyle = 'rgba(21, 34, 89, 0.72)';
    const divW = Math.max(1.8, W * 0.0014);
    ctx.fillRect(div1X - divW * 0.5, plaqueY + plaqueH * 0.26, divW, plaqueH * 0.48);
    ctx.fillRect(div2X - divW * 0.5, plaqueY + plaqueH * 0.26, divW, plaqueH * 0.48);
    ctx.restore();

    const drawLabeledPct = (cx, labelText, pctVal) => {
      ctx.save();
      ctx.fillStyle = '#152259';
      if (isPC) {
        const lblFs = Math.round(W * 0.0124);
        const valFs = Math.round(W * 0.0192);
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${lblFs}px "Noto Sans JP", sans-serif`;
        const lw = ctx.measureText(labelText).width;
        ctx.font = `900 ${valFs}px "Inter", sans-serif`;
        const vw = ctx.measureText(`${pctVal}%`).width;
        const gap = W * 0.0036;
        const sx = cx - (lw + gap + vw) * 0.5;
        ctx.textAlign = 'left';
        ctx.font = `800 ${lblFs}px "Noto Sans JP", sans-serif`;
        ctx.fillText(labelText, sx, midY + valFs * 0.05);
        ctx.font = `900 ${valFs}px "Inter", sans-serif`;
        ctx.fillText(`${pctVal}%`, sx + lw + gap, midY + valFs * 0.02);
      } else {
        const lblFs = Math.round(W * 0.0235);
        const valFs = Math.round(W * 0.0390);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${lblFs}px "Noto Sans JP", sans-serif`;
        ctx.fillText(labelText, cx, midY - plaqueH * 0.19);
        ctx.font = `900 ${valFs}px "Inter", sans-serif`;
        ctx.fillText(`${pctVal}%`, cx, midY + plaqueH * 0.17);
      }
      ctx.restore();
    };

    // Cell 1: Hearts (Stage 1–4) OR 正答率 (Stage 5 & Lounge)
    const c1X = innerX + cellW * 0.5;
    if (detailMode === 'stage') {
      const maxH = Math.max(1, Number(data.maxHearts || 3));
      const leftH = Math.max(0, Math.min(maxH, Number(data.heartsLeft ?? 2)));
      const lostCount = maxH - leftH;
      const heartSize = W * (isPC ? 0.0235 : 0.0420);
      const heartGap = W * (isPC ? 0.0045 : 0.0090);
      const totalHW = maxH * heartSize + (maxH - 1) * heartGap;
      let hx = c1X - totalHW * 0.5 + heartSize * 0.5;
      for (let i = 0; i < maxH; i++) {
        drawHeartVector(ctx, hx, midY, heartSize, i >= lostCount);
        hx += heartSize + heartGap;
      }
    } else {
      const acc = typeof data.accuracyPct === 'number'
        ? data.accuracyPct
        : Math.round((correct / total) * 100);
      drawLabeledPct(c1X, '正答率', acc);
    }

    // Cell 2: パス率
    const c2X = innerX + cellW * 1.5;
    const passRate = typeof data.passRatePct === 'number' && Number.isFinite(data.passRatePct)
      ? Math.max(0, Math.min(100, Math.round(data.passRatePct)))
      : 0;
    drawLabeledPct(c2X, 'パス率', passRate);

    // Cell 3: Stopwatch + Time
    const c3X = innerX + cellW * 2.5;
    const timeStr = String(data.timeText || '00:42');
    const timeFs = Math.round(W * (isPC ? 0.0192 : 0.0375));
    const watchW = W * (isPC ? 0.0205 : 0.0375);
    const watchH = W * (isPC ? 0.0235 : 0.0425);
    const tGap = W * (isPC ? 0.0045 : 0.0090);
    ctx.save();
    ctx.font = `800 ${timeFs}px "Inter", sans-serif`;
    const timeW = ctx.measureText(timeStr).width;
    const startX = c3X - (watchW + tGap + timeW) * 0.5;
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
      data.passRatePct ?? 0,
      Boolean(data.noHintClear),
      Boolean(data.oneLifeClear),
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

  // X (Twitter) Share — opens X Web Intent directly with share text & URL only (no image attachment)
  function shareToTwitter(data = {}) {
    const payload = (data && data.nodeType === 1) ? (arguments[1] || {}) : (data || {});
    const intentUrl = buildTwitterIntentUrl(payload);
    window.open(intentUrl, '_blank', 'noopener,noreferrer');
    return {
      method: 'direct-twitter-link',
      intentUrl,
    };
  }

  // LINE Share — opens LINE Share URL directly with share text & URL
  function shareToLine(data = {}) {
    const payload = (data && data.nodeType === 1) ? (arguments[1] || {}) : (data || {});
    const shareUrl = buildLineShareUrl(payload);
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
    return {
      method: 'direct-line-link',
      shareUrl,
    };
  }

  window.ResultShare = {
    buildResultUrl,
    buildShareText,
    buildTwitterIntentUrl,
    buildLineShareUrl,
    buildScreenshotFilename,
    copyText,
    prepareScreenshot,
    renderResultScreenshotBlob,
    saveScreenshot,
    shareToLine,
    shareToTwitter,
  };
})();
