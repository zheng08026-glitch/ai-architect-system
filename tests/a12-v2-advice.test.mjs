// A12-v2 填寫規則 (a12-v2/advice.js). Run: node --test tests/a12-v2-advice.test.mjs
// The expected values follow the calculation host (autoplan edges.survey_check, land.compute, parking.tiered, basement.plan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../a12-v2/advice.js';

const { review, explain, suggestions, surveyBad, basementFit } = globalThis.A12Advice;
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const ROAD = { kind: '主要面前道路', roadWidthM: 15, groundM: 3, basement: { setbackM: 1 } }, SIDE = { kind: '鄰地境界線', groundM: 3, basement: { setbackM: 1 } };
const SAID = { arcade: 'none', front: 3, rear: 'none', side: 'none', all: 'none' };
const site = (over = {}) => ({ site: { polygon: [[0, 0], [36, 0], [36, 44], [0, 44]] }, edges: [ROAD, SIDE, SIDE, SIDE].map(e => ({ ...e })),
  land: { parcels: [{ number: '1', areaM2: 1584, coverageRatio: 0.6, floorAreaRatio: 2.1 }], capRatio: 1.5 }, setbackSurvey: { ...SAID }, ...over });
const ids = (spec, level) => review(spec).filter(x => !level || x.level === level).map(x => x.id);
const only = (spec, id) => { const f = review(spec).filter(x => x.id === id && x.level !== 'note'); assert.equal(f.length, 1, JSON.stringify(review(spec))); return f[0]; };

test('a site filled in properly says nothing', () => assert.deepEqual(review(site()), []));

test('setback answers against the edges: which answer, which edges, and both ways to repair it', () => {
  const s = site(); s.setbackSurvey.front = 'none';
  const x = only(s, 'S0a');
  assert.equal(x.level, 'conflict');
  assert.match(x.why, /前院退縮答「沒有」.*邊 0 的 1F 退縮填 3 m/);
  assert.deepEqual(x.fixes.map(f => f.set), [[{ survey: 'front', value: 3 }], [{ edge: 0, key: 'groundM', value: 0 }]]);
});
test('各向退縮 counts for the front too, as on the host', () => {
  assert.deepEqual(surveyBad(site({ setbackSurvey: { ...SAID, front: 'none', all: 3 } })), []);
  assert.deepEqual(surveyBad(site({ setbackSurvey: { ...SAID, front: 2, all: 3 } })), []);
  assert.equal(surveyBad(site({ setbackSurvey: { ...SAID, front: 3, all: 5 } })).length, 1);
  assert.deepEqual(surveyBad(site({ setbackSurvey: { ...SAID, front: { m: 3, where: '南側' } } })), []);
});
test('every repair that is offered really ends the conflict; when none can, it says what to change', () => {
  const values = ['none', 1.5, 3, 3.64, undefined];
  for (const arcade of values) for (const front of values) for (const all of values) for (const g of [0, 3, 3.64]) for (const arc of [false, true]) {
    const s = site({ setbackSurvey: { arcade, front, rear: 'none', side: 'none', all } });
    Object.assign(s.edges[0], { groundM: g, arcade: arc, upperM: 0 }); Object.assign(s.edges[1], { kind: '主要面前道路', groundM: 3 });
    const x = review(s).find(i => i.id === 'S0a' && /問卷和/.test(i.title));
    assert.equal(Boolean(x), surveyBad(s).length > 0);
    if (!x) continue;
    for (const f of x.fixes) { const t = structuredClone(s); for (const c of f.set) if (c.survey) t.setbackSurvey[c.survey] = c.value; else t.edges[c.edge][c.key] = c.value; assert.deepEqual(surveyBad(t), [], f.label); }
    if (!x.fixes.length) assert.match(x.why, /種類改成「面前道路」/);
  }
});

test('percentages typed as a fraction are recognised and offered as percent', () => {
  const s = site(); s.land.parcels[0].floorAreaRatio = 0.021; s.land.parcels[0].coverageRatio = 0.006;
  const f = review(s).filter(x => x.id === 'L1');
  assert.deepEqual(f.map(x => x.fixes[0].label), ['改成 60%', '改成 210%']);
  assert.ok(Math.abs(f[1].fixes[0].set[0].value - 2.1) < 1e-9);
});
test('what the host refuses is stopped before sending', () => {
  const stop = (change, id, text) => { const s = site(); change(s); const x = review(s).find(i => i.level === 'stop'); assert.ok(x, text); assert.equal(x.id, id, text); assert.match(x.title, new RegExp(text)); assert.ok(x.why && x.target); };
  stop(s => { s.land.parcels.push({ ...s.land.parcels[0] }); }, 'L1', '重複');
  stop(s => { s.land.parcels[0].floorAreaRatio = 21; }, 'L1', '容積率');
  stop(s => { s.land.parcels[0].excavationRatio = 1.2; }, 'L5', '開挖率');
  stop(s => { s.land.capRatio = 0.5; }, 'L3', '上限倍率');
  stop(s => { s.edges[1].groundM = 300; }, 'S0', '1F 退縮');
  stop(s => { s.edges.forEach(e => { e.groundM = 30; }); s.setbackSurvey.front = 30; }, 'S0', '扣完沒有地方可以蓋');
  stop(s => { s.parking = { carTiers: [{ uptoM2: 2000, perM2: 150 }] }; }, 'P1', '最後一級');
  stop(s => { s.parking = { carTiers: [{ uptoM2: 2000, perM2: 150 }, { uptoM2: 1000, perM2: 200 }, { uptoM2: null, perM2: 250 }] }; }, 'P1', '沒有比前一級大');
  stop(s => { s.basement = { layout: 'helix' }; }, 'P1', '車道進出邊');
  stop(s => { s.basement = { entryEdge: 2 }; }, 'P1', '不是道路');
  stop(s => { s.basement = { layout: 'ring', entryEdge: 0, b1Use: 'cars' }; }, 'P1', 'B1 只能放機車');
  stop(s => { s.basement = { groundRaiseM: 2 }; }, 'P1', '1F 抬高');
  stop(s => { s.site.polygon = s.site.polygon.map(([x, y]) => [x * 1000, y * 1000]); }, 'S0', '超過 250 m');
});
test('entries that contradict each other', () => {
  const s = site(); s.land.parcels[0].allowedUses = ['辦公室', '店鋪'];
  assert.deepEqual(only(s, 'L4').fixes[0].set[0].value, ['辦公室', '店鋪', '辦公']);
  s.land.parcels[0].allowedUses = ['住宅']; assert.deepEqual(only(s, 'L4').fixes, []);   // the law decides, not a button
  const a = site(); a.edges[1].arcade = true; a.edges[1].upperM = 0; assert.match(only(a, 'S0a').title, /不是道路，卻勾了騎樓/);
  const t = site(); t.tower = { coreTemplate: 'helixSplit' }; assert.match(only(t, 'H2').title, /只能配螺旋坡道/);
  const r = site(); r.basement = { groundRaiseM: 1.5 }; assert.equal(only(r, 'P4').fixes[0].set[0].value, 1.2);   // two ramps above each other keep 2.1 m
  const h = site(); h.land.parcels[0].maxHeightM = 5; assert.match(only(h, 'E5').title, /連一層都蓋不了/);
});
test('questions that were not answered are a reminder, not a block', () => assert.deepEqual(ids(site({ setbackSurvey: {} })), ['S0a']) || assert.deepEqual(ids(site({ setbackSurvey: {} }), 'note'), ['S0a']));

// a slanted site: along its longest main road the ramp and its two aisles do not fit (made up, checked with the host's own program)
const SLANT = [[65, 21], [44, 42], [14, 39], [1, 35], [21, 0]];
const slant = (basement = {}) => site({ site: { polygon: SLANT }, basement, edges: [ROAD, ROAD, ROAD, SIDE, SIDE].map(e => ({ ...e })), land: { parcels: [{ number: '1', areaM2: 1545.5, coverageRatio: 0.6, floorAreaRatio: 2.1 }], capRatio: 1.5 } });
test('a basement that cannot hold the ramp is told before sending, with sizes and directions that fit', () => {
  const x = only(slant(), 'P1');
  assert.equal(x.level, 'conflict'); assert.match(x.why, /照邊 1.*大約 [\d.]+ × [\d.]+ m.*至少要約 16\.5 × [\d.]+ m/);
  const f = x.fixes.find(i => i.set[0].kv === 'basement.orientEdge'); assert.equal(f.set[0].value, 4);   // the host works out a full building with 邊 4 (autoplan tests/test_advise.py)
  assert.deepEqual(ids(slant({ orientEdge: f.set[0].value })), []);
});
test('the ramp length follows the host: 1/8 with motorcycles, shorter when 1F is raised or B1 holds cars', () => {
  const L = b => basementFit(site({ basement: b }), { strict: true }).L;
  assert.ok(Math.abs(L({}) - 25.6) < 1e-9); assert.ok(Math.abs(L({ groundRaiseM: 1.2 }) - 24) < 1e-9); assert.ok(Math.abs(L({ b1Use: 'cars' }) - 23) < 1e-9);
});

test('results: each failed item gets a reason, what to change and where; system checks are not blamed on the member', () => {
  const s = site(); s.setbackSurvey.front = 'none';
  const out = explain([{ id: 'S0a', status: 'FAIL', detail: '…和各邊設定不一致：邊 0 前院應為 0 m' }, { id: 'P1', status: 'FAIL', detail: '停車級距只填到 2000 m²，面積 1 超出' }, { id: 'O1', status: 'FAIL', detail: '讀取失敗' },
    { id: 'ZZ', name: '新的檢查', status: 'FAIL', detail: '原因' }, { id: 'L3', status: 'WARN' }], s);
  assert.deepEqual(out.map(x => x.id), ['S0a', 'P1', 'O1', 'ZZ']);
  assert.equal(out[0].fixes.length, 2); assert.match(out[1].how, /留空白/); assert.match(out[2].how, /不是你填錯/); assert.equal(out[3].title, '新的檢查');
  for (const x of out) assert.ok(x.title && x.why && x.how && x.go.length, x.id);
  assert.equal(explain([{ id: 'P1', status: 'FAIL', detail: '地下室排不下繞行車道（…）' }], null)[0].go[0].target, 'kv-basement_orientEdge');   // also without the answers
});
test('every field a rule points to exists in the form', () => {
  const form = read('a12-v2/form.html'), code = read('a12-v2/advice.js'), schema = JSON.parse(/<script[^>]*id="schema"[^>]*>([^]*?)<\/script>/.exec(form)[1]);
  const kv = Object.values(schema.kv).flat(), known = new Set(kv.map(f => f.path.replace(/\./g, '_')));
  for (const [, id] of code.matchAll(/'kv-([\w.]+)'/g)) if (id) assert.ok(known.has(id), id);
  for (const [, path] of code.matchAll(/(?:kv: |kvId\()'([\w.]+)'/g)) assert.ok(path.endsWith('.') || known.has(path.replace(/\./g, '_')), path);
  const templates = Object.fromEntries(kv.find(f => f.path === 'tower.coreTemplate').options.filter(o => o[1]).map(([a, b]) => [b, a]));
  for (const [id, name] of Object.entries(templates)) assert.ok(code.includes(`${id}: '${name}'`), id);
});
test('settings the host has tried out are read back exactly', () => {
  const [a, b] = suggestions([{ id: 'G1', detail: '程式試了 12 種組合，都沒有比較好。' }, { id: 'G2', detail: '坡道型式：直線坡道（預設）；平面方向邊：邊 5；核心範本：案例 A（陽台在長邊）；1F 抬高：1.5 m；地下室退縮：每邊最多 1 m（先確認當地規定允許） → 試算結果：地下 3 層' }]);
  assert.equal(a.ok, false);
  assert.deepEqual(b.set, [{ kv: 'basement.layout', value: null }, { kv: 'basement.orientEdge', value: 5 }, { kv: 'tower.coreTemplate', value: 'caseA' }, { kv: 'basement.groundRaiseM', value: 1.5 }, { basementMax: 1 }]);
  assert.equal(b.items.length, 5); assert.equal(b.legal, true);
});
test('once the host has tried settings out, the page does not offer its own estimate beside them, and the clean one comes first', () => {
  const p1 = { id: 'P1', status: 'FAIL', detail: '地下室排不下繞行車道（…）' }, g = (id, end) => ({ id, status: 'INFO', detail: `平面方向邊：邊 3 → 試算結果：地下 2 層，${end}` });
  assert.ok(explain([p1], slant())[0].fixes.length);
  assert.deepEqual(explain([p1, g('G1', '沒有排法上的不合格')], slant())[0].fixes, []);
  const none = slant({}); none.site.polygon = SLANT.map(([x, y]) => [x * 0.7, y * 0.7]);   // too small: the page has no way out of its own here
  assert.match(only(none, 'P1').why, /照樣送出/);
  const after = explain([p1, g('G1', '沒有排法上的不合格')], none)[0]; assert.doesNotMatch(after.why, /照樣送出|估不到/); assert.match(after.how, /程式試算過/);
  assert.deepEqual(suggestions([g('G1', '還有 1 項不合格'), g('G2', '沒有排法上的不合格')]).map(x => x.legal), [true, false]);
});
test('applying one tried setting after another never mixes them', () => {
  const set = globalThis.A12Advice.fromRun(slant({ groundRaiseM: 0.5 }), [{ kv: 'basement.orientEdge', value: 3 }]), last = path => set.filter(c => c.kv === path).pop().value;
  assert.equal(last('basement.orientEdge'), 3); assert.equal(last('basement.groundRaiseM'), 0.5); assert.equal(last('tower.coreTemplate'), null);
  assert.equal(set.filter(c => c.key === 'basement' && c.value.setbackM === 1).length, 5);
});
test('wiring: form and results use the same rules file, and it is not possible to send past a conflict unseen', () => {
  const form = read('a12-v2/form.html'), embedded = read('a12-v2/embedded.js');
  const v = /advice\.js\?v=([\w-]+)/.exec(form)[1]; assert.equal(/advice\.js\?v=([\w-]+)/.exec(embedded)[1], v);
  assert.match(form, /if \(lastSpec && warns\.length && sendKey !== warnKey\(warns\)\)/);
  assert.match(embedded, /if \(version !== session\) return;   \/\/ never hand one member's site/);
});

test('臨路雙坡道: no entrance edge needed, says how the ramps get shorter, and checks the exit edge', () => {
  const dual = (over = {}) => { const s = site(); s.basement = { layout: 'dualRamp', ...over }; return s; };
  assert.deepEqual(review(dual({ groundRaiseM: 1.5 })), []);   // 進出口都可以留空白
  const [note] = review(dual());
  assert.equal(note.level, 'note');
  assert.match(note.why, /每條要 17 m；抬高到 1\.5 m 只要 14 m/);   // 下 2.5 m：8 + 1.5 × 6；下 2.0 m：8 + 1 × 6
  assert.deepEqual(note.fixes[0].set, [{ kv: 'basement.groundRaiseM', value: 1.5 }]);
  assert.match(review(dual({ b1Use: 'motorcycles' }))[0].why, /每條要 20 m；抬高到 1\.5 m 只要 16 m/);   // 停機車：全段 1/8
  const x = only(dual({ groundRaiseM: 1.5, exitEdge: 2 }), 'P1');
  assert.equal(x.level, 'stop'); assert.match(x.title, /出口邊.*不是道路/); assert.deepEqual(x.fixes[0].set, [{ kv: 'basement.exitEdge', value: null }]);
  assert.match(only(dual({ groundRaiseM: 1.5, entryEdge: 2 }), 'P1').fixes[0].label, /空白/);
  const other = site(); other.basement = { exitEdge: 0 };
  assert.equal(review(other).find(i => /出口邊/.test(i.title)).level, 'note');
  assert.equal(review({ ...dual({ groundRaiseM: 1.5 }), tower: { coreTemplate: 'vestibule' } })[0].level, 'note');
  assert.deepEqual(review({ ...dual({ groundRaiseM: 1.5 }), tower: { coreTemplate: 'rearCentre' } }), []);
  const lone = only({ ...site(), tower: { coreTemplate: 'rearCentre' } }, 'P1');   // 後側正中核心只能配臨路雙坡道
  assert.equal(lone.level, 'stop'); assert.deepEqual(lone.fixes.map(x => x.set[0]), [{ kv: 'basement.layout', value: 'dualRamp' }, { kv: 'tower.coreTemplate', value: null }]);
});
test('臨路雙坡道 stops above the size the host can finish in time, and the offered repair clears it', () => {
  const big = (w, d, basement = {}, more = {}) => { const s = site(more); s.site.polygon = [[0, 0], [w, 0], [w, d], [0, d]]; s.land.parcels[0].areaM2 = w * d; s.basement = { layout: 'dualRamp', groundRaiseM: 1.5, ...basement }; return s; };
  const stops = spec => review(spec).filter(x => x.level === 'stop');
  assert.deepEqual(stops(big(80, 50)), []);                        // 剛好在上限
  const x = stops(big(80, 51)); assert.equal(x.length, 1);
  assert.match(x[0].title, /超過 4,000 m²/); assert.match(x[0].why, /約 4,080 m².*時限內算不完/); assert.equal(x[0].target, 'kv-basement_layout');
  const turned = big(80, 51); turned.site.polygon.reverse(); assert.equal(stops(turned).length, 1);   // 順時針畫的也一樣
  assert.deepEqual(stops(big(80, 51, { layout: null, groundRaiseM: 1 })), []);      // 別的坡道型式不受影響
  for (const tower of [{}, { coreTemplate: 'rearCentre' }]) for (const groundRaiseM of [1, 1.5]) {   // 照按鈕改完，不會又冒出別的錯
    const s = big(80, 51, { groundRaiseM }, { tower: { ...tower } }), fix = stops(s)[0].fixes[0];
    for (const c of fix.set) { const [k, p] = c.kv.split('.'); (s[k] ||= {})[p] = c.value; }
    assert.deepEqual(review(s).filter(y => y.level === 'stop' || y.id === 'P4'), [], fix.label);
    assert.equal(/自動/.test(fix.label), Boolean(tower.coreTemplate)); assert.equal(/1F 抬高/.test(fix.label), groundRaiseM > 1.2);
  }
  const lone = (w, d) => stops(big(w, d, { layout: null, groundRaiseM: 1 }, { tower: { coreTemplate: 'rearCentre' } }))[0].fixes.map(f => f.set[0].value);
  assert.deepEqual(lone(80, 50), ['dualRamp', null]); assert.deepEqual(lone(80, 51), [null]);   // 太大就不建議改成臨路雙坡道，免得按了又被擋
  const form = read('a12-v2/form.html'), rules = read('a12-v2/advice.js');   // 說明和規則同一個數字
  assert.match(form, /臨路雙坡道目前限基地 4,000 m² 以內/); assert.match(rules, /DUAL_MAX_M2 = 4000;/); assert.equal(rules.match(/目前限基地 4,000 m² 以內/g).length, 2);
});
test('臨路雙坡道: every failure says where to change, and the raise advice is not the straight-ramp one', () => {
  const spec = { ...site(), basement: { layout: 'dualRamp', groundRaiseM: 1.5 } };
  const why = (id, detail = 'x') => explain([{ id, name: id, status: 'FAIL', detail }], spec)[0];
  for (const id of ['P2', 'P4', 'P5', 'D1', 'D2', 'D3', 'D4', 'H8', 'T2']) { const x = why(id); assert.ok(x.title && x.how && x.go.length, id); assert.doesNotMatch(x.how, /還沒有對應的說明/); }
  assert.match(why('P4').how, /抬高到 1\.5 m/);
  assert.match(explain([{ id: 'P4', status: 'FAIL', detail: 'x' }], site())[0].how, /不要超過 1\.2 m/);   // 直線坡道照舊
  assert.match(why('P1', '臨路雙坡道排法：臨路側放不下兩條 18.2 m 長的坡道（各下 2.70 m；要在 1F 退縮線以內…）。坡道可以縮短的改法：1F 抬高到 1.5 m').title, /放不下一進一出兩條坡道/);
  assert.match(why('P1', '臨路雙坡道排法：地下室放不下前車道、核心和核心後方的弧形坡道（約需寬 22 m、從主要道路側 1F 退縮線往內 28 m）').title, /放不下繞核心的車道/);
  assert.match(why('P1', '臨路雙坡道排法：2F 以上退縮線內放不下後側正中的核心和八條柱線。核心範本留空白，程式會改用案例 A 核心').how, /改「自動」/);
  assert.match(why('P1', '核心範本「後側正中」只能配「臨路雙坡道」：坡道型式改選…').title, /只能配臨路雙坡道/);
  assert.match(why('H4', '地上 12 層，超過 10 層要設緊急昇降機，這個核心加不進去：核心範本改「案例 A」或留空白').how + why('H4', '需 2 座（10 層以上…），核心有 1 座，B2 到最上層同一個井；機間（兼梯廳）2F 以上 22.5 m²').how, /改「自動」.*1,500 m²/s);
  assert.match(why('H4', '需 1 座…；機間（兼梯廳）2F 以上 22.5 m²；1F 找不到門外通道寬 4 m 以上的出口').how, /4 m 寬的通道/);
  assert.match(why('H2', '範本「後側正中（兩座特別安全梯＋緊急昇降機）」：…問題：地下第二座樓梯旁邊沒有排煙室').how, /地下 3 層以下.*50 m 以上.*排煙室.*地下改成 2 層/);
  assert.match(why('T2', '總樓地板…÷ 空地…＝15.6，上限 15').how, /商業區 30、其他 15/); assert.match(why('S1', '塔樓柱 18 支…；問題：①D 柱在車道或坡道上').title, /直通最底層/);
  assert.doesNotMatch(why('H4', '緊急昇降機間 9.8 m²').title, /10 層/);   // 別的核心照舊
  assert.match(why('P1', '指定的車道出口邊 2（鄰地境界線）不是道路').title, /出口邊/);
  assert.match(why('P1', '環狀車道排法放不下').how, /臨路雙坡道/);
  // 2027-01-02：主機把每一種核心的原因、差多少、怎麼改都寫在說明裡
  const short = why('H2', '範本「案例 A（陽台在長邊、電梯 2×2）」：…；每座樓梯間＋排煙空間至少 15.5 m² ＜ 15 層以上居室面積 3%（21.9 m²）；面積不夠：特別安全梯A 15.5 m²（少 6.3 m²）。改法一：「高度上限」填 59.5 m，最多 14 層');
  assert.match(short.title, /面積不夠/); assert.match(short.how, /高度上限/); assert.equal(short.go[0].target, 'parcel0-maxHeightM'); assert.match(short.why, /少 6\.3 m²/);
  const both = why('E5', '地上排不出任何樓層：1F 退縮線、建蔽率內排不出照基地形狀的樓板。改法：程式試過，建蔽率要 45% 左右 1F 才排得出來（現在 30.0%）…。另一種核心「案例 A」也試過，不能用：標準層放不下核心…');
  assert.match(both.title, /兩種核心都排不下/); assert.doesNotMatch(both.how, /25 層/);
  assert.match(why('E5', '地上排不出任何樓層：高度或層數上限低於一層').how, /高度上限有沒有填錯/);   // 其他原因照舊
  assert.match(why('P1', '臨路雙坡道排法：地下室放不下前車道、核心和核心後方的弧形坡道（…）。改法：縮小地下室退縮…。另一種核心（柱子由最上層直通最底層）也試過：地下室放不下核心和弧形坡道').title, /放不下繞核心的車道/);
});
test('the form offers 臨路雙坡道 with its exit edge', () => {
  const schema = JSON.parse(/<script type="application\/json" id="schema">(.*?)<\/script>/s.exec(read('a12-v2/form.html'))[1]);
  const kv = Object.values(schema.kv).flat();
  assert.ok(kv.find(f => f.path === 'basement.layout').options.some(o => o[1] === 'dualRamp'));
  assert.equal(kv.find(f => f.path === 'basement.exitEdge').kind, 'int');
  const core = kv.find(f => f.path === 'tower.coreTemplate');
  assert.ok(core.options.some(o => o[1] === 'rearCentre'));
  for (const k of ['rearLift', 'rearStair', 'rearHigh']) assert.ok(!core.options.some(o => o[1] === k));   // 由程式依層數、高度自動決定，不給使用者選
  assert.match(core.note, /超過十層自動加緊急昇降機.*十五層以上或高度 50 m 以上自動改特別安全梯/);
});
