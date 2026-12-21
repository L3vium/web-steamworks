// Injected into Steamworks pages (isolated world) before drivers.js. Every click goes through SWK_SAFETY.
(() => {
  if (window.__swk) return;
  const S = globalThis.SWK_SAFETY;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function waitFor(fn, { timeout = 20000, every = 250, what = 'the page' } = {}) {
    const t0 = Date.now();
    for (;;) {
      const v = await fn();
      if (v) return v;
      if (Date.now() - t0 > timeout) throw new Error(`Timed out waiting for ${what}`);
      await sleep(every);
    }
  }

  const describe = (el) => (el ? `${el.tagName}${el.id ? '#' + el.id : ''} "${(el.innerText || el.value || '').trim().slice(0, 40)}"` : 'nothing');

  function click(el) {
    if (!S.clickAllowed(el)) throw new Error(`Safety stop: refused to click ${describe(el)}`);
    el.click();
  }

  /** Click after returning, for buttons that navigate away (form Save). */
  function clickSoon(el) {
    if (!S.clickAllowed(el)) throw new Error(`Safety stop: refused to click ${describe(el)}`);
    setTimeout(() => el.click(), 150);
    return { navigating: true };
  }

  const form = () => document.getElementById('gameform');

  function field(name) {
    const el = form()?.elements[name];
    return el && !el.tagName && el.length ? el[0] : el || null;
  }

  function setValue(el, value) {
    if (!el) return false;
    const v = value == null ? '' : String(value);
    if (el.tagName === 'SELECT') {
      const opt = [...el.options].find((o) => o.value === v) || [...el.options].find((o) => o.text.trim().toLowerCase().startsWith(v.toLowerCase()));
      if (!opt) return false;
      el.value = opt.value;
    } else {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  const setField = (name, value) => setValue(field(name), value);

  // Localised text fields are a visible textarea (#app_content_x__textarea, language dropped) that syncs
  // its hidden input app[content][x][english] on "change". Write the textarea so nothing overwrites us on submit.
  function setText(name, value) {
    const id = `${name.replace(/\[english\]$/, '').replace(/\[/g, '_').replace(/\]/g, '')}__textarea`;
    const ta = document.getElementById(id);
    const ok = ta ? setValue(ta, value) : false;
    const hidden = field(name);
    if (hidden && hidden.value !== String(value ?? '')) setValue(hidden, value);
    return ok || !!hidden;
  }

  // Fancy checkbox: anchor #checkbox_<name with [ -> _ and ] removed>_ runs javascript:ToggleCheckbox()
  // asynchronously, so wait a moment after each click.
  const checkboxId = (name) => `checkbox_${name.replace(/\[/g, '_').replace(/\]/g, '')}_`;
  const isOn = (v) => !!v && v !== '0' && v !== 'false';

  async function setCheck(name, on) {
    const hidden = field(name);
    if (!hidden) return false;
    if (isOn(hidden.value) === !!on) return true;
    const a = document.getElementById(checkboxId(name));
    if (!a) { hidden.value = on ? '1' : ''; return true; }
    click(a);
    await waitFor(() => isOn(hidden.value) === !!on, { timeout: 3000, every: 30, what: `checkbox ${name}` });
    return true;
  }

  // ---- files from the project folder, via the extension bridge iframe (File objects, no copies)
  let port = null;
  let seq = 0;
  async function bridge() {
    if (port) return port;
    const { nonce } = await chrome.runtime.sendMessage({ type: 'bridgeNonce' });
    const iframe = document.createElement('iframe');
    iframe.src = chrome.runtime.getURL('bridge.html');
    iframe.style.cssText = 'display:none';
    const loaded = new Promise((r) => (iframe.onload = r));
    document.documentElement.appendChild(iframe);
    await loaded;
    const ch = new MessageChannel();
    iframe.contentWindow.postMessage({ type: 'swk-hello', nonce }, new URL(chrome.runtime.getURL('')).origin, [ch.port2]);
    port = ch.port1;
    return port;
  }

  async function files(paths) {
    if (!paths?.length) return [];
    const p = await bridge();
    const id = ++seq;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Project folder did not answer (open the popup and allow folder access)')), 30000);
      p.addEventListener('message', function on(e) {
        if (e.data?.id !== id) return;
        p.removeEventListener('message', on);
        clearTimeout(t);
        e.data.error ? reject(new Error(e.data.error)) : resolve(e.data.files);
      });
      p.start();
      p.postMessage({ id, paths });
    });
  }

  async function stopRequested() {
    try { return !!(await chrome.runtime.sendMessage({ type: 'shouldStop' }))?.stop; } catch { return false; }
  }

  async function checkStop() {
    if (await stopRequested()) throw new Error('STOPPED');
  }

  window.__swk = { sleep, waitFor, click, clickSoon, field, setValue, setField, setText, setCheck, checkboxId, isOn, files, checkStop, describe };
})();
