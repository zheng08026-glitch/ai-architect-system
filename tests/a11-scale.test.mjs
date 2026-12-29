// A11 scale guard (2026-12-21): converter warnings shown in Chinese, no preview fetch when none was made.
// Run: node --test tests/a11-scale.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describeWarning, previewMissing } from '../a11/embedded.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('unreliable scale tells the member to enter the plot scale', () => {
  const text = describeWarning('scale evidence unreliable: dimension numbers read 1:6.26, 39% of 18 agree; assumed 1:100, enter the plot scale and convert again');
  assert.match(text, /比例不可信/);
  assert.match(text, /1:100/);
  assert.match(text, /進階設定/);
  assert.doesNotMatch(text, /[a-z]{4,}/);          // no English left for members
});

test('every converter warning has a Chinese text', () => {
  for (const warning of [
    'page also contains 123 raster image(s); images are not converted',
    'preview could not be rendered',
    'no scale evidence found: assumed 1:100, check one known length and rescale',
    'detected scale 1:137.5 is not a standard plot scale; check one known length',
  ]) assert.doesNotMatch(describeWarning(warning), /[a-z]{4,}/, warning);
  assert.match(describeWarning('detected scale 1:137.5 is not a standard plot scale; check one known length'), /1:137\.5/);
  assert.doesNotMatch(describeWarning('something new from the converter'), /[a-z]{4,}/);   // unknown: generic Chinese
});

test('the Chinese text names the real reason and the source', () => {
  const far = describeWarning('scale evidence implausible: dimension numbers read 1:0.42, outside 1:1 to 1:5000; assumed 1:100, enter the plot scale and convert again');
  assert.match(far, /推算出 1:0\.42，不是合理的出圖比例/);
  assert.doesNotMatch(far, /對不起來/);
  const labels = describeWarning('scale evidence unreliable: size labels read 1:15, 50% of 2 agree; assumed 1:100, enter the plot scale and convert again');
  assert.match(labels, /家具尺寸標籤彼此對不起來/);
});

test('a job without preview skips the preview fetch and its download button', () => {
  assert.equal(previewMissing(['preview could not be rendered']), true);
  assert.equal(previewMissing(['page also contains 2 raster image(s); images are not converted']), false);
  assert.equal(previewMissing(undefined), false);
  const embedded = read('a11/embedded.js');
  assert.match(embedded, /if \(noPreview && item\.kind === 'preview'\) continue;/);
  assert.match(embedded, /if \(noPreview\) \{[^}]*return; \}\n {4}try \{\n {6}const response = await timedFetch\(api\(\) \+ `\/api\/a11\/jobs\/\$\{encodeURIComponent\(job\.job_id\)\}\/files\/preview`/);
});

test('the new module version is loaded', () => {
  assert.match(read('app.js'), /import\('\.\/a11\/embedded\.js\?v=20261221-scale'\)/);
  assert.match(read('index.html'), /\.\/app\.js\?v=[\w-]*20\d{6}"/);   // 之後別的更新會換掉這個版本字串，只要有版本就好
});
