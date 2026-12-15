// Barre latérale en verre (Norma 3.3, COQUE.md § 2 ter) : règles de outils/nav-mode.mjs, mêmes que norma/charte/ds/nav-mode.ts,
// classes posées par le serveur au premier rendu et comportement écrit dans la page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  NAV_COOKIE, NAV_DELAYS, NAV_MODES, DEFAULT_NAV_PREF, navPrefOf, navPrefValue, navPrefFromCookieHeader, navPrefCookie, isRail, isNarrow, avecNav,
} from '../outils/nav-mode.mjs';
import { construirePage } from '../outils/page.mjs';

const charte = readFileSync(new URL('../norma/charte/ds/nav-mode.ts', import.meta.url), 'utf8');
const source = readFileSync(new URL('../maquette/source.html', import.meta.url), 'utf8');

test('mêmes constantes que la charte (nav-mode.ts)', () => {
  assert.match(charte, new RegExp(`NAV_COOKIE = '${NAV_COOKIE}'`));
  assert.match(charte, new RegExp(`NAV_DELAYS = \\{ short: ${NAV_DELAYS.short}, medium: ${NAV_DELAYS.medium}, long: ${NAV_DELAYS.long} \\}`));
  assert.match(charte, new RegExp(`NAV_MODES: readonly NavMode\\[\\] = \\[${NAV_MODES.map(m => `'${m}'`).join(', ')}\\]`));
  assert.match(charte, /DEFAULT_NAV_MODE: NavMode = 'auto'/);
  assert.match(charte, /DEFAULT_NAV_DELAY: NavDelay = NAV_DELAYS\.medium/);
});

test('cookie atrium-nav : lecture, valeurs inconnues, écriture', () => {
  assert.deepEqual(navPrefOf(undefined), { mode: 'auto', delay: 450 });
  assert.deepEqual(navPrefOf('rail.250'), { mode: 'rail', delay: 250 });
  assert.deepEqual(navPrefOf('open.999'), { mode: 'open', delay: 450 });
  assert.deepEqual(navPrefOf('zz.800'), { mode: 'auto', delay: 800 });
  assert.equal(navPrefValue({ mode: 'open', delay: 800 }), 'open.800');
  assert.deepEqual(navPrefFromCookieHeader('a=1; atrium-nav=rail.800; atrium-theme=light'), { mode: 'rail', delay: 800 });
  assert.deepEqual(navPrefFromCookieHeader(''), DEFAULT_NAV_PREF);
  assert.equal(navPrefCookie({ mode: 'bad', delay: 1 }), 'atrium-nav=auto.450; path=/; max-age=31536000; samesite=lax');
});

test('rail et barre réduite selon le mode', () => {
  assert.equal(isRail({ mode: 'auto' }), true);
  assert.equal(isRail({ mode: 'rail' }), true);
  assert.equal(isRail({ mode: 'open' }), false);
  assert.equal(isNarrow({ mode: 'auto' }, false), true);
  assert.equal(isNarrow({ mode: 'auto' }, true), false);
  assert.equal(isNarrow({ mode: 'rail' }, true), true);
  assert.equal(isNarrow({ mode: 'open' }, false), false);
});

test('le serveur pose les classes de la coque dès le premier rendu', () => {
  const page = construirePage({ forme: 'document' });
  assert.match(page, /<div class="coque is-rail" id="coque">/);
  assert.match(page, /<aside class="coque-side is-narrow" id="coque-side"/);
  assert.equal(avecNav(page, navPrefOf('auto.450')), page);
  assert.equal(avecNav(page, navPrefOf('rail.250')), page);
  const ouverte = avecNav(page, navPrefOf('open.450'));
  assert.match(ouverte, /<div class="coque" id="coque">/);
  assert.match(ouverte, /<aside class="coque-side" id="coque-side"/);
  // Règles recopiées dans la page (comme les règles de Mes tâches).
  assert.doesNotMatch(page, /\/\*NAV\*\//);
  assert.match(page, /function navPrefFromCookieHeader\(/);
});

test('bouton épingle et menu de réglage dans la marque, comportement de la charte', () => {
  const marque = source.slice(source.indexOf('<div class="coque-brand">'), source.indexOf('<div class="coque-pagesearch"'));
  assert.match(marque, /class="btn btn-ghost btn-icon coque-pin" id="nav-pin" aria-haspopup="true" aria-expanded="false" aria-label="Menu behaviour"/);
  for (const m of NAV_MODES) assert.match(marque, new RegExp(`data-nav-mode="${m}"`));
  for (const d of Object.values(NAV_DELAYS)) assert.match(marque, new RegExp(`data-nav-delai="${d}"`));
  const js = source.slice(source.indexOf('const BarreNav'));
  for (const evt of ['pointerenter', 'pointerleave', 'pointerdown', 'focusin', 'focusout']) assert.match(js, new RegExp(`'${evt}'`));
  assert.match(js, /setTimeout\(\(\) => setPeek\(true\), pref\.delay\)/);
  assert.match(js, /navPrefCookie\(pref\)/);
});
