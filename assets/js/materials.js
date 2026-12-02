/* ============================================================
   materials.js — 素材生成库（100+ 程序化预备素材）
   ------------------------------------------------------------
   每个素材由 { id, cn, cat, draw } 定义，draw(ctx, rnd, opt) 在
   900×1200 画布上绘制。opt 含 W/H/accent/ink/paper 等，保证素材
   与当前强调色联动。换一组 = 从 100+ 池里换一个「组合」。
   ============================================================ */
(function () {
  const GF = window.GF;
  const TAU = Math.PI * 2;
  const A = GF.rgba;

  /* 简单噪声颗粒 */
  function grain(ctx, w, h, amt, seed) {
    const g = GF.mk(Math.max(2, w / 2), Math.max(2, h / 2));
    const gx = g.getContext('2d');
    const id = gx.createImageData(g.width, g.height);
    const r = GF.rng(seed || 9);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 150 + r() * 105;
      id.data[i] = v; id.data[i + 1] = v; id.data[i + 2] = v; id.data[i + 3] = 255;
    }
    gx.putImageData(id, 0, 0);
    ctx.save();
    ctx.globalAlpha = amt;
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(g, 0, 0, w, h);
    ctx.restore();
  }

  /* 调色板随机取色 */
  function pick(rnd, arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; }

  const M = [];

  function add(id, cn, cat, draw) { M.push({ id, cn, cat, draw }); }

  const flat = (c) => (x, W, H) => { x.fillStyle = c; x.fillRect(0, 0, W, H); };

  /* ============ 01 渐变 / GRADIENT ============ */
  function gradDiag(c1, c2, c3) {
    return (x, rnd, o) => {
      const { W, H } = o;
      const ang = rnd() * TAU;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const cx = W / 2, cy = H / 2, rad = Math.max(W, H) * 0.75;
      const g = x.createLinearGradient(cx - dx * rad, cy - dy * rad, cx + dx * rad, cy + dy * rad);
      g.addColorStop(0, c1); g.addColorStop(0.5, c2); g.addColorStop(1, c3);
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    };
  }
  function gradRad(c1, c2) {
    return (x, rnd, o) => {
      const { W, H } = o;
      const g = x.createRadialGradient(W * (0.3 + rnd() * 0.4), H * (0.3 + rnd() * 0.4), 10, W / 2, H / 2, Math.max(W, H) * 0.8);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    };
  }
  function gradMesh(base, accents) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = base; x.fillRect(0, 0, W, H);
      x.filter = `blur(${W * 0.08}px)`;
      for (let i = 0; i < 6; i++) {
        const cx = rnd() * W, cy = rnd() * H, rad = W * (0.3 + rnd() * 0.5);
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, A(pick(rnd, accents), 0.75));
        g.addColorStop(1, A(pick(rnd, accents), 0));
        x.fillStyle = g; x.fillRect(0, 0, W, H);
      }
      x.filter = 'none';
      grain(x, W, H, 0.2, o.seed + 3);
    };
  }
  function aurora() {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      x.fillStyle = '#06070D'; x.fillRect(0, 0, W, H);
      x.filter = `blur(${W * 0.04}px)`;
      const cols = ['#0A7A5C', accent, '#4D7CFF', '#7C5CFF', '#1B3FD8'];
      for (let i = 0; i < 7; i++) {
        const y = H * (0.2 + i * 0.1);
        const g = x.createLinearGradient(0, y - H * 0.06, 0, y + H * 0.06);
        const c = pick(rnd, cols);
        g.addColorStop(0, A(c, 0));
        g.addColorStop(0.5, A(c, 0.5 + rnd() * 0.3));
        g.addColorStop(1, A(c, 0));
        x.fillStyle = g;
        x.fillRect(0, y - H * 0.06, W, H * 0.12);
      }
      x.filter = 'none';
      grain(x, W, H, 0.15, o.seed + 1);
    };
  }

  add('grad-sunset', '日落', '渐变', gradDiag('#FF9A5A', '#FF4D26', '#2B1B4D'));
  add('grad-ocean', '深海', '渐变', gradDiag('#0A2A4D', '#16B8A6', '#06203A'));
  add('grad-acid', '酸性', '渐变', gradDiag('#C6FF2E', '#0B0B09', '#7C5CFF'));
  add('grad-dusk', '暮色', '渐变', gradDiag('#FF8A5C', '#B8452F', '#1B2740'));
  add('grad-mono', '墨韵', '渐变', gradDiag('#F2F0E8', '#9A9A92', '#14140F'));
  add('grad-nordic', '北欧', '渐变', gradDiag('#F4F4F2', '#C9D6DF', '#52616B'));
  add('grad-berry', '莓果', '渐变', gradDiag('#FF4D6D', '#7C1E3C', '#1A0B18'));
  add('grad-forest', '森林', '渐变', gradDiag('#2D6A4F', '#1B4332', '#081C15'));
  add('grad-sky', '晴空', '渐变', gradDiag('#4D7CFF', '#A8C0FF', '#F4F4F2'));
  add('grad-lava', '熔岩', '渐变', gradDiag('#1A0B0B', '#D93A2B', '#FFB347'));

  add('rad-bloom', '柔光', '渐变', gradRad('#FFFDF4', '#FF4D26'));
  add('rad-night', '夜核', '渐变', gradRad('#E9EFFF', '#070B18'));
  add('rad-neon', '霓虹', '渐变', gradRad('#C6FF2E', '#0B0B09'));
  add('rad-copper', '铜火', '渐变', gradRad('#FFD7A8', '#7A2B1A'));
  add('rad-ice', '冰核', '渐变', gradRad('#EAF6FF', '#0A2A4D'));
  add('rad-rose', '玫瑰', '渐变', gradRad('#FFE4EC', '#7C1E3C'));
  add('rad-emerald', '翡翠', '渐变', gradRad('#DFF7EC', '#0B3D2E'));
  add('rad-sand', '沙丘', '渐变', gradRad('#FFF3D6', '#8A6A2B'));
  add('rad-plum', '李子', '渐变', gradRad('#F0DFF7', '#3D1B4D'));
  add('rad-graphite', '石墨', '渐变', gradRad('#F4F4F2', '#14140F'));

  add('mesh-01', '弥散场', '渐变', gradMesh('#0B0B0C', ['#FF4D26', '#7C5CFF', '#16B8A6', '#C6FF2E']));
  add('mesh-02', '柔雾', '渐变', gradMesh('#F2F0E8', ['#FFB7A8', '#A8C0FF', '#C6FF2E', '#FF4D26']));
  add('mesh-03', '暗潮', '渐变', gradMesh('#070B18', ['#4D7CFF', '#7C5CFF', '#16B8A6']));
  add('mesh-04', '暖砂', '渐变', gradMesh('#F6F3EA', ['#FF9A5A', '#D93A2B', '#FFD7A8']));
  add('mesh-05', '冷杉', '渐变', gradMesh('#081C15', ['#2D6A4F', '#16B8A6', '#95D5B2']));
  add('mesh-06', '莓雾', '渐变', gradMesh('#1A0B18', ['#FF4D6D', '#7C1E3C', '#FFB7C5']));

  add('aurora-01', '极光', '渐变', aurora());

  /* ============ 02 几何 / GEOMETRY ============ */
  function gridLines(gap, thick, color, bg) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.strokeStyle = color; x.lineWidth = thick;
      for (let gx = -H; gx < W + H; gx += gap) {
        x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx + H, H); x.stroke();
      }
      for (let gx = -H; gx < W + H; gx += gap) {
        x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx - H, H); x.stroke();
      }
      grain(x, W, H, 0.12, o.seed);
    };
  }
  function dots(step, r, color, bg) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.fillStyle = color;
      for (let gy = -r; gy < H + r; gy += step) {
        for (let gx = -r; gx < W + r; gx += step) {
          x.beginPath(); x.arc(gx + (Math.floor(gy / step) % 2 ? step / 2 : 0), gy, r, 0, TAU); x.fill();
        }
      }
    };
  }
  function circles(color, bg) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.strokeStyle = color;
      for (let i = 0; i < 40; i++) {
        const cx = rnd() * W, cy = rnd() * H, r = W * (0.02 + rnd() * 0.2);
        x.lineWidth = 1 + rnd() * 2;
        x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
      }
    };
  }
  function triangles(color, bg) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 28; i++) {
        const cx = rnd() * W, cy = rnd() * H, r = W * (0.06 + rnd() * 0.2);
        const a0 = rnd() * TAU;
        x.fillStyle = rnd() > 0.5 ? color : A(color, 0.35);
        x.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = a0 + k * (TAU / 3);
          k === 0 ? x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        x.closePath(); x.fill();
      }
    };
  }
  function halftoneDots(step, color, bg) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      for (let gy = 0; gy < H; gy += step) {
        for (let gx = 0; gx < W; gx += step) {
          const d = Math.sqrt((gx - W / 2) ** 2 + (gy - H / 2) ** 2) / (Math.max(W, H) / 2);
          const r = step * 0.5 * (1 - Math.min(1, d));
          if (r < 0.5) continue;
          x.fillStyle = color;
          x.beginPath(); x.arc(gx, gy, r, 0, TAU); x.fill();
        }
      }
    };
  }
  function maze(color, bg) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.strokeStyle = color; x.lineWidth = 2;
      const cell = W / 14;
      for (let r = 0; r < H / cell; r++) {
        for (let c = 0; c < 14; c++) {
          const gx = c * cell, gy = r * cell;
          x.beginPath();
          if (rnd() > 0.5) { x.moveTo(gx, gy); x.lineTo(gx + cell, gy); }
          if (rnd() > 0.5) { x.moveTo(gx, gy); x.lineTo(gx, gy + cell); }
          x.stroke();
        }
      }
    };
  }

  add('geo-diag', '斜纹', '几何', gridLines(60, 3, 'rgba(20,20,20,.35)', '#F2F0E8'));
  add('geo-diag-dark', '暗斜纹', '几何', gridLines(44, 3, 'rgba(240,240,240,.22)', '#0B0B0C'));
  add('geo-dots', '圆点', '几何', dots(40, 5, '#14140F', '#F2F0E8'));
  add('geo-dots-dark', '暗圆点', '几何', dots(34, 4, 'rgba(240,240,240,.6)', '#0B0B0C'));
  add('geo-circles', '同心', '几何', circles('rgba(20,20,20,.4)', '#F2F0E8'));
  add('geo-circles-dark', '暗同心', '几何', circles('rgba(240,240,240,.25)', '#0B0B0C'));
  add('geo-tri', '三角', '几何', triangles('#14140F', '#F2F0E8'));
  add('geo-halftone', '半调', '几何', halftoneDots(26, '#14140F', '#F2F0E8'));
  add('geo-halftone-dark', '暗半调', '几何', halftoneDots(24, '#F2F0E8', '#0B0B0C'));
  add('geo-maze', '迷宫', '几何', maze('rgba(20,20,20,.5)', '#F2F0E8'));
  add('geo-maze-dark', '暗迷宫', '几何', maze('rgba(240,240,240,.2)', '#0B0B0C'));

  /* ============ 03 流体 / FLUID ============ */
  function silk(accentMode) {
    return (x, rnd, o) => {
      const { W, H, accent, ink, paper } = o;
      x.fillStyle = paper; x.fillRect(0, 0, W, H);
      x.filter = `blur(${W * 0.012}px)`;
      for (let i = 0; i < 46; i++) {
        const cx = (i / 46) * W + (rnd() - 0.5) * W * 0.08;
        const bw = W * (0.008 + rnd() * 0.05);
        const wob = (rnd() - 0.5) * W * 0.55;
        const tone = rnd();
        x.fillStyle = tone > 0.72 ? A(accent, 0.2) : tone > 0.45 ? A(ink, 0.24) : 'rgba(255,255,252,.85)';
        x.beginPath();
        x.moveTo(cx - bw, -20);
        x.bezierCurveTo(cx - bw + wob, H * 0.3, cx - bw - wob, H * 0.7, cx - bw + wob * 0.4, H + 20);
        x.lineTo(cx + bw + wob * 0.4, H + 20);
        x.bezierCurveTo(cx + bw - wob, H * 0.7, cx + bw + wob, H * 0.3, cx + bw, -20);
        x.closePath(); x.fill();
      }
      x.filter = 'none';
      grain(x, W, H, 0.12, o.seed + 5);
    };
  }
  function blobs(color, bg) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.filter = `blur(${W * 0.06}px)`;
      for (let i = 0; i < 10; i++) {
        x.fillStyle = A(color, 0.2 + rnd() * 0.4);
        x.beginPath();
        const cx = rnd() * W, cy = rnd() * H, r = W * (0.1 + rnd() * 0.3);
        x.arc(cx, cy, r, 0, TAU); x.fill();
      }
      x.filter = 'none';
    };
  }
  function smoke() {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = '#0B0B0C'; x.fillRect(0, 0, W, H);
      x.filter = `blur(${W * 0.05}px)`;
      for (let i = 0; i < 30; i++) {
        const cx = rnd() * W, cy = rnd() * H, r = W * (0.04 + rnd() * 0.2);
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, 'rgba(240,240,240,.28)'); g.addColorStop(1, 'rgba(240,240,240,0)');
        x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      x.filter = 'none';
    };
  }

  add('fluid-silk', '丝流', '流体', silk());
  add('fluid-silk-dark', '暗丝流', '流体', (x, rnd, o) => {
    o = Object.assign({}, o, { paper: '#0B0B0C', ink: '#F2F0E8' }); silk()(x, rnd, o);
  });
  add('fluid-blob', '融球', '流体', blobs('#FF4D26', '#F2F0E8'));
  add('fluid-blob-dark', '暗融球', '流体', blobs('#C6FF2E', '#0B0B0C'));
  add('fluid-smoke', '烟雾', '流体', smoke());
  add('fluid-ink', '水墨', '流体', (x, rnd, o) => {
    o = Object.assign({}, o, { paper: '#F6F3EA' }); blobs('#14140F', '#F6F3EA')(x, rnd, o);
  });

  /* ============ 04 纹理 / TEXTURE ============ */
  function paper(seed, dark) {
    return (x, rnd, o) => {
      const { W, H } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      grain(x, W, H, 0.5, seed);
      x.strokeStyle = dark ? 'rgba(240,240,240,.1)' : 'rgba(20,20,20,.12)';
      x.lineWidth = 1;
      for (let i = 0; i < 24; i++) {
        const y = rnd() * H;
        x.beginPath(); x.moveTo(0, y); x.lineTo(W, y + (rnd() - 0.5) * 8); x.stroke();
      }
    };
  }
  function noise(color, bg, amt) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const img = x.createImageData(W, H);
      const r = GF.rng(o.seed);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = r() * 255;
        img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
      }
      x.putImageData(img, 0, 0);
    };
  }
  function wood(seed) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = '#C89B6A'; x.fillRect(0, 0, W, H);
      x.strokeStyle = 'rgba(90,60,30,.4)';
      for (let i = 0; i < 40; i++) {
        const y = rnd() * H;
        x.lineWidth = 1 + rnd() * 2;
        x.beginPath();
        x.moveTo(0, y);
        x.bezierCurveTo(W * 0.3, y + (rnd() - 0.5) * 60, W * 0.7, y + (rnd() - 0.5) * 60, W, y);
        x.stroke();
      }
      grain(x, W, H, 0.2, seed);
    };
  }
  function marble(seed, tint) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = tint; x.fillRect(0, 0, W, H);
      const r = GF.rng(seed);
      x.filter = `blur(${W * 0.02}px)`;
      for (let i = 0; i < 18; i++) {
        const cx = r() * W;
        const bw = W * (0.02 + r() * 0.06);
        x.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.4)' : 'rgba(40,40,40,.35)';
        x.beginPath();
        x.moveTo(cx - bw, -20);
        x.bezierCurveTo(cx - bw + r() * W * 0.3, H * 0.3, cx - bw - r() * W * 0.3, H * 0.7, cx - bw, H + 20);
        x.lineTo(cx + bw, H + 20);
        x.bezierCurveTo(cx + bw - r() * W * 0.3, H * 0.7, cx + bw + r() * W * 0.3, H * 0.3, cx + bw, -20);
        x.closePath(); x.fill();
      }
      x.filter = 'none';
    };
  }
  function grid2(seed) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = '#F2F0E8'; x.fillRect(0, 0, W, H);
      x.strokeStyle = 'rgba(20,20,20,.14)'; x.lineWidth = 1;
      const g = W / 12;
      for (let i = 0; i <= 12; i++) {
        x.beginPath(); x.moveTo(i * g, 0); x.lineTo(i * g, H); x.stroke();
      }
      for (let i = 0; i <= 16; i++) {
        x.beginPath(); x.moveTo(0, i * g); x.lineTo(W, i * g); x.stroke();
      }
    };
  }

  add('tex-paper', '宣纸', '纹理', paper(1));
  add('tex-paper-dark', '暗纸', '纹理', paper(2, true));
  add('tex-noise', '噪点', '纹理', noise());
  add('tex-noise-dark', '暗噪点', '纹理', noise());
  add('tex-wood', '木纹', '纹理', wood(7));
  add('tex-marble', '大理石', '纹理', marble(11, '#EAE6DE'));
  add('tex-marble-dark', '黑石', '纹理', marble(13, '#2A2A2A'));
  add('tex-grid', '方格', '纹理', grid2(3));
  add('tex-rice', '米纹', '纹理', paper(5));

  /* ============ 05 条纹 / STRIPES ============ */
  function stripes(angle, colors) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.save();
      x.translate(W / 2, H / 2);
      x.rotate(angle);
      const bw = Math.max(W, H) * 0.09;
      const n = Math.ceil(Math.max(W, H) / bw) + 1;
      for (let i = -n; i < n; i++) {
        x.fillStyle = colors[i % colors.length];
        x.fillRect(i * bw, -H * 2, bw, H * 4);
      }
      x.restore();
      grain(x, W, H, 0.1, o.seed);
    };
  }
  add('stripe-01', '斜纹条', '条纹', stripes(-0.32, ['#14140F', '#F2F0E8', '#FF4D26']));
  add('stripe-02', '暖条', '条纹', stripes(-0.32, ['#D93A2B', '#F6F3EA', '#14140F']));
  add('stripe-03', '荧光条', '条纹', stripes(-0.2, ['#C6FF2E', '#0B0B09', '#7C5CFF']));
  add('stripe-04', '蓝白条', '条纹', stripes(-0.2, ['#1B3FD8', '#F4F4F2', '#14140F']));
  add('stripe-05', '竖条', '条纹', stripes(0, ['#14140F', '#F2F0E8', '#9A9A92']));
  add('stripe-06', '横条', '条纹', stripes(Math.PI / 2, ['#F4F4F2', '#14140F', '#FF4D26']));

  /* ============ 06 网格 / GRID ============ */
  function gridArt(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      const fg = dark ? 'rgba(240,240,240,.25)' : 'rgba(20,20,20,.25)';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const g = W / 12;
      x.strokeStyle = fg; x.lineWidth = 1;
      for (let i = 0; i <= 12; i++) { x.beginPath(); x.moveTo(i * g, 0); x.lineTo(i * g, H); x.stroke(); }
      for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(0, i * g); x.lineTo(W, i * g); x.stroke(); }
      // 随机高亮块
      x.fillStyle = A(accent, 0.9);
      for (let i = 0; i < 6; i++) {
        const cx = Math.floor(rnd() * 12) * g, cy = Math.floor(rnd() * 16) * g;
        const w = Math.floor(rnd() * 3 + 1) * g, h = Math.floor(rnd() * 3 + 1) * g;
        x.fillRect(cx, cy, w, h);
      }
    };
  }
  add('grid-art', '结构网格', '网格', gridArt(false));
  add('grid-art-dark', '暗结构网格', '网格', gridArt(true));

  /* ============ 07 光效 / LIGHT ============ */
  function bokeh(color) {
    return (x, rnd, o) => {
      const { W, H, accent, paper } = o;
      x.fillStyle = '#06060A'; x.fillRect(0, 0, W, H);
      x.filter = `blur(${W * 0.02}px)`;
      for (let i = 0; i < 30; i++) {
        const cx = W * 0.3 + rnd() * W * 0.7, cy = H * (0.2 + rnd() * 0.65);
        const rad = W * (0.02 + rnd() * 0.14);
        const col = i % 3 === 0 ? accent : paper;
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, A(col, 0.5 + rnd() * 0.4));
        g.addColorStop(0.72, A(col, 0.18));
        g.addColorStop(1, A(col, 0));
        x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      x.filter = 'none';
      grain(x, W, H, 0.16, o.seed + 4);
    };
  }
  function lens() {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      x.fillStyle = '#0B0B0C'; x.fillRect(0, 0, W, H);
      const g = x.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, A(accent, 0.9)); g.addColorStop(0.4, A(accent, 0.3)); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.strokeStyle = A(accent, 0.3); x.lineWidth = 1;
      for (let i = 0; i < 10; i++) { x.beginPath(); x.arc(W / 2, H / 2, (i + 1) * W * 0.06, 0, TAU); x.stroke(); }
    };
  }
  function rays() {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      x.fillStyle = '#0B0B0C'; x.fillRect(0, 0, W, H);
      const cx = rnd() * W, cy = rnd() * H * 0.4;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * TAU;
        const g = x.createLinearGradient(cx, cy, cx + Math.cos(a) * W, cy + Math.sin(a) * W);
        g.addColorStop(0, A(accent, 0.5)); g.addColorStop(1, A(accent, 0));
        x.strokeStyle = g; x.lineWidth = 3;
        x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * W, cy + Math.sin(a) * W); x.stroke();
      }
    };
  }
  add('light-bokeh', '光斑', '光效', bokeh('#F2F0E8'));
  add('light-lens', '透镜', '光效', lens());
  add('light-rays', '光束', '光效', rays());

  /* ============ 08 条纹瓦 / WAVE ============ */
  function waves(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      const fg = dark ? A(accent, 0.8) : 'rgba(20,20,20,.6)';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.strokeStyle = fg;
      for (let i = 0; i < 26; i++) {
        const y = H * (i / 26);
        x.lineWidth = 1.5 + Math.sin(i) * 1;
        x.beginPath();
        for (let px = 0; px <= W; px += 8) {
          const py = y + Math.sin(px / W * TAU * 2 + i * 0.6) * H * 0.03;
          px === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
        }
        x.stroke();
      }
    };
  }
  function contour(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const cx = W * (0.35 + rnd() * 0.3), cy = H * (0.35 + rnd() * 0.3);
      x.strokeStyle = dark ? A(accent, 0.5) : 'rgba(20,20,20,.4)';
      for (let i = 0; i < 32; i++) {
        const rad = (i + 1) * Math.min(W, H) * 0.028;
        x.lineWidth = i % 5 === 0 ? 2 : 1;
        x.beginPath();
        for (let a = 0; a <= 64; a++) {
          const t = (a / 64) * TAU;
          const wob = 1 + Math.sin(t * 3 + i * 0.5) * 0.12 + Math.sin(t * 7 + i) * 0.05;
          const px = cx + Math.cos(t) * rad * wob * 1.15;
          const py = cy + Math.sin(t) * rad * wob * 0.92;
          a === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
        }
        x.closePath(); x.stroke();
      }
    };
  }
  add('wave-01', '波纹', '波线', waves(false));
  add('wave-02', '暗波纹', '波线', waves(true));
  add('wave-contour', '等高线', '波线', contour(false));
  add('wave-contour-dark', '暗等高线', '波线', contour(true));

  /* ============ 09 字符 / TYPE ============ */
  function typography(char, bg, fg) {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.fillStyle = fg;
      const chars = '格律GRIDFORM字级排印版式';
      for (let i = 0; i < 40; i++) {
        const ch = chars[Math.floor(rnd() * chars.length)];
        const size = W * (0.04 + rnd() * 0.2);
        x.font = GF.fontStr(size, rnd() > 0.5 ? 700 : 400, rnd() > 0.5 ? GF.F.disp : GF.F.sans);
        x.globalAlpha = 0.15 + rnd() * 0.5;
        x.fillText(ch, rnd() * W, rnd() * H);
      }
      x.globalAlpha = 1;
    };
  }
  add('type-grid', '字阵', '字符', typography('格', '#F2F0E8', '#14140F'));
  add('type-grid-dark', '暗字阵', '字符', typography('律', '#0B0B0C', '#F2F0E8'));

  /* ============ 10 像素 / PIXEL ============ */
  function pixels(seed, dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const r = GF.rng(seed);
      const cell = W / 24;
      const cols = dark ? ['#F2F0E8', accent, '#4D7CFF'] : ['#14140F', accent, '#9A9A92'];
      for (let cy = 0; cy < H / cell; cy++) {
        for (let cx = 0; cx < 24; cx++) {
          x.fillStyle = A(pick(r, cols), 0.1 + r() * 0.8);
          x.fillRect(cx * cell, cy * cell, cell, cell);
        }
      }
    };
  }
  add('pixel-01', '像素', '像素', pixels(21));
  add('pixel-02', '暗像素', '像素', pixels(22, true));

  /* ============ 11 抽象 / ABSTRACT ============ */
  function brush(seed, dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const r = GF.rng(seed);
      for (let i = 0; i < 26; i++) {
        const col = pick(r, [accent, dark ? '#F2F0E8' : '#14140F', '#7C5CFF', '#16B8A6']);
        x.fillStyle = A(col, 0.3 + r() * 0.5);
        x.beginPath();
        const sx = r() * W, sy = r() * H;
        x.moveTo(sx, sy);
        for (let k = 0; k < 8; k++) x.lineTo(sx + (r() - 0.5) * W * 0.4, sy + (r() - 0.5) * H * 0.4);
        x.lineWidth = W * (0.01 + r() * 0.04);
        x.strokeStyle = A(col, 0.3 + r() * 0.4);
        x.stroke();
      }
    };
  }
  add('abstract-brush', '笔触', '抽象', brush(31));
  add('abstract-brush-dark', '暗笔触', '抽象', brush(32, true));

  /* ============ 12 星云 / COSMIC ============ */
  function cosmos() {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      x.fillStyle = '#050510'; x.fillRect(0, 0, W, H);
      x.filter = `blur(${W * 0.03}px)`;
      for (let i = 0; i < 24; i++) {
        const cx = rnd() * W, cy = rnd() * H, rad = W * (0.04 + rnd() * 0.18);
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, A(pick(rnd, [accent, '#7C5CFF', '#4D7CFF', '#16B8A6']), 0.5));
        g.addColorStop(1, A('#000000', 0));
        x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      x.filter = 'none';
      for (let i = 0; i < 120; i++) {
        x.fillStyle = 'rgba(255,255,255,.8)';
        x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2);
      }
    };
  }
  add('cosmos-01', '星云', '宇宙', cosmos());

  /* ============ 13 波形线条 / SINE ============ */
  function sine(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const r = GF.rng(o.seed);
      const cols = dark ? ['#F2F0E8', accent, '#4D7CFF'] : ['#14140F', accent, '#16B8A6'];
      for (let i = 0; i < 20; i++) {
        const baseY = H * (0.1 + i * 0.04);
        const amp = H * (0.02 + r() * 0.05);
        const freq = 1 + r() * 4;
        x.strokeStyle = A(pick(r, cols), 0.5 + r() * 0.4);
        x.lineWidth = 1 + r() * 2;
        x.beginPath();
        for (let px = 0; px <= W; px += 4) {
          const py = baseY + Math.sin(px / W * TAU * freq + i) * amp;
          px === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
        }
        x.stroke();
      }
    };
  }
  add('sine-01', '正弦波', '波形', sine(false));
  add('sine-02', '暗正弦波', '波形', sine(true));

  /* ============ 14 网格波纹 / RIPPLES ============ */
  function ripple(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const cx = W * (0.3 + rnd() * 0.4), cy = H * (0.3 + rnd() * 0.4);
      x.strokeStyle = dark ? A(accent, 0.5) : 'rgba(20,20,20,.4)';
      for (let i = 0; i < 28; i++) {
        const rad = (i + 1) * W * 0.04;
        x.lineWidth = i % 4 === 0 ? 2 : 0.8;
        x.beginPath();
        x.arc(cx, cy, rad, 0, TAU);
        x.stroke();
      }
    };
  }
  add('ripple-01', '涟漪', '波纹', ripple(false));
  add('ripple-02', '暗涟漪', '波纹', ripple(true));

  /* ============ 15 蜂巢 / HEX ============ */
  function hexagon(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const s = W / 12;
      const h = s * Math.sqrt(3) / 2;
      const r = GF.rng(o.seed);
      for (let row = -1; row < H / h + 1; row++) {
        for (let col = -1; col < 14; col++) {
          const cx = col * s * 1.5 + (row % 2 ? s * 0.75 : 0);
          const cy = row * h;
          x.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = Math.PI / 6 + k * TAU / 6;
            const px = cx + Math.cos(a) * s * 0.5, py = cy + Math.sin(a) * s * 0.5;
            k === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
          }
          x.closePath();
          if (r() > 0.5) { x.fillStyle = dark ? A(accent, 0.5) : 'rgba(20,20,20,.5)'; x.fill(); }
          else { x.strokeStyle = dark ? 'rgba(240,240,240,.2)' : 'rgba(20,20,20,.2)'; x.lineWidth = 1; x.stroke(); }
        }
      }
    };
  }
  add('hex-01', '蜂巢', '几何', hexagon(false));
  add('hex-02', '暗蜂巢', '几何', hexagon(true));

  /* ============ 16 星形 / STARS ============ */
  function starfield() {
    return (x, rnd, o) => {
      const { W, H } = o;
      x.fillStyle = '#06060F'; x.fillRect(0, 0, W, H);
      const r = GF.rng(o.seed);
      for (let i = 0; i < 200; i++) {
        x.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`;
        const sx = r() * W, sy = r() * H, sr = r() * 1.8;
        x.beginPath(); x.arc(sx, sy, sr, 0, TAU); x.fill();
      }
      // 大星
      for (let i = 0; i < 12; i++) {
        const sx = r() * W, sy = r() * H, sr = 3 + r() * 6;
        x.strokeStyle = 'rgba(255,255,255,.6)';
        x.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = -Math.PI / 2 + k * TAU / 10;
          const rr = k % 2 === 0 ? sr : sr * 0.4;
          const px = sx + Math.cos(a) * rr, py = sy + Math.sin(a) * rr;
          k === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
        }
        x.closePath(); x.fill();
      }
    };
  }
  add('star-01', '星空', '宇宙', starfield());

  /* ============ 17 渐隐框 / FADE ============ */
  function fades() {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      x.fillStyle = '#F2F0E8'; x.fillRect(0, 0, W, H);
      const cols = [accent, '#14140F', '#16B8A6', '#7C5CFF'];
      for (let i = 0; i < 12; i++) {
        const cx = rnd() * W, cy = rnd() * H, rad = W * (0.1 + rnd() * 0.25);
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, A(pick(rnd, cols), 0.7));
        g.addColorStop(1, A(pick(rnd, cols), 0));
        x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      grain(x, W, H, 0.1, o.seed);
    };
  }
  add('fade-01', '柔化', '渐变', fades());

  /* ============ 18 螺旋 / SPIRAL ============ */
  function spiral(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.strokeStyle = dark ? accent : '#14140F';
      const cx = W / 2, cy = H / 2;
      for (let i = 0; i < 6; i++) {
        const a0 = rnd() * TAU;
        x.lineWidth = 1 + i * 0.4;
        x.beginPath();
        for (let t = 0; t <= TAU * 3; t += 0.05) {
          const rad = t / (TAU * 3) * Math.min(W, H) * 0.45;
          const px = cx + Math.cos(t + a0) * rad, py = cy + Math.sin(t + a0) * rad;
          t === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
        }
        x.stroke();
      }
    };
  }
  add('spiral-01', '螺旋', '几何', spiral(false));
  add('spiral-02', '暗螺旋', '几何', spiral(true));

  /* ============ 19 网格波纹 / CROSSHATCH ============ */
  function crosshatch(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      x.strokeStyle = dark ? A(accent, 0.4) : 'rgba(20,20,20,.35)';
      x.lineWidth = 1;
      const g = W / 18;
      for (let i = -20; i < 40; i++) {
        x.beginPath(); x.moveTo(i * g, 0); x.lineTo(i * g + H, H); x.stroke();
        x.beginPath(); x.moveTo(i * g, 0); x.lineTo(i * g - H, H); x.stroke();
      }
    };
  }
  add('hatch-01', '交叉线', '几何', crosshatch(false));
  add('hatch-02', '暗交叉线', '几何', crosshatch(true));

  /* ============ 20 网格拼贴 / COLLAGE ============ */
  function collage(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const r = GF.rng(o.seed);
      const cols = dark ? ['#F2F0E8', accent, '#4D7CFF', '#7C5CFF'] : ['#14140F', accent, '#16B8A6', '#9A9A92'];
      for (let i = 0; i < 30; i++) {
        const cw = W * (0.1 + r() * 0.3), ch = H * (0.08 + r() * 0.25);
        const cx = r() * W, cy = r() * H;
        x.fillStyle = A(pick(r, cols), 0.4 + r() * 0.5);
        if (r() > 0.5) x.fillRect(cx, cy, cw, ch);
        else { x.beginPath(); x.arc(cx, cy, cw * 0.5, 0, TAU); x.fill(); }
      }
    };
  }
  add('collage-01', '拼贴', '抽象', collage(false));
  add('collage-02', '暗拼贴', '抽象', collage(true));

  /* ============ 21 山水 / LANDSCAPE ============ */
  function mountains(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const r = GF.rng(o.seed);
      const layers = dark
        ? ['rgba(240,240,240,.15)', A(accent, 0.35), 'rgba(240,240,240,.5)']
        : ['rgba(20,20,20,.15)', 'rgba(20,20,20,.4)', 'rgba(20,20,20,.7)'];
      layers.forEach((col, li) => {
        x.fillStyle = col;
        x.beginPath();
        x.moveTo(0, H);
        const baseY = H * (0.4 + li * 0.2);
        for (let px = 0; px <= W; px += 8) {
          const py = baseY - Math.abs(Math.sin(px / W * TAU * (1 + li) + li)) * H * 0.2 - (r() - 0.5) * H * 0.05;
          x.lineTo(px, py);
        }
        x.lineTo(W, H); x.closePath(); x.fill();
      });
    };
  }
  add('land-mountain', '山峦', '风景', mountains(false));
  add('land-mountain-dark', '暗山峦', '风景', mountains(true));

  /* ============ 22 网格星点 / GRIDSTAR ============ */
  function gridStar(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const g = W / 10;
      x.strokeStyle = dark ? 'rgba(240,240,240,.15)' : 'rgba(20,20,20,.15)';
      x.lineWidth = 1;
      for (let i = 0; i <= 10; i++) { x.beginPath(); x.moveTo(i * g, 0); x.lineTo(i * g, H); x.stroke(); x.beginPath(); x.moveTo(0, i * g); x.lineTo(W, i * g); x.stroke(); }
      x.fillStyle = accent;
      const pts = [];
      for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) if (GF.rng(o.seed + i * 10 + j)() > 0.8) pts.push([i * g + g / 2, j * g + g / 2]);
      pts.forEach(([px, py]) => { x.beginPath(); x.arc(px, py, 3, 0, TAU); x.fill(); });
    };
  }
  add('gridstar-01', '星点网格', '几何', gridStar(false));
  add('gridstar-02', '暗星点网格', '几何', gridStar(true));

  /* ============ 23 渐隐线 / LINEFADE ============ */
  function lineFade(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const r = GF.rng(o.seed);
      for (let i = 0; i < 40; i++) {
        const y0 = r() * H;
        const g = x.createLinearGradient(0, y0, W, y0);
        const col = dark ? accent : '#14140F';
        g.addColorStop(0, A(col, 0)); g.addColorStop(0.5, A(col, 0.5)); g.addColorStop(1, A(col, 0));
        x.strokeStyle = g;
        x.lineWidth = 1 + r() * 2;
        x.beginPath(); x.moveTo(0, y0); x.lineTo(W, y0 + (r() - 0.5) * 60); x.stroke();
      }
    };
  }
  add('linefade-01', '渐隐线', '波线', lineFade(false));
  add('linefade-02', '暗渐隐线', '波线', lineFade(true));

  /* ============ 24 网格砖 / BRICK ============ */
  function brick(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const bw = W / 8, bh = H / 20;
      x.strokeStyle = dark ? 'rgba(240,240,240,.15)' : 'rgba(20,20,20,.2)';
      x.lineWidth = 1;
      for (let row = 0; row < 20; row++) {
        const off = row % 2 ? bw / 2 : 0;
        for (let col = -1; col < 9; col++) {
          x.strokeRect(col * bw + off, row * bh, bw, bh);
        }
      }
    };
  }
  add('brick-01', '砖墙', '几何', brick(false));
  add('brick-02', '暗砖墙', '几何', brick(true));

  /* ============ 25 方块渐变 / CHECKER ============ */
  function checker(dark) {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      const bg = dark ? '#0B0B0C' : '#F2F0E8';
      x.fillStyle = bg; x.fillRect(0, 0, W, H);
      const n = 12, cell = W / n;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if ((r + c) % 2 === 0) continue;
          const t = (r + c) / (n * 2);
          x.fillStyle = A(accent, 0.1 + t * 0.5);
          x.fillRect(c * cell, r * cell, cell, cell);
        }
      }
    };
  }
  add('checker-01', '棋盘', '几何', checker(false));
  add('checker-02', '暗棋盘', '几何', checker(true));

  /* ============ 26 柔焦光斑 / GLOW ============ */
  function glow() {
    return (x, rnd, o) => {
      const { W, H, accent } = o;
      x.fillStyle = '#0B0B0C'; x.fillRect(0, 0, W, H);
      const r = GF.rng(o.seed);
      x.filter = `blur(${W * 0.04}px)`;
      for (let i = 0; i < 16; i++) {
        const cx = r() * W, cy = r() * H, rad = W * (0.05 + r() * 0.2);
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, A(pick(r, [accent, '#4D7CFF', '#7C5CFF']), 0.7));
        g.addColorStop(1, A('#000000', 0));
        x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      x.filter = 'none';
    };
  }
  add('glow-01', '辉光', '光效', glow());

  /* ============ 导出 ============ */
  GF.MATERIALS = M;
  GF.MAT_CATS = Array.from(new Set(M.map((m) => m.cat)));
  GF.materialById = function (id, seed, W, H) {
    const m = M.find((x) => x.id === id);
    if (!m) return null;
    W = W || 900; H = H || 1200;
    const cv = GF.mk(W, H);
    const x = cv.getContext('2d');
    const o = { W, H, seed, accent: '#FF4D26', ink: '#0B0B0C', paper: '#F2F0E8' };
    try { m.draw(x, GF.rng(seed || 1), o); } catch (e) { console.warn(e); }
    return cv;
  };
})();
