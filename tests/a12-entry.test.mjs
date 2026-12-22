// A12-1 自動排平面 (測試中) entry checks. Run: node --test tests/a12-entry.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const app = read('app.js');
const headers = read('_headers');
const form = read('a12/form.html');
const embedded = read('a12/embedded.js');

test('A12 card is usable while labelled 測試中 (a non-Live status locks the card)', () => {
  const entry = app.match(/systems\.push\(\{id:"A12_1"[^;]*\}\);/s)?.[0] || '';
  assert.match(entry, /status:"Live System"/);
  assert.match(entry, /statusLabel:"測試中"/);
  assert.match(app, /const EMBEDDED_TOOL_IDS = \[[^\]]*"A12_1"[^\]]*\]/);
  assert.match(app, /sidebarGroups\.push\(\{id:"A12",[^}]*childIds:\["A12_1","A12_V2"\]\}\)/);
  assert.match(app, /\$\{system\.statusLabel \|\| system\.status\}/);
  assert.match(app, /A12: \{ dark: "\.\/assets\/system-icons\/a12-auto-plan-dark\.webp", light: "\.\/assets\/system-icons\/a12-auto-plan-light\.webp"/);
});

test('only the A12 form may be framed, and only by this site (Pages 308s /a12/form.html to /a12/form)', () => {
  for (const path of ['/a12/form.html', '/a12/form']) {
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
  assert.match(form, /'a12-site-draft-' \+/);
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
