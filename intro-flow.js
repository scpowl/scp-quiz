/* ==========================================================================
   SCP QUIZ ROYALE — INTRO FLOW CONTROLLER
   Flow: 音声オンオフ -> (1.0s Fade) -> タイトル (PlayCurtainTransition + タイトル3.flac) -> (1.0s Fade) -> ホーム
   ========================================================================== */

(() => {
  'use strict';

  const FADE_TOTAL_MS = 1000;
  const FADE_HALF_MS = 500;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  function buildSoundScreenHTML() {
    return `
      <div class="intro-sound-inner" role="region" aria-label="音声設定">
        <div class="intro-chip-row" role="radiogroup" aria-label="音声のオンオフ切り替え">
          <button id="intro-btn-sound-on" class="intro-chip-btn is-on" type="button" role="radio" aria-checked="false" aria-label="音声オン">
            <svg class="intro-chip-svg" viewBox="0 0 200 200" aria-hidden="true">
              <defs><clipPath id="introChipClipOn"><circle cx="100" cy="100" r="96" /></clipPath></defs>
              <circle class="intro-chip-body" cx="100" cy="100" r="96" />
              <g class="intro-chip-stripes" clip-path="url(#introChipClipOn)">
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(0 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(60 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(120 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(180 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(240 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(300 100 100)" />
              </g>
              <circle class="intro-chip-inner-disc" cx="100" cy="100" r="78" />
              <circle class="intro-chip-ring" cx="100" cy="100" r="71.5" fill="none" stroke-width="2.1" />
              <circle class="intro-chip-ring" cx="100" cy="100" r="63.5" fill="none" stroke-width="2.1" />
              <path class="intro-chip-icon-fill" d="M62 88.5 C62 85.8 64.2 83.6 66.9 83.6 L78.5 83.6 L97.2 69.8 C99.9 67.8 103.6 69.7 103.6 73.1 L103.6 126.9 C103.6 130.3 99.9 132.2 97.2 130.2 L78.5 116.4 L66.9 116.4 C64.2 116.4 62 114.2 62 111.5 Z" />
              <path class="intro-chip-icon-stroke" d="M114.5 86.2 A19 19 0 0 1 114.5 113.8" fill="none" stroke-width="6.5" stroke-linecap="round" />
              <path class="intro-chip-icon-stroke" d="M124.5 76.2 A32.5 32.5 0 0 1 124.5 123.8" fill="none" stroke-width="6.5" stroke-linecap="round" />
            </svg>
            <span class="intro-chip-label">ON</span>
          </button>

          <button id="intro-btn-sound-off" class="intro-chip-btn is-off active" type="button" role="radio" aria-checked="true" aria-label="音声オフ">
            <svg class="intro-chip-svg" viewBox="0 0 200 200" aria-hidden="true">
              <defs><clipPath id="introChipClipOff"><circle cx="100" cy="100" r="96" /></clipPath></defs>
              <circle class="intro-chip-body" cx="100" cy="100" r="96" />
              <g class="intro-chip-stripes" clip-path="url(#introChipClipOff)">
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(0 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(60 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(120 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(180 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(240 100 100)" />
                <polygon points="82,0 118,0 114,24 86,24" transform="rotate(300 100 100)" />
              </g>
              <circle class="intro-chip-inner-disc" cx="100" cy="100" r="78" />
              <circle class="intro-chip-ring" cx="100" cy="100" r="71.5" fill="none" stroke-width="2.1" />
              <circle class="intro-chip-ring" cx="100" cy="100" r="63.5" fill="none" stroke-width="2.1" />
              <path class="intro-chip-icon-fill" d="M62 88.5 C62 85.8 64.2 83.6 66.9 83.6 L78.5 83.6 L97.2 69.8 C99.9 67.8 103.6 69.7 103.6 73.1 L103.6 126.9 C103.6 130.3 99.9 132.2 97.2 130.2 L78.5 116.4 L66.9 116.4 C64.2 116.4 62 114.2 62 111.5 Z" />
              <path class="intro-chip-icon-stroke" d="M114.5 88.5 L136.5 110.5 M136.5 88.5 L114.5 110.5" fill="none" stroke-width="6.5" stroke-linecap="round" />
            </svg>
            <span class="intro-chip-label">OFF</span>
          </button>
        </div>

        <div class="intro-notice-go-block">
          <p class="intro-sound-notice">このゲームでは音が流れます</p>
          <button id="intro-btn-go" class="intro-go-trigger" type="button" aria-label="タイトル画面へ進む">GO</button>
        </div>
      </div>
      <footer class="intro-sound-license" aria-label="効果音ライセンス表示">
        効果音提供　オトロジック(<a class="intro-license-link" href="https://otologic.jp" target="_blank" rel="noopener noreferrer">https://otologic.jp</a>)
      </footer>
    `;
  }

  function buildTitleScreenHTML() {
    const suits = '♠ ♥ ♦ ♣ '.repeat(8).trim();
    return `
      <img class="intro-title-bg-img" src="assets/title/title-bg.webp" alt="" decoding="async" draggable="false" />
      <img class="intro-title-frame-img" src="assets/title/title-frame.webp" alt="" decoding="async" draggable="false" />
      <div class="intro-title-mobile-bg" aria-hidden="true"></div>
      <div class="intro-title-mobile-trim" aria-hidden="true">${suits}</div>
      <div id="intro-title-curtain-host" class="intro-title-curtain-host" aria-hidden="true"></div>
      <div id="intro-title-logo-wrap" class="intro-title-logo-wrap" aria-label="SCP QUIZ ROYAL">
        <img src="assets/title/title-logo.webp" alt="SCP QUIZ ROYAL" decoding="async" draggable="false" />
      </div>
      <div id="intro-tap-start" class="intro-tap-start" aria-hidden="true">TAP TO START</div>
    `;
  }

  class IntroFlowController {
    constructor({ containerEl, device, onApplySoundChoice, onEnterHome }) {
      this.containerEl = containerEl;
      this.device = device === 'mobile' ? 'mobile' : 'pc';
      this.onApplySoundChoice = typeof onApplySoundChoice === 'function' ? onApplySoundChoice : null;
      this.onEnterHome = typeof onEnterHome === 'function' ? onEnterHome : null;

      this.phase = 'inactive'; // 'inactive' | 'sound' | 'title' | 'fading'
      this.isSoundOn = false;  // Default OFF matching 音声オンオフ.html
      this.isTitleReady = false;
      this.isFading = false;
      this.fadeRaf = 0;

      // 1. Sound ON/OFF Layer
      this.soundEl = document.createElement('section');
      this.soundEl.id = 'intro-sound-screen';
      this.soundEl.className = 'intro-layer intro-sound-screen';
      this.soundEl.dataset.device = this.device;
      this.soundEl.setAttribute('aria-label', '音声オンオフ画面');
      this.soundEl.setAttribute('aria-hidden', 'true');
      this.soundEl.innerHTML = buildSoundScreenHTML();
      this.containerEl.appendChild(this.soundEl);

      // 2. Renovated Title Screen Layer
      this.titleEl = document.createElement('section');
      this.titleEl.id = 'intro-title-screen';
      this.titleEl.className = 'intro-layer intro-title-screen';
      this.titleEl.dataset.device = this.device;
      this.titleEl.setAttribute('aria-label', 'タイトル画面');
      this.titleEl.setAttribute('aria-hidden', 'true');
      this.titleEl.innerHTML = buildTitleScreenHTML();
      this.containerEl.appendChild(this.titleEl);

      // 3. Dedicated 1.00s Black Fade Veil
      this.fadeVeilEl = document.createElement('div');
      this.fadeVeilEl.id = 'intro-fade-veil';
      this.fadeVeilEl.className = 'intro-fade-veil';
      this.fadeVeilEl.setAttribute('aria-hidden', 'true');
      this.containerEl.appendChild(this.fadeVeilEl);

      // Refs
      this.btnOn = this.soundEl.querySelector('#intro-btn-sound-on');
      this.btnOff = this.soundEl.querySelector('#intro-btn-sound-off');
      this.btnGo = this.soundEl.querySelector('#intro-btn-go');
      this.titleCurtainHost = this.titleEl.querySelector('#intro-title-curtain-host');
      this.titleLogoWrap = this.titleEl.querySelector('#intro-title-logo-wrap');
      this.tapStartEl = this.titleEl.querySelector('#intro-tap-start');

      // Reuse our exact silky 60fps PlayCurtainTransition inside the Title Screen!
      this.titleCurtain = window.PlayCurtainTransition
        ? new window.PlayCurtainTransition({
            containerEl: this.titleCurtainHost,
            device: this.device,
          })
        : null;

      this._bindEvents();
      this.setSoundSelection(false);
    }

    _bindEvents() {
      this.btnOn.addEventListener('click', () => {
        if (this.phase !== 'sound' || this.isFading) return;
        this.setSoundSelection(true);
      });

      this.btnOff.addEventListener('click', () => {
        if (this.phase !== 'sound' || this.isFading) return;
        this.setSoundSelection(false);
      });

      this.btnGo.addEventListener('click', () => {
        if (this.phase !== 'sound' || this.isFading) return;
        this.confirmSoundAndEnterTitle();
      });

      this.titleEl.addEventListener('click', () => {
        if (this.phase !== 'title' || !this.isTitleReady || this.isFading) return;
        this.enterHomeFromTitle();
      });

      window.addEventListener('keydown', (e) => {
        if (this.isFading) return;
        if (this.phase === 'sound') {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            this.setSoundSelection(true);
            this.btnOn.focus();
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            this.setSoundSelection(false);
            this.btnOff.focus();
          } else if (e.key === 'Enter' || e.key === ' ') {
            if (document.activeElement !== this.btnOn && document.activeElement !== this.btnOff && document.activeElement !== this.btnGo) {
              e.preventDefault();
              this.confirmSoundAndEnterTitle();
            }
          }
        } else if (this.phase === 'title' && this.isTitleReady) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.enterHomeFromTitle();
          }
        }
      });
    }

    setSoundSelection(nextOn) {
      this.isSoundOn = Boolean(nextOn);
      this.btnOn.classList.toggle('active', this.isSoundOn);
      this.btnOn.setAttribute('aria-checked', String(this.isSoundOn));
      this.btnOff.classList.toggle('active', !this.isSoundOn);
      this.btnOff.setAttribute('aria-checked', String(!this.isSoundOn));
    }

    // Exact 1.00s (1000ms) smooth fade: 500ms fade-out to black -> swap -> 500ms fade-in
    runOneSecondFade(onMidpoint, onComplete) {
      if (this.fadeRaf) {
        cancelAnimationFrame(this.fadeRaf);
        this.fadeRaf = 0;
      }
      this.isFading = true;
      this.fadeVeilEl.classList.add('is-active');
      this.fadeVeilEl.style.opacity = '0';

      let swapped = false;
      let t0 = 0;

      const step = (now) => {
        if (!t0) t0 = now;
        const elapsed = now - t0;

        if (elapsed < FADE_HALF_MS) {
          const p = easeInOut(clamp(elapsed / FADE_HALF_MS, 0, 1));
          this.fadeVeilEl.style.opacity = p.toFixed(4);
        } else if (elapsed < FADE_TOTAL_MS) {
          if (!swapped) {
            swapped = true;
            this.fadeVeilEl.style.opacity = '1';
            if (typeof onMidpoint === 'function') onMidpoint();
          }
          const p = 1 - easeInOut(clamp((elapsed - FADE_HALF_MS) / FADE_HALF_MS, 0, 1));
          this.fadeVeilEl.style.opacity = p.toFixed(4);
        } else {
          this.fadeRaf = 0;
          this.isFading = false;
          this.fadeVeilEl.style.opacity = '0';
          this.fadeVeilEl.classList.remove('is-active');
          if (!swapped) {
            swapped = true;
            if (typeof onMidpoint === 'function') onMidpoint();
          }
          if (typeof onComplete === 'function') onComplete();
          return;
        }
        this.fadeRaf = requestAnimationFrame(step);
      };

      this.fadeRaf = requestAnimationFrame(step);
    }

    hideAll() {
      if (this.fadeRaf) {
        cancelAnimationFrame(this.fadeRaf);
        this.fadeRaf = 0;
      }
      this.isFading = false;
      this.isTitleReady = false;
      this.phase = 'inactive';
      this.fadeVeilEl.classList.remove('is-active');
      this.fadeVeilEl.style.opacity = '0';
      this.soundEl.classList.remove('is-active');
      this.soundEl.setAttribute('aria-hidden', 'true');
      this.titleEl.classList.remove('is-active', 'is-ready');
      this.titleEl.setAttribute('aria-hidden', 'true');
      this.titleLogoWrap.classList.remove('is-shown');
      this.tapStartEl.classList.remove('is-shown');
      if (this.titleCurtain) this.titleCurtain.cancel();
    }

    // Boot Step 1: Show Sound ON/OFF Screen
    showSoundScreen() {
      this.hideAll();
      this.phase = 'sound';
      // Stay strictly silent on the Sound ON/OFF choice screen until player clicks GO!
      if (window.SCPBgm) window.SCPBgm.stop(120);
      this.soundEl.classList.add('is-active');
      this.soundEl.setAttribute('aria-hidden', 'false');
      this.setSoundSelection(false);
    }

    // Transition 1: Sound ON/OFF -> (1.0s Fade) -> Title Screen
    confirmSoundAndEnterTitle() {
      if (this.isFading) return;
      const chosenSound = this.isSoundOn;

      // Apply chosen sound setting immediately inside user click gesture & unlock audio!
      if (this.onApplySoundChoice) {
        this.onApplySoundChoice(chosenSound);
      }
      if (window.SCPBgm) {
        window.SCPBgm.setEnabled(chosenSound);
        if (chosenSound) {
          window.SCPBgm.play('title', { restart: true, fadeMs: 650 });
        } else {
          window.SCPBgm.stop(100);
        }
      }

      this.phase = 'fading';
      this.runOneSecondFade(
        () => {
          // Midpoint (500ms, full black): swap Sound screen -> Title screen with curtain closed!
          this.soundEl.classList.remove('is-active');
          this.soundEl.setAttribute('aria-hidden', 'true');
          this._prepareTitleClosed();
        },
        () => {
          // Fade-in finished (1000ms): smoothly part the velvet theater curtain!
          this._runTitleCurtainReveal();
        }
      );
    }

    // Direct jump to Title screen (e.g. ?screen=title)
    showTitleImmediate() {
      this.hideAll();
      this._prepareTitleClosed();
      if (window.SCPBgm) {
        window.SCPBgm.play('title', { restart: true, fadeMs: 420 });
      }
      requestAnimationFrame(() => this._runTitleCurtainReveal());
    }

    _prepareTitleClosed() {
      this.phase = 'title';
      this.isTitleReady = false;
      this.titleEl.classList.add('is-active');
      this.titleEl.classList.remove('is-ready');
      this.titleEl.setAttribute('aria-hidden', 'false');
      this.titleLogoWrap.classList.remove('is-shown');
      this.tapStartEl.classList.remove('is-shown');
      if (this.titleCurtain) {
        this.titleCurtain.holdClosed();
      }
    }

    _runTitleCurtainReveal() {
      const revealLogo = () => {
        this.titleLogoWrap.classList.remove('is-shown');
        this.tapStartEl.classList.remove('is-shown');
        void this.titleLogoWrap.offsetWidth;
        this.titleLogoWrap.classList.add('is-shown');
        this.tapStartEl.classList.add('is-shown');
      };

      const markReady = () => {
        if (this.phase !== 'title') return;
        this.isTitleReady = true;
        this.titleEl.classList.add('is-ready');
      };

      if (this.titleCurtain) {
        // Trigger 0.48s logo pop-in at 65% open (~878ms of 1350ms) so logo lands at 100% scale RIGHT as curtains clear!
        this.titleCurtain.openOnly({
          durationMs: 1350,
          logoCueRatio: 0.65,
          onLogoCue: () => {
            revealLogo();
            markReady();
          },
          onOpenComplete: () => {
            markReady();
          },
        });
      } else {
        revealLogo();
        markReady();
      }
    }

    // Transition 2: Title Screen -> (1.0s Fade) -> Home Screen
    enterHomeFromTitle() {
      if (this.isFading) return;
      this.phase = 'fading';
      this.isTitleReady = false;
      this.titleEl.classList.remove('is-ready');

      this.runOneSecondFade(
        () => {
          // Midpoint (500ms, full black): hide Title screen & reveal Home screen + Home BGM!
          this.titleEl.classList.remove('is-active', 'is-ready');
          this.titleEl.setAttribute('aria-hidden', 'true');
          this.titleLogoWrap.classList.remove('is-shown');
          this.tapStartEl.classList.remove('is-shown');
          if (this.titleCurtain) this.titleCurtain.cancel();
          this.phase = 'inactive';
          if (this.onEnterHome) this.onEnterHome({ phase: 'midpoint' });
        },
        () => {
          if (this.onEnterHome) this.onEnterHome({ phase: 'complete' });
        }
      );
    }

    getState() {
      return {
        phase: this.phase,
        isSoundOn: this.isSoundOn,
        isTitleReady: this.isTitleReady,
        isFading: this.isFading,
      };
    }
  }

  window.IntroFlowController = IntroFlowController;
})();
