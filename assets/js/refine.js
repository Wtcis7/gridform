/* ============================================================
   refine.js — 图片精加工（主色提取 / 色块图 / 双色调）
   ------------------------------------------------------------
   暴露 GF.Refine：
   · extractPalette(img, n)  中位切分提取 n 个主色
   · blockImage(img, blocks)  按网格平均色生成色块图（不量化）
   · blockImagePalette(img, blocks, palette)  色块映射到主色
   · duotone(src, dark, light, levels, contrast)  双色调（暗部→dark、亮部→light）
   所有函数返回 canvas；错误时返回 null。
   ============================================================ */
(function () {
  const GF = window.GF;

  /* 把任意图像源（<img> 或 <canvas>）画到指定尺寸的画布，返回画布 */
  function toCanvas(src, W, H) {
    const w = Math.max(1, Math.round(W));
    const h = Math.max(1, Math.round(H));
    const cv = GF.mk(w, h);
    const ctx = cv.getContext('2d');
    ctx.drawImage(src, 0, 0, w, h);
    return cv;
  }

  /* 读取像素（降采样到 maxDim 以控制计算量） */
  function samplePixels(src, maxDim) {
    const iw = src.naturalWidth || src.width || 1;
    const ih = src.naturalHeight || src.height || 1;
    const s = Math.min(1, maxDim / Math.max(iw, ih));
    const w = Math.max(1, Math.round(iw * s));
    const h = Math.max(1, Math.round(ih * s));
    const cv = toCanvas(src, w, h);
    return { cv, w, h, data: cv.getContext('2d').getImageData(0, 0, w, h).data };
  }

  /* ---------------- 颜色工具 ---------------- */
  function rgb(hex) {
    if (Array.isArray(hex)) return hex;
    const h = String(hex).replace('#', '');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hex([r, g, b]) {
    return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  }
  const dist = (a, b) => {
    const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
    return dr * dr + dg * dg + db * db;
  };
  const avg = (arr) => {
    if (!arr.length) return [0, 0, 0];
    let r = 0, g = 0, b = 0;
    for (const c of arr) { r += c[0]; g += c[1]; b += c[2]; }
    return [r / arr.length, g / arr.length, b / arr.length];
  };

  /* ---------------- 主色提取（中位切分） ---------------- */
  function extractPalette(src, n) {
    try {
      const { data } = samplePixels(src, 120);
      const pixels = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue; // 忽略透明
        pixels.push([data[i], data[i + 1], data[i + 2]]);
      }
      if (!pixels.length) return null;
      let buckets = [pixels];
      while (buckets.length < n) {
        // 找方差最大的桶
        let bi = 0, bmax = -1, bchan = 0;
        buckets.forEach((b, idx) => {
          for (let ch = 0; ch < 3; ch++) {
            const vals = b.map((p) => p[ch]);
            const mn = Math.min(...vals), mx = Math.max(...vals);
            const range = mx - mn;
            if (range > bmax) { bmax = range; bi = idx; bchan = ch; }
          }
        });
        if (bmax < 1) break;
        const bucket = buckets[bi];
        bucket.sort((a, b) => a[bchan] - b[bchan]);
        const mid = bucket.length >> 1;
        if (!mid) break;
        buckets.splice(bi, 1, bucket.slice(0, mid), bucket.slice(mid));
      }
      return buckets.map(avg).map((c) => c.map(Math.round));
    } catch (e) { console.warn(e); return null; }
  }

  /* ---------------- 色块图（网格平均色） ---------------- */
  function blockImage(src, blocks) {
    try {
      const n = Math.max(2, Math.round(blocks));
      const iw = src.naturalWidth || src.width;
      const ih = src.naturalHeight || src.height;
      const out = GF.mk(iw, ih);
      const ctx = out.getContext('2d');
      // 采样到 n×n 网格（按比例）
      const cols = n, rows = Math.max(1, Math.round(n * (ih / iw)));
      const sampled = toCanvas(src, cols, rows);
      const data = sampled.getContext('2d').getImageData(0, 0, cols, rows).data;
      const bw = iw / cols, bh = ih / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = (r * cols + c) * 4;
          ctx.fillStyle = `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`;
          ctx.fillRect(c * bw, r * bh, bw + 0.5, bh + 0.5);
        }
      }
      return out;
    } catch (e) { console.warn(e); return null; }
  }

  /* 色块图 + 主色映射（更接近「主色块提取」的成品） */
  function blockImagePalette(src, blocks, palette) {
    try {
      const n = Math.max(2, Math.round(blocks));
      const iw = src.naturalWidth || src.width;
      const ih = src.naturalHeight || src.height;
      const out = GF.mk(iw, ih);
      const ctx = out.getContext('2d');
      const cols = n, rows = Math.max(1, Math.round(n * (ih / iw)));
      const sampled = toCanvas(src, cols, rows);
      const data = sampled.getContext('2d').getImageData(0, 0, cols, rows).data;
      const bw = iw / cols, bh = ih / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = (r * cols + c) * 4;
          const px = [data[i], data[i + 1], data[i + 2]];
          let best = palette[0], bd = Infinity;
          for (const p of palette) {
            const d = dist(px, p);
            if (d < bd) { bd = d; best = p; }
          }
          ctx.fillStyle = `rgb(${best[0]},${best[1]},${best[2]})`;
          ctx.fillRect(c * bw, r * bh, bw + 0.5, bh + 0.5);
        }
      }
      return out;
    } catch (e) { console.warn(e); return null; }
  }

  /* ---------------- 双色调（Duotone，基于色块图） ---------------- */
  /*
     把图像暗部映射为 dark 色、亮部映射为 light 色，中间调由两者线性混合。
     levels: 色阶量化（过渡色阶数，越大过渡越细腻），即「双色调精度」。
     contrast: 对比度增强（>1 让暗部/亮部更纯粹）。
  */
  function duotone(src, dark, light, levels, contrast) {
    try {
      if (!src) return null;
      const w = src.width, h = src.height;
      const out = GF.mk(w, h);
      const octx = out.getContext('2d');
      octx.drawImage(src, 0, 0);
      const data = octx.getImageData(0, 0, w, h).data;
      const d = rgb(dark || '#160A0A');
      const l = rgb(light || '#E33A2B');
      const lv = Math.max(2, Math.round(levels || 16));
      const k = contrast == null ? 1.15 : contrast;
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a === 0) { data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = 0; continue; }
        // 亮度（感知加权）
        let lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        // 对比度 S 曲线：把中间调向两端推
        let t = (lum - 0.5) * k + 0.5;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        // 色阶量化（双色调精度：过渡被切成 lv 档）
        t = Math.round(t * (lv - 1)) / (lv - 1);
        data[i] = Math.round(d[0] + (l[0] - d[0]) * t);
        data[i + 1] = Math.round(d[1] + (l[1] - d[1]) * t);
        data[i + 2] = Math.round(d[2] + (l[2] - d[2]) * t);
      }
      octx.putImageData(new ImageData(data, w, h), 0, 0);
      return out;
    } catch (e) { console.warn(e); return null; }
  }

  GF.Refine = {
    extractPalette,
    blockImage,
    blockImagePalette,
    duotone,
  };
})();
