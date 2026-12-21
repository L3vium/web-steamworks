// Hidden iframe injected into Steamworks pages: hands File objects from the chosen project folder to the
// page driver over a private MessagePort. Only answers a handshake carrying the current run's nonce.
import { appKey, getFile, hasPermission, loadHandle } from './js/fs.js';

window.addEventListener('message', async (e) => {
  if (e.origin !== 'https://partner.steamgames.com' || e.data?.type !== 'swk-hello' || !e.ports[0]) return;
  const { bridgeNonce, bridgeApp } = await chrome.storage.session.get(['bridgeNonce', 'bridgeApp']);
  if (!bridgeNonce || e.data.nonce !== bridgeNonce) return;
  const port = e.ports[0];
  port.onmessage = async ({ data }) => {
    try {
      const root = await loadHandle(appKey(bridgeApp));
      if (!root) throw new Error(`No project folder chosen for app ${bridgeApp}`);
      if (!(await hasPermission(root))) throw new Error('Folder access expired - open the popup and click "Allow folder access"');
      const files = [];
      for (const p of data.paths) {
        if (/(^|\/)\.\.(\/|$)/.test(p)) throw new Error('Bad path');
        files.push(await getFile(root, p));
      }
      port.postMessage({ id: data.id, files });
    } catch (err) {
      port.postMessage({ id: data.id, error: err.message });
    }
  };
});
