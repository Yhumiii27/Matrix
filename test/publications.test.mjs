// Tests des publications administrées par Matrix (M-18, lot P2) : npm test.
// La partie base de données ne tourne qu'avec trois connexions sur un serveur d'essai où le socle, partage/12 et 13 sont
// joués : MATRIX_TEST_DATABASE_URL (matrix_app), MATRIX_TEST_GESTION_URL (matrix_gestion) et MATRIX_TEST_ADMIN_URL
// (superutilisateur, pour créer une table d'essai dans le schéma keystone et lire comme un outil lecteur). Elle crée une
// table keystone.p2_essai_<n> et la vue keystone.pub_p2_essai_<n>, qu'elle supprime à la fin (la ligne du registre
// reste, retirée) : à ne jamais lancer sur le serveur en service.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genererDefinition, verifierSql, preparerPublication, ecartContrat, validerVue,
  enregistrerPublication, appliquerPublication, retirerPublication, appliquerLien, lirePublication, listerPublications, etatDepot } from '../outils/publications.mjs';
import { client } from '../outils/sonde.mjs';

test('nom de publication : outil et préfixe pub_ obligatoires', () => {
  assert.equal(validerVue('keystone.pub_projets'), 'keystone.pub_projets');
  for (const v of ['keystone.projets', 'matrix.pub_sites', 'Keystone.pub_x', 'keystone.pub_x;drop', 'pub_x']) assert.throws(() => validerVue(v));
});

test('mode colonnes : noms cités, renommage, filtre entre parenthèses', () => {
  assert.equal(genererDefinition({ outil: 'keystone', source: 'keystone.projects', colonnes: [{ colonne: 'id', nom: 'id' }, { colonne: 'code', nom: 'code_projet' }], filtre: "status <> 'draft'" }),
    `SELECT t."id", t."code" AS "code_projet"\n  FROM "keystone"."projects" t\n WHERE (status <> 'draft')`);
  assert.equal(genererDefinition({ outil: 'codex', source: 'codex.documents', colonnes: ['id'] }), 'SELECT t."id"\n  FROM "codex"."documents" t');
});

test('mode colonnes : refus d\'une table d\'un autre outil, d\'un nom invalide, d\'un doublon', () => {
  assert.throws(() => genererDefinition({ outil: 'keystone', source: 'codex.documents', colonnes: ['id'] }), /schéma keystone/);
  assert.throws(() => genererDefinition({ outil: 'keystone', source: 'keystone.projects', colonnes: ['id"; drop'] }), /colonne invalide/);
  assert.throws(() => genererDefinition({ outil: 'keystone', source: 'keystone.projects', colonnes: [{ colonne: 'id', nom: 'x' }, { colonne: 'code', nom: 'x' }] }), /double/);
  assert.throws(() => genererDefinition({ outil: 'keystone', source: 'keystone.projects', colonnes: [] }), /au moins une/);
});

test('filtre : une condition, sans sous-requête ni instruction en plus', () => {
  assert.equal(verifierSql("status IN ('a', 'b;c')", { filtre: true }), "status IN ('a', 'b;c')");
  for (const f of ['true) UNION SELECT 1 FROM codex.x WHERE (true', 'id IN (SELECT id FROM keystone.x)', 'true; DROP TABLE x', 'true -- x', '(true', "code = 'x"])
    assert.throws(() => verifierSql(f, { filtre: true }), f);
});

test('mode sql : une seule requête SELECT, sans commentaire', () => {
  assert.equal(verifierSql('SELECT 1;'), 'SELECT 1');
  assert.equal(verifierSql('WITH x AS (SELECT 1) SELECT * FROM x'), 'WITH x AS (SELECT 1) SELECT * FROM x');
  for (const s of ['DELETE FROM x', 'SELECT 1; SELECT 2', 'SELECT 1 /* x */', 'SELECT $$x$$', '']) assert.throws(() => verifierSql(s), s);
  assert.equal(preparerPublication({ vue: 'vigie.pub_x', mode: 'sql', definition: 'SELECT 1 AS a' }).definition, 'SELECT 1 AS a');
});

test('contrat : on ajoute en fin, on ne retire, ne renomme ni ne change de type', () => {
  const avant = [{ nom: 'id', type: 'integer' }, { nom: 'code', type: 'text' }];
  assert.equal(ecartContrat(avant, [...avant, { nom: 'note', type: 'text' }]), null);
  assert.equal(ecartContrat(null, [{ nom: 'x', type: 'text' }]), null);
  assert.match(ecartContrat(avant, [avant[0]]), /code disparaît/);
  assert.match(ecartContrat(avant, [avant[0], { nom: 'code_projet', type: 'text' }]), /s’appelle code/);
  assert.match(ecartContrat(avant, [avant[0], { nom: 'code', type: 'integer' }]), /change de type/);
});

// Colonnes publiées d'une définition SQL : liste du SELECT de premier niveau, nom après AS ou après le dernier point.
function colonnesPubliees(sql) {
  const corps = sql.replace(/^\s*SELECT\s+/i, '');
  const items = [];
  let prof = 0, courant = '';
  for (let i = 0; i < corps.length; i++) {
    const c = corps[i];
    if (prof === 0 && /^\s+FROM\s/i.test(corps.slice(i, i + 7)) && /\s/.test(c)) break;
    if (c === '(') prof++;
    if (c === ')') prof--;
    if (c === ',' && prof === 0) { items.push(courant); courant = ''; } else courant += c;
  }
  items.push(courant);
  return items.map(s => { s = s.trim(); const as = s.match(/\sAS\s+(\w+)$/i); return as ? as[1] : s.split('.').pop(); });
}

test('dépôt : chaque définition SQL passe le contrôle de l’écran Publications', async () => {
  const { readFile } = await import('node:fs/promises');
  const depot = JSON.parse(await readFile(new URL('../data/publications-depot.json', import.meta.url), 'utf8'));
  const vues = depot.publications.map(p => p.vue);
  assert.equal(new Set(vues).size, vues.length, 'une seule entrée par vue');
  for (const p of depot.publications.filter(x => !x.attendue)) {
    validerVue(p.vue);
    assert.equal(verifierSql(p.definition), p.definition.trim(), p.vue);
    assert.equal(preparerPublication(p).definition, p.definition.trim(), p.vue);
  }
});

test('dépôt : lot 16 de Codex, enregistrements du dossier du personnel (DPE) hors des vues, contrats inchangés', async () => {
  const { readFile } = await import('node:fs/promises');
  const depot = JSON.parse(await readFile(new URL('../data/publications-depot.json', import.meta.url), 'utf8'));
  const def = vue => depot.publications.find(p => p.vue === vue)?.definition ?? assert.fail(`${vue} absente du dépôt`);
  // Contrats D10 et D18 v1 (migration 0001_partage de Codex) : mêmes colonnes, même ordre.
  const CONTRATS = {
    'codex.pub_documents': ['id', 'aliases', 'title', 'origin', 'attachment', 'project_code', 'program_code', 'family', 'type_code',
      'subtype', 'department', 'site', 'owner_id', 'owner_name', 'author_id', 'author_name', 'conf', 'keywords', 'lang', 'state',
      'status', 'rev_in_force', 'rev_working', 'issued_at', 'review_due_at', 'expires_at', 'discipline', 'project_phase',
      'work_package', 'source_org', 'external_ref', 'legal_hold', 'obsolete_at', 'archived_at', 'created_at', 'modified_at',
      'distribution', 'review_months', 'process_code', 'owner_matricule'],
    'codex.pub_revisions_document': ['revision_id', 'doc_id', 'letter', 'status', 'created_at', 'effective_at', 'approved_at',
      'in_force_at', 'superseded_at', 'modifier_id', 'change_ref', 'working_versions', 'last_version_id', 'last_version_n',
      'last_version_date', 'last_version_author_id', 'last_version_author_name', 'last_version_comment', 'file_name', 'mime', 'size'],
    'codex.pub_validations': ['workflow_id', 'doc_id', 'revision', 'requester_id', 'due', 'current_step', 'outcome', 'created_at',
      'idx', 'function_key', 'step_label', 'assignee_id', 'assignee_name', 'done_on', 'assignee_matricule'],
    'codex.pub_journal': ['ref_source', 'nature', 'quand', 'qui', 'qui_ref', 'qui_role', 'action', 'objet', 'detail', 'projet', 'qui_matricule'],
  };
  for (const [vue, colonnes] of Object.entries(CONTRATS)) assert.deepEqual(colonnesPubliees(def(vue)), colonnes, vue);
  // Le filtre existant (tres_confidentiel) reste, celui du lot 16 s'ajoute.
  assert.match(def('codex.pub_documents'), /WHERE d\.conf <> 'tres_confidentiel'\s+AND d\.type_code <> 'DPE'\s*$/);
  assert.match(def('codex.pub_revisions_document'), /JOIN codex\.documents d ON d\.id = r\.doc_id AND d\.conf <> 'tres_confidentiel' AND d\.type_code <> 'DPE'/);
  assert.match(def('codex.pub_validations'), /JOIN codex\.documents d\s+ON d\.id = w\.doc_id AND d\.conf <> 'tres_confidentiel' AND d\.type_code <> 'DPE'/);
  // Journal : entrées sans document gardées ; DPE et documents détruits exclus, même après la destruction (plus de ligne dans documents).
  const journal = def('codex.pub_journal').replace(/\s+/g, ' ');
  assert.match(journal, /WHERE a\.doc_id IS NULL OR NOT \(a\.doc_id IN \(SELECT x\.id FROM codex\.documents x WHERE x\.type_code = 'DPE'\) OR a\.doc_id IN \(SELECT y\.id FROM codex\.destroyed_documents y\)\)$/);
  // Point 3 de la demande (vue propre à Cursus) non retenu.
  assert.ok(!depot.publications.some(p => p.vue === 'codex.pub_enregistrements_personnel'));
});

test('dépôt : DM-1 et DM-2 de Clavis, colonnes ajoutées en fin de vue, contrats d’origine inchangés', async () => {
  const { readFile } = await import('node:fs/promises');
  const depot = JSON.parse(await readFile(new URL('../data/publications-depot.json', import.meta.url), 'utf8'));
  const def = vue => depot.publications.find(p => p.vue === vue)?.definition ?? assert.fail(`${vue} absente du dépôt`);
  assert.deepEqual(colonnesPubliees(def('clavis.pub_personnes')), ['personne_id', 'matricule', 'prenom', 'nom', 'nom_affiche', 'email',
    'poste', 'departement', 'pole', 'responsable_id', 'dans_annuaire', 'actif', 'maj_le', 'type', 'proprietaire_id']);
  assert.deepEqual(colonnesPubliees(def('clavis.pub_acces')), ['personne_id', 'application', 'autorise', 'niveau', 'domaine', 'role',
    'ouvert', 'maj_le', 'roles', 'perimetre']);
});

test('dépôt : confidentialité et équipe des projets de Keystone (27/11/2026), colonnes en fin de vue, contrat v1', async () => {
  const { readFile } = await import('node:fs/promises');
  const depot = JSON.parse(await readFile(new URL('../data/publications-depot.json', import.meta.url), 'utf8'));
  const def = vue => depot.publications.find(p => p.vue === vue)?.definition ?? assert.fail(`${vue} absente du dépôt`);
  // Contrat D02 v1 + colonnes ajoutées en fin (R-190, R-196), puis confidentialite.
  assert.deepEqual(colonnesPubliees(def('keystone.pub_projets')), ['code', 'numero', 'code_analytique', 'nature', 'nom', 'client_id', 'client',
    'client_code3', 'phase_code', 'phase', 'imputable', 'chef_projet_matricule', 'chef_projet_nom', 'ville', 'pays', 'fournisseurs', 'maj_le',
    'capex_code', 'besoin_ref', 'client_interne', 'filiale_code', 'categorie', 'confidentialite']);
  assert.match(def('keystone.pub_projets'), /WHEN 'confidential' THEN 'confidentiel' ELSE 'normal'/);
  assert.deepEqual(colonnesPubliees(def('keystone.pub_equipes_projets')), ['projet_code', 'matricule', 'personne_nom', 'email', 'origine',
    'activite', 'personne_clavis_id', 'role', 'maj_le']);
  // Annuaire interne seulement : jamais un contact externe.
  assert.match(def('keystone.pub_equipes_projets'), /WHERE pe\.client_id IS NULL/);
  for (const t of def('keystone.pub_equipes_projets').matchAll(/\b(?:FROM|JOIN)\s+([a-z_.]+)/g)) assert.ok(t[1].startsWith('keystone.'), t[1]);
  const lecteurs = depot.liens.filter(l => l.vue === 'keystone.pub_equipes_projets').map(l => l.lecteur);
  for (const l of ['ingenium_app', 'codex_app']) assert.ok(lecteurs.includes(l), l);
  assert.ok(depot.liens.filter(l => l.vue === 'keystone.pub_equipes_projets').every(l => l.nature === 'lecture'));
});

test('dépôt : liens de DI-M1 (Ingenium) et DM-3 (Clavis), seulement vers des vues que Matrix connaît', async () => {
  const { readFile } = await import('node:fs/promises');
  const depot = JSON.parse(await readFile(new URL('../data/publications-depot.json', import.meta.url), 'utf8'));
  const cles = depot.liens.map(l => `${l.vue}|${l.lecteur}|${l.nature}`);
  assert.equal(new Set(cles).size, cles.length, 'un seul lien par vue, lecteur et nature');
  const ingenium = depot.liens.filter(l => l.lecteur === 'ingenium_app' && !l.demande.includes('DI-M2') && !l.vue.startsWith('matrix.pub_taches')).map(l => l.vue).sort();
  assert.deepEqual(ingenium, ['clavis.pub_acces', 'clavis.pub_personnes', 'codex.pub_documents', 'keystone.pub_activites',
    'keystone.pub_affectations', 'keystone.pub_articles', 'keystone.pub_equipes_projets', 'keystone.pub_jalons_projets', 'keystone.pub_nomenclatures',
    'keystone.pub_pack_ingenierie', 'keystone.pub_projets', 'matrix.pub_filiales', 'matrix.pub_sites', 'vigie.pub_demandes_recues',
    'vigie.pub_eco_approbations', 'vigie.pub_eco_effectivite', 'vigie.pub_ordres_modification']);
  // En attente de leur publication : aucun lien préparé tant que la vue n'a pas de définition dans Matrix.
  assert.ok(depot.publications.find(p => p.vue === 'vigie.pub_etudes_securite')?.attendue);
  assert.ok(!depot.publications.some(p => p.vue === 'modulus.pub_catalogue_machines'));
  for (const v of ['vigie.pub_etudes_securite', 'modulus.pub_catalogue_machines']) assert.ok(!ingenium.includes(v), v);
  assert.ok(depot.liens.every(l => l.nature === 'lecture' || l.nature === 'execution'));
  assert.ok(depot.liens.some(l => l.vue === 'cursus.pub_salaries' && l.lecteur === 'clavis_app' && l.nature === 'lecture'));
  // Journal d'Ingenium au contrat D18 v1 (matrix.journal_unifie, partage/95), lu par matrix_app.
  const journal = depot.publications.find(p => p.vue === 'ingenium.pub_journal')?.definition ?? assert.fail('ingenium.pub_journal absente');
  assert.deepEqual(colonnesPubliees(journal), ['ref_source', 'nature', 'quand', 'qui', 'qui_ref', 'qui_role', 'action', 'objet', 'detail', 'projet', 'qui_matricule']);
  assert.doesNotMatch(journal, /\$\{/, 'motif du code projet recopié, pas de gabarit');
});

test('dépôt : M-3 de Modulus et DM-3 de Vector (30/11/2026), contrats des requêtes de référence, liens de lecture', async () => {
  const { readFile } = await import('node:fs/promises');
  const depot = JSON.parse(await readFile(new URL('../data/publications-depot.json', import.meta.url), 'utf8'));
  const def = vue => depot.publications.find(p => p.vue === vue)?.definition ?? assert.fail(`${vue} absente du dépôt`);
  // modulus.pub_clients commence par les colonnes de keystone.pub_clients (D16 v1 + D21), puis celles du registre (PUB_CLIENTS_COLUMNS).
  assert.deepEqual(colonnesPubliees(def('modulus.pub_clients')), ['id', 'name', 'code3', 'filiale_code', 'code', 'type', 'statut', 'segment',
    'pays', 'ville', 'sites', 'archive_le', 'maj_le']);
  // vector.pub_expeditions commence par le contrat R-158 v1 de keystone.pub_expeditions (R158_COLUMNS de Vector).
  const R158 = ['projet_code', 'expedition_ref', 'equipements', 'statut', 'mode', 'incoterm', 'incoterm_lieu', 'origine', 'destination', 'etd', 'eta',
    'depart_reel_le', 'arrivee_reelle_le', 'receptionnee_le', 'nb_chargements', 'nb_reserves_ouvertes', 'maj_le'];
  assert.deepEqual(colonnesPubliees(def('vector.pub_expeditions')), [...R158, 'vector_ref', 'statut_vector', 'eta_courante', 'nb_colis', 'poids_brut_kg']);
  assert.deepEqual(colonnesPubliees(def('vector.pub_colis')), ['expedition_ref', 'colis_no', 'type_colis', 'longueur_cm', 'largeur_cm', 'hauteur_cm',
    'poids_brut_kg', 'poids_net_kg', 'article_ref', 'designation', 'quantite', 'unite', 'code_sh', 'origine', 'maj_le']);
  assert.deepEqual(colonnesPubliees(def('vector.pub_demandes')), ['demande_ref', 'origine', 'titre', 'projet_code', 'code_cout', 'prete_le', 'besoin_le',
    'urgence', 'statut', 'expeditions', 'maj_le', 'projet_source', 'affaire_modulus', 'offre_modulus', 'commande_ref']);
  assert.deepEqual(colonnesPubliees(def('vector.pub_couts_expeditions')), ['expedition_ref', 'projet_code', 'code_cout', 'categorie', 'devise', 'cote',
    'facture', 'facture_le', 'rapproche', 'maj_le', 'projet_source']);
  // Chaque publication ne lit que le schéma de son outil ; aucun gabarit resté dans le texte.
  for (const vue of ['modulus.pub_clients', 'vector.pub_expeditions', 'vector.pub_colis', 'vector.pub_demandes', 'vector.pub_couts_expeditions']) {
    const outil = vue.split('.')[0];
    for (const t of def(vue).matchAll(/\b(?:FROM|JOIN)\s+([a-z_]+\.[a-z_]+)/g)) assert.ok(t[1].startsWith(outil + '.'), `${vue} : ${t[1]}`);
    assert.doesNotMatch(def(vue), /\$\{/, vue);
  }
  // Jamais un prix ni un coût dans pub_clients (deux prix jamais mêlés chez Modulus).
  assert.doesNotMatch(def('modulus.pub_clients'), /keur|price|cost|contact/i);
  const lien = (vue, lecteur) => depot.liens.some(l => l.vue === vue && l.lecteur === lecteur && l.nature === 'lecture');
  for (const [vue, lecteur] of [['modulus.pub_clients', 'keystone_app'], ['keystone.pub_clients', 'modulus_app'],
    ['vector.pub_expeditions', 'keystone_app'], ['vector.pub_expeditions', 'arche_app'], ['vector.pub_colis', 'keystone_app'],
    ['vector.pub_demandes', 'keystone_app'], ['vector.pub_demandes', 'modulus_app'],
    ['vector.pub_couts_expeditions', 'keystone_app'], ['vector.pub_couts_expeditions', 'matrix_app']]) assert.ok(lien(vue, lecteur), `${lecteur} → ${vue}`);
});

test('dépôt : M-4 de Modulus et DK-3 de Keystone (01/12/2026), contrats des requêtes de référence, liens de lecture', async () => {
  const { readFile } = await import('node:fs/promises');
  const depot = JSON.parse(await readFile(new URL('../data/publications-depot.json', import.meta.url), 'utf8'));
  const def = vue => depot.publications.find(p => p.vue === vue)?.definition ?? assert.fail(`${vue} absente du dépôt`);
  // modulus.pub_commandes_pieces : PUB_COMMANDES_PIECES_COLUMNS de Modulus, une ligne par article, sans prix, coût, marge ni remise.
  assert.deepEqual(colonnesPubliees(def('modulus.pub_commandes_pieces')), ['affaire_ref', 'offre', 'commande_ref', 'ref_commande_client', 'numero_projet',
    'client_code', 'client', 'site_livraison_code', 'site_livraison', 'pays_livraison', 'ville_livraison', 'date_souhaitee', 'commandee_le', 'ligne',
    'article', 'designation', 'quantite', 'unite', 'statut', 'demande_vector_ref', 'maj_le']);
  assert.doesNotMatch(def('modulus.pub_commandes_pieces'), /keur|price|cost|budget|margin|discount/i);
  assert.match(def('modulus.pub_commandes_pieces'), /d\.kind = 'spare_parts'/);
  // modulus.pub_configurations_vendues : mêmes colonnes qu'avant M-4, affaires de machines seulement (point 3).
  assert.deepEqual(colonnesPubliees(def('modulus.pub_configurations_vendues')), ['configuration_ref', 'version', 'en_vigueur', 'affaire_ref', 'cas_vente',
    'client', 'besoin_ref', 'commandee_le', 'ref_commande_client', 'projet_code', 'prix_vente_keur', 'delai_semaines', 'lignes', 'motif_avenant', 'maj_le']);
  assert.match(def('modulus.pub_configurations_vendues'), /WHERE d\.kind = 'machines'$/);
  assert.doesNotMatch(def('modulus.pub_configurations_vendues'), /budget|margin/i);
  // keystone.pub_numeros_projets : PUB_NUMEROS_PROJETS_COLUMNS de Keystone ; jamais une personne.
  assert.deepEqual(colonnesPubliees(def('keystone.pub_numeros_projets')), ['numero', 'code', 'client_code3', 'client', 'outil', 'reference', 'objet',
    'reserve_le']);
  assert.doesNotMatch(def('keystone.pub_numeros_projets'), /person|email|matricule/i);
  // Chaque publication ne lit que le schéma de son outil ; aucun gabarit resté dans le texte.
  for (const vue of ['modulus.pub_commandes_pieces', 'modulus.pub_configurations_vendues', 'keystone.pub_numeros_projets']) {
    const outil = vue.split('.')[0];
    for (const t of def(vue).matchAll(/\b(?:FROM|JOIN)\s+([a-z_]+\.[a-z_]+)/g)) assert.ok(t[1].startsWith(outil + '.'), `${vue} : ${t[1]}`);
    assert.doesNotMatch(def(vue), /\$\{/, vue);
  }
  const lien = (vue, lecteur) => depot.liens.some(l => l.vue === vue && l.lecteur === lecteur && l.nature === 'lecture');
  for (const [vue, lecteur] of [['modulus.pub_commandes_pieces', 'vector_app'], ['keystone.pub_numeros_projets', 'vector_app'],
    ['keystone.pub_numeros_projets', 'modulus_app'], ['keystone.pub_numeros_projets', 'matrix_app']]) assert.ok(lien(vue, lecteur), `${lecteur} → ${vue}`);
  // Aucun lecteur demandé pour pub_configurations_vendues dans M-4.
  assert.ok(!depot.liens.some(l => l.vue === 'modulus.pub_configurations_vendues'));
});

test('dépôt : DI-M2 d’Ingenium (01/12/2026), vues de reprise temporaires et pub_equipements_projet, liens ingenium_app', async () => {
  const { readFile } = await import('node:fs/promises');
  const depot = JSON.parse(await readFile(new URL('../data/publications-depot.json', import.meta.url), 'utf8'));
  const pub = vue => depot.publications.find(p => p.vue === vue) ?? assert.fail(`${vue} absente du dépôt`);
  const reprises = ['registre_ingenierie', 'pid', 'articles', 'nomenclatures', 'plans', 'pack', 'interfaces', 'ce'].map(o => `keystone.pub_reprise_${o}`);
  // PUB_REPRISE_COLUMNS de Keystone (premier SELECT, qui nomme les colonnes des branches UNION ALL) ; vues marquées temporaires.
  for (const vue of reprises) {
    assert.deepEqual(colonnesPubliees(pub(vue).definition), ['nature', 'projet_code', 'keystone_id', 'donnees', 'confidentialite'], vue);
    assert.match(pub(vue).description, /^TEMPORAIRE, retirée à la demande d'Ingenium après l'import/, vue);
  }
  assert.doesNotMatch(pub('keystone.pub_reprise_articles').definition, /price|cost|prix/i);
  // pub_equipements_projet : PUB_EQUIPEMENTS_PROJET_COLUMNS de Keystone, vue durable.
  assert.deepEqual(colonnesPubliees(pub('keystone.pub_equipements_projet').definition), ['projet_code', 'ref', 'type_machine', 'quantite', 'libelle',
    'position', 'code_catalogue', 'maj_le', 'version_catalogue', 'besoin_ref', 'confidentialite']);
  assert.doesNotMatch(pub('keystone.pub_equipements_projet').description, /TEMPORAIRE/);
  for (const vue of [...reprises, 'keystone.pub_equipements_projet']) {
    const def = pub(vue).definition;
    for (const t of def.matchAll(/\b(?:FROM|JOIN)\s+([a-z_]+\.[a-z_]+)/g)) assert.ok(t[1].startsWith('keystone.'), `${vue} : ${t[1]}`);
    assert.doesNotMatch(def, /\$\{/, vue);
    // Un seul lecteur : ingenium_app (INGENIUM_PUBLICATION_READERS de Keystone).
    assert.deepEqual(depot.liens.filter(l => l.vue === vue).map(l => [l.lecteur, l.nature]), [['ingenium_app', 'lecture']], vue);
  }
  assert.equal(depot.liens.filter(l => l.demande.includes('DI-M2')).length, 9);
});

const APP = process.env.MATRIX_TEST_DATABASE_URL, GESTION = process.env.MATRIX_TEST_GESTION_URL, ADMIN = process.env.MATRIX_TEST_ADMIN_URL;
test('serveur : publier, lier, refuser une rupture de contrat ou une colonne sensible, retirer',
  { skip: !(APP && GESTION && ADMIN) && 'MATRIX_TEST_DATABASE_URL, MATRIX_TEST_GESTION_URL ou MATRIX_TEST_ADMIN_URL absent' }, async () => {
  const n = Date.now().toString(36), table = `p2_essai_${n}`, vue = `keystone.pub_p2_essai_${n}`;
  const app = client(APP), gestion = client(GESTION), admin = client(ADMIN);
  await Promise.all([app.connect(), gestion.connect(), admin.connect()]);
  // Lecture comme un outil lecteur : SET ROLE dans une transaction annulée.
  const lit = async (role, sql) => {
    await admin.query('BEGIN');
    try { await admin.query(`SET LOCAL ROLE ${role}`); return (await admin.query(sql)).rows; }
    catch (e) { return e.code; } finally { await admin.query('ROLLBACK'); }
  };
  try {
    await admin.query(`SET ROLE keystone_app; CREATE TABLE keystone.${table} (id int PRIMARY KEY, code text NOT NULL, note text, secret text); RESET ROLE`);
    await admin.query(`INSERT INTO keystone.${table} VALUES (1, 'A', 'n', 's'), (2, 'B', null, null)`);
    await admin.query(`INSERT INTO droits.colonnes_sensibles (schema_nom, table_nom, colonne_nom, motif) VALUES ('keystone', $1, 'secret', 'essai')`, [table]);

    // 1. Brouillon (matrix_app), puis application (matrix_gestion).
    await enregistrerPublication(app, { vue, mode: 'colonnes', source: `keystone.${table}`, colonnes: [{ colonne: 'id' }, { colonne: 'code', nom: 'code_essai' }], filtre: "code <> 'Z'", description: 'Essai P2' }, 'test');
    assert.equal((await lirePublication(app, vue)).etat, 'brouillon');
    const r = await appliquerPublication(gestion, vue, 'test');
    assert.deepEqual(r.contrat.map(c => c.nom), ['id', 'code_essai']);
    const p = await lirePublication(app, vue);
    assert.equal(p.etat, 'appliquee'); assert.equal(p.proprietaire, 'matrix_gestion'); assert.equal(p.existe, true);
    // Toujours security_barrier : les filtres de la vue passent avant les fonctions du lecteur.
    assert.deepEqual((await app.query('SELECT reloptions FROM pg_class WHERE oid = to_regclass($1)', [vue])).rows[0].reloptions, ['security_barrier=true']);
    assert.ok(p.journal.some(j => j.action === 'application'));
    assert.equal(await lit('arche_app', `SELECT * FROM ${vue}`), '42501');   // aucun lien encore

    // 2. Lien autorisé, appliqué tout de suite.
    await app.query(`INSERT INTO matrix.liens (vue, lecteur, statut, decide_par, decide_le) VALUES ($1, 'arche_app', 'autorise', 'test', now())`, [vue]);
    assert.deepEqual(await appliquerLien(gestion, { vue, lecteur: 'arche_app' }), { applique: true, droit: 'accordé' });
    assert.equal((await lit('arche_app', `SELECT * FROM ${vue}`)).length, 2);
    // Power BI (bi_reader, M-14) : même chemin, transactions en lecture seule.
    await app.query(`INSERT INTO matrix.liens (vue, lecteur, statut, decide_par, decide_le) VALUES ($1, 'bi_reader', 'autorise', 'test', now())`, [vue]);
    assert.deepEqual(await appliquerLien(gestion, { vue, lecteur: 'bi_reader' }), { applique: true, droit: 'accordé' });
    assert.equal((await lit('bi_reader', `SELECT * FROM ${vue}`)).length, 2);
    assert.equal(await lit('bi_reader', `SELECT * FROM keystone.${table}`), '42501');
    // Dépôt des demandes : état face au registre.
    const etat = await etatDepot(app, { publications: [{ vue, mode: 'sql', definition: 'SELECT 1' }, { vue: 'vigie.pub_attendue_essai', attendue: true }],
      liens: [{ vue, lecteur: 'bi_reader', nature: 'lecture' }, { vue: 'vigie.pub_absente_essai', lecteur: 'arche_app', nature: 'lecture' }] });
    assert.deepEqual(etat.publications.map(x => x.etat), ['a_mettre_a_jour', 'attendue']);
    assert.deepEqual(etat.liens.map(x => x.etat), ['autorise', 'a_demander']);
    await app.query(`UPDATE matrix.liens SET statut = 'refuse', motif = 'essai', decide_par = 'test', decide_le = now() WHERE vue = $1 AND lecteur = 'bi_reader'`, [vue]);
    await appliquerLien(gestion, { vue, lecteur: 'bi_reader' });

    // 3. Colonne ajoutée en fin : acceptée ; les lecteurs gardent leur droit.
    await enregistrerPublication(app, { vue, mode: 'colonnes', source: `keystone.${table}`, colonnes: [{ colonne: 'id' }, { colonne: 'code', nom: 'code_essai' }, { colonne: 'note' }], description: 'Essai P2' }, 'test');
    assert.deepEqual((await appliquerPublication(gestion, vue, 'test')).lecteurs, ['arche_app']);
    assert.equal((await lit('arche_app', `SELECT note FROM ${vue} WHERE id = 1`))[0].note, 'n');

    // 4. Colonne retirée : refusée, la vue reste telle quelle, la publication passe en erreur.
    await enregistrerPublication(app, { vue, mode: 'colonnes', source: `keystone.${table}`, colonnes: [{ colonne: 'id' }, { colonne: 'note' }] }, 'test');
    await assert.rejects(appliquerPublication(gestion, vue, 'test'), /contrat de .* rompu/);
    assert.equal((await lirePublication(app, vue)).etat, 'erreur');
    assert.equal((await lit('arche_app', `SELECT code_essai FROM ${vue} WHERE id = 2`))[0].code_essai, 'B');

    // 5. Colonne sensible publiée : refusée par le contrôle du serveur.
    await enregistrerPublication(app, { vue, mode: 'colonnes', source: `keystone.${table}`, colonnes: [{ colonne: 'id' }, { colonne: 'code', nom: 'code_essai' }, { colonne: 'note' }, { colonne: 'secret' }] }, 'test');
    await assert.rejects(appliquerPublication(gestion, vue, 'test'), /colonne sensible/);
    assert.equal((await lit('arche_app', `SELECT * FROM ${vue}`))[0].secret, undefined);

    // 6. Mode sql qui lit un autre schéma : refusé.
    await enregistrerPublication(app, { vue, mode: 'sql', definition: `SELECT t.id, t.code AS code_essai, t.note, (SELECT count(*) FROM matrix.liens) AS n FROM keystone.${table} t` }, 'test');
    await assert.rejects(appliquerPublication(gestion, vue, 'test'), /droit refusé|autre schéma/);

    // 7. Retour à une définition valide, puis lien refusé : droit retiré tout de suite.
    await enregistrerPublication(app, { vue, mode: 'colonnes', source: `keystone.${table}`, colonnes: [{ colonne: 'id' }, { colonne: 'code', nom: 'code_essai' }, { colonne: 'note' }] }, 'test');
    await appliquerPublication(gestion, vue, 'test');
    await assert.rejects(retirerPublication(gestion, vue, 'test', 'essai'), /encore lue par arche_app/);
    await app.query(`UPDATE matrix.liens SET statut = 'refuse', motif = 'essai', decide_par = 'test', decide_le = now() WHERE vue = $1`, [vue]);
    assert.deepEqual(await appliquerLien(gestion, { vue, lecteur: 'arche_app' }), { applique: true, droit: 'retiré' });
    assert.equal(await lit('arche_app', `SELECT * FROM ${vue}`), '42501');

    // 8. Une vue pas encore reprise (propriétaire : l'outil) n'est pas touchée.
    await admin.query(`SET ROLE keystone_app; CREATE VIEW keystone.pub_p2_outil_${n} AS SELECT id FROM keystone.${table}; RESET ROLE`);
    assert.equal((await appliquerLien(gestion, { vue: `keystone.pub_p2_outil_${n}`, lecteur: 'arche_app' })).applique, false);
    assert.ok((await listerPublications(app)).nonReprises.some(v => v.vue === `keystone.pub_p2_outil_${n}`));

    // 9. Retrait : vue supprimée, ligne du registre gardée.
    await assert.rejects(retirerPublication(gestion, vue, 'test', ''), /motif/);
    assert.deepEqual(await retirerPublication(gestion, vue, 'test', 'fin de l’essai'), { vue, etat: 'retiree' });
    const fin = await lirePublication(app, vue);
    assert.equal(fin.existe, false); assert.equal(fin.etat, 'retiree');

    // Le serveur reste conforme (aucune erreur de droits.verifier() sur ces objets).
    const { rows } = await admin.query(`SELECT * FROM droits.verifier() WHERE gravite = 'erreur'`);
    assert.deepEqual(rows, []);
  } finally {
    await admin.query('RESET ROLE').catch(() => {});
    await admin.query(`DROP VIEW IF EXISTS keystone.pub_p2_outil_${n}, ${vue}; DROP TABLE IF EXISTS keystone.${table}`).catch(() => {});
    await admin.query(`DELETE FROM droits.colonnes_sensibles WHERE table_nom = $1`, [table]).catch(() => {});
    await app.query(`UPDATE matrix.liens SET statut = 'refuse', motif = 'fin de l’essai', decide_par = 'test', decide_le = now() WHERE vue = $1 AND statut <> 'refuse'`, [vue]).catch(() => {});
    await Promise.all([app.end(), gestion.end(), admin.end()]);
  }
});

test('serveur : lien d’écriture, exécution accordée puis retirée, jamais à Matrix',
  { skip: !(APP && GESTION && ADMIN) && 'MATRIX_TEST_DATABASE_URL, MATRIX_TEST_GESTION_URL ou MATRIX_TEST_ADMIN_URL absent' }, async () => {
  const n = Date.now().toString(36), table = `p4_essai_${n}`, fn = `keystone.pub_ecrire_p4_${n}`, fnFaible = `keystone.pub_faible_p4_${n}`;
  const app = client(APP), gestion = client(GESTION), admin = client(ADMIN);
  await Promise.all([app.connect(), gestion.connect(), admin.connect()]);
  const comme = async (role, sql) => {
    await admin.query('BEGIN');
    try { await admin.query(`SET LOCAL ROLE ${role}`); return (await admin.query(sql)).rows; }
    catch (e) { return e.code; } finally { await admin.query('ROLLBACK'); }
  };
  try {
    await admin.query(`SET ROLE keystone_app;
      CREATE TABLE keystone.${table} (id serial PRIMARY KEY, texte text NOT NULL, par text NOT NULL);
      CREATE FUNCTION ${fn}(p_texte text) RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = keystone, pg_temp
        AS $$ INSERT INTO keystone.${table} (texte, par) VALUES (p_texte, session_user) RETURNING id $$;
      REVOKE EXECUTE ON FUNCTION ${fn}(text) FROM PUBLIC;
      CREATE FUNCTION ${fnFaible}() RETURNS integer LANGUAGE sql AS $$ SELECT 1 $$;
      REVOKE EXECUTE ON FUNCTION ${fnFaible}() FROM PUBLIC;
      RESET ROLE`);
    const lien = (vue, statut) => app.query(
      `INSERT INTO matrix.liens (vue, lecteur, statut, nature, motif, decide_par, decide_le) VALUES ($1, 'arche_app', $2, 'execution', 'essai', 'test', now())
       ON CONFLICT (vue, lecteur) DO UPDATE SET statut = EXCLUDED.statut, motif = 'essai', decide_le = now()`, [vue, statut]);

    // Avant tout lien : ni Arche ni Matrix n'exécutent la fonction.
    assert.equal(await comme('arche_app', `SELECT ${fn}('x')`), '42501');
    assert.equal((await gestion.query(`SELECT has_function_privilege('matrix_gestion', '${fn}(text)', 'EXECUTE') AS e`)).rows[0].e, false);
    // Sans lien autorisé, droits.accorder_execution ne fait que retirer.
    assert.equal((await gestion.query('SELECT droits.accorder_execution($1, $2) AS r', [fn, 'arche_app'])).rows[0].r, 'retire');

    // Dépôt des demandes : une fonction existante se reconnaît (pg_proc), une fonction absente reste à demander.
    const depot = await etatDepot(app, { liens: [{ vue: fn, lecteur: 'arche_app', nature: 'execution' }, { vue: `keystone.pub_absente_p4_${n}`, lecteur: 'arche_app', nature: 'execution' }] });
    assert.deepEqual(depot.liens.map(x => [x.existe, x.etat]), [[true, 'a_autoriser'], [false, 'a_demander']]);

    // Lien autorisé : exécution accordée tout de suite, l'écriture passe par la fonction, jamais par la table.
    await lien(fn, 'autorise');
    assert.deepEqual(await appliquerLien(gestion, { vue: fn, lecteur: 'arche_app' }), { applique: true, droit: 'accordé' });
    assert.equal((await comme('arche_app', `SELECT ${fn}('écrit par Arche') AS id`)).length, 1);
    assert.equal(await comme('arche_app', `INSERT INTO keystone.${table} (texte, par) VALUES ('direct', 'x')`), '42501');
    assert.equal((await gestion.query(`SELECT has_function_privilege('matrix_gestion', '${fn}(text)', 'EXECUTE') AS e`)).rows[0].e, false);

    // Fonction sans SECURITY DEFINER ni search_path : jamais accordée.
    await lien(fnFaible, 'autorise');
    await assert.rejects(appliquerLien(gestion, { vue: fnFaible, lecteur: 'arche_app' }), /SECURITY DEFINER/);

    // Lien refusé : droit retiré tout de suite.
    await lien(fn, 'refuse'); await lien(fnFaible, 'refuse');
    assert.deepEqual(await appliquerLien(gestion, { vue: fn, lecteur: 'arche_app' }), { applique: true, droit: 'retiré' });
    assert.equal(await comme('arche_app', `SELECT ${fn}('x')`), '42501');

    // Le socle reste conforme, sauf l'avertissement attendu sur la fonction faible.
    const { rows } = await admin.query(`SELECT * FROM droits.verifier() WHERE gravite = 'erreur'`);
    assert.deepEqual(rows, []);
    const { rows: att } = await admin.query(`SELECT constat FROM droits.verifier() WHERE gravite = 'attention' AND objet LIKE $1`, [`%pub_faible_p4_${n}%`]);
    assert.match(att[0].constat, /SECURITY DEFINER/);
  } finally {
    await admin.query('RESET ROLE').catch(() => {});
    await admin.query(`DROP FUNCTION IF EXISTS ${fn}(text), ${fnFaible}(); DROP TABLE IF EXISTS keystone.${table}`).catch(() => {});
    await Promise.all([app.end(), gestion.end(), admin.end()]);
  }
});
