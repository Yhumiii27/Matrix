// Tronc commun des menus, Mes tâches et Mes approbations de Matrix (Norma 2.4, norma/charte/COQUE.md § 2 bis, contrat
// norma/contrats/taches-v1.md § 4) : règles reprises de la charte (comparées à norma/charte/ds/task-rules.ts), lecture de
// matrix.pub_taches filtrée sur la personne (client factice : aucun serveur PostgreSQL), lecture refusée = bandeau, page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MENU_BASE } from '../outils/barre.mjs';
import { readFileSync } from 'node:fs';
import * as R from '../outils/taches-regles.mjs';
import { lireMesTaches, ligneTache, tachesSimulees, jourMetier, COLONNES_TACHES } from '../outils/mes-taches.mjs';
import { CONTRAT } from '../outils/taches.mjs';
import { construirePage } from '../outils/page.mjs';

const CHARTE = await import('../norma/charte/ds/task-rules.ts');
const MOI = '11111111-2222-4333-8444-555555555555';
const AUJ = '2026-12-15';
const lignes = tachesSimulees(AUJ, new Date('2026-12-15T08:00:00Z'));

test('règles : mêmes résultats que task-rules.ts de la charte', () => {
  const plus = [...lignes, { ...lignes[0], tache_id: 'x:sans', echeance: null }, { ...lignes[1], tache_id: 'x:annulee', etat: 'annulee' }];
  for (const nom of ['dedupe', 'baseCounts', 'kanban']) assert.deepEqual(R[nom](plus), CHARTE[nom](plus), nom);
  for (const by of ['echeance', 'outil', 'etat', 'type']) assert.deepEqual(R.groupTasks(plus, by, AUJ), CHARTE.groupTasks(plus, by, AUJ), by);
  for (const k of ['echeance', 'titre', 'outil', 'etat', 'priorite']) for (const d of ['asc', 'desc']) assert.deepEqual(R.sortTasks(plus, k, d), CHARTE.sortTasks(plus, k, d), `${k} ${d}`);
  for (const due of ['tout', 'retard', 'semaine', 'sans_echeance']) assert.deepEqual(R.filterApprovals(plus, { due }, AUJ), CHARTE.filterApprovals(plus, { due }, AUJ), due);
  assert.deepEqual(R.monthWeeks(AUJ), CHARTE.monthWeeks(AUJ));
  assert.deepEqual(R.weekDays(AUJ), CHARTE.weekDays(AUJ));
  assert.equal(R.shiftPeriod(AUJ, 'mois', -1), CHARTE.shiftPeriod(AUJ, 'mois', -1));
  assert.deepEqual([...R.byDay(plus)], [...CHARTE.byDay(plus)]);
  for (const r of plus) {
    assert.deepEqual(R.rowProblems(r), CHARTE.rowProblems(r));
    assert.equal(R.dueBucket(r, AUJ), CHARTE.dueBucket(r, AUJ));
    for (const s of R.KANBAN_COLUMNS) assert.equal(R.moveAction(r, s, { tool: 'matrix' }), null);   // Matrix ne publie aucune tâche
    assert.deepEqual(R.decisionsHere(r, { tool: 'matrix' }), []);                                    // décision dans l'outil propriétaire
  }
  for (const nom of ['TASK_STATES', 'TASK_ACTIONS', 'KANBAN_COLUMNS', 'TASK_VIEWS', 'TRANSITIONS', 'DUE_BUCKETS']) assert.deepEqual(R[nom], CHARTE[nom], nom);
  assert.deepEqual(COLONNES_TACHES, [...CHARTE.PUB_TACHES_COLUMNS]);
  assert.deepEqual(COLONNES_TACHES, CONTRAT.map(c => c.split(':')[0]));
});

test('lignes fictives de la maquette : conformes au contrat, datées du jour métier', () => {
  assert.ok(lignes.length >= 5);
  for (const l of lignes) assert.deepEqual(R.rowProblems(l), [], l.tache_id);
  assert.deepEqual(R.baseCounts(lignes), { tasks: 3, approvals: 2 });
  assert.match(jourMetier(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(jourMetier(new Date('2026-12-15T23:30:00Z')), '2026-12-16');   // heure de Paris
});

test('ligneTache : dates, uuid et tableau normalisés ; ligne hors contrat écartée', () => {
  const brute = { ...lignes[0], echeance: new Date('2026-12-18T00:00:00+01:00'), maj_le: new Date('2026-12-15T08:00:00Z'), cree_le: null, version: 4 };
  const l = ligneTache(brute);
  assert.equal(l.echeance, '2026-12-18');
  assert.equal(l.maj_le, '2026-12-15T08:00:00.000Z');
  assert.equal(l.version, '4');
  assert.equal(ligneTache({ ...lignes[0], etat: 'perdue' }), null);
  assert.equal(ligneTache({ ...lignes[0], lien: '/relatif' }), null);
});

/** Client factice : enregistre les requêtes et rend les lignes données (ou lève l'erreur donnée). */
function client({ taches = [], sources = [], erreurTaches = null, erreurSources = null } = {}) {
  const requetes = [];
  return {
    requetes,
    async query(sql, params) {
      requetes.push({ sql, params });
      if (/pub_taches_sources/.test(sql)) { if (erreurSources) throw erreurSources; return { rows: sources }; }
      if (erreurTaches) throw erreurTaches;
      return { rows: taches };
    },
  };
}

test('lecture : filtrée sur la personne connectée et ses suppléances, sources illisibles pour le bandeau', async () => {
  const db = client({ taches: [lignes[0], lignes[0], lignes[2], { ...lignes[3], etat: 'inconnu' }], sources: [{ outil: 'vigie' }] });
  const r = await lireMesTaches(db, MOI);
  assert.deepEqual(r.lignes.map(l => l.tache_id), [lignes[0].tache_id, lignes[2].tache_id]);   // dédoublonnée, hors contrat écartée
  assert.deepEqual(r.indisponibles, ['vigie']);
  const [q, s] = db.requetes;
  assert.match(q.sql, /FROM matrix\.pub_taches\s+WHERE personne_id = \$1::uuid OR pour_le_compte_de = \$1::uuid/);
  assert.deepEqual(q.params, [MOI]);
  assert.ok(COLONNES_TACHES.every(c => q.sql.includes(`"${c}"`)));
  assert.match(s.sql, /FROM matrix\.pub_taches_sources WHERE etat IN \('illisible', 'hors_contrat'\)/);
});

test('lecture : sans identifiant Clavis valide, rien n’est lu', async () => {
  for (const id of [null, undefined, '', 'administrateur', "x' OR 1=1 --"]) {
    const db = client({ taches: lignes });
    assert.deepEqual(await lireMesTaches(db, id), { lignes: [], indisponibles: [] });
    assert.equal(db.requetes.length, 0);
  }
});

test('lecture refusée : bandeau « Matrix : source indisponible », jamais d’exception ; sources illisibles : pas de bandeau', async () => {
  const refus = Object.assign(new Error('permission denied for view pub_taches'), { code: '42501' });
  assert.deepEqual(await lireMesTaches(client({ erreurTaches: refus }), MOI), { lignes: [], indisponibles: ['matrix'] });
  const r = await lireMesTaches(client({ taches: [lignes[0]], erreurSources: refus }), MOI);
  assert.equal(r.lignes.length, 1);
  assert.deepEqual(r.indisponibles, []);
  // Table vide (réunion en cours de refonte sur le serveur) : liste vide, sans erreur.
  assert.deepEqual(await lireMesTaches(client(), MOI), { lignes: [], indisponibles: [] });
});

test('page : tronc commun sous la recherche ⌘K, dans l’ordre de COQUE.md § 2 bis, puis les sections par thème', () => {
  const source = readFileSync(new URL('../maquette/source.html', import.meta.url), 'utf8');
  const side = source.slice(source.indexOf('<aside class="coque-side'), source.indexOf('</aside>'));
  assert.ok(side.indexOf('coque-pagesearch') < side.indexOf('id="base-nav"') && side.indexOf('id="base-nav"') < side.indexOf('id="nav"'));
  assert.match(side, /<nav class="coque-nav coque-base-nav" id="base-nav" aria-label="Common menu"/);
  // Tronc commun tenu par outils/barre.mjs (Norma 3.4), repris par la page.
  assert.match(source, /const BASE = MENU_BASE;/);
  assert.deepEqual(MENU_BASE, ['accueil', 'mes-taches', 'mes-approbations', 'publications', 'liens']);
  const nav = source.slice(source.indexOf('const NAV = ['), source.indexOf('];', source.indexOf('const NAV = [')));
  const ids = [...nav.matchAll(/\['([a-z-]+)', tr\('([^']+)'\), '(\w+)'\]/g)].map(m => [m[1], m[2], m[3]]);
  assert.deepEqual(ids.slice(0, 5), [['accueil', 'Home', 'home'], ['mes-taches', 'My tasks', 'tasks'], ['mes-approbations', 'My approvals', 'stamp'],
    ['publications', 'Publications', 'db'], ['liens', 'Links between tools', 'flowArrow']]);
  assert.equal(new Set(ids.map(i => i[0])).size, ids.length);
  for (const id of ['mes-taches', 'mes-approbations']) assert.match(source, new RegExp(`<section class="screen pad" id="s-${id}"`));
  // Classes de MyTasks / MyApprovals de la charte.
  for (const c of ['coque-task-table', 'coque-kanban-col', 'coque-cal-grid', 'coque-appr-row', 'coque-task-unavail', 'coque-task-src']) assert.ok(source.includes(c), c);
  assert.ok(source.includes("fetch('/api/taches'"));
});

test('page construite : règles recopiées, lignes fictives calculées à l’ouverture de la maquette publiée seulement', () => {
  const doc = construirePage({ forme: 'document' }), frag = construirePage({ forme: 'fragment' });
  for (const p of [doc, frag]) { assert.doesNotMatch(p, /\/\*TACHES\*\//); assert.match(p, /function baseCounts\(rows\)/); assert.doesNotMatch(p, /^export /m); }
  const donnees = p => JSON.parse(p.match(/<script id="matrix-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(donnees(doc).taches, null);
  assert.equal(donnees(frag).taches.source, 'simulation');
  // Rien de daté dans la page publiée : les lignes fictives se calculent à l'ouverture (maquette identique d'un jour à l'autre).
  assert.equal(donnees(frag).taches.lignes, null);
  assert.match(frag, /function tachesSimulees\(today/);
  assert.equal(construirePage({ forme: 'fragment' }), frag);
});
