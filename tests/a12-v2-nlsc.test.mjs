// A12-v2 從國土測繪中心的網站帶回畫面: a picture of the map becomes parcels in the browser. Everything here is drawn by this file (made-up streets, lines and numbers), no network.
// Run: node --test tests/a12-v2-nlsc.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const source = read('a12-v2/nlsc-shot.js'), page = read('a12-v2/site-parcels.html'), mapSource = read('a12-v2/parcel-map.js');
const load = text => import('data:text/javascript;charset=utf-8,' + encodeURIComponent(text));
const N = await load(source + '\nexport { GLYPH as TEST_GLYPH, WIDE as TEST_WIDE };'), P = await load(mapSource);
const BW = 1792, BH = 1280, X0 = 520, Y0 = 380, CW = 760, CH = 480;   // base map, and the part of it that the window shows

function base(seed = 7) {   // blocks of buildings, roads and dark door numbers
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, d = new Uint8ClampedArray(BW * BH * 4).fill(250);
  const rect = (x, y, w, h, c) => { for (let j = Math.max(0, y); j < Math.min(BH, y + h); j++) for (let i = Math.max(0, x); i < Math.min(BW, x + w); i++) { const p = 4 * (j * BW + i); d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; } };
  for (let k = 0; k < 900; k++) rect(rnd() * BW | 0, rnd() * BH | 0, 14 + rnd() * 60 | 0, 10 + rnd() * 40 | 0, [[233, 226, 233], [240, 240, 238], [214, 232, 200], [226, 229, 236]][rnd() * 4 | 0]);
  for (let k = 0; k < 1500; k++) { const x = rnd() * BW | 0, y = rnd() * BH | 0; for (let m = 0; m < 9; m++) rect(x + (rnd() * 16 | 0), y + (rnd() * 9 | 0), rnd() < 0.5 ? 5 : 1, rnd() < 0.5 ? 5 : 1, [92, 92, 92]); }
  for (let p = 3; p < d.length; p += 4) d[p] = 255; return { data: d, W: BW, H: BH };
}
const B = base(), A = 0.12, turn = ([x, y]) => [X0 + 90 + x * Math.cos(A) - y * Math.sin(A), Y0 + 50 + x * Math.sin(A) + y * Math.cos(A)];
const XS = [0, 74, 150, 222, 301, 380, 452, 560], YS = [0, 58, 121, 180, 262], NOS = {}; for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) NOS[`${r},${c}`] = c % 3 === 2 ? `${370 + 7 * r + c}-${r + 1}` : String(1370 + 7 * r + c);
const LINES = [...YS.map(y => [[0, y], [560, y]]), ...XS.map(x => [[x, 0], [x, 262]]), [[-200, 121], [0, 121]]].map(l => l.map(turn));   // the last one runs out of the window: what touches the edge is not offered
function overlay(lines = LINES, nos = Object.entries(NOS).map(([k, no]) => { const [r, c] = k.split(',').map(Number); return [no, ...turn([(XS[c] + XS[c + 1]) / 2, (YS[r] + YS[r + 1]) / 2])]; }), big = false) {   // how much magenta covers each base pixel
  const a = new Float32Array(BW * BH);
  for (const [p, q] of lines) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L; for (let y = Math.max(0, Math.floor(Math.min(p[1], q[1]) - 2)); y <= Math.min(BH - 1, Math.max(p[1], q[1]) + 2); y++) for (let x = Math.max(0, Math.floor(Math.min(p[0], q[0]) - 2)); x <= Math.min(BW - 1, Math.max(p[0], q[0]) + 2); x++) { const dx = x + 0.5 - p[0], dy = y + 0.5 - p[1], t = dx * ux + dy * uy, e = Math.abs(dx * uy - dy * ux); if (t < -0.5 || t > L + 0.5) continue; a[y * BW + x] = Math.max(a[y * BW + x], Math.min(1, 1.1 - e)); } }
  const D = big ? 6 : 5, rows = big ? 32 : 28, drop = big ? 2 : 0;   // the site writes its numbers in two widths, depending on the county
  for (const [no, x, y] of nos) { const wide = [...no].reduce((s, ch) => s + (ch === '-' ? 3 : D), 0); let at = Math.round((x - wide / 2) * 4) / 4; const top = Math.round(y) - 5;
    for (const ch of no) { const g = (big ? N.TEST_WIDE : N.TEST_GLYPH)[ch === '-' ? 10 : Number(ch)], w = ch === '-' ? 12 : 4 * D; for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++) { const u = Math.floor(at + i / 4), v = top + 1 + ((j + drop) >> 2); a[v * BW + u] = Math.min(1, a[v * BW + u] + parseInt(g[j * w + i], 16) / 240); } at += ch === '-' ? 3 : D; } }
  return a;
}
function shot(a, zoom = 1, src = B) {   // what the screen shows, at this screen scale
  const d = new Uint8ClampedArray(BW * BH * 4); for (let i = 0; i < BW * BH; i++) for (let c = 0; c < 4; c++) d[4 * i + c] = c === 3 ? 255 : src.data[4 * i + c] * (1 - a[i]) + (c === 1 ? 0 : 255) * a[i];
  const W = Math.round(CW * zoom), H = Math.round(CH * zoom), o = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = X0 + (x + 0.5) / zoom - 0.5, v = Y0 + (y + 0.5) / zoom - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j; for (let c = 0; c < 4; c++) { const g = (e, f) => d[4 * ((j + f) * BW + i + e) + c]; o[4 * (y * W + x) + c] = (g(0, 0) * (1 - fu) + g(1, 0) * fu) * (1 - fv) + (g(0, 1) * (1 - fu) + g(1, 1) * fu) * fv; } }
  return { data: o, W, H };
}
function half({ data, W, H }) {   // tab sharing and JPG keep the brightness of every pixel but the colour of every second one
  const o = new Uint8ClampedArray(data.length), y = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b, w = W >> 1, h = H >> 1, cb = new Float32Array(w * h), cr = new Float32Array(w * h);
  for (let j = 0; j < 2 * h; j++) for (let i = 0; i < 2 * w; i++) { const p = 4 * (j * W + i), l = y(data[p], data[p + 1], data[p + 2]), k = (j >> 1) * w + (i >> 1); cb[k] += (data[p + 2] - l) / 4; cr[k] += (data[p] - l) / 4; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = Math.max(0, Math.min(w - 1.001, (i + 0.5) / 2 - 0.5)), v = Math.max(0, Math.min(h - 1.001, (j + 0.5) / 2 - 0.5)), a = u | 0, b = v | 0, fu = u - a, fv = v - b, at = c => (c[b * w + a] * (1 - fu) + c[b * w + a + 1] * fu) * (1 - fv) + (c[(b + 1) * w + a] * (1 - fu) + c[(b + 1) * w + a + 1] * fu) * fv, p = 4 * (j * W + i), l = y(data[p], data[p + 1], data[p + 2]), r = l + at(cr), bl = l + at(cb); o[p] = r; o[p + 1] = (l - 0.2126 * r - 0.0722 * bl) / 0.7152; o[p + 2] = bl; o[p + 3] = 255; }
  return { data: o, W, H };
}
const area = R => Math.abs(R.reduce((s, q, i) => { const w = R[(i + 1) % R.length]; return s + q[0] * w[1] - w[0] * q[1]; }, 0)) / 2;
function parcels(cap, hint = 1, src = B) { const T = N.locate(cap, src, hint); assert.ok(T, 'the picture is found on the base map'); Object.assign(cap, N.clear(cap, src, T)); const C = N.cut(cap, T); return { T, soft: !!cap.m, list: C.parcels.map(p => ({ ...p, at: p.rings[0].map(q => [T.ox + q[0] * T.k, T.oy + q[1] * T.k]), read: () => C.read(p) })) }; }
const cell = (list, r, c) => { const [x, y] = turn([(XS[c] + XS[c + 1]) / 2 + 9, (YS[r] + YS[r + 1]) / 2 + 9]); return list.filter(p => P.inRing(x, y, p.at)); };
const full = overlay();

for (const [name, make, hint, zoom, soft, least] of [['a screenshot at 100 %', () => shot(full), 1, 1, false, 18], ['a screenshot at 150 %, guessed as 100 %', () => shot(full, 1.5), 1, 1.5, false, 18], ['a shared tab (half the colour)', () => half(shot(full)), 1, 1, true, 9], ['a shared tab at 150 %', () => half(shot(full, 1.5)), 1.5, 1.5, true, 9], ['the wide numbers of 新北 and 基隆', () => shot(overlay(LINES, undefined, true)), 1, 1, false, 18], ['the wide numbers in a shared tab at 150 %', () => half(shot(overlay(LINES, undefined, true), 1.5)), 1.5, 1.5, true, 9]])
  test(`${name}: every parcel in its place, neighbours share their corners, a number is right or blank`, () => {
    const { T, list, soft: mended } = parcels(make(), hint); assert.equal(mended, soft);
    assert.ok(Math.abs(T.k * zoom - 1) < 0.002, 'scale ' + T.k); assert.ok(Math.hypot(T.ox - X0, T.oy - Y0) < 0.5, `place ${T.ox},${T.oy}`);
    let right = 0; const corners = new Map();
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      const hit = cell(list, r, c); assert.equal(hit.length, 1, `parcel ${r},${c}`); const p = hit[0], want = (XS[c + 1] - XS[c]) * (YS[r + 1] - YS[r]); assert.ok(!p.open, `${r},${c} is complete`);
      assert.ok(Math.abs(area(p.at) / want - 1) < 0.02, `${r},${c}: ${area(p.at).toFixed(0)} for ${want}`);
      for (const q of [[XS[c], YS[r]], [XS[c + 1], YS[r]], [XS[c + 1], YS[r + 1]], [XS[c], YS[r + 1]]].map(turn)) assert.ok(Math.min(...p.at.map(v => Math.hypot(v[0] - q[0], v[1] - q[1]))) < 1.6, `a corner of ${r},${c}`);
      for (const q of p.rings[0]) corners.set(q.join(), (corners.get(q.join()) || 0) + 1);
      const { no } = p.read(); if (no) { assert.equal(no, NOS[`${r},${c}`]); right++; }
    }
    assert.ok(right >= least, `numbers read: ${right} of 28`); const shared = [...corners.values()].filter(n => n >= 3).length; assert.ok(shared >= 18, `the same corner, to the last digit, in the parcels around it: ${shared}`);   // a crossing is one corner of four parcels, or two corners of three
    assert.equal(list.length, 28, 'nothing that touches the edge of the picture is offered');
  });
test('a line that is covered for a stretch: the parcels on both sides are marked incomplete, never offered as one', () => {
  const cutLine = overlay(LINES.map((l, i) => i === 5 + 3 ? [turn([222, 0]), turn([222, 72])] : l).concat([[turn([222, 112]), turn([222, 262])]]), []), { list } = parcels(shot(cutLine), 1), hit = cell(list, 1, 2);
  assert.equal(hit.length, 1); assert.ok((hit[0].ask && hit[0].more) || hit[0].open || area(hit[0].at) < 80 * 63 * 1.1, 'joined parcels carry the warning');
});
const under = (list, x, y) => { const q = turn([x, y]), hit = list.filter(p => P.inRing(...q, p.at)); assert.equal(hit.length, 1, `one parcel at ${x},${y}`); return hit[0]; };
const fill = (img, x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) for (let k = 0; k < 3; k++) img.data[4 * (j * img.W + i) + k] = c[k]; };
test('a boundary shorter than a number still separates two parcels', () => {
  const { list } = parcels(shot(overlay(LINES.concat([[turn([166, 58]), turn([166, 121])], [turn([150, 90]), turn([166, 90])]])))), a = under(list, 158, 74), b = under(list, 158, 106);
  assert.notEqual(a, b); assert.ok(Math.abs(area(a.at) - 16 * 32) < 60 && Math.abs(area(b.at) - 16 * 31) < 60, `${area(a.at)} ${area(b.at)}`);
});
test('a boundary under a door number: carried on when it ends at another boundary, otherwise a warning, never silently joined', () => {
  const dark = (lines, x, y, w, h) => { const [u, v] = turn([x, y]).map(Math.round), src = { ...B, data: B.data.slice() }, a = overlay(lines, []); fill(src, u - (w >> 1), v - (h >> 1), w, h, [92, 92, 92]); for (let j = v - (h >> 1); j < v + h - (h >> 1); j++) for (let i = u - (w >> 1); i < u + w - (w >> 1); i++) a[j * BW + i] = 0; return parcels(shot(a, 1, src), 1, src).list; };
  const one = dark(LINES.concat([[turn([186, 58]), turn([186, 121])], [turn([150, 90]), turn([186, 90])]]), 168, 90, 12, 14), up = under(one, 158, 70), low = under(one, 158, 112); assert.notEqual(up, low); assert.ok(!up.open && !low.open && Math.abs(area(up.at) / (36 * 32) - 1) < 0.05, area(up.at));
  const two = dark(LINES, 222, 90, 17, 24), l = under(two, 200, 70), r = under(two, 250, 70); assert.ok(l !== r || l.open || (l.ask && l.more));
});
const STRIPS = LINES.slice(0, 5).concat(LINES.slice(5).filter((_, i) => i !== 1), [[turn([68, 0]), turn([68, 262])], [turn([78, 0]), turn([78, 262])], [turn([88, 0]), turn([88, 262])]]);   // three lots 10 px wide (under 3 m), side by side, where one boundary of the grid was
const doubt = p => p.open || p.ask, tag = (no, x, y) => [no, ...turn([x, y])];
test('strips narrower than their numbers: cut at their boundaries, never at the strokes of a number, never joined with the lot beside them', () => {   // found in 新北 中正段: tapping 954 took the strip next to it, and strokes of 952 had cut a third one
  for (const [big, zoom, soft] of [[false, 1, false], [true, 1, false], [true, 1.5, true], [false, 1.5, true]]) {
    const nos = YS.slice(0, 4).flatMap((y, r) => [tag(String(951 + r), 73, y + 16), tag(`${956 + r}-1`, 83, y + 42), tag(String(120 + r), 34, y + 29), tag(String(130 + r), 119, y + 29)]), pic = shot(overlay(STRIPS, nos, big), zoom), { list } = parcels(soft ? half(pic) : pic, zoom), say = `${big ? 'wide' : 'narrow'} ${zoom} ${soft ? 'shared' : ''}`; let sure = 0;
    for (let r = 0; r < 4; r++) { const high = YS[r + 1] - YS[r], [l, a, b, c] = [30, 73, 83, 119].map(x => under(list, x, YS[r] + 30)); assert.equal(new Set([l, a, b, c]).size, 4, `${say}: four lots in row ${r}`);
      for (const [q, wide] of [[l, 68], [a, 10], [b, 10], [c, 62]]) { const near = Math.abs(area(q.at) / (wide * high) - 1) < (wide > 20 ? 0.03 : 0.15); assert.ok(near || doubt(q), `${say}: row ${r}, ${area(q.at).toFixed(0)} for ${wide * high}`); if (near && !doubt(q)) sure++; } }
    assert.ok(sure >= 12, `${say}: ${sure} of 16 can be tapped without a question`);
  }
});
test('a short boundary across a strip, under the number of the lot beside it: still a boundary, or a question, never silently one lot', () => {
  for (const [big, zoom] of [[true, 1], [true, 1.5], [false, 1]]) for (const slip of [-5, -2, 0, 3, 7]) {
    const { list } = parcels(shot(overlay(STRIPS.concat([[turn([68, 90]), turn([78, 90])]]), [tag('954', 73, 72), tag('957', 73, 108), tag('956-1', 84, 90 + slip)], big), zoom), zoom), up = under(list, 73, 66), low = under(list, 73, 114);
    if (up === low) assert.ok(doubt(up), `${big} ${zoom} ${slip}: joined and silent`); else for (const [q, high] of [[up, 32], [low, 31]]) assert.ok(doubt(q) || Math.abs(area(q.at) / (10 * high) - 1) < 0.15, `${big} ${zoom} ${slip}: ${area(q.at)}`);
  }
});
test('a boundary of which only bits are left: a question on that parcel, not two lots taken as one', () => {   // found in review: something lay over the middle of a short boundary and over one of the two numbers
  const strip = LINES.slice(0, 5).concat(LINES.slice(5).filter((_, i) => i !== 1), [[turn([68, 0]), turn([68, 262])], [turn([91, 0]), turn([91, 262])]]), nos = [tag('726', 80, 74)];
  for (const [name, bits] of [['both ends', [[68, 71.5], [87.5, 91]]], ['the middle', [[76, 83]]]]) for (const zoom of [1, 1.5]) {
    const { list } = parcels(shot(overlay(strip.concat(bits.map(([p, q]) => [turn([p, 90]), turn([q, 90])])), nos, true), zoom), zoom), up = under(list, 74, 66), low = under(list, 74, 114); assert.ok(up !== low || doubt(up), `${name} ${zoom}`); const beside = under(list, 34, 74); assert.ok(!beside.open && !beside.two);
  }
});
test('a corner of the boundary under a dark label: not drawn straight through the label without a question', () => {   // found in review
  const src = { ...B, data: B.data.slice() }, [u, v] = turn([186, 90]).map(Math.round), bend = LINES.slice(0, 5).concat(LINES.slice(5).filter((_, i) => i !== 2)), nos = [tag('512', 110, 90), tag('513', 190, 114)]; fill(src, u - 20, v - 14, 60, 34, [70, 70, 70]);
  const at = overlay(bend.concat([[turn([150, 0]), turn([150, 58])], [turn([150, 121]), turn([150, 262])], [turn([186, 58]), turn([186, 74])], [turn([150, 90]), turn([164, 90])], [turn([150, 90]), turn([150, 121])]]), nos, true);
  const { list } = parcels(shot(at, 1, src), 1, src), l = under(list, 120, 74), r = under(list, 200, 116), right = 72 * 63 - 36 * 32, left = 76 * 63 + 36 * 32;
  assert.ok(l === r ? doubt(l) : (doubt(l) || Math.abs(area(l.at) / left - 1) < 0.02) && (doubt(r) || Math.abs(area(r.at) / right - 1) < 0.02), `${area(l.at) | 0} for ${left}, ${area(r.at) | 0} for ${right}`);
});
test('a number with four digits after the dash is one number, not two parcels', () => {   // found in review
  const { list } = parcels(shot(overlay(LINES, [tag('2134-1098', 186, 90), tag('2134-109', 260, 90)]))), a = under(list, 186, 70), b = under(list, 260, 70); assert.ok(!doubt(a) && !doubt(b)); for (const [p, no] of [[a, '2134-1098'], [b, '2134-109']]) assert.ok(['', no].includes(p.read().no), p.read().no);
});
test('rows of numbers that touch each other are read in seconds, not minutes', () => {   // found in review: every start of a long chain was tried to its very end
  const nos = [], lines = []; for (let y = 6; y < 250; y += 14) { lines.push([turn([0, y - 7]), turn([560, y - 7])]); for (let x = 9; x < 550; x += 18) nos.push([String(100 + nos.length), Math.round(X0 + 90 + x), Math.round(Y0 + 90 + y)]); }
  const t = Date.now(), { list } = parcels(shot(overlay(LINES, nos, true)), 1); assert.ok(Date.now() - t < 12000, `${Date.now() - t} ms`); assert.ok(Array.isArray(list));
});
test('a row of lots as narrow as in 新北 中正段: each can be tapped or carries a question, and none is silently wrong', () => {   // drawn after the member's photos: 960 (14 px wide, its number 18 px, a door number on its edge) was refused, 957-1 was cut by strokes, 954 took the strip beside it
  const V = [60, 66.5, 77.5, 82, 96, 110, 128, 146], cuts = [[66.5, 77.5, 94], [82, 96, 86]], lines = LINES.slice(0, 5).concat(LINES.slice(5).filter((_, i) => i !== 1 && i !== 2), V.map(x => [turn([x, 58]), turn([x, 121])]), cuts.map(([p, q, y]) => [turn([p, y]), turn([q, y])]));
  const nos = [tag('956-1', 72, 76), tag('957-1', 72, 107), tag('959', 89, 71), tag('960', 89, 103), tag('961', 103, 86), tag('962', 119, 80), tag('963', 137, 78), tag('964', 184, 88), tag('950', 30, 90)];
  const lots = [[0, 60, 58, 121], [60, 66.5, 58, 121], [66.5, 77.5, 58, 94], [66.5, 77.5, 94, 121], [77.5, 82, 58, 121], [82, 96, 58, 86], [82, 96, 86, 121], [96, 110, 58, 121], [110, 128, 58, 121], [128, 146, 58, 121], [146, 222, 58, 121]];
  const src = { ...B, data: B.data.slice() }; for (const [x, y] of [[84, 97], [133, 88], [40, 104]]) { const [u, v] = turn([x, y]).map(Math.round); for (let j = 0; j < 10; j += 3) fill(src, u, v + j, 11, 1, [92, 92, 92]); for (let i = 0; i < 12; i += 4) fill(src, u + i, v, 1, 10, [92, 92, 92]); }   // door numbers
  for (const [zoom, soft] of [[1.5, false], [1.8, false], [1.25, true], [1.8, true]]) {
    const pic = shot(overlay(lines, nos, true), zoom, src), { list } = parcels(soft ? half(pic) : pic, zoom, src), say = `${zoom}${soft ? ' shared' : ''}`; let sure = 0;
    for (const [x0, x1, y0, y1] of lots) { const hit = list.filter(p => P.inRing(...turn([(x0 + x1) / 2, (y0 + y1) / 2 + 4]), p.at)); assert.equal(hit.length, 1, `${say}: ${x0},${y0}`); const q = hit[0], wide = x1 - x0, near = Math.abs(area(q.at) / (wide * (y1 - y0)) - 1) < (wide > 12 ? 0.1 : 0.25); assert.ok(near || doubt(q), `${say}: ${x0},${y0} is ${area(q.at).toFixed(0)} for ${wide * (y1 - y0)}`); if (near && !q.open) sure++; }
    const own = under(list, 89, 112); assert.ok(!own.open && Math.abs(area(own.at) / (14 * 35) - 1) < 0.1, `${say}: 960 is ${area(own.at).toFixed(0)}`); assert.ok(sure >= 9, `${say}: ${sure} of 11`);
  }
});
test('numbers of two lots that touch each other are told apart; two numbers in one lot, or none: a question, never a refusal', () => {
  const y = 90, { list } = parcels(shot(overlay(LINES, [tag('584', 214.5, y), tag('583', 229.5, y), tag('410', 330, 82), tag('411', 350, 104), tag('500', 34, y)]))), at = x => under(list, x, 70);
  assert.ok(!doubt(at(180)) && !doubt(at(260)), '584583 is 584 and 583'); const two = at(330); assert.deepEqual([two.open, two.more, two.ask, two.nos.slice().sort()], [false, true, true, ['410', '411']], 'two numbers'); assert.ok(!at(180).more); assert.ok(at(420).ask && !at(420).open && !at(420).more, 'no number'); assert.ok(!doubt(at(20)));
});
const pair = (lines, nos, zoom = 1, soft = false, src = B, touch = a => a) => { const pic = shot(touch(overlay(LINES.concat(lines), nos, true)), zoom, src), { list } = parcels(soft ? half(pic) : pic, zoom, src); return list; };
test('a boundary half of which lies under the number of the next lot: both lots can be tapped, and both say to compare', () => {   // strips 7 m wide
  const V = [82, 95, 108], lines = V.map(x => [turn([x, 58]), turn([x, 121])]), weak = overlay([[turn([82, 88]), turn([95, 86])]], []);
  for (const [cx, faint] of [[96, 0.55], [97, 0.75]]) { const list = pair(lines, [tag('959', 88, 74), tag('961', cx, 87), tag('960', 90, 106)], 1.25, false, B, a => a.map((c, i) => Math.max(c, faint * weak[i]))), up = under(list, 87, 64), low = under(list, 87, 115), say = `${cx} ${faint}`; assert.ok(up !== low, `${say}: joined`); for (const [p, a] of [[up, 13 * 29], [low, 13 * 34]]) assert.ok(!p.open && p.ask && Math.abs(area(p.at) / a - 1) < 0.12, `${say}: ${area(p.at).toFixed(0)} for ${a}`); }
});
test('a lot whose outer side is drawn faint all the way, corners included, can be tapped', () => {   // New Taipei 280: over a yellow road its lines stay just under the usual darkness
  const side = overlay([[turn([600, 58]), turn([600, 121])]], []), foot = overlay([[turn([560, 121]), turn([600, 121])]], []);
  for (const [zoom, faint] of [[1, 0.27], [1.25, 0.27], [1.8, 0.27]]) { const list = pair([[turn([560, 58]), turn([600, 58])]], [tag('280', 580, 90)], zoom, false, B, a => a.map((c, i) => Math.max(c, faint * side[i], foot[i]))), p = under(list, 580, 72); assert.ok(!p.open && Math.abs(area(p.at) / (40 * 63) - 1) < 0.08, `${zoom} ${faint}: ${area(p.at).toFixed(0)}`); }
});
test('a boundary in plain sight that steps aside still parts two lots', () => {
  for (const [zoom, soft, step, w] of [[1, false, 6, 4], [1.25, false, 6, 6], [1.8, false, 6, 4], [1.8, true, 4.5, 6]]) { const list = pair([[turn([74, 90]), turn([108, 90])], [turn([108, 90]), turn([108, 90 + step])], [turn([108, 90 + step]), turn([108 + w, 90 + step])], [turn([108 + w, 90 + step]), turn([108 + w, 90 + 2 * step])], [turn([108 + w, 90 + 2 * step]), turn([150, 90 + 2 * step])]], [tag('411', 92, 74), tag('412', 92, 108)], zoom, soft), up = under(list, 130, 68), low = under(list, 130, 114), say = `${zoom} ${soft} ${step} ${w}`; assert.ok(up !== low, `${say}: joined`); assert.ok(!up.open && !low.open && Math.abs(area(up.at) - 76 * 32 - w * step - (42 - w) * 2 * step) < 90, `${say}: ${area(up.at).toFixed(0)}`); }
});
test('a boundary over a green patch, where it is drawn faint, still parts two lots', () => {
  const src = { ...B, data: B.data.slice() }, [u, v] = turn([112, 90]).map(Math.round); fill(src, u - 60, v - 40, 120, 80, [205, 229, 190]); const faint = overlay([[turn([74, 90]), turn([92, 90])]], []);
  const list = pair([[turn([92, 58]), turn([92, 121])]], [tag('657', 120, 90)], 1.8, false, src, a => a.map((c, i) => Math.max(c, 0.5 * faint[i]))), up = under(list, 83, 70), low = under(list, 83, 110); assert.ok(up !== low, 'joined'); for (const [p, a] of [[up, 18 * 32], [low, 18 * 31]]) assert.ok(!p.open && Math.abs(area(p.at) / a - 1) < 0.1, area(p.at).toFixed(0));
});
test('the site zoomed in one more step (its last step only draws the same picture twice as large)', () => {
  const { T, list } = parcels(shot(full, 2), 1); assert.ok(Math.abs(T.k - 0.5) < 0.002); assert.equal(list.length, 28); assert.ok(list.filter(doubt).length <= 1);
});
test('two maps pasted side by side: only the one that lies on the base map can be tapped', () => {
  const cap = shot(full), other = shot(full, 1, base(11)); for (let j = 0; j < CH; j++) for (let i = 440; i < CW; i++) for (let k = 0; k < 3; k++) cap.data[4 * (j * CW + i) + k] = other.data[4 * (j * CW + i) + k];
  const { list } = parcels(cap); for (const c of [0, 1, 2, 3]) assert.ok(!cell(list, 1, c)[0].open, `left ${c}`); for (const c of [5, 6]) for (const r of [0, 1, 2, 3]) { const hit = cell(list, r, c); assert.ok(!hit.length || hit[0].open, `right ${r},${c}`); }
});
test('a picture put together from two places: the parcel under the seam is not offered either', () => {
  const cap = shot(full), other = shot(overlay(LINES.map(l => l.map(([x, y]) => [x + 20, y]))), 1, base(11)), seam = Math.round(turn([256, 90])[0]) - X0; for (let j = 0; j < CH; j++) for (let i = seam; i < CW; i++) for (let k = 0; k < 3; k++) cap.data[4 * (j * CW + i) + k] = other.data[4 * (j * CW + i) + k];
  const { list } = parcels(cap); for (const r of [0, 1, 2, 3]) { const hit = cell(list, r, 3), want = 79 * (YS[r + 1] - YS[r]); assert.ok(!hit.length || hit[0].open || Math.abs(area(hit[0].at) / want - 1) < 0.02, `row ${r}`); }
});
test('a number with its first digit covered stays blank', () => {
  const clear = parcels(shot(full)).list, k = [0, 1, 3, 4, 6].find(c => cell(clear, 0, c)[0].read().no.length === 4); assert.ok(k !== undefined);
  const cap = shot(full), [x, y] = turn([(XS[k] + XS[k + 1]) / 2, (YS[0] + YS[1]) / 2]); fill(cap, Math.round(x - 11) - X0, Math.round(y) - 6 - Y0, 6, 13, [217, 48, 37]); assert.equal(cell(parcels(cap).list, 0, k)[0].read().no, '');
});
test('the numbers of two neighbours are not joined into one', () => {
  const [x, y] = turn([222, 90]), { list } = parcels(shot(overlay(LINES, [['12', x - 7, y], ['34', x + 7, y]]))), l = under(list, 190, 75).read().no, r = under(list, 250, 75).read().no;
  assert.ok(['', '12'].includes(l) && ['', '34'].includes(r), `${l} | ${r}`);
  const near = parcels(shot(overlay(LINES, [['12', x - 3.5, y], ['34-5', x + 10.5, y]]))).list, n = [under(near, 190, 75).read().no, under(near, 250, 75).read().no]; assert.ok(['', '12'].includes(n[0]) && ['', '34-5'].includes(n[1]), n.join(' | '));
});
test('a last digit that lies on the boundary line: blank, never the number without it', () => {   // found in 三重: 401, its 「1」 on the line to the right, was read as 40
  const c = Math.round(turn([222, 29])[0]) + 0.5, [, y] = turn([222, 29]), upright = [0, 58].map(v => turn([(c - X0 - 90 + v * Math.sin(A)) / Math.cos(A), v]));   // one boundary straight up, between two pixels, where the line and the 「1」 cover each other
  const lines = LINES.slice(0, 5).concat(XS.map(x => [[x, 58], [x, 262]].map(turn)), XS.filter(x => x !== 222).map(x => [[x, 0], [x, 58]].map(turn)), [upright], [LINES.at(-1)]);
  const read = (no, at, big) => parcels(shot(overlay(lines, [[no, at, y]], big), 1.5), 1.5).list.filter(p => P.inRing(c - 30, y + 8, p.at))[0].read().no;
  for (const [no, big, slip] of [['401', true, -0.25], ['401', true, 0], ['371', false, 0.25], ['371', false, 0.5]]) {
    const D = big ? 6 : 5, at = c - D / 2 - 3.4 + slip; assert.ok(['', no].includes(read(no, at, big)), `${no} ${slip}`); assert.equal(read(no.slice(0, 2), at - D / 2, big), no.slice(0, 2), 'without the hidden digit the same place is read');
  }
});
test('a last digit on a boundary line that turns away beside the number: blank, never the number without it', () => {
  for (const [big, bend] of [[false, 9], [true, 13]]) {
    const D = big ? 6 : 5, lines = LINES.slice(), nos = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) { const n = r * 7 + c, up = n % 2 ? 1 : -1, no = ['401', '371', '1241', '221'][n % 4], [x, y] = turn([(XS[c] + XS[c + 1]) / 2 + 8, (YS[r] + YS[r + 1]) / 2]), at = [x, y + up * (bend - 5)]; lines.push([[x, at[1] - up * 42], at], [at, [x + 44, at[1] + up * (n % 3) * 12]]); nos.push([no, x - 1.5 + n / 9 - (no.length - 1) * D / 2, y]); }
    const { list } = parcels(shot(overlay(lines, nos, big))); for (const [no, x, y] of nos) for (const p of list) if (!p.open && P.inRing(x, y, p.at)) assert.ok(['', no].includes(p.read().no), `${no} read as ${p.read().no}`);
  }
});
test('the notice of the site left open: the darkened picture is refused with that reason', () => {
  const cap = shot(full); for (let i = 0; i < cap.data.length; i++) if (i % 4 !== 3) cap.data[i] *= 0.8;
  const { T, list } = parcels(cap); assert.ok(cap.dim); assert.equal(N.refuse(T, list, cap.dim), 'cover'); assert.equal(N.refuse(T, [{ open: true }], false), '', 'a bright picture is never blamed on the notice'); const plain = shot(full); parcels(plain); assert.equal(plain.dim, false); assert.equal(N.refuse(null), 'place'); assert.equal(N.refuse({ k: 2 }), 'small'); assert.equal(N.refuse(T, []), 'lines'); assert.equal(N.refuse(T, [{ open: true }, { open: false }]), '');
  for (const k of ['place', 'small', 'lines', 'cover', 'base', 'island', 'where']) assert.match(page, new RegExp(`\\b${k}: '[^']+。'`), `the page explains ${k}`); assert.match(page, /cover: '[^']*提醒視窗/);
});
test('the red pin of the site over a boundary: the parcels under it stay complete, another cover of that size does not', () => {   // found at 新莊: the two parcels under the pin could not be tapped
  const [px, py] = turn([222, 90]).map(Math.round), no = overlay(LINES, []), see = (red, big = 1) => {   // the pin lies over the map, and a line shows through it: green goes down, red and blue stay
    const cap = shot(no); for (let j = 0; j < 34 * big; j++) for (let i = -10 * big; i < 10 * big; i++) { const v = j / big, r = v < 12 ? 9.7 * Math.min(1, Math.sqrt(Math.max(0, 1 - ((v - 10) / 10.2) ** 2)) + 0.02) : 9.7 * (1 - (v - 12) / 23); if (Math.abs(i / big + 0.5) >= r) continue; const x = px + i, y = py - 17 * big + j, p = 4 * ((y - Y0) * CW + x - X0), a = no[y * BW + x]; for (let c = 0; c < 3; c++) cap.data[p + c] = c === 1 ? red[1] * (1 - 0.6 * a) : red[c]; } return parcels(cap).list; };
  const list = see([238, 94, 102]), a = under(list, 186, 90), b = under(list, 262, 90); assert.notEqual(a, b); assert.ok(!a.open && !b.open, 'complete under the pin'); assert.ok(Math.abs(area(a.at) / (72 * 63) - 1) < 0.03 && Math.abs(area(b.at) / (79 * 63) - 1) < 0.03, `${area(a.at)} ${area(b.at)}`);
  assert.ok(see([40, 60, 110]).filter(p => P.inRing(...turn([186, 90]), p.at)).every(p => p.open), 'a dark thing of the same shape is a cover'); assert.ok(see([238, 94, 102], 2).filter(p => P.inRing(...turn([186, 90]), p.at)).every(p => p.open), 'a red thing twice as large is a cover');
});
test('two numbers in one parcel, seen by only one of the two letter shapes: the warning stays', async () => {
  const M = await load(source.replace('function readFace(S, rings, F) {', 'function readFace(S, rings, F) { return S.say[FACES.indexOf(F)];') + '\nexport { readIn };'), r = (no, base, more = false) => ({ no, more, seen: [{ base }] });
  assert.deepEqual(['no', 'more'].map(k => M.readIn({ say: [r('', 0.85, true), r('371', 0.99)] }, [])[k]), ['371', true]); assert.equal(M.readIn({ say: [r('371', 0.95), r('372', 0.99)] }, []).no, ''); assert.deepEqual(['no', 'more'].map(k => M.readIn({ say: [r('371', 0.95), r('', 0.6)] }, [])[k]), ['371', false]);
});
test('a parcel of 4 m by 4 m that touches no other line: the parcel around it carries a warning', () => {
  const Q = [[498, 212], [514, 212], [514, 228], [498, 228]].map(turn), { list } = parcels(shot(overlay(LINES.concat(Q.map((q, i) => [q, Q[(i + 1) % 4]])), []))), out = under(list, 464, 190); assert.ok(out.open || out.rings.length === 2);
});
test('a parcel inside another one: its number is not given to the one around it, and the hole is kept', () => {
  const Q = [[478, 200], [534, 200], [534, 244], [478, 244]].map(turn), { list } = parcels(shot(overlay(LINES.concat(Q.map((q, i) => [q, Q[(i + 1) % 4]])), [['1374', ...turn([506, 222])]]))), [ox, oy] = turn([464, 190]);
  const out = list.find(p => P.inRing(ox, oy, p.at)), inn = list.filter(p => P.inRing(...turn([506, 236]), p.at)).sort((a, b) => area(a.at) - area(b.at))[0]; assert.ok(out && inn && out !== inn); assert.equal(out.rings.length, 2); assert.deepEqual([out.read().no, out.read().more], ['', false]); assert.equal(inn.read().no, '1374');
});
test('another place, or a picture without the map, is refused', () => {
  const other = shot(full); other.data.reverse(); for (let p = 3; p < other.data.length; p += 4) other.data[p] = 255; assert.equal(N.locate(other, B, 1), null);
  assert.equal(N.locate({ data: new Uint8ClampedArray(CW * CH * 4).fill(255), W: CW, H: CH }, B, 1), null);
});
test('the link opens the public site at this place, and nothing but the free base map is asked for', () => {
  assert.equal(N.siteUrl(120.302, 22.625), 'https://maps.nlsc.gov.tw/go/120.302000/22.625000/19/EMAP/DMAPS');
  const [x, y] = N.toWorld(120.302, 22.625), back = N.toLonLat(x, y); assert.ok(Math.hypot(back[0] - 120.302, back[1] - 22.625) < 1e-9);
  assert.deepEqual([...source.matchAll(/https?:\/\/[^\s'"`$]+/g)].map(m => m[0]).sort(), ['https://maps.nlsc.gov.tw/go/', 'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/']);
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|sendBeacon/, 'the picture never leaves the browser'); assert.match(source, /finally \{ stream\.getTracks\(\)\.forEach\(t => t\.stop\(\)\); \}/, 'sharing stops after one picture');
  assert.match(page, /window\.open\(shot\.siteUrl\(/);
});
test('the page: every county is either open data or brought back, and the picture way is offered in both', () => {
  const all = [...Object.keys(P.COUNTIES), ...Object.keys(P.PLACES)]; assert.equal(all.length, 19); assert.equal(new Set(all).size, 19);
  assert.ok(page.includes(`{ label: '從國土測繪中心帶回' }, ['${Object.keys(P.PLACES).join("', '")}'].map(opt)`)); for (const at of Object.values(P.PLACES)) assert.ok(at[0] > 120 && at[0] < 122 && at[1] > 22 && at[1] < 25.3);
  assert.match(mapSource, /這裡還沒有\$\{c\}的地籍線：先按上面的「① 開地籍圖」/); assert.match(mapSource, /if \(p\.open\) return say\(/); assert.doesNotMatch(mapSource + source + page, /[pqr]\.two\b/, 'two numbers are never a refusal'); assert.match(mapSource, /if \(r\.more\) p\.more = p\.ask = true/);
  const raw = readFileSync(new URL('../a12-v2/site-parcels.html', import.meta.url), 'utf8'), crlf = raw.split('\r\n').length - 1; assert.ok(crlf === 0 || crlf === raw.split('\n').length - 1, 'one kind of line ending');
});
