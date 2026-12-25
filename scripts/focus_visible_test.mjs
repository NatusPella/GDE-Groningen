// Regression checks for DS3 focus-visible rings on pause menu tabs and graphics advice dialog buttons
// (WCAG 2.2 Level AA SC 2.4.7 Focus Visible / W3C Failure F78):
//   node scripts/focus_visible_test.mjs
import { readFileSync } from 'node:fs';
import { contrastRatio } from '../game/js/a11ylogic.js';

let count = 0;
let fails = 0;
const ok = (cond, msg, extra = '') => {
  count++;
  if (!cond) {
    fails++;
    console.log('FAIL ' + msg + (extra !== '' ? ' (' + JSON.stringify(extra) + ')' : ''));
  }
};

const pauseCss = readFileSync(new URL('../game/js/pausemenu.css', import.meta.url), 'utf8');
const gfxSrc = readFileSync(new URL('../game/js/gfxprofile.js', import.meta.url), 'utf8');
const tokensCss = readFileSync(new URL('../game/js/ds-tokens.css', import.meta.url), 'utf8');

// 1. pausemenu.css: unselected tabs must not suppress :focus-visible outline
ok(
  !/\.m-tab:not\(\[aria-selected="true"\]\):focus-visible\s*\{[^}]*outline\s*:\s*(none|0\b)/i.test(pauseCss),
  'pausemenu.css verwijdert de focusring niet op niet-geselecteerde tabs',
);

// 2. pausemenu.css: explicit DS3 focus ring on both keyboard (:focus-visible) and gamepad (html.pad-active :focus)
const tabFocusLine =
  pauseCss
    .split('\n')
    .find((line) =>
      /#pause-menu\.gm \.m-tablist \.m-tab:focus-visible,\s*html\.pad-active #pause-menu\.gm \.m-tablist \.m-tab:focus\b/.test(
        line,
      ),
    ) || '';
ok(
  /outline\s*:\s*var\(--ds-focus-dikte,\s*2px\)\s+solid\s+var\(--ds-focus,\s*var\(--ds-c-ink-inkt\)\)/.test(
    tabFocusLine,
  ),
  'pausemenu.css zet de DS3-focusring op .m-tab:focus-visible en gamepad-focus',
  tabFocusLine.trim(),
);
ok(
  /outline-offset\s*:\s*2px/.test(tabFocusLine) && /border-radius\s*:\s*4px/.test(tabFocusLine),
  'pausemenu.css behoudt outline-offset: 2px en border-radius: 4px op .m-tab:focus-visible',
  tabFocusLine.trim(),
);

// 3. gfxprofile.js: #gfx-advice buttons must not strip outline on :focus-visible and must draw a 2px creme ring
ok(
  !/#gfx-advice\s+button[^{]*:focus-visible[^{]*\{[^}]*outline\s*:\s*(none|0\b)/i.test(gfxSrc),
  'gfxprofile.js zet geen outline: none op #gfx-advice button:focus-visible',
);
const adviceBtnFocus = gfxSrc.match(/#gfx-advice\s+button:focus-visible\s*\{[^}]*\}/);
ok(
  Boolean(adviceBtnFocus) &&
    /outline\s*:\s*2px\s+solid\s+var\(--ds-c-creme\)/.test(adviceBtnFocus[0]) &&
    /outline-offset\s*:\s*2px/.test(adviceBtnFocus[0]),
  'gfxprofile.js tekent een 2px crème focusring met 2px afstand op #gfx-advice knoppen',
  adviceBtnFocus ? adviceBtnFocus[0] : null,
);
const advicePrimaryFocus = gfxSrc.match(/#gfx-advice\s+button\.primary:focus-visible\s*\{[^}]*\}/);
ok(
  Boolean(advicePrimaryFocus) &&
    /outline\s*:\s*2px\s+solid\s+var\(--ds-c-creme\)/.test(advicePrimaryFocus[0]) &&
    /outline-offset\s*:\s*2px/.test(advicePrimaryFocus[0]),
  'gfxprofile.js tekent dezelfde 2px crème focusring op de primaire #gfx-advice knop',
  advicePrimaryFocus ? advicePrimaryFocus[0] : null,
);

// 4. Token contrast verification (>= 3:1 WCAG 2.2 non-text contrast)
const readToken = (name) => {
  const m = tokensCss.match(new RegExp(name + '\\s*:\\s*(#[0-9a-fA-F]{6})'));
  return m ? m[1] : null;
};
const ink = readToken('--ds-c-ink-inkt');
const paper = readToken('--ds-c-ink-papier');
const creme = readToken('--ds-c-creme');
const glass = readToken('--ds-c-glas');
ok(Boolean(ink && paper && creme && glass), 'DS3-focuskleuren staan in ds-tokens.css', { ink, paper, creme, glass });
if (ink && paper) {
  const tabContrast = contrastRatio(ink, paper);
  ok(tabContrast >= 3, 'focusring op pauzemenutabs heeft minstens 3:1 contrast', Number(tabContrast.toFixed(2)));
}
if (creme && glass) {
  const adviceContrast = contrastRatio(creme, glass);
  ok(
    adviceContrast >= 3,
    'focusring op #gfx-advice knoppen heeft minstens 3:1 contrast',
    Number(adviceContrast.toFixed(2)),
  );
}

console.log(fails ? `${fails} van ${count} controles mislukt` : `focus_visible_test: ${count} controles ok`);
process.exit(fails ? 1 : 0);
