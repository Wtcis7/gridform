/* ============================================================
   lib.js — 排印 / 几何 / 装饰符号 基础库
   ============================================================ */
(function () {
  const GF = (window.GF = window.GF || {});

  /* ---------------- 字体 ---------------- */
  GF.F = {
    disp: '"Archivo Black","Arial Black","Helvetica Neue",sans-serif',
    cn: '"Source Han Sans SC","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif',
    sans: '"Space Grotesk","Helvetica Neue",Helvetica,Arial,"Microsoft YaHei",sans-serif',
    mono: '"JetBrains Mono","SF Mono",Consolas,"Courier New",monospace',
    serif: '"Times New Roman","Songti SC","SimSun",serif',
  };

  const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\u3000-\u303F\uFF00-\uFFEF]/;
  GF.hasCJK = (s) => CJK.test(s || '');
  /** 依文本内容选择显示字体：中文优先中文黑体，纯西文用 Archivo Black */
  GF.pickDisplay = function (text) {
    return GF.hasCJK(text)
      ? { family: GF.F.cn, weight: 800 }
      : { family: GF.F.disp, weight: 400 };
  };

  /* ---------------- 数学 ---------------- */
  GF.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  GF.lerp = (a, b, t) => a + (b - a) * t;
  GF.TAU = Math.PI * 2;

  GF.rng = function (seed) {
    let a = (seed || 1) >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  GF.hex2rgb = function (h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  GF.rgba = function (hex, a) {
    const [r, g, b] = GF.hex2rgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  };
  GF.mix = function (h1, h2, t) {
    const a = GF.hex2rgb(h1), b = GF.hex2rgb(h2);
    const c = a.map((v, i) => Math.round(GF.lerp(v, b[i], t)));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  };

  GF.mk = function (w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };

  /** 相对亮度与对比度（用于配色提示） */
  GF.lum = function (hex) {
    const [r, g, b] = GF.hex2rgb(hex).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  GF.contrast = function (a, b) {
    const l1 = GF.lum(a), l2 = GF.lum(b);
    const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  };

  /* ---------------- 排印 ---------------- */
  GF.fontStr = (size, weight, family) => `${weight || 400} ${Math.max(1, size)}px ${family}`;

  GF.textW = function (ctx, text, size, weight, family, trEm) {
    ctx.font = GF.fontStr(size, weight, family);
    const chars = [...text];
    const tr = (trEm || 0) * size;
    let w = 0;
    for (const ch of chars) w += ctx.measureText(ch).width;
    return w + tr * Math.max(0, chars.length - 1);
  };

  /** 带字距绘制，返回宽度。align: left / center / right */
  GF.tracked = function (ctx, text, x, y, size, weight, family, trEm, align, color) {
    if (!text) return 0;
    ctx.font = GF.fontStr(size, weight, family);
    if (color) ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const chars = [...text];
    const tr = (trEm || 0) * size;
    const w = GF.textW(ctx, text, size, weight, family, trEm);
    let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    for (const ch of chars) {
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width + tr;
    }
    return w;
  };

  /** 求得让文本宽度≈targetW 的字号（字宽与字号线性相关） */
  GF.sizeFor = function (ctx, text, targetW, maxSize, weight, family, trEm) {
    const w100 = GF.textW(ctx, text, 100, weight, family, trEm) || 1;
    const s = (targetW / w100) * 100;
    return Math.min(maxSize, s);
  };

  GF.wrap = function (ctx, text, maxW, size, weight, family, trEm) {
    ctx.font = GF.fontStr(size, weight, family);
    const tr = (trEm || 0) * size;
    const out = [];
    String(text).split('\n').forEach((seg) => {
      let cur = '', curW = 0;
      const chars = [...seg];
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        const cw = ctx.measureText(ch).width + tr;
        if (curW + cw - tr > maxW && cur !== '') {
          const sp = cur.lastIndexOf(' ');
          if (sp > 0 && /[A-Za-z0-9]/.test(ch)) {
            out.push(cur.slice(0, sp));
            cur = cur.slice(sp + 1) + ch;
            curW = GF.textW(ctx, cur, size, weight, family, trEm);
          } else {
            out.push(cur);
            cur = ch;
            curW = cw;
          }
        } else {
          cur += ch;
          curW += cw;
        }
      }
      if (cur) out.push(cur);
    });
    return out;
  };

  /**
   * 标题块：自动换行 + 按目标宽度撑满 + 对齐
   * opt: x,y,maxW,maxSize,minSize,weight,family,tr,lineH,align,color,maxLines,asc
   */
  GF.titleBlock = function (ctx, text, opt) {
    const o = Object.assign(
      {
        x: 0, y: 0, maxW: 600, maxSize: 100, minSize: 12,
        weight: 800, family: GF.F.cn, tr: -0.04, lineH: 0.94,
        align: 'left', color: '#000', maxLines: 3, asc: 0.78,
      },
      opt
    );
    text = (text || '').trim();
    if (!text) return { size: 0, lines: [], height: 0, endY: o.y };
    const { family, weight, tr } = o;

    /* 若一行就能以「足够大」的字号装下，就不要为了撑满而断行 */
    const oneSize = Math.min(o.maxSize, GF.sizeFor(ctx, text, o.maxW, o.maxSize, weight, family, tr));
    let lines = [text];
    let workSize = o.maxSize;
    if (oneSize < o.maxSize * 0.5) {
      const chars = [...text];
      const wrapAt = (s) => {
        if (s === o.maxSize && chars.length <= 8 && o.maxLines >= 2) {
          // 短标题均分断行，避免出现 3+1 的碎行
          const per = Math.ceil(chars.length / 2);
          const out = [];
          for (let i = 0; i < chars.length; i += per) out.push(chars.slice(i, i + per).join(''));
          return out;
        }
        return GF.wrap(ctx, text, o.maxW, s, weight, family, tr);
      };
      lines = wrapAt(workSize);
      /* 行数超限时先降字级重排，尽量不截断用户文案 */
      let guard = 0;
      while (lines.length > o.maxLines && workSize > o.minSize && guard++ < 8) {
        workSize = Math.max(o.minSize, workSize * 0.84);
        lines = wrapAt(workSize);
      }
      if (lines.length > o.maxLines) {
        const keep = lines.slice(0, o.maxLines);
        keep[o.maxLines - 1] = keep[o.maxLines - 1].replace(/.$/, '…');
        lines = keep;
      }
    }

    let size = workSize;
    lines.forEach((ln) => {
      size = Math.min(size, GF.sizeFor(ctx, ln, o.maxW, o.maxSize, weight, family, tr));
    });
    size = Math.max(size, o.minSize);
    /* 同时受高度约束：标题块不能溢出所在版式区域 */
    if (o.maxH) {
      const need = lines.length * size * o.lineH;
      if (need > o.maxH) size = Math.max(o.minSize || 6, size * (o.maxH / need));
    }

    const lh = size * o.lineH;
    lines.forEach((ln, i) => {
      const baseline = o.y + size * o.asc + i * lh;
      let color = o.color;
      if (o.accentLast && i === lines.length - 1) color = o.accentColor;
      GF.tracked(ctx, ln, o.x, baseline, size, weight, family, tr, o.align, color);
    });

    /* 供上层读取「实际排成了几行、多大字号」，用于文案适配提示 */
    if (GF.__titleHook) {
      try { GF.__titleHook(text, { size, lines: lines.slice(), maxW: o.maxW, maxH: o.maxH || 0 }); } catch (e) { /* ignore */ }
    }

    return {
      size,
      lines,
      height: lines.length * lh,
      endY: o.y + lines.length * lh,
    };
  };

  /** 竖排文字（逐字向下），返回占用高度 */
  GF.vertical = function (ctx, text, x, y, size, weight, family, gap, color, trEm) {
    ctx.font = GF.fontStr(size, weight, family);
    if (color) ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const chars = [...(text || '')];
    const step = size * (1 + (gap || 0.12));
    chars.forEach((ch, i) => ctx.fillText(ch, x, y + i * step));
    ctx.textAlign = 'left';
    return chars.length * step;
  };

  /** 段落（mono 小字），返回高度 */
  GF.para = function (ctx, text, x, y, maxW, size, lineH, color, family, weight) {
    const fam = family || GF.F.mono;
    const lines = GF.wrap(ctx, text, maxW, size, weight || 400, fam, 0.02);
    lines.forEach((ln, i) =>
      GF.tracked(ctx, ln, x, y + i * size * lineH, size, weight || 400, fam, 0.02, 'left', color)
    );
    return lines.length * size * lineH;
  };

  /* ---------------- 装饰符号 ---------------- */
  GF.hairline = function (ctx, x1, y1, x2, y2, color, w) {
    ctx.beginPath();
    ctx.strokeStyle = color || 'rgba(0,0,0,.2)';
    ctx.lineWidth = w || 1;
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  GF.crosshair = function (ctx, x, y, r, color, w) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w || 1;
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
    if (r > 6) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.42, 0, GF.TAU);
      ctx.stroke();
    }
  };

  /** 裁切线（画框四角外部） */
  GF.cropMarks = function (ctx, x, y, w, h, len, color, lw) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 1;
    const g = len * 0.75;
    ctx.beginPath();
    // TL
    ctx.moveTo(x - g, y - g - len); ctx.lineTo(x - g, y - g); ctx.lineTo(x - g - len, y - g);
    // TR
    ctx.moveTo(x + w + g + len, y - g); ctx.lineTo(x + w + g, y - g); ctx.lineTo(x + w + g, y - g - len);
    // BL
    ctx.moveTo(x - g - len, y + h + g); ctx.lineTo(x - g, y + h + g); ctx.lineTo(x - g, y + h + g + len);
    // BR
    ctx.moveTo(x + w + g, y + h + g + len); ctx.lineTo(x + w + g, y + h + g); ctx.lineTo(x + w + g + len, y + h + g);
    ctx.stroke();
  };

  /** 印刷套准标记 */
  GF.regMark = function (ctx, x, y, r, color, lw) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, GF.TAU); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r * 1.5, y); ctx.lineTo(x + r * 1.5, y);
    ctx.moveTo(x, y - r * 1.5); ctx.lineTo(x, y + r * 1.5);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, GF.TAU); ctx.fillStyle = color; ctx.fill();
  };

  GF.barcode = function (ctx, x, y, w, h, seed, color) {
    const rnd = GF.rng(seed || 7);
    ctx.fillStyle = color;
    let cx = x;
    while (cx < x + w) {
      const bw = 1 + Math.floor(rnd() * 3.2);
      const bh = h * (rnd() > 0.86 ? 0.72 : 1);
      ctx.fillRect(cx, y, bw, bh);
      cx += bw + 1.5 + Math.floor(rnd() * 3);
    }
  };

  GF.dotGrid = function (ctx, x, y, w, h, step, r, color) {
    ctx.fillStyle = color;
    for (let gy = y; gy < y + h; gy += step) {
      for (let gx = x; gx < x + w; gx += step) {
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, GF.TAU);
        ctx.fill();
      }
    }
  };

  /** 线框球体 */
  GF.wireSphere = function (ctx, cx, cy, r, color, lw, meridians, lats) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 1;
    const mn = meridians || 10, ln = lats || 7;
    for (let i = 0; i < mn; i++) {
      const rx = Math.cos((i / mn) * Math.PI) * r;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.abs(rx), r, 0, 0, GF.TAU);
      ctx.stroke();
    }
    for (let j = 1; j < ln; j++) {
      const yy = -1 + (2 * j) / ln;
      const rr = r * Math.sqrt(Math.max(0, 1 - yy * yy));
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * yy, rr, rr * 0.22, 0, 0, GF.TAU);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, GF.TAU); ctx.stroke();
  };

  /** 刻度尺 */
  GF.ticks = function (ctx, x, y, len, count, color, lw, vertical) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 1;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const l = i % 5 === 0 ? len : len * 0.45;
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(x, y + t * len * count * 0.18);
        ctx.lineTo(x + l, y + t * len * count * 0.18);
      } else {
        ctx.moveTo(x + t * len, y);
        ctx.lineTo(x + t * len, y - l);
      }
      ctx.stroke();
    }
  };

  GF.arrow = function (ctx, x, y, size, color, dir) {
    ctx.save();
    ctx.translate(x, y);
    if (dir === 'left') ctx.rotate(Math.PI);
    if (dir === 'down') ctx.rotate(Math.PI / 2);
    if (dir === 'up') ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(size, size * 0.42); ctx.lineTo(size, -size * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };

  /* ---------------- 流体大理石底纹 ---------------- */
  const texCache = new Map();
  GF.marble = function (w, h, seed) {
    const key = `m${Math.round(w)}x${Math.round(h)}s${seed}`;
    if (texCache.has(key)) return texCache.get(key);
    const cv = GF.mk(w, h);
    const x = cv.getContext('2d');
    x.fillStyle = '#FAFAF7';
    x.fillRect(0, 0, w, h);
    const rnd = GF.rng(seed || 3);
    x.filter = `blur(${Math.max(6, w * 0.028)}px)`;
    const N = 16;
    for (let i = 0; i < N; i++) {
      const cx = rnd() * w;
      const bw = w * (0.03 + rnd() * 0.09);
      const wob = (rnd() - 0.5) * w * 0.5;
      const wob2 = (rnd() - 0.5) * w * 0.4;
      const tone = rnd();
      x.fillStyle =
        tone > 0.72 ? 'rgba(70,70,66,.30)'
        : tone > 0.42 ? 'rgba(150,150,144,.32)'
        : 'rgba(232,232,226,.9)';
      x.beginPath();
      x.moveTo(cx - bw, -h * 0.2);
      x.bezierCurveTo(cx - bw + wob, h * 0.28, cx - bw - wob2, h * 0.66, cx - bw + wob * 0.5, h * 1.2);
      x.lineTo(cx + bw + wob * 0.5, h * 1.2);
      x.bezierCurveTo(cx + bw - wob2, h * 0.66, cx + bw + wob, h * 0.28, cx + bw, -h * 0.2);
      x.closePath();
      x.fill();
    }
    x.filter = 'none';
    if (texCache.size > 4) texCache.delete(texCache.keys().next().value);
    texCache.set(key, cv);
    return cv;
  };

  /** 网格辅助线（调试 / 展示用） */
  GF.guides = function (ctx, W, H, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, W * 0.0012);
    for (let i = 0; i <= 12; i++) {
      const x = (W / 12) * i;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let i = 0; i <= 8; i++) {
      const y = (H / 8) * i;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();
  };
})();
