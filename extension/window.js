// Small helper window for things a popup cannot do (it closes when a native dialog opens):
// choosing a game's folder and re-granting access to it.
import { appKey, loadHandle, requestPermission, resolveProjectRoot, saveHandle } from './js/fs.js';

const $ = (s) => document.querySelector(s);
const q = new URLSearchParams(location.search);
const mode = q.get('mode');
const app = q.get('app');

const say = (title, text) => { $('#title').textContent = title; $('#text').textContent = text; };
const status = (text, kind = '') => { $('#text').textContent = text; $('#text').className = `msg ${kind}`; };
const close = (msg) => { status(msg, 'ok'); $('#go').hidden = true; setTimeout(() => window.close(), 1500); };

function button(label, fn) {
  const b = $('#go');
  b.textContent = label;
  b.hidden = false;
  b.disabled = false;
  b.onclick = async () => {
    b.disabled = true;
    try { await fn(); } catch (e) {
      if (e.name !== 'AbortError') status(e.message, 'bad');
      b.disabled = false;
    }
  };
}

const pickDir = (id) => window.showDirectoryPicker({ mode: 'readwrite', id });

if (mode === 'pick') {
  say(`Folder for app ${app}`, 'Pick this game\'s project folder (your copy of the template, with Steamworks_Template.xlsx).');
  button('Choose folder…', async () => {
    const root = await resolveProjectRoot(await pickDir(`steam-${app}`));
    await saveHandle(appKey(app), root);
    close(`"${root.name}" is now the folder for app ${app}.`);
  });
} else if (mode === 'grant') {
  const h = await loadHandle(appKey(app));
  say('Allow folder access', h ? `Chrome asks once per session. Allow "${h.name}" for app ${app}.` : 'No folder chosen for this game yet.');
  if (h) button('Allow access', async () => { if (await requestPermission(h)) close('Access granted.'); });
}
