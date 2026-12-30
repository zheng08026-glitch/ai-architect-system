// 國土測繪圖資服務雲的畫面 → 對到地圖上：會員自己開的網站、自己帶回來的畫面，和同一張底圖（臺灣通用電子地圖）比對，算出位置和比例。
// 只用底圖比對，不呼叫中心的地籍服務；畫面留在瀏覽器裡，不上傳。
export const Z = 19, TILE = 256, WORLD = TILE * 2 ** Z;
export const siteUrl = (lon, lat) => `https://maps.nlsc.gov.tw/go/${lon.toFixed(6)}/${lat.toFixed(6)}/${Z}/EMAP/DMAPS`;   // 直接開到這個位置，地籍線已經打開
export const toWorld = (lon, lat) => { const s = Math.sin(lat * Math.PI / 180); return [(lon + 180) / 360 * WORLD, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD]; };
export const toLonLat = (x, y) => [x / WORLD * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / WORLD))) * 180 / Math.PI];

// ---------- 特徵：亮度扣掉附近的平均。洋紅色的地籍線、地號底圖沒有，先挖掉 ----------
const isPink = (r, g, b) => Math.min(r, b) - g > 28 && Math.abs(r - b) < 90;
export function lum(img, pink) {   // → { v：亮度和權重的積分圖 }，任意倍率取平均都很快
  const { data, W, H } = img, I = new Float64Array((W + 1) * (H + 1)), N = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let a = 0, n = 0;
    for (let x = 0; x < W; x++) {
      const p = 4 * (y * W + x), r = data[p], g = data[p + 1], b = data[p + 2];
      if (data[p + 3] && !(pink && isPink(r, g, b))) { a += 0.3 * r + 0.59 * g + 0.11 * b; n++; }
      const i = (y + 1) * (W + 1) + x + 1; I[i] = I[i - W - 1] + a; N[i] = N[i - W - 1] + n;
    }
  }
  return { I, N, W, H };
}
function sample(S, x0, y0, step, w, h) {   // 從 (x0,y0) 起每 step 個像素取一格平均（step < 1 時內插）；沒有資料的格子給 NaN
  const { I, N, W, H } = S, out = new Float32Array(w * h), at = (M, x, y) => {
    x = Math.min(W, Math.max(0, x)); y = Math.min(H, Math.max(0, y)); const i = Math.min(W - 1, x | 0), j = Math.min(H - 1, y | 0), u = x - i, v = y - j, k = j * (W + 1) + i;
    return (M[k] * (1 - u) + M[k + 1] * u) * (1 - v) + (M[k + W + 1] * (1 - u) + M[k + W + 2] * u) * v;
  };
  const s = Math.max(step, 1);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = x0 + (i + 0.5) * step - s / 2, b = y0 + (j + 0.5) * step - s / 2, c = a + s, d = b + s, n = at(N, c, d) - at(N, a, d) - at(N, c, b) + at(N, a, b);
    out[j * w + i] = n > 0.25 * s * s ? (at(I, c, d) - at(I, a, d) - at(I, c, b) + at(I, a, b)) / n : NaN;
  }
  return out;
}
function highpass(f, w, h, r) {   // 扣掉 (2r+1)² 的平均，剪到 ±40：大片色塊不會蓋過線和字
  const I = new Float64Array((w + 1) * (h + 1)), N = new Float64Array((w + 1) * (h + 1)), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let a = 0, n = 0; for (let x = 0; x < w; x++) { const v = f[y * w + x]; if (v === v) { a += v; n++; } const i = (y + 1) * (w + 1) + x + 1; I[i] = I[i - w - 1] + a; N[i] = N[i - w - 1] + n; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = f[y * w + x]; if (v !== v) continue;
    const a = Math.max(0, x - r), b = Math.max(0, y - r), c = Math.min(w, x + r + 1), d = Math.min(h, y + r + 1), q = M => M[d * (w + 1) + c] - M[b * (w + 1) + c] - M[d * (w + 1) + a] + M[b * (w + 1) + a];
    out[y * w + x] = Math.max(-40, Math.min(40, v - q(I) / q(N)));
  }
  return out;
}

// ---------- 快速傅立葉：一次找出整張圖最像的位置 ----------
function fft1(re, im, o, n, st, inv) {
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = o + i * st, c = o + j * st; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inv ? 2 : -2) * Math.PI / len, half = len >> 1, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let k = 0, cr = 1, ci = 0; k < half; k++) {
      for (let i = k; i < n; i += len) { const a = o + i * st, b = a + half * st, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; }
      const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
    }
  }
}
function fft2(re, im, w, h, inv) { for (let y = 0; y < h; y++) fft1(re, im, y * w, w, 1, inv); for (let x = 0; x < w; x++) fft1(re, im, x, h, w, inv); }
const pow2 = n => { let k = 1; while (k < n) k <<= 1; return k; };

// ---------- 粗對位：在一種比例下，畫面最像底圖的哪裡 ----------
function coarse(base, cap, f) {   // f：幾個底圖像素當一格
  const bw = Math.floor(base.W / f), bh = Math.floor(base.H / f), B = highpass(sample(base, 0, 0, f, bw, bh), bw, bh, 5);
  const w = pow2(bw), h = pow2(bh), Br = new Float32Array(w * h), Bi = new Float32Array(w * h);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) Br[y * w + x] = B[y * bw + x];
  fft2(Br, Bi, w, h, false);
  return k => {   // k：畫面 1 像素＝幾個底圖像素
    const cw = Math.min(w, Math.floor(cap.W * k / f)), ch = Math.min(h, Math.floor(cap.H * k / f)); if (cw < 24 || ch < 16) return null;
    const x0 = Math.max(0, cap.W - cw * f / k) / 2, y0 = Math.max(0, cap.H - ch * f / k) / 2, C = highpass(sample(cap, x0, y0, f / k, cw, ch), cw, ch, 5);
    const re = new Float32Array(w * h), im = new Float32Array(w * h); let e = 0;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const v = C[y * cw + x]; re[y * w + x] = v; e += v * v; }
    if (!e) return null;
    fft2(re, im, w, h, false);
    for (let i = 0; i < w * h; i++) { const a = re[i], b = -im[i]; re[i] = Br[i] * a - Bi[i] * b; im[i] = Br[i] * b + Bi[i] * a; }
    fft2(re, im, w, h, true);
    let best = -1, at = 0; for (let i = 0; i < w * h; i++) if (re[i] > best) { best = re[i]; at = i; }
    let dx = at % w, dy = (at / w) | 0; if (dx > bw) dx -= w; if (dy > bh) dy -= h;
    let near = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ax = Math.abs(((x - (at % w) + w * 1.5) % w) - w / 2), ay = Math.abs(((y - ((at / w) | 0) + h * 1.5) % h) - h / 2); if ((ax > 6 || ay > 6) && re[y * w + x] > near) near = re[y * w + x]; }
    return { k, score: best / (w * h) / e, ratio: best / Math.max(near, 1e-9), ox: dx * f - x0 * k, oy: dy * f - y0 * k };
  };
}

// ---------- 細對位：把畫面分成小塊，各自找最準的位置，再一起算比例和平移 ----------
function refine(base, B, cap, g, R) {   // B：底圖原尺寸的特徵；g：{k, ox, oy}；R：各塊往旁邊找幾個像素
  const w = Math.floor(cap.W * g.k), h = Math.floor(cap.H * g.k), C = highpass(sample(cap, 0, 0, 1 / g.k, w, h), w, h, 12), S = 96, cand = [];
  for (let y = 0; y + S <= h; y += 64) for (let x = 0; x + S <= w; x += 64) {
    const bx = Math.round(x + g.ox), by = Math.round(y + g.oy); if (bx < R || by < R || bx + S + R > base.W || by + S + R > base.H) continue;
    let e = 0; for (let j = 0; j < S; j += 2) for (let i = 0; i < S; i += 2) { const v = B[(by + j) * base.W + bx + i]; e += v * v; }
    if (e > 40 * S * S / 4) cand.push({ x, y, bx, by, e });
  }
  const cells = new Map(); for (const c of cand.sort((a, b) => b.e - a.e)) { const q = `${(c.x * 6 / w) | 0},${(c.y * 4 / h) | 0}`, l = cells.get(q) || []; if (l.length < 4) { l.push(c); cells.set(q, l); } }   // 平均分布在整張畫面
  const use = [...cells.values()].flat(), hits = [];
  for (const c of use) {
    let cc = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const v = C[(c.y + j) * w + c.x + i]; cc += v * v; } if (cc < 1) continue;
    const D = 2 * R + 1, M = new Float32Array(D * D); let best = -1, at = 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      let ab = 0, bb = 0; for (let j = 0; j < S; j += 2) for (let i = 0; i < S; i++) { const v = C[(c.y + j) * w + c.x + i]; if (!v) continue; const u = B[(c.by + dy + j) * base.W + c.bx + dx + i]; ab += u * v; bb += u * u; }
      const m = ab / Math.sqrt(Math.max(bb, 1) * cc / 2), q = (dy + R) * D + dx + R; M[q] = m; if (m > best) { best = m; at = q; }
    }
    const dx = at % D, dy = (at / D) | 0; if (best < 0.55 || !dx || !dy || dx === D - 1 || dy === D - 1) continue;
    const peak = (l, m, r) => { const d = l - 2 * m + r; return d < 0 ? (l - r) / (2 * d) : 0; };
    hits.push({ u: (c.x + S / 2) / g.k, v: (c.y + S / 2) / g.k, X: c.bx + dx - R + S / 2 + peak(M[at - 1], best, M[at + 1]), Y: c.by + dy - R + S / 2 + peak(M[at - D], best, M[at + D]) });
  }
  const fit = P => { const n = P.length, a = q => P.reduce((s, p) => s + p[q], 0) / n, u = a('u'), v = a('v'), X = a('X'), Y = a('Y'); let t = 0, b = 0; for (const p of P) { t += (p.u - u) * (p.X - X) + (p.v - v) * (p.Y - Y); b += (p.u - u) ** 2 + (p.v - v) ** 2; } const k = t / b; return { k, ox: X - k * u, oy: Y - k * v }; };
  const off = (T, p) => Math.hypot(T.k * p.u + T.ox - p.X, T.k * p.v + T.oy - p.Y);
  let top = []; for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) {   // 兩塊決定一組，看多少塊同意
    if (Math.hypot(hits[i].u - hits[j].u, hits[i].v - hits[j].v) < 0.25 * cap.W) continue;
    const T = fit([hits[i], hits[j]]); if (Math.abs(T.k / g.k - 1) > 0.06) continue; const ok = hits.filter(p => off(T, p) < 1.2); if (ok.length > top.length) top = ok;
  }
  if (top.length < 3) return { n: top.length, of: use.length };
  const T = fit(top); return { ...T, n: top.length, of: use.length, err: Math.sqrt(top.reduce((a, p) => a + off(T, p) ** 2, 0) / top.length), wide: (Math.max(...top.map(p => p.u)) - Math.min(...top.map(p => p.u))) / cap.W, tall: (Math.max(...top.map(p => p.v)) - Math.min(...top.map(p => p.v))) / cap.H };
}
const good = r => r && r.k && r.n >= 6 && r.n >= 0.3 * r.of && r.err < 0.8 && Math.max(r.wide, r.tall) > 0.35;

// cap：帶回來的畫面；base：底圖拼成的一張（都是 {data, W, H}）；dpr：這台螢幕的縮放，先試這個比例。回傳畫面像素 → 底圖像素的 {k, ox, oy}，對不上回傳 null
export function locate(cap, base, dpr = 1) {
  const C = lum(cap, true), B0 = lum(base, false), B = highpass(sample(B0, 0, 0, 1, base.W, base.H), base.W, base.H, 12);
  const finish = g => { let r = g; for (const R of [10, 4]) { r = refine(base, B, C, r, R); if (!r.k) return r; } return r; };
  const near = coarse(B0, C, 4), tried = [];
  for (const k of [1 / dpr, 1, 2 / dpr, 0.5 / dpr]) { const g = near(k); if (!g || g.ratio < 1.15) continue; const r = finish(g); if (good(r)) return r; }
  const far = coarse(B0, C, 8); for (let k = 0.25; k <= 2.1; k *= 1.025) { const g = far(k); if (g) tried.push(g); }   // 螢幕比例和猜的不同：從 0.5 倍掃到 4 倍
  for (const g0 of tried.sort((a, b) => b.ratio - a.ratio).slice(0, 4)) {
    let g = null; for (const m of [0.985, 1, 1.015]) { const q = near(g0.k * m); if (q && (!g || q.ratio > g.ratio)) g = q; }
    const r = g && finish(g); if (good(r)) return r;
  }
  return null;
}

// ---------- 地籍線 → 一筆一筆的地：整個畫面一次切好，相鄰兩筆共用同一條邊 ----------
// 網站把洋紅色的地籍線畫在底圖文字上面，線不會被門牌、店名蓋斷；同樣是洋紅色的地號，用「夠長的直線」分開。
// 分享分頁和 JPG 圖檔的顏色只有一半解析度，1 像素的洋紅線會糊掉；亮度沒有減半。扣掉同位置的底圖，由亮度算每個像素蓋了多少洋紅，再用附近的顏色確認那是洋紅
export function clear(cap, base, T) {
  const { data, W, H } = cap, n = W * H, a = new Float32Array(n), c = new Float32Array(n), dim = new Float32Array(n), fine = new Float32Array(n), Lb = new Float32Array(n).fill(-1), Lc = new Float32Array(n), B = base.data, bw = base.W;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = T.ox + (x + 0.5) * T.k - 0.5, Y = T.oy + (y + 0.5) * T.k - 0.5, i = Math.floor(X), j = Math.floor(Y), k = y * W + x, p = 4 * k; if (i < 0 || j < 0 || i >= bw - 1 || j >= base.H - 1) { c[k] = a[k] = Math.max(0, (Math.min(data[p], data[p + 2]) - data[p + 1]) / 255); continue; }
    const u = X - i, v = Y - j, o = 4 * (j * bw + i), w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, at = e => B[o + e] * w0 + B[o + 4 + e] * w1 + B[o + 4 * bw + e] * w2 + B[o + 4 * bw + 4 + e] * w3, r = at(0), g = at(1), b = at(2);
    const yb = 0.2126 * r + 0.7152 * g + 0.0722 * b, yc = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2], top = Math.min(data[p], data[p + 2]), qb = Math.min(r, b) - g, qc = top - data[p + 1]; Lb[k] = yb; Lc[k] = yc;
    c[k] = Math.max(0, Math.min(1, (qc - qb) / (255 - qb))); if (yb < 170) { dim[k] = Math.min(1, (170 - yb) / 50); fine[k] = Math.min(1, (170 - yb) / 70) * Math.max(0, Math.min(1, 1.5 - Math.abs(yc - 72.6) / 50)); }   // 壓在深色文字上：亮度分不出來，改看顏色
    a[k] = Math.max(0, Math.min(1, (yb - yc) / Math.max(40, yb - 72.6) - (top > 252 && data[p + 1] > 150 ? 0.12 : 0)));   // 線旁邊的白底被染成超過 255 的粉紅，夾掉以後會顯得暗一點
  }
  const m = new Float32Array(n), ink = new Float32Array(n), full = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const k = y * W + x; let A = 0, C = 0; for (let e = -W; e <= W; e += W) for (let f = -1; f <= 1; f++) { A += a[k + e + f]; C += c[k + e + f]; }
    const l = a[k] * Math.max(0, Math.min(1, (C / (A || 1) - 0.12) * 5)), d = Math.min(1, 2 * c[k]); m[k] = 255 * Math.max(l, dim[k] * d); ink[k] = 255 * Math.max(l, fine[k] * d); if (l > 0.8) full.push(c[k]);
  }
  for (const o of [m, ink]) { for (let x = 0; x < W; x++) { o[x] = o[W + x]; o[n - W + x] = o[n - 2 * W + x]; } for (let y = 0; y < H; y++) { o[y * W] = o[y * W + 1]; o[y * W + W - 1] = o[y * W + W - 2]; } }
  const far = []; for (let k = 0; k < n; k += 97) if (Lb[k] >= 0 && c[k] < 0.08) far.push(Lc[k] - Lb[k]);
  full.sort((p, q) => p - q); const keen = full.length > 0 && full[full.length >> 1] > 0.7;   // 直接截圖：顏色沒有減半，照原本的顏色就很準
  return { ...(keen ? { m: null, ink: null } : { m, ink }), look: { Lb, Lc, c }, dim: far.length > 0 && far.sort((p, q) => p - q)[far.length >> 1] < -30 };   // dim：整張比底圖暗一截
}
export function pinkMap(cap, q, ink) {   // 每個像素有多像純洋紅（0–255），放大 q 倍
  const { data, W, H } = cap, own = ink ? cap.ink : cap.m, m = own || new Float32Array(W * H); if (!own) for (let i = 0, p = 0; i < W * H; i++, p += 4) m[i] = Math.max(0, Math.min(data[p], data[p + 2]) - data[p + 1]);
  if (q === 1) return { m: m.slice(), w: W, h: H };
  const w = Math.round(W * q), h = Math.round(H * q), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const b = Math.min(H - 1, Math.max(0, (y + 0.5) / q - 0.5)), j = Math.min(H - 2, b | 0), v = b - j; for (let x = 0; x < w; x++) { const a = Math.min(W - 1, Math.max(0, (x + 0.5) / q - 0.5)), i = Math.min(W - 2, a | 0), u = a - i, k = j * W + i; o[y * w + x] = (m[k] * (1 - u) + m[k + 1] * u) * (1 - v) + (m[k + W] * (1 - u) + m[k + W + 1] * u) * v; } }
  return { m: o, w, h };
}
// 這一塊的底圖和國土測繪中心的一樣嗎：畫面可能蓋著別的視窗，或同時有兩張地圖。odd：對不上的比例；like：和底圖的相似度（都是空白時回 1）
export function same(cap, ring) {
  const { Lb, Lc, c } = cap.look, { W, H } = cap, xs = ring.map(q => q[0]), ys = ring.map(q => q[1]), x0 = Math.max(0, Math.floor(Math.min(...xs)) - 6), x1 = Math.min(W - 1, Math.ceil(Math.max(...xs)) + 6), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 6), y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)) + 6), step = Math.max(1, Math.floor(Math.sqrt((x1 - x0) * (y1 - y0) / 20000)));
  let n = 0, odd = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) { const k = y * W + x; if (Lb[k] < 0) { n++; odd++; continue; } if (c[k] > 0.08) continue; const u = Lc[k], v = Lb[k]; n++; if (Math.abs(u - v) > 30) odd++; a += u; b += v; aa += u * u; bb += v * v; ab += u * v; }
  if (n < 20) return { odd: 1, like: 0 }; const va = aa / n - a * a / n / n, vb = bb / n - b * b / n / n; return { odd: odd / n, like: va < 12 && vb < 12 ? 1 : (ab / n - a * b / n / n) / Math.sqrt(Math.max(va, 1) * Math.max(vb, 1)) };
}
function patchy(cap, ring, t) {   // 分成約 11 公尺一格再比一次：畫面有一部分是別的地方拼上去的，整筆平均看不出來。真的畫面每一格都在 0.45 以上，不同地方約 0.1
  const { Lb, Lc, c } = cap.look, { W, H } = cap, xs = ring.map(q => q[0]), ys = ring.map(q => q[1]), x0 = Math.max(0, Math.min(...xs) | 0), x1 = Math.min(W - 1, Math.max(...xs) | 0), y0 = Math.max(0, Math.min(...ys) | 0), y1 = Math.min(H - 1, Math.max(...ys) | 0), nx = Math.max(1, Math.round((x1 - x0) / t)), ny = Math.max(1, Math.round((y1 - y0) / t)), cells = Array.from({ length: nx * ny }, () => [0, 0, 0, 0, 0, 0]);
  for (let y = y0; y < y1; y++) { const cut = []; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if ((b > y) !== (e > y)) cut.push((d - a) * (y - b) / (e - b) + a); } cut.sort((a, b) => a - b); const row = Math.min(ny - 1, (y - y0) * ny / (y1 - y0) | 0) * nx;
    for (let i = 0; i + 1 < cut.length; i += 2) for (let x = Math.max(x0, Math.ceil(cut[i])); x < cut[i + 1] && x < x1; x++) { const k = y * W + x; if (Lb[k] < 0 || c[k] > 0.08) continue; const o = cells[row + Math.min(nx - 1, (x - x0) * nx / (x1 - x0) | 0)], u = Lc[k], v = Lb[k]; o[0]++; o[1] += u; o[2] += v; o[3] += u * u; o[4] += v * v; o[5] += u * v; } }
  return cells.some(([n, a, b, aa, bb, ab]) => { if (n < 200) return false; const va = aa / n - a * a / n / n, vb = bb / n - b * b / n / n; return Math.max(va, vb) >= 60 && (ab / n - a * b / n / n) / Math.sqrt(Math.max(va, 1) * Math.max(vb, 1)) < 0.3; });
}
// 地籍線和地號都是洋紅色：先認出地號的字，把字扣掉，剩下的洋紅就是地界，再短也算。解釋不了的筆畫不猜，圍到的那幾塊標成看不清楚
const DIRS = 96;
function rays(len) { const D = []; for (let k = 0; k < DIRS; k++) { const a = k * Math.PI / DIRS, c = Math.cos(a), t0 = Math.sin(a), l = []; for (let t = 1; t <= len; t++) l.push(Math.round(c * t), Math.round(t0 * t)); D.push(l); } return D; }
function straightRuns({ m, w, h }, s) {   // 每個洋紅像素沿最順的方向能走多遠；連續 40 個底圖像素（約 11 m）以上一定是地籍線
  const n = w * h, dark = new Uint8Array(n), soft = new Uint8Array(n), sure = new Uint8Array(n), far = 40 * s, D = rays(Math.ceil(far) + 1), len = D[0].length / 2; for (let i = 0; i < n; i++) { dark[i] = m[i] >= 70 ? 1 : 0; soft[i] = m[i] >= 36 ? 1 : 0; }   // soft：半透明的線壓在綠色招牌、藍色店名上會變淡
  const go = (x, y, l, sg) => { let t = 0; for (; t < len; t++) { const u = x + sg * l[2 * t], v = y + sg * l[2 * t + 1]; if (u < 0 || v < 0 || u >= w || v >= h || !dark[v * w + u]) break; } return t; };
  const way = new Int8Array(n).fill(-1);   // 先試隔壁像素走得通的方向：同一條線幾乎都一樣
  for (let i = w + 1; i < n; i++) if (dark[i]) { const x = i % w, y = (i / w) | 0, ok = k => k >= 0 && go(x, y, D[k], 1) + go(x, y, D[k], -1) >= far && (sure[i] = 1, way[i] = k, true); if (ok(way[i - 1]) || ok(way[i - w]) || ok(way[i - w - 1]) || ok(way[i - w + 1])) continue; for (let k = 0; k < DIRS; k++) if (ok(k)) break; }
  return { dark, soft, sure };
}
function inkOf(words, S, w, h, cell) {   // 認出來的字在畫面上蓋到哪裡、有多濃（0–1）
  const E = new Float32Array(w * h);
  for (const f of words) {
    const o = stamp(f.F, f.chars, f.fx, f.fy), g = (i, j) => i < 0 || j < 0 || i >= o.w || j >= o.h ? 0 : o.o[j * o.w + i];
    for (let y = Math.max(0, Math.floor((f.y - 1 - S.fy) * cell)); y < Math.min(h, Math.ceil((f.y + o.h + 1 - S.fy) * cell)); y++) for (let x = Math.max(0, Math.floor((f.x - 1 - S.fx) * cell)); x < Math.min(w, Math.ceil((f.x + o.w + 1 - S.fx) * cell)); x++) {
      const X = (x + 0.5) / cell + S.fx - f.x - 0.5, Y = (y + 0.5) / cell + S.fy - f.y - 0.5; let top = 0;
      for (const e of [-0.4, 0, 0.4]) for (const d of [-0.4, 0, 0.4]) { const a = X + d, b = Y + e, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; top = Math.max(top, (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v); }
      if (top > E[y * w + x]) E[y * w + x] = top;
    }
  }
  return E;
}
function walls(M, R, E, s, faint, mids = []) {   // mids：認出來的地號中心。回傳 { wall, loose：接不起來的線頭, blots：解釋不了的筆畫 [[像素…]…] }
  const { m, w, h } = M, { dark, soft, sure } = R, n = w * h, word = new Uint8Array(n), wall = new Uint8Array(n), far = 40 * s, D = rays(Math.ceil(far) + 1), len = D[0].length / 2, need = 10 * s, side = 3 * s;
  for (let i = 0; i < n; i++) if (E[i] > 0.12 && m[i] / 255 <= E[i] + 0.35) word[i] = 1;
  const ray = (x, y, l, sg) => { let t = 0, own = 0; for (; t < len; t++) { const u = x + sg * l[2 * t], v = y + sg * l[2 * t + 1]; if (u < 0 || v < 0 || u >= w || v >= h) break; const k = v * w + u; if (!dark[k]) break; if (!word[k]) own++; } return [t, own]; };
  // 一、扣掉字以後還能直直走 10 個底圖像素（比最高的筆畫長）的，是地界；被字壓到的地方要兩頭都接得上
  const way = new Int8Array(n).fill(-1);
  for (let i = w + 1; i < n; i++) { if (!dark[i]) continue; if (sure[i] && !word[i]) { wall[i] = 1; continue; } const x = i % w, y = (i / w) | 0, ok = k => { if (k < 0) return false; const [a, p] = ray(x, y, D[k], 1), [b, q] = ray(x, y, D[k], -1); if (p + q < need || (word[i] && (p < side || q < side))) return false; wall[i] = 1; way[i] = k; return true; }; if (ok(way[i - 1]) || ok(way[i - w]) || ok(way[i - w - 1]) || ok(way[i - w + 1])) continue; for (let k = 0; k < DIRS; k++) if (ok(k)) break; }
  const near = (x, y, r, mask = wall) => { x = Math.round(x); y = Math.round(y); for (let e = -r; e <= r; e++) for (let f = -r; f <= r; f++) { const u = x + f, v = y + e; if (u >= 0 && v >= 0 && u < w && v < h && mask[v * w + u]) return true; } return false; };
  // 二、剩下的小塊洋紅：兩頭都接著地界的細線是短的分界（截角、窄地中間的一小段）；其他是解釋不了的筆畫
  const seen = new Uint8Array(n), bits = [], touch = Math.ceil(1.6 * s);
  for (let i = 0; i < n; i++) if (dark[i] && !wall[i] && !word[i] && !seen[i]) { const q = [i]; seen[i] = 1; for (let a = 0; a < q.length; a++) { const c = q[a], x = c % w; for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const d = c + e * w + f; if (d < 0 || d >= n || Math.abs(d % w - x) > 1 || seen[d] || !dark[d] || wall[d] || word[d]) continue; seen[d] = 1; q.push(d); } } if (q.length >= 1.5 * s * s) bits.push(q); }
  const pt = i => [i % w, (i / w) | 0], reach = (q, [x, y]) => { let b = q[0], bd = -1; for (const i of q) { const d = (i % w - x) ** 2 + (((i / w) | 0) - y) ** 2; if (d > bd) { bd = d; b = i; } } return pt(b); }, blots = [], crumbs = [], half = [];   // half：一頭接著地界、另一頭鑽進字底下的一小段直線
  for (const q of bits) {
    const a = reach(q, pt(q[0])), b = reach(q, a), L = Math.hypot(a[0] - b[0], a[1] - b[1]), ux = L ? (b[0] - a[0]) / L : 1, uy = L ? (b[1] - a[1]) / L : 0, off = q.reduce((o, i) => Math.max(o, Math.abs((i % w - a[0]) * uy - (((i / w) | 0) - a[1]) * ux)), 0);
    const ends = near(...a, touch) && near(...b, touch); if (ends && (off < 1.3 * s || q.length < 1.9 * s * (L + s)) && L > 1.5 * s) { for (const i of q) wall[i] = 1; continue; }
    if (!ends && L < 25 * s && q.some(i => near(i % w, (i / w) | 0, 1)) && q.some(i => near(i % w, (i / w) | 0, 1, word))) half.push(q);
    if (q.length < 3 * s * s) { crumbs.push(q); continue; } if (q.filter(i => near(i % w, (i / w) | 0, Math.ceil(1.3 * s))).length > 0.8 * q.length) continue; blots.push(q);   // 貼著地界的是線本身的毛邊
  }
  // 綠地、招牌上的線比較淡，有幾格低於門檻：用淡的門檻再找一次，直直連著 16 個底圖像素以上、或兩頭都接著地界的直線才算
  const rim = new Uint8Array(n), wide = Math.ceil(s), faded = []; const edge = () => { for (let i = 0; i < n; i++) if (wall[i]) { const x = i % w, y = (i / w) | 0; for (let e = -wide; e <= wide; e++) for (let f = -wide; f <= wide; f++) { const u = x + f, v = y + e; if (u >= 0 && v >= 0 && u < w && v < h) rim[v * w + u] = 1; } } }; edge(); const pale = i => soft[i] && !rim[i] && !word[i]; seen.fill(0); way.fill(-1);
  const long = (x, y, l) => { let own = 0; for (const sg of [1, -1]) for (let t = 0; t < len; t++) { const u = x + sg * l[2 * t], v = y + sg * l[2 * t + 1]; if (u < 0 || v < 0 || u >= w || v >= h) break; const k = v * w + u; if (!soft[k]) break; if (!word[k] && !rim[k]) own++; } return own >= 16 * s; };
  for (let i = w + 1; i < n; i++) if (pale(i)) { const x = i % w, y = (i / w) | 0, ok = k => k >= 0 && long(x, y, D[k]) && (faded.push(i), way[i] = k, true); if (ok(way[i - 1]) || ok(way[i - w]) || ok(way[i - w - 1]) || ok(way[i - w + 1])) continue; for (let k = 0; k < DIRS; k++) if (ok(k)) break; }
  for (const i of faded) wall[i] = 1; edge();
  for (let i = 0; i < n; i++) if (pale(i) && !seen[i]) {
    const q = [i]; seen[i] = 1; for (let a = 0; a < q.length; a++) { const c = q[a], x = c % w; for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const d = c + e * w + f; if (d < 0 || d >= n || Math.abs(d % w - x) > 1 || seen[d] || !pale(d)) continue; seen[d] = 1; q.push(d); } }
    if (q.length < 4 * s) continue; const a = reach(q, pt(q[0])), b = reach(q, a), L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (L < 4 * s || q.length > 3 * s * (L + s) || !near(...a, wide + touch) || !near(...b, wide + touch)) continue;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; if (q.some(i => Math.abs((i % w - a[0]) * uy - (((i / w) | 0) - a[1]) * ux) > 1.6 * s)) continue;
    for (const i of q) wall[i] = 1; for (const [p, g] of [[a, -1], [b, 1]]) for (let t = 0; t <= wide + touch; t++) { const x = Math.round(p[0] + g * ux * t), y = Math.round(p[1] + g * uy * t); if (x < 0 || y < 0 || x >= w || y >= h) break; const k = y * w + x, on = wall[k] && t > 1; wall[k] = 1; if (on) break; }
  }
  // 三、線頭：沿著原來的方向穿過字或淡掉的地方，走到下一條地界；兩個線頭也可以在字底下會合成一個角
  const loose = [], hints = [], dimmed = [];
  for (const q of half) {   // 沿著它的走向穿過認出來的字，走得到對面的地界就是隔線；是接出來的，兩邊都要會員對過
    let cx = 0, cy = 0, xx = 0, yy = 0, xy = 0; for (const i of q) { cx += i % w; cy += (i / w) | 0; } cx /= q.length; cy /= q.length; for (const i of q) { const x = i % w - cx, y = ((i / w) | 0) - cy; xx += x * x; yy += y * y; xy += x * y; }
    const a0 = Math.atan2(2 * xy, xx - yy) / 2, g = Math.hypot(xx - yy, 2 * xy), long = (xx + yy + g) / 2 / q.length, thick = (xx + yy - g) / 2 / q.length; if (long < 1.9 * thick || thick > s * s) continue;
    const go = (a, most) => { const ux = Math.cos(a), uy = Math.sin(a), P = []; let miss = 0, ink = 0; for (let t = 0; t < most; t++) { const x = cx + ux * t, y = cy + uy * t, X = Math.round(x), Y = Math.round(y); if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) return null; P.push([x, y]); const k = Y * w + X; if (wall[k]) return { P, ink, miss }; if (word[k]) ink++; if (!soft[k] && ++miss > 2.5 * s) return null; } return null; };
    for (const a1 of [a0, a0 + Math.PI]) {
      const back = go(a1 + Math.PI, 9 * s); if (!back || back.ink) continue; let best = null; for (let da = -0.2; da <= 0.201; da += 0.04) { const r = go(a1 + da, 32 * s); if (r && r.ink > 2 * s && (!best || r.miss + Math.abs(da) * 10 < best.v)) best = { ...r, v: r.miss + Math.abs(da) * 10 }; }
      if (!best) continue; const e = best.P[best.P.length - 1], ex = e[0] - cx, ey = e[1] - cy, D = ex * ex + ey * ey;
      if (mids.some(([x, y]) => { const t = ((x - cx) * ex + (y - cy) * ey) / D; return t > 0 && t < 1 && Math.abs((x - cx) * ey - (y - cy) * ex) < 5 * s * Math.sqrt(D); })) continue;   // 這會從這塊地自己的地號中間切過去：是筆畫，不是隔線
      for (const [x, y] of back.P.concat(best.P)) for (const [e, f] of [[0, 0], [1, 0], [0, 1]]) wall[(Math.round(y) + f) * w + Math.round(x) + e] = 1; dimmed.push([cx, cy, a1]); break;
    }
  }
  const around = i => [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1];
  for (let round = 0; round < 3; round++) {
    const { m: bone, list } = thin(wall, w, h), tips = list.filter(i => around(i).reduce((a, j) => a + bone[j], 0) <= 1), half = new Map(); let made = 0; loose.length = hints.length = 0;
    const put = P => { for (const [x, y] of P) for (const [e, f] of [[0, 0], [1, 0], [0, 1]]) { const u = Math.round(x) + e, v = Math.round(y) + f; if (u >= 0 && v >= 0 && u < w && v < h && !wall[v * w + u]) wall[v * w + u] = 1; } made++; };
    const self = (tip, deep) => { const own = new Set([tip]); let front = [tip]; for (let d = 0; d < deep && front.length; d++) { const nx = []; for (const i of front) for (const j of around(i)) if (j >= 0 && j < n && wall[j] && !own.has(j)) { own.add(j); nx.push(j); } front = nx; } return own; };   // 線頭自己那條線
    const trail = (tip, most) => {   // 直直走接不到：線在這裡轉折，順著還看得到的墨水走到另一條線。自己那條線要認得比走的更遠，不然倒退走會當成接到別條
      const own = self(tip, most + 3), from = new Map([[tip, -1]]); let front = [tip], end = -1; for (let d = 0; d < most && front.length && end < 0; d++) { const nx = []; for (const i of front) for (const j of around(i)) { if (end >= 0 || j < 0 || j >= n || from.has(j)) continue; if (wall[j]) { from.set(j, i); if (own.has(j)) nx.push(j); else end = j; } else if (soft[j] && !word[j]) { from.set(j, i); nx.push(j); } } front = nx; }
      if (end < 0) return null; const P = []; for (let i = end; i >= 0; i = from.get(i)) P.push(pt(i)); return P;
    };
    for (const tip of tips) {
      const [tx, ty] = pt(tip); if (tx < 3 || ty < 3 || tx > w - 4 || ty > h - 4) continue;
      const path = [[tx, ty]]; let fork = false; { let front = [tip]; const gone = new Set(front); while (path.length < 12 * s) { const go = [...new Set(front.flatMap(around))].filter(j => bone[j] && !gone.has(j)); if (!go.length) break; if (go.some(a => go.some(b => a !== b && !around(a).includes(b)))) { fork = true; break; } go.forEach(j => gone.add(j)); path.push([go.reduce((a, j) => a + j % w, 0) / go.length, go.reduce((a, j) => a + ((j / w) | 0), 0) / go.length]); front = go; } }
      const own = self(tip, 12 * s);
      const root = path[Math.max(0, path.length - 1 - (fork && path.length > 5 * s ? Math.round(1.5 * s) : 0))], L = Math.hypot(tx - root[0], ty - root[1]), stub = L < 3 * s, far = stub ? 3.5 * s : 60 * s, turn = stub ? 0.5 : 0.1; if (L < 1) continue;   // stub：太短，方向不準，只接旁邊一點點的缺口
      const a0 = Math.atan2(ty - root[1], tx - root[0]); let best = null, part = null;
      for (let da = -turn; da <= turn + 0.001; da += turn / 5) {
        const ux = Math.cos(a0 + da), uy = Math.sin(a0 + da), P = []; let miss = 0, hit = -1, last = 0, dim = 0, blind = 0;
        for (let t = 1; t < far; t++) { const x = tx + ux * t, y = ty + uy * t, X = Math.round(x), Y = Math.round(y); if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) break; const k = Y * w + X; P.push([x, y]); if (wall[k] && !own.has(k)) { hit = t; break; } let on = false; for (let e = -1; e <= 1 && !on; e++) { const v = Math.round(y + ux * e * 0.7) * w + Math.round(x - uy * e * 0.7); if (soft[v]) on = true; } if (on) { last = t; dim = 0; } else if (!faint(X, Y) || ++dim > 14 * s) miss++; blind = Math.max(blind, dim); if (miss > 1.2 * s) break; }
        const score = miss + Math.abs(da) * (stub ? 2 : 20); if (hit > 0 && (!best || score < best.score)) best = { score, P, blind }; if (hit < 0 && (!part || last > part.last)) part = { last, P: P.slice(0, last + Math.ceil(1.5 * s)) };
      }
      if (best) { put(best.P); if (best.blind > 6 * s) dimmed.push(best.P[best.P.length >> 1].concat(a0)); continue; }
      const bend = trail(tip, (stub ? 2.5 : 14) * s); if (bend) { put(bend); const e = bend[0], d = Math.hypot(e[0] - tx, e[1] - ty), away = Math.abs((e[0] - tx) * Math.sin(a0) - (e[1] - ty) * Math.cos(a0)); if (d > 4 * s && away > 0.6 * d && bend.some(p => near(...p, Math.ceil(s), word))) dimmed.push(bend[bend.length >> 1].concat(a0)); continue; }   // 轉了方向又緊貼著字：可能走到字的筆畫上，要會員對過
      if (stub) hints.push([tx, ty, a0]); else { if (!fork || L > 9 * s) loose.push([tx, ty, L]);   // 掛在線上、不到一個字高的一小截多半是「1」，不算斷線
        if (part && part.P.length) half.set(tip, part.P); }
    }
    const paths = [...half.values()], apart = Math.max(1.1, 1.2 * s); for (let i = 0; i < paths.length; i++) for (let j = i + 1; j < paths.length; j++) { const A = paths[i], B = paths[j]; if (!A || !B || Math.hypot(A[0][0] - B[0][0], A[0][1] - B[0][1]) > 40 * s) continue; let hit = null; for (let a = 0; a < A.length && !hit; a++) for (let b = 0; b < B.length; b++) if (Math.abs(A[a][0] - B[b][0]) < apart && Math.abs(A[a][1] - B[b][1]) < apart) { hit = [a, b]; break; } if (hit) { const [a, b] = hit; put(A.slice(0, a + 1).concat([[(A[a][0] + B[b][0]) / 2, (A[a][1] + B[b][1]) / 2]])); put(B.slice(0, b + 1)); paths[i] = null; } }
    if (!made) break;
  }
  // 四、可能有一段隔線不見了：兩個短線頭隔空相對，或一小段直線浮在中間
  const gaps = [], turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (let i = 0; i < hints.length; i++) for (let j = i + 1; j < hints.length; j++) { const [x, y, a] = hints[i], [u, v, b] = hints[j], d = Math.hypot(u - x, v - y), c = Math.atan2(v - y, u - x); if (d < 4 * s || d > 40 * s || turn(a, c) > 0.45 || turn(b, c + Math.PI) > 0.45) continue; let cut = false; for (let t = 2 * s; t < d - 2 * s && !cut; t++) cut = near(x + (u - x) * t / d, y + (v - y) * t / d, 0); if (!cut) gaps.push([(x + u) / 2, (y + v) / 2]); }
  const bitsNear = blots.concat(crumbs).map(q => [q.reduce((a, i) => a + i % w, 0) / q.length, q.reduce((a, i) => a + ((i / w) | 0), 0) / q.length]);
  for (const [x, y, a] of hints) for (const [u, v] of bitsNear) { const d = Math.hypot(u - x, v - y), c = Math.atan2(v - y, u - x); if (d < 6 * s || d > 40 * s || turn(a, c) > 0.3) continue; let cut = false; for (let t = 2 * s; t < d - 3 * s && !cut; t++) cut = near(x + (u - x) * t / d, y + (v - y) * t / d, 0); if (!cut) gaps.push([(x + u) / 2, (y + v) / 2]); }
  for (const q of blots) { const a = reach(q, pt(q[0])), b = reach(q, a), L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (L > 5 * s && q.length < 2.4 * s * (L + s) && q.every(i => Math.abs((i % w - a[0]) * (b[1] - a[1]) - (((i / w) | 0) - a[1]) * (b[0] - a[0])) < 2.2 * s * L)) gaps.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, q[0]]); }
  for (const [x, y, a] of dimmed) for (const e of [-3, 3]) gaps.push([x - e * s * Math.sin(a), y + e * s * Math.cos(a)]);   // 一整段都在深色的字底下，是猜的：兩邊都要對過
  return { wall, word, loose: loose.filter(o => o[2] >= 4 * s), blots, gaps };
}
function thin(mask, w, h) {   // 細化成一個像素寬，用來找線頭
  const m = mask.slice(); let list = []; for (let i = 0; i < m.length; i++) if (m[i]) { const x = i % w; if (x > 0 && x < w - 1 && i >= w && i < m.length - w) list.push(i); else m[i] = 0; }
  for (let go = true; go;) { go = false; for (const odd of [0, 1]) { const kill = []; for (const i of list) { if (!m[i]) continue; const a = [m[i - w], m[i - w + 1], m[i + 1], m[i + w + 1], m[i + w], m[i + w - 1], m[i - 1], m[i - w - 1]]; let b = 0, t = 0; for (let k = 0; k < 8; k++) { b += a[k]; if (!a[k] && a[(k + 1) % 8]) t++; } if (b < 2 || b > 6 || t !== 1) continue; if (odd ? (a[0] && a[2] && a[6]) || (a[0] && a[4] && a[6]) : (a[0] && a[2] && a[4]) || (a[2] && a[4] && a[6])) continue; kill.push(i); } for (const i of kill) m[i] = 0; if (kill.length) go = true; } list = list.filter(i => m[i]); }
  return { m, list };
}
// 網站定位的紅色圖釘（約 19×34 個底圖像素），回傳每一個的外框。地籍線畫在圖釘上層、看得到，但和底圖比對時要略過，不然圖釘下面那一筆會被當成「蓋住了」
function pins({ data, W, H }, k) {
  const red = (x, y) => { const p = 4 * (y * W + x); return data[p] > 200 && data[p] - data[p + 1] > 90 && data[p] - data[p + 2] > 90 && data[p + 2] > 60; }, seen = new Uint8Array(W * H), out = [];
  for (let i = 0; i < W * H; i++) { if (seen[i] || !red(i % W, (i / W) | 0)) continue; const q = [i]; seen[i] = 1; let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let a = 0; a < q.length; a++) { const x = q[a] % W, y = (q[a] / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + e, v = y + f, j = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && !seen[j] && red(u, v)) { seen[j] = 1; q.push(j); } } }
    const w = (x1 - x0 + 1) * k, h = (y1 - y0 + 1) * k, tip = q.filter(j => ((j / W) | 0) > y1 - 0.12 * (y1 - y0)).map(j => j % W); if (w > 16 && w < 24 && h > 30 && h < 39 && Math.max(...tip) - Math.min(...tip) < 0.4 * (x1 - x0) && q.length * k * k > 0.4 * w * h) out.push([x0, y0, x1 + 1, y1 + 1]); }
  return out;
}
function regions(wall, w, h, min) {   // 線圍起來的每一塊編號；線上的像素分給最近的一塊，兩塊的交界就落在線的中間
  const n = w * h, lab = new Int32Array(n), q = new Int32Array(n), size = [0]; let id = 0;
  for (let s0 = 0; s0 < n; s0++) {
    if (wall[s0] || lab[s0]) continue; id++; let a = 0, t = 0; q[t++] = s0; lab[s0] = id;
    while (a < t) { const c = q[a++], x = c % w; if (x > 0 && !wall[c - 1] && !lab[c - 1]) { lab[c - 1] = id; q[t++] = c - 1; } if (x < w - 1 && !wall[c + 1] && !lab[c + 1]) { lab[c + 1] = id; q[t++] = c + 1; } if (c >= w && !wall[c - w] && !lab[c - w]) { lab[c - w] = id; q[t++] = c - w; } if (c < n - w && !wall[c + w] && !lab[c + w]) { lab[c + w] = id; q[t++] = c + w; } }
    size.push(t); if (t < min) { for (let k = 0; k < t; k++) lab[q[k]] = -1; }   // 線和字夾出來的小碎片：當成線的一部分
  }
  let a = 0, t = 0; for (let i = 0; i < n; i++) if (lab[i] > 0) q[t++] = i;
  while (a < t) { const c = q[a++], x = c % w, k = lab[c]; for (const d of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (d >= 0 && d < n && lab[d] <= 0) { lab[d] = k; q[t++] = d; } }
  return { lab, count: id };
}
function simplify(P, eps) {   // Douglas–Peucker，回傳留下的索引
  const keep = [0], walk = (a, b) => { let k = -1, md = eps; const [x1, y1] = P[a], [x2, y2] = P[b], L = Math.hypot(x2 - x1, y2 - y1); for (let i = a + 1; i < b; i++) { const d = L ? Math.abs((x2 - x1) * (y1 - P[i][1]) - (x1 - P[i][0]) * (y2 - y1)) / L : Math.hypot(P[i][0] - x1, P[i][1] - y1); if (d > md) { md = d; k = i; } } if (k > 0) { walk(a, k); walk(k, b); } else keep.push(b); };
  walk(0, P.length - 1); return keep;
}
const tone = (M, x, y) => { x -= 0.5; y -= 0.5; const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= M.w - 1 || j >= M.h - 1) return 0; const u = x - i, v = y - j, k = j * M.w + i; return (M.m[k] * (1 - u) + M.m[k + 1] * u) * (1 - v) + (M.m[k + M.w] * (1 - u) + M.m[k + M.w + 1] * u) * v; };
function fitLine(P, a, b, M) {   // 這一段附近洋紅最濃的地方連成直線（比一個像素還細）
  const [x1, y1] = P[a], [x2, y2] = P[b], L = Math.hypot(x2 - x1, y2 - y1); if (L < 5) return null;
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L, cut = Math.min(L * 0.2, 6), pts = [], at = (x, y) => tone(M, x, y);
  for (let t = cut; t <= L - cut; t += 1) {
    const cx = x1 + ux * t, cy = y1 + uy * t; let s = 0, d = 0, best = 0, bd = 0; for (let e = -3; e <= 3; e += 0.5) { const v = at(cx - uy * e, cy + ux * e); if (v > best) { best = v; bd = e; } }
    if (best < 60) continue; for (let e = bd - 1.5; e <= bd + 1.5; e += 0.5) { const v = at(cx - uy * e, cy + ux * e); s += v; d += v * e; } pts.push([t, d / s]);
  }
  if (pts.length < 3) return null;
  const line = Q => { const n = Q.length, mt = Q.reduce((a, q) => a + q[0], 0) / n, md = Q.reduce((a, q) => a + q[1], 0) / n; let xy = 0, xx = 0; for (const q of Q) { xy += (q[0] - mt) * (q[1] - md); xx += (q[0] - mt) ** 2; } const k = xx ? xy / xx : 0; return [k, md - k * mt]; };
  let [k, c] = line(pts); for (const lim of [1, 0.5]) { const Q = pts.filter(q => Math.abs(k * q[0] + c - q[1]) < lim); if (Q.length < Math.max(3, pts.length * 0.4)) break; [k, c] = line(Q); }   // 壓在線上的地號會把中心拉偏：離群的丟掉
  const px = x1 - uy * c, py = y1 + ux * c, dx = ux - uy * k, dy = uy + ux * k, l = Math.hypot(dx, dy); return { x: px, y: py, dx: dx / l, dy: dy / l, len: L };
}
function straight(P, at, M, s) {   // 兩個轉角之間整段都壓在一條洋紅直線上，就是一條邊：貼在線上的地號會讓邊界凸一小塊，拿掉
  const ok = (a, b) => {
    const l = fitLine(P, a, b, M); if (!l) return false; const lim = 3 * s; for (let i = a; i <= b; i++) if (Math.abs((P[i][0] - l.x) * l.dy - (P[i][1] - l.y) * l.dx) > lim) return false;
    let hit = 0, all = 0; const end = (P[b][0] - l.x) * l.dx + (P[b][1] - l.y) * l.dy; for (let t = 2 * s; t < end - 2 * s; t++) { all++; const x = l.x + l.dx * t, y = l.y + l.dy * t, e = 0.45 * s; if (Math.max(tone(M, x, y), tone(M, x - l.dy * e, y + l.dx * e), tone(M, x + l.dy * e, y - l.dx * e)) > 78) hit++; } return all > 0 && hit >= 0.96 * all;
  };
  const out = [at[0]]; for (let i = 0; i < at.length - 1;) { let j = at.length - 1; while (j > i + 1 && !ok(at[i], at[j])) j--; out.push(at[j]); i = j; } return out;
}
function meet(lines, p, far) {   // 幾條線最接近的共同點；線幾乎平行或跑太遠就用離得最近的投影
  let a = 0, b = 0, c = 0, u = 0, v = 0; for (const l of lines) { const nx = -l.dy, ny = l.dx, w = Math.min(l.len, 40), d = nx * l.x + ny * l.y; a += w * nx * nx; b += w * nx * ny; c += w * ny * ny; u += w * nx * d; v += w * ny * d; }
  const det = a * c - b * b, tr = a + c;
  if (tr && det > 0.004 * tr * tr) { const x = (c * u - b * v) / det, y = (a * v - b * u) / det; if (Math.hypot(x - p[0], y - p[1]) <= far) return [x, y]; }
  if (!lines.length) return p;
  const l = lines.reduce((m, o) => o.len > m.len ? o : m), t = (p[0] - l.x) * l.dx + (p[1] - l.y) * l.dy, x = l.x + l.dx * t, y = l.y + l.dy * t; return Math.hypot(x - p[0], y - p[1]) <= far ? [x, y] : p;
}
// ---------- 讀地號：網站的地號高度一樣，字寬有兩種：高雄、臺中等地一個數字 5 像素，新北、基隆等地 6 像素。字形放大四倍，每格一個十六進位字的濃淡 ----------
// GLYPH：窄的（數字 20×28，「-」12×28）；WIDE：寬的（數字 24×32，「-」12×32）
const GLYPH = [
  '04597c9bc989c36323400677521efcbcf000042006775feefcbcfa0004200677ffeefcbcfadd04200975faf750509d5c4672042df80105364dbaf132042df801053641baf13204fdf801053641bafe3202bff3640115474aeb1200aef2420214477cfa0200aef2420214477cfa0200aef2420214477cfa0201aef2430224376bfa0201aff3420114377cfa0201aff3420114377cfa0201aff3420114377cfa0201adf1230314477bf90201aff3520114476cfa0201aff3520114476cfa0201aff3520114476cfa0200bce011063534e8d902065ff903144410abf562065ff90314441dabf5620654f9cf1444edab35620450c6456c79c3ac022107798ffffffffff455410779877ffffff434554107798776833474345541',
  '0011111554699660021001100226622ff23002000110022662eff23002000110022662eff2300200011113455cbff340020002311003fccff3400200023110dffccff340020002311ddff0cff34002000220656f20aff140021001108ab663dff24002000110800663dff24002000110000663dff24002000120023551bff14002100110012442cff24002000110012442cff24002000110012442cff24002000120022441bff03002000120012552cff24002000120012552cff24002000120012552cff24002000120012441bff03002100120012552cff25001000120012552cff25001000120012552cff25001000110022330add01002100110012443fff34002000110012443fff340020001100124432773400200',
  '024776577546756445500356521ffecef012255003565feffecefdd225500356ffeffecefddf2550030bd9b212432f9bd04101bcdc23135766ecdb2101bcd023135766ecdb2101bcd0231357661cdb2100aaa0110025572bda01000000100124550bdb2100000010012455dbdb2100000010012455dbd021011111211321189bc111001000122200a77d232100100012220aa77123210010001222daa701232101211200089ce222122001200000778f643001100120009877836430011001200b987703643001100210a69ef53544421320021ba8bf864212211210021ba8b686421221121002eba80686421221121001eabbbddbabbb8aaa010fffffffffffffeeed310fffffffffffffeeed3102335444443554112031',
  '0135569aa99aa87446100353332eecdf3024471003533ffeecdffc2447100353fffeecdffcf44710021999c55351ebbf363003deea2222333edee43003dee022223331dee43003dee022223331dee43004355142235663cdd3200000000111311bbff6300000000111311bbf463000000001113ddbbf463000122210998997c5573000000220cdfffba0042000000220cdfffbad04200000022000344badd42000222212224773c99b00001112000205568eeb00001112000205568eeb00001112000205568eeb0000abb0222314464cc90003fee002242224cccc1003fee802242224cccc10032ee8d224222fccc010033994666977777d010004533fffffffffc443100453369ffffff204431004533696634662044310',
  '011002200665576dd330011001311320cbdaa74001100131132ccbdaa7400110013113fccbdaa7400120026113cddbdbb850021004500dbffceaa76002100450cdbffceaa76002100450cdb3fceaa7600223361bba50ddcbb750034443ddd340aacbb750034443ddd340aacbb75003444fdd1340aacbb7500440da922650badbb7600540dde55540baccc760054ddd155540baccc76005fdd0155540baccc7600caff6899973fdfbbaa00a9f44355652ffe777b0da9fffffffffffefffb0da9fffffffffffefffb00a8888866797796ffd40020001100220badcc540020001100220badcc540020001100220badcc54003111320032097988230020002100330befdd330020002100330befdd330020002100330012dd330',
  '00230002551233104451002399bfffefffedf451002399bfffefffedf451002399bfffefffedf451003088b5995433231111003088b5995433231111003988b599543323111100398805995433231111111ddd14330122232251111ddd14ffdef2232251111dddefffdefff3225111edddefffdeffff225122ffffe500333fc8d03222fff525003333c8dd3222235525003333c8dd322223552500333308dd320001002100045579cc020001002100045579ccb20001002100045579ccb200aed02100045579cc0200bac00311242209dd3200bacc03112422b9dd3200bacc03112422b9d032000accd31124ffb9d0320036ffdfffeceeed113100363fdfffeceee011310036331fffece110113100363312331011101131',
  '034333ccc6abba666b0004433233f9dee0011910044332fff9deeac1191004433ffff9deeace19100020ca8f24966ddbb400027ff8a3373558fcc010027ff803373558fccc1002fff0033735582ccc1002dee289965aa796683004fff77660466043392004fff776fcfff043392004fff7fffcfffdf339200ccbb99667888aaf34100aeeebd007033deee1100aeeeb00070331eeee100aeeeb000703312eee100adee2322726666cc90000eff3200303369ffa0000eff3200303369ffa0000eff3200303369ffa0001fee0133606643aa90003fdd501153443cdde20034dd5a1153443cdd220034dd5ad15344fcdd2200981e3866638842a045007122ffffcfffef226300712268ffcfff122263007122688806771222630',
  '0669979998899888864006feebeeecdffdcbbd1006feebeeecdffdcbbd1006feebeeecdffdcbbd1005455255546773b99b00000110011251198cc430000110011251e98c0430000110011251e980043000111014453bb6a0062000100014422ddb1003000010001442fddb1003000010001442fdd0100300001001222aaff230030001100230089f6530021001100230d89f6530021001100230d896653002100102232aa6d5541002000103354cc813330002000103354cc81333000200010335fcc813330002000121129cc84223000100002334cff24110100100002334cff24110100100002334cff24110100100011000add0211100000003211efff3300100010003211efff3300100010003211127733001000100',
  '0ad88bbbb88cc346640005b5523ffddff002261005b55efffddffba2261005b5fefffddffbae261004fffb6550009b7bb320077ff601131553eee430077ff601131553eee430077ff601131553eee430077ff501152441bcc22007bff770000008aff64007b6f7780000b8af564007b667788cabb8a5564008877075599aa615572003209bcffffffb94000003299bcbb6977b94400003e99b0bb69770944c0000fdd329922665166a0000cff4300205559ffb000ccff4300205559ffb000ccff4300205559ffb0000bcc0022524456bb80006fff0011314423eed1006fffa01131442feed10065ffac113144ffee110072084744aacc26c020009a77ffffffffff4442009a7788ffffff224442009a77888823662244420',
  '065558dbb59bb52226000764403ee8df2000060007644dfee8dffb0006000764fdfee8dffbab0600055dd7b77500a7ed163002cee800051442fee11002cee800051442fee11002cee0000514423eee1000bff141160553acca0000cff230050554aeea0000cff230050554aeea0000cff230050554aeea0001cee021174663fcca0005fff700030220eccc00055ff79003022ceccc000552f79aafbffceccc00086888a88b9ff47ccb00075997ffffff98cccc0007599779954998cccc0007599779954998cccc0003ddd138876772e88a0005fff003352220bcc320053ffa03352229bcc320053ffad33522e9bc03200750c78776dbb52004100ca44ffffbfffd0003000ca446fffbff700003000ca44688804770000300',
  '0011111110000000000000000000000000000000000000000011111111000000000000000000000000000000000000000011111111000000000000000000000000000000000000000013322223100012211112000012211112000012211112000b8999a668900feffffdddc00feffffdddc0031663500000045553444210011000011000011000011000011000011000000111111010000000000000000000000000000000000000'];
const WIDE = [
  '0003200002465530022030000003204c96665668a62030002443009ddfffffffb9304330244339addfcb9bffb99243302443baad9657555ab99a53302448daab05575552799bb330344d8aa6633054437cdd7220346f8a836330544368dd862034af8a436330544364dd8a2034df8a036330544360dd8d2022cf8d204000400053ff8c0022ef8d004000400053df8c0022ff8c004000400053cf8c2023ff8b004000400053cf8c3033ef7c004000400054cf8b2034ef7c004000400054cf8b3034ef7b004000400054cf8b3033ef7c004000400054cf8b2064ff6c003000300053cf8c3063ff6c003000300053cf8c2063ff6d003000300053df8c0063df6d203000300053ff8b0035df8b225440544560be8c0035af8b525440544562be8900357f8b925440544566be8600355c8bb4544054457bbe82002447dbb806675445677ba2202442bbbb9767545ca77a422024403bbbcfcb9affa7733220244002bbcfffffffa70032200002305b9666566897202000000230000245553002202000',
  '00000000000200682220200000000000000207682220200000000020000039af5630400000000020000469af5630400000000020007869af56304000000000204aa869af56304000002000007cdfefdf77305000002000877cdf9fdf77305000002038977ca57fdf773050000020389775047fdf7730500000002bba53306bcf584040000000270033306bcf584040000000000033306bcf584040000000000033306bcf584040000000000000005abf584040000000000000005abf584040000000000000005abf584040000000000000005abf584040000000000000005abf584040000000000000005abf584040000000000000005abf584040000000000000005abf584040000000000000005abf584040000000000000005abf584040000000000000005abf584040000000000000005abf58404000000000000000589e47403000000000000000589e47403000000000000000589e47403000000000000000589e47403000000000000000434602200000000000000000434602200000',
  '0220020003555542000240000220038b87665668a92240000340079defffffffd77000000340699defcb9bdfd77850000344999c66675656b778d000035a9995066756540678e500336c8b94423042456bde9800339c8b444230424566de9b0033cc8b044230424566ce9b2033996a044230424566ce9b00002202002000302220ae9e20002202002000302226ae9b2000220200200030223bae97200022020020003023bcae7320000000000020200458ad7300000000000020203b58a8330000000000002025ab586033000000000000208dab55003300002002300005689cb220200000200230005a68982220200000200230399a68400220200000200233db9a6200022020000463233d9ddd934342234000046326ce9dc343434223400004634fce9c204343422340000465dfce720043434223400042399dcf5775555655455000428c9dc7477555565545500042ec9dcedfffefffeedfea0045fc9dcffffffffffffffd20207535663555455555445900227535663555455555445900',
  '0000200003454420002230000000207a86555679942230002020058ddffffffea72032002020678ddfba9cfea79332002023978c4667564aa79a42002029978506675642779b9200357faec45430505488ae874035afae745430505468aea740356a6d445430505468aea740353300045430505488ae874000020020000000005abfc74000020020000000068abf774000020020000035aa8abb67400002002003dbdbba880867400000002045dfdfffa40233200000002046dfdfffbcc633200000002045694abfbcde932000000020400505249cdef62002222020303243456fbe9700022220203032434559be9b200222202030324345559e9b400222202030324345557e9b603302003352324243577d8a50348b8a3352324243578d8a4033dfac535232424357bd8a2033afacb3523242435dbd880020699584066757420867c4002007959d46675746a86790002000859eefbb9defb86600002000049eefffffffb84000000003207b8555566688200200000320002245453000200200',
  '00000000000000054802420000000000000000654802420000000000200003467f8b863000000000200026467f8b863000000000200096467f8b863000000000200996467f8b8630000000202008ac788fada630000000202068a6588fada63000000020276870588fada63000000020996800588fada6300020300269ba50336d9c96300020300a698450336d9c96300020307b680450336d9c9630002035cb620450336d9c96302653089dc45440358c9db7402653699d445440358c9db7402658a996245440358c9db740267fa950245440358c9db740309bbf88787784acdf8ac98734cbbb78787784acdf8ac9875bcb7678787784acdf8ac9879ccbbfffffffffdcdfffffd727866877777786347bfffe5027866877777786347bfffe5000200000000020047b9c983000000000000000047b35320000000000000000035b7b764000000000000000035b7b764000000000000000035b7b764000000000000000035b7b7640000000000000002448034320000000000000002448034320',
  '02200076477666657552c40902200476477666657552c4093220089faffffffffffff7453220299f9fffeffefeedf6453220599f47755555655374453220799f07755555655374455330499f38836444433063375330699f28836444433063375330799f28836444433063375333799c288364444330633765569bb038bbcba80000522965599bb8deedcccda9005229655b9bbcdeedcccdabb25229657c9bbcda64359dabba9229559feff963303335cccab326558fbea0533033302bcab926555702205330333004cabe26555702205330333000aabe66233423300000000055ddca56233423300000000055bdca66233423300000000055adca66233423300000000055bdca6632330502533043326089bc6833fe8e225330433260b9bc4832ee8e525330433263e9bc0832ae8eb25330433269e9b808304aa886066755522770d7493007a88d56675557b77084493000988edfba9bffb77004493000068edfffffffb74004490004307c966568869a40466f00043002334556400440466f',
  '02200440025565552003400002200446a9876669a93340002320006aaffffffff78200002320078aafdcaadff78800002320698a96476665c78890002320b989034766643688a500243778aa554455568afffb20244b78855544555686ffea20248b7825554455568544332024bb7805554455568544332003bebe73420000024245530003debc73458cddcb8245530005debb75efdeedeffc65530006debaafffdeedeffefa530025cfb59add85679ca8bc233025cfb9aa9200220298bcb43025cfb9a60000220007bcc93025cfb9900000220000bcce3026cf9a803200000234eeba0025cf9a403200000234beba3024cf9a303200000234aeba4023cf9a3032000002349eba4004da992354423336437c9a4004aa994354423336439c9a20046a99935442333643cc9900042a99b75442333648dc96000204c88803576564066884000200b88ab5576566a76850000200378adfdc9aefc76700000200008adfffffffc750000000004209c766567879400000000042002035555200300000',
  '00755665566666666656632000755665566666666656632004fffffffffffffffdacc98004dddffeeffffffeebacc94004444655555555557cacc0200444465555555555fdac6020020222222233330399ce4240020222222233333999b6424002022222223333a9994442400202222222333ac997044240000000000220076cc7422020000000000220886c84422020000000000222c86c24422020000000000228c8680442202000000020040ab9b42000000000000020046bb972200000000000002005bbb922200000000000002009cbb7022000000000200343367aab300000000000200343497aa6300000000000200343897a75300000000000200343c97a35300000000000300663eb6b02000000000000300665fb6a02000000000000300668fb670200000000000030066bfb640200000000000032263aba630000000000000032264bba600000000000000032266bba500000000000000032268bba30000000000000000330255640020000000000000330255620020000000000',
  '0002320023565540002020000002326c97666778a82020003342048ddffffffdc85002303342598ddfbb9bfdc88502303343c98d95576657c88942303348c98a055766506889a230277f9856423042327acba550277f98534230423267cba750277f98534230423267cba750277f98554230423269cba650278fec700000000007bff650278bdc740000000087bfa650278a6b749620204a97bd5650278a03649bcbeaab9754565023400009cffffeeda0002200234007bccffffeedb96022002342bdbccc8867adb9ab4200234aedbb2224320299add300045da9d3523042255fdd950004ada9705230422547dd9a2005dda9205230422544ad9a5006dda70052304225447d9a7006cda80062324235469d996005cdaa006232423546ad995003cdab306232423546cd9930038dab806232423548fd9900026ab783255756540567a8200227b79c75575656986792200220979dffbb9adfc86700200220069dffffffffc86000200004405c955546757b500230000440002034454000200230',
  '0002000033465530022000000002006ba6666789852000000020047deffffffdb60000000020677defcb9bfdb67000000025977d95575555b6772000003a97790557555036789000035cbaa5533232433bd98200039cba455332324335d9860004ccba055332324332c98a0005ccb9055332324332b98b2006bec9302000200235cda94006bec9302000200235cda95005beca302000200235eda960049ecb502000200237fda97026bfc9300000420006edba60266fc972000042003bedba60264cc97a40004204cbedba602644b97abb7477addb8dba6004557ffffedeeddffc9eca60045556cffedeeddd87aeca5004555437acddd95257ceca30045554342000000257eeca000644446565555436608a8b400644446565555436639a8840068eff9565555436679a8440068fffd5655554368c9a7040022ba79336675420877952300207a7ac46675439a7770230020097afedabaceca7600230020007affffffffca60002300006507db67459a746300020000650046464364005300020',
  '00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000033220022000033220022000033220022000033220022000000330000005accffbbaad05accffbbaad05accffbbaad07caaccbbaad000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000'];
const SIGNS = '0123456789-';
// 一種字：w 一個數字佔幾像素，rows 字形幾列，ys 上下可能的位置（1/4 像素）
function face(glyphs, w, rows, ys) {
  const F = { w, rows, ys, adv: c => c === 10 ? 3 : w, bits: glyphs.map((t, c) => { const n = c === 10 ? 12 : 4 * w, b = new Float32Array(4 * w * rows); for (let y = 0; y < rows; y++) for (let x = 0; x < n; x++) b[4 * w * y + x] = parseInt(t[y * n + x], 16) / 15; return b; }), one: [] };
  for (let c = 0; c < 11; c++) for (let f = 0; f < 4; f++) for (const fy of ys) F.one.push({ c, fx: f, fy, ...stamp(F, [c], f, fy) });
  return F;
}
function stamp(F, chars, fx, fy) {   // 一串字畫在 1 像素的格子上：起點在 (1 + fx/4, 1 + fy/4)
  const w = Math.ceil(chars.reduce((a, c) => a + F.adv(c), 0) + 3), h = 10, n = 4 * F.w, o = new Float32Array(w * h); let x0 = 4 + fx;
  for (const c of chars) { const b = F.bits[c]; for (let y = 0; y < F.rows; y++) for (let x = 0; x < n; x++) { const q = b[y * n + x], u = (x0 + x) >> 2, v = (4 + fy + y) >> 2; if (q && u < w && v < h) o[v * w + u] += q / 16; } x0 += 4 * F.adv(c); }
  return { o, w, h };
}
const FACES = [face(GLYPH, 5, 28, [0, 3]), face(WIDE, 6, 32, [2])];
function match(S, F, x, y, from = 0, to = F.w) {   // 相似度（−1～1）；被地籍線壓到的格子不算，剩不到一半就不比
  let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0, all = 0;
  for (let j = 0; j < F.h; j++) for (let i = from; i < to; i++) { const u = x + i, v = y + j; if (u < 0 || v < 0 || u >= S.w || v >= S.h) return -1; all++; const k = v * S.w + u; if (S.on[k]) continue; const p = S.v[k], q = F.o[j * F.w + i]; n++; a += p; b += q; aa += p * p; bb += q * q; ab += p * q; }
  if (n < 0.5 * all) return -1; const va = aa - a * a / n, vb = bb - b * b / n; return va > 0.02 * n && vb > 0 ? (ab - a * b / n) / Math.sqrt(va * vb) : -1;
}
function readIn(S, rings) {   // 兩種字都讀，用比較像的那一種；兩種都讀得出來卻不一樣時留空
  const [a, b] = FACES.map(F => readFace(S, rings, F)).map(r => ({ ...r, top: Math.max(0, ...r.seen.map(o => o.base)) })).sort((x, y) => y.top - x.top);
  const more = a.more || b.more; return b.no && b.no !== a.no ? { ...a, no: '', more } : { ...a, more };
}
function fast(S) {   // 掃描用的加總表：壓到地籍線的格子當作不存在（和 match 同一個算法，只是不必每次重加）
  if (S.sum) return S.sum; const { w, h } = S, W = w + 1, a = new Float64Array(W * (h + 1)), aa = new Float64Array(W * (h + 1)), n = new Int32Array(W * (h + 1)), dot = new Int32Array(W * (h + 1)), v = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let p = 0, q = 0, r = 0, d = 0; for (let x = 0; x < w; x++) { const k = y * w + x, i = (y + 1) * W + x + 1; if (S.on[k]) r++; else { v[k] = S.v[k]; p += v[k]; q += v[k] * v[k]; if (v[k] > 0.35) d++; } a[i] = a[i - W] + p; aa[i] = aa[i - W] + q; n[i] = n[i - W] + r; dot[i] = dot[i - W] + d; } }
  return S.sum = { a, aa, n, dot, v, W };
}
function scan(S, F, x0, x1, y0, y1, inside, many) {   // 這個範圍裡的每一串字（還沒判斷準不準）
  const ADV = F.adv, found = [], I = fast(S), box = (O, x, y, w, h) => O[(y + h) * I.W + x + w] - O[y * I.W + x + w] - O[(y + h) * I.W + x] + O[y * I.W + x];
  if (!F.ink) { F.ink = F.one.map(G => { const to = ADV(G.c) + 2, at = [], q = []; let b = 0, bb = 0; for (let j = 0; j < G.h; j++) for (let i = 1; i < to; i++) { const t = G.o[j * G.w + i]; if (t) { at.push(j, i); q.push(t); b += t; bb += t * t; } } return { G, to, at, q, b, bb, n: (to - 1) * G.h }; }); }
  const lines = [];   // 視窗裡壓到線的格子
  for (let y = Math.max(0, y0); y < Math.min(S.h - 10, y1); y++) for (const fy of F.ys) {
    const W = (x1 - x0) * 4, best = new Float32Array(W).fill(-1), ch = new Int8Array(W).fill(-1), lo = Math.max(0, x0), hi = Math.min(S.w - F.w - 4, x1); let any = false;
    const tryAll = (x, dash) => {
      const to = ADV(dash ? 10 : 0) + 2, m = box(I.n, x + 1, y, to - 1, 10), all = (to - 1) * 10; if (all - m < 0.5 * all) return; const n = all - m, a = box(I.a, x + 1, y, to - 1, 10), va = box(I.aa, x + 1, y, to - 1, 10) - a * a / n; if (!(va > 0.02 * n)) return;
      lines.length = 0; if (m) for (let j = 0; j < 10; j++) for (let i = 1; i < to; i++) if (S.on[(y + j) * S.w + x + i]) lines.push(j, i);
      for (const K of F.ink) { const G = K.G; if (G.fy !== fy || (G.c === 10) !== dash) continue; let b = K.b, bb = K.bb, ab = 0; for (let t = 0; t < lines.length; t += 2) { const q = G.o[lines[t] * G.w + lines[t + 1]]; b -= q; bb -= q * q; } const vb = bb - b * b / n; if (vb <= 0) continue; const { at, q } = K; for (let t = 0; t < q.length; t++) ab += q[t] * I.v[(y + at[2 * t]) * S.w + x + at[2 * t + 1]]; const v = (ab - a * b / n) / Math.sqrt(va * vb), k = (x - x0) * 4 + G.fx; if (v > best[k]) { best[k] = v; ch[k] = G.c; if (v > 0.7) any = true; } }
    };
    for (let x = lo; x < hi; x++) { if (!S.ink[(y + 4) * S.w + x + 2] && !S.ink[(y + 4) * S.w + x + 4]) continue; const n = box(I.dot, x + 1, y + 1, ADV(0), 8); if (n >= 5 && n <= 36) tryAll(x, false); }
    if (any) for (let x = Math.max(lo, x0 + ADV(0)); x < hi; x++) { let by = false; for (let k = (x - x0 - ADV(0)) * 4 - 2; k < (x - x0 - ADV(0)) * 4 + 5 && !by; k++) by = k >= 0 && best[k] >= 0.55 && ch[k] < 10; if (by) tryAll(x, true); }
    if (!any) continue;
    const V = new Float32Array(W), nx = new Int32Array(W).fill(-1); for (let k = W - 1; k >= 0; k--) { if (best[k] < 0.55) continue; V[k] = best[k] - 0.5; let g = 0; for (let d = -1; d <= 1; d++) { const t = k + 4 * ADV(ch[k]) + d; if (t < W && V[t] > g) { g = V[t]; nx[k] = t; } } V[k] += g; }
    for (let k = 0; k < W; k++) if (V[k] > 0.3) { const chars = []; for (let t = k; t >= 0 && !(many && chars.length > 8); t = nx[t]) chars.push(ch[t]); found.push({ s: V[k], x: x0 + (k >> 2), y, fx: k & 3, fy, chars }); }
  }
  const got = many ? choose(S, F, found) : [], wide = f => f.chars.reduce((a, c) => a + ADV(c), 0), at = f => f.x + f.fx / 4, top = f => f.y + f.fy / 4;
  if (!many) for (const f of found.sort((a, b) => b.s - a.s)) { const L = wide(f); if (!got.some(o => Math.abs(top(o) - top(f)) < 7 && at(f) < at(o) + wide(o) - 1 && at(o) < at(f) + L - 1)) got.push(f); }
  for (let i = 0; i < got.length; i++) for (let j = 0; j < got.length; j++) {   // 「240」和「1」中間隔一個「-」的寬度：接成一個地號
    const a = got[i], b = got[j]; if (!a || !b || i === j || Math.abs(top(a) - top(b)) > 0.6) continue; const d = at(b) - at(a) - wide(a); if (d < 2 || d > 4 || a.chars.includes(10) || b.chars.includes(10)) continue;
    const g0 = at(a) + 1 + wide(a), gy = Math.round(top(a)); if (!inside(at(a) + 1 + wide(a) / 2, gy + 4.5) || !inside(at(b) + 1 + wide(b) / 2, gy + 4.5)) continue; let line = 0, bar = 0; for (let u = Math.floor(g0); u < g0 + d; u++) { let col = 0; for (let y = gy + 1; y < gy + 9; y++) { const k = y * S.w + u; if (S.on[k]) line++; if (S.v[k] > 0.35) col++; } if (col > 4) line++; else if (col) bar++; } if (line || !bar) continue;   // 兩組字要在同一筆裡、中間真的有「-」而不是地籍線
    a.chars = a.chars.concat(10, b.chars); a.join = true; got[j] = null; j = -1;
  }
  return got.filter(Boolean);
}
function choose(S, F, found) {   // 整張圖讀字：左右兩筆的地號常常貼在一起（584583、107106），把每一串拆開比，挑整體最說得通的一組
  const tried = new Set(), wide = c => c.reduce((a, x) => a + F.adv(x), 0), all = [];
  const lone = (f, w) => { for (let y = f.y - 2; y < f.y + 13; y++) for (let x = f.x + 1; x <= f.x + 1 + w; x++) if ((y < f.y || y > f.y + 10) && y >= 0 && y < S.h && S.v[y * S.w + x] > 0.3) return false; return true; };   // 單獨一個數字：上下還有筆畫的是地籍線的一截，不是「1」
  for (const f of found) for (let n = 1; n <= f.chars.length; n++) { const chars = f.chars.slice(0, n), t = chars.map(c => SIGNS[c]).join(''); if (!/^[1-9]\d{0,3}(-[1-9]\d{0,3})?$/.test(t)) continue; const k = (f.y * S.w + f.x) * 16 + f.fy * 4 + f.fx + ':' + t; if (tried.has(k)) continue; tried.add(k); const base = match(S, stamp(F, chars, f.fx, f.fy), f.x, f.y); if (base > (n > 1 ? 0.75 : 0.86) && (chars[0] !== 1 || n > 1 || lone(f, F.adv(1)))) all.push({ ...f, chars, t, base, s: n * (base - 0.4) - (/\d{4}|-\d\d/.test(t) ? 0.5 : 0.35), l: f.x + f.fx / 4, r: f.x + f.fx / 4 + wide(chars), top: f.y + f.fy / 4 }); }
  all.sort((a, b) => b.s - a.s); const cell = 16, at = new Map(), key = (x, y) => y * 4096 + x, spots = o => { const p = []; for (let y = Math.floor(o.top / cell); y <= Math.floor((o.top + 7) / cell); y++) for (let x = Math.floor(o.l / cell); x <= Math.floor(o.r / cell); x++) p.push(key(x, y)); return p; };
  const clash = (a, b) => Math.abs(a.top - b.top) < 7 && a.l < b.r - 1 && b.l < a.r - 1, C = [];
  for (const o of all) { const near = new Set(spots(o).flatMap(k => at.get(k) || [])); if ([...near].some(p => p.t === o.t && Math.abs(p.l - o.l) < 1.6 && Math.abs(p.top - o.top) < 1.6)) continue; o.foe = [...near].filter(p => clash(o, p)); for (const p of o.foe) p.foe.push(o); C.push(o); for (const k of spots(o)) (at.get(k) || at.set(k, []).get(k)).push(o); }
  for (const o of C) if (!o.foe.some(p => p.on)) o.on = true;
  for (let go = true, n = 0; go && n < 6; n++) { go = false; for (const o of C) { if (o.on) continue; const out = o.foe.filter(p => p.on), loss = out.reduce((a, p) => a + p.s, 0); let gain = o.s; for (const p of out) p.on = false; o.on = true; const fill = []; for (const p of [...new Set(out.flatMap(q => q.foe))].sort((a, b) => b.s - a.s)) if (!p.on && !p.foe.some(q => q.on)) { p.on = true; fill.push(p); gain += p.s; } if (gain > loss + 0.05) go = true; else { o.on = false; for (const p of fill) p.on = false; for (const p of out) p.on = true; } } }
  // 頭尾的數字被地籍線蓋住一半時單獨認不出來（103 看成 10）：旁邊還有筆畫，就補一個數字看整串像不像
  const kept = C.filter(o => o.on); for (const o of kept) for (let n = 0; n < 2; n++) {
    let best = null; for (const left of [false, true]) {
      const a = Math.round(left ? o.l - F.w + 1 : o.r + 1), b = a + F.w; let ink = 0; for (let y = o.y + 1; y < o.y + 9; y++) for (let x = Math.max(0, a); x < Math.min(S.w, b); x++) if (!S.on[y * S.w + x] && S.v[y * S.w + x] > 0.35) ink++; if (ink < 4) continue;
      for (let c = 0; c < 10; c++) { const chars = left ? [c, ...o.chars] : [...o.chars, c], t = chars.map(i => SIGNS[i]).join(''), x = left ? o.x - F.w : o.x; if (!/^[1-9]\d{0,3}(-[1-9]\d{0,3})?$/.test(t) || x < 0) continue; const base = match(S, stamp(F, chars, o.fx, o.fy), x, o.y); if (base < (/\d{4}/.test(t) ? o.base : Math.max(0.82, o.base - 0.08)) || (best && base <= best.base)) continue; const q = { ...o, chars, t, base, x, l: x + o.fx / 4, r: x + o.fx / 4 + wide(chars) }; if (!kept.some(p => p !== o && Math.abs(p.top - q.top) < 7 && p.l < q.r - 3 && q.l < p.r - 3)) best = q; }
    }
    if (!best) break; Object.assign(o, best);
  }
  return kept;
}
function readFace(S, rings, F) {   // rings：這一筆的外框和內洞（格子座標）。回傳 { no, more }；more：裡面不只一個地號
  const ADV = F.adv;
  const ring = rings[0], xs = ring.map(q => q[0]), ys = ring.map(q => q[1]), x0 = Math.floor(Math.min(...xs)) - 26, x1 = Math.ceil(Math.max(...xs)) + 26, y0 = Math.floor(Math.min(...ys)) - 6, y1 = Math.ceil(Math.max(...ys)) + 6;
  const inside = (x, y) => { let c = false; for (const R of rings) for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [a, b] = R[i], [d, e] = R[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
  const wide = f => f.chars.reduce((a, c) => a + ADV(c), 0), at = f => f.x + f.fx / 4, top = f => f.y + f.fy / 4, got = scan(S, F, x0, x1, y0, y1, inside);
  // 旁邊一個字寬以內有地籍線：線在字的高度比上下粗，表示有筆畫（多半是「1」）疊在線上，「401」會看成「40」
  const buried = (f, L, right) => {
    const x = at(f) + 1, a = Math.round(right ? x + L : x - F.w - 1), b = Math.round(right ? x + L + F.w + 1 : x), row = y => { let l = 1e9, r = -1, q = 0; if (y < 0 || y >= S.h) return NaN; for (let u = Math.max(1, a); u < Math.min(S.w - 1, b); u++) if (S.on[y * S.w + u]) { l = Math.min(l, u); r = u; } for (let u = l - 1; u <= r + 1; u++) q += S.v[y * S.w + u]; return r < 0 ? NaN : q; };
    const mid = (p, q) => { const v = []; for (const [i, j] of [p, q]) for (let y = i; y < j; y++) { const t = row(y); if (t === t) v.push(t); } return v.length < 4 ? NaN : v.sort((m, n) => m - n)[v.length >> 1]; };
    return mid([f.y + 2, f.y + 9], [0, 0]) - mid([f.y - 5, f.y], [f.y + 12, f.y + 17]) > 0.3;   // 上下量不到的是斜線，藏不住一個字（筆畫會露出來，由 rest 擋下）
  };
  const mine = [];
  for (const f of got) {
    const L = wide(f), x = at(f) + 1, cx = x + L / 2, cy = top(f) + 4.5; if (!inside(cx, cy)) continue;
    const text = f.chars.map(c => SIGNS[c]).join(''), all = c => match(S, stamp(F, c, f.fx, f.fy), f.x, f.y), base = all(f.chars); let gap = 1, rest = 0;
    f.chars.forEach((c, i) => { for (let d = 0; d < 10; d++) if (c !== 10 && d !== c) { const alt = f.chars.slice(); alt[i] = d; gap = Math.min(gap, base - all(alt)); } });
    for (let y = f.y + 1; y < f.y + 9; y++) for (const u of [-4, -3, -2, L + 1, L + 2, L + 3]) { const c = Math.round(x + u); if (c < 0 || c >= S.w || y >= S.h) continue; const k = y * S.w + c; if (!S.on[k] && S.v[k] > 0.3) rest++; }   // 旁邊還有沒讀到的筆畫：可能只讀到一半
    if (buried(f, L, true) || buried(f, L, false)) rest += 20;
    if (base > 0.8 && /\d/.test(text)) mine.push({ text, base, whole: (() => { let u = x, ok = true; for (const c of f.chars) { if (!inside(u + ADV(c) / 2, cy)) ok = false; u += ADV(c); } return ok; })(), gap: gap * f.chars.length, rest, hid: (() => { let q = 0; for (let y = f.y; y < f.y + 11; y++) for (let u = Math.max(0, Math.round(x) - 7); u < Math.min(S.w, x + L + 7); u++) if (S.hid[y * S.w + u]) { let m = 0; for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) m += S.hid[(y + e) * S.w + u + f] || 0; if (m > 6) q++; } return q; })(), ok: text.length > 1 && /^[1-9]\d{0,3}(-[1-9]\d{0,3})?$/.test(text), box: [x - 2, f.y - 1, x + L + 2, f.y + 11] });   // 單獨一個數字太容易認錯：留給會員填
  }
  const sure = mine.filter(o => o.ok && o.base >= 0.9 && o.rest < 2), m = sure[0];
  const near = k => { for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) if (S.on[k + e * S.w + f]) return true; return false; };
  let stray = 0; if (m) for (let y = Math.max(1, y0); y < Math.min(S.h - 1, y1); y++) for (let u = Math.max(1, x0); u < Math.min(S.w - 1, x1); u++) { const k = y * S.w + u; if (S.v[k] > 0.45 && !(u > m.box[0] && u < m.box[2] && y > m.box[1] && y < m.box[3]) && !near(k) && inside(u + 0.5, y + 0.5)) stray++; }   // 這一筆裡還有沒解釋到的筆畫
  return { no: sure.length === 1 && m.gap >= 0.06 && stray < 15 && m.hid < 2 && m.whole ? m.text : '', more: mine.filter(o => o.text.replace(/\D/g, '').length > 1).length > 1, seen: mine };
}
// 回傳 { parcels: [{ rings（畫面像素，第一圈是外框）, open（地籍線不完整，不能用）, two（裡面兩個地號，不能用）, ask（可能對，要會員看過形狀） }], read(一筆) → { no, more } }。T：locate 的結果
function allWords(S) {   // 整張圖的地號：同一個縣市只有一種字寬，先用中間一帶看哪一種比較像，再讀其他地方
  const read = (F, y0, y1) => { const L = f => f.chars.reduce((a, c) => a + F.adv(c), 0), ok = []; let sum = 0; for (const f of scan(S, F, 0, S.w, y0, y1, () => true, true)) { const v = match(S, stamp(F, f.chars, f.fx, f.fy), f.x, f.y), n = f.chars.filter(c => c < 10).length; if (v < (n > 1 ? 0.75 : 0.86) || !n) continue; if (v > 0.8 && n > 1) sum += n * (v - 0.5); ok.push({ ...f, F, base: v, cx: f.x + f.fx / 4 + 1 + L(f) / 2, cy: f.y + f.fy / 4 + 5 }); } return { F, sum, ok }; };
  const y0 = Math.round(S.h * 0.4), y1 = Math.round(S.h * 0.6), mid = FACES.map(F => read(F, y0, y1)).sort((a, b) => b.sum - a.sum);
  if (mid[0].sum < 15 || mid[1].sum > 0.6 * mid[0].sum) return FACES.map(F => read(F, 0, S.h)).sort((a, b) => b.sum - a.sum)[0].ok;
  return read(mid[0].F, 0, S.h).ok;
}
export function cut(cap, T) {
  for (const [x0, y0, x1, y1] of pins(cap, T.k)) { const m = Math.ceil(2 / T.k); for (let y = Math.max(0, y0 - m); y < Math.min(cap.H, y1 + m); y++) cap.look.Lb.fill(-1, y * cap.W + Math.max(0, x0 - m), y * cap.W + Math.min(cap.W, x1 + m)); }
  const dpr = 1 / T.k, q = dpr < 1.4 ? 2 : 1, s = dpr * q, M = pinkMap(cap, q), { w, h } = M, G = straightRuns(M, s), cell = s; let S = null;
  const sheet = () => {
    const M = pinkMap(cap, q, true);
    const fx = T.ox - Math.floor(T.ox), fy = T.oy - Math.floor(T.oy), gw = Math.floor(cap.W * T.k + fx), gh = Math.floor(cap.H * T.k + fy), v = new Float32Array(gw * gh), on = new Uint8Array(gw * gh), ink = new Uint8Array(gw * gh);
    const I = new Float64Array((w + 1) * (h + 1)), J = new Int32Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let a = 0, b = 0; for (let x = 0; x < w; x++) { a += M.m[y * w + x]; b += G.sure[y * w + x]; const i = (y + 1) * (w + 1) + x + 1; I[i] = I[i - w - 1] + a; J[i] = J[i - w - 1] + b; } }
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const a = Math.max(0, Math.round((x - fx) * cell)), b = Math.max(0, Math.round((y - fy) * cell)), c = Math.min(w, Math.round((x + 1 - fx) * cell)), d = Math.min(h, Math.round((y + 1 - fy) * cell)), sum = O => O[d * (w + 1) + c] - O[b * (w + 1) + c] - O[d * (w + 1) + a] + O[b * (w + 1) + a], n = (c - a) * (d - b), i = y * gw + x; if (n <= 0) continue; v[i] = Math.min(1, sum(I) / n / 255); on[i] = sum(J) > 0.25 * n ? 1 : 0; }
    for (let y = 2; y < gh - 2; y++) for (let x = 1; x < gw - 1; x++) { const i = y * gw + x; for (let e = -2; e <= 2 && !ink[i]; e++) for (let f = -1; f <= 1; f++) if (v[i + e * gw + f] > 0.25) { ink[i] = 1; break; } }
    const hid = new Uint8Array(gw * gh), r = Math.floor(0.5 / T.k), { Lb, Lc, c } = cap.look;   // 被標記、游標、視窗蓋住的地方：字可能只露出一部分
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const a = Math.floor((x + 0.5 - fx) / T.k), b = Math.floor((y + 0.5 - fy) / T.k); let d = 0, n = 0; for (let e = -r; e <= r; e++) for (let f = -r; f <= r; f++) { const u = a + f, w1 = b + e; if (u < 0 || w1 < 0 || u >= cap.W || w1 >= cap.H) continue; const k = w1 * cap.W + u; if (c[k] > 0.08) continue; d += Lb[k] < 0 ? 99 : Lc[k] - Lb[k]; n++; } hid[y * gw + x] = n && Math.abs(d / n) > 40 ? 1 : 0; }
    return { v, on, ink, hid, w: gw, h: gh, fx, fy };
  };
  S = sheet(); const lone = f => {   // 單獨一個「1」又貼著地籍線：多半是線在那裡錯開的一小段，不是地號
    if (f.chars.length > 1 || f.chars[0] !== 1) return false; for (let y = Math.floor(f.y); y < f.y + 12; y++) for (let x = Math.floor(f.cx - 4); x <= f.cx + 4; x++) if (x >= 0 && y >= 0 && x < S.w && y < S.h && S.on[y * S.w + x]) return true; return false;
  };
  const words = allWords(S).filter(f => !lone(f)), E = inkOf(words, S, w, h, cell), A0 = walls(M, G, E, s, (x, y) => { const L = cap.look.Lb[((y / q) | 0) * cap.W + ((x / q) | 0)]; return L >= 0 && L < 170; }, words.map(f => [(f.cx - S.fx) * cell, (f.cy - S.fy) * cell])), wall = A0.wall;
  for (let i = 0; i < w * h; i++) if (A0.word[i] && !A0.wall[i]) M.m[i] = 0;   // 邊線照地界算，不要被旁邊的字拉歪
  const { lab, count } = regions(wall, w, h, 8 * s * s), n = w * h;
  // 碰到畫面邊緣的不算；線頭斷在一塊地裡面＝線被標記或視窗蓋住，兩筆可能黏在一起
  const edge = new Uint8Array(count + 1), spur = new Int32Array(count + 1);
  for (let x = 0; x < w; x++) { edge[lab[x]] = 1; edge[lab[n - 1 - x]] = 1; } for (let y = 0; y < h; y++) { edge[lab[y * w]] = 1; edge[lab[y * w + w - 1]] = 1; }
  // 交界線：像素角落上三塊以上相會的是節點，節點之間的一段只簡化一次，兩邊共用
  const V = w + 1, L = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : lab[y * w + x], deg = (x, y) => { const a = L(x - 1, y - 1), b = L(x, y - 1), c = L(x - 1, y), d = L(x, y); return (a !== b) + (c !== d) + (a !== c) + (b !== d); };
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], side = (x, y, d) => d === 0 ? [L(x, y), L(x, y - 1)] : d === 1 ? [L(x - 1, y), L(x, y)] : d === 2 ? [L(x - 1, y - 1), L(x - 1, y)] : [L(x, y - 1), L(x - 1, y - 1)];   // 往 d 走一步：右手邊、左手邊
  const key = (x, y, d) => (y * V + x) * 4 + d, wanted = k => k > 0 && !edge[k], nodes = new Map();
  const trace = () => {
    const used = new Set(), arcs = [], walk = (x, y, d) => {
      const [R, Lf] = side(x, y, d), P = [[x, y]], x0 = x, y0 = y;
      for (;;) { used.add(key(x, y, d)); x += DX[d]; y += DY[d]; used.add(key(x, y, (d + 2) % 4)); P.push([x, y]); if (deg(x, y) !== 2 || (x === x0 && y === y0)) break; for (const e of [(d + 1) % 4, d, (d + 3) % 4]) { const [a, b] = side(x, y, e); if (a !== b) { d = e; break; } } }
      return { P, R, Lf, loop: x === x0 && y === y0 && deg(x, y) === 2 };
    };
    const start = (x, y) => { for (let d = 0; d < 4; d++) { if (used.has(key(x, y, d))) continue; const [a, b] = side(x, y, d); if (a === b || (!wanted(a) && !wanted(b))) continue; if ((d === 0 && x >= w) || (d === 1 && y >= h) || (d === 2 && x <= 0) || (d === 3 && y <= 0)) continue; arcs.push(walk(x, y, d)); } };
    for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) if (deg(x, y) > 2) start(x, y);
    for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) if (deg(x, y) === 2) start(x, y);
    return arcs;
  };
  let arcs = trace();
  // 核對：線頭斷在裡面、有解釋不了的筆畫貼著邊、或裡面不只一個地號的，都標成看不清楚
  const seat = (x, y) => { const X = Math.round((x - S.fx) * cell - 0.5), Y = Math.round((y - S.fy) * cell - 0.5); return X >= 0 && Y >= 0 && X < w && Y < h ? lab[Y * w + X] : 0; }, names = new Int32Array(count + 1), blur = new Int32Array(count + 1);
  const tags = new Map(), nos = new Map(), text = f => f.chars.map(c => SIGNS[c]).join('');
  for (const f of words) { const k = seat(f.cx, f.cy); names[k]++; tags.set(k, f); nos.set(k, (nos.get(k) || []).concat(text(f))); }
  for (const [x, y, L] of A0.loose) { const r = Math.ceil(2 * s), ks = new Set(); for (let e = -r; e <= r; e += r) for (let f = -r; f <= r; f += r) { const X = x + f, Y = y + e; if (X >= 0 && Y >= 0 && X < w && Y < h) ks.add(lab[Y * w + X]); } for (const k of ks) if (k > 0) spur[k]++; }
  const weak = new Uint8Array(count + 1); for (const [x, y, i] of A0.gaps) if (i !== undefined || (x >= 0 && y >= 0 && x < w - 1 && y < h - 1)) weak[lab[i === undefined ? Math.round(y) * w + Math.round(x) : i]] = 1;
  for (const B of A0.blots) { const ks = new Set(); let hug = false; for (const i of B) { ks.add(lab[i]); if (!hug) { const x = i % w, y = (i / w) | 0, r = Math.ceil(1.5 * s); for (let e = -r; e <= r && !hug; e++) for (let f = -r; f <= r; f++) { const u = x + f, v = y + e; if (u >= 0 && v >= 0 && u < w && v < h && wall[v * w + u]) { hug = true; break; } } } } if (hug) for (const k of ks) if (k > 0) blur[k] += B.length; }
  for (const A of arcs) {
    let P = A.P; if (A.loop) { let f = 0, fd = 0; P.forEach((p, i) => { const d = Math.hypot(p[0] - P[0][0], p[1] - P[0][1]); if (d > fd) { fd = d; f = i; } }); P = P.slice(f, -1).concat(P.slice(0, f + 1)); }   // 沒有節點的圈：從離得最遠的角開始
    A.P = P; A.at = straight(P, simplify(P, 1.1 * Math.max(1, s / 1.6)), M, s); if (A.loop && A.at.length < 4) { const m = P.length / 3 | 0; A.at = [0, m, 2 * m, P.length - 1]; }
    A.fit = A.at.slice(1).map((b, i) => fitLine(P, A.at[i], b, M));
    if (!A.loop) for (const [end, l] of [[P[0], A.fit[0]], [P[P.length - 1], A.fit[A.fit.length - 1]]]) { const k = end[1] * V + end[0], o = nodes.get(k) || { p: end, l: [] }; if (l) o.l.push(l); nodes.set(k, o); }
  }
  const far = 3.5 * s; for (const o of nodes.values()) o.q = meet(o.l, o.p, far);
  for (const A of arcs) {
    const { P, at, fit } = A, m = at.length - 1; let Q = at.map((i, k) => k > 0 && k < m ? meet([fit[k - 1], fit[k]].filter(Boolean), P[i], far) : null);
    if (A.loop) Q[0] = Q[m] = meet([fit[m - 1], fit[0]].filter(Boolean), P[0], far); else { Q[0] = nodes.get(P[0][1] * V + P[0][0]).q; Q[m] = nodes.get(P[m ? at[m] : 0][1] * V + P[at[m]][0]).q; }
    A.Q = Q.map(p => [p[0] / q, p[1] / q]);
  }
  const tally = new Int32Array(count + 1); for (let i = 0; i < n; i++) if (lab[i] > 0) tally[lab[i]]++;
  const by = new Map(); for (const A of arcs) for (const [k, Q] of [[A.R, A.Q], [A.Lf, A.Q.slice().reverse()]]) if (wanted(k)) { const l = by.get(k) || []; l.push({ Q, a: A.loop ? 'o' : null }); by.set(k, l); }
  const area = R => R.reduce((a, p, i) => { const o = R[(i + 1) % R.length]; return a + p[0] * o[1] - o[0] * p[1]; }, 0) / 2, out = [];
  for (const [k, list] of by) {
    const rings = [], rest = list.slice(), meets = (a, b) => a === b || (a[0] === b[0] && a[1] === b[1]);
    while (rest.length) { const f = rest.pop(), R = f.Q.slice(); if (!f.a) while (!meets(R[0], R[R.length - 1])) { const e = R[R.length - 1], i = rest.findIndex(o => !o.a && meets(o.Q[0], e)); if (i < 0) break; R.push(...rest.splice(i, 1)[0].Q.slice(1)); } if (meets(R[0], R[R.length - 1])) R.pop(); if (R.length >= 3) rings.push(R); }
    rings.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))); if (!rings.length) continue;
    const size = Math.abs(rings.reduce((a, R, i) => a + (i ? -1 : 1) * Math.abs(area(R)), 0)) * q * q, fit = same(cap, rings[0]);
    // open：不能用（邊線對不上、被蓋住）。more：看到不只一個地號（nos）或有線斷在裡面，可能是兩筆連在一起，要跟會員講清楚。ask：要會員看過才能用（more、沒看到地號、有認不出的筆畫、描出來和圍到的範圍差太多）
    out.push({ rings, tag: names[k] === 1 ? tags.get(k) : null, nos: [...new Set(nos.get(k) || [])], more: names[k] > 1 || spur[k] > 1 || (spur[k] > 0 && names[k] !== 1), open: fit.like < 0.45 || fit.odd > 0.3 || patchy(cap, rings[0], 40 * dpr), ask: names[k] !== 1 || weak[k] > 0 || spur[k] > 0 || blur[k] > 6 * s * s || Math.abs(size / tally[k] - 1) > 0.08 });
  }
  return { parcels: out, read: p => {   // 兩種讀法（只看這一筆、看整張圖）一樣才填地號
    const r = readIn(S, p.rings.map(R => R.map(r => [r[0] * T.k + S.fx, r[1] * T.k + S.fy]))), t = p.tag ? text(p.tag) : ''; return r.no && (t !== r.no || p.tag.base < (/\d{4}/.test(t) ? 0.94 : 0.92)) ? { ...r, no: '' } : r;
  } };
}

// ---------- 瀏覽器：帶回畫面 ----------
export async function grab() {   // 會員自己在瀏覽器的視窗裡選「國土測繪圖資服務雲」那個分頁；只拿一張就停止分享
  const ask = { video: { displaySurface: 'browser', width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: 5 }, audio: false, selfBrowserSurface: 'exclude' };
  let stay = null; if (window.CaptureController && 'setFocusBehavior' in CaptureController.prototype) ask.controller = stay = new CaptureController();
  const stream = await navigator.mediaDevices.getDisplayMedia(ask);
  try {
    if (stay) try { stay.setFocusBehavior('no-focus-change'); } catch (e) { /* 選的是整個視窗：沒有這個選項 */ }
    const v = document.createElement('video'); v.muted = true; v.srcObject = stream; await v.play();
    for (let i = 0; i < 40 && !v.videoWidth; i++) await new Promise(ok => setTimeout(ok, 50));
    await new Promise(ok => setTimeout(ok, 300));   // 第一格有時還是縮小或空白的
    return paint(v, v.videoWidth, v.videoHeight);
  } finally { stream.getTracks().forEach(t => t.stop()); }
}
export function paint(src, w, h) { const k = Math.min(1, 4096 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, c.width, c.height); return c; }
const pixels = c => ({ data: c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, W: c.width, H: c.height });
async function mosaic([lon, lat], nx = 5, ny = 3) {   // 這個位置附近的電子地圖拼成一張
  const [x, y] = toWorld(lon, lat), tx = Math.floor(x / TILE) - nx, ty = Math.floor(y / TILE) - ny, c = document.createElement('canvas'); c.width = (2 * nx + 1) * TILE; c.height = (2 * ny + 1) * TILE; const g = c.getContext('2d', { willReadFrequently: true }); let ok = 0;
  await Promise.all(Array.from({ length: (2 * nx + 1) * (2 * ny + 1) }, (_, i) => new Promise(done => {
    const u = i % (2 * nx + 1), v = (i / (2 * nx + 1)) | 0, im = new Image(), end = () => { clearTimeout(late); done(); }, late = setTimeout(() => { im.onload = null; done(); }, 15000); im.crossOrigin = 'anonymous';
    im.onload = () => { g.drawImage(im, u * TILE, v * TILE); ok++; end(); }; im.onerror = end; im.src = `https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/${Z}/${ty + v}/${tx + u}`;
  })));
  if (ok < 0.6 * (2 * nx + 1) * (2 * ny + 1)) throw new Error('base');
  return { ...pixels(c), ox: tx * TILE, oy: ty * TILE };
}
// 不能用的原因：place 對不上位置、small 要放大、lines 沒有地籍線、cover 整張變暗或被視窗蓋住（多半是提醒視窗沒關）
export const refuse = (T, parcels, dim) => !T ? 'place' : T.k > 1.12 ? 'small' : !parcels ? '' : !parcels.length ? 'lines' : dim && parcels.every(p => p.open) ? 'cover' : '';
// canvas：帶回來的畫面；places：可能的位置（開網站時的、地圖現在的）。toXY：經緯度 → TWD97。回傳 { url, bounds, parcels }，做不到就丟 refuse() 的原因或 'base'（底圖沒回應）
export async function take(canvas, places, dpr, toXY) {
  const cap = pixels(canvas); let T = null, base = null; for (const at of places) { base = await mosaic(at); await new Promise(ok => setTimeout(ok, 30)); T = locate(cap, base, dpr); if (T) break; }
  const no = refuse(T); if (no) throw new Error(no);
  const T0 = { ...T }; T.ox += base.ox; T.oy += base.oy; await new Promise(ok => setTimeout(ok, 30));
  Object.assign(cap, clear(cap, { ...base, W: base.W, H: base.H }, T0)); const C = cut(cap, T), ll = q => toLonLat(T.ox + q[0] * T.k, T.oy + q[1] * T.k), area = R => Math.abs(R.reduce((a, q, i) => { const w = R[(i + 1) % R.length]; return a + (q[0] - R[0][0]) * (w[1] - R[0][1]) - (w[0] - R[0][0]) * (q[1] - R[0][1]); }, 0)) / 2;
  const parcels = C.parcels.map(p => { const rings = p.rings.map(R => R.map(q => toXY(...ll(q)).map(v => Math.round(v * 1e3) / 1e3))), drawn = Math.round((area(rings[0]) - rings.slice(1).reduce((a, R) => a + area(R), 0)) * 100) / 100; return { rings, drawn, open: p.open, more: p.more, nos: p.nos, ask: p.ask, read: () => C.read(p) }; }).filter(p => p.drawn >= 1);
  const why = refuse(T, parcels, cap.dim); if (why) throw new Error(why);
  return { url: canvas.toDataURL('image/jpeg', 0.9), bounds: [ll([0, cap.H]), ll([cap.W, 0])], parcels };
}
