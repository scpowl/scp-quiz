/* ==========================================================================
   SCP QUIZ ROYALE — SCENE-TRIGGERED & HUB-SELECTOR INTERACTIVE DEMO TUTORIAL
   - First-visit confirmation <dialog> ("チュートリアルを見ますか？" YES / NO)
     for 3 branches: Home arrival (opens Hub selector), first PLAY click
     (Play tutorial only), first LOUNGE click (Lounge tutorial only)
   - No first-visit prompt when opening the Hamburger Menu
   - Pressing the bottom-right Tutorial button opens the 2-step Hub selector
     (Step 1 intro -> Step 2 vertical 4-button topic picker: ホーム画面 / メニュー / プレイ / ラウンジ)
   - Any topic selected from the Hub is marked seen so its first-visit prompt
     will not re-trigger on that screen
   - No closing summary step; final step primary button is "閉じる"
   - Zero fade on tutorial start / exit; copyable narration text; flat vector UI
   - Underlying live screens remain strictly inert during demo playback
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'scp_quiz_tutorial_state_v1';
  const MSG_ORIGIN = (window.location.origin && window.location.origin !== 'null')
    ? window.location.origin
    : '*';

  function isTrustedMessageOrigin(origin) {
    if (window.location.origin && window.location.origin !== 'null') {
      return origin === window.location.origin;
    }
    return origin === 'null';
  }

  const DEMO_QUESTION = {
    id: 'tut_demo_01',
    question: '不動産業で莫大な財産を築き、『SCP-5004 - MEGALOMANIA』の題材にもなった第47代アメリカ合衆国大統領は誰でしょう？',
    answer: 'トランプ',
    difficulty: '低',
  };

  const CONFIRM_META = {
    home: {
      badge: 'TUTORIAL',
      desc: '実際の画面を動かしながら、各ボタンや表示の見方をご案内します。',
    },
    play: {
      badge: 'PLAY TUTORIAL',
      desc: 'プレイ画面の操作とルールを、実際の画面を動かしながらご案内します。',
    },
    lounge: {
      badge: 'LOUNGE TUTORIAL',
      desc: 'ラウンジの遊び方を、実際の画面を動かしながらご案内します。',
    },
  };

  const TOPIC_CHOICES = [
    { key: 'home', label: 'ホーム画面' },
    { key: 'menu', label: 'メニュー' },
    { key: 'play', label: 'プレイ' },
    { key: 'lounge', label: 'ラウンジ' },
  ];

  const MENU_OPEN_STEP_IDS = new Set([
    'menu-tabs',
    'menu-settings-1',
    'menu-settings-2',
    'menu-settings-3',
  ]);

  const ICONS = {
    arrowLeft: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  };

  function createEmptyProgress() {
    return {
      home: false,
      menu: false,
      play: false,
      lounge: false,
    };
  }

  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyProgress();
      const parsed = JSON.parse(raw);
      return {
        home: Boolean(parsed.home),
        menu: Boolean(parsed.menu),
        play: Boolean(parsed.play),
        lounge: Boolean(parsed.lounge),
      };
    } catch (_) {
      return createEmptyProgress();
    }
  }

  function saveProgress(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  class QuizTutorial {
    constructor({ containerEl, device, resultTransition, playDemoHooks }) {
      this.containerEl = containerEl;
      this.device = device === 'mobile' ? 'mobile' : 'pc';
      this.resultTransition = resultTransition;
      this.playDemoHooks = playDemoHooks;

      this.progress = loadProgress();
      this.isActive = false;
      this.isSwitching = false;
      this.isPrompting = false;
      this.currentMode = 'hub'; // 'hub' | 'home' | 'menu' | 'play' | 'lounge'
      this.openedFromHub = false;
      this.currentStepIdx = 0;
      this.activeScene = 'home'; // 'home' | 'play' | 'lounge'
      this.stepTimers = [];
      this.pendingReplies = new Map();
      this.reqSeq = 1;
      this.lastSpotlightRect = null;
      this.onPlayConfirm = null;
      this.onTutorialDone = null;
      this.confirmResolver = null;

      this.steps = this.buildStepsForMode('hub');
      this.mountDOM();
      this.mountConfirmDialog();
      this.bindEvents();
    }

    // -----------------------------------------------------------------------
    // Persistence API (Per-topic completion — once selected, won't auto-prompt)
    // -----------------------------------------------------------------------
    getProgress() {
      return { ...this.progress };
    }

    hasSeen(branch) {
      return Boolean(this.progress[branch]);
    }

    markSeen(branch) {
      if (branch === 'home' || branch === 'menu' || branch === 'play' || branch === 'lounge') {
        this.progress[branch] = true;
        saveProgress(this.progress);
      }
    }

    resetProgress() {
      this.progress = createEmptyProgress();
      saveProgress(this.progress);
    }

    // -----------------------------------------------------------------------
    // Step Catalog per Mode (hub / home / menu / play / lounge)
    // -----------------------------------------------------------------------
    getBaseStepLibrary() {
      const isPc = this.device === 'pc';
      return {
        hubWelcome: {
          id: 'hub-welcome',
          scene: 'home',
          section: 'はじめに',
          title: 'ようこそSCP QUIZ ROYALへ！',
          body: 'ここはSCP財団好きが集う秘密のゲームルーム。\n問題数日本最大のSCPクイズで、SCP知識の限界に挑みましょう。\nこれから実際の画面を動かしながら、各ボタンや表示の見方を順番にご案内します。',
          pos: 'center',
          spot: null,
        },
        hubSelect: {
          id: 'hub-select',
          scene: 'home',
          section: 'チュートリアル選択',
          title: 'チュートリアル選択',
          body: 'どのチュートリアルを確認しますか？',
          pos: 'center',
          spot: null,
          isTopicSelector: true,
        },

        // --- ホーム画面 (2 steps) ---
        homeStages: {
          id: 'home-stages',
          scene: 'home',
          section: 'ホーム画面',
          title: 'ステージ選択とPLAYボタン',
          body: '中央のトランプカードから挑戦するステージを選び、「PLAY」ボタンを押すとクイズが始まります。',
          pos: isPc ? 'right' : 'bottom',
          spot: { source: 'home', selectors: ['.stage-card[data-stage-id="1"]'], pad: 8, radius: 14 },
          demo: 'carousel',
        },
        homeInfo: {
          id: 'home-info',
          scene: 'home',
          section: 'ホーム画面',
          title: 'ステージの説明（？ボタン）',
          body: '各ステージの詳しいルールは、カード右下の「？」ボタンを押せばいつでも確認できます。読み終わったら「×」ボタンで元のカードに戻ります。',
          pos: isPc ? 'right' : 'bottom',
          spot: { source: 'home', selectors: ['.stage-card[data-stage-id="1"] [data-info-open]'], pad: 10, radius: 999 },
          demo: 'openInfo',
        },

        // --- メニュー (5 steps) ---
        menuBtn: {
          id: 'menu-btn',
          scene: 'home',
          section: 'メニュー',
          title: 'メニューボタン',
          body: '右上の三本線（ハンバーガーメニュー）を押すと、戦績や設定などをまとめたメニューが開きます。',
          pos: 'bottom',
          spot: { source: 'home', selectors: ['.menu-btn'], pad: 10, radius: 999 },
        },
        menuTabs: {
          id: 'menu-tabs',
          scene: 'home',
          section: 'メニュー',
          title: '戦績・履歴・セーブ・設定',
          body: '「戦績」でこれまでの記録確認、「履歴」で過去の回答一覧、「セーブ」でデータの出力・入力、「設定」でモードを切り替えたりできます。',
          pos: isPc ? 'left' : 'bottom',
          spot: { source: 'home', selectors: ['.menu-tablist'], pad: 6, radius: 8 },
          demo: 'menuTabs',
        },
        menuSettings1: {
          id: 'menu-settings-1',
          scene: 'home',
          section: 'メニュー',
          title: '設定について その1',
          body: '「音量」で音のON/OFFができます。\n「穏やかな音楽」で、プレイ中のBGMを淡々とした曲に固定できます。',
          pos: isPc ? 'left' : 'bottom',
          spot: { source: 'home', selectors: ['label[for="setting-sound"]', 'label[for="setting-calm-music"]'], pad: 8, radius: 10 },
        },
        menuSettings2: {
          id: 'menu-settings-2',
          scene: 'home',
          section: 'メニュー',
          title: '設定について その2',
          body: '「1文字ヒント」をオンにすると、クイズの答えが1文字見れます。\nオフにしてクリアすると、リザルトに勲章がつきます。',
          pos: isPc ? 'left' : 'bottom',
          spot: { source: 'home', selectors: ['label[for="setting-hint"]'], pad: 8, radius: 10 },
        },
        menuSettings3: {
          id: 'menu-settings-3',
          scene: 'home',
          section: 'メニュー',
          title: '設定について その3',
          body: '「ワンライフ」は上級者向けのモードです。\n文字通りワンミスで即敗北します。\nオンにしてクリアすると、リザルトに勲章がつきます。',
          pos: isPc ? 'left' : 'top',
          spot: { source: 'home', selectors: ['label[for="setting-hardcore"]'], pad: 8, radius: 10 },
        },

        // --- プレイ画面 (6 steps) ---
        playCard: {
          id: 'play-card',
          scene: 'play',
          section: 'プレイ画面',
          title: '問題カードと読み上げ',
          body: 'クイズが始まるとカードがめくれ、問題文が1文字ずつ表示されます。',
          pos: 'bottom',
          spot: { source: 'play', selectors: ['#card-slot'], pad: 8, radius: 14 },
          demo: 'playFlip',
        },
        playHud: {
          id: 'play-hud',
          scene: 'play',
          section: 'プレイ画面',
          title: 'ノルマゲージ・問題数・ライフ',
          body: '上部には一時停止・問題数・残りライフと、正解するたびに増えるノルマゲージが表示されます。右端の王冠まで貯まれば勝利、不正解や時間切れでライフが0になると敗北です。',
          pos: 'bottom',
          spot: { source: 'play', selectors: ['.hud-bar', '#hud-goal-bar'], pad: 8, radius: 14 },
        },
        playTimer: {
          id: 'play-timer',
          scene: 'play',
          section: 'プレイ画面',
          title: '問題ごとの制限時間',
          body: '上部中央にはこの問題の残り時間が表示されます。制限時間は1問あたり最低30秒（答えの文字数に応じて延長）で、問題文の読み上げが終わったタイミングからカウントダウンが始まります。',
          pos: 'bottom',
          spot: { source: 'play', selectors: ['#quiz-timer-box'], pad: 10, radius: 999 },
          demo: 'playTimer',
        },
        playInput: {
          id: 'play-input',
          scene: 'play',
          section: 'プレイ画面',
          title: '回答の入力と送信',
          body: '入力欄に漢字・ひらがな・カタカナ・英数字で答えを入力し、送信ボタン（またはEnterキー）で回答します。',
          pos: isPc ? 'top' : 'bottom',
          spot: { source: 'play', selectors: ['.answer-slots-row', '.quiz-form'], pad: 10, radius: 14 },
          demo: 'playAnswer',
        },
        playPass: {
          id: 'play-pass',
          scene: 'play',
          section: 'プレイ画面',
          title: 'パスボタン',
          body: '分からない問題は、右下の「パス」ボタンで飛ばせます。\nパスした割合はリザルトに表示されてしまうので注意しましょう。',
          pos: 'top',
          spot: { source: 'play', selectors: ['#btn-pass-question'], pad: 10, radius: 999 },
        },
        playHints: {
          id: 'play-hints',
          scene: 'play',
          section: 'プレイ画面',
          title: '💡ゲームのヒント',
          body: '・記号は無視されるので省略がおすすめ。ただし伸ばし棒は判定対象です。\n・数字/英単語はそのまま入力するのがおすすめです。\n・漢字に変換しなくても、読み仮名だけで正解になります。',
          pos: 'center',
          spot: null,
        },

        // --- ラウンジ (3 steps) ---
        loungeEntry: {
          id: 'lounge-entry',
          scene: 'home',
          section: 'ラウンジ',
          title: 'ラウンジ（フリー練習モード）',
          body: 'ホーム画面下部の「LOUNGE ラウンジ」を押すと、勝敗や時間・ライフ制限を気にせず練習できるラウンジ画面へ移動できます。',
          pos: 'top',
          spot: { source: 'home', selectors: ['.lounge-btn'], pad: 10, radius: 999 },
        },
        loungeDiff: {
          id: 'lounge-diff',
          scene: 'lounge',
          section: 'ラウンジ',
          title: '難易度カードの選択',
          body: 'ラウンジでは、まず挑戦したい難易度カード（EASY・NORMAL・HARD・ALL）を1枚選びます。',
          pos: 'bottom',
          spot: { source: 'home', selectors: ['.lounge-diff-group'], pad: 10, radius: 14 },
          demo: 'loungeDiff',
        },
        loungeChips: {
          id: 'lounge-chips',
          scene: 'lounge',
          section: 'ラウンジ',
          title: '問題数とPLAY',
          body: '次に問題数を選んで「PLAY」を押すと開始します。\n問題数にはパスをした問題も含まれます。\n難易度×問題数の組み合わせごとにベスト記録が保存されます。',
          pos: 'top',
          spot: { source: 'home', selectors: ['.lounge-chip-group', '.lounge-play-btn'], pad: 10, radius: 14 },
          demo: 'loungeChip',
        },
      };
    }

    buildStepsForMode(mode) {
      const lib = this.getBaseStepLibrary();
      if (mode === 'hub') {
        return [
          lib.hubWelcome,
          lib.hubSelect,
        ];
      }
      if (mode === 'home') {
        return [
          lib.homeStages,
          lib.homeInfo,
        ];
      }
      if (mode === 'menu') {
        return [
          lib.menuBtn,
          lib.menuTabs,
          lib.menuSettings1,
          lib.menuSettings2,
          lib.menuSettings3,
        ];
      }
      if (mode === 'play') {
        return [
          lib.playCard,
          lib.playHud,
          lib.playTimer,
          lib.playInput,
          lib.playPass,
          lib.playHints,
        ];
      }
      if (mode === 'lounge') {
        return [
          lib.loungeEntry,
          lib.loungeDiff,
          lib.loungeChips,
        ];
      }
      return [
        lib.hubWelcome,
        lib.hubSelect,
      ];
    }

    // -----------------------------------------------------------------------
    // DOM Mounting (Spotlight Overlay + Native Confirmation <dialog>)
    // -----------------------------------------------------------------------
    mountDOM() {
      const overlay = document.createElement('div');
      overlay.id = 'tutorial-overlay';
      overlay.className = 'tutorial-overlay is-no-spot';
      overlay.dataset.device = this.device;
      overlay.setAttribute('aria-hidden', 'true');

      const choiceButtonsHTML = TOPIC_CHOICES.map((c) => `
        <button type="button" class="tut-topic-btn" data-tut-topic="${c.key}">
          <span class="tut-topic-label">${c.label}</span>
          <span class="tut-topic-arrow" aria-hidden="true">${ICONS.arrowRight}</span>
        </button>
      `).join('');

      overlay.innerHTML = `
        <svg class="tut-scrim-svg" id="tut-scrim-svg" aria-hidden="true">
          <defs>
            <mask id="tut-spotlight-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
              <rect id="tut-mask-bg" x="0" y="0" width="100%" height="100%" fill="white"/>
              <rect id="tut-mask-cutout" x="0" y="0" width="0" height="0" rx="12" ry="12" fill="black"/>
            </mask>
          </defs>
          <rect class="tut-scrim-fill" x="0" y="0" width="100%" height="100%" mask="url(#tut-spotlight-mask)"/>
        </svg>

        <div id="tut-spotlight-ring" class="tut-spotlight-ring" aria-hidden="true"></div>

        <section
          id="tutorial-card"
          class="tut-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tut-title"
          aria-describedby="tut-body"
          data-pos="center"
        >
          <svg class="tut-card-frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <rect x="0.5" y="0.5" width="99" height="99" rx="3" fill="none" stroke="currentColor" stroke-width="0.6" vector-effect="non-scaling-stroke"/>
          </svg>
          <div class="tut-card-head">
            <div class="tut-head-left">
              <span id="tut-step-badge" class="tut-step-badge">STEP 1 / 1</span>
            </div>
            <button type="button" id="tut-btn-skip" class="tut-skip-btn">閉じる</button>
          </div>
          <h2 id="tut-title" class="tut-title"></h2>
          <p id="tut-body" class="tut-body"></p>
          <div id="tut-topic-list" class="tut-topic-list" role="group" aria-label="チュートリアル項目選択" hidden>
            ${choiceButtonsHTML}
          </div>
          <div id="tut-progress-bar" class="tut-progress-bar" aria-hidden="true"></div>
          <div id="tut-actions" class="tut-actions">
            <button type="button" id="tut-btn-prev" class="tut-btn tut-btn-secondary"></button>
            <button type="button" id="tut-btn-next" class="tut-btn tut-btn-primary"></button>
          </div>
        </section>
      `;

      this.containerEl.appendChild(overlay);
      this.overlayEl = overlay;
      this.maskCutoutEl = overlay.querySelector('#tut-mask-cutout');
      this.spotRingEl = overlay.querySelector('#tut-spotlight-ring');
      this.cardEl = overlay.querySelector('#tutorial-card');
      this.badgeEl = overlay.querySelector('#tut-step-badge');
      this.titleEl = overlay.querySelector('#tut-title');
      this.bodyEl = overlay.querySelector('#tut-body');
      this.topicListEl = overlay.querySelector('#tut-topic-list');
      this.topicBtns = Array.from(overlay.querySelectorAll('.tut-topic-btn'));
      this.skipBtn = overlay.querySelector('#tut-btn-skip');
      this.actionsEl = overlay.querySelector('#tut-actions');
      this.prevBtn = overlay.querySelector('#tut-btn-prev');
      this.nextBtn = overlay.querySelector('#tut-btn-next');
      this.progressBarEl = overlay.querySelector('#tut-progress-bar');
      this.progSegEls = [];
    }

    mountConfirmDialog() {
      // Native <dialog> modal per Modern Web Guidance (no role="dialog" / aria-modal)
      const dlg = document.createElement('dialog');
      dlg.id = 'tut-confirm-dialog';
      dlg.className = 'tut-confirm-dialog';
      dlg.setAttribute('aria-labelledby', 'tut-confirm-title');
      dlg.setAttribute('aria-describedby', 'tut-confirm-desc');

      dlg.innerHTML = `
        <div class="tut-confirm-inner">
          <svg class="tut-confirm-frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <rect x="0.5" y="0.5" width="99" height="99" rx="3" fill="none" stroke="currentColor" stroke-width="0.6" vector-effect="non-scaling-stroke"/>
          </svg>
          <div class="tut-confirm-emblem" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>
              <path d="M9 8h6"/>
              <path d="M9 12h4"/>
            </svg>
          </div>
          <span id="tut-confirm-badge" class="tut-confirm-badge">TUTORIAL</span>
          <h1 id="tut-confirm-title" class="tut-confirm-title">チュートリアルを見ますか？</h1>
          <p id="tut-confirm-desc" class="tut-confirm-desc"></p>
          <form method="dialog" class="tut-confirm-form">
            <button type="submit" id="tut-confirm-no" class="tut-confirm-btn tut-confirm-btn--no" value="no">NO</button>
            <button type="submit" id="tut-confirm-yes" class="tut-confirm-btn tut-confirm-btn--yes" value="yes" autofocus>YES</button>
          </form>
        </div>
      `;

      document.body.appendChild(dlg);
      this.confirmDialogEl = dlg;
      this.confirmBadgeEl = dlg.querySelector('#tut-confirm-badge');
      this.confirmDescEl = dlg.querySelector('#tut-confirm-desc');
      this.confirmYesBtn = dlg.querySelector('#tut-confirm-yes');

      dlg.addEventListener('close', () => {
        const val = dlg.returnValue;
        dlg.returnValue = ''; // Prevent stale returnValue leak per Modern Web Guidance
        this.isPrompting = false;
        const resolve = this.confirmResolver;
        this.confirmResolver = null;
        if (resolve) {
          resolve(val === 'yes');
        }
      });
    }

    /**
     * Show native confirmation modal ("チュートリアルを見ますか？" YES / NO).
     * Returns Promise<boolean> (true = YES, false = NO or Esc dismiss).
     */
    promptTutorialConfirm(branch) {
      if (this.isPrompting || this.isActive) {
        return Promise.resolve(false);
      }
      const meta = CONFIRM_META[branch] || CONFIRM_META.home;
      this.confirmBadgeEl.textContent = meta.badge;
      this.confirmDescEl.textContent = meta.desc;
      this.confirmDialogEl.returnValue = '';
      this.isPrompting = true;

      return new Promise((resolve) => {
        this.confirmResolver = resolve;
        this.confirmDialogEl.showModal();
        if (this.confirmYesBtn) {
          this.confirmYesBtn.focus({ preventScroll: true });
        }
      });
    }

    rebuildProgressSegments() {
      this.progressBarEl.innerHTML = this.steps
        .map((_, idx) => `<span class="tut-prog-seg" data-prog-idx="${idx}" aria-hidden="true"></span>`)
        .join('');
      this.progSegEls = Array.from(this.progressBarEl.querySelectorAll('.tut-prog-seg'));
    }

    async enterTopicFromHub(topicKey) {
      if (!this.isActive || this.isSwitching) return;
      if (topicKey !== 'home' && topicKey !== 'menu' && topicKey !== 'play' && topicKey !== 'lounge') return;

      // Mark this specific tutorial as seen so it will NOT auto-trigger on first visit to that screen!
      this.markSeen(topicKey);

      this.currentMode = topicKey;
      this.openedFromHub = true;
      this.steps = this.buildStepsForMode(topicKey);
      this.rebuildProgressSegments();
      this.currentStepIdx = 0;

      await this.goToStep(0, { forceSceneSync: true });
      requestAnimationFrame(() => {
        if (this.nextBtn && !this.nextBtn.hidden) {
          this.nextBtn.focus({ preventScroll: true });
        }
      });
    }

    async returnToHubSelector() {
      if (!this.isActive || this.isSwitching) return;
      this.currentMode = 'hub';
      this.openedFromHub = false;
      this.steps = this.buildStepsForMode('hub');
      this.rebuildProgressSegments();
      this.currentStepIdx = 1;

      await this.goToStep(1, { forceSceneSync: true });
      requestAnimationFrame(() => {
        if (this.topicBtns[0]) {
          this.topicBtns[0].focus({ preventScroll: true });
        }
      });
    }

    bindEvents() {
      // Receive rect replies from embedded Home iframe (works on both http:// and file://)
      window.addEventListener('message', (e) => {
        if (!isTrustedMessageOrigin(e.origin)) return;
        const iframeWin = this.resultTransition && this.resultTransition.homeIframe
          ? this.resultTransition.homeIframe.contentWindow
          : null;
        if (!iframeWin || e.source !== iframeWin) return;
        if (!e.data || e.data.type !== 'scp-tutorial-reply') return;
        const resolver = this.pendingReplies.get(e.data.reqId);
        if (resolver) {
          this.pendingReplies.delete(e.data.reqId);
          resolver(e.data.rect || null);
        }
      });

      this.topicBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const topic = btn.dataset.tutTopic;
          if (topic) this.enterTopicFromHub(topic);
        });
      });

      this.prevBtn.addEventListener('click', () => {
        if (!this.isActive || this.isSwitching) return;
        if (this.currentStepIdx <= 0) {
          if (this.openedFromHub) {
            this.returnToHubSelector();
          }
          return;
        }
        this.goToStep(this.currentStepIdx - 1);
      });

      this.nextBtn.addEventListener('click', () => {
        if (!this.isActive || this.isSwitching) return;
        const step = this.steps[this.currentStepIdx];
        if (step && step.isTopicSelector) return;
        if (this.currentStepIdx >= this.steps.length - 1) {
          this.finishCurrentMode();
        } else {
          this.goToStep(this.currentStepIdx + 1);
        }
      });

      this.skipBtn.addEventListener('click', () => {
        if (!this.isActive || this.isSwitching) return;
        this.finishCurrentMode();
      });

      document.addEventListener('keydown', (e) => {
        if (!this.isActive) return;
        const step = this.steps[this.currentStepIdx];
        if (e.key === 'Escape') {
          e.preventDefault();
          this.finishCurrentMode();
        } else if (e.key === 'ArrowRight') {
          if (step && step.isTopicSelector) return;
          e.preventDefault();
          if (!this.isSwitching) {
            if (this.currentStepIdx >= this.steps.length - 1) this.finishCurrentMode();
            else this.goToStep(this.currentStepIdx + 1);
          }
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          if (!this.isSwitching) {
            if (this.currentStepIdx > 0) {
              this.goToStep(this.currentStepIdx - 1);
            } else if (this.openedFromHub) {
              this.returnToHubSelector();
            }
          }
        }
      });

      window.addEventListener('resize', () => {
        if (this.isActive && !this.isSwitching) {
          this.refreshCurrentSpotlight();
        }
      });
    }

    scheduleTimer(fn, delayMs) {
      const id = setTimeout(() => {
        this.stepTimers = this.stepTimers.filter((t) => t !== id);
        if (this.isActive) fn();
      }, delayMs);
      this.stepTimers.push(id);
      return id;
    }

    clearStepTimers() {
      this.stepTimers.forEach((id) => clearTimeout(id));
      this.stepTimers = [];
    }

    sendHomeCmd(payload, expectReply = false) {
      const iframe = this.resultTransition && this.resultTransition.homeIframe;
      if (!iframe || !iframe.contentWindow) {
        return Promise.resolve(null);
      }
      if (!expectReply) {
        try {
          iframe.contentWindow.postMessage({ type: 'scp-tutorial-cmd', ...payload }, MSG_ORIGIN);
        } catch (_) {}
        return Promise.resolve(null);
      }
      const reqId = `tut_${this.reqSeq++}`;
      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          this.pendingReplies.delete(reqId);
          resolve(null);
        }, 1200);
        this.pendingReplies.set(reqId, (rect) => {
          clearTimeout(timeout);
          resolve(rect);
        });
        try {
          iframe.contentWindow.postMessage({ type: 'scp-tutorial-cmd', reqId, ...payload }, MSG_ORIGIN);
        } catch (_) {
          clearTimeout(timeout);
          this.pendingReplies.delete(reqId);
          resolve(null);
        }
      });
    }

    setUnderlyingInert(inert) {
      if (this.resultTransition) {
        if (this.resultTransition.homeLayerEl) {
          this.resultTransition.homeLayerEl.inert = inert ? true : (this.resultTransition.state !== 'home');
        }
        if (this.resultTransition.playStageEl) this.resultTransition.playStageEl.inert = inert;
        if (this.resultTransition.hostEl) this.resultTransition.hostEl.inert = inert;
      }
    }

    measurePlaySelectors(selectors) {
      const list = Array.isArray(selectors) ? selectors : [selectors];
      const containerRect = this.containerEl.getBoundingClientRect();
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
      return {
        left: minL - containerRect.left,
        top: minT - containerRect.top,
        width: maxR - minL,
        height: maxB - minT,
      };
    }

    async resolveSpotRect(spot) {
      if (!spot || !spot.selectors) return null;
      if (spot.source === 'play') {
        return this.measurePlaySelectors(spot.selectors);
      }
      const rawRect = await this.sendHomeCmd({ action: 'measure', selectors: spot.selectors }, true);
      if (!rawRect) return null;
      const iframe = this.resultTransition && this.resultTransition.homeIframe;
      if (!iframe) return rawRect;
      const containerRect = this.containerEl.getBoundingClientRect();
      const iframeRect = iframe.getBoundingClientRect();
      return {
        left: rawRect.left + (iframeRect.left - containerRect.left),
        top: rawRect.top + (iframeRect.top - containerRect.top),
        width: rawRect.width,
        height: rawRect.height,
      };
    }

    applySpotlight(rect, spot) {
      const containerRect = this.containerEl.getBoundingClientRect();
      if (!rect || !spot) {
        this.lastSpotlightRect = null;
        this.overlayEl.classList.add('is-no-spot');
        this.maskCutoutEl.setAttribute('width', '0');
        this.maskCutoutEl.setAttribute('height', '0');
        this.spotRingEl.classList.remove('is-visible');
        return;
      }

      const pad = typeof spot.pad === 'number' ? spot.pad : 8;
      const x = Math.max(4, rect.left - pad);
      const y = Math.max(4, rect.top - pad);
      const w = Math.min(containerRect.width - x - 4, rect.width + pad * 2);
      const h = Math.min(containerRect.height - y - 4, rect.height + pad * 2);
      const rx = Math.min(typeof spot.radius === 'number' ? spot.radius : 12, Math.min(w, h) / 2);

      this.lastSpotlightRect = { x, y, w, h };
      this.overlayEl.classList.remove('is-no-spot');
      this.maskCutoutEl.setAttribute('x', x.toFixed(1));
      this.maskCutoutEl.setAttribute('y', y.toFixed(1));
      this.maskCutoutEl.setAttribute('width', Math.max(0, w).toFixed(1));
      this.maskCutoutEl.setAttribute('height', Math.max(0, h).toFixed(1));
      this.maskCutoutEl.setAttribute('rx', rx.toFixed(1));
      this.maskCutoutEl.setAttribute('ry', rx.toFixed(1));

      this.spotRingEl.style.left = `${x.toFixed(1)}px`;
      this.spotRingEl.style.top = `${y.toFixed(1)}px`;
      this.spotRingEl.style.width = `${Math.max(0, w).toFixed(1)}px`;
      this.spotRingEl.style.height = `${Math.max(0, h).toFixed(1)}px`;
      this.spotRingEl.style.borderRadius = `${rx.toFixed(1)}px`;
      this.spotRingEl.classList.add('is-visible');
    }

    async refreshCurrentSpotlight() {
      const step = this.steps[this.currentStepIdx];
      if (!step) return;
      const rect = await this.resolveSpotRect(step.spot);
      if (!this.isActive) return;
      this.applySpotlight(rect, step.spot);
    }

    renderStepUI(stepIdx) {
      const step = this.steps[stepIdx];
      const total = this.steps.length;
      const isLast = stepIdx === total - 1;
      const isTopicSelector = Boolean(step.isTopicSelector);

      this.badgeEl.textContent = `STEP ${stepIdx + 1} / ${total} · ${step.section}`;
      this.titleEl.textContent = step.title;
      this.bodyEl.textContent = step.body;
      this.cardEl.dataset.pos = step.pos || 'bottom';

      // Show vertical 4-button topic list ONLY on Hub Step 2
      this.topicListEl.hidden = !isTopicSelector;

      if (isTopicSelector) {
        this.prevBtn.disabled = false;
        this.prevBtn.innerHTML = `${ICONS.arrowLeft}<span>戻る</span>`;
        this.nextBtn.hidden = true;
        this.skipBtn.hidden = false;
        this.actionsEl.classList.add('is-selector-only');
      } else {
        this.actionsEl.classList.remove('is-selector-only');
        this.nextBtn.hidden = false;

        if (stepIdx <= 0 && this.openedFromHub) {
          this.prevBtn.disabled = false;
          this.prevBtn.innerHTML = `${ICONS.arrowLeft}<span>一覧へ</span>`;
        } else {
          this.prevBtn.disabled = stepIdx <= 0;
          this.prevBtn.innerHTML = `${ICONS.arrowLeft}<span>戻る</span>`;
        }

        if (isLast) {
          this.nextBtn.innerHTML = `${ICONS.close}<span>閉じる</span>`;
        } else {
          this.nextBtn.innerHTML = `<span>次へ</span>${ICONS.arrowRight}`;
        }
        this.skipBtn.hidden = isLast;
      }

      this.progSegEls.forEach((seg, i) => {
        seg.classList.toggle('is-done', i < stepIdx);
        seg.classList.toggle('is-current', i === stepIdx);
      });
    }

    async switchUnderlyingScene(targetScene) {
      this.activeScene = targetScene;
      if (targetScene === 'play') {
        if (this.resultTransition) {
          this.resultTransition.resetToPlay({ keepCurtain: false });
        }
        if (this.playDemoHooks && typeof this.playDemoHooks.enterDemoPlay === 'function') {
          this.playDemoHooks.enterDemoPlay(DEMO_QUESTION);
        }
      } else if (targetScene === 'lounge') {
        if (this.playDemoHooks && typeof this.playDemoHooks.exitDemoPlay === 'function') {
          this.playDemoHooks.exitDemoPlay();
        }
        if (this.resultTransition) {
          this.resultTransition.showHomeImmediate(1);
        }
        await this.sendHomeCmd({ action: 'openLounge', diffId: null, countVal: 10 }, true);
      } else {
        if (this.playDemoHooks && typeof this.playDemoHooks.exitDemoPlay === 'function') {
          this.playDemoHooks.exitDemoPlay();
        }
        if (this.resultTransition) {
          this.resultTransition.showHomeImmediate(1);
        }
        await this.sendHomeCmd({ action: 'reset' }, true);
      }
      this.setUnderlyingInert(true);
    }

    runStepLiveDemo(step) {
      if (!step.demo) return;

      if (step.demo === 'carousel') {
        this.scheduleTimer(() => {
          this.sendHomeCmd({ action: 'focusStage', stageId: 2, instant: false });
        }, 700);
        this.scheduleTimer(() => {
          this.sendHomeCmd({ action: 'focusStage', stageId: 1, instant: false });
        }, 1650);
      } else if (step.demo === 'openInfo') {
        this.scheduleTimer(async () => {
          await this.sendHomeCmd({ action: 'openInfo', stageId: 1 }, true);
          const cardRect = await this.resolveSpotRect({
            source: 'home',
            selectors: ['.stage-card[data-stage-id="1"]'],
          });
          if (this.isActive && this.steps[this.currentStepIdx].id === 'home-info') {
            this.applySpotlight(cardRect, { pad: 8, radius: 14 });
          }
        }, 850);
      } else if (step.demo === 'menuTabs') {
        const order = ['history', 'save', 'settings', 'stats'];
        let i = 0;
        const cycle = () => {
          if (!this.isActive || this.steps[this.currentStepIdx].id !== 'menu-tabs') return;
          this.sendHomeCmd({ action: 'selectMenuTab', tabKey: order[i % order.length] });
          i += 1;
          this.scheduleTimer(cycle, 1450);
        };
        this.scheduleTimer(cycle, 1200);
      } else if (step.demo === 'playFlip') {
        if (this.playDemoHooks && typeof this.playDemoHooks.demoCardFlip === 'function') {
          this.playDemoHooks.demoCardFlip(DEMO_QUESTION);
        }
      } else if (step.demo === 'playTimer') {
        if (this.playDemoHooks && typeof this.playDemoHooks.demoShowFullQuestion === 'function') {
          this.playDemoHooks.demoShowFullQuestion(DEMO_QUESTION);
        }
        const seq = [30, 29, 28, 27, 30];
        let k = 0;
        const tick = () => {
          if (!this.isActive || this.steps[this.currentStepIdx].id !== 'play-timer') return;
          if (this.playDemoHooks && typeof this.playDemoHooks.demoSetTimer === 'function') {
            this.playDemoHooks.demoSetTimer(seq[k % seq.length], 30);
          }
          k += 1;
          this.scheduleTimer(tick, 900);
        };
        tick();
      } else if (step.demo === 'playAnswer') {
        if (this.playDemoHooks && typeof this.playDemoHooks.demoShowFullQuestion === 'function') {
          this.playDemoHooks.demoShowFullQuestion(DEMO_QUESTION);
        }
        if (this.playDemoHooks && typeof this.playDemoHooks.demoSetTimer === 'function') {
          this.playDemoHooks.demoSetTimer(30, 30);
        }
        const chars = Array.from(DEMO_QUESTION.answer);
        let typed = '';
        chars.forEach((ch, idx) => {
          this.scheduleTimer(() => {
            typed += ch;
            if (this.playDemoHooks && typeof this.playDemoHooks.demoSetInput === 'function') {
              this.playDemoHooks.demoSetInput(typed);
            }
          }, 420 + idx * 230);
        });
        this.scheduleTimer(() => {
          if (this.playDemoHooks && typeof this.playDemoHooks.demoTriggerCorrect === 'function') {
            this.playDemoHooks.demoTriggerCorrect(DEMO_QUESTION.answer);
          }
        }, 420 + chars.length * 230 + 320);
      } else if (step.demo === 'loungeDiff') {
        this.scheduleTimer(() => {
          this.sendHomeCmd({ action: 'loungeSelect', diffId: 'normal', countVal: 10 });
        }, 550);
      } else if (step.demo === 'loungeChip') {
        this.sendHomeCmd({ action: 'loungeSelect', diffId: 'normal', countVal: 10 });
        this.scheduleTimer(() => {
          this.sendHomeCmd({ action: 'loungeSelect', diffId: 'normal', countVal: 20 });
        }, 650);
        this.scheduleTimer(() => {
          this.sendHomeCmd({ action: 'loungeSelect', diffId: 'normal', countVal: 10 });
        }, 1450);
      }
    }

    async goToStep(stepIdx, { forceSceneSync = false, skipHomeReset = false } = {}) {
      if (stepIdx < 0 || stepIdx >= this.steps.length) return;
      this.isSwitching = true;
      this.clearStepTimers();

      const prevStep = this.steps[this.currentStepIdx];
      const nextStep = this.steps[stepIdx];
      this.currentStepIdx = stepIdx;

      // Render card copy & controls immediately so there is never an empty frame
      this.renderStepUI(stepIdx);

      const prevWasMenuOpen = Boolean(prevStep && MENU_OPEN_STEP_IDS.has(prevStep.id));
      const nextNeedsMenuOpen = MENU_OPEN_STEP_IDS.has(nextStep.id);

      const sceneChanged = forceSceneSync || nextStep.scene !== this.activeScene;
      let homeAlreadyReset = skipHomeReset;
      if (sceneChanged) {
        this.applySpotlight(null, null);
        await this.switchUnderlyingScene(nextStep.scene);
        if (nextStep.scene === 'home') homeAlreadyReset = true;
      } else {
        if (prevStep && prevStep.id === 'home-info' && nextStep.id !== 'home-info') {
          await this.sendHomeCmd({ action: 'closeInfo' }, true);
        }
        if (prevWasMenuOpen && !nextNeedsMenuOpen) {
          await this.sendHomeCmd({ action: 'closeMenu' }, true);
        }
        if (nextStep.scene === 'play' && this.playDemoHooks) {
          if (typeof this.playDemoHooks.demoClearCutin === 'function') {
            this.playDemoHooks.demoClearCutin();
          }
          if (nextStep.id !== 'play-card' && typeof this.playDemoHooks.demoShowFullQuestion === 'function') {
            this.playDemoHooks.demoShowFullQuestion(DEMO_QUESTION);
          }
          if (nextStep.id !== 'play-input' && typeof this.playDemoHooks.demoSetInput === 'function') {
            this.playDemoHooks.demoSetInput('');
          }
          if (nextStep.id !== 'play-timer' && typeof this.playDemoHooks.demoSetTimer === 'function') {
            this.playDemoHooks.demoSetTimer(30, 30);
          }
        }
      }

      if (nextStep.id === 'menu-tabs') {
        await this.sendHomeCmd({ action: 'openMenu', tabKey: 'stats' }, true);
        await new Promise((r) => setTimeout(r, 90));
      } else if (
        nextStep.id === 'menu-settings-1' ||
        nextStep.id === 'menu-settings-2' ||
        nextStep.id === 'menu-settings-3'
      ) {
        if (prevWasMenuOpen && !sceneChanged) {
          await this.sendHomeCmd({ action: 'selectMenuTab', tabKey: 'settings' }, true);
        } else {
          await this.sendHomeCmd({ action: 'openMenu', tabKey: 'settings' }, true);
          await new Promise((r) => setTimeout(r, 90));
        }
      } else if (
        !homeAlreadyReset && (
          nextStep.id === 'home-stages' ||
          nextStep.id === 'home-info' ||
          nextStep.id === 'menu-btn' ||
          nextStep.id === 'lounge-entry'
        )
      ) {
        await this.sendHomeCmd({ action: 'reset' }, true);
      }

      const rect = nextStep.spot ? await this.resolveSpotRect(nextStep.spot) : null;
      if (!this.isActive) {
        this.isSwitching = false;
        return;
      }
      this.applySpotlight(rect, nextStep.spot);
      this.runStepLiveDemo(nextStep);
      this.isSwitching = false;
    }

    /**
     * Open tutorial immediately (ZERO fade on tutorial entry).
     * mode: 'hub' | 'home' | 'menu' | 'play' | 'lounge'
     */
    async open({ mode = 'hub', onPlayConfirm = null, onDone = null } = {}) {
      if (this.isActive || this.isSwitching) return;
      this.isSwitching = true;

      if (mode === 'home' || mode === 'menu' || mode === 'play' || mode === 'lounge') {
        this.markSeen(mode);
      }

      this.currentMode = mode;
      this.openedFromHub = false;
      this.onPlayConfirm = typeof onPlayConfirm === 'function' ? onPlayConfirm : null;
      this.onTutorialDone = typeof onDone === 'function' ? onDone : null;
      this.steps = this.buildStepsForMode(mode);
      this.rebuildProgressSegments();

      this.isActive = true;
      this.currentStepIdx = 0;

      // Render Step 1 UI BEFORE making overlay visible so frame 0 is never blank
      this.renderStepUI(0);
      this.applySpotlight(null, null);

      // Prepare initial underlying screen immediately without any fade
      const firstScene = this.steps[0] ? this.steps[0].scene : 'home';
      await this.switchUnderlyingScene(firstScene);

      this.overlayEl.classList.add('is-active');
      this.overlayEl.setAttribute('aria-hidden', 'false');

      await this.goToStep(0, { forceSceneSync: false, skipHomeReset: firstScene === 'home' });
      requestAnimationFrame(() => {
        if (this.nextBtn && !this.nextBtn.hidden) {
          this.nextBtn.focus({ preventScroll: true });
        } else if (this.topicBtns[0]) {
          this.topicBtns[0].focus({ preventScroll: true });
        }
      });
    }

    finishCurrentMode() {
      if (!this.isActive) return;
      const mode = this.currentMode;
      const fromHub = this.openedFromHub;
      const playConfirmCb = this.onPlayConfirm;
      const doneCb = this.onTutorialDone;

      if (mode === 'play' && !fromHub && typeof playConfirmCb === 'function') {
        // First-visit PLAY tutorial: close immediately (no fade), then start the quiz!
        this.close({ restoreScene: 'none' });
        playConfirmCb();
        return;
      }

      if (mode === 'lounge' && !fromHub) {
        // First-visit LOUNGE tutorial: close immediately (no fade) and stay on interactive Lounge
        this.close({ restoreScene: 'lounge' });
        if (typeof doneCb === 'function') doneCb();
        return;
      }

      // Hub or hub-selected tutorials: close immediately (no fade) and return to clean Home
      this.close({ restoreScene: 'home' });
      if (typeof doneCb === 'function') doneCb();
    }

    /**
     * Close tutorial immediately (ZERO fade on tutorial exit).
     * restoreScene: 'home' | 'lounge' | 'none'
     */
    close({ restoreScene = 'home' } = {}) {
      if (!this.isActive) return;
      this.clearStepTimers();
      this.isActive = false;
      this.isSwitching = false;
      this.openedFromHub = false;
      this.onPlayConfirm = null;
      this.onTutorialDone = null;

      this.overlayEl.classList.remove('is-active');
      this.overlayEl.setAttribute('aria-hidden', 'true');
      this.applySpotlight(null, null);

      if (restoreScene === 'home') {
        if (this.playDemoHooks && typeof this.playDemoHooks.exitDemoPlay === 'function') {
          this.playDemoHooks.exitDemoPlay();
        }
        this.sendHomeCmd({ action: 'reset' }, false);
        if (this.resultTransition) {
          this.resultTransition.showHomeImmediate(1);
        }
      } else if (restoreScene === 'lounge') {
        if (this.playDemoHooks && typeof this.playDemoHooks.exitDemoPlay === 'function') {
          this.playDemoHooks.exitDemoPlay();
        }
        if (this.resultTransition) {
          this.resultTransition.showHomeImmediate(1);
        }
        // Keep Lounge open in clean unselected state so user can freely pick difficulty & count
        this.sendHomeCmd({ action: 'openLounge', diffId: null, countVal: 10 }, false);
        if (window.SCPBgm) window.SCPBgm.play('lounge', { fadeMs: 480 });
      } else {
        // 'none': leave Play demo frame cleanly in place for immediate launch into real Play
        if (this.playDemoHooks && typeof this.playDemoHooks.exitDemoPlay === 'function') {
          this.playDemoHooks.exitDemoPlay();
        }
      }

      this.setUnderlyingInert(false);
    }
  }

  window.QuizTutorial = QuizTutorial;
})();
