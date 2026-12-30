// 在地圖上點地號：底圖是國土測繪中心免費圖磚，地號和圖形直接向各縣市政府公開的 ArcGIS 圖服務查詢。
// 只放實測網頁讀得到的縣市（2026-12-29：新竹縣的服務已撤下；苗栗縣不開放網頁直接讀）；其他縣市改用上傳地籍截圖。資料在會員的瀏覽器裡查，不經過 AIAS 主機。

// numberOnly：主機不收「地段＋地號」一起查，只用地號查，回來再挑地段。area：登記面積欄位；沒有這個欄位的縣市只能用圖形算面積（areaKind = 'map'）
export const COUNTIES = {
  臺北市: { box: [121.45, 24.95, 121.67, 25.22], at: [121.5645, 25.0375], by: '臺北市政府都市發展局', url: 'https://www.historygis.udd.gov.taipei/arcgis/rest/services/Urban/Land_Dynamic/MapServer/5', sec: 'sect_name', code: 'sect_id', mother: 'land_pnum', child: 'land_snum', no: 'land_no', town: 'dist_name' },
  桃園市: { box: [120.98, 24.58, 121.48, 25.13], at: [121.301, 24.993], by: '桃園市政府都市發展局', url: 'https://urbandatasrv.tycg.gov.tw/server/rest/services/TY_UPGIS/TYMap_SDE/MapServer/1', code: 'section', no: 'sc', no8: 'LANDNO8',
    zoning: 'https://urbandatasrv.tycg.gov.tw/server/rest/services/TY_UPGIS/TYMap_SDE/MapServer/2' },
  新竹市: { box: [120.87, 24.71, 121.04, 24.86], at: [120.9686, 24.8066], by: '新竹市政府都市發展處', url: 'https://urbanmap.hccg.gov.tw/server/rest/services/Land/Land/MapServer/0', sec: 'SECNAME', code: 'SECT', no: 'LAND_NO', no8: 'LANDNO8', area: 'AREA', town: 'TNAME',
    zoning: 'https://urbanmap.hccg.gov.tw/server/rest/services/UrbanPlan/Landuse_NoCache/MapServer/1' },
  臺中市: { box: [120.45, 23.99, 121.46, 24.45], at: [120.6478, 24.1618], by: '臺中市政府都市發展局', url: 'https://mcgbm.taichung.gov.tw/arcgis/rest/services/urpd_tccgupMap/MapServer/1', sec: 'landdesc', code: 'sectno', mother: 'landmon', child: 'landchild', town: 'zondesc',
    zoning: 'https://mcgbm.taichung.gov.tw/arcgis/rest/services/URBAN97/MapServer/1' },
  彰化縣: { box: [120.22, 23.78, 120.69, 24.21], at: [120.5385, 24.0817], by: '彰化縣政府', url: 'https://urbangis.chcg.gov.tw/arcgis/rest/services/CHCGMap/LAND/MapServer/0', sec: 'SECNAME', code: 'SECT', no: 'LAND_NO', no8: 'LANDNO8', area: 'AREA', town: 'TNAME', numberOnly: true,
    zoning: 'https://urbangis.chcg.gov.tw/arcgis/rest/services/CHCGMap/CITYPLANS/MapServer/19' },
};
const ZONE_NAME = ['使用分區', 'ZONENAME', 'ZoningName', 'LANDUSE', 'LUSE', 'NAME', 'ZONE'];   // 各縣市欄位不同；ZONENAME 要排在 ZONE（代碼）前面
export const LINES_ZOOM = 18;   // 再小的比例一個畫面有上千筆，縣市的服務會截斷

// ---------- 坐標：WGS84 <-> TWD97 二度分帶（EPSG:3826，中央經線 121°） ----------
const A = 6378137, F = 1 / 298.257222101, K0 = 0.9999, LON0 = 121 * Math.PI / 180, E2 = F * (2 - F), EP2 = E2 / (1 - E2);
export function toTwd97(lon, lat) {
  const p = lat * Math.PI / 180, l = lon * Math.PI / 180, n = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2), t = Math.tan(p) ** 2, c = EP2 * Math.cos(p) ** 2, a = (l - LON0) * Math.cos(p);
  const m = A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * p - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * p) + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * p) - (35 * E2 ** 3 / 3072) * Math.sin(6 * p));
  return [250000 + K0 * n * (a + (1 - t + c) * a ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * EP2) * a ** 5 / 120),
    K0 * (m + n * Math.tan(p) * (a * a / 2 + (5 - t + 9 * c + 4 * c * c) * a ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * EP2) * a ** 6 / 720))];
}
export function toWgs84(e, n) {
  const x = e - 250000, mu = (n / K0) / (A * (1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const c = EP2 * Math.cos(p) ** 2, t = Math.tan(p) ** 2, q = 1 - E2 * Math.sin(p) ** 2, N = A / Math.sqrt(q), r = A * (1 - E2) / q ** 1.5, d = x / (N * K0);
  const lat = p - (N * Math.tan(p) / r) * (d * d / 2 - (5 + 3 * t + 10 * c - 4 * c * c - 9 * EP2) * d ** 4 / 24 + (61 + 90 * t + 298 * c + 45 * t * t - 252 * EP2 - 3 * c * c) * d ** 6 / 720);
  const lon = LON0 + (d - (1 + 2 * t + c) * d ** 3 / 6 + (5 - 2 * c + 28 * t - 3 * c * c + 8 * EP2 + 24 * t * t) * d ** 5 / 120) / Math.cos(p);
  return [lon * 180 / Math.PI, lat * 180 / Math.PI];
}

// ---------- 縣市回傳的一筆地 → 我們的格式 ----------
const clean = v => v === null || v === undefined ? '' : String(v).trim();
const signed = R => { let a = 0; for (let i = 0; i < R.length; i++) { const p = R[i], q = R[(i + 1) % R.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export function inRing(x, y, R) { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > y) !== (R[j][1] > y) && x < (R[j][0] - R[i][0]) * (y - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; }
const inParcel = (x, y, p) => p.rings.reduce((c, R) => c !== inRing(x, y, R), false);   // 內洞裡面不算
export function labelPoint(p) {   // 地號標在哪裡：形心在這筆地裡面就用形心；L 形或中間有洞時，改用裡面最寬的一段的中點，不會標到隔壁去
  const R = p.rings[0], [ox, oy] = R[0]; let x = 0, y = 0, s = 0;
  for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length], k = (a[0] - ox) * (b[1] - oy) - (b[0] - ox) * (a[1] - oy); s += k; x += k * (a[0] + b[0] + ox) / 3; y += k * (a[1] + b[1] + oy) / 3; }
  if (s && inParcel(x / s, y / s, p)) return [x / s, y / s];
  const ys = p.rings.flat().map(q => q[1]).sort((a, b) => a - b); let best = R[0], w = -1;
  for (let k = 0; k + 1 < ys.length; k++) {
    if (ys[k + 1] - ys[k] < 1e-3) continue;
    const at = (ys[k] + ys[k + 1]) / 2, xs = [];
    for (const Q of p.rings) for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; if ((a[1] > at) !== (b[1] > at)) xs.push(a[0] + (at - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
    xs.sort((a, b) => a - b); for (let j = 0; j + 1 < xs.length; j += 2) if (xs[j + 1] - xs[j] > w) { w = xs[j + 1] - xs[j]; best = [(xs[j] + xs[j + 1]) / 2, at]; }
  }
  return best;
}
export function landNo(a, cfg) {   // 統一成「47-2」；8 碼是母號 4 碼＋子號 4 碼
  const pair = (m, c) => { const x = parseInt(m, 10), y = parseInt(c, 10); return x > 0 ? (y > 0 ? `${x}-${y}` : String(x)) : ''; };
  const no8 = clean(a[cfg.no8]); if (/^\d{8}$/.test(no8)) return pair(no8.slice(0, 4), no8.slice(4));
  if (cfg.mother && clean(a[cfg.mother])) return pair(clean(a[cfg.mother]), clean(a[cfg.child]));
  const m = /^(\d+)(?:-(\d+))?$/.exec(clean(a[cfg.no])); if (!m) return '';
  return m[0].length === 8 && !m[2] ? pair(m[0].slice(0, 4), m[0].slice(4)) : pair(m[1], m[2] || 0);
}
export function toParcel(f, county) {   // 沒有地號或沒有圖形的不收
  const cfg = COUNTIES[county], a = f && f.attributes || {}, no = landNo(a, cfg);
  const rings = (f && f.geometry && f.geometry.rings || []).map(R => { const Q = R.map(q => [q[0], q[1]]), z = Q[Q.length - 1]; if (Q.length > 1 && Math.hypot(Q[0][0] - z[0], Q[0][1] - z[1]) < 1e-6) Q.pop(); return Q; }).filter(R => R.length >= 3 && Math.abs(signed(R)) > 0.01);
  if (!no || !rings.length) return null;
  const drawn = Math.abs(rings.reduce((s, R) => s + signed(R), 0)), reg = Number(a[cfg.area]) > 0 ? Number(a[cfg.area]) : 0;
  rings.sort((p, q) => Math.abs(signed(q)) - Math.abs(signed(p)));
  const sec = clean(a[cfg.sec]), town = clean(a[cfg.town]).replace(/^台/, '臺').replace(county, ''), code = clean(a[cfg.code]);
  return { key: [county, town, code, sec, no, ...rings[0][0].map(Math.round)].join('|'), county, town, sec, code, no,   // 同一縣市有同名的段：段碼和位置也算進去
    rings, drawn, area: Math.round((reg || drawn) * 100) / 100, areaKind: reg ? 'reg' : 'map' };
}
export function parseQuery(text) {   // 「25.03, 121.56」「E 306964 N 2770049」、Google 地圖連結 → 位置；「東明段 472」→ 地段地號
  const s = clean(text).replace(/WGS84|TWD97/gi, '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[－‐—–]/g, '-').replace(/，/g, ',');
  const url = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(s) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(s) || /[?&](?:q|ll|query)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i.exec(s);
  const num = url ? [Number(url[1]), Number(url[2])] : /[段路街]/.test(s) || /^https?:/i.test(s) ? [] : (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (num.length === 2) {
    const [p, q] = num, lo = Math.min(p, q), hi = Math.max(p, q);
    if (lo > 21 && lo < 27 && hi > 118 && hi < 123) return { at: [hi, lo] };
    if (lo > 140000 && lo < 360000 && hi > 2400000 && hi < 2810000) return { at: toWgs84(lo, hi) };
  }
  const m = /^(.*段)\s*(\d+)(?:-(\d+))?\s*(?:地號|號)?$/.exec(s); if (!m) return null;
  const q = { sec: m[1].replace(/\s/g, ''), mother: Number(m[2]), child: Number(m[3] || 0) }, c = q.sec.slice(0, 3).replace(/^台/, '臺');
  if (COUNTIES[c] && q.sec.length > 4) { q.county = c; q.sec = q.sec.slice(3); }
  const t = /^(.{1,3}?[區鄉鎮市])(.+段)$/.exec(q.sec); if (t) q.alt = { town: t[1], sec: t[2] };   // 可能是行政區＋段名，也可能段名本來就這樣：先查整個，查不到才拆
  return q;
}
export function whereFor(cfg, q, types) {   // 欄位可能是文字或數字，照服務自己的欄位型態寫
  const esc = v => String(v).replace(/'/g, "''"), isText = k => (types[k] || 'esriFieldTypeString') === 'esriFieldTypeString';
  const eq = (k, v, pad) => isText(k) ? `${k} IN (${[...new Set([String(v), String(v).padStart(pad, '0')])].map(x => `'${x}'`).join(',')})` : `${k}=${v}`;
  if (!cfg.sec) return '';
  const no8 = String(q.mother).padStart(4, '0') + String(q.child).padStart(4, '0');
  const no = cfg.no8 ? (isText(cfg.no8) ? `${cfg.no8}='${no8}'` : `${cfg.no8}=${Number(no8)}`) : cfg.mother ? `${eq(cfg.mother, q.mother, 4)} AND ${q.child ? eq(cfg.child, q.child, 4) : isText(cfg.child) ? `(${cfg.child} IS NULL OR ${cfg.child} IN ('','0','0000'))` : `(${cfg.child} IS NULL OR ${cfg.child}=0)`}` : '';
  return cfg.numberOnly ? no : no && `${cfg.sec} LIKE '${esc(q.sec)}%' AND ${no}`;
}

// 沒有公開地籍圖的縣市：從國土測繪中心的網站帶回畫面（nlsc-shot.js）。離島用另一種坐標分帶，還不能帶回
export const PLACES = { 新北市: [121.4657, 25.0120], 基隆市: [121.7445, 25.1316], 新竹縣: [121.0129, 24.8268], 苗栗縣: [120.8209, 24.5649], 南投縣: [120.6906, 23.9026], 雲林縣: [120.5268, 23.6992], 嘉義市: [120.4527, 23.4813], 嘉義縣: [120.2929, 23.4589], 臺南市: [120.1851, 22.9922], 高雄市: [120.3120, 22.6206], 屏東縣: [120.4880, 22.6830], 宜蘭縣: [121.7531, 24.7307], 花蓮縣: [121.6199, 23.9912], 臺東縣: [121.1509, 22.7554] };

// ---------- 查詢 ----------
async function getJson(url, params, signal) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000), off = () => stop.abort();
  if (signal) { if (signal.aborted) stop.abort(); else signal.addEventListener('abort', off, { once: true }); }
  try {
    const r = await fetch(`${url}?${new URLSearchParams({ f: 'json', ...params })}`, { signal: stop.signal, credentials: 'omit' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json(); if (d.error) throw new Error(d.error.message || '查詢失敗');
    return d;
  } finally { clearTimeout(timer); if (signal) signal.removeEventListener('abort', off); }
}
const SHAPE = { outFields: '*', returnGeometry: 'true', outSR: '3826', geometryPrecision: '3' };
const list = (d, county) => (d.features || []).map(f => toParcel(f, county)).filter(Boolean);
export async function parcelAt(county, lon, lat, signal) {
  const [e, n] = toTwd97(lon, lat), ps = list(await getJson(COUNTIES[county].url + '/query', { ...SHAPE, geometry: `${e.toFixed(3)},${n.toFixed(3)}`, geometryType: 'esriGeometryPoint', inSR: '3826', spatialRel: 'esriSpatialRelIntersects' }, signal), county);
  return ps.find(p => inParcel(e, n, p)) || ps[0] || null;
}
export async function parcelsIn(county, b, signal, whole = true) {   // b：[西, 南, 東, 北]。縣市的服務一次最多給一千多筆：超過就分成四塊再查
  const d = await getJson(COUNTIES[county].url + '/query', { ...SHAPE, geometry: b.join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects' }, signal);
  if (d.exceededTransferLimit !== true || !whole) return { parcels: list(d, county), cut: d.exceededTransferLimit === true };
  const [w, s, e, n] = b, x = (w + e) / 2, y = (s + n) / 2, four = await Promise.all([[w, s, x, y], [x, s, e, y], [w, y, x, n], [x, y, e, n]].map(q => parcelsIn(county, q, signal, false)));
  return { parcels: [...new Map(four.flatMap(r => r.parcels).map(p => [p.key, p])).values()], cut: four.some(r => r.cut) };
}
const TYPES = {};
export async function findParcel(county, q, signal) {
  const cfg = COUNTIES[county]; if (!cfg.sec) return [];
  const types = TYPES[county] || (TYPES[county] = Object.fromEntries(((await getJson(cfg.url, {}, signal)).fields || []).map(f => [f.name, f.type])));
  return list(await getJson(cfg.url + '/query', { ...SHAPE, where: whereFor(cfg, q, types) }, signal), county).filter(p => p.sec.startsWith(q.sec));
}
export async function zoneAt(county, e, n, signal) {   // 都市計畫使用分區；查不到就留空，讓會員自己填
  const cfg = COUNTIES[county]; if (!cfg.zoning) return '';
  const d = await getJson(cfg.zoning + '/query', { outFields: '*', returnGeometry: 'false', geometry: `${e.toFixed(3)},${n.toFixed(3)}`, geometryType: 'esriGeometryPoint', inSR: '3826', spatialRel: 'esriSpatialRelIntersects' }, signal);
  const names = [...new Set((d.features || []).map(f => ZONE_NAME.map(k => clean((f.attributes || {})[k])).find(Boolean)).filter(Boolean))];
  return names.length === 1 ? names[0] : '';
}
export async function countyAt(lon, lat, signal, ms = 10000) {   // 國土測繪中心免申請的點位查詢
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms), off = () => stop.abort(); if (signal) { if (signal.aborted) stop.abort(); else signal.addEventListener('abort', off, { once: true }); }
  try {
    const r = await fetch(`https://api.nlsc.gov.tw/other/TownVillagePointQuery/${lon.toFixed(6)}/${lat.toFixed(6)}/4326`, { signal: stop.signal, credentials: 'omit' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const x = new DOMParser().parseFromString(await r.text(), 'application/xml'), g = k => clean((x.querySelector(k) || {}).textContent);
    return { county: g('ctyName').replace(/^台/, '臺'), town: g('townName'), section: g('sectName') };
  } finally { clearTimeout(timer); if (signal) signal.removeEventListener('abort', off); }
}
export const boxCounties = (lon, lat) => Object.keys(COUNTIES).filter(k => { const b = COUNTIES[k].box; return lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]; });

// 用 a、b 兩點連成的線把一塊地切成兩塊：兩點先貼到外框上最近的轉角或邊，再沿著連線切。切不成（離邊太遠、沒有穿過這一塊、有一塊太小）回傳 null
export function splitRing(R, a, b) {
  const n = R.length, foot = (p, i) => { const q = R[i], o = R[(i + 1) % n], dx = o[0] - q[0], dy = o[1] - q[1], u = Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / (dx * dx + dy * dy || 1))); return [q[0] + dx * u, q[1] + dy * u]; }, gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const dx = b[0] - a[0], dy = b[1] - a[1], side = q => (q[0] - a[0]) * dy - (q[1] - a[1]) * dx; if (Math.hypot(dx, dy) < 0.2) return null;
  const onto = p => {   // 點的位置貼到外框上：附近有轉角就用轉角，不然用兩點連線碰到邊的地方，再不然用最近的邊
    const all = R.map((q, i) => [{ i, c: q, d: gap(p, q), k: 0 }, (() => { const o = R[(i + 1) % n], u = side(q), v = side(o); if ((u > 0) === (v > 0)) return null; const k = u / (u - v), c = [q[0] + (o[0] - q[0]) * k, q[1] + (o[1] - q[1]) * k]; return { i, c, d: gap(p, c), k: 1 }; })(), (() => { const c = foot(p, i); return { i, c, d: gap(p, c), k: 2 }; })()]).flat().filter(Boolean);
    for (const [k, most] of [[0, 0.8], [1, 3], [2, 3]]) { const o = all.filter(o => o.k === k && o.d <= most).sort((p, q) => p.d - q.d)[0]; if (o) return o; } return null;
  };
  const lo = onto(a), hi = onto(b); if (!lo || !hi || gap(lo.c, hi.c) < 0.5) return null;
  const at = t => [lo.c[0] + (hi.c[0] - lo.c[0]) * t, lo.c[1] + (hi.c[1] - lo.c[1]) * t], len = gap(lo.c, hi.c), steps = Math.max(8, Math.ceil(len / 0.25)); for (let k = 1; k < steps; k++) { const p = at(k / steps), out = Math.min(...R.map((_, i) => gap(p, foot(p, i)))); if (out > 0.1 && !inRing(...p, R)) return null; }   // 切線要整條在這一塊裡面；沿著邊走的會切出太小的一塊，下面擋掉
  const walk = (s, e) => { const P = [s.c]; let i = s.i; if (s.i === e.i && gap(R[i], s.c) < gap(R[i], e.c)) return P.concat([e.c]); do { i = (i + 1) % n; P.push(R[i]); } while (i !== e.i); return P.concat([e.c]).map(q => q.map(v => Math.round(v * 1e3) / 1e3)).filter((q, k, A) => gap(q, A[(k + 1) % A.length]) > 0.005); };
  const size = P => Math.abs(P.reduce((s, q, i) => { const o = P[(i + 1) % P.length]; return s + (q[0] - P[0][0]) * (o[1] - P[0][1]) - (o[0] - P[0][0]) * (q[1] - P[0][1]); }, 0)) / 2, parts = [walk(lo, hi), walk(hi, lo)];
  return parts.every(P => P.length >= 3 && size(P) >= 1) ? parts.map(ring => ({ ring, area: Math.round(size(ring) * 100) / 100 })) : null;
}

// ---------- 地圖 ----------
let ready;
function leaflet() {
  if (window.L) return Promise.resolve(window.L);
  return ready || (ready = new Promise((ok, no) => {
    const at = f => new URL('../a10-site/vendor/' + f, import.meta.url).href, css = document.createElement('link'), s = document.createElement('script');
    let left = 2; const done = () => { if (!--left) ok(window.L); }, bad = () => { css.remove(); s.remove(); ready = null; no(new Error('地圖程式載入失敗')); };
    css.rel = 'stylesheet'; css.href = at('leaflet.css'); s.src = at('leaflet.js'); css.onload = s.onload = done; css.onerror = s.onerror = bad;
    document.head.append(css, s);
  }));
}
// box：放地圖的元素。picked()：目前選的各筆；toggle(p)：點到一筆；say(文字, 樣式)；wait(n)：還有幾下點擊在查；at(縣市, 有沒有公開地籍圖)：地圖移到哪裡
export async function createMap(box, { picked, toggle, say, start, wait = () => {}, at = () => {} }) {
  const L = await leaflet();
  box.focus = () => HTMLElement.prototype.focus.call(box, { preventScroll: true });   // Leaflet 點下去會先取得焦點：在內嵌頁裡會讓整頁跳動，第二下就點歪
  const map = L.map(box, { maxZoom: 21, preferCanvas: true, zoomControl: true });
  const tiles = (id, z) => L.tileLayer(`https://wmts.nlsc.gov.tw/wmts/${id}/default/GoogleMapsCompatible/{z}/{y}/{x}`, { maxNativeZoom: z, maxZoom: 21, attribution: '底圖：內政部國土測繪中心' });
  const base = { 電子地圖: tiles('EMAP', 19), 空照圖: tiles('PHOTO2', 20) }; base.電子地圖.addTo(map);
  L.control.layers(base, null, { collapsed: false }).addTo(map); L.control.scale({ imperial: false }).addTo(map); map.attributionControl.setPrefix('Leaflet');
  const gLines = L.layerGroup().addTo(map), gNo = L.layerGroup().addTo(map), gPick = L.featureGroup().addTo(map), gKnife = L.layerGroup().addTo(map);
  const ll = R => R.map(q => { const w = toWgs84(q[0], q[1]); return [w[1], w[0]]; });
  let seen = [], area = null, where = '', stop = null, credit = '', turn = Promise.resolve(), epoch = 0, left = 0, taps = new AbortController();   // turn：點擊依序處理；epoch：換縣市或換來源時加一，之前的點擊作廢
  const label = (p, on) => { const w = toWgs84(...labelPoint(p)); return L.marker([w[1], w[0]], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'pno' + (on ? ' on' : ''), html: `<span>${p.no}</span>`, iconSize: [0, 0] }) }); };   // p.no 只會是數字和「-」
  function redraw() {   // 選到的：基地紅；邊線看不太清楚、會員還沒對過的：橘
    gPick.clearLayers(); const ps = picked(), keys = new Set(ps.map(p => p.key));
    for (const p of ps) { const color = p.ask ? '#ef7d00' : '#b3261e'; gPick.addLayer(L.polygon(p.rings.map(ll), { color, weight: 3, fillColor: color, fillOpacity: p.ask ? .12 : .22, interactive: false })); gPick.addLayer(label(p, true)); }
    gNo.clearLayers(); if (map.getZoom() >= 19 && seen.length && !seen[0].shot) for (const p of seen) if (!keys.has(p.key) && p.drawn > (map.getZoom() >= 20 ? 12 : 45)) gNo.addLayer(label(p));
  }
  function lines() { gLines.clearLayers(); for (const p of seen) if (!p.open) gLines.addLayer(L.polygon(p.rings.map(ll), p.ask ? { color: '#ef7d00', weight: 1.4, dashArray: '4 3', fill: false, interactive: false } : { color: '#2f6690', weight: 1.2, fill: false, interactive: false })); redraw(); }
  function cite(county) { const c = COUNTIES[county]; if (credit) map.attributionControl.removeAttribution(credit); credit = c ? `地籍圖：${c.by}` : ''; if (credit) map.attributionControl.addAttribution(credit); }
  async function place(lon, lat, signal) {   // 目前在哪個縣市；國土測繪中心沒回應時，只有一個可能的縣市才用
    try { const r = await countyAt(lon, lat, signal); if (r.county) return r.county; } catch (e) { if (signal && signal.aborted) throw e; }
    const c = boxCounties(lon, lat); return c.length === 1 ? c[0] : '';
  }
  const none = c => PLACES[c] ? `這裡還沒有${c}的地籍線：先按上面的「① 開地籍圖」，再按「② 帶回畫面」。` : `${c || '這個位置'}還不能在地圖上點，請改用「地籍截圖描繪」。`;
  let shot = null, photo = null;   // shot：從國土測繪中心帶回來的畫面，蓋到的範圍用它的地籍線
  async function load() {
    const b = map.getBounds(), c = map.getCenter();
    if (map.getZoom() < LINES_ZOOM) { if (stop) stop.abort(); seen = []; area = null; lines(); say('再放大一點，就會出現地籍線和地號。'); return; }
    if (shot && shot.area.contains(c)) { if (stop) stop.abort(); if (seen === shot.parcels) { redraw(); return; } seen = shot.parcels; area = null; lines(); say('點一下地號就加入基地；再點一次移除。' + (seen.some(p => p.ask && !p.open) ? '橘色虛線的地，邊線看不太清楚，加入後要對一下。' : '')); return; }
    if (area && area.contains(b)) { redraw(); return; }
    if (stop) stop.abort(); const my = stop = new AbortController();
    say('地籍線載入中…');
    try {
      where = await place(c.lng, c.lat, my.signal); if (my.signal.aborted) return;
      cite(where); at(where, !!COUNTIES[where]);
      if (!COUNTIES[where]) { seen = []; area = null; lines(); say(none(where), PLACES[where] ? '' : 'warn'); return; }
      const p = b.pad(.15), r = await parcelsIn(where, [p.getWest(), p.getSouth(), p.getEast(), p.getNorth()], my.signal); if (my.signal.aborted) return;
      seen = r.parcels; area = r.cut ? null : p; lines();
      say(r.cut ? '這個範圍的地太多，只畫出一部分。再放大一點會完整。' : seen.length ? '點一下地號就加入基地；再點一次移除。' : `${where}在這個位置沒有地籍資料。`);
    } catch (e) { if (!my.signal.aborted) say(`${where || '縣市政府'}的地籍圖暫時沒有回應，請稍後再試，或改用「地籍截圖描繪」。`, 'warn'); }
  }
  let timer = 0; map.on('moveend', () => { clearTimeout(timer); timer = setTimeout(load, 350); });
  async function tap(lng, lat, my, signal) {
    const dead = () => my !== epoch, [e, n] = toTwd97(lng, lat);
    try {
      const onShot = !!shot && shot.area.contains([lat, lng]), mine = picked().find(x => inParcel(e, n, x)); let p = mine || (onShot ? shot.parcels : seen.filter(x => !x.shot)).find(x => inParcel(e, n, x));   // 看按在哪裡決定用哪一份，不看畫面中心
      if (!mine && p && p.shot) {   // 帶回來的畫面：這時候才讀地號
        if (p.open) return say('這一筆的地籍線在畫面上不完整（被視窗、標記或文字蓋住）。請改用截圖貼上（Ctrl+V），線會比較清楚；還是不行，這一筆就用「地籍截圖描繪」自己描。', 'warn');
        const r = p.read ? p.read() : {}; if (r.more) p.more = p.ask = true; p.no = p.more ? '' : r.no || '';
      }
      if (!p && onShot) return say('這一筆沒有整筆在帶回的畫面裡。請在國土測繪中心的網站把整筆移到畫面中間，再帶回一次。', 'warn');
      if (!p) {
        say('查詢中…'); const c = await place(lng, lat, signal); if (dead()) return;
        if (!COUNTIES[c]) return say(none(c), PLACES[c] ? '' : 'warn');
        p = await parcelAt(c, lng, lat, signal); if (dead()) return;
        if (!p) return say('這個位置沒有地號（可能是道路或未登記的地）。');
      }
      if (!p.sec && !picked().some(x => x.key === p.key)) {   // 桃園的地籍圖只有段的代碼：加入前先向國土測繪中心查段名；查不到就由會員在清單自己填
        say('查詢中…'); try { const r = await countyAt(lng, lat, signal); if (p.shot && (COUNTIES[r.county] || PLACES[r.county])) p.county = r.county; if (r.county === p.county) p.sec = r.section; } catch (x) { /* 留空 */ }
        if (dead()) return;
      }
      if (!mine && picked().some(x => x.key === p.key)) return;   // 查詢期間已經用搜尋加入同一筆：不要又把它拿掉
      toggle(p); redraw();
    } catch (x) { if (!dead()) say('縣市政府的地籍圖暫時沒有回應，請再點一次，或改用「地籍截圖描繪」。', 'warn'); }
  }
  let knife = null;   // 會員自己點隔線的兩端，把黏在一起的兩筆切開
  function cut(done) { knife = done ? { at: [], done } : null; gKnife.clearLayers(); box.style.cursor = done ? 'crosshair' : ''; if (done) say('在兩筆中間的隔線上，兩端各點一下。'); }
  function swap(key, parts) { if (!shot) return; const i = shot.parcels.findIndex(p => p.key === key); if (i >= 0) { const was = shot.parcels.splice(i, 1, ...parts)[0]; parts.forEach(p => { p.was = was; }); if (seen === shot.parcels) lines(); } }
  function whole(key) { if (!shot) return; const ps = shot.parcels.filter(p => p.was && p.was.key === key); if (!ps.length) return; shot.parcels.splice(shot.parcels.indexOf(ps[0]), 1, ps[0].was); for (const p of ps.slice(1)) shot.parcels.splice(shot.parcels.indexOf(p), 1); if (seen === shot.parcels) lines(); }   // 切開的都移除了：變回還沒切的那一塊
  map.on('click', ev => {
    if (knife) { const k = knife, { lng, lat } = ev.latlng; k.at.push(toTwd97(lng, lat)); gKnife.addLayer(L.circleMarker([lat, lng], { radius: 5, color: '#0b5cad', weight: 2, fillOpacity: 1, fillColor: '#fff', interactive: false })); if (k.at.length < 2) return say('再點隔線的另一端。'); cut(null); return k.done(k.at); }
    const { lng, lat } = ev.latlng, my = epoch, { signal } = taps; wait(++left);
    turn = turn.then(() => my === epoch ? tap(lng, lat, my, signal) : null).finally(() => { if (my === epoch) wait(--left); });
  });
  function fit(ps) { const g = L.latLngBounds(ps.flatMap(p => ll(p.rings[0]))); map.fitBounds(g, { maxZoom: 19, padding: [60, 60] }); }
  if (picked().length) fit(picked()); else map.setView([start[1], start[0]], LINES_ZOOM);
  redraw();
  const cancel = () => { epoch++; taps.abort(); taps = new AbortController(); turn = Promise.resolve(); if (left) wait(left = 0); if (knife) cut(null); };   // 還在查的點擊作廢
  async function setShot(s, live = () => true) {   // s：nlsc-shot.js 的 take()；live：會員還在等這張圖。先問清楚縣市才動地圖。回傳縣市
    let county = '', box2 = null;
    if (s) {
      const [[w, south], [e, n]] = s.bounds; box2 = L.latLngBounds([south, w], [n, e]); try { ({ county } = await countyAt(box2.getCenter().lng, box2.getCenter().lat)); } catch (x) { county = ''; } if (!live()) return '';   // 查不到就不收，不用範圍去猜
      if (!COUNTIES[county] && !PLACES[county]) throw new Error(county ? 'island' : 'where');
    }
    cancel(); if (photo) { photo.remove(); photo = null; } shot = null; area = null; seen = [];
    if (s) {
      for (const p of s.parcels) { const c = labelPoint(p); Object.assign(p, { shot: true, county, town: '', sec: '', no: '', area: p.drawn, areaKind: 'map', key: `n${Math.round(c[0])}_${Math.round(c[1])}` }); }
      shot = { parcels: s.parcels, area: box2 }; photo = L.imageOverlay(s.url, box2, { interactive: false, attribution: '地籍圖：內政部國土測繪中心' }).addTo(map); if (!box2.contains(map.getCenter()) || map.getZoom() < LINES_ZOOM) map.setView(box2.getCenter(), 19); await load(); return county;
    }
    await load(); return '';
  }
  return { map, redraw, fit, setShot, cut, swap, whole, sees: p => !!shot && ll(p.rings[0]).every(q => shot.area.contains(q)), parcels: () => shot ? shot.parcels : [], center: () => { const c = map.getCenter(); return [c.lng, c.lat]; }, cancel, go: (lon, lat) => map.setView([lat, lon], 19), resize: () => map.invalidateSize() };
}
