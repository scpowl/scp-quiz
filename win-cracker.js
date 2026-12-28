/* ==========================================================================
   SCP QUIZ ROYALE — REALISTIC 3D PARTY CRACKER & FOIL CONFETTI ENGINE
   Replaces flat 2D Canvas rectangles with:
   1. Illustrated 3D-shaded SVG party poppers at bottom-left & bottom-right
      with anticipation squash, recoil impulse, star flash & soft dust puffs.
   2. Helical twisted metallic foil streamers (カールリボン) uncoiling in flight.
   3. True CSS 3D double-sided paper & metallic-foil confetti (glossy curved
      front with specular sheen + matte paper/silver backing) driven by
      coupled aerodynamic drag + leaf-flutter physics on composite-only props.
   ========================================================================== */

(() => {
  'use strict';

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeOutBack = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const x = clamp(t, 0, 1) - 1;
    return 1 + c3 * x * x * x + c1 * x * x;
  };
  const easeInQuad = (t) => {
    const c = clamp(t, 0, 1);
    return c * c;
  };

  let uidCounter = 0;

  // Material Palettes — each entry has a multi-stop glossy metallic/satin front
  // AND a realistic matte paper / brushed-silver backing so 3D flips flash vividly!
  const WIN_MATERIALS = [
    // Brushed Royal Gold Foil (dominant royal celebration accent)
    { id: 'gold',      c0: '#fff8c8', c1: '#f0be2d', c2: '#b37909', edge: '#8c5d05', back0: '#f5eed6', back1: '#dfd1a4', weight: 30 },
    // Satin Casino Crimson
    { id: 'crimson',   c0: '#ff6c74', c1: '#d91a26', c2: '#8a0a13', edge: '#6d070e', back0: '#f9e5e6', back1: '#e3bfc2', weight: 24 },
    // Royal Navy Foil
    { id: 'navy',      c0: '#5c7be0', c1: '#1d3282', c2: '#0d194a', edge: '#091134', back0: '#e7ecf8', back1: '#c6d0e8', weight: 20 },
    // Champagne Pearl Foil (with warm gold underside)
    { id: 'champagne', c0: '#ffffff', c1: '#f3ebd8', c2: '#cfc09e', edge: '#a69774', back0: '#f4d47c', back1: '#c89b2e', weight: 14 },
    // Satin Rose-Gold / Copper Foil
    { id: 'rosegold',  c0: '#ffe3d2', c1: '#e59a74', c2: '#a85a38', edge: '#7d3f24', back0: '#f7ece5', back1: '#dfc7b8', weight: 12 },
  ];

  const FINISH_MATERIALS = [
    // Brushed Royal Gold Foil
    { id: 'gold',      c0: '#fff8c8', c1: '#f0be2d', c2: '#b37909', edge: '#8c5d05', back0: '#f5eed6', back1: '#dfd1a4', weight: 28 },
    // Joker Royal Amethyst Foil
    { id: 'amethyst',  c0: '#d59bff', c1: '#7d2ed6', c2: '#3f1178', edge: '#2b0954', back0: '#efe6fb', back1: '#ceb7eb', weight: 28 },
    // Satin Crimson
    { id: 'crimson',   c0: '#ff6c74', c1: '#d91a26', c2: '#8a0a13', edge: '#6d070e', back0: '#f9e5e6', back1: '#e3bfc2', weight: 22 },
    // Champagne Silver Foil
    { id: 'silver',    c0: '#ffffff', c1: '#e2e7f2', c2: '#a5afc4', edge: '#7b859c', back0: '#f2e8ff', back1: '#cbb8e6', weight: 12 },
    // Deep Midnight Indigo
    { id: 'indigo',    c0: '#6476d9', c1: '#232e73', c2: '#10153d', edge: '#090d29', back0: '#e6e8f6', back1: '#c3c8e6', weight: 10 },
  ];

  function pickMaterial(palette) {
    let total = 0;
    for (let i = 0; i < palette.length; i++) total += palette[i].weight;
    let r = Math.random() * total;
    for (let i = 0; i < palette.length; i++) {
      r -= palette[i].weight;
      if (r <= 0) return palette[i];
    }
    return palette[0];
  }

  // Build richly shaded 3D conical Party Cracker SVG (distinct WIN vs FINISH theme)
  function buildPopperSvg(uid, isFinish) {
    const stripeMain0 = isFinish ? '#9d4edd' : '#e0242c';
    const stripeMain1 = isFinish ? '#4a148c' : '#8c0d14';
    const baseDark = isFinish ? '#1c0f38' : '#121d4f';
    const baseMid  = isFinish ? '#3b1f70' : '#253885';
    const baseLite = isFinish ? '#6a3eb5' : '#4a62bd';
    const mouthInner = isFinish ? '#1a0a30' : '#0f1329';

    return `
      <svg class="wc-popper-svg" viewBox="0 0 180 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <!-- Cylindrical cone lighting (lit top-left edge -> shaded lower belly) -->
          <linearGradient id="wcConeBody-${uid}" x1="18%" y1="22%" x2="88%" y2="82%">
            <stop offset="0%" stop-color="${baseLite}"/>
            <stop offset="34%" stop-color="${baseMid}"/>
            <stop offset="76%" stop-color="${baseDark}"/>
            <stop offset="100%" stop-color="#080c1f"/>
          </linearGradient>
          <!-- Metallic gold foil stripe sheen -->
          <linearGradient id="wcGoldFoil-${uid}" x1="12%" y1="15%" x2="90%" y2="86%">
            <stop offset="0%" stop-color="#fff8cc"/>
            <stop offset="32%" stop-color="#f5c63b"/>
            <stop offset="68%" stop-color="#c98d12"/>
            <stop offset="100%" stop-color="#7c5206"/>
          </linearGradient>
          <!-- Accent ribbon stripe -->
          <linearGradient id="wcAccentStripe-${uid}" x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stop-color="${stripeMain0}"/>
            <stop offset="65%" stop-color="${stripeMain1}"/>
            <stop offset="100%" stop-color="#3b0408"/>
          </linearGradient>
          <!-- Soft cylindrical specular highlight glaze across the entire cone -->
          <linearGradient id="wcConeGlaze-${uid}" x1="14%" y1="28%" x2="84%" y2="74%">
            <stop offset="0%" stop-color="rgba(255,255,255,0.42)"/>
            <stop offset="22%" stop-color="rgba(255,255,255,0.12)"/>
            <stop offset="56%" stop-color="rgba(255,255,255,0)"/>
            <stop offset="100%" stop-color="rgba(6,8,20,0.44)"/>
          </linearGradient>
          <!-- Inner hollow barrel shadow -->
          <radialGradient id="wcBarrelIn-${uid}" cx="48%" cy="54%" r="58%">
            <stop offset="0%" stop-color="#060712"/>
            <stop offset="68%" stop-color="${mouthInner}"/>
            <stop offset="100%" stop-color="#4e340e"/>
          </radialGradient>
          <!-- Clip path matching exact tapered cone silhouette -->
          <clipPath id="wcConeClip-${uid}">
            <path d="M26,184 L68,54 C84,41 124,52 142,84 L38,194 C31,196 24,191 26,184 Z"/>
          </clipPath>
        </defs>

        <!-- Pull-string & little gold pull ring at cone tail -->
        <path d="M31,191 C20,201 12,202 8,210" fill="none" stroke="#e9dec4" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="8" cy="211" r="6.5" fill="none" stroke="url(#wcGoldFoil-${uid})" stroke-width="3"/>

        <!-- Main 3D shaded tapered cone -->
        <g clip-path="url(#wcConeClip-${uid})">
          <path d="M26,184 L68,54 C84,41 124,52 142,84 L38,194 C31,196 24,191 26,184 Z" fill="url(#wcConeBody-${uid})"/>

          <!-- Diagonal candy/casino foil spiral bands wrapping around cone -->
          <path d="M40,95 L118,52 L130,68 L48,116 Z" fill="url(#wcGoldFoil-${uid})"/>
          <path d="M34,126 L132,74 L142,92 L42,148 Z" fill="url(#wcAccentStripe-${uid})"/>
          <path d="M28,154 L122,104 L132,120 L34,174 Z" fill="url(#wcGoldFoil-${uid})"/>
          <path d="M24,178 L102,136 L110,150 L29,194 Z" fill="url(#wcAccentStripe-${uid})"/>

          <!-- Cylindrical specular highlight + underside ambient shadow glaze -->
          <path d="M26,184 L68,54 C84,41 124,52 142,84 L38,194 C31,196 24,191 26,184 Z" fill="url(#wcConeGlaze-${uid})"/>
        </g>

        <!-- Crisp dark outline around cone silhouette -->
        <path d="M26,184 L68,54 C84,41 124,52 142,84 L38,194 C31,196 24,191 26,184 Z"
              fill="none" stroke="#141c3d" stroke-width="2.4" stroke-linejoin="round"/>

        <!-- Gold decorative tail cap -->
        <path d="M26,184 L39,170 L49,182 L38,194 C31,196 24,191 26,184 Z"
              fill="url(#wcGoldFoil-${uid})" stroke="#141c3d" stroke-width="1.8"/>

        <!-- Fluted/crinkled metallic foil collar lip around barrel mouth -->
        <ellipse cx="105" cy="69" rx="41" ry="18.5" transform="rotate(37 105 69)"
                 fill="url(#wcGoldFoil-${uid})" stroke="#141c3d" stroke-width="2.3"/>
        <ellipse cx="106.5" cy="67.5" rx="34" ry="13.5" transform="rotate(37 106.5 67.5)"
                 fill="url(#wcBarrelIn-${uid})" stroke="#f7cf56" stroke-width="1.6"/>
        <!-- Subtle inner gold paper rim glint -->
        <path d="M84,49 C98,46 118,56 128,72" fill="none" stroke="rgba(255,248,205,0.78)" stroke-width="2.2" stroke-linecap="round"/>
      </svg>
    `;
  }

  function buildMuzzleFlashSvg(uid) {
    return `
      <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="wcFlashGlow-${uid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.96"/>
            <stop offset="32%" stop-color="#ffe787" stop-opacity="0.78"/>
            <stop offset="68%" stop-color="#f5a623" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#f5a623" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="56" fill="url(#wcFlashGlow-${uid})"/>
        <path d="M60,8 L66,46 L102,24 L74,54 L112,62 L73,68 L98,98 L65,75 L58,112 L52,74 L20,96 L46,66 L10,58 L47,52 L24,22 L54,46 Z"
              fill="#fffdf0" opacity="0.92"/>
      </svg>
    `;
  }

  // Build realistic curved / sculpted paper & metallic foil confetti SVG faces
  // Shapes: 'curvedRect' | 'curvedStrip' | 'diamond' | 'disc' | 'suit'
  function buildConfettiPieceDOM(mat, shape, suitChar, isFrontPlane, sizeMul = 1.0) {
    const uid = ++uidCounter;
    const fgId = `wcf-${uid}`;
    const bgId = `wcb-${uid}`;

    let w = 20;
    let h = 13;
    let frontPath = '';
    let highlightPath = '';
    let backPath = '';
    let vb = '0 0 24 18';

    if (shape === 'curvedRect') {
      w = lerp(16, 26, Math.random());
      h = w * lerp(0.58, 0.78, Math.random());
      vb = '0 0 26 18';
      // Gently cupped / curled paper rectangle (NOT a rigid straight-edge box!)
      frontPath = `<path d="M2.5,3.2 C8.5,0.6 17.5,1.2 24.0,3.8 L22.2,15.6 C16.0,13.6 8.2,14.2 1.8,16.4 Z" fill="url(#${fgId})" stroke="${mat.edge}" stroke-opacity="0.34" stroke-width="0.75"/>`;
      // Specular paper bend crease highlight
      highlightPath = `<path d="M5.5,2.6 C11.5,1.8 16.5,2.4 20.5,4.2 L18.4,14.4 C13.8,13.5 9.2,13.8 4.2,15.2 Z" fill="rgba(255,255,255,0.32)"/>`;
      backPath = `<path d="M2.5,3.2 C8.5,0.6 17.5,1.2 24.0,3.8 L22.2,15.6 C16.0,13.6 8.2,14.2 1.8,16.4 Z" fill="url(#${bgId})" stroke="rgba(40,42,58,0.20)" stroke-width="0.75"/>`;
    } else if (shape === 'curvedStrip') {
      w = lerp(22, 34, Math.random());
      h = lerp(8.0, 12.0, Math.random());
      vb = '0 0 34 12';
      // Gently S-waved metallic foil ribbon chip
      frontPath = `<path d="M1.5,4.2 C9.5,0.2 21.5,7.2 32.5,2.2 L31.2,8.4 C20.5,13.2 9.2,6.4 1.0,10.2 Z" fill="url(#${fgId})" stroke="${mat.edge}" stroke-opacity="0.32" stroke-width="0.7"/>`;
      highlightPath = `<path d="M7.5,3.4 C14.5,2.2 20.5,5.6 26.8,4.0 L25.6,7.8 C19.5,9.4 13.8,6.2 6.8,7.4 Z" fill="rgba(255,255,255,0.36)"/>`;
      backPath = `<path d="M1.5,4.2 C9.5,0.2 21.5,7.2 32.5,2.2 L31.2,8.4 C20.5,13.2 9.2,6.4 1.0,10.2 Z" fill="url(#${bgId})" stroke="rgba(40,42,58,0.20)" stroke-width="0.7"/>`;
    } else if (shape === 'diamond') {
      w = lerp(14, 21, Math.random());
      h = w * lerp(1.15, 1.38, Math.random());
      vb = '0 0 20 26';
      // Sculpted foil diamond / lozenge
      frontPath = `<path d="M10,1.2 C13.2,6.5 16.5,10.2 18.8,13 C16.2,16.2 13.0,20.2 10,24.8 C7.0,20.2 3.8,16.2 1.2,13 C3.5,10.2 6.8,6.5 10,1.2 Z" fill="url(#${fgId})" stroke="${mat.edge}" stroke-opacity="0.36" stroke-width="0.75"/>`;
      highlightPath = `<path d="M10,2.5 L15.5,13 L10,13 Z" fill="rgba(255,255,255,0.32)"/>`;
      backPath = `<path d="M10,1.2 C13.2,6.5 16.5,10.2 18.8,13 C16.2,16.2 13.0,20.2 10,24.8 C7.0,20.2 3.8,16.2 1.2,13 C3.5,10.2 6.8,6.5 10,1.2 Z" fill="url(#${bgId})" stroke="rgba(40,42,58,0.20)" stroke-width="0.75"/>`;
    } else if (shape === 'disc') {
      w = lerp(11.5, 17, Math.random());
      h = w;
      vb = '0 0 20 20';
      // Embossed metallic foil dot punch
      frontPath = `<circle cx="10" cy="10" r="8.6" fill="url(#${fgId})" stroke="${mat.edge}" stroke-opacity="0.34" stroke-width="0.75"/>`;
      highlightPath = `<ellipse cx="7.6" cy="7.2" rx="4.2" ry="2.4" transform="rotate(-32 7.6 7.2)" fill="rgba(255,255,255,0.44)"/>`;
      backPath = `<circle cx="10" cy="10" r="8.6" fill="url(#${bgId})" stroke="rgba(40,42,58,0.20)" stroke-width="0.75"/>`;
    } else {
      // Embossed Casino Suit foil cutout (♠ ♥ ♦ ♣)
      w = lerp(16, 23, Math.random());
      h = w * 1.1;
      vb = '0 0 24 26';
      let suitD = '';
      if (suitChar === '♠') {
        suitD = 'M12,2 C7.5,7.8 3,11.6 3,15.5 C3,18.6 5.5,20.6 8.2,20.6 C9.8,20.6 10.9,19.8 11.4,18.9 C11.1,21.2 10.2,22.8 8.6,24 L15.4,24 C13.8,22.8 12.9,21.2 12.6,18.9 C13.1,19.8 14.2,20.6 15.8,20.6 C18.5,20.6 21,18.6 21,15.5 C21,11.6 16.5,7.8 12,2 Z';
      } else if (suitChar === '♥') {
        suitD = 'M12,23.2 C6.2,18.4 2.4,14.2 2.4,9.6 C2.4,5.8 5.2,3.2 8.4,3.2 C10.3,3.2 11.4,4.2 12,5.6 C12.6,4.2 13.7,3.2 15.6,3.2 C18.8,3.2 21.6,5.8 21.6,9.6 C21.6,14.2 17.8,18.4 12,23.2 Z';
      } else if (suitChar === '♦') {
        suitD = 'M12,1.8 C15.4,7.4 18.6,10.6 21.6,13 C18.6,15.4 15.4,18.6 12,24.2 C8.6,18.6 5.4,15.4 2.4,13 C5.4,10.6 8.6,7.4 12,1.8 Z';
      } else {
        suitD = 'M12,2.4 C9.3,2.4 7.3,4.4 7.3,6.9 C7.3,8.1 7.8,9.2 8.6,9.9 C6.2,9.4 3.4,11.0 3.4,13.9 C3.4,16.5 5.6,18.4 8.2,18.4 C9.8,18.4 10.9,17.6 11.4,16.6 C11.1,19.4 10.1,21.8 8.4,23.6 L15.6,23.6 C13.9,21.8 12.9,19.4 12.6,16.6 C13.1,17.6 14.2,18.4 15.8,18.4 C18.4,18.4 20.6,16.5 20.6,13.9 C20.6,11.0 17.8,9.4 15.4,9.9 C16.2,9.2 16.7,8.1 16.7,6.9 C16.7,4.4 14.7,2.4 12,2.4 Z';
      }
      frontPath = `<path d="${suitD}" fill="url(#${fgId})" stroke="${mat.edge}" stroke-opacity="0.38" stroke-width="0.75"/>`;
      highlightPath = `<path d="${suitD}" fill="rgba(255,255,255,0.22)" transform="translate(-0.7 -0.7) scale(0.92)"/>`;
      backPath = `<path d="${suitD}" fill="url(#${bgId})" stroke="rgba(40,42,58,0.20)" stroke-width="0.75"/>`;
    }

    if (!isFrontPlane) {
      w *= 0.80;
      h *= 0.80;
    }
    w *= sizeMul;
    h *= sizeMul;

    const wrap = document.createElement('div');
    wrap.className = 'wc-confetti-wrap';
    wrap.style.setProperty('--cf-w', `${w.toFixed(1)}px`);
    wrap.style.setProperty('--cf-h', `${h.toFixed(1)}px`);

    wrap.innerHTML = `
      <div class="wc-confetti-card">
        <span class="wc-confetti-face wc-confetti-front">
          <svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <linearGradient id="${fgId}" x1="8%" y1="6%" x2="94%" y2="94%">
                <stop offset="0%" stop-color="${mat.c0}"/>
                <stop offset="46%" stop-color="${mat.c1}"/>
                <stop offset="100%" stop-color="${mat.c2}"/>
              </linearGradient>
            </defs>
            ${frontPath}
            ${highlightPath}
          </svg>
        </span>
        <span class="wc-confetti-face wc-confetti-back">
          <svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <linearGradient id="${bgId}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="${mat.back0}"/>
                <stop offset="100%" stop-color="${mat.back1}"/>
              </linearGradient>
            </defs>
            ${backPath}
          </svg>
        </span>
      </div>
    `;

    return {
      wrap,
      card: wrap.firstElementChild,
      w,
      h,
    };
  }

  // Build curled helical metallic foil streamer (カールリボン)
  function buildStreamerDOM(mat, isFrontPlane) {
    const uid = ++uidCounter;
    const fId = `wcsf-${uid}`;
    const bId = `wcsb-${uid}`;
    const w = (isFrontPlane ? 1.0 : 0.8) * lerp(92, 146, Math.random());
    const h = w * 0.24;

    const wrap = document.createElement('div');
    wrap.className = 'wc-streamer-wrap';
    wrap.style.setProperty('--st-w', `${w.toFixed(1)}px`);
    wrap.style.setProperty('--st-h', `${h.toFixed(1)}px`);

    // 3.5 corkscrew turns with shaded underside segments + lit metallic front twists
    wrap.innerHTML = `
      <svg class="wc-streamer-svg" viewBox="0 0 140 34" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${fId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${mat.c0}"/>
            <stop offset="45%" stop-color="${mat.c1}"/>
            <stop offset="100%" stop-color="${mat.c2}"/>
          </linearGradient>
          <linearGradient id="${bId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${mat.c2}"/>
            <stop offset="100%" stop-color="${mat.back1}"/>
          </linearGradient>
        </defs>
        <!-- Shaded rear underside loops of the corkscrew ribbon -->
        <path d="M16,25 C22,25 27,9 34,9 L39,13 C32,13 27,29 21,29 Z
                 M54,25 C60,25 65,9 72,9 L77,13 C70,13 65,29 59,29 Z
                 M92,25 C98,25 103,9 110,9 L115,13 C108,13 103,29 97,29 Z"
              fill="url(#${bId})" opacity="0.92"/>
        <!-- Bright lit metallic front twists overlapping rear loops -->
        <path d="M2,11 C9,7 14,22 21,26 L16,30 C9,26 4,14 0,16 Z
                 M34,9 C42,9 48,24 59,26 L54,30 C44,28 38,14 31,13 Z
                 M72,9 C80,9 86,24 97,26 L92,30 C82,28 76,14 69,13 Z
                 M110,9 C119,9 126,21 138,16 L136,22 C124,27 116,15 107,13 Z"
              fill="url(#${fId})" stroke="${mat.edge}" stroke-opacity="0.34" stroke-width="0.65"/>
        <!-- Fine specular ribbon gleams -->
        <path d="M37,11.5 C43,12.5 47,20 53,24.5 M75,11.5 C81,12.5 85,20 91,24.5 M113,11.5 C120,12 126,18 134,17.5"
              fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="1.35" stroke-linecap="round"/>
      </svg>
    `;

    return { wrap, svg: wrap.firstElementChild, w, h };
  }

  class WinCrackerCelebration {
    constructor({ resultStageEl, device }) {
      this.resultStageEl = resultStageEl;
      this.stageWorldEl = resultStageEl ? resultStageEl.querySelector('.stage-world') : null;
      this.device = device === 'mobile' ? 'mobile' : 'pc';
      this.rafId = 0;
      this.sfxTimer = 0;
      this.secondWaveTimer = 0;
      this.reducedTimer = 0;
      this.isPlaying = false;
      this.particles = [];
      this.streamers = [];
      this.puffs = [];
      this.poppers = null;

      this.backPlane = document.createElement('div');
      this.backPlane.className = 'win-cracker-plane win-cracker-plane-back';
      this.backPlane.setAttribute('aria-hidden', 'true');

      this.frontPlane = document.createElement('div');
      this.frontPlane.className = 'win-cracker-plane win-cracker-plane-front';
      this.frontPlane.setAttribute('aria-hidden', 'true');

      const mountTarget = this.stageWorldEl || this.resultStageEl;
      if (mountTarget) {
        mountTarget.appendChild(this.backPlane);
        mountTarget.appendChild(this.frontPlane);
      }

      this._onVisChange = () => {
        if (document.hidden && this.isPlaying) {
          this.stop();
        }
      };
      document.addEventListener('visibilitychange', this._onVisChange);
    }

    stop() {
      this.isPlaying = false;
      if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }
      if (this.sfxTimer) { clearTimeout(this.sfxTimer); this.sfxTimer = 0; }
      if (this.secondWaveTimer) { clearTimeout(this.secondWaveTimer); this.secondWaveTimer = 0; }
      if (this.reducedTimer) { clearTimeout(this.reducedTimer); this.reducedTimer = 0; }
      this.particles = [];
      this.streamers = [];
      this.puffs = [];
      this.poppers = null;
      this.backPlane.replaceChildren();
      this.frontPlane.replaceChildren();
    }

    play({ mode = 'win' } = {}) {
      this.stop();
      if (!this.resultStageEl) return;

      const isFinish = mode === 'finish';
      const palette = isFinish ? FINISH_MATERIALS : WIN_MATERIALS;
      const rect = this.resultStageEl.getBoundingClientRect();
      const W = Math.max(320, rect.width || (this.device === 'mobile' ? 390 : 1280));
      const H = Math.max(320, rect.height || (this.device === 'mobile' ? 844 : 720));

      // Play crowd cheer SFX (50% volume) immediately as WIN / FINISH celebration starts
      if (window.SCPBgm && typeof window.SCPBgm.playSfx === 'function') {
        window.SCPBgm.playSfx('cheer');
      }

      // Respect prefers-reduced-motion: gentle static confetti bloom (opacity-only) + SFX
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        if (window.SCPBgm && typeof window.SCPBgm.playSfx === 'function') {
          window.SCPBgm.playSfx('cracker');
        }
        this._renderReducedMotionStill(W, H, palette);
        return;
      }

      this.isPlaying = true;

      // 1. Mount dual Party Cracker cones (bottom-left & bottom-right corners)
      const uidL = ++uidCounter;
      const uidR = ++uidCounter;
      const leftAnchor = document.createElement('div');
      leftAnchor.className = 'wc-popper-anchor wc-popper-left';
      leftAnchor.innerHTML = `
        <div class="wc-popper-rig">
          ${buildPopperSvg(uidL, isFinish)}
          <div class="wc-muzzle-flash">${buildMuzzleFlashSvg(uidL)}</div>
        </div>
      `;

      const rightAnchor = document.createElement('div');
      rightAnchor.className = 'wc-popper-anchor wc-popper-right';
      rightAnchor.innerHTML = `
        <div class="wc-popper-rig">
          ${buildPopperSvg(uidR, isFinish)}
          <div class="wc-muzzle-flash">${buildMuzzleFlashSvg(uidR)}</div>
        </div>
      `;

      this.frontPlane.appendChild(leftAnchor);
      this.frontPlane.appendChild(rightAnchor);

      this.poppers = {
        leftAnchor,
        rightAnchor,
        leftRig: leftAnchor.querySelector('.wc-popper-rig'),
        rightRig: rightAnchor.querySelector('.wc-popper-rig'),
        leftFlash: leftAnchor.querySelector('.wc-muzzle-flash'),
        rightFlash: rightAnchor.querySelector('.wc-muzzle-flash'),
      };

      // Muzzle positions in stage pixels (aligned precisely to cone mouths)
      const isMob = this.device === 'mobile';
      const heightScale = H / 720;
      const muzzleLeft = {
        x: W * (isMob ? 0.140 : 0.074),
        y: H * (isMob ? 0.880 : 0.840),
      };
      const muzzleRight = {
        x: W * (isMob ? 0.860 : 0.926),
        y: H * (isMob ? 0.880 : 0.840),
      };

      // 2. Spawn soft smoke / paper-dust puffs at each barrel opening
      const spawnPuffs = (origin, dirX) => {
        for (let i = 0; i < 4; i++) {
          const el = document.createElement('div');
          el.className = 'wc-smoke-puff';
          const size = lerp(isMob ? 30 : 40, isMob ? 60 : 82, Math.random());
          el.style.setProperty('--puff-size', `${size.toFixed(0)}px`);
          this.frontPlane.appendChild(el);
          const ang = (dirX > 0 ? -Math.PI * (isMob ? 0.36 : 0.26) : -Math.PI * (isMob ? 0.64 : 0.74)) + lerp(-0.32, 0.32, Math.random());
          const spd = lerp(110, 260, Math.random()) * heightScale;
          this.puffs.push({
            el,
            x: origin.x + dirX * lerp(4, 18, Math.random()),
            y: origin.y - lerp(4, 16, Math.random()),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            startScale: lerp(0.35, 0.55, Math.random()),
            endScale: lerp(1.55, 2.35, Math.random()),
            life: lerp(0.55, 0.88, Math.random()),
            delay: 0.12 + i * 0.028,
          });
        }
      };
      spawnPuffs(muzzleLeft, 1);
      spawnPuffs(muzzleRight, -1);

      // 3. Spawn helical twisted metallic streamers (7 per cracker on PC, 6 on Mobile)
      const streamerPerSide = isMob ? 6 : 7;
      const spawnStreamers = (origin, dirX) => {
        for (let i = 0; i < streamerPerSide; i++) {
          const mat = pickMaterial(palette);
          const isFront = i % 3 !== 0;
          const dom = buildStreamerDOM(mat, isFront);
          (isFront ? this.frontPlane : this.backPlane).appendChild(dom.wrap);

          const baseDeg = isMob ? -72 : -50;
          const fanHalf = isMob ? 15 : 22;
          const deg = dirX > 0
            ? baseDeg + lerp(-fanHalf, fanHalf, i / Math.max(1, streamerPerSide - 1)) + lerp(-3, 3, Math.random())
            : (180 - baseDeg) - lerp(-fanHalf, fanHalf, i / Math.max(1, streamerPerSide - 1)) + lerp(-3, 3, Math.random());
          const rad = (deg * Math.PI) / 180;
          // Scale vertical reach by H / 720 so tall Mobile & wide PC both arc past the Crown!
          const speed = lerp(isMob ? 1280 : 1220, isMob ? 1920 : 1960, Math.random()) * heightScale;

          this.streamers.push({
            el: dom.wrap,
            x: origin.x,
            y: origin.y,
            vx: Math.cos(rad) * speed * (isMob ? 0.72 : 1.05),
            vy: Math.sin(rad) * speed,
            drag: lerp(1.65, 2.25, Math.random()),
            gravity: lerp(135, 195, Math.random()) * heightScale,
            rotZ: deg + (dirX < 0 ? 180 : 0),
            rotX: lerp(-25, 25, Math.random()),
            vRotX: lerp(70, 140, Math.random()) * (Math.random() < 0.5 ? 1 : -1),
            swayFreq: lerp(2.1, 3.6, Math.random()),
            swayPhase: Math.random() * Math.PI * 2,
            swayAmp: lerp(22, 46, Math.random()),
            delay: 0.13 + lerp(0, 0.06, Math.random()),
            maxLife: lerp(3.6, 4.9, Math.random()),
          });
        }
      };
      spawnStreamers(muzzleLeft, 1);
      spawnStreamers(muzzleRight, -1);

      // 4. Spawn true-3D double-sided paper & metallic foil confetti
      const shapes = ['curvedRect', 'curvedRect', 'curvedRect', 'curvedStrip', 'curvedStrip', 'diamond', 'disc', 'suit'];
      const suits = ['♠', '♥', '♦', '♣'];
      const perSide = isMob ? 34 : 44;
      const sizeMul = isMob ? 0.84 : 1.04;

      const spawnConfettiBatch = (origin, dirX, count, delayMin, delayMax, speedMul = 1.0) => {
        for (let i = 0; i < count; i++) {
          const mat = pickMaterial(palette);
          const shape = shapes[Math.floor(Math.random() * shapes.length)];
          const suitChar = suits[Math.floor(Math.random() * suits.length)];
          const isFront = Math.random() < 0.68;
          const dom = buildConfettiPieceDOM(mat, shape, suitChar, isFront, sizeMul);
          (isFront ? this.frontPlane : this.backPlane).appendChild(dom.wrap);

          // Fan out across a lush conical plume reaching the top crown & across full width
          const baseDeg = isMob ? -73 : -50;
          const spreadDeg = isMob ? 17 : 27;
          const rawDeg = baseDeg + (Math.random() - 0.5) * 2 * spreadDeg;
          const deg = dirX > 0 ? rawDeg : (180 - rawDeg);
          const rad = (deg * Math.PI) / 180;

          const speed = lerp(isMob ? 1050 : 1020, isMob ? 2150 : 2120, Math.pow(Math.random(), 0.72)) * heightScale * speedMul;

          this.particles.push({
            wrap: dom.wrap,
            card: dom.card,
            x: origin.x + dirX * lerp(-6, 12, Math.random()),
            y: origin.y + lerp(-10, 8, Math.random()),
            vx: Math.cos(rad) * speed * (isMob ? 0.78 : 1.12),
            vy: Math.sin(rad) * speed,
            // Realistic paper air-drag: fast energetic launch -> rapid deceleration near upper card -> serene flutter
            drag: lerp(1.65, 2.55, Math.random()),
            gravity: lerp(130, 215, Math.random()) * heightScale,
            termVy: lerp(78, 146, Math.random()) * heightScale,
            // Coupled aerodynamic leaf-flutter parameters
            flutterFreq: lerp(2.5, 4.9, Math.random()),
            flutterAmp: lerp(38, 92, Math.random()) * (W / 1280 + 0.35),
            flutterPhase: Math.random() * Math.PI * 2,
            // True 3D tumble angles (degrees)
            rx: Math.random() * 360,
            ry: Math.random() * 360,
            rz: Math.random() * 360,
            vrx: lerp(150, 390, Math.random()) * (Math.random() < 0.5 ? 1 : -1),
            vry: lerp(180, 440, Math.random()) * (Math.random() < 0.5 ? 1 : -1),
            vrz: lerp(65, 210, Math.random()) * (Math.random() < 0.5 ? 1 : -1),
            depthScale: isFront ? lerp(0.96, 1.28, Math.random()) : lerp(0.72, 0.92, Math.random()),
            delay: lerp(delayMin, delayMax, Math.random()),
            maxLife: lerp(4.2, 5.6, Math.random()),
          });
        }
      };

      // Primary twin explosive pop + tiny trailing secondary flutter wave
      spawnConfettiBatch(muzzleLeft, 1, Math.round(perSide * 0.78), 0.125, 0.175, 1.0);
      spawnConfettiBatch(muzzleRight, -1, Math.round(perSide * 0.78), 0.125, 0.175, 1.0);
      spawnConfettiBatch(muzzleLeft, 1, Math.round(perSide * 0.22), 0.24, 0.33, 0.76);
      spawnConfettiBatch(muzzleRight, -1, Math.round(perSide * 0.22), 0.24, 0.33, 0.76);

      // Fire Cracker SFX cleanly synced with the cone recoil + muzzle flash at 125ms!
      this.sfxTimer = setTimeout(() => {
        this.sfxTimer = 0;
        if (!this.isPlaying) return;
        if (window.SCPBgm && typeof window.SCPBgm.playSfx === 'function') {
          window.SCPBgm.playSfx('cracker');
        }
      }, 125);

      const tStart = performance.now();
      let tPrev = tStart;
      const TOTAL_SEC = 5.85;

      const tick = (now) => {
        if (!this.isPlaying) return;
        const t = (now - tStart) * 0.001;
        const dt = Math.min(0.036, Math.max(0.004, (now - tPrev) * 0.001));
        tPrev = now;

        this._updatePoppers(t, isMob);
        this._updatePuffs(t, dt);
        this._updateStreamers(t, dt, H);
        this._updateConfetti(t, dt, H);

        if (t >= TOTAL_SEC) {
          this.stop();
          return;
        }
        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
    }

    _updatePoppers(t, isMob) {
      if (!this.poppers) return;
      const { leftAnchor, rightAnchor, leftRig, rightRig, leftFlash, rightFlash } = this.poppers;

      // Timeline (sec):
      // 0.00..0.125: Pop into corner + subtle anticipation pull
      // 0.125..0.46: Recoil kickback + elastic recovery + muzzle star flash
      // 0.46..1.45:  Calm proud hold at corner
      // 1.45..2.05:  Gentle tuck away out of corner
      let anchorOpacity = 1;
      let enterOffset = 0; // px inward/outward
      let recoil = 0;
      let sx = 1;
      let sy = 1;
      let flashOpacity = 0;
      let flashScale = 0.35;

      if (t < 0.125) {
        const p = easeOutBack(t / 0.125);
        anchorOpacity = clamp(t / 0.075, 0, 1);
        enterOffset = (1 - p) * 52;
        // Tiny anticipation compression right before ignition
        const sq = clamp((t - 0.08) / 0.045, 0, 1);
        sx = 1 - sq * 0.06;
        sy = 1 + sq * 0.06;
      } else if (t < 0.46) {
        const u = (t - 0.125) / 0.335;
        // Crisp dampened spring recoil along cone barrel
        const kick = Math.exp(-u * 6.5) * Math.cos(u * Math.PI * 2.4);
        recoil = Math.max(-0.25, kick) * 20;
        sx = 1 + Math.exp(-u * 7.5) * 0.14;
        sy = 1 - Math.exp(-u * 7.5) * 0.13;
        if (t < 0.30) {
          const fu = (t - 0.125) / 0.175;
          flashOpacity = fu < 0.2 ? (fu / 0.2) : (1 - (fu - 0.2) / 0.8);
          flashScale = 0.45 + easeOutCubic(fu) * 1.15;
        }
      } else if (t < 1.45) {
        anchorOpacity = 1;
      } else if (t < 2.05) {
        const out = easeInQuad((t - 1.45) / 0.60);
        anchorOpacity = 1 - out;
        enterOffset = out * 46;
      } else {
        anchorOpacity = 0;
      }

      const baseTilt = isMob ? -14 : 6;
      const dxL = -(enterOffset + recoil * 0.72) + (isMob ? 2 : 12);
      const dyL = (enterOffset + recoil * 0.72) - (isMob ? 4 : 8);
      const dxR = (enterOffset + recoil * 0.72) - (isMob ? 2 : 12);
      const dyR = dyL;

      leftAnchor.style.opacity = anchorOpacity.toFixed(3);
      rightAnchor.style.opacity = anchorOpacity.toFixed(3);
      leftAnchor.style.transform = `translate3d(${dxL.toFixed(1)}px, ${dyL.toFixed(1)}px, 0)`;
      rightAnchor.style.transform = `translate3d(${dxR.toFixed(1)}px, ${dyR.toFixed(1)}px, 0)`;

      leftRig.style.transform = `rotate(${baseTilt}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
      rightRig.style.transform = `rotate(${-baseTilt}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

      leftFlash.style.opacity = flashOpacity.toFixed(3);
      rightFlash.style.opacity = flashOpacity.toFixed(3);
      leftFlash.style.transform = `translate3d(-50%, -50%, 0) scale(${flashScale.toFixed(3)}) rotate(${(t * 90).toFixed(1)}deg)`;
      rightFlash.style.transform = `translate3d(-50%, -50%, 0) scale(${flashScale.toFixed(3)}) rotate(${(-t * 90).toFixed(1)}deg)`;
    }

    _updatePuffs(t, dt) {
      for (let i = 0; i < this.puffs.length; i++) {
        const p = this.puffs[i];
        const age = t - p.delay;
        if (age <= 0 || age >= p.life) {
          p.el.style.opacity = '0';
          continue;
        }
        const dragFactor = Math.exp(-3.4 * dt);
        p.vx *= dragFactor;
        p.vy = p.vy * dragFactor - 18 * dt; // soft upward drift
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const u = age / p.life;
        const sc = lerp(p.startScale, p.endScale, easeOutCubic(u));
        const op = u < 0.18 ? (u / 0.18) * 0.68 : (1 - (u - 0.18) / 0.82) * 0.68;
        p.el.style.opacity = op.toFixed(3);
        p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
      }
    }

    _updateStreamers(t, dt, H) {
      for (let i = 0; i < this.streamers.length; i++) {
        const s = this.streamers[i];
        const age = t - s.delay;
        if (age <= 0 || age >= s.maxLife) {
          s.el.style.opacity = '0';
          continue;
        }

        const dragFactor = Math.exp(-s.drag * dt);
        s.vx *= dragFactor;
        s.vy = s.vy * dragFactor + s.gravity * dt;

        const sway = Math.sin(age * s.swayFreq + s.swayPhase) * s.swayAmp;
        s.x += (s.vx + sway) * dt;
        s.y += s.vy * dt;
        // Oscillate ribbon roll smoothly within ±46deg so helical curls stay dimensional (never 1px edge-on!)
        s.rotX = Math.sin(age * (Math.abs(s.vRotX) * 0.035) + s.swayPhase) * 46;

        // Ribbon aligns smoothly toward its flight vector as it arcs
        const targetAngle = (Math.atan2(s.vy, s.vx + sway * 0.5) * 180) / Math.PI;
        let diff = targetAngle - s.rotZ;
        while (diff > 180) diff -= 360;
        while (diff < -180) diff += 360;
        s.rotZ += diff * Math.min(1, dt * 3.2);

        // Energetic uncoil scaleX from 0.25 -> 1.0 over first 280ms
        const uncoil = easeOutCubic(clamp(age / 0.28, 0, 1));
        const scX = 0.22 + uncoil * 0.78;
        const scY = 0.8 + uncoil * 0.2;

        let op = clamp(age / 0.06, 0, 1);
        if (age > s.maxLife - 0.9) op *= clamp((s.maxLife - age) / 0.9, 0, 1);
        if (s.y > H * 0.94) op *= clamp((H * 1.08 - s.y) / (H * 0.14), 0, 1);

        s.el.style.opacity = op.toFixed(3);
        s.el.style.transform =
          `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) ` +
          `rotateZ(${s.rotZ.toFixed(1)}deg) rotateX(${s.rotX.toFixed(1)}deg) ` +
          `scale(${scX.toFixed(3)}, ${scY.toFixed(3)})`;
      }
    }

    _updateConfetti(t, dt, H) {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const age = t - p.delay;
        if (age <= 0 || age >= p.maxLife) {
          p.wrap.style.opacity = '0';
          continue;
        }

        // Exponential paper air resistance + gentle terminal-velocity gravity
        const dragFactor = Math.exp(-p.drag * dt);
        p.vx *= dragFactor;
        p.vy *= dragFactor;
        p.vy += p.gravity * dt;
        if (p.vy > p.termVy) {
          p.vy = lerp(p.vy, p.termVy, Math.min(1, dt * 4.5));
        }

        // Coupled aerodynamic leaf-flutter: kicks in smoothly once blast slows down
        const flutterBlend = clamp((age - 0.18) / 0.45, 0, 1);
        const flutterWave = Math.sin(age * p.flutterFreq + p.flutterPhase);
        const flutterVx = flutterWave * p.flutterAmp * flutterBlend;
        // Slight lift on horizontal glide peaks just like real paper leaves!
        const flutterLift = -Math.abs(Math.cos(age * p.flutterFreq + p.flutterPhase)) * 22 * flutterBlend;

        p.x += (p.vx + flutterVx) * dt;
        p.y += (p.vy + flutterLift) * dt;

        // Spin decelerates naturally from rapid launch tumble to graceful fluttering flip
        const spinDamp = 0.42 + 0.58 * Math.exp(-age * 0.65);
        p.rx += p.vrx * spinDamp * dt;
        p.ry += p.vry * spinDamp * dt;
        p.rz += (p.vrz * spinDamp + flutterWave * 35 * flutterBlend) * dt;

        let op = clamp(age / 0.045, 0, 1);
        if (age > p.maxLife - 0.85) op *= clamp((p.maxLife - age) / 0.85, 0, 1);
        if (p.y > H * 0.92) op *= clamp((H * 1.06 - p.y) / (H * 0.14), 0, 1);

        p.wrap.style.opacity = op.toFixed(3);
        p.wrap.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) scale(${p.depthScale.toFixed(3)})`;
        p.card.style.transform = `rotateX(${p.rx.toFixed(1)}deg) rotateY(${p.ry.toFixed(1)}deg) rotateZ(${p.rz.toFixed(1)}deg)`;
      }
    }

    _renderReducedMotionStill(W, H, palette) {
      const container = document.createElement('div');
      container.className = 'win-cracker-reduced-still';
      const shapes = ['curvedRect', 'curvedStrip', 'diamond', 'disc', 'suit'];
      const suits = ['♠', '♥', '♦', '♣'];
      const count = 24;
      for (let i = 0; i < count; i++) {
        const mat = pickMaterial(palette);
        const dom = buildConfettiPieceDOM(mat, shapes[i % shapes.length], suits[i % suits.length], true);
        const x = lerp(W * 0.08, W * 0.92, Math.random());
        const y = lerp(H * 0.08, H * 0.42, Math.random());
        dom.wrap.style.opacity = '0.92';
        dom.wrap.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        dom.card.style.transform = `rotateZ(${lerp(-40, 40, Math.random()).toFixed(1)}deg) rotateX(${lerp(-25, 25, Math.random()).toFixed(1)}deg)`;
        container.appendChild(dom.wrap);
      }
      this.frontPlane.appendChild(container);
      requestAnimationFrame(() => container.classList.add('is-visible'));
      this.reducedTimer = setTimeout(() => {
        container.classList.remove('is-visible');
        this.reducedTimer = setTimeout(() => this.stop(), 450);
      }, 2600);
    }
  }

  window.WinCrackerCelebration = WinCrackerCelebration;
})();
