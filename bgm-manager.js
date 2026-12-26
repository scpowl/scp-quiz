/* ==========================================================================
   SCP QUIZ ROYALE — UNIFIED BGM MANAGER
   - Manages all game BGM tracks (FLAC / MP3) with smooth crossfades,
     3-second silence gap before each loop, calm-play-music override toggle,
     browser autoplay-policy unlock, pause ducking, tab-visibility handling,
     and instant sync with Side Menu settings.
   ========================================================================== */

(() => {
  'use strict';

  const SETTINGS_STORAGE_KEY = 'scp_quiz_settings_v1';
  const LOOP_GAP_MS = 3000;

  const TRACK_SPECS = Object.freeze({
    title:       { file: 'タイトル3.mp3',          volume: 0.44, loop: true },
    home:        { file: 'track_04.mp3',          volume: 0.42, loop: true },
    lounge:      { file: 'ラウンジ曲.mp3',         volume: 0.40, loop: true },
    play_normal: { file: '通常play.mp3',          volume: 0.40, loop: true },
    play_calm:   { file: '穏やかな通常play.mp3',    volume: 0.40, loop: true },
    play_hard:   { file: 'arrange_09.mp3',        volume: 0.40, loop: true },
    play_stage5: { file: 'arrange_15.mp3',        volume: 0.42, loop: true },
    win:         { file: 'win2.mp3',              volume: 0.45, loop: true },
    lose:        { file: 'los曲1.mp3',            volume: 0.45, loop: true },
    warning:     { file: 'warning3.mp3',          volume: 0.48, loop: true },
  });

  const SFX_SPECS = Object.freeze({
    correct:            { file: 'correct.mp3',            volume: 0.72 },
    wrong:              { file: 'wrong.mp3',              volume: 0.72 },
    pass:               { file: 'pass.mp3',               volume: 0.78 },
    tap:                { file: 'tap.mp3',                volume: 0.52, voices: 3 },
    stage5_flame:       { file: 'stage5-flame.mp3',       volume: 0.80 },
    stage5_flame_burst: { file: 'stage5-flame-short.mp3', volume: 0.82 },
    stage5_impact:      { file: 'stage5-impact.mp3',      volume: 0.90 },
  });

  const TAP_TARGET_SELECTOR = [
    'button:not(:disabled)',
    'a[href]',
    '[role="button"]:not([aria-disabled="true"])',
    '[role="tab"]',
    'input[type="checkbox"]:not(:disabled)',
    'input[type="radio"]:not(:disabled)',
    'label.setting-row',
    'label.lounge-card-btn',
    'label.lounge-chip-btn',
    '.lounge-card',
    '.lounge-chip',
    '.intro-title-screen',
  ].join(', ');

  function bindGlobalTapSfx(playTapFn) {
    let lastTapTs = 0;
    document.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      const target = e.target && e.target.closest ? e.target.closest(TAP_TARGET_SELECTOR) : null;
      if (!target) return;
      if (target.disabled || target.getAttribute('aria-disabled') === 'true') return;

      // Skip PASS button (dedicated pass.mp3 plays immediately)
      if (target.id === 'btn-pass-question') return;

      // Skip Submit button when submitting a non-empty answer (correct/wrong SFX plays immediately)
      if (target.id === 'btn-submit-answer') {
        const inputEl = document.getElementById('quiz-input');
        if (inputEl && inputEl.value.trim().length > 0) return;
      }

      // Skip tapping inactive/unready Title screen
      if (target.classList.contains('intro-title-screen')) {
        if (target.getAttribute('aria-hidden') === 'true') return;
        const tapHint = target.querySelector('#intro-tap-start');
        if (tapHint && !tapHint.classList.contains('is-visible')) return;
      }

      // Sound Gate screen: never play tap on OFF selection or GO while OFF is selected
      if (target.id === 'intro-btn-sound-off') return;
      if (target.id === 'intro-btn-go') {
        const onBtn = document.getElementById('intro-btn-sound-on');
        if (onBtn && !onBtn.classList.contains('active')) return;
      }

      // Settings Sound switch: skip tap when turning sound OFF
      if (target.id === 'setting-sound' && !target.checked) return;
      if (target.matches && target.matches('label.setting-row[for="setting-sound"]')) {
        const cb = document.getElementById('setting-sound');
        if (cb && cb.checked) return;
      }

      const now = performance.now();
      if (now - lastTapTs < 85) return;
      lastTapTs = now;

      const forcePreview =
        target.id === 'intro-btn-sound-on' ||
        (target.id === 'intro-btn-go' && Boolean(document.getElementById('intro-btn-sound-on')?.classList.contains('active')));
      playTapFn(forcePreview);
    }, true);
  }

  const PLAY_TRACK_KEYS = new Set(['play_normal', 'play_calm', 'play_hard', 'play_stage5']);

  function readBgmSettings() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            soundEnabled: parsed.soundEnabled !== false,
            calmPlayMusic: Boolean(parsed.calmPlayMusic),
          };
        }
      }
    } catch (_) {}
    return { soundEnabled: true, calmPlayMusic: false };
  }

  function resolveBgmUrl(filename) {
    // Self-contained inside release/bgm/ for direct GitHub Pages upload
    return `./bgm/${encodeURIComponent(filename)}`;
  }

  function resolveSfxUrl(filename) {
    return `./sfx/${encodeURIComponent(filename)}`;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  class BgmManager {
    constructor() {
      const initSettings = readBgmSettings();
      this.enabled = initSettings.soundEnabled;
      this.calmPlayMusic = initSettings.calmPlayMusic;
      this.ducked = false;
      this.desiredTrack = null;
      this.currentTrack = null;
      this.activeAudio = null;
      this.lastPlayContext = null; // { kind: 'stage', stageId } | { kind: 'lounge', difficulty }
      this.fadingAudios = new Set();
      this.audioPool = new Map();
      this.sfxPool = new Map();
      this.sfxVoiceIdx = new Map();
      this.pendingUnlock = false;
      this.fadeRafs = new WeakMap();
      this.loopGapTimer = 0;
      this.waitingLoopGap = false;
      this.loopGapTrack = null;

      this._onGesture = () => this.unlock();
      window.addEventListener('pointerdown', this._onGesture, { capture: true, passive: true });
      window.addEventListener('keydown', this._onGesture, { capture: true, passive: true });
      window.addEventListener('touchstart', this._onGesture, { capture: true, passive: true });

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this._pauseAllImmediate();
        } else if (this.enabled && this.desiredTrack) {
          this._ensurePlaying(this.desiredTrack, { restart: false, fadeMs: 260 });
        }
      });

      window.addEventListener('storage', (e) => {
        if (e.key === SETTINGS_STORAGE_KEY) {
          const next = readBgmSettings();
          this.setEnabled(next.soundEnabled);
          this.setCalmPlayMusic(next.calmPlayMusic);
        }
      });
    }

    _clearLoopGapTimer() {
      if (this.loopGapTimer) {
        clearTimeout(this.loopGapTimer);
        this.loopGapTimer = 0;
      }
      this.waitingLoopGap = false;
      this.loopGapTrack = null;
    }

    _handleTrackEnded(trackKey, audio) {
      const spec = TRACK_SPECS[trackKey];
      if (!spec || spec.loop === false) return;
      if (this.activeAudio !== audio || this.currentTrack !== trackKey) return;
      if (!this.enabled || document.hidden) return;

      this._clearLoopGapTimer();
      this.waitingLoopGap = true;
      this.loopGapTrack = trackKey;
      this.loopGapTimer = setTimeout(() => {
        this.loopGapTimer = 0;
        const stillSame = this.waitingLoopGap && this.loopGapTrack === trackKey;
        this.waitingLoopGap = false;
        this.loopGapTrack = null;
        if (!stillSame || !this.enabled || document.hidden) return;
        if (this.activeAudio !== audio || this.currentTrack !== trackKey) return;

        try { audio.currentTime = 0; } catch (_) {}
        audio.volume = 0;
        const targetVol = this._targetVolumeFor(trackKey);
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (this.activeAudio === audio && this.enabled && !document.hidden) {
                this.pendingUnlock = false;
                this._fadeVolume(audio, targetVol, 180);
              } else {
                try { audio.pause(); } catch (_) {}
              }
            })
            .catch(() => {
              this.pendingUnlock = true;
            });
        } else {
          this.pendingUnlock = false;
          this._fadeVolume(audio, targetVol, 180);
        }
      }, LOOP_GAP_MS);
    }

    _releaseAudio(audio) {
      if (!audio) return;
      this._cancelFade(audio);
      try { audio.pause(); } catch (_) {}
      try {
        audio.removeAttribute('src');
        audio.load();
      } catch (_) {}
      this.fadingAudios.delete(audio);
    }

    _createAudio(trackKey) {
      const spec = TRACK_SPECS[trackKey];
      if (!spec) return null;
      const audio = new Audio(resolveBgmUrl(spec.file));
      // Disable native instant looping so the 'ended' event enforces the 3-second loop gap!
      audio.loop = false;
      audio.preload = 'auto';
      audio.volume = 0;
      audio.dataset.bgmTrack = trackKey;
      audio.addEventListener('ended', () => this._handleTrackEnded(trackKey, audio));
      return audio;
    }

    _targetVolumeFor(trackKey) {
      const spec = TRACK_SPECS[trackKey];
      if (!spec || !this.enabled) return 0;
      return clamp(spec.volume * (this.ducked ? 0.32 : 1.0), 0, 1);
    }

    _cancelFade(audio) {
      if (!audio) return;
      const raf = this.fadeRafs.get(audio);
      if (raf) {
        cancelAnimationFrame(raf);
        this.fadeRafs.delete(audio);
      }
    }

    _fadeVolume(audio, toVol, durationMs, onDone) {
      if (!audio) {
        if (typeof onDone === 'function') onDone();
        return;
      }
      this._cancelFade(audio);
      const target = clamp(toVol, 0, 1);
      const startVol = clamp(audio.volume, 0, 1);
      if (durationMs <= 16 || Math.abs(target - startVol) < 0.005) {
        audio.volume = target;
        if (typeof onDone === 'function') onDone();
        return;
      }
      const t0 = performance.now();
      const tick = (now) => {
        const p = clamp((now - t0) / durationMs, 0, 1);
        audio.volume = clamp(startVol + (target - startVol) * p, 0, 1);
        if (p >= 1) {
          this.fadeRafs.delete(audio);
          if (typeof onDone === 'function') onDone();
          return;
        }
        this.fadeRafs.set(audio, requestAnimationFrame(tick));
      };
      this.fadeRafs.set(audio, requestAnimationFrame(tick));
    }

    _fadeOutAndStop(audio, fadeMs) {
      if (!audio) return;
      this.fadingAudios.add(audio);
      this._fadeVolume(audio, 0, fadeMs, () => {
        if (audio !== this.activeAudio) {
          this._releaseAudio(audio);
        } else {
          this.fadingAudios.delete(audio);
        }
      });
    }

    _pauseAllImmediate() {
      this._clearLoopGapTimer();
      this.fadingAudios.forEach((audio) => {
        if (audio !== this.activeAudio) this._releaseAudio(audio);
      });
      this.fadingAudios.clear();
      if (this.activeAudio) {
        this._cancelFade(this.activeAudio);
        try { this.activeAudio.pause(); } catch (_) {}
      }
    }

    _ensurePlaying(trackKey, { restart = false, fadeMs = 420 } = {}) {
      const spec = TRACK_SPECS[trackKey];
      if (!spec) return false;
      if (!this.enabled || document.hidden) {
        return false;
      }

      const prevAudio = this.activeAudio;
      const isSameTrack = this.currentTrack === trackKey && Boolean(prevAudio);

      // Preserve an active 3-second loop silence gap if the same track is re-requested without restart
      if (isSameTrack && !restart && this.waitingLoopGap && this.loopGapTrack === trackKey) {
        return true;
      }

      this._clearLoopGapTimer();

      const nextAudio = isSameTrack ? prevAudio : this._createAudio(trackKey);
      if (!nextAudio) return false;

      if (prevAudio && prevAudio !== nextAudio) {
        this._fadeOutAndStop(prevAudio, Math.min(fadeMs, 380));
      }

      this.currentTrack = trackKey;
      this.activeAudio = nextAudio;
      this.fadingAudios.delete(nextAudio);
      nextAudio.loop = false;

      if (restart || nextAudio.ended) {
        try { nextAudio.currentTime = 0; } catch (_) {}
      }

      const targetVol = this._targetVolumeFor(trackKey);

      if (isSameTrack && !restart && !nextAudio.paused) {
        this._fadeVolume(nextAudio, targetVol, 200);
        this.pendingUnlock = false;
        return true;
      }

      if (nextAudio.paused) {
        nextAudio.volume = 0;
      }

      const playPromise = nextAudio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (this.activeAudio === nextAudio && this.enabled && !document.hidden) {
              this.pendingUnlock = false;
              this._fadeVolume(nextAudio, this._targetVolumeFor(trackKey), fadeMs);
            } else {
              try { nextAudio.pause(); } catch (_) {}
            }
          })
          .catch(() => {
            // Browser blocked autoplay until first user gesture
            this.pendingUnlock = true;
          });
      } else {
        this.pendingUnlock = false;
        this._fadeVolume(nextAudio, targetVol, fadeMs);
      }
      return true;
    }

    play(trackKey, opts = {}) {
      if (!TRACK_SPECS[trackKey]) return false;
      if (!PLAY_TRACK_KEYS.has(trackKey) && !(opts && opts._fromPlayContext)) {
        this.lastPlayContext = null;
      }
      this.desiredTrack = trackKey;
      if (!this.enabled) {
        this._pauseAllImmediate();
        return false;
      }
      if (trackKey === 'warning') {
        this.preloadSfx(['stage5_flame', 'stage5_flame_burst', 'stage5_impact']);
      } else if (PLAY_TRACK_KEYS.has(trackKey)) {
        this.preloadSfx(['correct', 'wrong', 'pass', 'tap']);
      } else {
        this.preloadSfx(['tap']);
      }
      return this._ensurePlaying(trackKey, opts);
    }

    _resolveStageTrackKey(stageId) {
      if (this.calmPlayMusic) return 'play_calm';
      const id = Number(stageId) || 1;
      if (id >= 4) return 'play_stage5';
      if (id >= 3) return 'play_hard';
      return 'play_normal';
    }

    _resolveLoungePlayTrackKey() {
      return this.calmPlayMusic ? 'play_calm' : 'lounge';
    }

    playForStage(stageId, opts = {}) {
      this.lastPlayContext = { kind: 'stage', stageId: Number(stageId) || 1 };
      return this.play(this._resolveStageTrackKey(stageId), { ...opts, _fromPlayContext: true });
    }

    playForLounge(difficulty, opts = {}) {
      this.lastPlayContext = { kind: 'lounge', difficulty: String(difficulty || 'easy').toLowerCase() };
      return this.play(this._resolveLoungePlayTrackKey(), { ...opts, _fromPlayContext: true });
    }

    stop(fadeMs = 280) {
      this._clearLoopGapTimer();
      this.desiredTrack = null;
      this.currentTrack = null;
      this.lastPlayContext = null;
      const active = this.activeAudio;
      this.activeAudio = null;
      if (active) this._fadeOutAndStop(active, fadeMs);
    }

    setEnabled(enabled) {
      const next = Boolean(enabled);
      if (this.enabled === next) return;
      this.enabled = next;
      if (!this.enabled) {
        this.pendingUnlock = false;
        this._pauseAllImmediate();
      } else if (this.desiredTrack && !document.hidden) {
        this._ensurePlaying(this.desiredTrack, { restart: false, fadeMs: 280 });
      }
    }

    setCalmPlayMusic(enabled) {
      const next = Boolean(enabled);
      if (this.calmPlayMusic === next) return;
      this.calmPlayMusic = next;
      // If currently playing a quiz track, switch smoothly to reflect the new setting!
      if (this.lastPlayContext && this.desiredTrack) {
        if (this.lastPlayContext.kind === 'stage') {
          this.playForStage(this.lastPlayContext.stageId, { fadeMs: 420 });
        } else if (this.lastPlayContext.kind === 'lounge') {
          this.playForLounge(this.lastPlayContext.difficulty, { fadeMs: 420 });
        }
      }
    }

    setDucked(ducked) {
      const next = Boolean(ducked);
      if (this.ducked === next) return;
      this.ducked = next;
      if (this.activeAudio && this.currentTrack && this.enabled && !this.activeAudio.paused) {
        this._fadeVolume(this.activeAudio, this._targetVolumeFor(this.currentTrack), 220);
      }
    }

    preloadSfx(keys = Object.keys(SFX_SPECS)) {
      keys.forEach((k) => {
        const spec = SFX_SPECS[k];
        if (!spec || this.sfxPool.has(k)) return;
        const count = Math.max(1, spec.voices || 1);
        const voices = [];
        for (let i = 0; i < count; i++) {
          const audio = new Audio(resolveSfxUrl(spec.file));
          audio.preload = 'auto';
          voices.push(audio);
        }
        this.sfxPool.set(k, voices);
        this.sfxVoiceIdx.set(k, 0);
      });
    }

    playSfx(sfxKey, opts = {}) {
      if ((!this.enabled && !(opts && opts.force)) || document.hidden) return;
      const spec = SFX_SPECS[sfxKey];
      if (!spec) return;
      try {
        let voices = this.sfxPool.get(sfxKey);
        if (!voices) {
          this.preloadSfx([sfxKey]);
          voices = this.sfxPool.get(sfxKey);
        }
        if (!voices || voices.length === 0) return;
        const idx = (this.sfxVoiceIdx.get(sfxKey) || 0) % voices.length;
        this.sfxVoiceIdx.set(sfxKey, (idx + 1) % voices.length);
        const audio = voices[idx];
        audio.volume = spec.volume;
        audio.currentTime = 0;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
      } catch (_) {}
    }

    unlock() {
      if (!this.enabled || !this.desiredTrack || document.hidden) return;
      if (this.waitingLoopGap && this.loopGapTrack === this.desiredTrack) return;
      const active = this.activeAudio;
      if (this.pendingUnlock || !active || active.paused || this.currentTrack !== this.desiredTrack) {
        this._ensurePlaying(this.desiredTrack, { restart: false, fadeMs: 320 });
      }
    }

    getState() {
      return {
        enabled: this.enabled,
        calmPlayMusic: this.calmPlayMusic,
        ducked: this.ducked,
        desiredTrack: this.desiredTrack,
        currentTrack: this.currentTrack,
        playing: Boolean(this.activeAudio && !this.activeAudio.paused),
        pendingUnlock: this.pendingUnlock,
        loopGapMs: LOOP_GAP_MS,
        waitingLoopGap: this.waitingLoopGap,
        activeSrc: this.activeAudio ? this.activeAudio.src : null,
        tracks: Object.fromEntries(
          Object.entries(TRACK_SPECS).map(([k, v]) => [k, resolveBgmUrl(v.file)])
        ),
      };
    }
  }

  // Only instantiate the BGM manager automatically in the top-level window
  // (embedded iframes delegate BGM cleanly to the parent shell via postMessage)
  const isEmbedded = (() => {
    try {
      return window.parent !== window;
    } catch (_) {
      return true;
    }
  })();

  if (!isEmbedded) {
    window.SCPBgm = new BgmManager();
    window.SCPBgm.preloadSfx(['tap']);
    bindGlobalTapSfx((forcePreview) => {
      window.SCPBgm.playSfx('tap', forcePreview ? { force: true } : undefined);
    });
  } else {
    // Embedded child proxy: forwards BGM commands & audio-unlock gestures to parent shell
    window.SCPBgm = {
      play(trackKey, opts) {
        try { window.parent.postMessage({ type: 'scp-bgm-play', track: trackKey, opts: opts || {} }, '*'); } catch (_) {}
      },
      stop(fadeMs) {
        try { window.parent.postMessage({ type: 'scp-bgm-stop', fadeMs }, '*'); } catch (_) {}
      },
      playSfx(sfxKey) {
        try { window.parent.postMessage({ type: 'scp-sfx-play', key: sfxKey }, '*'); } catch (_) {}
      },
      unlock() {
        try { window.parent.postMessage({ type: 'scp-audio-unlock' }, '*'); } catch (_) {}
      },
      setEnabled() {},
      setCalmPlayMusic() {},
      setDucked() {},
      getState() { return { delegatedToParent: true }; },
    };

    bindGlobalTapSfx(() => {
      window.SCPBgm.playSfx('tap');
    });

    const forwardUnlock = () => {
      try { window.parent.postMessage({ type: 'scp-audio-unlock' }, '*'); } catch (_) {}
    };
    window.addEventListener('pointerdown', forwardUnlock, { capture: true, passive: true });
    window.addEventListener('keydown', forwardUnlock, { capture: true, passive: true });
    window.addEventListener('touchstart', forwardUnlock, { capture: true, passive: true });
  }
})();
