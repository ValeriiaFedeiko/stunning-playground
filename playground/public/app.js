const $ = selector => document.querySelector(selector);
let backend = localStorage.getItem('playground-backend') || (location.hostname.endsWith('github.io') ? '' : location.origin);
let token = '', mode = 'run', tab = 'activity', current, busy = false, history = [], stream, screenshotURL;
let connected = false, connectionAttempt = 0;
let publicAccess = false, allowance, expiryTimer;
const exhausted = () => publicAccess && allowance?.remaining === 0;
const quotaNotice = document.createElement('p'); quotaNotice.id = 'quota-notice'; quotaNotice.setAttribute('role', 'status'); quotaNotice.hidden = true;
const retryConnection = document.createElement('button'); retryConnection.textContent = 'Reconnect'; retryConnection.hidden = true; retryConnection.onclick = () => connect();
document.querySelector('.configure').append(quotaNotice);
const connectionNotice = document.createElement('p');
connectionNotice.id = 'connection-notice';
connectionNotice.setAttribute('role', 'status');
connectionNotice.hidden = true;
document.querySelector('.workspace').prepend(connectionNotice);
connectionNotice.after(retryConnection);
function showAllowance(value) {
  allowance = value;
  quotaNotice.hidden = !publicAccess;
  quotaNotice.textContent = `${value.remaining} of ${value.limit} requests remaining. Resets ${new Date(value.expires).toLocaleString()}. Results are temporary (up to one hour) and may be removed earlier when storage is full or the service restarts.`;
  clearTimeout(expiryTimer);
  expiryTimer = setTimeout(() => connectionState('Session expired', 'Reconnect to start a new visitor session. Previous results are no longer accessible.'), Math.max(1, value.expires - Date.now()));
  $('#execute').disabled = busy || !connected || exhausted(); syncPlannerForm();
}
function connectionState(label, message = '', ready = false) {
  connected = ready;
  $('#connection-status').textContent = label;
  $('#connection-status').dataset.state = ready ? 'connected' : 'disconnected';
  connectionNotice.textContent = message;
  connectionNotice.hidden = !message;
  $('#connection-error').textContent = message;
  $('#execute').disabled = busy || !ready || exhausted();
  retryConnection.hidden = ready || !publicAccess;
  syncPlannerForm();
  if (!ready) { $('#ai').disabled = true; $('#ai').checked = false; }
}
function connectionFailure(error) {
  let label = 'Connection failed', message = error.message;
  if (publicAccess) { connectionState(error.status === 401 ? 'Session expired' : label, message); return; }
  if (error.status === 401) { label = 'Token rejected'; message = 'The backend rejected your token (401). Open Connection and enter the current PLAYGROUND_TOKEN from Render.'; }
  else if (error.status === 403) { label = 'Access blocked'; message = `The backend blocked this website (403). ALLOWED_ORIGIN on Render must include ${location.origin}.`; }
  else if (error instanceof TypeError) message = `Cannot reach the backend. Check its HTTPS URL and Render status. ALLOWED_ORIGIN must include ${location.origin}.`;
  else if (error.name === 'TimeoutError') { label = 'Connection timed out'; message = 'Backend took too long to respond. Wait for Render to finish starting, then reconnect.'; }
  else if (error.status === 404) message = 'The backend connection-check endpoint is missing. Deploy the updated backend, then reconnect.';
  connectionState(label, message);
  console.warn(`[Playground] ${label}${error.status ? ` (HTTP ${error.status})` : ''}`);
}
const labels = { plan: 'Explore & plan', generate: 'Generate test', run: 'Run in browser', heal: 'Diagnose & heal' };
function notify(message) { $('#toast').textContent = message; $('#toast').style.display = 'block'; clearTimeout(notify.timer); notify.timer = setTimeout(() => $('#toast').style.display = 'none', 5500); }
async function api(route, options = {}) {
  if (!backend) throw Error('Connect a backend first.');
  let response;
  try {
    response = await fetch(`${backend}${route}`, { ...options, headers: { ...(!publicAccess && token ? { Authorization: `Bearer ${token}` } : {}), ...(options.body || (publicAccess && options.method) ? { 'Content-Type': 'application/json' } : {}) } });
  } catch (error) { if (!['/api/health', '/api/session'].includes(route) && error.name !== 'AbortError') connectionFailure(error); throw error; }
  if (!response.ok) {
    const data = await response.json().catch(() => ({})); const error = new Error(data.error || `Backend returned ${response.status}`); error.status = response.status;
    if (![ '/api/health', '/api/session' ].includes(route) && [401, 403].includes(response.status)) connectionFailure(error);
    throw error;
  }
  return response;
}
async function connect() {
  const attempt = ++connectionAttempt;
  connectionState('Checking connection');
  $('#ai').disabled = true; $('#ai').checked = false;
  try {
    if (!backend) { connectionState('Not connected', 'Open Connection to enter your backend URL and access token.'); return false; }
    const health = await (await api('/api/health', { signal: AbortSignal.timeout(60000) })).json();
    if (attempt !== connectionAttempt) return false;
    publicAccess = health.access === 'public';
    if (publicAccess) {
      if (backend !== location.origin) throw Error('Open the playground on its backend website to use public visitor sessions.');
      $('#connection').hidden = true; $('#ai').closest('label').hidden = true;
      const session = await (await api('/api/session', { method: 'POST', body: '{}' })).json();
      stream?.abort();
      history = await (await api('/api/jobs')).json(); current = undefined;
      setBusy(false);
      $('#job-id').textContent = 'NO RUN SELECTED';
      $('#run-status').textContent = 'Ready when you are';
      $('#result-panel').replaceChildren(pre('Start a run or choose a result from Session history.'));
      showAllowance(session); renderHistory();
      connectionState('Visitor session ready', '', true);
      const pending = history.find(j => ['queued', 'running'].includes(j.status));
      if (pending) { update(pending); setBusy(true); void watchJob(pending); }
      return true;
    }
    if (health.authentication) {
      if (!token) { connectionState('Sign-in required', 'Backend is online. Open Connection and enter your backend access token to run a skill.'); return false; }
      await api('/api/session', { signal: AbortSignal.timeout(15000) });
    }
    if (attempt !== connectionAttempt) return false;
    connectionState(health.authentication ? 'Connected · token verified' : 'Local backend online', '', true);
    $('#ai').disabled = !health.ai; $('#ai-hint').textContent = health.ai ? 'Available' : 'Not configured';
    return true;
  } catch (error) {
    if (attempt === connectionAttempt) connectionFailure(error);
    return false;
  }
}
$('#connection').onclick = () => { $('#backend').value = backend; $('#connection-dialog').showModal(); };
$('#save-connection').onclick = async () => {
  $('#save-connection').disabled = true; $('#connection-error').textContent = '';
  try {
    const url = new URL($('#backend').value.trim());
    if (!['http:', 'https:'].includes(url.protocol)) throw Error('Use an HTTP or HTTPS backend URL.');
    if (location.protocol === 'https:' && url.protocol !== 'https:') throw Error('This website uses HTTPS. Enter the HTTPS address provided by Render.');
    if (url.username || url.password) throw Error('Enter the backend URL without credentials. Use the token field below.');
    backend = url.origin; token = $('#access-token').value.trim(); localStorage.setItem('playground-backend', backend);
    if (await connect()) { $('#connection-dialog').close(); notify('Backend connection verified. Ready to run.'); }
  } catch (error) { $('#connection-error').textContent = error.message; }
  finally { $('#save-connection').disabled = false; }
};
for (const button of document.querySelectorAll('[data-mode]')) button.onclick = () => { if (busy) return; mode = button.dataset.mode; for (const b of document.querySelectorAll('[data-mode]')) { b.classList.toggle('selected', b === button); b.setAttribute('aria-pressed', String(b === button)); } $('#execute').textContent = `${labels[mode]} ↗`; };
function syncPlannerForm() {
  const doc = $('#preview').contentDocument;
  const input = doc?.querySelector('#task-input');
  const button = doc?.querySelector('[data-testid="add-task"]');
  if (!input || !button) return;
  input.disabled = mode === 'plan' && busy;
  button.disabled = mode === 'plan' && (busy || !connected || exhausted());
  button.textContent = mode === 'plan' && busy ? 'Preparing plan…' : ($('#variant').value === 'renamed' ? 'Create task' : 'Add task');
}
function submitPreviewTask(event) {
  if (mode !== 'plan') return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (busy || !connected || exhausted()) return;
  const task = $('#preview').contentDocument.querySelector('#task-input').value.trim();
  if (!task) return notify('Enter a task to plan.');
  $('#task').value = task;
  void execute();
}
function bindPreview() {
  // Capture before the standalone demo handler, including its broken-action variant.
  $('#preview').contentDocument?.querySelector('#task-form')?.addEventListener('submit', submitPreviewTask, true);
  syncPlannerForm();
}
$('#preview').addEventListener('load', bindPreview);
bindPreview();
for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click', syncPlannerForm);
function reset() { $('#preview').src = `./demo.html?variant=${$('#variant').value}`; }
$('#variant').onchange = reset; $('#reset').onclick = reset;
for (const button of document.querySelectorAll('[data-tab]')) button.onclick = () => { tab = button.dataset.tab; for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b === button)); render(); };
function pre(text) { const element = document.createElement('pre'); element.textContent = text; return element; }
function renderHistory() {
  const container = $('#history'); container.replaceChildren();
  for (const j of [...history].reverse()) { const button = document.createElement('button'); button.className = 'history-row'; const title = document.createElement('strong'); title.textContent = labels[j.options.mode]; const variant = document.createElement('span'); variant.textContent = j.options.task; const status = document.createElement('span'); status.textContent = j.result?.outcome || j.status; button.append(title, variant, status); button.onclick = async () => { if (busy) return; try { current = publicAccess ? await (await api(`/api/jobs/${j.id}`)).json() : j; if (current.result?.plan) $('[data-tab="plan"]').click(); else render(); } catch (error) { notify(error.message); } }; container.append(button); }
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
  else if (tab === 'analysis') panel.append(pre(result.analysis || (publicAccess ? 'AI analysis is unavailable for public visitors.' : 'No model was called. Enable AI analysis after configuring OPENAI_API_KEY and OPENAI_MODEL on the backend.')));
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
function setBusy(value) { busy = value; $('#execute').disabled = value || !connected || exhausted(); $('#cancel').hidden = !value; $('#variant').disabled = value; $('#task').disabled = value; $('#connection').disabled = value; syncPlannerForm(); }
async function execute() {
  if (busy || !connected || exhausted()) return;
  const task = $('#task').value.trim(); if (!task) return notify('Enter a task to test.'); setBusy(true);
  if (mode === 'plan') $('[data-tab="activity"]').click();
  try {
    const job = await (await api('/api/jobs', { method: 'POST', body: JSON.stringify({ mode, variant: $('#variant').value, task, ai: $('#ai').checked }) })).json(); update(job);
    if (publicAccess) showAllowance(await (await api('/api/session')).json());
    await watchJob(job);
  } catch (error) {
    if (error.name !== 'AbortError') notify(error.message);
    if (publicAccess && error.status === 429) {
      try { showAllowance(await (await api('/api/session')).json()); } catch { /* Connection errors are displayed by api. */ }
    }
  }
  finally { setBusy(Boolean(connected && current && ['running', 'queued'].includes(current.status))); }
}
async function watchJob(job) {
  try {
    stream = new AbortController();
    const response = await api(`/api/jobs/${job.id}/events`, { signal: stream.signal });
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
    while (true) { const { done, value } = await reader.read(); if (done) break; buffer += decoder.decode(value, { stream: true }); let end; while ((end = buffer.indexOf('\n\n')) >= 0) { const packet = buffer.slice(0, end); buffer = buffer.slice(end + 2); if (packet.startsWith('data: ')) update(JSON.parse(packet.slice(6))); } }
    // Reconcile state if a proxy ended a stream early.
    update(await (await api(`/api/jobs/${job.id}`)).json());
    if (current.options.mode === 'plan' && current.result?.outcome === 'planned') $('[data-tab="plan"]').click();
    if (['running', 'queued'].includes(current.status)) notify('Progress stream disconnected. Run may still be active; use Cancel before starting another.');
  } catch (error) { if (error.name !== 'AbortError') notify(error.message); }
  finally { setBusy(Boolean(connected && current && ['running', 'queued'].includes(current.status))); }
}
$('#execute').onclick = execute;
$('#cancel').onclick = async () => { if (!current) return; try { update(await (await api(`/api/jobs/${current.id}`, { method: 'DELETE' })).json()); stream?.abort(); setBusy(false); } catch (error) { notify(error.message); } };
$('#clear-history').onclick = () => { if (busy) return notify('Wait for the current run to finish.'); history = []; renderHistory(); };
async function bootstrap() {
  // Detect public hosting before honoring an old private backend preference.
  if (!location.hostname.endsWith('github.io')) {
    try {
      const response = await fetch('/api/health', { signal: AbortSignal.timeout(60000) });
      const health = response.ok && await response.json();
      if (health.access === 'public') { publicAccess = true; backend = location.origin; }
    } catch { /* connect provides the actionable connection error. */ }
  }
  await connect();
}
bootstrap();
