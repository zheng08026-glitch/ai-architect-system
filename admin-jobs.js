// Owner-only 所有生成紀錄. Images and files are fetched with the owner's token and shown as blob URLs.
const STATUS_LABELS = { completed: '完成', failed: '失敗', pending: '排隊中', processing: '處理中', finalizing: '整理成果中' };
const DAY = 86400000;

export function isOwnerProfile(profile) {
  return Boolean(profile && (profile.can_manage_full_features === true || profile.is_primary_admin === true));
}

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const formatTime = value => (value ? new Date(value * 1000).toLocaleString('zh-TW', { hour12: false }) : '');
const isoDay = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined || seconds < 0) return '';
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分 ${seconds % 60} 秒`;
  return `${Math.floor(minutes / 60)} 小時 ${minutes % 60} 分`;
}

export function buildQuery(filters, page) {
  const params = new URLSearchParams();
  for (const key of ['email', 'system', 'status', 'from', 'to']) {
    const value = String(filters[key] || '').trim();
    if (value) params.set(key, value);
  }
  params.set('page', String(page || 1));
  return `/api/admin/jobs?${params}`;
}

export function mountJobs(host, { request, readContext }) {
  const find = id => host.querySelector('#' + id);
  const form = find('jobsFilters'), list = find('jobsList'), summary = find('jobsSummary');
  const message = find('jobsMessage'), pager = find('jobsPager'), systemSelect = find('jobsSystem');
  const dialog = find('jobDetail'), detailTitle = find('jobDetailTitle'), detailBody = find('jobDetailContent');
  let revision = 0, detailRevision = 0, page = 1, loaded = false, blobUrls = [], detailUrls = [];
  let observer = null;

  const defaults = () => {
    const today = new Date();
    return { email: '', system: '', status: '', from: isoDay(new Date(today.getTime() - 6 * DAY)), to: isoDay(today) };
  };
  const readFilters = () => Object.fromEntries(['email', 'system', 'status', 'from', 'to']
    .map(key => [key, form.elements[key].value]));
  const writeFilters = values => Object.entries(values).forEach(([key, value]) => { form.elements[key].value = value; });
  writeFilters(defaults());

  async function fetchBlob(path) {
    const { token, base, allowed } = readContext();
    if (!allowed || !token) throw new Error('請先以擁有者帳號登入。');
    const response = await fetch(base + path, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (!response.ok) throw Object.assign(new Error(response.status === 404 ? '找不到檔案' : '檔案載入失敗'), { status: response.status });
    return response.blob();
  }
  const revoke = urls => { urls.forEach(url => URL.revokeObjectURL(url)); urls.length = 0; };

  async function download(path, filename) {
    const url = URL.createObjectURL(await fetchBlob(path));
    const link = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function loadThumb(image) {
    const jobId = image.dataset.thumb;
    image.removeAttribute('data-thumb');
    fetchBlob(`/api/admin/jobs/${jobId}/thumb`).then(blob => {
      const url = URL.createObjectURL(blob); blobUrls.push(url);
      image.src = url; image.closest('.job-thumb')?.classList.add('has-image');
    }).catch(() => image.closest('.job-thumb')?.classList.add('no-image'));
  }

  function card(job) {
    const who = job.is_guest ? '訪客' : job.member_email;
    const status = STATUS_LABELS[job.status] || job.status;
    const cost = job.cost ? (job.usage_refunded ? `扣 ${job.cost} 次・已退額度` : `扣 ${job.cost} 次`) : '未扣額度';
    return `
      <button type="button" class="job-card job-${escapeHtml(job.status)}" data-job="${escapeHtml(job.job_id)}">
        <span class="job-thumb"><img alt="" data-thumb="${escapeHtml(job.job_id)}"><span class="job-thumb-label">${escapeHtml(job.system_id)}</span></span>
        <span class="job-card-body">
          <span class="job-card-top"><strong>${escapeHtml(job.system_id)}</strong><span class="job-status">${escapeHtml(status)}</span></span>
          <span class="job-email">${escapeHtml(who)}</span>
          <span>${escapeHtml(formatTime(job.created_at))}${job.duration_seconds !== null ? `・${escapeHtml(formatDuration(job.duration_seconds))}` : ''}</span>
          <span class="job-meta">${escapeHtml(job.worker || '—')}・${escapeHtml(cost)}</span>
          ${job.error ? `<span class="job-error">${escapeHtml(job.error.split('\n')[0].slice(0, 140))}</span>` : ''}
        </span>
      </button>`;
  }

  function render(data) {
    revoke(blobUrls); observer?.disconnect();
    const current = systemSelect.value;
    systemSelect.innerHTML = '<option value="">全部系統</option>' + (data.systems || [])
      .map(system => `<option value="${escapeHtml(system)}">${escapeHtml(system)}</option>`).join('');
    systemSelect.value = current;
    summary.textContent = `符合條件共 ${data.total} 筆・第 ${data.page} / ${data.pages} 頁`;
    list.innerHTML = data.jobs.length ? data.jobs.map(card).join('') : '<p class="admin-page-message">沒有符合條件的紀錄。</p>';
    pager.innerHTML = data.pages > 1 ? `
      <button type="button" class="text-button" data-page="${data.page - 1}" ${data.page <= 1 ? 'disabled' : ''}>上一頁</button>
      <span>${data.page} / ${data.pages}</span>
      <button type="button" class="text-button" data-page="${data.page + 1}" ${data.page >= data.pages ? 'disabled' : ''}>下一頁</button>` : '';
    observer = new IntersectionObserver(entries => entries.forEach(entry => {
      // Observe the visible frame: the <img> stays display:none until it has a source.
      if (entry.isIntersecting) { observer.unobserve(entry.target); loadThumb(entry.target.querySelector('img[data-thumb]')); }
    }), { rootMargin: '200px' });
    list.querySelectorAll('.job-thumb').forEach(frame => observer.observe(frame));
  }

  async function load(nextPage = 1) {
    const version = ++revision;
    page = nextPage; loaded = true;
    message.textContent = '載入中…';
    try {
      const data = await request(buildQuery(readFilters(), page));
      if (version !== revision) return;
      message.textContent = '';
      render(data);
    } catch (error) {
      if (error.stale || version !== revision) return;
      message.textContent = error.message || '生成紀錄載入失敗，請稍後重試。';
    }
  }

  function fileLink(jobId, file) {
    const path = `/api/admin/jobs/${jobId}/files/${encodeURIComponent(file.root)}/${file.path.split('/').map(encodeURIComponent).join('/')}`;
    return { path, name: file.name };
  }

  function mediaBlock(jobId, files, title) {
    if (!files.length) return `<section class="job-detail-section"><h3>${title}</h3><p class="admin-page-message">沒有檔案。</p></section>`;
    return `<section class="job-detail-section"><h3>${title}</h3><div class="job-media">${files.map((file, index) => {
      const { path } = fileLink(jobId, file);
      const size = file.bytes >= 1048576 ? `${(file.bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(file.bytes / 1024))} KB`;
      const preview = file.kind === 'image' ? `<img alt="${escapeHtml(file.name)}" data-media="${escapeHtml(path)}">`
        : file.kind === 'video' ? `<video controls preload="none" data-media="${escapeHtml(path)}"></video>` : '<span class="job-file-icon">檔案</span>';
      return `<figure class="job-media-item">${preview}<figcaption><span>${escapeHtml(file.name)}・${size}</span>
        <button type="button" class="text-button" data-download="${escapeHtml(path)}?download=1" data-name="${escapeHtml(file.name)}" data-index="${index}">下載</button></figcaption></figure>`;
    }).join('')}</div></section>`;
  }

  async function openDetail(jobId, opener) {
    const version = ++detailRevision;
    revoke(detailUrls);
    detailTitle.textContent = '載入中…';
    detailBody.innerHTML = '';
    if (!dialog.open) dialog.showModal();
    dialog.dataset.opener = opener ? 'card' : '';
    try {
      const job = await request(`/api/admin/jobs/${jobId}`);
      if (version !== detailRevision || !dialog.open) return;
      const outputs = job.files.filter(file => file.group === 'output');
      const inputs = job.files.filter(file => file.group === 'input');
      const prompts = Object.entries(job.prompts || {});
      const options = Object.entries(job.options || {});
      detailTitle.textContent = `${job.system_id}｜${STATUS_LABELS[job.status] || job.status}`;
      detailBody.innerHTML = `
        <dl class="job-facts">
          <div><dt>會員</dt><dd>${escapeHtml(job.is_guest ? '訪客' : job.member_email)}</dd></div>
          <div><dt>送出</dt><dd>${escapeHtml(formatTime(job.created_at))}</dd></div>
          <div><dt>結束</dt><dd>${escapeHtml(formatTime(job.finished_at) || '—')}</dd></div>
          <div><dt>花費時間</dt><dd>${escapeHtml(formatDuration(job.duration_seconds) || '—')}</dd></div>
          <div><dt>處理主機</dt><dd>${escapeHtml(job.worker || '—')}</dd></div>
          <div><dt>額度</dt><dd>${job.cost ? `扣 ${job.cost} 次${job.usage_refunded ? '・已退額度' : ''}` : '未扣額度'}</dd></div>
          <div><dt>任務編號</dt><dd class="job-id">${escapeHtml(job.job_id)}</dd></div>
        </dl>
        ${job.error ? `<section class="job-detail-section"><h3>失敗原因（僅擁有者可見）</h3><pre class="job-error-full">${escapeHtml(job.error)}</pre></section>` : ''}
        <section class="job-detail-section"><h3>提示詞</h3>${prompts.length
          ? prompts.map(([key, value]) => `<p class="job-prompt"><span>${escapeHtml(key)}</span>${escapeHtml(value)}</p>`).join('')
          : `<p class="admin-page-message">${job.prompt_saved ? '未填寫提示詞。' : '這筆紀錄未保存提示詞（2026-12-03 之前完成的任務沒有保存）。'}</p>`}</section>
        ${job.output_text ? `<section class="job-detail-section"><h3>生成文字</h3><pre class="job-text">${escapeHtml(job.output_text)}</pre></section>` : ''}
        ${options.length ? `<section class="job-detail-section"><h3>選項</h3><p>${options.map(([key, value]) => `${escapeHtml(key)}：${escapeHtml(typeof value === 'object' ? JSON.stringify(value) : value)}`).join('　')}</p></section>` : ''}
        ${mediaBlock(job.job_id, outputs, `成果（${outputs.length}）${job.zip_available ? ` <button type="button" class="text-button" data-zip="${escapeHtml(job.job_id)}" data-name="${escapeHtml(job.system_id)}-${escapeHtml(job.job_id.slice(0, 8))}.zip">打包下載 ZIP</button>` : ''}`)}
        ${mediaBlock(job.job_id, inputs, `使用者上傳（${inputs.length}）`)}`;
      detailBody.querySelectorAll('[data-media]').forEach(element => {
        fetchBlob(element.dataset.media).then(blob => {
          if (version !== detailRevision) return;
          const url = URL.createObjectURL(blob); detailUrls.push(url); element.src = url;
        }).catch(() => element.replaceWith(Object.assign(document.createElement('span'), { className: 'job-file-icon', textContent: '無法載入' })));
      });
    } catch (error) {
      if (error.stale || version !== detailRevision) return;
      detailTitle.textContent = '無法載入明細';
      detailBody.innerHTML = `<p class="admin-page-message">${escapeHtml(error.message || '請稍後重試。')}</p>`;
    }
  }

  form.addEventListener('submit', event => { event.preventDefault(); void load(1); });
  find('jobsReset').addEventListener('click', () => { writeFilters(defaults()); void load(1); });
  pager.addEventListener('click', event => {
    const button = event.target.closest('[data-page]');
    if (button && !button.disabled) void load(Number(button.dataset.page));
  });
  list.addEventListener('click', event => {
    const target = event.target.closest('[data-job]');
    if (target) void openDetail(target.dataset.job, target);
  });
  detailBody.addEventListener('click', event => {
    const button = event.target.closest('[data-download], [data-zip]');
    if (!button) return;
    const path = button.dataset.zip ? `/api/admin/jobs/${button.dataset.zip}/outputs.zip` : button.dataset.download;
    button.disabled = true;
    download(path, button.dataset.name).catch(error => { button.textContent = error.message; })
      .finally(() => { button.disabled = false; });
  });
  find('jobDetailClose').addEventListener('click', () => dialog.close());
  // The close event arrives after close(); if another detail was opened meanwhile, leave it alone.
  dialog.addEventListener('close', () => { if (dialog.open) return; ++detailRevision; revoke(detailUrls); detailBody.innerHTML = ''; });

  return {
    get loaded() { return loaded; },
    load: () => load(page),
    clear() {
      ++revision; ++detailRevision; loaded = false; observer?.disconnect();
      revoke(blobUrls); revoke(detailUrls);
      list.innerHTML = ''; summary.textContent = ''; pager.innerHTML = ''; message.textContent = '';
      if (dialog.open) dialog.close();
    },
  };
}
