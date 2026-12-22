// A12-v2 地籍截圖描繪: tracing screenshots of 國土測繪圖資服務雲 (pale 1 px lines, no pink fill, a red pin with a blue label).
// Run: node --test tests/a12-v2-trace.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../a12-v2/site-parcels.html', import.meta.url), 'utf8');
const grab = name => page.match(new RegExp(`^function ${name}\\(.*\\}$`, 'm'))?.[0] || page.match(new RegExp(`^function ${name}\\([^]*?\\n\\}`, 'm'))[0];
const core = page.slice(page.indexOf('const TR = { img'), page.indexOf('// 合併（同描圖程式的 trUnion）'));
const T = new Function(`${['shoelace', 'pointInPoly', 'countHoles'].map(grab).join('\n')}\n${core}\nreturn { TR, trBuildWall, trStart, trClick, pxArea };`)();

// parcel A is the queried one, B its western neighbour (an irregular site along a river)
const A = [[822, 190], [1296, 482], [1300, 500], [1213, 593], [1060, 596], [860, 612], [740, 634], [640, 571]];
const B = [[822, 190], [640, 571], [470, 484], [596, 150], [700, 115]];
const area = P => Math.abs(P.reduce((a, [x, y], i) => { const [u, v] = P[(i + 1) % P.length]; return a + x * v - u * y; }, 0)) / 2;

function draw({ alpha, line = [190, 0, 200], pin = true, open = false, gap = 0 }) {
  const W = 1600, H = 820, data = new Uint8ClampedArray(4 * W * H);
  const put = (x, y, c, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = 4 * (y * W + x); for (let k = 0; k < 3; k++) data[i + k] = data[i + k] * (1 - a) + c[k] * a; };
  const box = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c); };
  for (let i = 0; i < W * H; i++) data.set([245, 245, 243, 255], 4 * i);
  const stroke = (P, c, a, w = 1) => { for (let k = 0; k + 1 < P.length; k++) {   // coverage-based anti-aliasing, w px wide
    const [x1, y1] = P[k], [x2, y2] = P[k + 1], L = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / L, dy = (y2 - y1) / L;
    for (let y = Math.floor(Math.min(y1, y2) - w); y <= Math.max(y1, y2) + w; y++) for (let x = Math.floor(Math.min(x1, x2) - w); x <= Math.max(x1, x2) + w; x++) {
      const t = (x - x1) * dx + (y - y1) * dy; if (t < 0 || t >= L) continue;
      const cover = Math.min(1, w / 2 + 0.5 - Math.abs((x - x1) * dy - (y - y1) * dx)); if (cover > 0) put(x, y, c, cover * a);
    } } };
  stroke([[262, 815], [420, 720], [640, 650], [860, 612], [1060, 596], [1300, 585], [1599, 575]], [163, 204, 235], 1, 20);   // river under the south edge
  stroke([...A, A[0]].slice(open ? 1 : 0), line, alpha); stroke([B[1], B[2], B[3], B[4], B[0]], line, alpha);
  stroke([[740, 634], [420, 720], [262, 812]], line, alpha); stroke([[1300, 500], [1450, 240]], line, alpha); stroke([[1213, 593], [1140, 815]], line, alpha);
  stroke([[1400, 640], [1410, 640], [1410, 800], [1400, 800], [1400, 640]], line, alpha); stroke([[1400, 640], [1213, 593]], line, alpha);   // a 10 px wide strip
  stroke([[880, 60], [1330, 340], [1470, 60]], [80, 72, 190], 1, 3);   // section boundary
  const glyphs = (x, y, n, px, c, halo) => { box(x - 2, y - 2, x + n * px + 1, y + px + 1, halo); for (let k = 0; k < n; k++) for (let r = 0; r < 3; r++) { box(x + k * px + 1, y + 1 + Math.round(r * (px - 3) / 2), x + (k + 1) * px - 2, y + 2 + Math.round(r * (px - 3) / 2), c); box(x + k * px + Math.round(px / 2) - 1, y + 1, x + k * px + Math.round(px / 2), y + px - 2, c); } };
  glyphs(664, 442, 5, 20, [40, 140, 40], [250, 250, 250]);   // the village name hides part of the A/B line
  if (gap) { const [x, y] = [774, 290], L = Math.hypot(182, 381); for (let t = -gap / 2; t <= gap / 2; t += 0.5) for (let w = -4; w <= 4; w++) put(x - 182 / L * t + 381 / L * w, y + 381 / L * t + 182 / L * w, [245, 245, 243]); }   // the A/B line is broken here
  if (pin) {
    for (let y = -26; y <= 0; y++) for (let x = -8; x <= 8; x++) if (y < -10 ? Math.hypot(x, y + 18) <= 8 && Math.hypot(x, y + 18) >= 3 : Math.abs(x) <= -y * 0.6) put(975 + x, 398 + y, [214, 48, 40]);
    glyphs(870, 377, 16, 13, [255, 255, 255], [70, 70, 200]);   // the label is drawn over the pin and cuts it in two
  }
  return { W, H, data };
}
function load(im) {
  const sh = { W: im.W, H: im.H, data: im.data, wall: T.trBuildWall(im.data, im.W, im.H), parcels: [] };
  Object.assign(T.TR, { W: im.W, H: im.H, wall: sh.wall, parcels: [] });
  return { sh, start: T.trStart(sh, im.data) };
}
const close = (poly, P, tol = 0.015) => { assert.ok(poly, 'traced'); const d = T.pxArea(poly) / area(P) - 1; assert.ok(Math.abs(d) < tol, `area off by ${(d * 100).toFixed(2)}%`); };

for (const alpha of [0.3, 0.55, 0.9]) test(`NLSC screenshot, line strength ${alpha}: the pinned parcel is traced on upload, its neighbour with one click`, () => {
  const { sh, start } = load(draw({ alpha }));
  close(start.poly, A); assert.equal(start.holes, 0);
  close(T.trClick(sh, 620, 300).poly, B);
});
test('no pin: nothing is guessed on upload, one click traces the parcel', () => {
  const { sh, start } = load(draw({ alpha: 0.55, pin: false }));
  assert.equal(start.poly, undefined); assert.ok(start.why);
  close(T.trClick(sh, 1100, 420).poly, A);
});
test('lines without colour (a photo of the screen) are still traced', () => {
  const { sh } = load(draw({ alpha: 0.35, line: [60, 60, 70], pin: false }));
  close(T.trClick(sh, 1100, 420).poly, A, 0.025);
});
test('a parcel whose edge is really missing is refused, never filled anyway', () => {
  const { sh, start } = load(draw({ alpha: 0.55, open: true }));
  assert.equal(start.poly, undefined);
  assert.ok(T.trClick(sh, 1100, 420).why);
});
for (const gap of [3, 5, 8, 11]) test(`a ${gap} px break in the line never lets the neighbour in unnoticed`, () => {
  const { start } = load(draw({ alpha: 0.55, gap }));
  close(start.poly, A, 0.02); if (gap > 8) assert.equal(start.leak, true);
});
test('a very narrow parcel is traced itself, not the one next to it', () => {
  const { sh } = load(draw({ alpha: 0.55 }));
  close(T.trClick(sh, 1405, 720).poly, [[1400, 640], [1410, 640], [1410, 800], [1400, 800]], 0.2);
});
