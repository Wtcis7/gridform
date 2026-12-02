/* ============================================================
   effects.js — 图像裁切与平面化滤镜
   ============================================================ */
(function () {
  const GF = window.GF;

  const MAXPX_DEFAULT = 1400; // 处理分辨率上限
  const Eff = (GF.Eff = {});
  Eff.maxpx = MAXPX_DEFAULT;

  function fitSize(iw, ih) {
    const s = Math.min(1, Eff.maxpx / Math.max(iw, ih));
    return [Math.round(iw * s), Math.round(ih * s)];
  }

  /** 按 cover 规则计算源图裁切区域 */
  function coverRect(iw, ih, dw, dh, fx, fy) {
    const s = Math.max(dw / iw, dh / ih);
    const sw = dw / s, sh = dh / s;
    return {
      sx: GF.clamp((iw - sw) * (fx == null ? 0.5 : fx), 0, iw - sw),
      sy: GF.clamp((ih - sh) * (fy == null ? 0.5 : fy), 0, ih - sh),
      sw, sh,
    };
  }

  /* 直接在目标上下文上绘制 cover 图像 */
  Eff.cover = function (ctx, img, x, y, w, h, fx, fy) {
    if (!img) return;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const r = coverRect(iw, ih, w, h, fx, fy);
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, x, y, w, h);
  };

  /** 裁切为离屏画布（限制分辨率） */
  Eff.crop = function (img, x, y, w, h, fx, fy) {
    if (!img) return null;
    const [cw, ch] = fitSize(Math.max(1, w), Math.max(1, h));
    const cv = GF.mk(cw, ch);
    const ctx = cv.getContext('2d');
    Eff.cover(ctx, img, 0, 0, cw, ch, fx, fy);
    return cv;
  };

  /** 按「源图矩形」裁切：先裁出源图指定区域，再 cover 到目标尺寸 */
  Eff.cropRect = function (img, srcRect, w, h, fx, fy) {
    if (!img) return null;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const [cw, ch] = fitSize(Math.max(1, w), Math.max(1, h));
    const cv = GF.mk(cw, ch);
    const ctx = cv.getContext('2d');
    if (!srcRect) {
      Eff.cover(ctx, img, 0, 0, cw, ch, fx, fy);
      return cv;
    }
    // 源区域（像素坐标）
    const sx = GF.clamp(srcRect.sx, 0, 1) * iw;
    const sy = GF.clamp(srcRect.sy, 0, 1) * ih;
    const sw = GF.clamp(srcRect.sw, 0, 1) * iw;
    const sh = GF.clamp(srcRect.sh, 0, 1) * ih;
    if (sw < 2 || sh < 2) { Eff.cover(ctx, img, 0, 0, cw, ch, fx, fy); return cv; }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    return cv;
  };

  function pixels(cv, fn) {
    const w = cv.width, h = cv.height;
    const ctx = cv.getContext('2d');
    const data = ctx.getImageData(0, 0, w, h);
    const p = data.data;
    for (let i = 0; i < p.length; i += 4) {
      const l = (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255;
      const out = fn(l, i, p);
      if (out) {
        p[i] = out[0]; p[i + 1] = out[1]; p[i + 2] = out[2];
      }
    }
    ctx.putImageData(data, 0, 0);
    return cv;
  }

  /** 双色调映射：暗部为 c1，亮部为 c2；gamma>1 让暗部色占比更大 */
  Eff.duotone = function (src, c1, c2, contrast, invert, gamma) {
    if (!src) return null;
    const a = GF.hex2rgb(c1), b = GF.hex2rgb(c2);
    const k = contrast == null ? 1.12 : contrast;
    const gm = gamma == null ? 1 : gamma;
    const out = GF.mk(src.width, src.height);
    out.getContext('2d').drawImage(src, 0, 0);
    return pixels(out, (l) => {
      let t = GF.clamp((l - 0.5) * k + 0.5, 0, 1);
      if (invert) t = 1 - t;
      // 轻微 S 曲线
      t = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
      if (gm !== 1) t = Math.pow(t, gm);
      return [
        Math.round(a[0] + (b[0] - a[0]) * t),
        Math.round(a[1] + (b[1] - a[1]) * t),
        Math.round(a[2] + (b[2] - a[2]) * t),
      ];
    });
  };

  Eff.gray = function (src, contrast, tint) {
    if (!src) return null;
    const k = contrast == null ? 1.1 : contrast;
    const t = tint ? GF.hex2rgb(tint) : null;
    const out = GF.mk(src.width, src.height);
    out.getContext('2d').drawImage(src, 0, 0);
    return pixels(out, (l) => {
      let v = GF.clamp((l - 0.5) * k + 0.5, 0, 1);
      if (t) return [t[0] * v, t[1] * v, t[2] * v].map(Math.round);
      const g = Math.round(v * 255);
      return [g, g, g];
    });
  };

  /** 二值化 */
  Eff.threshold = function (src, level, dark, light) {
    if (!src) return null;
    const a = GF.hex2rgb(dark || '#000000');
    const b = GF.hex2rgb(light || '#ffffff');
    const out = GF.mk(src.width, src.height);
    out.getContext('2d').drawImage(src, 0, 0);
    return pixels(out, (l) => (l < (level == null ? 0.5 : level) ? a : b));
  };

  /** 像素化 */
  Eff.pixelate = function (src, block) {
    if (!src || block < 1.2) return src;
    const w = src.width, h = src.height;
    const tmp = GF.mk(Math.max(1, w / block), Math.max(1, h / block));
    const tctx = tmp.getContext('2d');
    tctx.imageSmoothingEnabled = true;
    tctx.drawImage(src, 0, 0, tmp.width, tmp.height);
    const out = GF.mk(w, h);
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.drawImage(tmp, 0, 0, tmp.width, tmp.height, 0, 0, w, h);
    return out;
  };

  /** 半调网点：以点阵重建图像 */
  Eff.halftone = function (ctx, src, x, y, w, h, color, cell, invert, maxR) {
    if (!src) return;
    cell = cell || 6;
    const cols = Math.max(2, Math.ceil(w / cell));
    const rows = Math.max(2, Math.ceil(h / cell));
    const tmp = GF.mk(cols, rows);
    const tctx = tmp.getContext('2d');
    tctx.drawImage(src, 0, 0, cols, rows);
    const d = tctx.getImageData(0, 0, cols, rows).data;
    const cw = w / cols, ch = h / rows;
    const rMax = (maxR == null ? 0.72 : maxR) * Math.min(cw, ch);
    ctx.save();
    ctx.fillStyle = color || '#000';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4;
        let l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        if (invert) l = 1 - l;
        const rad = (1 - l) * rMax;
        if (rad > 0.16) {
          ctx.beginPath();
          ctx.arc(x + c * cw + cw / 2, y + r * ch + ch / 2, rad, 0, GF.TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  };

  /** 扫描线 / 网格干涉 */
  Eff.scanlines = function (ctx, x, y, w, h, step, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.18 : alpha;
    ctx.fillStyle = color || 'rgba(255,255,255,1)';
    for (let gy = y; gy < y + h; gy += step) ctx.fillRect(x, gy, w, Math.max(1, step * 0.28));
    ctx.restore();
  };

  /** 切片错位 */
  Eff.glitch = function (src, seed, amount) {
    if (!src) return null;
    const w = src.width, h = src.height;
    const out = GF.mk(w, h);
    const ctx = out.getContext('2d');
    const rnd = GF.rng(seed || 5);
    const slices = 8 + Math.floor(rnd() * 8);
    for (let i = 0; i < slices; i++) {
      const sy = Math.floor(rnd() * h);
      const sh = Math.max(2, Math.floor(rnd() * h * 0.06));
      const dx = (rnd() - 0.5) * w * (amount || 0.06);
      ctx.drawImage(src, 0, sy, w, sh, dx, sy, w, sh);
    }
    return out;
  };

  /** 内阴影 / 描边框 */
  Eff.frame = function (ctx, x, y, w, h, color, lw) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 1;
    ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);
    ctx.restore();
  };

  /** 圆形裁切绘制 */
  Eff.circleImage = function (ctx, src, cx, cy, r, fx, fy) {
    if (!src) return;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, GF.TAU);
    ctx.clip();
    ctx.drawImage(src, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  };

  /** 反色 */
  function cloneDraw(src) {
    const out = GF.mk(src.width, src.height);
    out.getContext('2d').drawImage(src, 0, 0);
    return out;
  }
  Eff.invert = function (src) {
    if (!src) return null;
    const out = cloneDraw(src);
    return pixels(out, (l) => { const v = Math.round((1 - l) * 255); return [v, v, v]; });
  };

  /** 模糊（盒式近似，radius 像素） */
  Eff.blur = function (src, radius) {
    if (!src || !radius) return src;
    const out = cloneDraw(src);
    const ctx = out.getContext('2d');
    ctx.filter = `blur(${radius}px)`;
    ctx.drawImage(src, 0, 0);
    ctx.filter = 'none';
    return out;
  };

  /** 亮度 / 对比度 / 饱和度综合调节（b,c: -100..100；s: 0..2） */
  Eff.adjust = function (src, opt) {
    if (!src) return null;
    const b = opt.b || 0, c = opt.c || 0, s = opt.s == null ? 1 : opt.s;
    if (!b && !c && s === 1) return src;
    const out = cloneDraw(src);
    const ctx = out.getContext('2d');
    const bc = `brightness(${1 + b / 120}) contrast(${1 + c / 120}) saturate(${s})`;
    ctx.filter = bc;
    ctx.drawImage(src, 0, 0);
    ctx.filter = 'none';
    return out;
  };

  GF.Eff = Eff;
})();
