// A12-v2 在地圖上點地號: how each county's answer becomes a parcel, and how picked parcels become one site. Synthetic parcels only, no network.
// Run: node --test tests/a12-v2-map.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const source = read('a12-v2/parcel-map.js'), page = read('a12-v2/site-parcels.html'), form = read('a12-v2/form.html');
const M = await import('data:text/javascript;charset=utf-8,' + encodeURIComponent(source));
const grab = name => page.match(new RegExp(`^(?:async )?function ${name}\\(.*\\}(?: *//.*)?$`, 'm'))?.[0] || page.match(new RegExp(`^(?:async )?function ${name}\\([^]*?\\n\\}`, 'm'))?.[0] || page.match(new RegExp(`^const ${name} = .*$`, 'm'))[0];
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const feature = (attributes, ...rings) => ({ attributes, geometry: { rings: rings.map(r => [...r, r[0]]) } });

test('coordinates: TWD97 and back, within a millimetre, at the corners of Taiwan', () => {
  const [e, n] = M.toTwd97(121, 24); assert.ok(Math.abs(e - 250000) < 1e-6); assert.ok(Math.abs(n - 2655023.124) < 0.01, String(n));
  for (const [lon, lat] of [[120.1, 22.0], [121.9, 25.2], [120.65, 24.16], [119.57, 23.57]]) {
    const [x, y] = M.toTwd97(lon, lat), back = M.toWgs84(x, y), again = M.toTwd97(...back);
    assert.ok(Math.hypot(again[0] - x, again[1] - y) < 0.001, `${lon},${lat}`);
  }
});

const R = box(200000, 2600000, 20, 30), ROWS = {
  臺北市: [{ sect_name: '甲段一小段', land_pnum: '0047', land_snum: '0002', land_no: '00470002', dist_name: '乙區', Shape_Area: 600 }, '甲段一小段', '47-2', 'map'],
  桃園市: [{ section: '0019', sc: '47-2', LANDNO8: '00470002', 'Shape.STArea()': 600 }, '', '47-2', 'map'],
  新竹市: [{ SECNAME: '甲段', SECT: '0001', LAND_NO: '47-2', LANDNO8: '00470002', AREA: 598.5, TNAME: '乙區' }, '甲段', '47-2', 'reg'],
  臺中市: [{ landdesc: '甲段', sectno: '0001', landmon: 47, landchild: 0, zondesc: '乙區', 'Shape.STArea()': 600 }, '甲段', '47', 'map'],
  彰化縣: [{ SECNAME: '甲段', SECT: '0001', LAND_NO: '47', LANDNO8: '00470000', AREA: 598.5, TNAME: '乙區' }, '甲段', '47', 'reg'],
};
test('every county: section, number and area; an area measured from the shape is never called registered', () => {
  assert.deepEqual(Object.keys(M.COUNTIES).sort(), Object.keys(ROWS).sort());
  for (const [county, [attributes, sec, no, kind]] of Object.entries(ROWS)) {
    const p = M.toParcel(feature(attributes, R), county);
    assert.deepEqual([p.sec, p.no, p.areaKind, p.area], [sec, no, kind, kind === 'reg' ? 598.5 : 600], county);
    assert.equal(p.rings[0].length, 4, 'the closing point is dropped');
  }
  assert.ok(page.includes(`const DIRECT = ['${Object.keys(M.COUNTIES).join("', '")}'];`) && page.includes("{ label: '可以直接點' }, DIRECT.map(opt)"), 'the list of counties on the page is the same');
  for (const c of Object.values(M.COUNTIES)) { assert.match(c.url, /^https:\/\//); assert.ok(c.by, 'the source is named on the map'); }
});
test('a parcel without a number or without a shape is not offered; holes are taken off the area', () => {
  assert.equal(M.toParcel(feature({ LAND_NO: '', LANDNO8: null }, R), '彰化縣'), null);
  assert.equal(M.toParcel({ attributes: ROWS.彰化縣[0] }, '彰化縣'), null);
  const p = M.toParcel(feature({ landdesc: '甲段', landmon: 9, landchild: 1 }, box(5, 5, 10, 10).reverse(), box(0, 0, 40, 30)), '臺中市');
  assert.equal(p.area, 1100); assert.equal(p.rings[0][1][0], 40, 'the outer ring comes first');
});
test('the number is written inside its own parcel: L-shaped, U-shaped, and with another parcel in the middle', () => {
  const inside = (p, [x, y]) => p.rings.reduce((c, R) => c !== M.inRing(x, y, R), false);
  for (const rings of [[box(0, 0, 20, 30)], [[[0, 0], [30, 0], [30, 10], [10, 10], [10, 40], [0, 40]]], [[[0, 0], [30, 0], [30, 30], [20, 30], [20, 5], [10, 5], [10, 30], [0, 30]]], [box(0, 0, 40, 30), box(12, 10, 12, 10).reverse()]]) {
    const at = rings.map(R => R.map(q => [q[0] + 250000, q[1] + 2700000])), p = { rings: at }; assert.ok(inside(p, M.labelPoint(p)), JSON.stringify(rings[0]));
  }
  assert.deepEqual(M.labelPoint({ rings: [box(0, 0, 20, 30)] }).map(v => Math.round(v * 1e6) / 1e6), [10, 15]);
  assert.match(source, /if \(!mine && picked\(\)\.some\(x => x\.key === p\.key\)\) return;/, 'a late answer never removes a parcel that the search added meanwhile');
});
test('the search box: coordinates in either order, TWD97, Google Maps links, and section + number', () => {
  const near = (q, lon, lat) => { const { at } = M.parseQuery(q); assert.ok(Math.abs(at[0] - lon) < 1e-4 && Math.abs(at[1] - lat) < 1e-4, q); };
  near('24.8066, 120.9686', 120.9686, 24.8066); near('120.9686，24.8066', 120.9686, 24.8066);
  near('https://www.google.com/maps/place/x/@24.8066,120.9686,17z/data=abc', 120.9686, 24.8066);
  const [e, n] = M.toTwd97(120.9686, 24.8066); near(`E ${e.toFixed(2)} N ${n.toFixed(2)}`, 120.9686, 24.8066);
  near('https://www.google.com/maps/place/x/@24.9000,121.1000,17z/data=!3m1!4b1!4m6!8m2!3d24.8066!4d120.9686', 120.9686, 24.8066);   // the place itself, not the centre of the window
  assert.deepEqual(M.parseQuery('東區甲段 47-2 地號'), { sec: '東區甲段', mother: 47, child: 2, alt: { town: '東區', sec: '甲段' } });
  assert.deepEqual(M.parseQuery('市政段 47'), { sec: '市政段', mother: 47, child: 0 }, 'a section name is not cut at 市');
  assert.deepEqual(M.parseQuery('台中市西屯區市政段 47'), { sec: '西屯區市政段', mother: 47, child: 0, county: '臺中市', alt: { town: '西屯區', sec: '市政段' } });
  assert.deepEqual(M.parseQuery('甲段一小段　４７'), { sec: '甲段一小段', mother: 47, child: 0 } );
  for (const bad of ['', 'abc', '47-2', '1, 2', '中正路 12 號']) assert.equal(M.parseQuery(bad), null, bad);
});
test('a crowded view is asked again in four parts, and a parcel on the seam is drawn once', async () => {
  const at = x => ({ ...feature({ SECNAME: '甲段', SECT: '0001', LANDNO8: `00${10 + x}0000`, AREA: 5, TNAME: '新竹市' }, box(x * 10, 0, 10, 10)) }), asked = [], old = globalThis.fetch;
  globalThis.fetch = async u => { asked.push(new URL(u).searchParams.get('geometry')); const n = asked.length, first = n === 1; return { ok: true, json: async () => ({ features: first ? [at(0)] : [at(0), at(n)], exceededTransferLimit: first }) }; };
  try { const r = await M.parcelsIn('新竹市', [120, 24, 122, 26]); assert.deepEqual(asked, ['120,24,122,26', '120,24,121,25', '121,24,122,25', '120,25,121,26', '121,25,122,26']); assert.deepEqual([r.parcels.length, r.cut], [5, false]); assert.equal(r.parcels[0].town, '', 'the county itself is not a district'); }
  finally { globalThis.fetch = old; }
  assert.equal(M.toParcel(feature({ zondesc: '臺中市南屯區', landdesc: '甲段', landmon: '0371', landchild: '0000' }, R), '臺中市').town, '南屯區');
});
test('the number query follows the field types of the service, and quotes in the text cannot leave the string', () => {
  const text = 'esriFieldTypeString', num = 'esriFieldTypeInteger';
  assert.equal(M.whereFor(M.COUNTIES.新竹市, { sec: "甲'段", mother: 47, child: 2 }, { LANDNO8: text }), "SECNAME LIKE '甲''段%' AND LANDNO8='00470002'");
  assert.equal(M.whereFor(M.COUNTIES.臺中市, { sec: '甲段', mother: 47, child: 2 }, { landmon: num, landchild: num }), "landdesc LIKE '甲段%' AND landmon=47 AND landchild=2");
  assert.match(M.whereFor(M.COUNTIES.臺北市, { sec: '甲段', mother: 47, child: 0 }, {}), /land_pnum IN \('47','0047'\) AND \(land_snum IS NULL OR land_snum IN \('','0','0000'\)\)/);
  assert.equal(M.whereFor(M.COUNTIES.彰化縣, { sec: '甲段', mother: 47, child: 2 }, { LANDNO8: text }), "LANDNO8='00470002'", 'this host refuses section and number in one question');
  assert.match(source, /signal\), county\)\.filter\(p => p\.sec\.startsWith\(q\.sec\)\);/);
  assert.equal(M.whereFor(M.COUNTIES.桃園市, { sec: '甲段', mother: 47, child: 0 }, {}), '');
});

// ---------- picked parcels → one site ----------
const core = page.slice(page.indexOf('function shoelace'), page.indexOf('const TR = { img'));
const SHELL = ['leaveMap', 'recheck', 'askNotes', 'syncMap', 'openRings', 'pickGeo', 'mapIssues', 'fillSec', 'splitPick', 'overlap', 'togglePick', 'fillZone', 'setMode', 'useGeo', 'mapSay', 'mapCounty', 'findOnMap', 'sentKey', 'sendBase', 'carried', 'current'];
function sheet(state = {}) {   // the page's own functions on a synthetic list; what it draws and sends is only counted
  const S = { rows: [], mode: 'map', geo: null, rescale: false, pending: false, picks: [], side: null, last: 'dxf', county: '新竹市', ...state }, log = { cancel: 0, drawn: 0, sent: [] };
  const MAPV = { map: { cancel: () => log.cancel++, fit() {}, redraw() {}, go() {}, cut() {}, whole() {}, sees: () => true, parcels: () => [] }, mod: { COUNTIES: M.COUNTIES, parseQuery: M.parseQuery, splitRing: M.splitRing, zoneAt: async () => '', toWgs84: M.toWgs84, countyAt: async () => ({ county: '', section: '' }) }, say: '', cls: '', found: [], q: '', seq: 0, look: false, wait: 0 };
  const win = { parent: { postMessage: m => log.sent.push(m) } };
  const run = new Function('S', 'MAPV', 'document', 'window', 'location', 'log', `const save = () => {}, render = () => { log.drawn++; }, updateResults = () => {}, keepTyping = () => {}, rebind = () => {}, TR = {}, blockers = () => log.block || [];
${core}\n${page.match(/^const pickName = .*$/m)[0]}\n${page.match(/^const CUT = .*$/m)[0]}\n${page.match(/^const unsure = .*$/m)[0]}\n${page.match(/^const alike = .*$/m)[0]}\n${page.match(/^const seenNos = .*$/m)[0]}\nconst h = (tag, attrs, ...kids) => ({ tag, ...attrs, kids });\n${SHELL.map(grab).join('\n')}\nreturn { ${SHELL.join(', ')} };`)(S, MAPV, { getElementById: id => id === 'chk' ? { scrollIntoView() {} } : null, querySelector: () => null }, win, { origin: 'x' }, log);
  return { S, MAPV, log, ...run };
}
const drawn = rings => Math.abs(rings.reduce((a, R) => a + R.reduce((s, q, i) => { const w = R[(i + 1) % R.length]; return s + (q[0] - R[0][0]) * (w[1] - R[0][1]) - (w[0] - R[0][0]) * (q[1] - R[0][1]); }, 0) / 2, 0));
const pick = (no, ...rings) => ({ key: 'k' + no, county: '臺中市', town: '', sec: '甲段', no, area: drawn(rings), areaKind: 'map', drawn: drawn(rings), rings });
const site = (...picks) => { const t = sheet({ picks }); t.syncMap(); return t.S.geo; };
test('neighbours merge into one outline', () => {
  const g = site(pick('1', box(200000, 2600000, 10, 30)), pick('2', box(200010, 2600000, 12, 30)));
  assert.deepEqual([g.outers, g.holes, g.simple, g.site.length, g.seam], [1, 0, true, 4, 0]); assert.deepEqual(g.offset, [200000, 2600000]);
  assert.equal(site(pick('1', box(0, 0, 10, 30)), pick('2', box(10.002, 0, 12, 30))).outers, 1, 'a rounding difference of 2 mm is not a gap');
});
test('a gap of centimetres is never closed silently: the member confirms it, and only for these parcels', () => {
  for (const gap of [0.02, 0.08]) {
    const t = sheet({ picks: [pick('1', box(0, 0, 10, 100)), pick('2', box(10 + gap, 0, 10, 100))] }); t.syncMap();
    assert.equal(t.S.geo.outers, 2, `${gap} m`); assert.ok(t.S.geo.seam >= gap, `${gap} m is offered`);
    t.S.seamOk = 'k1,k2'; t.syncMap(); assert.deepEqual([t.S.geo.outers, t.S.geo.seam], [1, 0]);
    t.togglePick(pick('3', box(20 + 2 * gap, 0, 10, 100))); assert.ok(t.S.geo.outers > 1, 'another parcel asks again');
  }
  assert.equal(site(pick('1', box(0, 0, 10, 100)), pick('2', box(10.3, 0, 10, 100))).seam, 0, '30 cm is a strip of land, not a seam');
});
test('separate parcels, a corner touch and an unpicked parcel inside are all stopped', () => {
  assert.equal(site(pick('1', box(0, 0, 10, 10)), pick('2', box(20, 0, 10, 10))).outers, 2);
  assert.equal(site(pick('1', box(0, 0, 10, 10)), pick('2', box(10, 10, 10, 10))).simple, false);
  const ring = pick('1', box(0, 0, 40, 30), box(12, 10, 12, 10).reverse());
  assert.equal(site(ring).holes, 1); assert.equal(site(ring, pick('2', box(12, 10, 12, 10))).holes, 0);
  assert.equal(site(ring, pick('2', box(12, 10, 8, 10))).holes, 1, 'only part of the inside was picked, its middle included');
  assert.equal(site(ring, pick('2', box(12, 10, 8, 10)), pick('3', box(20, 10, 4, 10))).holes, 0);
  const big = pick('1', box(0, 0, 120, 120), box(10, 10, 100, 100).reverse());
  assert.ok(site(big, pick('2', [[10, 10], [110, 10], [110, 107], [107, 107], [107, 110], [10, 110]])).holes, 'a corner of 3 x 3 m left out of a hole of 100 x 100 m');
});
// ---------- the map and the other sources keep their own list and site ----------
const lot = (no, x, more = {}) => ({ key: 'k' + no, county: '新竹市', town: '東區', sec: '甲段', no, area: 300, areaKind: 'reg', drawn: 300, rings: [box(x, 0, 10, 30)], ...more });
test('the list on the map comes from the picked parcels, so number and outline cannot differ', () => {
  const t = sheet(); t.togglePick(lot('101', 0)); t.togglePick(lot('102', 10));
  assert.deepEqual(t.S.rows.map(r => [r.sec, r.no, r.area, r.areaKind]), [['甲段', '101', '300', 'reg'], ['甲段', '102', '300', 'reg']]);
  assert.equal(t.S.geo.site.length, 4); assert.deepEqual(t.current().rec.rows.map(r => r.status), ['ok', 'ok']);
  t.togglePick(lot('101', 0)); assert.deepEqual(t.S.rows.map(r => r.no), ['102']); assert.equal(t.S.geo.parcels.length, 1);
  t.togglePick(lot('102', 10)); assert.deepEqual([t.S.rows.length, t.S.geo], [0, null]);
  assert.match(grab('mapRowsCard'), /h\('td', \{\}, p\.from \? inp\('地號', 'num'.*\) : p\.no\)/, 'the number is text; only one that was read from a picture can be corrected');
});
test('brought back from a picture: a number that was not read has to be typed, the same number twice is stopped, and the two kinds of map never mix', () => {
  const brought = (key, no, x) => ({ ...lot(no, x, { areaKind: 'map' }), key, shot: true }), t = sheet();
  t.togglePick(brought('n1', '101', 0)); t.togglePick(brought('n2', '', 10));
  assert.deepEqual(t.S.picks.map(p => p.from), ['nlsc', 'nlsc']); assert.match(t.S.geo.source, /^國土測繪圖資服務雲畫面/); assert.equal(t.S.geo.site.length, 4);
  assert.match(t.mapIssues().join(), /有 1 筆還沒填地號/); assert.match(t.MAPV.say, /地號看不清楚，請在下面的清單填/);
  t.S.picks[1].no = '102'; t.syncMap(); assert.deepEqual(t.mapIssues(), []); assert.equal(t.current().rec.regSum, 600);
  t.togglePick(lot('103', 20)); assert.equal(t.S.picks.length, 2, 'open data is about a metre away from this map'); assert.match(t.MAPV.say, /不能合在一起/);
  const o = sheet(); o.togglePick(lot('103', 20)); o.togglePick(brought('n1', '101', 0)); assert.deepEqual(o.S.picks.map(p => p.no), ['103']);
  const g = sheet(); g.togglePick(brought('n1', '101', 0)); g.togglePick(brought('n2', '102', 10.2)); assert.ok(g.S.geo.seam >= 0.2 && g.S.geo.outers === 2, 'two pictures: the member confirms the gap');
});
test('the number field takes 47-2, 47之2, 0047-0002 and nothing else', () => {
  const set = new Function('p', 'v', `(${/inp\('地號', 'num', \(\) => p\.no, (v => \{.*?\}), '例 47-2'\)/.exec(grab('mapRowsCard'))[1]})(v); return p.no;`);
  for (const [v, want] of [['47-2', '47-2'], ['47之2', '47-2'], ['0047-0002', '47-2'], ['47 地號', '47'], ['47-0', '47'], ['0', ''], ['abc', ''], ['12345', ''], ['', '']]) assert.equal(set({ no: 'x' }, v), want, v);
});
test('switching never mixes: list, site, scale and area kind of both sides come back unchanged', () => {
  const dxf = { source: 'DXF：a.dxf' }, rows = [{ sec: '甲段', no: '101', area: '98', zone: '住宅區' }], t = sheet({ mode: 'dxf', rows, geo: dxf, rescale: true });
  t.setMode('map'); assert.deepEqual([t.S.rows.length, t.S.geo, t.S.rescale, t.S.last], [0, null, false, 'dxf']);
  t.togglePick(lot('101', 0, { areaKind: 'map' })); t.togglePick(lot('101', 0)); assert.equal(t.S.rows.length, 0); t.togglePick(lot('202', 0, { areaKind: 'map' }));
  t.setMode('shot'); assert.equal(t.S.rows, rows); assert.equal(t.S.geo, dxf); assert.equal(t.S.rescale, true);
  t.useGeo({ source: 'DXF：b.dxf' }); t.setMode('pts'); assert.equal(t.S.geo.source, 'DXF：b.dxf', 'between the other tabs nothing is exchanged');
  t.setMode('map'); assert.deepEqual(t.S.rows.map(r => [r.no, r.areaKind]), [['202', 'map']]); assert.match(t.S.geo.source, /縣市地籍圖/); t.setMode('map'); assert.equal(t.S.rows.length, 1);
  const again = sheet(JSON.parse(JSON.stringify(t.S))); again.setMode('dxf'); assert.deepEqual([again.S.rows[0].area, again.S.geo.source], ['98', 'DXF：b.dxf'], 'also after a reload');
});
test('a parcel without a section name asks for one per parcel; a blank never borrows the row above', () => {
  const t = sheet(); t.togglePick(lot('101', 0, { sec: '' })); t.togglePick(lot('102', 10, { sec: '' })); assert.equal(t.mapIssues().length, 2);
  t.S.picks[0].secTyped = '甲段'; t.syncMap(); assert.equal(t.mapIssues().length, 1); assert.match(t.mapIssues()[0], /102 還沒填地段/);
  t.S.picks[1].secTyped = '乙段'; t.syncMap(); assert.deepEqual([t.mapIssues(), t.S.rows.map(r => r.sec)], [[], ['甲段', '乙段']]);
  assert.match(page, /if \(S\.mode === 'map'\) B\.push\(\.\.\.mapIssues\(\)\)/);
});
test('an area typed by the member counts as registered and stays when more parcels are picked', () => {
  const t = sheet(); t.togglePick(lot('101', 0, { areaKind: 'map' })); assert.equal(t.S.rows[0].areaKind, 'map');
  t.S.picks[0].regArea = 299.5; t.togglePick(lot('102', 10)); assert.deepEqual([t.S.rows[0].area, t.S.rows[0].areaKind], ['299.5', 'reg']);
});
test('scaling to the registered area stays while the list is edited, and is asked again for other parcels', () => {
  const t = sheet(); t.togglePick(lot('101', 0)); t.S.rescale = true; t.S.picks[0].zone = '住宅區'; t.syncMap(); assert.equal(t.S.rescale, true); t.togglePick(lot('102', 10)); assert.equal(t.S.rescale, false);
});
test('leaving the map, or changing the county, cancels what is still being looked up', async () => {
  const t = sheet(); t.setMode('dxf'); assert.equal(t.log.cancel, 1); t.togglePick(lot('2', 0)); assert.deepEqual([t.S.picks.length, t.S.geo], [0, null]);
  const u = sheet(); let answer; u.MAPV.mod.findParcel = () => new Promise(ok => { answer = ok; });
  const search = u.findOnMap('甲段 5'); assert.match(u.mapIssues()[0], /還在查詢/); u.leaveMap(); assert.deepEqual(u.mapIssues(), [], 'an old search does not block');
  answer([lot('5', 0)]); await search; assert.equal(u.S.picks.length, 0);
  assert.match(grab('mapPane'), /sel\.addEventListener\('change', \(\) => \{ leaveMap\(\);[^\n]*render\(\);/, 'the old candidates disappear too');
  u.MAPV.wait = 1; assert.match(u.mapIssues()[0], /還在查詢/);
  assert.match(source, /const cancel = \(\) => \{ epoch\+\+; taps\.abort\(\);[^\n]*wait\(left = 0\)/); assert.match(source, /return \{ map, [^\n]*\bcancel, go:/);
});
test('search: one exact match is added, more than one is offered, none is never guessed', async () => {
  const run = async (found, text = '甲段 5') => { const t = sheet(); t.MAPV.mod.findParcel = async (c, q) => found.filter(p => p.sec.startsWith(q.sec)); await t.findOnMap(text); return [t.S.picks.length, t.MAPV.found.length, t.MAPV.look]; };
  assert.deepEqual(await run([lot('5', 0)]), [1, 0, false]); assert.deepEqual(await run([lot('5', 0), lot('5', 50, { key: 'z' })]), [0, 2, false]);
  assert.deepEqual(await run([lot('5', 0, { sec: '甲段一小段' })]), [0, 1, false], 'only the beginning of the name matches'); assert.deepEqual(await run([]), [0, 0, false]);
  assert.deepEqual(await run([lot('5', 0)], '東區甲段 5'), [1, 0, false]); assert.deepEqual(await run([lot('5', 0, { town: '西區' })], '東區甲段 5'), [0, 0, false], 'another district');
});
test('zoning from the county never overwrites what the member typed, and does not redraw another tab', async () => {
  const t = sheet(); let z; t.MAPV.mod.zoneAt = () => new Promise(ok => { z = ok; });
  t.togglePick(lot('1', 0)); t.S.picks[0].zoneTyped = true; t.S.picks[0].zone = ''; z('住宅區'); await null; await null; assert.equal(t.S.picks[0].zone, '');
  t.togglePick(lot('2', 10)); t.setMode('pts'); const n = t.log.drawn; z('商業區'); await new Promise(r => setTimeout(r)); assert.equal(t.log.drawn, n); assert.equal(t.S.rows.length, 0);
  t.setMode('map'); assert.deepEqual(t.S.rows.map(r => r.zone), ['', '商業區']);
});
test('the form is told until this site was handed over; the site of the other side then has to be applied again', () => {
  const t = sheet({ side: { rows: [], geo: { source: 'DXF：a.dxf' }, rescale: false, pending: false } }); t.togglePick(lot('1', 0)); assert.equal(t.S.pending, true);
  t.log.block = ['x']; t.sendBase(); assert.equal(t.log.sent.length, 0); t.log.block = null; t.sendBase();
  assert.deepEqual([t.log.sent.length, t.log.sent[0].type, t.S.pending, t.S.side.pending], [1, 'a12:base', false, true]);
  t.togglePick(lot('2', 10)); assert.equal(t.S.pending, true, 'a change after handing over counts again');
  t.togglePick(lot('1', 0)); t.togglePick(lot('2', 10)); assert.deepEqual([t.S.geo, t.S.pending, !!t.S.sent], [null, true, true], 'removing everything after handing over is a change too');
  assert.match(page, /if \(d\.type === 'a12:base-failed'\) \{ S\.pending = !!S\.geo;/); assert.match(page, /MAPV\.wait \|\| MAPV\.look \|\| \(S\.pending && \(S\.geo \|\| S\.sent\)\) \|\| \(S\.geo && S\.sent && S\.sent !== sentKey\(\)\)/);
  const d = sheet({ mode: 'dxf', rows: [{ sec: '甲段', no: '1', area: '300' }], geo: { source: 'DXF：a.dxf', site: box(0, 0, 10, 30), parcels: [] } }); d.sendBase(); assert.equal(d.S.sent, d.sentKey());
  d.S.rows.push({ sec: '甲段', no: '' }); assert.equal(d.S.sent, d.sentKey(), 'an empty row is not a change'); d.S.rows[0].area = '295'; assert.notEqual(d.S.sent, d.sentKey(), 'an area changed in the list of a DXF has to be applied again');
});
test('two sections of the same name in one county are two parcels', () => {
  const at = (code, x) => M.toParcel(feature({ SECNAME: '甲段', SECT: code, LANDNO8: '00470000', AREA: 600 }, box(x, 0, 20, 30)), '彰化縣').key;
  assert.notEqual(at('0001', 0), at('0002', 0)); assert.notEqual(at('0001', 0), at('0001', 500)); assert.equal(at('0001', 0), at('0001', 0));
});
// a stand-in for Leaflet and for the two public services: enough to load, bring a picture back and tap
async function board(county, features = []) {
  const g = globalThis, old = { window: g.window, HTMLElement: g.HTMLElement, fetch: g.fetch, DOMParser: g.DOMParser }, on = {}, said = [], picks = [], ats = [];
  const LL = (a, b) => { const o = { s: Math.min(a[0], b[0]), n: Math.max(a[0], b[0]), w: Math.min(a[1], b[1]), e: Math.max(a[1], b[1]), getSouth: () => o.s, getNorth: () => o.n, getWest: () => o.w, getEast: () => o.e, getCenter: () => ({ lat: (o.s + o.n) / 2, lng: (o.w + o.e) / 2 }), pad: () => o, contains: q => { const [y, x] = Array.isArray(q) ? q : q.lat === undefined ? [q.s, q.w] : [q.lat, q.lng]; return y >= o.s && y <= o.n && x >= o.w && x <= o.e; } }; return o; };
  const layer = () => ({ addTo() { return this; }, clearLayers() {}, addLayer() {}, remove() { layers.photo = null; } }), layers = { photo: null }; let mid = [22.62, 120.31];
  const map = { on: (k, f) => { on[k] = f; }, getZoom: () => 19, getBounds: () => LL([mid[0] - .001, mid[1] - .001], [mid[0] + .001, mid[1] + .001]), getCenter: () => ({ lat: mid[0], lng: mid[1] }), setView: c => { mid = Array.isArray(c) ? c : [c.lat, c.lng]; }, fitBounds() {}, invalidateSize() {}, attributionControl: { setPrefix() {}, addAttribution() {}, removeAttribution() {} } };
  g.HTMLElement = class { focus() {} }; g.DOMParser = class { parseFromString(t) { return { querySelector: k => ({ textContent: (JSON.parse(t)[k] || '') }) }; } };
  g.window = { L: { map: () => map, tileLayer: layer, layerGroup: layer, featureGroup: layer, polygon: layer, marker: layer, circleMarker: layer, divIcon: () => ({}), control: { layers: layer, scale: layer }, latLngBounds: LL, imageOverlay: () => (layers.photo = layer()) } };
  const env = { county, hold: null }; g.fetch = async u => { if (/TownVillagePointQuery/.test(u)) { if (env.hold) await env.hold; return { ok: !!env.county, status: 503, text: async () => JSON.stringify({ ctyName: env.county, sectName: '乙段' }) }; } return { ok: true, json: async () => ({ features }) }; };
  const m = await M.createMap({ style: {} }, { picked: () => picks, toggle: p => { const i = picks.findIndex(x => x.key === p.key); if (i < 0) picks.push(p); else picks.splice(i, 1); }, say: t => said.push(t), start: [120.31, 22.62], at: c => ats.push(c) });
  const wait = () => new Promise(r => setTimeout(r, 5)), tap = async (lat, lng) => { on.click({ latlng: { lat, lng } }); await wait(); };
  const picture = (at = [22.62, 120.31], no = '12') => { const [x, y] = M.toTwd97(at[1], at[0]); return { url: 'x', bounds: [[at[1] - .0005, at[0] - .0005], [at[1] + .0005, at[0] + .0005]], parcels: [{ rings: [box(x - 5, y - 5, 10, 10)], drawn: 100, open: false, read: () => ({ no }) }] }; };
  return { m, env, map, said, picks, ats, tap, wait, picture, photo: () => layers.photo, move: async at => { mid = at; on.moveend(); await new Promise(r => setTimeout(r, 400)); }, end: () => Object.assign(g, old) };
}
test('where the finger lands decides which map answers, not where the middle of the map is', async () => {
  const lot2 = (lat, lng) => { const [x, y] = M.toTwd97(lng, lat); return feature({ SECNAME: '甲段', SECT: '0001', LANDNO8: '00770000', AREA: 100 }, box(x - 5, y - 5, 10, 10)); };
  const b = await board('彰化縣', [lot2(24.0800, 120.5400), lot2(24.0810, 120.5400)]);
  try {
    await b.move([24.08, 120.54]); assert.equal(await b.m.setShot(b.picture([24.08, 120.54])), '彰化縣');
    await b.tap(24.08, 120.54); assert.equal(b.picks[0].shot, true); assert.deepEqual([b.picks[0].no, b.picks[0].sec, b.picks[0].areaKind], ['12', '乙段', 'map']); b.picks.length = 0;
    await b.tap(24.0803, 120.54); assert.equal(b.picks.length, 0, 'inside the picture, but no whole parcel there'); assert.match(b.said.at(-1), /沒有整筆在帶回的畫面裡/);
    await b.move([24.0806, 120.54]); await b.tap(24.08, 120.54); assert.equal(b.picks[0].shot, true, 'the middle left the picture, the finger is still on it');
  } finally { b.end(); }
});
test('an outlying island, or a county nobody can name, is refused before the map changes', async () => {
  const b = await board('澎湖縣'); try {
    await assert.rejects(b.m.setShot(b.picture()), /island/); assert.equal(b.photo(), null); b.env.county = ''; await assert.rejects(b.m.setShot(b.picture()), /where/); assert.equal(b.photo(), null);
    b.env.county = '高雄市'; assert.equal(await b.m.setShot(b.picture()), '高雄市'); assert.ok(b.photo()); b.env.county = '澎湖縣'; await assert.rejects(b.m.setShot(b.picture()), /island/); assert.ok(b.photo(), 'the picture that was there stays');
  } finally { b.end(); }
  assert.match(page, /island: '[^']*離島/); assert.match(page, /where: '/);
});
test('a picture across a county border: each parcel gets the county it lies in; the county of the picture is never guessed from a box', async () => {
  const b = await board('臺北市'); try {
    await b.move([25.01, 121.515]); assert.equal(await b.m.setShot(b.picture([25.01, 121.515])), '臺北市'); b.env.county = '新北市'; await b.tap(25.01, 121.515); assert.deepEqual([b.picks[0].county, b.picks[0].sec], ['新北市', '乙段']);
    b.env.county = ''; assert.deepEqual(M.boxCounties(121.515, 25.01), ['臺北市']); await assert.rejects(b.m.setShot(b.picture([25.01, 121.515])), /where/);
  } finally { b.end(); }
});
test('taking the picture away also drops the tap that is still being looked up', async () => {
  const b = await board('高雄市'); try {
    await b.move([22.62, 120.31]); await b.m.setShot(b.picture()); let go; b.env.hold = new Promise(r => { go = r; }); await b.tap(22.62, 120.31); b.env.hold = null; const p = b.m.setShot(null); go(); await p; await b.wait(); assert.equal(b.picks.length, 0);
  } finally { b.end(); }
});
test('a county service that never finishes gives up by itself', async () => {
  const old = globalThis.fetch, dom = globalThis.DOMParser; globalThis.DOMParser = class { parseFromString() {} }; globalThis.fetch = async (u, { signal }) => ({ ok: true, text: () => new Promise((ok, no) => signal.addEventListener('abort', () => no(new Error('stopped')))) });
  try { await assert.rejects(M.countyAt(120.31, 22.62, undefined, 30), /stopped/); } finally { globalThis.fetch = old; globalThis.DOMParser = dom; }
});
test('a picture that arrives after the member moved on is dropped', async () => {
  const b = await board('高雄市'); try {
    let go, live = true; b.env.hold = new Promise(r => { go = r; }); const p = b.m.setShot(b.picture(), () => live); live = false; go(); assert.equal(await p, ''); assert.equal(b.photo(), null);
  } finally { b.end(); }
  assert.match(page, /map\.setShot\(got, \(\) => S\.mode === 'map' && my === MAPV\.seq\); if \(!c\) return;/); assert.match(page, /sel\.addEventListener\('change', \(\) => \{ leaveMap\(\);/); assert.match(grab('leaveMap'), /MAPV\.seq\+\+/);
});
test('areas measured from the shape are not listed as registered in the CSV', () => {
  const rec = { rows: [{ sec: '甲段', no: '1', reg: 300, areaKind: 'map', drawn: 300, diff: 0, zone: '', status: 'ok' }], extra: [], regSum: 300, drawnSum: 300, diff: 0 };
  const at = kind => { const poly = box(0, 0, 10, 30), cur = { site: poly, siteA: 300, k: 1, g: { source: 'x' }, parcels: [{ no: '甲段 1', poly }], rec: { ...rec, rows: [{ ...rec.rows[0], areaKind: kind }] } }; return new Function('cur', `${core}\nreturn [checkSvgString(cur, ''), siteJson(cur)];`)(cur); };
  assert.match(at('map')[0], /登記面積待核對/); assert.doesNotMatch(at('map')[0], /登記合計|300\.00 \/ 300\.00/); assert.deepEqual([at('map')[1].totals.regM2, at('map')[1].parcels[0].diffPct, at('map')[1].parcels[0].areaM2], [null, null, 300]);
  assert.match(at(undefined)[0], /登記合計 300\.00/); assert.equal(at(undefined)[1].totals.regM2, 300);
  const line = new Function(`${grab('toCSV')}\nreturn toCSV;`)()(rec, 300).split('\r\n'); assert.equal(line[1], '甲段,1,,300.00,,,登記面積待核對'); assert.equal(line[2], '合計,,,300.00,,,');
});
test('the form keeps an area it already has when the map only measured the shape', () => {
  const at = n => form.indexOf(n), one = n => form.match(new RegExp(`^(?:const|function) ${n}\\b[^]*?(?:\\n\\}|;(?: *//.*)?)$`, 'm'))[0];
  const toForm = new Function(`const siteNo = v => String(v).trim(), siteSimple = () => true, siteArea = () => 100;\n${one('secSame')}\n${form.slice(at('function siteJsonToForm'), form.indexOf('\n}\n', at('function siteJsonToForm')) + 2)}\nreturn siteJsonToForm;`)();
  const json = areaKind => ({ kind: 'autoplan-site', version: 1, site: { pts: [[0, 0], [10, 0], [10, 10]] }, parcels: [{ section: '甲段', number: '1', areaM2: 100, areaKind }] });
  const kept = toForm(json('map'), [{ section: '甲段', number: '1', areaM2: '98' }]); assert.equal(kept.parcels[0].areaM2, '98'); assert.match(kept.info[0], /沿用你原本填的：1（98 m²，地籍圖形是 100 m²）/);
  const fresh = toForm(json('map'), []); assert.equal(fresh.parcels[0].areaM2, '100'); assert.match(fresh.info[0], /不是登記面積/);
  assert.equal(toForm(json('reg'), [{ section: '甲段', number: '1', areaM2: '98' }]).parcels[0].areaM2, '100', 'a registered area does replace it');
});
test('a DXF of another parcel than the list is stopped; a parcel that is only missing in the list is still a remark', () => {
  const stop = (rows, extra, source = 'DXF：a.dxf') => new Function('cur', `const S = { rows: [], mode: 'dxf' }, READ = {}, dupRows = () => [], openAsks = () => [], notMerged = () => [], areaMoved = () => [];\n${grab('blockers')}\nreturn blockers(cur);`)({ g: { source, outers: 1, holes: 0, simple: true, arcs: 0 }, rec: { rows, extra } });
  assert.match(stop([{ no: '101', status: 'missing' }], [{ no: '202' }])[0], /清單有 101，但選的地籍圖是 202/);
  assert.deepEqual(stop([{ no: '101', status: 'ok' }], [{ no: '202' }]), []); assert.deepEqual(stop([{ no: '101', status: 'missing' }], [{ no: '' }]), []); assert.deepEqual(stop([], [{ no: '202' }]), []);
});
test('coordinates pasted but not used yet stay when the source is switched', () => {
  assert.match(grab('ptsPane'), /if \(S\.ptsText\) ta\.value = S\.ptsText;/); assert.match(grab('ptsPane'), /addEventListener\('input', \(\) => \{ S\.ptsText = ta\.value; save\(\); \}\)/); assert.match(grab('ptsPane'), /S\.ptsText = ''; useGeo\(/);
});
test('the map card and the upload card share one page: work in progress survives the switch', () => {
  assert.match(form, /tool\(m\) && tool\(pickMode\) && m !== pickMode[^]*?type: 'a12:mode', mode: m === 'map' \? 'map' : 'file'/);
  assert.match(page, /d\.type === 'a12:mode'[^\n]*while \(READ\.id \|\| shBusy\) await tick\(\);[^\n]*setMode\(d\.mode === 'map' \? 'map' : S\.mode === 'map' \? S\.last : S\.mode\)/);
  assert.match(page, /start'\) === 'file' && S\.mode === 'map'\) setMode\(S\.last\)/);
});
test('the steps for the other counties can be read in the dark and in the light, and what happened is told above the map', () => {
  const css = page.match(/<style>([^]*?)<\/style>/)[1], hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = c => c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const back = css.match(/#nlscBar\.need \{[^}]*background: rgba\((\d+), (\d+), (\d+), ([.\d]+)\)/); assert.ok(back, 'a tint over the page, not a colour of its own'); const tint = back.slice(1, 4).map(Number), a = Number(back[4]);
  for (const [name, block] of [['light', css.match(/:root \{([^]*?)\}/)[1]], ['dark', css.match(/:root\[data-theme="dark"\] \{([^]*?)\}/)[1]]]) {
    const v = k => hex(block.match(new RegExp(`--${k}: (#[0-9a-f]{6})`))[1]), floor = v('surface').map((c, i) => c * (1 - a) + tint[i] * a);
    for (const k of ['ink', 'muted']) { const [p, q] = [lum(v(k)), lum(floor)].sort((x, y) => y - x), ratio = (p + 0.05) / (q + 0.05); assert.ok(ratio >= 4.5, `${name} ${k}: ${ratio.toFixed(2)}`); }
  }
  const pane = grab('mapPane'), msg = pane.indexOf("id: 'mapMsg'"); assert.ok(msg > 0 && pane.indexOf('MAPV.box,', msg) > msg, 'the message comes before the map'); assert.equal(pane.split("id: 'mapMsg'").length, 2);
  assert.match(css, /#mapMsg \{[^}]*min-height/, 'a longer message does not push the map');
});
test('the first line of the panel says why no line is drawn, for every kind of place', () => {
  const head = (need, where, has) => new Function('MAPV', grab('nlscHead') + ' return nlscHead();')({ need, where, has, mod: M });
  assert.match(head(true, '新北市', false), /^新北市的地籍線不會自動出現，要照 ①② 兩步帶回來/); assert.match(head(true, '新北市', true), /換到別的位置/); assert.match(head(true, '澎湖縣', false), /還不能帶回/); assert.match(head(true, '', false), /^這裡的地籍線/); assert.match(head(false, '臺北市', false), /沒有或太舊/);
});
test('a parcel the program is not sure of: orange, and the site cannot be used before the member has looked', async () => {   // found in 新北: a wrong shape was taken without a word
  const t = sheet({ county: '新北市' }), from = (no, x, ask, more) => ({ ...lot(no, x), shot: true, ...(ask ? { ask } : {}), ...(more ? { more } : {}) });
  t.togglePick(from('101', 0)); assert.deepEqual(t.mapIssues(), []); t.togglePick(from('102', 10, true)); assert.match(t.MAPV.say, /邊線看不太清楚.*橘色的框/); assert.equal(t.mapIssues().length, 1); assert.match(t.mapIssues()[0], /橘色的 1 筆，邊線還沒對過/);
  t.togglePick(from('102', 10, true)); assert.deepEqual([t.S.picks.length, t.mapIssues()], [1, []], 'taken out again'); t.togglePick(from('103', 10, true, true)); assert.match(t.MAPV.say, /可能是兩筆連在一起.*切成兩筆/); delete t.S.picks[1].more;
  const notes = q => q.askNotes().filter(Boolean), press = q => notes(q)[0].kids.find(k => k.id === 'askBtn'); t.MAPV.map.sees = p => p.no !== '105'; assert.equal(press(t).kids[0], '橘色的框都對'); assert.match(grab('mapBar'), /\.\.\.askNotes\(\)/);
  press(t).onclick(); assert.deepEqual(t.mapIssues(), []); assert.equal(t.S.pending, true); assert.equal(t.S.geo.parcels.length, 2); assert.equal(notes(t).length, 0);
  t.togglePick(from('105', 20, true)); t.togglePick(from('106', 30, true)); let two = notes(t); assert.equal(two.length, 2); assert.equal(press(t).kids[0], '這張畫面裡橘色的 1 筆都對'); assert.match(two[1].text, /橘色的 1 筆.*那裡的畫面不在這裡/);   // two orange parcels in two pictures: each is confirmed with its own
  press(t).onclick(); assert.deepEqual(t.S.picks.filter(p => p.ask).map(p => p.no), ['105']); t.MAPV.map.sees = () => true; press(t).onclick(); assert.deepEqual(t.mapIssues(), []); t.togglePick(from('105', 20)); t.togglePick(from('106', 30));
  t.togglePick(from('104', 20, true)); assert.equal(t.mapIssues().length, 1, 'the next one asks again');
  const b = await board('新北市');
  try {
    const at = [25.01, 121.515], say = async over => { b.picks.length = 0; const q = b.picture(at); Object.assign(q.parcels[0], over); await b.m.setShot(q); await b.tap(...at); return [b.picks.length, b.said.at(-1), b.picks[0]]; }; await b.move(at);
    let r = await say({ more: true, ask: true, nos: ['959', '960'], read: () => ({ no: '', more: true }) }); assert.deepEqual([r[0], r[2].ask, r[2].more, r[2].no], [1, true, true, '']); r = await say({ open: true }); assert.equal(r[0], 0); assert.match(r[1], /不完整.*地籍截圖描繪/);
    r = await say({ ask: true }); assert.equal(r[0], 1); assert.equal(r[2].ask, true); assert.equal(r[2].no, '12'); r = await say({ read: () => ({ no: '12', more: true }) }); assert.deepEqual([r[0], r[2].ask, r[2].more, r[2].no], [1, true, true, '']);
  } finally { b.end(); }
  assert.match(source, /color = p\.ask \? '#ef7d00' : '#b3261e'/); assert.match(source, /if \(!p\.open\) gLines\.addLayer\([^\n]*p\.ask \? \{ color: '#ef7d00'/);
});
test('a line drawn by two taps cuts one lot into two that share the cut to the millimetre, or cuts nothing', () => {
  const R = box(0, 0, 10, 30), sum = P => P.reduce((a, o) => a + o.area, 0); let q = M.splitRing(R, [0.4, 12], [9.5, 15]); assert.equal(q.length, 2); assert.ok(Math.abs(sum(q) - 300) < 0.02); const key = p => p.join(), a = q[0].ring.map(key), both = q[1].ring.map(key).filter(k => a.includes(k)); assert.equal(both.length, 2);
  q = M.splitRing(R, [-0.6, 12], [10.7, 12]); assert.deepEqual(q.map(o => o.area).sort((x, y) => x - y), [120, 180], 'a tap just outside the lot is fine');
  const U = [[0, 0], [30, 0], [30, 30], [20, 30], [20, 10], [10, 10], [10, 30], [0, 30]]; q = M.splitRing(U, [1, 20], [9, 20]); assert.deepEqual(q.map(o => o.area).sort((x, y) => x - y), [100, 600], 'only the arm that was tapped');
  const notch = [[0, 0], [10, 0], [10, 10], [6, 10], [5, 5], [4, 10], [0, 10]]; for (const T of [[[0, 5], [5, 5]], [[5, 5], [0, 5]], [[0.3, 5.1], [4.6, 5.3]]]) { const a = M.splitRing(notch, ...T).map(o => o.area).sort((x, y) => x - y); assert.ok(Math.abs(a[0] - 22.5) < 0.6 && Math.abs(a[1] - 72.5) < 0.6, `the line ends at the inner corner that was tapped: ${a}`); }
  assert.deepEqual(M.splitRing(box(0, 0, 30, 20), [0, 0], [30, 2]).map(o => o.area).sort((x, y) => x - y), [30, 570], 'a slanted line that starts in a corner');
  assert.equal(M.splitRing(R, [5, 8], [5.5, 14]), null, 'two taps in the middle of the lot are not a line across it');
  for (const [p, s] of [[[-5, -5], [-1, 40]], [[3, 3], [3.05, 3]], [[0.02, -1], [0.02, 31]], [[12, 20], [18, 20]]]) assert.equal(M.splitRing(p[0] === 12 ? U : R, p, s), null, String([p, s]));
});
test('two lots taken as one: told with their numbers, cut with two taps, and each half can be put away', () => {   // these were refused before, so nothing there could be tapped
  const t = sheet({ county: '新北市' }), one = { ...lot('', 0), key: 'n1', no: '', shot: true, ask: true, more: true, nos: ['959', '960'] }, calls = [];
  Object.assign(t.MAPV.map, { sees: () => true, parcels: () => [one], cut: done => { t.done = done; }, swap: (k, ps) => calls.push([k, ps.length, ps.every(p => p.shot)]) }); t.togglePick(one); assert.equal(t.S.picks.length, 1, 'it can be tapped');
  assert.match(t.MAPV.say, /看到 959、960 2 個地號，可能是兩筆連在一起.*切成兩筆/); assert.ok(t.mapIssues().length); const note = () => t.askNotes().filter(Boolean), btn = id => note().flatMap(n => n.kids).find(k => k && k.id === id); assert.match(note()[0].kids[0], /959、960/);
  const R = one.rings[0], xs = R.map(q => q[0]), ys = R.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y = (Math.min(...ys) + Math.max(...ys)) / 2, whole = t.S.picks[0].area; btn('cutBtn').onclick(); t.done([[x0 - 9, y], [x0 - 8, y + 50]]); assert.equal(t.S.picks.length, 1); assert.match(t.MAPV.say, /沒有切開/);
  btn('cutBtn').onclick(); t.done([[x0 + 0.3, y], [x1 - 0.3, y]]); const [a, b] = t.S.picks; assert.equal(t.S.picks.length, 2); assert.ok(Math.abs(a.area + b.area - whole) < 0.05); assert.deepEqual([a.hand, a.ask, a.more, a.no, b.from, a.key !== b.key], [true, true, undefined, '', 'nlsc', true]); assert.deepEqual(calls, [['n1', 2, true]]); assert.equal(t.S.geo.outers, 1); assert.match(t.MAPV.say, /已切成兩筆/);
  btn('askBtn').onclick(); assert.equal(t.S.picks.some(p => p.ask), false); t.recheck(); assert.equal(t.S.picks.some(p => p.ask || p.off), false, 'the next picture shows them as one again: the cut of the member stays');
  t.togglePick({ ...b, shot: true }); assert.equal(t.S.picks.length, 1); t.togglePick(one); assert.equal(t.S.picks.length, 1, 'never on top of its own half'); assert.match(t.MAPV.say, /切開過/); t.togglePick({ ...b, shot: true }); assert.equal(t.S.picks.length, 2, 'the other half comes back'); assert.equal(t.S.picks[1].hand, true);
});
test('after a cut: a wrong cut can be undone, the halves look up their own section, the tool does not stay on', async () => {   // found in review
  const t = sheet({ county: '新北市' }), one = { ...lot('', 0), key: 'n1_2', county: '新北市', sec: '甲段', no: '', shot: true, ask: true, more: true, nos: [], zone: '' }, log = [], R = one.rings[0], xs = R.map(q => q[0]), ys = R.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), y = (y0 + y1) / 2;
  Object.assign(t.MAPV.map, { parcels: () => [one], cut: done => { log.push(done ? 'on' : 'off'); if (done) t.done = done; }, swap: () => {}, whole: k => log.push('whole ' + k) }); t.MAPV.mod.countyAt = async (lon, lat) => ({ county: '新北市', section: M.toTwd97(lon, lat)[1] > y ? '乙段' : '甲段' });
  t.togglePick(one); t.splitPick(t.S.picks[0]); t.done([[x0, y], [x1, y]]); await new Promise(r => setTimeout(r, 20)); const upper = t.S.picks.find(p => p.rings[0].reduce((s, q) => s + q[1], 0) / p.rings[0].length > y), lower = t.S.picks.find(p => p !== upper); assert.deepEqual([upper.sec, lower.sec], ['乙段', '甲段']);
  { const again = { ...upper, sec: '甲段' }; t.S.picks[t.S.picks.indexOf(upper)] = again; await t.fillSec({ ...upper, sec: '甲段' }); assert.equal(again.sec, '乙段', 'put away and tapped again while the answer was on its way'); t.S.picks[t.S.picks.indexOf(again)] = upper; }
  t.splitPick(upper); t.done([[(x0 + x1) / 2, y], [(x0 + x1) / 2, y1]]); assert.equal(t.S.picks.length, 3); const keys = t.S.picks.map(p => p.key).sort(); log.length = 0;
  t.togglePick({ ...lower, shot: true }); assert.ok(!log.some(s => s.startsWith('whole')), 'the rest is still in use'); for (const k of keys.filter(k => k !== lower.key)) t.togglePick({ ...t.S.picks.find(p => p.key === k), shot: true }); assert.deepEqual(log.filter(s => s.startsWith('whole')), [`whole ${upper.key}`, 'whole n1_2'], 'all put away: one piece again'); assert.equal(t.S.picks.length, 0);
  t.togglePick(one); log.length = 0; t.askNotes().filter(Boolean).flatMap(n => n.kids).find(k => k && k.id === 'askBtn').onclick(); assert.deepEqual([log[0], t.S.picks[0].sure, t.S.picks[0].ask], ['off', true, undefined], 'saying yes puts the tool away');
  t.MAPV.map = null; t.togglePick(one); assert.equal(t.S.picks.length, 0, 'a lot can be put away while the map is still loading');
  assert.match(page, /p\.from && p\.rings\.length === 1 \? h\('button', [^\n]*splitPick\(p\); \} \}, '切成兩筆'\)/, 'every lot in the list can be cut, also one that looked clear');
});
test('a newer picture: two numbers in a lot are told, a yes is kept, and a half is never counted twice', () => {   // found in review
  const from = (no, x, wide = 10, more = {}) => ({ key: 'n' + no + x, county: '新北市', town: '', sec: '甲段', no, area: wide * 30, areaKind: 'map', drawn: wide * 30, rings: [box(x, 0, wide, 30)], shot: true, ...more }), t = sheet({ county: '新北市' }), now = []; t.MAPV.map.parcels = () => now;
  t.togglePick(from('101', 0, 20)); now.push(from('', 0, 20, { ask: true, more: true, nos: ['101', '102'] })); t.recheck(); assert.deepEqual([t.S.picks[0].ask, t.S.picks[0].more], [true, '101、102']); assert.ok(t.mapIssues().length, 'not usable before the member says so');
  now.splice(0, 1, from('101', 0, 20)); t.recheck(); assert.equal(t.S.picks[0].ask, true, 'a picture that shows less does not take the question back'); t.askNotes().filter(Boolean).flatMap(n => n.kids).find(k => k && k.id === 'askBtn').onclick(); now.splice(0, 1, from('', 0, 20, { ask: true, more: true, nos: ['101', '102'] })); t.recheck(); assert.equal(t.S.picks[0].ask, undefined, 'asked once, answered once');
  const h = sheet({ county: '新北市' }); h.togglePick({ ...from('1', 0), key: 'n5a', hand: true, ask: true }); h.togglePick(from('2', 9.5, 10.5)); assert.equal(h.S.picks.length, 1); assert.match(h.MAPV.say, /疊到了/); h.togglePick(from('2', 9.9, 10.1)); assert.equal(h.S.picks.length, 2, 'ten centimetres is how two pictures differ');
  const w = { drawn: 3600, rings: [box(0, 0, 60, 60)] }, s = { drawn: 40, rings: [box(59.7, 5, 1, 40)] }; assert.ok(Math.abs(h.overlap(w, s) - 0.3) < 0.01, 'a thin strip beside a large lot'); assert.equal(h.overlap(w, { drawn: 300, rings: [box(60, 0, 10, 30)] }), 0);
  const g = sheet({ county: '新北市' }), face = from('', 0, 20, { key: 'n8', read: () => ({ no: '', more: true }) }); g.MAPV.map.parcels = () => [face]; g.togglePick(from('101', 0, 20)); g.recheck(); assert.deepEqual([g.S.picks[0].ask, g.S.picks[0].more, g.S.picks[0].key], [true, true, 'n8'], 'two numbers seen only when this lot is read; the pick follows the lot of the new picture');
});
test('cutting on the map: two taps go to the cut and pick nothing, leaving the map ends it', async () => {
  const b = await board('新北市');
  try {
    const at = [25.01, 121.515], got = []; await b.move(at); await b.m.setShot(b.picture(at)); b.m.cut(q => got.push(q)); assert.match(b.said.at(-1), /兩端各點一下/); await b.tap(...at); assert.match(b.said.at(-1), /另一端/); assert.equal(got.length, 0); await b.tap(at[0] + 1e-4, at[1]); assert.equal(got.length, 1); assert.equal(got[0].length, 2); assert.deepEqual(got[0][0], M.toTwd97(at[1], at[0])); assert.equal(b.picks.length, 0);
    const P = b.m.parcels(), n = P.length, was = P[0]; b.m.swap(was.key, [{ ...was, key: was.key + 'a' }, { ...was, key: was.key + 'b' }]); assert.deepEqual([P.length, P[0].key, P[1].key], [n + 1, was.key + 'a', was.key + 'b']); b.m.whole(was.key); assert.equal(P.length, n); assert.equal(P[0], was);
    b.m.cut(q => got.push(q)); b.m.cancel(); await b.tap(...at); assert.equal(got.length, 1); assert.equal(b.picks.length, 1, 'an ordinary tap again');
  } finally { b.end(); }
});
test('parcels cut from an older picture, or by an older version, are compared again before the site is used', () => {   // found in review: a draft kept the wrong shape, and one press said yes to a picture that was gone
  const from = (no, x, wide = 10, more = {}) => ({ key: 'n' + no + x, county: '新北市', town: '', sec: '甲段', no, area: wide * 30, areaKind: 'map', drawn: wide * 30, rings: [box(x, 0, wide, 30)], shot: true, ...more }), t = sheet({ county: '新北市' }), now = []; let there = true;
  Object.assign(t.MAPV.map, { sees: () => there, parcels: () => now }); t.togglePick(from('101', 0, 20)); assert.equal(t.S.picks[0].cut, 3); assert.deepEqual(t.mapIssues(), []);
  now.push(from('101', 0), from('102', 10)); t.recheck(); assert.equal(t.S.picks[0].off, true, 'the new picture has two parcels there'); assert.match(t.MAPV.say, /已選的 1 筆和這次的畫面切得不一樣/); assert.match(t.mapIssues()[0], /請移除再重新點/); assert.equal(t.askNotes().filter(Boolean).length, 0, 'no button says yes to it');
  now.splice(0, 2, from('101', 0, 20)); t.recheck(); assert.deepEqual([t.S.picks[0].ask, t.S.picks[0].off, t.mapIssues()], [undefined, undefined, []], 'the same shape, and clear'); now[0].ask = true; t.recheck(); assert.equal(t.S.picks[0].ask, undefined, 'already confirmed'); now[0].open = true; t.recheck(); assert.deepEqual([t.S.picks[0].ask, t.S.picks[0].off], [true, undefined], 'covered this time: only asked'); now[0].open = false; t.recheck(); assert.equal(t.S.picks[0].off, undefined);
  now.splice(0, 1, { ...from('101', 0), rings: [box(2.5, -5, 15, 40)], drawn: 600 }); t.recheck(); assert.equal(t.S.picks[0].off, true, 'the same middle and the same area, another shape'); delete t.S.picks[0].off;
  delete t.S.picks[0].ask; there = false; t.recheck(); assert.equal(t.S.picks[0].ask, undefined, 'another place: nothing to compare with');
  const draft = page.match(/^try \{ const s = JSON\.parse\(localStorage.*$/m)[0], open = picks => new Function('localStorage', 'KEY', 'CUT', `let S = { rows: [], mode: 'dxf', picks: [] };\n${draft}\nreturn S;`)({ getItem: () => JSON.stringify({ rows: [], mode: 'map', picks }) }, 'k', 3);
  const old = open([{ no: '1', from: 'nlsc' }, { no: '2', from: 'nlsc', cut: 3 }, { no: '3' }]); assert.deepEqual(old.picks.map(p => !!p.ask), [true, false, false]); assert.equal(old.pending, true); assert.equal(open([{ no: '3' }]).pending, undefined);
  assert.match(page, /mapCounty\(c\); if \(S\.picks\.some\(p => p\.from\)\) recheck\(\);/); assert.match(page, /MAPV\.map\.setShot\(null\); paintNlsc\(\); updateMapBar\(\);/); assert.match(grab('tellForm'), /\|\| unsure\(\) \|\|/, 'the form around it waits too');
  assert.match(page, /id: 'dxfBtn', disabled: unsure\(\) \? true : null, onclick: \(\) => \{ if \(unsure\(\)\) return;/);
});
test('wiring: the first card opens the map, areas from the shape are flagged, and the public pages do not name hosts', () => {
  assert.match(form, /way\('wayMap', MAP_WAY,[^\n]*pickMode === 'map'\)/); assert.match(form, /start: pickMode === 'map' \? 'map' : 'file'/); assert.doesNotMatch(form, /mapReady/);
  assert.match(form, /面積是由地籍圖形算出的，不是登記面積/); assert.match(page, /面積由地籍圖形算出，不是登記面積/);
  assert.match(source, /preventScroll: true/);
  assert.match(page, /@media \(max-width: 480px\) \{ \.seg \{ display: grid;/); assert.match(form, /iframe\.tool \{ scroll-margin-top[^]*?@media \(max-width: 480px\) \{[^\n]*iframe\.tool \{ width: calc\(100% \+ 20px\)/);   // on a phone the map keeps most of the width
  const v = /import\('\.\/parcel-map\.js\?v=([^']+)'\)/.exec(page)[1]; assert.match(form, new RegExp(`v: '${v}'`)); assert.match(read('app.js'), new RegExp(v));
  assert.match(read('vite.config.ts'), /'a10-site'/, 'Leaflet ships with the site');
});
