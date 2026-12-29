// A12-v2 地籍截圖讀字: the upload and wait in embedded.js, and how a reading fills the parcel list. Synthetic parcels only.
// Run: node --test tests/a12-v2-panel.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const embedded = read('a12-v2/embedded.js'), form = read('a12-v2/form.html'), page = read('a12-v2/site-parcels.html');
const { readScreenshots } = await import('data:text/javascript;charset=utf-8,' + encodeURIComponent(embedded));

// ---------- the upload ----------
const reply = (status, body) => ({ ok: status < 400, status, json: async () => { if (body === undefined) throw Error('not JSON'); return body; } });
const files = n => Array.from({ length: n }, (_, i) => new File([new Uint8Array([i, 1, 2])], `shot${i}.png`, { type: 'image/png' }));
function run(answers, { n = 1, aliveFor = Infinity } = {}) {   // answers: one per request; a function may throw
  const calls = [], seen = []; let steps = 0, clock = 0;
  const input = files(n);
  const done = readScreenshots(input, {
    send: async (path, options, ms) => { calls.push({ path, options, ms }); const a = answers[Math.min(calls.length, answers.length) - 1]; return typeof a === 'function' ? a() : a; },
    alive: () => ++steps <= aliveFor, progress: (d, c) => seen.push([d, c]), wait: async ms => { clock += ms; }, now: () => clock,
  });
  return { done, calls, seen, input, clock: () => clock };
}
const JOB = 'a'.repeat(32), waiting = (done, n) => reply(200, { status: 'reading', done, count: n, parcels: Array.from({ length: n }, () => ({ pending: true })) });
const finished = parcels => reply(200, { status: 'done', done: parcels.length, count: parcels.length, parcels });

test('the original files go up as "files" without a hand-made Content-Type, and the page waits until all are read', async () => {
  const r = run([reply(200, { job: JOB }), waiting(0, 2), waiting(1, 2), finished([{ landNo: '1' }, { landNo: '2' }])], { n: 2 });
  assert.deepEqual((await r.done).map(p => p.landNo), ['1', '2']);
  const [post, poll] = r.calls;
  assert.equal(post.path, '/api/a12/panel'); assert.equal(post.options.method, 'POST'); assert.equal(post.options.headers, undefined); assert.ok(post.ms >= 60000);
  const sent = post.options.body.getAll('files');
  assert.deepEqual(sent.map(f => [f.name, f.size]), r.input.map(f => [f.name, f.size]));
  assert.equal(poll.path, '/api/a12/panel/' + JOB);
  assert.deepEqual(r.seen, [[0, 2], [1, 2]]);
});
test('a reader that restarts (about a minute without news) is waited for, not reported as failed', async () => {
  const r = run([reply(200, { job: JOB }), ...Array.from({ length: 100 }, () => waiting(0, 1)), finished([{ landNo: '7' }])]);
  assert.equal((await r.done)[0].landNo, '7'); assert.ok(r.clock() > 95000);
});
test('it does give up in the end, but never without asking once more', async () => {
  await assert.rejects(run([reply(200, { job: JOB }), waiting(0, 1)]).done, /逾時/);
  const slow = run([reply(200, { job: JOB }), ...Array.from({ length: 250 }, () => waiting(0, 2)), ...Array.from({ length: 250 }, () => waiting(1, 2)), finished([{ landNo: '1' }, { landNo: '2' }])], { n: 2 });
  assert.equal((await slow.done).length, 2);   // each finished picture restarts the clock
  let clock = 0; const answers = [reply(200, { job: JOB }), finished([{ landNo: '5' }])];
  const slept = await readScreenshots(files(1), { send: async () => answers.shift(), alive: () => true, wait: async () => { clock += 3600000; }, now: () => clock });
  assert.equal(slept[0].landNo, '5');
});
test('short breaks while waiting are ridden out, a long one is reported', async () => {
  const broken = () => { throw TypeError('network'); };
  const ok = run([reply(200, { job: JOB }), broken, reply(502), waiting(0, 1), broken, finished([{ landNo: '3' }])]);
  assert.equal((await ok.done)[0].landNo, '3');
  await assert.rejects(run([reply(200, { job: JOB }), broken]).done, e => e.shown === true && /連線中斷/.test(e.message));
});
test('refusals: the message from the host is shown when it is for people, otherwise our own', async () => {
  await assert.rejects(run([reply(503, { detail: '地籍截圖讀字還沒開放' })]).done, /還沒開放/);
  for (const [status, text] of [[400, /30 張/], [403, /管理員開通/], [413, /60 MB/], [429, /稍後再試/], [503, /沒有開放/], [500, /讀取失敗/]])
    await assert.rejects(run([reply(status, { detail: 'Internal error at panel_queue.py' })]).done, e => e.shown === true && e.login === false && text.test(e.message) && !/panel_queue/.test(e.message));
  await assert.rejects(run([reply(401, {})]).done, e => e.login === true);
  await assert.rejects(run([reply(200, { job: JOB }), reply(404, {})]).done, /過期/);
  await assert.rejects(run([() => { throw TypeError('Failed to fetch'); }]).done, e => /無法連線/.test(e.message) && !/fetch/.test(e.message));
});
test('results that do not match the files one to one are refused, never shifted', async () => {
  await assert.rejects(run([reply(200, { job: JOB }), finished([{ landNo: '1' }])], { n: 2 }).done, /讀取失敗/);
});
test('sign-out or another member at any step: nothing is handed on and no more requests are sent', async () => {
  const answers = () => [reply(200, { job: JOB }), waiting(0, 1), reply(401, {}), finished([{ landNo: '1' }])];
  for (let k = 0; k < 7; k++) {
    const r = run(answers(), { aliveFor: k }); assert.equal(await r.done, null, `stopped after step ${k}`); const sent = r.calls.length;
    await new Promise(setImmediate); assert.equal(r.calls.length, sent);
  }
});

// ---------- filling the list ----------
const block = page.slice(page.indexOf('const ASK_KEY ='), page.indexOf('function answer(r, a, v)'));
const grab = name => (page.match(new RegExp(`^(?:function ${name}\\(.*\\}|const ${name} = .*;)(?: +//.*)?$`, 'm')) || page.match(new RegExp(`^function ${name}\\([^]*?\\n\\}`, 'm')))[0];
const L = new Function('S', `${['halfNo', 'normNo', 'splitLabel', 'secEq', 'carried'].map(grab).join('\n')}
${block}
${page.match(/^function rowLabel\([^]*?\n\}/m)[0]}
return { readRow, applyReads, openAsks, settle, rowLabel, pinNext, carried, chooseSection, filled, join, undecided };`)({ rows: [] });
const PLACE = { county: '測試市', town: '甲區', village: '乙里', section: '範例段' };
const parcel = (o = {}) => ({ file: 'a.png', section: '範例段', landNo: '12-3', areaM2: 1234.56, place: PLACE, zoning: { name: '第三種商業區' }, missing: [], confirm: [], district: '不要用這個', ...o });

test('a clean reading fills section, number, area, zone and place; "district" is never shown', () => {
  const rows = [], [r] = L.applyReads(rows, [parcel()]);
  assert.deepEqual(rows, [{ sec: '範例段', no: '12-3', area: '1234.56', zone: '第三種商業區', place: '測試市甲區乙里', ask: [] }]);
  assert.equal(r, rows[0]); assert.doesNotMatch(JSON.stringify(rows), /不要用這個/);
});
test('fields that were not read stay blank (never 0) and must be filled in before going on', () => {
  const rows = []; L.applyReads(rows, [parcel({ areaM2: undefined, landNo: undefined, place: null, zoning: null, missing: ['landNo', 'areaM2', 'twd97'] })]);
  const r = rows[0]; assert.equal(r.no, ''); assert.equal(r.area, ''); assert.equal(r.zone, '');
  assert.match(r.place, /沒讀到坐標/); assert.deepEqual(r.ask.map(a => [a.field, a.need]), [['landNo', true], ['areaM2', true]]);
  assert.equal(L.settle(r, 'area'), false);   // still blank: not settled
  r.area = '50'; assert.equal(L.settle(r, 'area'), true); r.no = '9'; L.settle(r, 'no'); assert.equal(L.openAsks(rows).length, 0);
});
test('the same parcel is updated, not added twice; a zone typed by the member is kept', () => {
  const rows = [{ sec: '範例', no: '12-3', area: '', zone: '住三' }, { sec: '', no: '15', area: '80', zone: '' }];
  L.applyReads(rows, [parcel()]); assert.equal(rows.length, 2); assert.equal(rows[0].area, '1234.56'); assert.equal(rows[0].zone, '住三'); assert.equal(rows[0].sec, '範例');
  L.applyReads(rows, [parcel({ landNo: '15', areaM2: 80 })]); assert.equal(rows.length, 2); assert.equal(rows[1].ask.length, 0);   // row 2 carries the section above
  L.applyReads(rows, [parcel({ section: '別的段' })]); assert.equal(rows.length, 3);   // same number, other section = another parcel
});
test('an area that differs from the list is asked about with both values, and still is when the picture is sent again', () => {
  const rows = [{ sec: '範例段', no: '12-3', area: '1200', zone: '' }]; L.applyReads(rows, [parcel()]); assert.equal(rows[0].area, '1200'); L.applyReads(rows, [parcel()]);
  assert.equal(rows[0].ask.length, 1); assert.deepEqual(rows[0].ask[0].pick, ['1234.56', '1200']); assert.match(rows[0].ask[0].message, /1200/);
});
test('every question from the host is shown; an uncertain section offers both names', () => {
  const rows = []; L.applyReads(rows, [parcel({ section: '範列段', confirm: [
    { field: 'section', message: '截圖讀到「範列段」，坐標查到「範例段」', read: '範列段', found: '範例段' }, { field: 'landNo', message: '地號不清楚', read: '12-3' }, { field: 'twd97', message: '坐標不清楚' }] })]);
  assert.deepEqual(rows[0].ask.map(a => a.message), ['截圖讀到「範列段」，坐標查到「範例段」', '地號不清楚', '坐標不清楚']);
  assert.deepEqual(rows[0].ask[0].pick, ['範例段', '範列段']); assert.equal(rows[0].ask[1].pick, undefined);
  const one = []; L.applyReads(one, [parcel({ confirm: [{ field: 'section', message: '沒辦法核對', read: '範例段', found: null }] })]);
  assert.equal(one[0].ask[0].pick, undefined);   // nothing to choose from: one 正確 button
});
const doubt = (read, found, o) => parcel({ section: read, confirm: [{ field: 'section', message: '是哪一段', read, found }], ...o });
test('while the section is open the reading stays in its own row and changes no other parcel', () => {
  for (const [read, found] of [['乙段', '甲段'], ['甲段', '乙段']]) {
    const rows = [{ sec: '甲段', no: '12', area: '100', zone: '住三' }], [r] = L.applyReads(rows, [doubt(read, found, { landNo: '12', areaM2: 250 })], ['f1']);
    assert.equal(rows.length, 2); assert.equal(r, rows[1]); assert.deepEqual([rows[0].area, rows[0].sec, rows[0].ask], ['100', '甲段', undefined]);
    L.applyReads(rows, [doubt(read, found, { landNo: '12', areaM2: 250 })], ['f1']); assert.equal(rows.length, 2);   // sent again: still one open row
    assert.equal(L.chooseSection(rows, r, '乙段'), r); assert.deepEqual(rows.map(x => [x.sec, x.no, x.area]), [['甲段', '12', '100'], ['乙段', '12', '250']]);
    L.applyReads(rows, [doubt(read, found, { landNo: '12', areaM2: 250 })], ['f1']); assert.equal(rows.length, 2); assert.equal(L.openAsks(rows).length, 0);   // already answered for this picture
  }
});
test('an unverified section or an unclear number also waits in its own row until the member confirms or corrects it', () => {
  for (const [field, key, value] of [['section', 'sec', '乙段'], ['landNo', 'no', '13']]) {
    const read = () => parcel({ section: '甲段', landNo: '12', areaM2: 250, confirm: [{ field, message: '請確認', found: null }] });
    const rows = [{ sec: '甲段', no: '12', area: '100', zone: '' }], [r] = L.applyReads(rows, [read()], ['f']); assert.equal(rows.length, 2);
    r[key] = value; assert.equal(L.settle(r, key), true); assert.equal(L.join(rows, r), r); assert.deepEqual([rows[0].sec, rows[0].no, rows[0].area], ['甲段', '12', '100']);   // corrected: the other parcel is untouched
    const same = [{ sec: '甲段', no: '12', area: '250', zone: '' }], [s] = L.applyReads(same, [read()], ['f']), moved = [];
    s.ask = []; assert.equal(L.join(same, s, (a, b) => moved.push([a, b])), same[0]); assert.equal(same.length, 1); assert.deepEqual(moved, [[s, same[0]]]);   // confirmed: one row, and the drawing follows
  }
});
test('the same picture read better the second time fills its own row instead of leaving an empty one behind', () => {
  const rows = []; L.applyReads(rows, [parcel({ landNo: undefined, missing: ['landNo'] })], ['f']); assert.equal(L.openAsks(rows).length, 1);
  L.applyReads(rows, [parcel({ landNo: '12' })], ['f']); assert.equal(rows.length, 1); assert.equal(rows[0].no, '12'); assert.equal(L.openAsks(rows).length, 0);
});
test('choosing the section of a parcel that is already listed joins the two rows and asks about a different area', () => {
  const rows = [{ sec: '甲段', no: '12', area: '100', zone: '' }], [r] = L.applyReads(rows, [doubt('乙段', '甲段', { landNo: '12', areaM2: 250 })]);
  const kept = L.chooseSection(rows, r, '甲段'); assert.equal(kept, rows[0]); assert.equal(rows.length, 1);
  assert.equal(kept.area, '100'); assert.deepEqual(kept.ask.map(a => [a.field, a.pick]), [['areaM2', ['250', '100']]]);
});
test('a question stays open until it is really answered: blank or 0 is no answer, another reading does not clear it', () => {
  const r = { sec: '範例段', no: '1', area: '0', ask: [{ field: 'areaM2', need: true }] };
  assert.equal(L.settle(r, 'area'), false); r.area = '-3'; assert.equal(L.settle(r, 'area'), false); r.area = 'x'; assert.equal(L.settle(r, 'area'), false); r.area = '5'; assert.equal(L.settle(r, 'area'), true);
  const rows = []; L.applyReads(rows, [parcel({ confirm: [{ field: 'twd97', message: '坐標不清楚' }] })]); L.applyReads(rows, [parcel()]); assert.equal(L.openAsks(rows).length, 1);
  assert.match(page, /r\.ask = \(r\.ask \|\| \[\]\)\.filter\(a => !ASK_KEY\[a\.field\] \|\| !filled\(r, ASK_KEY\[a\.field\]\)\);/);   // pasting a list answers only what it really fills in
});
test('a picture that could not be read touches only itself, and results stay in file order', () => {
  const rows = [], got = L.applyReads(rows, [parcel({ landNo: '1' }), { file: 'x.png', error: '不是圖片' }, parcel({ landNo: '2' })]);
  assert.deepEqual(got.map(r => r && r.no), ['1', null, '2']); assert.equal(rows.length, 2);
});
test('on the drawing a number gets its section only when two sections share it', () => {
  const rows = []; const [a, b, c] = L.applyReads(rows, [parcel({ landNo: '1' }), parcel({ landNo: '1', section: '別的段' }), parcel({ landNo: '2' })]);
  assert.deepEqual([a, b, c].map(r => L.rowLabel(rows, r)), ['範例段 1', '別的段 1', '2']);
});
test('choosing another section for one row does not move the rows that carry it', () => {
  const rows = [{ sec: '甲段', no: '1' }, { sec: '', no: '2' }]; L.pinNext(rows, 0); rows[0].sec = '乙段'; assert.deepEqual(L.carried(rows), ['乙段', '甲段']);
});

test('a parcel the member clicks in a read picture takes that picture\'s number, once; other clicks follow the list', () => {
  const S = { rows: [{ sec: '範例段', no: '1' }, { sec: '範例段', no: '2' }] }, drawn = [];
  const src = ['halfNo', 'normNo', 'secEq', 'carried', 'rowLabel', 'tag'].map(grab).join('\n');
  const tag = new Function('S', 'allTr', 'nextNo', src + '\nreturn tag;')(S, () => drawn.map(p => ({ p })), () => 'next');
  const got = tag({ row: S.rows[1] }); assert.equal(got.no, '2'); assert.equal(got.row, S.rows[1]);
  drawn.push(got); assert.deepEqual(tag({ row: S.rows[1] }), { no: 'next' }); assert.deepEqual(tag({ row: null }), { no: 'next' });
  assert.deepEqual(tag({ query: true, row: null }), { no: '' });   // a read picture without a number: blank, never the next one in the list
  S.rows.length = 0; drawn.length = 0; assert.deepEqual(tag({ row: got.row }), { no: 'next' });   // the row was deleted from the list
});
test('a failed reading reads as one sentence and does not say "fill it in yourself" twice', () => {
  const failText = new Function(grab('failText') + '\nreturn failText;')();
  assert.equal(failText('讀圖服務目前沒有啟動，請先自己輸入地號和面積'), '讀圖服務目前沒有啟動，請先自己輸入地號和面積。');
  assert.equal(failText('截圖讀取逾時。'), '截圖讀取逾時。請先自己填地號和面積，或稍後再試。'); assert.match(failText(undefined), /^截圖讀取失敗。/);
});
test('sending the same picture again updates its number instead of drawing it twice', () => {
  const add = page.slice(page.indexOf('async function addShots(files, reads)'), page.indexOf('let shFile = null;'));
  assert.match(add, /const same = reads !== undefined && SH\.find\(s => s\.key === fileKey\(f\)\);/); assert.match(add, /if \(!same\.query\) same\.parcels\.forEach\(q => \{ if \(!q\.hand\) q\.no = ''; \}\);/);   // numbers guessed earlier are dropped
  assert.match(add, /if \(same\) \{[^]*?continue;\n {4}\}\n/);
});

// ---------- the page around it ----------
test('a site cannot go on with drawn parcels that are not in the list, or read parcels that are not in the outline', () => {
  const src = ['halfNo', 'normNo', 'notMerged'].map(grab).join('\n');
  const S = { rows: [{ no: '1', place: '甲' }, { no: '' }, { no: '2', place: '乙' }, { no: '3' }] }, notMerged = new Function('S', src + '\nreturn notMerged;')(S);
  const rec = { rows: [{ no: '1', status: 'ok' }, { no: '2', status: 'missing' }, { no: '3', status: 'missing' }] };
  assert.deepEqual(notMerged({ rec, g: { source: '地籍截圖描繪（2 張）' } }), ['2']); assert.deepEqual(notMerged({ rec, g: { source: '貼上座標' } }), []);
  assert.match(page, /why = open\.length \?/); assert.match(page, /dupNos\(\)\.size \|\| unnamed\(\)\.length\) return;/);
});
test('a registered area that changes after merging asks for a new merge', () => {
  const S = { rows: [{ sec: '甲段', no: '1', area: '120', place: '甲' }, { sec: '甲段', no: '2', area: '80', place: '甲' }, { sec: '甲段', no: '3', area: '5' }] };
  const f = new Function('S', ['halfNo', 'normNo', 'secEq', 'carried', 'rowLabel', 'areasNow', 'areaMoved'].map(grab).join('\n') + '\nreturn areaMoved;')(S);
  assert.deepEqual(f({ g: { regs: { 1: 100, 2: 80 } } }), ['1']); assert.deepEqual(f({ g: { regs: { 1: 0, 2: 80 } } }), []); assert.deepEqual(f({ g: {} }), []);
});
test('the first page says that screenshots are read, but only when the host offers it', () => {
  const form = read('a12-v2/form.html'), src = form.slice(form.indexOf('const toolWay = '), form.indexOf('function pickStep()'));
  const way = on => new Function('panelOn', src + '\nreturn toolWay();')(on);
  assert.match(way(true)[0], /上傳地籍截圖/); assert.match(way(true)[1], /自動填地號和面積/); assert.match(way(true)[1], /DXF/);
  assert.deepEqual(way(false), ['用地籍圖或截圖', '上傳 DXF 或地籍截圖，自動圈出各筆地號，並核對登記面積。']);
  assert.match(form, /way\('wayTool', \.\.\.toolWay\(\), /);
  assert.match(form, /getElementById\('wayTool'\); if \(w\) \[w\.querySelector\('b'\)\.textContent, w\.querySelector\('span'\)\.textContent\] = toolWay\(\);/);   // the answer comes after the page is drawn
});
test('the outer steps wait too: pictures that were sent but not used never leave with the old site', () => {
  assert.match(form, /onclick: \(\) => \{ if \(!held\(\)\) go\(k\); \}/); assert.match(form, /function next\(\) \{\n {2}if \(held\(\)\) return;/);
  assert.match(form, /function toolFrame\(\) \{\n {2}toolPending = toolReading = false;/);
});
test('a sign-out or another member closes both A12 forms at once; a token refresh leaves them alone', () => {
  assert.match(read('app.js'), /if \(changed \|\| getAuthEmail\(\) !== a12Email\) updateAuthUi\(\);/);   // also when another tab stored the new member first
  const app = read('app.js'), src = app.slice(app.indexOf('let a12Email = null;'), app.indexOf('  a2Plus?.refreshAccess(email);', app.indexOf('let a12Email = null;'))) + '}';
  let email = 'one@example.test'; const calls = [], editors = ['A12_1', 'A12_V2'].map(id => ({ mounted: { then: f => f({ refreshAccess: () => calls.push(id) }) } }));
  const update = new Function('getAuthEmail', 'A12_EDITORS', src + '\nreturn updateAuthUi;')(() => email, [...editors, { mounted: null }]);
  update(); calls.length = 0; update(); assert.deepEqual(calls, []); email = ''; update(); assert.deepEqual(calls, ['A12_1', 'A12_V2']);
});
test('the upload is offered only when the host offers it, says where the pictures go, and blocks the next step while open', () => {
  assert.match(page, /id: 'readBox', hidden: !panelOn && !READ\.id/); assert.match(page, /let panelOn = false, READ = /);
  assert.match(page, /截圖會傳到 AIAS 主機讀字，讀完就刪除。/);
  const guard = page.slice(page.indexOf('function blockers(cur)'), page.indexOf('// ---------- 01'));
  assert.match(guard, /openAsks\(S\.rows\)\.length/); assert.match(guard, /if \(READ\.id\)/);
  assert.doesNotMatch(page, /截圖不上傳/);
});
test('messages pass only between our own frames, and the login token never leaves the outer module', () => {
  const send = embedded.slice(embedded.indexOf('function sendPanelState'), embedded.indexOf('function onMessage'));
  assert.doesNotMatch(send.replace(/headers: auth\(\)/g, ''), /token|auth\(/);
  assert.doesNotMatch(form + page, /Authorization|Bearer /);
  assert.match(form, /ev\.data\.type === 'a12:panel' && EMBED && panelOn/);
  assert.match(page, /if \(EMBED\) window\.addEventListener\('message', ev => \{\n {2}if \(ev\.source !== window\.parent \|\| ev\.origin !== location\.origin/);
  assert.match(embedded, /function resetSession\(\) \{[^}]*reading = null; panelOn = false;/);
  assert.match(embedded, /const alive = \(\) => version === session && reading === mark && identity\(\) === owner;/);
});
