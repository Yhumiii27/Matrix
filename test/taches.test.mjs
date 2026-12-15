// Contrat commun des tâches (Norma 2.4, norma/contrats/taches-v1.md) : tables matrix.taches_reunies et taches_sources,
// vues matrix.pub_taches et pub_taches_sources (infra/postgres/partage/97-matrix-taches.sql), recopie par Matrix
// (outils/taches.mjs, M-34), et liens du dépôt (audit du 01/12/2026).
// La partie base tourne avec MATRIX_TEST_DATABASE_URL (matrix_app) et MATRIX_TEST_ADMIN_URL (superutilisateur), sur un
// serveur d'essai où 97 est joué (scripts/ci-socle.sh) ; elle crée une vue keystone.pub_taches d'essai, supprimée à la fin.
// À ne jamais lancer sur le serveur en service.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { AUTRES_OUTILS } from '../outils/registre.mjs';
import { OUTILS, CONTRAT, identifiant, ecartContrat, etatErreur, recopierOutil, recopierTaches } from '../outils/taches.mjs';

const lire = chemin => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');
const SQL = lire('infra/postgres/partage/97-matrix-taches.sql');
const SANS_META = SQL.split('\n').filter(l => !l.startsWith('\\')).join('\n');
const CODE = SQL.split('\n').filter(l => !l.startsWith('--')).join('\n');

test('outils lus : registre de Norma (Matrix exclu), dans outils/taches.mjs et dans l’amorçage de 97', () => {
  assert.deepEqual(OUTILS, AUTRES_OUTILS);
  const m = SQL.match(/unnest\(ARRAY\[([^\]]*)\]\)/) ?? assert.fail('amorçage de taches_sources');
  assert.deepEqual([...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]), AUTRES_OUTILS);
});

test('colonnes et types du contrat taches-v1, dans l’ordre : outils/taches.mjs, table et vue de 97', () => {
  const contrat = lire('norma/contrats/taches-v1.md');
  const section = contrat.slice(contrat.indexOf('## 2.'), contrat.indexOf('## 3.'));
  const TYPES = { text: 'text', uuid: 'uuid', date: 'date', boolean: 'boolean', 'text[]': 'text[]', timestamptz: 'timestamp with time zone' };
  const attendu = [...section.matchAll(/^\| `([a-z_]+)` \| ([a-z[\]]+) \|/gm)].map(([, nom, type]) => `${nom}:${TYPES[type] ?? assert.fail(type)}`);
  assert.equal(attendu.length, 24);
  assert.deepEqual(CONTRAT, attendu);
  const table = SQL.slice(SQL.indexOf('CREATE TABLE IF NOT EXISTS matrix.taches_reunies'), SQL.indexOf('CONSTRAINT taches_reunies_pkey'));
  assert.deepEqual([...table.matchAll(/^  ([a-z_]+) ([a-z[\] ]+?)(?: NOT NULL| CHECK|,)/gm)].map(([, n, t]) => `${n}:${t}`), attendu);
  const vue = SQL.match(/CREATE OR REPLACE VIEW matrix\.pub_taches WITH \(security_barrier\) AS\s+SELECT([\s\S]*?)FROM matrix\.taches_reunies;/) ?? assert.fail('vue');
  assert.deepEqual(vue[1].split(',').map(c => c.trim()), attendu.map(c => c.split(':')[0]));
  // Vue des sources : les colonnes de M-33 d'abord, ajouts en fin.
  assert.match(SQL, /SELECT outil, etat, verifie_le, message, nb_lignes, recopie_le\s+FROM matrix\.taches_sources;/);
  // Aucune vue pub_ ne lit un autre schéma, rien n'est supprimé, aucun schéma créé.
  for (const [, def] of SQL.matchAll(/CREATE OR REPLACE VIEW matrix\.pub_\w+[\s\S]*?FROM ([a-z_.]+);/g)) assert.match(def, /^matrix\./);
  assert.doesNotMatch(CODE, /\bDROP\b|\bDELETE\b|\bTRUNCATE\b|CREATE SCHEMA|UNION/i);
});

test('règles pures : identifiant, contrôle des colonnes, état d’une erreur', () => {
  assert.equal(identifiant('keystone'), '"keystone"');
  for (const x of ['Keystone', 'key"stone', 'a;b', '', null]) assert.throws(() => identifiant(x));
  assert.equal(ecartContrat('codex', CONTRAT), null);
  assert.equal(ecartContrat('codex', [...CONTRAT, 'en_plus:text']), null);   // colonne ajoutée en fin : conforme
  assert.match(ecartContrat('codex', CONTRAT.slice(1)), /différentes du contrat/);
  assert.match(ecartContrat('codex', [...CONTRAT.slice(0, 8), 'personne_id:text', ...CONTRAT.slice(9)]), /personne_id:text/);
  assert.match(ecartContrat('codex', null), /aucune/);
  assert.equal(etatErreur({ code: '23514' }), 'hors_contrat');
  assert.equal(etatErreur({ code: '23505' }), 'hors_contrat');
  assert.equal(etatErreur({ code: '22012' }), 'illisible');
  assert.equal(etatErreur({ code: '42501' }), 'illisible');
  assert.equal(etatErreur(new Error('connexion perdue')), 'illisible');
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

// ── Base d'essai ──────────────────────────────────────────────────────────

const APP = process.env.MATRIX_TEST_DATABASE_URL, ADMIN = process.env.MATRIX_TEST_ADMIN_URL;
const P1 = '6f1d2c3b-4a5e-4f60-8172-8394a5b6c7d8', P2 = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
// Ligne conforme du contrat (24 colonnes), en SQL ; `lien` et `outil` modifiables pour les cas d'essai.
const ligne = (tache, personne, { outil = 'keystone', lien = 'https://keystone.atrium.example/po/1', nature = 'approbation' } = {}) =>
  `SELECT '${outil}'::text AS outil, '${tache}'::text AS tache_id, '${nature}'::text AS nature, 'po'::text AS type,
          'Commande d''achat'::text AS type_libelle, 'Purchase order'::text AS type_libelle_en, 'PO-1'::text AS objet_ref,
          'Commande PO-1 à approuver'::text AS titre, '${personne}'::uuid AS personne_id, NULL::uuid AS pour_le_compte_de,
          'a_faire'::text AS etat, NULL::text AS resultat, DATE '2026-12-20' AS echeance, 'normale'::text AS priorite,
          ARRAY['ouvrir', 'approuver', 'refuser']::text[] AS actions, true AS decision_a_distance, false AS sensible,
          'HLT-026'::text AS projet, NULL::text AS site, NULL::text AS filiale, '${lien}'::text AS lien, '3'::text AS version,
          now() AS cree_le, now() AS maj_le`;

test('serveur : recopie de keystone.pub_taches, états des sources, lignes gardées sur une source en échec',
  { skip: !(APP && ADMIN) && 'MATRIX_TEST_DATABASE_URL ou MATRIX_TEST_ADMIN_URL absent' }, async () => {
  const db = new pg.Client({ connectionString: APP }), admin = new pg.Client({ connectionString: ADMIN });
  await db.connect(); await admin.connect();
  // La vue d'essai est celle de l'outil : créée au nom de keystone_app, comme une publication.
  const vue = async corps => admin.query(`SET ROLE keystone_app; DROP VIEW IF EXISTS keystone.pub_taches; CREATE VIEW keystone.pub_taches AS ${corps}; RESET ROLE`);
  const source = async () => (await db.query(`SELECT etat, message, nb_lignes, recopie_le FROM matrix.pub_taches_sources WHERE outil = 'keystone'`)).rows[0];
  const lignes = async () => (await db.query(`SELECT tache_id, personne_id::text FROM matrix.pub_taches WHERE outil = 'keystone' ORDER BY 1, 2`)).rows;
  try {
    // 97 rejouable en matrix_app (sans les commandes de psql), dix sources amorcées.
    await db.query(SANS_META); await db.query(SANS_META);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM matrix.pub_taches_sources')).rows[0].n, 10);

    // Absente.
    await admin.query('DROP VIEW IF EXISTS keystone.pub_taches');
    let r = await recopierOutil(db, 'keystone');
    assert.equal(r.etat, 'absente');
    assert.deepEqual(await lignes(), []);

    // Publiée, accordée à matrix_app (matrix_lecture, droits_ddl du socle), recopiée, limitée aux lignes de l'outil qui
    // publie (la ligne « codex » est écartée).
    await vue(`${ligne('po:PO-1', P1)} UNION ALL ${ligne('po:PO-1', P2)} UNION ALL ${ligne('autre:1', P1, { outil: 'codex' })}`);
    await admin.query('SET ROLE keystone_app; GRANT SELECT ON keystone.pub_taches TO matrix_app; RESET ROLE');
    r = await recopierOutil(db, 'keystone');
    assert.deepEqual([r.etat, r.lignes], ['ok', 2]);
    assert.deepEqual(await lignes(), [{ tache_id: 'po:PO-1', personne_id: P2 }, { tache_id: 'po:PO-1', personne_id: P1 }]);
    let s = await source();
    assert.deepEqual([s.etat, s.message, s.nb_lignes], ['ok', null, 2]);
    const recopie = s.recopie_le;
    assert.ok(recopie);

    // Lecture de la vue en échec : illisible, lignes précédentes gardées, recopie_le inchangée.
    await vue(`SELECT t.* FROM (${ligne('po:PO-9', P1)}) t WHERE 1 / 0 = 1`);
    await admin.query('SET ROLE keystone_app; GRANT SELECT ON keystone.pub_taches TO matrix_app; RESET ROLE');
    r = await recopierOutil(db, 'keystone');
    assert.equal(r.etat, 'illisible');
    s = await source();
    assert.deepEqual([s.etat, s.nb_lignes, s.recopie_le.getTime()], ['illisible', 2, recopie.getTime()]);
    assert.match(s.message, /22012.*lignes précédentes gardées/);

    // Une ligne refusée par une contrainte (lien non absolu) : hors contrat, lignes précédentes gardées.
    await vue(`${ligne('po:PO-2', P1, { lien: 'ftp://x' })}`);
    await admin.query('SET ROLE keystone_app; GRANT SELECT ON keystone.pub_taches TO matrix_app; RESET ROLE');
    r = await recopierOutil(db, 'keystone');
    assert.equal(r.etat, 'hors_contrat');
    assert.equal((await lignes()).length, 2);
    s = await source();
    assert.deepEqual([s.etat, s.nb_lignes, s.recopie_le.getTime()], ['hors_contrat', 2, recopie.getTime()]);
    assert.match(s.message, /lignes précédentes gardées/);

    // Colonnes différentes du contrat : hors contrat, lignes gardées.
    await vue(`SELECT 'keystone'::text AS outil, 'x'::text AS tache_id`);
    await admin.query('SET ROLE keystone_app; GRANT SELECT ON keystone.pub_taches TO matrix_app; RESET ROLE');
    r = await recopierOutil(db, 'keystone');
    assert.equal(r.etat, 'hors_contrat');
    assert.match(r.message, /différentes du contrat/);
    assert.equal((await lignes()).length, 2);

    // Colonne ajoutée en fin : conforme ; les lignes sont remplacées.
    await vue(`SELECT t.*, 'en plus'::text AS en_plus FROM (${ligne('po:PO-3', P1)}) t`);
    await admin.query('SET ROLE keystone_app; GRANT SELECT ON keystone.pub_taches TO matrix_app; RESET ROLE');
    r = await recopierTaches(db, ['keystone']);
    assert.deepEqual([r.sources[0].etat, r.ok], ['ok', 1]);
    assert.deepEqual(await lignes(), [{ tache_id: 'po:PO-3', personne_id: P1 }]);

    // Plus publiée : absente, lignes retirées.
    await admin.query('DROP VIEW keystone.pub_taches');
    r = await recopierOutil(db, 'keystone');
    assert.equal(r.etat, 'absente');
    assert.deepEqual(await lignes(), []);

    // Contrôle de 90-droits.sql : aucune vue pub_ du schéma matrix ne dépend d'une relation d'un autre schéma.
    const { rows } = await admin.query(`
      SELECT DISTINCT v.relname, nt.nspname, t.relname AS source
      FROM pg_class v JOIN pg_namespace nv ON nv.oid = v.relnamespace
      JOIN pg_rewrite rw ON rw.ev_class = v.oid
      JOIN pg_depend d ON d.classid = 'pg_rewrite'::regclass AND d.objid = rw.oid AND d.refclassid = 'pg_class'::regclass AND d.refobjid <> v.oid
      JOIN pg_class t ON t.oid = d.refobjid AND t.relkind IN ('r', 'p', 'v', 'm', 'f')
      JOIN pg_namespace nt ON nt.oid = t.relnamespace
      WHERE nv.nspname = 'matrix' AND v.relkind = 'v' AND v.relname LIKE 'pub\\_%' AND t.relnamespace <> v.relnamespace`);
    assert.deepEqual(rows, []);

    // Les outils lisent les vues, jamais la table ; personne d'autre que matrix_app n'y écrit.
    const { rows: [p] } = await admin.query(`SELECT has_table_privilege('keystone_app', 'matrix.taches_reunies', 'SELECT') AS lit,
      has_table_privilege('keystone_app', 'matrix.taches_reunies', 'INSERT') AS ecrit`);
    assert.deepEqual(p, { lit: false, ecrit: false });
  } finally {
    await admin.query('RESET ROLE').catch(() => {});
    await admin.query('DROP VIEW IF EXISTS keystone.pub_taches').catch(() => {});
    await db.query(`DELETE FROM matrix.taches_reunies WHERE outil = 'keystone'`).catch(() => {});
    await db.end(); await admin.end();
  }
});
