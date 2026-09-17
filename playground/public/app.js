const $ = selector => document.querySelector(selector);
let backend = localStorage.getItem('playground-backend') || (location.hostname.endsWith('github.io') ? '' : location.origin);
let token = '', mode = 'run', tab = 'activity', current, busy = false, history = [], stream, screenshotURL;
const labels = { plan: 'Explore & plan', generate: 'Generate test', run: 'Run in browser', heal: 'Diagnose & heal' };
function notify(message) { $('#toast').textContent = message; $('#toast').style.display = 'block'; clearTimeout(notify.timer); notify.timer = setTimeout(() => $('#toast').style.display = 'none', 5500); }
async function api(route, options = {}) {
  if (!backend) throw Error('Connect a backend first.');
  const response = await fetch(`${backend}${route}`, { ...options, headers: { Authorization: token ? `Bearer ${token}` : '', ...(options.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (!response.ok) { const data = await response.json().catch(() => ({})); throw Error(data.error || `Backend returned ${response.status}`); }
  return response;
}
async function connect() {
  try { const health = await (await api('/api/health')).json(); $('#connection-status').textContent = health.authentication ? 'Backend · token required' : 'Local backend online'; $('#ai').disabled = !health.ai; $('#ai').checked = false; $('#ai-hint').textContent = health.ai ? 'Available' : 'Not configured'; }
  catch { $('#connection-status').textContent = 'Backend offline'; $('#ai').disabled = true; $('#ai').checked = false; }
}
$('#connection').onclick = () => { $('#backend').value = backend; $('#connection-dialog').showModal(); };
$('#save-connection').onclick = async () => {
  try { const url = new URL($('#backend').value); if (!['http:', 'https:'].includes(url.protocol)) throw Error('Use an HTTP or HTTPS backend URL.'); backend = url.origin; token = $('#access-token').value; localStorage.setItem('playground-backend', backend); $('#connection-dialog').close(); await connect(); }
  catch (error) { notify(error.message); }
};
for (const button of document.querySelectorAll('[data-mode]')) button.onclick = () => { if (busy) return; mode = button.dataset.mode; for (const b of document.querySelectorAll('[data-mode]')) { b.classList.toggle('selected', b === button); b.setAttribute('aria-pressed', String(b === button)); } $('#execute').textContent = `${labels[mode]} ↗`; };
function reset() { $('#preview').src = `./demo.html?variant=${$('#variant').value}`; }
$('#variant').onchange = reset; $('#reset').onclick = reset;
for (const button of document.querySelectorAll('[data-tab]')) button.onclick = () => { tab = button.dataset.tab; for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b === button)); render(); };
function pre(text) { const element = document.createElement('pre'); element.textContent = text; return element; }
function renderHistory() {
  const container = $('#history'); container.replaceChildren();
  for (const j of [...history].reverse()) { const button = document.createElement('button'); button.className = 'history-row'; const title = document.createElement('strong'); title.textContent = labels[j.options.mode]; const variant = document.createElement('span'); variant.textContent = j.options.variant; const status = document.createElement('span'); status.textContent = j.result?.outcome || j.status; button.append(title, variant, status); button.onclick = () => { if (busy) return; current = j; render(); }; container.append(button); }
  if (!history.length) container.textContent = 'No runs in this tab yet.';
}
function render() {
  if (!current) return;
  $('#job-id').textContent = current.id.slice(0, 8).toUpperCase();
  $('#run-status').textContent = current.result?.outcome || current.status;
  const panel = $('#result-panel'); panel.replaceChildren(); const result = current.result;
  if (tab === 'activity') {
    for (const event of current.events) { const row = document.createElement('div'); row.className = 'event'; const time = document.createElement('time'); time.textContent = new Date(event.time).toLocaleTimeString(); const text = document.createElement('span'); text.textContent = event.text; row.append(time, text); panel.append(row); }
    panel.scrollTop = panel.scrollHeight;
  } else if (!result) panel.append(pre('Results appear when execution finishes.'));
  else if (tab === 'plan') panel.append(pre(result.plan));
  else if (tab === 'code') panel.append(pre(result.code + (result.diff ? `\n// Verified repair\n${result.diff}` : '')));
  else if (tab === 'analysis') panel.append(pre(result.analysis || 'No model was called. Enable AI analysis after configuring OPENAI_API_KEY and OPENAI_MODEL on the backend.'));
  else {
    const badge = document.createElement('span'); badge.className = `badge ${result.outcome}`; badge.textContent = result.outcome.toUpperCase(); panel.append(badge);
    const description = document.createElement('p'); description.textContent = result.diagnosis || result.checks.join(' · ') || 'Live page exploration completed.'; panel.append(description);
    const downloads = document.createElement('div'); downloads.className = 'downloads';
    for (const file of ['test.spec.ts', 'trace.zip', 'report.json']) { const b = document.createElement('button'); b.textContent = `↓ ${file}`; b.onclick = () => download(current.id, file).catch(error => notify(error.message)); downloads.append(b); } panel.append(downloads);
    const id = current.id;
    api(`/api/jobs/${id}/artifact/screenshot.png`).then(r => r.blob()).then(blob => { if (tab !== 'evidence' || current.id !== id) return; if (screenshotURL) URL.revokeObjectURL(screenshotURL); screenshotURL = URL.createObjectURL(blob); const image = document.createElement('img'); image.src = screenshotURL; image.alt = 'Actual browser state at the end of execution'; image.className = 'evidence-img'; panel.append(image); }).catch(() => {});
  }
}
async function download(id, file) { const blob = await (await api(`/api/jobs/${id}/artifact/${file}`)).blob(); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function update(job) { current = job; const index = history.findIndex(j => j.id === job.id); if (index < 0) history.push(job); else history[index] = job; renderHistory(); render(); }
function setBusy(value) { busy = value; $('#execute').disabled = value; $('#cancel').hidden = !value; $('#variant').disabled = value; $('#task').disabled = value; $('#connection').disabled = value; }
$('#execute').onclick = async () => {
  const task = $('#task').value.trim(); if (!task) return notify('Enter a task to test.'); setBusy(true);
  try {
    const job = await (await api('/api/jobs', { method: 'POST', body: JSON.stringify({ mode, variant: $('#variant').value, task, ai: $('#ai').checked }) })).json(); update(job);
    stream = new AbortController();
    const response = await api(`/api/jobs/${job.id}/events`, { signal: stream.signal });
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
    while (true) { const { done, value } = await reader.read(); if (done) break; buffer += decoder.decode(value, { stream: true }); let end; while ((end = buffer.indexOf('\n\n')) >= 0) { const packet = buffer.slice(0, end); buffer = buffer.slice(end + 2); if (packet.startsWith('data: ')) update(JSON.parse(packet.slice(6))); } }
    // Reconcile state if a proxy ended a stream early.
    update(await (await api(`/api/jobs/${job.id}`)).json());
    if (['running', 'queued'].includes(current.status)) notify('Progress stream disconnected. Run may still be active; use Cancel before starting another.');
  } catch (error) { if (error.name !== 'AbortError') notify(error.message); }
  finally { setBusy(Boolean(current && ['running', 'queued'].includes(current.status))); }
};
$('#cancel').onclick = async () => { if (!current) return; try { update(await (await api(`/api/jobs/${current.id}`, { method: 'DELETE' })).json()); stream?.abort(); setBusy(false); } catch (error) { notify(error.message); } };
$('#clear-history').onclick = () => { if (busy) return notify('Wait for the current run to finish.'); history = []; renderHistory(); };
connect();
