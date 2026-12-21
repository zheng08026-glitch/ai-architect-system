// A11 / A12 are free but must still show up as usage in 會員中心 and the admin page.
// Run: node --test tests/free-usage.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { systemName, freeTotals, freeUsageLine } from '../admin-members.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const source = read('app.js');
const section = (start, end) => {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, start);
  return source.slice(from, source.indexOf(end, from));
};

function memberCenter() {
  const usageList = { innerHTML: '' };
  const sandbox = { usageList, usagePages: null, renderMemberRecordPages() {} };
  vm.createContext(sandbox);
  vm.runInContext([
    section('function escapeHtml(', '\n}\n') + '\n}',
    section('const FREE_USAGE_SYSTEMS', 'function renderMemberRecordPages('),
    section('function renderUsageList(', 'function renderJobList('),
    'this.renderUsageList = renderUsageList; this.freeUsageChips = freeUsageChips;',
  ].join('\n'), sandbox);
  return sandbox;
}

const month = new Date().toISOString().slice(0, 7);

test('會員中心 使用紀錄 lists free systems next to the paid buckets, newest month first', () => {
  const page = memberCenter();
  page.renderUsageList(
    [{ bucket: 'member_a10_lifetime', used: 1, limit: 3, period: 'lifetime' },
     { bucket: 'member_a1_a8_monthly', used: 4, limit: 15, period: month }],
    [{ system_id: 'A11_PDF2DXF', period: month, used: 3, completed: 1, failed: 1 },
     { system_id: 'A12_AUTOPLAN', period: month, used: 1, completed: 1, failed: 0 },
     { system_id: 'A11_PDF2DXF', period: '2026-01', used: 2, completed: 2, failed: 0 },
     { system_id: 'UNKNOWN', period: month, used: 9 }]);
  const html = page.usageList.innerHTML;
  const order = ['A10 累計獨立額度', 'A1-A8 本月共用額度', 'A11-1 PDF 轉 DXF（免費）', 'A12-1 自動排平面', '2026-01'];
  const positions = order.map(text => html.indexOf(text));
  assert.ok(positions.every(position => position >= 0), html);
  assert.deepEqual([...positions].sort((a, b) => a - b), positions);
  assert.match(html, /送出 3 次：完成 1、失敗 1、處理中 1・不扣額度/);
  assert.match(html, /送出 2 次：完成 2、失敗 0・不扣額度/);
  assert.doesNotMatch(html, /UNKNOWN/);
  assert.doesNotMatch(html, /3\/0/); // a free row never reads like an empty credit bucket
});

test('會員中心 without any usage keeps the old empty message', () => {
  const page = memberCenter();
  page.renderUsageList([], []);
  assert.match(page.usageList.innerHTML, /尚無用量紀錄/);
  page.renderUsageList([], undefined);
  assert.match(page.usageList.innerHTML, /尚無用量紀錄/);
});

test('會員中心 summary chips show this month only, and only when used', () => {
  const page = memberCenter();
  assert.equal(page.freeUsageChips([
    { system_id: 'A11_PDF2DXF', period: month, used: 2 },
    { system_id: 'A12_AUTOPLAN', period: month, used: 0 },
    { system_id: 'A11_PDF2DXF', period: '2026-01', used: 5 },
  ]), '<span>A11 PDF 轉 DXF 本月 2 次（免費）</span>');
  assert.equal(page.freeUsageChips(undefined), '');
});

test('member center loads free_usage from /api/member/usage and bumps the cache key', () => {
  assert.match(source, /renderUsageList\(usageData\?\.usage \|\| \[\], usageData\?\.free_usage \|\| \[\]\)/);
  assert.match(source, /\$\{freeUsageChips\(usageData\.free_usage\)\}/);
  assert.match(read('index.html'), /\.\/app\.js\?v=[\w-]+"/);
  assert.doesNotMatch(read('index.html'), /\.\/app\.js\?v=a12-20261213"/);   // the cache key from before the free-usage rows
});

test('admin helpers name free systems and fill zeros', () => {
  assert.equal(systemName('A11_PDF2DXF'), 'A11-1 PDF 轉 DXF（免費）');
  assert.equal(systemName('A3'), 'A3');
  assert.equal(systemName(undefined), '');
  const rows = freeTotals({ A11_PDF2DXF: { total: 12, this_month: 2, completed: 8, failed: 4 } });
  assert.deepEqual(rows.map(row => [row.id, row.total, row.thisMonth]), [['A11_PDF2DXF', 12, 2], ['A12_AUTOPLAN', 0, 0]]);
  assert.deepEqual(freeTotals(undefined).map(row => row.total), [0, 0]);
  assert.equal(freeUsageLine({ used: 4, completed: 3, failed: 1 }), '送出 4 次：完成 3、失敗 1・不扣額度');
});

test('admin page wires free usage into overview, member cards and detail, with fresh cache keys', () => {
  const members = read('admin-members.js');
  assert.match(members, /freeTotals\(jobs\.free\)\.map\(row => `<div class="admin-stat">/);
  assert.match(members, /freeTotals\(jobs\.free\)\.filter\(row => row\.total\)/);
  assert.match(members, /data\.free_usage/);
  assert.match(members, /systemName\(job\.system_id\)/);
  assert.match(members, /job\.source_name/);
  assert.match(read('admin-page.js'), /\.\/admin-members\.js\?v=20261220-free/);
  assert.match(read('admin.html'), /\.\/admin-page\.js\?v=20261220-free/);
});
