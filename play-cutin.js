(() => {
  'use strict';

  // =========================================================================
  // 正解・不正解 墨筆カットインエンジン（参考HTMLより完全移植・コンテナ対応）
  // =========================================================================
  const CutinEngine = (() => {
    const W = 1280;
    const H = 720;

    const PLAN = {
      correct: {
        duration: 1.15,
        holdFrame: 0.45,
        hudReveal: 0.30,
        bandAngle: -0.135,
        ink: {
          splatStart: 0.00,
          splatFull: 0.12,
          sweepStart: 0.00,
          sweepEnd: 0.20,
          x0: 95,
          x1: 1145,
          cy: 368,
          halfH: 102,
        },
        chars: [
          {
            ch: '正',
            enterStart: 0.19,
            landTime: 0.29,
            x: 416,
            y: 380,
            startScale: 2.35,
            startXOff: -95,
            startYOff: 22,
            rotStart: -0.16,
            rotEnd: -0.095,
            sparkSeed: 401,
          },
          {
            ch: '解',
            enterStart: 0.29,
            landTime: 0.39,
            x: 848,
            y: 342,
            startScale: 2.45,
            startXOff: 110,
            startYOff: -35,
            rotStart: -0.01,
            rotEnd: -0.075,
            sparkSeed: 709,
          }
        ],
      },
      pass: {
        duration: 1.28,
        holdFrame: 0.56,
        hudReveal: 0.42,
        slashStart: 0.00,
        slashEnd: 0.25,
        wordEnterStart: 0.27,
        wordLandTime: 0.39,
        impactStart: 0.35,
        impactEnd: 0.44,
      },
      best: {
        duration: 1.25,
        holdFrame: 0.56,
        hudReveal: 0.44,
        slashStart: 0.00,
        slashEnd: 0.16,
        bgBloomStart: 0.22,
        bgBloomEnd: 0.30,
        parts: [
          {
            key: 'best',
            enterStart: 0.16,
            landTime: 0.27,
            startScale: 2.35,
            startXOff: 38,
            startYOff: -30,
            rotStart: -0.05,
            rotEnd: 0.0,
            startAlpha: 0.40,
            sparkSeed: 1201,
          },
          {
            key: 'kou',
            enterStart: 0.28,
            landTime: 0.36,
            startScale: 2.15,
            startXOff: -52,
            startYOff: 26,
            rotStart: -0.04,
            rotEnd: 0.0,
            startAlpha: 0.35,
            sparkSeed: 1307,
          },
          {
            key: 'shin',
            enterStart: 0.36,
            landTime: 0.44,
            startScale: 1.92,
            startXOff: 48,
            startYOff: 18,
            rotStart: 0.04,
            rotEnd: 0.0,
            startAlpha: 0.28,
            sparkSeed: 1409,
          },
        ],
      },
      wrong: {
        duration: 1.68,
        holdFrame: 1.02,
        hudReveal: 0.62,
        slashes: [
          {
            start: 0.16,
            end: 0.39,
            x0: 55, y0: 422,
            x1: 865, y1: 185,
            width: 145,
            seed: 103,
            style: 'upper',
          },
          {
            start: 0.35,
            end: 0.52,
            x0: 430, y0: 492,
            x1: 1245, y1: 282,
            width: 158,
            seed: 211,
            style: 'lower',
          }
        ],
        chars: [
          {
            ch: '不',
            enterStart: 0.51,
            landTime: 0.64,
            x: 398,
            y: 374,
            size: 306,
            startScale: 2.35,
            startXOff: -65,
            startYOff: -25,
            rot: -0.15,
            seed: 311,
          },
          {
            ch: '正',
            enterStart: 0.67,
            landTime: 0.81,
            x: 632,
            y: 356,
            size: 288,
            startScale: 2.45,
            startXOff: 0,
            startYOff: -20,
            rot: -0.135,
            seed: 523,
          },
          {
            ch: '解',
            enterStart: 0.83,
            landTime: 0.98,
            x: 876,
            y: 342,
            size: 318,
            startScale: 2.50,
            startXOff: 75,
            startYOff: -15,
            rot: -0.12,
            seed: 857,
          }
        ],
      }
    };

    const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
    const lerp = (a, b, p) => a + (b - a) * p;
    const seg = (t, a, b) => clamp((t - a) / (b - a));
    const ease = {
      outCubic: p => 1 - (1 - p) ** 3,
      outQuart: p => 1 - (1 - p) ** 4,
      outExpo: p => p === 1 ? 1 : 1 - 2 ** (-10 * p),
      inQuad: p => p * p,
    };

    function mulberry32(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function makeNoise(seed = 1) {
      const r = mulberry32(seed);
      const P = new Uint8Array(512);
      const G = new Float32Array(256);
      for (let i = 0; i < 256; i++) { P[i] = i; G[i] = r(); }
      for (let i = 255; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [P[i], P[j]] = [P[j], P[i]];
      }
      for (let i = 0; i < 256; i++) P[i + 256] = P[i];
      const h = (x, y) => G[P[P[x & 255] + (y & 255)]];
      const n = (x, y) => {
        const xi = Math.floor(x), yi = Math.floor(y);
        const xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        return lerp(
          lerp(h(xi, yi), h(xi + 1, yi), u),
          lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u),
          v
        );
      };
      const fbm = (x, y, oct = 4) => {
        let s = 0, a = 0.5;
        for (let i = 0; i < oct; i++) {
          s += a * n(x, y);
          x *= 2; y *= 2; a *= 0.5;
        }
        return s;
      };
      return { n, fbm };
    }

    const N = makeNoise(1337);

    function makeOffscreen(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w));
      c.height = Math.max(1, Math.ceil(h));
      return c;
    }

    function makeGlowSprite(radius, innerRGBA, midRGBA) {
      const c = makeOffscreen(radius * 2, radius * 2);
      const x = c.getContext('2d');
      const g = x.createRadialGradient(radius, radius, 0, radius, radius, radius);
      g.addColorStop(0, innerRGBA);
      g.addColorStop(0.32, midRGBA);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, radius * 2, radius * 2);
      return c;
    }

    function drawIrregularBlob(ctx, cx, cy, rx, ry, rot, seed, roughness = 0.35) {
      const r = mulberry32(seed);
      const pts = 14;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < pts; i++) {
        const ang = (i / pts) * Math.PI * 2;
        const rad = 1 + (r() - 0.5) * roughness * 2;
        const px = Math.cos(ang) * rx * rad;
        const py = Math.sin(ang) * ry * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function bakeCorrectInkBand() {
      const c = makeOffscreen(W, H);
      const x = c.getContext('2d');
      const r = mulberry32(2026);
      const { x0, x1, cy, halfH } = PLAN.correct.ink;
      const len = x1 - x0;

      for (let layer = 0; layer < 5; layer++) {
        x.save();
        x.fillStyle = layer < 2 ? 'rgba(255, 255, 255, 0.80)' : 'rgba(255, 255, 255, 0.60)';
        x.beginPath();
        const segs = 48;
        const topPts = [];
        const botPts = [];
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const px = x0 + u * len + (r() - 0.5) * 14;
          const env = u < 0.08 ? lerp(0.78, 1.06, u / 0.08)
            : u > 0.88 ? lerp(1.0, 0.72, (u - 0.88) / 0.12)
              : 1.0 - u * 0.06;
          const nTop = (N.fbm(u * 5.2 + layer * 3.1, 1.7, 3) - 0.5) * 44;
          const nBot = (N.fbm(u * 5.2 + layer * 4.3, 8.2, 3) - 0.5) * 40;
          topPts.push([px, cy - halfH * env + nTop]);
          botPts.push([px, cy + halfH * env + nBot]);
        }
        x.moveTo(topPts[0][0], topPts[0][1]);
        for (let i = 1; i < topPts.length; i++) x.lineTo(topPts[i][0], topPts[i][1]);
        for (let i = botPts.length - 1; i >= 0; i--) x.lineTo(botPts[i][0], botPts[i][1]);
        x.closePath();
        x.fill();
        x.restore();
      }

      x.fillStyle = 'rgba(255, 255, 255, 0.90)';
      drawIrregularBlob(x, x0 + 115, cy - 28, 118, 92, -0.25, 11, 0.42);
      drawIrregularBlob(x, x0 + 160, cy - 92, 46, 52, -0.4, 19, 0.48);
      drawIrregularBlob(x, x0 + 82, cy + 20, 76, 68, 0.18, 29, 0.38);

      for (let i = 0; i < 240; i++) {
        const yOff = (r() - 0.5) * halfH * 2.15;
        const edgeFactor = Math.abs(yOff) / halfH;
        const sx = x0 - 20 + r() * 140 * (edgeFactor > 0.85 ? 2.5 : 1);
        const ex = x1 - 80 + r() * 145;
        const thickness = edgeFactor > 0.85 ? (0.8 + r() * 2.8) : (2.0 + r() * 6.5);
        const alpha = edgeFactor > 0.9 ? (0.50 + r() * 0.45) : (0.40 + r() * 0.45);
        x.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        x.lineWidth = thickness;
        x.lineCap = 'round';
        x.beginPath();
        x.moveTo(sx, cy + yOff);
        x.quadraticCurveTo((sx + ex) * 0.5, cy + yOff + (r() - 0.5) * 14, ex, cy + yOff + (r() - 0.5) * 10);
        x.stroke();
      }

      for (let i = 0; i < 55; i++) {
        const yOff = (r() - 0.5) * halfH * 1.95;
        const sx = x1 - 160 + r() * 90;
        const ex = x1 - 10 + r() * 115;
        x.strokeStyle = `rgba(255, 255, 255, ${(0.55 + r() * 0.42).toFixed(2)})`;
        x.lineWidth = 0.7 + r() * 3.2;
        x.beginPath();
        x.moveTo(sx, cy + yOff);
        x.lineTo(ex, cy + yOff + (r() - 0.5) * 8);
        x.stroke();
      }

      x.save();
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 65; i++) {
        const yOff = (r() - 0.5) * halfH * 1.9;
        const sx = x0 + 60 + r() * (len - 100);
        const slen = 35 + r() * 220;
        x.strokeStyle = `rgba(0,0,0,${(0.15 + r() * 0.45).toFixed(2)})`;
        x.lineWidth = 0.7 + r() * 2.2;
        x.beginPath();
        x.moveTo(sx, cy + yOff);
        x.lineTo(sx + slen, cy + yOff + (r() - 0.5) * 4);
        x.stroke();
      }
      for (let i = 0; i < 34; i++) {
        const bx = x0 + 60 + r() * (len - 120);
        const by = cy + (r() - 0.5) * halfH * 1.4;
        const br = 22 + r() * 54;
        const g = x.createRadialGradient(bx, by, 2, bx, by, br);
        g.addColorStop(0, `rgba(0,0,0,${(0.08 + r() * 0.16).toFixed(2)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g;
        x.beginPath();
        x.arc(bx, by, br, 0, Math.PI * 2);
        x.fill();
      }
      x.restore();

      x.save();
      x.globalCompositeOperation = 'source-atop';
      const metalGrad = x.createLinearGradient(x0, cy - halfH * 1.15, x1, cy + halfH * 1.15);
      metalGrad.addColorStop(0.00, '#ffffff');
      metalGrad.addColorStop(0.18, '#e3eaf3');
      metalGrad.addColorStop(0.36, '#ffffff');
      metalGrad.addColorStop(0.54, '#b8c5d6');
      metalGrad.addColorStop(0.72, '#f5f8fc');
      metalGrad.addColorStop(0.88, '#c5d1e0');
      metalGrad.addColorStop(1.00, '#ffffff');
      x.fillStyle = metalGrad;
      x.fillRect(0, 0, W, H);

      const vSheen = x.createLinearGradient(0, cy - halfH, 0, cy + halfH);
      vSheen.addColorStop(0.00, 'rgba(255, 255, 255, 0.72)');
      vSheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.20)');
      vSheen.addColorStop(0.50, 'rgba(130, 148, 172, 0.36)');
      vSheen.addColorStop(0.72, 'rgba(255, 255, 255, 0.42)');
      vSheen.addColorStop(1.00, 'rgba(115, 132, 154, 0.48)');
      x.fillStyle = vSheen;
      x.fillRect(0, 0, W, H);

      for (let i = 0; i < 110; i++) {
        const yOff = (r() - 0.5) * halfH * 1.9;
        const sx = x0 + r() * (len * 0.75);
        const slen = 70 + r() * 280;
        const bright = r() > 0.45;
        x.strokeStyle = bright
          ? `rgba(255, 255, 255, ${(0.22 + r() * 0.45).toFixed(2)})`
          : `rgba(110, 128, 152, ${(0.18 + r() * 0.30).toFixed(2)})`;
        x.lineWidth = 0.8 + r() * 2.2;
        x.beginPath();
        x.moveTo(sx, cy + yOff);
        x.lineTo(sx + slen, cy + yOff + (r() - 0.5) * 5);
        x.stroke();
      }
      x.restore();

      return c;
    }

    function bakeWrongSlash(width, length, seed, style) {
      const padX = 120;
      const padY = 100;
      const cw = Math.ceil(length + padX * 2);
      const ch = Math.ceil(width + padY * 2);
      const c = makeOffscreen(cw, ch);
      const x = c.getContext('2d');
      const r = mulberry32(seed);
      const cy = ch * 0.5;
      const x0 = padX;
      const x1 = padX + length;

      for (let layer = 0; layer < 4; layer++) {
        x.fillStyle = layer === 0 ? 'rgba(8, 12, 18, 0.94)' : 'rgba(11, 15, 22, 0.74)';
        x.beginPath();
        const segs = 48;
        const topPts = [];
        const botPts = [];
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const px = x0 + u * length;
          let env;
          if (style === 'upper') {
            env = u < 0.16 ? lerp(0.16, 0.88, ease.outCubic(u / 0.16))
              : u > 0.84 ? lerp(1.12, 0.62, (u - 0.84) / 0.16)
                : lerp(0.88, 1.12, (u - 0.16) / 0.68);
          } else {
            env = u < 0.12 ? lerp(0.62, 1.12, ease.outCubic(u / 0.12))
              : u > 0.72 ? lerp(1.02, 0.22, ease.inQuad((u - 0.72) / 0.28))
                : lerp(1.12, 1.02, (u - 0.12) / 0.60);
          }
          const arch = Math.sin(u * Math.PI) * (style === 'upper' ? -8 : 6);
          const nT = (N.fbm(u * 5.4 + seed, layer * 2.1, 3) - 0.5) * 32;
          const nB = (N.fbm(u * 5.4 + seed + 9, layer * 3.7, 3) - 0.5) * 32;
          topPts.push([px, cy + arch - (width * 0.5) * env + nT]);
          botPts.push([px, cy + arch + (width * 0.5) * env + nB]);
        }
        x.moveTo(topPts[0][0], topPts[0][1]);
        for (let i = 1; i < topPts.length; i++) x.lineTo(topPts[i][0], topPts[i][1]);
        for (let i = botPts.length - 1; i >= 0; i--) x.lineTo(botPts[i][0], botPts[i][1]);
        x.closePath();
        x.fill();
      }

      for (let i = 0; i < 160; i++) {
        const yOff = (r() - 0.5) * width * 0.95;
        const sx = style === 'upper'
          ? x0 - 65 * Math.pow(r(), 1.5) + r() * 75
          : x0 - 25 * r() + r() * 65;
        const ex = style === 'lower'
          ? x1 - 80 + r() * 155
          : x1 - 40 + r() * 70;
        x.strokeStyle = `rgba(6, 9, 14, ${(0.5 + r() * 0.45).toFixed(2)})`;
        x.lineWidth = 0.8 + r() * 3.4;
        x.beginPath();
        x.moveTo(sx, cy + yOff * (style === 'upper' ? 0.55 : 0.95));
        x.quadraticCurveTo(
          (sx + ex) * 0.5, cy + yOff + (r() - 0.5) * 14,
          ex, cy + yOff * (style === 'lower' ? 0.45 : 0.9) + (r() - 0.5) * 10
        );
        x.stroke();
      }

      x.save();
      for (let i = 0; i < 28; i++) {
        const yOff = (r() - 0.5) * width * 0.72;
        const sx = x0 + length * (0.12 + r() * 0.35);
        const slen = 60 + r() * (length * 0.36);
        const alpha = style === 'upper' ? (0.08 + r() * 0.16) : (0.05 + r() * 0.10);
        x.strokeStyle = `rgba(145, 162, 182, ${alpha.toFixed(3)})`;
        x.lineWidth = 0.6 + r() * 1.4;
        x.beginPath();
        x.moveTo(sx, cy + yOff);
        x.quadraticCurveTo(sx + slen * 0.5, cy + yOff + (r() - 0.5) * 6, sx + slen, cy + yOff + (r() - 0.5) * 4);
        x.stroke();
      }
      if (style === 'lower') {
        x.strokeStyle = 'rgba(235, 240, 246, 0.68)';
        x.lineWidth = 2.2;
        x.beginPath();
        x.moveTo(x0 + length * 0.12, cy + width * 0.43);
        x.quadraticCurveTo(x0 + length * 0.34, cy + width * 0.40, x0 + length * 0.55, cy + width * 0.41);
        x.stroke();
        x.strokeStyle = 'rgba(210, 220, 230, 0.35)';
        x.lineWidth = 1.2;
        x.beginPath();
        x.moveTo(x0 + length * 0.18, cy + width * 0.37);
        x.lineTo(x0 + length * 0.46, cy + width * 0.36);
        x.stroke();
      }
      x.restore();

      x.save();
      x.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 42; i++) {
        const side = r() < 0.5 ? -1 : 1;
        const yOff = side * (width * (0.34 + r() * 0.18));
        const sx = x0 + r() * (length * 0.88);
        const slen = 30 + r() * 120;
        x.strokeStyle = `rgba(0,0,0,${(0.35 + r() * 0.55).toFixed(2)})`;
        x.lineWidth = 0.8 + r() * 2.2;
        x.beginPath();
        x.moveTo(sx, cy + yOff);
        x.lineTo(sx + slen, cy + yOff + (r() - 0.5) * 3);
        x.stroke();
      }
      x.restore();

      return { canvas: c, padX, padY, length, width };
    }

    const BLUR_LEVELS = [0, 3, 7, 13, 20];
    const nearestBlur = b => BLUR_LEVELS.reduce((best, v) => Math.abs(v - b) < Math.abs(best - b) ? v : best, 0);
    const BRUSH_FONT_STACK = '"Yuji Boku", "HGP行書体", "HGS行書体", "HG行書体", "Yuji Syuku", "HGP正楷書体-PRO", "Hiragino Mincho ProN", "Yu Mincho", serif';

    const CUSTOM_GLYPHS = {
      correct: {
        '正': {
          cx: 428, cy: 360,
          strokes: [
            [[298,214],[344,212],[422,196],[492,180],[536,192],[550,214],[532,238],[464,248],[410,256],[352,276],[316,250]],
            [[402,240],[458,236],[460,456],[402,456]],
            [[448,322],[504,298],[548,318],[556,348],[536,364],[448,370]],
            [[308,342],[326,326],[368,358],[370,466],[322,472],[318,382]],
            [[240,480],[272,464],[332,456],[408,442],[482,438],[564,432],[614,468],[618,504],[594,518],[522,494],[420,496],[326,514],[278,530],[246,512]],
          ]
        },
        '解': {
          cx: 842, cy: 362,
          strokes: [
            [[738,162],[772,166],[774,200],[798,196],[822,216],[808,242],[762,282],[732,276],[758,234],[728,244],[684,298],[652,324],[646,310],[688,240],[724,186]],
            [[684,296],[714,284],[716,406],[698,482],[678,518],[660,502],[678,432],[686,340]],
            [[696,290],[754,272],[798,258],[832,284],[826,474],[810,518],[790,534],[754,492],[778,468],[788,476],[788,306],[700,322]],
            [[738,292],[762,288],[762,414],[738,416]],
            [[704,354],[796,336],[796,362],[704,380]],
            [[700,410],[796,394],[796,420],[700,438]],
            [[842,214],[912,192],[968,174],[1012,208],[996,266],[972,312],[944,332],[908,296],[936,274],[952,280],[958,218],[856,248]],
            [[902,224],[926,226],[904,278],[868,322],[840,340],[832,328],[870,278]],
            [[856,326],[884,338],[874,382],[848,392],[844,376]],
            [[866,356],[968,334],[996,354],[986,374],[862,390]],
            [[838,422],[928,406],[1006,392],[1038,418],[1028,444],[934,446],[838,456]],
            [[908,304],[944,302],[944,496],[924,568],[906,506]],
          ]
        }
      }
    };

    function traceBrushPolygon(ctx, pts, ox, oy, sharpness = 0.22) {
      const n = pts.length;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const prev = pts[(i - 1 + n) % n];
        const curr = pts[i];
        const next = pts[(i + 1) % n];
        const p0x = lerp(curr[0], prev[0], sharpness) + ox;
        const p0y = lerp(curr[1], prev[1], sharpness) + oy;
        const p1x = lerp(curr[0], next[0], sharpness) + ox;
        const p1y = lerp(curr[1], next[1], sharpness) + oy;
        if (i === 0) ctx.moveTo(p0x, p0y);
        else ctx.lineTo(p0x, p0y);
        ctx.quadraticCurveTo(curr[0] + ox, curr[1] + oy, p1x, p1y);
      }
      ctx.closePath();
    }

    function paintGoldLeafTexture(ctx, w, h, topY, botY, seed) {
      const img = ctx.createImageData(w, h);
      const d = img.data;
      const rn = makeNoise(seed);
      for (let y = 0; y < h; y++) {
        const v = clamp((y - topY) / (botY - topY), 0, 1);
        let r0, g0, b0;
        if (v < 0.30) {
          const k = v / 0.30;
          r0 = lerp(248, 232, k); g0 = lerp(236, 200, k); b0 = lerp(186, 118, k);
        } else if (v < 0.62) {
          const k = (v - 0.30) / 0.32;
          r0 = lerp(232, 204, k); g0 = lerp(200, 142, k); b0 = lerp(118, 66, k);
        } else if (v < 0.78) {
          const k = (v - 0.62) / 0.16;
          r0 = lerp(204, 178, k); g0 = lerp(142, 42, k); b0 = lerp(66, 24, k);
        } else {
          const k = (v - 0.78) / 0.22;
          r0 = lerp(178, 116, k); g0 = lerp(42, 14, k); b0 = lerp(24, 12, k);
        }
        for (let x = 0; x < w; x++) {
          const n1 = rn.fbm(x * 0.022, y * 0.022, 4);
          const n2 = rn.n(x * 0.11, y * 0.045);
          const foil = (n1 - 0.5) * 52 + (n2 - 0.5) * 20;
          const idx = (y * w + x) * 4;
          d[idx]     = clamp(r0 + foil, 0, 255);
          d[idx + 1] = clamp(g0 + foil * 0.85, 0, 255);
          d[idx + 2] = clamp(b0 + foil * 0.55, 0, 255);
          d[idx + 3] = 255;
        }
      }
      const tc = makeOffscreen(w, h);
      tc.getContext('2d').putImageData(img, 0, 0);
      return tc;
    }

    function buildCorrectGlyphSprites(ch, seed) {
      const def = CUSTOM_GLYPHS.correct[ch];
      const bw = 560;
      const bh = 560;
      const ox = bw * 0.5 - def.cx;
      const oy = bh * 0.5 - def.cy;
      const base = makeOffscreen(bw, bh);
      const ctx = base.getContext('2d');
      const r = mulberry32(seed);

      ctx.save();
      ctx.strokeStyle = '#070403';
      ctx.fillStyle = '#070403';
      ctx.lineWidth = 34;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const pts of def.strokes) {
        traceBrushPolygon(ctx, pts, ox, oy, 0.26);
        ctx.stroke();
        ctx.fill();
      }
      for (const pts of def.strokes) {
        for (let i = 0; i < pts.length; i++) {
          if (r() > 0.42) continue;
          const p = pts[i];
          const q = pts[(i + 1) % pts.length];
          const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + (r() - 0.5) * 0.32;
          for (let k = 0; k < 3; k++) {
            const sx = p[0] + ox + (r() - 0.5) * 12;
            const sy = p[1] + oy + (r() - 0.5) * 12;
            const len = 9 + r() * 18;
            ctx.strokeStyle = `rgba(7,4,3,${(0.65 + r() * 0.35).toFixed(2)})`;
            ctx.lineWidth = 1.0 + r() * 1.7;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
            ctx.stroke();
          }
        }
      }
      ctx.restore();

      const maskOnly = makeOffscreen(bw, bh);
      const mx = maskOnly.getContext('2d');
      mx.fillStyle = '#ffffff';
      for (const pts of def.strokes) {
        traceBrushPolygon(mx, pts, ox, oy, 0.26);
        mx.fill();
      }

      const fillLayer = makeOffscreen(bw, bh);
      const fx = fillLayer.getContext('2d');
      fx.drawImage(maskOnly, 0, 0);

      const topY = 170 + oy;
      const botY = 530 + oy;
      const foilTex = paintGoldLeafTexture(fx, bw, bh, topY, botY, seed + 17);
      fx.globalCompositeOperation = 'source-atop';
      fx.drawImage(foilTex, 0, 0);

      const rimHi = makeOffscreen(bw, bh);
      const rhx = rimHi.getContext('2d');
      rhx.fillStyle = 'rgba(255, 250, 222, 0.45)';
      rhx.fillRect(0, 0, bw, bh);
      rhx.globalCompositeOperation = 'destination-in';
      rhx.drawImage(maskOnly, 0, 0);
      rhx.globalCompositeOperation = 'destination-out';
      rhx.drawImage(maskOnly, 2.5, 2.5);
      fx.drawImage(rimHi, 0, 0);

      const rimLo = makeOffscreen(bw, bh);
      const rlx = rimLo.getContext('2d');
      rlx.fillStyle = 'rgba(42, 8, 4, 0.38)';
      rlx.fillRect(0, 0, bw, bh);
      rlx.globalCompositeOperation = 'destination-in';
      rlx.drawImage(maskOnly, 0, 0);
      rlx.globalCompositeOperation = 'destination-out';
      rlx.drawImage(maskOnly, -2.5, -2.5);
      fx.drawImage(rimLo, 0, 0);

      ctx.drawImage(fillLayer, 0, 0);

      const levels = new Map();
      for (const b of BLUR_LEVELS) {
        if (b === 0) {
          levels.set(0, base);
        } else {
          const m = b * 3 + 12;
          const bc = makeOffscreen(bw + m * 2, bh + m * 2);
          const bx = bc.getContext('2d');
          bx.filter = `blur(${b}px)`;
          bx.drawImage(base, m, m);
          levels.set(b, bc);
        }
      }
      return { levels, bw, bh };
    }

    function buildWrongGlyphSprites(ch, size, seed) {
      const pad = Math.ceil(size * 0.28);
      const bw = Math.ceil(size * 1.48 + pad * 2);
      const bh = Math.ceil(size * 1.48 + pad * 2);
      const base = makeOffscreen(bw, bh);
      const ctx = base.getContext('2d');
      const r = mulberry32(seed);
      const cx = bw * 0.5;
      const cy = bh * 0.53;
      const font = `400 ${size}px ${BRUSH_FONT_STACK}`;

      const glyphCanvas = makeOffscreen(bw, bh);
      const gx = glyphCanvas.getContext('2d');
      gx.textAlign = 'center';
      gx.textBaseline = 'middle';
      gx.font = font;
      gx.lineJoin = 'round';
      gx.lineCap = 'round';
      gx.fillStyle = '#fff';
      gx.strokeStyle = '#fff';
      gx.lineWidth = size * 0.026;
      gx.strokeText(ch, cx, cy);
      gx.fillText(ch, cx, cy);

      gx.save();
      gx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 110; i++) {
        const sx = cx + (r() - 0.5) * size * 0.96;
        const sy = cy + (r() - 0.5) * size * 0.96;
        const ang = -0.18 + (r() - 0.5) * 0.35;
        const slen = 14 + r() * 58;
        gx.strokeStyle = `rgba(0,0,0,${(0.16 + r() * 0.38).toFixed(2)})`;
        gx.lineWidth = 0.6 + r() * 1.5;
        gx.beginPath();
        gx.moveTo(sx, sy);
        gx.lineTo(sx + Math.cos(ang) * slen, sy + Math.sin(ang) * slen);
        gx.stroke();
      }
      gx.restore();

      gx.globalCompositeOperation = 'source-atop';
      const topY = cy - size * 0.44;
      const botY = cy + size * 0.45;
      const grad = gx.createLinearGradient(0, topY, 0, botY);
      grad.addColorStop(0.00, '#ff482a');
      grad.addColorStop(0.28, '#e32b1c');
      grad.addColorStop(0.55, '#a61e1a');
      grad.addColorStop(0.78, '#4e2b2e');
      grad.addColorStop(1.00, '#221c20');
      gx.fillStyle = grad;
      gx.fillRect(0, 0, bw, bh);

      for (let i = 0; i < 460; i++) {
        const tx = cx + (r() - 0.5) * size * 0.98;
        const ty = cy + (r() - 0.5) * size * 0.98;
        const len = 10 + r() * 40;
        const ang = -0.22 + (r() - 0.5) * 0.40;
        gx.strokeStyle = r() < 0.58
          ? `rgba(14, 5, 7, ${(0.06 + r() * 0.14).toFixed(3)})`
          : `rgba(255, 115, 78, ${(0.04 + r() * 0.08).toFixed(3)})`;
        gx.lineWidth = 0.7 + r() * 1.6;
        gx.beginPath();
        gx.moveTo(tx, ty);
        gx.lineTo(tx + Math.cos(ang) * len, ty + Math.sin(ang) * len);
        gx.stroke();
      }

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetX = 5;
      ctx.shadowOffsetY = 8;
      ctx.drawImage(glyphCanvas, 0, 0);
      ctx.restore();
      ctx.drawImage(glyphCanvas, 0, 0);

      const levels = new Map();
      for (const b of BLUR_LEVELS) {
        if (b === 0) {
          levels.set(0, base);
        } else {
          const m = b * 3 + 12;
          const bc = makeOffscreen(bw + m * 2, bh + m * 2);
          const bx = bc.getContext('2d');
          bx.filter = `blur(${b}px)`;
          bx.drawImage(base, m, m);
          levels.set(b, bc);
        }
      }
      return { levels, bw, bh };
    }

    function generateCorrectSplatters() {
      const r = mulberry32(9001);
      const list = [];
      for (let i = 0; i < 42; i++) {
        const t0 = r() * 0.06;
        const ang = (r() - 0.5) * Math.PI * 1.4;
        const dist = 10 + r() * 140;
        list.push({
          t0, dur: 0.06 + r() * 0.06,
          x0: 250 + (r() - 0.5) * 90, y0: 365 + (r() - 0.5) * 70,
          x1: 260 + Math.cos(ang) * dist + r() * 140, y1: 365 + Math.sin(ang) * dist,
          rx: 2 + r() * 11, ry: 1.5 + r() * 7, rot: r() * Math.PI,
          alpha: 0.78 + r() * 0.22, silver: r() > 0.6, seed: 1000 + i,
        });
      }
      for (let i = 0; i < 155; i++) {
        const u = r();
        const t0 = lerp(0.01, 0.19, u) + (r() - 0.5) * 0.02;
        const bx = lerp(120, 1140, u);
        const side = r() < 0.5 ? -1 : 1;
        const spreadY = 75 + Math.pow(r(), 1.45) * 235;
        const driftX = (r() - 0.2) * 110;
        const isLarge = r() > 0.88;
        list.push({
          t0: Math.max(0, t0), dur: 0.05 + r() * 0.07,
          x0: bx, y0: 368 + side * 45,
          x1: clamp(bx + driftX, 24, W - 24), y1: clamp(368 + side * spreadY, 24, H - 24),
          rx: isLarge ? (7 + r() * 15) : (1.5 + r() * 6.5),
          ry: isLarge ? (6 + r() * 13) : (1.2 + r() * 5.0),
          rot: r() * Math.PI, alpha: isLarge ? (0.72 + r() * 0.25) : (0.68 + r() * 0.30),
          silver: r() > 0.65, seed: 2000 + i,
        });
      }
      for (let i = 0; i < 45; i++) {
        const t0 = 0.35 + r() * 0.06;
        const ang = (r() - 0.5) * Math.PI * 1.9;
        const dist = 120 + r() * 290;
        list.push({
          t0, dur: 0.07 + r() * 0.07,
          x0: 840, y0: 350,
          x1: clamp(840 + Math.cos(ang) * dist, 30, W - 20),
          y1: clamp(350 + Math.sin(ang) * dist * 0.85, 25, H - 25),
          rx: 2 + r() * 13, ry: 2 + r() * 10, rot: r() * Math.PI,
          alpha: 0.72 + r() * 0.26, silver: r() > 0.55, seed: 3000 + i,
        });
      }
      return list;
    }

    function generateSparks(cx, cy, seed, count = 34) {
      const r = mulberry32(seed);
      return Array.from({ length: count }, () => {
        const ang = r() * Math.PI * 2;
        const speed = 120 + r() * 340;
        const isStreak = r() > 0.55;
        return {
          ang, speed,
          x0: cx + (r() - 0.5) * 140, y0: cy + (r() - 0.5) * 140,
          size: isStreak ? (8 + r() * 18) : (6 + r() * 18),
          life: 0.22 + r() * 0.28, delay: r() * 0.04, isStreak,
        };
      });
    }

    function generateWrongSplatters() {
      const r = mulberry32(7711);
      const list = [];
      for (let i = 0; i < 95; i++) {
        const isSecond = i >= 45;
        const t0 = isSecond ? (0.36 + r() * 0.16) : (0.18 + r() * 0.18);
        const u = r();
        const s = PLAN.wrong.slashes[isSecond ? 1 : 0];
        const ox = lerp(s.x0, s.x1, u);
        const oy = lerp(s.y0, s.y1, u);
        const side = r() < 0.5 ? -1 : 1;
        const dist = 40 + Math.pow(r(), 1.35) * 210;
        list.push({
          t0, dur: 0.08 + r() * 0.08,
          x0: ox, y0: oy,
          x1: clamp(ox + (r() - 0.3) * 110, 20, W - 20),
          y1: clamp(oy + side * dist, 20, H - 20),
          rx: 1.5 + r() * 8.5, ry: 1.2 + r() * 6.0,
          rot: -0.3 + (r() - 0.5) * 1.2, color: 'black',
          alpha: 0.78 + r() * 0.2, seed: 5000 + i,
        });
      }
      const impactTimes = [
        { t: 0.57, cx: 390, cy: 365, n: 26, biasLeft: true },
        { t: 0.74, cx: 620, cy: 350, n: 18, biasLeft: false },
        { t: 0.92, cx: 860, cy: 340, n: 18, biasLeft: false },
      ];
      let idx = 0;
      for (const imp of impactTimes) {
        for (let i = 0; i < imp.n; i++) {
          const ang = imp.biasLeft
            ? (Math.PI * 0.55 + (r() - 0.5) * Math.PI * 1.25)
            : (r() * Math.PI * 2);
          const dist = 70 + Math.pow(r(), 1.1) * 320;
          const isBigDrop = r() > 0.72;
          list.push({
            t0: imp.t + r() * 0.05, dur: 0.09 + r() * 0.08,
            x0: imp.cx, y0: imp.cy,
            x1: clamp(imp.cx + Math.cos(ang) * dist, 24, W - 24),
            y1: clamp(imp.cy + Math.sin(ang) * dist * 0.88, 24, H - 24),
            rx: isBigDrop ? (5.5 + r() * 9.5) : (2.0 + r() * 4.5),
            ry: isBigDrop ? (4.5 + r() * 7.5) : (1.8 + r() * 3.8),
            rot: ang, color: 'red', alpha: 0.88 + r() * 0.12,
            seed: 6000 + idx++,
          });
        }
      }
      return list;
    }

    function generatePassDroplets() {
      const r = mulberry32(9421);
      const slashList = [];
      // Flying ink droplets flicked upward & along the bottom-left -> top-right brush slash
      for (let i = 0; i < 40; i++) {
        const u = 0.08 + r() * 0.84;
        const ox = lerp(240, 1020, u);
        const oy = lerp(495, 225, u);
        const side = r() < 0.62 ? -1 : 1;
        const dist = 24 + Math.pow(r(), 1.25) * 115;
        const ang = -0.40 + side * (0.65 + r() * 0.85);
        slashList.push({
          t0: 0.02 + u * 0.21,
          dur: 0.07 + r() * 0.07,
          x0: ox,
          y0: oy,
          x1: clamp(ox + Math.cos(ang) * dist, 165, W - 165),
          y1: clamp(oy + Math.sin(ang) * dist, 110, H - 110),
          rx: 1.4 + r() * 5.2,
          ry: 1.1 + r() * 3.8,
          rot: ang,
          alpha: 0.72 + r() * 0.26,
          seed: 9100 + i,
        });
      }
      const burstList = [];
      // Radial sumi-e ink droplets exploding cleanly around PASS on impact (strictly within safe bounds)
      for (let i = 0; i < 46; i++) {
        const ang = r() * Math.PI * 2;
        const dist = 160 + Math.pow(r(), 0.9) * 260;
        const x1 = clamp(W * 0.5 + Math.cos(ang) * dist, 175, W - 175);
        const y1 = clamp(H * 0.5 + Math.sin(ang) * dist * 0.62, 115, H - 115);
        burstList.push({
          t0: 0.36 + r() * 0.05,
          dur: 0.08 + r() * 0.09,
          x0: W * 0.5 + Math.cos(ang) * 95,
          y0: H * 0.5 + Math.sin(ang) * 58,
          x1,
          y1,
          rx: 1.8 + r() * 6.4,
          ry: 1.4 + r() * 4.8,
          rot: ang,
          alpha: 0.78 + r() * 0.22,
          seed: 9500 + i,
        });
      }
      return { slashList, burstList };
    }

    let CUTIN_ASSETS = null;
    let PASS_SPRITES = null;
    let passSpritesLoading = false;
    let BEST_SPRITES = null;
    let bestSpritesLoading = false;
    let fontsRebaked = false;

    function buildPassBlurPyramid(wordImg) {
      const bw = wordImg.naturalWidth || wordImg.width;
      const bh = wordImg.naturalHeight || wordImg.height;
      const levels = new Map();
      for (const b of BLUR_LEVELS) {
        if (b === 0) {
          const c = makeOffscreen(bw, bh);
          c.getContext('2d').drawImage(wordImg, 0, 0);
          levels.set(0, c);
        } else {
          const m = b * 3 + 12;
          const bc = makeOffscreen(bw + m * 2, bh + m * 2);
          const bx = bc.getContext('2d');
          bx.filter = `blur(${b}px)`;
          bx.drawImage(wordImg, m, m);
          levels.set(b, bc);
        }
      }
      return { levels, bw, bh };
    }

    function ensurePassSprites() {
      if (PASS_SPRITES || passSpritesLoading) return PASS_SPRITES;
      const raw = window.PASS_CUTIN_ASSETS;
      if (!raw || !raw.slash || !raw.word || !raw.impactBg) return null;
      passSpritesLoading = true;

      const loadOne = (src) => new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

      Promise.all([loadOne(raw.slash), loadOne(raw.word), loadOne(raw.impactBg)]).then(([slashImg, wordImg, impactBgImg]) => {
        if (slashImg && wordImg && impactBgImg) {
          const gw = wordImg.naturalWidth || wordImg.width;
          const gh = wordImg.naturalHeight || wordImg.height;
          PASS_SPRITES = {
            slashImg,
            wordImg,
            impactBgImg,
            wordBox: raw.wordBox || { cw: gw, ch: gh, wordCxNorm: 0.5, wordCyNorm: 0.5 },
            wordPyramid: buildPassBlurPyramid(wordImg),
            glintCanvas: makeOffscreen(gw, gh),
          };
        }
        passSpritesLoading = false;
      });
      return PASS_SPRITES;
    }

    function ensureBestSprites() {
      if (BEST_SPRITES || bestSpritesLoading) return BEST_SPRITES;
      const raw = window.BEST_CUTIN_ASSETS;
      if (!raw || !raw.slash || !raw.bgFull || !raw.wordBest || !raw.charKou || !raw.charShin) return null;
      bestSpritesLoading = true;

      const loadOne = (src) => new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

      Promise.all([
        loadOne(raw.slash),
        loadOne(raw.bgFull),
        loadOne(raw.wordBest),
        loadOne(raw.charKou),
        loadOne(raw.charShin),
      ]).then(([slashImg, bgFullImg, bestImg, kouImg, shinImg]) => {
        if (slashImg && bgFullImg && bestImg && kouImg && shinImg) {
          BEST_SPRITES = {
            slashImg,
            bgFullImg,
            layout: raw.layout,
            parts: {
              best: {
                img: bestImg,
                pyramid: buildPassBlurPyramid(bestImg),
                glintCanvas: makeOffscreen(bestImg.naturalWidth || bestImg.width, bestImg.naturalHeight || bestImg.height),
              },
              kou: {
                img: kouImg,
                pyramid: buildPassBlurPyramid(kouImg),
                glintCanvas: makeOffscreen(kouImg.naturalWidth || kouImg.width, kouImg.naturalHeight || kouImg.height),
              },
              shin: {
                img: shinImg,
                pyramid: buildPassBlurPyramid(shinImg),
                glintCanvas: makeOffscreen(shinImg.naturalWidth || shinImg.width, shinImg.naturalHeight || shinImg.height),
              },
            },
          };
        }
        bestSpritesLoading = false;
      });
      return BEST_SPRITES;
    }

    function ensureAssets() {
      ensurePassSprites();
      ensureBestSprites();
      if (CUTIN_ASSETS) return CUTIN_ASSETS;
      const correctBand = bakeCorrectInkBand();
      const wrongSlashes = PLAN.wrong.slashes.map(s => {
        const length = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
        return {
          ...s,
          angle: Math.atan2(s.y1 - s.y0, s.x1 - s.x0),
          baked: bakeWrongSlash(s.width, length, s.seed, s.style),
        };
      });
      const correctGlyphs = PLAN.correct.chars.map((c, i) =>
        buildCorrectGlyphSprites(c.ch, 300 + i * 71)
      );
      const wrongGlyphs = PLAN.wrong.chars.map((c, i) =>
        buildWrongGlyphSprites(c.ch, c.size, 600 + i * 83)
      );
      const goldGlow = makeGlowSprite(48, 'rgba(255, 245, 190, 0.95)', 'rgba(255, 175, 45, 0.42)');
      const warmEmber = makeGlowSprite(32, 'rgba(255, 210, 110, 0.75)', 'rgba(220, 110, 20, 0.25)');
      const crimsonSmoke = makeGlowSprite(155, 'rgba(190, 20, 16, 0.82)', 'rgba(110, 10, 10, 0.40)');
      const correctSparks = PLAN.correct.chars.map(c => generateSparks(c.x, c.y, c.sparkSeed, 38));
      const bestSparks = [
        generateSparks(640, 240, 1201, 24),
        generateSparks(530, 445, 1307, 30),
        generateSparks(758, 440, 1409, 36),
      ];
      const ambientEmbers = Array.from({ length: 18 }, (_, i) => {
        const r = mulberry32(8100 + i);
        return {
          x: 240 + r() * 780, y: 295 + r() * 145,
          size: 10 + r() * 24, phase: r() * Math.PI * 2, speed: 1.4 + r() * 1.6,
        };
      });
      const passDroplets = generatePassDroplets();
      CUTIN_ASSETS = {
        correctBand, wrongSlashes, correctGlyphs, wrongGlyphs,
        correctSplatters: generateCorrectSplatters(),
        wrongSplatters: generateWrongSplatters(),
        passSlashDroplets: passDroplets.slashList,
        passBurstSplatters: passDroplets.burstList,
        correctSparks, bestSparks, ambientEmbers, goldGlow, warmEmber, crimsonSmoke,
      };
      return CUTIN_ASSETS;
    }

    function prewarm() {
      ensurePassSprites();
      ensureBestSprites();
      const loadFonts = (document.fonts && document.fonts.load)
        ? Promise.all([
            document.fonts.load('400 200px "Yuji Boku"').catch(() => {}),
            document.fonts.load('400 200px "Yuji Syuku"').catch(() => {}),
          ]).then(() => document.fonts.ready)
        : Promise.resolve();
      loadFonts.then(() => {
        if (!CUTIN_ASSETS) {
          ensureAssets();
          fontsRebaked = true;
        } else if (!fontsRebaked) {
          CUTIN_ASSETS.wrongGlyphs = PLAN.wrong.chars.map((c, i) =>
            buildWrongGlyphSprites(c.ch, c.size, 600 + i * 83)
          );
          fontsRebaked = true;
        }
      });
    }

    function getShakeOffset(t, hits) {
      let sx = 0, sy = 0;
      for (const h of hits) {
        const dt = t - h.t;
        if (dt > 0 && dt < h.dur) {
          const env = Math.exp(-dt * 24) * (1 - dt / h.dur);
          sx += Math.sin(dt * 95 + h.seed) * h.amp * env;
          sy += Math.cos(dt * 110 + h.seed * 1.7) * h.amp * 0.75 * env;
        }
      }
      return { sx, sy };
    }

    function drawCorrectWorld(ctx, t, reducedMotion) {
      const A = ensureAssets();
      const cfg = PLAN.correct;
      const { sx, sy } = reducedMotion ? { sx: 0, sy: 0 } : getShakeOffset(t, [
        { t: cfg.chars[0].landTime, dur: 0.14, amp: 9, seed: 1.1 },
        { t: cfg.chars[1].landTime, dur: 0.16, amp: 12, seed: 2.7 },
      ]);

      ctx.save();
      ctx.translate(sx, sy);

      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.rotate(cfg.bandAngle);
      ctx.translate(-W * 0.5, -H * 0.5);

      const sweepP = ease.outQuart(seg(t, cfg.ink.sweepStart, cfg.ink.sweepEnd));
      if (sweepP > 0) {
        const leadX = lerp(cfg.ink.x0 + 80, cfg.ink.x1 + 110, sweepP);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-120, -120);
        ctx.lineTo(leadX, -120);
        if (sweepP < 0.99) {
          const steps = 18;
          for (let i = 0; i <= steps; i++) {
            const py = -120 + (i / steps) * (H + 240);
            const jag = (N.n(i * 1.3, sweepP * 4.5) - 0.5) * 110 * (1 - sweepP * 0.6);
            ctx.lineTo(leadX + jag, py);
          }
        } else {
          ctx.lineTo(W + 120, -120);
          ctx.lineTo(W + 120, H + 120);
        }
        ctx.lineTo(-120, H + 120);
        ctx.closePath();
        ctx.clip();
        ctx.globalAlpha = clamp(sweepP * 2.8, 0, 1);
        ctx.shadowColor = 'rgba(220, 234, 255, 0.35)';
        ctx.shadowBlur = 18;
        ctx.drawImage(A.correctBand, 0, 0);
        ctx.restore();
      }

      for (const sp of A.correctSplatters) {
        const p = seg(t, sp.t0, sp.t0 + sp.dur);
        if (p <= 0) continue;
        const ep = ease.outCubic(p);
        const px = lerp(sp.x0, sp.x1, ep);
        const py = lerp(sp.y0, sp.y1, ep);
        const sc = lerp(0.35, 1.0, ep);
        const a = (sp.alpha * clamp(p * 2.4, 0, 1)).toFixed(2);
        ctx.fillStyle = sp.silver
          ? `rgba(218, 228, 242, ${a})`
          : `rgba(252, 254, 255, ${a})`;
        drawIrregularBlob(ctx, px, py, sp.rx * sc, sp.ry * sc, sp.rot, sp.seed, 0.34);
      }
      ctx.restore();

      if (t > cfg.chars[0].landTime) {
        const ambAlpha = seg(t, cfg.chars[0].landTime, cfg.chars[0].landTime + 0.18);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const e of A.ambientEmbers) {
          const pulse = 0.5 + 0.5 * Math.sin(t * e.speed * 3.0 + e.phase);
          ctx.globalAlpha = ambAlpha * (0.14 + 0.24 * pulse);
          const r = e.size * (0.85 + 0.25 * pulse);
          ctx.drawImage(A.warmEmber, e.x - r, e.y - r, r * 2, r * 2);
        }
        ctx.restore();
      }

      cfg.chars.forEach((c, idx) => {
        const p = seg(t, c.enterStart, c.landTime);
        if (p <= 0) return;
        const g = A.correctGlyphs[idx];
        const travel = p < 1 ? ease.inQuad(p) : 1;
        const postT = Math.max(0, t - c.landTime);
        const settleBounce = postT > 0 && postT < 0.16
          ? 1 + Math.sin(postT / 0.16 * Math.PI) * 0.035 * Math.exp(-postT * 10)
          : 1;
        const scale = lerp(c.startScale, 1.0, travel) * settleBounce;
        const x = lerp(c.x + c.startXOff, c.x, travel);
        const y = lerp(c.y + c.startYOff, c.y, travel);
        const rot = lerp(c.rotStart, c.rotEnd, travel);
        const alpha = p < 1 ? clamp(ease.outCubic(p) * 1.05, 0, 1) : 1;
        const blurVal = p < 1 ? nearestBlur((1 - travel) * 20) : 0;
        const sprite = g.levels.get(blurVal);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(scale, scale);
        ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
        ctx.restore();

        if (!reducedMotion && postT > 0 && postT < 0.55) {
          const sparks = A.correctSparks[idx];
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const sp of sparks) {
            const age = (postT - sp.delay) / sp.life;
            if (age <= 0 || age >= 1) continue;
            const dist = ease.outExpo(age) * sp.speed * 0.48;
            const sxp = sp.x0 + Math.cos(sp.ang) * dist;
            const syp = sp.y0 + Math.sin(sp.ang) * dist + age * age * 28;
            const fade = (1 - age) ** 1.4;
            if (sp.isStreak) {
              ctx.strokeStyle = `rgba(255, 232, 130, ${(fade * 0.92).toFixed(2)})`;
              ctx.lineWidth = 2.2 * (1 - age * 0.5);
              ctx.beginPath();
              ctx.moveTo(sxp, syp);
              ctx.lineTo(sxp - Math.cos(sp.ang) * sp.size * (1 - age * 0.4), syp - Math.sin(sp.ang) * sp.size * (1 - age * 0.4));
              ctx.stroke();
            } else {
              ctx.globalAlpha = fade * 0.9;
              const r = sp.size * (1 - age * 0.45);
              ctx.drawImage(A.goldGlow, sxp - r, syp - r, r * 2, r * 2);
            }
          }
          ctx.restore();
        }
      });

      ctx.restore();
    }

    function drawWrongWorld(ctx, t, reducedMotion) {
      const A = ensureAssets();
      if (t < 0.13) return;
      const cfg = PLAN.wrong;
      const { sx, sy } = reducedMotion ? { sx: 0, sy: 0 } : getShakeOffset(t, [
        { t: cfg.chars[0].landTime, dur: 0.12, amp: 8, seed: 3.1 },
        { t: cfg.chars[1].landTime, dur: 0.12, amp: 9, seed: 5.4 },
        { t: cfg.chars[2].landTime, dur: 0.15, amp: 11, seed: 8.2 },
      ]);

      ctx.save();
      ctx.translate(sx, sy);

      for (const sl of A.wrongSlashes) {
        const p = ease.outQuart(seg(t, sl.start, sl.end));
        if (p <= 0) continue;
        const b = sl.baked;
        const revealLen = lerp(30, b.length + b.padX * 1.4, p);
        ctx.save();
        ctx.translate(sl.x0, sl.y0);
        ctx.rotate(sl.angle);
        ctx.beginPath();
        ctx.rect(-b.padX, -b.padY - b.width * 0.6, revealLen + b.padX, b.width + b.padY * 2.2);
        ctx.clip();
        ctx.drawImage(b.canvas, -b.padX, -(b.width * 0.5 + b.padY));
        ctx.restore();
      }

      cfg.chars.forEach((c, idx) => {
        const auraP = ease.outCubic(seg(t, c.landTime - 0.05, c.landTime + 0.10));
        if (auraP <= 0) return;
        const flicker = 0.88 + 0.12 * Math.sin(t * 7.5 + idx * 2.1);
        ctx.save();
        ctx.globalAlpha = auraP * 0.90 * flicker;
        const rx = 215;
        const ry = 165;
        ctx.drawImage(A.crimsonSmoke, c.x - rx, c.y - ry, rx * 2, ry * 2);
        ctx.restore();
      });

      for (const sp of A.wrongSplatters) {
        const p = seg(t, sp.t0, sp.t0 + sp.dur);
        if (p <= 0) continue;
        const ep = ease.outCubic(p);
        const px = lerp(sp.x0, sp.x1, ep);
        const py = lerp(sp.y0, sp.y1, ep);
        const sc = lerp(0.3, 1.0, ep);
        const a = sp.alpha * clamp(p * 2.5, 0, 1);
        if (sp.color === 'red') {
          ctx.fillStyle = `rgba(38, 4, 4, ${(a * 0.9).toFixed(2)})`;
          drawIrregularBlob(ctx, px + 1, py + 1.5, sp.rx * sc * 1.12, sp.ry * sc * 1.12, sp.rot, sp.seed, 0.14);
          ctx.fillStyle = `rgba(204, 24, 16, ${a.toFixed(2)})`;
          drawIrregularBlob(ctx, px, py, sp.rx * sc, sp.ry * sc, sp.rot, sp.seed, 0.14);
        } else {
          ctx.fillStyle = `rgba(7, 10, 14, ${a.toFixed(2)})`;
          drawIrregularBlob(ctx, px, py, sp.rx * sc, sp.ry * sc, sp.rot, sp.seed, 0.22);
        }
      }

      cfg.chars.forEach((c, idx) => {
        const p = seg(t, c.enterStart, c.landTime);
        if (p <= 0) return;
        const g = A.wrongGlyphs[idx];
        const travel = p < 1 ? ease.inQuad(p) : 1;
        const postT = Math.max(0, t - c.landTime);
        const settle = postT > 0 && postT < 0.12
          ? 1 + Math.sin(postT / 0.12 * Math.PI) * 0.03 * Math.exp(-postT * 12)
          : 1;
        const scale = lerp(c.startScale, 1.0, travel) * settle;
        const x = lerp(c.x + c.startXOff, c.x, travel);
        const y = lerp(c.y + c.startYOff, c.y, travel);
        const alpha = p < 1 ? clamp(ease.outCubic(p) * 1.2, 0, 1) : 1;
        const blurVal = p < 1 ? nearestBlur((1 - travel) * 22) : 0;
        const sprite = g.levels.get(blurVal);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(c.rot);
        ctx.scale(scale, scale);
        ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
        ctx.restore();
      });

      ctx.restore();
    }

    function drawPassWorld(ctx, t, reducedMotion) {
      const A = ensureAssets();
      const P = ensurePassSprites();
      const cfg = PLAN.pass;
      const { sx, sy } = reducedMotion ? { sx: 0, sy: 0 } : getShakeOffset(t, [
        { t: cfg.wordLandTime, dur: 0.16, amp: 11, seed: 4.3 },
      ]);

      // Target visual sizing inside 1280x720 virtual world:
      // - PASS letters span ~738x331px, matching 正解 (~790x410) & 不正解 (~740x310)!
      // - Diagonal ink slash + splatters span ~970x546px centered at (640, 360), safely inside mobile & PC viewports!
      const bgW = 970;
      const bgH = 546;
      const wb = P ? P.wordBox : { cw: 785, ch: 388, wordCxNorm: 0.508, wordCyNorm: 0.512 };
      // Align background center to exact PASS letter center so slash & splatters center seamlessly at (640, 360)
      const bgOffsetX = (0.5 - (wb.wordCxNorm || 0.508)) * bgW;
      const bgOffsetY = (0.5 - (wb.wordCyNorm || 0.512)) * bgH;

      ctx.save();
      ctx.translate(sx, sy);

      // 1. Pre-impact diagonal sumi-e ink brush slash sweep (0.00s -> 0.25s, bottom-left -> top-right)
      const slashP = ease.outQuart(seg(t, cfg.slashStart, cfg.slashEnd));
      const impactP = ease.outCubic(seg(t, cfg.impactStart, cfg.impactEnd));

      if (P && slashP > 0 && impactP < 1) {
        ctx.save();
        ctx.translate(W * 0.5, H * 0.5);
        // Clip along the diagonal slash axis (~ -24 deg) with a ragged dry-brush leading edge!
        const angle = -0.41;
        ctx.rotate(angle);
        const halfSpan = 560;
        const leadX = lerp(-halfSpan, halfSpan, slashP);
        ctx.beginPath();
        ctx.moveTo(-halfSpan - 80, -340);
        ctx.lineTo(leadX, -340);
        if (slashP < 0.99) {
          const steps = 16;
          for (let i = 0; i <= steps; i++) {
            const py = -340 + (i / steps) * 680;
            const jag = (N.n(i * 1.4, slashP * 5.2) - 0.5) * 95 * (1 - slashP * 0.55);
            ctx.lineTo(leadX + jag, py);
          }
        } else {
          ctx.lineTo(halfSpan + 80, -340);
          ctx.lineTo(halfSpan + 80, 340);
        }
        ctx.lineTo(-halfSpan - 80, 340);
        ctx.closePath();
        ctx.clip();
        ctx.rotate(-angle);
        ctx.globalAlpha = clamp(slashP * 2.6, 0, 1) * (1 - impactP * 0.85);
        ctx.drawImage(P.slashImg, -bgW * 0.5, -bgH * 0.5, bgW, bgH);
        ctx.restore();
      }

      // 2. Flying black ink droplets along the diagonal slash sweep
      for (const sp of A.passSlashDroplets) {
        const p = seg(t, sp.t0, sp.t0 + sp.dur);
        if (p <= 0) continue;
        const ep = ease.outCubic(p);
        const px = lerp(sp.x0, sp.x1, ep);
        const py = lerp(sp.y0, sp.y1, ep);
        const sc = lerp(0.35, 1.0, ep);
        const a = sp.alpha * clamp(p * 2.6, 0, 1) * (1 - impactP * 0.45);
        ctx.fillStyle = `rgba(8, 11, 16, ${a.toFixed(2)})`;
        drawIrregularBlob(ctx, px, py, sp.rx * sc, sp.ry * sc, sp.rot, sp.seed, 0.28);
      }

      // 3. Impact ink slash + authentic splatter explosion (0.35s -> hold)
      if (P && impactP > 0) {
        const impScale = lerp(0.86, 1.0, impactP);
        ctx.save();
        ctx.translate(W * 0.5, H * 0.5);
        ctx.scale(impScale, impScale);
        ctx.globalAlpha = clamp(impactP * 1.35, 0, 1);
        ctx.drawImage(P.impactBgImg, -bgW * 0.5 + bgOffsetX, -bgH * 0.5 + bgOffsetY, bgW, bgH);
        ctx.restore();
      }

      // 4. Radial procedural black ink splatter burst at PASS slam impact
      if (!reducedMotion) {
        for (const sp of A.passBurstSplatters) {
          const p = seg(t, sp.t0, sp.t0 + sp.dur);
          if (p <= 0) continue;
          const ep = ease.outQuart(p);
          const px = lerp(sp.x0, sp.x1, ep);
          const py = lerp(sp.y0, sp.y1, ep);
          const sc = lerp(0.28, 1.0, ep);
          const a = sp.alpha * clamp(p * 2.5, 0, 1);
          ctx.fillStyle = `rgba(6, 9, 14, ${a.toFixed(2)})`;
          drawIrregularBlob(ctx, px, py, sp.rx * sc, sp.ry * sc, sp.rot, sp.seed, 0.24);
        }
      }

      // 5. Brushed-Steel Metallic "PASS" Calligraphy Slam-In (0.27s -> 0.39s, motion-blurred zoom + settle bounce!)
      const wp = seg(t, cfg.wordEnterStart, cfg.wordLandTime);
      if (P && wp > 0) {
        const travel = wp < 1 ? ease.inQuad(wp) : 1;
        const postT = Math.max(0, t - cfg.wordLandTime);
        const settleBounce = !reducedMotion && postT > 0 && postT < 0.16
          ? 1 + Math.sin((postT / 0.16) * Math.PI) * 0.04 * Math.exp(-postT * 11)
          : 1;
        const baseScale = 1.00; // 785 * 1.00 -> ~738x331px letters, matching 正解 & 不正解 on both PC and Mobile!
        const dynScale = lerp(1.88, 1.0, travel) * settleBounce * baseScale;
        const ox = lerp(-30, 0, travel);
        const oy = lerp(14, 0, travel);
        const rot = lerp(-0.04, 0, travel);
        const alpha = wp < 1 ? clamp(ease.outCubic(wp) * 1.15, 0, 1) : 1;
        const blurVal = wp < 1 ? nearestBlur((1 - travel) * 20) : 0;
        const sprite = P.wordPyramid.levels.get(blurVal);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(W * 0.5 + ox, H * 0.5 + oy);
        ctx.rotate(rot);
        ctx.scale(dynScale, dynScale);
        ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);

        // Subtle cool-silver specular glint strictly masked to the PASS letter silhouette (0.45s -> 0.85s)
        if (!reducedMotion && postT > 0.06 && postT < 0.48 && P.glintCanvas) {
          const gp = (postT - 0.06) / 0.42;
          const gc = P.glintCanvas;
          const gctx = gc.getContext('2d');
          const glintX = lerp(-gc.width * 0.25, gc.width * 1.25, ease.outCubic(gp));
          const glintAlpha = Math.sin(gp * Math.PI) * 0.34;
          gctx.save();
          gctx.globalCompositeOperation = 'source-over';
          gctx.clearRect(0, 0, gc.width, gc.height);
          gctx.drawImage(P.wordImg, 0, 0, gc.width, gc.height);
          gctx.globalCompositeOperation = 'source-in';
          const gGrad = gctx.createLinearGradient(glintX - 110, 0, glintX + 110, gc.height);
          gGrad.addColorStop(0, 'rgba(220, 236, 255, 0)');
          gGrad.addColorStop(0.5, 'rgba(248, 252, 255, 0.95)');
          gGrad.addColorStop(1, 'rgba(220, 236, 255, 0)');
          gctx.fillStyle = gGrad;
          gctx.fillRect(0, 0, gc.width, gc.height);
          gctx.restore();

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = glintAlpha;
          ctx.drawImage(gc, -sprite.width * 0.5, -sprite.height * 0.5, sprite.width, sprite.height);
          ctx.restore();
        }

        ctx.restore();
      }

      ctx.restore();
    }

    function drawBestWorld(ctx, t, reducedMotion) {
      const A = ensureAssets();
      const B = ensureBestSprites();
      const cfg = PLAN.best;
      const { sx, sy } = reducedMotion ? { sx: 0, sy: 0 } : getShakeOffset(t, [
        { t: cfg.parts[0].landTime, dur: 0.12, amp: 8,  seed: 2.1 },
        { t: cfg.parts[1].landTime, dur: 0.13, amp: 10, seed: 4.7 },
        { t: cfg.parts[2].landTime, dur: 0.16, amp: 13, seed: 7.3 },
      ]);

      // Map 1530x720 best.mp4 composition cleanly into 1280x720 virtual world
      const bgW = 1040;
      const bgH = 490;
      const bgLeft = W * 0.5 - bgW * 0.5;
      const bgTop = H * 0.5 - bgH * 0.5 - 6;

      ctx.save();
      ctx.translate(sx, sy);

      // 1. Diagonal white-silver dry-brush slash sweep (0.00s -> 0.16s, bottom-left -> top-right)
      const slashP = ease.outQuart(seg(t, cfg.slashStart, cfg.slashEnd));
      const bloomP = ease.outCubic(seg(t, cfg.bgBloomStart, cfg.bgBloomEnd));

      if (B && slashP > 0 && bloomP < 1) {
        ctx.save();
        ctx.translate(W * 0.5, H * 0.5 - 6);
        const angle = -0.41;
        ctx.rotate(angle);
        const halfSpan = 590;
        const leadX = lerp(-halfSpan, halfSpan, slashP);
        ctx.beginPath();
        ctx.moveTo(-halfSpan - 90, -340);
        ctx.lineTo(leadX, -340);
        if (slashP < 0.99) {
          const steps = 16;
          for (let i = 0; i <= steps; i++) {
            const py = -340 + (i / steps) * 680;
            const jag = (N.n(i * 1.5, slashP * 5.0) - 0.5) * 98 * (1 - slashP * 0.55);
            ctx.lineTo(leadX + jag, py);
          }
        } else {
          ctx.lineTo(halfSpan + 90, -340);
          ctx.lineTo(halfSpan + 90, 340);
        }
        ctx.lineTo(-halfSpan - 90, 340);
        ctx.closePath();
        ctx.clip();
        ctx.rotate(-angle);
        ctx.globalAlpha = clamp(slashP * 2.8, 0, 1) * (1 - bloomP * 0.85);
        ctx.drawImage(B.slashImg, -bgW * 0.5, -bgH * 0.5, bgW, bgH);
        ctx.restore();
      }

      // 2. Flying chalky-white paint droplets during diagonal slash sweep
      for (const sp of A.passSlashDroplets) {
        const p = seg(t, sp.t0 * 0.72, sp.t0 * 0.72 + sp.dur);
        if (p <= 0) continue;
        const ep = ease.outCubic(p);
        const px = lerp(sp.x0, sp.x1, ep);
        const py = lerp(sp.y0, sp.y1, ep);
        const sc = lerp(0.35, 1.0, ep);
        const a = sp.alpha * clamp(p * 2.6, 0, 1) * (1 - bloomP * 0.45);
        ctx.fillStyle = `rgba(248, 251, 255, ${a.toFixed(2)})`;
        drawIrregularBlob(ctx, px, py, sp.rx * sc, sp.ry * sc, sp.rot, sp.seed, 0.28);
      }

      // 3. Full white-silver brush slash + explosive radial white splatters (blooms as ベスト lands)
      if (B && bloomP > 0) {
        const sc = lerp(0.90, 1.0, bloomP);
        ctx.save();
        ctx.translate(W * 0.5, H * 0.5 - 6);
        ctx.scale(sc, sc);
        ctx.globalAlpha = clamp(bloomP * 1.4, 0, 1);
        ctx.drawImage(B.bgFullImg, -bgW * 0.5, -bgH * 0.5, bgW, bgH);
        ctx.restore();
      }

      // 4. Warm golden ambient embers behind landed calligraphy
      if (t > cfg.parts[0].landTime) {
        const ambAlpha = seg(t, cfg.parts[0].landTime, cfg.parts[0].landTime + 0.18);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const e of A.ambientEmbers) {
          const pulse = 0.5 + 0.5 * Math.sin(t * e.speed * 3.0 + e.phase);
          ctx.globalAlpha = ambAlpha * (0.15 + 0.24 * pulse);
          const r = e.size * (0.85 + 0.25 * pulse);
          ctx.drawImage(A.warmEmber, e.x - r, e.y - r, r * 2, r * 2);
        }
        ctx.restore();
      }

      // 5. Sequential gold-to-crimson brush calligraphy slams: ベスト -> 更 -> 新
      if (B && B.layout) {
        const { frameW, frameH } = B.layout;
        cfg.parts.forEach((part, idx) => {
          const p = seg(t, part.enterStart, part.landTime);
          if (p <= 0) return;
          const info = B.layout[part.key];
          const spObj = B.parts[part.key];
          if (!info || !spObj) return;

          const travel = p < 1 ? ease.inQuad(p) : 1;
          const postT = Math.max(0, t - part.landTime);
          const settleBounce = !reducedMotion && postT > 0 && postT < 0.15
            ? 1 + Math.sin((postT / 0.15) * Math.PI) * 0.038 * Math.exp(-postT * 11)
            : 1;

          const targetW = (info.w / frameW) * bgW;
          const targetH = (info.h / frameH) * bgH;
          const targetX = bgLeft + info.cxNorm * bgW;
          const targetY = bgTop + info.cyNorm * bgH;

          const scaleMul = lerp(part.startScale, 1.0, travel) * settleBounce;
          const x = lerp(targetX + part.startXOff, targetX, travel);
          const y = lerp(targetY + part.startYOff, targetY, travel);
          const rot = lerp(part.rotStart, part.rotEnd, travel);
          const alpha = p < 1 ? lerp(part.startAlpha, 1.0, ease.outCubic(p)) : 1;
          const blurVal = p < 1 ? nearestBlur((1 - travel) * 20) : 0;
          const sprite = spObj.pyramid.levels.get(blurVal);
          const padScaleX = targetW / spObj.pyramid.bw;
          const padScaleY = targetH / spObj.pyramid.bh;
          const drawW = sprite.width * padScaleX;
          const drawH = sprite.height * padScaleY;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.scale(scaleMul, scaleMul);
          ctx.drawImage(sprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);

          // Warm metallic gold specular sheen sweeping across landed letters (0.48s -> 0.94s)
          if (!reducedMotion && t > 0.48 && t < 0.96 && spObj.glintCanvas) {
            const gp = clamp((t - 0.48) / 0.46, 0, 1);
            const gc = spObj.glintCanvas;
            const gctx = gc.getContext('2d');
            const glintX = lerp(-gc.width * 0.35, gc.width * 1.35, ease.outCubic(gp));
            const glintAlpha = Math.sin(gp * Math.PI) * 0.34;
            gctx.save();
            gctx.globalCompositeOperation = 'source-over';
            gctx.clearRect(0, 0, gc.width, gc.height);
            gctx.drawImage(spObj.img, 0, 0, gc.width, gc.height);
            gctx.globalCompositeOperation = 'source-in';
            const gGrad = gctx.createLinearGradient(glintX - 95, 0, glintX + 95, gc.height);
            gGrad.addColorStop(0, 'rgba(255, 236, 150, 0)');
            gGrad.addColorStop(0.5, 'rgba(255, 250, 210, 0.95)');
            gGrad.addColorStop(1, 'rgba(255, 236, 150, 0)');
            gctx.fillStyle = gGrad;
            gctx.fillRect(0, 0, gc.width, gc.height);
            gctx.restore();

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = glintAlpha;
            ctx.drawImage(gc, -targetW * 0.5, -targetH * 0.5, targetW, targetH);
            ctx.restore();
          }

          ctx.restore();

          // Crisp golden spark burst at each impact
          if (!reducedMotion && postT > 0 && postT < 0.48 && A.bestSparks && A.bestSparks[idx]) {
            const sparks = A.bestSparks[idx];
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const sp of sparks) {
              const age = (postT - sp.delay) / sp.life;
              if (age <= 0 || age >= 1) continue;
              const dist = ease.outExpo(age) * sp.speed * 0.44;
              const sxp = sp.x0 + Math.cos(sp.ang) * dist;
              const syp = sp.y0 + Math.sin(sp.ang) * dist + age * age * 24;
              const fade = (1 - age) ** 1.4;
              if (sp.isStreak) {
                ctx.strokeStyle = `rgba(255, 232, 130, ${(fade * 0.90).toFixed(2)})`;
                ctx.lineWidth = 2.2 * (1 - age * 0.5);
                ctx.beginPath();
                ctx.moveTo(sxp, syp);
                ctx.lineTo(sxp - Math.cos(sp.ang) * sp.size * (1 - age * 0.4), syp - Math.sin(sp.ang) * sp.size * (1 - age * 0.4));
                ctx.stroke();
              } else {
                ctx.globalAlpha = fade * 0.88;
                const r = sp.size * (1 - age * 0.45);
                ctx.drawImage(A.goldGlow, sxp - r, syp - r, r * 2, r * 2);
              }
            }
            ctx.restore();
          }
        });
      }

      ctx.restore();
    }

    function computeLayout(vw, vh, mode) {
      const isPortraitPhone = vw < 768 && vh > vw;
      const isLandscapePhone = vh < 520 && vw >= vh;

      if (isPortraitPhone) {
        const textSpanW = mode === 'correct' ? 910 : (mode === 'pass' ? 935 : (mode === 'best' ? 940 : 930));
        const scale = Math.min((vw * 0.92) / textSpanW, (vh * 0.48) / 460);
        return { scale, cx: vw * 0.5, cy: vh * 0.44 };
      }

      if (isLandscapePhone) {
        const scale = Math.min((vw * 0.88) / 1120, (vh * 0.76) / 500);
        return { scale, cx: vw * 0.5, cy: vh * 0.44 };
      }

      const scale = Math.min((vw * 0.90) / 1160, (vh * 0.80) / 560, 1.32);
      return { scale, cx: vw * 0.5, cy: vh * 0.47 };
    }

    function renderFrame(canvas, mode, t, reducedMotion = false) {
      const rect = canvas.getBoundingClientRect();
      const stageEl = document.getElementById('play-stage');
      const stageRect = stageEl ? stageEl.getBoundingClientRect() : null;
      const vw = Math.max(1, Math.round(rect.width || (stageRect && stageRect.width) || window.innerWidth));
      const vh = Math.max(1, Math.round(rect.height || (stageRect && stageRect.height) || window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(vw * dpr);
      const ph = Math.round(vh * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const dur = (PLAN[mode] || PLAN.correct).duration;
      const fade = t > dur - 0.2 ? clamp((dur - t) / 0.2, 0, 1) : 1;
      canvas.style.opacity = fade.toFixed(3);

      const drawT = reducedMotion ? (PLAN[mode] || PLAN.correct).holdFrame : t;
      const { scale, cx, cy } = computeLayout(vw, vh, mode);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.translate(-W * 0.5, -H * 0.5);
      if (mode === 'wrong') drawWrongWorld(ctx, drawT, reducedMotion);
      else if (mode === 'pass') drawPassWorld(ctx, drawT, reducedMotion);
      else if (mode === 'best') drawBestWorld(ctx, drawT, reducedMotion);
      else drawCorrectWorld(ctx, drawT, reducedMotion);
      ctx.restore();

      return { fade, dur };
    }

    function getDuration(mode) {
      return (PLAN[mode] || PLAN.correct).duration;
    }

    function getHudReveal(mode) {
      return (PLAN[mode] || PLAN.correct).hudReveal;
    }

    return { PLAN, ensureAssets, prewarm, renderFrame, getDuration, getHudReveal };
  })();

  // =========================================================================
  // ゲーム終了時 FINISH! カジノゴールドカットインコントローラー
  // =========================================================================
  function hydrateFinishCutinImages() {
    const assets = window.FINISH_CUTIN_ASSETS;
    if (!assets) return;
    const map = [
      ['.finish-cutin-corner-tl', assets.tl],
      ['.finish-cutin-corner-tr', assets.tr],
      ['.finish-cutin-corner-bl', assets.bl],
      ['.finish-cutin-corner-br', assets.br],
      ['#cutin-result-logo-img', assets.logo],
    ];
    map.forEach(([sel, src]) => {
      const el = document.querySelector(sel);
      if (el && src && !el.getAttribute('src')) {
        el.src = src;
      }
    });
  }

  function stopFinishCutin() {
    const overlay = document.getElementById('cutin-result-overlay');
    const stage = document.getElementById('cutin-result-stage');
    const canvas = document.getElementById('cutin-result-canvas');
    if (overlay && overlay._finishCutinRafId) {
      cancelAnimationFrame(overlay._finishCutinRafId);
      overlay._finishCutinRafId = null;
    }
    if (overlay && overlay._finishCutinResize) {
      window.removeEventListener('resize', overlay._finishCutinResize);
      overlay._finishCutinResize = null;
    }
    if (stage) stage.classList.remove('playing', 'shake');
    if (overlay) overlay.classList.remove('active');
    if (canvas) {
      const cctx = canvas.getContext('2d');
      if (cctx) cctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function playFinishCutin(onDone) {
    hydrateFinishCutinImages();

    const DURATION_MS = 3000;
    const overlay = document.getElementById('cutin-result-overlay');
    const stage = document.getElementById('cutin-result-stage');
    const canvas = document.getElementById('cutin-result-canvas');
    if (!overlay || !stage || !canvas) {
      if (onDone) onDone();
      return;
    }

    const ctx = canvas.getContext('2d');
    const logoImg = document.getElementById('cutin-result-logo-img');
    const logoGleamMask = document.getElementById('cutin-result-gleam-mask');

    if (logoImg && logoGleamMask && !logoGleamMask.dataset.maskReady && logoImg.src) {
      const maskUrl = `url("${logoImg.src}")`;
      logoGleamMask.style.webkitMaskImage = maskUrl;
      logoGleamMask.style.maskImage = maskUrl;
      logoGleamMask.dataset.maskReady = '1';
    }

    stopFinishCutin();

    if (window.SCPBgm && typeof window.SCPBgm.playSfx === 'function') {
      window.SCPBgm.playSfx('finish');
    }

    let viewW = 1;
    let viewH = 1;
    function resizeResultCanvas() {
      const rect = overlay.getBoundingClientRect();
      const stageEl = document.getElementById('play-stage');
      const stageRect = stageEl ? stageEl.getBoundingClientRect() : null;
      viewW = Math.max(1, Math.round(rect.width || (stageRect && stageRect.width) || window.innerWidth));
      viewH = Math.max(1, Math.round(rect.height || (stageRect && stageRect.height) || window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const onResizeResult = () => resizeResultCanvas();
    overlay._finishCutinResize = onResizeResult;
    overlay.classList.add('active');
    resizeResultCanvas();
    window.addEventListener('resize', onResizeResult);

    const particles = [];
    const shockwaves = [];
    let burstTriggered = false;

    function spawnBurst(w, h) {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const palette = ['#fff3b0', '#f6c445', '#d89b28', '#ff4d6d', '#ffffff'];

      shockwaves.push({
        x: cx,
        y: cy,
        r: Math.min(w, h) * 0.08,
        maxR: Math.max(w, h) * 0.55,
        alpha: 0.85
      });

      for (let i = 0; i < 68; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (1.6 + Math.random() * 5.4) * (w / 720);
        const isSparkle = i % 3 === 0;
        particles.push({
          x: cx + (Math.random() - 0.5) * w * 0.28,
          y: cy + (Math.random() - 0.5) * h * 0.16,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.1,
          gravity: isSparkle ? 0.012 : 0.065,
          drag: isSparkle ? 0.975 : 0.985,
          size: isSparkle ? (3 + Math.random() * 5) : (5 + Math.random() * 7),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.22,
          color: palette[i % palette.length],
          isSparkle,
          life: 1.0,
          decay: isSparkle ? (0.007 + Math.random() * 0.006) : (0.008 + Math.random() * 0.006)
        });
      }
    }

    function drawStar(x, y, r, color, alpha) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = color;
      ctx.translate(x, y);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.28), Math.sin(a + Math.PI / 4) * (r * 0.28));
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    stage.classList.remove('playing', 'shake');
    void stage.offsetWidth;
    stage.classList.add('playing', 'shake');

    const startTime = performance.now();

    function frame(now) {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, viewW, viewH);

      if (!burstTriggered && elapsed >= 470) {
        burstTriggered = true;
        spawnBurst(viewW, viewH);
      }

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.14;
        sw.alpha *= 0.89;
        if (sw.alpha < 0.02) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = `rgba(255, 226, 130, ${sw.alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, 6 * sw.alpha);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const globalFade = elapsed > 2550 ? Math.max(0, 1 - (elapsed - 2550) / 450) : 1;

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        p.life -= p.decay;

        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        const alpha = p.life * globalFade;
        if (p.isSparkle) {
          const twinkle = 0.65 + 0.35 * Math.sin(now * 0.018 + i);
          drawStar(p.x, p.y, p.size * twinkle, p.color, alpha);
        } else {
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.55, -p.size * 0.28, p.size * 1.1, p.size * 0.56);
          ctx.restore();
        }
      }

      if (elapsed < DURATION_MS) {
        overlay._finishCutinRafId = requestAnimationFrame(frame);
      } else {
        stopFinishCutin();
        if (onDone) onDone();
      }
    }

    overlay._finishCutinRafId = requestAnimationFrame(frame);
  }

  window.PlayCutins = {
    CutinEngine,
    hydrateFinishCutinImages,
    playFinishCutin,
    stopFinishCutin,
  };
})();
