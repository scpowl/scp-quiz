(() => {
  'use strict';

  /**
   * 2.5D Physical Playing Card Flip Simulator (0.500s)
   *
   * - Mobile ('mobile'): Right long edge lifts upward toward the viewer (rotateY: 0deg -> -180deg)
   * - PC ('pc'):         Bottom long edge lifts upward toward the viewer (rotateX: 0deg -> +180deg)
   *
   * Models rigid-body torque impulse, gravity restoring/assisting torque,
   * broadside aerodynamic drag, tabletop non-penetration (z >= 0),
   * initial resting-edge peel pivot, felt air-cushion landing micro-settle,
   * Lambertian lighting + specular sweep, and real-time 2.5D Canvas cast shadow.
   */

  const FLIP_DURATION_MS = 500;
  const FLIP_DURATION_S = 0.5;

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  /**
   * Pre-solve the 1D rigid-body rotational ODE for a playing card flipped in T = 0.50s:
   *   I * alpha = tau_finger(t) - tau_gravity * cos(theta) - c_drag * |sin(theta)| * omega * |omega| - c_air(theta) * omega
   * Normalized accurately so theta(0) = 0 and theta(1) = PI with a physical felt-cushion micro-settle.
   */
  function buildPhysicsLookup(steps = 240) {
    const dt = FLIP_DURATION_S / steps;
    const rawTheta = new Float64Array(steps + 1);
    const rawOmega = new Float64Array(steps + 1);

    // Tuned rigid-body coefficients (normalized moment of inertia I = 1)
    let theta = 0;
    let omega = 0;
    const gTorque = 18.5;      // Gravity resists lift (<90deg), then snaps card down (>90deg)
    const dragQuad = 0.042;    // Aerodynamic broadside resistance of flat cardstock
    const dragLin = 1.65;      // Viscous air damping

    for (let i = 0; i <= steps; i++) {
      rawTheta[i] = theta;
      rawOmega[i] = omega;

      const t = i * dt;
      const u = t / FLIP_DURATION_S;

      // Fingertip peel & flick impulse peaking during 0.00s..0.18s
      const fingerPulse = u < 0.38
        ? Math.pow(Math.sin((u / 0.38) * Math.PI), 0.72) * 142.0
        : 0.0;

      // Gravity torque: opposes initial lift (cos > 0), assists landing past 90deg (cos < 0)
      const gravity = -gTorque * Math.cos(theta);

      // Broadside air drag proportional to projected area |sin(theta)|
      const airDrag = -(dragQuad * (0.35 + 0.65 * Math.abs(Math.sin(theta))) * omega * Math.abs(omega) + dragLin * omega);

      const alpha = fingerPulse + gravity + airDrag;
      omega += alpha * dt;
      if (omega < 0) omega = 0;
      theta += omega * dt;
    }

    // Normalize the ballistic arc to reach PI cleanly at u = 0.90, then add subtle felt air-cushion settle (0.90..1.00)
    const endRaw = rawTheta[steps] || Math.PI;
    const thetaTable = new Float64Array(steps + 1);
    const omegaTable = new Float64Array(steps + 1);

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const uMain = clamp(u / 0.92, 0, 1);
      const idxF = uMain * steps;
      const i0 = Math.min(steps - 1, Math.floor(idxF));
      const frac = idxF - i0;
      const baseTheta = (rawTheta[i0] + (rawTheta[i0 + 1] - rawTheta[i0]) * frac) * (Math.PI / endRaw);

      // Felt air-cushion landing micro-rebound (0.88..1.00): ~1.35 deg elastic settle
      let settle = 0;
      if (u > 0.88) {
        const su = (u - 0.88) / 0.12;
        settle = -Math.sin(su * Math.PI) * (1 - su) * 0.024;
      }

      thetaTable[i] = clamp(baseTheta + settle, 0, Math.PI);
    }
    thetaTable[0] = 0;
    thetaTable[steps] = Math.PI;

    for (let i = 1; i < steps; i++) {
      omegaTable[i] = (thetaTable[i + 1] - thetaTable[i - 1]) / (2 * dt);
    }
    omegaTable[0] = 0;
    omegaTable[steps] = 0;

    return { steps, thetaTable, omegaTable };
  }

  const PHYSICS_LUT = buildPhysicsLookup(240);

  function samplePhysics(u) {
    const clamped = clamp(u, 0, 1);
    const f = clamped * PHYSICS_LUT.steps;
    const i0 = Math.min(PHYSICS_LUT.steps - 1, Math.floor(f));
    const frac = f - i0;
    const theta = PHYSICS_LUT.thetaTable[i0] + (PHYSICS_LUT.thetaTable[i0 + 1] - PHYSICS_LUT.thetaTable[i0]) * frac;
    const omega = PHYSICS_LUT.omegaTable[i0] + (PHYSICS_LUT.omegaTable[i0 + 1] - PHYSICS_LUT.omegaTable[i0]) * frac;
    return { theta, omega };
  }

  class CardFlipPhysics {
    constructor(options) {
      this.mode = options.mode === 'mobile' ? 'mobile' : 'pc';
      this.stageEl = options.stageEl;
      this.cardPivotEl = options.cardPivotEl;
      this.shadowCanvas = options.shadowCanvas;
      this.backLightEl = options.backLightEl;
      this.frontLightEl = options.frontLightEl;
      this.thicknessEl = options.thicknessEl;

      this.state = 'back'; // 'back' | 'flipping' | 'front'
      this.rafId = 0;
      this.currentTheta = 0; // 0 = back face up, PI = front face up
      this.currentU = 0;
      this.onComplete = null;

      this._boundResize = () => this.renderCurrentPose();
      window.addEventListener('resize', this._boundResize);

      this.setFaceDown();
    }

    destroy() {
      this.cancel();
      window.removeEventListener('resize', this._boundResize);
    }

    cancel() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      this.onComplete = null;
    }

    setFaceDown() {
      this.cancel();
      this.state = 'back';
      this.currentTheta = 0;
      this.currentU = 0;
      this.cardPivotEl.dataset.face = 'back';
      this.applyPose(0, 0, 0);
    }

    setFaceUp() {
      this.cancel();
      this.state = 'front';
      this.currentTheta = Math.PI;
      this.currentU = 1;
      this.cardPivotEl.dataset.face = 'front';
      this.applyPose(Math.PI, 1, 0);
    }

    /**
     * Trigger the 0.500s physical flip from face-down to face-up.
     */
    flipToFront(onComplete) {
      this.cancel();
      this.state = 'flipping';
      this.onComplete = onComplete || null;
      this.cardPivotEl.dataset.face = 'flipping';

      // Ensure exact starting pose
      this.applyPose(0, 0, 0);

      const startWall = performance.now();
      const step = (now) => {
        const elapsed = now - startWall;
        const u = clamp(elapsed / FLIP_DURATION_MS, 0, 1);
        const { theta, omega } = samplePhysics(u);

        this.currentTheta = theta;
        this.currentU = u;
        this.applyPose(theta, u, omega);

        if (u < 1) {
          this.rafId = requestAnimationFrame(step);
        } else {
          this.rafId = 0;
          this.state = 'front';
          this.currentTheta = Math.PI;
          this.currentU = 1;
          this.cardPivotEl.dataset.face = 'front';
          this.applyPose(Math.PI, 1, 0);
          const cb = this.onComplete;
          this.onComplete = null;
          if (cb) cb();
        }
      };

      this.rafId = requestAnimationFrame(step);
    }

    renderCurrentPose() {
      this.applyPose(this.currentTheta, this.currentU, 0);
    }

    /**
     * Compute 3D rigid-body kinematics, surface lighting, and projected 2.5D cast shadow.
     */
    applyPose(theta, u, omega) {
      const cardRect = this.cardPivotEl.parentElement
        ? this.cardPivotEl.parentElement.getBoundingClientRect()
        : this.cardPivotEl.getBoundingClientRect();
      const cardW = Math.max(1, cardRect.width);
      const cardH = Math.max(1, cardRect.height);

      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const deg = (theta * 180) / Math.PI;

      // Air clearance curve: lifts card gently off the felt mid-flip and drops smoothly to 0 at landing
      const airEnv = Math.pow(Math.sin(u * Math.PI), 1.35);

      // Peel-edge pinning weight:
      // During early lift (0..0.42), the opposite resting edge stays nearly anchored on the casino felt,
      // then smoothly releases into a centered airborne turn so the card lands exactly in its resting slot.
      const peelAnchor = (1 - smoothstep(0.18, 0.72, u)) * smoothstep(0.0, 0.08, u);

      let tx = 0;
      let ty = 0;
      let tz = 0;
      let tiltSubtle = 0;
      let transformStr = '';

      if (this.mode === 'mobile') {
        // Mobile: Right long edge lifts up toward the viewer (rotateY: 0 -> -180deg)
        const halfL = cardW * 0.5;
        const zContact = halfL * sinT;               // Guarantees left edge never clips into table (z >= 0)
        const zAir = cardW * 0.11 * airEnv;          // Real fingertip upward lift arc
        tz = zContact + zAir;

        // Keep left edge anchored near -halfL during peel, then smoothly center
        tx = -halfL * (1 - cosT) * 0.58 * peelAnchor;
        // Subtle natural fingertip hand asymmetry (tiny pitch & yaw micro-roll)
        tiltSubtle = Math.sin(u * Math.PI) * 1.15;
        ty = -cardH * 0.012 * airEnv;

        transformStr =
          `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) ` +
          `rotateY(${(-deg).toFixed(3)}deg) ` +
          `rotateZ(${(-tiltSubtle).toFixed(3)}deg)`;
      } else {
        // PC: Bottom long edge lifts up toward the viewer (rotateX: 0 -> +180deg)
        const halfL = cardH * 0.5;
        const zContact = halfL * sinT;               // Guarantees top edge never clips into table (z >= 0)
        const zAir = cardH * 0.12 * airEnv;          // Real fingertip upward lift arc
        tz = zContact + zAir;

        // Keep top edge anchored near -halfL during peel, then smoothly center
        ty = -halfL * (1 - cosT) * 0.58 * peelAnchor;
        tiltSubtle = Math.sin(u * Math.PI) * 0.95;

        transformStr =
          `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) ` +
          `rotateX(${deg.toFixed(3)}deg) ` +
          `rotateZ(${tiltSubtle.toFixed(3)}deg)`;
      }

      this.cardPivotEl.style.transform = transformStr;

      // Update dynamic cardstock thickness rim visibility near 90deg
      if (this.thicknessEl) {
        const edgeVis = Math.pow(sinT, 2.2);
        this.thicknessEl.style.opacity = (edgeVis * 0.92).toFixed(3);
      }

      // Compute Lambertian cosine lighting + moving overhead spotlight specular band
      // Overhead casino lamp slightly above top-center: L = normalize(0, -0.28, 0.96)
      let nDotL = 0.96;
      if (this.mode === 'mobile') {
        // Normal of currently visible face under rotateY(-theta)
        const frontVisible = theta > Math.PI * 0.5;
        const nx = frontVisible ? -sinT : sinT;
        const nz = Math.abs(cosT);
        // Light slightly from top-left-front: (-0.22, -0.22, 0.95)
        nDotL = clamp(nx * -0.22 + nz * 0.95, 0, 1);
      } else {
        const frontVisible = theta > Math.PI * 0.5;
        const ny = frontVisible ? sinT : -sinT;
        const nz = Math.abs(cosT);
        // Light from top-front: (0, -0.28, 0.96)
        nDotL = clamp(ny * -0.28 + nz * 0.96, 0, 1);
      }

      const darkOverlay = clamp((1 - nDotL) * 0.34, 0, 0.32);
      // Specular sweep peaks around 32deg and 148deg as card normal catches overhead spotlight
      const specBack = Math.exp(-Math.pow((theta - 0.58) / 0.30, 2)) * 0.32;
      const specFront = Math.exp(-Math.pow((theta - (Math.PI - 0.55)) / 0.34, 2)) * 0.24;

      if (this.backLightEl) {
        const glossPos = 15 + (theta / (Math.PI * 0.5)) * 75;
        this.backLightEl.style.setProperty('--shade-alpha', darkOverlay.toFixed(3));
        this.backLightEl.style.setProperty('--gloss-alpha', specBack.toFixed(3));
        this.backLightEl.style.setProperty('--gloss-pos', `${glossPos.toFixed(1)}%`);
      }
      if (this.frontLightEl) {
        const glossPos = 85 - ((theta - Math.PI * 0.5) / (Math.PI * 0.5)) * 70;
        this.frontLightEl.style.setProperty('--shade-alpha', (darkOverlay * 0.78).toFixed(3));
        this.frontLightEl.style.setProperty('--gloss-alpha', specFront.toFixed(3));
        this.frontLightEl.style.setProperty('--gloss-pos', `${glossPos.toFixed(1)}%`);
      }

      // Render real-time 2.5D projected shadow onto the casino felt canvas
      this.renderProjectedShadow(cardW, cardH, tx, ty, tz, theta, sinT, cosT, u);
    }

    renderProjectedShadow(cardW, cardH, tx, ty, tz, theta, sinT, cosT, u) {
      const canvas = this.shadowCanvas;
      if (!canvas) return;
      const stageRect = canvas.getBoundingClientRect();
      const cw = Math.max(1, Math.round(stageRect.width));
      const ch = Math.max(1, Math.round(stageRect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const pw = Math.round(cw * dpr);
      const ph = Math.round(ch * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const cardSlot = this.cardPivotEl.parentElement;
      if (!cardSlot) return;
      const slotRect = cardSlot.getBoundingClientRect();

      // Card resting center in canvas coordinates
      const cx0 = slotRect.left - stageRect.left + slotRect.width * 0.5;
      const cy0 = slotRect.top - stageRect.top + slotRect.height * 0.5;
      const hw = cardW * 0.5;
      const hh = cardH * 0.5;

      // Overhead casino lamp in canvas space (slightly above top edge for natural downward cast shadow)
      const lightX = cx0 + (this.mode === 'mobile' ? -cw * 0.08 : 0);
      const lightY = cy0 - ch * 0.24;
      const lightZ = Math.max(cw, ch) * 1.85;

      // Local 4 corners (TL, TR, BR, BL)
      const localCorners = [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh]
      ];

      const projPts = [];
      let avgZ = 0;
      let maxZ = 0;
      let minZ = Infinity;

      for (let i = 0; i < 4; i++) {
        const lx = localCorners[i][0];
        const ly = localCorners[i][1];
        let wx, wy, wz;

        if (this.mode === 'mobile') {
          // rotateY(-theta): x' = x*cos(theta), z' = x*sin(theta)
          wx = cx0 + tx + lx * cosT;
          wy = cy0 + ty + ly;
          wz = Math.max(0, tz + lx * sinT);
        } else {
          // rotateX(+theta): y' = y*cos(theta), z' = y*sin(theta)
          wx = cx0 + tx + lx;
          wy = cy0 + ty + ly * cosT;
          wz = Math.max(0, tz + ly * sinT);
        }

        avgZ += wz;
        if (wz > maxZ) maxZ = wz;
        if (wz < minZ) minZ = wz;

        // Ray-plane intersection onto z = 0 table surface
        const denom = Math.max(40, lightZ - wz);
        const s = wz / denom;
        const sx = wx + (wx - lightX) * s;
        const sy = wy + (wy - lightY) * s;
        projPts.push([sx, sy]);
      }
      avgZ /= 4;

      // 1) Broad soft cast shadow (expands & softens physically with card height above felt)
      const normElev = clamp(avgZ / Math.max(cardW, cardH), 0, 1);
      const castBlur = (this.mode === 'mobile' ? 14 : 18) + normElev * 52;
      const castAlpha = clamp(0.46 - normElev * 0.22, 0.16, 0.46);
      const downOffY = (this.mode === 'mobile' ? 7 : 9) + normElev * 16;

      ctx.save();
      ctx.filter = `blur(${castBlur.toFixed(1)}px)`;
      ctx.fillStyle = `rgba(1, 14, 9, ${castAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(projPts[0][0], projPts[0][1] + downOffY);
      ctx.lineTo(projPts[1][0], projPts[1][1] + downOffY);
      ctx.lineTo(projPts[2][0], projPts[2][1] + downOffY);
      ctx.lineTo(projPts[3][0], projPts[3][1] + downOffY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 2) Tight contact ambient-occlusion shadow when card is resting or kissing the felt
      const contactStrength = clamp(1 - minZ / 26, 0, 1);
      if (contactStrength > 0.02) {
        const contactBlur = 4 + (1 - contactStrength) * 10;
        const contactAlpha = 0.34 * contactStrength;
        ctx.save();
        ctx.filter = `blur(${contactBlur.toFixed(1)}px)`;
        ctx.fillStyle = `rgba(0, 10, 6, ${contactAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(projPts[0][0], projPts[0][1] + 3);
        ctx.lineTo(projPts[1][0], projPts[1][1] + 3);
        ctx.lineTo(projPts[2][0], projPts[2][1] + 3);
        ctx.lineTo(projPts[3][0], projPts[3][1] + 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  window.CardFlipPhysics = CardFlipPhysics;
  window.CARD_FLIP_DURATION_MS = FLIP_DURATION_MS;
})();
