/* ==========================================================================
   SCP QUIZ ROYALE — LOUNGE Screen Builder & Fade-Out / Fade-In Transition
   - Default: All 4 difficulty playing cards start face-down (dark navy/gold).
     Clicking a card flips it to ivory-white to show active selection.
   - 4 Casino Chips (5, 10 crimson red; 15, 20 navy & gold) with golden halo.
   - Smooth fade-out -> fade-in transition between Home and Lounge screens
     with accessible focus routing (Modern Web Guidance).
   ========================================================================== */
(function (global) {
  'use strict';

  const MSG_ORIGIN = (window.location.origin && window.location.origin !== 'null')
    ? window.location.origin
    : '*';

  function isTrustedMessage(e) {
    if (window.location.origin && window.location.origin !== 'null') {
      if (e.origin !== window.location.origin) return false;
    } else if (e.origin !== 'null') {
      return false;
    }
    return e.source === window.parent || e.source === window;
  }

  const DIFFICULTIES = [
    {
      id: 'easy',
      rank: 'A',
      suitChar: '♠',
      suitColor: 'dark',
      label: 'EASY',
      aria: '難易度 EASY（エース・スペード）',
      suitPath: 'M50 10C50 10 16 44 16 62C16 74 26 81 36 81C42 81 46 78 48 75C47 83 43 88 36 91H64C57 88 53 83 52 75C54 78 58 81 64 81C74 81 84 74 84 62C84 44 50 10 50 10Z'
    },
    {
      id: 'normal',
      rank: 'J',
      suitChar: '♦',
      suitColor: 'red',
      label: 'NORMAL',
      aria: '難易度 NORMAL（ジャック・ダイヤ）',
      suitPath: 'M50 8L84 50L50 92L16 50Z'
    },
    {
      id: 'hard',
      rank: 'Q',
      suitChar: '♥',
      suitColor: 'red',
      label: 'HARD',
      aria: '難易度 HARD（クイーン・ハート）',
      suitPath: 'M50 88C43 81 14 59 14 36C14 21 25 12 37 12C43.5 12 47.8 15.6 50 20.5C52.2 15.6 56.5 12 63 12C75 12 86 21 86 36C86 59 57 81 50 88Z'
    },
    {
      id: 'all',
      rank: 'K',
      suitChar: '♣',
      suitColor: 'dark',
      label: 'ALL',
      aria: '難易度 ALL（キング・クラブ）',
      suitPath: 'M50 14C39.5 14 31 22.5 31 33C31 38.4 33.3 43.2 37 46.7C35.2 46 33.2 45.6 31 45.6C21.6 45.6 14 53.2 14 62.6C14 72 21.6 79.6 31 79.6C38.2 79.6 44.3 75.1 46.8 68.8C46.2 78.6 42.5 85.4 35.5 89.5H64.5C57.5 85.4 53.8 78.6 53.2 68.8C55.7 75.1 61.8 79.6 69 79.6C78.4 79.6 86 72 86 62.6C86 53.2 78.4 45.6 69 45.6C66.8 45.6 64.8 46 63 46.7C66.7 43.2 69 38.4 69 33C69 22.5 60.5 14 50 14Z'
    }
  ];

  const QUESTION_CHIPS = [
    { count: 5,  theme: 'red'  },
    { count: 10, theme: 'red'  },
    { count: 15, theme: 'navy' },
    { count: 20, theme: 'navy' }
  ];

  function createOrnamentHTML(titleText) {
    return `
      <h2 class="lounge-section-title">
        <span class="lounge-ornament lounge-ornament--left" aria-hidden="true">
          <span class="lounge-ornament-line"></span>
          <svg viewBox="0 0 26 14"><polygon points="6,7 11,3 16,7 11,11"/><polygon points="15,7 20,2 25,7 20,12"/></svg>
        </span>
        <span>${titleText}</span>
        <span class="lounge-ornament lounge-ornament--right" aria-hidden="true">
          <svg viewBox="0 0 26 14"><polygon points="1,7 6,2 11,7 6,12"/><polygon points="10,7 15,3 20,7 15,11"/></svg>
          <span class="lounge-ornament-line"></span>
        </span>
      </h2>
    `;
  }

  function createChipSVG(count, theme) {
    const isRed = theme === 'red';
    const outerFill = isRed ? '#c62839' : '#172944';
    const innerFill = isRed ? '#d43142' : '#1b304f';
    const stripeFill = isRed ? '#f0ece2' : '#e1c172';
    const dashStroke = isRed ? 'rgba(248, 244, 234, 0.85)' : 'rgba(229, 198, 120, 0.86)';
    const textFill = isRed ? '#ffffff' : '#e8cb80';

    // 6 casino chip edge stripes rotated every 60 degrees
    const stripes = [0, 60, 120, 180, 240, 300]
      .map((deg) => `<rect x="43" y="2" width="14" height="15" rx="2" fill="${stripeFill}" transform="rotate(${deg} 50 50)"/>`)
      .join('');

    return `
      <svg class="lounge-chip-svg" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <clipPath id="chip-clip-${count}">
            <circle cx="50" cy="50" r="47"/>
          </clipPath>
        </defs>
        <g clip-path="url(#chip-clip-${count})">
          <circle cx="50" cy="50" r="47" fill="${outerFill}"/>
          ${stripes}
          <circle cx="50" cy="50" r="35" fill="${innerFill}" stroke="${outerFill}" stroke-width="2.5"/>
          <circle cx="50" cy="50" r="31.5" fill="none" stroke="${dashStroke}" stroke-width="2.4" stroke-dasharray="10 6"/>
        </g>
        <circle cx="50" cy="50" r="46.5" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
        <text x="50" y="59" text-anchor="middle" font-family="Inter, sans-serif" font-size="28" font-weight="800" fill="${textFill}">${count}</text>
      </svg>
    `;
  }

  function createInlaySVG(mode) {
    if (mode === 'sp') {
      return `
        <svg class="lounge-inlay-svg" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="loungeInlaySp" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#c3a458" stop-opacity="0.52"/>
              <stop offset="50%" stop-color="#ebd087" stop-opacity="0.74"/>
              <stop offset="100%" stop-color="#9e803b" stop-opacity="0.48"/>
            </linearGradient>
          </defs>
          <g fill="none" stroke="url(#loungeInlaySp)" stroke-width="3">
            <circle cx="450" cy="790" r="615"/>
            <circle cx="450" cy="790" r="375" stroke-opacity="0.72"/>
            <line x1="450" y1="0" x2="450" y2="245"/>
            <line x1="450" y1="1390" x2="450" y2="1468"/>
            <line x1="0" y1="800" x2="900" y2="800" stroke-opacity="0.65"/>
          </g>
        </svg>
      `;
    }
    return `
      <svg class="lounge-inlay-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="loungeInlayPc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#c3a458" stop-opacity="0.52"/>
            <stop offset="50%" stop-color="#ebd087" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#9e803b" stop-opacity="0.48"/>
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#loungeInlayPc)" stroke-width="2.2">
          <circle cx="800" cy="445" r="652"/>
          <circle cx="800" cy="445" r="560" stroke-opacity="0.62"/>
          <circle cx="800" cy="445" r="325" stroke-opacity="0.72"/>
          <line x1="330" y1="0" x2="1270" y2="900"/>
          <line x1="1270" y1="0" x2="330" y2="900"/>
          <line x1="0" y1="450" x2="1600" y2="450"/>
        </g>
      </svg>
    `;
  }

  function buildLoungeHTML(mode) {
    const cardsHTML = DIFFICULTIES.map((d) => `
      <label class="lounge-card" data-diff="${d.id}" data-suit-color="${d.suitColor}">
        <input type="radio" name="lounge-difficulty-${mode}" value="${d.id}" aria-label="${d.aria}" />
        <div class="lounge-card-face">
          <svg class="lounge-card-frame" viewBox="0 0 180 260" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 22 10 H 158 A 12 12 0 0 0 170 22 V 238 A 12 12 0 0 0 158 250 H 22 A 12 12 0 0 0 10 238 V 22 A 12 12 0 0 0 22 10 Z"
                  fill="none" stroke="currentColor" stroke-width="1.35"/>
          </svg>
          <span class="lcard-corner lcard-corner--tl" aria-hidden="true">
            <span class="lcard-rank">${d.rank}</span>
            <span class="lcard-mini-suit">${d.suitChar}</span>
          </span>
          <svg class="lcard-suit-center" viewBox="0 0 100 100" aria-hidden="true">
            <path d="${d.suitPath}"/>
          </svg>
          <span class="lcard-label">${d.label}</span>
          <span class="lcard-corner lcard-corner--br" aria-hidden="true">
            <span class="lcard-rank">${d.rank}</span>
            <span class="lcard-mini-suit">${d.suitChar}</span>
          </span>
        </div>
      </label>
    `).join('');

    const chipsHTML = QUESTION_CHIPS.map((c) => {
      const isDefault = c.count === 10;
      return `
        <label class="lounge-chip${isDefault ? ' is-selected' : ''}" data-chip="${c.count}">
          <input type="radio" name="lounge-count-${mode}" value="${c.count}" ${isDefault ? 'checked' : ''} aria-label="問題数 ${c.count}問" />
          ${createChipSVG(c.count, c.theme)}
        </label>
      `;
    }).join('');

    return `
      <div class="lounge-felt" aria-hidden="true"></div>
      ${createInlaySVG(mode)}

      <header class="lounge-header">
        <button type="button" class="lounge-back-btn" data-lounge-back aria-label="ホーム画面へ戻る">
          <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 5 8 12 15 19"/></svg>
        </button>
        <h1 class="lounge-heading" id="lounge-title" tabindex="-1">
          <svg viewBox="0 0 32 24" aria-hidden="true"><use href="#icon-sofa"></use></svg>
          <span>LOUNGE</span>
        </h1>
        <span aria-hidden="true"></span>
      </header>

      <div class="lounge-body">
        ${createOrnamentHTML('難易度')}

        <fieldset class="lounge-diff-group" aria-label="難易度を選択">
          ${cardsHTML}
        </fieldset>

        ${createOrnamentHTML('問題数')}

        <fieldset class="lounge-chip-group" aria-label="問題数を選択">
          ${chipsHTML}
        </fieldset>

        <div class="lounge-rules" aria-label="ラウンジルール">
          <span class="lounge-rule-item">
            <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
              <path d="M11 3.5H17"/>
              <path d="M14 3.5V6.5"/>
              <circle cx="14" cy="15.5" r="8.5"/>
              <path d="M14 15.5V11"/>
              <line x1="5" y1="6" x2="23" y2="24" stroke-width="2.1"/>
            </svg>
            <span>時間制限なし</span>
          </span>
          <span class="lounge-rule-sep" aria-hidden="true">/</span>
          <span class="lounge-rule-item">
            <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M14 23.2C11.5 21.1 4.5 15.7 4.5 10.6C4.5 7.4 7 5.2 9.8 5.2C11.6 5.2 13.1 6.2 14 7.7C14.9 6.2 16.4 5.2 18.2 5.2C21 5.2 23.5 7.4 23.5 10.6C23.5 15.7 16.5 21.1 14 23.2Z"/>
              <line x1="5" y1="6" x2="23" y2="24" stroke-width="2.1"/>
            </svg>
            <span>ライフ制限なし</span>
          </span>
        </div>

        <button type="button" class="lounge-play-btn" disabled aria-disabled="true" tabindex="-1">PLAY</button>
      </div>

      <nav class="bottom-wood-nav" aria-label="ラウンジナビゲーション">
        <button type="button" class="nav-tab is-active" data-lounge-home aria-label="ホーム画面へ戻る">
          <svg viewBox="0 0 28 28" aria-hidden="true"><use href="#icon-home"></use></svg>
          <span class="nav-tab-label">HOME</span>
        </button>
        <button type="button" class="nav-tab" data-tutorial-open aria-label="チュートリアルを開く">
          <svg viewBox="0 0 28 28" aria-hidden="true"><use href="#icon-tutorial"></use></svg>
          <span class="nav-tab-label">チュートリアル</span>
        </button>
      </nav>
    `;
  }

  function initLoungeScreen(options) {
    const { mode, viewportId } = options;
    const viewport = document.getElementById(viewportId);
    const homeLoungeBtn = viewport && viewport.querySelector('.lounge-btn');
    if (!viewport || !homeLoungeBtn) return;

    // Enable the Home screen's LOUNGE button
    homeLoungeBtn.disabled = false;
    homeLoungeBtn.removeAttribute('aria-disabled');
    homeLoungeBtn.removeAttribute('tabindex');

    // Create fade-out / fade-in veil inside the game viewport
    const fadeVeil = document.createElement('div');
    fadeVeil.className = 'scene-fade-veil';
    fadeVeil.setAttribute('aria-hidden', 'true');
    viewport.appendChild(fadeVeil);

    // Create Lounge screen container inside the game viewport
    const loungeEl = document.createElement('section');
    loungeEl.className = 'lounge-screen';
    loungeEl.id = 'lounge-screen';
    loungeEl.setAttribute('aria-labelledby', 'lounge-title');
    loungeEl.hidden = true;
    loungeEl.setAttribute('inert', '');
    loungeEl.innerHTML = buildLoungeHTML(mode);
    viewport.appendChild(loungeEl);

    const homeRegions = [
      viewport.querySelector('.hud-top'),
      viewport.querySelector('.home-main'),
      viewport.querySelector(':scope > .bottom-wood-nav')
    ].filter(Boolean);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let isLoungeOpen = false;
    let isTransitioning = false;

    function applyScreenState(showLounge, routeFocus, syncBgm = false) {
      isLoungeOpen = showLounge;
      if (showLounge) {
        homeRegions.forEach((el) => {
          el.setAttribute('inert', '');
          el.setAttribute('aria-hidden', 'true');
        });
        loungeEl.hidden = false;
        loungeEl.removeAttribute('inert');
        if (routeFocus) {
          const title = loungeEl.querySelector('#lounge-title');
          if (title) title.focus({ preventScroll: true });
        }
      } else {
        loungeEl.hidden = true;
        loungeEl.setAttribute('inert', '');
        homeRegions.forEach((el) => {
          el.removeAttribute('inert');
          el.removeAttribute('aria-hidden');
        });
        if (routeFocus) {
          homeLoungeBtn.focus({ preventScroll: true });
        }
      }
      if (syncBgm && window.SCPBgm && typeof window.SCPBgm.play === 'function') {
        window.SCPBgm.play(showLounge ? 'lounge' : 'home', { fadeMs: 480 });
      }
    }

    function transitionTo(showLounge) {
      if (isTransitioning || isLoungeOpen === showLounge) return;
      if (reducedMotion.matches) {
        applyScreenState(showLounge, true, true);
        return;
      }
      isTransitioning = true;
      // Step 1: Fade out current screen to deep emerald-black
      fadeVeil.classList.add('is-fading-out');
      setTimeout(() => {
        // Step 2: Swap screen cleanly while obscured & crossfade BGM (home <-> lounge)
        applyScreenState(showLounge, true, true);
        // Step 3: Fade in destination screen
        requestAnimationFrame(() => {
          fadeVeil.classList.remove('is-fading-out');
          setTimeout(() => {
            isTransitioning = false;
          }, 210);
        });
      }, 200);
    }

    const loungePlayBtn = loungeEl.querySelector('.lounge-play-btn');

    // Wire Home 'LOUNGE ラウンジ >' button:
    // Notify parent so first-time Lounge tutorial prompt can run first.
    homeLoungeBtn.addEventListener('click', () => {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'scp-lounge-clicked' }, MSG_ORIGIN);
      } else {
        transitionTo(true);
      }
    });

    // Wire Lounge '<' back button & bottom HOME tab -> Fade-Out / Fade-In back to Home
    loungeEl.querySelector('[data-lounge-back]').addEventListener('click', () => transitionTo(false));
    loungeEl.querySelector('[data-lounge-home]').addEventListener('click', () => transitionTo(false));

    function getSelectedDifficulty() {
      const checked = loungeEl.querySelector('input[name^="lounge-difficulty-"]:checked');
      if (!checked) return null;
      return DIFFICULTIES.find((d) => d.id === checked.value) || null;
    }

    function getSelectedQuestionCount() {
      const checked = loungeEl.querySelector('input[name^="lounge-count-"]:checked');
      return checked ? Number(checked.value) || 10 : 10;
    }

    function syncLoungePlayButton() {
      if (!loungePlayBtn) return;
      const diff = getSelectedDifficulty();
      const ready = Boolean(diff);
      loungePlayBtn.disabled = !ready;
      loungePlayBtn.setAttribute('aria-disabled', String(!ready));
      loungePlayBtn.tabIndex = ready ? 0 : -1;
      loungePlayBtn.classList.toggle('is-ready', ready);
    }

    const diffLabels = Array.from(loungeEl.querySelectorAll('.lounge-card'));
    diffLabels.forEach((label) => {
      const radio = label.querySelector('input[type="radio"]');
      radio.addEventListener('change', () => {
        diffLabels.forEach((item) => {
          const r = item.querySelector('input[type="radio"]');
          item.classList.toggle('is-selected', Boolean(r && r.checked));
        });
        syncLoungePlayButton();
      });
    });

    // Wire Question Count Casino Chips (5, 10, 15, 20)
    const chipLabels = Array.from(loungeEl.querySelectorAll('.lounge-chip'));
    chipLabels.forEach((label) => {
      const radio = label.querySelector('input[type="radio"]');
      radio.addEventListener('change', () => {
        chipLabels.forEach((item) => {
          const r = item.querySelector('input[type="radio"]');
          item.classList.toggle('is-selected', Boolean(r && r.checked));
        });
      });
    });

    if (loungePlayBtn) {
      syncLoungePlayButton();
      loungePlayBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const diff = getSelectedDifficulty();
        if (!diff) return;
        const questionCount = getSelectedQuestionCount();
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({
            type: 'scp-play-lounge',
            difficulty: diff.id,
            difficultyLabel: diff.label,
            questionCount
          }, MSG_ORIGIN);
        }
      });
    }

    // Allow parent shell to return cleanly to Home (closing Lounge overlay instantaneously while obscured)
    window.addEventListener('message', (e) => {
      if (!isTrustedMessage(e) || !e.data) return;
      if (e.data.type === 'scp-show-home') {
        applyScreenState(false, false, false);
      } else if (e.data.type === 'scp-show-lounge') {
        applyScreenState(true, false, true);
      }
    });

    return {
      openLounge: () => transitionTo(true),
      closeLounge: () => transitionTo(false),
      setOpenImmediate: (open, syncBgm = false) => applyScreenState(Boolean(open), false, Boolean(syncBgm))
    };
  }

  global.SCPLounge = {
    initLoungeScreen
  };
})(window);
