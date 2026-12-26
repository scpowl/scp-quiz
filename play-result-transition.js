/* ==========================================================================
   TRUMP CASINO QUIZ — 3-SCREEN UNIFIED PRINT TRANSITION ENGINE
   Flow:
     1) PLAY → WIN / LOSE:
        Rapid White-Out Fade → Blank Paper → Top-to-Bottom Sketch Print
        → Top-to-Bottom Multi-Color Overprint → Land on WIN / LOSE
     2) WIN → RESULT DETAIL (Automatic after brief hold, or click/tap/Enter):
        Rapid White-Out Fade → Blank Paper → Top-to-Bottom Sketch Print (No NEW BEST)
        → Top-to-Bottom Multi-Color Overprint (No NEW BEST) → Land
        → ★ NEW BEST ★ Sticker Paste Action + Golden Seal Glint
   Page-peel abolished; print choreography prioritized; all result buttons disabled.
   ========================================================================== */

(() => {
  'use strict';

  function createRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function buildRaggedWipePolygon(scanYNorm, jitterProfile, ampNorm) {
    if (scanYNorm <= 0) return 'inset(0 0 100% 0)';
    if (scanYNorm >= 1.12) return 'none';
    const pts = ['0% 0%', '100% 0%'];
    const n = jitterProfile.length;
    for (let i = n - 1; i >= 0; i--) {
      const xPct = (i / (n - 1)) * 100;
      const yPct = clamp((scanYNorm + jitterProfile[i] * ampNorm) * 100, 0, 100);
      pts.push(`${xPct.toFixed(2)}% ${yPct.toFixed(2)}%`);
    }
    return `polygon(${pts.join(',')})`;
  }

  function buildDetailHeartMarkup(heartsLeft, maxHearts, isSketch, uidPrefix) {
    const lostCount = clamp(maxHearts - heartsLeft, 0, maxHearts);
    let html = '';
    if (isSketch) {
      html += `
        <svg width="0" height="0" style="position:absolute" aria-hidden="true">
          <defs>
            <pattern id="${uidPrefix}-hl" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-40)">
              <line x1="0" y1="0" x2="0" y2="6" stroke="#5b5f66" stroke-width="1.5"/>
            </pattern>
            <pattern id="${uidPrefix}-hd" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-40)">
              <line x1="0" y1="0" x2="0" y2="5" stroke="#42464d" stroke-width="2.1"/>
            </pattern>
          </defs>
        </svg>`;
      for (let i = 0; i < maxHearts; i++) {
        if (i < lostCount) {
          html += `
            <svg class="detail-heart-svg" viewBox="0 0 64 58" aria-hidden="true">
              <path d="M29.8 14.5 C24.8 4.2 8.2 4.4 5.4 17.6 C3.1 28.4 14.6 40.4 30.2 52.8 L26.4 39.2 L32.2 31.2 L25.6 22.8 Z" fill="url(#${uidPrefix}-hl)" stroke="#4c5058" stroke-width="2.2" stroke-linejoin="round"/>
              <path d="M34.2 14.5 C39.2 4.2 55.8 4.4 58.6 17.6 C60.9 28.4 49.4 40.4 33.8 52.8 L30.8 40.2 L36.4 32.0 L29.8 23.4 Z" fill="url(#${uidPrefix}-hl)" stroke="#4c5058" stroke-width="2.2" stroke-linejoin="round"/>
            </svg>`;
        } else {
          html += `
            <svg class="detail-heart-svg" viewBox="0 0 64 58" aria-hidden="true">
              <path d="M32 53.5 C15.2 40.6 4.2 28.8 6.4 17.8 C8.8 5.6 24.4 4.8 32 15.2 C39.6 4.8 55.2 5.6 57.6 17.8 C59.8 28.8 48.8 40.6 32 53.5 Z" fill="url(#${uidPrefix}-hd)" stroke="#3e4249" stroke-width="2.4" stroke-linejoin="round"/>
            </svg>`;
        }
      }
      return html;
    }

    for (let i = 0; i < maxHearts; i++) {
      if (i < lostCount) {
        html += `
          <svg class="detail-heart-svg" viewBox="0 0 64 58" aria-hidden="true">
            <path d="M30.2 14.4 C25.0 3.8 7.8 4.4 5.2 17.8 C2.9 29.0 14.6 41.2 30.8 53.6 L26.2 39.2 L32.2 30.8 L25.4 22.6 Z" fill="#8b8f96"/>
            <path d="M33.8 14.4 C39.0 3.8 56.2 4.4 58.8 17.8 C61.1 29.0 49.4 41.2 33.2 53.6 L30.6 40.0 L36.6 31.6 L29.8 23.2 Z" fill="#8b8f96"/>
          </svg>`;
      } else {
        html += `
          <svg class="detail-heart-svg" viewBox="0 0 64 58" aria-hidden="true">
            <path d="M32 54 C14.8 40.8 3.6 28.8 5.9 17.6 C8.4 5.0 24.4 4.2 32 14.9 C39.6 4.2 55.6 5.0 58.1 17.6 C60.4 28.8 49.2 40.8 32 54 Z" fill="#dc244c"/>
          </svg>`;
      }
    }
    return html;
  }

  function createResultHostDOM(device) {
    const frameWin = device === 'pc' ? 'assets/result/frame-win-pc.svg' : 'assets/result/frame-win-sp.svg';
    const frameLose = device === 'pc' ? 'assets/result/frame-lose-pc.svg' : 'assets/result/frame-lose-sp.svg';
    const frameWinSketch = device === 'pc' ? 'assets/result/frame-win-sketch-pc.svg' : 'assets/result/frame-win-sketch-sp.svg';
    const frameLoseSketch = device === 'pc' ? 'assets/result/frame-lose-sketch-pc.svg' : 'assets/result/frame-lose-sketch-sp.svg';
    const frameDetail = device === 'pc' ? 'assets/result-detail/frame-result-pc.svg' : 'assets/result-detail/frame-result-sp.svg';
    const frameDetailSketch = device === 'pc' ? 'assets/result-detail/frame-result-sketch-pc.svg' : 'assets/result-detail/frame-result-sketch-sp.svg';
    const s5JesterColor1x = device === 'pc' ? 'assets/result-detail/s5-jester-result-pc-color.webp' : 'assets/result-detail/s5-jester-result-sp-color.webp';
    const s5JesterColor2x = device === 'pc' ? 'assets/result-detail/s5-jester-result-pc-color-2x.webp' : 'assets/result-detail/s5-jester-result-sp-color-2x.webp';
    const s5JesterSketch1x = device === 'pc' ? 'assets/result-detail/s5-jester-result-pc-sketch.webp' : 'assets/result-detail/s5-jester-result-sp-sketch.webp';
    const s5JesterSketch2x = device === 'pc' ? 'assets/result-detail/s5-jester-result-pc-sketch-2x.webp' : 'assets/result-detail/s5-jester-result-sp-sketch-2x.webp';
    const s5JesterW = device === 'pc' ? 760 : 772;
    const s5JesterH = device === 'pc' ? 496 : 604;

    const frameW = device === 'pc' ? 2000 : 756;
    const frameH = device === 'pc' ? 1125 : 1344;
    const loseFrameW = device === 'pc' ? 2000 : 1125;
    const loseFrameH = device === 'pc' ? 1125 : 2000;

    const arrowSvg = `
      <svg class="btn-arrow-icon" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M5 14h17"/>
        <path d="M15.5 7.5L22 14l-6.5 6.5"/>
      </svg>`;

    const watchSketchSvg = `
      <svg class="detail-watch-svg" viewBox="0 0 56 64" fill="none" aria-hidden="true">
        <rect x="21" y="4" width="14" height="5" rx="2" fill="#4f535a"/>
        <rect x="25.5" y="9" width="5" height="5" fill="#4f535a"/>
        <path d="M44 17 L48.5 13" stroke="#4f535a" stroke-width="4.2" stroke-linecap="round"/>
        <circle cx="28" cy="36" r="21" stroke="#3f434a" stroke-width="4.4" fill="#faf9f6"/>
        <circle cx="28" cy="36" r="18.2" stroke="#7d8189" stroke-width="1.2" fill="none"/>
        <path d="M28 24 V36 L36 41" stroke="#3f434a" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="28" cy="36" r="2.2" fill="#3f434a"/>
      </svg>`;

    const watchColorSvg = `
      <svg class="detail-watch-svg" viewBox="0 0 56 64" fill="none" aria-hidden="true">
        <rect x="20.5" y="4" width="15" height="5.2" rx="2.2" fill="#152259"/>
        <rect x="25.5" y="9" width="5" height="5" fill="#152259"/>
        <path d="M44.5 17.5 L49.2 13.2" stroke="#152259" stroke-width="4.4" stroke-linecap="round"/>
        <circle cx="28" cy="36" r="21" stroke="#152259" stroke-width="4.6" fill="#ffffff"/>
        <path d="M28 23.5 V36 L36.5 41.2" stroke="#152259" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="28" cy="36" r="2.4" fill="#152259"/>
      </svg>`;

    // Brand Logo & Crisp Vector Share Icons (currentColor for high-contrast playing-card aesthetic)
    const shareXSvg = `
      <svg class="detail-share-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
      </svg>`;

    const shareIgSvg = `
      <svg class="detail-share-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="2.75" y="2.75" width="18.5" height="18.5" rx="5.2"/>
        <circle cx="12" cy="12" r="4.15"/>
        <circle cx="17.45" cy="6.6" r="1.15" fill="currentColor" stroke="none"/>
      </svg>`;

    const shareScreenshotSvg = `
      <svg class="detail-share-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4.5 7.75h2.35l1.55-2.15A1.2 1.2 0 0 1 9.38 5.1h5.24c.39 0 .76.19.98.5l1.55 2.15h2.35A1.75 1.75 0 0 1 21.25 9.5v8.25A1.75 1.75 0 0 1 19.5 19.5h-15A1.75 1.75 0 0 1 2.75 17.75V9.5A1.75 1.75 0 0 1 4.5 7.75Z"/>
        <circle cx="12" cy="13.5" r="3.45"/>
      </svg>`;

    const shareLinkSvg = `
      <svg class="detail-share-icon detail-share-icon--default" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M10.2 13.8a4.5 4.5 0 0 0 6.36 0l2.83-2.83a4.5 4.5 0 0 0-6.36-6.36l-1.5 1.49"/>
        <path d="M13.8 10.2a4.5 4.5 0 0 0-6.36 0l-2.83 2.83a4.5 4.5 0 1 0 6.36 6.36l1.49-1.49"/>
      </svg>`;

    const shareCheckSvg = `
      <svg class="detail-share-icon detail-share-icon--copied" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4.5 12.75 9.5 17.75 19.5 7.25"/>
      </svg>`;

    const shareFailSvg = `
      <svg class="detail-share-icon detail-share-icon--failed" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">
        <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/>
      </svg>`;

    const host = document.createElement('div');
    host.id = 'result-transition-host';
    host.className = 'result-transition-host';
    host.setAttribute('aria-hidden', 'true');

    host.innerHTML = `
      <!-- Layer 1A: Blank Matte White Paper -->
      <div class="blank-paper-sheet" aria-hidden="true"></div>

      <!-- Layer 1B: WIN / FINISH / LOSE Pencil / Chalk Sketch Print Layer (Purely Decorative, Inert) -->
      <div id="result-sketch-layer" class="result-sketch-layer" data-device="${device}" data-result="win" aria-hidden="true" inert>
        <img class="sketch-frame-svg only-win-or-finish" src="${frameWinSketch}" width="${frameW}" height="${frameH}" alt="" decoding="async">
        <img class="sketch-frame-svg only-lose" src="${frameLoseSketch}" width="${loseFrameW}" height="${loseFrameH}" alt="" decoding="async">

        <div class="sketch-hero sketch-hero-win only-win">
          <picture>
            <source srcset="assets/result/win-sketch-art.webp 1x, assets/result/win-sketch-art-2x.webp 2x" type="image/webp">
            <img src="assets/result/win-sketch-art-2x.webp" width="820" height="928" alt="" decoding="async">
          </picture>
        </div>

        <div class="sketch-hero sketch-hero-finish only-finish">
          <picture>
            <source srcset="assets/result/finish-sketch-art.webp 1x, assets/result/finish-sketch-art-2x.webp 2x" type="image/webp">
            <img src="assets/result/finish-sketch-art-2x.webp" width="844" height="960" alt="" decoding="async">
          </picture>
        </div>

        <div class="sketch-hero sketch-hero-lose only-lose">
          <picture>
            <source srcset="assets/result/lose-sketch-art.webp 1x, assets/result/lose-sketch-art-2x.webp 2x" type="image/webp">
            <img src="assets/result/lose-sketch-art-2x.webp" width="824" height="892" alt="" decoding="async">
          </picture>
        </div>

        <div class="sketch-panel only-win-or-finish">
          <div class="score-plaque">
            <img class="score-plaque-bg" src="assets/result/plaque-win-sketch.svg" width="700" height="132" alt="">
            <div class="score-plaque-content">
              <span class="score-cell js-res-stage">STAGE 2</span>
              <span class="score-divider"></span>
              <span class="score-cell js-res-score">3 / 4</span>
              <span class="score-divider"></span>
              <span class="score-cell js-res-time">00:42</span>
            </div>
          </div>
          <div class="result-actions" aria-hidden="true">
            <div class="sketch-btn sketch-btn-win-primary" aria-hidden="true">
              <span>次へ</span>${arrowSvg}
            </div>
            <div class="sketch-btn sketch-btn-win-secondary only-finish" aria-hidden="true">
              <span>ホームへ</span>
            </div>
          </div>
        </div>

        <div class="sketch-panel only-lose">
          <div class="score-plaque">
            <img class="score-plaque-bg" src="assets/result/plaque-lose-sketch.svg" width="726" height="138" alt="">
            <div class="score-plaque-content">
              <span class="score-cell js-res-stage">STAGE 2</span>
              <span class="score-divider"></span>
              <span class="score-cell js-res-score">1 / 4</span>
              <span class="score-divider"></span>
              <span class="score-cell js-res-time">00:58</span>
            </div>
          </div>
          <div class="result-actions" aria-hidden="true">
            <div class="sketch-btn sketch-btn-lose-primary" aria-hidden="true">
              <span>リトライ</span>
            </div>
            <div class="sketch-btn sketch-btn-lose-secondary" aria-hidden="true">
              <span>ホームへ</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Layer 1C: Full-Color 2.5D WIN / LOSE Screen -->
      <section id="result-stage" class="result-stage" data-device="${device}" data-result="win" aria-labelledby="result-sr-heading">
        <h2 id="result-sr-heading" class="visually-hidden">勝敗画面</h2>
        <div class="card-surface-fx" aria-hidden="true"></div>
        <canvas id="result-fx-canvas" class="fx-canvas" aria-hidden="true"></canvas>

        <div class="stage-world">
          <div class="card-frame-layer" aria-hidden="true">
            <img class="card-frame-svg only-win-or-finish" src="${frameWin}" width="${frameW}" height="${frameH}" alt="" decoding="async">
            <img class="card-frame-svg only-lose" src="${frameLose}" width="${loseFrameW}" height="${loseFrameH}" alt="" decoding="async">
          </div>

          <div class="hero-art-stage hero-art-win only-win" aria-hidden="true">
            <div class="art-layer layer-win-king">
              <picture>
                <source srcset="assets/result/win-king.webp 1x, assets/result/win-king-2x.webp 2x" type="image/webp">
                <img src="assets/result/win-king-2x.webp" width="549" height="573" alt="" decoding="async">
              </picture>
            </div>
            <div class="art-layer layer-win-crown">
              <picture>
                <source srcset="assets/result/win-crown.webp 1x, assets/result/win-crown-2x.webp 2x" type="image/webp">
                <img src="assets/result/win-crown-2x.webp" width="268" height="146" alt="" decoding="async">
              </picture>
            </div>
            <div class="art-layer layer-win-ribbon">
              <picture>
                <source srcset="assets/result/win-ribbon.webp 1x, assets/result/win-ribbon-2x.webp 2x" type="image/webp">
                <img src="assets/result/win-ribbon-2x.webp" width="816" height="335" alt="" decoding="async">
              </picture>
            </div>
          </div>

          <div class="hero-art-stage hero-art-finish only-finish" aria-hidden="true">
            <div class="art-layer layer-finish-body">
              <picture>
                <source srcset="assets/result/finish-joker-body.webp 1x, assets/result/finish-joker-body-2x.webp 2x" type="image/webp">
                <img src="assets/result/finish-joker-body-2x.webp" width="569" height="591" alt="" decoding="async">
              </picture>
            </div>
            <div class="art-layer layer-finish-crown">
              <picture>
                <source srcset="assets/result/finish-joker-crown.webp 1x, assets/result/finish-joker-crown-2x.webp 2x" type="image/webp">
                <img src="assets/result/finish-joker-crown-2x.webp" width="275" height="160" alt="" decoding="async">
              </picture>
            </div>
            <div class="art-layer layer-finish-ribbon">
              <picture>
                <source srcset="assets/result/finish-joker-ribbon.webp 1x, assets/result/finish-joker-ribbon-2x.webp 2x" type="image/webp">
                <img src="assets/result/finish-joker-ribbon-2x.webp" width="837" height="344" alt="FINISH!" decoding="async">
              </picture>
            </div>
          </div>

          <div class="hero-art-stage hero-art-lose only-lose" aria-hidden="true">
            <div class="art-layer layer-lose-jester">
              <picture>
                <source srcset="assets/result/lose-jester.webp 1x, assets/result/lose-jester-2x.webp 2x" type="image/webp">
                <img src="assets/result/lose-jester-2x.webp" width="616" height="810" alt="" decoding="async">
              </picture>
            </div>
            <div class="art-layer layer-lose-crown">
              <picture>
                <source srcset="assets/result/lose-crown.webp 1x, assets/result/lose-crown-2x.webp 2x" type="image/webp">
                <img src="assets/result/lose-crown-2x.webp" width="184" height="161" alt="" decoding="async">
              </picture>
            </div>
            <div class="art-layer layer-lose-card-diamond">
              <picture>
                <source srcset="assets/result/lose-card-diamond.webp 1x, assets/result/lose-card-diamond-2x.webp 2x" type="image/webp">
                <img src="assets/result/lose-card-diamond-2x.webp" width="83" height="91" alt="" decoding="async">
              </picture>
            </div>
            <div class="art-layer layer-lose-card-spade">
              <picture>
                <source srcset="assets/result/lose-card-spade.webp 1x, assets/result/lose-card-spade-2x.webp 2x" type="image/webp">
                <img src="assets/result/lose-card-spade-2x.webp" width="83" height="90" alt="" decoding="async">
              </picture>
            </div>
            <div class="art-layer layer-lose-card-heart">
              <picture>
                <source srcset="assets/result/lose-card-heart.webp 1x, assets/result/lose-card-heart-2x.webp 2x" type="image/webp">
                <img src="assets/result/lose-card-heart-2x.webp" width="81" height="87" alt="" decoding="async">
              </picture>
            </div>
            <div class="art-layer layer-lose-ribbon">
              <picture>
                <source srcset="assets/result/lose-ribbon.webp 1x, assets/result/lose-ribbon-2x.webp 2x" type="image/webp">
                <img src="assets/result/lose-ribbon-2x.webp" width="820" height="412" alt="" decoding="async">
              </picture>
            </div>
          </div>

          <div class="result-panel only-win-or-finish">
            <div class="score-plaque" role="group" aria-label="成績">
              <img class="score-plaque-bg" src="assets/result/plaque-win.svg" width="700" height="132" alt="" aria-hidden="true">
              <div class="score-plaque-content">
                <span class="score-cell js-res-stage">STAGE 2</span>
                <span class="score-divider" aria-hidden="true"></span>
                <span class="score-cell js-res-score">3 / 4</span>
                <span class="score-divider" aria-hidden="true"></span>
                <span class="score-cell js-res-time">00:42</span>
              </div>
            </div>
            <div class="result-actions">
              <button type="button" id="win-btn-next" class="result-btn result-btn-win-primary is-action-active">
                <span>次へ</span>${arrowSvg}
              </button>
              <button type="button" id="win-btn-home" class="result-btn result-btn-win-secondary is-action-active only-finish">
                <span>ホームへ</span>
              </button>
            </div>
          </div>

          <div class="result-panel only-lose">
            <div class="score-plaque" role="group" aria-label="成績">
              <img class="score-plaque-bg" src="assets/result/plaque-lose.svg" width="726" height="138" alt="" aria-hidden="true">
              <div class="score-plaque-content">
                <span class="score-cell js-res-stage">STAGE 2</span>
                <span class="score-divider" aria-hidden="true"></span>
                <span class="score-cell js-res-score">1 / 4</span>
                <span class="score-divider" aria-hidden="true"></span>
                <span class="score-cell js-res-time">00:58</span>
              </div>
            </div>
            <div class="result-actions">
              <button type="button" id="lose-btn-retry" class="result-btn result-btn-lose-primary is-action-active">
                <span>リトライ</span>
              </button>
              <button type="button" id="lose-btn-home" class="result-btn result-btn-lose-secondary is-action-active">
                <span>ホームへ</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Layer 2A: Post-WIN / STAGE 5 / LOUNGE RESULT Detail Sketch Layer (Purely Decorative, Inert, NO NEW BEST!) -->
      <div id="detail-sketch-layer" class="detail-stage detail-stage-sketch" data-device="${device}" data-mode="stage" aria-hidden="true" inert>
        <img class="detail-frame-svg" src="${frameDetailSketch}" width="${loseFrameW}" height="${loseFrameH}" alt="" decoding="async">

        <div class="detail-art detail-crown only-crown-ribbon">
          <picture>
            <source type="image/webp" srcset="assets/result-detail/crown-sketch.webp 1x, assets/result-detail/crown-sketch-2x.webp 2x">
            <img src="assets/result-detail/crown-sketch.webp" width="266" height="177" alt="" decoding="async">
          </picture>
        </div>

        <div class="detail-art detail-ribbon only-crown-ribbon">
          <picture>
            <source type="image/webp" srcset="assets/result-detail/ribbon-sketch.webp 1x, assets/result-detail/ribbon-sketch-2x.webp 2x">
            <img src="assets/result-detail/ribbon-sketch.webp" width="750" height="246" alt="" decoding="async">
          </picture>
        </div>

        <div class="detail-art detail-s5-jester only-stage5-hero">
          <picture>
            <source type="image/webp" srcset="${s5JesterSketch1x} 1x, ${s5JesterSketch2x} 2x">
            <img src="${s5JesterSketch2x}" width="${s5JesterW}" height="${s5JesterH}" alt="" decoding="async">
          </picture>
        </div>

        <div class="detail-heading">
          <p class="detail-stage-code js-detail-stage only-stage-heading">STAGE 2</p>
          <p class="detail-stage-name js-detail-name only-stage-heading">ジャック・カルテット</p>
          <p class="detail-lounge-title only-lounge-heading">LOUNGE</p>
          <span class="detail-diff-pill js-detail-diff only-lounge-heading">EASY</span>
        </div>

        <div class="detail-score-wrap">
          <div class="detail-score-fraction js-detail-fraction">
            <span class="detail-score-num js-detail-num">3</span><span class="detail-score-slash">/</span><span class="detail-score-den js-detail-den">4</span>
          </div>
        </div>

        <div class="detail-right-col">
          <div class="detail-stats-plaque">
            <img class="detail-stats-plaque-bg" src="assets/result-detail/plaque-result-sketch.svg" width="700" height="132" alt="" decoding="async">
            <div class="detail-stats-inner">
              <div class="detail-hearts-group js-detail-hearts-sketch only-hearts-stat"></div>
              <div class="detail-accuracy-group only-accuracy-stat">
                <span class="detail-acc-label">正答率</span>
                <span class="detail-acc-val js-detail-accuracy">75%</span>
              </div>
              <span class="detail-stats-divider"></span>
              <div class="detail-time-group">
                ${watchSketchSvg}
                <span class="js-detail-time">00:42</span>
              </div>
            </div>
          </div>

          <div class="detail-action-stack" aria-hidden="true">
            <div class="detail-btn detail-btn-primary only-next-btn" aria-hidden="true">
              <span class="js-detail-next-label">次のステージへ</span><span class="js-detail-next-arrow" aria-hidden="true">${arrowSvg}</span>
            </div>
            <div class="detail-action-duo" aria-hidden="true">
              <div class="detail-btn detail-btn-secondary js-detail-retry-btn" aria-hidden="true">もう一度</div>
              <div class="detail-btn detail-btn-secondary" aria-hidden="true">ホームへ</div>
            </div>
          </div>

          <div class="detail-share-bar detail-share-bar--sketch" aria-hidden="true">
            <div class="detail-share-btn detail-share-btn--sketch">${shareXSvg}</div>
            <div class="detail-share-btn detail-share-btn--sketch">${shareIgSvg}</div>
            <div class="detail-share-btn detail-share-btn--sketch">${shareScreenshotSvg}</div>
            <div class="detail-share-btn detail-share-btn--sketch">${shareLinkSvg}</div>
          </div>
        </div>
      </div>

      <!-- Layer 2B: Post-WIN / STAGE 5 / LOUNGE RESULT Detail Full-Color Screen (NEW BEST pasted AFTER print!) -->
      <section id="detail-color-stage" class="detail-stage detail-stage-color" data-device="${device}" data-mode="stage" aria-labelledby="detail-sr-heading">
        <h2 id="detail-sr-heading" class="visually-hidden">リザルト詳細画面</h2>
        <div class="detail-surface-fx" aria-hidden="true"></div>
        <img class="detail-frame-svg" src="${frameDetail}" width="${loseFrameW}" height="${loseFrameH}" alt="" decoding="async">

        <div class="detail-art detail-crown only-crown-ribbon" aria-hidden="true">
          <picture>
            <source type="image/webp" srcset="assets/result-detail/crown-color.webp 1x, assets/result-detail/crown-color-2x.webp 2x">
            <img src="assets/result-detail/crown-color.webp" width="266" height="177" alt="" decoding="async">
          </picture>
        </div>

        <div class="detail-art detail-ribbon only-crown-ribbon">
          <picture>
            <source type="image/webp" srcset="assets/result-detail/ribbon-color.webp 1x, assets/result-detail/ribbon-color-2x.webp 2x">
            <img src="assets/result-detail/ribbon-color.webp" width="750" height="246" alt="RESULT" decoding="async">
          </picture>
        </div>

        <div class="detail-art detail-s5-jester only-stage5-hero">
          <picture>
            <source type="image/webp" srcset="${s5JesterColor1x} 1x, ${s5JesterColor2x} 2x">
            <img src="${s5JesterColor2x}" width="${s5JesterW}" height="${s5JesterH}" alt="RESULT" decoding="async">
          </picture>
        </div>

        <div class="detail-heading">
          <p class="detail-stage-code js-detail-stage only-stage-heading">STAGE 2</p>
          <p class="detail-stage-name js-detail-name only-stage-heading">ジャック・カルテット</p>
          <p class="detail-lounge-title only-lounge-heading">LOUNGE</p>
          <span class="detail-diff-pill js-detail-diff only-lounge-heading">EASY</span>
        </div>

        <div class="detail-score-wrap" aria-label="正答数">
          <div class="detail-score-fraction js-detail-fraction" aria-hidden="true">
            <span class="detail-score-num js-detail-num">3</span><span class="detail-score-slash">/</span><span class="detail-score-den js-detail-den">4</span>
          </div>
        </div>

        <!-- ★ NEW BEST ★ Excluded from Print Pass; Pasted after Printing Completes! -->
        <div id="detail-new-best" class="detail-art detail-new-best">
          <picture>
            <source type="image/webp" srcset="assets/result-detail/new-best-color.webp 1x, assets/result-detail/new-best-color-2x.webp 2x">
            <img src="assets/result-detail/new-best-color.webp" width="270" height="123" alt="NEW BEST" decoding="async">
          </picture>
        </div>

        <div class="detail-right-col">
          <div class="detail-stats-plaque" role="group" aria-label="成績詳細">
            <img class="detail-stats-plaque-bg" src="assets/result-detail/plaque-result.svg" width="700" height="132" alt="" decoding="async">
            <div class="detail-stats-inner">
              <div class="detail-hearts-group js-detail-hearts-color only-hearts-stat" aria-hidden="true"></div>
              <div class="detail-accuracy-group only-accuracy-stat" aria-hidden="true">
                <span class="detail-acc-label">正答率</span>
                <span class="detail-acc-val js-detail-accuracy">75%</span>
              </div>
              <span class="detail-stats-divider" aria-hidden="true"></span>
              <div class="detail-time-group" aria-hidden="true">
                ${watchColorSvg}
                <span class="js-detail-time">00:42</span>
              </div>
            </div>
          </div>

          <div class="detail-action-stack" role="group" aria-label="画面遷移アクション">
            <button type="button" id="detail-btn-next" class="detail-btn detail-btn-primary detail-btn-action-active only-next-btn">
              <span class="js-detail-next-label">次のステージへ</span><span class="js-detail-next-arrow" aria-hidden="true">${arrowSvg}</span>
            </button>
            <div class="detail-action-duo">
              <button type="button" id="detail-btn-retry" class="detail-btn detail-btn-secondary detail-btn-action-active js-detail-retry-btn">もう一度</button>
              <button type="button" id="detail-btn-home" class="detail-btn detail-btn-secondary detail-btn-action-active">ホームへ</button>
            </div>
          </div>

          <div class="detail-share-wrap">
            <div class="detail-share-bar" role="group" aria-label="結果を共有">
              <button type="button" id="detail-share-x" class="detail-share-btn detail-share-btn--x detail-btn-action-active" aria-label="X (Twitter)で共有" data-tooltip="Xで共有">
                ${shareXSvg}
              </button>
              <button type="button" id="detail-share-ig" class="detail-share-btn detail-share-btn--ig detail-btn-action-active" aria-label="Instagramで共有" data-tooltip="Instagram">
                ${shareIgSvg}
              </button>
              <button type="button" id="detail-share-ss" class="detail-share-btn detail-share-btn--ss detail-btn-action-active" aria-label="結果画面のスクリーンショットを保存" data-tooltip="画像を保存">
                ${shareScreenshotSvg}
                ${shareCheckSvg}
              </button>
              <button type="button" id="detail-share-copy" class="detail-share-btn detail-share-btn--copy detail-btn-action-active" command="--copy-result-link" commandfor="detail-share-link-source" aria-label="結果画面へのリンクをコピー" data-tooltip="リンクをコピー">
                ${shareLinkSvg}
                ${shareCheckSvg}
                ${shareFailSvg}
              </button>
            </div>
            <span id="detail-share-link-source" class="visually-hidden"></span>
            <div id="detail-share-status" class="detail-share-status" role="status" aria-live="polite"></div>
          </div>
        </div>
      </section>
    `;

    return host;
  }

  class PlayResultTransition {
    constructor({ containerEl, playStageEl, device, onRequestRetry, onCurtainPlayComplete, onRequestHomeComplete }) {
      this.containerEl = containerEl;
      this.playStageEl = playStageEl;
      this.device = device === 'mobile' ? 'mobile' : 'pc';
      this.onRequestRetry = typeof onRequestRetry === 'function' ? onRequestRetry : null;
      this.onCurtainPlayComplete = typeof onCurtainPlayComplete === 'function' ? onCurtainPlayComplete : null;
      this.onRequestHomeComplete = typeof onRequestHomeComplete === 'function' ? onRequestHomeComplete : null;

      this.hostEl = createResultHostDOM(this.device);
      this.containerEl.appendChild(this.hostEl);

      this.whiteVeil = document.createElement('div');
      this.whiteVeil.className = 'white-fade-veil';
      this.whiteVeil.setAttribute('aria-hidden', 'true');
      this.containerEl.appendChild(this.whiteVeil);

      this.curtainVeil = document.createElement('div');
      this.curtainVeil.className = 'curtain-fade-veil';
      this.curtainVeil.setAttribute('aria-hidden', 'true');
      this.containerEl.appendChild(this.curtainVeil);

      this.fxCanvas = document.createElement('canvas');
      this.fxCanvas.id = 'transition-fx-canvas';
      this.fxCanvas.className = 'transition-fx-canvas';
      this.fxCanvas.setAttribute('aria-hidden', 'true');
      this.containerEl.appendChild(this.fxCanvas);
      this.fxCtx = this.fxCanvas.getContext('2d', { alpha: true });

      // WIN / LOSE Layer Refs
      this.sketchLayer = this.hostEl.querySelector('#result-sketch-layer');
      this.resultStage = this.hostEl.querySelector('#result-stage');
      this.ambientCanvas = this.hostEl.querySelector('#result-fx-canvas');
      this.ambientCtx = this.ambientCanvas.getContext('2d', { alpha: true });
      this.srHeading = this.hostEl.querySelector('#result-sr-heading');

      // Post-WIN RESULT Detail Layer Refs
      this.detailSketchLayer = this.hostEl.querySelector('#detail-sketch-layer');
      this.detailColorStage = this.hostEl.querySelector('#detail-color-stage');
      this.detailNewBestEl = this.hostEl.querySelector('#detail-new-best');
      this.detailSrHeading = this.hostEl.querySelector('#detail-sr-heading');
      this.winNextBtn = this.hostEl.querySelector('#win-btn-next');
      this.winHomeBtn = this.hostEl.querySelector('#win-btn-home');
      this.loseRetryBtn = this.hostEl.querySelector('#lose-btn-retry');
      this.loseHomeBtn = this.hostEl.querySelector('#lose-btn-home');
      this.detailNextBtn = this.hostEl.querySelector('#detail-btn-next');
      this.detailRetryBtn = this.hostEl.querySelector('#detail-btn-retry');
      this.detailHomeBtn = this.hostEl.querySelector('#detail-btn-home');
      this.detailShareXBtn = this.hostEl.querySelector('#detail-share-x');
      this.detailShareIgBtn = this.hostEl.querySelector('#detail-share-ig');
      this.detailShareSsBtn = this.hostEl.querySelector('#detail-share-ss');
      this.detailShareCopyBtn = this.hostEl.querySelector('#detail-share-copy');
      this.detailShareLinkSource = this.hostEl.querySelector('#detail-share-link-source');
      this.detailShareStatusEl = this.hostEl.querySelector('#detail-share-status');
      this.shareStatusTimer = 0;
      this.lastShareAnnouncement = '';
      this.shareButtonTimers = new WeakMap();

      // Wire active buttons & keep all other buttons strictly disabled
      const activeBtns = new Set([
        this.winNextBtn,
        this.winHomeBtn,
        this.loseRetryBtn,
        this.loseHomeBtn,
        this.detailNextBtn,
        this.detailRetryBtn,
        this.detailHomeBtn,
        this.detailShareXBtn,
        this.detailShareIgBtn,
        this.detailShareSsBtn,
        this.detailShareCopyBtn,
      ]);
      this.hostEl.querySelectorAll('button').forEach((btn) => {
        if (activeBtns.has(btn)) {
          btn.disabled = false;
          btn.removeAttribute('aria-disabled');
          return;
        }
        btn.disabled = true;
        btn.setAttribute('aria-disabled', 'true');
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
        });
      });

      if (this.winNextBtn) {
        this.winNextBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const canAdvance = (this.resultMode === 'win' && (this.state === 'win_hold' || this.state === 'result'))
            || (this.resultMode === 'finish' && (this.state === 'result' || this.state === 'win_hold'));
          if (this.isInputLocked || !canAdvance) return;
          this.triggerWinToDetail();
        });
      }

      if (this.winHomeBtn) {
        this.winHomeBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          // Strictly Stage 5 FINISH! only — WIN has NO direct path to Home!
          const canGoHome = this.resultMode === 'finish'
            && (this.state === 'result' || this.state === 'win_hold');
          if (this.isInputLocked || !canGoHome) return;
          this.transitionToHome();
        });
      }

      if (this.loseRetryBtn) {
        this.loseRetryBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.isInputLocked || this.state !== 'result' || this.resultMode !== 'lose') return;
          this.transitionCurtainToPlay({ stageId: this.currentStageId });
        });
      }

      if (this.loseHomeBtn) {
        this.loseHomeBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.isInputLocked || this.state !== 'result' || this.resultMode !== 'lose') return;
          this.transitionToHome();
        });
      }

      if (this.detailNextBtn) {
        this.detailNextBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.isInputLocked || this.state !== 'detail') return;
          // Stage 5 "再挑戦" returns to Stage 5 PLAY; Stages 1–4 "次のステージへ" advances to Stage N+1 PLAY!
          const nextStageId = this.currentStageId >= 5 ? 5 : this.currentStageId + 1;
          this.transitionCurtainToPlay({ stageId: nextStageId });
        });
      }

      if (this.detailRetryBtn) {
        this.detailRetryBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.isInputLocked || this.state !== 'detail') return;
          if (this.activeDetailData && this.activeDetailData.isLounge) {
            this.transitionCurtainToPlay({
              loungeConfig: {
                difficulty: this.activeDetailData.difficulty,
                difficultyLabel: this.activeDetailData.difficultyLabel,
                questionCount: this.activeDetailData.totalCount,
              },
            });
          } else {
            this.transitionCurtainToPlay({ stageId: this.currentStageId });
          }
        });
      }

      if (this.detailHomeBtn) {
        this.detailHomeBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.isInputLocked || this.state !== 'detail') return;
          this.transitionToHome();
        });
      }

      // Wire Result Detail Share Actions (X/Twitter, Instagram, Screenshot Save, Copy Link)
      this.bindDetailShareActions();

      // Layer 3: Preloaded Live Production Home Screen (./home/)
      this.homeLayerEl = document.createElement('div');
      this.homeLayerEl.id = 'home-screen-layer';
      this.homeLayerEl.className = 'home-screen-layer';
      this.homeLayerEl.setAttribute('aria-hidden', 'true');
      const homeSrc = this.device === 'mobile'
        ? './index.html?view=home&mode=mobile'
        : './index.html?view=home&mode=pc';
      this.homeLayerEl.innerHTML = `<iframe id="home-screen-iframe" class="home-screen-iframe" src="${homeSrc}" title="ホーム画面"></iframe>`;
      this.containerEl.appendChild(this.homeLayerEl);
      this.homeIframe = this.homeLayerEl.querySelector('#home-screen-iframe');
      this.currentStageId = 1;
      this.curtainRaf = 0;

      // 3.00s Theatrical Velvet Curtain Transition (Home PLAY -> Play AND Result/LOSE -> Home!)
      this.playCurtain = window.PlayCurtainTransition
        ? new window.PlayCurtainTransition({
            containerEl: this.containerEl,
            device: this.device,
          })
        : null;

      this.state = 'idle'; // 'idle' | 'transitioning' | 'win_hold' | 'result' | 'detail_pasting' | 'detail' | 'to_home' | 'home'
      this.resultMode = 'win';
      this.activeDetailData = null;
      this.isInputLocked = false;
      this.transRaf = 0;
      this.ambientRaf = 0;
      this.glintRaf = 0;
      this.autoDetailTimer = 0;
      this.pasteTimer = 0;
      this.pasteFallbackTimer = 0;
      this.sealBurstTimer = 0;
      this.lastAmbientTs = 0;

      this.particles = [];
      this.sparkles = [];
      this.buildBrushPresets();

      this.cw = 1;
      this.ch = 1;
      this.dpr = 1;
      this.resize();
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(this.containerEl);

      // Clicking/tapping WIN screen during hold immediately starts WIN → RESULT print transition
      this._onWinClick = (e) => {
        if (e && e.target && e.target.closest('button')) return;
        if (this.state === 'win_hold' && (this.resultMode === 'win' || this.resultMode === 'finish')) {
          this.triggerWinToDetail();
        }
      };
      this._onWinKey = (e) => {
        if ((this.state === 'win_hold' || (this.state === 'result' && (this.resultMode === 'win' || this.resultMode === 'finish')))
          && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          this.triggerWinToDetail();
        }
      };
      this.resultStage.addEventListener('click', this._onWinClick);
      document.addEventListener('keydown', this._onWinKey);

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopAmbientLoop();
        } else if (this.state === 'result' || this.state === 'win_hold') {
          this.startAmbientLoop();
        }
      });
    }

    buildBrushPresets() {
      const rng = createRng(20261223);
      this.sketchEdge = [];
      this.colorEdge = [];
      for (let i = 0; i < 44; i++) {
        this.sketchEdge.push((rng() - 0.5) * 1.15 + Math.sin(i * 0.7) * 0.35);
        this.colorEdge.push((rng() - 0.5) * 1.2 + Math.cos(i * 0.65) * 0.35);
      }

      this.sketchBristles = [];
      for (let i = 0; i < 640; i++) {
        const tuftCenter = Math.floor(rng() * 28) / 28 + 0.018;
        const nx = clamp(tuftCenter + (rng() - 0.5) * 0.065, 0.002, 0.998);
        const isLongHair = rng() < 0.24;
        this.sketchBristles.push({
          nx,
          wNorm: 0.0007 + rng() * 0.0024,
          lenNorm: isLongHair ? (0.08 + Math.pow(rng(), 1.15) * 0.16) : (0.025 + Math.pow(rng(), 1.2) * 0.10),
          topOffset: -0.022 + rng() * 0.032,
          alpha: isLongHair ? (0.35 + rng() * 0.45) : (0.22 + rng() * 0.52),
          tone: rng(),
          phase: rng() * Math.PI * 2,
        });
      }

      this.speckles = [];
      for (let i = 0; i < 90; i++) {
        this.speckles.push({
          nx: rng(),
          dyNorm: 0.02 + rng() * 0.20,
          rNorm: 0.0008 + rng() * 0.0022,
          alpha: 0.24 + rng() * 0.55,
          phase: rng() * Math.PI * 2,
        });
      }

      this.colorBristles = [];
      for (let i = 0; i < 720; i++) {
        const tuftCenter = Math.floor(rng() * 32) / 32 + 0.015;
        const nx = clamp(tuftCenter + (rng() - 0.5) * 0.055, 0.002, 0.998);
        const isLongHair = rng() < 0.26;
        this.colorBristles.push({
          nx,
          wNorm: 0.0008 + rng() * 0.0028,
          lenNorm: isLongHair ? (0.075 + Math.pow(rng(), 1.1) * 0.155) : (0.024 + Math.pow(rng(), 1.2) * 0.10),
          topOffset: -0.024 + rng() * 0.034,
          alpha: isLongHair ? (0.42 + rng() * 0.48) : (0.28 + rng() * 0.54),
          colorJitter: rng(),
          phase: rng() * Math.PI * 2,
        });
      }
    }

    resize(force = false) {
      const rect = this.containerEl.getBoundingClientRect();
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));

      if (!force && nextW === this.cw && nextH === this.ch && nextDpr === this.dpr) return;

      this.dpr = nextDpr;
      this.cw = nextW;
      this.ch = nextH;

      this.fxCanvas.width = Math.round(this.cw * this.dpr);
      this.fxCanvas.height = Math.round(this.ch * this.dpr);
      this.fxCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      this.ambientCanvas.width = Math.round(this.cw * this.dpr);
      this.ambientCanvas.height = Math.round(this.ch * this.dpr);
      this.ambientCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    // =========================================================================
    // RESULT DETAIL SHARE BAR (X/Twitter, Instagram, Screenshot PNG, Copy Link)
    // =========================================================================
    reportShareFeedback(button, ok, message) {
      if (button) {
        clearTimeout(this.shareButtonTimers.get(button));
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        void button.offsetWidth;
        button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
        this.shareButtonTimers.set(button, setTimeout(() => {
          button.removeAttribute('data-copied');
          button.removeAttribute('data-failed');
        }, 2200));
      }

      const statusEl = this.detailShareStatusEl;
      if (!statusEl) return;
      clearTimeout(this.shareStatusTimer);
      statusEl.classList.remove('is-visible', 'is-error');
      statusEl.textContent = '';

      // Avoid VoiceOver skipping identical consecutive announcements (Modern Web Guidance copy-button)
      let announced = String(message || '');
      if (announced && announced === this.lastShareAnnouncement) {
        announced += '\u00A0';
      }
      this.lastShareAnnouncement = announced;

      requestAnimationFrame(() => {
        statusEl.textContent = announced;
        statusEl.classList.toggle('is-error', !ok);
        statusEl.classList.add('is-visible');
      });

      this.shareStatusTimer = setTimeout(() => {
        statusEl.classList.remove('is-visible', 'is-error');
        setTimeout(() => {
          if (!statusEl.classList.contains('is-visible')) {
            statusEl.textContent = '';
          }
        }, 220);
      }, 2400);
    }

    async handleCopyResultLink(button, targetEl) {
      if (this.isInputLocked || this.state !== 'detail') return;
      const shareApi = window.ResultShare;
      const linkText = (targetEl && targetEl.textContent.trim())
        || (shareApi ? shareApi.buildResultUrl(this.activeDetailData || {}) : window.location.href);
      const ok = shareApi ? await shareApi.copyText(linkText) : false;
      this.reportShareFeedback(
        button,
        ok,
        ok ? '結果画面へのリンクをコピーしました' : 'リンクのコピーに失敗しました'
      );
    }

    bindDetailShareActions() {
      if (this.detailShareXBtn) {
        this.detailShareXBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.isInputLocked || this.state !== 'detail' || !window.ResultShare) return;
          Promise.resolve(window.ResultShare.shareToTwitter(
            this.detailColorStage,
            this.activeDetailData || {},
            this.device
          )).then((res) => {
            this.reportShareFeedback(
              null,
              true,
              res && res.imageCopied
                ? '画像をコピー＆保存しXを開きました（貼り付けて添付）'
                : 'リザルト画像を保存しXを開きました（画像を添付して投稿）'
            );
          }).catch(() => {
            this.reportShareFeedback(null, false, 'X (Twitter) 共有の準備に失敗しました');
          });
        });
      }

      if (this.detailShareIgBtn) {
        this.detailShareIgBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.isInputLocked || this.state !== 'detail' || !window.ResultShare) return;
          Promise.resolve(window.ResultShare.shareToInstagram(
            this.detailColorStage,
            this.activeDetailData || {},
            this.device
          )).then((res) => {
            this.reportShareFeedback(
              null,
              true,
              res && res.textCopied
                ? '画像を保存＆文章コピーしてInstagramを開きました'
                : 'リザルト画像を保存しInstagramを開きました'
            );
          }).catch(() => {
            this.reportShareFeedback(null, false, 'Instagram共有の準備に失敗しました');
          });
        });
      }

      if (this.detailShareSsBtn) {
        this.detailShareSsBtn.addEventListener('click', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.isInputLocked || this.state !== 'detail' || !window.ResultShare) return;
          if (this.detailShareSsBtn.dataset.busy === '1') return;
          this.detailShareSsBtn.dataset.busy = '1';
          try {
            await window.ResultShare.saveScreenshot(
              this.detailColorStage,
              this.activeDetailData || {},
              this.device
            );
            this.reportShareFeedback(this.detailShareSsBtn, true, 'スクリーンショットを保存しました');
          } catch (_) {
            this.reportShareFeedback(this.detailShareSsBtn, false, '画像の保存に失敗しました');
          } finally {
            delete this.detailShareSsBtn.dataset.busy;
          }
        });
      }

      // Copy Link button: Invoker Commands with single-path fallback (Modern Web Guidance copy-button)
      if ('CommandEvent' in window) {
        document.addEventListener('command', (event) => {
          if (event.command === '--copy-result-link' && event.source === this.detailShareCopyBtn) {
            this.handleCopyResultLink(event.source, event.target);
          }
        }, true);
      } else if (this.detailShareCopyBtn) {
        this.detailShareCopyBtn.addEventListener('click', (e) => {
          if (e.defaultPrevented) return;
          e.stopPropagation();
          const targetId = this.detailShareCopyBtn.getAttribute('commandfor');
          const targetEl = targetId ? document.getElementById(targetId) : this.detailShareLinkSource;
          this.handleCopyResultLink(this.detailShareCopyBtn, targetEl);
        });
      }
    }

    // Show interactive RESULT Detail screen directly (used when opening a shared result link ?result=1&...)
    showDetailImmediate(opts = {}) {
      this._lastInspect = null;
      this.cancelTimers();
      this.resize(true);
      this.populateStats({
        outcome: 'win',
        isLounge: Boolean(opts.isLounge),
        difficulty: opts.difficulty || 'easy',
        difficultyLabel: opts.difficultyLabel || 'EASY',
        stageId: typeof opts.stageId === 'number' ? opts.stageId : (this.currentStageId || 2),
        stageLabel: opts.stageLabel || 'STAGE 2',
        stageName: opts.stageName || 'ジャック・カルテット',
        correctCount: typeof opts.correctCount === 'number' ? opts.correctCount : 3,
        totalCount: typeof opts.totalCount === 'number' ? opts.totalCount : 4,
        heartsLeft: typeof opts.heartsLeft === 'number' ? opts.heartsLeft : 2,
        maxHearts: typeof opts.maxHearts === 'number' ? opts.maxHearts : 3,
        timeText: opts.timeText || '00:42',
        isNewBest: opts.isNewBest !== false,
      });

      this.playStageEl.style.visibility = 'hidden';
      this.homeLayerEl.classList.remove('is-revealing', 'is-active', 'is-reduced-fade', 'is-faded-in');
      this.homeLayerEl.setAttribute('aria-hidden', 'true');
      this.whiteVeil.classList.remove('is-active');
      this.whiteVeil.style.opacity = '0';
      this.curtainVeil.classList.remove('is-active');
      this.curtainVeil.style.opacity = '0';
      this.fxCanvas.classList.remove('is-active');

      this.hostEl.classList.add('is-mounted');
      this.hostEl.style.visibility = 'visible';
      this.hostEl.setAttribute('aria-hidden', 'false');
      this.sketchLayer.style.display = 'none';
      this.resultStage.style.display = 'none';
      this.resultStage.classList.remove('is-alive');

      this.detailSketchLayer.classList.remove('is-shown');
      this.detailSketchLayer.style.display = 'none';
      this.detailColorStage.classList.add('is-shown');
      this.detailColorStage.style.display = 'block';
      this.detailColorStage.style.clipPath = 'none';

      this.resetNewBestBadge();
      if (this.detailNewBestEl && this.activeDetailData && this.activeDetailData.isNewBest) {
        this.detailNewBestEl.classList.add('is-pasted');
      }

      this.state = 'detail';
      this.setInputLocked(false);
      if (window.SCPBgm) window.SCPBgm.play('win');
    }

    // Focus a specific stage card inside the embedded Home Screen iframe and ensure Lounge overlay is closed
    focusHomeStage(stageId) {
      if (!this.homeIframe || !this.homeIframe.contentWindow) return;
      try {
        this.homeIframe.contentWindow.postMessage({ type: 'scp-show-home' }, '*');
        this.homeIframe.contentWindow.postMessage({ type: 'scp-focus-stage', stageId }, '*');
      } catch (_) {}
    }

    // Safely hide both post-WIN/Lounge/Stage5 RESULT detail layers (clears stale inline display/clipPath!)
    hideDetailLayers() {
      this.detailSketchLayer.classList.remove('is-shown');
      this.detailColorStage.classList.remove('is-shown');
      this.detailSketchLayer.style.display = 'none';
      this.detailColorStage.style.display = 'none';
      this.detailSketchLayer.style.clipPath = 'inset(0 0 100% 0)';
      this.detailColorStage.style.clipPath = 'inset(0 0 100% 0)';
    }

    // Show Home Screen immediately as the initial starting screen (no transition animation)
    showHomeImmediate(stageId = 1) {
      this._lastInspect = null;
      this.cancelTimers();
      this.currentStageId = stageId;
      this.state = 'home';
      this.setInputLocked(false);
      this.playStageEl.style.visibility = 'hidden';
      this.playStageEl.style.clipPath = 'none';
      this.hostEl.classList.remove('is-mounted', 'is-interactive', 'is-input-locked');
      this.hostEl.setAttribute('aria-hidden', 'true');
      this.sketchLayer.style.display = 'none';
      this.resultStage.style.display = 'none';
      this.resultStage.classList.remove('is-alive');
      this.hideDetailLayers();
      this.whiteVeil.classList.remove('is-active');
      this.whiteVeil.style.opacity = '0';
      this.curtainVeil.classList.remove('is-active');
      this.curtainVeil.style.opacity = '0';
      this.fxCanvas.classList.remove('is-active');
      this.homeLayerEl.classList.remove('is-revealing', 'is-reduced-fade', 'is-faded-in');
      this.homeLayerEl.classList.add('is-active');
      this.homeLayerEl.setAttribute('aria-hidden', 'false');
      this.homeLayerEl.inert = false;
      this.focusHomeStage(stageId);
      if (this.onRequestHomeComplete) this.onRequestHomeComplete();
      if (window.SCPBgm) {
        window.SCPBgm.setDucked(false);
        window.SCPBgm.play('home');
      }
    }

    // =========================================================================
    // PUBLIC API 3: RESULT / LOSE / FINISH → HOME SCREEN (3.00s VELVET CURTAIN!)
    // Suit cutout mask abolished — unified with the same theatrical curtain close & open!
    // =========================================================================
    transitionToHome({ onComplete } = {}) {
      if (this.playCurtain && this.playCurtain.isTransitioning) return;
      this._lastInspect = null;
      const fromResultStage = (this.state === 'result' || this.state === 'win_hold')
        && (this.resultMode === 'lose' || this.resultMode === 'finish');
      const fromDetail = (this.state === 'detail' && this.detailColorStage.classList.contains('is-shown'));
      this.cancelTimers();
      this.resize(true);
      this.focusHomeStage(this.currentStageId || 1);
      this.state = 'to_home';
      this.setInputLocked(true);

      if (fromResultStage) {
        // Keep the outgoing LOSE / FINISH card visible while crimson velvet curtains close over it
        this.playStageEl.style.visibility = 'hidden';
        this.hostEl.classList.add('is-mounted');
        this.hostEl.style.visibility = 'visible';
        this.sketchLayer.style.display = 'none';
        this.resultStage.style.display = 'block';
        this.resultStage.style.clipPath = 'none';
        this.resultStage.classList.remove('is-alive');
        this.hideDetailLayers();
      } else if (!fromDetail) {
        // Triggered from simulator bar while on PLAY: show RESULT detail underneath while curtain closes
        if (!this.activeDetailData) {
          this.populateStats({
            outcome: 'win',
            stageLabel: 'STAGE 2',
            stageName: 'ジャック・カルテット',
            correctCount: 3,
            totalCount: 4,
            heartsLeft: 2,
            maxHearts: 3,
            timeText: '00:42',
            isNewBest: true,
          });
        }
        this.playStageEl.style.visibility = 'hidden';
        this.hostEl.classList.add('is-mounted');
        this.hostEl.style.visibility = 'visible';
        this.sketchLayer.style.display = 'none';
        this.resultStage.style.display = 'none';
        this.detailSketchLayer.classList.remove('is-shown');
        this.detailColorStage.classList.add('is-shown');
        this.detailColorStage.style.display = 'block';
        this.detailColorStage.style.clipPath = 'none';
        if (this.detailNewBestEl) this.detailNewBestEl.classList.add('is-pasted');
      }

      if (!this.playCurtain) {
        this.transitionFadeToHome({ stageId: this.currentStageId || 1, onComplete });
        return;
      }

      this.playCurtain.play({
        onCurtainClosed: () => {
          // 1.28s (100% covered behind closed velvet!): swap silently to Home screen & switch BGM
          this.playStageEl.style.visibility = 'hidden';
          this.hostEl.classList.remove('is-mounted', 'is-interactive');
          this.hostEl.setAttribute('aria-hidden', 'true');
          this.sketchLayer.style.display = 'none';
          this.resultStage.style.display = 'none';
          this.resultStage.classList.remove('is-alive');
          this.hideDetailLayers();
          this.homeLayerEl.classList.remove('is-reduced-fade', 'is-faded-in');
          this.homeLayerEl.classList.add('is-active');
          this.homeLayerEl.setAttribute('aria-hidden', 'false');
          this.homeLayerEl.inert = true;
          this.focusHomeStage(this.currentStageId || 1);
          if (window.SCPBgm) {
            window.SCPBgm.setDucked(false);
            window.SCPBgm.play('home');
          }
        },
        onTransitionComplete: () => {
          this.finishToHome(onComplete);
        },
      });
    }

    finishToHome(onComplete) {
      this.state = 'home';
      this.setInputLocked(false);
      this.homeLayerEl.classList.remove('is-reduced-fade', 'is-faded-in');
      this.homeLayerEl.classList.add('is-active');
      this.homeLayerEl.setAttribute('aria-hidden', 'false');
      this.homeLayerEl.inert = false;
      this.hostEl.classList.remove('is-mounted', 'is-interactive');
      this.hostEl.setAttribute('aria-hidden', 'true');
      this.resultStage.style.display = 'none';
      this.resultStage.classList.remove('is-alive');
      this.hideDetailLayers();
      if (this.onRequestHomeComplete) this.onRequestHomeComplete();
      if (typeof onComplete === 'function') onComplete();
    }

    // =========================================================================
    // PUBLIC API 4: FADE-OUT / FADE-IN CURTAIN TRANSITIONS
    // - LOSE "リトライ" / RESULT "もう一度" → PLAY Screen
    // - PLAY Pause "中断" → HOME Screen
    // =========================================================================
    runCurtainFade(onMidpoint, onDone) {
      this._lastInspect = null;
      this.cancelTimers();
      this.setInputLocked(true);

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        if (typeof onMidpoint === 'function') onMidpoint();
        this.curtainVeil.classList.remove('is-active');
        this.curtainVeil.style.opacity = '0';
        if (typeof onDone === 'function') onDone();
        return;
      }

      this.curtainVeil.classList.add('is-active');
      this.curtainVeil.style.opacity = '0';

      const T_OUT  = 240;
      const T_HOLD = 300;
      const T_END  = 580;
      let swapped = false;
      const t0 = performance.now();

      const step = (now) => {
        const elapsed = now - t0;
        if (elapsed < T_OUT) {
          const p = easeInOutCubic(clamp(elapsed / T_OUT, 0, 1));
          this.curtainVeil.style.opacity = p.toFixed(4);
        } else if (elapsed < T_HOLD) {
          this.curtainVeil.style.opacity = '1';
          if (!swapped) {
            swapped = true;
            if (typeof onMidpoint === 'function') onMidpoint();
          }
        } else if (elapsed < T_END) {
          if (!swapped) {
            swapped = true;
            if (typeof onMidpoint === 'function') onMidpoint();
          }
          const p = 1 - easeInOutCubic(clamp((elapsed - T_HOLD) / (T_END - T_HOLD), 0, 1));
          this.curtainVeil.style.opacity = p.toFixed(4);
        } else {
          this.curtainRaf = 0;
          this.curtainVeil.style.opacity = '0';
          this.curtainVeil.classList.remove('is-active');
          if (typeof onDone === 'function') onDone();
          return;
        }
        this.curtainRaf = requestAnimationFrame(step);
      };

      this.curtainRaf = requestAnimationFrame(step);
    }

    transitionFadeToPlay({ stageId, loungeConfig, onComplete } = {}) {
      const targetStage = typeof stageId === 'number' ? stageId : (this.currentStageId || 1);
      if (!loungeConfig) this.currentStageId = targetStage;
      this.runCurtainFade(
        () => {
          this.resetToPlay({ keepCurtain: true });
          if (this.onRequestRetry) this.onRequestRetry(loungeConfig ? { isLounge: true, ...loungeConfig } : targetStage);
        },
        () => {
          if (typeof onComplete === 'function') onComplete();
        }
      );
    }

    // =========================================================================
    // PUBLIC API 5: HOME PLAY BUTTON -> PLAY SCREEN (3.00s VELVET CURTAIN!)
    // Replaces fade transition for PLAY launch:
    //   0.00s..1.25s: Crimson velvet curtains close over Home + valance slide-in
    //   1.25s:        Zero-gap closed + seam spark + silent Home -> Play DOM swap
    //   1.30s..1.70s: Royal Gold "Crown x Q" Emblem hold
    //   1.70s..3.00s: Curtains gather into tie-backs & sweep open -> Quiz begins!
    // =========================================================================
    transitionCurtainToPlay({
      stageId,
      loungeConfig,
      onCurtainCloseStart,
      onCurtainClosed,
      onCurtainOpenStart,
      onComplete,
    } = {}) {
      if (this.playCurtain && this.playCurtain.isTransitioning) return false;
      const targetStage = typeof stageId === 'number' ? stageId : (this.currentStageId || 1);
      if (!loungeConfig) this.currentStageId = targetStage;

      if (!this.playCurtain) {
        this.transitionFadeToPlay({ stageId, loungeConfig, onComplete });
        return true;
      }

      this._lastInspect = null;
      this.cancelTimers();
      this.setInputLocked(true);
      if (this.homeLayerEl) this.homeLayerEl.inert = true;

      return this.playCurtain.play({
        onCurtainCloseStart: () => {
          if (typeof onCurtainCloseStart === 'function') onCurtainCloseStart();
        },
        onCurtainClosed: () => {
          // 1.25s (100% covered!): silently switch Home -> Play with face-down card ready!
          this.resetToPlay({ keepCurtain: false, keepPlayCurtain: true });
          this.setInputLocked(true);
          if (this.onRequestRetry) {
            this.onRequestRetry(
              loungeConfig
                ? { isLounge: true, ...loungeConfig, keepPlayCurtain: true, deferFlip: true }
                : { stageId: targetStage, keepPlayCurtain: true, deferFlip: true }
            );
          }
          if (typeof onCurtainClosed === 'function') onCurtainClosed();
        },
        onCurtainOpenStart: () => {
          if (typeof onCurtainOpenStart === 'function') onCurtainOpenStart();
        },
        onTransitionComplete: () => {
          if (this.homeLayerEl) this.homeLayerEl.inert = false;
          this.setInputLocked(false);
          if (typeof onComplete === 'function') {
            onComplete();
          } else if (this.onCurtainPlayComplete) {
            this.onCurtainPlayComplete();
          }
        },
      });
    }

    transitionFadeToHome({ stageId, onComplete } = {}) {
      const focusId = typeof stageId === 'number' ? stageId : (this.currentStageId || 1);
      this.focusHomeStage(focusId);
      if (window.SCPBgm) {
        window.SCPBgm.setDucked(false);
        window.SCPBgm.play('home');
      }
      this.runCurtainFade(
        () => {
          this.playStageEl.style.visibility = 'hidden';
          this.hostEl.classList.remove('is-mounted', 'is-interactive');
          this.hostEl.setAttribute('aria-hidden', 'true');
          this.sketchLayer.style.display = 'none';
          this.resultStage.style.display = 'none';
          this.resultStage.classList.remove('is-alive');
          this.hideDetailLayers();
          this.state = 'home';
          this.homeLayerEl.classList.remove('is-revealing', 'is-reduced-fade', 'is-faded-in');
          this.homeLayerEl.classList.add('is-active');
          this.homeLayerEl.setAttribute('aria-hidden', 'false');
          if (this.onRequestHomeComplete) this.onRequestHomeComplete();
        },
        () => {
          if (typeof onComplete === 'function') onComplete();
        }
      );
    }

    transitionFadeToWin({
      stageId = 4,
      stageLabel = 'STAGE 4',
      stageName = 'ロイヤル・フラッシュ',
      correctCount = 10,
      totalCount = 10,
      scoreText,
      heartsLeft = 3,
      maxHearts = 3,
      timeText = '01:00',
      isNewBest = true,
      onComplete,
    } = {}) {
      this._lastInspect = null;
      this.currentStageId = stageId;
      this.runCurtainFade(
        () => {
          this.resize(true);
          this.populateStats({
            outcome: 'win',
            stageId,
            stageLabel,
            stageName,
            correctCount,
            totalCount,
            scoreText: scoreText || `${correctCount} / ${totalCount}`,
            heartsLeft,
            maxHearts,
            timeText,
            isNewBest,
          });
          this.seedAmbientParticles();

          // Hide Home & Play layers cleanly behind the dark curtain
          this.playStageEl.style.visibility = 'hidden';
          this.playStageEl.style.clipPath = 'none';
          this.homeLayerEl.classList.remove('is-revealing', 'is-active', 'is-reduced-fade', 'is-faded-in');
          this.homeLayerEl.setAttribute('aria-hidden', 'true');
          this.whiteVeil.classList.remove('is-active');
          this.whiteVeil.style.opacity = '0';
          this.fxCanvas.classList.remove('is-active');

          // Show full-color WIN screen immediately for smooth curtain fade-in
          this.hideDetailLayers();
          this.resetNewBestBadge();
          this.hostEl.classList.add('is-mounted');
          this.hostEl.style.visibility = 'visible';
          this.hostEl.setAttribute('aria-hidden', 'false');
          this.sketchLayer.style.display = 'none';
          this.resultStage.style.display = 'block';
          this.resultStage.style.clipPath = 'none';
          this.resultStage.classList.add('is-alive');

          this.state = 'result';
          this.startAmbientLoop();

          if (window.SCPBgm) {
            window.SCPBgm.setDucked(false);
            window.SCPBgm.play('win', { restart: true, fadeMs: 360 });
          }
        },
        () => {
          this.setInputLocked(false);
          if (typeof onComplete === 'function') onComplete();
        }
      );
    }

    getLayoutDensity(nx, ny, targetKind) {
      if (this.device === 'pc') {
        const inHero = nx > 0.07 && nx < 0.50;
        const inPanel = nx > 0.52 && nx < 0.91 && ny > 0.28 && ny < 0.85;
        const onFrame = (nx > 0.02 && nx < 0.11) || (nx > 0.90 && nx < 0.98) || ny < 0.11 || ny > 0.89;
        if (inHero) return 1.0;
        if (inPanel) return 0.9;
        if (onFrame) return 0.65;
        return targetKind === 'detail' ? 0.22 : 0.18;
      }
      const inHero = nx > 0.08 && nx < 0.92 && ny > 0.11 && ny < 0.64;
      const inPanel = nx > 0.15 && nx < 0.85 && ny >= 0.58 && ny < 0.90;
      const onFrame = (nx > 0.06 && nx < 0.18) || (nx > 0.82 && nx < 0.95) || ny < 0.16 || ny > 0.86;
      if (inHero) return 1.0;
      if (inPanel) return 0.92;
      if (onFrame) return 0.72;
      return 0.22;
    }

    pickOverprintColor(nx, ny, jitter, targetKind) {
      const band = Math.sin(nx * 16.5 + ny * 4.2) * 0.5 + 0.5;
      const mix = band * 0.78 + jitter * 0.22;

      if (targetKind === 'detail') {
        if (ny < 0.26) return mix < 0.45 ? '#eab418' : mix < 0.80 ? '#152259' : '#d6161c';
        if (ny < 0.50) return mix < 0.46 ? '#df161e' : mix < 0.74 ? '#f2be1a' : '#152259';
        return mix < 0.68 ? '#152259' : mix < 0.88 ? '#dc244c' : '#eab418';
      }

      if (this.resultMode === 'win' || this.resultMode === 'finish') {
        const isHeroX = this.device === 'pc' ? nx < 0.52 : true;
        if (isHeroX) {
          if (ny < 0.24) {
            if (nx < 0.22 || nx > 0.78) return '#15225c';
            if (mix < 0.44) return '#15225c';
            if (mix < 0.76) return '#eab418';
            return '#0f131c';
          }
          if (ny < 0.50) {
            if (nx < 0.18 || nx > 0.84) return '#15225c';
            if (mix < 0.26) return '#15225c';
            if (mix < 0.54) return '#f0ba18';
            if (mix < 0.78) return '#0e1118';
            return '#d6161c';
          }
          if (ny < 0.70) {
            if (mix < 0.44) return '#df1419';
            if (mix < 0.72) return '#f2be1a';
            if (mix < 0.90) return '#15225c';
            return '#10141e';
          }
        }
        return mix < 0.78 ? '#15225c' : '#0f1422';
      } else {
        const isHeroX = this.device === 'pc' ? nx < 0.52 : true;
        if (isHeroX) {
          if (ny < 0.28) {
            if (mix < 0.48) return '#f4b926';
            if (mix < 0.78) return '#e5e7eb';
            return '#cb282b';
          }
          if (ny < 0.72) {
            if (mix < 0.48) return '#df1c22';
            if (mix < 0.74) return '#f4b926';
            if (mix < 0.90) return '#27467e';
            return '#f8fafc';
          }
        }
        return mix < 0.68 ? '#cb282b' : '#f1f5f9';
      }
    }

    // =========================================================================
    // PHASE 2 RENDERER: Top-to-Bottom Dry-Brush Graphite / Chalk Sketch Print
    // Shared identically by PLAY→WIN/LOSE and WIN→RESULT!
    // =========================================================================
    renderSketchPrintWave(s, targetEl, isLightPaper, targetKind) {
      const ctx = this.fxCtx;
      const w = this.cw;
      const h = this.ch;
      ctx.clearRect(0, 0, w, h);

      const scanNorm = -0.02 + s * 1.16;
      targetEl.style.clipPath = buildRaggedWipePolygon(scanNorm, this.sketchEdge, 0.022);

      const fade = s < 0.05 ? s / 0.05 : s > 0.90 ? clamp((1 - s) / 0.10, 0, 1) : 1;
      if (fade <= 0.01) return;

      const scanY = scanNorm * h;

      ctx.save();
      ctx.globalAlpha = fade;

      const swipeH = h * 0.056;
      const marginL = this.device === 'pc' ? w * 0.04 : w * 0.07;
      const marginR = this.device === 'pc' ? w * 0.96 : w * 0.93;
      const swipeGrad = ctx.createLinearGradient(0, scanY - swipeH * 0.45, 0, scanY + swipeH * 1.45);
      if (isLightPaper) {
        swipeGrad.addColorStop(0, 'rgba(38, 40, 46, 0)');
        swipeGrad.addColorStop(0.28, 'rgba(34, 36, 42, 0.62)');
        swipeGrad.addColorStop(0.58, 'rgba(54, 58, 64, 0.34)');
        swipeGrad.addColorStop(1, 'rgba(54, 58, 64, 0)');
      } else {
        swipeGrad.addColorStop(0, 'rgba(24, 25, 27, 0)');
        swipeGrad.addColorStop(0.25, 'rgba(24, 25, 27, 0.88)');
        swipeGrad.addColorStop(0.58, 'rgba(180, 186, 196, 0.36)');
        swipeGrad.addColorStop(1, 'rgba(24, 25, 27, 0)');
      }
      ctx.fillStyle = swipeGrad;
      ctx.fillRect(marginL, scanY - swipeH * 0.45, marginR - marginL, swipeH * 1.9);

      for (let k = 0; k < 14; k++) {
        const ly = scanY + (k - 4) * (swipeH * 0.09);
        ctx.fillStyle = isLightPaper
          ? `rgba(42, 44, 50, ${(0.18 + (k % 3) * 0.08).toFixed(2)})`
          : `rgba(210, 214, 222, ${(0.14 + (k % 3) * 0.06).toFixed(2)})`;
        const lx0 = marginL + ((k * 37) % 19) * 0.01 * w;
        const lx1 = marginR - ((k * 23) % 15) * 0.01 * w;
        ctx.fillRect(lx0, ly, Math.max(10, lx1 - lx0), 1.4 + (k % 2));
      }

      for (const b of this.sketchBristles) {
        const density = this.getLayoutDensity(b.nx, scanNorm, targetKind);
        if (density < 0.25 && b.tone > 0.34) continue;

        const x = b.nx * w;
        const bw = Math.max(0.85, b.wNorm * w);
        const wobble = Math.sin(s * 14 + b.phase) * 0.14 + 1.0;
        const len = b.lenNorm * h * (0.42 + 0.78 * density) * wobble;
        const y0 = scanY + b.topOffset * h;

        const grad = ctx.createLinearGradient(x, y0, x, y0 + len);
        if (isLightPaper) {
          const lum = Math.round(28 + b.tone * 76);
          grad.addColorStop(0.00, `rgba(${lum},${lum + 1},${lum + 3},0)`);
          grad.addColorStop(0.14, `rgba(${lum},${lum + 1},${lum + 3},${(b.alpha * 0.90).toFixed(3)})`);
          grad.addColorStop(0.52, `rgba(${lum + 14},${lum + 16},${lum + 18},${(b.alpha * 0.50).toFixed(3)})`);
          grad.addColorStop(1.00, `rgba(${lum + 28},${lum + 30},${lum + 34},0)`);
        } else {
          const isChalk = b.tone > 0.70;
          if (isChalk) {
            grad.addColorStop(0.00, 'rgba(218,222,228,0)');
            grad.addColorStop(0.15, `rgba(218,222,228,${(b.alpha * 0.56).toFixed(3)})`);
            grad.addColorStop(0.58, `rgba(176,182,190,${(b.alpha * 0.24).toFixed(3)})`);
            grad.addColorStop(1.00, 'rgba(176,182,190,0)');
          } else {
            grad.addColorStop(0.00, 'rgba(28,29,31,0)');
            grad.addColorStop(0.14, `rgba(28,29,31,${(b.alpha * 0.94).toFixed(3)})`);
            grad.addColorStop(0.56, `rgba(36,37,40,${(b.alpha * 0.62).toFixed(3)})`);
            grad.addColorStop(1.00, 'rgba(36,37,40,0)');
          }
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x - bw * 0.5, y0, bw, len);
      }

      for (const sp of this.speckles) {
        const density = this.getLayoutDensity(sp.nx, scanNorm, targetKind);
        if (density < 0.35) continue;
        const sx = sp.nx * w + Math.sin(s * 9 + sp.phase) * 3;
        const sy = scanY + sp.dyNorm * h;
        const r = Math.max(0.8, sp.rNorm * Math.min(w, h));
        ctx.fillStyle = isLightPaper
          ? `rgba(55, 58, 64, ${(sp.alpha * 0.55).toFixed(3)})`
          : `rgba(165, 170, 178, ${(sp.alpha * 0.5).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // =========================================================================
    // PHASE 3 RENDERER: Top-to-Bottom Multi-Color Overprint Brush Wave
    // Shared identically by PLAY→WIN/LOSE and WIN→RESULT!
    // =========================================================================
    renderColorOverprintWave(c, targetEl, targetKind) {
      const ctx = this.fxCtx;
      const w = this.cw;
      const h = this.ch;
      ctx.clearRect(0, 0, w, h);

      const scanNorm = -0.02 + c * 1.16;
      targetEl.style.clipPath = buildRaggedWipePolygon(scanNorm, this.colorEdge, 0.024);

      const fade = c < 0.05 ? c / 0.05 : c > 0.90 ? clamp((1 - c) / 0.10, 0, 1) : 1;
      if (fade <= 0.01) return;

      const scanY = scanNorm * h;

      ctx.save();
      ctx.globalAlpha = fade;

      for (const b of this.colorBristles) {
        const density = this.getLayoutDensity(b.nx, scanNorm, targetKind);
        if (density < 0.25 && b.colorJitter > 0.30) continue;

        const x = b.nx * w;
        const bw = Math.max(0.95, b.wNorm * w);
        const wobble = Math.sin(c * 13 + b.phase) * 0.14 + 1.0;
        const len = b.lenNorm * h * (0.45 + 0.78 * density) * wobble;
        const y0 = scanY + b.topOffset * h;
        const hexColor = this.pickOverprintColor(b.nx, scanNorm, b.colorJitter, targetKind);

        const r = parseInt(hexColor.slice(1, 3), 16);
        const g = parseInt(hexColor.slice(3, 5), 16);
        const bl = parseInt(hexColor.slice(5, 7), 16);

        const grad = ctx.createLinearGradient(x, y0, x, y0 + len);
        grad.addColorStop(0.00, `rgba(${r},${g},${bl},0)`);
        grad.addColorStop(0.14, `rgba(${r},${g},${bl},${(b.alpha * 0.94).toFixed(3)})`);
        grad.addColorStop(0.54, `rgba(${r},${g},${bl},${(b.alpha * 0.54).toFixed(3)})`);
        grad.addColorStop(1.00, `rgba(${r},${g},${bl},0)`);

        ctx.fillStyle = grad;
        ctx.fillRect(x - bw * 0.5, y0, bw, len);
      }

      for (const sp of this.speckles) {
        const density = this.getLayoutDensity(sp.nx, scanNorm, targetKind);
        if (density < 0.38) continue;
        const sx = sp.nx * w + Math.cos(c * 10 + sp.phase) * 3.5;
        const sy = scanY + sp.dyNorm * h;
        const rad = Math.max(0.9, sp.rNorm * Math.min(w, h) * 1.15);
        const hexColor = this.pickOverprintColor(sp.nx, scanNorm, (sp.phase / 6.28) % 1, targetKind);
        ctx.fillStyle = hexColor;
        ctx.globalAlpha = fade * sp.alpha * 0.72;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // One-shot crisp golden sparkle burst right when ★ NEW BEST ★ slaps onto the card!
    playNewBestSealBurst() {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const cx = this.device === 'pc' ? this.cw * 0.380 : this.cw * 0.665;
      const cy = this.device === 'pc' ? this.ch * 0.668 : this.ch * 0.432;
      const unit = Math.min(this.cw, this.ch);
      const rays = Array.from({ length: 12 }, (_, i) => ({
        ang: (i / 12) * Math.PI * 2 + 0.2,
        dist: unit * (0.045 + (i % 3) * 0.022),
        size: unit * (0.008 + (i % 2) * 0.006),
      }));

      this.fxCanvas.classList.add('is-active');
      const t0 = performance.now();
      const DUR = 460;

      const tick = (now) => {
        const p = clamp((now - t0) / DUR, 0, 1);
        this.fxCtx.clearRect(0, 0, this.cw, this.ch);
        if (p >= 1) {
          this.fxCanvas.classList.remove('is-active');
          this.glintRaf = 0;
          return;
        }
        const ep = easeOutCubic(p);
        const alpha = p < 0.25 ? p / 0.25 : clamp(1 - (p - 0.25) / 0.75, 0, 1);
        this.fxCtx.save();
        for (const r of rays) {
          const x = cx + Math.cos(r.ang) * (r.dist * (0.45 + ep * 0.95));
          const y = cy + Math.sin(r.ang) * (r.dist * (0.45 + ep * 0.95));
          const rad = r.size * (1 - p * 0.55);
          this.fxCtx.save();
          this.fxCtx.translate(x, y);
          this.fxCtx.globalAlpha = alpha * 0.85;
          this.fxCtx.fillStyle = '#f5c224';
          this.fxCtx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rr = k % 2 === 0 ? rad : rad * 0.26;
            const a = (k * Math.PI) / 4;
            if (k === 0) this.fxCtx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
            else this.fxCtx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          this.fxCtx.closePath();
          this.fxCtx.fill();
          this.fxCtx.restore();
        }
        this.fxCtx.restore();
        this.glintRaf = requestAnimationFrame(tick);
      };
      this.glintRaf = requestAnimationFrame(tick);
    }

    // =========================================================================
    // LIVING 2.5D AMBIENT LOOP (WIN / LOSE screens only)
    // =========================================================================
    seedAmbientParticles() {
      this.particles = [];
      this.sparkles = [];
      const count = this.device === 'pc' ? 30 : 22;
      for (let i = 0; i < count; i++) {
        const depth = 0.35 + Math.random() * 0.95;
        this.particles.push({
          rx: Math.random(),
          ry: Math.random(),
          depth,
          size: (1.4 + Math.random() * 2.5) * depth,
          vx: (Math.random() - 0.5) * 0.00018 * depth,
          vy: -(0.00015 + Math.random() * 0.0003) * depth,
          phase: Math.random() * Math.PI * 2,
          speed: 0.9 + Math.random() * 1.4,
          hue: (this.resultMode === 'win' || this.resultMode === 'finish')
            ? (Math.random() > 0.22 ? 'gold' : 'navy')
            : (Math.random() > 0.35 ? 'crimson' : 'gold'),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.015,
        });
      }

      const anchors = (this.resultMode === 'win' || this.resultMode === 'finish')
        ? (this.device === 'pc'
          ? [[0.29, 0.14], [0.185, 0.27], [0.398, 0.27]]
          : [[0.50, 0.19], [0.29, 0.27], [0.71, 0.27]])
        : (this.device === 'pc'
          ? [[0.305, 0.17], [0.40, 0.32], [0.39, 0.78]]
          : [[0.53, 0.17], [0.72, 0.27], [0.72, 0.59]]);

      anchors.forEach(([ax, ay], idx) => {
        this.sparkles.push({ ax, ay, phase: idx * 1.4, period: 3.0 + idx * 0.65 });
      });
    }

    drawAmbientFrame(tSec, dt) {
      const ctx = this.ambientCtx;
      const w = this.cw;
      const h = this.ch;
      const unit = Math.min(w, h);
      ctx.clearRect(0, 0, w, h);

      const isLightResult = this.resultMode === 'win' || this.resultMode === 'finish';
      const cx = this.device === 'pc' ? w * 0.292 : w * 0.50;
      const cy = this.device === 'pc'
        ? (isLightResult ? h * 0.45 : h * 0.50)
        : (isLightResult ? h * 0.37 : h * 0.40);

      const rad = unit * (this.device === 'pc' ? 0.38 : 0.44);
      const grad = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
      if (isLightResult) {
        grad.addColorStop(0, 'rgba(247, 206, 70, 0.15)');
        grad.addColorStop(0.5, 'rgba(245, 198, 36, 0.05)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        grad.addColorStop(0, 'rgba(203, 40, 43, 0.14)');
        grad.addColorStop(0.55, 'rgba(203, 40, 43, 0.04)');
        grad.addColorStop(1, 'rgba(19, 21, 22, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (const p of this.particles) {
        p.rx += p.vx * dt;
        p.ry += p.vy * dt;
        p.rot += p.vrot;
        if (p.ry < -0.04) { p.ry = 1.04; p.rx = Math.random(); }
        if (p.rx < -0.04) p.rx = 1.04;
        if (p.rx > 1.04) p.rx = -0.04;

        const px = p.rx * w;
        const py = p.ry * h;
        const distFade = this.device === 'pc' ? Math.max(0.2, 1 - Math.max(0, (p.rx - 0.55) * 2.1)) : 1;
        const twinkle = 0.45 + 0.55 * Math.sin(tSec * p.speed + p.phase);
        const r = p.size * (unit / 690);

        ctx.save();
        ctx.translate(px, py);
        if (isLightResult) {
          ctx.rotate(p.rot);
          ctx.globalAlpha = (p.hue === 'gold' ? 0.46 : 0.18) * twinkle * distFade;
          ctx.fillStyle = p.hue === 'gold' ? '#e6b21a' : '#16225a';
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.3);
          ctx.lineTo(r * 0.9, 0);
          ctx.lineTo(0, r * 1.3);
          ctx.lineTo(-r * 0.9, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.globalAlpha = (p.hue === 'crimson' ? 0.5 : 0.34) * twinkle * distFade;
          ctx.fillStyle = p.hue === 'crimson' ? '#e5383b' : '#f4c145';
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(0.9, r), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const s of this.sparkles) {
        const wave = Math.max(0, Math.sin((tSec / s.period) * Math.PI * 2 + s.phase));
        const glint = Math.pow(wave, 5);
        if (glint <= 0.02) continue;
        const sx = s.ax * w;
        const sy = s.ay * h;
        const radius = unit * 0.016 * (0.4 + glint * 0.9);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalAlpha = glint * 0.7;
        ctx.fillStyle = isLightResult ? '#f2bc1b' : '#ffe599';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const rr = i % 2 === 0 ? radius : radius * 0.24;
          const a = (i * Math.PI) / 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    startAmbientLoop() {
      if (this.ambientRaf || window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return;
      this.lastAmbientTs = 0;
      const tick = (ts) => {
        if ((this.state !== 'result' && this.state !== 'win_hold') || document.hidden) {
          this.ambientRaf = 0;
          return;
        }
        const dt = this.lastAmbientTs ? Math.min(48, ts - this.lastAmbientTs) : 16.67;
        this.lastAmbientTs = ts;
        this.drawAmbientFrame(ts * 0.001, dt);
        this.ambientRaf = requestAnimationFrame(tick);
      };
      this.ambientRaf = requestAnimationFrame(tick);
    }

    stopAmbientLoop() {
      if (this.ambientRaf) {
        cancelAnimationFrame(this.ambientRaf);
        this.ambientRaf = 0;
      }
    }

    // Populate live stats on WIN/LOSE AND RESULT Detail layers (Stage OR Lounge mode) identically
    populateStats({
      outcome = 'win',
      isLounge = false,
      difficulty = 'easy',
      difficultyLabel = 'EASY',
      stageId = 2,
      stageLabel = 'STAGE 2',
      stageName = 'ジャック・カルテット',
      correctCount = 3,
      totalCount = 4,
      scoreText,
      heartsLeft = 2,
      maxHearts = 3,
      timeText,
      isNewBest = true,
    }) {
      if (!isLounge) this.currentStageId = stageId;
      this.resultMode = outcome === 'finish'
        ? 'finish'
        : (outcome === 'lose' ? 'lose' : 'win');
      // Stage 5 unifies WIN & LOSE into the dedicated Joker-King FINISH! screen!
      if (!isLounge && stageId === 5 && (this.resultMode === 'win' || this.resultMode === 'lose')) {
        this.resultMode = 'finish';
      }
      this.sketchLayer.dataset.result = this.resultMode;
      this.resultStage.dataset.result = this.resultMode;
      if (this.winHomeBtn) {
        const allowWinHome = this.resultMode === 'finish';
        this.winHomeBtn.hidden = !allowWinHome;
        this.winHomeBtn.disabled = !allowWinHome;
      }

      const detailMode = isLounge ? 'lounge' : (stageId === 5 ? 'stage5' : 'stage');
      this.detailSketchLayer.dataset.mode = detailMode;
      this.detailColorStage.dataset.mode = detailMode;

      const safeTotal = Math.max(1, Number(totalCount) || 4);
      const safeCorrect = clamp(Number(correctCount) || 0, 0, safeTotal);
      const accuracyPct = Math.round((safeCorrect / safeTotal) * 100);
      const scText = scoreText || `${safeCorrect} / ${safeTotal}`;
      const tmText = timeText || (this.resultMode === 'lose' ? '00:58' : '00:42');
      const diffText = String(difficultyLabel || difficulty || 'EASY').toUpperCase();

      this.hostEl.querySelectorAll('.js-res-stage').forEach((el) => { el.textContent = stageLabel; });
      this.hostEl.querySelectorAll('.js-res-score').forEach((el) => { el.textContent = scText; });
      this.hostEl.querySelectorAll('.js-res-time').forEach((el) => { el.textContent = tmText; });
      if (this.srHeading) {
        const headingTag = this.resultMode === 'finish' ? 'FINISH!' : (this.resultMode === 'win' ? 'WIN!' : 'LOSE!');
        this.srHeading.textContent = `${headingTag} ${stageLabel} 正解 ${scText} タイム ${tmText}`;
      }

      this.activeDetailData = {
        isLounge: Boolean(isLounge),
        difficulty,
        difficultyLabel: diffText,
        stageId,
        stageLabel,
        stageName,
        correctCount: safeCorrect,
        totalCount: safeTotal,
        accuracyPct,
        heartsLeft,
        maxHearts,
        timeText: tmText,
        isNewBest: Boolean(isNewBest),
      };

      this.hostEl.querySelectorAll('.js-detail-stage').forEach((el) => { el.textContent = stageLabel; });
      this.hostEl.querySelectorAll('.js-detail-name').forEach((el) => { el.textContent = stageName; });
      this.hostEl.querySelectorAll('.js-detail-diff').forEach((el) => { el.textContent = diffText; });
      this.hostEl.querySelectorAll('.js-detail-num').forEach((el) => { el.textContent = String(safeCorrect); });
      this.hostEl.querySelectorAll('.js-detail-den').forEach((el) => { el.textContent = String(safeTotal); });
      this.hostEl.querySelectorAll('.js-detail-accuracy').forEach((el) => { el.textContent = `${accuracyPct}%`; });
      this.hostEl.querySelectorAll('.js-detail-time').forEach((el) => { el.textContent = tmText; });

      const isWideScore = safeTotal >= 10 || safeCorrect >= 10;
      this.hostEl.querySelectorAll('.js-detail-fraction').forEach((el) => {
        el.classList.toggle('is-wide-score', isWideScore);
      });

      // Stage 5 primary button becomes "再挑戦" (without right arrow); Stages 1–4 stay "次のステージへ →"
      const isFinalStage = !isLounge && stageId >= 5;
      this.hostEl.querySelectorAll('.js-detail-next-label').forEach((el) => {
        el.textContent = isFinalStage ? '再挑戦' : '次のステージへ';
      });
      this.hostEl.querySelectorAll('.js-detail-next-arrow').forEach((el) => {
        el.style.display = isFinalStage ? 'none' : '';
      });

      const skHearts = this.hostEl.querySelector('.js-detail-hearts-sketch');
      const colHearts = this.hostEl.querySelector('.js-detail-hearts-color');
      if (skHearts) skHearts.innerHTML = buildDetailHeartMarkup(heartsLeft, maxHearts, true, `${this.device}-dsk`);
      if (colHearts) colHearts.innerHTML = buildDetailHeartMarkup(heartsLeft, maxHearts, false, `${this.device}-dcol`);

      if (this.detailShareLinkSource && window.ResultShare) {
        this.detailShareLinkSource.textContent = window.ResultShare.buildResultUrl(this.activeDetailData);
        if (typeof window.ResultShare.prepareScreenshot === 'function') {
          window.ResultShare.prepareScreenshot(this.detailColorStage, this.activeDetailData, this.device);
        }
      }

      if (this.detailSrHeading) {
        this.detailSrHeading.textContent = isLounge
          ? `ラウンジリザルト ${diffText} 正解 ${safeCorrect}/${safeTotal} 正答率 ${accuracyPct}% タイム ${tmText}`
          : (detailMode === 'stage5'
            ? `リザルト ${stageLabel} ${stageName} 正解 ${safeCorrect}/${safeTotal} 正答率 ${accuracyPct}% タイム ${tmText}`
            : `リザルト ${stageLabel} ${stageName} 正解 ${safeCorrect}/${safeTotal} 残ライフ ${heartsLeft} タイム ${tmText}`);
      }
    }

    // Central input-lock gate: blocks pointer & keyboard input on the result/detail card
    // throughout printing AND until ★ NEW BEST ★ paste animation completes!
    setInputLocked(locked) {
      this.isInputLocked = Boolean(locked);
      this.hostEl.classList.toggle('is-interactive', !this.isInputLocked);
      this.hostEl.classList.toggle('is-input-locked', this.isInputLocked);
      if ('inert' in this.hostEl) {
        this.hostEl.inert = this.isInputLocked;
      }
    }

    // Core reusable transition: Rapid White Fade → Blank Paper → Sketch Print → Color Overprint → Land
    runWhiteFadePrintSequence({
      hideSourceFn,
      sketchEl,
      colorEl,
      isLightPaper,
      targetKind,
      unlockOnLand = true,
      onLand,
    }) {
      this.cancelTimers();
      this.resize(true);
      this.homeLayerEl.classList.remove('is-revealing', 'is-active', 'is-reduced-fade', 'is-faded-in');
      this.homeLayerEl.setAttribute('aria-hidden', 'true');
      this.state = 'transitioning';
      this.hostEl.classList.add('is-mounted');
      this.setInputLocked(true);
      this.hostEl.setAttribute('aria-hidden', 'false');

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        hideSourceFn();
        this.whiteVeil.classList.remove('is-active');
        this.whiteVeil.style.opacity = '0';
        sketchEl.style.display = 'none';
        colorEl.style.display = 'block';
        colorEl.style.clipPath = 'none';
        this.fxCanvas.classList.remove('is-active');
        if (unlockOnLand) this.setInputLocked(false);
        if (typeof onLand === 'function') onLand();
        return;
      }

      // Prepare white veil on top; sketch & color layers clipped away until printing begins
      this.whiteVeil.classList.add('is-active');
      this.whiteVeil.style.opacity = '0';
      sketchEl.style.display = 'block';
      sketchEl.style.clipPath = 'inset(0 0 100% 0)';
      colorEl.style.display = 'block';
      colorEl.style.clipPath = 'inset(0 0 100% 0)';
      this.fxCanvas.classList.add('is-active');
      this.fxCtx.clearRect(0, 0, this.cw, this.ch);

      // Choreographed Print Timeline (ms):
      // 0..340:     Rapid White-Out Fade (source → pure white paper)
      // 340..500:   Crisp Hold on Pure Blank White Paper
      // 500..1600:  Top-to-Bottom Dry-Brush Sketch Print
      // 1600..1860: Brief Completed Sketch Showcase
      // 1860..3020: Top-to-Bottom Multi-Color Overprint
      const T_FADE_END   = 340;
      const T_PAPER_HOLD = 500;
      const T_SKETCH_END = 1600;
      const T_DRAFT_HOLD = 1860;
      const T_COLOR_END  = 3020;

      let sourceHidden = false;
      const t0 = performance.now();

      const step = (now) => {
        const elapsed = now - t0;

        if (elapsed < T_FADE_END) {
          const fp = easeInOutCubic(clamp(elapsed / T_FADE_END, 0, 1));
          this.whiteVeil.style.opacity = fp.toFixed(4);
        } else if (elapsed < T_PAPER_HOLD) {
          if (!sourceHidden) {
            sourceHidden = true;
            hideSourceFn();
            this.whiteVeil.style.opacity = '0';
            this.whiteVeil.classList.remove('is-active');
          }
          this.fxCtx.clearRect(0, 0, this.cw, this.ch);
        } else if (elapsed < T_SKETCH_END) {
          if (!sourceHidden) {
            sourceHidden = true;
            hideSourceFn();
            this.whiteVeil.style.opacity = '0';
            this.whiteVeil.classList.remove('is-active');
          }
          const s = (elapsed - T_PAPER_HOLD) / (T_SKETCH_END - T_PAPER_HOLD);
          this.renderSketchPrintWave(easeOutCubic(s * 0.22) * 0.22 + s * 0.78, sketchEl, isLightPaper, targetKind);
        } else if (elapsed < T_DRAFT_HOLD) {
          sketchEl.style.clipPath = 'none';
          this.fxCtx.clearRect(0, 0, this.cw, this.ch);
        } else if (elapsed < T_COLOR_END) {
          sketchEl.style.clipPath = 'none';
          const c = (elapsed - T_DRAFT_HOLD) / (T_COLOR_END - T_DRAFT_HOLD);
          this.renderColorOverprintWave(easeOutCubic(c * 0.2) * 0.2 + c * 0.8, colorEl, targetKind);
        } else {
          this.transRaf = 0;
          sketchEl.style.display = 'none';
          colorEl.style.clipPath = 'none';
          this.fxCtx.clearRect(0, 0, this.cw, this.ch);
          this.fxCanvas.classList.remove('is-active');
          if (unlockOnLand) this.setInputLocked(false);
          if (typeof onLand === 'function') onLand();
          return;
        }

        this.transRaf = requestAnimationFrame(step);
      };

      this.transRaf = requestAnimationFrame(step);
    }

    // =========================================================================
    // PUBLIC API 1: PLAY → WIN / LOSE (and auto-chains WIN → RESULT Detail!)
    // =========================================================================
    play({
      outcome = 'win',
      stageId = 2,
      stageLabel = 'STAGE 2',
      stageName = 'ジャック・カルテット',
      correctCount,
      totalCount = 4,
      scoreText,
      heartsLeft,
      maxHearts = 3,
      timeText,
      isNewBest = true,
      autoAdvanceToDetail = true,
      onComplete,
    } = {}) {
      this._lastInspect = null;
      const resolvedOutcome = (stageId === 5 || outcome === 'finish')
        ? 'finish'
        : (outcome === 'lose' ? 'lose' : 'win');
      const isLightCard = resolvedOutcome !== 'lose';
      const resolvedCorrect = typeof correctCount === 'number' ? correctCount : (isLightCard ? 3 : 1);
      const resolvedHearts = typeof heartsLeft === 'number' ? heartsLeft : (resolvedOutcome === 'win' ? 2 : 0);

      if (window.SCPBgm) {
        window.SCPBgm.setDucked(false);
        window.SCPBgm.play(resolvedOutcome === 'lose' ? 'lose' : 'win', { restart: true });
      }

      this.populateStats({
        outcome: resolvedOutcome,
        stageId,
        stageLabel,
        stageName,
        correctCount: resolvedCorrect,
        totalCount,
        scoreText: scoreText || `${resolvedCorrect} / ${totalCount}`,
        heartsLeft: resolvedHearts,
        maxHearts,
        timeText: timeText || (isLightCard ? '00:42' : '00:58'),
        isNewBest,
      });
      this.seedAmbientParticles();

      // Strictly hide & clear inline styles on detail layers so they NEVER cover WIN / FINISH / LOSE!
      this.hideDetailLayers();
      this.resetNewBestBadge();

      // Ensure PLAY stage is visible at start of White Fade
      this.playStageEl.style.visibility = 'visible';
      this.playStageEl.style.clipPath = 'none';
      this.resultStage.classList.remove('is-alive');

      // Keep host hidden until whiteVeil covers play stage so PLAY stays clean during fade-in!
      this.hostEl.style.visibility = 'hidden';

      this.runWhiteFadePrintSequence({
        hideSourceFn: () => {
          this.playStageEl.style.visibility = 'hidden';
          this.hostEl.style.visibility = 'visible';
        },
        sketchEl: this.sketchLayer,
        colorEl: this.resultStage,
        isLightPaper: isLightCard,
        targetKind: isLightCard ? 'win' : 'lose',
        onLand: () => {
          this.hostEl.style.visibility = 'visible';
          this.resultStage.classList.add('is-alive');
          if (resolvedOutcome === 'win' && autoAdvanceToDetail) {
            this.state = 'win_hold';
            this.startAmbientLoop();
            // Celebratory hold on WIN, then automatically print-transition to RESULT detail!
            this.autoDetailTimer = setTimeout(() => {
              this.autoDetailTimer = 0;
              this.triggerWinToDetail(onComplete);
            }, 1800);
          } else {
            // Stage 5 FINISH! & LOSE stay interactive until user clicks 次へ / リトライ / ホームへ
            this.state = 'result';
            this.startAmbientLoop();
            if (typeof onComplete === 'function') onComplete();
          }
        },
      });
    }

    // =========================================================================
    // PUBLIC API 2: WIN / STAGE 5 FINISH → RESULT Detail Print + NEW BEST Paste
    // (LOSE has no path to RESULT detail screen!)
    // =========================================================================
    triggerWinToDetail(onComplete) {
      if (this.resultMode !== 'win' && this.resultMode !== 'finish') return;
      this._lastInspect = null;
      this.stopAmbientLoop();
      this.resultStage.classList.remove('is-alive');
      this.resetNewBestBadge();

      this.detailSketchLayer.classList.add('is-shown');
      this.detailColorStage.classList.add('is-shown');

      // Keep detail layers clipped out while White Veil fades over the outgoing WIN screen
      this.detailSketchLayer.style.clipPath = 'inset(0 0 100% 0)';
      this.detailColorStage.style.clipPath = 'inset(0 0 100% 0)';

      const willPasteNewBest = !this.activeDetailData || this.activeDetailData.isNewBest;

      this.runWhiteFadePrintSequence({
        hideSourceFn: () => {
          this.playStageEl.style.visibility = 'hidden';
          this.sketchLayer.style.display = 'none';
          this.resultStage.style.display = 'none';
          this.hostEl.style.visibility = 'visible';
        },
        sketchEl: this.detailSketchLayer,
        colorEl: this.detailColorStage,
        isLightPaper: true,
        targetKind: 'detail',
        unlockOnLand: !willPasteNewBest,
        onLand: () => {
          this.detailSketchLayer.classList.remove('is-shown');
          this.detailSketchLayer.style.display = 'none';
          this.detailColorStage.style.clipPath = 'none';

          // Keep input strictly locked until ★ NEW BEST ★ sticker paste completes!
          if (willPasteNewBest) {
            this.state = 'detail_pasting';
            this.setInputLocked(true);
            this.pasteTimer = setTimeout(() => {
              this.pasteTimer = 0;
              this.triggerNewBestPaste(() => {
                this.state = 'detail';
                this.setInputLocked(false);
                if (typeof onComplete === 'function') onComplete();
              });
            }, 140);
          } else {
            this.state = 'detail';
            this.setInputLocked(false);
            if (typeof onComplete === 'function') onComplete();
          }
        },
      });
    }

    // Direct jump from PLAY (or current screen) into RESULT Detail print transition for simulator preview
    playDetailDirect(opts = {}) {
      this._lastInspect = null;
      const fromPlay = this.state === 'idle';
      const data = {
        outcome: 'win',
        isLounge: Boolean(opts.isLounge),
        difficulty: opts.difficulty || 'easy',
        difficultyLabel: opts.difficultyLabel || 'EASY',
        stageId: typeof opts.stageId === 'number' ? opts.stageId : (this.currentStageId || 2),
        stageLabel: opts.stageLabel || 'STAGE 2',
        stageName: opts.stageName || 'ジャック・カルテット',
        correctCount: typeof opts.correctCount === 'number' ? opts.correctCount : 3,
        totalCount: typeof opts.totalCount === 'number' ? opts.totalCount : 4,
        heartsLeft: typeof opts.heartsLeft === 'number' ? opts.heartsLeft : 2,
        maxHearts: typeof opts.maxHearts === 'number' ? opts.maxHearts : 3,
        timeText: opts.timeText || '00:42',
        isNewBest: opts.isNewBest !== false,
      };
      this.populateStats(data);
      this.resetNewBestBadge();
      if (window.SCPBgm) {
        window.SCPBgm.setDucked(false);
        window.SCPBgm.play('win');
      }

      if (fromPlay) {
        this.playStageEl.style.visibility = 'visible';
        this.sketchLayer.style.display = 'none';
        this.resultStage.style.display = 'none';
        this.hostEl.style.visibility = 'hidden';
      } else {
        this.hostEl.style.visibility = 'visible';
      }

      this.detailSketchLayer.classList.add('is-shown');
      this.detailColorStage.classList.add('is-shown');

      this.runWhiteFadePrintSequence({
        hideSourceFn: () => {
          this.playStageEl.style.visibility = 'hidden';
          this.sketchLayer.style.display = 'none';
          this.resultStage.style.display = 'none';
          this.hostEl.style.visibility = 'visible';
        },
        sketchEl: this.detailSketchLayer,
        colorEl: this.detailColorStage,
        isLightPaper: true,
        targetKind: 'detail',
        unlockOnLand: !data.isNewBest,
        onLand: () => {
          this.detailSketchLayer.classList.remove('is-shown');
          this.detailSketchLayer.style.display = 'none';
          this.detailColorStage.style.clipPath = 'none';
          if (data.isNewBest) {
            this.state = 'detail_pasting';
            this.setInputLocked(true);
            this.pasteTimer = setTimeout(() => {
              this.pasteTimer = 0;
              this.triggerNewBestPaste(() => {
                this.state = 'detail';
                this.setInputLocked(false);
                if (typeof opts.onComplete === 'function') opts.onComplete();
              });
            }, 140);
          } else {
            this.state = 'detail';
            this.setInputLocked(false);
            if (typeof opts.onComplete === 'function') opts.onComplete();
          }
        },
      });
    }

    resetNewBestBadge() {
      if (!this.detailNewBestEl) return;
      this.detailNewBestEl.classList.remove('is-pasting', 'is-pasted');
    }

    triggerNewBestPaste(onDone) {
      if (!this.detailNewBestEl) {
        if (typeof onDone === 'function') onDone();
        return;
      }
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.detailNewBestEl.classList.add('is-pasted');
        if (typeof onDone === 'function') onDone();
        return;
      }

      let finished = false;
      const finalizePaste = () => {
        if (finished) return;
        finished = true;
        if (this.pasteFallbackTimer) {
          clearTimeout(this.pasteFallbackTimer);
          this.pasteFallbackTimer = 0;
        }
        this.detailNewBestEl.classList.remove('is-pasting');
        this.detailNewBestEl.classList.add('is-pasted');
        if (typeof onDone === 'function') onDone();
      };

      this.detailNewBestEl.classList.remove('is-pasting', 'is-pasted');
      void this.detailNewBestEl.offsetWidth;
      this.detailNewBestEl.classList.add('is-pasting');
      this.detailNewBestEl.addEventListener('animationend', finalizePaste, { once: true });
      // Fallback guard in case CSS animation is skipped/paused in background tab
      this.pasteFallbackTimer = setTimeout(finalizePaste, 620);

      // Trigger crisp golden sparkle seal burst right at contact (~210ms into paste)
      this.sealBurstTimer = setTimeout(() => {
        this.sealBurstTimer = 0;
        if (this.state === 'detail_pasting' || this.state === 'detail') {
          this.playNewBestSealBurst();
        }
      }, 210);
    }

    resetToPlay({ keepCurtain = false, keepPlayCurtain = false } = {}) {
      this.cancelTimers({ keepCurtain, keepPlayCurtain });
      this.state = 'idle';
      this.setInputLocked(false);
      this.fxCtx.clearRect(0, 0, this.cw, this.ch);
      this.fxCanvas.classList.remove('is-active');
      this.whiteVeil.classList.remove('is-active');
      this.whiteVeil.style.opacity = '0';
      if (!keepCurtain) {
        this.curtainVeil.classList.remove('is-active');
        this.curtainVeil.style.opacity = '0';
      }
      this.hostEl.classList.remove('is-mounted', 'is-interactive', 'is-input-locked');
      this.hostEl.style.visibility = 'visible';
      this.hostEl.setAttribute('aria-hidden', 'true');
      this.sketchLayer.style.display = 'none';
      this.resultStage.style.display = 'none';
      this.resultStage.classList.remove('is-alive');
      this.hideDetailLayers();
      this.resetNewBestBadge();
      this.homeLayerEl.classList.remove('is-revealing', 'is-active', 'is-reduced-fade', 'is-faded-in');
      this.homeLayerEl.setAttribute('aria-hidden', 'true');
      this.playStageEl.style.clipPath = 'none';
      this.playStageEl.style.visibility = 'visible';
    }

    cancelTimers({ keepCurtain = false, keepPlayCurtain = false } = {}) {
      if (this.transRaf) { cancelAnimationFrame(this.transRaf); this.transRaf = 0; }
      if (this.glintRaf) { cancelAnimationFrame(this.glintRaf); this.glintRaf = 0; }
      if (!keepCurtain && this.curtainRaf) { cancelAnimationFrame(this.curtainRaf); this.curtainRaf = 0; }
      if (!keepPlayCurtain && this.playCurtain) { this.playCurtain.cancel(); }
      if (this.autoDetailTimer) { clearTimeout(this.autoDetailTimer); this.autoDetailTimer = 0; }
      if (this.pasteTimer) { clearTimeout(this.pasteTimer); this.pasteTimer = 0; }
      if (this.pasteFallbackTimer) { clearTimeout(this.pasteFallbackTimer); this.pasteFallbackTimer = 0; }
      if (this.sealBurstTimer) { clearTimeout(this.sealBurstTimer); this.sealBurstTimer = 0; }
      this.stopAmbientLoop();
    }
  }

  window.PlayResultTransition = PlayResultTransition;
})();
