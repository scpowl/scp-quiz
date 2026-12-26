/* ==========================================================================
   SCP QUIZ ROYALE — STAGE 5「オール・イン: ジョーカー」10.0s 13-FRAME BOSS UNLOCK ENGINE
   Faithfully implements every frame of STAGE5_出現演出_コーディングエージェント用指示書:
     Pre-roll (-1.1s..0.0s): WARNING! caution tapes & red peripheral alarm
     01 00.0s warning_release_scroll_stage4   : Tapes tear L/R + fast scroll to Stage 4 + occult purple/crimson aura
     02 01.5s magic_circle_first_flames       : Pentagonal gold-purple magic circle + first flames ignite
     03 02.5s five_flames_vortex              : 5 vertex flames + crimson-gold-violet vortex + suit sparks (♠♥♦♣)
     04 03.8s energy_orb_compression          : Critical energy orb + concentric rings + purple lightning (1s tame)
     05 04.8s fire_pillar_lightning_burst     : Vertical fire pillar + purple lightning + flying golden cards + shake
     06 05.8s joker_silhouette_emerge         : Flames part + backlit Joker silhouette with glowing white eyes
     07 06.6s joker_boss_cutin                : Full-color Joker Boss pose + purple ring + BOSS INTRO banner
     08 07.5s cutin_dissolve_frame_appear     : Banner dissolves into gold particles + glowing card frame + green return
     09 08.0s vortex_suction_into_slot        : Joker & flames sucked into purple-gold whirlpool inside card frame
     10 08.4s singularity_card_materialize    : Singularity vortex inside frame + translucent Stage 5 card UI emerges
     11 08.8s card_slam_impact_flash          : Card slam scale(1.18->1) + vertical flash + purple lightning + shake
     12 09.3s shockwave_ring_expand           : Expanding violet-gold shockwave ring + electric border arcs
     13 10.0s stage5_unlock_complete          : Clean casino emerald green + 5th gold dot + input unlocked + persisted
   ========================================================================== */
(function (global) {
  'use strict';

  const PHASES = [
    { name: 'warning_release_scroll_stage4', t: 0.0 },
    { name: 'magic_circle_first_flames',     t: 1.5 },
    { name: 'five_flames_vortex',            t: 2.5 },
    { name: 'energy_orb_compression',        t: 3.8 },
    { name: 'fire_pillar_lightning_burst',   t: 4.8 },
    { name: 'joker_silhouette_emerge',       t: 5.8 },
    { name: 'joker_boss_cutin',              t: 6.6 },
    { name: 'cutin_dissolve_frame_appear',   t: 7.5 },
    { name: 'vortex_suction_into_slot',      t: 8.0 },
    { name: 'singularity_card_materialize',  t: 8.4 },
    { name: 'card_slam_impact_flash',        t: 8.8 },
    { name: 'shockwave_ring_expand',         t: 9.3 },
    { name: 'stage5_unlock_complete',        t: 10.0 },
  ];

  const TOTAL_DURATION = 10.0;
  const PREROLL_DURATION = 1.15;
  const SETTINGS_KEY = 'scp_quiz_settings_v1';
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RUNE_CHARS = '❖✧✦◇◈⬡⟐⟡⊕⊗☉☽★☆♦♠♣♥';

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function easeInCubic(t) { const c = clamp(t, 0, 1); return c * c * c; }
  function easeInOutQuad(t) { const c = clamp(t, 0, 1); return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2; }

  // Deterministic pseudo-RNG for crisp reproducible particle layouts
  function createRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function isSoundEnabled() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return true;
      const parsed = JSON.parse(raw);
      return parsed.soundEnabled !== false;
    } catch (_) {
      return true;
    }
  }

  // Optional procedural Web Audio SFX (zero external audio files needed; respects sound ON/OFF)
  let sfxCtx = null;
  function playUnlockSfx(kind) {
    if (!isSoundEnabled()) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!sfxCtx) sfxCtx = new AC();
      if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
      const now = sfxCtx.currentTime;
      const tone = (freq, endFreq, startOff, dur, gainPeak, type) => {
        const osc = sfxCtx.createOscillator();
        const g = sfxCtx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now + startOff);
        if (endFreq && endFreq !== freq) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + startOff + dur);
        }
        g.gain.setValueAtTime(0.0001, now + startOff);
        g.gain.exponentialRampToValueAtTime(gainPeak, now + startOff + Math.min(0.03, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, now + startOff + dur);
        osc.connect(g);
        g.connect(sfxCtx.destination);
        osc.start(now + startOff);
        osc.stop(now + startOff + dur + 0.03);
      };

      if (kind === 'alarm') {
        tone(440, 392, 0.0, 0.22, 0.05, 'sawtooth');
        tone(440, 392, 0.34, 0.22, 0.05, 'sawtooth');
      } else if (kind === 'magic') {
        tone(220, 440, 0.0, 0.45, 0.045, 'triangle');
        tone(330, 660, 0.12, 0.45, 0.035, 'sine');
      } else if (kind === 'charge') {
        tone(140, 520, 0.0, 0.9, 0.055, 'sawtooth');
        tone(280, 880, 0.1, 0.8, 0.035, 'triangle');
      } else if (kind === 'burst') {
        tone(180, 42, 0.0, 0.55, 0.11, 'sawtooth');
        tone(880, 120, 0.0, 0.32, 0.06, 'square');
      } else if (kind === 'cutin') {
        tone(293.66, 293.66, 0.0, 0.55, 0.06, 'sawtooth');
        tone(349.23, 349.23, 0.04, 0.55, 0.055, 'triangle');
        tone(440.0, 440.0, 0.08, 0.65, 0.06, 'triangle');
      } else if (kind === 'suction') {
        tone(680, 130, 0.0, 0.42, 0.055, 'sine');
      } else if (kind === 'slam') {
        tone(145, 34, 0.0, 0.48, 0.12, 'sawtooth');
        tone(523.25, 1046.5, 0.04, 0.55, 0.065, 'triangle');
      }
    } catch (_) {}
  }

  // =========================================================================
  // Procedural 2D Canvas Drawing Primitives
  // =========================================================================
  function drawLightningBolt(ctx, x1, y1, x2, y2, depth, jitter, rng, width, coreColor, glowColor) {
    const pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
    let cur = pts;
    let disp = jitter;
    for (let d = 0; d < depth; d++) {
      const next = [cur[0]];
      for (let i = 0; i < cur.length - 1; i++) {
        const a = cur[i], b = cur[i + 1];
        const mx = (a.x + b.x) * 0.5 + (rng() - 0.5) * disp;
        const my = (a.y + b.y) * 0.5 + (rng() - 0.5) * disp;
        next.push({ x: mx, y: my }, b);
      }
      cur = next;
      disp *= 0.54;
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Outer purple glow
    ctx.beginPath();
    cur.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = width * 3.4;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 18;
    ctx.stroke();
    // Crisp incandescent white-violet core
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = width;
    ctx.shadowBlur = 6;
    ctx.stroke();
    ctx.restore();
  }

  function drawFlame(ctx, x, y, radius, time, alpha, seed) {
    if (alpha <= 0.01 || radius <= 1) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(alpha, 0, 1);

    const sway = Math.sin(time * 13 + seed * 4.1) * radius * 0.16;
    const tall = radius * (2.15 + Math.sin(time * 17 + seed) * 0.18);

    // Outer crimson-orange glow halo
    const halo = ctx.createRadialGradient(x, y - radius * 0.25, radius * 0.1, x, y - radius * 0.25, radius * 1.8);
    halo.addColorStop(0, 'rgba(255, 196, 70, 0.72)');
    halo.addColorStop(0.45, 'rgba(235, 62, 18, 0.45)');
    halo.addColorStop(1, 'rgba(180, 14, 14, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y - radius * 0.25, radius * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Outer teardrop flame tongue
    const g1 = ctx.createLinearGradient(x, y + radius * 0.55, x + sway, y - tall);
    g1.addColorStop(0, '#ff4d12');
    g1.addColorStop(0.55, '#ff9c24');
    g1.addColorStop(1, 'rgba(255, 224, 120, 0.12)');
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.moveTo(x, y + radius * 0.6);
    ctx.bezierCurveTo(x - radius * 1.05, y + radius * 0.18, x - radius * 0.85, y - tall * 0.45, x + sway, y - tall);
    ctx.bezierCurveTo(x + radius * 0.85, y - tall * 0.45, x + radius * 1.05, y + radius * 0.18, x, y + radius * 0.6);
    ctx.closePath();
    ctx.fill();

    // Incandescent white-gold inner core
    const g2 = ctx.createLinearGradient(x, y + radius * 0.35, x + sway * 0.5, y - tall * 0.62);
    g2.addColorStop(0, '#fffce0');
    g2.addColorStop(0.6, '#ffe26a');
    g2.addColorStop(1, 'rgba(255, 180, 40, 0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.moveTo(x, y + radius * 0.38);
    ctx.bezierCurveTo(x - radius * 0.52, y + radius * 0.08, x - radius * 0.42, y - tall * 0.28, x + sway * 0.5, y - tall * 0.65);
    ctx.bezierCurveTo(x + radius * 0.42, y - tall * 0.28, x + radius * 0.52, y + radius * 0.08, x, y + radius * 0.38);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawMagicCircle(ctx, cx, cy, R, rot, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = clamp(alpha, 0, 1);

    // Subtle dark purple inner void mist
    const mist = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R * 1.08);
    mist.addColorStop(0, 'rgba(128, 36, 188, 0.42)');
    mist.addColorStop(0.55, 'rgba(72, 18, 108, 0.28)');
    mist.addColorStop(1, 'rgba(24, 6, 38, 0)');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(244, 206, 118, 0.88)';
    ctx.shadowColor = 'rgba(210, 128, 255, 0.72)';
    ctx.shadowBlur = 12;

    // Double outer arcane ring
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.88, 0, Math.PI * 2); ctx.stroke();

    // Runic glyphs along outer ring band
    ctx.font = `700 ${Math.max(8, Math.round(R * 0.085))}px Georgia, serif`;
    ctx.fillStyle = 'rgba(248, 218, 142, 0.78)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const runeCount = 24;
    for (let i = 0; i < runeCount; i++) {
      const ang = (i / runeCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillText(RUNE_CHARS[i % RUNE_CHARS.length], 0, -R * 0.94);
      ctx.restore();
    }

    // 5 pentagonal vertices (top = -PI/2)
    const verts = [];
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      verts.push({ x: Math.cos(a) * R * 0.84, y: Math.sin(a) * R * 0.84 });
    }

    // Pentagon perimeter
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    verts.forEach((v, i) => i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y));
    ctx.closePath();
    ctx.stroke();

    // Inscribed Pentagram star
    ctx.strokeStyle = 'rgba(232, 184, 255, 0.56)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    const starOrder = [0, 2, 4, 1, 3, 0];
    starOrder.forEach((vi, i) => i === 0 ? ctx.moveTo(verts[vi].x, verts[vi].y) : ctx.lineTo(verts[vi].x, verts[vi].y));
    ctx.stroke();

    // 5 circular vertex seals
    ctx.strokeStyle = 'rgba(248, 214, 128, 0.9)';
    ctx.lineWidth = 1.8;
    const sealR = R * 0.175;
    for (const v of verts) {
      ctx.beginPath(); ctx.arc(v.x, v.y, sealR, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(v.x, v.y, sealR * 0.72, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.restore();
  }

  function drawSwirlingVortex(ctx, cx, cy, maxR, time, intensity, purpleBias) {
    if (intensity <= 0.01) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(intensity, 0, 1);

    const arms = 6;
    for (let a = 0; a < arms; a++) {
      const baseAng = (a / arms) * Math.PI * 2 + time * 4.4;
      const isPurple = (a % 2 === 1) || purpleBias > 0.65;
      ctx.beginPath();
      const steps = 26;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const r = u * maxR;
        const theta = baseAng - u * 3.4;
        const px = Math.cos(theta) * r;
        const py = Math.sin(theta) * r;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = isPurple
        ? `rgba(186, 84, 255, ${(0.72 * intensity).toFixed(3)})`
        : `rgba(255, 168, 52, ${(0.82 * intensity).toFixed(3)})`;
      ctx.lineWidth = Math.max(2.5, maxR * 0.085);
      ctx.lineCap = 'round';
      ctx.shadowColor = isPurple ? '#b854ff' : '#ff8c20';
      ctx.shadowBlur = 18;
      ctx.stroke();

      // Inner bright core strand
      ctx.strokeStyle = `rgba(255, 246, 206, ${(0.65 * intensity).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, maxR * 0.03);
      ctx.stroke();
    }

    // Blazing core singularity
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR * 0.56);
    core.addColorStop(0, `rgba(255, 255, 240, ${(0.95 * intensity).toFixed(3)})`);
    core.addColorStop(0.32, `rgba(255, 204, 88, ${(0.82 * intensity).toFixed(3)})`);
    core.addColorStop(0.68, `rgba(176, 62, 255, ${(0.45 * intensity).toFixed(3)})`);
    core.addColorStop(1, 'rgba(80, 12, 130, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, maxR * 0.56, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawGlowingCard(ctx, x, y, w, h, rot, alpha, suit, isGolden) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = clamp(alpha, 0, 1);

    const r = Math.max(3, w * 0.12);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, r);
    if (isGolden) {
      ctx.fillStyle = 'rgba(255, 214, 118, 0.24)';
      ctx.strokeStyle = 'rgba(255, 236, 168, 0.95)';
      ctx.shadowColor = '#ffaa28';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.2;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 246, 206, 0.92)';
    } else {
      ctx.fillStyle = '#faf5e8';
      ctx.strokeStyle = '#d4b362';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 1.4;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = (suit === '♥' || suit === '♦') ? '#c82032' : '#182438';
    }
    ctx.font = `900 ${Math.round(w * 0.44)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(suit, 0, 1);
    ctx.restore();
  }

  function drawGlowingSlotFrame(ctx, rect, alpha, time, sparkIntensity) {
    if (!rect || alpha <= 0.01) return;
    const { x, y, w, h } = rect;
    const rad = Math.max(10, w * 0.055);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.globalCompositeOperation = 'lighter';

    // Outer blazing golden-amber frame glow
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    ctx.strokeStyle = 'rgba(255, 190, 68, 0.85)';
    ctx.lineWidth = 6;
    ctx.shadowColor = '#ffaa22';
    ctx.shadowBlur = 26;
    ctx.stroke();

    // Inner incandescent white-gold hairline
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.98)';
    ctx.lineWidth = 2.4;
    ctx.shadowBlur = 10;
    ctx.stroke();

    // Spray golden sparks around the border perimeter
    if (sparkIntensity > 0.05) {
      const count = 42;
      for (let i = 0; i < count; i++) {
        const u = ((i / count) + time * 0.35) % 1;
        const perim = (w + h) * 2;
        let d = u * perim;
        let px = x, py = y, nx = 0, ny = -1;
        if (d < w) { px = x + d; py = y; nx = 0; ny = -1; }
        else if (d < w + h) { px = x + w; py = y + (d - w); nx = 1; ny = 0; }
        else if (d < w * 2 + h) { px = x + w - (d - w - h); py = y + h; nx = 0; ny = 1; }
        else { px = x; py = y + h - (d - w * 2 - h); nx = -1; ny = 0; }

        const burst = (Math.sin(time * 18 + i * 2.3) * 0.5 + 0.5) * 16 * sparkIntensity;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(216, 130, 255, 0.88)' : 'rgba(255, 224, 118, 0.95)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + nx * burst + Math.cos(i * 4.1) * 6, py + ny * burst + Math.sin(i * 3.7) * 6);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // =========================================================================
  // Main Stage 5 Boss Unlock Cinematic Controller
  // =========================================================================
  function initStage5BossUnlock({
    mode,
    viewportId,
    menuApi,
    loungeApi,
    setStage5Visible,
    getStage5SlotEl,
    focusStage,
    unlockStage5Card,
    setStage5UnlockedState,
    onPhaseChange,
  } = {}) {
    const viewport = document.getElementById(viewportId);
    if (!viewport) return null;

    const isMobile = mode === 'sp';
    const tapeCount = isMobile ? 6 : 4;
    const warnWords = Array.from({ length: 10 }, () => '<span>WARNING!</span>').join('');
    const buildTapeRibbon = () => `
      <div class="s5x-tape">
        <div class="s5x-tape-stripe"></div>
        <div class="s5x-tape-marquee">
          <div class="s5x-tape-chunk">${warnWords}</div>
          <div class="s5x-tape-chunk" aria-hidden="true">${warnWords}</div>
        </div>
        <div class="s5x-tape-stripe"></div>
      </div>
    `;
    const tapesHTML = Array.from({ length: tapeCount }, (_, idx) => `
      <div class="s5x-tape-wrap" data-tape="${idx + 1}" aria-hidden="true">
        <div class="s5x-tape-half s5x-tape-half--left">${buildTapeRibbon()}</div>
        <div class="s5x-tape-half s5x-tape-half--right">${buildTapeRibbon()}</div>
      </div>
    `).join('');

    const root = document.createElement('div');
    root.id = 's5-unlock-overlay';
    root.className = 's5x-root';
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = `
      <div class="s5x-aura-layer" aria-hidden="true"></div>
      <canvas id="s5x-vfx-canvas" class="s5x-vfx-canvas" aria-hidden="true"></canvas>
      <div class="s5x-cutin-layer" aria-hidden="true">
        <div class="s5x-joker-anchor" id="s5x-joker-anchor">
          <div class="s5x-joker-sprite-wrap" id="s5x-joker-sprite-wrap">
            <img class="s5x-joker-img" src="./home/assets/joker-boss-cutin.webp" alt="" decoding="async" />
            <div class="s5x-joker-eyes" id="s5x-joker-eyes">
              <span class="s5x-joker-eye s5x-joker-eye--l"></span>
              <span class="s5x-joker-eye s5x-joker-eye--r"></span>
            </div>
          </div>
        </div>
        <div class="s5x-boss-banner" id="s5x-boss-banner">
          <span class="s5x-banner-stage-pill">STAGE 5</span>
          <div class="s5x-banner-title">オール・イン: ジョーカー</div>
        </div>
      </div>
      <div class="s5x-tape-layer" id="s5x-tape-layer" aria-hidden="true">${tapesHTML}</div>
      <div class="s5x-flash-veil" id="s5x-flash-veil" aria-hidden="true"></div>
    `;
    viewport.appendChild(root);

    const auraEl = root.querySelector('.s5x-aura-layer');
    const canvas = root.querySelector('#s5x-vfx-canvas');
    const ctx = canvas.getContext('2d');
    const jokerAnchorEl = root.querySelector('#s5x-joker-anchor');
    const jokerWrapEl = root.querySelector('#s5x-joker-sprite-wrap');
    const jokerEyesEl = root.querySelector('#s5x-joker-eyes');
    const bannerEl = root.querySelector('#s5x-boss-banner');
    const tapeLayerEl = root.querySelector('#s5x-tape-layer');
    const flashVeilEl = root.querySelector('#s5x-flash-veil');

    // Preload Joker Boss cut-in sprite smoothly so zero pop-in at 05.8s
    const preloadImg = new Image();
    preloadImg.src = './home/assets/joker-boss-cutin.webp';

    const homeRegions = [
      viewport.querySelector('.hud-top'),
      viewport.querySelector('.home-main'),
      viewport.querySelector(':scope > .bottom-wood-nav'),
    ].filter(Boolean);

    let isRunning = false;
    let rafId = 0;
    let cw = 1, ch = 1, dpr = 1;
    let lastPhaseIdx = -1;
    let mobileSlamSlid = false;
    let cardMaterialized = false;
    let cardSlammed = false;
    let cardAfterglow = false;
    let dissolveSeeded = false;
    let activePhaseCallback = typeof onPhaseChange === 'function' ? onPhaseChange : null;

    // Pre-seeded flying cards & suit sparks for smooth deterministic trajectories
    const rngInit = createRng(20261225);
    const suitParticles = Array.from({ length: 28 }, (_, i) => ({
      suit: SUITS[i % 4],
      angle: rngInit() * Math.PI * 2,
      radiusMul: 0.45 + rngInit() * 0.95,
      speed: (rngInit() > 0.5 ? 1 : -1) * (1.2 + rngInit() * 2.2),
      size: 0.045 + rngInit() * 0.055,
      color: i % 3 === 0 ? '#ff4a58' : (i % 3 === 1 ? '#d47cff' : '#ffd86b'),
      phase: rngInit() * Math.PI * 2,
    }));

    const burstCards = Array.from({ length: 14 }, (_, i) => ({
      suit: SUITS[i % 4],
      angle: (i / 14) * Math.PI * 2 + (rngInit() - 0.5) * 0.35,
      distMul: 0.85 + rngInit() * 1.15,
      rotStart: (rngInit() - 0.5) * 2,
      rotVel: (rngInit() - 0.5) * 5.2,
      scale: 0.65 + rngInit() * 0.55,
      isGolden: i < 8,
    }));

    const dissolveDust = Array.from({ length: 72 }, () => ({
      ox: (rngInit() - 0.5) * 1.15,
      oy: (rngInit() - 0.5) * 0.28,
      vx: 0.35 + rngInit() * 0.95,
      vy: -0.25 - rngInit() * 0.55,
      r: 1.4 + rngInit() * 3.0,
      phase: rngInit() * Math.PI * 2,
    }));

    function blockKeys(e) {
      if (!isRunning) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    window.addEventListener('keydown', blockKeys, true);

    function setScreenLocked(locked) {
      homeRegions.forEach((el) => {
        if (locked) el.setAttribute('inert', '');
        else el.removeAttribute('inert');
      });
    }

    function getStage5CardEl() {
      const slot = typeof getStage5SlotEl === 'function' ? getStage5SlotEl() : null;
      return slot ? slot.querySelector('.stage-card') : null;
    }

    // Dynamically measure exact Stage 5 slot & center coordinates (responsive to resize!)
    function getTargetGeometry() {
      const vpRect = viewport.getBoundingClientRect();
      cw = Math.max(1, Math.round(vpRect.width));
      ch = Math.max(1, Math.round(vpRect.height));

      const slot = typeof getStage5SlotEl === 'function' ? getStage5SlotEl() : null;
      let slotRect = null;
      if (slot && !slot.hidden) {
        const card = slot.querySelector('.stage-card') || slot;
        const r = card.getBoundingClientRect();
        if (r.width > 20 && r.height > 20) {
          slotRect = {
            x: r.left - vpRect.left,
            y: r.top - vpRect.top,
            w: r.width,
            h: r.height,
            cx: (r.left - vpRect.left) + r.width * 0.5,
            cy: (r.top - vpRect.top) + r.height * 0.5,
          };
        }
      }

      if (isMobile) {
        // Spec Section 4: Mobile expands effects & cut-in at viewport center (01.5s..08.4s),
        // then slams Stage 5 card centered at 08.8s!
        const snappedCard = viewport.querySelector('.sp-slide.is-snapped .stage-card');
        const refCard = snappedCard || viewport.querySelector('.stage-card');
        const rr = refCard ? refCard.getBoundingClientRect() : null;
        // Prefer unscaled layout box (offsetWidth/offsetHeight) so off-center carousel scaling never shrinks the glowing card frame.
        const cardW = (refCard && refCard.offsetWidth > 20)
          ? refCard.offsetWidth
          : (rr && rr.width > 20 ? rr.width : cw * 0.71);
        const cardH = (refCard && refCard.offsetHeight > 20)
          ? refCard.offsetHeight
          : (rr && rr.height > 20 ? rr.height : ch * 0.605);
        const cx = cw * 0.5;
        const cy = rr && rr.height > 20 ? (rr.top - vpRect.top + rr.height * 0.5) : ch * 0.48;
        return {
          cx,
          cy,
          rect: { x: cx - cardW * 0.5, y: cy - cardH * 0.5, w: cardW, h: cardH },
          unit: Math.min(cw, ch),
        };
      }

      // PC 16:9: Stage 5 right-side 3rd card slot center!
      if (slotRect && slotRect.cx > cw * 0.55 && slotRect.cx < cw * 0.98) {
        return {
          cx: slotRect.cx,
          cy: slotRect.cy,
          rect: { x: slotRect.x, y: slotRect.y, w: slotRect.w, h: slotRect.h },
          unit: Math.min(cw, ch),
        };
      }

      // Safe proportional fallback while carousel is still sliding in at 0.0s
      const cardW = cw * 0.222;
      const cardH = ch * 0.595;
      const cx = cw * 0.747;
      const cy = ch * 0.478;
      return {
        cx,
        cy,
        rect: { x: cx - cardW * 0.5, y: cy - cardH * 0.5, w: cardW, h: cardH },
        unit: Math.min(cw, ch),
      };
    }

    function syncCanvasSize() {
      const vpRect = viewport.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(vpRect.width));
      const nextH = Math.max(1, Math.round(vpRect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(nextW * nextDpr) || canvas.height !== Math.round(nextH * nextDpr)) {
        cw = nextW;
        ch = nextH;
        dpr = nextDpr;
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function syncAnchorCSS(geom) {
      root.style.setProperty('--s5x-cx', `${geom.cx.toFixed(1)}px`);
      root.style.setProperty('--s5x-cy', `${geom.cy.toFixed(1)}px`);
      const jokerSz = isMobile ? Math.min(cw * 0.96, geom.rect.h * 0.96) : Math.min(cw * 0.44, ch * 0.72);
      root.style.setProperty('--s5x-joker-sz', `${jokerSz.toFixed(1)}px`);
      root.style.setProperty('--s5x-banner-dy', `${(jokerSz * 0.235).toFixed(1)}px`);
      root.style.setProperty('--s5x-pill-fs', `${Math.max(11, Math.round(jokerSz * 0.032))}px`);
      root.style.setProperty('--s5x-title-fs', `${Math.max(18, Math.round(jokerSz * 0.068))}px`);
    }

    function closeHomeOverlays() {
      document.querySelectorAll('.stage-card.is-info-open [data-info-close]').forEach((b) => b.click());
      if (menuApi && typeof menuApi.close === 'function') menuApi.close();
      if (loungeApi && typeof loungeApi.setOpenImmediate === 'function') loungeApi.setOpenImmediate(false);
    }

    function resetVisualNodes() {
      ctx.clearRect(0, 0, cw, ch);
      viewport.style.transform = '';
      viewport.classList.remove('is-s5x-shaking');
      auraEl.className = 's5x-aura-layer';
      auraEl.style.opacity = '';
      tapeLayerEl.className = 's5x-tape-layer';
      tapeLayerEl.style.display = '';
      jokerAnchorEl.style.opacity = '0';
      jokerWrapEl.style.transform = '';
      jokerWrapEl.style.filter = '';
      jokerEyesEl.style.opacity = '0';
      bannerEl.className = 's5x-boss-banner';
      flashVeilEl.style.opacity = '0';

      const card = getStage5CardEl();
      if (card) {
        card.classList.remove('is-s5x-concealed', 'is-s5x-materializing', 'is-s5x-slam', 'is-s5x-afterglow');
      }
    }

    function notifyPhase(idx) {
      if (idx <= lastPhaseIdx || idx < 0 || idx >= PHASES.length) return;
      for (let k = lastPhaseIdx + 1; k <= idx; k++) {
        const ph = PHASES[k];
        lastPhaseIdx = k;
        // Procedural SFX cues aligned with key phase shifts
        if (ph.name === 'magic_circle_first_flames') playUnlockSfx('magic');
        else if (ph.name === 'energy_orb_compression') playUnlockSfx('charge');
        else if (ph.name === 'fire_pillar_lightning_burst') playUnlockSfx('burst');
        else if (ph.name === 'joker_boss_cutin') playUnlockSfx('cutin');
        else if (ph.name === 'vortex_suction_into_slot') playUnlockSfx('suction');
        else if (ph.name === 'card_slam_impact_flash') playUnlockSfx('slam');

        if (typeof activePhaseCallback === 'function') {
          try { activePhaseCallback(ph.name, ph.t); } catch (_) {}
        }
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'scp-stage5-unlock-phase', phase: ph.name, time: ph.t }, '*');
        }
      }
    }

    // =========================================================================
    // Frame Renderer at Exact Timeline Time `t` (t in [-PREROLL_DURATION, 10.0])
    // =========================================================================
    function renderTimelineFrame(t, reducedMotion) {
      syncCanvasSize();
      const geom = getTargetGeometry();
      syncAnchorCSS(geom);
      const { cx, cy, rect } = geom;
      const baseR = Math.min(rect.w * 0.56, rect.h * 0.34);

      ctx.clearRect(0, 0, cw, ch);

      // Update phase transitions & DOM choreography triggers
      if (t >= 0) {
        let curPhase = 0;
        for (let i = PHASES.length - 1; i >= 0; i--) {
          if (t >= PHASES[i].t) { curPhase = i; break; }
        }
        notifyPhase(curPhase);
      }

      // ---- PRE-ROLL (-1.15s .. 0.0s): WARNING! Caution Tapes & Red Peripheral Alarm ----
      if (t < 0) {
        auraEl.classList.add('is-red-alarm');
        auraEl.classList.remove('is-occult', 'is-restoring');
        tapeLayerEl.style.display = '';
        tapeLayerEl.classList.add('is-tapes-in');
        tapeLayerEl.classList.remove('is-tapes-tearing');
        jokerAnchorEl.style.opacity = '0';
        bannerEl.className = 's5x-boss-banner';
        flashVeilEl.style.opacity = '0';
        viewport.style.transform = '';
        return;
      }

      // ---- 00.0s: Tear WARNING! tapes apart & scroll fast to Stage 4 ----
      if (t < 1.5) {
        tapeLayerEl.style.display = '';
        tapeLayerEl.classList.remove('is-tapes-in');
        tapeLayerEl.classList.add('is-tapes-tearing');
        auraEl.classList.remove('is-red-alarm', 'is-restoring');
        auraEl.classList.add('is-occult');

        // Dark void shadow in empty right slot + horizontal speed-blur lines trailing from Stage 4!
        const p = clamp(t / 1.5, 0, 1);
        const voidGrad = ctx.createRadialGradient(cx, cy, baseR * 0.12, cx, cy, baseR * 1.45);
        voidGrad.addColorStop(0, `rgba(6, 2, 12, ${(0.88 * Math.min(1, p * 1.6)).toFixed(3)})`);
        voidGrad.addColorStop(0.65, `rgba(42, 6, 30, ${(0.55 * p).toFixed(3)})`);
        voidGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = voidGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 1.45, 0, Math.PI * 2);
        ctx.fill();

        if (!reducedMotion && t < 0.72) {
          const streakAlpha = (1 - t / 0.72) * 0.55;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 224, 210, ${streakAlpha.toFixed(3)})`;
          for (let i = 0; i < 16; i++) {
            const sy = rect.y + (i / 15) * rect.h;
            const len = rect.w * (0.25 + ((i * 37) % 10) * 0.04);
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(rect.x - len, sy);
            ctx.lineTo(rect.x + len * 0.35, sy);
            ctx.stroke();
          }
          ctx.restore();
        }
      } else {
        tapeLayerEl.style.display = 'none';
      }

      // ---- Layer 1 Background Occult Aura Lifecycle ----
      if (t >= 0 && t < 7.5) {
        auraEl.classList.remove('is-red-alarm', 'is-restoring');
        auraEl.classList.add('is-occult');
      } else if (t >= 7.5) {
        auraEl.classList.remove('is-occult');
        auraEl.classList.add('is-restoring');
      }

      // ---- 01.5s .. 03.8s: Pentagonal Magic Circle + 5 Vertex Flames + Vortex + Suit Sparks ----
      if (t >= 1.5 && t < 4.8) {
        const magicIn = easeOutCubic((t - 1.5) / 0.55);
        const magicFadeOut = t > 3.8 ? (1 - easeInCubic((t - 3.8) / 0.85)) : 1;
        const magicAlpha = magicIn * magicFadeOut;
        const rot = (t - 1.5) * (t > 2.5 ? 0.55 : 0.22);

        drawMagicCircle(ctx, cx, cy, baseR * 1.05, rot, magicAlpha);

        // 5 Pentagon vertices: ignite 2 first (1.5s..2.1s), then all 5 blazing (2.5s..3.8s), then pull inward (3.8s..4.35s)
        const pull = t > 3.8 ? easeInCubic((t - 3.8) / 0.55) : 0;
        const flameOrbitR = baseR * 0.88 * (1 - pull * 0.92);
        const flameR = baseR * (0.21 + (t > 2.5 ? 0.07 : 0)) * (1 - pull * 0.35);

        const igniteTimes = [1.52, 1.82, 2.12, 2.30, 2.46];
        for (let i = 0; i < 5; i++) {
          if (t < igniteTimes[i]) continue;
          const fa = easeOutCubic((t - igniteTimes[i]) / 0.32) * (1 - clamp((t - 4.25) / 0.3, 0, 1));
          const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5 + rot + pull * 1.8;
          const fx = cx + Math.cos(ang) * flameOrbitR;
          const fy = cy + Math.sin(ang) * flameOrbitR;
          drawFlame(ctx, fx, fy, flameR, t, fa, i + 1);
        }

        // Frame 03 (2.5s..3.8s): Accelerating fiery crimson-violet vortex + flying suit sparks (♠♥♦♣)
        if (t >= 2.35 && t < 4.45) {
          const vp = t < 3.8
            ? easeOutCubic((t - 2.35) / 0.75)
            : (1 - easeInCubic((t - 3.8) / 0.55));
          drawSwirlingVortex(ctx, cx, cy, baseR * (0.72 + vp * 0.22), t, vp * 0.92, 0.45);

          // Playing-card suit sparks
          ctx.save();
          for (let i = 0; i < suitParticles.length; i++) {
            const sp = suitParticles[i];
            const ang = sp.angle + (t - 2.35) * sp.speed;
            const r = baseR * sp.radiusMul * (1.28 - pull * 0.65);
            const px = cx + Math.cos(ang) * r;
            const py = cy + Math.sin(ang) * r;
            ctx.globalAlpha = clamp(vp * (0.55 + 0.45 * Math.sin(t * 7 + sp.phase)), 0, 0.95);
            ctx.fillStyle = sp.color;
            ctx.shadowColor = sp.color;
            ctx.shadowBlur = 10;
            ctx.font = `900 ${Math.round(baseR * sp.size * 2.2)}px Georgia, serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(sp.suit, px, py);
          }
          ctx.restore();
        }
      }

      // ---- 03.8s .. 04.8s (Frame 04): Critical Compression Energy Orb + Concentric Rings + Purple Lightning ----
      if (t >= 3.8 && t < 4.95) {
        const p = clamp((t - 3.8) / 1.0, 0, 1);
        // Swell then compress right before detonation at 4.8s!
        const pulse = Math.sin(t * 28) * 0.06;
        const orbScale = p < 0.72 ? lerp(0.35, 1.15, easeOutCubic(p / 0.72)) : lerp(1.15, 0.78, (p - 0.72) / 0.28);
        const orbR = baseR * 0.72 * (orbScale + pulse);

        // Concentric golden shock rings
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 3; k++) {
          const ringR = baseR * (0.78 + k * 0.34 + Math.sin(t * 10 + k) * 0.04);
          ctx.strokeStyle = `rgba(255, 206, 108, ${(0.52 - k * 0.14).toFixed(3)})`;
          ctx.lineWidth = 3 - k * 0.7;
          ctx.shadowColor = '#ffaa28';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Blazing incandescent energy orb
        const og = ctx.createRadialGradient(cx, cy, orbR * 0.05, cx, cy, orbR * 1.45);
        og.addColorStop(0, '#ffffff');
        og.addColorStop(0.28, '#fff0a4');
        og.addColorStop(0.55, '#ff7b1c');
        og.addColorStop(0.82, 'rgba(176, 36, 224, 0.55)');
        og.addColorStop(1, 'rgba(80, 8, 120, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(cx, cy, orbR * 1.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Crackling radial purple-white lightning bolts
        const boltRng = createRng(Math.floor(t * 24) * 7919 + 17);
        const boltCount = 7;
        for (let b = 0; b < boltCount; b++) {
          const ang = (b / boltCount) * Math.PI * 2 + boltRng() * 0.45;
          const dist = baseR * (1.55 + boltRng() * 0.85);
          drawLightningBolt(
            ctx,
            cx + Math.cos(ang) * orbR * 0.35,
            cy + Math.sin(ang) * orbR * 0.35,
            cx + Math.cos(ang) * dist,
            cy + Math.sin(ang) * dist,
            4,
            baseR * 0.42,
            boltRng,
            2.1,
            '#ffffff',
            '#b84dff'
          );
        }
      }

      // ---- 04.8s .. 06.1s (Frame 05 -> 06): Vertical Fire Pillar + Purple Lightning + Flying Golden Cards ----
      if (t >= 4.8 && t < 6.4) {
        const p = clamp((t - 4.8) / 1.0, 0, 1);
        const fade = t > 5.75 ? (1 - easeInCubic((t - 5.75) / 0.65)) : 1;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade;

        // Massive vertical golden-crimson Fire Pillar blasting skyward!
        const pillarW = baseR * (0.95 + Math.sin(t * 22) * 0.12) * (t > 5.75 ? 1.35 : 1);
        const pg = ctx.createLinearGradient(cx - pillarW, cy, cx + pillarW, cy);
        pg.addColorStop(0, 'rgba(220, 38, 16, 0)');
        pg.addColorStop(0.24, 'rgba(255, 92, 18, 0.72)');
        pg.addColorStop(0.5, 'rgba(255, 244, 178, 0.96)');
        pg.addColorStop(0.76, 'rgba(255, 92, 18, 0.72)');
        pg.addColorStop(1, 'rgba(220, 38, 16, 0)');
        ctx.fillStyle = pg;
        ctx.fillRect(cx - pillarW, 0, pillarW * 2, cy + baseR * 1.15);

        // Expanding golden blast ring
        const blastR = baseR * lerp(0.5, 2.35, easeOutCubic(p));
        ctx.strokeStyle = `rgba(255, 198, 92, ${(0.82 * (1 - p * 0.75) * fade).toFixed(3)})`;
        ctx.lineWidth = Math.max(2, 14 * (1 - p * 0.7));
        ctx.shadowColor = '#ff7b1c';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(cx, cy, blastR, 0, Math.PI * 2);
        ctx.stroke();

        // Blazing burst center
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseR * 1.3);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.35, 'rgba(255, 210, 96, 0.85)');
        cg.addColorStop(0.75, 'rgba(255, 72, 18, 0.35)');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Intense branching purple-white lightning bolts
        const boltRng = createRng(Math.floor(t * 20) * 5381 + 31);
        for (let b = 0; b < 8; b++) {
          const ang = (b / 8) * Math.PI * 2 + boltRng() * 0.5;
          const dist = baseR * (1.8 + boltRng() * 1.1);
          drawLightningBolt(
            ctx,
            cx, cy,
            cx + Math.cos(ang) * dist,
            cy + Math.sin(ang) * dist,
            4,
            baseR * 0.52,
            boltRng,
            2.4,
            '#ffffff',
            '#c45eff'
          );
        }

        // Flying luminous golden Joker playing cards bursting outward!
        const cardW = baseR * 0.38;
        const cardH = cardW * 1.38;
        for (const bc of burstCards) {
          const fly = easeOutCubic(clamp((t - 4.8) / 1.1, 0, 1));
          const dist = baseR * bc.distMul * (0.28 + fly * 1.35);
          const bx = cx + Math.cos(bc.angle) * dist;
          const by = cy + Math.sin(bc.angle) * dist;
          drawGlowingCard(ctx, bx, by, cardW * bc.scale, cardH * bc.scale, bc.rotStart + (t - 4.8) * bc.rotVel, fade * (1 - fly * 0.25), bc.suit, bc.isGolden);
        }
      }

      // ---- 05.8s .. 08.4s (Frames 06 -> 07 -> 08 -> 09): Joker Flames, Purple Ring, Cut-in & Vortex Suction ----
      if (t >= 5.75 && t < 8.45) {
        // Roaring crimson-gold flame aura behind Joker
        const flameAlpha = t < 8.0
          ? easeOutCubic((t - 5.75) / 0.35)
          : (1 - easeInCubic((t - 8.0) / 0.42));
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + t * 0.65;
          const shrink = t > 8.0 ? (1 - easeInCubic((t - 8.0) / 0.4)) : 1;
          const fx = cx + Math.cos(a) * baseR * 0.85 * shrink;
          const fy = cy + Math.sin(a) * baseR * 0.92 * shrink;
          drawFlame(ctx, fx, fy, baseR * 0.42 * shrink, t, flameAlpha * 0.88, i + 10);
        }

        // Frame 07..08: Sweeping neon-purple tilted orbital energy ring behind Joker!
        if (t >= 6.45 && t < 8.1) {
          const ringA = easeOutCubic((t - 6.45) / 0.25) * (t > 7.75 ? (1 - (t - 7.75) / 0.35) : 1);
          ctx.save();
          ctx.translate(cx, cy + baseR * 0.08);
          ctx.rotate(-0.32);
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp(ringA, 0, 1);
          ctx.strokeStyle = '#d46bff';
          ctx.lineWidth = Math.max(4, baseR * 0.085);
          ctx.shadowColor = '#b43cff';
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.ellipse(0, 0, baseR * 1.48, baseR * 0.56, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, baseR * 1.48, baseR * 0.56, 0, -0.8 + t * 2.5, 1.4 + t * 2.5);
          ctx.stroke();
          ctx.restore();
        }

        // Tumbling playing cards orbiting Joker
        if (t < 8.15) {
          const cardA = clamp(flameAlpha, 0, 0.92);
          const cwCard = baseR * 0.32;
          for (let i = 0; i < 6; i++) {
            const bc = burstCards[i];
            const ang = bc.angle + (t - 5.8) * 0.55;
            const r = baseR * (1.22 + (i % 2) * 0.32);
            drawGlowingCard(ctx, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, cwCard, cwCard * 1.38, bc.rotStart + t * 1.2, cardA, bc.suit, false);
          }
        }
      }

      // ---- Layer 3 DOM: Joker Cut-In Sprite (05.8s..08.4s) & BOSS INTRO Banner (06.6s..08.0s) ----
      if (t >= 5.75 && t < 8.42) {
        jokerAnchorEl.style.opacity = '1';
        if (t < 6.6) {
          // Frame 06 (05.8s..06.6s): Backlit dark silhouette emerging forward with glowing white eyes!
          const ep = easeOutCubic((t - 5.75) / 0.85);
          const sc = lerp(0.62, 0.98, ep);
          const dy = lerp(34, 0, ep);
          jokerWrapEl.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
          jokerWrapEl.style.filter = `brightness(${lerp(0.22, 0.42, ep).toFixed(2)}) contrast(1.42) drop-shadow(0 0 22px rgba(255, 118, 28, 0.88))`;
          jokerEyesEl.style.opacity = String(clamp(ep * 1.4, 0, 1).toFixed(2));
        } else if (t < 7.95) {
          // Frame 07..08 (06.6s..07.95s): Full-color Boss Intro pose!
          const pp = easeOutCubic((t - 6.6) / 0.24);
          const sc = lerp(1.08, 1.01, pp);
          jokerWrapEl.style.transform = `translate3d(0, 0, 0) scale(${sc.toFixed(3)})`;
          jokerWrapEl.style.filter = 'brightness(1.06) contrast(1.06) drop-shadow(0 8px 26px rgba(0, 0, 0, 0.72))';
          jokerEyesEl.style.opacity = '0';
        } else {
          // Frame 09 (08.0s..08.42s): Violently sucked & twisted into purple-gold vortex center!
          const sp = easeInCubic((t - 7.95) / 0.46);
          const sc = lerp(1.01, 0.06, sp);
          const rotDeg = lerp(0, -52, sp);
          jokerWrapEl.style.transform = `scale(${sc.toFixed(3)}) rotate(${rotDeg.toFixed(1)}deg)`;
          jokerWrapEl.style.filter = `brightness(${lerp(1.06, 2.5, sp).toFixed(2)}) saturate(1.5)`;
          jokerAnchorEl.style.opacity = String(clamp(1 - sp * 1.05, 0, 1).toFixed(3));
          jokerEyesEl.style.opacity = '0';
        }
      } else {
        jokerAnchorEl.style.opacity = '0';
      }

      // BOSS INTRO skewed banner lifecycle (06.6s show -> 07.5s dissolve into gold dust!)
      if (t >= 6.6 && t < 7.5) {
        bannerEl.classList.add('is-shown');
        bannerEl.classList.remove('is-dissolving');
      } else if (t >= 7.5 && t < 8.15) {
        bannerEl.classList.add('is-shown', 'is-dissolving');
        // Golden dust particles streaming off dissolving banner
        const dp = clamp((t - 7.5) / 0.65, 0, 1);
        const by = cy + Math.min(cw * 0.44, ch * 0.72) * 0.22;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const pt of dissolveDust) {
          const px = cx + pt.ox * rect.w * 1.15 + pt.vx * dp * rect.w * 0.55;
          const py = by + pt.oy * rect.h * 0.45 + pt.vy * dp * rect.h * 0.25;
          ctx.globalAlpha = clamp((1 - dp) * (0.65 + 0.35 * Math.sin(t * 22 + pt.phase)), 0, 1);
          ctx.fillStyle = '#ffe27a';
          ctx.shadowColor = '#ffaa28';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(px, py, pt.r * (1 - dp * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        bannerEl.className = 's5x-boss-banner';
      }

      // ---- 07.5s .. 09.6s (Frames 08 -> 09 -> 10 -> 11 -> 12): Glowing Card Frame + Singularity Vortex ----
      if (t >= 7.5 && t < 9.75) {
        const frameIn = easeOutCubic((t - 7.5) / 0.42);
        const frameOut = t > 9.15 ? (1 - easeInCubic((t - 9.15) / 0.6)) : 1;
        const sparkInt = t >= 8.35 && t < 9.4 ? 1.15 : 0.45;
        drawGlowingSlotFrame(ctx, rect, frameIn * frameOut, t, sparkInt);
      }

      // Frame 09..10 (07.95s..08.82s): Purple-Gold Whirlpool Suction -> Hyper-Dense Singularity inside Card Frame!
      if (t >= 7.95 && t < 8.85) {
        const sp = clamp((t - 7.95) / 0.88, 0, 1);
        const vR = sp < 0.5
          ? lerp(baseR * 1.15, baseR * 0.72, sp / 0.5)
          : lerp(baseR * 0.72, baseR * 0.92, (sp - 0.5) / 0.5);
        drawSwirlingVortex(ctx, cx, cy, vR, t * 1.35, 1.0, 0.78);

        // Purple lightning arcs crackling around the glowing rectangular frame
        const boltRng = createRng(Math.floor(t * 22) * 3571 + 9);
        for (let b = 0; b < 5; b++) {
          const ang = (b / 5) * Math.PI * 2 + boltRng() * 0.6;
          drawLightningBolt(
            ctx,
            cx + Math.cos(ang) * baseR * 0.25,
            cy + Math.sin(ang) * baseR * 0.25,
            cx + Math.cos(ang) * baseR * 1.38,
            cy + Math.sin(ang) * baseR * 1.38,
            3,
            baseR * 0.34,
            boltRng,
            2.0,
            '#ffffff',
            '#c864ff'
          );
        }
      }

      // ---- Layer 4: Real STAGE 5 Card Materialization (08.4s) & Slam Impact (08.8s) ----
      const cardEl = getStage5CardEl();
      if (t >= 8.4 && t < 8.8 && !cardMaterialized) {
        cardMaterialized = true;
        if (cardEl) {
          cardEl.classList.remove('is-s5x-concealed');
          cardEl.classList.add('is-s5x-materializing');
        }
      }
      if (t >= 8.8 && !cardSlammed) {
        cardSlammed = true;
        if (isMobile && !mobileSlamSlid) {
          mobileSlamSlid = true;
          if (typeof setStage5Visible === 'function') setStage5Visible(true, { keepConcealed: false });
          if (typeof unlockStage5Card === 'function') unlockStage5Card();
          if (typeof focusStage === 'function') focusStage(5, false);
        } else {
          if (typeof unlockStage5Card === 'function') unlockStage5Card();
          if (typeof focusStage === 'function') focusStage(5, true);
        }
        const liveCard = getStage5CardEl();
        if (liveCard) {
          liveCard.classList.remove('is-s5x-concealed', 'is-s5x-materializing');
          void liveCard.offsetWidth;
          liveCard.classList.add('is-s5x-slam');
        }
      }
      if (t >= 9.3 && !cardAfterglow) {
        cardAfterglow = true;
        const liveCard = getStage5CardEl();
        if (liveCard) {
          liveCard.classList.remove('is-s5x-slam');
          liveCard.classList.add('is-s5x-afterglow');
        }
      }

      // ---- 08.8s .. 09.35s (Frame 11): Card Slam Vertical Golden-White Flash + Ground Lightning & Rings ----
      if (t >= 8.8 && t < 9.45) {
        const ip = clamp((t - 8.8) / 0.65, 0, 1);
        const fade = 1 - easeOutCubic(ip);

        // Vertical incandescent golden-white flash beam behind the card
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade * 0.92;
        const beamW = rect.w * (0.85 + ip * 0.25);
        const bg = ctx.createLinearGradient(cx - beamW, cy, cx + beamW, cy);
        bg.addColorStop(0, 'rgba(255, 200, 90, 0)');
        bg.addColorStop(0.32, 'rgba(255, 214, 118, 0.58)');
        bg.addColorStop(0.5, 'rgba(255, 252, 234, 0.95)');
        bg.addColorStop(0.68, 'rgba(255, 214, 118, 0.58)');
        bg.addColorStop(1, 'rgba(255, 200, 90, 0)');
        ctx.fillStyle = bg;
        ctx.fillRect(cx - beamW, 0, beamW * 2, ch);

        // Ground impact elliptical shockwave rings below Stage 5 card
        const gy = rect.y + rect.h;
        for (let k = 0; k < 3; k++) {
          const rx = rect.w * (0.45 + ip * 1.15 + k * 0.22);
          const ry = rx * 0.22;
          ctx.strokeStyle = k === 0 ? `rgba(255, 232, 160, ${(fade * 0.9).toFixed(3)})` : `rgba(186, 86, 255, ${(fade * 0.72).toFixed(3)})`;
          ctx.lineWidth = 3.2 - k * 0.8;
          ctx.beginPath();
          ctx.ellipse(cx, gy, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        // Strong horizontal purple lightning bolts exploding from card base!
        const boltRng = createRng(Math.floor(t * 24) * 6133 + 5);
        for (let b = 0; b < 6; b++) {
          const dir = b % 2 === 0 ? -1 : 1;
          const startY = rect.y + rect.h * (0.55 + (b % 3) * 0.22);
          const endX = cx + dir * rect.w * (0.95 + boltRng() * 0.55);
          const endY = startY + (boltRng() - 0.35) * rect.h * 0.45;
          drawLightningBolt(ctx, cx + dir * rect.w * 0.42, startY, endX, endY, 4, rect.w * 0.22, boltRng, 2.4, '#ffffff', '#c566ff');
        }
      }

      // ---- 09.15s .. 10.0s (Frame 12 -> 13): Expanding Translucent Violet-Gold Shockwave Ring & Border Arcs ----
      if (t >= 9.15 && t <= 10.0) {
        const sp = clamp((t - 9.15) / 0.85, 0, 1);
        const fade = 1 - easeInCubic(sp);

        // Large expanding violet-gold circular shockwave ring!
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ringR = lerp(baseR * 0.92, baseR * 2.15, easeOutCubic(sp));
        ctx.strokeStyle = `rgba(208, 128, 255, ${(fade * 0.72).toFixed(3)})`;
        ctx.lineWidth = Math.max(2, 16 * fade);
        ctx.shadowColor = '#c46bff';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 224, 134, ${(fade * 0.65).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, 5 * fade);
        ctx.beginPath();
        ctx.arc(cx, cy, ringR * 0.94, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Residual purple electric arcs tracing along the card's golden border!
        if (fade > 0.08) {
          const boltRng = createRng(Math.floor(t * 18) * 2971 + 13);
          const corners = [
            [rect.x, rect.y],
            [rect.x + rect.w, rect.y],
            [rect.x + rect.w, rect.y + rect.h],
            [rect.x, rect.y + rect.h],
          ];
          for (let e = 0; e < 4; e++) {
            const c1 = corners[e], c2 = corners[(e + 1) % 4];
            drawLightningBolt(ctx, c1[0], c1[1], c2[0], c2[1], 3, 18 * fade, boltRng, 1.5 * fade + 0.5, '#ffffff', '#b85eff');
          }
        }
      }

      // ---- Flash Veil Pulse (at 04.8s detonation & 08.8s slam) ----
      let flashOp = 0;
      if (!reducedMotion) {
        if (t >= 4.78 && t < 5.15) flashOp = Math.max(flashOp, (1 - (t - 4.78) / 0.37) * 0.72);
        if (t >= 6.58 && t < 6.82) flashOp = Math.max(flashOp, (1 - (t - 6.58) / 0.24) * 0.42);
        if (t >= 8.78 && t < 9.18) flashOp = Math.max(flashOp, (1 - (t - 8.78) / 0.40) * 0.85);
      }
      flashVeilEl.style.opacity = flashOp.toFixed(3);

      // ---- Micro-Shake (04.8s..05.5s fire pillar & 08.8s..09.25s slam impact) ----
      if (!reducedMotion) {
        let amp = 0;
        if (t >= 4.8 && t < 5.55) amp = 5.5 * (1 - (t - 4.8) / 0.75);
        else if (t >= 8.8 && t < 9.25) amp = 8.0 * (1 - (t - 8.8) / 0.45);
        if (amp > 0.2) {
          viewport.classList.add('is-s5x-shaking');
          const sx = Math.sin(t * 95) * amp;
          const sy = Math.cos(t * 112) * amp * 0.75;
          viewport.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        } else {
          viewport.style.transform = '';
          viewport.classList.remove('is-s5x-shaking');
        }
      } else {
        viewport.style.transform = '';
      }
    }

    // =========================================================================
    // Public Lifecycle: prepare() -> run() -> finish()
    // =========================================================================
    function prepare() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      isRunning = true;
      lastPhaseIdx = -1;
      mobileSlamSlid = false;
      cardMaterialized = false;
      cardSlammed = false;
      cardAfterglow = false;
      dissolveSeeded = false;

      closeHomeOverlays();
      resetVisualNodes();

      // Ensure Stage 5 is hidden initially during WARNING! pre-roll and Home starts at Stage 1
      if (typeof setStage5Visible === 'function') setStage5Visible(false, { keepConcealed: true });
      if (typeof focusStage === 'function') focusStage(1, true);
      setScreenLocked(true);

      root.classList.add('is-active');
      root.setAttribute('aria-hidden', 'false');
      renderTimelineFrame(-PREROLL_DURATION, false);
    }

    function enterZeroSecondScroll() {
      if (isMobile) {
        // Mobile: fast auto-scroll to Stage 4 centered; Stage 5 slides in right at 08.8s slam!
        if (typeof setStage5Visible === 'function') setStage5Visible(false, { keepConcealed: true });
        if (typeof focusStage === 'function') focusStage(4, false);
      } else {
        // PC: allocate Stage 5's empty right slot (card concealed invisible!) & fast auto-scroll to S3 | S4 | [empty S5]!
        if (typeof setStage5Visible === 'function') setStage5Visible(true, { keepConcealed: true });
        const card = getStage5CardEl();
        if (card) card.classList.add('is-s5x-concealed');
        if (typeof focusStage === 'function') focusStage(5, false);
      }
    }

    function run({ skipPreRoll = false, onPhaseChange: cbOverride } = {}) {
      if (typeof cbOverride === 'function') activePhaseCallback = cbOverride;
      if (!isRunning) prepare();
      cancelAnimationFrame(rafId);

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let zeroScrollTriggered = false;
      const startTime = performance.now();
      const startOffset = skipPreRoll ? 0 : -PREROLL_DURATION;

      if (!skipPreRoll) playUnlockSfx('alarm');
      if (window.SCPBgm) window.SCPBgm.play('warning', { restart: window.parent === window, fadeMs: 260 });

      const tick = (now) => {
        if (!isRunning) return;
        try {
          const elapsed = (now - startTime) / 1000;
          const t = startOffset + elapsed;

          if (t >= 0 && !zeroScrollTriggered) {
            zeroScrollTriggered = true;
            enterZeroSecondScroll();
          }

          renderTimelineFrame(Math.min(t, TOTAL_DURATION), reduced);

          if (t >= TOTAL_DURATION) {
            finish();
            return;
          }
          rafId = requestAnimationFrame(tick);
        } catch (_) {
          // Fault-tolerant recovery: always unlock Stage 5 & hand back control cleanly
          finish();
        }
      };

      rafId = requestAnimationFrame(tick);
    }

    function finish() {
      cancelAnimationFrame(rafId);
      rafId = 0;
      notifyPhase(PHASES.length - 1);

      if (typeof setStage5UnlockedState === 'function') setStage5UnlockedState(true);
      if (typeof setStage5Visible === 'function') setStage5Visible(true, { keepConcealed: false });
      if (typeof unlockStage5Card === 'function') unlockStage5Card();
      if (typeof focusStage === 'function') focusStage(5, true);

      isRunning = false;
      resetVisualNodes();
      root.classList.remove('is-active');
      root.setAttribute('aria-hidden', 'true');
      setScreenLocked(false);

      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'scp-stage5-unlock-done' }, '*');
      } else if (window.SCPBgm) {
        window.SCPBgm.play('home', { fadeMs: 650 });
      }
    }

    // Listen for parent play-engine messages
    window.addEventListener('message', (e) => {
      if (!e.data) return;
      if (e.data.type === 'scp-stage5-unlock-prepare') {
        prepare();
      } else if (e.data.type === 'scp-stage5-unlock-run') {
        run({ skipPreRoll: Boolean(e.data.skipPreRoll) });
      } else if (e.data.type === 'scp-set-stage5-visible') {
        const vis = Boolean(e.data.visible);
        if (typeof setStage5UnlockedState === 'function') setStage5UnlockedState(vis);
        if (typeof setStage5Visible === 'function') setStage5Visible(vis, { keepConcealed: false });
      }
    });

    return {
      prepare,
      run,
      finish,
      isRunning: () => isRunning,
      PHASES,
    };
  }

  global.SCPStage5Unlock = {
    initStage5BossUnlock,
    PHASES,
    TOTAL_DURATION,
  };
})(window);
