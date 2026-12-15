// Serveur de Matrix (Coolify ou tout hébergeur Docker, ou en local : node serveur.mjs).
//
//   GET  /                      la page de Matrix, construite avec le catalogue à jour
//   GET  /api/sante             état du serveur (utilisé par le contrôle de santé Docker)
//   GET  /api/catalogue         le catalogue courant (JSON)
//   GET  /api/declarations      dernières déclarations reçues, par outil
//   POST /api/declarations      déclaration du schéma d'un outil (contrat matrix.schema/1, voir
//                               integration/declarer-schema.mjs et docs/declaration-des-tables.md)
//   GET  /api/edition           documentation, décisions, référentiels et journal saisis dans Matrix
//   PUT  /api/documentation     documenter une table      { app, table, description, domaine, responsable, note }
//   PUT  /api/decisions         décision sur un doublon   { id, option }  (option null pour la retirer)
//   PUT  /api/referentiels/:nom remplacer un référentiel  [ … lignes … ]  (sites, organigramme, pays, zones, filiales) ;
//                               avec le serveur commun, écrit d'abord dans le schéma matrix (outils/referentiels-pg.mjs)
//   GET  /api/referentiels/:nom un référentiel publié (lu par les outils)
//   GET  /api/etat              état de santé des tables et des liens (dernière lecture du serveur commun)
//   GET  /api/liens             registre des liens entre outils, état de chaque lien, journal des décisions
//   POST /api/liens             décision sur un lien  { vue, lecteur, statut: autorise|refuse|demande, motif }
//   GET  /api/taches            Mes tâches / Mes approbations : lignes de matrix.pub_taches de la personne connectée
//                               (identifiant Clavis) et sources indisponibles (Norma 2.4, contrat taches-v1 § 4)
//   POST /api/synchro           relire le serveur commun et recopier les tâches de la suite maintenant
//   GET  /api/journal           journal unifié des outils (matrix.journal_unifie, D18) : outil, projet, recherche,
//                               depuis, jusqu (AAAA-MM-JJ), apres_quand + apres_ref (page suivante), limite
//   GET  /api/rex               retours d'expérience réunis (matrix.rex_unifie, D22) : outil, code, categorie, recherche
//   GET  /api/correspondances   correspondances d'identifiants (matrix.correspondances) : objet, outil, statut
//   POST /api/correspondances   décision sur une correspondance  { id, statut, pivot?, note? }
//   GET  /api/catalogue/tables  liste des tables (outil, domaine, q : recherche plein texte), pour les outils et les agents
//   GET  /api/catalogue/tables/:outil/:table  fiche d'une table : colonnes, liens, documentation, vues qui la publient, santé
//   GET  /api/export/tables.csv | colonnes.csv | dictionnaire.html | schema.mmd   exports (outil, domaine, q)
//   GET  /api/publications/depot demandes préparées dans data/publications-depot.json, et leur état face au registre
//   GET  /api/publications      registre des publications (vues pub_ des outils, M-18) et vues pas encore reprises
//   GET  /api/publications/:vue fiche d'une publication : définition, contrat, liens, journal
//   PUT  /api/publications/:vue brouillon  { mode: colonnes|sql, source, colonnes: [{ colonne, nom }], filtre, definition, description }
//   POST /api/publications/:vue/appliquer   appliquer sur le serveur (rôle matrix_gestion) : vue, contrôles, droits des liens
//   POST /api/publications/:vue/retirer     supprimer la vue (aucun lien autorisé)  { motif }
//
// Variables d'environnement (lues et contrôlées au démarrage par outils/config.mjs : une valeur invalide arrête Matrix,
// une ligne par erreur ; liste complète, types et bornes dans .env.example) :
//   PORT               port d'écoute (défaut 3700, port de Matrix au registre de Norma ; 3000 dans l'image Docker)
//   MATRIX_DATA_DIR    dossier des données vivantes : catalogue, historique, déclarations (défaut ./data ;
//                      /data dans l'image Docker, à monter sur un volume persistant)
//   MATRIX_TOKENS      un jeton par outil (outil=jeton,…) ; l'outil n'agit que pour lui-même ; sans jeton, déclarations
//                      et demandes refusées (503). MATRIX_TOKEN : ancien jeton unique, accepté tant que MATRIX_TOKENS est vide
//   MATRIX_SOURCES_DIR dossier contenant les dépôts keystone/, codex/, cursus/, vigie/, arche/, crucible/ (facultatif)
//   MATRIX_MOT_DE_PASSE mot de passe d'accès à Matrix (identifiant libre) : page /connexion et cookie de session pour le
//                      navigateur, en-tête Authorization: Basic pour les scripts (outils/acces.mjs). Sans lui, la
//                      consultation reste ouverte et, en production, les modifications sont refusées.
//   MATRIX_ENTRA_TENANT_ID, MATRIX_ENTRA_CLIENT_ID, MATRIX_ENTRA_CLIENT_SECRET, MATRIX_PUBLIC_URL, MATRIX_SESSION_SECRET
//                      connexion nominative par Microsoft Entra ID (M-06, E-02 ; outils/entra.mjs) : rôles applicatifs
//                      Administrateur (modifications) et Lecture. Avec elles, le mot de passe ne sert plus qu'aux scripts.
//   MATRIX_ACCES_CLAVIS on : connexion par Clavis (MATRIX_ENTRA_ISSUER = adresse de Clavis) ; le rôle est lu dans
//                      clavis.pub_acces du serveur commun (MATRIX_DATABASE_URL) à la connexion puis au plus toutes les
//                      MATRIX_ACCES_CLAVIS_SECONDES (60 par défaut), jamais dans le jeton ; lecture impossible = refus.
//   MATRIX_DATABASE_URL connexion au serveur PostgreSQL commun en matrix_app (postgres://matrix_app:…@hôte:5432/atrium).
//                      Avec elle, la sonde (outils/sonde.mjs) lit elle-même les tables, liens, vues pub_ et droits
//                      de chaque outil, met le registre et les graphes à jour, calcule l'état de santé et tient le
//                      registre des liens (matrix.liens). Les référentiels saisis sont écrits dans le schéma matrix
//                      (pays, zones, filiales, sites, organigramme), que les outils lisent par les vues matrix.pub_*.
//   MATRIX_GESTION_DATABASE_URL connexion en matrix_gestion (décision M-18) : Matrix applique lui-même les publications
//                      (vues pub_ des outils) et les décisions sur les liens, tout de suite. Sans elle, les publications
//                      restent en brouillon et les liens sont appliqués par appliquer-liens.sh (15 minutes).
//                      Sans elle, Matrix vit des déclarations et du code des dépôts, et ses référentiels restent dans
//                      edition.json.
//   MATRIX_SYNCHRO_MINUTES intervalle entre deux lectures du serveur commun (défaut 60 ; 0 : au démarrage et à la
//                      demande seulement).
//   MATRIX_TACHES_MINUTES intervalle entre deux recopies des <outil>.pub_taches dans matrix.taches_reunies, lue par
//                      matrix.pub_taches (contrat taches-v1, partage/97 ; défaut 5 ; 0 : au démarrage et à la demande).

import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { collect, sensiblesDuServeur } from './outils/collecteur.mjs';
import { construirePage, RACINE } from './outils/page.mjs';
import { chargerEdition, documenter, decider, enregistrerReferentiel, preparerReferentiel, appliquerReferentiel, referentielsSaisis, adopterReferentiels, remplacerEdition } from './outils/edition.mjs';
import { editionDisponible, lireEditionPg, reprendreEdition, journaliserPg, documenterPg, deciderPg } from './outils/edition-pg.mjs';
import { historiqueDisponible, alignerHistorique } from './outils/historique-pg.mjs';
import { LISTES, lireReferentiels, comparer, ecrireReferentiels } from './outils/referentiels-pg.mjs';
import { lireJournal, lireRex, lireCorrespondances, deciderCorrespondance } from './outils/consultation.mjs';
import { fiches as fichesCatalogue, csvTables, csvColonnes, dictionnaireHtml, diagrammeMermaid } from './outils/export.mjs';
import { chercher } from './outils/recherche.mjs';
import { client, lireServeur, declarations, validerLien, ecrireLien, suivreMigrations, validerDemande, demanderLien, liensDuLecteur } from './outils/sonde.mjs';
import { identifierOutil, jetonRecu, jetonsActifs, outilAutorise } from './outils/jetons.mjs';
import { calculerSante } from './outils/sante.mjs';
import { chargerRegles, suivreIncidents } from './outils/qualite.mjs';
import { saisiesDisponibles, lireGlossaire, enregistrerTerme, lireReglesPg, reglesActives, reprendreRegles, enregistrerRegle } from './outils/saisies-pg.mjs';
import { motDePasseValide, identifiantBasic, creerSession, lireSession, creerJeton, lireJeton, lireCookie, enteteCookie, suiteSure, limiteur, pageConnexion, COOKIE, DUREE_SESSION_S } from './outils/acces.mjs';
import { lireDonnees, editerLigne, pourRole } from './outils/visionneuse.mjs';
import { roleDepuisEntra, roleDepuisAcces, personneDepuisJeton, debutConnexion, finConnexion, CHEMIN_RETOUR } from './outils/entra.mjs';
import { traiterAlertes } from './outils/alertes.mjs';
import { chargerConfiguration } from './outils/config.mjs';
import { themeDeRequete, avecTheme } from './outils/theme.mjs';
import { avecNav, navPrefFromCookieHeader } from './outils/nav-mode.mjs';
import { langueDeRequete, avecLangue } from './outils/i18n.mjs';
import { listerPublications, lirePublication, enregistrerPublication, appliquerPublication, retirerPublication, appliquerLien, etatDepot } from './outils/publications.mjs';
import { AUTRES_OUTILS } from './outils/registre.mjs';
import { recopierTaches } from './outils/taches.mjs';
import { lireMesTaches, jourMetier } from './outils/mes-taches.mjs';

// Toutes les variables d'environnement sont lues et contrôlées par outils/config.mjs (Norma § 9) : une variable invalide
// arrête Matrix ici, avant l'écoute, une ligne par erreur.
const CONFIG = chargerConfiguration();
const PORT = CONFIG.port;
const DATA = CONFIG.dataDir;
const DECL = join(DATA, 'declarations');
const SOURCES = CONFIG.sourcesDir;
const JETONS = { jetons: CONFIG.jetons, token: CONFIG.token };
const TOKEN = jetonsActifs(JETONS);
const MOT_DE_PASSE = CONFIG.motDePasse;
// Connexion nominative par Microsoft Entra ID (M-06, E-02) ; le mot de passe reste pour les scripts (en-tête Basic) et,
// tant qu'Entra ID n'est pas configuré, pour la page de connexion.
const ENTRA = CONFIG.entra;
// Alertes de la DSI par e-mail (E-05, M-14) : composées à chaque lecture du serveur, envoyées par Microsoft Graph.
const ALERTES = CONFIG.alertes;
let alertes = { active: ALERTES.active, erreurs: ALERTES.erreurs, dernierEnvoi: null, derniereErreur: null, enAttente: 0 };
async function alerter(entree) {
  try {
    const f = join(DATA, 'alertes.json');
    const r = await traiterAlertes(ALERTES, existsSync(f) ? lireJson(f) : null, entree, { lien: CONFIG.publicUrl });
    if (ALERTES.active) ecrireJson(f, r.journal);
    alertes = { ...alertes, dernierEnvoi: r.journal.dernierEnvoi, derniereErreur: r.journal.derniereErreur, enAttente: r.enAttente.length };
    if (r.envoyees) console.log(`[${new Date().toISOString()}] alertes : ${r.envoyees} envoyée(s) à ${ALERTES.destinataires.join(', ')}`);
    if (r.erreur) console.warn(`[${new Date().toISOString()}] alertes non envoyées (nouvel essai à la lecture suivante) : ${r.erreur}`);
  } catch (e) { console.warn(`alertes : ${e.message}`); }
}
const ACCES_RESERVE = Boolean(MOT_DE_PASSE || ENTRA.active);
// Une seule base (décision du propriétaire, 23/11/2026) : avec la connexion par Clavis, le rôle de la personne est lu dans
// clavis.pub_acces (lien accordé à matrix_app), à la connexion puis au plus toutes les minutes ; une lecture impossible
// refuse l'accès. Le rôle du jeton n'est pas utilisé.
const ACCES_CLAVIS = CONFIG.accesClavis;
const DUREE_DROIT_MS = CONFIG.dureeDroitMs;
const droitsClavis = new Map();
async function droitClavis(oid) {
  let role = null;
  try {
    const ligne = await avecServeur(async db => (await db.query(
      `SELECT to_jsonb(v) AS r FROM clavis.pub_acces v WHERE v.personne_id::text = $1 AND v.application = 'matrix' LIMIT 1`, [oid])).rows[0]?.r ?? null);
    role = roleDepuisAcces(ligne, ENTRA);
  } catch (e) {
    console.warn(`[${new Date().toISOString()}] clavis.pub_acces illisible (accès refusé) : ${e.message}`);
  }
  droitsClavis.set(oid, { role, le: Date.now() });
  if (droitsClavis.size > 5000) droitsClavis.delete(droitsClavis.keys().next().value);
  return role;
}
const COOKIE_OIDC = 'matrix_oidc';
const PRODUCTION = CONFIG.production;
const DB_URL = CONFIG.dbUrl;
const GESTION_URL = CONFIG.gestionUrl;
const SYNCHRO_MINUTES = CONFIG.synchroMinutes;
const TACHES_MINUTES = CONFIG.tachesMinutes;
// Outils qui déclarent leurs tables ou dont Matrix documente les tables : registre de Norma, sauf Matrix.
const APPS = AUTRES_OUTILS;
const MAX_OCTETS = 10 * 1024 * 1024;
const EMBARQUE = join(RACINE, 'data');

const lireJson = f => JSON.parse(readFileSync(f, 'utf8'));
const ecrireJson = (f, v) => writeFileSync(f, JSON.stringify(v, null, 1));

// ── Données vivantes ─────────────────────────────────────────────────────

// Au démarrage : le catalogue embarqué dans l'image sert de point de départ et de secours. Une nouvelle image
// (catalogue relu dans les dépôts) est comparée au catalogue vivant : les changements vont dans l'historique.
function rafraichir() {
  mkdirSync(DECL, { recursive: true });
  const fallback = lireJson(join(EMBARQUE, 'catalogue.json'));
  // Colonnes sensibles : la liste du serveur commun (droits.colonnes_sensibles), gardée par la sonde, fait foi (E-08).
  const fichierSensibles = join(DATA, 'sensibles.json');
  const sensibles = existsSync(fichierSensibles) ? lireJson(fichierSensibles).colonnes : null;
  const { catalogue, events } = collect({ root: SOURCES, dataDir: DATA, declDir: DECL, fallback, sensibles });
  if (DATA !== EMBARQUE || events.length) {
    ecrireJson(join(DATA, 'catalogue.json'), catalogue);
    const histFile = join(DATA, 'historique.json');
    if (!existsSync(histFile) && existsSync(join(EMBARQUE, 'historique.json')) && DATA !== EMBARQUE) copyFileSync(join(EMBARQUE, 'historique.json'), histFile);
    const hist = existsSync(histFile) ? lireJson(histFile) : { evenements: [] };
    hist.evenements.push(...events);
    ecrireJson(histFile, hist);
  }
  page = null;
  return { catalogue, events };
}

// Historique des schémas sur le serveur commun (E-04, partage/16) : à chaque lecture du serveur, la copie locale
// historique.json et matrix.historique_schemas sont alignées ; la table fait foi.
let historique = { actif: false, erreur: null, alignesLe: null, ajoutes: 0 };
async function alignerHistoriqueServeur(db) {
  try {
    if (!await historiqueDisponible(db)) {
      historique = { ...historique, actif: false, erreur: 'table absente : jouez partage/16-matrix-historique.sql (rôle matrix_app) ; historique dans historique.json' };
      return;
    }
    const histFile = join(DATA, 'historique.json');
    const copie = existsSync(histFile) ? lireJson(histFile) : { evenements: [] };
    const r = await alignerHistorique(db, copie);
    if (JSON.stringify(r.evenements) !== JSON.stringify(copie.evenements)) { ecrireJson(histFile, { ...copie, evenements: r.evenements }); page = null; }
    if (r.ajoutes) console.log(`historique des schémas : ${r.ajoutes} événement(s) enregistré(s) sur le serveur commun`);
    historique = { actif: true, erreur: null, alignesLe: new Date().toISOString(), ajoutes: historique.ajoutes + r.ajoutes, evenements: r.evenements.length, ignores: r.ignores };
  } catch (e) {
    historique = { ...historique, erreur: e.message, erreurLe: new Date().toISOString() };
    console.error(`historique sur le serveur commun : ${e.message}`);
  }
}

// Glossaire et règles de qualité saisis par la DSI (M-04, partage/17) : sur le serveur commun quand la table existe ;
// sinon les règles viennent de data/regles-qualite.json et le glossaire n'est pas disponible.
let saisies = { actif: false, erreur: null };
async function alignerSaisies(db) {
  try {
    if (!await saisiesDisponibles(db)) {
      saisies = { actif: false, erreur: 'tables absentes : jouez partage/17-matrix-glossaire-qualite.sql (rôle matrix_app) ; règles lues dans data/regles-qualite.json, glossaire indisponible' };
      return;
    }
    const n = await reprendreRegles(db, lireJson(join(RACINE, 'data', 'regles-qualite.json')));
    if (n !== null) console.log(`règles de qualité reprises sur le serveur commun : ${n}`);
    saisies = { actif: true, erreur: null };
  } catch (e) {
    saisies = { ...saisies, erreur: e.message };
    console.error(`glossaire et règles sur le serveur commun : ${e.message}`);
  }
}
// Règles à contrôler : celles du serveur commun (actives) si elles y sont, sinon le fichier du dépôt.
async function reglesAControler(db) {
  if (saisies.actif) {
    const { regles, erreurs } = await reglesActives(db);
    for (const e of erreurs) console.error(`règle de qualité écartée : ${e}`);
    return regles;
  }
  try { return chargerRegles(lireJson(join(RACINE, 'data', 'regles-qualite.json'))); }
  catch (e) { console.error(`règles de qualité ignorées : ${e.message}`); return []; }
}

function ajouterHistorique(evenements) {
  const histFile = join(DATA, 'historique.json');
  const hist = existsSync(histFile) ? lireJson(histFile) : { evenements: [] };
  hist.evenements.push(...evenements);
  ecrireJson(histFile, hist);
  page = null;
}

let page = null;
const pageCourante = () => (page ??= construirePage({ forme: 'document', dataDir: DATA, serveurCommun: Boolean(DB_URL) }));

// ── Référentiels sur le serveur commun (E-01) ─────────────────────────────

// Une écriture de référentiel à la fois : valider, écrire sur le serveur, puis enregistrer edition.json, sans qu'une
// autre écriture ne s'intercale entre ces étapes.
let fileReferentiels = Promise.resolve();
const enSerie = tache => { const p = fileReferentiels.then(tache); fileReferentiels = p.catch(() => {}); return p; };

async function avecServeur(tache, url = DB_URL) {
  const db = client(url);
  try { await db.connect(); return await tache(db); } finally { await db.end().catch(() => {}); }
}
// Administration (M-18) : une seule opération à la fois, pour qu'une publication et un lien ne se croisent pas.
let fileGestion = Promise.resolve();
const avecGestion = tache => { const p = fileGestion.then(() => avecServeur(tache, GESTION_URL)); fileGestion = p.catch(() => {}); return p; };

// ── Saisies de Matrix sur le serveur commun (E-04) ─────────────────────────
// Avec partage/15 joué, documentation, décisions et journal vivent dans le schéma matrix (verrou et version : outils/
// edition-pg.mjs) ; edition.json en est la copie locale, rafraîchie après chaque écriture et à chaque lecture du serveur.
// Au premier passage, des tables vides reprennent le contenu d'edition.json. Sans serveur, edition.json reste la source.
let edition = { actif: false, erreur: null, reprisLe: null };
async function copierEdition(db) { remplacerEdition(DATA, await lireEditionPg(db)); page = null; }
async function alignerEdition(db, demarrage) {
  return enSerie(async () => {
    try {
      if (!await editionDisponible(db)) {
        edition = { actif: false, erreur: 'tables absentes : jouez partage/15-matrix-edition.sql (rôle matrix_app) ; saisies dans edition.json', reprisLe: null };
        return;
      }
      if (demarrage) {
        const n = await reprendreEdition(db, chargerEdition(DATA));
        if (n !== null) { edition.reprisLe = new Date().toISOString(); console.log(`saisies d'edition.json reprises sur le serveur commun : ${n} ligne(s)`); }
      }
      await copierEdition(db);
      edition = { ...edition, actif: true, erreur: null, copieLe: new Date().toISOString() };
    } catch (e) {
      edition = { ...edition, erreur: e.message, erreurLe: new Date().toISOString() };
      console.error(`saisies sur le serveur commun : ${e.message}`);
    }
  });
}
// Documentation et décision : en base si possible (verrou, version, journal), sinon dans edition.json.
async function ecrireSaisie(quoi, corps, auteur) {
  if (!edition.actif) {
    return quoi === 'documentation' ? documenter(DATA, lireJson(join(DATA, 'catalogue.json')), corps, auteur) : decider(DATA, corps, auteur);
  }
  return enSerie(() => avecServeur(async db => {
    const r = quoi === 'documentation' ? await documenterPg(db, lireJson(join(DATA, 'catalogue.json')), corps, auteur) : await deciderPg(db, corps, auteur);
    await copierEdition(db);
    return r;
  }));
}

async function ecrireReferentiel(liste, lignes, auteur) {
  if (!DB_URL) return enregistrerReferentiel(DATA, liste, lignes, auteur);
  return enSerie(async () => {
    const p = preparerReferentiel(DATA, liste, lignes);
    if (p.inchange) return p.lignes;
    const bilan = await avecServeur(db => ecrireReferentiels(db, { [liste]: p.lignes }));
    const b = bilan[liste];
    const r = appliquerReferentiel(DATA, p, auteur, ` · serveur commun : ${b.ecrites} ligne(s) écrite(s)${b.desactivees ? `, ${b.desactivees} désactivée(s)` : ''}`);
    referentiels = { ...referentiels, ecarts: { ...referentiels.ecarts, [liste]: undefined } };
    // E-04 : le journal est sur le serveur commun ; l'entrée qu'appliquerReferentiel vient d'écrire y est reportée.
    if (edition.actif) await avecServeur(async db => { await journaliserPg(db, chargerEdition(DATA).journal.at(-1)); await copierEdition(db); }).catch(e => console.error(`journal : ${e.message}`));
    return r;
  });
}

// Compare les référentiels de Matrix à ceux du schéma matrix. Au démarrage (aligner), une liste déjà saisie dans Matrix
// est écrite sur le serveur (Matrix fait foi : D14, D15, D17, D21) ; une liste jamais saisie est reprise du serveur
// (amorçage de 10-matrix-referentiels.sql, ou saisie antérieure). Ensuite, à chaque lecture planifiée, l'écart est
// seulement constaté (/api/etat, /api/sante) : rien n'est réécrit sans une saisie.
let referentiels = { actif: Boolean(DB_URL), alignesLe: null, ecarts: {}, erreur: null };
async function alignerReferentiels(db, aligner) {
  return enSerie(async () => {
    try {
      const serveur = await lireReferentiels(db);
      const ed = chargerEdition(DATA), saisis = referentielsSaisis(DATA);
      const ecarts = {}, aEcrire = {}, aReprendre = {};
      for (const liste of LISTES) {
        const c = comparer(liste, ed.referentiels[liste], serveur[liste]);
        if (c.egal) continue;
        if (aligner && saisis.has(liste)) aEcrire[liste] = ed.referentiels[liste];
        else if (aligner) aReprendre[liste] = serveur[liste];
        else ecarts[liste] = { aEcrire: c.aEcrire, aDesactiver: c.aDesactiver };
      }
      if (Object.keys(aEcrire).length) {
        const bilan = await ecrireReferentiels(db, aEcrire);
        console.log(`référentiels écrits sur le serveur commun : ${Object.entries(bilan).map(([l, b]) => `${l} ${b.ecrites} écrite(s), ${b.desactivees} désactivée(s)`).join(' · ')}`);
      }
      if (Object.keys(aReprendre).length) {
        const avant = chargerEdition(DATA).journal.length;
        adopterReferentiels(DATA, aReprendre, 'serveur commun');
        if (edition.actif) for (const j of chargerEdition(DATA).journal.slice(avant)) await journaliserPg(db, j);
        page = null;
        console.log(`référentiels repris du serveur commun : ${Object.keys(aReprendre).join(', ')}`);
      }
      referentiels = { actif: true, alignesLe: new Date().toISOString(), ecarts, erreur: null, ecrits: Object.keys(aEcrire), repris: Object.keys(aReprendre) };
    } catch (e) {
      referentiels = { ...referentiels, erreur: e.message, erreurLe: new Date().toISOString() };
      console.error(`référentiels du serveur commun : ${e.message}`);
    }
    return referentiels;
  });
}

// ── Sonde du serveur commun ───────────────────────────────────────────────

// Lit le serveur commun, remplace la déclaration de chaque outil dont le schéma a changé (empreinte), recalcule le
// catalogue (historique, nouvelles tables, doublons possibles), puis l'état de santé (data/sante.json).
let sonde = { active: Boolean(DB_URL), intervalleMinutes: SYNCHRO_MINUTES, enCours: false, derniere: null, erreur: null };
let vuesConnues = null;
async function synchroniser(declencheur) {
  if (!DB_URL || sonde.enCours) return sonde;
  sonde = { ...sonde, enCours: true };
  const db = client(DB_URL);
  try {
    await db.connect();
    await alignerEdition(db, declencheur === 'démarrage');
    await alignerReferentiels(db, declencheur === 'démarrage');
    const references = lireJson(join(RACINE, 'data', 'references.json')).references;
    // Règles de qualité (E-09) : du serveur commun (M-04) ou du dépôt ; une règle invalide est écartée et signalée.
    await alignerSaisies(db);
    const regles = await reglesAControler(db);
    const lecture = await lireServeur(db, { references, regles });
    vuesConnues = new Set([...lecture.vues.map(v => v.vue), ...(lecture.fonctions ?? []).map(f => f.fonction)]);
    const changes = [];
    mkdirSync(DECL, { recursive: true });
    // Lecture du serveur : declarations/<outil>.serveur.json, à côté de la déclaration envoyée par l'outil
    // (<outil>.json) ; le collecteur fait passer le serveur en premier (E-14). Une ancienne lecture du serveur écrite
    // dans <outil>.json (avant le 31/10/2026) est déplacée.
    // Migrations (E-06) : nouvelles migrations appliquées, ou structure changée sans migration, d'une lecture à l'autre.
    const suivi = [];
    for (const d of declarations(lecture)) {
      const file = join(DECL, `${d.app}.serveur.json`), ancien = join(DECL, `${d.app}.json`);
      if (existsSync(ancien) && lireJson(ancien).origine === 'serveur') { unlinkSync(ancien); changes.push(d.app); }
      const avant = existsSync(file) ? lireJson(file) : null;
      const { evenements, horsMigration } = suivreMigrations(avant, d, lecture.luLe);
      suivi.push(...evenements);
      if (horsMigration) d.horsMigration = horsMigration;
      if (avant && avant.empreinte === d.empreinte && JSON.stringify(avant.migrations ?? null) === JSON.stringify(d.migrations ?? null)
          && JSON.stringify(avant.horsMigration ?? null) === JSON.stringify(d.horsMigration ?? null)) continue;
      ecrireJson(file, d);
      if (avant?.empreinte !== d.empreinte && !changes.includes(d.app)) changes.push(d.app);
    }
    // Colonnes sensibles lues sur le serveur (E-08) : une liste changée recalcule le catalogue.
    let sensiblesChangees = false;
    if (!lecture.sensiblesErreur) {
      const colonnes = sensiblesDuServeur(lecture.sensibles), f = join(DATA, 'sensibles.json');
      if (!existsSync(f) || JSON.stringify(lireJson(f).colonnes) !== JSON.stringify(colonnes)) {
        ecrireJson(f, { luLe: lecture.luLe, colonnes });
        sensiblesChangees = true;
      }
    } else console.warn(`colonnes sensibles du serveur illisibles (${lecture.sensiblesErreur}) : liste précédente gardée`);
    const { events } = changes.length || sensiblesChangees ? rafraichir() : { events: [] };
    if (suivi.length) ajouterHistorique(suivi);
    await alignerHistoriqueServeur(db);
    const horsMigration = Object.fromEntries(declarations(lecture).map(d => {
      const f = join(DECL, `${d.app}.serveur.json`);
      return [d.app, existsSync(f) ? lireJson(f).horsMigration ?? null : null];
    }));
    const sante = calculerSante(lecture, { catalogue: lireJson(join(DATA, 'catalogue.json')), edition: chargerEdition(DATA), horsMigration });
    // Incidents de qualité : ouverts au premier constat, clos au premier contrôle conforme (data/incidents-qualite.json).
    const fichierIncidents = join(DATA, 'incidents-qualite.json');
    const incidents = suivreIncidents(existsSync(fichierIncidents) ? lireJson(fichierIncidents) : null, lecture.qualite ?? [], lecture.luLe);
    ecrireJson(fichierIncidents, incidents);
    sante.incidentsQualite = incidents.incidents;
    ecrireJson(join(DATA, 'sante.json'), sante);
    await alerter({ evenements: [...events, ...suivi], liens: sante.liens ?? [], incidents: incidents.incidents, vues: lecture.vues ?? [] });
    page = null;
    sonde = { ...sonde, derniere: lecture.luLe, erreur: null, declencheur, outils: Object.keys(lecture.outils), schemasModifies: changes, changements: events.length, etat: sante.etat };
    console.log(`[${lecture.luLe}] sonde (${declencheur}) : ${Object.keys(lecture.outils).join(', ') || 'aucun outil'} · ${events.length} changement(s) · état ${sante.etat}`);
  } catch (e) {
    sonde = { ...sonde, erreur: e.message, erreurLe: new Date().toISOString() };
    console.error(`sonde du serveur commun : ${e.message}`);
  } finally {
    sonde = { ...sonde, enCours: false };
    await db.end().catch(() => {});
  }
  return sonde;
}

// ── Tâches et approbations de la suite (contrat taches-v1, M-34) ───────────
// Recopie des <outil>.pub_taches dans matrix.taches_reunies (outils/taches.mjs), lue par matrix.pub_taches : toutes les
// MATRIX_TACHES_MINUTES, au démarrage et avec POST /api/synchro. Une recopie à la fois.
let taches = { actif: Boolean(DB_URL), intervalleMinutes: TACHES_MINUTES, enCours: false, derniere: null, erreur: null, sources: null };
async function recopier(declencheur) {
  if (!DB_URL || taches.enCours) return taches;
  taches = { ...taches, enCours: true };
  try {
    const r = await avecServeur(db => recopierTaches(db));
    const ecarts = r.sources.filter(x => x.etat !== 'ok');
    taches = { ...taches, derniere: r.le, erreur: null, declencheur, lignes: r.lignes,
      sources: Object.fromEntries(r.sources.map(x => [x.outil, x.etat])) };
    console.log(`[${r.le}] tâches (${declencheur}) : ${r.lignes} ligne(s), ${r.ok} source(s) sur ${r.sources.length}${ecarts.length ? ` · ${ecarts.map(x => `${x.outil} ${x.etat}`).join(', ')}` : ''}`);
  } catch (e) {
    taches = { ...taches, erreur: e.message, erreurLe: new Date().toISOString() };
    console.error(`recopie des tâches : ${e.message}`);
  } finally {
    taches = { ...taches, enCours: false };
  }
  return taches;
}

async function deciderLien(corps, auteur) {
  if (!DB_URL) throw new Error('MATRIX_DATABASE_URL n’est pas défini : le registre des liens est sur le serveur commun.');
  if (!vuesConnues) await synchroniser('avant une décision');
  const lien = validerLien(corps ?? {}, vuesConnues);
  const db = client(DB_URL);
  try { await db.connect(); var ecrit = await ecrireLien(db, lien, auteur); } finally { await db.end().catch(() => {}); }
  // M-18 : la décision est appliquée tout de suite par matrix_gestion ; sinon par appliquer-liens.sh (15 minutes).
  ecrit.application = GESTION_URL
    ? await avecGestion(db => appliquerLien(db, lien)).catch(e => ({ applique: false, raison: e.message }))
    : { applique: false, raison: 'MATRIX_GESTION_DATABASE_URL absent : appliqué par appliquer-liens.sh dans les 15 minutes' };
  await synchroniser('décision sur un lien');
  return ecrit;
}

const lireSante = () => existsSync(join(DATA, 'sante.json')) ? lireJson(join(DATA, 'sante.json')) : null;

// ── Déclarations ─────────────────────────────────────────────────────────

/** Outil appelant d'après son jeton (outils/jetons.mjs) : { outil } (null avec l'ancien jeton unique), sinon null. */
const appelant = req => identifierOutil(jetonRecu(req.headers), JETONS);

function valider(doc) {
  if (doc?.schema !== 'matrix.schema/1') return 'schema doit valoir matrix.schema/1';
  if (!APPS.includes(doc.app)) return `outil inconnu : ${doc.app}`;
  if (!Array.isArray(doc.tables)) return 'tables doit être un tableau';
  for (const t of doc.tables) {
    if (typeof t?.name !== 'string' || !/^\w+$/.test(t.name)) return `nom de table invalide : ${t?.name}`;
    if (!Array.isArray(t.columns) || !Array.isArray(t.fks ?? []) || !Array.isArray(t.pk ?? []) || !Array.isArray(t.uniques ?? [])) return `table ${t.name} : structure incomplète`;
    for (const c of t.columns) if (typeof c?.name !== 'string' || !/^\w+$/.test(c.name)) return `table ${t.name} : nom de colonne invalide`;
  }
  return null;
}

function recevoir(doc) {
  const file = join(DECL, `${doc.app}.json`);
  if (doc.empreinte && existsSync(file) && lireJson(file).empreinte === doc.empreinte) return { app: doc.app, inchange: true, nouvellesTables: [], changements: [] };
  const tables = doc.tables.map(t => ({ name: t.name, columns: t.columns, pk: t.pk ?? [], fks: t.fks ?? [], uniques: t.uniques ?? [] }));
  ecrireJson(file, { schema: doc.schema, app: doc.app, version: doc.version ?? null, declareLe: doc.declareLe ?? new Date().toISOString(), empreinte: doc.empreinte ?? null, tables });
  const { events } = rafraichir();
  const miens = events.filter(e => e.app === doc.app);
  console.log(`[${new Date().toISOString()}] déclaration de ${doc.app} : ${tables.length} tables, ${miens.length} changement(s)`);
  return { app: doc.app, inchange: false, nouvellesTables: miens.filter(e => e.type === 'table_ajoutee').map(e => e.table), changements: miens };
}

// ── Accès ─────────────────────────────────────────────────────────────────

const connexions = limiteur();
const adresse = req => String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress || '?';
const enHttps = req => String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https';

// Renvoie la personne connectée { nom, role, via }, ou null si l'accès est refusé. Rôles : admin (la DSI, qui modifie,
// M-04) ou lecture (consultation seule). Sans mot de passe ni Entra ID, l'accès est libre (nom vide, rôle admin ;
// en production, les modifications restent refusées). Un en-tête Basic valide (scripts) vaut administrateur ; sinon la
// session décide : celle d'Entra ID quand il est configuré, celle de la page à mot de passe sinon.
function utilisateur(req) {
  if (!ACCES_RESERVE) return { nom: '', role: 'admin', via: 'libre' };
  const basic = MOT_DE_PASSE ? identifiantBasic(req.headers.authorization, MOT_DE_PASSE) : null;
  if (basic) return { nom: basic, role: 'admin', via: 'basic' };
  const cookie = lireCookie(req.headers.cookie, COOKIE);
  if (ENTRA.active) {
    const s = lireJeton(cookie, ENTRA.secret);
    return s?.n && ['admin', 'lecture'].includes(s.r) ? { nom: s.n, role: s.r, via: 'entra', oid: s.o } : null;
  }
  const nom = lireSession(cookie, MOT_DE_PASSE);
  return nom ? { nom, role: 'admin', via: 'mot de passe' } : null;
}

// Connexion par Microsoft Entra ID : /auth/entra part chez Microsoft (contrôles gardés 10 minutes dans un cookie signé),
// /auth/retour contrôle la réponse, lit le rôle applicatif et ouvre la session (cookie signé, 12 heures).
async function routeEntra(req, res, url) {
  const secure = enHttps(req) || ENTRA.publicUrl.startsWith('https://');
  if (url.pathname === '/auth/entra') {
    try {
      const { url: vers, controle } = await debutConnexion(ENTRA);
      res.writeHead(302, { ...ENTETES, location: vers.href, 'cache-control': 'no-store',
        'set-cookie': enteteCookie(creerJeton({ ...controle, suite: suiteSure(url.searchParams.get('suite')) }, ENTRA.secret, 600), { secure, maxAge: 600, nom: COOKIE_OIDC }) });
      return res.end();
    } catch (e) {
      console.error(`connexion Entra ID : ${e.message}`);
      return html(res, 502, pageConnexion({ lang: langueDeRequete(req.headers.cookie), entra: true, erreur: 'Microsoft Entra ID is not answering: try again in a moment.' }));
    }
  }
  // Retour de Microsoft.
  const effacer = enteteCookie('', { secure, maxAge: 0, nom: COOKIE_OIDC });
  const controle = lireJeton(lireCookie(req.headers.cookie, COOKIE_OIDC), ENTRA.secret);
  if (url.searchParams.get('error')) {
    console.warn(`[${new Date().toISOString()}] connexion Entra ID refusée par Microsoft : ${url.searchParams.get('error')} ${url.searchParams.get('error_description') ?? ''}`);
    return html(res, 403, pageConnexion({ lang: langueDeRequete(req.headers.cookie), entra: true, erreur: 'Microsoft refused the sign-in ({reason}).', erreurVars: { reason: String(url.searchParams.get('error_description') ?? url.searchParams.get('error')).split(/\r?\n/)[0].slice(0, 200) } }), { 'set-cookie': effacer });
  }
  if (!controle) return html(res, 400, pageConnexion({ lang: langueDeRequete(req.headers.cookie), entra: true, erreur: 'The sign-in expired or was opened in another tab: start again.' }), { 'set-cookie': effacer });
  try {
    const c = await finConnexion(ENTRA, url.search, controle);
    const p = personneDepuisJeton(c), role = ACCES_CLAVIS ? (p.oid ? await droitClavis(p.oid) : null) : roleDepuisEntra(c.roles, ENTRA);
    if (!role) {
      console.warn(`[${new Date().toISOString()}] connexion Entra ID refusée pour « ${p.nom} » (${p.oid}) : aucun rôle Matrix`);
      return html(res, 403, pageConnexion({ lang: langueDeRequete(req.headers.cookie), entra: true, refus: true }), { 'set-cookie': effacer });
    }
    console.log(`[${new Date().toISOString()}] connexion Entra ID de « ${p.nom} » (${role}) depuis ${adresse(req)}`);
    res.writeHead(303, { ...ENTETES, location: suiteSure(controle.suite), 'cache-control': 'no-store',
      'set-cookie': [effacer, enteteCookie(creerJeton({ n: p.nom, r: role, o: p.oid }, ENTRA.secret, DUREE_SESSION_S), { secure })] });
    return res.end();
  } catch (e) {
    console.warn(`[${new Date().toISOString()}] connexion Entra ID en échec : ${e.message}`);
    return html(res, 401, pageConnexion({ lang: langueDeRequete(req.headers.cookie), entra: true, erreur: 'The sign-in could not be verified: start again.' }), { 'set-cookie': effacer });
  }
}

// Corps d'un formulaire HTML (application/x-www-form-urlencoded), 16 Ko au plus.
function lireFormulaire(req, res, suite) {
  let taille = 0; const morceaux = [];
  req.on('data', m => { taille += m.length; if (taille > 16384) { res.writeHead(413).end(); req.destroy(); } else morceaux.push(m); });
  req.on('end', () => { if (!res.writableEnded) suite(new URLSearchParams(Buffer.concat(morceaux).toString('utf8'))); });
}

// Affichage sombre / clair (Norma) : data-theme posé sur <html> d'après le cookie atrium-theme de la requête (ancien epc2i-theme en repli).
const html = (res, code, corps, entetes = {}) => { res.writeHead(code, { ...ENTETES, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...entetes }); res.end(avecTheme(corps, themeDeRequete(res.req?.headers.cookie))); };

// GET /connexion (page), POST /connexion (vérification, cookie), GET /deconnexion.
function routeConnexion(req, res, url) {
  if (url.pathname === '/deconnexion') {
    res.writeHead(303, { ...ENTETES, location: '/connexion', 'set-cookie': enteteCookie('', { secure: enHttps(req), maxAge: 0 }) });
    return res.end();
  }
  if (!ACCES_RESERVE) { res.writeHead(303, { ...ENTETES, location: '/' }); return res.end(); }
  if (ENTRA.active) return req.method === 'GET' ? html(res, 200, pageConnexion({ lang: langueDeRequete(req.headers.cookie), entra: true, suite: url.searchParams.get('suite') ?? '/' })) : json(res, 405, { erreur: 'connexion par Microsoft Entra ID' });
  if (req.method === 'GET') return html(res, 200, pageConnexion({ lang: langueDeRequete(req.headers.cookie), suite: url.searchParams.get('suite') ?? '/' }));
  if (req.method !== 'POST') return json(res, 405, { erreur: 'méthode non autorisée' });
  const origine = req.headers.origin;
  if (origine && origine !== 'null' && new URL(origine).host !== req.headers.host) return json(res, 403, { erreur: 'origine refusée' });
  lireFormulaire(req, res, f => {
    const ip = adresse(req);
    const identifiant = (f.get('identifiant') ?? '').trim().slice(0, 120);
    const suite = suiteSure(f.get('suite'));
    if (connexions.bloque(ip)) {
      console.warn(`[${new Date().toISOString()}] connexion bloquée (trop d'échecs) depuis ${ip}`);
      return html(res, 429, pageConnexion({ lang: langueDeRequete(req.headers.cookie), erreur: 'Too many attempts: try again in a quarter of an hour.', suite, identifiant }));
    }
    const mdp = f.get('mot_de_passe') ?? '';
    if (!identifiant || !motDePasseValide(mdp, MOT_DE_PASSE)) {
      connexions.echec(ip);
      console.warn(`[${new Date().toISOString()}] connexion refusée pour « ${identifiant || '(vide)'} » depuis ${ip} : ${identifiant ? 'mot de passe incorrect' : 'identifiant vide'}`);
      return html(res, 401, pageConnexion({ lang: langueDeRequete(req.headers.cookie), erreur: identifiant ? 'Incorrect password.' : 'Enter your identifier.', suite, identifiant }));
    }
    connexions.reussite(ip);
    console.log(`[${new Date().toISOString()}] connexion de « ${identifiant} » depuis ${ip}`);
    res.writeHead(303, { ...ENTETES, location: suite, 'set-cookie': enteteCookie(creerSession(identifiant, MOT_DE_PASSE), { secure: enHttps(req) }) });
    res.end();
  });
}

function lireCorps(req, res, suite) {
  let taille = 0; const morceaux = [];
  req.on('data', m => { taille += m.length; if (taille > MAX_OCTETS) { json(res, 413, { erreur: 'requête trop volumineuse' }); req.destroy(); } else morceaux.push(m); });
  req.on('end', () => {
    if (res.writableEnded) return;
    let corps;
    try { corps = JSON.parse(Buffer.concat(morceaux).toString('utf8')); } catch { return json(res, 400, { erreur: 'JSON invalide' }); }
    suite(corps);
  });
}

// ── HTTP ─────────────────────────────────────────────────────────────────

const require = createRequire(import.meta.url);
let cytoscape = null;
try { cytoscape = readFileSync(require.resolve('cytoscape/dist/cytoscape.min.js')); } catch { console.warn('cytoscape introuvable : lancez npm install (le graphe ne s’affichera pas).'); }

const ENTETES = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-frame-options': 'SAMEORIGIN' };
const json = (res, code, corps) => { res.writeHead(code, { ...ENTETES, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(corps)); };

const demarrage = rafraichir();

createServer(function traiter(req, res) {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/connexion' || url.pathname === '/deconnexion') return routeConnexion(req, res, url);
    // Feuilles de la charte de Norma 2.0 (copie norma/charte : jetons et thèmes, cibles tactiles, coque commune), publiques
    // comme la police : la page de connexion les demande. Jamais de CDN (REGLES § 7 et § 9).
    const feuille = req.method === 'GET' && url.pathname.match(/^\/charte\/(nocturne|touch|coque)\.css$/);
    if (feuille) {
      res.writeHead(200, { ...ENTETES, 'content-type': 'text/css; charset=utf-8', 'cache-control': 'public, max-age=3600' });
      return res.end(readFileSync(join(RACINE, 'norma/charte', feuille[1] + '.css')));
    }
    // Police Inter de la charte (copie de Norma), publique comme la page de connexion qui la demande.
    const police = req.method === 'GET' && url.pathname.match(/^\/fonts\/(inter-[a-z-]+-wght\.woff2)$/);
    if (police) {
      const f = join(RACINE, 'norma/charte/fonts/inter', police[1]);
      if (!existsSync(f)) return json(res, 404, { erreur: 'police inconnue' });
      res.writeHead(200, { ...ENTETES, 'content-type': 'font/woff2', 'cache-control': 'public, max-age=604800, immutable' });
      return res.end(readFileSync(f));
    }
    if (ENTRA.active && req.method === 'GET' && (url.pathname === '/auth/entra' || url.pathname === CHEMIN_RETOUR)) { routeEntra(req, res, url).catch(e => { console.error(e); if (!res.headersSent) json(res, 500, { erreur: 'erreur interne' }); }); return; }
    const libre = url.pathname === '/api/sante' || (req.method === 'POST' && url.pathname === '/api/declarations') || url.pathname === '/api/demandes';
    let acces = libre ? { nom: '', role: 'lecture', via: 'libre' } : utilisateur(req);
    if (ACCES_CLAVIS && acces?.via === 'entra') {
      // Droits réglés dans Clavis : relus au plus toutes les minutes, puis la requête reprend.
      const d = acces.oid ? droitsClavis.get(acces.oid) : { role: null };
      if (acces.oid && (!d || Date.now() - d.le > DUREE_DROIT_MS)) { droitClavis(acces.oid).then(() => traiter(req, res), () => traiter(req, res)); return; }
      acces = d.role ? { ...acces, role: d.role } : null;
    }
    const qui = acces?.nom ?? null;
    if (acces === null) {
      // Jamais de WWW-Authenticate : le navigateur n'ouvre plus sa fenêtre d'identification (elle revenait en boucle
      // quand le mot de passe ne correspondait pas). Une page demandée par le navigateur mène à /connexion.
      if (req.method === 'GET' && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/vendor/')) {
        res.writeHead(303, { ...ENTETES, location: `/connexion?suite=${encodeURIComponent(url.pathname + url.search)}`, 'cache-control': 'no-store' });
        return res.end();
      }
      if (req.headers.authorization) console.warn(`[${new Date().toISOString()}] accès refusé à ${req.method} ${url.pathname} depuis ${adresse(req)} : en-tête Authorization invalide`);
      return json(res, 401, { erreur: 'Accès réservé : connectez-vous (/connexion) ou envoyez l’en-tête Authorization: Basic avec le mot de passe de Matrix.' });
    }
    if (req.method === 'GET' && url.pathname === '/api/donnees') {
      // Visionneuse des données : rôles Administrateur et Lecture (décision du 05/11/2026) ; colonnes ouvertes à Matrix
      // seulement ; l'édition reste au rôle Administrateur (pourRole) ; chaque consultation est écrite dans le journal
      // du conteneur.
      if (!DB_URL) return json(res, 409, { erreur: 'MATRIX_DATABASE_URL n’est pas défini : les données se lisent sur le serveur commun.' });
      if (acces.role !== 'admin' && acces.role !== 'lecture') return json(res, 403, { erreur: 'La visionneuse des données est réservée aux rôles Administrateur et Lecture de Matrix.' });
      const q = Object.fromEntries(url.searchParams);
      avecServeur(db => lireDonnees(db, q)).then(r => {
        console.log(`[${new Date().toISOString()}] visionneuse : ${acces.nom || 'anonyme'} (${acces.role}) lit ${r.outil}.${r.table} (page ${r.page}${r.contient ? `, filtre sur ${r.colonne}` : ''})`);
        json(res, 200, pourRole(r, acces.role));
      }, e => json(res, e.code === 404 ? 404 : /invalide|inconnu|impossible/.test(e.message) ? 422 : 502, { erreur: e.message }));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/taches') {
      // Mes tâches / Mes approbations (Norma 2.4, contrat taches-v1 § 4) : lignes de matrix.pub_taches de la personne
      // connectée (identifiant Clavis de la session, et ses suppléances). Jamais d'erreur de page : sans serveur commun ou
      // sans identifiant (mot de passe, accès libre), une liste vide et la raison ; une lecture impossible, le bandeau.
      const aujourdhui = jourMetier();
      if (!DB_URL) return json(res, 200, { lignes: [], indisponibles: [], aujourdhui, source: 'sans_serveur' });
      if (!acces.oid) return json(res, 200, { lignes: [], indisponibles: [], aujourdhui, source: 'sans_personne' });
      avecServeur(db => lireMesTaches(db, acces.oid))
        .catch(e => { console.warn(`[${new Date().toISOString()}] matrix.pub_taches non lue : ${e.message}`); return { lignes: [], indisponibles: ['matrix'] }; })
        .then(r => json(res, 200, { ...r, aujourdhui, source: 'serveur' }));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/moi') return json(res, 200, { nom: acces.nom, role: acces.role, via: acces.via, entra: ENTRA.active });
    if (req.method === 'GET' && url.pathname === '/api/edition') return json(res, 200, chargerEdition(DATA));
    const ref = url.pathname.match(/^\/api\/referentiels\/(sites|organigramme|pays|zones|filiales)$/);
    if (req.method === 'GET' && ref) return json(res, 200, chargerEdition(DATA).referentiels[ref[1]].filter(x => x.actif !== false || url.searchParams.get('tous') === '1'));
    if (req.method === 'GET' && url.pathname === '/api/etat') return json(res, 200, { sonde, referentiels, edition, historique, sante: lireSante() });
    if (req.method === 'GET' && url.pathname === '/api/qualite') {
      // Qualité des données (E-09) : règles, derniers résultats, incidents ouverts et clos.
      const s = lireSante();
      const reponse = (regles, source, erreur = null) => json(res, 200, { regles, source, erreur, modifiable: source === 'serveur', resultats: s?.qualite ?? [], incidents: s?.incidentsQualite ?? [], luLe: s?.luLe ?? null });
      if (DB_URL && saisies.actif) {
        avecServeur(db => lireReglesPg(db)).then(r => reponse(r, 'serveur'), e => json(res, 502, { erreur: e.message }));
        return;
      }
      try { return reponse(chargerRegles(lireJson(join(RACINE, 'data', 'regles-qualite.json'))).map(r => ({ ...r, actif: true })), 'fichier', saisies.erreur); }
      catch (e) { return reponse([], 'fichier', e.message); }
    }
    if (req.method === 'GET' && url.pathname === '/api/glossaire') {
      // Glossaire métier (E-08) : sur le serveur commun seulement.
      if (!DB_URL || !saisies.actif) return json(res, 200, { disponible: false, raison: DB_URL ? saisies.erreur ?? 'serveur commun pas encore lu' : 'MATRIX_DATABASE_URL absent : le glossaire est sur le serveur commun.', termes: [] });
      avecServeur(db => lireGlossaire(db)).then(t => json(res, 200, { disponible: true, termes: t }), e => json(res, 502, { erreur: e.message }));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/liens') {
      const s = lireSante();
      return json(res, 200, { sonde, liens: s?.liens ?? [], journal: s?.journalLiens ?? [], etats: s?.etatsLien ?? {} });
    }
    // Catalogue en lecture et exports (E-12) : structure seulement, jamais de données des tables.
    if (req.method === 'GET' && (url.pathname.startsWith('/api/catalogue/') || url.pathname.startsWith('/api/export/'))) {
      const q = Object.fromEntries(url.searchParams);
      if (q.outil && !APPS.includes(q.outil)) return json(res, 404, { erreur: `outil inconnu : ${q.outil}` });
      const sante = lireSante();
      let liste = fichesCatalogue(lireJson(join(DATA, 'catalogue.json')), { edition: chargerEdition(DATA), sante, outil: q.outil || null });
      if (q.domaine) liste = liste.filter(f => f.domaine === q.domaine);
      if (q.q) {
        // Mêmes fiches que la recherche de la page (maquette/source.html, ficheRecherche) : flux et lectures compris.
        const flux = lireJson(join(EMBARQUE, 'flux.json')).flux ?? [];
        const fluxDe = f => flux.filter(x => (x.de === f.outil && x.source.includes(f.table)) || (x.vers === f.outil && x.cible.includes(f.table))).map(x => `${x.id} ${x.nom}`);
        const lectures = new Map((sante?.tables ?? []).map(s => [`${s.app}.${s.table}`, (s.stats?.lecturesSequentielles || 0) + (s.stats?.lecturesIndex || 0)]));
        const ordre = chercher(liste.map(f => ({ cle: f.cle, nom: f.table, domaine: f.domaine, description: f.description, documentation: { description: f.description, note: f.note, responsable: f.responsable },
          colonnes: f.colonnes.map(c => ({ nom: c.nom, description: c.description })), flux: fluxDe(f), lectures: lectures.get(f.cle) ?? 0 })), q.q);
        const par = new Map(liste.map(f => [f.cle, f]));
        liste = ordre.map(r => ({ ...par.get(r.cle), pertinence: r.score, trouvee_par: r.raisons }));
      }
      const fiche = url.pathname.match(/^\/api\/catalogue\/tables\/(\w+)\/(\w+)$/);
      if (fiche) {
        const f = liste.find(x => x.outil === fiche[1] && x.table === fiche[2]);
        if (!f) return json(res, 404, { erreur: 'table inconnue' });
        const s = sante?.tables?.find(t => t.app === f.outil && t.table === f.table);
        return json(res, 200, { ...f, sante: s ? { etat: s.etat, constats: s.constats, stats: s.stats } : null });
      }
      const nomFichier = n => `matrix-${q.outil || 'tous-les-outils'}${q.domaine ? '-' + q.domaine.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase() : ''}-${n}`;
      const fichier = (type, nom, corps) => { res.writeHead(200, { ...ENTETES, 'content-type': type, 'cache-control': 'no-store', 'content-disposition': `attachment; filename="${nomFichier(nom)}"` }); res.end(corps); };
      if (url.pathname === '/api/catalogue/tables')
        return json(res, 200, liste.map(({ colonnes, liens, publiee_par, unicites, ...f }) => ({ ...f, colonnes: colonnes.length, liens: liens.length, publiee_par: publiee_par.map(v => v.vue) })));
      if (url.pathname === '/api/export/tables.csv') return fichier('text/csv; charset=utf-8', 'tables.csv', csvTables(liste));
      if (url.pathname === '/api/export/colonnes.csv') return fichier('text/csv; charset=utf-8', 'colonnes.csv', csvColonnes(liste));
      if (url.pathname === '/api/export/schema.mmd') return fichier('text/plain; charset=utf-8', 'schema.mmd', diagrammeMermaid(liste));
      if (url.pathname === '/api/export/dictionnaire.html') {
        res.writeHead(200, { ...ENTETES, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        return res.end(dictionnaireHtml(liste, { titre: `Dictionnaire des données${q.outil ? ' · ' + q.outil : ''}${q.domaine ? ' · ' + q.domaine : ''}` }));
      }
      return json(res, 404, { erreur: 'introuvable' });
    }
    // Dépôt des demandes (data/publications-depot.json) : leur état face au registre, pour l'écran Publications.
    if (req.method === 'GET' && url.pathname === '/api/publications/depot') {
      const depot = lireJson(join(EMBARQUE, 'publications-depot.json'));
      if (!DB_URL) return json(res, 200, { serveur: false, ...depot });
      avecServeur(db => etatDepot(db, depot)).then(r => json(res, 200, { serveur: true, gestion: Boolean(GESTION_URL), ...r }), e => json(res, 502, { erreur: e.message }));
      return;
    }
    // Publications (M-18) : lecture du registre en matrix_app.
    const publication = url.pathname.match(/^\/api\/publications(?:\/([a-z]+\.pub_[a-z0-9_]+))?(?:\/(appliquer|retirer))?$/);
    if (req.method === 'GET' && publication && !publication[2]) {
      if (!DB_URL) return json(res, 409, { erreur: 'MATRIX_DATABASE_URL n’est pas défini : les publications sont sur le serveur commun.' });
      const lire = publication[1] ? db => lirePublication(db, publication[1]) : db => listerPublications(db);
      avecServeur(lire).then(r => r ? json(res, 200, { gestion: Boolean(GESTION_URL), ...(publication[1] ? { publication: r } : r) }) : json(res, 404, { erreur: 'publication inconnue' }),
        e => json(res, e.code ? 502 : 422, { erreur: e.message }));
      return;
    }
    const consultation = url.pathname.match(/^\/api\/(journal|rex|correspondances)$/);
    if (req.method === 'GET' && consultation) {
      if (!DB_URL) return json(res, 409, { erreur: 'MATRIX_DATABASE_URL n’est pas défini : le journal, le REX et les correspondances sont sur le serveur commun.' });
      const q = Object.fromEntries(url.searchParams);
      const lire = { journal: db => lireJournal(db, { ...q, apres: q.apres_quand ? { quand: q.apres_quand, ref_source: q.apres_ref } : null }), rex: db => lireRex(db, q), correspondances: db => lireCorrespondances(db, q) }[consultation[1]];
      avecServeur(lire).then(r => json(res, 200, r), e => json(res, /date|outil|pagination/.test(e.message) && !e.code ? 422 : 502, { erreur: e.message }));
      return;
    }
    const saisieDsi = req.method === 'PUT' && (url.pathname === '/api/glossaire' || url.pathname === '/api/qualite/regles');
    const editionDonnees = req.method === 'POST' && url.pathname === '/api/donnees/editer';
    const ecriture = saisieDsi || editionDonnees || (req.method === 'PUT' && (ref || url.pathname === '/api/documentation' || url.pathname === '/api/decisions' || (publication?.[1] && !publication[2])))
      || (req.method === 'POST' && (url.pathname === '/api/liens' || url.pathname === '/api/synchro' || url.pathname === '/api/correspondances' || publication?.[2]));
    if (ecriture) {
      if (PRODUCTION && !ACCES_RESERVE) return json(res, 403, { erreur: 'Définissez MATRIX_MOT_DE_PASSE ou Microsoft Entra ID sur le serveur pour autoriser les modifications.' });
      if (acces.role !== 'admin') return json(res, 403, { erreur: 'Consultation seule : les modifications sont réservées au rôle Administrateur de Matrix (DSI, décision M-04).' });
      if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) return json(res, 415, { erreur: 'contenu JSON attendu' });
      const origine = req.headers.origin;
      if (origine && new URL(origine).host !== req.headers.host) return json(res, 403, { erreur: 'origine refusée' });
      const auteur = qui || 'anonyme';
      // Glossaire et règles de qualité (M-04 : la DSI seule, c'est-à-dire les personnes qui ont le mot de passe de Matrix).
      // Édition d'une ligne par la fonction pub_editer_<table> de l'outil propriétaire (jamais d'écriture directe, M-18).
      if (editionDonnees) return lireCorps(req, res, async corps => {
        try {
          if (!DB_URL) return json(res, 409, { erreur: 'MATRIX_DATABASE_URL n’est pas défini : les données sont sur le serveur commun.' });
          const r = await avecServeur(db => editerLigne(db, corps ?? {}, auteur));
          console.log(`[${new Date().toISOString()}] édition : ${auteur} ${r.action} une ligne de ${r.outil}.${r.table} (${r.motif})`);
          if (edition.actif) await avecServeur(db => journaliserPg(db, { qui: auteur, action: `Ligne ${{ ajouter: 'ajoutée', corriger: 'corrigée', retirer: 'retirée' }[r.action]} par l’outil`, objet: `${r.outil}.${r.table}`, detail: `${r.cle ? JSON.stringify(r.cle) + ' · ' : ''}${r.motif}` })).catch(() => {});
          json(res, 200, { ok: true, resultat: r.resultat });
        } catch (e) { json(res, e.code === 409 ? 409 : 422, { erreur: e.message }); }
      });
      if (saisieDsi) return lireCorps(req, res, async corps => {
        try {
          if (!DB_URL || !saisies.actif) return json(res, 409, { erreur: `Glossaire et règles de qualité sont saisis sur le serveur commun : ${DB_URL ? saisies.erreur ?? 'serveur pas encore lu' : 'MATRIX_DATABASE_URL absent'}.` });
          if (url.pathname === '/api/glossaire') return json(res, 200, { ok: true, terme: await avecServeur(db => enregistrerTerme(db, lireJson(join(DATA, 'catalogue.json')), corps ?? {}, auteur)) });
          const regle = await avecServeur(db => enregistrerRegle(db, corps ?? {}, auteur));
          synchroniser('règle de qualité modifiée').catch(() => {});
          json(res, 200, { ok: true, regle });
        } catch (e) { json(res, e.code === 'conflit' ? 409 : 422, { erreur: e.message, ...(e.code === 'conflit' ? { actuel: e.actuel } : {}) }); }
      });
      if (publication?.[1]) return lireCorps(req, res, async corps => {
        try {
          if (!DB_URL) return json(res, 409, { erreur: 'MATRIX_DATABASE_URL n’est pas défini : les publications sont sur le serveur commun.' });
          const vue = publication[1];
          if (req.method === 'PUT') return json(res, 200, { ok: true, publication: await avecServeur(db => enregistrerPublication(db, { ...(corps ?? {}), vue }, auteur)) });
          if (!GESTION_URL) return json(res, 409, { erreur: 'MATRIX_GESTION_DATABASE_URL n’est pas défini : Matrix ne peut pas appliquer les publications (rôle matrix_gestion).' });
          const r = publication[2] === 'appliquer'
            ? await avecGestion(db => appliquerPublication(db, vue, auteur))
            : await avecGestion(db => retirerPublication(db, vue, auteur, corps?.motif));
          await synchroniser(`publication ${vue}`);
          json(res, 200, { ok: true, resultat: r });
        } catch (e) { json(res, 422, { erreur: e.message }); }
      });
      if (req.method === 'POST') return lireCorps(req, res, async corps => {
        try {
          if (url.pathname === '/api/synchro') {
            if (!DB_URL) return json(res, 409, { erreur: 'MATRIX_DATABASE_URL n’est pas défini : pas de serveur commun à lire.' });
            const r = await synchroniser(`demandée par ${auteur}`);
            const t = await recopier(`demandée par ${auteur}`);
            return json(res, r.erreur ? 502 : 200, { sonde: r, taches: t, sante: lireSante() });
          }
          if (url.pathname === '/api/correspondances') {
            if (!DB_URL) return json(res, 409, { erreur: 'MATRIX_DATABASE_URL n’est pas défini : les correspondances sont sur le serveur commun.' });
            return json(res, 200, { ok: true, correspondance: await avecServeur(db => deciderCorrespondance(db, corps ?? {}, auteur)) });
          }
          const lien = await deciderLien(corps, auteur);
          json(res, 200, { ok: true, lien, sonde, liens: lireSante()?.liens ?? [] });
        } catch (e) { json(res, 422, { erreur: e.message }); }
      });
      return lireCorps(req, res, async corps => {
        try {
          let r;
          if (ref) r = await ecrireReferentiel(ref[1], corps, auteur);
          else if (url.pathname === '/api/documentation') r = await ecrireSaisie('documentation', corps ?? {}, auteur);
          else r = await ecrireSaisie('decision', corps ?? {}, auteur);
          page = null;
          json(res, 200, { ok: true, resultat: r, edition: chargerEdition(DATA) });
        } catch (e) { json(res, e.code === 'conflit' ? 409 : 422, { erreur: e.message, ...(e.code === 'conflit' ? { actuel: e.actuel } : {}) }); }
      });
    }
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, { ...ENTETES, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', vary: 'Cookie' });
      // Langue (cookie matrix-lang, français par défaut) et affichage (cookie atrium-theme) posés sur <html> ; barre
      // latérale en rail ou déployée d'après le cookie atrium-nav (Norma 3.3), dès le premier rendu.
      return res.end(avecNav(avecLangue(avecTheme(pageCourante(), themeDeRequete(req.headers.cookie)), langueDeRequete(req.headers.cookie)), navPrefFromCookieHeader(req.headers.cookie)));
    }
    if (req.method === 'GET' && url.pathname === '/vendor/cytoscape.min.js' && cytoscape) {
      res.writeHead(200, { ...ENTETES, 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'public, max-age=604800, immutable' });
      return res.end(cytoscape);
    }
    if (req.method === 'GET' && url.pathname === '/api/sante') {
      const c = lireJson(join(DATA, 'catalogue.json'));
      return json(res, 200, { ok: true, tables: c.apps.reduce((n, a) => n + a.tables.length, 0), collecteLe: c.generatedAt, declarations: CONFIG.jetons.size ? `actives (jetons par outil : ${CONFIG.jetons.size})` : TOKEN ? 'actives (ancien jeton unique MATRIX_TOKEN)' : 'désactivées (MATRIX_TOKENS absent)',
        sonde: DB_URL ? { derniere: sonde.derniere, erreur: sonde.erreur, etat: sonde.etat } : 'désactivée (MATRIX_DATABASE_URL absent)',
        taches: DB_URL ? { derniere: taches.derniere, erreur: taches.erreur, lignes: taches.lignes ?? null, sources: taches.sources } : 'désactivées (MATRIX_DATABASE_URL absent)',
        glossaire: DB_URL ? (saisies.actif ? 'serveur commun (matrix.glossaire, matrix.regles_qualite)' : `indisponible${saisies.erreur ? ` (${saisies.erreur})` : ''}`) : 'indisponible (MATRIX_DATABASE_URL absent)',
        historique: DB_URL ? (historique.actif ? 'serveur commun (matrix.historique_schemas)' : `historique.json${historique.erreur ? ` (${historique.erreur})` : ''}`) : 'historique.json',
        saisies: edition.actif ? 'serveur commun (matrix.documentation, decisions_doublons, journal)' : `edition.json${edition.erreur ? ` (${edition.erreur})` : ''}`,
        alertes: ALERTES.active ? { destinataires: ALERTES.destinataires.length, dernierEnvoi: alertes.dernierEnvoi, derniereErreur: alertes.derniereErreur, enAttente: alertes.enAttente }
          : ALERTES.erreurs.length ? `désactivées, configuration incomplète : ${ALERTES.erreurs.join(' ; ')}` : 'désactivées (MATRIX_ALERTES_DESTINATAIRES absent)',
        referentiels: DB_URL ? { alignesLe: referentiels.alignesLe, ecarts: Object.keys(referentiels.ecarts).filter(l => referentiels.ecarts[l]), erreur: referentiels.erreur } : 'dans edition.json (MATRIX_DATABASE_URL absent)' });
    }
    if (req.method === 'GET' && url.pathname === '/api/catalogue') return json(res, 200, lireJson(join(DATA, 'catalogue.json')));
    if (req.method === 'GET' && url.pathname === '/api/declarations') {
      // Par outil, la lecture du serveur et la déclaration de l'outil, quand elles existent.
      return json(res, 200, APPS.flatMap(a => [`${a}.serveur.json`, `${a}.json`].filter(f => existsSync(join(DECL, f))).map(f => {
        const d = lireJson(join(DECL, f));
        return { app: a, origine: d.origine ?? 'outil', declareLe: d.declareLe, version: d.version, empreinte: d.empreinte, tables: d.tables.length };
      })));
    }
    // Demandes d'accès des outils (E-10), avec le jeton de l'outil (MATRIX_TOKENS) : POST pour demander, GET pour suivre ses demandes.
    if (url.pathname === '/api/demandes') {
      if (!TOKEN) return json(res, 503, { erreur: 'MATRIX_TOKENS n’est pas défini sur le serveur Matrix : les demandes des outils sont désactivées.' });
      const qui = appelant(req);
      if (!qui) return json(res, 401, { erreur: 'jeton manquant ou invalide' });
      const sansServeur = () => json(res, 409, { erreur: 'MATRIX_DATABASE_URL n’est pas défini : le registre des liens est sur le serveur commun.' });
      if (req.method === 'GET') {
        let outil;
        try { outil = outilAutorise(qui, url.searchParams.get('outil')); } catch (e) { return json(res, e.code ?? 422, { erreur: e.message }); }
        if (!DB_URL) return sansServeur();
        if (!APPS.includes(outil)) return json(res, 422, { erreur: `outil inconnu : « ${outil} »` });
        avecServeur(db => liensDuLecteur(db, `${outil}_app`)).then(l => json(res, 200, { outil, liens: l }), e => json(res, 502, { erreur: e.message }));
        return;
      }
      if (req.method !== 'POST') return json(res, 405, { erreur: 'GET ou POST' });
      if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) return json(res, 415, { erreur: 'contenu JSON attendu' });
      return lireCorps(req, res, async corps => {
        let lien;
        try { lien = validerDemande({ ...(corps ?? {}), outil: outilAutorise(qui, corps?.outil) }); } catch (e) { return json(res, e.code ?? 422, { erreur: e.message }); }
        if (!DB_URL) return sansServeur();
        try {
          const outil = lien.lecteur.replace(/_app$/, '');
          const r = await avecServeur(db => demanderLien(db, lien, `${outil} (API)`));
          if (r.refuse) return json(res, 409, { demande: r, erreur: 'lien refusé par la DSI : seule l’administration de Matrix peut le remettre en demande (« Liens entre outils »)' });
          if (!r.inchange) {
            console.log(`[${new Date().toISOString()}] demande d'accès de ${outil} : ${lien.vue} (${lien.nature})`);
            if (edition.actif) await avecServeur(db => journaliserPg(db, { qui: `${outil} (API)`, action: 'Demande d’accès reçue', objet: `${lien.lecteur} → ${lien.vue}`, detail: lien.motif })).catch(() => {});
            synchroniser('demande d’accès d’un outil').catch(() => {});
          }
          json(res, r.inchange ? 200 : 201, { demande: r, message: r.inchange ? 'lien déjà autorisé : rien à demander' : 'demande enregistrée : la DSI la tranche dans Matrix (« Liens entre outils »)' });
        } catch (e) { json(res, 502, { erreur: e.message }); }
      });
    }
    if (req.method === 'POST' && url.pathname === '/api/declarations') {
      if (!TOKEN) return json(res, 503, { erreur: 'MATRIX_TOKENS n’est pas défini sur le serveur Matrix : les déclarations sont désactivées.' });
      const qui = appelant(req);
      if (!qui) return json(res, 401, { erreur: 'jeton manquant ou invalide' });
      let taille = 0; const morceaux = [];
      req.on('data', m => { taille += m.length; if (taille > MAX_OCTETS) { json(res, 413, { erreur: 'déclaration trop volumineuse' }); req.destroy(); } else morceaux.push(m); });
      req.on('end', () => {
        if (res.writableEnded) return;
        let doc;
        try { doc = JSON.parse(Buffer.concat(morceaux).toString('utf8')); } catch { return json(res, 400, { erreur: 'JSON invalide' }); }
        const erreur = valider(doc);
        if (erreur) return json(res, 422, { erreur });
        try { outilAutorise(qui, doc.app); } catch (e) { return json(res, 403, { erreur: e.message }); }
        try { json(res, 200, recevoir(doc)); } catch (e) { console.error(e); json(res, 500, { erreur: 'échec de l’enregistrement de la déclaration' }); }
      });
      return;
    }
    json(res, 404, { erreur: 'introuvable' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { erreur: 'erreur interne' });
  }
}).listen(PORT, '0.0.0.0', () => {
  const { catalogue, events } = demarrage;
  const n = catalogue.apps.reduce((s, a) => s + a.tables.length, 0);
  console.log(`Matrix écoute sur le port ${PORT} · ${n} tables · données dans ${DATA}${events.length ? ` · ${events.length} changement(s) depuis la dernière collecte` : ''}`);
  if (ENTRA.active) console.log(`Connexion par Microsoft Entra ID (émetteur ${ENTRA.issuer}, rôles ${ENTRA.roleAdmin} et ${ENTRA.roleLecture}).`);
  if (ALERTES.active) console.log(`Alertes par e-mail actives : ${ALERTES.destinataires.length} destinataire(s), envoi depuis ${ALERTES.expediteur}.`);
  if (!TOKEN) console.warn('MATRIX_TOKENS absent : les outils ne peuvent ni déclarer leurs tables ni demander de lien.');
  if (DB_URL) {
    setTimeout(() => synchroniser('démarrage'), 1000).unref();
    if (SYNCHRO_MINUTES) setInterval(() => synchroniser('planifiée'), SYNCHRO_MINUTES * 60000).unref();
    setTimeout(() => recopier('démarrage'), 2000).unref();
    if (TACHES_MINUTES) setInterval(() => recopier('planifiée'), TACHES_MINUTES * 60000).unref();
  } else console.warn('MATRIX_DATABASE_URL absent : la sonde du serveur commun est désactivée.');
});
