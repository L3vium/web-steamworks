import { appKey, hasPermission, loadHandle } from './js/fs.js';
import { EXCEL, readProject, writeAppId, writeBuildFiles } from './js/project.js';
import { makeZip } from './js/zip.js';

const $ = (s) => document.querySelector(s);
const S = chrome.storage.session;
const L = chrome.storage.local;
const HOST = 'https://partner.steamgames.com';

// Steam checklist items Start fills in; the rest are tagged "manual".
const AUTO = /^(basic info|descriptions|system requirements|5 or more screenshots|capsule images|library assets|support info|developer and publisher names|app icon|shortcut icon|gameplay trailer visible on store)/i;

const st = { tab: null, appId: null, steamName: '', handle: null, granted: false, analysis: null, run: null };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const openWindow = (params) => chrome.windows.create({ url: `window.html?${new URLSearchParams(params)}`, type: 'popup', width: 420, height: 320 });
const running = () => st.run?.status === 'running';

function readTab(tab) {
  if (!tab?.url?.startsWith(HOST)) return {};
  const m = tab.url.match(/\/(?:apps\/[a-z]+|editbyappid)\/(\d+)/) || tab.url.match(/[?&]appid=(\d+)/i) || (tab.title || '').match(/\(\s*(\d{4,})\s*\)/);
  const name = (tab.title || '').replace(/^[^:]*:\s*/, '').replace(/\s*\(\s*\d+\s*\)\s*$/, '').trim();
  return { appId: m?.[1] || null, name };
}

// ---------------- header
function renderHeader() {
  const onApp = !!st.appId;
  $('#appOnly').hidden = !onApp;
  $('#delete').hidden = !onApp;
  $('#offApp').hidden = onApp;
  const game = st.analysis?.game || st.steamName;
  $('#name').textContent = onApp ? game || `App ${st.appId}` : 'Steamworks Auto Completer';
  $('#meta').innerHTML = onApp
    ? `App <b>${esc(st.appId)}</b> · ${st.handle ? `<b>${esc(st.handle.name)}</b>` : 'no folder'}`
    : 'Not on a Steamworks app';
}

// ---------------- Steam checklist (cached per app, refresh on demand)
function renderChecklist(cl) {
  if (typeof cl?.total !== 'number') { $('#clNum').textContent = '–'; $('#clBar').style.width = '0'; $('#clMore').hidden = true; return; }
  $('#clNum').textContent = `${cl.done}/${cl.total}`;
  $('#clNum').className = `num ${cl.done === cl.total ? 'ok' : ''}`;
  $('#clBar').style.width = `${cl.total ? (cl.done / cl.total) * 100 : 0}%`;
  const open = (cl.items || []).filter((i) => !i.done && !i.recommended);
  $('#clMore').hidden = !open.length;
  $('#clSum').textContent = `${open.length} remaining`;
  $('#clList').innerHTML = open.map((i) => `<li class="${AUTO.test(i.label) ? '' : 'manual'}"><a href="#" data-href="${esc(i.href)}">${esc(i.label)}</a><span class="tag">${AUTO.test(i.label) ? 'auto' : 'manual'}</span></li>`).join('');
}

async function refreshChecklist() {
  if (!st.appId || running()) return;
  $('#clRefresh').classList.add('spin');
  try {
    const r = await chrome.runtime.sendMessage({ type: 'checklist', tabId: st.tab.id, appId: st.appId });
    if (typeof r?.total === 'number') renderChecklist(r);
  } finally {
    $('#clRefresh').classList.remove('spin');
  }
}

$('#clRefresh').addEventListener('click', refreshChecklist);
$('#clList').addEventListener('click', (e) => {
  const href = e.target.dataset?.href;
  if (href) { e.preventDefault(); chrome.tabs.create({ url: new URL(href, HOST).href }); }
});

// ---------------- folder (one per App ID; access is granted per browser session)
function renderFolder() {
  const a = st.analysis;
  $('#folder').textContent = st.handle ? st.handle.name : 'Choose this game\'s folder…';
  $('#pick').classList.toggle('empty', !st.handle);
  $('#grant').hidden = !st.handle || st.granted;
  $('#fRefresh').disabled = !st.granted;
  const issues = a ? [...a.warnings.map((t) => ({ t, bad: true })), ...a.missing.map((t) => ({ t }))] : [];
  $('#fNum').textContent = !st.handle ? '' : !st.granted ? 'locked' : !a ? '–' : issues.length ? `${issues.length} issue${issues.length > 1 ? 's' : ''}` : 'ready';
  $('#fNum').className = `num ${a && !issues.length ? 'ok' : issues.length ? 'warn' : ''}`;
  $('#fMore').hidden = !issues.length;
  $('#fSum').textContent = a ? `Show issues · checked ${new Date(a.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '';
  $('#fList').innerHTML = issues.map((i) => `<li class="${i.bad ? 'bad' : ''}">${esc(i.t)}</li>`).join('');
}

async function analyse() {
  if (!st.handle || !st.granted) return;
  $('#fRefresh').classList.add('spin');
  try {
    const p = await readProject(st.handle, st.appId);
    st.analysis = { game: p.game, missing: p.missing, warnings: p.warnings, at: Date.now(), folder: st.handle.name };
    await L.set({ [`analysis_${st.appId}`]: st.analysis });
  } catch (e) {
    st.analysis = { game: '', missing: [], warnings: [`Could not read the folder: ${e.message}`], at: Date.now(), folder: st.handle.name };
  } finally {
    $('#fRefresh').classList.remove('spin');
  }
  renderHeader();
  renderFolder();
  renderControls();
}

$('#fRefresh').addEventListener('click', analyse);
$('#pick').addEventListener('click', () => openWindow({ mode: 'pick', app: st.appId }));
$('#grant').addEventListener('click', () => openWindow({ mode: 'grant', app: st.appId }));
// ---------------- template: zip extension/template (Steamworks/template links to it) straight into Downloads
const entryCall = (fn) => new Promise((resolve, reject) => fn(resolve, reject));

async function templateFiles() {
  const root = await new Promise((r) => chrome.runtime.getPackageDirectoryEntry(r));
  const dir = await entryCall((ok, ko) => root.getDirectory('template', {}, ok, ko));
  const out = [];
  async function walk(d, prefix) {
    const reader = d.createReader();
    for (let batch; (batch = await entryCall((ok, ko) => reader.readEntries(ok, ko))).length; ) {
      for (const e of batch) {
        if (e.isDirectory) await walk(e, `${prefix}${e.name}/`);
        else out.push({ path: `${prefix}${e.name}`, data: await entryCall((ok, ko) => e.file(ok, ko)) });
      }
    }
  }
  await walk(dir, '');
  return out;
}

$('#template').addEventListener('click', async () => {
  const btn = $('#template');
  const msg = $('#tplMsg');
  btn.disabled = true;
  msg.className = 'tpl-msg';
  msg.textContent = 'Zipping…';
  try {
    const files = await templateFiles();
    const zip = await makeZip(files.map((f) => ({ path: f.path, data: f.data })));
    const url = URL.createObjectURL(zip);
    const id = await chrome.downloads.download({ url, filename: 'NewGame_Steam.zip', conflictAction: 'uniquify' });
    chrome.downloads.onChanged.addListener(function on(d) {
      if (d.id !== id || !d.state || d.state.current === 'in_progress') return;
      chrome.downloads.onChanged.removeListener(on);
      URL.revokeObjectURL(url);
      msg.className = `tpl-msg ${d.state.current === 'complete' ? 'ok' : 'bad'}`;
      msg.textContent = d.state.current === 'complete' ? 'Saved to Downloads' : 'Download failed';
    });
    msg.textContent = `Downloading (${files.length} files)…`;
  } catch (e) {
    msg.className = 'tpl-msg bad';
    msg.textContent = e.message;
  } finally {
    btn.disabled = false;
  }
});

// ---------------- run
function renderControls() {
  let why = '';
  if (!st.handle) why = 'Choose this game\'s folder to start.';
  else if (!st.granted) why = 'Allow folder access to start.';
  $('#start').disabled = !!why || running();
  $('#stop').disabled = !running();
  $('#delete').disabled = running();
  if (!running() && !st.run) $('#hint').textContent = why;
}

function renderRun(run) {
  st.run = run && run.appId === st.appId ? run : null;
  const r = st.run;
  $('#run').hidden = !r;
  $('#logMore').hidden = !r?.log?.length;
  $('#pushMsg').hidden = !r?.push;
  if (r) {
    const n = r.steps?.length || 0;
    const i = Math.min(r.i ?? 0, n);
    $('#step').textContent = r.current || '';
    $('#stepNum').textContent = r.status === 'running' ? `${i + 1}/${n}` : r.status;
    $('#runBar').style.width = `${r.status === 'done' ? 100 : n ? (i / n) * 100 : 0}%`;
    $('#log').textContent = (r.log || []).join('\n');
    $('#hint').textContent = r.status === 'running' ? 'Runs in the background - you can close this.' : '';
    const p = r.push;
    if (p) {
      const m = $('#pushMsg');
      m.className = `alert ${p.status === 'guard_code' ? 'guard' : p.status === 'done' ? 'ok' : /error|failed/.test(p.status) ? 'bad' : ''}`;
      m.textContent = p.status === 'guard_code' ? 'Steam Guard code needed - check your e-mail and type it in the PUSH BUILD window.' : `Build: ${p.message || p.status}`;
    }
  }
  renderControls();
}

$('#push').addEventListener('change', (e) => L.set({ [`push_${st.appId}`]: e.target.checked }));

$('#start').addEventListener('click', async () => {
  $('#start').disabled = true;
  $('#hint').textContent = 'Reading the folder…';
  try {
    const p = await readProject(st.handle, st.appId);
    const excelOk = !p.missing.some((m) => m.startsWith(EXCEL));
    if (excelOk) await writeAppId(st.handle, st.appId);

    let push = null;
    if ($('#push').checked) {
      const folderPath = p.excel.project.ProjectFolderPath;
      if (!folderPath) throw new Error('Set Project › ProjectFolderPath in the Excel to push the build.');
      push = { folderPath, token: await writeBuildFiles(st.handle, p.excel.project, st.appId) };
    }

    const base = (f) => String(f || '').split('/').pop().toLowerCase();
    const byName = Object.fromEntries(p.files.trailers.map((f) => [base(f), f]));
    const rows = p.excel.trailers.filter((r) => byName[base(r.File)]);
    const listed = new Set(rows.map((r) => base(r.File)));
    const trailers = [
      ...rows.map((r) => ({ Name: r.Name || r.File, Category: r.Category, BeforeScreenshots: r.BeforeScreenshots, AllAges: r.AllAges, path: byName[base(r.File)] })),
      ...p.files.trailers.filter((f) => !listed.has(base(f))).map((f) => ({ Name: f.split('/').pop().replace(/\.[^.]+$/, '').replace(/^Trailer_\d+_?/, '').replace(/[_-]+/g, ' ') || 'Trailer', Category: 'Gameplay', BeforeScreenshots: '', AllAges: 'x', path: f })),
    ];

    const job = { excelOk, excel: p.excel, localized: p.localized, files: p.files, trailers };
    const r = await chrome.runtime.sendMessage({ type: 'start', tabId: st.tab.id, appId: st.appId, job, push });
    if (r?.error) throw new Error(r.error);
  } catch (e) {
    $('#hint').textContent = e.message;
    renderControls();
  }
});

$('#stop').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'stop' }));

$('#delete').addEventListener('click', () => {
  $('#del').hidden = !$('#del').hidden;
  $('#delInput').value = '';
  $('#delGo').disabled = true;
  if (!$('#del').hidden) $('#delInput').focus();
});
$('#delInput').addEventListener('input', (e) => { $('#delGo').disabled = e.target.value.trim() !== st.appId; });
$('#delGo').addEventListener('click', async () => {
  $('#del').hidden = true;
  const r = await chrome.runtime.sendMessage({ type: 'delete', tabId: st.tab.id, appId: st.appId });
  if (r?.error) $('#hint').textContent = r.error;
});

// ---------------- live updates + init
chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'session' && c.run) renderRun(c.run.newValue);
  if (area === 'local' && st.appId && c[`checklist_${st.appId}`]) renderChecklist(c[`checklist_${st.appId}`].newValue);
});

(async function init() {
  [st.tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  ({ appId: st.appId = null, name: st.steamName = '' } = readTab(st.tab));
  renderHeader();
  if (!st.appId) return;

  const saved = await L.get([`checklist_${st.appId}`, `analysis_${st.appId}`, `push_${st.appId}`]);
  renderChecklist(saved[`checklist_${st.appId}`]);
  $('#push').checked = !!saved[`push_${st.appId}`];

  st.handle = await loadHandle(appKey(st.appId)).catch(() => null);
  st.granted = st.handle ? await hasPermission(st.handle).catch(() => false) : false;
  const cached = saved[`analysis_${st.appId}`];
  st.analysis = cached && st.handle && cached.folder === st.handle.name ? cached : null;
  renderHeader();
  renderFolder();
  renderRun((await S.get('run')).run || null);

  if (!saved[`checklist_${st.appId}`]) refreshChecklist();
  if (st.granted && !st.analysis) analyse();
})();
