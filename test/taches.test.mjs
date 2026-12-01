// Contrat commun des tâches (Norma 2.4, norma/contrats/taches-v1.md) : matrix.pub_taches et matrix.pub_taches_sources
// (infra/postgres/partage/97-matrix-taches.sql), et liens du dépôt (audit du 01/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AUTRES_OUTILS } from '../outils/registre.mjs';

const lire = chemin => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');
const SQL = lire('infra/postgres/partage/97-matrix-taches.sql');
const tableau = nom => {
  const m = SQL.match(new RegExp(`${nom} constant text\\[\\] := ARRAY\\[([\\s\\S]*?)\\];`)) ?? assert.fail(nom);
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
};

test('97-matrix-taches.sql : outils du registre de Norma (Matrix exclu)', () => {
  assert.deepEqual(tableau('v_outils'), AUTRES_OUTILS);
});

test('97-matrix-taches.sql : colonnes et types du contrat taches-v1, dans l’ordre', () => {
  const contrat = lire('norma/contrats/taches-v1.md');
  const section = contrat.slice(contrat.indexOf('## 2.'), contrat.indexOf('## 3.'));
  const TYPES = { text: 'text', uuid: 'uuid', date: 'date', boolean: 'boolean', 'text[]': 'text[]', timestamptz: 'timestamp with time zone' };
  const attendu = [...section.matchAll(/^\| `([a-z_]+)` \| ([a-z[\]]+) \|/gm)].map(([, nom, type]) => `${nom}:${TYPES[type] ?? assert.fail(type)}`);
  assert.equal(attendu.length, 24);
  assert.deepEqual(tableau('v_contrat'), attendu);
  // Une branche par outil conforme, limitée à ses propres lignes ; vue vide typée sans source ; sources datées au passage.
  assert.match(SQL, /WHERE outil = %L', v_noms, v_vue, v_outil\)/);
  assert.match(SQL, /SELECT %s WHERE false/);
  assert.match(SQL, /%L::timestamptz/);
  assert.doesNotMatch(SQL, /\bDROP\b|\bDELETE\b|\bTRUNCATE\b/i);
});

test('dépôt : liens de lecture de matrix.pub_taches et pub_taches_sources pour chaque outil, liens manquants de l’audit', () => {
  const depot = JSON.parse(lire('data/publications-depot.json'));
  const lien = (vue, lecteur, nature = 'lecture') => depot.liens.some(l => l.vue === vue && l.lecteur === lecteur && l.nature === nature);
  for (const o of AUTRES_OUTILS) for (const v of ['matrix.pub_taches', 'matrix.pub_taches_sources']) assert.ok(lien(v, `${o}_app`), `${v} → ${o}_app`);
  assert.ok(!lien('matrix.pub_taches', 'matrix_app'));
  for (const o of ['modulus', 'vector']) assert.ok(lien('clavis.pub_acces', `${o}_app`), o);
  for (const o of ['arche', 'crucible', 'vigie', 'codex']) assert.ok(lien(`${o}.pub_editer`, 'matrix_app', 'execution'), o);
  // Aucun lien vers une <outil>.pub_taches tant qu'elle n'a pas de définition dans Matrix.
  assert.ok(!depot.liens.some(l => /^[a-z]+\.pub_taches$/.test(l.vue) && !l.vue.startsWith('matrix.')));
});
