/* ==========================================================================
   SCP QUIZ ROYALE — Shared Stage Data, SVG Generators, 2.5D FX, Lock & Info Toggle
   ========================================================================== */
(function (global) {
  'use strict';

  const MSG_ORIGIN = (window.location.origin && window.location.origin !== 'null')
    ? window.location.origin
    : '*';

  function isTrustedMessageOrigin(origin) {
    if (window.location.origin && window.location.origin !== 'null') {
      return origin === window.location.origin;
    }
    return origin === 'null';
  }

  // Disable pinch-zoom & Ctrl/Cmd zoom completely inside Home/Lounge/Menu document too
  document.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((evtName) => {
    document.addEventListener(evtName, (e) => e.preventDefault(), { passive: false });
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '_', '0'].includes(e.key)) {
      e.preventDefault();
    }
  });

  // 推定プレイ時間は「みんはや問題集」から事前算出済みの平文値を記載
  // (1問 = max(30, 答え平均文字数×5)[秒] + 問題文平均表示時間[秒]、× 各ステージ勝利正解数)
  const STAGES = [
    {
      id: 1,
      badge: 'STAGE 1',
      title: 'ジャック・カルテット',
      img: './home/assets/stage2-cards.webp',
      alt: 'ステージ1：4枚のジャック',
      vip: false,
      info: {
        difficultyLabel: 'EASY',
        level: 1,
        levelText: '1 / 4',
        questions: '5問正解',
        time: '推定3分',
        hearts: 3,
        summary: '簡単な問題のみ出題。5問正解で勝利',
        unlockCondition: '最初から解放'
      }
    },
    {
      id: 2,
      badge: 'STAGE 2',
      title: 'クイーン・ティータイム',
      img: './home/assets/stage3-cards.webp',
      alt: 'ステージ2：4枚のクイーン',
      vip: false,
      info: {
        difficultyLabel: 'NORMAL',
        level: 2,
        levelText: '2 / 4',
        questions: '5問正解',
        time: '推定4分',
        hearts: 3,
        summary: '基本〜中級が出題。5問正解で勝利',
        unlockCondition: 'STAGE 1 クリアで解放'
      }
    },
    {
      id: 3,
      badge: 'STAGE 3',
      title: 'ロイヤル・フラッシュ',
      img: './home/assets/stage4-cards.webp',
      alt: 'ステージ3：4枚のキング',
      vip: false,
      info: {
        difficultyLabel: 'HARD',
        level: 3,
        levelText: '3 / 4',
        questions: '5問正解',
        time: '推定4分',
        hearts: 3,
        summary: '中級〜激難が出題。5問正解で勝利',
        unlockCondition: 'STAGE 2 クリアで解放'
      }
    },
    {
      id: 4,
      badge: 'STAGE 4',
      title: 'オール・イン: ジョーカー',
      img: './home/assets/stage5-cards.webp',
      alt: 'ステージ4：2枚のジョーカー',
      vip: true,
      info: {
        difficultyLabel: 'ENDLESS',
        level: 4,
        levelText: '∞',
        questions: '∞問',
        time: '無制限',
        hearts: 3,
        summary: 'ハートが尽きるまで継続。<br>パス3回で次の1問はパス不可',
        unlockCondition: 'STAGE 3 クリアで解放'
      }
    }
  ];

  const STAGE5_UNLOCK_KEY = 'scp_quiz_stage5_unlocked_v1';
  const PROGRESS_STORAGE_KEY = 'scp_quiz_progress_v1';
  const SETTINGS_STORAGE_KEY = 'scp_quiz_settings_v1';

  function isOneLifeModeEnabled() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return Boolean(parsed.hardcore);
        }
      }
    } catch (_) {}
    return false;
  }

  function buildInfoHeartsHTML(heartCount) {
    const count = Math.max(1, Math.floor(Number(heartCount) || 1));
    return Array.from({ length: count }, () =>
      `<svg class="info-mini-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.2C10.5 19.9 3 14.2 3 8.4C3 5.2 5.4 3 8.2 3C9.9 3 11.4 3.9 12 5.2C12.6 3.9 14.1 3 15.8 3C18.6 3 21 5.2 21 8.4C21 14.2 13.5 19.9 12 21.2Z" fill="currentColor"/></svg>`
    ).join('');
  }

  function syncStageCardHearts(oneLifeOverride) {
    const oneLife = typeof oneLifeOverride === 'boolean' ? oneLifeOverride : isOneLifeModeEnabled();
    document.querySelectorAll('.info-hearts-row[data-base-hearts]').forEach((row) => {
      const baseHearts = Math.max(1, Number(row.getAttribute('data-base-hearts')) || 3);
      const count = oneLife ? 1 : baseHearts;
      row.setAttribute('aria-label', `ライフ${count}`);
      row.innerHTML = buildInfoHeartsHTML(count);
    });
  }

  function isStage5Unlocked() {
    try {
      return window.localStorage.getItem(STAGE5_UNLOCK_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function setStage5Unlocked(unlocked) {
    try {
      if (unlocked) window.localStorage.setItem(STAGE5_UNLOCK_KEY, '1');
      else window.localStorage.removeItem(STAGE5_UNLOCK_KEY);
    } catch (_) {}
  }

  function loadMaxUnlockedStage() {
    let maxStage = 1;
    try {
      const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.maxUnlockedStage === 'number') {
          maxStage = Math.max(1, Math.min(STAGES.length, Math.floor(parsed.maxUnlockedStage)));
        }
      }
    } catch (_) {}
    if (isStage5Unlocked()) maxStage = Math.max(maxStage, STAGES.length);
    return maxStage;
  }

  function saveMaxUnlockedStage(stageNum) {
    const clamped = Math.max(1, Math.min(STAGES.length, Math.floor(Number(stageNum) || 1)));
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ maxUnlockedStage: clamped }));
    } catch (_) {}
    return clamped;
  }

  /**
   * Build the crisp vector Art Deco navy/gold archway backdrop behind the transparent cards WebP.
   */
  function createCardDecoSVG(isVip) {
    if (isVip) {
      return `
        <svg class="card-art-deco" viewBox="0 0 400 335" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="decoGoldVip" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#a88b4b" stop-opacity="0.62"/>
              <stop offset="55%" stop-color="#e7ca80" stop-opacity="0.88"/>
              <stop offset="100%" stop-color="#9e7f3e" stop-opacity="0.58"/>
            </linearGradient>
          </defs>
          <g fill="none" stroke="url(#decoGoldVip)" stroke-width="1.65">
            <circle cx="0" cy="0" r="108"/>
            <circle cx="0" cy="0" r="144"/>
            <circle cx="400" cy="0" r="118"/>
            <circle cx="400" cy="0" r="154"/>
            <path d="M 116 0 V 40 H 284 V 0"/>
            <path d="M 200 0 V 335" stroke-opacity="0.4"/>
            <path d="M 0 118 H 400" stroke-opacity="0.55"/>
            <path d="M 0 210 H 400" stroke-opacity="0.35"/>
            <path d="M 38 0 V 335" stroke-opacity="0.45"/>
            <path d="M 362 0 V 335" stroke-opacity="0.45"/>
          </g>
        </svg>
      `;
    }
    return `
      <svg class="card-art-deco" viewBox="0 0 400 335" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="decoGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#9c7f42" stop-opacity="0.56"/>
            <stop offset="50%" stop-color="#dfc27a" stop-opacity="0.82"/>
            <stop offset="100%" stop-color="#8b6f35" stop-opacity="0.5"/>
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#decoGold)" stroke-width="1.5">
          <circle cx="0" cy="0" r="96"/>
          <circle cx="0" cy="0" r="126"/>
          <circle cx="0" cy="0" r="168" stroke-opacity="0.55"/>
          <path d="M 126 0 V 38 H 236 V 0"/>
          <path d="M 154 0 V 22 H 208 V 0" stroke-opacity="0.65"/>
          <path d="M 304 0 V 335"/>
          <path d="M 326 0 V 335" stroke-opacity="0.42"/>
          <path d="M 0 108 H 104"/>
          <path d="M 0 226 H 82"/>
          <path d="M 36 108 V 335" stroke-opacity="0.52"/>
          <path d="M 0 264 H 70" stroke-opacity="0.55"/>
          <line x1="88" y1="92" x2="156" y2="158" stroke-opacity="0.62"/>
        </g>
        <g transform="translate(194, 78)" fill="url(#decoGold)" opacity="0.82">
          <path d="M 0 -22 C 3 -14, 7 -10, 0 -4 C -7 -10, -3 -14, 0 -22 Z"/>
          <path d="M -4 -6 C -16 -14, -26 -2, -16 6 C -10 10, -4 5, -8 0 C -11 -3, -15 0, -13 3 C -17 1, -16 -6, -9 -4 Z"/>
          <path d="M 4 -6 C 16 -14, 26 -2, 16 6 C 10 10, 4 5, 8 0 C 11 -3, 15 0, 13 3 C 17 1, 16 -6, 9 -4 Z"/>
          <path d="M -22 3 C -34 -4, -44 6, -34 14 C -28 18, -22 12, -26 8 C -29 5, -33 8, -30 11 C -35 9, -33 2, -24 5 Z" opacity="0.85"/>
          <path d="M 22 3 C 34 -4, 44 6, 34 14 C 28 18, 22 12, 26 8 C 29 5, 33 8, 30 11 C -35 9, 33 2, 24 5 Z" opacity="0.85"/>
          <circle cx="0" cy="4" r="2.6"/>
          <circle cx="-46" cy="11" r="1.8"/>
          <circle cx="46" cy="11" r="1.8"/>
        </g>
        <g fill="#efd692">
          <path d="M 76 116 L 78 122 L 84 124 L 78 126 L 76 132 L 74 126 L 68 124 L 74 122 Z" opacity="0.85"/>
          <path d="M 122 92 L 123.3 96 L 127.3 97.3 L 123.3 98.6 L 122 102.6 L 120.7 98.6 L 116.7 97.3 L 120.7 96 Z" opacity="0.72"/>
          <path d="M 102 140 L 103 143 L 106 144 L 103 145 L 102 148 L 101 145 L 98 144 L 101 143 Z" opacity="0.62"/>
        </g>
      </svg>
    `;
  }

  /**
   * Build the ornate gold playing-card border with scalloped corners & 4 corner suits (♠ ♥ ♦ ♣)
   * matching the uploaded stage description mockup!
   */
  function createInfoFrameSVG() {
    return `
      <svg class="info-frame-svg" viewBox="0 0 320 480" preserveAspectRatio="none" aria-hidden="true">
        <!-- Scalloped corner gold frame border -->
        <path class="info-frame-path"
              d="M 32 14 H 288 A 18 18 0 0 0 306 32 V 448 A 18 18 0 0 0 288 466 H 32 A 18 18 0 0 0 14 448 V 32 A 18 18 0 0 0 32 14 Z"
              fill="none" stroke="currentColor" stroke-width="1.6"/>
      </svg>
      <span class="info-suit info-suit--tl" aria-hidden="true">♠</span>
      <span class="info-suit info-suit--tr" aria-hidden="true">♥</span>
      <span class="info-suit info-suit--bl" aria-hidden="true">♦</span>
      <span class="info-suit info-suit--br" aria-hidden="true">♣</span>
    `;
  }

  /**
   * Build the HTML markup for a single 2.5D Stage Card (Front face + Stage Info Back face)
   */
  function createStageCardHTML(stage, index, isLocked) {
    const vipClass = stage.vip ? ' is-vip' : '';
    const lockedClass = isLocked ? ' is-locked' : '';
    const info = stage.info;

    const gaugeSegments = Array.from({ length: STAGES.length }, (_, segIdx) => {
      const filled = segIdx < info.level;
      return `<span class="info-gauge-seg${filled ? ' is-filled' : ''}" aria-hidden="true"></span>`;
    }).join('');

    const displayHearts = isOneLifeModeEnabled() ? 1 : info.hearts;
    const heartsRow = buildInfoHeartsHTML(displayHearts);

    const unlockIconSVG = `<svg class="info-reward-icon" viewBox="0 0 24 28" aria-hidden="true"><path d="M7.5 12V8.5C7.5 5.74 9.51 3.5 12 3.5C14.49 3.5 16.5 5.74 16.5 8.5V12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><rect x="4" y="11.5" width="16" height="13.5" rx="3" fill="currentColor"/><circle cx="12" cy="17.2" r="1.8" fill="var(--info-lock-hole, #f3e6cc)"/><path d="M11.1 18.4L10.6 21.8H13.4L12.9 18.4Z" fill="var(--info-lock-hole, #f3e6cc)"/></svg>`;

    return `
      <article class="stage-card${vipClass}${lockedClass}"
               data-stage-index="${index}"
               data-stage-id="${stage.id}"
               aria-label="${stage.badge} ${stage.title}${isLocked ? '（未解放）' : ''}">
        <!-- FRONT FACE: Artwork + Title + PLAY + ? -->
        <div class="card-face card-face--front">
          <div class="card-art">
            ${createCardDecoSVG(stage.vip)}
            <div class="card-art-spotlight" aria-hidden="true"></div>
            <img class="card-art-cards"
                 src="${stage.img}"
                 alt="${stage.alt}"
                 width="760"
                 height="637"
                 decoding="async"
                 fetchpriority="${index < 3 ? 'high' : 'auto'}"
                 draggable="false" />
            <div class="card-art-glare" aria-hidden="true"></div>
            <div class="lock-overlay"${isLocked ? '' : ' hidden'} aria-hidden="${isLocked ? 'false' : 'true'}">
              <div class="liquid-glass-lock" role="img" aria-label="ステージ未解放ロック">
                <div class="liquid-glass-lens" aria-hidden="true"></div>
                <svg class="liquid-glass-padlock" viewBox="0 0 64 64" aria-hidden="true">
                  <use href="#icon-padlock-gold"></use>
                </svg>
              </div>
            </div>
          </div>
          <div class="card-body">
            <div class="card-meta">
              <span class="stage-pill">${stage.badge}</span>
              <h2 class="stage-title">${stage.title}</h2>
            </div>
            <div class="card-actions">
              <button type="button" class="btn-play"${isLocked ? ' disabled aria-disabled="true" tabindex="-1"' : ''}>PLAY</button>
              <button type="button"
                      class="btn-help"
                      data-info-open
                      aria-expanded="false"
                      aria-label="${stage.badge} ${stage.title}の説明を表示">?</button>
            </div>
          </div>
        </div>

        <!-- BACK FACE: Stage Description Card (Faithful to uploaded reference!) -->
        <div class="card-face card-face--info" inert aria-hidden="true">
          ${createInfoFrameSVG()}
          <div class="card-info-content">
            <div class="info-header">
              <span class="stage-pill">${stage.badge}</span>
              <h2 class="info-title">${stage.title}</h2>
            </div>

            <div class="info-difficulty">
              <span class="info-diff-label">${info.difficultyLabel}</span>
              <div class="info-gauge-row" role="img" aria-label="難易度 ${info.difficultyLabel}（${info.levelText}）">
                <div class="info-gauge-bars">${gaugeSegments}</div>
                <span class="info-gauge-text">${info.levelText}</span>
              </div>
            </div>

            <div class="info-metrics" role="list" aria-label="ステージ条件">
              <div class="info-metric" role="listitem">
                <svg class="info-metric-icon" viewBox="0 0 48 48" aria-hidden="true">
                  <rect x="19" y="8" width="21" height="29" rx="3.2" transform="rotate(11 29.5 22.5)" fill="currentColor" opacity="0.88"/>
                  <rect x="9" y="7" width="23" height="31" rx="3.5" fill="currentColor" stroke="var(--info-card-bg, #f4efe2)" stroke-width="2.4"/>
                  <text x="20.5" y="29.5" text-anchor="middle" font-family="Inter, sans-serif" font-size="19" font-weight="900" fill="var(--info-card-bg, #f4efe2)">?</text>
                </svg>
                <span class="info-metric-val">${info.questions}</span>
              </div>

              <div class="info-metric" role="listitem">
                <svg class="info-metric-icon" viewBox="0 0 48 48" aria-hidden="true">
                  <rect x="20" y="4" width="8" height="3.2" rx="1.4" fill="currentColor"/>
                  <rect x="22.5" y="6.8" width="3" height="4.2" fill="currentColor"/>
                  <path d="M35.5 11.5L39 15" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
                  <circle cx="24" cy="27" r="15.5" fill="none" stroke="currentColor" stroke-width="3.4"/>
                  <path d="M24 27V15.5A11.5 11.5 0 0 1 35.5 27Z" fill="currentColor"/>
                </svg>
                <span class="info-metric-val">${info.time}</span>
              </div>

              <div class="info-metric" role="listitem">
                <svg class="info-metric-icon" viewBox="0 0 48 48" aria-hidden="true">
                  <path d="M24 41.2C20.6 38.2 6.5 27.6 6.5 16.8C6.5 10.6 11.2 6.5 16.6 6.5C19.9 6.5 22.7 8.2 24 10.8C25.3 8.2 28.1 6.5 31.4 6.5C36.8 6.5 41.5 10.6 41.5 16.8C41.5 27.6 27.4 38.2 24 41.2Z" fill="currentColor"/>
                </svg>
                <span class="info-hearts-row" data-base-hearts="${info.hearts}" aria-label="ライフ${displayHearts}">${heartsRow}</span>
              </div>
            </div>

            <p class="info-summary">${info.summary}</p>

            <div class="info-unlock-pill" aria-hidden="${isLocked ? 'false' : 'true'}">
              ${unlockIconSVG}
              <span>${info.unlockCondition}</span>
            </div>

            <div class="card-actions info-actions">
              <button type="button" class="btn-play"${isLocked ? ' disabled aria-disabled="true" tabindex="-1"' : ''}>PLAY</button>
              <button type="button"
                      class="btn-help btn-info-close"
                      data-info-close
                      aria-label="${stage.badge}の説明を閉じる">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true">
                  <line x1="5.5" y1="5.5" x2="18.5" y2="18.5"/>
                  <line x1="18.5" y1="5.5" x2="5.5" y2="18.5"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  /**
   * Wire '?' and '×' buttons on every stage card (instant switch without fade, with inert & focus preservation).
   */
  function bindCardInfoToggles(root) {
    const scope = root || document;

    function setCardInfoOpen(card, open, restoreFocus) {
      const front = card.querySelector('.card-face--front');
      const back = card.querySelector('.card-face--info');
      const openBtn = card.querySelector('[data-info-open]');
      const closeBtn = card.querySelector('[data-info-close]');
      if (!front || !back) return;

      card.classList.toggle('is-info-open', open);
      if (open) {
        front.setAttribute('inert', '');
        front.setAttribute('aria-hidden', 'true');
        back.removeAttribute('inert');
        back.setAttribute('aria-hidden', 'false');
        if (openBtn) openBtn.setAttribute('aria-expanded', 'true');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
        card.style.setProperty('--px', '0px');
        card.style.setProperty('--py', '0px');
        if (restoreFocus && closeBtn) closeBtn.focus();
      } else {
        back.setAttribute('inert', '');
        back.setAttribute('aria-hidden', 'true');
        front.removeAttribute('inert');
        front.setAttribute('aria-hidden', 'false');
        if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
        if (restoreFocus && openBtn) openBtn.focus();
      }
    }

    scope.querySelectorAll('.stage-card').forEach((card) => {
      const openBtn = card.querySelector('[data-info-open]');
      const closeBtn = card.querySelector('[data-info-close]');

      if (openBtn) {
        openBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setCardInfoOpen(card, true, true);
        });
      }
      if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setCardInfoOpen(card, false, true);
        });
      }
    });
  }

  /**
   * Render indicator gems / mini gold padlocks below the cards (4 by default; 5 once Stage 5 is unlocked)
   */
  function renderIndicators(container, lockedStates, activeIndex, visibleCount) {
    if (!container) return;
    const count = typeof visibleCount === 'number'
      ? Math.max(1, Math.min(STAGES.length, visibleCount))
      : STAGES.length;
    container.innerHTML = STAGES.slice(0, count).map((stage, i) => {
      const isLocked = lockedStates[i];
      const isActive = i === activeIndex;
      return `
        <li class="stage-ind-item${isActive ? ' is-active' : ''}${isLocked ? ' is-locked' : ''}"
            aria-label="${stage.badge} ${isLocked ? 'ロック中' : (isActive ? '表示中' : '解放済み')}">
          ${
            isLocked
              ? `<svg class="ind-lock" viewBox="0 0 24 28" aria-hidden="true"><use href="#icon-mini-lock"></use></svg>`
              : `<span class="ind-gem" aria-hidden="true"></span>`
          }
        </li>
      `;
    }).join('');
  }

  /**
   * 2.5D Atmospheric Casino Canvas (Floating Gold Dust Motes & Warm Light Caustics)
   */
  function initCasinoCanvas(canvas) {
    if (!canvas) return { setPaused() {} };
    const ctx = canvas.getContext('2d', { alpha: true });
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = null;
    let manualPaused = false;
    let offscreenSkipped = false;
    let particles = [];

    function seedParticles() {
      const count = Math.max(22, Math.min(48, Math.round((width * height) / 26000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.7 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -0.08 - Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        speed: 0.008 + Math.random() * 0.016,
        alpha: 0.14 + Math.random() * 0.34,
        sparkle: Math.random() > 0.76
      }));
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
      drawFrame(0, true);
    }

    let t = 0;
    function drawFrame(dt, isStatic) {
      ctx.clearRect(0, 0, width, height);

      const driftX = width * (0.5 + Math.sin(t * 0.00035) * 0.08);
      const driftY = height * (0.28 + Math.cos(t * 0.00028) * 0.05);
      const beam = ctx.createRadialGradient(driftX, driftY, 0, driftX, driftY, Math.max(width, height) * 0.58);
      beam.addColorStop(0, 'rgba(244, 218, 146, 0.075)');
      beam.addColorStop(0.5, 'rgba(210, 178, 98, 0.02)');
      beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!isStatic) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.phase += p.speed * dt;
          if (p.y < -10) { p.y = height + 10; p.x = Math.random() * width; }
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
        }
        const twinkle = 0.45 + 0.55 * Math.sin(p.phase);
        const a = p.alpha * twinkle;

        if (p.sparkle) {
          const s = p.r * 2.1;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.fillStyle = `rgba(248, 226, 158, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.quadraticCurveTo(0, 0, s, 0);
          ctx.quadraticCurveTo(0, 0, 0, s);
          ctx.quadraticCurveTo(0, 0, -s, 0);
          ctx.quadraticCurveTo(0, 0, 0, -s);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(240, 216, 148, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    let lastTime = 0;
    function loop(now) {
      if (manualPaused || offscreenSkipped || document.hidden || reducedMotion.matches) {
        rafId = null;
        return;
      }
      const dt = lastTime ? Math.min(3, (now - lastTime) / 16.67) : 1;
      lastTime = now;
      t = now;
      drawFrame(dt, false);
      rafId = requestAnimationFrame(loop);
    }

    function syncRunning() {
      if (manualPaused || offscreenSkipped || document.hidden || reducedMotion.matches) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null) {
        lastTime = 0;
        rafId = requestAnimationFrame(loop);
      }
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    if ('contentVisibility' in document.documentElement.style) {
      canvas.addEventListener('contentvisibilityautostatechange', (e) => {
        offscreenSkipped = e.skipped;
        syncRunning();
      });
    } else if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        offscreenSkipped = !entries[0].isIntersecting;
        syncRunning();
      });
      io.observe(canvas);
    }

    document.addEventListener('visibilitychange', syncRunning);
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) drawFrame(0, true);
      syncRunning();
    });

    syncRunning();

    return {
      setPaused(paused) {
        manualPaused = paused;
        syncRunning();
      }
    };
  }

  /**
   * 2.5D Pointer Parallax & Tilt on Stage Cards (PC hover feel; dampened while reading info face)
   */
  function attachCard25D(cardEl) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const glare = cardEl.querySelector('.card-art-glare');

    function handleMove(e) {
      if (
        reducedMotion.matches ||
        document.documentElement.classList.contains('fx-paused') ||
        cardEl.classList.contains('is-info-open')
      ) {
        return;
      }
      const rect = cardEl.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;

      cardEl.style.setProperty('--rx', `${(-ny * 4.2).toFixed(2)}deg`);
      cardEl.style.setProperty('--ry', `${(nx * 5.2).toFixed(2)}deg`);
      cardEl.style.setProperty('--px', `${(nx * 8.5).toFixed(2)}px`);
      cardEl.style.setProperty('--py', `${(ny * 6.0).toFixed(2)}px`);
      cardEl.style.setProperty('--glare-x', `${((nx * 0.5 + 0.5) * 100).toFixed(1)}%`);
      cardEl.style.setProperty('--glare-y', `${((ny * 0.5 + 0.5) * 100).toFixed(1)}%`);
      if (glare) glare.style.opacity = '1';
    }

    function handleLeave() {
      cardEl.style.setProperty('--rx', '0deg');
      cardEl.style.setProperty('--ry', '0deg');
      cardEl.style.setProperty('--px', '0px');
      cardEl.style.setProperty('--py', '0px');
      if (glare) glare.style.opacity = '0';
    }

    cardEl.addEventListener('pointermove', handleMove);
    cardEl.addEventListener('pointerleave', handleLeave);
  }

  /**
   * Production Stage Progression Lock Controller
   * Stage 1 is unlocked from the start; clearing Stage N unlocks Stage N+1.
   * Stage 5 remains hidden & locked until Stage 4 is cleared.
   */
  function initStageProgression(options) {
    const { onChange, onStage5VisibilityChange } = options || {};
    let maxUnlockedStage = loadMaxUnlockedStage();
    let stage5Ready = isStage5Unlocked();

    function computeLockedStates() {
      return STAGES.map((stage) => {
        if (stage.id === STAGES.length) return !(stage5Ready && maxUnlockedStage >= STAGES.length);
        return stage.id > maxUnlockedStage;
      });
    }

    let lockedStates = computeLockedStates();

    function flushUnlockedCardLayers(cardsToFlush, { keepFlag = false } = {}) {
      const targets = cardsToFlush && cardsToFlush.length
        ? cardsToFlush
        : Array.from(document.querySelectorAll('.stage-card:not(.is-locked)'));
      if (!targets.length) return;
      // Force WebKit / iOS Safari to commit a fresh GPU layer without stale locked filter texture
      targets.forEach((card) => {
        const img = card.querySelector('.card-art-cards');
        const spot = card.querySelector('.card-art-spotlight');
        if (img) img.style.filter = 'none';
        if (spot) spot.style.opacity = '1';
      });
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          targets.forEach((card) => {
            if (card.classList.contains('is-locked')) return;
            const img = card.querySelector('.card-art-cards');
            const spot = card.querySelector('.card-art-spotlight');
            if (img) img.style.filter = '';
            if (spot) spot.style.opacity = '';
            if (!keepFlag) delete card.dataset.needsArtFlush;
          });
        });
      });
    }

    function applyLockDOM() {
      lockedStates = computeLockedStates();
      const newlyUnlocked = [];
      document.querySelectorAll('.stage-card[data-stage-index]').forEach((card) => {
        const idx = Number(card.getAttribute('data-stage-index'));
        const isLocked = lockedStates[idx];
        const wasLocked = card.classList.contains('is-locked');
        card.classList.toggle('is-locked', isLocked);
        const overlay = card.querySelector('.lock-overlay');
        if (overlay) {
          overlay.hidden = !isLocked;
          overlay.setAttribute('aria-hidden', String(!isLocked));
        }
        const unlockPill = card.querySelector('.info-unlock-pill');
        if (unlockPill) unlockPill.setAttribute('aria-hidden', String(!isLocked));
        const st = STAGES[idx];
        if (st) {
          card.setAttribute('aria-label', `${st.badge} ${st.title}${isLocked ? '（未解放）' : ''}`);
        }
        card.querySelectorAll('.btn-play').forEach((playBtn) => {
          playBtn.disabled = isLocked;
          playBtn.setAttribute('aria-disabled', String(isLocked));
          playBtn.tabIndex = isLocked ? -1 : 0;
        });
        if (wasLocked && !isLocked) {
          card.dataset.needsArtFlush = '1';
          newlyUnlocked.push(card);
        }
      });
      if (newlyUnlocked.length > 0) {
        flushUnlockedCardLayers(newlyUnlocked, { keepFlag: true });
      }
      if (onChange) onChange(lockedStates);
    }

    applyLockDOM();
    syncStageCardHearts();

    // Keep Stage explanation card hearts synced live when One-Life mode is toggled or synced
    window.addEventListener('scp-home-settings-updated', (e) => {
      const detail = e && e.detail;
      syncStageCardHearts(detail && typeof detail.hardcore === 'boolean' ? detail.hardcore : undefined);
    });
    window.addEventListener('storage', (e) => {
      if (!e || !e.key || e.key === SETTINGS_STORAGE_KEY) {
        syncStageCardHearts();
      }
      if (!e || !e.key || e.key === PROGRESS_STORAGE_KEY || e.key === STAGE5_UNLOCK_KEY) {
        syncFromStorage();
      }
    });

    // Wire unlocked PLAY buttons to launch the corresponding stage
    document.addEventListener('click', (e) => {
      const playBtn = e.target.closest('.btn-play');
      if (!playBtn || playBtn.disabled) return;
      const card = playBtn.closest('.stage-card[data-stage-id]');
      if (!card || card.classList.contains('is-locked')) return;
      e.preventDefault();
      e.stopPropagation();
      const stageId = Number(card.getAttribute('data-stage-id')) || 1;
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'scp-play-stage', stageId }, MSG_ORIGIN);
      }
    });

    function syncFromStorage(nextMax, nextS5) {
      if (typeof nextMax === 'number') {
        maxUnlockedStage = saveMaxUnlockedStage(nextMax);
      } else {
        maxUnlockedStage = loadMaxUnlockedStage();
      }
      if (typeof nextS5 === 'boolean') {
        stage5Ready = nextS5;
        setStage5Unlocked(stage5Ready);
      } else {
        stage5Ready = isStage5Unlocked();
      }
      if (stage5Ready && maxUnlockedStage < STAGES.length) {
        maxUnlockedStage = saveMaxUnlockedStage(STAGES.length);
      }
      applyLockDOM();
      syncStageCardHearts();
      if (typeof onStage5VisibilityChange === 'function') {
        onStage5VisibilityChange(stage5Ready);
      }
    }

    window.addEventListener('message', (e) => {
      if (!isTrustedMessageOrigin(e.origin)) return;
      if (e.source !== window.parent && e.source !== window) return;
      if (!e.data) return;
      if (e.data.type === 'scp-sync-progress') {
        syncFromStorage(e.data.maxUnlockedStage, e.data.stage5Unlocked);
      } else if (e.data.type === 'scp-home-visible' || e.data.type === 'scp-show-home') {
        syncFromStorage();
        requestAnimationFrame(() => {
          flushUnlockedCardLayers();
        });
      } else if (e.data.type === 'scp-sync-settings' && e.data.settings) {
        syncStageCardHearts(Boolean(e.data.settings.hardcore));
      }
    });

    return {
      getLockedStates: () => lockedStates,
      getMaxUnlockedStage: () => maxUnlockedStage,
      unlockStage: (stageId) => {
        const next = Math.max(maxUnlockedStage, Math.min(STAGES.length, Number(stageId) || 1));
        syncFromStorage(next, stageId >= STAGES.length ? true : stage5Ready);
      },
      refresh: () => syncFromStorage(),
    };
  }

  /**
   * Wire the bottom-right Tutorial button, bottom-left HOME button, and postMessage bridge
   * so the Tutorial can drive the live Home / Menu / Lounge screens.
   */
  function initTutorialBridge({ mode, viewportId, menuApi, loungeApi, focusStage } = {}) {
    // Enable bottom-left HOME tab (closes open stage info & returns carousel to Stage 1)
    document.querySelectorAll('[data-home-tab]').forEach((btn) => {
      btn.disabled = false;
      btn.removeAttribute('aria-disabled');
      btn.removeAttribute('tabindex');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        closeAllCardInfos();
        if (typeof focusStage === 'function') focusStage(1, false);
      });
    });

    // Enable all bottom-right Tutorial navigation buttons
    document.querySelectorAll('[data-tutorial-open]').forEach((btn) => {
      btn.disabled = false;
      btn.removeAttribute('aria-disabled');
      btn.removeAttribute('tabindex');
      btn.dataset.tutorialReady = '1';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'scp-start-tutorial' }, MSG_ORIGIN);
        }
      });
    });

    function measureSelectors(selectors) {
      const list = Array.isArray(selectors) ? selectors : (selectors ? [selectors] : []);
      let minL = Infinity;
      let minT = Infinity;
      let maxR = -Infinity;
      let maxB = -Infinity;
      for (const sel of list) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        if (r.left < minL) minL = r.left;
        if (r.top < minT) minT = r.top;
        if (r.right > maxR) maxR = r.right;
        if (r.bottom > maxB) maxB = r.bottom;
      }
      if (!Number.isFinite(minL) || maxR <= minL || maxB <= minT) return null;
      return { left: minL, top: minT, width: maxR - minL, height: maxB - minT };
    }

    function setCardInfo(stageId, open) {
      const card = document.querySelector(`.stage-card[data-stage-id="${stageId}"]`);
      if (!card) return;
      const isOpen = card.classList.contains('is-info-open');
      if (open && !isOpen) {
        const openBtn = card.querySelector('[data-info-open]');
        if (openBtn) openBtn.click();
      } else if (!open && isOpen) {
        const closeBtn = card.querySelector('[data-info-close]');
        if (closeBtn) closeBtn.click();
      }
    }

    function closeAllCardInfos() {
      document.querySelectorAll('.stage-card.is-info-open [data-info-close]').forEach((b) => b.click());
    }

    function setLoungeDemoSelection(diffId, countVal) {
      const loungeEl = document.getElementById('lounge-screen');
      if (!loungeEl) return;
      if (diffId) {
        const radio = loungeEl.querySelector(`input[name^="lounge-difficulty-"][value="${diffId}"]`);
        if (radio) {
          radio.checked = true;
          radio.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else {
        loungeEl.querySelectorAll('input[name^="lounge-difficulty-"]').forEach((r) => {
          r.checked = false;
        });
        loungeEl.querySelectorAll('.lounge-card').forEach((c) => c.classList.remove('is-selected'));
        const playBtn = loungeEl.querySelector('.lounge-play-btn');
        if (playBtn) {
          playBtn.disabled = true;
          playBtn.classList.remove('is-ready');
        }
      }
      if (countVal) {
        const chipRadio = loungeEl.querySelector(`input[name^="lounge-count-"][value="${countVal}"]`);
        if (chipRadio) {
          chipRadio.checked = true;
          chipRadio.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    }

    window.addEventListener('message', (e) => {
      if (!isTrustedMessageOrigin(e.origin) || e.source !== window.parent) return;
      if (!e.data || e.data.type !== 'scp-tutorial-cmd') return;
      const { reqId, action, stageId, tabKey, diffId, countVal, selectors, instant } = e.data;

      if (action === 'reset') {
        closeAllCardInfos();
        if (menuApi && typeof menuApi.close === 'function') menuApi.close();
        if (loungeApi && typeof loungeApi.setOpenImmediate === 'function') {
          loungeApi.setOpenImmediate(false);
        } else if (loungeApi && typeof loungeApi.closeLounge === 'function') {
          loungeApi.closeLounge();
        }
        setLoungeDemoSelection(null, 10);
        if (typeof focusStage === 'function') focusStage(1, true);
      } else if (action === 'focusStage') {
        if (typeof focusStage === 'function') focusStage(stageId || 1, Boolean(instant));
      } else if (action === 'openInfo') {
        closeAllCardInfos();
        setCardInfo(stageId || 1, true);
      } else if (action === 'closeInfo') {
        closeAllCardInfos();
      } else if (action === 'openMenu') {
        closeAllCardInfos();
        if (menuApi && typeof menuApi.open === 'function') menuApi.open();
        if (tabKey) {
          const tab = document.querySelector(`[role="tab"][data-tab="${tabKey}"]`);
          if (tab) tab.click();
        }
      } else if (action === 'selectMenuTab') {
        const tab = document.querySelector(`[role="tab"][data-tab="${tabKey || 'stats'}"]`);
        if (tab) tab.click();
      } else if (action === 'closeMenu') {
        if (menuApi && typeof menuApi.close === 'function') menuApi.close();
      } else if (action === 'openLounge') {
        closeAllCardInfos();
        if (menuApi && typeof menuApi.close === 'function') menuApi.close();
        if (loungeApi && typeof loungeApi.setOpenImmediate === 'function') {
          loungeApi.setOpenImmediate(true);
        } else if (loungeApi && typeof loungeApi.openLounge === 'function') {
          loungeApi.openLounge();
        }
        setLoungeDemoSelection(diffId || null, countVal || 10);
      } else if (action === 'openLoungeFade') {
        closeAllCardInfos();
        if (menuApi && typeof menuApi.close === 'function') menuApi.close();
        if (loungeApi && typeof loungeApi.openLounge === 'function') {
          loungeApi.openLounge();
        }
      } else if (action === 'loungeSelect') {
        setLoungeDemoSelection(diffId || 'normal', countVal || 10);
      } else if (action === 'closeLounge') {
        setLoungeDemoSelection(null, 10);
        if (loungeApi && typeof loungeApi.setOpenImmediate === 'function') {
          loungeApi.setOpenImmediate(false);
        } else if (loungeApi && typeof loungeApi.closeLounge === 'function') {
          loungeApi.closeLounge();
        }
      }

      if (reqId) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const rect = selectors ? measureSelectors(selectors) : null;
            if (window.parent && window.parent !== window) {
              window.parent.postMessage({ type: 'scp-tutorial-reply', reqId, rect }, MSG_ORIGIN);
            }
          });
        });
      }
    });
  }

  global.SCPHome = {
    STAGES,
    STAGE5_UNLOCK_KEY,
    PROGRESS_STORAGE_KEY,
    isStage5Unlocked,
    setStage5Unlocked,
    loadMaxUnlockedStage,
    saveMaxUnlockedStage,
    createStageCardHTML,
    bindCardInfoToggles,
    renderIndicators,
    initCasinoCanvas,
    attachCard25D,
    initStageProgression,
    syncStageCardHearts,
    initTutorialBridge
  };
})(window);
