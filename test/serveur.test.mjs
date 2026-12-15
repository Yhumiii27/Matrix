// Serveur Matrix démarré pour de vrai (sans serveur commun) : page, API, accès par mot de passe, saisie d'un référentiel.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const serveurs = [];
// Zones de la liste de départ (M-20 : AFN et AFO de la démonstration d'Arche, portées par les filiales APM et SAI) : gardées
// dans toute liste de zones saisie, sinon la saisie est refusée (zone utilisée par une filiale).
const ZONES_DEPART = JSON.parse(readFileSync(join(RACINE, 'data/referentiels.json'), 'utf8')).zones;

async function demarrer(env) {
  const data = mkdtempSync(join(tmpdir(), 'matrix-serveur-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const p = spawn(process.execPath, [join(RACINE, 'serveur.mjs')], {
    env: { PATH: process.env.PATH, PORT: String(port), MATRIX_DATA_DIR: data, ...env }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  serveurs.push({ p, data });
  await new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('le serveur ne démarre pas')), 15000);
    p.stdout.on('data', b => { if (String(b).includes('écoute sur le port')) { clearTimeout(t); ok(); } });
    p.on('exit', c => { clearTimeout(t); ko(new Error(`serveur arrêté (code ${c})`)); });
  });
  return `http://127.0.0.1:${port}`;
}
after(() => { for (const { p, data } of serveurs) { p.kill(); rmSync(data, { recursive: true, force: true }); } });

const JETON_VIGIE = 'v'.repeat(32), JETON_ARCHE = 'a'.repeat(32);
let libre, protege, jeton, parOutil;
before(async () => { [libre, protege, jeton, parOutil] = await Promise.all([demarrer({}), demarrer({ MATRIX_MOT_DE_PASSE: 'secret' }), demarrer({ MATRIX_TOKEN: 'jeton-essai' }),
  demarrer({ MATRIX_TOKEN: 'jeton-essai', MATRIX_TOKENS: `vigie=${JETON_VIGIE},arche=${JETON_ARCHE}` })]); });

const put = (base, chemin, corps, entetes = {}) => fetch(base + chemin, { method: 'PUT', headers: { 'content-type': 'application/json', ...entetes }, body: JSON.stringify(corps) });

test('page et API de lecture', async () => {
  const page = await fetch(libre + '/');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<!doctype html>/);
  const sante = await (await fetch(libre + '/api/sante')).json();
  assert.equal(sante.ok, true);
  assert.ok(sante.tables > 0);
  assert.match(String(sante.referentiels), /edition\.json/);
  assert.equal((await fetch(libre + '/api/inconnue')).status, 404);
});

test('affichage sombre / clair : data-theme d’après le cookie atrium-theme (ancien epc2i-theme en repli), bouton dans l’en-tête, police servie localement', async () => {
  const sombre = await (await fetch(libre + '/')).text();
  assert.match(sombre, /<html lang="fr" data-theme="dark">/);
  const clair = await (await fetch(libre + '/', { headers: { cookie: 'atrium-theme=light' } })).text();
  assert.match(clair, /<html lang="fr" data-theme="light">/);
  const ancien = await (await fetch(libre + '/', { headers: { cookie: 'epc2i-theme=light' } })).text();
  assert.match(ancien, /<html lang="fr" data-theme="light">/);
  // Paire langue / affichage empilée (Norma 2.0, COQUE.md § 4) : FR | EN au-dessus de sombre | clair, dernier élément des
  // outils communs de l'en-tête de chaque écran. Le HTML porte les chaînes sources anglaises (data-i18n-attrs) que la page
  // traduit en français par défaut (outils/i18n.mjs).
  const outils = clair.slice(clair.indexOf('<div class="entete-outils" id="entete-outils">'), clair.indexOf('<div class="app-main">'));
  assert.match(outils, /class="coque-header-search"[\s\S]*class="coque-header-tools"[\s\S]*<div class="coque-prefs">/);
  assert.match(outils, /<div class="coque-pref" id="langue"[\s\S]*data-langue-choix="fr"[\s\S]*data-langue-choix="en"[\s\S]*<div class="coque-pref" id="affichage" role="group" aria-label="Dark \/ light display"[^>]*>[\s\S]*data-theme-choix="dark"[\s\S]*data-theme-choix="light"/);
  assert.match(outils, /class="coque-pref-opt" data-theme-choix="dark"[^>]*aria-label="Dark display"/);
  assert.match(outils, /aria-label="Light display"/);
  // Même paire, dernière de la barre supérieure (≤ 1024 px).
  const barre = clair.slice(clair.indexOf('<div class="coque-topbar">'), clair.indexOf('<div class="entete-outils"'));
  assert.match(barre, /<div class="coque-topbar-tools">\s*<div class="coque-prefs">[\s\S]*data-langue-choix="en"[\s\S]*data-theme-choix="light"/);
  // Charte de Norma servie par Matrix (jamais de CDN), pas de bloc de thème recopié.
  for (const f of ['nocturne', 'touch', 'coque']) {
    assert.match(clair, new RegExp(`<link rel="stylesheet" href="/charte/${f}\\.css">`));
    const r = await fetch(libre + `/charte/${f}.css`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /^text\/css/);
  }
  assert.match(await (await fetch(libre + '/charte/coque.css')).text(), /\.coque-prefs/);
  assert.equal((await fetch(libre + '/charte/../serveur.mjs')).status, 404);
  assert.doesNotMatch(clair, /--color-bg: #/);
  // Langue d'après le cookie matrix-lang (français sans cookie).
  const anglais = await (await fetch(libre + '/', { headers: { cookie: 'matrix-lang=en; atrium-theme=light' } })).text();
  assert.match(anglais, /<html lang="en" data-theme="light">/);
  assert.match(clair, /"Dark display":"Affichage sombre"/);
  assert.doesNotMatch(clair, /fonts\.googleapis\.com/);
  const police = await fetch(libre + '/fonts/inter-latin-wght.woff2');
  assert.equal(police.status, 200);
  assert.equal(police.headers.get('content-type'), 'font/woff2');
  assert.equal((await fetch(libre + '/fonts/../serveur.mjs')).status, 404);
  const connexion = await (await fetch(protege + '/connexion', { headers: { cookie: 'atrium-theme=light' } })).text();
  assert.match(connexion, /<html lang="fr" data-theme="light">/);
});

test('saisie d\'un référentiel : contrôlée, enregistrée, publiée par GET', async () => {
  const mauvais = await put(libre, '/api/referentiels/zones', [{ code: 'm', libelle: 'x' }]);
  assert.equal(mauvais.status, 422);
  assert.match((await mauvais.json()).erreur, /code invalide/);
  const r = await put(libre, '/api/referentiels/zones', [...ZONES_DEPART, { code: 'MAG', libelle: 'Maghreb', actif: true }, { code: 'OLD', libelle: 'Ancienne', actif: false }]);
  assert.equal(r.status, 200);
  assert.deepEqual((await (await fetch(libre + '/api/referentiels/zones')).json()).map(z => z.code).sort(), [...ZONES_DEPART.map(z => z.code), 'MAG'].sort());
  assert.equal((await (await fetch(libre + '/api/referentiels/zones?tous=1')).json()).length, ZONES_DEPART.length + 2);
});

test('écritures : JSON exigé, origine étrangère refusée', async () => {
  const texte = await fetch(libre + '/api/referentiels/zones', { method: 'PUT', headers: { 'content-type': 'text/plain' }, body: '[]' });
  assert.equal(texte.status, 415);
  assert.equal((await put(libre, '/api/referentiels/zones', [], { origin: 'https://ailleurs.example' })).status, 403);
});

test('mot de passe : jamais de fenêtre du navigateur, page de connexion, Basic pour les scripts, /api/sante libre', async () => {
  const basic = mdp => ({ authorization: 'Basic ' + Buffer.from(`claire:${mdp}`).toString('base64') });
  // Page demandée sans session : renvoi vers /connexion, jamais WWW-Authenticate (la fenêtre revenait en boucle).
  const page = await fetch(protege + '/?vue=liens', { redirect: 'manual' });
  assert.equal(page.status, 303);
  assert.equal(page.headers.get('location'), '/connexion?suite=%2F%3Fvue%3Dliens');
  assert.equal(page.headers.get('www-authenticate'), null);
  const api = await fetch(protege + '/api/edition', { headers: basic('faux') });
  assert.equal(api.status, 401);
  assert.equal(api.headers.get('www-authenticate'), null);
  assert.match((await api.json()).erreur, /connexion/);
  // Scripts : Basic accepté.
  assert.equal((await fetch(protege + '/api/edition', { headers: basic('secret') })).status, 200);
  assert.equal((await fetch(protege + '/api/sante')).status, 200);
  const r = await put(protege, '/api/referentiels/zones', [...ZONES_DEPART, { code: 'MAG', libelle: 'Maghreb' }], basic('secret'));
  assert.equal((await r.json()).edition.journal.at(-1).qui, 'claire');
});

test('page de connexion : erreur dite, session posée, retour à la page demandée, déconnexion', async () => {
  const formulaire = corps => fetch(protege + '/connexion', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(corps) });
  assert.match(await (await fetch(protege + '/connexion?suite=/')).text(), /<form method="post" action="\/connexion">/);
  const refus = await formulaire({ identifiant: 'claire', mot_de_passe: 'faux', suite: '/' });
  assert.equal(refus.status, 401);
  assert.match(await refus.text(), /Mot de passe incorrect/);
  assert.equal(refus.headers.get('set-cookie'), null);
  // Retour vers une autre adresse refusé : on revient sur Matrix.
  assert.equal((await formulaire({ identifiant: 'claire', mot_de_passe: 'secret', suite: '//ailleurs.example/' })).headers.get('location'), '/');
  const ok = await formulaire({ identifiant: 'Claire Bardet', mot_de_passe: ' secret ', suite: '/?vue=liens' });
  assert.equal(ok.status, 303);
  assert.equal(ok.headers.get('location'), '/?vue=liens');
  const cookie = ok.headers.get('set-cookie');
  assert.match(cookie, /^matrix_session=[^;]+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=43200$/);
  const session = { cookie: cookie.split(';')[0] };
  assert.equal((await fetch(protege + '/', { headers: session })).status, 200);
  // Un en-tête Basic étranger (authentification de l'hébergeur placée devant Matrix) ne bloque pas la session.
  assert.equal((await fetch(protege + '/api/edition', { headers: { ...session, authorization: 'Basic ' + Buffer.from('coolify:autre').toString('base64') } })).status, 200);
  const r = await put(protege, '/api/referentiels/zones', [...ZONES_DEPART, { code: 'MAG', libelle: 'Maghreb' }, { code: 'EUR', libelle: 'Europe' }], session);
  assert.equal((await r.json()).edition.journal.at(-1).qui, 'Claire Bardet');
  // Écriture avec la session depuis une autre origine : refusée.
  assert.equal((await put(protege, '/api/referentiels/zones', [], { ...session, origin: 'https://ailleurs.example' })).status, 403);
  const sortie = await fetch(protege + '/deconnexion', { redirect: 'manual' });
  assert.equal(sortie.headers.get('location'), '/connexion');
  assert.match(sortie.headers.get('set-cookie'), /Max-Age=0/);
  // Cookie forgé : refusé.
  assert.equal((await fetch(protege + '/api/edition', { headers: { cookie: 'matrix_session=' + Buffer.from('pirate').toString('base64url') + '.9999999999.xxx' } })).status, 401);
});

test('journal, REX et correspondances : 409 sans serveur commun', async () => {
  for (const chemin of ['/api/journal', '/api/rex', '/api/correspondances']) {
    const r = await fetch(libre + chemin);
    assert.equal(r.status, 409);
    assert.match((await r.json()).erreur, /MATRIX_DATABASE_URL/);
  }
  const p = await fetch(libre + '/api/correspondances', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(p.status, 409);
});

test('publications (M-18) : 409 sans serveur commun, chemin invalide introuvable', async () => {
  for (const chemin of ['/api/publications', '/api/publications/keystone.pub_projets']) {
    const r = await fetch(libre + chemin);
    assert.equal(r.status, 409);
    assert.match((await r.json()).erreur, /MATRIX_DATABASE_URL/);
  }
  const ecrire = (chemin, methode = 'POST') => fetch(libre + chemin, { method: methode, headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal((await ecrire('/api/publications/keystone.pub_projets/appliquer')).status, 409);
  assert.equal((await ecrire('/api/publications/keystone.pub_projets', 'PUT')).status, 409);
  assert.equal((await fetch(libre + '/api/publications/keystone.projets')).status, 404);
});

test('dépôt des demandes : publications et liens préparés, lisibles sans serveur commun', async () => {
  const d = await (await fetch(libre + '/api/publications/depot')).json();
  assert.equal(d.serveur, false);
  assert.ok(d.publications.some(p => p.vue === 'keystone.pub_projets' && /categorie/.test(p.definition)));
  assert.ok(d.publications.some(p => p.vue === 'vigie.pub_etudes_securite' && p.attendue));
  assert.ok(d.liens.some(l => l.lecteur === 'bi_reader' && l.vue === 'arche.pub_capex'));
});

test('déclaration d’un outil : jeton exigé, jamais prise pour une lecture du serveur', async () => {
  const doc = { schema: 'matrix.schema/1', app: 'vigie', origine: 'serveur', declareLe: '2026-10-31T00:00:00Z',
    tables: [{ name: 'events', pk: ['id'], fks: [], uniques: [], columns: [{ name: 'id', type: 'integer' }] }] };
  const envoyer = entetes => fetch(jeton + '/api/declarations', { method: 'POST', headers: { 'content-type': 'application/json', ...entetes }, body: JSON.stringify(doc) });
  assert.equal((await envoyer({ 'x-matrix-token': 'faux' })).status, 401);
  assert.equal((await envoyer({ 'x-matrix-token': 'jeton-essai' })).status, 200);
  const liste = await (await fetch(jeton + '/api/declarations')).json();
  assert.deepEqual(liste.map(d => [d.app, d.origine]), [['vigie', 'outil']]);
  const vigie = (await (await fetch(jeton + '/api/catalogue')).json()).apps.find(a => a.id === 'vigie');
  assert.match(vigie.source, /^déclaration du/);
});

test('catalogue en lecture et exports : JSON, recherche, fiche, CSV, dictionnaire, Mermaid', async () => {
  const liste = await (await fetch(libre + '/api/catalogue/tables?outil=keystone')).json();
  assert.ok(liste.length > 100 && liste.every(t => t.outil === 'keystone'));
  const q = await (await fetch(libre + '/api/catalogue/tables?q=' + encodeURIComponent('matricule'))).json();
  assert.ok(q.length > 0 && q[0].trouvee_par.length > 0);
  const f = await fetch(libre + '/api/catalogue/tables/keystone/projects');
  assert.equal(f.status, 200);
  assert.ok((await f.json()).colonnes.some(c => c.nom === 'code'));
  assert.equal((await fetch(libre + '/api/catalogue/tables/keystone/inexistante')).status, 404);
  assert.equal((await fetch(libre + '/api/catalogue/tables?outil=bidon')).status, 404);
  const csv = await fetch(libre + '/api/export/colonnes.csv?outil=codex');
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.match(csv.headers.get('content-disposition'), /matrix-codex-colonnes\.csv/);
  const octets = new Uint8Array(await csv.arrayBuffer());
  assert.deepEqual([...octets.slice(0, 3)], [0xEF, 0xBB, 0xBF]);   // BOM : Excel lit l'UTF-8
  assert.match(new TextDecoder('utf-8', { ignoreBOM: true }).decode(octets.slice(3)), /^outil;table;colonne/);
  assert.match(await (await fetch(libre + '/api/export/dictionnaire.html?outil=vigie')).text(), /<h2>Vigie/);
  assert.match(await (await fetch(libre + '/api/export/schema.mmd?outil=crucible')).text(), /^erDiagram/);
  assert.equal((await fetch(protege + '/api/export/tables.csv')).status, 401);
});

test('déclarations : refusées sans jeton configuré', async () => {
  const r = await fetch(libre + '/api/declarations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 503);
});

test('demandes d\'accès des outils (E-10) : jeton exigé, serveur commun exigé', async () => {
  const demande = (base, entetes = {}) => fetch(base + '/api/demandes', { method: 'POST', headers: { 'content-type': 'application/json', ...entetes }, body: JSON.stringify({ outil: 'arche', vue: 'keystone.pub_projets', motif: 'Rattacher les CAPEX aux projets' }) });
  assert.equal((await demande(libre)).status, 503);   // sans MATRIX_TOKEN
  assert.equal((await demande(jeton)).status, 401);
  assert.equal((await demande(jeton, { 'x-matrix-token': 'faux' })).status, 401);
  const r = await demande(jeton, { 'x-matrix-token': 'jeton-essai' });
  assert.equal(r.status, 409);
  assert.match((await r.json()).erreur, /MATRIX_DATABASE_URL/);
  // Route libre du mot de passe de l'écran : le jeton suffit (les outils n'ont pas le mot de passe).
  assert.equal((await fetch(protege + '/api/demandes')).status, 503);
});

test('jetons par outil (MATRIX_TOKENS) : l’outil n’agit que pour lui-même, l’ancien jeton n’est plus accepté', async () => {
  const doc = { schema: 'matrix.schema/1', app: 'vigie', declareLe: new Date().toISOString(), tables: [] };
  const declarer = (jet, app) => fetch(parOutil + '/api/declarations', { method: 'POST', headers: { 'content-type': 'application/json', 'x-matrix-token': jet }, body: JSON.stringify({ ...doc, app }) });
  assert.equal((await declarer('jeton-essai', 'vigie')).status, 401);
  assert.equal((await declarer(JETON_ARCHE, 'vigie')).status, 403);
  assert.equal((await declarer(JETON_VIGIE, 'vigie')).status, 200);
  const demande = (jet, outil) => fetch(parOutil + '/api/demandes', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${jet}` }, body: JSON.stringify({ outil, vue: 'keystone.pub_projets', motif: 'Rattacher les CAPEX aux projets' }) });
  assert.equal((await demande(JETON_ARCHE, 'keystone')).status, 403);
  assert.equal((await demande(JETON_ARCHE, 'arche')).status, 409);   // jeton accepté ; le registre est sur le serveur commun
  assert.match((await (await fetch(parOutil + '/api/sante')).json()).declarations, /jetons par outil : 2/);
});

test('glossaire et règles de qualité (M-04) : sur le serveur commun seulement, règles du fichier en repli', async () => {
  const g = await (await fetch(libre + '/api/glossaire')).json();
  assert.deepEqual([g.disponible, g.termes], [false, []]);
  assert.match(g.raison, /MATRIX_DATABASE_URL/);
  const r = await put(libre, '/api/glossaire', { terme: 'Code projet', definition: 'x' });
  assert.equal(r.status, 409);
  assert.equal((await put(libre, '/api/qualite/regles', { id: 'Q01' })).status, 409);
  const q = await (await fetch(libre + '/api/qualite')).json();
  assert.equal(q.source, 'fichier');
  assert.equal(q.modifiable, false);
  assert.ok(q.regles.length >= 10 && q.regles.every(x => x.actif));
  // Écriture : mot de passe exigé comme pour les autres saisies.
  assert.equal((await put(protege, '/api/glossaire', { terme: 'x', definition: 'y' })).status, 401);
});

test('visionneuse des données : sur le serveur commun seulement, mot de passe exigé', async () => {
  const r = await fetch(libre + '/api/donnees?outil=keystone&table=projects');
  assert.equal(r.status, 409);
  assert.match((await r.json()).erreur, /MATRIX_DATABASE_URL/);
  assert.equal((await fetch(protege + '/api/donnees?outil=keystone&table=projects')).status, 401);
});

test('Mes tâches (Norma 2.4) : /api/taches sans serveur commun rend une liste vide et sa raison ; réservé comme le reste', async () => {
  const r = await (await fetch(libre + '/api/taches')).json();
  assert.deepEqual(r.lignes, []);
  assert.deepEqual(r.indisponibles, []);
  assert.equal(r.source, 'sans_serveur');
  assert.match(r.aujourdhui, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal((await fetch(protege + '/api/taches')).status, 401);
  const page = await (await fetch(libre + '/')).text();
  assert.match(page, /id="base-nav"/);
});
