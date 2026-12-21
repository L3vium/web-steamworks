// node extension/dev/tests/localised.test.mjs
import assert from 'assert';
import { groupLocalisedShots, langOf } from '../../js/project.js';

let n = 0;
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

// --- language suffix
eq(langOf('01_Capsules/HeaderCapsule_920x430_japanese.png'), 'japanese', 'capsule suffix');
eq(langOf('Screenshot_03_1920x1080_schinese.jpg'), 'schinese', 'schinese');
eq(langOf('Screenshot_03_1920x1080_LATAM.png'), 'latam', 'case-insensitive');
eq(langOf('HeaderCapsule_920x430.png'), null, 'base');
eq(langOf('HeaderCapsule_920x430_english.png'), null, 'english = base');
eq(langOf('Screenshot_03_Thailand.png'), null, 'word containing a code');
eq(langOf('Screenshot_03_klingon.png'), null, 'unknown language');

// --- grouping localised screenshots under their base
const S = (f) => `04_Screenshots/${f}`;
const base = [S('Screenshot_01_1920x1080.png'), S('Screenshot_02_1920x1080.png'), S('Screenshot_03_2560x1440.png')];
const warnings = [];
const groups = groupLocalisedShots(base, [
  S('Screenshot_03_2560x1440_japanese.png'),
  S('Screenshot_01_1920x1080_french.png'),
  S('Screenshot_01_1920x1080_japanese.jpg'),
  S('Screenshot_3_1920x1080_german.png'), // same number, other size/name
  S('Screenshot_09_1920x1080_french.png'), // no base
  S('Screenshot_01_1920x1080_french.jpg'), // duplicate language
], warnings);
eq(groups, [
  { base: base[0], files: [{ path: S('Screenshot_01_1920x1080_french.png'), lang: 'french' }, { path: S('Screenshot_01_1920x1080_japanese.jpg'), lang: 'japanese' }] },
  { base: base[2], files: [{ path: S('Screenshot_03_2560x1440_japanese.png'), lang: 'japanese' }, { path: S('Screenshot_3_1920x1080_german.png'), lang: 'german' }] },
], 'groups in store order');
eq(warnings.length, 2, 'no-base + duplicate warnings');

console.log(`localised: ${n} checks passed`);
