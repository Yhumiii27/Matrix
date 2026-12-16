// Barre à un niveau (Norma 3.4, norma/charte/COQUE.md § 2 quater) : règle des 12 lignes de norma/charte/ds/coque-rules.ts,
// menu de Matrix (tronc commun, sections, la personne seule au pied) et sa place dans la page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RAIL_MAX_ROWS, railRows, railProblem, MENU_BASE, MENU_SECTIONS, formeBarre, sectionDe } from '../outils/barre.mjs';
import { construirePage } from '../outils/page.mjs';
import { ICONES } from '../outils/icones.mjs';

const charte = readFileSync(new URL('../norma/charte/ds/coque-rules.ts', import.meta.url), 'utf8');
const source = readFileSync(new URL('../maquette/source.html', import.meta.url), 'utf8');

test('mêmes règles que la charte (coque-rules.ts)', () => {
  assert.match(charte, new RegExp(`RAIL_MAX_ROWS = ${RAIL_MAX_ROWS};`));
  assert.match(charte, /return base \+ sections \+ selectors \+ 1;/);
  assert.match(charte, /if \(shape\.sections > 5\) return `\$\{shape\.sections\} sections \(5 at most\)`;/);
  assert.equal(railRows({ base: 5, sections: 5 }), 11);
  assert.equal(railProblem({ base: 5, sections: 6 }), '6 sections (5 at most)');
  assert.equal(railProblem({ base: 5, sections: 5, selectors: 2 }), '13 rows (12 at most)');
});

// Rôles de Matrix : « admin » (DSI) et « lecture » voient le même menu (le rôle ne joue que sur les modifications).
for (const role of ['admin', 'lecture']) {
  test(`rail du rôle ${role} : 12 lignes au plus (1366 × 768), 10 pour Matrix`, () => {
    assert.equal(railProblem(formeBarre()), null);
    assert.equal(railRows(formeBarre()), 10);
  });
}

test('menu : chaque écran une seule fois, sections avec une icône de la page', () => {
  const ids = [...MENU_BASE, ...MENU_SECTIONS.flatMap(s => s.pages)];
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(MENU_BASE.length, 5);
  assert.deepEqual(MENU_SECTIONS.map(s => s.key), ['catalogue', 'echanges', 'suivi', 'administration']);
  for (const s of MENU_SECTIONS) assert.ok(ICONES[s.icon], s.icon);
  assert.equal(sectionDe('doublons'), 'echanges');
  assert.equal(sectionDe('accueil'), null);
  // Toute page de la navigation est dans le menu (tronc ou section) : rien n'est perdu.
  const nav = source.slice(source.indexOf('const NAV = ['), source.indexOf('];', source.indexOf('const NAV = [')));
  const ecrans = [...nav.matchAll(/\['([a-z-]+)', tr\(/g)].map(m => m[1]);
  assert.deepEqual([...ecrans].sort(), [...ids].sort());
});

test('page : sections du menu, pied = la personne seule, applications reliées dans son menu', () => {
  const side = source.slice(source.indexOf('<aside class="coque-side'), source.indexOf('</aside>'));
  assert.match(side, /<nav class="coque-nav coque-rail-secs" id="nav" aria-label="Menu sections"/);
  const pied = side.slice(side.indexOf('<footer class="coque-side-foot">'));
  assert.match(pied, /<button type="button" class="coque-user" id="personne" aria-haspopup="true" aria-expanded="false">/);
  assert.ok(!pied.includes('id="linked"'));
  assert.match(source, /<div class="elev-md coque-user-menu" id="personne-menu"[^>]*hidden>[\s\S]*?<div id="linked"><\/div>/);
  for (const c of ['coque-rail-sec', 'coque-rail-head', 'coque-rail-items', 'coque-rail-caret', 'coque-flyout', 'coque-flyout-title']) assert.ok(source.includes(c), c);
  // Règles recopiées dans la page publiée.
  const page = construirePage({ forme: 'fragment' });
  assert.ok(page.includes('const RAIL_MAX_ROWS = 12;') && page.includes('const MENU_SECTIONS = ['));
  assert.ok(!page.includes('/*BARRE*/'));
});
