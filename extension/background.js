// Orchestrator: runs Start / Delete all as a list of steps on the Steamworks tab, survives the popup closing,
// and relays the native build-push status.
import './js/safety.js';

const S = chrome.storage.session;
const SAFETY = globalThis.SWK_SAFETY;
const HOST = 'https://partner.steamgames.com';
const INJECT = ['js/safety.js', 'js/steamworks/runtime.js', 'js/steamworks/drivers.js'];

const pageUrl = (appId, page, tab) =>
  page === 'landing' ? `${HOST}/apps/landing/${appId}` : page === 'clientimages' ? `${HOST}/apps/clientimages/${appId}` : `${HOST}/admin/game/editbyappid/${appId}?activetab=${tab}`;

// ---------------- run state
const getRun = async () => (await S.get('run')).run || null;
async function patchRun(patch) {
  const run = { ...(await getRun()), ...patch };
  await S.set({ run });
  return run;
}
async function log(line) {
  const run = await getRun();
  if (run) await S.set({ run: { ...run, log: [...(run.log || []), line].slice(-60) } });
}

// ---------------- steps
function startSteps(job) {
  const steps = [];
  if (job.excelOk) {
    steps.push({ label: 'Basic info, languages, system requirements', page: 'edit', tab: 'tab_basic', driver: 'basic' });
    steps.push({ label: 'Short description + About This Game', page: 'edit', tab: 'tab_description', driver: 'description' });
  }
  steps.push({ label: 'Capsules, library art, screenshots', page: 'edit', tab: 'tab_graphicalassets', driver: 'assets' });
  for (const shot of job.files.screenshotsLoc || []) {
    const name = shot.base.split('/').pop();
    // the upload saves then reloads the page, which can take a while for several 1080p+ images
    steps.push({ label: `Localised ${name} (${shot.files.map((f) => f.lang).join(', ')})`, page: 'edit', tab: 'tab_graphicalassets', driver: 'screenshotLocalized', args: { shot }, loadTimeout: 300000 });
  }
  for (const t of job.trailers) {
    steps.push({ label: `Trailer "${t.Name}": create`, page: 'edit', tab: 'tab_movies', driver: 'trailerCreate', args: { trailer: t } });
    steps.push({ label: `Trailer "${t.Name}": upload`, page: 'edit', tab: 'tab_movies', driver: 'trailerUpload', args: { trailer: t, path: t.path } });
    steps.push({ label: `Trailer "${t.Name}": settings`, page: 'edit', tab: 'tab_movies', driver: 'trailerSettings', args: { trailer: t } });
  }
  if (job.files.clienticon || job.files.appicon) steps.push({ label: 'App icon + shortcut icon', page: 'clientimages', driver: 'clientImages' });
  steps.push({ label: 'Reading the Steam checklist', page: 'landing', driver: 'checklist' });
  return steps;
}

const DELETE_STEPS = [
  { label: 'Clearing descriptions', page: 'edit', tab: 'tab_description', driver: 'deleteText' },
  { label: 'Resetting basic info', page: 'edit', tab: 'tab_basic', driver: 'deleteBasic' },
  { label: 'Deleting screenshots', page: 'edit', tab: 'tab_graphicalassets', driver: 'deleteScreenshots' },
  { label: 'Deleting trailers', page: 'edit', tab: 'tab_movies', driver: 'deleteTrailers', confirm: true },
  { label: 'Reading the Steam checklist', page: 'landing', driver: 'checklist' },
];

// ---------------- tab helpers
function waitForLoad(tabId, timeout = 90000) {
  return new Promise((resolve, reject) => {
    let sawLoading = false;
    const done = (fn, v) => { clearTimeout(t); chrome.tabs.onUpdated.removeListener(on); fn(v); };
    const on = (id, info, tab) => {
      if (id !== tabId) return;
      if (info.status === 'loading') sawLoading = true;
      if (info.status === 'complete' && sawLoading) done(resolve, tab);
    };
    const t = setTimeout(() => done(reject, new Error('The Steamworks page did not finish loading')), timeout);
    chrome.tabs.onUpdated.addListener(on);
  });
}

async function disarmPage(tabId, acceptConfirm) {
  await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    args: [!!acceptConfirm],
    func: (ok) => {
      window.onbeforeunload = null;
      try { (window.$J || window.jQuery)?.(window).off('beforeunload'); } catch { /* no jQuery */ }
      if (ok) window.confirm = () => true;
    },
  });
}

async function navigate(tabId, url) {
  if (!SAFETY.urlAllowed(url)) throw new Error(`Safety stop: refused to open ${url}`);
  try { await disarmPage(tabId); } catch { /* page not scriptable yet */ }
  const loaded = waitForLoad(tabId);
  await chrome.tabs.update(tabId, { url });
  const tab = await loaded;
  if (!SAFETY.urlAllowed(tab.url)) throw new Error(`Safety stop: Steamworks redirected to an unexpected page (${new URL(tab.url).pathname})`);
}

async function runDriver(tabId, driver, args, acceptConfirm) {
  await disarmPage(tabId, acceptConfirm);
  await chrome.scripting.executeScript({ target: { tabId }, files: INJECT });
  const [res] = await chrome.scripting.executeScript({
    target: { tabId },
    args: [driver, args],
    func: async (name, a) => {
      try { return { ok: true, value: await window.__swkDrivers[name](a) }; } catch (e) { return { ok: false, error: String(e?.message || e) }; }
    },
  });
  const r = res?.result;
  if (!r) throw new Error('The page did not answer');
  if (!r.ok) throw new Error(r.error);
  return r.value || {};
}

async function pageErrors(tabId) {
  const [res] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => [...document.querySelectorAll('.error, .errorbox, #error_box, .formerror')].filter((e) => e.offsetParent && e.innerText.trim()).map((e) => e.innerText.trim().slice(0, 200)).slice(0, 3),
  });
  return res?.result || [];
}

// ---------------- main loop
async function runLoop() {
  let run = await getRun();
  while (run && run.status === 'running') {
    if (run.stop) { await patchRun({ status: 'stopped', current: 'Stopped' }); break; }
    if (run.i >= run.steps.length) { await finish(run); break; }
    const step = run.steps[run.i];
    await patchRun({ current: step.label });
    try {
      await navigate(run.tabId, pageUrl(run.appId, step.page, step.tab));
      const args = { appId: run.appId, job: run.job, ...(step.args || {}) };
      const out = await runDriver(run.tabId, step.driver, args, step.confirm);
      if (out.navigating) {
        await waitForLoad(run.tabId, step.loadTimeout).catch(() => null);
        const errs = await pageErrors(run.tabId).catch(() => []);
        if (errs.length) await log(`! ${step.label}: Steamworks says: ${errs.join(' | ')}`);
      }
      if (out.poll) {
        const t0 = Date.now();
        for (;;) {
          if ((await getRun())?.stop) throw new Error('STOPPED');
          if (Date.now() - t0 > 45 * 60000) throw new Error('Upload took longer than 45 minutes');
          await new Promise((r) => setTimeout(r, 5000));
          const p = await runDriver(run.tabId, out.poll, args);
          if (p.done) break;
        }
      }
      if (step.driver === 'checklist') await saveChecklist(run.appId, out);
      for (const n of out.notes || []) await log(`${step.label}: ${n}`);
      if (!out.notes?.length) await log(`✔ ${step.label}`);
    } catch (e) {
      if (/STOPPED/.test(e.message)) { await patchRun({ status: 'stopped', current: 'Stopped' }); break; }
      await log(`✖ ${step.label}: ${e.message}`);
      if (/^Safety stop/.test(e.message)) { await patchRun({ status: 'error', current: e.message }); break; }
    }
    run = await patchRun({ i: run.i + 1 });
  }
}

async function finish(run) {
  await patchRun({ status: 'done', current: run.mode === 'delete' ? 'Store page reset (drafts saved, nothing published)' : 'Done - review the page, then submit for review yourself' });
  notify('done', run.mode === 'delete' ? 'Delete all finished' : 'Start finished', 'Nothing was published or submitted for review.');
}

async function saveChecklist(appId, cl) {
  if (!cl || typeof cl.total !== 'number') return;
  await chrome.storage.local.set({ [`checklist_${appId}`]: { ...cl, at: Date.now() } });
}

function notify(id, title, message, requireInteraction = false) {
  chrome.notifications.create(`swk-${id}-${Date.now()}`, { type: 'basic', iconUrl: 'icons/icon128.png', title, message, priority: 2, requireInteraction });
}

// ---------------- native build push
let pushPort = null;
async function startPush(push) {
  const setPush = (p) => patchRun({ push: { ...p, at: Date.now() } });
  try {
    pushPort = chrome.runtime.connectNative('com.steamkit.push');
  } catch (e) {
    await setPush({ status: 'error', message: 'Push helper not installed - double-click extension/native/install_helper.bat once.' });
    return;
  }
  let finished = false;
  pushPort.onMessage.addListener(async (m) => {
    await setPush({ status: m.status, message: m.message || '' });
    if (m.status === 'guard_code') notify('guard', 'Steam Guard code needed', 'Check your e-mail and TYPE THE CODE in the "PUSH BUILD" window.', true);
    if (m.status === 'done') { finished = true; notify('push', 'Build uploaded', 'Set it live in Steamworks if needed.'); }
    if (m.status === 'failed' || m.status === 'error') { finished = true; notify('push', 'Build push failed', m.message || 'See the PUSH BUILD window.', true); }
  });
  pushPort.onDisconnect.addListener(async () => {
    const err = chrome.runtime.lastError?.message;
    pushPort = null;
    if (!finished) await setPush({ status: 'error', message: /not found/i.test(err || '') ? 'Push helper not installed - double-click extension/native/install_helper.bat once.' : err || 'Push helper closed.' });
  });
  pushPort.postMessage({ cmd: 'push', folderPath: push.folderPath, token: push.token });
  await setPush({ status: 'starting', message: 'Opening the PUSH BUILD window...' });
}

// ---------------- messages
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    switch (msg.type) {
      case 'bridgeNonce':
        return reply({ nonce: (await S.get('bridgeNonce')).bridgeNonce });
      case 'shouldStop':
        return reply({ stop: !!(await getRun())?.stop });
      case 'start':
      case 'delete': {
        const cur = await getRun();
        if (cur?.status === 'running') return reply({ error: 'A process is already running.' });
        const bridgeNonce = crypto.randomUUID();
        await S.set({ bridgeNonce, bridgeApp: msg.appId });
        const steps = msg.type === 'start' ? startSteps(msg.job) : DELETE_STEPS;
        await S.set({ run: { mode: msg.type, tabId: msg.tabId, appId: msg.appId, job: msg.job || null, steps, i: 0, status: 'running', stop: false, log: [], current: 'Starting...', push: null, startedAt: Date.now() } });
        if (msg.type === 'start' && msg.push) startPush(msg.push);
        reply({ ok: true });
        return runLoop();
      }
      case 'stop':
        await patchRun({ stop: true, current: 'Stopping after the current action...' });
        return reply({ ok: true });
      case 'checklist': {
        const out = await runDriver(msg.tabId, 'checklist', { appId: msg.appId });
        await saveChecklist(msg.appId, out);
        return reply(out);
      }
      default:
        return reply({ error: 'unknown message' });
    }
  })().catch((e) => reply({ error: e.message }));
  return true;
});

// Resume a run if the service worker was restarted mid-way.
chrome.runtime.onStartup.addListener(() => S.remove('run'));
getRun().then((r) => { if (r?.status === 'running') runLoop(); });
