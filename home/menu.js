/* ==========================================================================
   SCP QUIZ ROYALE — Hamburger Menu Controller
   - PC: Right-side Sliding Sidebar Drawer
   - Mobile: Full-Screen Menu
   Implements Modern Web Guidance patterns:
   - Native <dialog> modal with light-dismiss & Esc animated close
   - Top-layer exit animation fallback (canTransitionDisplay + data-closing)
   - Accessible tabs (focusgroup + roving ArrowLeft/ArrowRight + beforematch)
   - 30-item detailed quiz history with dedicated list-only scroll container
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

  const STATS_META = [
    {
      key: 'maxStreak',
      label: 'MAX連勝',
      icon: './home/assets/stats/svg/icon_max_streak.svg',
      alt: 'MAX連勝アイコン'
    },
    {
      key: 'accuracy',
      label: '正解率',
      icon: './home/assets/stats/svg/icon_accuracy.svg',
      alt: '正解率アイコン'
    },
    {
      key: 'totalAnswers',
      label: '総回答数',
      icon: './home/assets/stats/svg/icon_total_answers.svg',
      alt: '総回答数アイコン'
    },
    {
      key: 'maxEndless',
      label: 'MAXエンドレス正解数',
      icon: './home/assets/stats/svg/icon_max_endless.svg',
      alt: 'MAXエンドレス正解数アイコン'
    }
  ];

  const HISTORY_PER_PAGE = 30;
  const SETTINGS_STORAGE_KEY = 'scp_quiz_settings_v1';
  const PROGRESS_STORAGE_KEY = 'scp_quiz_progress_v1';
  const STAGE5_UNLOCK_KEY = 'scp_quiz_stage5_unlocked_v1';
  const BEST_RECORDS_STORAGE_KEY = 'scp_quiz_best_records_v1';
  const STATS_STORAGE_KEY = 'scp_quiz_stats_v1';
  const HISTORY_STORAGE_KEY = 'scp_quiz_history_v1';
  const TUTORIAL_SEEN_STORAGE_KEY = 'scp_quiz_tutorial_state_v1';

  const DEFAULT_SETTINGS = {
    soundEnabled: true,
    calmPlayMusic: false,
    oneCharHint: false,
    hardcore: false
  };

  const DEFAULT_STATS = {
    maxStreak: 0,
    currentStreak: 0,
    totalAnswers: 0,
    totalCorrect: 0,
    maxEndless: 0
  };

  function safeReadJson(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed !== null && parsed !== undefined) return parsed;
      }
    } catch (_) {}
    return fallback;
  }

  function loadStats() {
    const raw = safeReadJson(STATS_STORAGE_KEY, null);
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_STATS };
    return {
      maxStreak: Math.max(0, Number(raw.maxStreak) || 0),
      currentStreak: Math.max(0, Number(raw.currentStreak) || 0),
      totalAnswers: Math.max(0, Number(raw.totalAnswers) || 0),
      totalCorrect: Math.max(0, Number(raw.totalCorrect) || 0),
      maxEndless: Math.max(0, Number(raw.maxEndless) || 0)
    };
  }

  function loadHistory() {
    const raw = safeReadJson(HISTORY_STORAGE_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((item) => item && typeof item === 'object' && typeof item.q === 'string');
  }

  function escapeHTML(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function loadSettings() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            soundEnabled: parsed.soundEnabled !== false,
            calmPlayMusic: Boolean(parsed.calmPlayMusic),
            oneCharHint: Boolean(parsed.oneCharHint),
            hardcore: Boolean(parsed.hardcore)
          };
        }
      }
    } catch (_) {
      // file:// or restricted storage fallback
    }
    return { ...DEFAULT_SETTINGS };
  }

  function saveSettings(settings) {
    const clean = {
      soundEnabled: settings.soundEnabled !== false,
      calmPlayMusic: Boolean(settings.calmPlayMusic),
      oneCharHint: Boolean(settings.oneCharHint),
      hardcore: Boolean(settings.hardcore)
    };
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    } catch (_) {
      // ignore storage errors on restricted origins
    }
    try {
      window.dispatchEvent(new CustomEvent('scp-home-settings-updated', { detail: { ...clean } }));
    } catch (_) {}
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage({ type: 'scp-settings-change', settings: clean }, MSG_ORIGIN);
      } catch (_) {}
    } else if (window.SCPBgm) {
      if (typeof window.SCPBgm.setEnabled === 'function') window.SCPBgm.setEnabled(clean.soundEnabled);
      if (typeof window.SCPBgm.setCalmPlayMusic === 'function') window.SCPBgm.setCalmPlayMusic(clean.calmPlayMusic);
    }
    return clean;
  }

  // Probe discrete display transition support (Modern Web Guidance animate-to-from-top-layer)
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS || !window.CSS.supports || !window.CSS.supports('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS && window.CSS.supports && window.CSS.supports('overlay', 'auto') && canTransitionDisplay());
  }

  async function closeTopLayer(dialog, instant) {
    if (!dialog.open) return;
    if (!instant && !supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '');
      const animations = dialog.getAnimations ? dialog.getAnimations({ subtree: true }) : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 420))
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
    }
    dialog.close();
  }

  function buildMenuMarkup(isDialog, mode) {
    const statsHTML = STATS_META.map((item) => `
      <div class="stat-card">
        <img class="stat-icon" src="${item.icon}" alt="${item.alt}" width="128" height="128" decoding="async" />
        <div class="stat-text">
          <span class="stat-label">${item.label}</span>
          <span class="stat-value" data-stat-value="${item.key}">0</span>
        </div>
      </div>
    `).join('');

    const closeAttrs = isDialog
      ? 'commandfor="menu-dialog" command="close" autofocus'
      : 'data-menu-close';

    return `
      <div class="menu-shell">
        <div class="menu-title-row">
          <h1 class="menu-brand-title" id="menu-dialog-title" tabindex="-1">MENU</h1>
          <button type="button" class="menu-close-btn" ${closeAttrs} aria-label="ホーム画面へ戻る">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="5" y1="5" x2="19" y2="19" />
              <line x1="19" y1="5" x2="5" y2="19" />
            </svg>
          </button>
        </div>

        <div class="menu-top-bar">
          <div class="menu-tablist" role="tablist" focusgroup="tablist nomemory" aria-label="メニューカテゴリ">
            <button type="button" class="menu-tab" role="tab" id="tab-stats" data-tab="stats" aria-selected="true" focusgroupstart tabindex="0">戦績</button>
            <button type="button" class="menu-tab" role="tab" id="tab-history" data-tab="history" aria-selected="false" tabindex="-1">履歴</button>
            <button type="button" class="menu-tab" role="tab" id="tab-save" data-tab="save" aria-selected="false" tabindex="-1">セーブ</button>
            <button type="button" class="menu-tab" role="tab" id="tab-settings" data-tab="settings" aria-selected="false" tabindex="-1">設定</button>
            <button type="button" class="menu-tab" role="tab" id="tab-license" data-tab="license" aria-selected="false" tabindex="-1">ライセンス</button>
          </div>
        </div>

        <div class="menu-panels">
          <!-- Tab 1: 戦績 -->
          <div class="menu-panel" role="tabpanel" id="panel-stats" aria-labelledby="tab-stats" tabindex="0">
            <div class="menu-panel-inner">
              <div class="stats-grid">
                ${statsHTML}
              </div>
              <div class="stats-footer-rule" aria-hidden="true"></div>
            </div>
          </div>

          <!-- Tab 2: 履歴 (30件表示・履歴一覧部分のみスクロール) -->
          <div class="menu-panel" role="tabpanel" id="panel-history" aria-labelledby="tab-history" hidden="until-found">
            <div class="menu-panel-inner">
              <div class="history-toolbar">
                <div class="history-filters" role="group" aria-label="回答結果フィルタ">
                  <button type="button" class="filter-pill" data-filter="all" aria-pressed="true">ALL</button>
                  <button type="button" class="filter-pill" data-filter="ok" aria-pressed="false" aria-label="正解のみ表示">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" /></svg>
                  </button>
                  <button type="button" class="filter-pill" data-filter="ng" aria-pressed="false" aria-label="不正解のみ表示">
                    <svg viewBox="0 0 20 20" aria-hidden="true"><line x1="5" y1="5" x2="15" y2="15" /><line x1="15" y1="5" x2="5" y2="15" /></svg>
                  </button>
                </div>
                <span class="history-count" id="history-count" aria-live="polite">30件</span>
              </div>

              <div class="history-scroll-area" id="history-scroll-area" tabindex="0" role="region" aria-label="回答履歴一覧">
                <ul class="history-list" id="menu-history-list"></ul>
              </div>

              <nav class="history-pager" id="history-pager" aria-label="履歴ページ送り" hidden>
                <button type="button" class="pager-btn" id="history-prev" aria-label="前のページ">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><polyline points="10.5 3.5 5.5 8 10.5 12.5" /></svg>
                </button>
                <span class="pager-info" id="history-page-info" aria-live="polite">1 / 1</span>
                <button type="button" class="pager-btn" id="history-next" aria-label="次のページ">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><polyline points="5.5 3.5 10.5 8 5.5 12.5" /></svg>
                </button>
              </nav>
            </div>
          </div>

          <!-- Tab 3: セーブ -->
          <div class="menu-panel" role="tabpanel" id="panel-save" aria-labelledby="tab-save" hidden="until-found">
            <div class="menu-panel-inner">
              <div class="save-actions">
                <button type="button" class="save-card-btn" data-save-action="export">
                  <svg viewBox="0 0 64 64" aria-hidden="true">
                    <path d="M32 42V14" />
                    <polyline points="20 25 32 13 44 25" />
                    <path d="M12 40V48C12 50.8 14.2 53 17 53H47C49.8 53 52 50.8 52 48V40" />
                  </svg>
                  <span class="save-card-label">セーブデータ出力</span>
                </button>

                <button type="button" class="save-card-btn" data-save-action="import">
                  <svg viewBox="0 0 64 64" aria-hidden="true">
                    <path d="M32 12V40" />
                    <polyline points="20 29 32 41 44 29" />
                    <path d="M12 40V48C12 50.8 14.2 53 17 53H47C49.8 53 52 50.8 52 48V40" />
                  </svg>
                  <span class="save-card-label">セーブデータ入力</span>
                </button>
              </div>

              <input id="save-import-file" type="file" accept=".json,application/json" hidden />
              <p class="save-feedback" id="save-feedback" role="status" aria-live="polite"></p>
              <p class="save-version-footer">DATA MANAGEMENT &nbsp;/&nbsp; v1.0.0</p>
            </div>
          </div>

          <!-- Tab 4: 設定 (Accessible native switch controls with styled fallback) -->
          <div class="menu-panel" role="tabpanel" id="panel-settings" aria-labelledby="tab-settings" hidden="until-found">
            <div class="menu-panel-inner">
              <div class="settings-list" role="group" aria-label="ゲーム設定">
                <label class="setting-row" for="setting-sound">
                  <span class="setting-text">
                    <span class="setting-title">音量</span>
                    <span class="setting-desc">効果音・サウンドのオン／オフ</span>
                  </span>
                  <input id="setting-sound" type="checkbox" switch class="setting-switch" data-setting="soundEnabled" checked />
                </label>

                <label class="setting-row setting-row--calm" for="setting-calm-music">
                  <span class="setting-text">
                    <span class="setting-title">穏やかな音楽でクイズをプレイ</span>
                    <span class="setting-desc">クイズ中のBGMを穏やかな楽曲に切り替える</span>
                  </span>
                  <input id="setting-calm-music" type="checkbox" switch class="setting-switch setting-switch--calm" data-setting="calmPlayMusic" />
                </label>

                <label class="setting-row" for="setting-hint">
                  <span class="setting-text">
                    <span class="setting-title">1文字ヒント表示</span>
                    <span class="setting-desc">文字数枠にランダムで答えの1文字を表示</span>
                  </span>
                  <input id="setting-hint" type="checkbox" switch class="setting-switch" data-setting="oneCharHint" />
                </label>

                <label class="setting-row setting-row--hardcore" for="setting-hardcore">
                  <span class="setting-text">
                    <span class="setting-title">ワンライフ</span>
                    <span class="setting-desc">ワンミスで即敗北となる（ライフ1）</span>
                  </span>
                  <input id="setting-hardcore" type="checkbox" switch class="setting-switch setting-switch--danger" data-setting="hardcore" />
                </label>
              </div>

              <p class="settings-feedback" id="settings-feedback" role="status" aria-live="polite"></p>
            </div>
          </div>

          <!-- Tab 5: ライセンス (固定クレジットセクション + 記事別ライセンス一覧) -->
          <div class="menu-panel" role="tabpanel" id="panel-license" aria-labelledby="tab-license" hidden="until-found">
            <div class="menu-panel-inner">
              <section class="license-fixed-credits" aria-label="SCP財団全般のクレジットと使用素材">
                <div class="license-credit-block">
                  <h2 class="license-credit-heading">■ SCP財団全般のクレジット</h2>
                  <dl class="license-credit-dl">
                    <div class="license-credit-line"><dt>タイトル:</dt><dd>SCP財団</dd></div>
                    <div class="license-credit-line"><dt>著者:</dt><dd>SCP財団</dd></div>
                    <div class="license-credit-line"><dt>ソース:</dt><dd><a class="history-license-link" href="https://scp-jp.wikidot.com/" target="_blank" rel="noopener noreferrer">https://scp-jp.wikidot.com/</a></dd></div>
                    <div class="license-credit-line"><dt>ライセンス:</dt><dd><a class="history-license-cc-link" href="https://creativecommons.org/licenses/by-sa/3.0/deed.ja" target="_blank" rel="noopener noreferrer">CC BY-SA 3.0</a></dd></div>
                  </dl>
                </div>
                <div class="license-credit-block license-credit-block--assets">
                  <h2 class="license-credit-heading">■ 使用素材</h2>
                  <p class="license-credit-text">効果音提供<br>オトロジック（<a class="history-license-link" href="https://otologic.jp/" target="_blank" rel="noopener noreferrer">https://otologic.jp/</a>）<br><a class="history-license-link" href="http://notanomori.net/" target="_blank" rel="noopener noreferrer">ノタの森</a></p>
                </div>
              </section>

              <div class="license-catalog-toolbar">
                <input type="search" id="license-search-input" class="license-search-input" placeholder="記事名・著者名で検索" aria-label="ライセンス一覧を検索" autocomplete="off" />
                <span class="history-count" id="license-count" aria-live="polite">0件</span>
              </div>

              <div class="history-scroll-area license-scroll-area" id="license-scroll-area" tabindex="0" role="region" aria-label="SCP記事ライセンス一覧">
                <ul class="license-catalog-list" id="menu-license-list"></ul>
              </div>

              <nav class="history-pager" id="license-pager" aria-label="ライセンス一覧ページ送り" hidden>
                <button type="button" class="pager-btn" id="license-prev" aria-label="前のページ">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><polyline points="10.5 3.5 5.5 8 10.5 12.5" /></svg>
                </button>
                <span class="pager-info" id="license-page-info" aria-live="polite">1 / 1</span>
                <button type="button" class="pager-btn" id="license-next" aria-label="次のページ">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><polyline points="5.5 3.5 10.5 8 5.5 12.5" /></svg>
                </button>
              </nav>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function initHamburgerMenu(options) {
    const { mode, viewportId, triggerSelector = '.menu-btn' } = options;
    const viewport = document.getElementById(viewportId);
    const trigger = document.querySelector(triggerSelector);
    if (!viewport || !trigger) return;

    // Enable hamburger trigger button
    trigger.disabled = false;
    trigger.removeAttribute('aria-disabled');
    trigger.removeAttribute('tabindex');
    trigger.setAttribute('aria-label', 'メニューを開く');
    trigger.setAttribute('aria-expanded', 'false');

    let rootEl;
    let api;

    if (mode === 'sp') {
      // ====================================================================
      // MOBILE: True Full-Screen View Transition inside .sp-viewport (No Popup/Dialog)
      // ====================================================================
      const screenEl = document.createElement('section');
      screenEl.id = 'menu-screen';
      screenEl.className = 'menu-screen';
      screenEl.setAttribute('aria-labelledby', 'menu-dialog-title');
      screenEl.hidden = true;
      screenEl.setAttribute('inert', '');
      screenEl.innerHTML = buildMenuMarkup(false, mode);
      viewport.appendChild(screenEl);
      rootEl = screenEl;

      trigger.setAttribute('aria-controls', 'menu-screen');

      const homeRegions = [
        viewport.querySelector('.hud-top'),
        viewport.querySelector('.home-main'),
        viewport.querySelector(':scope > .bottom-wood-nav')
      ].filter(Boolean);

      let isOpen = false;

      function openMenuScreen(routeFocus) {
        if (isOpen) return;
        isOpen = true;
        homeRegions.forEach((el) => {
          el.setAttribute('inert', '');
          el.setAttribute('aria-hidden', 'true');
        });
        screenEl.hidden = false;
        screenEl.removeAttribute('inert');
        trigger.setAttribute('aria-expanded', 'true');
        if (routeFocus) {
          const title = screenEl.querySelector('#menu-dialog-title');
          if (title) title.focus({ preventScroll: true });
        }
      }

      function closeMenuScreen(routeFocus) {
        if (!isOpen) return;
        isOpen = false;
        screenEl.hidden = true;
        screenEl.setAttribute('inert', '');
        homeRegions.forEach((el) => {
          el.removeAttribute('inert');
          el.removeAttribute('aria-hidden');
        });
        trigger.setAttribute('aria-expanded', 'false');
        if (routeFocus) {
          trigger.focus({ preventScroll: true });
        }
      }

      trigger.addEventListener('click', () => {
        if (typeof api.refreshRecords === 'function') api.refreshRecords();
        openMenuScreen(true);
      });
      screenEl.querySelector('[data-menu-close]').addEventListener('click', () => closeMenuScreen(true));
      document.addEventListener('keydown', (e) => {
        if (isOpen && e.key === 'Escape') {
          e.preventDefault();
          closeMenuScreen(true);
        }
      });

      api = {
        element: screenEl,
        open: () => {
          if (typeof api.refreshRecords === 'function') api.refreshRecords();
          openMenuScreen(true);
        },
        close: () => closeMenuScreen(true)
      };
    } else {
      // ====================================================================
      // PC: Right-Edge Sidebar <dialog> Drawer (Instant Open/Close)
      // ====================================================================
      trigger.setAttribute('aria-controls', 'menu-dialog');
      trigger.setAttribute('commandfor', 'menu-dialog');
      trigger.setAttribute('command', 'show-modal');

      const dialog = document.createElement('dialog');
      dialog.id = 'menu-dialog';
      dialog.className = 'menu-dialog menu-dialog--pc';
      dialog.setAttribute('closedby', 'any');
      dialog.setAttribute('aria-labelledby', 'menu-dialog-title');
      dialog.innerHTML = buildMenuMarkup(true, mode);
      document.body.appendChild(dialog);
      rootEl = dialog;

      const sheet = dialog.querySelector('.menu-shell');

      function syncDialogGeometry() {
        const rect = viewport.getBoundingClientRect();
        const br = getComputedStyle(viewport).borderRadius;
        dialog.style.setProperty('--dlg-x', `${Math.round(rect.left)}px`);
        dialog.style.setProperty('--dlg-y', `${Math.round(rect.top)}px`);
        dialog.style.setProperty('--dlg-w', `${Math.round(rect.width)}px`);
        dialog.style.setProperty('--dlg-h', `${Math.round(rect.height)}px`);
        dialog.style.setProperty('--dlg-r', br);
      }

      syncDialogGeometry();
      window.addEventListener('resize', () => {
        if (dialog.open) syncDialogGeometry();
      });

      const hasInvokerCommands = 'commandForElement' in HTMLButtonElement.prototype;

      trigger.addEventListener('click', () => {
        if (typeof api.refreshRecords === 'function') api.refreshRecords();
        syncDialogGeometry();
        if (!hasInvokerCommands && !dialog.open) {
          dialog.showModal();
        }
        trigger.setAttribute('aria-expanded', 'true');
      });

      dialog.addEventListener('command', (e) => {
        if (e.command === 'show-modal') {
          if (typeof api.refreshRecords === 'function') api.refreshRecords();
          syncDialogGeometry();
          trigger.setAttribute('aria-expanded', 'true');
        }
      });

      dialog.querySelectorAll('[command="close"]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          if (!hasInvokerCommands) {
            e.preventDefault();
            if (dialog.open) dialog.close();
          }
        });
      });

      dialog.addEventListener('close', () => {
        dialog.returnValue = '';
        trigger.setAttribute('aria-expanded', 'false');
      });

      let pressedOutsideSheet = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutsideSheet = !sheet.contains(e.target);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutsideSheet && !sheet.contains(e.target) && dialog.open) {
          dialog.close();
        }
      });

      api = {
        element: dialog,
        open: () => {
          if (typeof api.refreshRecords === 'function') api.refreshRecords();
          syncDialogGeometry();
          if (!dialog.open) dialog.showModal();
        },
        close: () => { if (dialog.open) dialog.close(); }
      };
    }

    // ======================================================================
    // Accessible Tabs (selection follows focus, hidden="until-found", beforematch)
    // ======================================================================
    const tabs = Array.from(rootEl.querySelectorAll('[role="tab"]'));
    const panels = Array.from(rootEl.querySelectorAll('[role="tabpanel"]'));

    function selectTab(targetTab, moveFocus) {
      const tabKey = targetTab.getAttribute('data-tab');
      tabs.forEach((t) => {
        const isSelected = t === targetTab;
        t.setAttribute('aria-selected', String(isSelected));
        t.toggleAttribute('focusgroupstart', isSelected);
        t.tabIndex = isSelected ? 0 : -1;
      });
      panels.forEach((p) => {
        const isMatch = p.id === `panel-${tabKey}`;
        if (isMatch) {
          p.removeAttribute('hidden');
          p.tabIndex = tabKey === 'stats' ? 0 : -1;
        } else {
          p.setAttribute('hidden', 'until-found');
          p.removeAttribute('tabindex');
        }
      });
      if (moveFocus) targetTab.focus();
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(tab, false));
      tab.addEventListener('keydown', (e) => {
        let nextIndex = -1;
        if (e.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIndex = 0;
        else if (e.key === 'End') nextIndex = tabs.length - 1;
        if (nextIndex !== -1) {
          e.preventDefault();
          selectTab(tabs[nextIndex], true);
        }
      });
    });

    panels.forEach((panel) => {
      panel.addEventListener('beforematch', () => {
        const tabId = panel.getAttribute('aria-labelledby');
        const tab = tabId && rootEl.querySelector(`#${tabId}`);
        if (tab) selectTab(tab, false);
      });
    });

    // ======================================================================
    // Real Stats & History Rendering (Backed by localStorage)
    // ======================================================================
    function renderStats() {
      const st = loadStats();
      const accuracy = st.totalAnswers > 0
        ? `${Math.round((st.totalCorrect / st.totalAnswers) * 100)}%`
        : '0%';
      const values = {
        maxStreak: String(st.maxStreak),
        accuracy,
        totalAnswers: String(st.totalAnswers),
        maxEndless: String(st.maxEndless)
      };
      Object.entries(values).forEach(([key, val]) => {
        const el = rootEl.querySelector(`[data-stat-value="${key}"]`);
        if (el) el.textContent = val;
      });
    }

    let currentFilter = 'all';
    let currentPage = 1;

    const filterBtns = Array.from(rootEl.querySelectorAll('[data-filter]'));
    const historyScrollEl = rootEl.querySelector('#history-scroll-area');
    const historyListEl = rootEl.querySelector('#menu-history-list');
    const countEl = rootEl.querySelector('#history-count');
    const pagerEl = rootEl.querySelector('#history-pager');
    const pageInfoEl = rootEl.querySelector('#history-page-info');
    const prevPageBtn = rootEl.querySelector('#history-prev');
    const nextPageBtn = rootEl.querySelector('#history-next');

    function renderHistory() {
      const items = loadHistory();
      const filtered = items.filter((item) => {
        if (currentFilter === 'ok') return Boolean(item.ok);
        if (currentFilter === 'ng') return !item.ok;
        return true;
      });
      const totalPages = Math.max(1, Math.ceil(filtered.length / HISTORY_PER_PAGE));
      currentPage = Math.min(currentPage, totalPages);
      const start = (currentPage - 1) * HISTORY_PER_PAGE;
      const pageItems = filtered.slice(start, start + HISTORY_PER_PAGE);

      countEl.textContent = `${filtered.length}件`;

      if (pageItems.length === 0) {
        const emptyText = items.length === 0
          ? 'まだ回答履歴がありません。クイズをプレイすると自動で記録されます。'
          : '該当する回答履歴はありません。';
        historyListEl.innerHTML = `<li class="history-empty" style="list-style:none;padding:28px 14px;text-align:center;color:rgba(255,255,255,0.52);font-size:13px;line-height:1.6;">${emptyText}</li>`;
      } else {
        historyListEl.innerHTML = pageItems.map((item) => {
          const markSVG = item.ok
            ? `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.4" /></svg>`
            : `<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /><line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg>`;
          const lic = typeof global.lookupQuestionLicense === 'function'
            ? global.lookupQuestionLicense(item)
            : null;
          let licenseHTML = '';
          if (lic) {
            const safeUrl = /^https?:\/\//i.test(String(lic.url || '')) ? lic.url : '';
            const titleNode = safeUrl
              ? `<a class="history-license-link" href="${escapeHTML(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(lic.title || '')}</a>`
              : `<span class="history-license-val">${escapeHTML(lic.title || '')}</span>`;
            licenseHTML = `
              <details class="history-license">
                <summary class="history-license-summary">
                  <svg class="history-license-chevron" viewBox="0 0 16 16" aria-hidden="true">
                    <polyline points="5.5 3.5 10.5 8 5.5 12.5" />
                  </svg>
                  <span>ライセンス表示</span>
                </summary>
                <div class="history-license-body">
                  <div class="history-license-row">
                    <span class="history-license-key">記事</span>
                    ${titleNode}
                  </div>
                  <div class="history-license-row">
                    <span class="history-license-key">著者</span>
                    <span class="history-license-val">${escapeHTML(lic.author || '')}</span>
                  </div>
                  <div class="history-license-row">
                    <span class="history-license-key">表記</span>
                    <a class="history-license-cc-link" href="https://creativecommons.org/licenses/by-sa/3.0/deed.ja" target="_blank" rel="noopener noreferrer">${escapeHTML(lic.license || 'CC BY-SA 3.0')}</a>
                  </div>
                </div>
              </details>
            `;
          }
          return `
            <li class="history-card">
              <div class="history-card-top">
                <span class="history-status-badge ${item.ok ? 'history-status-badge--ok' : 'history-status-badge--ng'}"
                      role="img"
                      aria-label="${item.ok ? '正解' : '不正解'}">
                  ${markSVG}
                </span>
                <time class="history-time">${escapeHTML(item.time || '')}</time>
              </div>
              <p class="history-question">${escapeHTML(item.q || '')}</p>
              <div class="history-answers">
                <span class="history-ans-pair">
                  <span class="history-ans-label">YOU:</span>
                  <span class="${item.ok ? 'history-ans-you--ok' : 'history-ans-you--ng'}">${escapeHTML(item.you || '')}</span>
                </span>
                <span class="history-ans-pair">
                  <span class="history-ans-label">ANS:</span>
                  <span class="history-ans-correct">${escapeHTML(item.ans || '')}</span>
                </span>
              </div>
              ${licenseHTML}
            </li>
          `;
        }).join('');
      }

      pagerEl.hidden = totalPages <= 1;
      pageInfoEl.textContent = `${currentPage} / ${totalPages}`;
      prevPageBtn.disabled = currentPage <= 1;
      nextPageBtn.disabled = currentPage >= totalPages;
      if (historyScrollEl) historyScrollEl.scrollTop = 0;
    }

    function refreshRecords() {
      renderStats();
      renderHistory();
    }

    api.refreshRecords = refreshRecords;

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentFilter = btn.getAttribute('data-filter');
        currentPage = 1;
        filterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        renderHistory();
      });
    });

    prevPageBtn.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage -= 1;
        renderHistory();
      }
    });

    nextPageBtn.addEventListener('click', () => {
      currentPage += 1;
      renderHistory();
    });

    // ======================================================================
    // License Catalog Rendering (SCP_LICENSES_LIST with Search & Pagination)
    // ======================================================================
    const LICENSE_PER_PAGE = 40;
    let licenseQuery = '';
    let licensePage = 1;
    const licenseSearchEl = rootEl.querySelector('#license-search-input');
    const licenseCountEl = rootEl.querySelector('#license-count');
    const licenseScrollEl = rootEl.querySelector('#license-scroll-area');
    const licenseListEl = rootEl.querySelector('#menu-license-list');
    const licensePagerEl = rootEl.querySelector('#license-pager');
    const licensePageInfoEl = rootEl.querySelector('#license-page-info');
    const licensePrevBtn = rootEl.querySelector('#license-prev');
    const licenseNextBtn = rootEl.querySelector('#license-next');

    function renderLicenseCatalog() {
      if (!licenseListEl) return;
      const allEntries = Array.isArray(global.SCP_LICENSES_LIST) ? global.SCP_LICENSES_LIST : [];
      const q = licenseQuery.trim().toLowerCase();
      const filtered = q
        ? allEntries.filter((e) =>
            String(e.title || '').toLowerCase().includes(q) ||
            String(e.author || '').toLowerCase().includes(q)
          )
        : allEntries;

      const totalPages = Math.max(1, Math.ceil(filtered.length / LICENSE_PER_PAGE));
      licensePage = Math.min(licensePage, totalPages);
      const start = (licensePage - 1) * LICENSE_PER_PAGE;
      const pageItems = filtered.slice(start, start + LICENSE_PER_PAGE);

      if (licenseCountEl) licenseCountEl.textContent = `${filtered.length}件`;

      if (pageItems.length === 0) {
        licenseListEl.innerHTML = `<li class="history-empty" style="list-style:none;padding:22px 12px;text-align:center;color:rgba(255,255,255,0.52);font-size:12.5px;">該当するライセンス情報はありません。</li>`;
      } else {
        licenseListEl.innerHTML = pageItems.map((entry) => {
          const safeUrl = /^https?:\/\//i.test(String(entry.url || '')) ? entry.url : '';
          const titleNode = safeUrl
            ? `<a class="history-license-link" href="${escapeHTML(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHTML(entry.title || '')}</a>`
            : `<span class="history-license-val">${escapeHTML(entry.title || '')}</span>`;
          return `
            <li class="license-catalog-item">
              <div class="license-catalog-title">${titleNode}</div>
              <div class="license-catalog-meta">
                <span class="license-catalog-author">著者: ${escapeHTML(entry.author || '')}</span>
                <a class="history-license-cc-link" href="https://creativecommons.org/licenses/by-sa/3.0/deed.ja" target="_blank" rel="noopener noreferrer">${escapeHTML(entry.license || 'CC BY-SA 3.0')}</a>
              </div>
            </li>
          `;
        }).join('');
      }

      if (licensePagerEl) licensePagerEl.hidden = totalPages <= 1;
      if (licensePageInfoEl) licensePageInfoEl.textContent = `${licensePage} / ${totalPages}`;
      if (licensePrevBtn) licensePrevBtn.disabled = licensePage <= 1;
      if (licenseNextBtn) licenseNextBtn.disabled = licensePage >= totalPages;
      if (licenseScrollEl) licenseScrollEl.scrollTop = 0;
    }

    if (licenseSearchEl) {
      licenseSearchEl.addEventListener('input', () => {
        licenseQuery = licenseSearchEl.value || '';
        licensePage = 1;
        renderLicenseCatalog();
      });
    }
    if (licensePrevBtn) {
      licensePrevBtn.addEventListener('click', () => {
        if (licensePage > 1) {
          licensePage -= 1;
          renderLicenseCatalog();
        }
      });
    }
    if (licenseNextBtn) {
      licenseNextBtn.addEventListener('click', () => {
        licensePage += 1;
        renderLicenseCatalog();
      });
    }

    renderLicenseCatalog();
    refreshRecords();

    // ======================================================================
    // Real Save Data Export / Import (JSON File Download & Restore)
    // ======================================================================
    const feedbackEl = rootEl.querySelector('#save-feedback');
    const importInputEl = rootEl.querySelector('#save-import-file');
    let feedbackTimer;

    function showSaveFeedback(msg) {
      if (!feedbackEl) return;
      feedbackEl.textContent = msg;
      feedbackEl.classList.add('is-visible');
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => feedbackEl.classList.remove('is-visible'), 3000);
    }

    function buildExportPayload() {
      const progress = safeReadJson(PROGRESS_STORAGE_KEY, { maxUnlockedStage: 1 });
      let stage5Unlocked = false;
      try { stage5Unlocked = window.localStorage.getItem(STAGE5_UNLOCK_KEY) === '1'; } catch (_) {}
      return {
        app: 'SCP QUIZ ROYAL',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
          settings: loadSettings(),
          progress: {
            maxUnlockedStage: Math.max(1, Math.min(4, Number(progress && progress.maxUnlockedStage) || 1))
          },
          stage5Unlocked,
          bestRecords: safeReadJson(BEST_RECORDS_STORAGE_KEY, {}),
          stats: loadStats(),
          history: loadHistory(),
          tutorialSeen: safeReadJson(TUTORIAL_SEEN_STORAGE_KEY, {})
        }
      };
    }

    function applyImportedSave(payload) {
      if (!payload || typeof payload !== 'object' || payload.app !== 'SCP QUIZ ROYAL' || !payload.data || typeof payload.data !== 'object') {
        throw new Error('invalid_format');
      }
      const d = payload.data;
      let nextSettings = loadSettings();
      if (d.settings && typeof d.settings === 'object') {
        nextSettings = {
          soundEnabled: d.settings.soundEnabled !== false,
          calmPlayMusic: Boolean(d.settings.calmPlayMusic),
          oneCharHint: Boolean(d.settings.oneCharHint),
          hardcore: Boolean(d.settings.hardcore)
        };
        try { window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextSettings)); } catch (_) {}
      }
      let nextMaxStage = 1;
      const nextS5 = Boolean(d.stage5Unlocked);
      if (d.progress && typeof d.progress === 'object') {
        nextMaxStage = Math.max(1, Math.min(4, Number(d.progress.maxUnlockedStage) || 1));
      }
      if (nextS5) nextMaxStage = 4;
      try {
        window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify({ maxUnlockedStage: nextMaxStage }));
        if (nextS5) window.localStorage.setItem(STAGE5_UNLOCK_KEY, '1');
        else window.localStorage.removeItem(STAGE5_UNLOCK_KEY);
      } catch (_) {}
      if (d.bestRecords && typeof d.bestRecords === 'object' && !Array.isArray(d.bestRecords)) {
        const cleanBest = {};
        Object.keys(d.bestRecords).forEach((k) => {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
          const entry = d.bestRecords[k];
          if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
          const item = {
            correct: Math.max(0, Number(entry.correct) || 0),
            time: Math.max(0, Number(entry.time) || 0),
            updatedAt: Math.max(0, Number(entry.updatedAt) || 0)
          };
          if (entry.finishedMatches !== undefined) {
            item.finishedMatches = Math.max(0, Math.floor(Number(entry.finishedMatches) || 0));
          }
          cleanBest[k] = item;
        });
        try { window.localStorage.setItem(BEST_RECORDS_STORAGE_KEY, JSON.stringify(cleanBest)); } catch (_) {}
      }
      if (d.stats && typeof d.stats === 'object' && !Array.isArray(d.stats)) {
        const cleanStats = {
          maxStreak: Math.max(0, Number(d.stats.maxStreak) || 0),
          currentStreak: Math.max(0, Number(d.stats.currentStreak) || 0),
          totalAnswers: Math.max(0, Number(d.stats.totalAnswers) || 0),
          totalCorrect: Math.max(0, Number(d.stats.totalCorrect) || 0),
          maxEndless: Math.max(0, Number(d.stats.maxEndless) || 0)
        };
        try { window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(cleanStats)); } catch (_) {}
      }
      if (Array.isArray(d.history)) {
        const cleanHist = d.history
          .filter((item) => item && typeof item === 'object' && typeof item.q === 'string')
          .slice(0, 300)
          .map((item) => ({
            time: String(item.time || ''),
            ok: Boolean(item.ok),
            q: String(item.q || ''),
            you: String(item.you || ''),
            ans: String(item.ans || '')
          }));
        try { window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(cleanHist)); } catch (_) {}
      }
      if (d.tutorialSeen && typeof d.tutorialSeen === 'object' && !Array.isArray(d.tutorialSeen)) {
        try { window.localStorage.setItem(TUTORIAL_SEEN_STORAGE_KEY, JSON.stringify(d.tutorialSeen)); } catch (_) {}
      }

      syncSwitchInputsFromSettings(nextSettings);
      refreshRecords();

      // Sync home progression and parent shell live
      window.postMessage({ type: 'scp-sync-progress', maxUnlockedStage: nextMaxStage, stage5Unlocked: nextS5 }, MSG_ORIGIN);
      if (window.parent && window.parent !== window) {
        try {
          window.parent.postMessage({
            type: 'scp-save-imported',
            settings: nextSettings,
            maxUnlockedStage: nextMaxStage,
            stage5Unlocked: nextS5
          }, MSG_ORIGIN);
        } catch (_) {}
      }
    }

    rootEl.querySelectorAll('[data-save-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-save-action');
        if (action === 'export') {
          try {
            const payload = buildExportPayload();
            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const now = new Date();
            const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
            const link = document.createElement('a');
            link.href = url;
            link.download = `scp-quiz-royal-save-${stamp}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            showSaveFeedback('セーブデータ（JSON）を出力しました');
          } catch (_) {
            showSaveFeedback('セーブデータの出力に失敗しました');
          }
          return;
        }
        if (action === 'import' && importInputEl) {
          importInputEl.value = '';
          importInputEl.click();
        }
      });
    });

    if (importInputEl) {
      importInputEl.addEventListener('change', () => {
        const file = importInputEl.files && importInputEl.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || ''));
            applyImportedSave(parsed);
            showSaveFeedback('セーブデータを読み込みました');
          } catch (_) {
            showSaveFeedback('無効なセーブデータファイルです');
          }
        };
        reader.onerror = () => showSaveFeedback('ファイルの読み込みに失敗しました');
        reader.readAsText(file, 'utf-8');
      });
    }

    // ======================================================================
    // Settings Tab: Slide Switches (Volume, Calm BGM, 1-Char Hint, Hardcore)
    // ======================================================================
    const supportsNativeSwitch = 'switch' in HTMLInputElement.prototype;
    let currentSettings = loadSettings();
    const settingsFeedbackEl = rootEl.querySelector('#settings-feedback');
    let settingsFeedbackTimer;

    function announceSettingChange(msg) {
      if (!settingsFeedbackEl) return;
      settingsFeedbackEl.textContent = msg;
      settingsFeedbackEl.classList.add('is-visible');
      clearTimeout(settingsFeedbackTimer);
      settingsFeedbackTimer = setTimeout(() => {
        settingsFeedbackEl.classList.remove('is-visible');
      }, 2200);
    }

    const switchInputs = Array.from(rootEl.querySelectorAll('input.setting-switch[switch]'));

    const supportsHasSelector = Boolean(window.CSS && window.CSS.supports && window.CSS.supports('selector(:has(*))'));

    function syncRowCheckedFallback(input) {
      if (supportsHasSelector) return;
      const row = input.closest('.setting-row');
      if (row) row.classList.toggle('is-checked', Boolean(input.checked));
    }

    function syncSwitchInputsFromSettings(settingsObj) {
      if (!settingsObj || typeof settingsObj !== 'object') return;
      currentSettings = {
        soundEnabled: settingsObj.soundEnabled !== false,
        calmPlayMusic: Boolean(settingsObj.calmPlayMusic),
        oneCharHint: Boolean(settingsObj.oneCharHint),
        hardcore: Boolean(settingsObj.hardcore)
      };
      switchInputs.forEach((input) => {
        const settingKey = input.getAttribute('data-setting');
        if (settingKey && Object.prototype.hasOwnProperty.call(currentSettings, settingKey)) {
          input.checked = Boolean(currentSettings[settingKey]);
          if (!supportsNativeSwitch) {
            input.setAttribute('aria-checked', String(input.checked));
          }
          syncRowCheckedFallback(input);
        }
      });
      try {
        window.dispatchEvent(new CustomEvent('scp-home-settings-updated', { detail: { ...currentSettings } }));
      } catch (_) {}
    }

    window.addEventListener('message', (e) => {
      if (!isTrustedMessage(e) || !e.data) return;
      if (e.data.type === 'scp-sync-settings' && e.data.settings) {
        syncSwitchInputsFromSettings(e.data.settings);
      } else if (e.data.type === 'scp-sync-records') {
        refreshRecords();
      }
    });

    switchInputs.forEach((input) => {
      if (!supportsNativeSwitch) {
        input.classList.add('is-fallback-switch');
        input.setAttribute('role', 'switch');
      }

      const settingKey = input.getAttribute('data-setting');
      if (settingKey && Object.prototype.hasOwnProperty.call(currentSettings, settingKey)) {
        input.checked = Boolean(currentSettings[settingKey]);
      } else {
        input.checked = false;
      }
      if (!supportsNativeSwitch) {
        input.setAttribute('aria-checked', String(input.checked));
      }
      syncRowCheckedFallback(input);

      input.addEventListener('change', () => {
        if (!supportsNativeSwitch) {
          input.setAttribute('aria-checked', String(input.checked));
        }
        syncRowCheckedFallback(input);

        if (settingKey) {
          currentSettings[settingKey] = Boolean(input.checked);
          currentSettings = saveSettings(currentSettings);
          const labels = {
            soundEnabled: `音量：${input.checked ? 'オン' : 'オフ'}`,
            calmPlayMusic: `穏やかな音楽でクイズをプレイ：${input.checked ? 'オン' : 'オフ'}`,
            oneCharHint: `1文字ヒント表示：${input.checked ? 'オン' : 'オフ'}`,
            hardcore: `ワンライフ：${input.checked ? 'オン（ワンミス即敗北）' : 'オフ'}`
          };
          announceSettingChange(labels[settingKey] || '');
        }
      });
    });

    api.getSettings = () => ({ ...currentSettings });

    return api;
  }

  global.SCPMenu = {
    initHamburgerMenu,
    loadSettings,
    saveSettings
  };
})(window);
