// A12-v2 自動排平面 (測試中) entry checks. Run: node --test tests/a12-v2-entry.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const app = read('app.js');
const headers = read('_headers');
const form = read('a12-v2/form.html');
const embedded = read('a12-v2/embedded.js');

test('A12-v2 runs beside A12-1: own entry, own folder, own draft', () => {
  const entry = app.match(/systems\.push\(\{id:"A12_V2"[^;]*\}\);/s)?.[0] || '';
  assert.match(entry, /status:"Live System"/);
  assert.match(entry, /statusLabel:"測試中"/);
  assert.match(app, /const EMBEDDED_TOOL_IDS = \[[^\]]*"A12_1", "A12_V2"[^\]]*\]/);
  assert.match(app, /childIds:\["A12_1","A12_V2"\]/);
  assert.match(app, /import\('\.\/a12\/embedded\.js\?/);
  assert.match(app, /import\('\.\/a12-v2\/embedded\.js\?/);
  assert.match(read('a12/form.html'), /'a12-site-draft-' \+/);   // A12-1's key; v2 must never write it
  assert.doesNotMatch(form, /'a12-site-draft-' \+/);
  assert.match(read('vite.config.ts'), /'a12-v2',/);
});

test('only the A12 form and its site tool may be framed, and only by this site (Pages 308s *.html to the bare path)', () => {
  for (const path of ['/a12-v2/form.html', '/a12-v2/form', '/a12-v2/site-parcels.html', '/a12-v2/site-parcels']) {
    const block = headers.match(new RegExp('^' + path.replace(/[./]/g, '\\$&') + '\\n((?: {2}.*\\n)+)', 'm'))?.[1] || '';
    assert.match(block, /^ {2}! X-Frame-Options$/m, path);
    assert.match(block, /^ {2}X-Frame-Options: SAMEORIGIN$/m, path);
    assert.match(block, /^ {2}Content-Security-Policy: frame-ancestors 'self'$/m, path);
  }
  assert.match(headers, /^\/\*\n {2}X-Frame-Options: DENY$/m);
});

test('the form loads only after access is confirmed, with a per-member draft, and leaves on sign-out', () => {
  assert.doesNotMatch(embedded, /ui\.form\.src = /);
  assert.match(embedded, /allowed = true;[^]*?await loadForm\(next, version\)/);
  assert.match(embedded, /embed=aias&draft=\$\{id\}/);
  assert.match(embedded, /function resetSession\(\) \{[^}]*unloadForm\(\)/);
  assert.match(form, /'a12-v2-site-draft-' \+/);
  assert.match(embedded, /if \(version !== session\) return;   \/\/ never hand one member's site/);
});

test('the form speaks go-live wording and talks only to its parent on this origin', () => {
  assert.doesNotMatch(form, /Claude 代跑|跟 Claude 說/);
  assert.match(form, /開始排平面/);
  assert.match(form, /僅供初步評估/);
  assert.match(form, /PARAMS\.get\('embed'\) === 'aias' && window\.parent !== window/);
  assert.match(form, /window\.parent\.postMessage\(\{ type: 'a12:submit'[^)]*\}, location\.origin\)/);
  assert.match(form, /ev\.source !== window\.parent \|\| ev\.origin !== location\.origin/);
  assert.match(embedded, /event\.source !== ui\.form\.contentWindow \|\| event\.origin !== location\.origin/);
});

test('results keep 未檢核 items in view and never show server text as HTML', () => {
  assert.match(embedded, /item\.status !== 'PASS'/);
  assert.match(embedded, /UNCHECKED: '未檢核'/);
  assert.doesNotMatch(embedded.replace(/wrap\.innerHTML = TEMPLATE/, ''), /innerHTML/);
});

test('the site comes first: conditions stay locked until the site is confirmed, and a new form starts empty', () => {
  assert.match(form, /const STEPS = \[\['pick', '選基地'\], \['confirm', '確認基地'\], \['rules', '分區與退縮'\], \['design', '設計條件'\], \['submit', '檢查與送出'\]\]/);
  assert.match(form, /stepIx\(id\) >= 2 && !state\.siteOk/);
  assert.match(form, /lastSpec = errs\.length \|\| !state\.siteOk \? null : spec/);
  assert.match(form, /JSON\.parse\(d\) : emptyState\(\)/);
});

test('the site tool keeps a draft per member and answers only the form that opened it', () => {
  const tool = read('a12-v2/site-parcels.html');
  assert.match(tool, /'site-parcels-v1' \+ \(EMBED \? ':' \+/);
  assert.match(tool, /window\.parent\.postMessage\(\{ type: 'a12:base'[^;]*location\.origin\)/);
  assert.match(form, /ev\.source !== toolWin \|\| ev\.origin !== location\.origin/);
});

test('inline scripts of both A12 pages parse', () => {
  for (const path of ['a12-v2/form.html', 'a12-v2/site-parcels.html']) {
    const scripts = [...read(path).matchAll(/<script>\n([^]*?)<\/script>/g)].map(m => m[1]);
    assert.ok(scripts.length, path);
    for (const code of scripts) assert.doesNotThrow(() => new vm.Script(code), path);
  }
});
