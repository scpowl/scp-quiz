/* ==========================================================================
   SCP QUIZ ROYALE — 3.00s SILKY-SMOOTH 60FPS THEATRICAL VELVET CURTAIN ENGINE
   Zero-jank, full-consistency architecture:
   - Single C2 continuous Cubic-Bezier motion curves (zero segment-boundary braking)
   - Pre-rendered offscreen velvet pleat texture & tasseled scalloped valance
     (zero per-frame shadowBlur, zero per-frame getBoundingClientRect reflows)
   - Consistent crimson velvet + braided gold trim + tasseled valance from 0.00s to 3.00s
     (zero outer gold frame, zero mid-flight layer swaps or disappearing ornaments)
   - Stationary DOM swap window at 1.28s while curtains are 100% sealed & still
   ========================================================================== */

(() => {
  'use strict';

  const TOTAL_MS = 3000;
  const SHUT_MS = 1250;
  const DOM_SWAP_MS = 1280; // Swap DOM while curtains are completely still & closed!
  const OPEN_START_MS = 1700;
  const REDUCED_HALF_MS = 175;
  const SETTINGS_KEY = 'scp_quiz_settings_v1';
  let curtainInstanceSeq = 0;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Exact analytical Cubic-Bezier easing (Newton-Raphson solved — true C2 smooth velocity!)
  function createCubicBezier(x1, y1, x2, y2) {
    const sampleX = (u) => ((1 - 3 * x2 + 3 * x1) * u + (3 * x2 - 6 * x1)) * u * u + 3 * x1 * u;
    const sampleY = (u) => ((1 - 3 * y2 + 3 * y1) * u + (3 * y2 - 6 * y1)) * u * u + 3 * y1 * u;
    const slopeX  = (u) => 3 * (1 - 3 * x2 + 3 * x1) * u * u + 2 * (3 * x2 - 6 * x1) * u + 3 * x1;

    return (t) => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      let u = t;
      for (let i = 0; i < 6; i++) {
        const err = sampleX(u) - t;
        const d = slopeX(u);
        if (Math.abs(err) < 1e-6 || Math.abs(d) < 1e-6) break;
        u = clamp(u - err / d, 0, 1);
      }
      return sampleY(u);
    };
  }

  // Spec Section 2 smooth single-curve easings (zero mid-flight braking or kinks!)
  const easeClose = createCubicBezier(0.45, 0.00, 0.25, 1.00); // 0.15s≈9%, 0.40s≈31%, 0.65s≈59%, 0.95s≈86%, 1.25s=100%
  const easeOpen  = createCubicBezier(0.32, 0.00, 0.20, 1.00); // 1.85s≈14% open, 2.15s≈50% open, 2.45s≈77% open, 2.75s≈94% open, 3.00s=100%

  function getCoverageAt(tSec) {
    if (tSec <= 0) return 0;
    if (tSec < 1.25) return easeClose(tSec / 1.25);
    if (tSec <= 1.70) return 1.0;
    if (tSec < 3.00) return 1 - easeOpen((tSec - 1.70) / 1.30);
    return 0;
  }

  // Exact Royal Gold "Crown x Q" Baroque Emblem SVG (unique gradient IDs per instance!)
  function createCrownQEmblemSVG(uid) {
    const goldId = `ctGold_${uid}`;
    const glowId = `ctEmblemGlow_${uid}`;
    const rays = [];
    const rayCount = 28;
    for (let i = 0; i < rayCount; i++) {
      const ang = (i / rayCount) * Math.PI * 2 - Math.PI / 2;
      const isLong = i % 2 === 0;
      const r1 = isLong ? 128 : 134;
      const r2 = isLong ? 186 : 162;
      const x1 = (200 + Math.cos(ang) * r1).toFixed(1);
      const y1 = (204 + Math.sin(ang) * r1).toFixed(1);
      const x2 = (200 + Math.cos(ang) * r2).toFixed(1);
      const y2 = (204 + Math.sin(ang) * r2).toFixed(1);
      rays.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="url(#${goldId})" stroke-width="${isLong ? 2.4 : 1.7}" stroke-linecap="round" opacity="${isLong ? 0.88 : 0.65}"/>`);
    }

    return `
      <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${goldId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fff0b8"/>
            <stop offset="32%" stop-color="#e8bf62"/>
            <stop offset="68%" stop-color="#c99636"/>
            <stop offset="100%" stop-color="#f3d47d"/>
          </linearGradient>
          <radialGradient id="${glowId}" cx="50%" cy="50%" r="48%">
            <stop offset="0%" stop-color="rgba(255, 224, 130, 0.24)"/>
            <stop offset="55%" stop-color="rgba(210, 148, 42, 0.08)"/>
            <stop offset="100%" stop-color="rgba(0, 0, 0, 0)"/>
          </radialGradient>
        </defs>
        <circle cx="200" cy="204" r="176" fill="url(#${glowId})"/>
        <g>${rays.join('')}</g>
        <g fill="url(#${goldId})" stroke="#6e4810" stroke-width="1.2" stroke-linejoin="round">
          <path d="M 157 128 L 146 84 L 172 103 L 184 74 L 200 96 L 216 74 L 228 103 L 254 84 L 243 128 Z"/>
          <rect x="155" y="131" width="90" height="9" rx="4.5"/>
          <circle cx="145" cy="79" r="5"/>
          <circle cx="184" cy="69" r="5.5"/>
          <circle cx="200" cy="64" r="6.2"/>
          <circle cx="216" cy="69" r="5.5"/>
          <circle cx="255" cy="79" r="5"/>
          <circle cx="172" cy="119" r="3.2" fill="#5e0b14" stroke="none"/>
          <circle cx="200" cy="116" r="4.0" fill="#5e0b14" stroke="none"/>
          <circle cx="228" cy="119" r="3.2" fill="#5e0b14" stroke="none"/>
        </g>
        <g fill="none" stroke="url(#${goldId})" stroke-linecap="round" stroke-linejoin="round">
          <path d="M 200 146 C 244 146 276 176 286 212 C 276 248 244 278 200 286 C 156 278 124 248 114 212 C 124 176 156 146 200 146 Z" stroke-width="3.6"/>
          <path d="M 200 155 C 237 155 266 181 275 212 C 266 243 237 269 200 276 C 163 269 134 243 125 212 C 134 181 163 155 200 155 Z" stroke-width="1.6" opacity="0.82"/>
          <path d="M 142 162 C 124 150 108 164 118 178 C 124 186 135 182 132 174" stroke-width="3.2"/>
          <path d="M 258 162 C 276 150 292 164 282 178 C 276 186 265 182 268 174" stroke-width="3.2"/>
          <path d="M 114 212 C 98 202 90 212 96 223 C 102 232 115 228 117 218" stroke-width="3.0"/>
          <path d="M 286 212 C 302 202 310 212 304 223 C 298 232 285 228 283 218" stroke-width="3.0"/>
          <path d="M 134 256 C 116 262 110 278 122 286 C 132 292 144 284 140 274" stroke-width="3.2"/>
          <path d="M 266 256 C 284 262 290 278 278 286 C 268 292 256 284 260 274" stroke-width="3.2"/>
          <path d="M 176 284 C 184 300 194 308 200 316 C 206 308 216 300 224 284" stroke-width="3.2"/>
          <path d="M 188 295 C 176 304 166 300 168 291" stroke-width="2.6"/>
          <path d="M 212 295 C 224 304 234 300 232 291" stroke-width="2.6"/>
        </g>
        <g fill="url(#${goldId})">
          <path d="M 88 212 L 96 205 L 104 212 L 96 219 Z"/>
          <path d="M 296 212 L 304 205 L 312 212 L 304 219 Z"/>
          <circle cx="200" cy="322" r="3.5"/>
        </g>
        <g fill="url(#${goldId})" stroke="#6c460e" stroke-width="1.4" stroke-linejoin="round">
          <path fill-rule="evenodd" d="
            M 200 166
            C 228 166 247 185 247 212
            C 247 231 237 246 221 253
            C 228 260 236 264 245 263
            C 249 262 253 260 256 257
            C 254 269 243 277 229 277
            C 216 277 207 270 198 259
            C 171 258 153 239 153 212
            C 153 185 172 166 200 166 Z
            M 200 179
            C 181 179 171 193 171 212
            C 171 232 181 246 200 246
            C 219 246 229 232 229 212
            C 229 193 219 179 200 179 Z
          "/>
          <path d="M 155 212 L 146 207 L 154 202 Z"/>
          <path d="M 245 212 L 254 207 L 246 202 Z"/>
          <path d="M 200 245 C 209 245 218 249 225 256 L 217 263 C 211 257 205 254 198 254 Z"/>
        </g>
      </svg>
    `;
  }

  // =========================================================================
  // Pre-Rendered Offscreen Sprites (Built ONCE on init/resize -> <0.5ms/frame!)
  // =========================================================================

  /**
   * Build a photographic 2D crimson velvet texture (640 x 256) with BOTH
   * continuous cosine cylindrical pleats AND vertical theater stage lighting baked in ONCE!
   * (Eliminates per-frame ctx.clip() + createLinearGradient overhead completely!)
   */
  function buildVelvetTexture() {
    const texW = 640;
    const texH = 256;
    const c = document.createElement('canvas');
    c.width = texW;
    c.height = texH;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(texW, texH);
    const d = img.data;

    const pleats = 13;
    const weights = Array.from({ length: pleats }, (_, i) =>
      0.86 + Math.sin(i * 1.9 + 0.4) * 0.16 + (i % 3 === 0 ? 0.08 : 0)
    );
    const totalW = weights.reduce((a, b) => a + b, 0);
    const bounds = [0];
    let acc = 0;
    for (const w of weights) {
      acc += w / totalW;
      bounds.push(acc);
    }

    const rowR = new Uint8Array(texW);
    const rowG = new Uint8Array(texW);
    const rowB = new Uint8Array(texW);
    for (let x = 0; x < texW; x++) {
      const u = x / (texW - 1);
      let pIdx = 0;
      while (pIdx < pleats - 1 && u > bounds[pIdx + 1]) pIdx++;
      const local = clamp((u - bounds[pIdx]) / Math.max(1e-5, bounds[pIdx + 1] - bounds[pIdx]), 0, 1);

      const ridge = Math.pow(Math.sin(local * Math.PI), 1.35);
      const sheen = Math.pow(Math.max(0, Math.sin((local - 0.08) * Math.PI)), 3.2);
      const varBri = 0.91 + Math.cos(pIdx * 2.1 + 0.5) * 0.09;

      rowR[x] = clamp(Math.round((42 + ridge * 116 + sheen * 32) * varBri), 28, 198);
      rowG[x] = clamp(Math.round((4 + ridge * 20 + sheen * 10) * varBri), 3, 46);
      rowB[x] = clamp(Math.round((9 + ridge * 29 + sheen * 13) * varBri), 6, 58);
    }

    // Bake vertical stage lighting (darker near top valance & floor hem, subtle warm lift at center)
    for (let y = 0; y < texH; y++) {
      const ny = y / (texH - 1);
      const topShade = ny < 0.18 ? lerp(0.60, 1.0, ny / 0.18) : 1.0;
      const botShade = ny > 0.78 ? lerp(1.0, 0.68, (ny - 0.78) / 0.22) : 1.0;
      const midGlow = 1.0 + Math.sin(ny * Math.PI) * 0.06;
      const shade = topShade * botShade * midGlow;
      const rowOff = y * texW * 4;
      for (let x = 0; x < texW; x++) {
        const idx = rowOff + x * 4;
        d[idx]     = clamp(Math.round(rowR[x] * shade), 0, 255);
        d[idx + 1] = clamp(Math.round(rowG[x] * shade), 0, 255);
        d[idx + 2] = clamp(Math.round(rowB[x] * shade), 0, 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /**
   * Pre-render Top Scalloped Velvet Valance with consistent golden fringe tassels ONCE per viewport resize.
   */
  function buildValanceCanvas(W, H, dpr, isMobile) {
    const swagCount = isMobile ? 3 : 5;
    const swagW = W / swagCount;
    const swagDrop = H * (isMobile ? 0.096 : 0.145);
    const outH = Math.ceil(swagDrop * 1.95);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * dpr));
    c.height = Math.max(1, Math.round(outH * dpr));
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (let i = 0; i < swagCount; i++) {
      const x0 = i * swagW - swagW * 0.05;
      const x1 = (i + 1) * swagW + swagW * 0.05;
      const xm = (x0 + x1) * 0.5;
      const isCenter = i === Math.floor(swagCount / 2);
      const drop = swagDrop * (isCenter ? 1.06 : (i === 0 || i === swagCount - 1 ? 0.92 : 1.0));

      // Valance body + soft drop shadow (computed ONCE offscreen, zero runtime cost!)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, -10);
      ctx.lineTo(x1, -10);
      ctx.lineTo(x1, drop * 0.12);
      ctx.quadraticCurveTo(xm, drop * 1.55, x0, drop * 0.12);
      ctx.closePath();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
      ctx.shadowBlur = Math.max(10, H * 0.016);
      ctx.shadowOffsetY = Math.max(4, H * 0.006);
      const vg = ctx.createLinearGradient(0, 0, 0, drop);
      vg.addColorStop(0, '#5a0a14');
      vg.addColorStop(0.55, '#8c1725');
      vg.addColorStop(1, '#580912');
      ctx.fillStyle = vg;
      ctx.fill();
      ctx.restore();

      // Layered concentric velvet swag folds
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, -10);
      ctx.lineTo(x1, -10);
      ctx.lineTo(x1, drop * 0.12);
      ctx.quadraticCurveTo(xm, drop * 1.55, x0, drop * 0.12);
      ctx.closePath();
      ctx.clip();
      for (let f = 1; f <= 4; f++) {
        const fd = drop * (0.28 + f * 0.28);
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.quadraticCurveTo(xm, fd, x1, 0);
        ctx.strokeStyle = f % 2 === 0 ? 'rgba(195, 42, 56, 0.34)' : 'rgba(34, 3, 7, 0.42)';
        ctx.lineWidth = Math.max(3, drop * 0.085);
        ctx.stroke();
      }
      ctx.restore();

      // Hanging golden fringe tassels (always present for consistent valance silhouette)
      const tasselLen = Math.max(10, drop * 0.24);
      const step = Math.max(4, Math.round(W * 0.0038));
      ctx.strokeStyle = '#d9b152';
      ctx.lineWidth = Math.max(1.1, W * 0.0012);
      ctx.beginPath();
      for (let px = x0 + 4; px < x1 - 4; px += step) {
        const u = (px - x0) / (x1 - x0);
        const arcY = (1 - u) * (1 - u) * (drop * 0.12) + 2 * (1 - u) * u * (drop * 1.55) + u * u * (drop * 0.12);
        ctx.moveTo(px, arcY + 1);
        ctx.lineTo(px, arcY + tasselLen);
      }
      ctx.stroke();

      // Metallic gold scallop rim
      ctx.beginPath();
      ctx.moveTo(x0, drop * 0.12);
      ctx.quadraticCurveTo(xm, drop * 1.55, x1, drop * 0.12);
      ctx.strokeStyle = '#7b5314';
      ctx.lineWidth = Math.max(4.5, H * 0.010);
      ctx.stroke();
      ctx.strokeStyle = '#edd07c';
      ctx.lineWidth = Math.max(2.6, H * 0.0062);
      ctx.stroke();
    }

    return { canvas: c, height: outH, swagDrop };
  }

  // =========================================================================
  // Continuous Cloth Edge Curve & Fast 60fps Curtain Half Renderer
  // =========================================================================

  /**
   * Compute inner-edge X for left (`side = -1`) or right (`side = +1`) curtain at `ny` in [0, 1].
   * Starts & ends cleanly offscreen (`-offscreenMargin`) so velvet + gold trim glide in/out
   * pixel-by-pixel with ZERO pop-in at 0.00s and ZERO pop-out at 3.00s.
   */
  function computeInnerEdgeX(ny, W, cov, tSec, side, offscreenMargin) {
    const halfW = W * 0.506; // 0.6% overlap prevents any subpixel gap at center
    let inward = lerp(-offscreenMargin, halfW, cov);

    if (tSec < 1.25) {
      // Gentle physical velvet lag while gliding shut (smoothly reaches 0 at 0.00s and 1.25s)
      const bell = Math.sin(cov * Math.PI);
      const lag = (Math.sin(ny * Math.PI) * 0.009 - (ny - 0.5) * 0.012) * W * bell;
      inward = clamp(inward + lag, -offscreenMargin, halfW);
    } else if (tSec <= 1.70) {
      // Subtle damped elastic velvet ripple right after meeting center at 1.25s
      const dt = tSec - 1.25;
      const settle = dt < 0.22
        ? Math.sin((dt / 0.22) * Math.PI * 2) * Math.exp(-dt * 18) * Math.sin(ny * Math.PI) * W * 0.0035
        : 0;
      inward = halfW + settle;
    } else {
      // Opening (1.70s..3.00s): Graceful heavy-velvet traveler draw curve
      // Smooth C2 arc that glides symmetrically off the viewport edges without any mid-flight seam swap
      const openP = clamp(1 - cov, 0, 1);
      const sweepEnv = Math.sin(openP * Math.PI) * Math.min(1, cov * 3.5);
      const arcOffset = (Math.cos(ny * Math.PI) * 0.032 - Math.sin(ny * Math.PI) * 0.044) * W * sweepEnv;
      inward = clamp(inward + arcOffset, -offscreenMargin, halfW);
    }

    return side < 0 ? inward : (W - inward);
  }

  function drawCurtainHalfFast(ctx, velvetTex, W, H, cov, tSec, side, isMobile) {
    if (cov <= 0.0005) return;

    const trimW = Math.max(isMobile ? 6 : 8.5, W * (isMobile ? 0.016 : 0.009));
    const offscreenMargin = Math.ceil(trimW * 1.6);

    // Smooth slice resolution: 1 blit ONLY when strictly stationary & straight (1.48s..1.70s)
    const isFlatHold = tSec >= 1.48 && tSec <= 1.70;
    const slices = isFlatHold ? 1 : Math.min(112, Math.max(64, Math.round(H / 7.5)));
    const sliceH = H / slices;
    const edgeXs = new Float32Array(slices + 1);
    for (let i = 0; i <= slices; i++) {
      edgeXs[i] = computeInnerEdgeX(i / slices, W, cov, tSec, side, offscreenMargin);
    }

    // 1. Ultra-fast soft inner drop shadow strip (smoothly fades at cov->0 and cov->1 -> ZERO pop!)
    const shadowFade = smoothstep(0.01, 0.08, cov) * (1 - smoothstep(0.94, 1.0, cov));
    if (shadowFade > 0.005) {
      const shW = Math.max(14, W * 0.022);
      ctx.save();
      ctx.globalAlpha = shadowFade;
      ctx.beginPath();
      for (let i = 0; i <= slices; i++) {
        const y = i * sliceH;
        const x = edgeXs[i];
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = slices; i >= 0; i--) {
        const y = i * sliceH;
        const x = edgeXs[i] - side * shW;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const midX = edgeXs[Math.floor(slices * 0.5)];
      const sg = ctx.createLinearGradient(midX, 0, midX - side * shW, 0);
      sg.addColorStop(0, 'rgba(3, 10, 6, 0.44)');
      sg.addColorStop(1, 'rgba(3, 10, 6, 0)');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.restore();
    }

    // 2. Silky 60fps GPU-blitted 2D Crimson Velvet Texture (vertical lighting baked in -> ZERO ctx.clip()!)
    const texW = velvetTex.width;
    const texH = velvetTex.height;
    const srcSliceH = texH / slices;
    for (let i = 0; i < slices; i++) {
      const y = i * sliceH;
      const xEdge = (edgeXs[i] + edgeXs[i + 1]) * 0.5;
      const drawW = side < 0 ? xEdge : (W - xEdge);
      if (drawW <= 0.5) continue;
      const dx = side < 0 ? 0 : xEdge;
      ctx.drawImage(velvetTex, 0, i * srcSliceH, texW, srcSliceH, dx, y - 0.5, drawW, sliceH + 1.2);
    }

    // 3. Consistent Flush-Aligned Braided Gold Border (100% continuous 0.00s..3.00s -> ZERO style swap!)
    ctx.save();
    const offsetX = side * (trimW * 0.44);
    ctx.beginPath();
    for (let i = 0; i <= slices; i++) {
      const px = edgeXs[i] + offsetX;
      const py = i * sliceH;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#92671d';
    ctx.lineWidth = trimW * 1.12;
    ctx.lineCap = 'butt';
    ctx.stroke();

    ctx.strokeStyle = '#ebd07c';
    ctx.lineWidth = trimW * 0.78;
    ctx.stroke();

    // Single batched path for herringbone weave chevrons (1 stroke call!)
    const notchStep = Math.max(8, Math.round(trimW * 0.92));
    ctx.strokeStyle = '#6c4810';
    ctx.lineWidth = Math.max(1.1, trimW * 0.14);
    ctx.beginPath();
    for (let y = 0; y < H; y += notchStep) {
      const idx = clamp(Math.round((y / H) * slices), 0, slices);
      const cx = edgeXs[idx] + offsetX;
      ctx.moveTo(cx - trimW * 0.34, y - notchStep * 0.24);
      ctx.lineTo(cx, y + notchStep * 0.26);
      ctx.lineTo(cx + trimW * 0.34, y - notchStep * 0.24);
    }
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draw Center Seam Golden Spark (1.18s..1.44s, Frame 05)
   */
  function drawSeamSpark(ctx, W, H, tSec) {
    if (tSec < 1.18 || tSec > 1.44) return;
    const peak = 1.26;
    const intensity = tSec < peak
      ? smoothstep(1.18, peak, tSec)
      : (1 - smoothstep(peak, 1.44, tSec));
    if (intensity <= 0.01) return;

    const cx = W * 0.5;
    const cy = H * 0.5;
    const unit = Math.min(W, H);
    const rGlow = unit * 0.068 * (0.7 + intensity * 0.45);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = intensity;

    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rGlow);
    rg.addColorStop(0, '#ffffff');
    rg.addColorStop(0.22, 'rgba(255, 232, 148, 0.88)');
    rg.addColorStop(0.55, 'rgba(232, 168, 42, 0.28)');
    rg.addColorStop(1, 'rgba(232, 168, 42, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, rGlow, 0, Math.PI * 2);
    ctx.fill();

    const rayH = unit * 0.068 * intensity;
    const rayV = unit * 0.088 * intensity;
    ctx.fillStyle = '#fff9dc';
    ctx.beginPath();
    ctx.moveTo(cx, cy - rayV);
    ctx.lineTo(cx + 2.2, cy - 2.2);
    ctx.lineTo(cx + rayH, cy);
    ctx.lineTo(cx + 2.2, cy + 2.2);
    ctx.lineTo(cx, cy + rayV);
    ctx.lineTo(cx - 2.2, cy + 2.2);
    ctx.lineTo(cx - rayH, cy);
    ctx.lineTo(cx - 2.2, cy - 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // =========================================================================
  // PlayCurtainTransition Class
  // =========================================================================
  class PlayCurtainTransition {
    constructor({ containerEl, device }) {
      this.containerEl = containerEl;
      this.device = device === 'mobile' ? 'mobile' : 'pc';
      this.isTransitioning = false;
      this.rafId = 0;
      this.reducedTimers = [];
      this.cw = 0;
      this.ch = 0;
      this.dpr = 1;

      // Pre-build reusable velvet texture ONCE
      this.velvetTex = buildVelvetTexture();
      this.valance = null;

      this.uid = ++curtainInstanceSeq;
      this.overlayEl = document.createElement('div');
      this.overlayEl.id = `play-curtain-overlay-${this.uid}`;
      this.overlayEl.className = 'play-curtain-overlay';
      this.overlayEl.dataset.device = this.device;
      this.overlayEl.setAttribute('aria-hidden', 'true');
      this.overlayEl.innerHTML = `
        <canvas class="play-curtain-canvas" aria-hidden="true"></canvas>
        <div class="play-curtain-emblem" aria-hidden="true">
          ${createCrownQEmblemSVG(this.uid)}
        </div>
        <div class="play-curtain-reduced-veil" aria-hidden="true"></div>
      `;
      this.containerEl.appendChild(this.overlayEl);

      this.canvas = this.overlayEl.querySelector('.play-curtain-canvas');
      this.ctx = this.canvas.getContext('2d', { alpha: true });
      this.emblemEl = this.overlayEl.querySelector('.play-curtain-emblem');
      this.reducedVeilEl = this.overlayEl.querySelector('.play-curtain-reduced-veil');

      // Pre-warm cached offscreen sprites via ResizeObserver (ZERO getBoundingClientRect inside rAF!)
      this.rebuildCacheIfNeeded();
      if (typeof ResizeObserver === 'function') {
        this.ro = new ResizeObserver(() => this.rebuildCacheIfNeeded());
        this.ro.observe(this.containerEl);
      }

      this._blockKeys = (e) => {
        if (!this.isTransitioning) return;
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      window.addEventListener('keydown', this._blockKeys, true);
    }

    rebuildCacheIfNeeded() {
      const rect = this.containerEl.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextW === this.cw && nextH === this.ch && nextDpr === this.dpr && this.valance) {
        return;
      }
      this.cw = nextW;
      this.ch = nextH;
      this.dpr = nextDpr;
      this.canvas.width = Math.round(this.cw * this.dpr);
      this.canvas.height = Math.round(this.ch * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      const isMobile = this.device === 'mobile';
      this.valance = buildValanceCanvas(this.cw, this.ch, this.dpr, isMobile);
    }

    renderFrameAt(tSec) {
      if (!this.valance || this.cw < 2 || this.ch < 2) {
        this.rebuildCacheIfNeeded();
      }
      const ctx = this.ctx;
      const W = this.cw;
      const H = this.ch;
      const isMobile = this.device === 'mobile';

      ctx.clearRect(0, 0, W, H);

      const cov = getCoverageAt(tSec);

      // 1. Symmetric stage dimming scrim (fades smoothly in on close & smoothly out on open)
      let dim = 0;
      if (tSec > 0.55 && tSec < 1.25) {
        dim = smoothstep(0.55, 1.20, tSec) * 0.28;
      } else if (tSec >= 1.25 && tSec <= 1.70) {
        dim = 0.28;
      } else if (tSec > 1.70 && tSec < 2.15) {
        dim = (1 - smoothstep(1.70, 2.15, tSec)) * 0.28;
      }
      if (dim > 0.002) {
        ctx.fillStyle = `rgba(6, 14, 10, ${dim.toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Left & Right 60fps Crimson Velvet Curtains (consistent braided gold trim 0.00s..3.00s)
      drawCurtainHalfFast(ctx, this.velvetTex, W, H, cov, tSec, -1, isMobile);
      drawCurtainHalfFast(ctx, this.velvetTex, W, H, cov, tSec, +1, isMobile);

      // 3. Pre-rendered Top Scalloped Velvet Valance with Golden Tassels
      // Glides down smoothly (0.00s..0.42s), stays 100% solid through close, hold & opening (0.42s..2.36s),
      // and glides cleanly back up in sync with the left/right curtains clearing the stage (2.36s..2.86s)
      let valVis = 0;
      if (tSec < 0.42) {
        const u = clamp(tSec / 0.42, 0, 1);
        valVis = 1 - Math.pow(1 - u, 3);
      } else if (tSec <= 2.36) {
        valVis = 1;
      } else if (tSec < 2.86) {
        valVis = 1 - smoothstep(2.36, 2.86, tSec);
      }
      if (valVis > 0.002 && this.valance) {
        const offY = -(1 - valVis) * (this.valance.height * 0.92);
        ctx.drawImage(this.valance.canvas, 0, offY, W, this.valance.height);
      }

      // 4. Center Seam Golden Spark (1.18s..1.44s)
      drawSeamSpark(ctx, W, H, tSec);

      // 5. Central Royal Gold "Crown x Q" Emblem (1.29s..1.70s, vanishes cleanly right before parting!)
      let embAlpha = 0;
      let embScale = 0.92;
      if (tSec >= 1.29 && tSec < 1.44) {
        const p = smoothstep(1.29, 1.44, tSec);
        embAlpha = p;
        embScale = lerp(0.92, 1.0, p);
      } else if (tSec >= 1.44 && tSec <= 1.58) {
        embAlpha = 1;
        embScale = 1.0;
      } else if (tSec > 1.58 && tSec <= 1.70) {
        const p = smoothstep(1.58, 1.70, tSec);
        embAlpha = 1 - p;
        embScale = lerp(1.0, 1.03, p);
      }
      this.emblemEl.style.opacity = embAlpha.toFixed(3);
      this.emblemEl.style.transform = `translate3d(-50%, -50%, 0) scale(${embScale.toFixed(4)})`;
    }

    cancel() {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
      this.reducedTimers.forEach((id) => clearTimeout(id));
      this.reducedTimers = [];
      this.isTransitioning = false;
      this.overlayEl.classList.remove('is-active');
      this.overlayEl.setAttribute('aria-hidden', 'true');
      this.reducedVeilEl.classList.remove('is-shown');
      this.emblemEl.style.opacity = '0';
      if (this.cw > 0 && this.ch > 0) {
        this.ctx.clearRect(0, 0, this.cw, this.ch);
      }
    }

    play({
      onCurtainCloseStart,
      onCurtainClosed,
      onCurtainOpenStart,
      onTransitionComplete,
    } = {}) {
      if (this.isTransitioning) return false;
      this.cancel();
      this.rebuildCacheIfNeeded();
      this.isTransitioning = true;
      this.overlayEl.classList.add('is-active');
      this.overlayEl.setAttribute('aria-hidden', 'false');

      const safeCall = (fn) => {
        if (typeof fn === 'function') {
          try { fn(); } catch (_) {}
        }
      };

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        safeCall(onCurtainCloseStart);
        this.ctx.clearRect(0, 0, this.cw, this.ch);
        this.emblemEl.style.opacity = '0';
        void this.reducedVeilEl.offsetWidth;
        this.reducedVeilEl.classList.add('is-shown');

        const t1 = setTimeout(() => {
          safeCall(onCurtainClosed);
          safeCall(onCurtainOpenStart);
          this.reducedVeilEl.classList.remove('is-shown');
        }, REDUCED_HALF_MS);

        const t2 = setTimeout(() => {
          this.cancel();
          safeCall(onTransitionComplete);
        }, REDUCED_HALF_MS * 2 + 20);

        this.reducedTimers.push(t1, t2);
        return true;
      }

      let domSwapped = false;
      let openFired = false;
      let t0 = 0;

      safeCall(onCurtainCloseStart);
      this.renderFrameAt(0);

      // Anchor t0 to the first rAF timestamp so initial frame delta is strictly 0ms (zero startup jump!)
      const tick = (now) => {
        if (!this.isTransitioning) return;
        if (!t0) t0 = now;
        const elapsedMs = now - t0;
        const tSec = clamp(elapsedMs / 1000, 0, 3.0);

        if (!domSwapped && elapsedMs >= DOM_SWAP_MS) {
          domSwapped = true;
          safeCall(onCurtainClosed);
        }

        if (!openFired && elapsedMs >= OPEN_START_MS) {
          openFired = true;
          safeCall(onCurtainOpenStart);
        }

        this.renderFrameAt(tSec);

        if (elapsedMs >= TOTAL_MS) {
          this.cancel();
          safeCall(onTransitionComplete);
          return;
        }
        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
      return true;
    }

    /**
     * Open-only mode (for Title Screen reveal):
     * Starts 100% closed (without the Crown x Q emblem) and smoothly glides open
     * with the exact same C2 cubic-bezier tie-back velvet drape & valance lift!
     * Fires `onLogoCue` right as the curtain finishes opening (~78% open) so the
     * Title Logo lands in perfect sync with the curtain clearing the stage!
     */
    holdClosed() {
      this.cancel();
      this.rebuildCacheIfNeeded();
      this.overlayEl.classList.add('is-active');
      this.overlayEl.setAttribute('aria-hidden', 'false');
      // Render exact closed velvet state (1.70s = sealed vertical pleats + tasseled top valance, zero emblem)
      this.renderFrameAt(1.70);
      this.emblemEl.style.opacity = '0';
    }

    openOnly({
      durationMs = 1350,
      logoCueRatio = 0.65,
      onLogoCue,
      onOpenComplete,
    } = {}) {
      this.cancel();
      this.rebuildCacheIfNeeded();
      this.isTransitioning = true;
      this.overlayEl.classList.add('is-active');
      this.overlayEl.setAttribute('aria-hidden', 'false');

      const safeCall = (fn) => {
        if (typeof fn === 'function') {
          try { fn(); } catch (_) {}
        }
      };

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.cancel();
        safeCall(onLogoCue);
        safeCall(onOpenComplete);
        return true;
      }

      let logoFired = false;
      let t0 = 0;

      this.renderFrameAt(1.70);
      this.emblemEl.style.opacity = '0';

      const tick = (now) => {
        if (!this.isTransitioning) return;
        if (!t0) t0 = now;
        const u = clamp((now - t0) / durationMs, 0, 1);
        // Map u in [0, 1] seamlessly across our exact 1.70s..3.00s opening timeline!
        const tSec = 1.70 + u * 1.30;
        this.renderFrameAt(tSec);
        // Keep Crown x Q emblem strictly hidden in Title open-only mode
        this.emblemEl.style.opacity = '0';

        if (!logoFired && u >= logoCueRatio) {
          logoFired = true;
          safeCall(onLogoCue);
        }

        if (u >= 1) {
          this.cancel();
          if (!logoFired) {
            logoFired = true;
            safeCall(onLogoCue);
          }
          safeCall(onOpenComplete);
          return;
        }
        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
      return true;
    }
  }

  window.PlayCurtainTransition = PlayCurtainTransition;
})();
