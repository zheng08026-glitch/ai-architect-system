// A12-v2 填寫規則：送出前找出填錯、互相矛盾的地方（review），算完不合格時說明原因和要改哪一格（explain）。
// 表單（form.html，<script src>）和結果頁（embedded.js，import）共用這一份，兩邊的說法才會一樣。
// 規則要和計算主機的 autoplan 一致：改了那邊的判斷，這裡和 tests/a12-v2-advice.test.mjs 也要一起改。
//
// 每一項 = { id, level, title, why, target, fixes }
//   level  stop＝算不出來，要先改才能送；conflict＝算得出來，但一定（或幾乎一定）不合格；note＝提醒
//   target 要改的欄位 id（表單用它跳過去、標紅）
//   fixes  [{ label, set }]，set＝一組 { kv | edge+key | survey | parcel+key, value }，由表單套用
(() => {
  const MAIN = '主要面前道路';
  const isRoad = e => /道路/.test((e && e.kind) || '');
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const g = v => String(+Number(v).toFixed(2));
  const list = (ns, w = '邊 ') => {   // 連號寫成 0–4
    const out = []; for (const n of [...ns].sort((a, b) => a - b)) { const l = out[out.length - 1]; if (l && n === l[1] + 1) l[1] = n; else out.push([n, n]); }
    return w + out.map(([a, b]) => (b - a > 1 ? `${a}–${b}` : b > a ? `${a}、${b}` : a)).join('、');
  };
  const kvId = path => 'kv-' + path.replace(/\./g, '_');
  const LAYOUT = { helix: '螺旋坡道', rearRamp: '後翼直線坡道', ring: '環狀車道', dualRamp: '臨路雙坡道' };
  const TEMPLATE = { vestibule: '標準（兩間排煙室）', balcony: 'A 梯陽台＋B 梯排煙室兼梯廳', caseA: '案例 A（陽台在長邊）', compact: '緊湊（U 形坡道內側）', helixSplit: '分離式（螺旋坡道）', rearCentre: '後側正中（臨路雙坡道）' };

  // ---------- 退縮問卷 ↔ 各邊（autoplan/edges.py survey_check 的同一套判斷） ----------
  const answer = v => (v && typeof v === 'object' ? v.m : v);
  function surveyBad(spec) {
    const s = spec.setbackSurvey || {}, edges = (spec.edges || []).map((e, index) => ({ ...e, index }));
    const mains = edges.filter(e => e.kind === MAIN), bad = [], ground = e => e.groundM || 0;
    if (s.arcade === 'none') for (const e of edges) { if (e.arcade) bad.push({ key: 'arcade', edge: e.index, want: 'none' }); }
    else if (num(s.arcade)) for (const e of mains) if (!e.arcade || Math.abs(ground(e) - s.arcade) > 0.05) bad.push({ key: 'arcade', edge: e.index, want: s.arcade });
    let front = answer(s.front); const all = answer(s.all);
    if (num(all)) {
      front = num(front) ? Math.max(front, all) : all;
      for (const e of mains) if (e.arcade && ground(e) < all - 0.05) bad.push({ key: 'all', edge: e.index, want: all });
    }
    if (front === 'none' || num(front)) {
      const want = front === 'none' ? 0 : front;
      for (const e of mains) if (!e.arcade && Math.abs(ground(e) - want) > 0.05) bad.push({ key: num(all) && want === all ? 'all' : 'front', edge: e.index, want });
    }
    return bad;
  }
  const clone = o => JSON.parse(JSON.stringify(o));
  function applyToSpec(spec, set) {   // 試套用：確認這個改法真的會讓矛盾消失，才把按鈕拿出來
    const s = clone(spec); s.setbackSurvey = s.setbackSurvey || {};
    for (const c of set) {
      if (c.survey) s.setbackSurvey[c.survey] = c.value;
      else if (c.edge !== undefined) s.edges[c.edge][c.key] = c.value;
    }
    return s;
  }
  const SURVEY = { arcade: '騎樓', front: '前院退縮', rear: '後院退縮', side: '側院退縮', all: '各向退縮' };
  const said = v => (v === 'none' ? '沒有' : num(answer(v)) ? `${g(answer(v))} m` : '沒回答');
  function surveyIssue(spec) {
    const bad = surveyBad(spec).filter(b => !(b.key === 'arcade' && !isRoad(spec.edges[b.edge])));   // 不是道路卻勾騎樓，另外有一條
    if (!bad.length) return [];
    const s = spec.setbackSurvey || {}, mains = (spec.edges || []).map((e, index) => ({ ...e, index })).filter(e => e.kind === MAIN);
    const why = [], keys = [...new Set(bad.map(b => b.key))];
    for (const key of keys) {
      const rows = bad.filter(b => b.key === key), now = i => spec.edges[i];
      const groups = new Map();
      for (const b of rows) { const e = now(b.edge), t = key === 'arcade' ? (e.arcade ? `騎樓有勾、1F 退 ${g(e.groundM || 0)} m` : '騎樓沒有勾') : `1F 退縮填 ${g(e.groundM || 0)} m`; groups.set(t, [...(groups.get(t) || []), b.edge]); }
      const q = key === 'arcade' ? `騎樓答「${said(s.arcade)}」` : key === 'all' ? `各向退縮答「${said(s.all)}」` : `前院退縮答「${said(s.front)}」` + (s.all === undefined ? '' : `、各向退縮答「${said(s.all)}」`);
      why.push(`問卷的${q}，可是${[...groups].map(([t, ns]) => `${list(ns)} 的 ${t}`).join('；')}`);
    }
    const fixes = [], offer = (label, set) => { if (set.length && !surveyBad(applyToSpec(spec, set)).length) fixes.push({ label, set }); };
    // 改問卷：照各邊現在的數字回答
    const open = mains.filter(e => !e.arcade), arc = mains.filter(e => e.arcade), same = es => es.every(e => Math.abs((e.groundM || 0) - (es[0].groundM || 0)) <= 0.05);
    const q = [];
    if (keys.includes('arcade')) q.push({ survey: 'arcade', value: (spec.edges || []).some(e => e.arcade) && arc.length ? arc[0].groundM : 'none' });
    if ((keys.includes('front') || keys.includes('all')) && open.length && same(open)) {
      const v = open[0].groundM || 0;
      if (num(answer(s.all)) && answer(s.all) > v + 0.05) q.push({ survey: 'all', value: v > 0 ? v : 'none' });
      q.push({ survey: 'front', value: v > 0 ? v : 'none' });
    }
    offer(`各邊的數字才對：問卷改成${q.map(c => `${SURVEY[c.survey]}${c.value === 'none' ? '「沒有」' : `「有」${g(c.value)} m`}`).join('、')}`, q);
    // 改各邊：照問卷的回答填
    const e2 = [];
    for (const b of bad) {
      if (b.key === 'arcade' && b.want === 'none') e2.push({ edge: b.edge, key: 'arcade', value: false });
      else if (b.key === 'arcade') e2.push({ edge: b.edge, key: 'arcade', value: true }, { edge: b.edge, key: 'groundM', value: b.want });
      else if (!bad.some(x => x.key === 'arcade' && x.edge === b.edge)) e2.push({ edge: b.edge, key: 'groundM', value: b.want });
    }
    const es = [...new Set(e2.map(c => c.edge))], wants = [...new Set(e2.filter(c => c.key === 'groundM').map(c => g(c.value)))];
    offer(`問卷才對：${list(es)} 的 ${e2.some(c => c.key === 'arcade') ? (e2.some(c => c.key === 'arcade' && c.value) ? '騎樓打勾、' : '騎樓取消、') : ''}${wants.length ? `1F 退縮改成 ${wants.join('、')} m` : '1F 退縮不變'}`, e2);
    if (!fixes.length) why.push('主要面前道路的騎樓或退縮不只一種，問卷只能填一個數字。只留最重要的那條當「主要面前道路」，其他的種類改成「面前道路」');
    const k = keys[0], t = keys.includes('front') || keys.includes('all') ? (s.front === undefined ? 'all' : 'front') : k;
    return [{ id: 'S0a', level: 'conflict', title: '退縮問卷和各邊退縮的數字對不起來', why: why.join('。') + '。兩邊要一致，以當地規定為準。',
      target: fixes.length ? `sv-${t}-m` : `edge${bad[0].edge}-kind`, also: es.map(i => `edge${i}-groundM`), fixes }];
  }

  // ---------- 幾何：地下室放得下坡道和車道嗎（autoplan/basement.py 直線坡道的尺寸） ----------
  const P = { aisle: 6, stall: 5.5, wall: 0.6, curb: 0.3, buffer: 2, b1: 4.2, b: 3.5, raise: 1, raiseMax: 1.5, h1: 6, beam: 0.9, clear: 2.1, reach: 3, laneOne: 3.5, laneTwo: 5.5, end: 4, endSlope: 1 / 8 };
  const DUAL_MAX_M2 = 4000;   // 臨路雙坡道：基地再大，計算主機單件 600 秒內不一定算得完（2027-01-01 引擎加快後用虛構基地實測）
  const area2 = pts => pts.reduce((a, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return a + x * v - u * y; }, 0);
  const dist = (px, py, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
  };
  function inside(px, py, segs) {   // 在基地內，而且離每條邊都不小於它的退縮
    let odd = false;
    for (const s of segs) {
      const [a, b] = [s.a, s.b];
      if ((a[1] > py) !== (b[1] > py) && px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd;
      if (s.d > 0 && dist(px, py, a, b) < s.d - 1e-6) return false;
    }
    return odd || segs.some(s => dist(px, py, s.a, s.b) < 1e-6 && s.d <= 0);
  }
  const turn = (p, a) => [p[0] * Math.cos(a) + p[1] * Math.sin(a), -p[0] * Math.sin(a) + p[1] * Math.cos(a)];
  function ring(spec, key) {   // 邊的方向一律逆時針（內側在左），邊號不變
    const pts = spec.site.polygon, ccw = area2(pts) > 0;
    return pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return { a: ccw ? p : q, b: ccw ? q : p, d: key(spec.edges[i]) || 0, index: i }; });
  }
  function rowSpans(y, segs) {   // 這條水平線上，扣掉每條邊的退縮帶以後剩下的區段（一列算一次，比逐點算快很多）
    const cut = [];
    for (const { a, b } of segs) if ((a[1] > y) !== (b[1] > y)) cut.push((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]);
    cut.sort((p, q) => p - q);
    let spans = []; for (let i = 0; i + 1 < cut.length; i += 2) spans.push([cut[i], cut[i + 1]]);
    for (const { a, b, d } of segs) {
      if (!(d > 0) || !spans.length) continue;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
      let lo = Infinity, hi = -Infinity; const add = (p, q) => { if (p < q) { lo = Math.min(lo, p); hi = Math.max(hi, q); } };
      for (const e of [a, b]) { const k = d * d - (y - e[1]) ** 2; if (k > 0) add(e[0] - Math.sqrt(k), e[0] + Math.sqrt(k)); }   // 兩端的圓
      // 中間的長方形帶子：|垂直距離| < d 而且投影落在邊上
      let p = -Infinity, q = Infinity; const half = (c, k, m) => { if (Math.abs(c) < 1e-12) { if (k >= m) q = -Infinity; } else if (c > 0) q = Math.min(q, (m - k) / c); else p = Math.max(p, (m - k) / c); };   // c·x + k < m
      const n = -a[0] * -uy - a[1] * ux + y * ux, f = -a[0] * ux + (y - a[1]) * uy;   // 垂直距離＝-uy·x + n、投影＝ux·x + f
      half(-uy, n, d); half(uy, -n, d); half(ux, f, len); half(-ux, -f, 0); add(p, q);
      if (lo < hi) spans = spans.flatMap(([s, t]) => (hi <= s || lo >= t ? [[s, t]] : [[s, lo], [hi, t]].filter(([m, k]) => k > m)));   // 帶子是凸的：一條線只切出一段
    }
    return spans;
  }
  function grid(segs, angle) {
    const s = segs.map(x => ({ ...x, a: turn(x.a, angle), b: turn(x.b, angle) }));
    const xs = s.map(x => x.a[0]), ys = s.map(x => x.a[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    const res = Math.max(w, h) > 120 ? 1 : Math.max(w, h) > 70 ? 0.5 : 0.25, nx = Math.floor(w / res), ny = Math.floor(h / res), node = [];
    for (let j = 0; j <= ny; j++) {
      const r = new Uint8Array(nx + 1);
      for (const [p, q] of rowSpans(y0 + Math.min(j * res + 1e-6, h - 1e-6), s)) for (let i = Math.max(0, Math.ceil((p - x0 - 1e-6) / res)); i <= nx && x0 + i * res <= q + 1e-6; i++) r[i] = 1;
      node.push(r);
    }
    return { s, x0, y0, res, nx, ny, node };
  }
  function biggest(G) {   // 最大矩形，和程式的作法一樣；near＝面積差 3.5% 以內的，大的在前（格子起點不同，程式可能選到其中任何一個）
    const { nx, ny, node, res, x0, y0 } = G, H = new Int32Array(nx + 1), all = []; let best = null, cells = 0;
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) { const ok = node[j][i] && node[j][i + 1] && node[j + 1][i] && node[j + 1][i + 1]; H[i] = ok ? H[i] + 1 : 0; cells += ok ? 1 : 0; }
      const st = [];
      for (let i = 0; i <= nx; i++) { const v = i < nx ? H[i] : 0; let from = i; while (st.length && st[st.length - 1][1] >= v) { const [k, hh] = st.pop(), a = hh * (i - k); if (a && (!best || a >= best.a * 0.965)) { const r = { a, k, i, j, hh }; all.push(r); if (!best || a > best.a) best = r; } from = k; } st.push([from, v]); }
    }
    if (!best || !best.a) return null;
    const box = b => ({ x0: x0 + b.k * res, x1: x0 + b.i * res, y0: y0 + (b.j + 1 - b.hh) * res, y1: y0 + (b.j + 1) * res });
    const near = new Map(); for (const b of all) if (b.a >= best.a * 0.965) { const t = `${b.i - b.k},${b.hh}`; if (!near.has(t)) near.set(t, box(b)); }
    return { ...box(best), areaM2: cells * res * res, near: [...near.values()].sort((x, y) => (y.x1 - y.x0) * (y.y1 - y.y0) - (x.x1 - x.x0) * (x.y1 - x.y0)) };
  }
  const heights = b => ({ b1: num((b.floorHeightsM || {}).B1) ? b.floorHeightsM.B1 : P.b1, b: num((b.floorHeightsM || {}).B) ? b.floorHeightsM.B : P.b });
  // 1F 抬高的上限：再高，1F→B1 和 B1→B2 上下兩段坡道之間的淨高就不到 2.1 m（P4）
  const raiseLimit = b => Math.min(P.raiseMax, Math.round((heights(b).b1 - P.beam - P.clear) * 100) / 100);
  const rampLen = (h, slope) => (slope <= 1 / 8 + 1e-12 || h <= 1 ? h * 8 : 8 + (h - 1) / slope);
  function orientOf(spec) {
    const o = spec.basement && spec.basement.orientEdge, es = ring(spec, () => 0).map(s => ({ ...s, len: Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), e: spec.edges[s.index] }));
    if (Number.isInteger(o) && es[o]) return es[o];
    for (const pick of [x => x.e.kind === MAIN, x => isRoad(x.e), () => true]) { const f = es.filter(pick); if (f.length) return f.reduce((a, b) => (b.len > a.len ? b : a)); }
  }
  const basementD = e => (e.basement === 'boundary' ? 0 : e.basement === 'sameAsGround' ? e.groundM || 0 : e.basement && num(e.basement.setbackM) ? e.basement.setbackM : 0);
  // 照一組設定估：這個平面方向的地下室最大矩形，夠不夠長（坡道＋兩端車道）、夠不夠寬（坡道＋一排車位＋回程車道）、車道口對不對得到路。
  // 平常從寬（差一點就不提示）；strict＝拿來當建議時從嚴（每個可能選到的矩形都要放得下、要有兩排車位），免得改了又排不出來
  function basementFit(spec, o = {}) {
    const b = spec.basement || {}, dir = o.edge !== undefined ? ring(spec, () => 0)[o.edge] : orientOf(spec);
    const d = e => (o.setback !== undefined ? Math.min(basementD(e), o.setback) : basementD(e));
    const segs = ring(spec, d), angle = Math.atan2(dir.b[1] - dir.a[1], dir.b[0] - dir.a[0]), G = grid(segs, angle), R = biggest(G);
    const raise = o.raise !== undefined ? o.raise : num(b.groundRaiseM) ? b.groundRaiseM : P.raise, moto = (o.b1Use || b.b1Use || 'motorcycles') === 'motorcycles', strict = !!o.strict;
    // B1 放汽車而且一層就夠停時，不用留往 B2 的坡道：平常從寬用短的
    const fh = heights(b), top = rampLen(fh.b1 - raise, moto ? 1 / 8 : 1 / 6), L = moto || strict ? Math.max(top, rampLen(fh.b, 1 / 6)) : top;
    const lane = b.lane === 'double' ? P.laneTwo : P.laneOne, tol = strict ? 0 : 0.5;
    // 當建議時要放得下兩排車位：只有一排時每層停不了幾輛，要挖很多層，核心和地上通常還是排不出來
    const needW = lane + P.curb + P.stall * (strict ? 2 : 1) + P.aisle + 2 * P.wall;
    const out = { edge: dir.index, needW, L, ok: false, D: 0, W: 0, needD: L + 2 * P.wall, faces: false, slack: -1e9 };
    if (!R) return out;
    const cap = spec.land && excavationCap(spec.land.parcels), roads = segs.filter(s => isRoad(spec.edges[s.index]) && (!Number.isInteger(b.entryEdge) || b.entryEdge === s.index));
    const area = r => (r.x1 - r.x0) * (r.y1 - r.y0), tried = (strict ? R.near : R.near.filter(r => area(r) >= area(R) * 0.98).slice(0, 12)).map(r => entries(r));
    function entries(M) {
      let best = null; const corners = [[M.x0, M.y0], [M.x1, M.y0], [M.x1, M.y1], [M.x0, M.y1]];
      for (let k = 0; k < 4; k++) {   // 四個面輪流當出入口那一側
        const p = corners[k], q = corners[(k + 1) % 4], len = Math.hypot(q[0] - p[0], q[1] - p[1]), W = len, D = (M.x1 - M.x0) * (M.y1 - M.y0) / len;
        const ux = (q[0] - p[0]) / len, uy = (q[1] - p[1]) / len, fr = angle + Math.atan2(uy, ux);
        for (const r of roads) {
          const t = ((Math.atan2(r.b[1] - r.a[1], r.b[0] - r.a[0]) - fr) * 180 / Math.PI % 360 + 360) % 360;
          if (Math.min(t, 360 - t) > 30) continue;
          const a = turn(r.a, angle), z = turn(r.b, angle);
          let slide = 0;   // 整個矩形往出入口推，推到地下室退縮線為止
          for (let m = G.res; m <= 20; m += G.res) { let ok = true; for (let x = 0; x <= len + 1e-9 && ok; x += len / 8) ok = inside(p[0] + ux * x + uy * m, p[1] + uy * x - ux * m, G.s); if (!ok) break; slide = m; }
          const P1 = [p[0] + uy * slide, p[1] - ux * slide], Q1 = [q[0] + uy * slide, q[1] - ux * slide];
          const gap = Math.min(dist(P1[0], P1[1], a, z), dist(Q1[0], Q1[1], a, z), dist(a[0], a[1], P1, Q1), dist(z[0], z[1], P1, Q1));
          if (gap > (strict ? 7.5 : 8.5)) continue;
          // 車道口：坡道靠左牆或右牆，正前方 5.5 m 寬的車道要整段落在這條路上；車道只往外伸到最近距離＋3 m，斜的路邊有一側會搆不到
          const w = P.wall, m = strict ? 0.3 : -0.5, far = gap + P.reach - m;
          const at = v => [(v[0] - P1[0]) * ux + (v[1] - P1[1]) * uy, (v[0] - P1[0]) * uy - (v[1] - P1[1]) * ux];   // 沿面寬、往外的距離
          const [ax, ay] = at(a), [zx, zy] = at(z), clip = (c, dc, max, span) => (Math.abs(dc) < 1e-9 ? (c <= max ? span : [1, 0]) : dc > 0 ? [span[0], Math.min(span[1], (max - c) / dc)] : [Math.max(span[0], (max - c) / dc), span[1]]);
          const open = [w, len - w - P.laneTwo].some(x => {   // 路邊落在車道內的那一段（沿面寬量）要有 5.5 m
            const [t0, t1] = clip(ay, zy - ay, far, clip(-ax, ax - zx, -(x + m), clip(ax, zx - ax, x + P.laneTwo - m, [0, 1])));
            return (t1 - t0) * Math.abs(zx - ax) >= P.laneTwo - (strict ? 0 : 1) - 2 * Math.max(m, 0) - 1e-6 && (!strict || (Math.min(ax, zx) <= x - m && Math.max(ax, zx) >= x + P.laneTwo + m));
          });
          const ys = Math.max(0, (spec.edges[r.index].groundM || 0) + P.buffer - gap - P.wall), needD = ys + L + 2 * P.wall, capped = !!cap && cap < needW * (needD - tol);
          const slack = Math.min(D - needD, W - needW, open ? 1e9 : -5, capped ? -5 : 1e9);
          if (!best || slack > best.slack) best = { slack, D, W, needD, entry: r.index, capped, open };
        }
      }
      return best;
    }
    const found = tried.filter(Boolean); if (!found.length || (strict && found.length < tried.length)) return out;
    const pick = found.reduce((x, y) => ((strict ? y.slack < x.slack : y.slack > x.slack) ? y : x));
    return { ...out, faces: true, ...pick, ok: pick.slack >= -tol };
  }
  function excavationCap(parcels) {   // 最大開挖面積；都沒填就不限制
    if (!parcels || !parcels.some(p => num(p.excavationRatio))) return null;
    return parcels.reduce((a, p) => a + (p.areaM2 || 0) * (num(p.excavationRatio) ? p.excavationRatio : 1), 0);
  }
  let memo = { key: '', value: [] };
  function basementIssue(spec) {
    const b = spec.basement || {}, edges = spec.edges || [];
    if (!spec.site || !Array.isArray(spec.site.polygon) || edges.length !== spec.site.polygon.length || !edges.every(e => num(e.groundM) && e.basement !== undefined) || !edges.some(isRoad)) return [];
    const key = JSON.stringify([spec.site.polygon, edges, b, ((spec.land || {}).parcels || []).map(p => [p.areaM2, p.excavationRatio])]);
    if (memo.key === key) return memo.value;
    memo = { key, value: basementRules(spec, b) };
    return memo.value;
  }
  function empties(spec) {   // 退縮把基地用光（autoplan 會直接停）
    for (const [name, key, f] of [['1F', 'groundM', e => e.groundM], ['2F 以上', 'upperM', e => (num(e.upperM) ? e.upperM : e.groundM)], ['地下室', 'basementM', basementD]]) {
      const G = grid(ring(spec, f), 0);
      if (!G.node.some(r => r.some(v => v))) return [{ id: 'S0', level: 'stop', title: `${name}退縮太大，扣完沒有地方可以蓋`, why: `照各邊填的${name}退縮往內縮，基地就用光了。請確認距離的單位是公尺，並改小。`, target: `edge0-${key}`, fixes: [] }];
    }
    return [];
  }
  function basementRules(spec, b) {
    const gone = empties(spec); if (gone.length) return gone;
    if (b.layout === 'dualRamp') return dualRules(b);
    if (b.layout) return shapeRules(spec, b);
    if (num(b.groundRaiseM) && (b.groundRaiseM < 0 || b.groundRaiseM > P.raiseMax)) return [];   // 另外有一條擋
    const now = basementFit(spec); if (now.ok) return [];
    const fixes = [], seen = [], rad = Math.PI / 180, dirs = ring(spec, () => 0).filter(s => {   // 夾角差 90° 的邊是同一個方向，只試一次
      const a = ((Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) / rad) % 90 + 90) % 90;
      if (Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) < 3 || seen.some(x => Math.min(Math.abs(x - a), 90 - Math.abs(x - a)) < 1)) return false;
      seen.push(a); return true;
    }).map(s => s.index);
    const good = dirs.filter(i => i !== now.edge).map(edge => ({ edge, f: basementFit(spec, { edge, strict: true }) })).filter(x => x.f.ok).sort((x, y) => y.f.slack - x.f.slack);
    for (const x of good.slice(0, 2)) fixes.push({ label: `平面方向邊改成「邊 ${x.edge}」（估計放得下）`, set: [{ kv: 'basement.orientEdge', value: x.edge }] });
    const raise = num(b.groundRaiseM) ? b.groundRaiseM : P.raise;
    const high = raiseLimit(b);
    if (raise < high - 1e-9 && basementFit(spec, { raise: high, strict: true }).ok) fixes.push({ label: `1F 抬高改成 ${high} m（坡道變短）`, set: [{ kv: 'basement.groundRaiseM', value: high }] });
    if (b.b1Use !== 'cars' && basementFit(spec, { b1Use: 'cars', strict: true }).ok) fixes.push({ label: 'B1 用途改成「汽車」（坡道可以比較陡、比較短）', set: [{ kv: 'basement.b1Use', value: 'cars' }] });
    const most = Math.max(...spec.edges.map(basementD));
    const shrink = (d, edge) => ({ label: `${edge === undefined ? '' : `平面方向邊改成「邊 ${edge}」，`}地下室退縮改成 ${d ? `最多 ${d} m` : '貼地界線'}（先確認當地規定允許）`,
      set: [...(edge === undefined ? [] : [{ kv: 'basement.orientEdge', value: edge }]), ...spec.edges.flatMap((e, i) => (basementD(e) > d ? [{ edge: i, key: 'basement', value: d ? { setbackM: d } : 'boundary' }] : []))] });
    for (const d of [1, 0.5, 0]) { if (most > d && basementFit(spec, { setback: d, strict: true }).ok) { fixes.push(shrink(d)); break; } }
    if (!fixes.length) for (const d of [1, 0.5, 0]) { if (most <= d) continue; const e = dirs.find(edge => basementFit(spec, { edge, setback: d, strict: true }).ok); if (e !== undefined) { fixes.push(shrink(d, e)); break; } }
    const named = Number.isInteger(b.orientEdge) ? `平面方向邊（邊 ${now.edge}）` : `邊 ${now.edge}（沒指定平面方向邊時，程式照最長的主要面前道路）`;
    const why = !now.faces ? `平面照${named}擺正以後，沒有一面朝著${Number.isInteger(b.entryEdge) ? `車道進出邊（邊 ${b.entryEdge}）` : '道路'}，車道開不出去。`
      : !now.open && now.slack <= -5 && !now.capped && now.D >= now.needD - 0.5 ? `平面照${named}擺正時，坡道正前方對不到邊 ${now.entry}，5.5 m 寬的車道口開不出去。`
      : now.capped ? `開挖率算出來的開挖面積，放不下坡道、車道和一排車位（至少約 ${Math.ceil(now.needW * now.needD)} m²）。`
        : `平面照${named}擺正時，地下室可用的方正範圍大約 ${g(Math.round(now.W * 2) / 2)} × ${g(Math.round(now.D * 2) / 2)} m（寬 × 深）；坡道、兩端車道和一排車位至少要約 ${g(Math.ceil(now.needW * 2) / 2)} × ${g(Math.ceil(now.needD * 2) / 2)} m。`;
    return [{ id: 'P1', level: 'conflict', title: '地下停車場很可能排不下，會算不出樓層', why: why + (fixes.length ? '' : '只改一兩格估不到一定排得下的改法；可以減少地下室退縮（要當地規定允許）、合併鄰地，或照樣送出，讓計算主機試別的排法。') + '（這是送出前的估計，以計算結果為準。）',
      target: 'kv-basement_orientEdge', fixes: fixes.slice(0, 4) }];
  }
  function dualRamp(b, raise) {   // 臨路雙坡道：每條 1F→B1 坡道多長（autoplan/dualramp.py）。B1 沒填層高用 3.5 m；要停機車時全段 1/8
    const h = (num((b.floorHeightsM || {}).B1) ? b.floorHeightsM.B1 : P.b) - raise, ends = 2 * P.end * P.endSlope;
    return b.b1Use === 'motorcycles' || h <= ends ? h / P.endSlope : 2 * P.end + (h - ends) * 6;
  }
  function dualRules(b) {
    if (num(b.groundRaiseM)) return [];
    const now = dualRamp(b, P.raise), best = dualRamp(b, P.raiseMax);
    return [{ id: 'P1', level: 'note', title: '臨路雙坡道：1F 抬高越多，坡道越短、越排得下', why: `1F 抬高留空白是 ${g(P.raise)} m，臨路兩條坡道每條要 ${g(now)} m；抬高到 ${g(P.raiseMax)} m 只要 ${g(best)} m。`,
      target: 'kv-basement_groundRaiseM', fixes: [{ label: `1F 抬高改成 ${g(P.raiseMax)} m`, set: [{ kv: 'basement.groundRaiseM', value: P.raiseMax }] }] }];
  }
  function shapeRules(spec, b) {   // 螺旋、後翼直線坡道只能用在凸字形
    if (b.layout === 'ring') return [];
    const dir = orientOf(spec), G = grid(ring(spec, basementD), Math.atan2(dir.b[1] - dir.a[1], dir.b[0] - dir.a[0])), R = biggest(G);
    let cells = 0; for (const r of G.node) for (const v of r) cells += v;
    if (!R || cells * G.res * G.res > (R.x1 - R.x0) * (R.y1 - R.y0) * 1.06) return [];
    return [{ id: 'P1', level: 'conflict', title: `${LAYOUT[b.layout]}只能用在凸字形的基地`, why: '這塊地扣掉退縮以後接近長方形，程式會停在地下停車場。', target: 'kv-basement_layout', fixes: [{ label: '坡道型式改成「直線坡道（預設）」', set: [{ kv: 'basement.layout', value: null }] }] }];
  }

  // ---------- 送出前 ----------
  function review(spec) {
    const out = [], add = (id, level, title, why, target, fixes = []) => out.push({ id, level, title, why, target, fixes });
    const edges = spec.edges || [], b = spec.basement || {}, land = spec.land || {}, parcels = land.parcels || [], park = spec.parking || {}, pts = (spec.site || {}).polygon || [];
    const h100 = (path, v) => [{ label: `改成 ${g(v * 10000)}%`, set: [{ ...path, value: v * 100 }] }];
    // 基地
    if (pts.length >= 3 && Math.max(...pts.map(p => Math.max(...pts.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))))) > 250) add('S0', 'stop', '基地超過 250 m', '最遠兩點超過 250 m，主機不會受理。通常是座標單位用了公釐或公分，請換成公尺。', 'siteTools');
    // 地號
    const seen = new Map();
    parcels.forEach((p, i) => {
      const who = p.number || `第 ${i + 1} 筆`, t = k => `parcel${i}-${k}`, at = key => ({ parcel: i, key }), k = `${p.section || ''}|${p.number}`;
      if (p.number && seen.has(k)) add('L1', 'stop', `地號 ${p.number} 重複`, `第 ${seen.get(k) + 1} 筆和第 ${i + 1} 筆是同一個地號，面積會算兩次。請刪掉一筆。`, t('number'));
      seen.set(k, i);
      if (num(p.areaM2) && p.areaM2 <= 0) add('L1', 'stop', `${who} 的登記面積要大於 0`, `現在是 ${g(p.areaM2)} m²。`, t('areaM2'));
      if (num(p.coverageRatio)) {
        if (p.coverageRatio <= 0 || p.coverageRatio > 1) add('L1', 'stop', `${who} 的建蔽率要在 0～100% 之間`, `現在是 ${g(p.coverageRatio * 100)}%。`, t('coverageRatio'));
        else if (p.coverageRatio <= 0.01) add('L1', 'conflict', `${who} 的建蔽率只有 ${g(p.coverageRatio * 100)}%`, '這格填的是百分比：60% 請填 60，不是 0.6。', t('coverageRatio'), h100(at('coverageRatio'), p.coverageRatio));
      }
      if (num(p.floorAreaRatio)) {
        if (p.floorAreaRatio <= 0 || p.floorAreaRatio > 20) add('L1', 'stop', `${who} 的容積率要在 0～2000% 之間`, `現在是 ${g(p.floorAreaRatio * 100)}%。`, t('floorAreaRatio'));
        else if (p.floorAreaRatio < 0.1) add('L1', 'conflict', `${who} 的容積率只有 ${g(p.floorAreaRatio * 100)}%`, '這格填的是百分比：210% 請填 210，不是 2.1。', t('floorAreaRatio'), h100(at('floorAreaRatio'), p.floorAreaRatio));
        else if (num(p.coverageRatio) && p.coverageRatio > p.floorAreaRatio) add('L1', 'note', `${who} 的建蔽率比容積率大`, `建蔽率 ${g(p.coverageRatio * 100)}%、容積率 ${g(p.floorAreaRatio * 100)}%，請確認沒有填反。`, t('coverageRatio'));
      }
      if (num(p.excavationRatio)) {
        if (p.excavationRatio <= 0 || p.excavationRatio > 1) add('L5', 'stop', `${who} 的開挖率要在 0～100% 之間`, `現在是 ${g(p.excavationRatio * 100)}%。`, t('excavationRatio'));
        else if (p.excavationRatio <= 0.01) add('L5', 'conflict', `${who} 的開挖率只有 ${g(p.excavationRatio * 100)}%`, '這格填的是百分比：80% 請填 80，不是 0.8。', t('excavationRatio'), h100(at('excavationRatio'), p.excavationRatio));
      }
      if (Array.isArray(p.allowedUses) && !p.allowedUses.includes('辦公')) {
        const like = p.allowedUses.find(u => /辦公|事務所/.test(u));
        add('L4', 'conflict', `${who} 的允許用途沒有「辦公」`, like ? `填的是「${p.allowedUses.join('、')}」。程式只認「辦公」兩個字，「${like}」會被當成不允許。` : `填的是「${p.allowedUses.join('、')}」，而這個方案是辦公。請查都市計畫：可以做辦公就把「辦公」加進去；不可以的話，這塊地不能這樣排。`, t('allowedUses'),
          like ? [{ label: '加上「辦公」', set: [{ ...at('allowedUses'), value: [...p.allowedUses, '辦公'] }] }] : []);
      }
      const h1 = ((b.floorHeightsM || {})['1F'] || P.h1) + (num(b.groundRaiseM) ? b.groundRaiseM : P.raise);
      if (num(p.maxHeightM) && p.maxHeightM > 0 && p.maxHeightM < h1) add('E5', 'conflict', `${who} 的高度上限 ${g(p.maxHeightM)} m 連一層都蓋不了`, `1F 樓高加上抬高就要 ${g(h1)} m。高度上限要填整棟的高度，沒有限制就留空。`, t('maxHeightM'));
    });
    // 容積
    if (num(land.capRatio) && (land.capRatio < 1 || land.capRatio > 10)) add('L3', 'stop', '容積上限倍率要在 100%～1000% 之間', `現在是 ${g(land.capRatio * 100)}%。這格包含基準容積：最多可以加到 1.5 倍就填 150。`, kvId('land.capRatio'), land.capRatio >= 0.01 && land.capRatio <= 0.1 ? h100({ kv: 'land.capRatio' }, land.capRatio) : land.capRatio > 0 && land.capRatio < 1 && land.capRatio >= 0.1 ? [{ label: `如果是「再加 ${g(land.capRatio * 100)}%」：改成 ${g(100 + land.capRatio * 100)}%`, set: [{ kv: 'land.capRatio', value: 1 + land.capRatio }] }] : []);
    const inc = (x, id, name) => { for (const [k, hi, u] of [['ratio', 10, '比例'], ['addM2', 1e7, '定額']]) if (num(x[k]) && (x[k] < 0 || x[k] > hi)) add('L1', 'stop', `${name}的${u}超出範圍`, k === 'ratio' ? '比例要在 0～1000% 之間。' : '定額不能是負的。', id(k)); };
    (land.bonuses || []).forEach((x, i) => { inc(x, k => `bonus${i}-${k}`, `容積獎勵「${x.name || i + 1}」`); if (!num(x.ratio) && !num(x.addM2)) add('L1', 'note', `容積獎勵「${x.name || i + 1}」沒有數字`, '比例和定額都空白，這一項等於沒有加。', `bonus${i}-ratio`); });
    if (land.transfer) inc(land.transfer, k => kvId('land.transfer.' + k), '容積移轉');
    // 各邊
    edges.forEach((e, i) => {
      const t = k => `edge${i}-${k}`;
      for (const [k, name, v] of [['groundM', '1F 退縮', e.groundM], ['upperM', '2F 以上退縮', e.upperM], ['basementM', '地下室退縮', e.basement && e.basement.setbackM]]) if (num(v) && (v < 0 || v > 100)) add('S0', 'stop', `邊 ${i} 的${name}要在 0～100 m 之間`, `現在是 ${g(v)} m。`, t(k));
      if (num(e.roadWidthM) && isRoad(e) && (e.roadWidthM <= 0 || e.roadWidthM > 200)) add('S0', 'stop', `邊 ${i} 的路寬不合理`, `現在是 ${g(e.roadWidthM)} m，請填公尺。`, t('roadWidthM'));
      if (e.arcade && !isRoad(e)) add('S0a', 'conflict', `邊 ${i} 不是道路，卻勾了騎樓`, '騎樓要在臨路的邊。請取消騎樓，或回「確認基地」把這條邊的種類改成道路。', t('arcade'), [{ label: `取消邊 ${i} 的騎樓`, set: [{ edge: i, key: 'arcade', value: false }] }]);
      else if (e.arcade && num(e.groundM) && e.groundM < 1) add('S0a', 'conflict', `邊 ${i} 勾了騎樓，但 1F 只退 ${g(e.groundM)} m`, '有騎樓時，1F 退縮就是騎樓的深度（例如 3.64 m）。', t('groundM'));
      else if (e.arcade && num(e.groundM) && num(e.upperM) && e.upperM >= e.groundM) add('S0a', 'conflict', `邊 ${i} 勾了騎樓，但 2F 沒有蓋到騎樓上方`, `1F 退 ${g(e.groundM)} m、2F 以上退 ${g(e.upperM)} m。騎樓上方要有樓板，2F 以上通常填 0；如果只是退縮沒有騎樓，請取消勾選。`, t('upperM'));
      else if (!e.arcade && num(e.groundM) && num(e.upperM) && e.upperM < e.groundM - 0.05) add('S0a', 'note', `邊 ${i} 的 2F 比 1F 多伸出 ${g(e.groundM - e.upperM)} m`, '沒有勾騎樓，但 2F 以上退得比 1F 少。如果這裡是騎樓，請勾選。', t('arcade'));
    });
    out.push(...surveyIssue(spec));
    const s = spec.setbackSurvey || {}, miss = Object.keys(SURVEY).filter(k => s[k] === undefined);
    if (miss.length) add('S0a', 'note', `退縮問卷還有 ${miss.length} 項沒回答`, `${miss.map(k => SURVEY[k]).join('、')}。沒回答不會擋下來，結果會列為「注意」。`, `sv-${miss[0]}-m`);
    // 停車
    for (const [k, name] of [['carTiers', '汽車級距'], ['motoTiers', '機車級距']]) {
      const rows = park[k] || [], last = rows.length - 1;
      rows.forEach((r, i) => {
        const lo = i ? rows[i - 1].uptoM2 : 0, t = `${k}${i}-uptoM2`;
        if (num(r.perM2) && r.perM2 < 0) add('P1', 'stop', `${name}第 ${i + 1} 級「每幾 m² 一輛」不能是負的`, '免設車位的級距填 0。', `${k}${i}-perM2`);
        if (i < last && !num(r.uptoM2)) add('P1', 'stop', `${name}第 ${i + 1} 級「樓地板到」是空白`, '空白代表「以上全部」，後面的級距就用不到。只有最後一級可以空白。', t);
        else if (num(r.uptoM2) && num(lo) && r.uptoM2 <= lo) add('P1', 'stop', `${name}第 ${i + 1} 級沒有比前一級大`, `「樓地板到」要一級比一級大：現在是 ${g(lo)} 之後接 ${g(r.uptoM2)}。`, t);
        if (i === last && num(r.uptoM2)) add('P1', 'stop', `${name}最後一級「樓地板到」要留空白`, `現在只到 ${g(r.uptoM2)} m²，面積超過就沒有規定可以算，程式會停下來。留空白＝以上全部。`, t, [{ label: '最後一級改成空白', set: [{ tier: k, row: i, value: null }] }]);
      });
    }
    for (const [path, v, name] of [['parking.basisM2', park.basisM2, '計算樓地板'], ['basement.maxFloors', b.maxFloors, '地下室最多幾層']]) if (num(v) && v <= 0) add('P1', 'stop', `${name}要大於 0`, '不指定就留空白。', kvId(path));
    if (num(park.extraCars) && park.extraCars < 0) add('P1', 'stop', '另加汽車不能是負的', '要減少車位請改汽車級距。', kvId('parking.extraCars'));
    if (num(b.groundRaiseM) && (b.groundRaiseM < 0 || b.groundRaiseM > P.raiseMax)) add('P1', 'stop', `1F 抬高要在 0～${P.raiseMax} m 之間`, `現在是 ${g(b.groundRaiseM)} m。`, kvId('basement.groundRaiseM'));
    else if (num(b.groundRaiseM) && !b.layout && b.groundRaiseM > raiseLimit(b) + 1e-9) add('P4', 'conflict', `1F 抬高 ${g(b.groundRaiseM)} m，坡道的淨高會不夠`, `上下兩段坡道之間要有 ${P.clear} m 淨高，B1 樓高 ${g(heights(b).b1)} m 時最多只能抬高 ${raiseLimit(b)} m。`, kvId('basement.groundRaiseM'), [{ label: `改成 ${raiseLimit(b)} m`, set: [{ kv: 'basement.groundRaiseM', value: raiseLimit(b) }] }]);
    for (const [k, name] of [['1F', '1F 樓高'], ['typical', '標準層樓高']]) { const v = (b.floorHeightsM || {})[k]; if (num(v) && (v < 2.5 || v > 12)) add('E5', v <= 0 ? 'stop' : 'conflict', `${name} ${g(v)} m 不合理`, '樓高請填公尺，通常在 3～7 m；空白用程式預設。', kvId('basement.floorHeightsM.' + k)); }
    // 坡道、核心互相限制
    const entry = b.entryEdge, straight = { label: '坡道型式改成「直線坡道（預設）」', set: [{ kv: 'basement.layout', value: null }] };
    if (b.layout && b.layout !== 'dualRamp' && !Number.isInteger(entry)) add('P1', 'stop', `選了${LAYOUT[b.layout]}，要指定「車道進出邊」`, '這種坡道的位置是跟著車道進出的那條路排的。請在「車道進出邊」選一條道路。', kvId('basement.entryEdge'), [straight]);
    else if (Number.isInteger(entry) && edges.length && !isRoad(edges[entry])) add('P1', 'stop', `車道進出邊選了邊 ${entry}，但它不是道路`, edges[entry] ? `邊 ${entry} 的種類是「${edges[entry].kind || '沒填'}」。請改選臨路的邊${edges.some(isRoad) ? `（${list(edges.map((e, i) => (isRoad(e) ? i : -1)).filter(i => i >= 0))}）` : ''}。` : '沒有這條邊。', kvId('basement.entryEdge'), b.layout && b.layout !== 'dualRamp' ? [] : [{ label: '改成空白，讓程式自己選', set: [{ kv: 'basement.entryEdge', value: null }] }]);
    const exit = b.exitEdge;
    if (Number.isInteger(exit) && b.layout !== 'dualRamp') add('P1', 'note', '「車道出口邊」現在不會用到', `只有「臨路雙坡道」分進、出兩個口，現在坡道型式是${b.layout ? LAYOUT[b.layout] : '直線坡道'}。`, kvId('basement.exitEdge'), [{ label: '清掉車道出口邊', set: [{ kv: 'basement.exitEdge', value: null }] }]);
    else if (Number.isInteger(exit) && edges.length && !isRoad(edges[exit])) add('P1', 'stop', `車道出口邊選了邊 ${exit}，但它不是道路`, edges[exit] ? `邊 ${exit} 的種類是「${edges[exit].kind || '沒填'}」。請改選臨路的邊，或留空白讓程式自己選。` : '沒有這條邊。', kvId('basement.exitEdge'), [{ label: '改成空白，讓程式自己選', set: [{ kv: 'basement.exitEdge', value: null }] }]);
    if (b.layout === 'ring' && b.b1Use === 'cars') add('P1', 'stop', '環狀車道的 B1 只能放機車', '現在 B1 用途選的是汽車。', kvId('basement.b1Use'), [{ label: 'B1 用途改成「機車」', set: [{ kv: 'basement.b1Use', value: 'motorcycles' }] }, straight]);
    const tpl = (spec.tower || {}).coreTemplate, auto = { label: '核心範本改成「自動」', set: [{ kv: 'tower.coreTemplate', value: null }] };
    if (b.layout === 'ring' && tpl && tpl !== 'caseA') add('H2', 'conflict', '環狀車道只能配「案例 A」核心', `現在核心範本選的是「${TEMPLATE[tpl] || tpl}」。`, kvId('tower.coreTemplate'), [auto]);
    if (b.layout === 'dualRamp' && tpl && !['rearCentre', 'caseA', 'helixSplit'].includes(tpl)) add('H2', 'note', '臨路雙坡道建議把核心範本留給程式選', `現在選的是「${TEMPLATE[tpl] || tpl}」。自動會先用「後側正中」（柱子從最上層直通最底層；超過 10 層自動加緊急昇降機，15 層以上或 50 m 以上自動改特別安全梯），排不下才換「案例 A」；別的範本比較容易步行距離太長或碰到柱子。`, kvId('tower.coreTemplate'), [auto]);
    const size = pts.length >= 3 ? Math.abs(area2(pts)) / 2 : 0;
    if (b.layout === 'dualRamp' && size > DUAL_MAX_M2) {
      const low = raiseLimit({ ...b, layout: null }), high = num(b.groundRaiseM) && b.groundRaiseM > low + 1e-9;   // 一起改掉只有雙坡道才能用的設定
      add('P1', 'stop', `基地超過 ${DUAL_MAX_M2.toLocaleString('en-US')} m²，還不能用「臨路雙坡道」`, `基地圖形約 ${Math.round(size).toLocaleString('en-US')} m²。這種坡道要反覆試核心和車道的位置，基地太大時主機會在時限內算不完，拿不到結果。請先改用其他坡道型式，或只送其中一部分基地。`, kvId('basement.layout'), [{
        label: `坡道型式改成「直線坡道（預設）」${tpl === 'rearCentre' ? '，核心範本改成「自動」' : ''}${high ? `，1F 抬高改成 ${g(low)} m` : ''}`,
        set: [...straight.set, ...(tpl === 'rearCentre' ? auto.set : []), ...(high ? [{ kv: 'basement.groundRaiseM', value: low }] : [])] }]);
    }
    if (tpl === 'rearCentre' && b.layout !== 'dualRamp') add('P1', 'stop', '「後側正中」核心只能配臨路雙坡道', `現在坡道型式是${b.layout ? LAYOUT[b.layout] : '直線坡道'}。`, kvId('tower.coreTemplate'), [...(size > DUAL_MAX_M2 ? [] : [{ label: '坡道型式改成「臨路雙坡道」', set: [{ kv: 'basement.layout', value: 'dualRamp' }] }]), auto]);
    if (tpl === 'helixSplit' && b.layout !== 'helix') add('H2', 'conflict', '分離式核心只能配螺旋坡道', `現在坡道型式是${b.layout ? LAYOUT[b.layout] : '直線坡道'}。`, kvId('tower.coreTemplate'), [auto]);
    // 要算幾何的放最後；前面有會停下來的錯就先改那些
    if (!out.some(x => x.level === 'stop')) try { out.push(...basementIssue(spec)); } catch { /* 估不出來就不提示，由計算主機判斷 */ }
    return out;
  }

  // ---------- 算完：每一項不合格 → 原因、怎麼改 ----------
  const go = (label, target) => ({ label, target });
  const T = {
    orient: go('平面方向邊', 'kv-basement_orientEdge'), entry: go('車道進出邊', 'kv-basement_entryEdge'), exit: go('車道出口邊', 'kv-basement_exitEdge'), layout: go('坡道型式', 'kv-basement_layout'), core: go('核心範本', 'kv-tower_coreTemplate'),
    raise: go('1F 抬高', 'kv-basement_groundRaiseM'), b1: go('B1 用途', 'kv-basement_b1Use'), floors: go('地下室最多幾層', 'kv-basement_maxFloors'), base: go('各邊的地下室退縮', 'edge0-basementMode'),
    set: go('各邊退縮', 'edge0-groundM'), upper: go('2F 以上退縮', 'edge0-upperM'), survey: go('退縮問卷', 'sv-front-m'), cars: go('汽車級距', 'carTiers0-uptoM2'), motos: go('機車級距', 'motoTiers0-uptoM2'),
    land: go('使用分區與強度', 'parcel0-coverageRatio'), dig: go('開挖率', 'parcel0-excavationRatio'), height: go('高度上限', 'parcel0-maxHeightM'), uses: go('允許用途', 'parcel0-allowedUses'),
    h1: go('1F 樓高', 'kv-basement_floorHeightsM_1F'), typical: go('標準層樓高', 'kv-basement_floorHeightsM_typical'), fire: go('避開防綜', 'kv-tower_avoidFireReview'), fall: go('落物曲線做法', 'kv-tower_fallZone'), mep: go('核心機電', 'kv-mepSurvey_hvac'),
  };
  const CORE = '核心（樓梯、電梯、排煙室）在這個平面放不好。先換「核心範本」，再試別的「平面方向邊」；地下室退縮如果可以改小，核心的位置也會比較多。';
  const RULE = {   // 代號 → [白話標題, 怎麼改, 要去的欄位]
    S0: ['各邊退縮沒填完，或退縮太大', '每條邊的 1F、地下室退縮都要填，有騎樓的邊還要填 2F 以上。', [T.set]],
    S0a: ['退縮問卷和各邊退縮對不起來', '問卷的騎樓、前院、各向退縮，要和主要面前道路各邊的 1F 退縮一致。', [T.survey, T.set]],
    S0b: ['平面沒有照道路擺正', '指定「平面方向邊」，選主要面前道路或和它垂直的邊。', [T.orient]],
    L1: ['地號資料有錯', '檢查每筆地號的面積、建蔽率、容積率，以及有沒有重複。', [T.land]],
    L4: ['有地號不允許做辦公', '查都市計畫；可以做辦公，就在「允許用途」加上「辦公」兩個字。', [T.uses]],
    P2: ['機車位不夠', 'B1 用途選「機車」；或確認機車級距有沒有填對。', [T.b1, T.motos]],
    P4: ['坡道太陡或淨高不夠', '1F 抬高不要超過 1.2 m（或留空白），或換坡道型式。', [T.raise, T.layout]],
    P5: ['車道口不夠寬，或坡道接不到路', '換一條比較寬、比較長的臨路邊當「車道進出邊」；環狀車道的坡道在後側，接不到路時改用別的坡道型式。', [T.entry, T.layout, T.orient]],
    P6: ['地下室超出開挖範圍或層數上限', '確認開挖率和地下室退縮；有填「地下室最多幾層」的話放寬。', [T.dig, T.floors, T.base]],
    C0: ['地下核心接不到地上', CORE, [T.core, T.orient, T.upper]], C4: ['標準層沒有蓋滿臨路面', '檢查臨路兩側的 2F 以上退縮。', [T.upper]], C8: ['核心跑到臨路那一側，1F 大廳沒有位置', CORE, [T.orient, T.core]],
    E1: ['有樓層超出退縮範圍', '檢查 2F 以上退縮和依高度加退。', [T.upper, T.fall]], E2: ['超過建蔽率', '確認建蔽率填對。', [T.land]], E3: ['超過容積', '確認容積率、獎勵與移轉填對。', [T.land]],
    E5: ['高度或層數排不出來', '確認高度上限有沒有填錯；避開防綜會限制在 25 層、90 m 以下。地下室太深、地上太小時，改「平面方向邊」或「核心範本」。', [T.height, T.orient, T.core, T.fire]],
    F1: ['屋頂突出物放不下樓梯和電梯', '屋突面積是跟著建築面積算的，這個平面的建築面積太小。換核心範本（案例 A 比較省），或換平面方向讓樓層大一點。', [T.core, T.orient]],
    H2: ['兩座安全梯放不進標準層', CORE, [T.core, T.orient]], H3: ['步行距離或重複步行距離太長', CORE, [T.core, T.orient]], H4: ['緊急昇降機不符合', CORE, [T.core]], H5: ['走廊寬度不夠', CORE, [T.core]], H6: ['排煙室配置不符合', CORE, [T.core]],
    K7: ['核心少了機電管道', '「核心機電」的回答和核心範本對不上。換核心範本，或確認六項回答。', [T.mep, T.core]],
    R1: ['車道口開在門面', '換「車道進出邊」，讓車道從側邊或後面的路進出。', [T.entry]], S1: ['柱子穿過樓梯或電梯', CORE, [T.core, T.orient]], S2: ['地上和地下的樓梯、電梯沒有對齊', CORE, [T.core, T.orient]],
    S3: ['外牆離柱子太遠', '環狀車道的柱網和樓層對不上，換坡道型式或平面方向邊。', [T.layout, T.orient]], S4: ['上層多出柱子', '環狀車道的柱網和樓層對不上，換坡道型式或平面方向邊。', [T.layout, T.orient]],
  };
  const DUAL = {   // 坡道型式是「臨路雙坡道」時，這幾項的改法不一樣
    P4: ['臨路坡道太陡或淨高不夠', '1F 抬高到 1.5 m（這種坡道抬高越多越短）；B1 要停機車時坡度要到 1/8，改成停汽車可以縮短。', [T.raise, T.b1]],
    P5: ['進口或出口不夠寬', '每個口要 3.5 m。換「車道進出邊」或「車道出口邊」，或兩個都留空白讓程式自己找。', [T.entry, T.exit]],
    P2: ['機車位不夠', '機車停在 B1 用不到的角落。要更多機車，「B1 用途」改成「機車」；也確認機車級距有沒有填對。', [T.b1, T.motos]],
    D1: ['車道轉彎太小（內側要 5 m）', '柱子或牆擋到轉彎。換「平面方向邊」，或換進、出口的邊再算一次。', [T.orient, T.entry, T.exit]],
    D2: ['臨路坡道超出 1F 退縮線，或坡頂離路太近', '1F 抬高到 1.5 m 讓坡道變短；或換進、出口的邊。', [T.raise, T.entry, T.exit]],
    D3: ['B1 在 1F 外面的部分太矮', '這部分的頂板最多高出地面 1.2 m，還是不夠高。1F 抬高改小一點。', [T.raise]],
    D4: ['地下車道、車位或第二座樓梯排不好', '縮小地下室退縮（要當地規定允許），或換「平面方向邊」。', [T.base, T.orient]],
    H8: ['樓梯間放不下這個樓高', '樓梯的級數太多，樓梯間不夠長。把「1F 樓高」或「標準層樓高」改小一點；原因寫的是地下的樓梯時，改 B1 或 B2 以下的層高。', [T.h1, T.typical]],
    T2: ['高層建築的空地不夠', '總樓地板（含地下層、屋突）除以空地超過上限：商業區 30、其他 15。減少容積（獎勵、移轉），或確認使用分區有沒有填對。', [T.land]],
  };
  const REAR = {   // 「後側正中」核心（臨路雙坡道自動用的那個）：說明文字會提到它
    H2: ['安全梯或排煙室排不好', '地下 3 層以下、或高度 50 m 以上的高層建築，地下的第二座樓梯旁邊要放得下排煙室；15 層以上或高層建築，樓上兩座梯也要有排煙室。核心範本改「自動」，放不下時程式會換「案例 A」；想保留這種停車排法，就把地下改成 2 層，或縮小地下室退縮（要當地規定允許）。', [T.core, T.floors, T.base]],
    H4: ['緊急昇降機不符合', '「後側正中」核心只放得下 1 座緊急昇降機：10 層以上每層要在 1,500 m² 以下，1F 出口外面要有 4 m 寬的通道接到路。樓層太大時，核心範本改「自動」讓程式換；通道不夠時，換車道進、出口的邊。', [T.core, T.entry, T.exit]],
    S1: ['塔樓的柱子沒有直通最底層', '柱子碰到車道、車位或樓梯。核心範本改「自動」再算一次，或換「平面方向邊」。', [T.core, T.orient]],
  };
  const TOLD = {   // 主機已經把原因和「改法」寫在說明裡的：標題照那個原因寫，不放籠統的建議（使用者 2027-01-02）
    H2: [/面積不夠：/, ['15 層以上，特別安全梯的面積不夠', '「高度上限」改成上面寫的數字（最多 14 層，不用檢這一項）再算一次；要保留現在的樓層數，就由建築師把樓梯間和排煙空間加大到上面寫的面積。', [T.height]]],
    E5: [/也試過，不能用：/, ['兩種核心都排不下，地上沒有樓層', '兩種核心的原因和改法都寫在上面，改其中一種就可以。', [T.land, T.raise, T.orient, T.layout]]],
  };
  const told = (id, detail) => TOLD[id] && TOLD[id][0].test(detail) && TOLD[id][1];
  function parkingRule(detail) {   // P1 有很多種原因，看程式回報的文字
    if (/「後側正中」只能配/.test(detail)) return ['「後側正中」核心只能配臨路雙坡道', '坡道型式改選「臨路雙坡道」（目前限基地 4,000 m² 以內），或核心範本改「自動」。', [T.layout, T.core]];
    if (/後側正中/.test(detail)) return ['這塊地放不下「後側正中」核心', '核心範本改「自動」，程式會改用「案例 A」核心；想保留的話，把地下室退縮、2F 以上退縮改小（要當地規定允許）。', [T.core, T.base, T.upper]];
    if (/臨路側放不下兩條/.test(detail)) return ['臨路這一側放不下一進一出兩條坡道', '1F 抬高到 1.5 m、B1 停汽車（坡道比較短）、進出口的邊留空白；還是不行，就是臨路面太窄，改用別的坡道型式。', [T.raise, T.b1, T.entry, T.exit, T.layout]];
    if (/放不下前車道、核心|臨路雙坡道排法：(地下室範圍太小|開挖上限)/.test(detail)) return ['地下室放不下繞核心的車道', '縮小地下室退縮（要當地規定允許）、確認開挖率；還是不行，就是基地太小，改用別的坡道型式。', [T.base, T.dig, T.layout]];
    if (/出口邊/.test(detail) && /不是道路|不是有效的邊號/.test(detail)) return ['車道出口邊不是道路', '改選一條臨路的邊，或留空白讓程式自己選。', [T.exit]];
    if (/排不下繞行車道|開不到臨路邊/.test(detail)) return ['地下停車場排不下，所以後面的樓層都沒有算', '讓地下室有一個比較長的方正範圍：換「平面方向邊」、縮小地下室退縮（要當地規定允許）、1F 抬高到 1.2 m，或 B1 改放汽車。', [T.orient, T.base, T.raise, T.b1]];
    if (/需要指定車道進出邊/.test(detail)) return ['沒有指定車道進出邊', '這種坡道一定要選一條路當「車道進出邊」；不想指定就改回直線坡道。', [T.entry, T.layout]];
    if (/不是道路|不是有效的邊號/.test(detail)) return ['車道進出邊不是道路', '改選一條臨路的邊，或留空白讓程式自己選。', [T.entry]];
    if (/沒有臨路邊/.test(detail)) return ['沒有臨路的邊，車道沒有地方進出', '回「確認基地」把臨路的邊改成道路。', [go('各邊種類', 'edge0-kind')]];
    if (/停車級距只填到/.test(detail)) return ['停車級距沒有填到底', '最後一級的「樓地板到」要留空白（＝以上全部）。', [T.cars, T.motos]];
    if (/凸字形|環狀車道|螺旋|後翼|面向車道進出邊/.test(detail)) return ['這種坡道不適合這塊地', '坡道型式改回「直線坡道（預設）」；基地臨路面寬、想多停車，可以試「臨路雙坡道」（目前限基地 4,000 m² 以內）。要保留原本的，換「車道進出邊」或縮小地下室退縮。', [T.layout, T.entry, T.base]];
    if (/抬高/.test(detail)) return ['1F 抬高的數字不對', '填 0～1.5 m，或留空白用預設 1 m。', [T.raise]];
    if (/實設/.test(detail)) return ['車位不夠', '「地下室最多幾層」放寬或留空白；換「平面方向邊」讓每層多停幾輛；也確認汽車級距有沒有填對。', [T.floors, T.orient, T.cars]];
    return ['地下停車場算不出來', '先把坡道型式改回直線坡道、車道進出邊留空白再算一次。', [T.layout, T.entry]];
  }
  const SYSTEM = /^(V\d|O\d|P7|K1$|K2$|P3$)/;   // 程式檢查自己畫的圖：不是使用者填錯
  function explain(checks, spec) {
    let found = []; try { found = spec ? review(spec) : []; } catch { found = []; }
    const dual = ((spec || {}).basement || {}).layout === 'dualRamp' ? DUAL : {};
    const seen = new Set(), tested = suggestions(checks).some(x => x.ok);   // 主機已經試算過改法：不再放網頁自己估的，免得兩邊說法不同
    return (checks || []).filter(c => c.status === 'FAIL').flatMap(c => {
      const detail = String(c.detail || ''), own = found.filter(x => x.id === c.id && x.level !== 'note' && (c.id !== 'S0a' || /不一致/.test(detail)));
      if (seen.has(c.id)) return []; seen.add(c.id);
      if (SYSTEM.test(c.id)) return [{ id: c.id, title: '程式自己畫的圖沒有通過檢查', why: detail, how: '這不是你填錯。請把這個任務告訴管理員；也可以先換核心範本或平面方向邊再算一次。', go: [T.core, T.orient], fixes: [], system: true }];
      const [title, how, to] = (c.id === 'P1' ? parkingRule(detail) : told(c.id, detail) || (/後側正中|這個核心(沒有|加不進去)|塔樓柱|機間（兼梯廳）/.test(detail) && REAR[c.id]) || dual[c.id] || RULE[c.id] || DUAL[c.id]) || [c.name || c.id, '這一項還沒有對應的說明，請看原因；可以先換「核心範本」或「平面方向邊」再算一次。', [T.core, T.orient]];
      const edge = /邊 (\d+)/.exec(detail), at = c.id === 'S0' && edge ? [go(`邊 ${edge[1]} 的退縮`, `edge${edge[1]}-groundM`)] : to;
      if (own.length) return own.map(x => ({ id: c.id, target: x.target, title: c.id === 'P1' ? title : x.title, why: c.id === 'P1' ? x.why.replace(/只改一兩格估不到.*$|（這是送出前的估計[^）]*）/, '') : x.why, how: c.id === 'P1' && tested ? `最快是套用上面「程式試算過」的設定。想自己調：${how}` : how, go: at, fixes: c.id === 'P1' && tested ? [] : x.fixes }));
      return [{ id: c.id, title, why: detail, how, go: at, fixes: [] }];
    });
  }

  // 計算主機試算出來的建議（autoplan/advise.py 的 G1、G2）：固定寫法「平面方向邊：邊 5；核心範本：…；… → 試算結果：…」
  function suggestions(checks) {
    return (checks || []).filter(x => x.id === 'G1' || x.id === 'G2').map(c => {
      const text = String(c.detail || ''), [left, right] = text.split(' → '), set = []; let m;
      if (!right) return { ok: false, text, set };
      if (/坡道型式：直線坡道/.test(left)) set.push({ kv: 'basement.layout', value: null });
      if ((m = /平面方向邊：邊 (\d+)/.exec(left))) set.push({ kv: 'basement.orientEdge', value: Number(m[1]) });
      const tpl = Object.entries(TEMPLATE).find(([, name]) => left.includes(`核心範本：${name}`)); if (tpl) set.push({ kv: 'tower.coreTemplate', value: tpl[0] });
      if ((m = /1F 抬高：([\d.]+) m/.exec(left))) set.push({ kv: 'basement.groundRaiseM', value: Number(m[1]) });
      if ((m = /地下室退縮：每邊最多 ([\d.]+) m/.exec(left))) set.push({ basementMax: Number(m[1]) });
      return { ok: set.length > 0, clean: /沒有排法上的不合格/.test(right), legal: c.id === 'G2', items: left.split('；').map(x => x.trim()).filter(Boolean), result: right, set, text };
    }).sort((a, b) => Number(!!b.clean) - Number(!!a.clean));   // 沒有不合格的那組放前面
  }

  // 套用試算過的設定前，先把排法的欄位還原成那次送出的樣子：不然先後按兩組會混在一起，變成沒有試算過的組合
  function fromRun(spec, set) {
    const b = spec.basement || {}, or = v => (v === undefined ? null : v);
    return [{ kv: 'basement.layout', value: or(b.layout) }, { kv: 'basement.orientEdge', value: or(b.orientEdge) }, { kv: 'basement.groundRaiseM', value: or(b.groundRaiseM) }, { kv: 'tower.coreTemplate', value: or((spec.tower || {}).coreTemplate) },
      ...(spec.edges || []).map((e, edge) => ({ edge, key: 'basement', value: e.basement })).filter(c => c.value !== undefined), ...set];
  }

  globalThis.A12Advice = { review, explain, suggestions, fromRun, surveyBad, basementFit };
})();
