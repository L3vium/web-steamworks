// The single safety gate for every navigation and click the extension performs on Steamworks.
// Plain script (no import/export) so it works as a content script, in the service worker and in node tests.
// NEVER: delete the app/packages, publish, submit / mark ready for review, release, touch pricing, depots, builds.
(function (g) {
  const HOST = 'https://partner.steamgames.com';

  // Pages the automation may open at all.
  const ALLOWED_PAGES = [
    /^\/admin\/game\/edit(byappid)?\/\d+$/,
    /^\/apps\/landing\/\d+$/,
    /^\/apps\/clientimages\/\d+$/,
  ];
  // Anything matching these is refused even if the page is allowed.
  const BLOCKED_URL = /publish|review|release|retire|delete|pricing|package|\/pub\/|depots|builds|\/config\//i;
  const BLOCKED_TAB = /^(tab_publish|tab_release|tab_ratings)$/i;
  // Text/handlers that must never be clicked.
  // Whole words only: Steamworks' own Save button is <input id="submitBtn">, which must stay clickable.
  const BLOCKED_TEXT = /(submit|ready for review|re-review|publish|release|retire|delete (this )?(app|application|package|game|store)|request review|go live|set live)/i;

  function urlAllowed(raw) {
    let u;
    try { u = new URL(raw, HOST); } catch { return false; }
    if (u.origin !== HOST) return false;
    if (!ALLOWED_PAGES.some((re) => re.test(u.pathname))) return false;
    if (BLOCKED_URL.test(u.pathname)) return false;
    const tab = u.searchParams.get('activetab');
    if (tab && BLOCKED_TAB.test(tab)) return false;
    if (u.hash && /publish|review/i.test(u.hash)) return false;
    return true;
  }

  const attr = (el, n) => (el && el.getAttribute ? el.getAttribute(n) || '' : '');
  const text = (el) => ((el && (el.innerText || el.textContent || el.value)) || '').trim();
  const inside = (el, sel) => !!(el && el.closest && el.closest(sel));

  // Exactly the controls the drivers use.
  const ALLOWED_CLICKS = [
    // store page form "Save" (drafts, not publish)
    (el) => el.id === 'submitBtn' && /^save$/i.test(text(el)),
    // Graphical Assets "Save Changes"
    (el) => el.tagName === 'INPUT' && el.type === 'submit' && /^save changes$/i.test(text(el)) && inside(el, '#tab_graphicalassets_content'),
    // trailer settings "Save" and trailer create
    (el) => el.tagName === 'BUTTON' && el.name === 'trailer_action' && /^save$/i.test(text(el)),
    (el) => el.type === 'submit' && inside(el, '#CreateMovieForm'),
    // upload the localised versions dropped on ONE screenshot card (page JS SubmitScreenshotsUpload, saves a draft)
    (el) => isLocalisedShotUpload(el),
    // delete ONE screenshot (page JS, no app-level effect)
    (el) => el.tagName === 'A' && /^javascript:DeleteScreenshot\(/.test(attr(el, 'href')),
    // delete ONE trailer (the "X" on a trailer card)
    (el) => el.tagName === 'BUTTON' && /\bmovie_delete\b/.test(el.className || '') && inside(el, '#tab_movies_content'),
    // fancy checkboxes (languages, platforms, all-ages, visible on store ...)
    (el) => el.tagName === 'A' && /fancyCheckbox/.test(el.className || '') && /^javascript:ToggleCheckbox\(/.test(attr(el, 'href')),
    // client image upload forms
    (el) => el.type === 'submit' && inside(el, 'form[action$="/images/upload"]'),
  ];

  // Its handler name contains "Submit", so it is matched exactly and exempted from BLOCKED_TEXT.
  const isLocalisedShotUpload = (el) =>
    el.tagName === 'A' && /^SubmitScreenshotsUpload\(\s*this,\s*\d+,\s*'Game'\s*\);?$/.test(attr(el, 'onclick').trim()) && /^upload$/i.test(text(el)) && inside(el, '.screenshot_thumb');

  function clickAllowed(el) {
    if (!el) return false;
    const blob = `${text(el)} ${attr(el, 'onclick')} ${attr(el, 'href')} ${attr(el, 'name')} ${attr(el, 'id')}`;
    const isScreenshotDelete = el.tagName === 'A' && /^javascript:DeleteScreenshot\(/.test(attr(el, 'href'));
    if (!isScreenshotDelete && !isLocalisedShotUpload(el) && BLOCKED_TEXT.test(blob)) return false;
    if (inside(el, '#tab_publish_content')) return false;
    return ALLOWED_CLICKS.some((ok) => ok(el));
  }

  /** Form submit gate: only the store page form and client image uploads. */
  function submitAllowed(form) {
    const action = attr(form, 'action');
    return /\/admin\/game\/save\/\d+$/.test(action) || /\/images\/upload$/.test(action) || /\/admin\/game\/(moviecreate|moviesetdata)\/\d+$/.test(action);
  }

  g.SWK_SAFETY = { urlAllowed, clickAllowed, submitAllowed, BLOCKED_TEXT };
})(typeof globalThis !== 'undefined' ? globalThis : this);
