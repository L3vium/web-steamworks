// node extension/dev/tests/safety.test.js
require('../../js/safety.js');
const assert = require('assert');
const { urlAllowed, clickAllowed, submitAllowed } = globalThis.SWK_SAFETY;

const el = (o) => ({
  tagName: 'A', type: '', id: '', name: '', className: '', innerText: '', value: '',
  // like the real DOM: id/name/value attributes mirror the properties
  getAttribute(n) { return this.attrs?.[n] ?? (['id', 'name', 'value'].includes(n) && this[n] ? this[n] : null); },
  closest(sel) { return (this.ancestors || []).includes(sel) ? {} : null; },
  ...o,
});

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// --- URLs
ok(urlAllowed('https://partner.steamgames.com/admin/game/editbyappid/3905800?activetab=tab_basic'), 'edit page');
ok(urlAllowed('https://partner.steamgames.com/admin/game/edit/940905?activetab=tab_graphicalassets'), 'edit by item');
ok(urlAllowed('https://partner.steamgames.com/apps/landing/3905800'), 'landing');
ok(urlAllowed('https://partner.steamgames.com/apps/clientimages/3905800'), 'client images');
ok(!urlAllowed('https://partner.steamgames.com/admin/game/edit/940905?activetab=tab_publish'), 'publish tab');
ok(!urlAllowed('https://partner.steamgames.com/apps/publishing/3905800'), 'publishing page');
ok(!urlAllowed('https://partner.steamgames.com/pub/packageadmin/338003'), 'package admin');
ok(!urlAllowed('https://partner.steamgames.com/apps/depots/3905800'), 'depots');
ok(!urlAllowed('https://partner.steamgames.com/apps/builds/3905800'), 'builds');
ok(!urlAllowed('https://partner.steamgames.com/apps/landing/3905800#review'), 'review hash');
ok(!urlAllowed('https://evil.example.com/apps/landing/1'), 'other host');
ok(!urlAllowed('https://partner.steamgames.com/store/packagelanding/1372697'), 'package landing');

// --- clicks
ok(clickAllowed(el({ tagName: 'INPUT', id: 'submitBtn', type: 'submit', value: 'Save' })), 'store Save');
ok(clickAllowed(el({ tagName: 'INPUT', type: 'submit', value: 'Save Changes', ancestors: ['#tab_graphicalassets_content'] })), 'GA save');
ok(!clickAllowed(el({ tagName: 'INPUT', type: 'submit', value: 'Save Changes' })), 'Save Changes outside GA');
ok(clickAllowed(el({ attrs: { href: "javascript:DeleteScreenshot( 940905, '#screenshot_0', '#p' );" } })), 'delete screenshot');
ok(clickAllowed(el({ innerText: 'Upload', attrs: { onclick: "SubmitScreenshotsUpload(this, 940905, 'Game')" }, ancestors: ['.screenshot_thumb'] })), 'localised screenshot upload');
ok(!clickAllowed(el({ innerText: 'Upload', attrs: { onclick: "SubmitScreenshotsUpload(this, 940905, 'Game')" } })), 'localised upload outside a screenshot card');
ok(!clickAllowed(el({ innerText: 'Upload', attrs: { onclick: "SubmitScreenshotsUpload(this, 940905, 'Game'); SubmitForReview()" }, ancestors: ['.screenshot_thumb'] })), 'localised upload with extra code');
ok(!clickAllowed(el({ innerText: 'Submit', attrs: { onclick: "SubmitScreenshotsUpload(this, 940905, 'Game')" }, ancestors: ['.screenshot_thumb'] })), 'localised upload relabelled');
ok(clickAllowed(el({ className: 'fancyCheckbox noformatting', attrs: { href: "javascript:ToggleCheckbox('x');" } })), 'checkbox');
ok(!clickAllowed(el({ innerText: 'Mark as ready for review...', attrs: { href: '#' } })), 'ready for review');
ok(!clickAllowed(el({ innerText: 'Publish', attrs: { href: 'https://partner.steamgames.com/apps/publishing/3905800' } })), 'publish link');
ok(!clickAllowed(el({ tagName: 'BUTTON', innerText: 'Submit for Review' })), 'submit');
ok(!clickAllowed(el({ tagName: 'BUTTON', innerText: 'Release App' })), 'release');
ok(!clickAllowed(el({ tagName: 'BUTTON', innerText: 'Delete App' })), 'delete app');
ok(!clickAllowed(el({ tagName: 'INPUT', id: 'submitBtn', type: 'submit', value: 'Publish' })), 'submitBtn relabelled publish');
ok(!clickAllowed(el({ tagName: 'INPUT', id: 'submitBtn', type: 'submit', value: 'Save', ancestors: ['#tab_publish_content'] })), 'save inside publish tab');
ok(!clickAllowed(el({ tagName: 'A', innerText: 'Random link', attrs: { href: '/apps/view/1' } })), 'unknown control');
ok(!clickAllowed(null), 'null');
ok(!clickAllowed(el({ tagName: 'BUTTON', id: 'btnSubmitForReview', innerText: 'Mark ready' })), 'review button by id words');
ok(!clickAllowed(el({ tagName: 'A', innerText: 'Publish', id: 'publishLink' })), 'publish link text');

// --- forms
ok(submitAllowed(el({ attrs: { action: 'https://partner.steamgames.com/admin/game/save/940905' } })), 'store form');
ok(submitAllowed(el({ attrs: { action: 'https://partner.steamgames.com/images/upload' } })), 'icon upload');
ok(!submitAllowed(el({ attrs: { action: 'https://partner.steamgames.com/apps/publishing/3905800' } })), 'publish form');

console.log(`safety: ${n} checks passed`);
