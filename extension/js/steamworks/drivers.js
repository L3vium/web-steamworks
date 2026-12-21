// Page drivers, injected after safety.js + runtime.js. Each returns { notes: [...] } (+ navigating when a Save reloads the page).
// Field names verified on the live Steamworks store editor (see extension/dev/CONTRACT.md).
(() => {
  if (window.__swkDrivers) return;
  const W = window.__swk;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const yes = (v) => /^(x|yes|y|1|true)$/i.test(String(v || '').trim());

  // ---------------- landing page checklist (progress bar + missing list)
  async function checklist({ appId }) {
    const html = await (await fetch(`/apps/landing/${appId}`, { credentials: 'same-origin' })).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const items = [];
    let recommended = false;
    let section = '';
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT);
    for (let n = walker.currentNode; n; n = walker.nextNode()) {
      if (n.childElementCount === 0) {
        const t = n.textContent.trim();
        if (/^RECOMMENDED ITEMS$/i.test(t)) recommended = true;
        if (/^Your (Store Presence|Game Build)$/i.test(t)) { recommended = false; section = /Build/i.test(t) ? 'build' : 'store'; }
      }
      if (n.tagName === 'TD' && n.classList.contains('checkbox_ctn')) {
        const tr = n.parentElement;
        const a = [...tr.querySelectorAll('a')].find((x) => !x.classList.contains('ttip'));
        items.push({ label: (a?.textContent || tr.textContent).trim(), done: tr.classList.contains('checklist_complete'), href: a?.getAttribute('href') || '', recommended, section });
      }
    }
    const required = items.filter((i) => !i.recommended);
    return { done: required.filter((i) => i.done).length, total: required.length, items };
  }

  // ---------------- Basic Info tab
  const LINKS = { Website: 'website', Discord: 'discord_server', YouTube: 'youtube', Twitter: 'twitter' };
  const SYSREQ_TEXT = { OS: 'osversion', Processor: 'processor', Graphics: 'graphics', Sound: 'soundcard', Notes: 'notes' };

  async function fillBasic(job, reset) {
    const notes = [];
    const p = job?.excel?.project || {};
    const first = (s) => String(s || '').split(',')[0].trim();
    if (!reset) {
      if (p.Developer) W.setField('app[game][developers][0][name]', first(p.Developer));
      if (p.Publisher) W.setField('app[game][publishers][0]', first(p.Publisher));
      if (/,/.test(p.Developer || '') || /,/.test(p.Publisher || '')) notes.push('Only the first developer/publisher is set automatically.');
    }
    for (const [k, f] of Object.entries(LINKS)) W.setField(`app[content][links][${f}]`, reset ? '' : p[k] || '');
    W.setField('app[content][support_info][url]', reset ? '' : p.SupportURL || '');
    W.setField('app[content][support_info][email]', reset ? '' : p.SupportEmail || '');

    if (!reset) {
      const plats = String(p.Platforms || 'Windows').toLowerCase();
      await W.setCheck('app[platforms][win]', /win/.test(plats));
      await W.setCheck('app[platforms][mac]', /mac/.test(plats));
      await W.setCheck('app[platforms][linux]', /linux|steamos/.test(plats));
    }

    // languages: make the page match the Excel exactly (reset = English interface only, like a new app)
    const rows = reset ? [{ Language: 'english', Interface: 'x' }] : job.excel.languages?.length ? job.excel.languages : [{ Language: 'english', Interface: 'x', Subtitles: 'x' }];
    const want = Object.fromEntries(rows.map((r) => [String(r.Language).trim().toLowerCase(), r]));
    const names = [...W.field('sessionid').form.elements].map((e) => e.name).filter((n) => /^app\[content\]\[supported_languages\]\[[a-z]+\]\[(supported|full_audio|subtitles)\]$/.test(n));
    for (const n of new Set(names)) {
      const [, lang, kind] = n.match(/\[supported_languages\]\[([a-z]+)\]\[([a-z_]+)\]/);
      const r = want[lang];
      const on = !!r && yes(kind === 'supported' ? r.Interface : kind === 'full_audio' ? r.FullAudio : r.Subtitles);
      await W.setCheck(n, on);
    }
    for (const l of Object.keys(want)) if (!names.some((n) => n.includes(`[${l}]`))) notes.push(`Unknown language key "${l}" (use Steam keys like english, french, schinese).`);

    // Windows system requirements
    const sys = Object.fromEntries((job?.excel?.sysreq || []).map((r) => [r.Field, r]));
    for (const lvl of ['min', 'rec']) {
      const col = lvl === 'min' ? 'Minimum' : 'Recommended';
      const base = `app[content][sysreqs][windows][${lvl}]`;
      for (const [k, f] of Object.entries(SYSREQ_TEXT)) W.setText(`${base}[${f}][english]`, reset ? '' : sys[k]?.[col] || '');
      const mem = reset ? '' : sys.MemoryGB?.[col] || '';
      W.setField(`${base}[memory][amount]`, mem);
      if (mem) W.setField(`${base}[memory][units]`, 'GB');
      const disk = reset ? '' : sys.StorageGB?.[col] || '';
      W.setField(`${base}[diskspace][amount]`, disk);
      if (disk) W.setField(`${base}[diskspace][units]`, 'GB');
      const dx = reset ? 'N/A' : sys.DirectX?.[col] || '';
      if (dx && !W.setField(`${base}[directx]`, dx)) notes.push(`DirectX "${dx}" not in Steam's list.`);
    }
    return notes;
  }

  function saveStoreForm() {
    const btn = $('#submitBtn');
    if (!btn) throw new Error('Save button not found');
    return W.clickSoon(btn);
  }

  async function basic({ job }) {
    const notes = await fillBasic(job, false);
    return { ...saveStoreForm(), notes };
  }

  // ---------------- Description tab
  // Every language has hidden inputs app[content][short_description|about][<lang>]; writing them directly
  // saves correctly for any language (verified live). The visible editor only shows the current language.
  const LOCALIZED = /^app\[content\]\[(short_description|about)\]\[([a-z]+)\]$/;

  async function description({ job }) {
    const notes = [];
    const texts = job.localized || [];
    const want = new Set(texts.map((t) => t.lang));
    for (const t of texts) {
      if (t.short.length > 300) notes.push(`${t.lang}: short description is ${t.short.length} characters (Steam shows ~300).`);
      W.setField(`app[content][short_description][${t.lang}]`, t.short);
      W.setField(`app[content][about][${t.lang}]`, t.about);
    }
    // the page mirrors the Excel: translations for languages that are no longer in it are removed
    const removed = new Set();
    for (const e of [...W.field('sessionid').form.elements]) {
      const m = e.name.match(LOCALIZED);
      if (m && !want.has(m[2]) && e.value) { W.setValue(e, ''); removed.add(m[2]); }
    }
    notes.push(`Store text in ${texts.length} language(s): ${texts.map((t) => t.lang).join(', ')}.`);
    if (removed.size) notes.push(`Removed text for languages not in the Excel: ${[...removed].join(', ')}.`);
    if (job.files?.gifs?.length) notes.push(`Insert the ${job.files.gifs.length} GIF(s) from 06_GIFs in About This Game manually (editor image button) - not automated yet.`);
    return { ...saveStoreForm(), notes };
  }

  // ---------------- Graphical Assets tab: capsules, library, screenshots (one drop zone, placed by dimensions)
  const screenshotRows = () => $$('select.screenshot_category_select');

  async function assets({ job }) {
    const notes = [];
    const paths = [...(job.files.dropzone || []), ...(job.files.screenshots || [])];
    if (paths.length) {
      const input = $('input[type=file][accept*="image/webp"][multiple]');
      if (!input) throw new Error('Image upload input not found on Graphical Assets');
      const before = screenshotRows().length;
      const list = await W.files(paths);
      const dt = new DataTransfer();
      list.forEach((f) => dt.items.add(f));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      const wantShots = job.files.screenshots.length;
      await W.waitFor(() => screenshotRows().length >= before + wantShots && !$('.upload_progress, .drag_and_drop_progress:not([style*="none"])'), { timeout: 60000 + 15000 * list.length, what: 'image uploads' });
      await W.sleep(1500);
      notes.push(`Uploaded ${list.length} image(s).`);
    }
    await W.checkStop();
    let fixed = 0;
    for (const sel of screenshotRows()) {
      if (!sel.value) { W.setValue(sel, 'gameplay'); fixed++; }
      const allAges = sel.name.replace('[category]', '[all_ages]');
      await W.setCheck(allAges, true);
    }
    if (fixed) notes.push(`${fixed} screenshot(s) set to Gameplay + all ages.`);
    const save = $$('#tab_graphicalassets_content input[type=submit]').filter((b) => /^save changes$/i.test(b.value)).pop();
    return { ...W.clickSoon(save), notes };
  }

  // ---------------- Localised screenshots: each screenshot card has its own drop zone for translated versions
  // (verified live: .screenshot_loc_drag_drop -> previews with select.image_language_select -> "Upload" link
  // SubmitScreenshotsUpload(), which saves and reloads the page). Steam renames uploads (ss_<hash>), so the card
  // that matches the base screenshot is found by comparing tiny grayscale fingerprints of the images.
  const STEAM_LANG_NAMES = { english: 'English', french: 'French', italian: 'Italian', german: 'German', spanish: 'Spanish - Spain', latam: 'Spanish - Latin America', bulgarian: 'Bulgarian', czech: 'Czech', danish: 'Danish', dutch: 'Dutch', finnish: 'Finnish', greek: 'Greek', hungarian: 'Hungarian', indonesian: 'Indonesian', japanese: 'Japanese', koreana: 'Korean', malay: 'Malay', norwegian: 'Norwegian', polish: 'Polish', brazilian: 'Portuguese - Brazil', portuguese: 'Portuguese - Portugal', romanian: 'Romanian', russian: 'Russian', schinese: 'Simplified Chinese', swedish: 'Swedish', thai: 'Thai', tchinese: 'Traditional Chinese', turkish: 'Turkish', ukrainian: 'Ukrainian', vietnamese: 'Vietnamese' };
  const FP_W = 32;
  const FP_H = 18;

  function fingerprint(img) {
    const c = document.createElement('canvas');
    c.width = FP_W;
    c.height = FP_H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, FP_W, FP_H);
    const d = g.getImageData(0, 0, FP_W, FP_H).data;
    const out = new Float32Array(FP_W * FP_H);
    for (let i = 0; i < out.length; i++) out[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    return out;
  }
  const fpDistance = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;

  async function cardFingerprint(card) {
    const style = card.querySelector('.screenshot_actual')?.getAttribute('style') || '';
    const src = style.match(/url\(\s*['"]?([^'")]+)/)?.[1];
    if (!src) return null;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = new URL(src, location.href).href;
    try { await img.decode(); return fingerprint(img); } catch { return null; }
  }

  const cardLanguages = (card) => {
    const names = $$('.screenshot_loc_languages .imagerow .formlabelwide > a', card).map((a) => a.textContent.trim());
    return Object.keys(STEAM_LANG_NAMES).filter((k) => names.includes(STEAM_LANG_NAMES[k]));
  };

  async function screenshotLocalized({ shot }) {
    const base = shot.base.split('/').pop();
    const cards = $$('#screenshot_container .screenshot_thumb');
    if (!cards.length) throw new Error('No screenshot on the page - the base screenshots must be uploaded first');
    const bmp = await createImageBitmap((await W.files([shot.base]))[0]);
    const want = fingerprint(bmp);
    bmp.close();
    const scored = [];
    for (const card of cards) {
      const fp = await cardFingerprint(card);
      if (fp) scored.push({ card, d: fpDistance(want, fp) });
    }
    scored.sort((a, b) => a.d - b.d);
    // same image re-encoded by Steam: a few grey levels apart; a different screenshot: tens
    if (!scored.length || scored[0].d > 12) throw new Error(`${base} was not found among the Steam screenshots (upload it first)`);
    const twins = scored.filter((s) => s.d <= scored[0].d + 2);
    const todo = (card) => shot.files.filter((f) => !cardLanguages(card).includes(f.lang));
    const card = (twins.find((s) => todo(s.card).length) || twins[0]).card;
    const files = todo(card);
    if (!files.length) return { notes: [`${base}: ${shot.files.map((f) => f.lang).join(', ')} already uploaded.`] };

    const zone = $('.screenshot_loc_drag_drop', card);
    if (!zone) throw new Error(`Localised drop zone not found for ${base}`);
    const list = await W.files(files.map((f) => f.path));
    const dt = new DataTransfer();
    list.forEach((f) => dt.items.add(f));
    for (const type of ['dragenter', 'dragover', 'drop']) zone.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    const previews = () => $$('.screenshot_upload_preview', card);
    await W.waitFor(() => previews().length >= files.length, { timeout: 30000, what: `localised previews of ${base}` });
    // Steam guesses the language from the file name; set it explicitly anyway
    for (const pv of previews()) {
      const name = $('.image_file_name', pv)?.textContent.trim();
      const f = files.find((x) => x.path.split('/').pop() === name);
      const sel = $('select.image_language_select', pv);
      if (f && sel && !W.setValue(sel, f.lang)) throw new Error(`Steam does not offer "${f.lang}" for localised screenshots`);
    }
    const upload = $$('a', card).find((a) => /^SubmitScreenshotsUpload\(/.test(a.getAttribute('onclick') || ''));
    if (!upload) throw new Error(`Upload button not found for ${base}`);
    return { ...W.clickSoon(upload), notes: [`${base}: uploading ${files.map((f) => f.lang).join(', ')} version(s).`] };
  }

  async function deleteScreenshots() {
    let n = 0;
    for (;;) {
      await W.checkStop();
      const a = $('a.screenshot_delete');
      if (!a) break;
      const count = $$('a.screenshot_delete').length;
      W.click(a);
      await W.waitFor(() => $$('a.screenshot_delete').length < count, { timeout: 20000, what: 'screenshot deletion' });
      n++;
    }
    return { notes: [`Deleted ${n} screenshot(s).`] };
  }

  // ---------------- Trailers tab
  const movieBlocks = () => $$('input.movie_name_input[name="app[name]"]').map((i) => i.closest('form')).filter(Boolean);

  async function trailerCreate({ trailer }) {
    if (movieBlocks().some((f) => f.querySelector('input.movie_name_input').value.trim() === trailer.Name)) return { notes: [`Trailer "${trailer.Name}" already exists - uploading into it.`] };
    const form = $('#CreateMovieForm');
    W.setValue(form.querySelector('input[name=name]'), trailer.Name);
    return { ...W.clickSoon(form.querySelector('[type=submit]')), notes: [`Created trailer "${trailer.Name}".`] };
  }

  async function trailerUpload({ trailer, path }) {
    const block = movieBlocks().find((f) => f.querySelector('input.movie_name_input').value.trim() === trailer.Name);
    if (!block) throw new Error(`Trailer "${trailer.Name}" not found after creating it`);
    const box = block.closest('.movie_container, .movie, div') || block.parentElement;
    const zone = [...(box.parentElement || document).querySelectorAll('.drag_and_drop')].find((d) => /trailer file/i.test(d.innerText));
    const [file] = await W.files([path]);
    if (zone) {
      const dt = new DataTransfer();
      dt.items.add(file);
      for (const type of ['dragenter', 'dragover', 'drop']) zone.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    } else throw new Error('Trailer drop zone not found');
    return { poll: 'trailerUploaded', notes: [`Uploading ${file.name} (${Math.round(file.size / 1048576)} MB)...`] };
  }

  async function trailerUploaded() {
    const busy = $$('.movie_upload_progress, .upload_progress').some((e) => e.offsetParent && !/100%/.test(e.innerText));
    return { done: !busy };
  }

  async function trailerSettings({ trailer }) {
    const block = movieBlocks().find((f) => f.querySelector('input.movie_name_input').value.trim() === trailer.Name);
    if (!block) throw new Error(`Trailer "${trailer.Name}" not found`);
    // Steam trailer categories (verified option values): 1 Gameplay, 3 General/Cinematic, 2 Teaser, 6 Interview/Dev diary
    const c = String(trailer.Category || 'Gameplay').toLowerCase();
    const cat = /teaser/.test(c) ? '2' : /interview|diary/.test(c) ? '6' : /general|cinematic/.test(c) ? '3' : '1';
    const CAT_NAME = { 1: 'Gameplay', 2: 'Teaser', 3: 'General', 6: 'Interview' };
    W.setValue(block.querySelector('select.movie_category_select'), cat);
    const toggle = (hiddenName, on) => {
      const h = block.querySelector(`input[type=hidden][name="${hiddenName}"]`);
      const a = h?.parentElement?.querySelector('a.fancyCheckbox') || h?.previousElementSibling;
      if (h && W.isOn(h.value) !== on && a) W.click(a);
    };
    toggle('app[visibility][visible]', true);
    toggle('highlighted', yes(trailer.BeforeScreenshots));
    toggle('all_ages', yes(trailer.AllAges ?? 'x'));
    return { ...W.clickSoon(block.querySelector('button[name=trailer_action]')), notes: [`Trailer "${trailer.Name}" set visible, ${CAT_NAME[cat]}.`] };
  }

  async function deleteTrailers() {
    // confirm() is auto-accepted by the background (MAIN world) for this step only
    let n = 0;
    for (;;) {
      await W.checkStop();
      const b = $('button.movie_delete');
      if (!b) break;
      const count = $$('button.movie_delete').length;
      W.click(b);
      await W.waitFor(() => $$('button.movie_delete').length < count, { timeout: 30000, what: 'trailer deletion' }).catch(() => null);
      if ($$('button.movie_delete').length >= count) return { notes: [`Deleted ${n} trailer(s); the next one did not go away - delete it manually.`] };
      n++;
    }
    return { notes: [`Deleted ${n} trailer(s).`] };
  }

  // ---------------- Client images (app icon + shortcut icon)
  async function clientImages({ job }) {
    const notes = [];
    const jobs = [];
    if (job.files.clienticon) jobs.push(['clienticon', job.files.clienticon]);
    if (job.files.appicon) jobs.push(['icon', job.files.appicon]);
    for (const [type, path] of jobs) {
      const form = $$('form[action$="/images/upload"]').find((f) => f.querySelector(`input[name=requestType][value="${type}"]`));
      if (!form || !globalThis.SWK_SAFETY.submitAllowed(form)) throw new Error(`Upload form "${type}" not found`);
      const [file] = await W.files([path]);
      const fd = new FormData(form);
      fd.set('image', file, file.name);
      if (type === 'clienticon') job.files.appicon ? fd.delete('addappicon') : fd.set('addappicon', '1');
      const r = await fetch(form.action, { method: 'POST', body: fd, credentials: 'same-origin' });
      if (!r.ok) throw new Error(`${type} upload failed (${r.status})`);
      notes.push(`${type === 'icon' ? 'App icon' : 'Shortcut icon'} uploaded.`);
    }
    return { notes };
  }

  // ---------------- Delete all: text + basic info
  async function deleteText() {
    for (const e of [...W.field('sessionid').form.elements]) {
      if (LOCALIZED.test(e.name) || /^app\[content\]\[(sections|reviews|awards)\].*\]\[[a-z]+\]$/.test(e.name)) W.setValue(e, '');
    }
    return { ...saveStoreForm(), notes: ['Cleared descriptions in every language.'] };
  }

  async function deleteBasic() {
    const notes = await fillBasic(null, true);
    return { ...saveStoreForm(), notes: ['Reset links, support info, languages (English only) and system requirements.', ...notes] };
  }

  window.__swkDrivers = { checklist, basic, description, assets, screenshotLocalized, deleteScreenshots, trailerCreate, trailerUpload, trailerUploaded, trailerSettings, deleteTrailers, clientImages, deleteText, deleteBasic };
})();
