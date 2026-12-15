-- Partage des données de la suite Atrium, fichier 97 : tâches et approbations de toute la suite (Norma 2.4, contrat
-- commun norma/contrats/taches-v1.md § 4, décision du propriétaire du 27/11/2026, TA-1).
--
-- Chaque outil publie ses tâches et approbations ouvertes (et celles fermées depuis moins de 30 jours) dans
-- <outil>.pub_taches, une ligne par tâche et par personne destinataire, aux colonnes du contrat v1. Matrix les réunit
-- dans une TABLE de son schéma, remplie par l'application Matrix (outils/taches.mjs, toutes les MATRIX_TACHES_MINUTES,
-- 5 par défaut), et non plus dans une vue UNION ALL (décision du propriétaire du 03/12/2026, M-34) : une vue pub_ de
-- Matrix qui lisait les <outil>.pub_taches dépendait d'autres schémas, ce que le contrôle de 90-droits.sql refuse à
-- juste titre (le fichier échouait, et plus aucun droit de lien n'était posé dans la suite). Ici, rien dans une vue pub_
-- ne dépend d'un autre schéma ; le décalage est de quelques minutes au plus.
--   - matrix.taches_reunies : les 24 colonnes du contrat, dans l'ordre, avec les contraintes du contrat § 2 (domaines,
--     résultat d'une approbation faite seulement, lien absolu, une tâche sensible ne se décide pas à distance) ; clé
--     (outil, tache_id, personne_id) : une ligne par tâche et par destinataire.
--   - matrix.taches_sources : une ligne par outil — etat (ok | absente | hors_contrat | illisible), verifie_le (dernier
--     passage de la recopie), message, nb_lignes (lignes tenues dans taches_reunies), recopie_le (dernière recopie
--     réussie).
--   - matrix.pub_taches et matrix.pub_taches_sources : vues de ces deux tables seulement, mêmes colonnes que les vues
--     de M-33 (une colonne de plus en fin de pub_taches_sources : nb_lignes, recopie_le).
-- Recopie, pour chaque outil, en une transaction : la vue <outil>.pub_taches est contrôlée (absente, illisible, ou
-- hors contrat si ses 24 premières colonnes ne sont pas celles du contrat), puis les lignes de l'outil sont remplacées
-- par celles de sa vue où outil = l'outil qui publie (un outil ne publie jamais au nom d'un autre).
--   - absente : les lignes de l'outil sont retirées (il ne publie plus rien) ;
--   - illisible (droit manquant, lecture en échec) ou hors contrat (colonnes, ou une ligne refusée par une contrainte) :
--     les lignes de la recopie précédente sont gardées et la source est signalée (message, recopie_le).
-- Une colonne ajoutée en fin d'une <outil>.pub_taches (contrat § 2) ne la met pas hors contrat : seules les 24 premières
-- sont comparées et lues. Un changement incompatible est un contrat v2 (vues …_v2, autre fichier).
-- Les vues ne savent pas qui regarde (session_user = rôle de l'outil) : chaque outil filtre par personne_id (contrat § 4),
-- et le contenu recopié reste neutre (titre sans donnée sensible, `sensible`, contrat § 3) ; seules les 24 colonnes du
-- contrat sont recopiées.
--
-- Liste des outils : OUTILS de outils/taches.mjs (registre de Norma sauf Matrix, contrôlée par test/taches.test.mjs) ;
-- leurs lignes de taches_sources sont amorcées ici (« absente », pas encore lue).
-- Droits : matrix_app lit chaque <outil>.pub_taches par un lien « <outil>.pub_taches → matrix_app » ; chaque outil lit
-- matrix.pub_taches et matrix.pub_taches_sources par un lien (data/publications-depot.json), accordé par 90-droits.sql.
-- Exécution : en tant que matrix_app (propriétaire du schéma matrix), aucun CREATE SCHEMA :
--   psql "postgres://matrix_app:…@hôte:5432/atrium" -v ON_ERROR_STOP=1 -1 -f partage/97-matrix-taches.sql
-- ou, en superutilisateur : PGOPTIONS=--role=matrix_app psql -U postgres -d <base> -v ON_ERROR_STOP=1 -1 -f …
-- Rejouable : tables créées si absentes, vues remplacées avec les mêmes colonnes (CREATE OR REPLACE accepte la vue
-- vide de M-33 et la réunion du premier 97, aux mêmes 24 colonnes). Il n'est plus à rejouer après chaque publication.

\set ON_ERROR_STOP on
-- Sans afficheur page par page : dans un terminal web (Coolify), il bloquait le script transaction ouverte.
\pset pager off

CREATE TABLE IF NOT EXISTS matrix.taches_reunies (
  outil text NOT NULL CHECK (outil ~ '^[a-z]+$'),
  tache_id text NOT NULL CHECK (btrim(tache_id) <> ''),
  nature text NOT NULL CHECK (nature IN ('tache', 'approbation')),
  type text NOT NULL CHECK (btrim(type) <> ''),
  type_libelle text NOT NULL CHECK (btrim(type_libelle) <> ''),
  type_libelle_en text,
  objet_ref text,
  titre text NOT NULL CHECK (btrim(titre) <> ''),
  personne_id uuid NOT NULL,
  pour_le_compte_de uuid,
  etat text NOT NULL CHECK (etat IN ('a_faire', 'en_cours', 'en_attente', 'faite', 'annulee')),
  resultat text CHECK (resultat IN ('approuvee', 'refusee')),
  echeance date,
  priorite text NOT NULL CHECK (priorite IN ('normale', 'haute')),
  actions text[] NOT NULL CHECK (actions <@ ARRAY['ouvrir', 'commenter', 'approuver', 'refuser', 'demarrer', 'suspendre', 'reprendre', 'terminer']::text[]),
  decision_a_distance boolean NOT NULL,
  sensible boolean NOT NULL,
  projet text,
  site text,
  filiale text,
  lien text NOT NULL CHECK (lien ~ '^https?://'),
  version text NOT NULL CHECK (btrim(version) <> ''),
  cree_le timestamp with time zone,
  maj_le timestamp with time zone NOT NULL,
  CONSTRAINT taches_reunies_pkey PRIMARY KEY (outil, tache_id, personne_id),
  CONSTRAINT taches_reunies_resultat CHECK (resultat IS NULL OR (nature = 'approbation' AND etat = 'faite')),
  CONSTRAINT taches_reunies_sensible CHECK (NOT (sensible AND decision_a_distance))
);

CREATE TABLE IF NOT EXISTS matrix.taches_sources (
  outil text PRIMARY KEY CHECK (outil ~ '^[a-z]+$'),
  etat text NOT NULL CHECK (etat IN ('ok', 'absente', 'hors_contrat', 'illisible')),
  verifie_le timestamp with time zone NOT NULL DEFAULT now(),
  message text,
  nb_lignes integer NOT NULL DEFAULT 0 CHECK (nb_lignes >= 0),
  recopie_le timestamp with time zone,
  CONSTRAINT taches_sources_message CHECK ((etat = 'ok') = (message IS NULL))
);

-- Une ligne par outil du registre (OUTILS), « absente » jusqu'au premier passage de la recopie.
INSERT INTO matrix.taches_sources (outil, etat, message)
SELECT o, 'absente', 'pas encore lue par la recopie de Matrix'
FROM unnest(ARRAY['keystone', 'codex', 'cursus', 'vigie', 'arche', 'crucible', 'clavis', 'modulus', 'vector', 'ingenium']) AS o
ON CONFLICT (outil) DO NOTHING;

COMMENT ON TABLE matrix.taches_reunies IS 'Contrat taches-v1 (Norma 2.4) : lignes des <outil>.pub_taches recopiées par Matrix (outils/taches.mjs), une par tâche et par destinataire. Écrite seulement par la recopie.';
COMMENT ON TABLE matrix.taches_sources IS 'Contrat taches-v1 § 4 : état de chaque <outil>.pub_taches au dernier passage de la recopie de Matrix.';

-- Les vues : une seule table chacune, du schéma matrix. Mêmes colonnes et mêmes types que les vues de M-33.
CREATE OR REPLACE VIEW matrix.pub_taches WITH (security_barrier) AS
SELECT outil, tache_id, nature, type, type_libelle, type_libelle_en, objet_ref, titre, personne_id, pour_le_compte_de,
       etat, resultat, echeance, priorite, actions, decision_a_distance, sensible, projet, site, filiale, lien, version,
       cree_le, maj_le
FROM matrix.taches_reunies;

CREATE OR REPLACE VIEW matrix.pub_taches_sources WITH (security_barrier) AS
SELECT outil, etat, verifie_le, message, nb_lignes, recopie_le
FROM matrix.taches_sources;

COMMENT ON VIEW matrix.pub_taches IS 'Contrat taches-v1 (Norma 2.4, contrats/taches-v1.md) : tâches et approbations de la suite, recopiées des <outil>.pub_taches par Matrix toutes les quelques minutes (matrix.taches_reunies), une ligne par tâche et par destinataire. Chaque outil filtre par personne_id. Lecteurs : les <outil>_app, par un lien du registre.';
COMMENT ON VIEW matrix.pub_taches_sources IS 'Contrat taches-v1 § 4 : état de chaque <outil>.pub_taches (ok, absente, hors_contrat, illisible) au dernier passage de la recopie de Matrix, lignes tenues et dernière recopie réussie. Lecteurs : les <outil>_app, par un lien du registre.';
