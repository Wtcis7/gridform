/* ============================================================
   presets.js — 版式几何 + 九套主视觉风格
   ------------------------------------------------------------
   约定：
   · 画面被拆成 title / sub / img / meta 四个可拖动图层
   · 风格只负责「怎么画」，版式负责「画在哪」
   ============================================================ */
(function () {
  const GF = window.GF;
  const Eff = GF.Eff;
  const TAU = Math.PI * 2;
  const A = GF.rgba;

  /* ============================================================
     版式几何
     ============================================================ */
  const LAYOUT_META = [
    { id: 'classic', name: '经典上下', hint: '标题 / 图像 / 注释，三段式' },
    { id: 'split', name: '左右分栏', hint: '文左图右，边栏对齐' },
    { id: 'bleed', name: '满版出血', hint: '图像铺满，字压在图上' },
    { id: 'center', name: '居中对称', hint: '一条中轴，左右对称' },
    { id: 'diagonal', name: '对角构成', hint: '图压右上，字沉左下' },
    { id: 'offset', name: '错位偏移', hint: '图块偏移，字叠出框外' },
    { id: 'corner', name: '角落构图', hint: '主体缩在角落，大量留白' },
    { id: 'stack', name: '纵向层叠', hint: '图与字上下交叠压合' },
    { id: 'poster', name: '海报巨字', hint: '巨字占上，小图沉底角' },
    { id: 'asym', name: '不对称错落', hint: '图压右上，字错落左下' },
    { id: 'band', name: '横向带式', hint: '图横贯中带，字分上下' },
  ];

  function sharedZones(layout, W, H, m) {
    const cw = W - m * 2;
    const L = W > H;
    const Z = {
      classic: {
        title: { x: m, y: H * (L ? 0.085 : 0.072), w: cw * (L ? 0.74 : 0.92), h: H * (L ? 0.20 : 0.185) },
        sub: { x: m, y: H * (L ? 0.315 : 0.282), w: cw * 0.62, h: H * 0.055 },
        img: { x: m, y: H * (L ? 0.395 : 0.372), w: cw, h: H * (L ? 0.335 : 0.335) },
        meta: { x: m, y: H * (L ? 0.805 : 0.795), w: cw, h: H * 0.10 },
      },
      split: {
        title: { x: m, y: H * (L ? 0.10 : 0.082), w: cw * 0.44, h: H * (L ? 0.30 : 0.255) },
        sub: { x: m, y: H * (L ? 0.445 : 0.40), w: cw * 0.38, h: H * 0.10 },
        img: { x: m + cw * 0.54, y: H * 0.082, w: cw * 0.46, h: H * (L ? 0.82 : 0.72) },
        meta: { x: m, y: H * (L ? 0.845 : 0.815), w: cw * 0.42, h: H * 0.075 },
      },
      bleed: {
        title: { x: m, y: H * 0.565, w: cw * 0.84, h: H * 0.24 },
        sub: { x: m, y: H * 0.832, w: cw * 0.58, h: H * 0.052 },
        img: { x: 0, y: 0, w: W, h: H },
        meta: { x: m, y: H * 0.912, w: cw, h: H * 0.05 },
      },
      center: {
        title: { x: m, y: H * (L ? 0.11 : 0.092), w: cw, h: H * 0.19, center: 1 },
        sub: { x: m, y: H * (L ? 0.345 : 0.312), w: cw, h: H * 0.052, center: 1 },
        img: { x: W * (L ? 0.26 : 0.15), y: H * (L ? 0.415 : 0.392), w: W * (L ? 0.48 : 0.70), h: H * (L ? 0.38 : 0.335) },
        meta: { x: m, y: H * (L ? 0.855 : 0.80), w: cw, h: H * 0.07, center: 1 },
      },
      diagonal: {
        title: { x: m, y: H * 0.615, w: cw * 0.78, h: H * 0.215 },
        sub: { x: m, y: H * 0.852, w: cw * 0.52, h: H * 0.05 },
        img: { x: W * 0.32, y: 0, w: W * 0.68, h: H * 0.555 },
        meta: { x: m, y: H * 0.925, w: cw, h: H * 0.045 },
      },
      offset: {
        title: { x: m, y: H * (L ? 0.075 : 0.065), w: cw * 0.86, h: H * (L ? 0.26 : 0.24) },
        sub: { x: m + cw * 0.06, y: H * (L ? 0.33 : 0.31), w: cw * 0.5, h: H * 0.05 },
        img: { x: m + cw * 0.10, y: H * (L ? 0.38 : 0.36), w: cw * 0.82, h: H * (L ? 0.40 : 0.40) },
        meta: { x: m + cw * 0.44, y: H * (L ? 0.845 : 0.825), w: cw * 0.52, h: H * 0.08 },
      },
      corner: {
        title: { x: m, y: H * (L ? 0.06 : 0.05), w: cw * 0.5, h: H * (L ? 0.2 : 0.18) },
        sub: { x: m, y: H * (L ? 0.27 : 0.245), w: cw * 0.4, h: H * 0.05 },
        img: { x: W * (L ? 0.60 : 0.58), y: H * (L ? 0.56 : 0.60), w: W * (L ? 0.36 : 0.38), h: H * (L ? 0.36 : 0.32) },
        meta: { x: m, y: H * (L ? 0.90 : 0.92), w: cw * 0.4, h: H * 0.05 },
      },
      stack: {
        title: { x: m, y: H * (L ? 0.05 : 0.045), w: cw, h: H * (L ? 0.24 : 0.22) },
        sub: { x: m, y: H * (L ? 0.295 : 0.275), w: cw * 0.55, h: H * 0.05 },
        img: { x: m, y: H * (L ? 0.30 : 0.28), w: cw * 0.78, h: H * (L ? 0.44 : 0.46) },
        meta: { x: m + cw * 0.3, y: H * (L ? 0.685 : 0.72), w: cw * 0.6, h: H * 0.06 },
      },
      poster: {
        title: { x: m, y: H * (L ? 0.06 : 0.05), w: cw, h: H * (L ? 0.52 : 0.50) },
        sub: { x: m, y: H * (L ? 0.60 : 0.58), w: cw * 0.62, h: H * 0.05 },
        img: { x: W * (L ? 0.66 : 0.60), y: H * (L ? 0.62 : 0.68), w: W * (L ? 0.28 : 0.34), h: H * (L ? 0.28 : 0.22) },
        meta: { x: m, y: H * (L ? 0.88 : 0.90), w: cw, h: H * 0.06 },
      },
      asym: {
        title: { x: m, y: H * (L ? 0.56 : 0.58), w: cw * 0.72, h: H * (L ? 0.28 : 0.24) },
        sub: { x: m, y: H * (L ? 0.86 : 0.84), w: cw * 0.5, h: H * 0.05 },
        img: { x: W * (L ? 0.34 : 0.42), y: H * (L ? 0.06 : 0.06), w: W * (L ? 0.60 : 0.52), h: H * (L ? 0.46 : 0.44) },
        meta: { x: m, y: H * (L ? 0.92 : 0.92), w: cw, h: H * 0.05 },
      },
      band: {
        title: { x: m, y: H * (L ? 0.08 : 0.07), w: cw * 0.8, h: H * (L ? 0.18 : 0.16) },
        sub: { x: m, y: H * (L ? 0.78 : 0.80), w: cw * 0.6, h: H * 0.05 },
        img: { x: 0, y: H * (L ? 0.32 : 0.30), w: W, h: H * (L ? 0.40 : 0.42) },
        meta: { x: m, y: H * (L ? 0.88 : 0.90), w: cw, h: H * 0.05 },
      },
    };
    return Z[layout] || Z.classic;
  }

  GF.LAYOUT_META = LAYOUT_META;

  /** 归一化某风格的版式列表 */
  GF.layoutsFor = function (p) {
    if (!p.layouts) return LAYOUT_META;
    if (typeof p.layouts[0] === 'string') {
      return p.layouts.map((id) => LAYOUT_META.find((l) => l.id === id)).filter(Boolean);
    }
    return p.layouts;
  };

  /* ============================================================
     构图焦点 —— 版式骨架的整体重排
     ------------------------------------------------------------
     焦点不只是裁切图像，而是把整块「版式骨架」推向焦点：
     · 图像区向焦点漂移，并在焦点方向放大（主体更靠近焦点、更突出）
     · 文字区被推向对立一侧，把焦点让出来 —— 视觉重心随之移动
     · 焦点侧的留白增大、对立侧收紧，裁切关系（谁被切、切多少）随之改变
     · 允许图像与文字超出版式外框（出血），超出画布的部分被自然裁剪不显示
     fx/fy ∈ [0,1]，0.5/0.5 为默认（不做位移）。
     ============================================================ */
  function applyFocal(z, fx, fy, W, H) {
    if (fx == null || fy == null) return z;
    const dx = (fx - 0.5) * 2;   // -1 .. 1（横向焦点方向）
    const dy = (fy - 0.5) * 2;   // -1 .. 1（纵向焦点方向）
    const mag = Math.hypot(dx, dy);          // 偏离中心的强度
    if (mag < 0.02) return z;

    const out = {};
    Object.keys(z).forEach((k) => {
      const r = z[k];
      if (!r) { out[k] = r; return; }
      const c = Object.assign({}, r);
      if (k === 'img') {
        // 图像整体向焦点漂移，并在焦点方向放大（主体更贴焦点、更突出）
        const shift = 0.26;
        const grow = 0.18;
        c.x = r.x + dx * W * shift;
        c.y = r.y + dy * H * shift;
        c.w = r.w * (1 + Math.abs(dx) * grow);
        c.h = r.h * (1 + Math.abs(dy) * grow);
        // 放大后以焦点为锚回推，让主体真正向焦点聚拢而非只向右下平移
        if (dx < 0) c.x -= r.w * Math.abs(dx) * grow * 0.5;
        if (dy < 0) c.y -= r.h * Math.abs(dy) * grow * 0.5;
      } else if (k === 'title') {
        // 标题被推到焦点对立侧，制造「焦点留白」；位移幅度克制，避免关键文字被过度裁切
        c.x = r.x - dx * W * 0.12;
        c.y = r.y - dy * H * 0.05;
        c.w = r.w * (1 + Math.abs(dx) * 0.08);
      } else {
        // 副标 / 注释：轻量反向位移，让整块文字形成呼应而非散落
        c.x = r.x - dx * W * 0.08;
        c.y = r.y - dy * H * 0.03;
        c.w = r.w * (1 + Math.abs(dx) * 0.05);
      }
      // 不钳制：允许溢出到画布外，由画布边界自然裁剪（出血）
      out[k] = c;
    });
    return out;
  }

  GF.zonesFor = function (preset, layout, W, H, m, fx, fy) {
    const zf = preset.zones || (preset.draw && preset.draw.zones);
    let z;
    if (zf) {
      z = zf(layout, W, H, m);
      if (!z) z = sharedZones(layout, W, H, m);
    } else {
      z = sharedZones(layout, W, H, m);
    }
    return applyFocal(z, fx, fy, W, H);
  };

  /* ============================================================
     通用绘制工具
     ============================================================ */
  function title(c, text, r, o) {
    o = o || {};
    const f = c.f.d;
    const lines = o.lines || 2;
    const maxSize = o.maxSize || Math.min(r.h * 0.96, r.w * (o.wr || 0.42));
    return GF.titleBlock(c.ctx, text, {
      x: r.center ? r.x + r.w / 2 : r.x,
      y: r.y,
      maxW: r.w,
      maxSize: maxSize,
      maxH: r.h,
      minSize: o.minSize || c.u * 12,
      weight: o.weight || f.weight,
      family: o.family || f.family,
      tr: o.tr == null ? -0.045 : o.tr,
      lineH: o.lh || 0.92,
      color: o.color || c.ink,
      maxLines: lines,
      align: r.center ? 'center' : o.align || 'left',
      accentLast: o.accentLast,
      accentColor: c.accent,
    });
  }

  function subline(c, r, color, size) {
    if (!c.sub) return;
    GF.tracked(
      c.ctx, c.sub.toUpperCase(),
      r.center ? r.x + r.w / 2 : r.x, r.y + (size || c.u * 10),
      size || c.u * 10, 500, c.f.b.family, 0.2,
      r.center ? 'center' : 'left', color || A(c.ink, 0.6)
    );
  }

  function metaLine(c, r, color) {
    if (!c.meta) return;
    GF.tracked(c.ctx, c.meta, r.x, r.y + c.u * 10, c.u * 9.5, 500, c.f.n.family, 0.16, 'left', color || A(c.ink, 0.5));
  }

  function fillRect(ctx, r, color) {
    ctx.fillStyle = color;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }

  function scrim(ctx, r, color, dir) {
    const g = dir === 'top'
      ? ctx.createLinearGradient(0, r.y, 0, r.y + r.h)
      : ctx.createLinearGradient(0, r.y + r.h, 0, r.y);
    g.addColorStop(0, A(color, 0.92));
    g.addColorStop(0.55, A(color, 0.55));
    g.addColorStop(1, A(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }

  function bracket(ctx, x, y, w, h, len, color, lw) {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 1;
    ctx.beginPath();
    ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
    ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
    ctx.moveTo(x + w, y + h - len); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - len, y + h);
    ctx.moveTo(x + len, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - len);
    ctx.stroke();
  }

  /** 警戒条纹 */
  function hazard(ctx, x, y, w, h, c1, c2, step) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = c1;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = c2;
    const s = step || 14;
    for (let i = -h; i < w + h; i += s * 2) {
      ctx.beginPath();
      ctx.moveTo(x + i, y + h);
      ctx.lineTo(x + i + s, y + h);
      ctx.lineTo(x + i + s + h, y);
      ctx.lineTo(x + i + h, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /* ============================================================
     01 · 酸性荧光（表现主义 · 情绪张力）
     荧光绿在黑底上嘶吼，二值图像切片错位，线框球与条码
     把躁动拉回工具感。高饱和、高对比、不安定。
     ============================================================ */
  function acid(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent, alt } = c;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);

    GF.tracked(ctx, `${paper}   ${ink}   ${accent}`.toUpperCase(), m, m * 0.70, u * 9.5, 500, GF.F.mono, 0.12, 'left', A(ink, 0.5));
    GF.tracked(ctx, 'EXPRESSION / 01', W - m, m * 0.70, u * 9.5, 500, GF.F.mono, 0.12, 'right', A(ink, 0.5));
    GF.hairline(ctx, m, m * 0.94, W - m, m * 0.94, A(ink, 0.28), u);

    c.layer('title', z.title, (r) => {
      // 表现主义巨字：标题冲满，字重极强
      title(c, c.title, r, { lines: 2, wr: 0.40 });
    });

    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      GF.hairline(ctx, r.x, r.y, r.x + Math.min(r.w, W * 0.56), r.y, A(ink, 0.55), u * 1.2);
      GF.tracked(ctx, c.sub.toUpperCase(), r.x, r.y + u * 14, u * 10, 500, GF.F.mono, 0.22, 'left', A(ink, 0.7));
    });

    /* 荧光色块 */
    const bh = Math.min(z.img.h * 0.92, H * 0.60);
    const by = z.img.y + (z.img.h - bh) * 0.35 - H * 0.02;
    const bw = z.img.w * 0.72;
    const bx = z.img.x;
    ctx.fillStyle = alt;
    ctx.fillRect(bx, by, bw, bh);

    /* 技术网格 */
    ctx.save();
    ctx.strokeStyle = A(ink, 0.18);
    ctx.lineWidth = u * 0.8;
    for (let gx = bx + u * 10; gx < bx + bw; gx += u * 22) {
      ctx.beginPath(); ctx.moveTo(gx, by); ctx.lineTo(gx, by + bh); ctx.stroke();
    }
    for (let gy = by + u * 10; gy < by + bh; gy += u * 22) {
      ctx.beginPath(); ctx.moveTo(bx, gy); ctx.lineTo(bx + bw, gy); ctx.stroke();
    }
    ctx.restore();

    /* 圆图：二值切片 + 错位（表现主义的不安定） */
    let cr0 = Math.min(bh * 0.50, W * 0.15);
    const ccx = bx + bw * 0.92;
    const ccy = by + bh * 0.5;
    cr0 = Math.min(cr0, W - u * 5 - ccx);
    cr0 = Math.max(cr0, u * 12); // 焦点出血时保证半径不为负
    c.layer('img', { x: ccx - cr0, y: ccy - cr0, w: cr0 * 2, h: cr0 * 2 }, (r) => {
      const crop = Eff.crop(c.img, 0, 0, r.w, r.h, c.fx, c.fy);
      ctx.save();
      ctx.beginPath(); ctx.arc(ccx, ccy, cr0, 0, TAU); ctx.clip();
      ctx.fillStyle = accent; ctx.fillRect(r.x, r.y, r.w, r.h);
      if (crop) {
        const gl = Eff.glitch(crop, c.seed + 11, 0.05);
        Eff.halftone(ctx, gl || crop, r.x, r.y, r.w, r.h, ink, u * 4.6, false, 0.92);
      }
      Eff.scanlines(ctx, ccx - cr0, ccy - cr0, cr0 * 2, cr0 * 2, u * 5, A(ink, 0.35), 0.12);
      ctx.restore();
      ctx.strokeStyle = ink; ctx.lineWidth = u * 1.4;
      ctx.beginPath(); ctx.arc(ccx, ccy, cr0, 0, TAU); ctx.stroke();
    });

    /* 色块内容 */
    GF.tracked(ctx, 'THE TIME AHEAD', bx + u * 16, by + u * 22, u * 10, 500, GF.F.mono, 0.18, 'left', ink);
    GF.tracked(ctx, '[ 057 ]', bx + u * 16, by + u * 48, u * 16, 500, GF.F.mono, 0.04, 'left', ink);
    GF.para(ctx, '把时间切成可以度量的薄片，再逐层叠回去。', bx + u * 16, by + bh - u * 44, bw * 0.46, u * 9.5, 1.75, ink, c.f.b.family);

    /* 垂直标注 */
    ctx.save();
    ctx.translate(bx + bw - u * 13, by + bh - u * 14);
    ctx.rotate(-Math.PI / 2);
    GF.tracked(ctx, 'VERTICAL RAY / 23.01 / 1905', 0, 0, u * 9, 500, GF.F.mono, 0.2, 'left', A(ink, 0.7));
    ctx.restore();

    /* 线框球 */
    GF.wireSphere(ctx, W - m - u * 26, z.title.y + u * 22, u * 24, A(ink, 0.45), u * 1.05, 12, 7);

    /* 底部数据 */
    c.layer('meta', z.meta, (r) => {
      GF.hairline(ctx, r.x, r.y, r.x + r.w, r.y, A(ink, 0.5), u * 1.2);
      const cells = [
        ['TYPE', '4C / SPOT'],
        ['SIZE', '210 × 297'],
        ['RISO', 'ACID 01'],
        ['EDITION', '057 / 200'],
      ];
      const cw4 = r.w / 4;
      cells.forEach((cell, i) => {
        const x = r.x + i * cw4;
        GF.tracked(ctx, cell[0], x, r.y + u * 14, u * 8.5, 500, GF.F.mono, 0.16, 'left', A(ink, 0.45));
        GF.tracked(ctx, cell[1], x, r.y + u * 27, u * 11.5, 500, GF.F.mono, 0.08, 'left', ink);
      });
    });

    GF.barcode(ctx, m, H - m * 0.5, u * 110, u * 15, 19, ink);
  }
  function diptych(c) {
    const { ctx, W, H, u, m, paper, ink, accent } = c;
    const gutter = u * 1.6;
    const layout = typeof c.layout === 'object' ? c.layout.id : c.layout;

    let rects;
    if (layout === 'trio') {
      const pw = (W - gutter * 2) / 3;
      rects = [0, 1, 2].map((i) => ({ x: i * (pw + gutter), y: 0, w: pw, h: H }));
    } else if (layout === 'quad') {
      const pw = (W - gutter) / 2;
      const ph = (H - gutter) / 2;
      rects = [0, 1, 2, 3].map((i) => ({
        x: (i % 2) * (pw + gutter), y: Math.floor(i / 2) * (ph + gutter), w: pw, h: ph,
      }));
    } else {
      const ph = (H - gutter) / 2;
      rects = [
        { x: 0, y: 0, w: W, h: ph },
        { x: 0, y: ph + gutter, w: W, h: ph },
      ];
    }

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);

    c.layer('img', { x: 0, y: 0, w: W, h: H }, () => {
      rects.forEach((p, i) => {
        const inv = i % 2 === 1;
        const bg = inv ? ink : paper;
        const fg = inv ? paper : ink;
        ctx.fillStyle = bg;
        ctx.fillRect(p.x, p.y, p.w, p.h);

        const pad = Math.min(p.w, p.h) * 0.075;
        const wide = p.w > p.h * 1.05;
        const iw = wide ? p.w * 0.42 : p.w * 0.78;
        const ih = wide ? p.h * 0.62 : p.h * 0.40;
        const ix = wide ? p.x + p.w - pad - iw : p.x + (p.w - iw) / 2;
        const iy = wide ? p.y + p.h * 0.20 : p.y + p.h * 0.15;
        const crop = Eff.crop(c.img, 0, 0, iw, ih, c.fx, c.fy);
        const duo = Eff.duotone(crop, inv ? paper : ink, inv ? ink : paper, 1.22);
        if (duo) ctx.drawImage(duo, ix, iy, iw, ih);
        Eff.frame(ctx, ix, iy, iw, ih, inv ? A(paper, 0.35) : A(ink, 0.26), u);

        GF.tracked(ctx, inv ? 'B — NEGATIVE' : 'A — POSITIVE', p.x + pad, p.y + p.h * 0.075, u * 8.5, 500, GF.F.mono, 0.18, 'left', A(fg, 0.55));
        GF.tracked(ctx, String(i + 1).padStart(2, '0') + ' / ' + String(rects.length).padStart(2, '0'), p.x + p.w - pad, p.y + p.h * 0.075, u * 8.5, 500, GF.F.mono, 0.16, 'right', A(fg, 0.5));

        const tw = wide ? p.w * 0.42 : p.w * 0.72;
        const ty = wide ? p.y + p.h * 0.34 : p.y + p.h * 0.56;
        const tk = GF.titleBlock(ctx, c.title, {
          x: p.x + pad, y: ty, maxW: tw,
          maxSize: Math.min(p.h * 0.16, tw * 0.42), minSize: u * 9,
          weight: c.f.d.weight, family: c.f.d.family, tr: -0.05, lineH: 0.98,
          color: fg, maxLines: wide ? 3 : 2,
        });
        ctx.fillStyle = accent;
        ctx.fillRect(p.x + pad, tk.endY + p.h * 0.022, p.w * 0.09, u * 3);

        if (c.sub && wide) {
          GF.para(ctx, c.sub, p.x + pad, tk.endY + p.h * 0.055, tw * 0.94, u * 8.5, 1.55, A(fg, 0.62), c.f.b.family);
        }

        GF.hairline(ctx, p.x + pad, p.y + p.h * 0.90, p.x + p.w - pad, p.y + p.h * 0.90, A(fg, 0.22), u);
        GF.tracked(ctx, c.meta || '', p.x + pad, p.y + p.h * 0.945, u * 8.5, 500, GF.F.mono, 0.14, 'left', A(fg, 0.55));
        GF.tracked(ctx, inv ? 'INK / PAPER INVERTED' : 'INK ON PAPER', p.x + p.w - pad, p.y + p.h * 0.945, u * 8.5, 500, GF.F.mono, 0.14, 'right', A(fg, 0.4));
      });
    });
  }

  /* ============================================================
     05 · 科幻界面
     ============================================================ */
  function hud(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);

    const g = ctx.createRadialGradient(W * 0.5, H * 0.42, 10, W * 0.5, H * 0.42, Math.max(W, H) * 0.8);
    g.addColorStop(0, A(accent, 0.16));
    g.addColorStop(0.55, A(accent, 0.04));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    GF.dotGrid(ctx, m, m, cw, H - m * 2, u * 26, u * 0.75, A(ink, 0.12));

    /* 主图 */
    const ir = {
      x: z.img.x + z.img.w * 0.06,
      y: z.img.y + z.img.h * 0.05,
      w: z.img.w * 0.88,
      h: z.img.h * 0.88,
    };
    c.layer('img', ir, (r) => {
      const duo = c.image(r, 'duo', (cr) => Eff.duotone(cr, '#050A18', accent, 1.28, false, 1.1));
      if (duo) ctx.drawImage(duo, r.x, r.y, r.w, r.h);
      else { ctx.fillStyle = A(accent, 0.14); ctx.fillRect(r.x, r.y, r.w, r.h); }
      Eff.scanlines(ctx, r.x, r.y, r.w, r.h, u * 5, accent, 0.14);
      Eff.frame(ctx, r.x, r.y, r.w, r.h, A(accent, 0.55), u * 0.8);
      bracket(ctx, r.x - u * 8, r.y - u * 8, r.w + u * 16, r.h + u * 16, u * 16, A(accent, 0.85), u * 1.2);

      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      const rr = Math.min(r.w, r.h) * 0.62;
      ctx.save();
      ctx.strokeStyle = A(accent, 0.28);
      ctx.lineWidth = u * 0.8;
      [0.62, 0.78, 0.94].forEach((k) => {
        ctx.beginPath(); ctx.arc(cx, cy, rr * k, 0, TAU); ctx.stroke();
      });
      ctx.setLineDash([u * 3, u * 7]);
      ctx.beginPath(); ctx.arc(cx, cy, rr * 1.06, 0, TAU); ctx.stroke();
      ctx.restore();
    });

    /* 标题 */
    c.layer('title', z.title, (r) => {
      const tk = title(c, c.title, r, { lines: 2, wr: 0.34, color: ink });
      ctx.fillStyle = accent;
      ctx.fillRect(r.x, tk.endY + u * 10, u * 46, u * 2.6);
      GF.tracked(ctx, '◤ SIGNAL LOCKED / CH-07', r.x, tk.endY + u * 30, u * 9, 500, GF.F.mono, 0.2, 'left', A(ink, 0.55));
    });

    /* 副标 */
    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      GF.tracked(ctx, c.sub.toUpperCase(), r.x, r.y + u * 10, u * 10, 500, GF.F.mono, 0.26, 'left', A(ink, 0.62));
      GF.hairline(ctx, r.x, r.y + u * 20, r.x + Math.min(r.w, u * 220), r.y + u * 20, A(accent, 0.6), u);
    });

    /* 读数 */
    c.layer('meta', z.meta, (r) => {
      const rows = [
        ['FOCUS', '0.50 / 0.50'],
        ['EXPOSURE', '1 / 250'],
        ['CHANNEL', '07 — 2049'],
      ];
      const colw = r.w / 3;
      rows.forEach((row, i) => {
        const x = r.x + i * colw;
        GF.tracked(ctx, row[0], x, r.y + u * 10, u * 8.5, 500, GF.F.mono, 0.18, 'left', A(ink, 0.42));
        GF.tracked(ctx, row[1], x, r.y + u * 24, u * 11, 500, GF.F.mono, 0.1, 'left', ink);
      });
      ctx.fillStyle = accent;
      ctx.fillRect(r.x + r.w - u * 90, r.y + u * 8, u * 90, u * 3);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i < 4 ? accent : A(ink, 0.18);
        ctx.fillRect(r.x + r.w - u * 90 + i * u * 16, r.y + u * 15, u * 11, u * 3);
      }
    });

    /* 边缘刻度 */
    ctx.strokeStyle = A(ink, 0.25);
    ctx.lineWidth = u * 0.8;
    for (let i = 0; i <= 12; i++) {
      const y = m + (H - m * 2) * (i / 12);
      ctx.beginPath();
      ctx.moveTo(W - m + u * 2, y);
      ctx.lineTo(W - m + u * (i % 3 === 0 ? 12 : 6), y);
      ctx.stroke();
    }
    GF.tracked(ctx, 'GRIDFORM / HUD 05', m, H - m * 0.42, u * 9, 500, GF.F.mono, 0.16, 'left', A(ink, 0.4));
    GF.tracked(ctx, 'FRAME 0001 / 0060', W - m, H - m * 0.42, u * 9, 500, GF.F.mono, 0.16, 'right', A(ink, 0.4));
  }

  /* ============================================================
     06 · 竖排极简
     ============================================================ */
  function editorial(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);
    Eff.frame(ctx, m * 0.42, m * 0.42, W - m * 0.84, H - m * 0.84, A(ink, 0.14), u * 0.8);

    GF.tracked(ctx, 'EDITORIAL / 06', m, m * 0.95, u * 9.5, 500, GF.F.mono, 0.2, 'left', A(ink, 0.5));
    GF.tracked(ctx, c.meta || '2026.01.03 — 01.10', W - m, m * 0.95, u * 9.5, 500, GF.F.mono, 0.2, 'right', A(ink, 0.5));

    /* 竖排标题 */
    c.layer('title', z.title, (r) => {
      const chars = [...(c.title || '')];
      const size = Math.min(r.w * 0.62, r.h / Math.max(1, chars.length) / 1.16);
      const tx = r.x + r.w - size * 0.55;
      GF.vertical(ctx, c.title, tx, r.y, size, c.f.d.weight, c.f.d.family, 0.14, ink);
      ctx.fillStyle = accent;
      ctx.fillRect(tx + size * 0.56, r.y, u * 2.6, size * chars.length * 1.14);
    });

    /* 副标：竖排 / 旋转 */
    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      if (GF.hasCJK(c.sub)) {
        const chars = [...c.sub];
        const size = Math.min(u * 12, r.h / Math.max(1, chars.length) / 1.4);
        GF.vertical(ctx, c.sub, r.x + u * 6, r.y, size, 500, GF.F.mono, 0.5, A(ink, 0.62));
      } else {
        GF.tracked(ctx, c.sub.toUpperCase(), r.x, r.y + u * 10, u * 10, 500, GF.F.mono, 0.24, 'left', A(ink, 0.55));
      }
    });

    /* 图像 */
    c.layer('img', z.img, (r) => {
      const soft = c.image(r, 'soft', (cr) => Eff.duotone(cr, ink, paper, 0.84, false, 0.9));
      if (soft) ctx.drawImage(soft, r.x, r.y, r.w, r.h);
      else { ctx.fillStyle = A(ink, 0.1); ctx.fillRect(r.x, r.y, r.w, r.h); }
      GF.tracked(ctx, 'FIG. A — 图版一', r.x, r.y - u * 8, u * 9, 500, GF.F.mono, 0.14, 'left', A(ink, 0.45));
    });

    /* 正文（跟随图像下沿，避免压图） */
    const bodyY = Math.min(H * 0.845, Math.max(H * 0.775, z.img.y + z.img.h + u * 20));
    GF.para(
      ctx,
      '留白不是空的，它是被安排过的沉默。\n网格先立，再破；一个强调色点亮全部。',
      m, bodyY, cw * 0.42, u * 9, 2.0, A(ink, 0.66), c.f.b.family
    );

    GF.hairline(ctx, m, H * 0.885, W - m, H * 0.885, A(ink, 0.26), u);
    GF.tracked(ctx, 'GRIDFORM STUDIO / SHANGHAI', m, H * 0.915, u * 9, 500, GF.F.mono, 0.18, 'left', A(ink, 0.5));
    GF.tracked(ctx, 'ALL RIGHTS RESERVED', W - m, H * 0.915, u * 9, 500, GF.F.mono, 0.18, 'right', A(ink, 0.5));
    ctx.font = GF.fontStr(u * 30, 400, GF.F.disp);
    ctx.fillStyle = A(ink, 0.14);
    ctx.textAlign = 'right';
    ctx.fillText('06', W - m, H * 0.845);
    ctx.textAlign = 'left';
  }

  editorial.zones = function (layout, W, H, m) {
    const cw = W - m * 2;
    if (layout === 'split') {
      return {
        title: { x: m + cw * 0.64, y: H * 0.085, w: cw * 0.36, h: H * 0.66 },
        sub: { x: m, y: H * 0.44, w: cw * 0.44, h: H * 0.18 },
        img: { x: m, y: H * 0.085, w: cw * 0.46, h: H * 0.72 },
        meta: { x: m, y: H * 0.845, w: cw * 0.44, h: H * 0.05 },
      };
    }
    return {
      title: { x: m + cw * 0.66, y: H * 0.10, w: cw * 0.34, h: H * 0.60 },
      sub: { x: m, y: H * 0.30, w: cw * 0.44, h: H * 0.16 },
      img: { x: m, y: H * 0.515, w: cw * 0.48, h: H * 0.245 },
      meta: { x: m, y: H * 0.865, w: cw, h: H * 0.05 },
    };
  };

  /* ============================================================
     08 · 杂志跨页
     ============================================================ */
  function spread(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);
    ctx.fillStyle = accent;
    ctx.fillRect(m, m * 0.66, u * 34, u * 3);

    GF.tracked(ctx, 'ISSUE 24 / AUTUMN', m + u * 42, m * 0.66 + u * 6, u * 9, 500, GF.F.mono, 0.2, 'left', A(ink, 0.55));
    GF.tracked(ctx, 'GRIDFORM PRESS', W - m, m * 0.66 + u * 6, u * 9, 500, GF.F.mono, 0.2, 'right', A(ink, 0.55));
    GF.hairline(ctx, m, m * 0.66 + u * 11, W - m, m * 0.66 + u * 11, A(ink, 0.28), u);

    c.layer('title', z.title, (r) => {
      const tk = title(c, c.title, r, { lines: 2, wr: 0.42, tr: -0.03, lh: 1.0 });
      if (c.sub) {
        GF.tracked(ctx, c.sub.toUpperCase(), r.x, tk.endY + u * 30, u * 9, 500, GF.F.mono, 0.26, 'left', accent);
        GF.hairline(ctx, r.x, tk.endY + u * 40, r.x + r.w * 0.92, tk.endY + u * 40, A(ink, 0.25), u);
        GF.para(
          ctx,
          '版式不是装饰，它决定了阅读的速度：先看标题，再看图，最后才愿意读字。',
          r.x, tk.endY + u * 58, r.w * 0.66, u * 11, 1.7, A(ink, 0.62), c.f.b.family
        );
      }
    });

    c.layer('img', z.img, (r) => {
      const g = c.image(r, 'gray', (cr) => Eff.gray(cr, 1.1));
      if (g) ctx.drawImage(g, r.x, r.y, r.w, r.h);
      else { ctx.fillStyle = A(ink, 0.08); ctx.fillRect(r.x, r.y, r.w, r.h); }
      GF.hairline(ctx, r.x, r.y + r.h + u * 6, r.x + r.w, r.y + r.h + u * 6, A(ink, 0.4), u);
      GF.tracked(ctx, 'FIG. 01 — 田野调查 / FIELD NOTES', r.x, r.y + r.h + u * 18, u * 8.5, 500, GF.F.mono, 0.14, 'left', A(ink, 0.5));
      GF.tracked(ctx, 'PHOTO — GRIDFORM', r.x + r.w, r.y + r.h + u * 18, u * 8.5, 500, GF.F.mono, 0.14, 'right', A(ink, 0.4));
    });

    /* 正文栏 */
    const br = z.body || { x: m + cw * 0.66, y: z.img.y, w: cw * 0.34, h: z.img.h };
    if (z.body) {
      ctx.fillStyle = A(ink, 0.06);
      ctx.fillRect(br.x, br.y, u * 1.2, br.h);
    }
    const bodyX = z.body ? br.x + u * 14 : br.x;
    const bodyW = z.body ? br.w - u * 14 : br.w;
    ctx.font = GF.fontStr(u * 42, 700, c.f.b.family);
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText([...('留白不是空的，它是被安排过的沉默。')][0], bodyX, br.y + u * 40);
    GF.para(
      ctx,
      '　留白不是空的，它是被安排过的沉默。网格先立，再破；一个强调色点亮全部。版式不是装饰，它决定了阅读的速度。',
      bodyX + u * 40, br.y + u * 18, bodyW - u * 44, u * 9, 1.95, A(ink, 0.72), c.f.b.family
    );
    GF.para(
      ctx,
      '把图像交给栅格，把文字交给基线。二者对齐的那一刻，页面才开始呼吸。',
      bodyX, br.y + u * 92, bodyW, u * 9, 1.95, A(ink, 0.62), c.f.b.family
    );

    c.layer('meta', z.meta, (r) => {
      GF.hairline(ctx, r.x, r.y, r.x + r.w, r.y, A(ink, 0.32), u);
      GF.tracked(ctx, c.meta || 'ISSUE 24 / AUTUMN', r.x, r.y + u * 13, u * 9, 500, GF.F.mono, 0.16, 'left', ink);
      GF.tracked(ctx, 'P. 024 — 025', r.x + r.w, r.y + u * 13, u * 9, 500, GF.F.mono, 0.16, 'right', A(ink, 0.5));
    });

    ctx.font = GF.fontStr(u * 46, 700, c.f.d.family);
    ctx.fillStyle = A(ink, 0.13);
    ctx.textAlign = 'right';
    ctx.fillText('08', W - m, H - m * 0.34);
    ctx.textAlign = 'left';
  }

  spread.zones = function (layout, W, H, m) {
    const cw = W - m * 2;
    if (layout === 'split') {
      return {
        title: { x: m, y: H * 0.075, w: cw * 0.46, h: H * 0.24 },
        sub: { x: m, y: H * 0.34, w: cw * 0.42, h: H * 0.05 },
        img: { x: m + cw * 0.52, y: H * 0.075, w: cw * 0.48, h: H * 0.78 },
        meta: { x: m, y: H * 0.86, w: cw * 0.44, h: H * 0.05 },
        body: { x: m, y: H * 0.40, w: cw * 0.42, h: H * 0.34 },
      };
    }
    if (layout === 'bleed') {
      return {
        title: { x: m, y: H * 0.56, w: cw * 0.82, h: H * 0.24 },
        sub: { x: m, y: H * 0.82, w: cw * 0.6, h: H * 0.05 },
        img: { x: 0, y: 0, w: W, h: H },
        meta: { x: m, y: H * 0.92, w: cw, h: H * 0.04 },
        body: null,
      };
    }
    return {
      title: { x: m, y: H * 0.075, w: cw * 0.88, h: H * 0.185 },
      sub: { x: m, y: H * 0.27, w: cw * 0.5, h: H * 0.04 },
      img: { x: m, y: H * 0.345, w: cw * 0.60, h: H * 0.335 },
      meta: { x: m, y: H * 0.815, w: cw, h: H * 0.05 },
      body: { x: m + cw * 0.66, y: H * 0.345, w: cw * 0.34, h: H * 0.335 },
    };
  };

  function xFill(ctx, W, H, c) { ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); }


  /* ============================================================
     06 · 包豪斯（几何三原色 · 圆方三角 · 斜轴大字）
     ============================================================ */
  function bauhaus(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent, alt } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);
    // 三原色：红 accent / 黄 / 蓝
    const RED = accent;                       // #D62828
    const YEL = '#F4B400';
    const BLU = '#1B4F9C';

    // 顶栏
    GF.tracked(ctx, 'BAUHAUS · 1919–1933', m, m * 0.72, u * 9.5, 500, GF.F.mono, 0.2, 'left', ink);
    GF.tracked(ctx, 'FORM FOLLOWS FUNCTION', W - m, m * 0.72, u * 9.5, 500, GF.F.mono, 0.2, 'right', A(ink, 0.5));
    GF.hairline(ctx, m, m * 0.95, W - m, m * 0.95, A(ink, 0.3), u);

    // 几何色块（构图锚点，压在背景）
    // 黄色三角（右上）
    ctx.save();
    ctx.translate(W * 0.80, z.img.y - u * 20);
    ctx.rotate(-0.30);
    ctx.fillStyle = YEL;
    ctx.beginPath();
    ctx.moveTo(0, -u * 70); ctx.lineTo(u * 66, u * 52); ctx.lineTo(-u * 66, u * 52);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // 蓝色圆（左下）
    ctx.fillStyle = BLU;
    ctx.beginPath(); ctx.arc(W * 0.16, H * 0.86, u * 62, 0, TAU); ctx.fill();
    // 红色方（左上角）
    ctx.fillStyle = RED;
    ctx.fillRect(m, m * 1.15, u * 52, u * 52);

    // 图像（圆形裁切，叠在几何上）
    c.layer('img', z.img, (r) => {
      const rcx = r.x + r.w / 2, rcy = r.y + r.h / 2;
      const rad = Math.min(r.w, r.h) / 2;
      const crop = Eff.crop(c.img, 0, 0, rad * 2, rad * 2, c.fx, c.fy);
      ctx.save();
      ctx.beginPath(); ctx.arc(rcx, rcy, rad, 0, TAU); ctx.clip();
      ctx.fillStyle = A(paper, 0.9); ctx.fillRect(rcx - rad, rcy - rad, rad * 2, rad * 2);
      if (crop) { ctx.filter = `grayscale(0.5) contrast(1.1)`; ctx.drawImage(crop, rcx - rad, rcy - rad, rad * 2, rad * 2); ctx.filter = 'none'; }
      else { ctx.fillStyle = A(ink, 0.1); ctx.fillRect(rcx - rad, rcy - rad, rad * 2, rad * 2); }
      ctx.restore();
      ctx.strokeStyle = ink; ctx.lineWidth = u * 2.4;
      ctx.beginPath(); ctx.arc(rcx, rcy, rad, 0, TAU); ctx.stroke();
    });

    // 斜排大标题
    c.layer('title', z.title, (r) => {
      ctx.save();
      ctx.translate(r.x + r.w * 0.08, r.y + r.h * 0.55);
      ctx.rotate(-0.12);
      const fs = Math.min(r.h * 0.8, r.w * 0.34);
      GF.tracked(ctx, c.title, 0, 0, fs, 800, GF.F.disp, -0.03, 'left', RED);
      ctx.restore();
    });

    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      GF.tracked(ctx, c.sub.toUpperCase(), r.x, r.y + u * 12, u * 10, 500, GF.F.mono, 0.22, 'left', A(ink, 0.65));
    });

    c.layer('meta', z.meta, (r) => {
      GF.hairline(ctx, r.x, r.y, r.x + r.w, r.y, A(ink, 0.35), u);
      GF.tracked(ctx, c.meta || 'BAUHAUS 100', r.x, r.y + u * 13, u * 9, 500, GF.F.mono, 0.16, 'left', ink);
      GF.tracked(ctx, '◯ △ ▢', r.x + r.w, r.y + u * 13, u * 11, 500, GF.F.mono, 0.1, 'right', A(ink, 0.55));
    });
  }

  /* ============================================================
     07 · 构成主义（30° 斜轴 · 红黑高反差 · 元素出血）
     ============================================================ */
  function construct(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);

    // 斜向分割：黑色斜带从左下冲到右上
    ctx.save();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(-W * 0.1, H * 0.78);
    ctx.lineTo(W * 0.62, H * 0.78);
    ctx.lineTo(W * 0.42, H * 1.02);
    ctx.lineTo(-W * 0.1, H * 1.02);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // 红色斜带（更陡）
    ctx.save();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(W * 0.55, -H * 0.05);
    ctx.lineTo(W * 0.70, -H * 0.05);
    ctx.lineTo(W * 0.28, H * 1.02);
    ctx.lineTo(W * 0.13, H * 1.02);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // 巨型斜排标题（适度倾斜，保证标题完整可见）
    c.layer('title', z.title, (r) => {
      ctx.save();
      ctx.translate(r.x, r.y + r.h * 0.6);
      ctx.rotate(-0.18);
      const fs = Math.min(r.h * 0.68, r.w * 0.30);
      GF.tracked(ctx, c.title, 0, 0, fs, 900, GF.F.disp, -0.04, 'left', accent);
      ctx.restore();
    });

    // 图像（黑白双色，斜放）
    c.layer('img', z.img, (r) => {
      ctx.save();
      ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
      ctx.rotate(-0.06);
      const duo = c.image({ x: 0, y: 0, w: r.w, h: r.h }, 'duo', (cr) => Eff.duotone(cr, ink, paper, 1.4, false, 2.2));
      if (duo) ctx.drawImage(duo, -r.w / 2, -r.h / 2, r.w, r.h);
      else { ctx.fillStyle = A(ink, 0.15); ctx.fillRect(-r.w / 2, -r.h / 2, r.w, r.h); }
      ctx.restore();
      Eff.frame(ctx, r.x, r.y, r.w, r.h, ink, u * 1.5);
    });

    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      ctx.fillStyle = paper;
      GF.tracked(ctx, c.sub.toUpperCase(), r.x, r.y + u * 12, u * 10, 800, GF.F.mono, 0.2, 'left', paper);
    });

    c.layer('meta', z.meta, (r) => {
      GF.tracked(ctx, c.meta || '1919 — 2026', r.x, r.y + u * 13, u * 9, 500, GF.F.mono, 0.18, 'left', ink);
      GF.tracked(ctx, '35°N 136°E', r.x + r.w, r.y + u * 13, u * 9, 500, GF.F.mono, 0.18, 'right', A(ink, 0.55));
    });

    // 套准标记
    GF.regMark(ctx, m, H - m, u * 14, ink);
    GF.regMark(ctx, W - m, H - m, u * 14, ink);
  }

  /* ============================================================
     08 · 日式留白（青骑士派 · 象征性色彩）
     纸白为底，黛蓝为墨，一点朱红作象征性印章。主体缩在
     画面下缘，七成留白。間，是呼吸；朱红，是心。
     ============================================================ */
  function zen(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);
    // 素净细框（极淡，象征「间」的边界）
    Eff.frame(ctx, m * 0.45, m * 0.45, W - m * 0.9, H - m * 0.9, A(ink, 0.10), u * 0.6);

    // 顶部小字：日期 + 编号
    GF.tracked(ctx, c.meta || '二〇二六 · 春', m, m * 0.95, u * 8.5, 500, GF.F.mono, 0.26, 'left', A(ink, 0.5));
    GF.tracked(ctx, 'MA / ZEN', W - m, m * 0.95, u * 8.5, 500, GF.F.mono, 0.26, 'right', A(ink, 0.4));

    // 单元素：缩在画面下缘的小图（素净灰阶，不做二值化，保留呼吸）
    c.layer('img', z.img, (r) => {
      const soft = c.image(r, 'soft', (cr) => Eff.gray(cr, 1.0));
      if (soft) ctx.drawImage(soft, r.x, r.y, r.w, r.h);
      else { ctx.fillStyle = A(ink, 0.05); ctx.fillRect(r.x, r.y, r.w, r.h); }
      Eff.frame(ctx, r.x, r.y, r.w, r.h, A(ink, 0.16), u * 0.6);
      // 象征性朱红印章（右下角）
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(r.x + r.w * 0.14, r.y + r.h * 0.14, u * 7, 0, TAU); ctx.fill();
      ctx.fillStyle = A(accent, 0.9);
      ctx.fillRect(r.x + r.w * 0.14 - u * 3.5, r.y + r.h * 0.14 - u * 0.7, u * 7, u * 1.4);
    });

    // 竖排小标题（贴右缘，象征性黛蓝）
    c.layer('title', z.title, (r) => {
      const chars = [...(c.title || '')];
      const size = Math.min(u * 20, r.h / Math.max(1, chars.length) / 1.3);
      GF.vertical(ctx, c.title, r.x + r.w - size * 0.5, r.y, size, 500, c.f.d.family, 0.34, ink);
    });

    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      GF.para(ctx, c.sub, r.x, r.y, r.w, u * 8.5, 2.2, A(ink, 0.5), c.f.b.family);
    });

    c.layer('meta', z.meta, (r) => {
      GF.tracked(ctx, '一 点 朱 红', r.x, r.y + u * 12, u * 8.5, 500, GF.F.mono, 0.24, 'left', accent);
    });
  }
  /* 日式留白：左图右文的不对称构图——小图贴左下，竖排标题贴右缘 */
  zen.zones = function (layout, W, H, m) {
    const cw = W - m * 2;
    const L = W > H;
    return {
      title: { x: W - m - cw * 0.16, y: H * (L ? 0.24 : 0.26), w: cw * 0.16, h: H * (L ? 0.50 : 0.44) },
      sub: { x: m, y: H * (L ? 0.90 : 0.90), w: cw * 0.42, h: H * 0.06 },
      img: { x: m, y: H * (L ? 0.58 : 0.60), w: cw * (L ? 0.40 : 0.44), h: H * (L ? 0.28 : 0.26) },
      meta: { x: m, y: H * (L ? 0.92 : 0.92), w: cw * 0.42, h: H * 0.05 },
    };
  };

  /* ============================================================
     09 · 大字海报（构成主义 · 几何秩序）
     纯黑白几何网格，巨字即图形，图像退为小图。用网格线与
     几何切分建立秩序，少即是响亮。
     ============================================================ */
  function typeposter(c) {
    const { ctx, W, H, u, m, z, paper, ink } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);

    // 几何网格线（构成主义秩序）
    ctx.save();
    ctx.strokeStyle = A(ink, 0.10);
    ctx.lineWidth = u * 0.6;
    for (let gx = m; gx <= W - m; gx += cw / 6) {
      ctx.beginPath(); ctx.moveTo(gx, m * 0.8); ctx.lineTo(gx, H - m * 0.8); ctx.stroke();
    }
    ctx.restore();

    // 顶部黑色几何条（构成主义色带）
    ctx.fillStyle = ink;
    ctx.fillRect(m, m * 0.8, cw, u * 6);

    // 巨字标题占满画面（字即图形，纯黑）
    c.layer('title', z.title, (r) => {
      const tk = title(c, c.title, r, { lines: 2, wr: 0.85, weight: 900 });
      // 几何强调块（纯黑，非红）
      ctx.fillStyle = ink;
      ctx.fillRect(r.x, tk.endY + u * 12, cw * 0.22, u * 4);
    });

    // 小图（右上角，灰度）
    c.layer('img', z.img, (r) => {
      const g = c.image(r, 'gray', (cr) => Eff.gray(cr, 1.15));
      if (g) ctx.drawImage(g, r.x, r.y, r.w, r.h);
      else { ctx.fillStyle = A(ink, 0.1); ctx.fillRect(r.x, r.y, r.w, r.h); }
      Eff.frame(ctx, r.x, r.y, r.w, r.h, ink, u);
    });

    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      GF.tracked(ctx, c.sub.toUpperCase(), r.x, r.y + u * 11, u * 10, 500, GF.F.mono, 0.26, 'left', A(ink, 0.6));
    });

    c.layer('meta', z.meta, (r) => {
      GF.hairline(ctx, r.x, r.y, r.x + r.w, r.y, A(ink, 0.3), u);
      GF.tracked(ctx, c.meta || 'TYPE / SPECIMEN', r.x, r.y + u * 13, u * 9, 500, GF.F.mono, 0.16, 'left', ink);
      GF.tracked(ctx, 'SET IN GROTESK', r.x + r.w, r.y + u * 13, u * 9, 500, GF.F.mono, 0.16, 'right', A(ink, 0.5));
    });
  }
  /* 大字海报：巨字占满整幅，图片缩成右上角小图（字即图形） */
  typeposter.zones = function (layout, W, H, m) {
    const cw = W - m * 2;
    const L = W > H;
    return {
      title: { x: m, y: H * (L ? 0.06 : 0.05), w: cw, h: H * (L ? 0.58 : 0.54) },
      sub: { x: m, y: H * (L ? 0.66 : 0.62), w: cw * 0.62, h: H * 0.05 },
      img: { x: W * (L ? 0.72 : 0.68), y: H * (L ? 0.06 : 0.06), w: W * (L ? 0.20 : 0.24), h: H * (L ? 0.20 : 0.16) },
      meta: { x: m, y: H * (L ? 0.90 : 0.90), w: cw, h: H * 0.06 },
    };
  };

  /* ============================================================
     10 · 新丑风（野兽派 · 高饱和撞色）
     多色高饱和平涂色块互相碰撞，生硬粗黑框线，错位叠字。
     反精致、反整齐，越粗糙越有力量。
     ============================================================ */
  function newbrutal(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);

    // 生硬粗黑框线
    ctx.strokeStyle = ink; ctx.lineWidth = u * 3;
    ctx.strokeRect(m * 0.6, m * 0.6, W - m * 1.2, H - m * 1.2);

    // 野兽派多色撞色块（红/黄/蓝同时出现，高饱和平涂）
    const YEL = '#F4B400', BLU = '#2E5CFF', GRN = '#20B04A';
    ctx.fillStyle = accent;                        // 红
    ctx.fillRect(m * 1.4, m * 1.4, W * 0.30, u * 28);
    ctx.fillStyle = YEL;                           // 黄
    ctx.fillRect(m * 1.4 + W * 0.32, m * 1.4, W * 0.22, u * 28);
    ctx.fillStyle = BLU;                           // 蓝
    ctx.fillRect(m * 1.4, m * 1.4 + u * 34, W * 0.52, u * 20);
    ctx.fillStyle = ink;                           // 黑
    ctx.fillRect(m * 1.4 + u * 8, m * 1.4 + u * 10, W * 0.44, u * 22);

    // 主标题（错位叠字：多色描边）
    c.layer('title', z.title, (r) => {
      const fs = Math.min(r.h * 0.62, r.w * 0.30);
      ctx.save();
      GF.tracked(ctx, c.title, r.x + u * 8, r.y + u * 10, fs, 900, GF.F.disp, -0.02, 'left', BLU);
      ctx.restore();
      GF.tracked(ctx, c.title, r.x + u * 3, r.y + u * 5, fs, 900, GF.F.disp, -0.02, 'left', accent);
      GF.tracked(ctx, c.title, r.x, r.y, fs, 900, GF.F.disp, -0.02, 'left', ink);
    });

    // 图像（野兽派高饱和平涂：三色块 + 二值图拼贴）
    c.layer('img', z.img, (r) => {
      const g = c.image(r, 'th', (cr) => Eff.threshold(cr, 0.62, ink, BLU));
      if (g) ctx.drawImage(g, r.x, r.y, r.w, r.h);
      else { ctx.fillStyle = A(ink, 0.12); ctx.fillRect(r.x, r.y, r.w, r.h); }
      // 高饱和色块叠加（野兽派平涂，制造撞色）
      ctx.fillStyle = A(YEL, 0.85);
      ctx.fillRect(r.x, r.y + r.h * 0.55, r.w * 0.5, r.h * 0.28);
      ctx.fillStyle = A(accent, 0.8);
      ctx.fillRect(r.x + r.w * 0.5, r.y + r.h * 0.20, r.w * 0.5, r.h * 0.3);
      ctx.strokeStyle = ink; ctx.lineWidth = u * 3;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      // 错位多色框
      ctx.strokeStyle = accent; ctx.lineWidth = u * 1.5;
      ctx.strokeRect(r.x + u * 6, r.y + u * 6, r.w, r.h);
      ctx.strokeStyle = YEL; ctx.lineWidth = u * 1.2;
      ctx.strokeRect(r.x - u * 4, r.y + u * 10, r.w, r.h);
    });

    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      GF.tracked(ctx, c.sub.toUpperCase(), r.x, r.y + u * 12, u * 11, 800, GF.F.mono, 0.1, 'left', accent);
    });

    c.layer('meta', z.meta, (r) => {
      GF.tracked(ctx, c.meta || '反精致 · 反整齐', r.x, r.y + u * 13, u * 9, 500, GF.F.mono, 0.14, 'left', ink);
    });
  }

  /* ============================================================
     11 · 双色调（点彩派 · 颗粒色彩组织）
     蓝白双色，图像由密铺的圆点组织而成——不调色，靠视觉
     混合产生色彩，纯净明亮、对比强烈。
     ============================================================ */
  function duotone(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);

    // 主图：双色 + 点彩密铺圆点（点距小、点密，模拟光学混色）
    c.layer('img', z.img, (r) => {
      const duo = c.image(r, 'duo', (cr) => Eff.duotone(cr, accent, paper, 1.3, false, 1.8));
      if (duo) {
        ctx.drawImage(duo, r.x, r.y, r.w, r.h);
        // 点彩：小 cell + 大 maxR，让蓝点密铺组织画面
        Eff.halftone(ctx, duo, r.x, r.y, r.w, r.h, accent, u * 3.2, false, 0.9);
        // 白色亮点（点彩派的高光颗粒）
        Eff.halftone(ctx, duo, r.x, r.y, r.w, r.h, paper, u * 5, true, 0.6);
      } else { ctx.fillStyle = A(accent, 0.18); ctx.fillRect(r.x, r.y, r.w, r.h); }
      Eff.frame(ctx, r.x, r.y, r.w, r.h, ink, u);
    });

    // 标题
    c.layer('title', z.title, (r) => {
      const tk = title(c, c.title, r, { lines: 2, wr: 0.42 });
      ctx.fillStyle = accent;
      ctx.fillRect(r.x, tk.endY + u * 12, u * 40, u * 3.5);
    });

    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      GF.hairline(ctx, r.x, r.y, r.x + Math.min(r.w, W * 0.5), r.y, A(ink, 0.5), u);
      GF.tracked(ctx, c.sub.toUpperCase(), r.x, r.y + u * 14, u * 10, 500, GF.F.mono, 0.2, 'left', A(ink, 0.7));
    });

    c.layer('meta', z.meta, (r) => {
      // 点彩示意：渐变密度的蓝色圆点列
      const n = 12; const bw = r.w / n;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const rad = u * (1.2 + t * 3.4);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(r.x + i * bw + bw / 2, r.y + u * 6, rad, 0, TAU);
        ctx.fill();
      }
      GF.tracked(ctx, c.meta || 'POINTILLISM / POS-NEG', r.x, r.y + u * 22, u * 9, 500, GF.F.mono, 0.16, 'left', ink);
    });
  }

  /* ============================================================
     12 · 复古胶片（印象派 · 光影氛围）
     齿孔框出胶片，棕褐暖调，柔焦光晕与暗角营造光影氛围，
     颗粒提醒你这是一张冲印出来的照片。
     ============================================================ */
  function film(c) {
    const { ctx, W, H, u, m, z, paper, ink, accent } = c;
    const cw = W - m * 2;
    fillRect(ctx, { x: 0, y: 0, w: W, h: H }, paper);

    // 上下齿孔带
    const sprocket = (y) => {
      ctx.fillStyle = ink;
      ctx.fillRect(0, y, W, u * 9);
      ctx.fillStyle = paper;
      const n = Math.floor(W / (u * 16));
      for (let i = 0; i < n; i++) {
        ctx.fillRect(i * u * 16 + u * 4, y + u * 2, u * 6, u * 5);
      }
    };
    sprocket(m * 0.8);
    sprocket(H - m * 0.8 - u * 9);

    // 主图：棕褐暖调 + 柔光 + 颗粒（印象派光影）
    c.layer('img', z.img, (r) => {
      const duo = c.image(r, 'duo', (cr) => Eff.duotone(cr, ink, paper, 1.15, false, 1.35));
      if (duo) ctx.drawImage(duo, r.x, r.y, r.w, r.h);
      else { ctx.fillStyle = A(ink, 0.12); ctx.fillRect(r.x, r.y, r.w, r.h); }
      // 颗粒（细密，模拟胶片）
      Eff.scanlines(ctx, r.x, r.y, r.w, r.h, u * 1.8, A(paper, 0.2), 0.35);
      // 柔焦光晕（印象派光感：中央提亮）
      const g = ctx.createRadialGradient(r.x + r.w * 0.5, r.y + r.h * 0.42, r.w * 0.1, r.x + r.w * 0.5, r.y + r.h * 0.42, r.w * 0.65);
      g.addColorStop(0, A(paper, 0.22));
      g.addColorStop(0.6, A(paper, 0.05));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      // 暗角（印象派氛围：四周压暗）
      const v = ctx.createRadialGradient(r.x + r.w * 0.5, r.y + r.h * 0.5, r.w * 0.35, r.x + r.w * 0.5, r.y + r.h * 0.5, r.w * 0.78);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, A(ink, 0.32));
      ctx.fillStyle = v;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      Eff.frame(ctx, r.x, r.y, r.w, r.h, A(ink, 0.4), u * 0.8);
      // 编号（棕褐暖调）
      ctx.fillStyle = A(paper, 0.85);
      ctx.fillRect(r.x + r.w - u * 34, r.y + r.h - u * 22, u * 30, u * 16);
      GF.tracked(ctx, '1987', r.x + r.w - u * 19, r.y + r.h - u * 12, u * 10, 500, GF.F.mono, 0.1, 'center', accent);
    });

    // 标题（衬线，暖墨）
    c.layer('title', z.title, (r) => {
      title(c, c.title, r, { lines: 2, wr: 0.42, family: GF.F.serif });
    });

    c.layer('sub', z.sub, (r) => {
      if (!c.sub) return;
      GF.tracked(ctx, c.sub.toUpperCase(), r.x, r.y + u * 10, u * 9, 500, GF.F.mono, 0.24, 'left', A(ink, 0.6));
    });

    c.layer('meta', z.meta, (r) => {
      GF.hairline(ctx, r.x, r.y, r.x + r.w, r.y, A(ink, 0.35), u);
      GF.tracked(ctx, c.meta || 'IMPRESSION / FILM 12', r.x, r.y + u * 13, u * 9, 500, GF.F.mono, 0.16, 'left', ink);
      GF.tracked(ctx, 'EXPOSED 1987', r.x + r.w, r.y + u * 13, u * 9, 500, GF.F.mono, 0.16, 'right', A(ink, 0.5));
    });
  }
  /* 复古胶片：上大图、下标题，像一格放映中的电影帧 */
  film.zones = function (layout, W, H, m) {
    const cw = W - m * 2;
    const L = W > H;
    return {
      title: { x: m, y: H * (L ? 0.68 : 0.68), w: cw * (L ? 0.60 : 0.72), h: H * (L ? 0.18 : 0.16) },
      sub: { x: m, y: H * (L ? 0.88 : 0.86), w: cw * 0.55, h: H * 0.05 },
      img: { x: m, y: H * (L ? 0.14 : 0.13), w: cw, h: H * (L ? 0.48 : 0.48) },
      meta: { x: m, y: H * (L ? 0.92 : 0.92), w: cw, h: H * 0.05 },
    };
  };
  GF.PRESETS = [
    {
      id: 'acid', no: '01', cn: '酸性荧光', en: 'ACID GRAPHICS',
      desc: '表现主义的情绪张力：荧光绿在黑底上嘶吼，二值图像切片错位，线框球与条码把躁动拉回工具感。',
      tags: ['荧光块', '切片错位', '线框球'],
      palette: { paper: '#E9E9E0', ink: '#0B0B09', accent: '#C6FF2E' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: ['classic', 'split', 'center', 'diagonal', 'poster', 'asym', 'band'],
      def: { title: '未来已至', sub: 'FUTURE IS A CONSTRUCT', meta: 'SPECIMEN 057' },
      draw: acid,
    },
    {
      id: 'diptych', no: '02', cn: '双联正负', en: 'DIPTYCH',
      desc: '同一构图重复一次，一次正片、一次负片。用对照代替叙事，让一张照片说出两种状态。',
      tags: ['正负反转', '多联', '同构图'],
      palette: { paper: '#F2F1EA', ink: '#141F3D', accent: '#FF4D26' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: [
        { id: 'duo', name: '上下双联', hint: '正片 / 负片，一分为二' },
        { id: 'trio', name: '三联竖排', hint: '三格并置，节奏更快' },
        { id: 'quad', name: '四格网格', hint: '二乘二，交替反转' },
      ],
      def: { title: '同一张脸', sub: 'SAME FACE, TWO STATES', meta: 'PORTRAIT STUDY' },
      draw: diptych,
    },
    {
      id: 'hud', no: '03', cn: '科幻界面', en: 'FUTURE HUD',
      desc: '深蓝界面里同心圆与读数条不断扫描，照片像被一台仪器捕获、锁定、编号。',
      tags: ['同心圆', '扫描线', '读数条'],
      palette: { paper: '#070B18', ink: '#E9EFFF', accent: '#4D7CFF' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: ['classic', 'split', 'bleed', 'center', 'poster', 'band'],
      def: { title: '信号源', sub: 'SIGNAL ORIGIN', meta: 'SECTOR 07 / 2049' },
      draw: hud,
    },
    {
      id: 'editorial', no: '04', cn: '竖排极简', en: 'EDITORIAL',
      desc: '竖排标题贴着右缘，留白占了七成，字号只留两级。被删掉的东西比留下的更响。',
      tags: ['竖排', '两级字阶', '大留白'],
      palette: { paper: '#FAF9F3', ink: '#1B2740', accent: '#B8452F' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: ['classic', 'corner', 'split', 'asym'],
      def: { title: '留白如海', sub: 'WHITE AS SEA', meta: '2026.01.03 — 01.10' },
      draw: editorial,
    },
    {
      id: 'spread', no: '05', cn: '杂志跨页', en: 'MAGAZINE SPREAD',
      desc: '衬线大标题、三栏正文与页脚 folio，像一本被摊开的杂志。适合长文案与叙事型图像。',
      tags: ['衬线', '多栏', '页码'],
      palette: { paper: '#F7F3EA', ink: '#211D16', accent: '#A33B2B' },
      fonts: { d: 'song', b: 'song', n: 'song' },
      layouts: ['classic', 'split', 'bleed', 'band'],
      def: { title: '慢读', sub: 'THE PLEASURE OF SLOW READING', meta: 'ISSUE 24 / AUTUMN' },
      draw: spread,
    },
    {
      id: 'bauhaus', no: '06', cn: '包豪斯', en: 'BAUHAUS',
      desc: '圆、方、三角三种几何原语叠出构图，红黄蓝三原色，大字沿对角线冲出去。形式追随功能。',
      tags: ['几何原语', '三原色', '斜轴大字'],
      palette: { paper: '#F0E9DA', ink: '#101010', accent: '#D62828' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: ['classic', 'diagonal', 'corner', 'offset', 'poster', 'asym'],
      def: { title: '形式功能', sub: 'FORM FOLLOWS FUNCTION', meta: 'BAUHAUS 100' },
      draw: bauhaus,
    },
    {
      id: 'construct', no: '07', cn: '构成主义', en: 'CONSTRUCTIVISM',
      desc: '三十度斜轴劈开画面，红黑高反差色带冲出边界，超粗大字沿对角线呐喊。机器时代的视觉宣言。',
      tags: ['30° 斜轴', '红黑高反差', '元素出血'],
      palette: { paper: '#F6F3EA', ink: '#17150F', accent: '#C1121F' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: ['classic', 'diagonal', 'bleed', 'stack', 'poster', 'band'],
      def: { title: '对抗重力', sub: 'AGAINST GRAVITY', meta: '1919 — 2026' },
      draw: construct,
    },
    {
      id: 'zen', no: '08', cn: '日式留白', en: 'MA / ZEN',
      desc: '青骑士派的象征性色彩：纸白为底、黛蓝为墨、一点朱红作印章，主体缩在下缘，七成留白。間，是呼吸；朱红，是心。',
      tags: ['极致留白', '象征性色彩', '朱红印章'],
      palette: { paper: '#FAF9F4', ink: '#1B2740', accent: '#B8452F' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: ['classic'],
      def: { title: '侘寂', sub: '侘寂之美', meta: '二〇二六 · 春' },
      draw: zen,
    },
    {
      id: 'typeposter', no: '09', cn: '大字海报', en: 'TYPE POSTER',
      desc: '构成主义的几何秩序：纯黑白几何网格，巨字即图形，图像退为小图。少即是响亮。',
      tags: ['巨字主导', '几何网格', '黑白'],
      palette: { paper: '#F4F4F2', ink: '#101010', accent: '#101010' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: ['classic'],
      def: { title: '一个字', sub: 'LESS IS A BOLD STATEMENT', meta: 'TYPE / SPECIMEN' },
      draw: typeposter,
    },
    {
      id: 'newbrutal', no: '10', cn: '新丑风', en: 'NEW BRUTALISM',
      desc: '野兽派的高饱和撞色：红黄蓝多色平涂色块互相碰撞，生硬粗黑框线，错位叠字。反精致、反整齐。',
      tags: ['高饱和撞色', '生硬框线', '错位叠字'],
      palette: { paper: '#F4F4F2', ink: '#101010', accent: '#FF4D26' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: ['classic', 'offset', 'stack', 'asym'],
      def: { title: '新丑主义', sub: 'NEW BRUTAL', meta: '反精致 · 反整齐' },
      draw: newbrutal,
    },
    {
      id: 'duotone', no: '11', cn: '双色调', en: 'DUOTONE',
      desc: '点彩派的颗粒色彩组织：蓝白双色，图像由密铺圆点构成，靠视觉混合产生纯净明亮的色彩。',
      tags: ['点彩颗粒', '光学混色', '双色调'],
      palette: { paper: '#F2F0E8', ink: '#14140F', accent: '#1B3FD8' },
      fonts: { d: 'autoD', b: 'grotesk', n: 'grotesk' },
      layouts: ['classic', 'split', 'bleed', 'band'],
      def: { title: '正负之间', sub: 'DUOTONE / POS-NEG', meta: 'PHOTO SERIES' },
      draw: duotone,
    },
    {
      id: 'film', no: '12', cn: '复古胶片', en: 'RETRO FILM',
      desc: '印象派的光影氛围：齿孔框出胶片，棕褐暖调，柔焦光晕与暗角捕捉光与影，颗粒是冲印的痕迹。',
      tags: ['光影氛围', '棕褐暖调', '颗粒'],
      palette: { paper: '#F1E8D6', ink: '#2A1F14', accent: '#C04A2B' },
      fonts: { d: 'song', b: 'song', n: 'song' },
      layouts: ['classic'],
      def: { title: '旧日影像', sub: 'RETRO FILM / 1987', meta: 'EXPOSED 1987' },
      draw: film,
    },
  ];

  GF.byId = (id) => GF.PRESETS.find((p) => p.id === id) || GF.PRESETS[0];
})();
