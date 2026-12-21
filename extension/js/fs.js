// File System Access helpers: remember the project folder (IndexedDB), permissions, read/write files.

const DB = 'steamworks-kit';
const STORE = 'handles';

function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Keys: `app:<appId>` = that game's project folder, `template` = the template folder.
export const appKey = (appId) => `app:${appId}`;

export async function saveHandle(key, handle) {
  const db = await idb();
  await new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(handle, key);
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}

export async function loadHandle(key) {
  const db = await idb();
  return new Promise((res, rej) => {
    const r = db.transaction(STORE).objectStore(STORE).get(key);
    r.onsuccess = () => res(r.result || null);
    r.onerror = () => rej(r.error);
  });
}

export const hasPermission = async (h, mode = 'readwrite') => (await h.queryPermission({ mode })) === 'granted';

/** Needs a user gesture (helper window button). */
export const requestPermission = async (h, mode = 'readwrite') => (await h.requestPermission({ mode })) === 'granted';

async function dirAt(root, parts, create = false) {
  let dir = root;
  for (const p of parts) dir = await dir.getDirectoryHandle(p, { create });
  return dir;
}

export async function getFile(root, path) {
  const parts = path.split('/');
  const dir = await dirAt(root, parts.slice(0, -1));
  return (await dir.getFileHandle(parts.at(-1))).getFile();
}

export async function readJson(root, path) {
  try { return JSON.parse(await (await getFile(root, path)).text()); } catch { return null; }
}

export async function writeFile(root, path, data) {
  const parts = path.split('/');
  const dir = await dirAt(root, parts.slice(0, -1), true);
  const w = await (await dir.getFileHandle(parts.at(-1), { create: true })).createWritable();
  await w.write(data);
  await w.close();
}

/** Names of the files directly inside a sub-folder ([] when it does not exist). */
export async function listFiles(root, folder) {
  try {
    const dir = await dirAt(root, folder.split('/'));
    const out = [];
    for await (const [name, h] of dir.entries()) if (h.kind === 'file') out.push(name);
    return out.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  } catch {
    return [];
  }
}

async function exists(dir, name) {
  try { await dir.getFileHandle(name); return true; } catch { return false; }
}

/** If the user picked the parent folder, descend into the single <Game>_Steam project inside it. */
export async function resolveProjectRoot(handle) {
  if (await exists(handle, 'Steamworks_Template.xlsx')) return handle;
  const kids = [];
  for await (const [name, h] of handle.entries()) if (h.kind === 'directory' && /_Steam$/i.test(name)) kids.push(h);
  for (const k of kids) if (await exists(k, 'Steamworks_Template.xlsx')) return k;
  return handle;
}
