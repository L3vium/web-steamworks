// Reads a project folder (Excel + assets) into a "job" for the Steamworks drivers, plus a missing list.
import { ASSETS, FOLDERS, STORE_LANGS } from './data.js';
import { getFile, listFiles, writeFile } from './fs.js';
import { kv, patchKvCell, readXlsx, table } from './xlsx-read.js';

export const EXCEL = 'Steamworks_Template.xlsx';
const IMG = /\.(png|jpe?g|gif|webp)$/i;
const VID = /\.(mp4|mov|wmv)$/i;
const isTodo = (n) => /_TODO\.[^.]+$/i.test(n);
const stem = (n) => n.replace(/\.[^.]+$/, '');
// English is the base language: a `_english` file is simply the base version.
const LANG_SUFFIX = new RegExp(`_(${STORE_LANGS.filter((l) => l !== 'english').join('|')})$`, 'i');
/** Store language of a localised file (`HeaderCapsule_920x430_japanese.png` -> japanese), null for the base file. */
export const langOf = (name) => stem(name).match(LANG_SUFFIX)?.[1].toLowerCase() || null;

async function imageSize(file) {
  const bmp = await createImageBitmap(file);
  const s = { w: bmp.width, h: bmp.height };
  bmp.close();
  return s;
}

function sizeOk(a, { w, h }) {
  if (a.key === 'Screenshot') return w >= 1920 && h >= 1080 && Math.abs(w / h - 16 / 9) < 0.01;
  if (a.key === 'LibraryLogo') return (w === 1280 && h <= 720) || (h === 720 && w <= 1280);
  if (a.key === 'ShortcutIcon') return (w === 256 && h === 256) || (w === 512 && h === 512);
  if (a.key === 'Gif') return w <= 4096;
  return w === a.w && h === a.h;
}

/**
 * BBCode for "About This Game" in one language from the About sheet
 * (Order | Type | Media | AltText | <lang> | <lang> ...). gif/image rows use Media (shared by all languages).
 */
export function aboutToBBCode(rows, lang = 'english', imageUrlFor) {
  const out = [];
  for (const r of [...rows].sort((a, b) => (+a.Order || 0) - (+b.Order || 0))) {
    const type = (r.Type || 'text').toLowerCase();
    if (type === 'gif' || type === 'image') {
      const media = (r.Media || r.Content || '').trim();
      const url = media && imageUrlFor?.(media.split('/').pop());
      if (url) out.push(`[img src="${url}"][/img]`);
      continue;
    }
    const c = String(r[lang] ?? (lang === 'english' ? r.Content : '') ?? '').trim();
    if (!c) continue;
    if (type === 'heading') out.push(`[h2]${c}[/h2]`);
    else if (type === 'bullets') out.push(`[list]${c.split(/\r?\n/).filter(Boolean).map((l) => `[*]${l.replace(/^[-*•]\s*/, '')}`).join('')}[/list]`);
    else out.push(`[p]${c}[/p]`);
  }
  return out.join('\n');
}

/** Language columns of a sheet header (after the first `skip` columns). Unknown headers are reported. */
function langColumns(header = [], skip, warnings, sheet) {
  const langs = [];
  for (const h of header.slice(skip)) {
    const k = String(h || '').trim().toLowerCase();
    if (!k) continue;
    if (STORE_LANGS.includes(k)) langs.push(k);
    else warnings.push(`${sheet}: column "${h}" is not a store language code (see "Steam Languages")`);
  }
  return langs;
}

/** -> [{ lang, short, about }] for every language that has any text, English first. */
function localize(sheets, about, warnings) {
  const st = sheets['Store Text'] || [];
  const stLangs = langColumns(st[0], 1, warnings, 'Store Text');
  const shortRow = st.find((r) => String(r?.[0] || '').trim() === 'ShortDescription') || [];
  const short = Object.fromEntries(stLangs.map((l) => [l, String(shortRow[st[0].findIndex((h) => String(h).trim().toLowerCase() === l)] || '').trim()]));
  // legacy layout: Field | Value
  if (!stLangs.length && st[0]?.[1] === 'Value') short.english = String(shortRow[1] || '').trim();
  const aboutLangs = langColumns(Object.keys(about[0] || {}), 4, [], 'About');
  if (sheets.About?.[0]) langColumns(sheets.About[0], 4, warnings, 'About');
  const all = [...new Set(['english', ...Object.keys(short), ...aboutLangs])];
  return all
    .map((lang) => ({ lang, short: short[lang] || '', about: aboutToBBCode(about, lang) }))
    .filter((t) => t.lang === 'english' || t.short || t.about);
}

/**
 * Localised screenshots grouped by the base screenshot they translate:
 * Screenshot_03_1920x1080_japanese.png -> Screenshot_03_1920x1080.png (same name without the suffix, else same number).
 * -> [{ base, files: [{ path, lang }] }] in store order.
 */
export function groupLocalisedShots(base, localised, warnings) {
  const num = (p) => p.split('/').pop().match(/^Screenshot_(\d+)/i)?.[1];
  const groups = new Map();
  for (const path of localised) {
    const lang = langOf(path);
    const want = stem(path).replace(LANG_SUFFIX, '');
    const target = base.find((b) => stem(b) === want) || base.find((b) => num(b) && +num(b) === +num(path));
    if (!target) { warnings.push(`${path}: no base screenshot with the same name/number (it would have nothing to translate)`); continue; }
    const g = groups.get(target) || { base: target, files: [] };
    if (g.files.some((f) => f.lang === lang)) { warnings.push(`${path}: a second ${lang} version of ${target} - ignored`); continue; }
    g.files.push({ path, lang });
    groups.set(target, g);
  }
  return base.filter((b) => groups.has(b)).map((b) => groups.get(b));
}

/**
 * -> { game, excel: {project, about, languages, sysreq, trailers}, localized: [{lang, short, about}], files, missing, warnings }
 */
export async function readProject(root, expectedAppId) {
  const missing = [];
  const warnings = [];
  let excel = { project: {}, about: [], languages: [], sysreq: [], trailers: [] };
  let localized = [];
  try {
    const { sheets } = await readXlsx(await (await getFile(root, EXCEL)).arrayBuffer());
    excel = {
      project: kv(sheets.Project),
      about: table(sheets.About),
      languages: table(sheets.Languages),
      sysreq: table(sheets.SystemReq),
      trailers: table(sheets.Trailers),
    };
    localized = localize(sheets, excel.about, warnings);
  } catch (e) {
    missing.push(`${EXCEL} (${e.message})`);
  }

  const supported = new Set(excel.languages.map((r) => String(r.Language || '').trim().toLowerCase()));
  const files = { dropzone: [], screenshots: [], screenshotsLoc: [], trailers: [], gifs: [], clienticon: null, appicon: null };
  for (const a of ASSETS) {
    const names = (await listFiles(root, a.folder)).filter((n) => !isTodo(n) && (a.video ? VID : IMG).test(n));
    const mine = names.filter((n) => n.toLowerCase().startsWith((a.prefix || a.key).toLowerCase()));
    const good = [];
    for (const n of mine) {
      const path = `${a.folder}/${n}`;
      if (a.video) { good.push(path); continue; }
      try {
        const s = await imageSize(await getFile(root, path));
        if (sizeOk(a, s)) good.push(path); else warnings.push(`${path} is ${s.w}x${s.h}, needs ${a.w}x${a.h}`);
      } catch { warnings.push(`${path} unreadable`); }
    }
    // localised art (<name>_<lang>.<ext>) is only for images; videos and GIFs stay as they are
    const localised = a.video || a.upload === 'about' ? [] : good.filter((f) => langOf(f));
    const base = good.filter((f) => !localised.includes(f));
    for (const f of localised) if (!supported.has(langOf(f))) warnings.push(`${f}: "${langOf(f)}" is not in the Languages sheet`);
    const need = a.min ?? 1;
    if (a.required && base.length < need) missing.push(need > 1 ? `${a.label} (${base.length}/${need})` : localised.length ? `${a.label} (base version without language suffix)` : a.label);
    if (a.upload === 'dropzone') files.dropzone.push(...base, ...localised); // Steam assigns the language from the file name suffix
    else if (a.upload === 'screenshots') {
      files.screenshots = base;
      files.screenshotsLoc = groupLocalisedShots(base, localised, warnings);
    } else if (a.upload === 'trailers') files.trailers = good;
    else if (a.upload === 'about') files.gifs = good;
    else if (a.upload === 'clienticon') files.clienticon = base[0] || null;
    else if (a.upload === 'appicon') files.appicon = base[0] || null;
  }

  const p = excel.project;
  if (expectedAppId && p.AppID && String(p.AppID) !== String(expectedAppId)) warnings.unshift(`This folder's Excel belongs to app ${p.AppID}, not ${expectedAppId}`);
  const en = localized.find((t) => t.lang === 'english');
  if (!en?.short) missing.push('English short description (Excel)');
  if (!en?.about) missing.push('English About text (Excel)');
  for (const t of localized) if (!supported.has(t.lang)) warnings.push(`Store text in "${t.lang}" but it is not in the Languages sheet`);
  for (const t of localized) if (t.lang !== 'english' && !t.short) warnings.push(`${t.lang}: About text but no short description`);
  if (!p.Developer) missing.push('Developer (Excel)');
  return { game: p.GameName || root.name.replace(/_Steam$/i, ''), excel, localized, files, missing, warnings };
}

/** Writes the App ID into the Excel (Project!AppID). Throws a friendly error when Excel has the file open. */
export async function writeAppId(root, appId) {
  const file = await getFile(root, EXCEL);
  const blob = await patchKvCell(await file.arrayBuffer(), 'Project', 'AppID', String(appId));
  try {
    await writeFile(root, EXCEL, blob);
  } catch (e) {
    throw new Error(`Could not write the App ID into ${EXCEL} - close it in Excel and try again (${e.name}).`);
  }
}

/** build_config.json + .steamkit token for the push helper. Returns the token. */
export async function writeBuildFiles(root, project, appId) {
  const token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const cfg = { appId: String(appId), depotId: String(project.DepotID || ''), gameName: project.GameName || '', description: `Build ${new Date().toISOString().slice(0, 16).replace('T', ' ')}` };
  await writeFile(root, `${FOLDERS.build}/build_config.json`, JSON.stringify(cfg, null, 2));
  await writeFile(root, `${FOLDERS.build}/.steamkit`, token);
  return token;
}
