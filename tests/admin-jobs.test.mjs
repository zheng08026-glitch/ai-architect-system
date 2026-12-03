import test from 'node:test';
import assert from 'node:assert/strict';
import { isOwnerProfile, buildQuery, formatDuration } from '../admin-jobs.js';

test('only the owner profile unlocks 所有生成紀錄', () => {
  assert.equal(isOwnerProfile({ role: 'admin', can_manage_full_features: true }), true);
  assert.equal(isOwnerProfile({ role: 'admin', is_primary_admin: true }), true);
  assert.equal(isOwnerProfile({ role: 'admin' }), false);
  assert.equal(isOwnerProfile({ role: 'admin', can_manage_full_features: 'true' }), false);
  assert.equal(isOwnerProfile(null), false);
});

test('query keeps only filled filters and always sends the page', () => {
  assert.equal(buildQuery({ email: ' shan ', system: 'A3', status: '', from: '2026-12-01', to: '' }, 2),
    '/api/admin/jobs?email=shan&system=A3&from=2026-12-01&page=2');
  assert.equal(buildQuery({}, undefined), '/api/admin/jobs?page=1');
  assert.equal(buildQuery({ email: 'a&b=c' }, 1), '/api/admin/jobs?email=a%26b%3Dc&page=1');
});

test('durations read naturally', () => {
  assert.equal(formatDuration(42), '42 秒');
  assert.equal(formatDuration(718), '11 分 58 秒');
  assert.equal(formatDuration(3720), '1 小時 2 分');
  assert.equal(formatDuration(null), '');
});
