// A12-v2 自動排平面-高層建築 (測試中): choose and confirm the site first, then the conditions. The form runs in a same-origin
// iframe (a12-v2/form.html); this module owns login, submit, progress, results, downloads and history, on the same /api/a12
// as A12-1. Server text goes through textContent.
const asset = path => new URL(path, import.meta.url).href;
const POLL_MS = 3000;
const FAIL_LIMIT = 6;
const STATUS_LABEL = { pending: '排隊中', processing: '計算中', completed: '已完成', failed: '未完成' };
const CHECK_LABEL = { PASS: '合格', FAIL: '不合格', WARN: '注意', INFO: '說明', UNCHECKED: '未檢核' };
const IMAGES = [
  { kind: 'plan', label: '平面' },
  { kind: 'levels', label: '各層' },
  { kind: 'sections', label: '剖面、立面' },
];
const FILES = [
  { kind: 'dxf', label: '下載 DXF', suffix: '.dxf', primary: true },
  { kind: 'plan', label: '平面圖（PNG）', suffix: '_plan.png' },
  { kind: 'levels', label: '各層圖（PNG）', suffix: '_levels.png' },
  { kind: 'sections', label: '剖面立面（PNG）', suffix: '_sections.png' },
  { kind: 'report', label: '計算報告（MD）', suffix: '_report.md' },
  { kind: 'checks', label: '檢核表（JSON）', suffix: '_checks.json' },
];

const TEMPLATE = `
<div class="a12-access" role="status"><p data-notice>本功能使用需管理員開通</p>
  <button type="button" data-login>會員登入</button><button type="button" data-retry>重新確認權限</button></div>
<div class="a12-work" data-work inert>
  <p class="a12-banner"><span class="a12-badge">測試中</span>結果僅供初步評估：用來快速研究量體、停車與核心配置，不能取代建築師的法規檢討與送審圖說。</p>
  <section class="a12-panel a12-input">
    <h3><span class="a12-step">01</span>先選基地，再填條件，最後排平面</h3>
    <iframe class="a12-form" title="A12-v2 基地資料表單" data-form></iframe>
    <p class="a12-msg" role="status" data-msg></p>
  </section>
  <section class="a12-panel a12-result" aria-live="polite" data-result>
    <h3><span class="a12-step">02</span>計算結果</h3>
    <p class="a12-empty" data-empty>送出後，平面、剖面、立面與檢核結果會顯示在這裡。</p>
    <div data-progress hidden>
      <p class="a12-stage" data-stage>排隊中</p>
      <div class="a12-bar"><span data-bar></span></div>
      <p class="a12-hint" data-elapsed></p>
    </div>
    <div data-done hidden>
      <p class="a12-verdict" data-verdict></p>
      <div class="a12-fix" data-fix hidden></div>
      <div class="a12-counts" data-counts></div>
      <dl class="a12-summary" data-summary></dl>
      <div class="a12-tabs" role="tablist" data-tabs></div>
      <figure class="a12-preview"><img alt="" data-preview><figcaption data-preview-note></figcaption></figure>
      <div class="a12-actions" data-actions></div>
      <div class="a12-checks" data-checks></div>
      <p class="a12-hint">DXF 單位為公尺（m），平面、剖面、立面分圖層放在同一個檔案。檢核表列出的「未檢核」項目沒有自動檢查，請人工確認。</p>
    </div>
    <div class="a12-failed" data-failed hidden></div>
  </section>
  <section class="a12-panel a12-history">
    <div class="a12-history-head"><h3>我的 A12 任務</h3><button type="button" class="a12-secondary" data-refresh>重新整理</button></div>
    <div data-history><p class="a12-hint">尚無任務。</p></div>
  </section>
</div>`;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function timedFetch(url, options = {}, ms = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try { return await fetch(url, { ...options, signal: controller.signal }); }
  finally { clearTimeout(timer); }
}

async function errorText(response, fallback) {
  try {
    const data = await response.json();
    if (typeof data.detail === 'string' && /[一-鿿]/.test(data.detail)) return data.detail;
  } catch { /* not JSON */ }
  return fallback;
}

// 地籍截圖讀字: sends the member's own screenshots and waits until the host has read them. alive() is asked after every step:
// after a sign-out or a change of member this returns null and nothing is handed on. Errors carry a message for the member.
export async function readScreenshots(files, { send, alive, progress = () => {}, wait = ms => new Promise(done => setTimeout(done, ms)), now = Date.now }) {
  const stop = (message, login = false) => Object.assign(Error(message), { shown: true, login });
  const refused = async response => {
    if (response.status === 401) return stop('登入驗證已過期，請重新登入後再傳一次。', true);
    const fallback = { 400: '一次最多 30 張，請分幾次傳。', 403: '本功能使用需管理員開通。', 404: '這次的結果已經過期，請再傳一次。', 413: '截圖太大（合計上限 60 MB），請分幾次傳。',
      429: '目前排隊的截圖太多，請稍後再試。', 503: '截圖讀字目前沒有開放。' }[response.status] || '截圖讀取失敗。';
    return stop(await errorText(response, fallback));
  };
  const body = new FormData();
  for (const file of files) body.append('files', file);
  let response;
  try { response = await send('/api/a12/panel', { method: 'POST', body }, 120000); }   // no Content-Type: the browser adds the boundary
  catch (error) { throw stop(error?.name === 'AbortError' ? '截圖上傳逾時。' : '無法連線到讀圖主機。'); }
  if (!alive()) return null;
  if (!response.ok) throw await refused(response);
  const { job } = await response.json().catch(() => ({}));
  if (!alive()) return null;
  if (typeof job !== 'string' || !job) throw stop('截圖讀取失敗。');
  let news = now(), count = 0;
  for (let failures = 0; ;) {
    await wait(1000);
    if (!alive()) return null;
    let data = null;
    try {
      response = await send('/api/a12/panel/' + encodeURIComponent(job), {}, 15000);
      if (alive() && [401, 403, 404].includes(response.status)) throw await refused(response);
      if (response.ok) data = await response.json();
    } catch (error) { if (error.shown) { if (!alive()) return null; throw error; } }
    if (!alive()) return null;
    if (!data || !Array.isArray(data.parcels)) { if (++failures >= FAIL_LIMIT) throw stop('讀圖主機連線中斷。'); continue; }
    failures = 0;
    if (data.status === 'done') {
      if (data.parcels.length !== files.length) throw stop('截圖讀取失敗。');   // results are matched to the files by position
      return data.parcels;
    }
    const done = Number(data.done) || 0;
    if (done > count) { count = done; news = now(); }
    if (now() - news > 300000) throw stop('截圖讀取逾時。');   // no picture finished for 5 minutes; asked after the reply, so a computer that slept still gets a finished result
    progress(done, files.length);
  }
}

function formatTime(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return s < 60 ? `${s} 秒` : `${Math.floor(s / 60)} 分 ${s % 60} 秒`;
}


export async function mount(host, platform) {
  try { await import(asset('./advice.js?v=20270101-size1')); } catch { /* 填寫規則（和表單同一份）載不到時，結果頁照樣顯示檢核表 */ }
  const shadow = host.attachShadow({ mode: 'open' });
  await new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = asset('./embedded.css?v=20270101-size1');
    link.onload = resolve; link.onerror = () => reject(Error('A12 樣式載入失敗，請重試。'));
    shadow.append(link);
  });
  const wrap = el('div', 'a12'); wrap.innerHTML = TEMPLATE; shadow.append(wrap);
  const q = selector => wrap.querySelector(selector);
  const ui = {
    access: q('.a12-access'), notice: q('[data-notice]'), login: q('[data-login]'), retry: q('[data-retry]'), work: q('[data-work]'),
    form: q('[data-form]'), msg: q('[data-msg]'), result: q('[data-result]'), empty: q('[data-empty]'), progress: q('[data-progress]'),
    stage: q('[data-stage]'), bar: q('[data-bar]'), elapsed: q('[data-elapsed]'), done: q('[data-done]'), verdict: q('[data-verdict]'),
    counts: q('[data-counts]'), summary: q('[data-summary]'), tabs: q('[data-tabs]'), preview: q('[data-preview]'),
    previewNote: q('[data-preview-note]'), actions: q('[data-actions]'), checks: q('[data-checks]'), fix: q('[data-fix]'), failed: q('[data-failed]'),
    history: q('[data-history]'), refresh: q('[data-refresh]'),
  };

  let mapUrl = '', mapWin = null, mapSession = -1, formReady = false, pendingLoad = null, mapAnswer = null;
  let formJob = null;   // the job whose answers are still in the form: going back to a field then keeps what was typed since
  let allowed = false, owner, session = 0, check = 0, watching = null, shownJob = null, previewUrl = '', submitting = false, imageRequest = 0;
  let panelOn = false, reading = null;   // 地籍截圖讀字: offered by the host right now; the upload being read
  const imageCache = new Map();
  const keys = new Map();   // same form content on this page -> same request key, so a resend after a lost reply is not a new job
  const token = () => platform.token() || '';
  const api = () => platform.apiBase();
  const auth = () => ({ Authorization: 'Bearer ' + token() });
  const identity = () => token() ? (platform.email() || '').trim().toLowerCase() : '';

  function showPanel(name) {
    for (const key of ['empty', 'progress', 'done', 'failed']) ui[key].hidden = key !== name;
  }

  function clearImages() {
    for (const url of imageCache.values()) URL.revokeObjectURL(url);
    imageCache.clear(); previewUrl = ''; ui.preview.removeAttribute('src');
  }

  // The form (and its browser draft) exists only for the member whose access was confirmed; a new identity gets a new
  // iframe with its own draft key, so the next person on a shared browser never sees the previous member's site.
  async function draftId(email) {
    const bytes = new TextEncoder().encode('aias-a12-draft:' + email);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return [...digest.slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function loadForm(email, version) {
    const id = await draftId(email);
    if (version !== check) return;
    const src = asset(`./form.html?v=20270101-size1&embed=aias&draft=${id}`);
    if (ui.form.getAttribute('src') !== src) { formReady = false; ui.form.setAttribute('src', src); }
  }
  function unloadForm() { formReady = false; pendingLoad = null; formJob = null; ui.form.removeAttribute('src'); }

  function resetSession() {
    session += 1; watching = null; shownJob = null; reading = null; panelOn = false; keys.clear(); ui.msg.textContent = ''; unloadForm();
    ui.history.replaceChildren(el('p', 'a12-hint', '尚無任務。'));
    clearImages(); showPanel('empty');
  }

  // ---- the form iframe asks us to submit; we answer with a short message it shows under its button ----
  function reply(id, message) { ui.form.contentWindow?.postMessage({ type: 'a12:submitted', id, message }, location.origin); }

  function keyFor(spec) {
    const text = JSON.stringify(spec);
    if (!keys.has(text)) keys.set(text, crypto.randomUUID());
    return keys.get(text);
  }

  async function submit(spec, example, id) {
    if (!token()) { platform.login(); return reply(id, '請先登入會員。'); }
    if (!allowed) return reply(id, '本功能使用需管理員開通');
    if (submitting || watching) return reply(id, '上一件還在計算中，完成後再送出。');
    const version = session;
    submitting = true;
    try {
      const response = await timedFetch(api() + '/api/a12/jobs', {
        method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_key: keyFor(spec), spec, example }),
      }, 60000);
      if (response.status === 401) { platform.login(); throw Error('登入驗證已過期，請重新登入後再送出。'); }
      if (!response.ok) {
        const fallback = { 403: '本功能使用需管理員開通', 413: '基地資料太大。', 429: '目前排隊已滿，請稍後再試。', 503: 'A12 暫停受理新任務，請稍後再試。' }[response.status]
          || '送出失敗，請稍後再試。';
        throw Error(await errorText(response, fallback));
      }
      const job = await response.json();
      if (version !== session) return;
      formJob = job.job_id;
      reply(id, job.status === 'completed' ? '這份資料剛剛算過，結果在「計算結果」。' : '已送出，排隊計算中，結果會顯示在「計算結果」。');
      void watch(job.job_id, version);
      void loadHistory();
      ui.result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      reply(id, error.name === 'AbortError' ? '送出逾時，請先看下方「我的 A12 任務」；相同資料再按一次不會重複送件。' : error.message || '送出失敗，請稍後再試。');
    } finally { submitting = false; }
  }

  // ---- 地籍截圖讀字: the form's site tool hands us the files; the login token stays in this module ----
  function sendPanelState() { if (formReady) ui.form.contentWindow?.postMessage({ type: 'a12:panel-state', available: panelOn }, location.origin); }
  async function askPanel(version) {
    let on = false;
    try { const response = await timedFetch(api() + '/api/a12/panel', {}, 15000); on = response.ok && (await response.json()).enabled === true; } catch { /* not offered */ }
    if (version !== check) return;
    panelOn = on; sendPanelState();
  }
  async function readPanel(id, files) {
    if (identity() !== owner) { void refreshAccess(); return; }   // this form belongs to the member who opened it
    const version = session, mark = {};
    reading = mark;   // a newer upload replaces the older one
    const alive = () => version === session && reading === mark && identity() === owner;
    const tell = message => { if (alive()) ui.form.contentWindow?.postMessage({ ...message, id }, location.origin); };
    try {
      if (!allowed) throw Object.assign(Error('本功能使用需管理員開通。'), { shown: true });
      const parcels = await readScreenshots(files, {
        send: (path, options, ms) => timedFetch(api() + path, { ...options, headers: auth() }, ms),
        alive, progress: (done, count) => tell({ type: 'a12:panel-progress', done, count }),
      });
      if (parcels) tell({ type: 'a12:panel-result', parcels });
    } catch (error) {
      if (!alive()) return;
      tell({ type: 'a12:panel-result', error: error.shown ? error.message : '截圖讀取失敗。' });
      if (error.login) platform.login();
    } finally { if (reading === mark) reading = null; }
  }

  function onMessage(event) {
    if (mapWin && event.source === mapWin) return onMapMessage(event);
    if (event.source !== ui.form.contentWindow || event.origin !== location.origin || !event.data) return;
    const data = event.data;
    if (data.type === 'a12:submit' && typeof data.id === 'string' && data.spec && typeof data.spec === 'object') {
      void submit(data.spec, Boolean(data.example), data.id);
    } else if (data.type === 'a12:ready') {
      formReady = true;
      ui.form.contentWindow?.postMessage({ type: 'a12:map', available: Boolean(mapUrl) }, location.origin);   // 地圖選基地：主機有設定網址才出現
      sendPanelState();
      if (pendingLoad) { const load = pendingLoad; pendingLoad = null; ui.form.contentWindow?.postMessage(load, location.origin); }
    } else if (data.type === 'a12:open-map') {
      openMap();
    } else if (data.type === 'a12:panel' && typeof data.id === 'string' && Array.isArray(data.files) && data.files.length && data.files.every(file => file instanceof File)) {
      void readPanel(data.id, data.files);
    } else if (data.type === 'a12:loaded' && data.from === 'map' && mapAnswer) {
      mapAnswer(!data.failed, data.failed ? 'A12 表單讀不了這份資料，請改用「下載 site.json」再到 A12 匯入。'
        : data.step === 'confirm' ? 'A12 已收到基地。請回 A12 視窗，先補齊並確認基地。'
          : data.step === 'rules' ? 'A12 已收到基地。請回 A12 視窗，補齊分區與退縮。' : 'A12 已收到基地。請回 A12 視窗填設計條件，再按「開始排平面」。');
      mapAnswer = null;
    }
  }
  window.addEventListener('message', onMessage);

  // ---- 從地圖選基地 (A12-v2 map page, another origin): it opens from here and sends back { type: 'a12-site', spec } ----
  function siteMapUrl(raw) {
    try {
      const url = new URL(String(raw || ''));
      const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
      return url.protocol === 'https:' || (url.protocol === 'http:' && local) ? url.href : '';
    } catch { return ''; }
  }
  function openMap() {
    if (!mapUrl) return;
    const url = new URL(mapUrl); url.searchParams.set('return', location.origin);
    mapWin = window.open(url.href, 'a12-site-map');   // not noopener: the map answers through window.opener
    mapSession = session;
    ui.msg.textContent = mapWin ? '地圖已在新視窗打開；選好基地後在第 4 步按「送到 A12」。' : '瀏覽器擋住了地圖視窗，請允許這個網站開新視窗後再按一次。';
    mapWin?.focus();
  }
  function onMapMessage(event) {
    if (!mapUrl || event.origin !== new URL(mapUrl).origin) return;
    const data = event.data;
    if (!data || data.type !== 'a12-site' || !data.spec || typeof data.spec !== 'object' || Array.isArray(data.spec)) return;
    const source = event.source, origin = event.origin;
    const answer = (ok, message) => { try { source.postMessage({ type: 'a12-site:received', ok, message }, origin); } catch { /* map closed */ } };
    let size = 0; try { size = JSON.stringify(data.spec).length; } catch { size = Infinity; }
    if (size > 2000000) return answer(false, '基地資料太大，請改用「下載 site.json」再到 A12 匯入。');
    if (mapSession !== session || !allowed || !ui.form.getAttribute('src')) return answer(false, '請先在 A12 視窗登入、確認已開通，再按一次「送到 A12」。');
    if (submitting || watching) return answer(false, 'A12 上一件還在計算中，完成後再按一次「送到 A12」。');
    const load = { type: 'a12:load', spec: data.spec, from: 'map' };
    formJob = null;
    mapAnswer = answer;
    answer(true, 'A12 已收到，正在帶進表單…');
    if (formReady) ui.form.contentWindow?.postMessage(load, location.origin); else pendingLoad = load;
    ui.msg.textContent = '已收到地圖選的基地。';
    ui.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.focus();
  }

  async function watch(jobId, version = session) {
    const mark = {};
    watching = mark; shownJob = jobId;
    showPanel('progress'); ui.stage.textContent = '排隊中'; ui.bar.style.width = '5%'; ui.elapsed.textContent = '';
    let failures = 0, lastStatus = '';
    const started = Date.now();
    while (watching === mark && version === session) {
      try {
        const response = await timedFetch(api() + '/api/a12/jobs/' + encodeURIComponent(jobId), { headers: auth() }, 15000);
        if (response.status === 401) { watching = null; platform.login(); ui.stage.textContent = '登入驗證已過期，請重新登入後查看任務。'; break; }
        if (!response.ok) throw Error('status ' + response.status);
        const job = await response.json();
        if (watching !== mark || version !== session) return;
        failures = 0;
        if (job.status !== lastStatus) { lastStatus = job.status; void loadHistory(); }
        if (job.status === 'completed' || job.status === 'failed') keys.clear();   // a finished job: the next press is a new job
        if (job.status === 'completed') { watching = null; await showDone(job, version); void platform.refreshMember?.(); break; }
        if (job.status === 'failed') { watching = null; showFailed(job); break; }
        const since = job.created_at ? Date.now() / 1000 - job.created_at : (Date.now() - started) / 1000;
        if (job.status === 'pending') {
          ui.stage.textContent = job.queue_position > 1 ? `排隊中（前面還有 ${job.queue_position - 1} 個任務）` : '排隊中，即將開始';
          ui.bar.style.width = '8%';
        } else {
          ui.stage.textContent = '計算中：容積、退縮、地下停車、核心範本比較、各層平面、剖面立面、檢核…';
          ui.bar.style.width = `${Math.min(92, 12 + since * 0.8)}%`;
        }
        ui.elapsed.textContent = `已經過 ${formatTime(since)}，小基地約 1～2 分鐘，基地較大時會更久，臨路雙坡道約 3～9 分鐘。可以離開此頁，之後在「我的 A12 任務」查看。`;
      } catch {
        failures += 1;
        if (failures >= FAIL_LIMIT) { ui.elapsed.textContent = '連線暫時中斷，計算仍會在背景進行，請稍後按「重新整理」查看。'; watching = null; break; }
      }
      await new Promise(resolve => setTimeout(resolve, POLL_MS));
    }
  }

  async function fetchFile(job, kind, ms = 120000) {
    const response = await timedFetch(api() + `/api/a12/jobs/${encodeURIComponent(job.job_id)}/files/${kind}`, { headers: auth() }, ms);
    if (response.status === 401) { platform.login(); throw Error('登入驗證已過期，請重新登入後下載。'); }
    if (!response.ok) throw Error('下載失敗，請稍後再試。');
    return response.blob();
  }

  async function download(job, item, button) {
    button.disabled = true;
    const version = session;
    try {
      const blob = await fetchFile(job, item.kind, 300000);
      if (version !== session) return;
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = (job.source_name || 'auto-plan') + item.suffix; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) { ui.msg.textContent = error.name === 'AbortError' ? '下載逾時，請再試一次。' : error.message; }
    finally { button.disabled = false; }
  }

  async function showImage(job, kind, version) {
    for (const tab of ui.tabs.children) tab.setAttribute('aria-selected', String(tab.dataset.kind === kind));
    const label = IMAGES.find(item => item.kind === kind)?.label || '';
    const request = ++imageRequest;   // a slower earlier tab must not replace the tab picked last
    ui.preview.hidden = true; ui.preview.alt = label; ui.previewNote.textContent = `正在載入${label}圖…`;
    try {
      const key = job.job_id + '/' + kind;
      if (!imageCache.has(key)) {
        const blob = await fetchFile(job, kind, 60000);
        if (!imageCache.has(key)) imageCache.set(key, URL.createObjectURL(blob));
      }
      if (version !== session || shownJob !== job.job_id || request !== imageRequest) return;
      previewUrl = imageCache.get(key); ui.preview.src = previewUrl; ui.preview.hidden = false;
      ui.previewNote.textContent = '點圖可在新分頁放大檢視。';
    } catch { if (version === session && request === imageRequest) ui.previewNote.textContent = `${label}圖無法載入，DXF 仍可下載。`; }
  }

  function checksTable(checks) {
    // Problems first: 不合格 → 注意 → 未檢核 → 其他; 未檢核 must stay visible so nobody reads the result as fully legal.
    const order = { FAIL: 0, WARN: 1, UNCHECKED: 2, INFO: 3, PASS: 4 };
    const rows = [...checks].sort((a, b) => (order[a.status] ?? 5) - (order[b.status] ?? 5));
    const table = el('table', 'a12-check-table');
    const head = el('tr'); for (const text of ['結果', '編號', '項目']) head.append(el('th', '', text));
    table.append(head);
    for (const item of rows) {
      const tr = el('tr', 'is-' + item.status);
      const cell = el('td'); cell.append(el('b', '', item.name || '')); if (item.detail) cell.append(el('div', 'a12-check-detail', item.detail));
      tr.append(el('td', 'a12-check-status', CHECK_LABEL[item.status] || item.status), el('td', 'a12-check-id', item.id || ''), cell);
      table.append(tr);
    }
    return table;
  }

  // ---- 不合格 → 原因、改哪一格；按鈕把那次的資料帶回表單，直接跳到要改的地方 ----
  async function jobInput(job) {
    const response = await timedFetch(api() + `/api/a12/jobs/${encodeURIComponent(job.job_id)}/input`, { headers: auth() }, 30000);
    if (!response.ok) throw Error();
    return response.json();
  }
  async function toForm(job, extra, button) {
    const version = session; button.disabled = true;
    try {
      let message = { type: 'a12:goto', ...extra };
      if (formJob !== job.job_id) {   // the form holds something else: bring this job's answers back first
        const spec = await jobInput(job);
        if (version !== session) return;   // never hand one member's site to the next member's form
        message = { ...message, type: 'a12:load', spec }; formJob = job.job_id;
      }
      ui.form.contentWindow?.postMessage(message, location.origin);
      ui.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch { ui.msg.textContent = '無法帶回這次的基地資料，請稍後再試。'; }
    finally { button.disabled = false; }
  }
  const action = (className, label, job, extra) => { const b = el('button', className, label); b.type = 'button'; b.addEventListener('click', () => { void toForm(job, extra, b); }); return b; };
  function fixCard(job, item) {
    const card = el('li'), row = el('div', 'a12-fix-do');
    card.append(el('b', '', item.title + (item.id ? `（${item.id}）` : '')));
    if (item.why) card.append(el('p', '', '原因：' + item.why));
    if (item.how) card.append(el('p', '', '怎麼改：' + item.how));
    for (const fix of item.fixes || []) row.append(action('a12-secondary', '套用：' + fix.label, job, { set: fix.set, focus: item.target, note: '已改好：' + fix.label + '。確認後再按「開始排平面」。' }));
    for (const to of item.go || []) row.append(action('a12-secondary', '去改：' + to.label, job, { focus: to.target }));
    card.append(row);
    return card;
  }
  function showFixes(job, r, spec) {
    const advice = globalThis.A12Advice, items = advice ? advice.explain(r.checks, spec) : [], tips = advice ? advice.suggestions(r.checks) : [];
    ui.fix.replaceChildren(); ui.fix.hidden = !items.length;
    if (!items.length) return;
    for (const tip of tips) {   // 計算主機真的試算過的改法放最前面
      const box = el('div', 'a12-tip'); ui.fix.append(box);
      if (!tip.ok) { box.append(el('b', '', '程式另外試過其他設定'), el('p', '', tip.text)); continue; }
      const ul = el('ul'); for (const x of tip.items) ul.append(el('li', '', x));
      box.append(el('b', '', tip.legal ? '程式試算過：改成這樣（要縮小地下室退縮）' : `程式試算過：改成這樣${tips.length > 1 ? '（不動地下室退縮）' : ''}`), ul, el('p', '', tip.result),
        action(tip.clean ? 'a12-primary' : 'a12-secondary', '套用這組設定，帶回表單', job, { set: spec ? advice.fromRun(spec, tip.set) : tip.set, focus: 'sendBtn', note: '已套用程式試算過的設定，確認後再按「開始排平面」。' }));
    }
    const ol = el('ol'); for (const item of items) ol.append(fixCard(job, item));
    ui.fix.append(el('h4', 'a12-checks-head', `不合格的 ${items.length} 項：原因和要改的地方`), ol);
  }

  async function showDone(job, version) {
    const r = job.result || {}, counts = r.counts || {}, files = job.files || [];
    clearImages();
    ui.verdict.className = 'a12-verdict ' + (r.verdict === 'PASS' ? 'is-pass' : 'is-fail');
    ui.verdict.textContent = r.verdict === 'PASS' ? '自動檢核沒有不合格項目' : `有 ${counts.FAIL || 0} 項不合格，照下面改好再算一次`;
    ui.counts.replaceChildren(...['FAIL', 'WARN', 'UNCHECKED', 'PASS'].map(status =>
      el('span', 'a12-count is-' + status + (counts[status] ? '' : ' is-zero'), `${CHECK_LABEL[status]} ${counts[status] || 0}`)));
    showFixes(job, r, null);
    if (counts.FAIL) void jobInput(job).then(spec => { if (version === session && shownJob === job.job_id) showFixes(job, r, spec); }).catch(() => {});   // with the answers of that run the reasons name the exact fields
    ui.summary.replaceChildren();
    const row = (label, value) => { ui.summary.append(el('dt', '', label), el('dd', '', value)); };
    row('方案', job.source_name || '');
    for (const [label, value] of r.facts || []) row(label, value);
    if (r.seconds) row('計算時間', formatTime(r.seconds));
    ui.tabs.replaceChildren();
    const images = IMAGES.filter(item => files.includes(item.kind));
    for (const item of images) {
      const tab = el('button', 'a12-tab', item.label); tab.type = 'button'; tab.dataset.kind = item.kind; tab.setAttribute('role', 'tab');
      tab.addEventListener('click', () => { void showImage(job, item.kind, session); });
      ui.tabs.append(tab);
    }
    ui.actions.replaceChildren();
    for (const item of FILES.filter(file => files.includes(file.kind))) {
      const button = el('button', item.primary ? 'a12-primary' : 'a12-secondary', item.label); button.type = 'button';
      button.addEventListener('click', () => { void download(job, item, button); });
      ui.actions.append(button);
    }
    ui.checks.replaceChildren();
    const checks = r.checks || [];
    const open = checks.filter(item => item.status !== 'PASS'), passed = checks.filter(item => item.status === 'PASS');
    if (open.length) {   // 不合格、注意、未檢核 always shown, so nobody reads the result as fully legal
      ui.checks.append(el('h4', 'a12-checks-head', `需要注意的項目（${open.length} 項：不合格、注意、未檢核、說明）`), checksTable(open));
    }
    if (passed.length) {
      const details = el('details');
      details.append(el('summary', '', `合格項目（${passed.length} 項）`), checksTable(passed));
      ui.checks.append(details);
    }
    showPanel('done');
    if (images.length) await showImage(job, images[0].kind, version);
    else { ui.preview.hidden = true; ui.previewNote.textContent = '這個方案沒有產生圖面，請看檢核表。'; }
  }
  ui.preview.addEventListener('click', () => { if (previewUrl) window.open(previewUrl, '_blank', 'noopener'); });

  function showFailed(job) {
    ui.failed.replaceChildren(el('p', '', job.public_error || '生成失敗，請聯絡管理員。'));
    showPanel('failed');
    const version = session;
    void jobInput(job).then(spec => {   // 算不出來時，把看得出來的填寫問題一起列出來
      if (version !== session || shownJob !== job.job_id || !globalThis.A12Advice) return;
      const found = globalThis.A12Advice.review(spec).filter(x => x.level !== 'note'); if (!found.length) return;
      const ol = el('ol'); for (const x of found) ol.append(fixCard(job, { ...x, go: [{ label: '這一格', target: x.target }] }));
      const box = el('div', 'a12-fix'); box.append(el('h4', 'a12-checks-head', '這次填的資料有這些問題'), ol); ui.failed.append(box);
    }).catch(() => {});
  }

  async function openJob(job) {
    if (job.status === 'pending' || job.status === 'processing') { void watch(job.job_id); return; }
    watching = null; shownJob = job.job_id;
    const version = session, picked = job.job_id;
    try {   // the list only carries a short result; load the full one
      const response = await timedFetch(api() + '/api/a12/jobs/' + encodeURIComponent(job.job_id), { headers: auth() }, 15000);
      if (!response.ok) throw Error();
      const full = await response.json();
      if (version !== session || shownJob !== picked) return;   // account or selection changed while loading
      if (full.status === 'completed') await showDone(full, version); else showFailed(full);
    } catch { if (version === session) ui.msg.textContent = '暫時無法取得這個任務，請稍後再試。'; }
    ui.result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function reuseInput(job, button) {
    button.disabled = true;
    const version = session;
    try {
      const spec = await jobInput(job);
      if (version !== session) return;   // never hand one member's site to the next member's form
      formJob = job.job_id;
      ui.form.contentWindow?.postMessage({ type: 'a12:load', spec }, location.origin);
      ui.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch { ui.msg.textContent = '無法帶回這次的基地資料，請稍後再試。'; }
    finally { button.disabled = false; }
  }

  async function loadHistory() {
    const version = session;
    try {
      const response = await timedFetch(api() + '/api/a12/jobs', { headers: auth() }, 15000);
      if (!response.ok) throw Error(response.status === 401 ? '登入驗證已過期，請重新登入。' : '暫時無法取得任務紀錄，請稍後重新整理。');
      const jobs = (await response.json()).jobs || [];
      if (version !== session) return jobs;
      ui.history.replaceChildren();
      for (const job of jobs) {
        const item = el('div', 'a12-row');
        const when = job.created_at ? new Date(job.created_at * 1000).toLocaleString('zh-TW', { hour12: false }) : '';
        const verdict = job.status === 'completed' ? (job.result?.verdict === 'PASS' ? '・無不合格' : `・${job.result?.counts?.FAIL || 0} 項不合格`) : '';
        item.append(el('span', 'a12-row-time', when), el('span', 'a12-row-name', job.source_name || ''),
          el('span', `a12-row-status is-${job.status}`, (STATUS_LABEL[job.status] || '處理中') + verdict));
        const open = el('button', 'a12-secondary', job.status === 'completed' ? '查看結果' : job.status === 'failed' ? '查看原因' : '查看進度');
        open.type = 'button'; open.addEventListener('click', () => { void openJob(job); });
        const reuse = el('button', 'a12-secondary', '帶回表單'); reuse.type = 'button';
        reuse.addEventListener('click', () => { void reuseInput(job, reuse); });
        item.append(open, reuse);
        ui.history.append(item);
      }
      if (!jobs.length) ui.history.append(el('p', 'a12-hint', '尚無任務。'));
      return jobs;
    } catch (error) {
      if (version === session) ui.history.replaceChildren(el('p', 'a12-hint', error.name === 'AbortError' ? '連線逾時，請稍後重新整理。' : error.message));
      return [];
    }
  }
  ui.refresh.addEventListener('click', async () => {
    const jobs = await loadHistory();
    const current = jobs.find(job => job.job_id === shownJob);
    if (current && !watching) void openJob(current);
  });

  async function refreshAccess() {
    const version = ++check, next = identity();
    if (next !== owner) { owner = next; resetSession(); }
    allowed = false; ui.work.inert = true; ui.access.hidden = false;
    if (!token()) unloadForm();
    ui.login.hidden = Boolean(token()); ui.retry.hidden = !token();
    if (!token()) { ui.notice.textContent = '請先登入會員後使用 A12-v2 自動排平面-高層建築（測試中）。'; return; }
    ui.notice.textContent = '正在確認使用權限…';
    void askPanel(version);   // on its own: a slow or missing answer must not hold up the form
    try {
      const [access, config] = await Promise.all([
        timedFetch(api() + '/api/a12/access', { headers: auth() }, 15000),
        timedFetch(api() + '/api/a12/config', {}, 15000),
      ]);
      if (version !== check) return;
      if (access.status === 401) { ui.login.hidden = false; ui.notice.textContent = '登入驗證已過期，請重新登入。'; return; }
      if (!access.ok || !config.ok) throw Error('service');
      const [a, c] = [await access.json(), await config.json()];
      if (version !== check) return;
      if (a.allowed !== true) { ui.notice.textContent = '本功能使用需管理員開通'; return; }
      if (c.enabled !== true) { ui.notice.textContent = 'A12 暫停受理新任務，請稍後再試。'; return; }
      mapUrl = siteMapUrl(c.site_map_url);   // the map choice shows only when the server names the map page
      allowed = true; ui.access.hidden = true; ui.work.inert = false;
      await loadForm(next, version);
      if (version !== check) return;
      const jobs = await loadHistory();
      const active = jobs.find(job => job.status === 'pending' || job.status === 'processing');
      if (active && !watching && version === check) void watch(active.job_id);
    } catch (error) {
      if (version !== check) return;
      ui.notice.textContent = error?.name === 'TypeError' || error?.name === 'AbortError' ? '無法連線至計算服務，請稍後重試。' : '服務暫時無法回應，請稍後重試。';
    }
  }
  ui.login.addEventListener('click', () => platform.login());
  ui.retry.addEventListener('click', () => { void refreshAccess(); });
  await refreshAccess();
  return { refreshAccess };
}
