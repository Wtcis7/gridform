/* ============================================================
   app.js — 状态、渲染、自由排版、保存与导出
   ============================================================ */
(function () {
  const GF = window.GF;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const RATIO = { p: [1000, 1414], s: [1000, 1000], l: [1414, 1000] };
  const LAYERS = ['img', 'title', 'sub', 'meta'];
  const STORE_KEY = 'gf_layouts_v2';
  const PREFS_KEY = 'gf_prefs_v1';
  const LAYER_CN = { img: '主图', title: '标题', sub: '副标', meta: '注释' };

  /* ---------------- 字体 ---------------- */
  const FONT_DEFS = {
    archivo: { label: 'Archivo Black', family: GF.F.disp, weight: 400 },
    grotesk: { label: 'Space Grotesk', family: GF.F.sans, weight: 700 },
    hei: { label: '思源黑体 / 苹方', family: GF.F.cn, weight: 800 },
    song: { label: '宋体 / 明朝', family: '"Songti SC","STSong","SimSun","Noto Serif SC",serif', weight: 700 },
    kai: { label: '楷体', family: '"Kaiti SC","STKaiti","KaiTi",serif', weight: 600 },
    mono: { label: 'JetBrains Mono', family: GF.F.mono, weight: 500 },
  };
  const FONT_OPTS = [
    { id: 'auto', label: '自动 · 跟随风格与语言' },
    { id: 'archivo', label: 'Archivo Black / 西文黑' },
    { id: 'grotesk', label: 'Space Grotesk / 几何无衬线' },
    { id: 'hei', label: '思源黑体 / 苹方' },
    { id: 'song', label: '宋体 / 明朝' },
    { id: 'kai', label: '楷体' },
    { id: 'mono', label: 'JetBrains Mono / 等宽' },
  ];

  const state = {
    preset: 'swiss',
    layout: 'classic',
    ratio: 'p',
    img: null,
    imgName: '',
    imgSize: 0,
    imgRev: 0,
    // 主图操作：透明度 / 裁剪（源图归一化区域）/ 编辑滤镜
    imgOpacity: 1,
    imgCrop: null,     // { sx, sy, sw, sh } 源图归一化 0..1
    imgFilter: 'none', // none | gray | duotone | blur | invert
    imgAdj: { b: 0, c: 0, s: 1 }, // 亮度 -100..100 / 对比度 -100..100 / 饱和度 0..2
    // 图片精加工：当前生成的色块图 / 双色调图结果（canvas）
    refine: { block: null, duotone: null, dark: '#160A0A', light: '#E33A2B' },
    seed: 3,
    fx: 0.5,
    fy: 0.5,
    title: '',
    sub: '',
    meta: '',
    scale: 2,
    fmt: 'png',
    guides: false,
    dirty: { title: false, sub: false, meta: false },
    per: {},
    accent: '#FF4D26',
    paper: '#F2F2EE',
    ink: '#14140F',
    accent2: '#7C5CFF',
    altOn: false,
    fonts: { d: 'auto', b: 'auto', n: 'auto' },
    offsets: {},
    layerUI: {
      img: { vis: true, lock: false },
      title: { vis: true, lock: false },
      sub: { vis: true, lock: false },
      meta: { vis: true, lock: false },
    },
    editor: false,
    selLayer: null,
    zones: {},
    baseZones: {},
    matSeed: 11,
    pin: null,
    compare: false,
    freeLayers: [],   // 自由图层（多图/多文本/多形状，可重叠）
    freeTexts: {},    // id -> 文本内容
    freeImgs: {},     // id -> 图片对象
    focalOn: true,    // 构图焦点开关：开启时点画布取景，关闭时可平移/缩放画布
    selFree: null,    // 当前选中的自由图层 id
    view: { scale: 1, x: 0, y: 0 }, // 画布视图（平移/缩放，仅作用于预览显示）
  };

  const canvas = $('#canvas');
  let mainCtx = canvas.getContext('2d');
  let scheduled = false;
  let toastTimer;
  let titleMetrics = null;
  const imgCache = new Map();

  /* ---------------- 历史（快照式撤销） ---------------- */
  const HISTORY = { stack: [], idx: -1, limit: 80, mute: false };

  /* 快照规范化：去掉渲染过程中懒创建的默认值，避免“同一状态”被判定为不同 */
  const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
  function normOffsets(o) {
    const out = {};
    Object.keys(o || {}).forEach((k) => {
      const v = o[k] || {};
      const x = r3(v.x);
      const y = r3(v.y);
      if (x || y) out[k] = { x, y };
    });
    return out;
  }
  function normPer() {
    const out = {};
    Object.keys(state.per || {}).forEach((id) => {
      const p = GF.PRESETS.find((x) => x.id === id);
      if (!p || !p.palette) return;
      const cur = state.per[id] || {};
      const diff = {};
      ['paper', 'ink', 'accent'].forEach((k) => {
        if (cur[k] && cur[k] !== p.palette[k]) diff[k] = cur[k];
      });
      if (Object.keys(diff).length) out[id] = diff;
    });
    return out;
  }
  const PAL_KEYS = ['paper', 'ink', 'accent'];

  function snapshot() {
    return JSON.stringify({
      preset: state.preset,
      layout: state.layout,
      ratio: state.ratio,
      offsets: normOffsets(state.offsets),
      fonts: state.fonts,
      text: { title: state.title, sub: state.sub, meta: state.meta },
      per: normPer(),
      altOn: state.altOn,
      accent2: state.accent2,
      seed: state.seed,
      fx: state.fx,
      fy: state.fy,
      layerUI: state.layerUI,
      freeLayers: state.freeLayers,
      freeTexts: state.freeTexts,
      focalOn: state.focalOn,
      imgOpacity: state.imgOpacity,
      imgCrop: state.imgCrop,
      imgFilter: state.imgFilter,
      imgAdj: state.imgAdj,
    });
  }

  function pushHistory() {
    if (HISTORY.mute) return;
    const s = snapshot();
    if (HISTORY.stack[HISTORY.idx] === s) return;
    HISTORY.stack = HISTORY.stack.slice(0, HISTORY.idx + 1);
    HISTORY.stack.push(s);
    if (HISTORY.stack.length > HISTORY.limit) HISTORY.stack.shift();
    HISTORY.idx = HISTORY.stack.length - 1;
    syncHistoryUI();
  }

  /* 改动落定后再记一次：多数入口在变更前调用 pushHistory，靠这里补齐「变更后」的状态 */
  const commitHistory = debounce(() => {
    if (HISTORY.mute) return;
    const s = snapshot();
    if (HISTORY.stack[HISTORY.idx] === s) return;
    HISTORY.stack = HISTORY.stack.slice(0, HISTORY.idx + 1);
    HISTORY.stack.push(s);
    if (HISTORY.stack.length > HISTORY.limit) HISTORY.stack.shift();
    HISTORY.idx = HISTORY.stack.length - 1;
    syncHistoryUI();
  }, 340);

  function syncHistoryUI() {
    const u = $('#btnUndo');
    const r = $('#btnRedo');
    if (u) u.disabled = HISTORY.idx <= 0;
    if (r) r.disabled = HISTORY.idx >= HISTORY.stack.length - 1;
  }

  function undo() {
    if (HISTORY.idx <= 0) return;
    HISTORY.idx--;
    replay(HISTORY.stack[HISTORY.idx]);
    syncHistoryUI();
    toast('已撤销');
  }

  function redo() {
    if (HISTORY.idx >= HISTORY.stack.length - 1) return;
    HISTORY.idx++;
    replay(HISTORY.stack[HISTORY.idx]);
    syncHistoryUI();
    toast('已重做');
  }

  function replay(str) {
    let s;
    try { s = JSON.parse(str); } catch (e) { return; }
    HISTORY.mute = true;
    state.preset = s.preset;
    state.layout = s.layout;
    state.ratio = s.ratio;
    state.offsets = Object.assign(blank(), s.offsets || {});
    state.fonts = Object.assign({ d: 'auto', b: 'auto', n: 'auto' }, s.fonts || {});
    state.per = Object.assign({}, s.per || {});
    state.title = (s.text && s.text.title) || '';
    state.sub = (s.text && s.text.sub) || '';
    state.meta = (s.text && s.text.meta) || '';
    state.altOn = !!s.altOn;
    state.accent2 = s.accent2 || '#7C5CFF';
    state.seed = s.seed || 3;
    state.fx = s.fx == null ? 0.5 : s.fx;
    state.fy = s.fy == null ? 0.5 : s.fy;
    state.layerUI = Object.assign({}, state.layerUI, s.layerUI || {});
    state.freeLayers = Array.isArray(s.freeLayers) ? s.freeLayers : [];
    state.freeTexts = Object.assign({}, s.freeTexts || {});
    state.focalOn = s.focalOn == null ? true : s.focalOn;
    state.imgOpacity = s.imgOpacity == null ? 1 : s.imgOpacity;
    state.imgCrop = s.imgCrop || null;
    state.imgFilter = s.imgFilter || 'none';
    state.imgAdj = s.imgAdj || { b: 0, c: 0, s: 1 };
    state.dirty = { title: true, sub: true, meta: true };
    pullPalette(cur());
    syncAll();
    imgCache.clear();
    schedule();
    thumbsLazy();
    HISTORY.mute = false;
  }

  /* ---------------- 基础工具 ---------------- */
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 2400);
  }

  function setStatus(txt, busyState) {
    $('#statusText').textContent = txt;
    $('#navState').textContent = busyState ? 'RENDERING' : 'READY';
    $('#navDot').classList.toggle('is-busy', !!busyState);
  }

  function debounce(fn, ms) {
    let t;
    return function (...a) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, a), ms);
    };
  }

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
  const blank = () => ({ img: { x: 0, y: 0 }, title: { x: 0, y: 0 }, sub: { x: 0, y: 0 }, meta: { x: 0, y: 0 } });
  const cur = () => GF.byId(state.preset);

  function unionRect(a, b) {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  }

  /* ---------------- 调色板 ---------------- */
  function paletteFor(p) {
    /* 快照只存与默认不同的键，这里补齐缺省的纸/墨/强调色 */
    let pal = state.per[p.id];
    if (!pal) pal = state.per[p.id] = {};
    if (!pal.paper) pal.paper = p.palette.paper;
    if (!pal.ink) pal.ink = p.palette.ink;
    if (!pal.accent) pal.accent = p.palette.accent;
    return pal;
  }
  function pullPalette(p) {
    const pal = paletteFor(p);
    state.paper = pal.paper;
    state.ink = pal.ink;
    state.accent = pal.accent;
    document.documentElement.style.setProperty('--accent', pal.accent);
  }

  /* ---------------- 字体解析 ---------------- */
  function resolvedFonts(p, titleText) {
    const pv = p.fonts || { d: 'autoD', b: 'grotesk', n: 'grotesk' };
    const pick = (id, fallback, text) => {
      if (id !== 'auto') return FONT_DEFS[id] || FONT_DEFS.grotesk;
      if (fallback === 'autoD') {
        const q = GF.pickDisplay(text || '');
        return { family: q.family, weight: q.weight };
      }
      return FONT_DEFS[fallback] || FONT_DEFS.grotesk;
    };
    const d = pick(state.fonts.d, pv.d, titleText);
    const b = pick(state.fonts.b, pv.b, '');
    const n = state.fonts.n === 'auto' ? { family: b.family, weight: b.weight } : FONT_DEFS[state.fonts.n];
    return { d, b, n };
  }

  function fontSignature(f) {
    return [f.d.family, f.d.weight, f.b.family, f.n.family].join('|');
  }

  /* ---------------- 程序化照片素材 ---------------- */
  const photoCache = {};

  function grain(ctx, w, h, amt, seed) {
    const g = GF.mk(Math.max(2, w / 2), Math.max(2, h / 2));
    const gx = g.getContext('2d');
    const id = gx.createImageData(g.width, g.height);
    const r = GF.rng(seed || 9);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 190 + r() * 70;
      id.data[i] = v; id.data[i + 1] = v; id.data[i + 2] = v; id.data[i + 3] = 255;
    }
    gx.putImageData(id, 0, 0);
    ctx.save();
    ctx.globalAlpha = amt;
    ctx.globalCompositeOperation = 'overlay';
    ctx.drawImage(g, 0, 0, w, h);
    ctx.restore();
  }

  function photo(kind) {
    if (photoCache[kind]) return photoCache[kind];
    const W = 900, H = 1200;
    const cv = GF.mk(W, H);
    const x = cv.getContext('2d');
    const rnd = GF.rng(kind === 'mist' ? 91 : kind === 'bloom' ? 47 : 23);

    if (kind === 'mist') {
      const g = x.createLinearGradient(0, 0, W * 0.25, H * 0.9);
      g.addColorStop(0, '#191A16'); g.addColorStop(0.34, '#4E4F46');
      g.addColorStop(0.62, '#A9A697'); g.addColorStop(1, '#E4DCCB');
      x.fillStyle = g; x.fillRect(0, 0, W, H);

      const sun = x.createRadialGradient(W * 0.66, H * 0.36, 4, W * 0.66, H * 0.36, W * 0.72);
      sun.addColorStop(0, 'rgba(255,252,240,.95)');
      sun.addColorStop(0.14, 'rgba(255,246,224,.55)');
      sun.addColorStop(0.45, 'rgba(230,220,200,.16)');
      sun.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = sun; x.fillRect(0, 0, W, H);

      const ridges = [
        { y: H * 0.545, amp: 26, c: 'rgba(126,126,116,.55)', s: 1.2 },
        { y: H * 0.605, amp: 40, c: 'rgba(92,92,84,.66)', s: 2.6 },
        { y: H * 0.680, amp: 54, c: 'rgba(58,58,52,.80)', s: 4.1 },
        { y: H * 0.775, amp: 42, c: 'rgba(30,30,27,.92)', s: 5.7 },
        { y: H * 0.885, amp: 28, c: 'rgba(12,12,11,1)', s: 7.3 },
      ];
      x.save();
      x.filter = 'blur(3px)';
      ridges.forEach((r) => {
        x.fillStyle = r.c;
        x.beginPath();
        x.moveTo(-20, H + 20); x.lineTo(-20, r.y);
        for (let i = 0; i <= 30; i++) {
          const px = (i / 30) * (W + 40) - 20;
          const py = r.y + Math.sin(i * 0.52 + r.s) * r.amp * 0.6 +
            Math.sin(i * 0.17 + r.s * 2) * r.amp * 0.7 + (rnd() - 0.5) * r.amp * 0.35;
          x.lineTo(px, py);
        }
        x.lineTo(W + 20, H + 20); x.closePath(); x.fill();
      });
      x.restore();

      for (let i = 0; i < 5; i++) {
        const y = H * (0.50 + i * 0.075);
        const fg = x.createLinearGradient(0, y - 60, 0, y + 60);
        fg.addColorStop(0, 'rgba(240,236,226,0)');
        fg.addColorStop(0.5, `rgba(240,236,226,${0.30 + rnd() * 0.2})`);
        fg.addColorStop(1, 'rgba(240,236,226,0)');
        x.fillStyle = fg; x.fillRect(0, y - 60, W, 120);
      }
      const vg = x.createRadialGradient(W * 0.5, H * 0.5, W * 0.3, W * 0.5, H * 0.5, W * 0.95);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)');
      x.fillStyle = vg; x.fillRect(0, 0, W, H);
      grain(x, W, H, 0.16, 12);
    } else if (kind === 'bloom') {
      x.fillStyle = '#0A0A0C'; x.fillRect(0, 0, W, H);
      const g = x.createRadialGradient(W * 0.46, H * 0.42, 8, W * 0.46, H * 0.42, W * 1.05);
      g.addColorStop(0, 'rgba(255,253,244,1)'); g.addColorStop(0.16, 'rgba(232,228,214,.86)');
      g.addColorStop(0.40, 'rgba(112,110,104,.42)'); g.addColorStop(0.75, 'rgba(24,24,28,.75)');
      g.addColorStop(1, 'rgba(4,4,6,1)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);

      x.save();
      x.strokeStyle = 'rgba(8,8,10,.94)';
      x.lineCap = 'round';
      (function branch(x0, y0, ang, len, depth) {
        if (depth <= 0 || len < 5) return;
        const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
        x.lineWidth = Math.max(0.8, depth * 1.15);
        x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
        const sway = (rnd() - 0.5) * 0.34;
        branch(x1, y1, ang - 0.30 - rnd() * 0.30 + sway, len * 0.73, depth - 1);
        branch(x1, y1, ang + 0.30 + rnd() * 0.30 + sway, len * 0.72, depth - 1);
        if (rnd() > 0.72) branch(x1, y1, ang + sway * 0.5, len * 0.55, depth - 2);
      })(W * 0.5, H * 1.02, -Math.PI / 2, 150, 9);
      x.restore();

      x.fillStyle = 'rgba(6,6,8,.96)';
      x.beginPath(); x.moveTo(0, H); x.lineTo(0, H * 0.955);
      for (let i = 0; i <= 20; i++) x.lineTo((i / 20) * W, H * 0.955 + Math.sin(i * 1.3) * 12 + rnd() * 10);
      x.lineTo(W, H); x.closePath(); x.fill();

      x.save(); x.filter = 'blur(30px)';
      for (let i = 0; i < 22; i++) {
        const cx = W * 0.46 + (rnd() - 0.5) * W * 0.9, cy = H * 0.42 + (rnd() - 0.5) * H * 0.9;
        x.fillStyle = `rgba(255,255,248,${0.05 + rnd() * 0.14})`;
        x.beginPath(); x.arc(cx, cy, 20 + rnd() * 90, 0, GF.TAU); x.fill();
      }
      x.restore();
      grain(x, W, H, 0.2, 31);
    } else {
      const g = x.createLinearGradient(W * 0.1, 0, W * 0.9, H);
      g.addColorStop(0, '#1A1A18'); g.addColorStop(0.38, '#6E6C64');
      g.addColorStop(0.72, '#BDB8AC'); g.addColorStop(1, '#F2EEE4');
      x.fillStyle = g; x.fillRect(0, 0, W, H);

      const vp = { x: W * 0.58, y: H * 0.44 };
      x.save(); x.strokeStyle = 'rgba(248,246,238,.42)'; x.lineWidth = 1.2;
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * GF.TAU;
        x.beginPath();
        x.moveTo(vp.x + Math.cos(a) * 26, vp.y + Math.sin(a) * 26);
        x.lineTo(vp.x + Math.cos(a) * 1500, vp.y + Math.sin(a) * 1500);
        x.stroke();
      }
      for (let r = 50; r < 1100; r *= 1.42) {
        x.beginPath(); x.arc(vp.x, vp.y, r, 0, GF.TAU); x.stroke();
      }
      x.restore();

      x.fillStyle = 'rgba(10,10,10,.94)';
      x.fillRect(W * 0.04, H * 0.36, W * 0.19, H * 0.44);
      x.fillRect(W * 0.30, H * 0.62, W * 0.09, H * 0.30);
      x.fillStyle = 'rgba(248,246,238,.94)';
      x.fillRect(W * 0.68, H * 0.60, W * 0.26, H * 0.30);
      x.fillStyle = 'rgba(10,10,10,.72)';
      x.fillRect(W * 0.55, H * 0.14, W * 0.055, H * 0.56);
      x.strokeStyle = 'rgba(10,10,10,.8)'; x.lineWidth = 2;
      x.strokeRect(W * 0.68, H * 0.60, W * 0.26, H * 0.30);

      const tl = x.createLinearGradient(0, 0, 0, H * 0.5);
      tl.addColorStop(0, 'rgba(0,0,0,.65)'); tl.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = tl; x.fillRect(0, 0, W, H * 0.5);
      grain(x, W, H, 0.14, 7);
    }
    photoCache[kind] = cv;
    return cv;
  }

  /* ---------------- 生成素材 ----------------
     素材目录在 materials.js 里（GF.MATERIALS，100 份，按 cat 分组）。
     「换一组」= 从 100 份池里抽出一组（每组 N 份、风格各异）展示。 */
  const MAT_GROUP_SIZE = 12; // 每组展示 12 份
  let matGroup = []; // 当前展示的素材 id 列表

  function buildMatGroup() {
    const pool = GF.MATERIALS.slice();
    const cats = GF.MAT_CATS.slice();
    // 打乱池，但尽量让每组覆盖多个类别，保证「风格多样」
    const shuffled = [];
    const byCat = {};
    cats.forEach((c) => { byCat[c] = pool.filter((m) => m.cat === c); });
    // 逐类别轮询取样，先铺满多样类别
    let catIdx = Math.floor(Math.random() * cats.length);
    const used = new Set();
    while (shuffled.length < MAT_GROUP_SIZE) {
      const cat = cats[catIdx % cats.length];
      const arr = byCat[cat];
      const m = arr[Math.floor(Math.random() * arr.length)];
      if (!used.has(m.id)) { used.add(m.id); shuffled.push(m); }
      catIdx++;
    }
    matGroup = shuffled;
  }

  /* 供素材网格渲染（与当前强调色联动） */
  function material(id, seed, W, H) {
    const cv = GF.materialById(id, seed, W, H);
    if (cv) return cv;
    // 兜底：任何异常也返回一张可用的画布
    const fb = GF.mk(W || 900, H || 1200);
    const x = fb.getContext('2d');
    x.fillStyle = state.accent; x.fillRect(0, 0, fb.width, fb.height);
    return fb;
  }

  /* ---------------- 场景绘制 ---------------- */
  function paint(ctx, W, H, opt) {
    const p = opt.preset;
    const pal = opt.palette;
    const f = opt.fonts;
    const offs = opt.offsets || {};
    const txt = opt.text;
    const u = Math.min(W, H) / 1000;
    const m = Math.min(W, H) * 0.062;
    const z = GF.zonesFor(p, opt.layout, W, H, m, opt.fx, opt.fy);
    const zones = {};
    const base = {};
    const alt = opt.alt || pal.accent;
    const hidden = opt.hidden || {};

    /* 同一个 draw 跑两遍：第一遍只画底稿（背景 / 图像 / 装饰），第二遍只画文字。
       这样无论风格自身的绘制顺序如何，字永远压在图之上，拖拽才符合直觉。 */
    function mkC(surface) {
      return {
        ctx: surface, W, H, u, m, z,
        layout: opt.layout,
        paper: pal.paper, ink: pal.ink, accent: pal.accent, alt, accent2: pal.accent2 || pal.accent,
        img: opt.img, fx: opt.fx, fy: opt.fy, seed: opt.seed,
        title: txt.title, sub: txt.sub, meta: txt.meta,
        f,
        layer(name, rect, fn) {
          if (hidden[name]) return;
          const o = offs[name] || { x: 0, y: 0 };
          surface.save();
          surface.translate(o.x * W, o.y * H);
          fn(rect);
          surface.restore();
          const b = { x: rect.x + o.x * W, y: rect.y + o.y * H, w: rect.w, h: rect.h };
          zones[name] = zones[name] ? unionRect(zones[name], b) : b;
          base[name] = base[name] ? unionRect(base[name], rect) : { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
        },
        image(rect, key, effect) {
          if (!opt.img || rect.w < 2 || rect.h < 2) return null;
          const k = `${opt.keyBase}|${key}|${Math.round(rect.w)}x${Math.round(rect.h)}`;
          if (imgCache.has(k)) return imgCache.get(k);
          // 应用主图操作：裁剪（源图区域）+ 编辑滤镜 + 透明度
          let crop = GF.Eff.cropRect(opt.img, state.imgCrop, rect.w, rect.h, opt.fx, opt.fy);
          if (crop) {
            crop = applyImgFilter(crop);
            if (state.imgOpacity < 1) crop = applyImgOpacity(crop, state.imgOpacity);
          }
          const out = crop ? effect(crop) : null;
          if (imgCache.size > 42) imgCache.delete(imgCache.keys().next().value);
          imgCache.set(k, out);
          return out;
        },
      };
    }

    p.draw(mkC(splitCtx(ctx, 'base')));
    if (opt.layout === 'bleed') {
      /* 满版图上下压一层纸色渐变，保证压在照片上的字有对比 */
      const sg = ctx.createLinearGradient(0, 0, 0, H);
      sg.addColorStop(0, GF.rgba(pal.paper, 0.68));
      sg.addColorStop(0.16, GF.rgba(pal.paper, 0.12));
      sg.addColorStop(0.55, GF.rgba(pal.paper, 0.04));
      sg.addColorStop(0.86, GF.rgba(pal.paper, 0.24));
      sg.addColorStop(1, GF.rgba(pal.paper, 0.86));
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
      /* 标题区域补一层径向柔光，避免彩色标题落在同色照片上 */
      const tz = zones.title;
      if (tz && tz.w > 1 && tz.h > 1) {
        const cx = tz.x + tz.w / 2;
        const cy = tz.y + tz.h / 2;
        const rad = Math.max(tz.w, tz.h) * 0.66;
        const g = ctx.createRadialGradient(cx, cy, rad * 0.12, cx, cy, rad);
        g.addColorStop(0, GF.rgba(pal.paper, 0.44));
        g.addColorStop(0.55, GF.rgba(pal.paper, 0.22));
        g.addColorStop(1, GF.rgba(pal.paper, 0));
        ctx.fillStyle = g;
        ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
    }
    p.draw(mkC(splitCtx(ctx, 'text')));

    /* 自由图层：叠加在风格之上，支持多图多文本框自由重叠 */
    drawFreeLayers(ctx, W, H, opt.freeLayers, opt.freeTexts, opt.freeImgs);
    return { zones, base };
  }

  /* ---------------- 自由图层 ----------------
     每层 { id, type:'img'|'text'|'shape', x,y,w,h(归一化0..1), text, color, font, z,
            shape(矩形/圆/三角/线/圆环), fill/border(是否填充/描边) }
     按 z 升序绘制，后画的压在先画的上（重叠）。 */
  function drawFreeLayers(ctx, W, H, layers, textCache, imgCacheMap) {
    const list = (layers || []).slice().sort((a, b) => (a.z || 0) - (b.z || 0));
    list.forEach((l) => {
      const x = l.x * W, y = l.y * H, w = l.w * W, h = l.h * H;
      if (w < 2 || h < 2) return;
      ctx.save();
      if (l.rot) {
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate((l.rot * Math.PI) / 180);
        ctx.translate(-(x + w / 2), -(y + h / 2));
      }
      if (l.type === 'img') {
        const img = imgCacheMap && imgCacheMap[l.id];
        if (img) {
          GF.Eff.cover(ctx, img, x, y, w, h, l.fx || 0.5, l.fy || 0.5);
        } else {
          ctx.fillStyle = 'rgba(16,16,16,.06)';
          ctx.fillRect(x, y, w, h);
        }
      } else if (l.type === 'shape') {
        drawShape(ctx, l, x, y, w, h);
      } else {
        const text = (textCache && textCache[l.id]) || l.text || '';
        const color = l.color || '#101010';
        const weight = l.bold ? 800 : 400;
        const family = l.font === 'serif' ? GF.F.serif : l.font === 'mono' ? GF.F.mono : GF.F.cn;
        // 多行文本
        const lines = String(text).split('\n');
        const fontSize = Math.min(l.fontSize || (h * 0.24), h * 0.5);
        const lh = fontSize * 1.18;
        let cy = y + fontSize;
        lines.forEach((ln, i) => {
          if (i * lh > h) return;
          const align = l.align || 'left';
          const ax = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
          GF.tracked(ctx, ln, ax, cy + i * lh, fontSize, weight, family, l.track || 0, align, color);
        });
      }
      ctx.restore();
    });
  }

  /* 形状图层绘制（参考 PPT 插入形状） */
  function drawShape(ctx, l, x, y, w, h) {
    const kind = l.shape || 'rect';
    const fill = l.fill == null ? true : l.fill;
    const border = l.border == null ? false : l.border;
    const color = l.color || '#101010';
    const borderColor = l.borderColor || color;
    const lw = Math.max(1, Math.min(w, h) * (l.lineWidth || 0.04));

    const path = (kind, x, y, w, h) => {
      ctx.beginPath();
      const cx = x + w / 2, cy = y + h / 2;
      switch (kind) {
        case 'ellipse':
          ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, GF.TAU);
          break;
        case 'triangle':
          ctx.moveTo(cx, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
          break;
        case 'diamond':
          ctx.moveTo(cx, y); ctx.lineTo(x + w, cy); ctx.lineTo(cx, y + h); ctx.lineTo(x, cy); ctx.closePath();
          break;
        case 'ring':
          ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, GF.TAU);
          break;
        case 'line':
          ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2);
          break;
        case 'star':
          drawStar(ctx, cx, cy, Math.min(w, h) / 2, l.points || 5);
          break;
        default: // rect（可圆角）
          if (l.radius) {
            const r = Math.min(w, h) * 0.5 * (l.radius / 100);
            if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
            else ctx.rect(x, y, w, h);
          } else {
            ctx.rect(x, y, w, h);
          }
      }
    };

    if (kind === 'ring' || (kind === 'line' && !fill)) {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      path(kind, x, y, w, h);
      ctx.stroke();
    } else {
      if (fill) { ctx.fillStyle = color; path(kind, x, y, w, h); ctx.fill(); }
      if (border) { ctx.strokeStyle = borderColor; ctx.lineWidth = lw; ctx.lineJoin = 'round'; path(kind, x, y, w, h); ctx.stroke(); }
      if (!fill && !border) { ctx.strokeStyle = color; ctx.lineWidth = lw; path(kind, x, y, w, h); ctx.stroke(); }
    }
  }

  function drawStar(ctx, cx, cy, r, points) {
    const inner = r * 0.45;
    ctx.moveTo(cx, cy - r);
    for (let i = 1; i < points * 2; i++) {
      const rr = i % 2 === 0 ? r : inner;
      const a = -Math.PI / 2 + (i * Math.PI) / points;
      ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  /* 把 canvas 上下文切成「只画底稿」与「只画文字」两种模式 */
  function splitCtx(real, mode) {
    const TEXT = { fillText: 1, strokeText: 1 };
    const DRAW = {
      fill: 1, stroke: 1, fillRect: 1, strokeRect: 1, clearRect: 1,
      drawImage: 1, putImageData: 1,
    };
    const drop = mode === 'text' ? DRAW : TEXT;
    return new Proxy(real, {
      get(t, k) {
        const v = t[k];
        if (typeof v !== 'function') return v;
        if (drop[k]) return () => {};
        return v.bind(t);
      },
      set(t, k, v) { t[k] = v; return true; },
    });
  }

  function keyBaseFor(p, pal, f, fx, fy) {
    const c = state.imgCrop || {};
    return [
      state.imgRev, p.id, pal.paper, pal.ink, pal.accent,
      (fx == null ? state.fx : fx).toFixed(3), (fy == null ? state.fy : fy).toFixed(3), fontSignature(f),
      (state.imgOpacity == null ? 1 : state.imgOpacity).toFixed(3),
      state.imgFilter || 'none',
      [state.imgAdj.b, state.imgAdj.c, state.imgAdj.s].join(','),
      [c.sx, c.sy, c.sw, c.sh].map((v) => (v == null ? 0 : v).toFixed(3)).join('|'),
    ].join('~');
  }

  /* 主图编辑滤镜（在离屏裁切后应用） */
  function applyImgFilter(cv) {
    const f = state.imgFilter;
    const adj = state.imgAdj;
    if (f === 'gray') return GF.Eff.gray(cv, 1.08);
    if (f === 'duotone') return GF.Eff.duotone(cv, state.ink, state.paper, 1.1);
    if (f === 'invert') return GF.Eff.invert(cv);
    if (f === 'blur') return GF.Eff.blur(cv, 3);
    // 亮度 / 对比度 / 饱和度调节
    if (adj.b || adj.c || adj.s !== 1) return GF.Eff.adjust(cv, adj);
    return cv;
  }

  function applyImgOpacity(cv, op) {
    const out = GF.mk(cv.width, cv.height);
    const ctx = out.getContext('2d');
    ctx.globalAlpha = GF.clamp(op, 0, 1);
    ctx.drawImage(cv, 0, 0);
    ctx.globalAlpha = 1;
    return out;
  }

  const hiddenMap = () => {
    const m = {};
    LAYERS.forEach((n) => { if (state.layerUI[n] && !state.layerUI[n].vis) m[n] = true; });
    return m;
  };

  /* 把「一个完整画面配置」画到任意尺寸的上下文里：主画布、对比 A/B、导出都走这一条路径 */
  function drawSpec(ctx, W, H, spec, keyBase, o) {
    o = o || {};
    const scene = paint(ctx, W, H, {
      preset: spec.preset, layout: spec.layout, palette: spec.palette, fonts: spec.fonts,
      offsets: spec.offsets || {},
      text: spec.text, img: spec.img, fx: spec.fx, fy: spec.fy, seed: spec.seed,
      alt: spec.altOn ? (spec.accent2 || spec.palette.accent) : null,
      keyBase, hidden: spec.hidden || {},
      freeLayers: spec.freeLayers, freeTexts: spec.freeTexts, freeImgs: spec.freeImgs,
    });
    if (o.guides) GF.guides(ctx, W, H, GF.rgba(spec.palette.accent, 0.5));
    return scene;
  }

  function currentSpec() {
    const p = cur();
    const pal = paletteFor(p);
    const f = resolvedFonts(p, state.title);
    // 焦点关闭时，渲染取景回到默认中心（焦点值保留，重开即恢复）
    const fx = state.focalOn ? state.fx : 0.5;
    const fy = state.focalOn ? state.fy : 0.5;
    return {
      preset: p, layout: state.layout, palette: pal, fonts: f,
      offsets: state.offsets,
      text: { title: state.title, sub: state.sub, meta: state.meta },
      img: state.img, fx, fy, seed: state.seed,
      altOn: state.altOn, accent2: state.accent2,
      hidden: hiddenMap(),
      freeLayers: state.freeLayers, freeTexts: state.freeTexts, freeImgs: state.freeImgs,
      keyBase: keyBaseFor(p, pal, f, fx, fy),
    };
  }

  function pinSpec() {
    const pin = state.pin;
    if (!pin) return null;
    const p = GF.byId(pin.presetId);
    return {
      preset: p, layout: pin.layout, palette: pin.palette, fonts: pin.fonts,
      offsets: pin.offsets, text: pin.text, img: state.img,
      fx: pin.fx, fy: pin.fy, seed: pin.seed, altOn: pin.altOn, accent2: pin.accent2,
      hidden: pin.hidden || {},
      keyBase: `PIN~${state.imgRev}~${pin.presetId}~${pin.palette.paper}~${pin.palette.accent}~${pin.fx}~${pin.fy}`,
    };
  }

  function renderNow() {
    const [W, H] = RATIO[state.ratio];
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
      mainCtx = canvas.getContext('2d');
    }
    const spec = currentSpec();

    mainCtx.clearRect(0, 0, W, H);
    titleMetrics = null;
    GF.__titleHook = (text, m) => { if (text === state.title) titleMetrics = m; };
    try {
      const scene = drawSpec(mainCtx, W, H, spec, spec.keyBase, { guides: state.guides });
      state.zones = scene.zones;
      state.baseZones = scene.base;
      setStatus('READY', false);
    } catch (e) {
      console.error(e);
      mainCtx.fillStyle = '#EEE'; mainCtx.fillRect(0, 0, W, H);
      mainCtx.fillStyle = '#B00';
      mainCtx.font = GF.fontStr(20, 400, GF.F.mono);
      mainCtx.fillText('渲染失败 / RENDER ERROR', 40, 60);
      setStatus('ERROR', false);
    } finally {
      GF.__titleHook = null;
    }
    $('#dims').textContent = `${W} × ${H}`;
    $('#stageEmpty').classList.add('is-hidden');
    syncEditor();
    updateStageMeta();
    updateFitNote();
    updateFocalMark();
    if (state.compare) renderCompare();
    commitHistory();
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      renderNow();
    });
  }

  /* 切换风格时给画布一个极短的淡入，避免整块画面硬切 */
  function swapRender() {
    canvas.classList.add('is-swap');
    schedule();
    requestAnimationFrame(() => requestAnimationFrame(() => canvas.classList.remove('is-swap')));
  }

  function updateStageMeta() {
    const p = cur();
    const lay = GF.layoutsFor(p).find((l) => l.id === state.layout);
    $('#presetName').textContent = `${p.no} / ${p.cn} · ${lay ? lay.name : ''}`;
    const [W, H] = RATIO[state.ratio];
    $('#exportInfo').textContent = `EXPORT ${W * state.scale} × ${H * state.scale} · ${state.fmt.toUpperCase()}`;
    $('#layoutName').textContent = (lay && lay.name) || '自定义';
    $('#layoutHint').textContent = lay ? lay.hint : '';
  }

  /* 把标题实际排成几行、字号多少外露出来 */
  function updateFitNote() {
    const el = $('#textFit');
    if (!el) return;
    const n = [...(state.title || '')].length;
    const cnt = $('#textCount');
    if (cnt) cnt.textContent = `${n} / 24`;
    if (!n) {
      el.textContent = '标题为空 · 版式会保留标题位但不出字';
      el.classList.add('is-warn');
      return;
    }
    const m = titleMetrics;
    if (!m) {
      el.textContent = `当前 ${n} 字 · 等待渲染`;
      el.classList.remove('is-warn');
      return;
    }
    const lines = m.lines.length;
    const ideal = n <= 4 ? '4–8 字最稳' : n <= 10 ? '6–10 字最稳' : n <= 16 ? '已偏长，建议压到 10 字内' : '偏长，会自动降字级';
    el.textContent = `当前 ${n} 字 · ${lines} 行 · 字级 ${Math.round(m.size)} · ${ideal}`;
    el.classList.toggle('is-warn', n > 16 || lines >= 3);
  }

  /* ---------------- 构图焦点标记 ---------------- */
  function updateFocalMark() {
    const el = $('#focalMark');
    if (!el) return;
    el.hidden = state.compare || !state.focalOn;
    el.style.setProperty('--fx', String(state.fx));
    el.style.setProperty('--fy', String(state.fy));
    $('#focalVal').textContent = `${Math.round(state.fx * 100)} / ${Math.round(state.fy * 100)}`;
  }

  /* ---------------- A / B 对比 ---------------- */
  function pinCurrent() {
    const p = cur();
    const f = resolvedFonts(p, state.title);
    const lay = GF.layoutsFor(p).find((l) => l.id === state.layout);
    state.pin = {
      presetId: p.id,
      layout: state.layout,
      layoutName: lay ? lay.name : '',
      palette: Object.assign({}, paletteFor(p)),
      fonts: { d: Object.assign({}, f.d), b: Object.assign({}, f.b), n: Object.assign({}, f.n) },
      offsets: JSON.parse(JSON.stringify(state.offsets)),
      text: { title: state.title, sub: state.sub, meta: state.meta },
      fx: state.fx, fy: state.fy, seed: state.seed,
      altOn: state.altOn, accent2: state.accent2,
      hidden: hiddenMap(),
      label: `${p.no} ${p.cn}${lay ? ' · ' + lay.name : ''}`,
    };
  }

  function setCompare(on) {
    if (on && !state.pin) pinCurrent();
    state.compare = !!on;
    const box = $('#cmp');
    box.hidden = !state.compare;
    $('#canvasHolder').hidden = state.compare;
    $('#btnCompare').setAttribute('aria-pressed', String(state.compare));
    $('#cmpState').hidden = !state.compare;
    $('#stage').classList.toggle('is-comparing', state.compare);
    window.dispatchEvent(new Event('gf:stagepin'));
    if (state.compare) {
      updateCmpNames();
      schedule();
      setTimeout(renderCompare, 30);
    } else {
      schedule();
    }
    updateFocalMark();
  }

  function updateCmpNames() {
    if (!state.pin) return;
    const p = cur();
    const lay = GF.layoutsFor(p).find((l) => l.id === state.layout);
    $('#cmpAName').textContent = state.pin.label || '基准';
    $('#cmpBName').textContent = `${p.no} ${p.cn}${lay ? ' · ' + lay.name : ''}`;
  }

  function renderCompare() {
    if (!state.compare || !state.pin) return;
    const [W, H] = RATIO[state.ratio];
    const specB = currentSpec();
    const specA = pinSpec();
    const paintPane = (cv, spec, keySuffix) => {
      if (!cv || !spec) return;
      const pane = cv.parentElement.getBoundingClientRect();
      const availW = Math.max(60, pane.width - 6);
      const availH = Math.max(60, pane.height - 6);
      const s = Math.min(availW / W, availH / H);
      const cssW = Math.max(40, Math.round(W * s));
      const cssH = Math.max(40, Math.round(H * s));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.style.width = cssW + 'px';
      cv.style.height = cssH + 'px';
      const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr);
      if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
      const ctx = cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, pw, ph);
      ctx.setTransform((cssW * dpr) / W, 0, 0, (cssH * dpr) / H, 0, 0);
      try {
        drawSpec(ctx, W, H, spec, spec.keyBase + keySuffix, {});
      } catch (e) { console.warn(e); }
    };
    paintPane($('#cmpA'), specA, '~cmpA');
    paintPane($('#cmpB'), specB, '~cmpB');
    updateCmpNames();
  }

  /* ---------------- 站点强调色护栏 ---------------- */
  /* 强调色用作站点文字时，若与纸色对比不足则自动压暗；
     海报内的颜色仍忠实于用户选择，只提示、不篡改。 */
  function accentShade(accent, paper, target) {
    let c = accent;
    for (let i = 0; i < 40 && GF.contrast(c, paper) < target; i++) {
      c = GF.mix(c, '#000000', 0.06);
    }
    return c;
  }

  function applyAccentGuard() {
    const pal = paletteFor(cur());
    const ink = accentShade(pal.accent, pal.paper, 4.5);
    const display = accentShade(pal.accent, pal.paper, 3);
    const root = document.documentElement.style;
    root.setProperty('--accent', pal.accent);
    root.setProperty('--accent-ink', ink);
    root.setProperty('--accent-display', display);
    root.setProperty('--accent-soft', GF.rgba(pal.accent, 0.07));
    root.setProperty('--accent-soft2', GF.rgba(pal.accent, 0.14));
    const dot = $('#advDot');
    if (dot) dot.style.background = pal.accent;
  }

  /* ---------------- 全量 UI 同步 ---------------- */
  function syncAll() {
    const p = cur();
    $('#inpTitle').value = state.title;
    $('#inpSub').value = state.sub;
    $('#inpMeta').value = state.meta;
    if ($('#fontD')) {
      $('#fontD').value = state.fonts.d;
      $('#fontB').value = state.fonts.b;
      $('#fontN').value = state.fonts.n;
    }
    $$('#ratioSeg button').forEach((b) => {
      const on = b.dataset.ratio === state.ratio;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $$('#scaleSeg button').forEach((b) => {
      const on = +b.dataset.scale === state.scale;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    buildLayouts();
    syncPresetCards();
    syncColorUI();
    syncLayers();
    setFocalUI(state.fx, state.fy);
    syncFocalToggle();
    updateColorNote();
    updateTypeNote();
    syncHeroActive();
    applyAccentGuard();
    updateStageMeta();
    syncHistoryUI();
  }


  /* ---------------- 缩略图 ---------------- */
  const THUMB_QUEUE = { i: 0, token: 0 };

  function thumbSig(p, pal, f, W, H) {
    return [
      state.imgRev, state.ratio, pal.paper, pal.ink, pal.accent,
      state.altOn ? state.accent2 : '-', state.fx.toFixed(2), state.fy.toFixed(2),
      fontSignature(f), W, H, p.id,
    ].join('|');
  }

  function renderThumbs(force) {
    const token = ++THUMB_QUEUE.token;
    THUMB_QUEUE.i = 0;
    const [rw, rh] = RATIO[state.ratio];
    const sc = 0.30;
    const W = Math.round(rw * sc), H = Math.round(rh * sc);

    function step() {
      if (token !== THUMB_QUEUE.token) return;
      const p = GF.PRESETS[THUMB_QUEUE.i++];
      if (!p) return;
      const el = document.getElementById('thumb-' + p.id);
      if (el) {
        const pal = paletteFor(p);
        const f = resolvedFonts(p, p.def.title);
        const sig = thumbSig(p, pal, f, W, H);
        if (!force && el.dataset.sig === sig && el.width === W && el.height === H) {
          setTimeout(step, 0);
          return;
        }
        if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
        const ctx = el.getContext('2d');
        const layout = GF.layoutsFor(p)[0].id;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, W, H);
        try {
          drawSpec(ctx, W, H, {
            preset: p, layout, palette: pal, fonts: f, offsets: {},
            text: p.def, img: state.img, fx: state.fx, fy: state.fy, seed: state.seed,
            altOn: state.altOn, accent2: state.accent2,
            keyBase: keyBaseFor(p, pal, f) + '~thumb',
          }, keyBaseFor(p, pal, f) + '~thumb', {});
          el.dataset.sig = sig;
        } catch (e) { console.warn(e); }
      }
      setTimeout(step, 12);
    }
    step();
  }

  const thumbsLazy = debounce(() => renderThumbs(false), 220);

  /* ---------------- 侧栏：风格 ---------------- */
  function buildPresets() {
    const box = $('#presetList');
    box.innerHTML = '';
    GF.PRESETS.forEach((p) => {
      const b = document.createElement('button');
      b.className = 'preset' + (p.id === state.preset ? ' is-on' : '');
      b.dataset.id = p.id;
      b.type = 'button';
      b.title = p.desc;
      b.innerHTML = `<span class="preset__no mono">${p.no}</span>
        <canvas class="preset__cv" id="thumb-${p.id}"></canvas>
        <span class="preset__cap"><b>${p.cn}</b><span>${p.en}</span></span>`;
      b.addEventListener('click', () => selectPreset(p.id));
      box.appendChild(b);
    });
    $('#setCount').textContent = String(GF.PRESETS.length).padStart(2, '0') + ' SETS';
  }

  function syncPresetCards() {
    $$('.preset').forEach((b) => b.classList.toggle('is-on', b.dataset.id === state.preset));
  }

  function selectPreset(id, opt) {
    opt = opt || {};
    if (!GF.PRESETS.some((p) => p.id === id)) return;
    if (id === state.preset && !opt.force) return;
    pushHistory();
    state.preset = id;
    const p = cur();
    const ls = GF.layoutsFor(p);
    state.layout = ls[0].id;
    state.offsets = blank();
    state.selLayer = null;
    pullPalette(p);

    if (!state.dirty.title) { state.title = p.def.title; $('#inpTitle').value = p.def.title; }
    if (!state.dirty.sub) { state.sub = p.def.sub; $('#inpSub').value = p.def.sub; }
    if (!state.dirty.meta) { state.meta = p.def.meta; $('#inpMeta').value = p.def.meta; }

    buildLayouts();
    syncPresetCards();
    syncColorUI();
    syncLayers();
    setFocalUI(state.fx, state.fy);
    applyAccentGuard();
    swapRender();
    thumbsLazy();
    updateColorNote();
    updateTypeNote();
    syncHeroActive();
    if (state.compare) updateCmpNames();
    if (opt.toast) toast(`${p.no} ${p.cn} — ${p.desc.slice(0, 14)}…`);
  }

  function cyclePreset(dir, quiet) {
    const i = GF.PRESETS.findIndex((p) => p.id === state.preset);
    const n = (i + dir + GF.PRESETS.length) % GF.PRESETS.length;
    selectPreset(GF.PRESETS[n].id, { toast: !quiet });
  }

  /* ---------------- 侧栏：版式 ---------------- */
  function glyph(id) {
    const F = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="currentColor" opacity=".18" stroke="none"/>`;
    const L = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="1.4" fill="currentColor" stroke="none"/>`;
    switch (id) {
      case 'split':
        return `<svg viewBox="0 0 34 44">${L(4, 8, 11)}${L(4, 12, 8)}${L(4, 16, 10)}${L(4, 28, 9)}${F(18, 6, 12, 32)}</svg>`;
      case 'bleed':
        return `<svg viewBox="0 0 34 44">${F(2, 2, 30, 40)}${L(4, 28, 13)}${L(4, 32, 9)}${L(4, 37, 6)}</svg>`;
      case 'center':
        return `<svg viewBox="0 0 34 44">${L(11, 7, 12)}${L(9, 11, 16)}${L(13, 16, 8)}${F(8, 21, 18, 14)}${L(12, 39, 10)}</svg>`;
      case 'diagonal':
        return `<svg viewBox="0 0 34 44">${F(12, 2, 20, 20)}${L(3, 28, 14)}${L(3, 32, 17)}${L(3, 36, 9)}${L(3, 41, 6)}</svg>`;
      case 'duo':
        return `<svg viewBox="0 0 34 44">${F(3, 3, 28, 18)}${F(3, 23, 28, 18)}</svg>`;
      case 'trio':
        return `<svg viewBox="0 0 34 44">${F(3, 3, 8, 38)}${F(13, 3, 8, 38)}${F(23, 3, 8, 38)}</svg>`;
      case 'quad':
        return `<svg viewBox="0 0 34 44">${F(3, 3, 13, 18)}${F(18, 3, 13, 18)}${F(3, 23, 13, 18)}${F(18, 23, 13, 18)}</svg>`;
      case 'offset':
        return `<svg viewBox="0 0 34 44">${L(4, 7, 15)}${L(4, 11, 20)}${L(4, 15, 10)}${F(9, 18, 21, 20)}${L(18, 41, 12)}</svg>`;
      case 'corner':
        return `<svg viewBox="0 0 34 44">${L(4, 6, 11)}${L(4, 10, 8)}${F(19, 25, 12, 15)}${L(4, 39, 9)}</svg>`;
      case 'stack':
        return `<svg viewBox="0 0 34 44">${L(4, 5, 15)}${L(4, 9, 20)}${F(5, 15, 22, 20)}${L(14, 37, 15)}</svg>`;
      case 'poster':
        return `<svg viewBox="0 0 34 44">${L(4, 6, 18)}${L(4, 10, 24)}${L(4, 15, 14)}${F(20, 22, 11, 11)}${L(4, 38, 12)}</svg>`;
      case 'asym':
        return `<svg viewBox="0 0 34 44">${F(13, 3, 19, 18)}${L(4, 25, 15)}${L(4, 29, 20)}${L(4, 33, 9)}${L(4, 38, 12)}</svg>`;
      case 'band':
        return `<svg viewBox="0 0 34 44">${L(4, 6, 16)}${L(4, 10, 10)}${F(3, 16, 28, 14)}${L(4, 36, 13)}${L(4, 40, 9)}</svg>`;
      default:
        return `<svg viewBox="0 0 34 44">${L(4, 7, 15)}${L(4, 11, 20)}${L(4, 15, 10)}${F(4, 20, 26, 14)}${L(4, 37, 18)}${L(4, 40, 12)}</svg>`;
    }
  }

  function buildLayouts() {
    const p = cur();
    const ls = GF.layoutsFor(p);
    if (!ls.some((l) => l.id === state.layout)) state.layout = ls[0].id;
    const box = $('#layoutGrid');
    box.innerHTML = ls.map((l) => `
      <button type="button" data-layout="${l.id}" class="${l.id === state.layout ? 'is-on' : ''}" title="${l.hint}" aria-pressed="${l.id === state.layout}">
        ${glyph(l.id)}
        <span class="mono">${l.name}</span>
      </button>`).join('');
    $$('#layoutGrid button').forEach((b) => {
      b.addEventListener('click', () => {
        if (state.layout === b.dataset.layout) return;
        pushHistory();
        state.layout = b.dataset.layout;
        state.offsets = blank();
        state.selLayer = null;
        $$('#layoutGrid button').forEach((x) => {
          const on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        schedule();
        thumbsLazy();
        updateStageMeta();
        syncEditor();
        if (state.editor) toast('版式已切换，图层复位');
      });
    });
  }

  /* ---------------- 侧栏：色彩 ---------------- */
  const commitPalette = debounce(() => pushHistory(), 420);

  function syncColorUI() {
    const pal = paletteFor(cur());
    $('#colAccent').value = pal.accent;
    $('#colPaper').value = pal.paper;
    $('#colInk').value = pal.ink;
    $('#paperHex').textContent = pal.paper.toUpperCase();
    $('#inkHex').textContent = pal.ink.toUpperCase();
    $('#altHex').textContent = state.accent2.toUpperCase();
    $('#colAlt').value = state.accent2;
    $('#altToggle').checked = state.altOn;
    $$('#swatches button').forEach((b) => {
      b.classList.toggle('is-on', b.dataset.accent.toLowerCase() === pal.accent.toLowerCase());
    });
    applyAccentGuard();
    updateColorNote();
  }

  function setPalette(part) {
    const p = cur();
    const pal = paletteFor(p);
    Object.assign(pal, part);
    pullPalette(p);
    syncColorUI();
    imgCache.clear();
    schedule();
    thumbsLazy();
    if (state.compare) updateCmpNames();
    commitPalette();
  }

  function updateColorNote() {
    const note = $('#colorNote');
    const ratio = $('#ratioVal');
    const fix = $('#btnFixAccent');
    const pal = paletteFor(cur());
    const msgs = [];
    const used = new Set([pal.paper, pal.ink, pal.accent]);
    if (state.altOn) used.add(state.accent2);
    if (used.size >= 4) {
      msgs.push('四种颜色同时上场（纸 / 墨 / 强调 / 辅助），焦点会被摊薄，建议压回三种。');
    }
    const c1 = GF.contrast(pal.paper, pal.ink);
    const c2 = GF.contrast(pal.accent, pal.paper);
    if (ratio) {
      const big = c2 >= 3 ? '大字达标' : '大字不足';
      const small = c2 >= 4.5 ? '小字达标' : '小字不足';
      ratio.innerHTML = `<b>${c2.toFixed(2)}:1</b> · ${big} · ${small}`;
      ratio.classList.toggle('is-bad', c2 < 3);
    }
    if (fix) fix.hidden = c2 >= 4.5;
    if (c1 < 3.2) msgs.push(`纸色与墨色的对比只有 ${c1.toFixed(1)}:1，正文阅读会吃力。`);
    else if (c2 < 3) msgs.push(`强调色与纸色只有 ${c2.toFixed(1)}:1，用作标题几乎看不见——站点文字已自动压暗，海报内仍按你的选择渲染。`);
    if (msgs.length) {
      note.hidden = false;
      note.textContent = '⚠ ' + msgs.join(' ');
    } else {
      note.hidden = true;
    }
  }

  function fixAccentContrast() {
    const p = cur();
    const pal = paletteFor(p);
    let c = pal.accent;
    for (let i = 0; i < 40 && GF.contrast(c, pal.paper) < 4.5; i++) c = GF.mix(c, '#000000', 0.06);
    pushHistory();
    pal.accent = c;
    pullPalette(p);
    syncColorUI();
    imgCache.clear();
    schedule();
    thumbsLazy();
    toast(`强调色已压暗至 ${c.toUpperCase()}（${GF.contrast(c, pal.paper).toFixed(1)}:1）`);
  }

  /* ---------------- 侧栏：字体 ---------------- */
  function buildFonts() {
    const opts = FONT_OPTS.map((o) => `<option value="${o.id}">${o.label}</option>`).join('');
    ['#fontD', '#fontB', '#fontN'].forEach((sel) => { $(sel).innerHTML = opts; });
    $('#fontD').value = state.fonts.d;
    $('#fontB').value = state.fonts.b;
    $('#fontN').value = state.fonts.n;
    const bind = (sel, key) => {
      $(sel).addEventListener('change', (e) => {
        pushHistory();
        state.fonts[key] = e.target.value;
        imgCache.clear();
        schedule();
        thumbsLazy();
        updateTypeNote();
      });
    };
    bind('#fontD', 'd');
    bind('#fontB', 'b');
    bind('#fontN', 'n');
  }

  function updateTypeNote() {
    const f = resolvedFonts(cur(), state.title);
    const set = new Set([f.d.family, f.b.family, f.n.family]);
    const note = $('#fontNote');
    let msg = '';
    if (set.size >= 3) {
      msg = '三种字体家族同时出现（标题 / 正文 / 注释），层级会被摊薄——建议压回两种。';
    } else if (f.d.family === f.b.family) {
      msg = '标题与正文共用同一家族，只能靠字重与字距拉开层级。';
    }
    if (msg) {
      note.hidden = false;
      note.textContent = '⚠ ' + msg;
    } else {
      note.hidden = true;
    }
  }

  /* ---------------- 侧栏：我的版式 ---------------- */
  function readStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function writeStore(arr) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(arr));
      return true;
    } catch (e) {
      toast('本地存储已满，删除几套旧版式再试');
      return false;
    }
  }

  function renderSaved() {
    const arr = readStore();
    $('#savedCount').textContent = String(arr.length).padStart(2, '0');
    const box = $('#savedList');
    if (!arr.length) {
      box.innerHTML = '<p class="saved__empty mono">还没有保存的版式 · 拖动图层后存一套</p>';
      return;
    }
    box.innerHTML = arr.map((it, i) => `
      <div class="saved__item" data-i="${i}">
        <button class="saved__main" type="button">
          <i style="--c:${it.palette.accent}"></i>
          <span class="saved__txt"><b>${esc(it.name)}</b><span class="mono">${esc(it.presetCn)} / ${esc(it.layoutName)} · ${esc(it.ratioName)}</span></span>
          <span class="saved__go mono">载入</span>
        </button>
        <button class="saved__del" type="button" title="删除">✕</button>
      </div>`).join('');
    $$('#savedList .saved__main').forEach((b) => {
      b.addEventListener('click', () => applySaved(arr[+b.parentElement.dataset.i]));
    });
    $$('#savedList .saved__del').forEach((b) => {
      const ask = () => {
        b.dataset.arm = '1';
        b.textContent = '确认?';
        b.style.width = 'auto';
        b.style.padding = '0 6px';
        b.style.fontSize = '9px';
        setTimeout(() => {
          if (!b.dataset.arm) return;
          delete b.dataset.arm;
          b.textContent = '✕';
          b.style.width = '';
          b.style.padding = '';
          b.style.fontSize = '';
        }, 2600);
      };
      b.addEventListener('click', () => {
        const i = +b.parentElement.dataset.i;
        if (!b.dataset.arm) { ask(); return; }
        const next = readStore();
        const name = next[i] && next[i].name;
        next.splice(i, 1);
        if (writeStore(next)) { renderSaved(); toast(`已删除「${name || '版式'}」`); }
      });
    });
  }

  function saveCurrent(name) {
    const p = cur();
    const lay = GF.layoutsFor(p).find((l) => l.id === state.layout);
    const ratioName = { p: '竖版', s: '方版', l: '横版' }[state.ratio];
    const item = {
      v: 2,
      name: name || `${p.cn} · ${lay.name}`,
      ts: Date.now(),
      preset: p.id,
      presetCn: p.cn,
      layout: state.layout,
      layoutName: lay ? lay.name : state.layout,
      ratio: state.ratio,
      ratioName,
      palette: Object.assign({}, paletteFor(p)),
      fonts: Object.assign({}, state.fonts),
      altOn: state.altOn,
      accent2: state.accent2,
      offsets: JSON.parse(JSON.stringify(state.offsets)),
      layerUI: JSON.parse(JSON.stringify(state.layerUI)),
      text: { title: state.title, sub: state.sub, meta: state.meta },
      fx: state.fx,
      fy: state.fy,
      focalOn: state.focalOn,
      seed: state.seed,
    };
    const arr = readStore();
    arr.unshift(item);
    if (arr.length > 24) arr.length = 24;
    if (writeStore(arr)) {
      renderSaved();
      toast(`已存入「${item.name}」`);
    }
  }

  function applySaved(it) {
    if (!it) return;
    const p = GF.PRESETS.find((x) => x.id === it.preset);
    if (!p) return;
    pushHistory();
    state.preset = p.id;
    state.per[p.id] = Object.assign({}, p.palette, it.palette || {});
    state.layout = it.layout;
    if (!GF.layoutsFor(p).some((l) => l.id === state.layout)) state.layout = GF.layoutsFor(p)[0].id;
    state.ratio = it.ratio || 'p';
    state.fonts = Object.assign({ d: 'auto', b: 'auto', n: 'auto' }, it.fonts || {});
    state.altOn = !!it.altOn;
    state.accent2 = it.accent2 || '#7C5CFF';
    state.offsets = Object.assign(blank(), it.offsets || {});
    state.layerUI = Object.assign({}, state.layerUI, it.layerUI || {});
    state.title = (it.text && it.text.title) || p.def.title;
    state.sub = (it.text && it.text.sub) || p.def.sub;
    state.meta = (it.text && it.text.meta) || p.def.meta;
    state.fx = it.fx == null ? 0.5 : it.fx;
    state.fy = it.fy == null ? 0.5 : it.fy;
    state.focalOn = it.focalOn == null ? true : it.focalOn;
    state.seed = it.seed || 3;
    state.dirty = { title: true, sub: true, meta: true };
    pullPalette(p);
    syncAll();
    imgCache.clear();
    schedule();
    thumbsLazy();
    toast(`已载入「${it.name}」`);
  }

  /* ---------------- 侧栏：随机构图 / 辅助 / 复位 ---------------- */
  function syncFocalToggle() {
    const t = $('#focalToggle');
    if (t) t.checked = !!state.focalOn;
    const hint = $('#focalModeHint');
    if (hint) hint.textContent = state.focalOn
      ? '开启：点画布取景或用九宫格选焦点，联动版式重心。'
      : '关闭：鼠标左键拖动整体海报平移，滚轮放大缩小，双击复位。';
    if (canvas) canvas.style.cursor = (!state.editor && !state.focalOn) ? 'grab' : 'crosshair';
  }

  function setFocalUI(fx, fy) {
    const cells = $$('#focal button');
    if (!cells.length) return;
    cells.forEach((x) => { x.classList.remove('is-on', 'is-near'); x.setAttribute('aria-checked', 'false'); });
    const hit = cells.find((x) => Math.abs(parseFloat(x.dataset.fx) - fx) < 0.01 && Math.abs(parseFloat(x.dataset.fy) - fy) < 0.01);
    if (hit) {
      hit.classList.add('is-on');
      hit.setAttribute('aria-checked', 'true');
    } else {
      /* 自定义取点时，把最近的一格标成弱高亮，避免九宫格全空 */
      let best = null, bd = 9;
      cells.forEach((x) => {
        const dx = parseFloat(x.dataset.fx) - fx;
        const dy = parseFloat(x.dataset.fy) - fy;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = x; }
      });
      if (best) best.classList.add('is-near');
    }
    const hint = $('#focalHint');
    if (hint) hint.textContent = hit ? '九宫格取景 · 联动版式重心' : `自定义 ${Math.round(fx * 100)} / ${Math.round(fy * 100)}`;
    updateFocalMark();
  }

  /* ---------------- 主页风格索引 ---------------- */
  function buildHeroIndex() {
    const list = $('#heroIndex');
    list.innerHTML = '';
    GF.PRESETS.forEach((p) => {
      const li = document.createElement('li');
      li.className = 'idx__item';
      li.dataset.id = p.id;
      const n = GF.layoutsFor(p).length;
      li.innerHTML = `
        <button class="idx__row" type="button" aria-expanded="false" aria-controls="fold-${p.id}">
          <span class="idx__n mono">${p.no}</span>
          <span class="idx__cn">${p.cn}</span>
          <span class="idx__en mono">${p.en}</span>
          <span class="idx__sign" aria-hidden="true"></span>
        </button>
        <div class="idx__fold" id="fold-${p.id}">
          <div class="idx__fold-in">
            <div class="idx__prev">
              <canvas width="300" height="424"></canvas>
            </div>
            <div class="idx__info">
              <p class="idx__desc">${p.desc}</p>
              <ul class="idx__tags">${p.tags.map((t) => `<li class="mono">${t}</li>`).join('')}</ul>
              <button class="idx__load mono" type="button">载入工作台 <em>${String(n).padStart(2, '0')} 版式</em><span>↗</span></button>
            </div>
          </div>
        </div>`;
      li.querySelector('.idx__row').addEventListener('click', () => toggleIndex(p.id));
      li.querySelector('.idx__load').addEventListener('click', (e) => {
        e.stopPropagation();
        selectPreset(p.id, { toast: true });
        gotoStudio();
      });
      list.appendChild(li);
    });
    syncHeroActive();
    const meta = $('#metaLayouts');
    if (meta) meta.textContent = String(GF.PRESETS.reduce((s, p) => s + GF.layoutsFor(p).length, 0)).padStart(2, '0');
    const head = document.querySelector('.idx__head span:last-child');
    if (head) head.textContent = `${String(GF.PRESETS.length).padStart(2, '0')} SETS / ${GF.PRESETS.reduce((s, p) => s + GF.layoutsFor(p).length, 0)} LAYOUTS`;
  }

  function syncHeroActive() {
    $$('#heroIndex .idx__item').forEach((li) => li.classList.toggle('is-on', li.dataset.id === state.preset));
  }

  /* 首屏索引只负责「看」：展开是纯读操作，不碰工作台；要应用必须点「载入工作台」 */
  function toggleIndex(id) {
    const li = document.querySelector(`#heroIndex .idx__item[data-id="${id}"]`);
    if (!li) return;
    const willOpen = !li.classList.contains('is-open');
    $$('#heroIndex .idx__item').forEach((x) => {
      x.classList.remove('is-open');
      x.querySelector('.idx__row').setAttribute('aria-expanded', 'false');
    });
    if (!willOpen) return;
    li.classList.add('is-open');
    li.querySelector('.idx__row').setAttribute('aria-expanded', 'true');
    drawHeroPreview(li, GF.byId(id));
    /* 展开后若超出视口，轻轻把这一行带进来，避免整块内容被推出屏幕 */
    setTimeout(() => {
      const r = li.getBoundingClientRect();
      const over = r.bottom - (window.innerHeight - 12);
      if (over > 0) window.scrollBy({ top: Math.min(over, 160), behavior: 'smooth' });
    }, 360);
  }

  function drawHeroPreview(li, p) {
    const cv = li.querySelector('.idx__prev canvas');
    if (!cv) return;
    const [rw, rh] = RATIO[state.ratio];
    const W = 300, H = Math.round((W * rh) / rw);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext('2d');
    const pal = paletteFor(p);
    const f = resolvedFonts(p, p.def.title);
    ctx.clearRect(0, 0, W, H);
    try {
      drawSpec(ctx, W, H, {
        preset: p, layout: GF.layoutsFor(p)[0].id, palette: pal, fonts: f, offsets: {},
        text: p.def, img: state.img, fx: state.fx, fy: state.fy, seed: state.seed,
        altOn: state.altOn, accent2: state.accent2,
        keyBase: keyBaseFor(p, pal, f) + '~idx',
      }, keyBaseFor(p, pal, f) + '~idx', {});
    } catch (e) { console.warn(e); }
  }

  /* 移动端吸顶舞台占用的高度（未启用吸顶时为 0） */
  function stageReserve() {
    const st = $('.stage');
    if (!st || !window.matchMedia('(max-width:900px)').matches) return 0;
    if (st.classList.contains('is-pinned')) return st.getBoundingClientRect().height;
    st.classList.add('is-pinned');
    const h = st.getBoundingClientRect().height;
    st.classList.remove('is-pinned');
    return h;
  }

  /* 平滑滚动后校正一次：页面入场动画会带来 10–30px 偏移 */
  function settleTop(el) {
    if (!el) return;
    setTimeout(() => {
      const d = el.getBoundingClientRect().top - 58;
      if (Math.abs(d) > 8) window.scrollBy({ top: d, behavior: 'auto' });
    }, 560);
  }

  function gotoStudio(target) {
    /* 无具体目标时对齐整个工作台两栏，避免预览与导出条被挤出首屏 */
    const t = target || $('.studio__wrap') || $('#studio');
    const panelEl = $('#panel');
    const deep = !!(target && panelEl && panelEl.contains(target));
    const y = t.getBoundingClientRect().top + window.scrollY - 58 - (deep ? stageReserve() : 0);
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    if (!deep) settleTop(t);
    if (!target) {
      setTimeout(() => {
        const panel = $('#panel');
        const blk = $('#blkLayout');
        if (panel && blk && panel.scrollHeight > panel.clientHeight) {
          panel.scrollTo({ top: Math.max(0, blk.offsetTop - 46), behavior: 'smooth' });
        }
      }, 420);
    }
  }

  /* ---------------- 自由排版 / 图层 ---------------- */
  let drag = null;

  const layerLocked = (n) => !!(state.layerUI[n] && state.layerUI[n].lock);
  const layerVis = (n) => !(state.layerUI[n] && !state.layerUI[n].vis);

  const ICON_EYE_ON = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" stroke="currentColor" stroke-width="1.2"/><circle cx="8" cy="8" r="1.9" stroke="currentColor" stroke-width="1.2"/></svg>';
  const ICON_EYE_OFF = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M1.5 8S4 3.5 8 3.5c1.3 0 2.5.5 3.5 1.1M14.5 8s-2.5 4.5-6.5 4.5c-1.2 0-2.3-.4-3.2-.9M2 2l12 12" stroke="currentColor" stroke-width="1.2"/></svg>';
  const ICON_LOCK_OPEN = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" stroke="currentColor" stroke-width="1.2"/><path d="M5.5 7V5.2A2.5 2.5 0 0110.5 5" stroke="currentColor" stroke-width="1.2"/></svg>';
  const ICON_LOCK_ON = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" stroke="currentColor" stroke-width="1.2"/><path d="M5.5 7V5.2a2.5 2.5 0 015 0V7" stroke="currentColor" stroke-width="1.2"/></svg>';

  function syncLayers() {
    const rows = $$('#layers .layers__row');
    if (!rows.length) return;
    rows.forEach((row) => {
      const n = row.dataset.layer;
      const ui = state.layerUI[n] || { vis: true, lock: false };
      row.classList.toggle('is-hidden', !ui.vis);
      row.classList.toggle('is-locked', !!ui.lock);
      row.classList.toggle('is-sel', state.selLayer === n);
      const vis = row.querySelector('[data-act="vis"]');
      const lock = row.querySelector('[data-act="lock"]');
      if (vis) {
        vis.setAttribute('aria-pressed', String(ui.vis));
        vis.innerHTML = ui.vis ? ICON_EYE_ON : ICON_EYE_OFF;
        vis.setAttribute('aria-label', `${ui.vis ? '隐藏' : '显示'}${LAYER_CN[n]}`);
      }
      if (lock) {
        lock.setAttribute('aria-pressed', String(!!ui.lock));
        lock.innerHTML = ui.lock ? ICON_LOCK_ON : ICON_LOCK_OPEN;
        lock.setAttribute('aria-label', `${ui.lock ? '解锁' : '锁定'}${LAYER_CN[n]}`);
      }
    });
  }

  function syncEditor() {
    const ed = $('#editor');
    ed.hidden = !state.editor;
    $('#stage').classList.toggle('is-editing', state.editor);
    document.body.classList.toggle('is-editing', state.editor);
    const layersBox = $('#layers');
    if (layersBox) layersBox.hidden = !state.editor;
    $('#editHint').textContent = state.editor
      ? '正在编辑：拖动框体，靠近中线会自动吸附；也可以在图层面板里隐藏或锁定。'
      : '开启后，可直接拖动画面中的主图 / 标题 / 副标 / 注释框。';
    $('#stageTagR').textContent = state.editor ? 'DRAG FRAMES · SNAP TO CENTER' : 'CLICK CANVAS TO SET FOCAL';
    if (!state.editor) {
      state.selLayer = null;
      $('#snapV').classList.remove('is-on');
      $('#snapH').classList.remove('is-on');
      $('#outMark').hidden = true;
      canvas.style.cursor = state.focalOn ? 'crosshair' : 'grab';
      updateViewBadge();
      return;
    }
    canvas.style.cursor = 'default';
    updateViewBadge();
    const [W, H] = RATIO[state.ratio];
    LAYERS.forEach((n) => {
      const box = ed.querySelector(`.ed-box[data-layer="${n}"]`);
      if (!box) return;
      const r = state.zones[n];
      if (!r || !isFinite(r.x) || !layerVis(n)) { box.hidden = true; return; }
      box.hidden = false;
      box.style.left = (r.x / W) * 100 + '%';
      box.style.top = (r.y / H) * 100 + '%';
      box.style.width = (r.w / W) * 100 + '%';
      box.style.height = (r.h / H) * 100 + '%';
      box.classList.toggle('is-sel', state.selLayer === n);
      box.classList.toggle('is-lock', layerLocked(n));
    });
    syncLayers();
    checkOut();
  }

  /* 图层被拖到画布外时给出提示（可见面积 < 30%） */
  function checkOut() {
    const el = $('#outMark');
    const n = state.selLayer;
    if (!el) return;
    if (!state.editor || !n) { el.hidden = true; return; }
    const b = state.baseZones[n];
    const o = state.offsets[n] || { x: 0, y: 0 };
    if (!b) { el.hidden = true; return; }
    const [W, H] = RATIO[state.ratio];
    const x = b.x + o.x * W, y = b.y + o.y * H;
    const ix = Math.max(0, Math.min(x + b.w, W) - Math.max(x, 0));
    const iy = Math.max(0, Math.min(y + b.h, H) - Math.max(y, 0));
    const ratio = (ix * iy) / Math.max(1, b.w * b.h);
    el.hidden = ratio >= 0.3;
  }

  function selectLayer(n, focus) {
    state.selLayer = n;
    syncEditor();
    if (focus && n) {
      const box = document.querySelector(`.ed-box[data-layer="${n}"]`);
      if (box) { try { box.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }
  }

  function nudgeLayer(dx, dy) {
    const n = state.selLayer;
    if (!n || layerLocked(n)) return;
    if (!state.offsets[n]) state.offsets[n] = { x: 0, y: 0 };
    state.offsets[n].x = clamp(state.offsets[n].x + dx, -0.6, 0.6);
    state.offsets[n].y = clamp(state.offsets[n].y + dy, -0.6, 0.6);
    schedule();
    commitPalette();
  }

  function initEditor() {
    const ed = $('#editor');
    ed.addEventListener('pointerdown', (e) => {
      const box = e.target.closest('.ed-box');
      if (!box) return;
      const layer = box.dataset.layer;
      selectLayer(layer, false);
      if (layerLocked(layer)) { toast(`${LAYER_CN[layer]}已锁定`); return; }
      e.preventDefault();
      e.stopPropagation();
      if (!state.offsets[layer]) state.offsets[layer] = { x: 0, y: 0 };
      drag = {
        layer,
        sx: e.clientX,
        sy: e.clientY,
        base: { x: state.offsets[layer].x, y: state.offsets[layer].y },
        rect: canvas.getBoundingClientRect(),
        moved: false,
      };
      ed.querySelectorAll('.ed-box').forEach((b) => b.classList.remove('is-drag'));
      box.classList.add('is-drag');
      try { box.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });

    ed.addEventListener('click', (e) => {
      if (e.target.closest('.ed-box')) return;
      selectLayer(null, false);
    });

    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const rect = drag.rect;
      let ox = drag.base.x + (e.clientX - drag.sx) / rect.width;
      let oy = drag.base.y + (e.clientY - drag.sy) / rect.height;
      ox = clamp(ox, -0.6, 0.6);
      oy = clamp(oy, -0.6, 0.6);

      const bz = state.baseZones[drag.layer];
      let snapV = false, snapH = false;
      if (bz) {
        const [W, H] = RATIO[state.ratio];
        if (Math.abs(bz.x + ox * W + bz.w / 2 - W / 2) < W * 0.015) {
          ox = (W / 2 - (bz.x + bz.w / 2)) / W;
          snapV = true;
        }
        if (Math.abs(bz.y + oy * H + bz.h / 2 - H / 2) < H * 0.015) {
          oy = (H / 2 - (bz.y + bz.h / 2)) / H;
          snapH = true;
        }
      }
      if (Math.abs(ox - drag.base.x) > 0.0005 || Math.abs(oy - drag.base.y) > 0.0005) drag.moved = true;
      state.offsets[drag.layer] = { x: ox, y: oy };
      $('#snapV').classList.toggle('is-on', snapV);
      $('#snapH').classList.toggle('is-on', snapH);
      schedule();
    });

    const end = () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      $('#snapV').classList.remove('is-on');
      $('#snapH').classList.remove('is-on');
      $$('.ed-box').forEach((b) => b.classList.remove('is-drag'));
      if (moved) pushHistory();
      thumbsLazy();
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);

    $('#editToggle').addEventListener('change', (e) => {
      state.editor = e.target.checked;
      syncEditor();
      if (state.editor) toast('自由排版已开启 · 拖动框体或选中图层用方向键微调');
    });

    $('#btnResetPos').addEventListener('click', () => {
      pushHistory();
      state.offsets = blank();
      state.selLayer = null;
      schedule();
      thumbsLazy();
      toast('图层已复位');
    });

    /* 图层列表 */
    $$('#layers .layers__row').forEach((row) => {
      const n = row.dataset.layer;
      row.querySelector('[data-act="sel"]').addEventListener('click', () => selectLayer(n, true));
      row.querySelector('[data-act="vis"]').addEventListener('click', () => {
        pushHistory();
        state.layerUI[n] = Object.assign({ vis: true, lock: false }, state.layerUI[n]);
        state.layerUI[n].vis = !state.layerUI[n].vis;
        imgCache.clear();
        schedule();
        thumbsLazy();
        syncEditor();
        toast(`${LAYER_CN[n]}${state.layerUI[n].vis ? '已显示' : '已隐藏'}`);
      });
      row.querySelector('[data-act="lock"]').addEventListener('click', () => {
        state.layerUI[n] = Object.assign({ vis: true, lock: false }, state.layerUI[n]);
        state.layerUI[n].lock = !state.layerUI[n].lock;
        if (!state.layerUI[n].lock) selectLayer(n, false);
        syncEditor();
        toast(`${LAYER_CN[n]}${state.layerUI[n].lock ? '已锁定' : '已解锁'}`);
      });
    });
  }

  /* ---------------- 画布平移 / 缩放（焦点关闭时可用） ---------------- */
  function initViewPan() {
    let pan = null;
    const resetView = () => { state.view = { scale: 1, x: 0, y: 0 }; applyView(); };

    function applyView() {
      const v = state.view;
      canvas.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.scale})`;
      canvas.style.transformOrigin = 'center center';
    }

    // 滚轮缩放
    canvas.addEventListener('wheel', (e) => {
      if (state.editor || state.focalOn) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      const ns = clamp(state.view.scale + delta, 0.4, 3);
      // 以鼠标位置为锚点缩放
      const r = canvas.getBoundingClientRect();
      const cx = e.clientX - r.left - r.width / 2;
      const cy = e.clientY - r.top - r.height / 2;
      const k = ns / state.view.scale;
      state.view.x = state.view.x - cx * (k - 1);
      state.view.y = state.view.y - cy * (k - 1);
      state.view.scale = ns;
      applyView();
      updateViewBadge();
    }, { passive: false });

    // 左键拖动平移
    canvas.addEventListener('pointerdown', (e) => {
      if (state.editor || state.focalOn || e.button !== 0) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      pan = { sx: e.clientX, sy: e.clientY, bx: state.view.x, by: state.view.y };
      canvas.style.cursor = 'grabbing';
    });
    window.addEventListener('pointermove', (e) => {
      if (!pan) return;
      state.view.x = pan.bx + (e.clientX - pan.sx);
      state.view.y = pan.by + (e.clientY - pan.sy);
      applyView();
    });
    const endPan = () => {
      if (!pan) return;
      pan = null;
      canvas.style.cursor = '';
    };
    window.addEventListener('pointerup', endPan);
    window.addEventListener('pointercancel', endPan);

    // 双击复位
    canvas.addEventListener('dblclick', () => {
      if (state.editor || state.focalOn) return;
      resetView();
      toast('画布视图已复位');
    });

    // 光标提示
    const refreshCursor = () => {
      canvas.style.cursor = (!state.editor && !state.focalOn) ? 'grab' : 'crosshair';
    };
    // 通过 MutationObserver 或直接在切换处调用（focalToggle 里处理）
    window.addEventListener('gf:viewmode', refreshCursor);
  }

  function updateViewBadge() {
    const el = $('#viewBadge');
    if (!el) return;
    const v = state.view;
    if (state.focalOn || state.editor) { el.hidden = true; return; }
    el.hidden = false;
    el.textContent = `视图 ${Math.round(v.scale * 100)}% · 拖动平移 · 滚轮缩放 · 双击复位`;
  }

  /* ---------------- 保存版式 UI ---------------- */
  function initSaved() {
    $('#btnSaveLayout').addEventListener('click', () => {
      const p = cur();
      const lay = GF.layoutsFor(p).find((l) => l.id === state.layout);
      const form = $('#saveForm');
      form.hidden = false;
      const inp = $('#saveName');
      inp.value = `${p.cn} · ${lay ? lay.name : ''}`;
      inp.focus();
      inp.select();
    });
    $('#saveCancel').addEventListener('click', () => { $('#saveForm').hidden = true; });
    $('#saveOk').addEventListener('click', () => {
      const v = $('#saveName').value.trim();
      saveCurrent(v);
      $('#saveForm').hidden = true;
    });
    $('#saveName').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); $('#saveOk').click(); }
      if (e.key === 'Escape') $('#saveForm').hidden = true;
    });
  }

  /* ---------------- 上传 / 预览 ---------------- */
  function setImageSource(src, name, size, isCanvas) {
    const im = new Image();
    im.onload = () => {
      state.img = im;
      state.imgName = name || 'image';
      state.imgSize = size || 0;
      state.imgRev++;
      resetImgOps();
      imgCache.clear();
      updatePreview(im.src, state.imgName, size ? (size / 1024).toFixed(0) + ' KB' : (isCanvas ? 'GENERATIVE' : 'IMAGE'));
      schedule();
      thumbsLazy();
    };
    im.onerror = () => toast('图片读取失败');
    im.src = src;
  }

  /* 图片操作状态重置（新图导入时清空裁剪/滤镜/透明度） */
  function resetImgOps() {
    state.imgOpacity = 1;
    state.imgCrop = null;
    state.imgFilter = 'none';
    state.imgAdj = { b: 0, c: 0, s: 1 };
    state.refine = { block: null, duotone: null, dark: state.refine ? state.refine.dark : '#160A0A', light: state.refine ? state.refine.light : '#E33A2B' };
  }

  /* 更新「当前图片」预览区与导入按钮文案 */
  function updatePreview(src, name, size) {
    const prev = $('#preview');
    const thumb = $('#thumb');
    const importTitle = $('#importTitle');
    const importSub = $('#importSub');
    const importCta = $('#importCta');
    if (thumb && src) thumb.src = src;
    if (prev) prev.hidden = false;
    if ($('#fileName')) $('#fileName').textContent = name || 'image';
    if ($('#fileSize')) $('#fileSize').textContent = size || 'IMAGE';
    // 导入按钮始终显示「导入图片」（不再因已导入而切换文案）
    if (importTitle) importTitle.textContent = '导入图片';
    if (importSub) importSub.textContent = src ? '点击或拖拽，可替换当前图片' : 'JPG · PNG · WEBP · 拖拽 / 粘贴';
    if (importCta) importCta.textContent = src ? '重新导入 ↗' : '选择文件 ↗';
    // 显示/刷新图片操作工具条
    syncImgToolbar();
  }

  function useCanvas(cv, name, note) {
    state.img = cv;
    state.imgName = name;
    state.imgSize = 0;
    state.imgRev++;
    resetImgOps();
    imgCache.clear();
    updatePreview(cv.toDataURL('image/jpeg', 0.72), name, 'GENERATIVE');
    schedule();
    thumbsLazy();
    if (note) toast(note);
  }

  function loadFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return toast('请选择图片文件（JPG / PNG / WEBP）');
    if (file.size > 24 * 1024 * 1024) return toast('图片超过 24MB，请压缩后再试');
    const url = URL.createObjectURL(file);
    setImageSource(url, file.name, file.size);
  }

  /* ---------------- 主图操作（裁剪 / 编辑 / 透明度 / 删除） ---------------- */
  function syncImgToolbar() {
    const bar = $('#imgToolbar');
    const del = $('#btnDelImg');
    if (!bar) return;
    if (!state.img) { bar.hidden = true; return; }
    bar.hidden = false;
    // 透明度滑块回显
    const op = $('#imgOpacity');
    const opVal = $('#imgOpacityVal');
    if (op) op.value = Math.round((state.imgOpacity == null ? 1 : state.imgOpacity) * 100);
    if (opVal) opVal.textContent = Math.round((state.imgOpacity == null ? 1 : state.imgOpacity) * 100) + '%';
    // 滤镜当前态
    const seg = $('#imgFilterSeg');
    if (seg) $$('#imgFilterSeg button').forEach((b) => b.classList.toggle('is-on', b.dataset.filter === (state.imgFilter || 'none')));
    // 编辑（亮度/对比度/饱和度）回显
    const b = state.imgAdj;
    if ($('#imgBright')) $('#imgBright').value = b.b;
    if ($('#imgBrightVal')) $('#imgBrightVal').textContent = b.b;
    if ($('#imgContrast')) $('#imgContrast').value = b.c;
    if ($('#imgContrastVal')) $('#imgContrastVal').textContent = b.c;
    if ($('#imgSat')) $('#imgSat').value = Math.round(b.s * 100);
    if ($('#imgSatVal')) $('#imgSatVal').textContent = Math.round(b.s * 100) + '%';
    // 是否已裁剪提示
    if ($('#cropState')) $('#cropState').textContent = state.imgCrop ? '已裁剪' : '未裁剪';
  }

  function commitImgOps() {
    imgCache.clear();
    schedule();
    thumbsLazy();
  }

  function deleteImage() {
    if (!state.img) return;
    pushHistory();
    state.img = null;
    state.imgName = '';
    state.imgSize = 0;
    state.imgRev++;
    resetImgOps();
    imgCache.clear();
    // 回退预览区
    const prev = $('#preview');
    if (prev) prev.hidden = true;
    const importTitle = $('#importTitle');
    if (importTitle) importTitle.textContent = '导入图片';
    const importSub = $('#importSub');
    if (importSub) importSub.textContent = 'JPG · PNG · WEBP · 拖拽 / 粘贴';
    const importCta = $('#importCta');
    if (importCta) importCta.textContent = '选择文件 ↗';
    syncImgToolbar();
    refineClear();
    schedule();
    thumbsLazy();
    toast('已删除当前图片');
  }

  /* ---------------- 裁剪弹层（PPT 式拖拽裁剪框） ---------------- */
  let cropCtx = null; // { sx, sy, sw, sh } 源图归一化，编辑中
  let cropDrag = null; // { mode:'move'|'n'|'s'|'e'|'w'|'ne'|'nw'|'se'|'sw', startX, startY, base }

  function openCrop() {
    if (!state.img) { toast('请先导入一张图片'); return; }
    const box = $('#cropBox');
    if (!box) return;
    // 初始：整图（若已有裁剪则沿用）
    cropCtx = state.imgCrop ? Object.assign({}, state.imgCrop) : { sx: 0, sy: 0, sw: 1, sh: 1 };
    const img = $('#cropImg');
    // state.img 可能是 <img>（导入文件）或 <canvas>（程序生成素材），统一转成 dataURL
    const src = state.img.src || (state.img.toDataURL ? state.img.toDataURL('image/jpeg', 0.92) : '');
    if (!src) { toast('无法读取图片'); return; }
    img.src = src;
    box.hidden = false;
    document.body.classList.add('is-locked');
    drawCropOverlay();
    // 图片可能尚未解码，稍后兜底重绘一次
    setTimeout(() => { if (!$('#cropBox').hidden) drawCropOverlay(); }, 80);
  }

  function closeCrop(commit) {
    const box = $('#cropBox');
    if (!box || box.hidden) return;
    if (commit && cropCtx) {
      pushHistory();
      // 若裁剪框几乎等于整图则视为未裁剪
      const c = cropCtx;
      const full = c.sx < 0.01 && c.sy < 0.01 && c.sw > 0.99 && c.sh > 0.99;
      state.imgCrop = full ? null : { sx: c.sx, sy: c.sy, sw: c.sw, sh: c.sh };
      commitImgOps();
      syncImgToolbar();
      toast(full ? '已复位裁剪' : '已应用裁剪');
    }
    box.hidden = true;
    document.body.classList.remove('is-locked');
    cropDrag = null;
  }

  function drawCropOverlay() {
    const img = $('#cropImg');
    const stage = $('#cropStage');
    const frame = $('#cropFrame');
    if (!img || !stage || !frame) return;
    const r = stage.getBoundingClientRect();
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const c = cropCtx;
    // 计算图片在 stage 中的显示区域（object-fit: contain）
    const fit = Math.min(r.width / iw, r.height / ih);
    const dw = iw * fit, dh = ih * fit;
    const dx = (r.width - dw) / 2, dy = (r.height - dh) / 2;
    // 裁剪框像素坐标
    const fx = dx + c.sx * dw, fy = dy + c.sy * dh, fw = c.sw * dw, fh = c.sh * dh;
    frame.style.left = fx + 'px';
    frame.style.top = fy + 'px';
    frame.style.width = fw + 'px';
    frame.style.height = fh + 'px';
    // 遮罩四块
    drawCropShades(stage, fx, fy, fw, fh);
    // 尺寸标签
    const dim = $('#cropDim');
    if (dim) dim.textContent = `${Math.round(c.sw * 100)}% × ${Math.round(c.sh * 100)}%`;
    cropCtx._fit = { dx, dy, dw, dh, iw, ih };
  }

  function drawCropShades(stage, fx, fy, fw, fh) {
    let s = stage.querySelector('.crop-shade');
    if (!s) {
      s = document.createElement('div');
      s.className = 'crop-shade';
      stage.appendChild(s);
    }
    s.style.cssText = `
      left:0;top:0;right:0;bottom:0;position:absolute;
      box-shadow: 0 0 0 9999px rgba(12,12,11,.62);
      clip-path: inset(${fy}px ${stage.clientWidth - fx - fw}px ${stage.clientHeight - fy - fh}px ${fx}px);
    `;
  }

  function cropPointer(e) {
    const frame = $('#cropFrame');
    const stage = $('#cropStage');
    if (!frame || !stage || !cropCtx || !cropCtx._fit) return;
    const r = stage.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const ft = cropCtx._fit;
    // 裁剪框当前像素
    const fx = ft.dx + cropCtx.sx * ft.dw;
    const fy = ft.dy + cropCtx.sy * ft.dh;
    const fw = cropCtx.sw * ft.dw;
    const fh = cropCtx.sh * ft.dh;
    const HIT = 14; // 手柄热区
    let mode = null;
    const near = (v, t) => Math.abs(v - t) < HIT;
    const inX = px > fx + HIT && px < fx + fw - HIT;
    const inY = py > fy + HIT && py < fy + fh - HIT;
    if (inX && inY) mode = 'move';
    else if (near(px, fx) && near(py, fy)) mode = 'nw';
    else if (near(px, fx + fw) && near(py, fy)) mode = 'ne';
    else if (near(px, fx) && near(py, fy + fh)) mode = 'sw';
    else if (near(px, fx + fw) && near(py, fy + fh)) mode = 'se';
    else if (near(px, fx) && inY) mode = 'w';
    else if (near(px, fx + fw) && inY) mode = 'e';
    else if (near(py, fy) && inX) mode = 'n';
    else if (near(py, fy + fh) && inX) mode = 's';
    frame.dataset.mode = mode || '';
    return mode;
  }

  function cropMove(e) {
    if (!cropDrag || !cropCtx || !cropCtx._fit) return;
    const ft = cropCtx._fit;
    const r = $('#cropStage').getBoundingClientRect();
    const dx = (e.clientX - cropDrag.startX) / ft.dw;
    const dy = (e.clientY - cropDrag.startY) / ft.dh;
    const c = cropDrag.base; // 起始时的裁剪值
    let { sx, sy, sw, sh } = c;
    const m = cropDrag.mode;
    const MIN = 0.05;
    if (m === 'move') {
      sx = GF.clamp(sx + dx, 0, 1 - sw);
      sy = GF.clamp(sy + dy, 0, 1 - sh);
    } else {
      if (m.includes('w')) { sx = GF.clamp(sx + dx, 0, sx + sw - MIN); sw = (c.sx + c.sw) - sx; }
      if (m.includes('e')) { sw = GF.clamp(c.sw + dx, MIN, 1 - c.sx); }
      if (m.includes('n')) { sy = GF.clamp(sy + dy, 0, sy + sh - MIN); sh = (c.sy + c.sh) - sy; }
      if (m.includes('s')) { sh = GF.clamp(c.sh + dy, MIN, 1 - c.sy); }
    }
    cropCtx.sx = sx; cropCtx.sy = sy; cropCtx.sw = sw; cropCtx.sh = sh;
    drawCropOverlay();
  }

  function bindCrop() {
    const box = $('#cropBox');
    if (!box) return;
    $('#btnCropOpen').addEventListener('click', openCrop);
    $('#btnCropReset').addEventListener('click', () => { cropCtx = { sx: 0, sy: 0, sw: 1, sh: 1 }; drawCropOverlay(); });
    $('#btnCropOk').addEventListener('click', () => closeCrop(true));
    $('#btnCropCancel').addEventListener('click', () => closeCrop(false));
    $('#cropBox').addEventListener('click', (e) => { if (e.target.id === 'cropBox') closeCrop(false); });

    const stage = $('#cropStage');
    stage.addEventListener('pointerdown', (e) => {
      if (!cropCtx || !cropCtx._fit) return;
      const mode = cropPointer(e);
      if (!mode) return;
      e.preventDefault();
      cropDrag = { mode, startX: e.clientX, startY: e.clientY, base: { sx: cropCtx.sx, sy: cropCtx.sy, sw: cropCtx.sw, sh: cropCtx.sh } };
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (cropDrag) { cropMove(e); return; }
      cropPointer(e);
    });
    const endCrop = () => { cropDrag = null; };
    stage.addEventListener('pointerup', endCrop);
    stage.addEventListener('pointercancel', endCrop);
    $('#cropImg').addEventListener('load', drawCropOverlay);
    window.addEventListener('resize', () => { if (!$('#cropBox').hidden) drawCropOverlay(); });
  }

  /* ---------------- 自由图层（多图 / 多文本框，自由重叠） ---------------- */
  let freeSeq = 0;
  function newFreeId() { return 'fl' + (++freeSeq) + '_' + Date.now().toString(36); }

  function addFreeText(opt) {
    opt = opt || {};
    const id = newFreeId();
    const layer = {
      id, type: 'text',
      x: opt.x != null ? opt.x : 0.1,
      y: opt.y != null ? opt.y : 0.1,
      w: opt.w != null ? opt.w : 0.6,
      h: opt.h != null ? opt.h : 0.2,
      text: opt.text || '新文本',
      color: opt.color || state.ink,
      font: opt.font || 'cn',
      bold: !!opt.bold,
      align: opt.align || 'left',
      fontSize: opt.fontSize != null ? opt.fontSize : 0.24,
      track: opt.track || 0,
      rot: opt.rot || 0,
      z: state.freeLayers.length,
    };
    state.freeTexts[id] = layer.text;
    state.freeLayers.push(layer);
    state.selFree = id;
    pushHistory();
    schedule();
    syncFreeLayers();
    return id;
  }

  function addFreeImage(img, opt) {
    opt = opt || {};
    const id = newFreeId();
    const layer = {
      id, type: 'img',
      x: opt.x != null ? opt.x : 0.1,
      y: opt.y != null ? opt.y : 0.1,
      w: opt.w != null ? opt.w : 0.5,
      h: opt.h != null ? opt.h : 0.5,
      fx: opt.fx != null ? opt.fx : 0.5,
      fy: opt.fy != null ? opt.fy : 0.5,
      rot: opt.rot || 0,
      z: state.freeLayers.length,
    };
    state.freeImgs[id] = img;
    state.freeLayers.push(layer);
    state.selFree = id;
    pushHistory();
    schedule();
    syncFreeLayers();
    return id;
  }

  function addFreeShape(kind, opt) {
    opt = opt || {};
    const id = newFreeId();
    const layer = {
      id, type: 'shape',
      shape: kind || 'rect',
      x: opt.x != null ? opt.x : 0.2,
      y: opt.y != null ? opt.y : 0.2,
      w: opt.w != null ? opt.w : 0.4,
      h: opt.h != null ? opt.h : 0.3,
      color: opt.color || state.accent,
      borderColor: opt.borderColor || '#101010',
      fill: opt.fill == null ? true : opt.fill,
      border: opt.border == null ? false : opt.border,
      radius: opt.radius != null ? opt.radius : 0,
      lineWidth: opt.lineWidth != null ? opt.lineWidth : 0.04,
      points: opt.points != null ? opt.points : 5,
      rot: opt.rot || 0,
      z: state.freeLayers.length,
    };
    state.freeLayers.push(layer);
    state.selFree = id;
    pushHistory();
    schedule();
    syncFreeLayers();
    return id;
  }

  function removeFreeLayer(id) {
    const i = state.freeLayers.findIndex((l) => l.id === id);
    if (i < 0) return;
    pushHistory();
    state.freeLayers.splice(i, 1);
    delete state.freeTexts[id];
    delete state.freeImgs[id];
    if (state.selFree === id) state.selFree = null;
    schedule();
    syncFreeLayers();
  }

  function moveFreeLayer(id, dir) {
    // dir: -1 上移（更前），+1 下移（更后）
    const i = state.freeLayers.findIndex((l) => l.id === id);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= state.freeLayers.length) return;
    pushHistory();
    const a = state.freeLayers[i], b = state.freeLayers[j];
    state.freeLayers[i] = b; state.freeLayers[j] = a;
    // 重排 z 保持升序
    state.freeLayers.forEach((l, k) => { l.z = k; });
    schedule();
    syncFreeLayers();
  }

  function clearFreeLayers() {
    if (!state.freeLayers.length) return;
    pushHistory();
    state.freeLayers = [];
    state.freeTexts = {};
    state.freeImgs = {};
    state.selFree = null;
    schedule();
    syncFreeLayers();
  }

  /* 自由图层 UI 同步 */
  function syncFreeLayers() {
    const box = $('#freeLayers');
    if (!box) return;
    box.innerHTML = '';
    if (!state.freeLayers.length) {
      box.innerHTML = '<p class="layers__tip mono">尚无自由图层 · 点击下方按钮添加文本 / 图片 / 形状</p>';
      syncFreeProps();
      return;
    }
    // 倒序显示：最上层在最前
    const sorted = state.freeLayers.slice().sort((a, b) => (b.z || 0) - (a.z || 0));
    sorted.forEach((l) => {
      const row = document.createElement('div');
      row.className = 'free-row' + (state.selFree === l.id ? ' is-sel' : '');
      const kindMap = { img: '图片', text: '文本', shape: '形状' };
      const kind = kindMap[l.type] || '图层';
      let label;
      if (l.type === 'img') label = 'IMAGE';
      else if (l.type === 'shape') label = (l.shape || 'rect').toUpperCase();
      else label = (state.freeTexts[l.id] || 'TEXT').slice(0, 8);
      row.innerHTML = `
        <button class="layers__name" type="button" data-act="sel"><b>${kind}</b><em class="mono">${label}</em></button>
        <button class="layers__btn" type="button" data-act="up" title="上移一层">↑</button>
        <button class="layers__btn" type="button" data-act="down" title="下移一层">↓</button>
        <button class="layers__btn layers__btn--del" type="button" data-act="del" title="删除">✕</button>`;
      row.querySelector('[data-act="sel"]').addEventListener('click', () => selectFreeLayer(l.id));
      row.querySelector('[data-act="up"]').addEventListener('click', () => moveFreeLayer(l.id, -1));
      row.querySelector('[data-act="down"]').addEventListener('click', () => moveFreeLayer(l.id, 1));
      row.querySelector('[data-act="del"]').addEventListener('click', () => removeFreeLayer(l.id));
      box.appendChild(row);
    });
    syncFreeProps();
  }

  function selectFreeLayer(id) {
    state.selFree = (state.selFree === id) ? null : id;
    syncFreeLayers();
    syncFreeProps();
  }

  /* 自由图层属性编辑面板（文本：内容/字号/颜色；形状：颜色/描边/类型） */
  function syncFreeProps() {
    const box = $('#freeProps');
    if (!box) return;
    const l = state.freeLayers.find((x) => x.id === state.selFree);
    if (!l) { box.hidden = true; return; }
    box.hidden = false;
    $('#freePropsKind').textContent = l.type === 'text' ? '文本属性' : l.type === 'shape' ? '形状属性' : '图片属性';

    // 文本内容编辑
    const txtWrap = $('#freePropText');
    const content = $('#freePropContent');
    txtWrap.hidden = l.type !== 'text';
    if (l.type === 'text') content.value = state.freeTexts[l.id] || '';

    // 字号（仅文本）
    const sizeWrap = $('#freePropSize');
    const sizeVal = $('#freePropSizeVal');
    sizeWrap.hidden = l.type !== 'text';
    if (l.type === 'text') {
      const fs = l.fontSize || 0.24;
      $('#freePropSizeRange').value = Math.round(fs * 100);
      sizeVal.textContent = Math.round(fs * 100) + '%';
    }

    // 填充颜色（文本=文字色；形状=填充色）
    const colorWrap = $('#freePropColor');
    const colorVal = $('#freePropColorVal');
    colorWrap.hidden = l.type === 'img';
    if (l.type !== 'img') {
      $('#freePropColorInput').value = l.color || '#101010';
      colorVal.textContent = (l.color || '#101010').toUpperCase();
    }

    // 形状专属：描边开关/颜色、圆角、线宽
    const shapeWrap = $('#freePropShape');
    shapeWrap.hidden = l.type !== 'shape';
    if (l.type === 'shape') {
      $('#freePropBorder').checked = !!l.border;
      $('#freePropBorderColor').value = l.borderColor || '#101010';
      $('#freePropBorderColorVal').textContent = (l.borderColor || '#101010').toUpperCase();
      $('#freePropFill').checked = l.fill == null ? true : l.fill;
      $('#freePropRadius').value = l.radius || 0;
      $('#freePropRadiusVal').textContent = (l.radius || 0) + '%';
      $('#freePropLw').value = Math.round((l.lineWidth || 0.04) * 100);
      $('#freePropLwVal').textContent = Math.round((l.lineWidth || 0.04) * 100) + '%';
    }
  }

  function editFreeText(id) {
    const l = state.freeLayers.find((x) => x.id === id);
    if (!l || l.type !== 'text') return;
    state.selFree = id;
    const v = window.prompt('编辑文本内容：', state.freeTexts[id] || '');
    if (v == null) { syncFreeLayers(); return; }
    pushHistory();
    state.freeTexts[id] = v;
    const lay = state.freeLayers.find((x) => x.id === id);
    if (lay) lay.text = v;
    schedule();
    syncFreeLayers();
  }

  function buildMaterials() {
    const box = $('#mats');
    box.innerHTML = '';
    buildMatGroup();
    matGroup.forEach((m) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mat';
      b.dataset.kind = m.id;
      b.innerHTML = `<canvas width="200" height="267"></canvas><span class="mono">${m.cn}</span>`;
      b.addEventListener('click', () => {
        const cv = material(m.id, state.matSeed, 1000, 1400);
        useCanvas(cv, `GEN_${m.id.toUpperCase()}.PNG`, `已生成素材 · ${m.cn}`);
      });
      box.appendChild(b);
    });
    drawMatThumbs();
    $('#btnMats').addEventListener('click', () => {
      state.matSeed = Math.floor(Math.random() * 90000) + 10;
      // 重新铺一组：先清空再建，保证「换一组」真的换出不同的素材组合
      buildMatGroup();
      matGroup.forEach((m, i) => {
        const b = box.querySelectorAll('.mat')[i];
        if (!b) return;
        b.dataset.kind = m.id;
        b.querySelector('span').textContent = m.cn;
      });
      drawMatThumbs();
      toast(`已换一组 · 共 ${GF.MATERIALS.length} 份素材池`);
    });
  }

  function drawMatThumbs() {
    const [rw, rh] = RATIO[state.ratio];
    $$('#mats .mat').forEach((b) => {
      const cv = b.querySelector('canvas');
      const W = 200, H = Math.round(W * rh / rw);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const src = material(b.dataset.kind, state.matSeed, W, H);
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(src, 0, 0);
    });
  }

  /* ---------------- 导出 / 预览 ---------------- */
  function buildExportCanvas(scale) {
    const [W, H] = RATIO[state.ratio];
    const cv = GF.mk(W * scale, H * scale);
    const ctx = cv.getContext('2d');
    ctx.scale(scale, scale);
    const spec = currentSpec();
    const prev = GF.Eff.maxpx;
    GF.Eff.maxpx = Math.min(2600, 1400 * scale);
    imgCache.clear();
    try {
      drawSpec(ctx, W, H, spec, spec.keyBase + '~export' + scale, {});
    } finally {
      GF.Eff.maxpx = prev;
    }
    return cv;
  }

  function exportName(scale) {
    const p = cur();
    const lay = GF.layoutsFor(p).find((l) => l.id === state.layout);
    const rn = { p: '竖版', s: '方版', l: '横版' }[state.ratio];
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    return `格律_${p.cn}_${lay ? lay.name : ''}_${rn}_${scale}x_${stamp}.${state.fmt === 'jpg' ? 'jpg' : 'png'}`;
  }

  function doExport() {
    const s = state.scale;
    const isJpg = state.fmt === 'jpg';
    $('#btnExport').disabled = true;
    setStatus('EXPORTING', true);
    setTimeout(() => {
      try {
        const cv = buildExportCanvas(s);
        const done = (blob) => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = exportName(s);
          document.body.appendChild(a);
          a.click();
          setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
          setStatus('READY', false);
          $('#btnExport').disabled = false;
          toast(`已导出 ${cv.width} × ${cv.height} ${isJpg ? 'JPG' : 'PNG'}`);
          thumbsLazy();
        };
        if (isJpg) cv.toBlob(done, 'image/jpeg', 0.92);
        else cv.toBlob(done, 'image/png');
      } catch (e) {
        console.error(e);
        setStatus('ERROR', false);
        $('#btnExport').disabled = false;
        toast('导出失败，请重试或换一张图');
      }
    }, 40);
  }

  /* ---------------- 全屏预览 ---------------- */
  let lbActual = false;
  let lbReturnFocus = null;

  function refreshLightbox() {
    const cv = buildExportCanvas(1);
    $('#lbImg').src = cv.toDataURL('image/jpeg', 0.94);
    const p = cur();
    const lay = GF.layoutsFor(p).find((l) => l.id === state.layout);
    $('#lbTitle').textContent = `${p.no} / ${p.cn} · ${lay ? lay.name : ''}`;
    const [W, H] = RATIO[state.ratio];
    $('#lbMeta').textContent = `${W} × ${H} · 显示 ${lbActual ? '1:1' : '适应窗口'} · ← → 切换风格`;
    thumbsLazy();
  }

  function openLightbox() {
    lbReturnFocus = document.activeElement;
    lbActual = false;
    refreshLightbox();
    $('#lbStage').classList.remove('is-actual');
    $('#lbZoom').textContent = '适应';
    $('#lightbox').hidden = false;
    document.body.classList.add('is-locked');
    setTimeout(() => { try { $('#lbClose').focus(); } catch (e) { /* ignore */ } }, 30);
  }

  function closeLightbox() {
    const box = $('#lightbox');
    if (box.hidden) return;
    box.hidden = true;
    document.body.classList.remove('is-locked');
    if (lbReturnFocus && lbReturnFocus.focus) { try { lbReturnFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  function toggleLightboxZoom() {
    lbActual = !lbActual;
    $('#lbStage').classList.toggle('is-actual', lbActual);
    $('#lbZoom').textContent = lbActual ? '1:1' : '适应';
    const [W, H] = RATIO[state.ratio];
    $('#lbMeta').textContent = `${W} × ${H} · 显示 ${lbActual ? '1:1' : '适应窗口'} · ← → 切换风格`;
  }

  /* ---------------- 事件绑定 ---------------- */
  function bindFreeProps() {
    const commit = debounce(() => pushHistory(), 420);
    const curFree = () => state.freeLayers.find((x) => x.id === state.selFree);
    const refresh = () => { schedule(); syncFreeProps(); commit(); };

    $('#freePropContent').addEventListener('input', (e) => {
      const l = curFree();
      if (!l || l.type !== 'text') return;
      state.freeTexts[l.id] = e.target.value;
      l.text = e.target.value;
      schedule();
      commit();
    });

    $('#freePropSizeRange').addEventListener('input', (e) => {
      const l = curFree();
      if (!l || l.type !== 'text') return;
      l.fontSize = +e.target.value / 100;
      $('#freePropSizeVal').textContent = e.target.value + '%';
      schedule();
      commit();
    });

    $('#freePropColorInput').addEventListener('input', (e) => {
      const l = curFree();
      if (!l) return;
      l.color = e.target.value;
      $('#freePropColorHex').textContent = e.target.value.toUpperCase();
      $('#freePropColorVal').textContent = e.target.value.toUpperCase();
      schedule();
      commit();
    });

    // 形状专属
    $('#freePropFill').addEventListener('change', (e) => {
      const l = curFree();
      if (!l || l.type !== 'shape') return;
      l.fill = e.target.checked;
      refresh();
    });
    $('#freePropBorder').addEventListener('change', (e) => {
      const l = curFree();
      if (!l || l.type !== 'shape') return;
      l.border = e.target.checked;
      refresh();
    });
    $('#freePropBorderColor').addEventListener('input', (e) => {
      const l = curFree();
      if (!l || l.type !== 'shape') return;
      l.borderColor = e.target.value;
      $('#freePropBorderColorVal').textContent = e.target.value.toUpperCase();
      schedule();
      commit();
    });
    $('#freePropRadius').addEventListener('input', (e) => {
      const l = curFree();
      if (!l || l.type !== 'shape') return;
      l.radius = +e.target.value;
      $('#freePropRadiusVal').textContent = e.target.value + '%';
      schedule();
      commit();
    });
    $('#freePropLw').addEventListener('input', (e) => {
      const l = curFree();
      if (!l || l.type !== 'shape') return;
      l.lineWidth = +e.target.value / 100;
      $('#freePropLwVal').textContent = e.target.value + '%';
      schedule();
      commit();
    });
  }

  /* 图片操作工具条事件绑定 */
  function bindImgTools() {
    const commit = debounce(() => pushHistory(), 420);
    // 透明度
    $('#imgOpacity').addEventListener('input', (e) => {
      state.imgOpacity = +e.target.value / 100;
      $('#imgOpacityVal').textContent = e.target.value + '%';
      imgCache.clear();
      schedule();
      thumbsLazy();
      commit();
    });
    // 滤镜
    $$('#imgFilterSeg button').forEach((b) => {
      b.addEventListener('click', () => {
        pushHistory();
        state.imgFilter = b.dataset.filter;
        $$('#imgFilterSeg button').forEach((x) => {
          const on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        commitImgOps();
      });
    });
    // 亮度 / 对比度 / 饱和度
    $('#imgBright').addEventListener('input', (e) => {
      state.imgAdj.b = +e.target.value;
      $('#imgBrightVal').textContent = e.target.value;
      imgCache.clear(); schedule(); thumbsLazy(); commit();
    });
    $('#imgContrast').addEventListener('input', (e) => {
      state.imgAdj.c = +e.target.value;
      $('#imgContrastVal').textContent = e.target.value;
      imgCache.clear(); schedule(); thumbsLazy(); commit();
    });
    $('#imgSat').addEventListener('input', (e) => {
      state.imgAdj.s = +e.target.value / 100;
      $('#imgSatVal').textContent = e.target.value + '%';
      imgCache.clear(); schedule(); thumbsLazy(); commit();
    });
    // 删除
    $('#btnDelImg').addEventListener('click', deleteImage);
    // 重置全部调整
    $('#btnResetImg').addEventListener('click', () => {
      pushHistory();
      resetImgOps();
      syncImgToolbar();
      commitImgOps();
      toast('已重置图片调整');
    });
  }

  /* ---------------- 图片精加工（主色提取 / 色块图 / 分形图） ---------------- */
  function refineLoading(on) {
    const el = $('#refineLoading');
    if (el) el.hidden = !on;
  }
  function refineShow(cv, label) {
    const wrap = $('#refineWrap');
    const canvas = $('#refineCanvas');
    const ph = $('#refinePlaceholder');
    const badge = $('#refineBadge');
    if (!canvas || !cv) return;
    canvas.width = cv.width;
    canvas.height = cv.height;
    canvas.getContext('2d').drawImage(cv, 0, 0);
    if (ph) ph.style.display = 'none';
    if (badge) badge.textContent = label || '已生成';
  }
  function refineClear() {
    const canvas = $('#refineCanvas');
    const ph = $('#refinePlaceholder');
    const badge = $('#refineBadge');
    if (canvas) { canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); canvas.width = 240; canvas.height = 320; }
    if (ph) ph.style.display = '';
    if (badge) badge.textContent = '—';
  }
  function refineErr(msg) {
    refineLoading(false);
    toast(msg || '生成失败，请确认已导入图片');
    const badge = $('#refineBadge');
    if (badge) badge.textContent = '出错';
  }

  function genBlock() {
    if (!state.img) { refineErr('请先导入一张图片'); return; }
    const blocks = parseInt($('#refineBlock').value, 10) || 16;
    refineLoading(true);
    setStatus('REFINING', true);
    setTimeout(() => {
      try {
        const pal = GF.Refine.extractPalette(state.img, 12);
        const cv = GF.Refine.blockImagePalette(state.img, blocks, pal || [[0, 0, 0]]);
        if (!cv) { refineErr(); setStatus('READY', false); return; }
        state.refine.block = cv;
        refineShow(cv, `色块 ${blocks}`);
        setStatus('READY', false);
        toast(`已生成色块图 · 精度 ${blocks} · 主色 ${pal ? pal.length : 0} 个`);
      } catch (e) {
        console.error(e);
        refineErr();
        setStatus('READY', false);
      } finally {
        refineLoading(false);
      }
    }, 30);
  }

  function genDuotone() {
    if (!state.img) { refineErr('请先导入一张图片'); return; }
    const levels = parseInt($('#refineLevels').value, 10) || 16;
    const dark = $('#refineDark').value || '#160A0A';
    const light = $('#refineLight').value || '#E33A2B';
    refineLoading(true);
    setStatus('REFINING', true);
    setTimeout(() => {
      try {
        // 基于色块图（优先用已生成的色块，否则现生成一份）做双色调映射
        let base = state.refine.block;
        if (!base) {
          const blocks = parseInt($('#refineBlock').value, 10) || 16;
          const pal = GF.Refine.extractPalette(state.img, 12);
          base = GF.Refine.blockImagePalette(state.img, blocks, pal || [[0, 0, 0]]);
          if (base) state.refine.block = base;
        }
        if (!base) { refineErr('请先生成色块图'); setStatus('READY', false); return; }
        const cv = GF.Refine.duotone(base, dark, light, levels, 1.15);
        if (!cv) { refineErr(); setStatus('READY', false); return; }
        state.refine.duotone = cv;
        state.refine.dark = dark;
        state.refine.light = light;
        refineShow(cv, `双色调 ${levels}`);
        setStatus('READY', false);
        toast(`已生成双色调图 · ${dark} → ${light} · ${levels} 级`);
      } catch (e) {
        console.error(e);
        refineErr();
        setStatus('READY', false);
      } finally {
        refineLoading(false);
      }
    }, 30);
  }

  function bindRefine() {
    // 色块精度滑块回显
    $('#refineBlock').addEventListener('input', (e) => {
      $('#refineBlockVal').textContent = e.target.value;
      $('#refineHint').textContent = '色块精度已调整，点击「生成色块图」重新生成。';
    });
    // 双色调精度滑块回显
    $('#refineLevels').addEventListener('input', (e) => {
      $('#refineLevelsVal').textContent = e.target.value;
      $('#refineHint').textContent = '双色调精度已调整，点击「生成双色调」重新生成。';
    });
    // 双色调颜色（暗部/亮部）
    $('#refineDark').addEventListener('input', (e) => {
      state.refine.dark = e.target.value;
      $('#refineDarkHex').textContent = e.target.value.toUpperCase();
      $('#refineHint').textContent = '暗部色已调整，点击「生成双色调」重新生成。';
    });
    $('#refineLight').addEventListener('input', (e) => {
      state.refine.light = e.target.value;
      $('#refineLightHex').textContent = e.target.value.toUpperCase();
      $('#refineHint').textContent = '亮部色已调整，点击「生成双色调」重新生成。';
    });
    $('#btnGenBlock').addEventListener('click', genBlock);
    $('#btnGenDuotone').addEventListener('click', genDuotone);
    $('#btnApplyRefine').addEventListener('click', () => {
      const cv = state.refine.duotone || state.refine.block;
      if (!cv) { toast('请先生成色块图或双色调图'); return; }
      pushHistory();
      useCanvas(cv, `REFINED_${Date.now().toString(36).toUpperCase()}.PNG`, '已应用精加工结果');
      toast('已把精加工结果应用为当前图片');
    });
  }

  function bind() {
    const file = $('#file');
    const btnImport = $('#btnImport');
    btnImport.addEventListener('click', () => file.click());
    btnImport.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
    file.addEventListener('change', (e) => { loadFile(e.target.files[0]); file.value = ''; });

    ['dragenter', 'dragover'].forEach((ev) =>
      btnImport.addEventListener(ev, (e) => { e.preventDefault(); btnImport.classList.add('is-over'); })
    );
    ['dragleave', 'drop'].forEach((ev) =>
      btnImport.addEventListener(ev, (e) => { e.preventDefault(); btnImport.classList.remove('is-over'); })
    );
    btnImport.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btnImport.classList.remove('is-over');
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadFile(f);
    });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadFile(f);
    });
    window.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const it of items) {
        if (it.type.indexOf('image') === 0) { loadFile(it.getAsFile()); break; }
      }
    });

    const commitText = debounce(() => pushHistory(), 480);
    const bindText = (sel, key) => {
      $(sel).addEventListener('input', (e) => {
        state[key] = e.target.value;
        state.dirty[key] = e.target.value.trim().length > 0;
        if (key === 'title') {
          titleMetrics = null;
          $('#textCount').textContent = `${[...e.target.value].length} / 24`;
        }
        schedule();
        commitText();
        if (key === 'title') updateTypeNote();
      });
      $(sel).addEventListener('focus', () => { HISTORY.mute = false; });
    };
    bindText('#inpTitle', 'title');
    bindText('#inpSub', 'sub');
    bindText('#inpMeta', 'meta');

    $$('#ratioSeg button').forEach((b) =>
      b.addEventListener('click', () => {
        if (state.ratio === b.dataset.ratio) return;
        pushHistory();
        $$('#ratioSeg button').forEach((x) => {
          const on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        state.ratio = b.dataset.ratio;
        state.selLayer = null;
        schedule();
        thumbsLazy();
        drawMatThumbs();
        $$('#heroIndex .idx__item.is-open').forEach((li) => drawHeroPreview(li, GF.byId(li.dataset.id)));
        if (state.compare) renderCompare();
      })
    );

    $$('#focal button').forEach((el) => {
      el.addEventListener('click', () => {
        pushHistory();
        state.fx = parseFloat(el.dataset.fx);
        state.fy = parseFloat(el.dataset.fy);
        setFocalUI(state.fx, state.fy);
        imgCache.clear();
        schedule();
        thumbsLazy();
      });
      el.addEventListener('keydown', (e) => {
        const cells = $$('#focal button');
        const i = cells.indexOf(el);
        const map = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
        if (!(e.key in map)) return;
        e.preventDefault();
        const n = cells[clamp(i + map[e.key], 0, 8)];
        if (n) n.focus();
      });
    });

    canvas.addEventListener('click', (e) => {
      if (state.editor || !state.focalOn) return;
      pushHistory();
      const r = canvas.getBoundingClientRect();
      state.fx = clamp((e.clientX - r.left) / r.width, 0, 1);
      state.fy = clamp((e.clientY - r.top) / r.height, 0, 1);
      setFocalUI(state.fx, state.fy);
      imgCache.clear();
      schedule();
      thumbsLazy();
    });

    $$('#swatches button').forEach((b) =>
      b.addEventListener('click', () => {
        pushHistory();
        setPalette({ accent: b.dataset.accent });
      })
    );
    $('#colAccent').addEventListener('input', (e) => setPalette({ accent: e.target.value }));
    $('#colPaper').addEventListener('input', (e) => setPalette({ paper: e.target.value }));
    $('#colInk').addEventListener('input', (e) => setPalette({ ink: e.target.value }));
    $('#colAlt').addEventListener('input', (e) => {
      state.accent2 = e.target.value;
      $('#altHex').textContent = state.accent2.toUpperCase();
      imgCache.clear();
      schedule();
      thumbsLazy();
      updateColorNote();
      commitPalette();
    });
    $('#altToggle').addEventListener('change', (e) => {
      pushHistory();
      state.altOn = e.target.checked;
      imgCache.clear();
      schedule();
      thumbsLazy();
      updateColorNote();
    });
    $('#btnFixAccent').addEventListener('click', fixAccentContrast);

    /* 图片操作工具条（裁剪 / 编辑 / 透明度 / 删除） */
    bindImgTools();

    $('#guideToggle').addEventListener('change', (e) => {
      state.guides = e.target.checked;
      writePrefs();
      schedule();
    });

    /* 构图焦点开关 */
    $('#focalToggle').addEventListener('change', (e) => {
      state.focalOn = e.target.checked;
      writePrefs();
      syncFocalToggle();
      // 关闭时复位视图变换，避免残留
      if (!state.focalOn) {
        state.view = { scale: 1, x: 0, y: 0 };
        canvas.style.transform = '';
      }
      canvas.style.cursor = (!state.editor && !state.focalOn) ? 'grab' : 'crosshair';
      $('#focalMark').hidden = !state.focalOn;
      updateFocalMark();
      updateViewBadge();
      imgCache.clear();
      schedule();
      thumbsLazy();
      window.dispatchEvent(new Event('gf:viewmode'));
    });

    $$('#scaleSeg button').forEach((b) =>
      b.addEventListener('click', () => {
        $$('#scaleSeg button').forEach((x) => {
          const on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        state.scale = parseInt(b.dataset.scale, 10);
        updateStageMeta();
      })
    );
    $$('#fmtSeg button').forEach((b) =>
      b.addEventListener('click', () => {
        $$('#fmtSeg button').forEach((x) => {
          const on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', String(on));
        });
        state.fmt = b.dataset.fmt;
        updateStageMeta();
      })
    );

    $('#btnExport').addEventListener('click', doExport);
    $('#btnFull').addEventListener('click', openLightbox);

    /* 自由图层 */
    $('#btnAddText').addEventListener('click', () => {
      const id = addFreeText();
      state.selFree = id;
      syncFreeLayers();
      // 聚焦属性面板的文本输入框，直接在面板里改内容
      setTimeout(() => { try { $('#freePropContent').focus(); } catch (e) { /* ignore */ } }, 30);
      toast('已添加文本图层 · 在属性面板编辑内容 / 字号 / 颜色');
    });
    $('#btnAddImg').addEventListener('click', () => {
      if (!state.img) { toast('请先导入一张图片'); return; }
      addFreeImage(state.img);
      toast('已添加图片图层 · 复用当前主图');
    });
    // 形状插入（参考 PPT：点开选形状，插入后可调色/描边）
    const shapeMenu = $('#freeShapeMenu');
    $('#btnAddShape').addEventListener('click', () => {
      shapeMenu.hidden = !shapeMenu.hidden;
    });
    $$('#freeShapeMenu button').forEach((b) => {
      b.addEventListener('click', () => {
        shapeMenu.hidden = true;
        const kind = b.dataset.shape;
        // 不同形状给不同默认尺寸/比例，更接近 PPT 体验
        const presets = {
          rect: { w: 0.42, h: 0.28, x: 0.12, y: 0.14 },
          ellipse: { w: 0.4, h: 0.4, x: 0.1, y: 0.1 },
          triangle: { w: 0.4, h: 0.36, x: 0.1, y: 0.12 },
          diamond: { w: 0.34, h: 0.34, x: 0.1, y: 0.1 },
          ring: { w: 0.36, h: 0.36, x: 0.1, y: 0.1 },
          line: { w: 0.5, h: 0.04, x: 0.08, y: 0.2 },
          star: { w: 0.36, h: 0.36, x: 0.1, y: 0.1 },
        };
        const ps = presets[kind] || presets.rect;
        addFreeShape(kind, ps);
        toast(`已插入${b.textContent} · 选中后可调色 / 描边 / 圆角`);
      });
    });
    $('#btnClearFree').addEventListener('click', clearFreeLayers);

    /* 自由图层属性面板 */
    bindFreeProps();
    $('#lbClose').addEventListener('click', closeLightbox);
    $('#lbZoom').addEventListener('click', toggleLightboxZoom);
    $('#lbPrev').addEventListener('click', () => { cyclePreset(-1, true); refreshLightbox(); });
    $('#lbNext').addEventListener('click', () => { cyclePreset(1, true); refreshLightbox(); });
    $('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox' || e.target.id === 'lbStage') closeLightbox(); });

    $('#btnUndo').addEventListener('click', undo);
    $('#btnRedo').addEventListener('click', redo);
    $('#btnCompare').addEventListener('click', () => setCompare(!state.compare));
    $('#btnCmpExit').addEventListener('click', () => setCompare(false));
    $('#btnPinA').addEventListener('click', () => {
      pinCurrent();
      updateCmpNames();
      renderCompare();
      toast('已把当前画面设为 A');
    });

    /* 键盘 */
    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
      const cmd = e.metaKey || e.ctrlKey;
      const lbOpen = !$('#lightbox').hidden;

      if (lbOpen) {
        if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); return; }
        if (e.key === 'Tab') {
          const f = $$('#lightbox button, #lightbox a').filter((x) => !x.disabled);
          if (!f.length) return;
          const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
          return;
        }
        if (e.key === 'ArrowLeft') { e.preventDefault(); cyclePreset(-1, true); refreshLightbox(); return; }
        if (e.key === 'ArrowRight') { e.preventDefault(); cyclePreset(1, true); refreshLightbox(); return; }
        if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); toggleLightboxZoom(); return; }
      }

      if (e.key === 'Escape') {
        closeLightbox();
        closeCrop(false);
        $('#saveForm').hidden = true;
        if (state.compare) setCompare(false);
        else if (state.selLayer) selectLayer(null, false);
        return;
      }
      if (cmd && (e.key === 'z' || e.key === 'Z')) {
        if (typing) return;
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if (cmd && e.shiftKey && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault(); doExport(); return;
      }
      if (!typing && !cmd) {
        if (e.key === '[') { e.preventDefault(); cyclePreset(-1, lbOpen); if (lbOpen) refreshLightbox(); return; }
        if (e.key === ']') { e.preventDefault(); cyclePreset(1, lbOpen); if (lbOpen) refreshLightbox(); return; }
        if ((e.key === 'f' || e.key === 'F') && !lbOpen) { e.preventDefault(); openLightbox(); return; }
      }
      if (state.editor && state.selLayer && !typing && e.key.indexOf('Arrow') === 0) {
        const step = e.shiftKey ? 0.05 : 0.01;
        if (e.key === 'ArrowLeft') nudgeLayer(-step, 0);
        else if (e.key === 'ArrowRight') nudgeLayer(step, 0);
        else if (e.key === 'ArrowUp') nudgeLayer(0, -step);
        else if (e.key === 'ArrowDown') nudgeLayer(0, step);
        else return;
        e.preventDefault();
      }
    });

    window.addEventListener('resize', debounce(() => {
      if (state.compare) renderCompare();
      $$('#heroIndex .idx__item.is-open').forEach((li) => drawHeroPreview(li, GF.byId(li.dataset.id)));
    }, 180));

    /* 平滑滚动 */
    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href');
        if (id.length < 2) return;
        const t = document.querySelector(id);
        if (!t) return;
        e.preventDefault();
        if (id === '#styles') {
          gotoStudio(t);
          setTimeout(() => {
            const panel = $('#panel');
            if (panel && panel.scrollHeight > panel.clientHeight) {
              panel.scrollTo({ top: Math.max(0, t.offsetTop - 46), behavior: 'smooth' });
            }
          }, 380);
          return;
        }
        const panel = $('#panel');
        const inPanel = panel && panel.contains(t);
        const anchor = inPanel ? $('#studio') : (id === '#studio' ? ($('.studio__wrap') || t) : t);
        const y = anchor.getBoundingClientRect().top + window.scrollY - 58;
        window.scrollTo({ top: y, behavior: 'smooth' });
        if (!inPanel) settleTop(anchor);
        if (inPanel && panel.scrollHeight > panel.clientHeight) {
          panel.scrollTo({ top: Math.max(0, t.offsetTop - 46), behavior: 'smooth' });
        }
      });
    });

    $('#heroBrowse').addEventListener('click', (e) => {
      e.preventDefault();
      const wrap = $('#heroIndexWrap');
      wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const idx = wrap.querySelector('.idx');
      idx.classList.remove('is-flash');
      void idx.offsetWidth;
      idx.classList.add('is-flash');
      setTimeout(() => idx.classList.remove('is-flash'), 1200);
      if (window.innerWidth <= 1000) {
        const first = wrap.querySelector('.idx__row');
        if (first && !wrap.querySelector('.idx__item.is-open')) first.click();
      }
    });
  }

  /* ---------------- 面板步骤轨 / 导航当前态 ---------------- */
  function initSteps() {
    const panel = $('#panel');
    const btns = $$('#psteps button');
    const blocks = btns.map((b) => document.getElementById(b.dataset.step)).filter(Boolean);
    if (!panel || !blocks.length) return;
    btns.forEach((b) => b.addEventListener('click', () => {
      const t = document.getElementById(b.dataset.step);
      if (!t) return;
      if (b.dataset.step === 'blkAdv' && !$('#blkAdv').open) $('#blkAdv').open = true;
      if (panel.scrollHeight > panel.clientHeight + 4) {
        panel.scrollTo({ top: Math.max(0, t.offsetTop - 44), behavior: 'smooth' });
      } else {
        const y = t.getBoundingClientRect().top + window.scrollY - 58 - 24 - stageReserve();
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }));
    const setOn = (id) => btns.forEach((b) => b.classList.toggle('is-on', b.dataset.step === id));
    const visible = new Set();
    const res = stageReserve();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) visible.add(en.target.id);
        else visible.delete(en.target.id);
      });
      const first = blocks.find((b) => visible.has(b.id));
      if (first) setOn(first.id);
    }, { root: panel.scrollHeight > panel.clientHeight + 4 ? panel : null, rootMargin: res ? `-${Math.round(res + 48)}px 0px -34% 0px` : '-42px 0px -62% 0px', threshold: 0 });
    blocks.forEach((b) => io.observe(b));
    setOn('blkImg');
  }

  /* 移动端：舞台吸顶后收窄，保证下方面板有足够可读区域 */
  function initStagePin() {
    const stage = $('.stage');
    const wrap = $('.studio__wrap');
    if (!stage || !wrap) return;
    let pinned = false;
    let raf = 0;
    const navH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 58;
    const apply = (v) => {
      if (v === pinned) return;
      pinned = v;
      stage.classList.toggle('is-pinned', v);
    };
    const calc = () => {
      raf = 0;
      if (!window.matchMedia('(max-width:900px)').matches || stage.classList.contains('is-comparing')) { apply(false); return; }
      const r = wrap.getBoundingClientRect();
      const into = navH() - r.top;      // 舞台自然顶部越过导航的高度
      const left = r.bottom - navH();   // 工作台还剩多少内容
      if (pinned) { if (into < 64 || left < 300) apply(false); }
      else if (into > 132 && left > 360) apply(true);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(calc); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('gf:stagepin', onScroll);
    calc();
  }

  function initNav() {
    const links = $$('#navLinks a');
    const prog = $('#navProg');
    const secs = ['#studio', '#process', '#foot'].map((s) => document.querySelector(s)).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const id = '#' + en.target.id;
        links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === id));
      });
    }, { threshold: 0.05, rootMargin: '-20% 0px -55% 0px' });
    secs.forEach((s) => io.observe(s));
    const onScroll = () => {
      const h = document.documentElement;
      const max = Math.max(1, h.scrollHeight - h.clientHeight);
      const p = clamp(window.scrollY / max, 0, 1);
      if (prog) prog.style.width = (p * 100).toFixed(2) + '%';
      if (window.scrollY < 200) links.forEach((a) => a.classList.remove('is-active'));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------------- 偏好 ---------------- */
  function readPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (p && typeof p.guides === 'boolean') {
        state.guides = p.guides;
        $('#guideToggle').checked = p.guides;
      }
      if (p && typeof p.focalOn === 'boolean') {
        state.focalOn = p.focalOn;
      }
      if (p && typeof p.advOpen === 'boolean' && $('#blkAdv')) $('#blkAdv').open = p.advOpen;
    } catch (e) { /* ignore */ }
  }
  function writePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ guides: state.guides, focalOn: state.focalOn, advOpen: $('#blkAdv').open }));
    } catch (e) { /* ignore */ }
  }

  /* ---------------- 动画 ---------------- */
  function reveals() {
    const els = $$('.sec-head, .step, .studio__wrap, .foot__top, .hero__right, .hero__left');
    els.forEach((el) => el.classList.add('reveal'));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      }),
      { threshold: 0.08, rootMargin: '0px 0px -8% 0px' }
    );
    els.forEach((el) => io.observe(el));
  }

  function intro() {
    const el = $('#intro');
    const num = $('#introNum');
    const bar = $('#introBar');
    const msgs = ['LOADING TYPEFACES', 'PREPARING GRID', 'CALIBRATING INK', 'READY'];
    const store = {
      get() { try { return sessionStorage.getItem('gf_intro'); } catch (e) { return null; } },
      set() { try { sessionStorage.setItem('gf_intro', '1'); } catch (e) { /* ignore */ } },
    };
    if (!el) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (store.get() || reduce) {
      el.remove();
      document.body.classList.add('is-ready');
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.classList.add('is-done');
      document.body.classList.add('is-ready');
      store.set();
      setTimeout(() => { if (el.parentNode) el.remove(); }, 900);
    };
    el.addEventListener('click', finish);
    el.style.cursor = 'pointer';
    el.title = '点击跳过';

    const t0 = performance.now();
    const dur = 760;
    function tick(now) {
      if (done) return;
      const t = Math.min(1, (now - t0) / dur);
      num.textContent = String(Math.floor(t * 100)).padStart(3, '0');
      bar.style.width = (t * 100).toFixed(1) + '%';
      $('#introMsg').textContent = msgs[Math.min(3, Math.floor(t * 4))];
      if (t < 1) requestAnimationFrame(tick);
      else setTimeout(finish, 140);
    }
    requestAnimationFrame(tick);
  }

  /* ---------------- 启动 ---------------- */
  async function start() {
    intro();
    buildPresets();
    buildMaterials();
    buildFonts();
    buildHeroIndex();
    buildLayouts();
    renderSaved();
    bind();
    initEditor();
    initViewPan();
    bindCrop();
    bindRefine();
    initSaved();
    initSteps();
    initStagePin();
    initNav();
    readPrefs();
    if ($('#blkAdv')) $('#blkAdv').addEventListener('toggle', writePrefs);
    reveals();

    try {
      await Promise.race([
        Promise.all([
          document.fonts.load('400 100px "Archivo Black"'),
          document.fonts.load('700 100px "Space Grotesk"'),
          document.fonts.load('400 100px "JetBrains Mono"'),
        ]),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
      await document.fonts.ready;
    } catch (e) { /* ignore */ }

    const p = cur();
    state.title = p.def.title;
    state.sub = p.def.sub;
    state.meta = p.def.meta;
    pullPalette(p);

    const cv = photo('mist');
    state.img = cv;
    state.imgName = 'SAMPLE_MIST.PNG';
    updatePreview(cv.toDataURL('image/jpeg', 0.7), state.imgName, 'PROCEDURAL');

    HISTORY.stack = [];
    HISTORY.idx = -1;
    syncAll();
    syncFocalToggle();
    setFocalUI(state.fx, state.fy);
    renderNow();
    pushHistory();
    /* 首帧渲染后把基线收敛为单条，避免开场就存在一条“不可见”的历史 */
    setTimeout(() => {
      HISTORY.stack = [snapshot()];
      HISTORY.idx = 0;
      syncHistoryUI();
    }, 420);
    setTimeout(() => renderThumbs(true), 80);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
