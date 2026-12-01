# Requêtes inter-applications
Format d'une entrée :
## [YYYY-MM-DD] <app demandeuse> → <cette app> — <titre court>
- Statut : OUVERTE | ACCEPTÉE | REFUSÉE | FAITE
- Demande : (quoi)
- Justification : (pourquoi, impact sur l'app demandeuse)
- Détails techniques : (tables, champs, types, endpoints, exemples)
- Validé par Guillaume le : (date)

> Entrées recopiées le 22/10/2026 depuis les fichiers `docs/DEMANDES-MATRIX.md` d'Arche et de Crucible, rédigés avant
> l'ouverture de cette boîte aux lettres. Le détail technique complet reste dans ces fichiers.

## [2026-10-22] Arche → Matrix — M-1 · Rôle `arche_app`
- Statut : FAITE
- Demande : rôle de connexion `arche_app` (mot de passe `ARCHE_APP_PASSWORD`, SCRAM), accordé à `matrix_admin`, `CONNECT` sur `atrium`.
- Justification : Arche tourne sur PostgreSQL uniquement, sur le serveur commun.
- Détails techniques : `infra/postgres/init/01-base-et-roles.sql`. Fait dans Yhumiii27/Matrix#10.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Arche → Matrix — M-2 · Schéma `arche`
- Statut : FAITE
- Demande : schéma `arche` propriété de `arche_app`, `search_path` et délai d'inactivité en transaction.
- Justification : les tables d'Arche sont déclarées dans son schéma (`arche.table(…)`).
- Détails techniques : `init/02-schemas.sql`. Fait dans Yhumiii27/Matrix#10.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Arche → Matrix — M-3 · Droits de base et colonnes sensibles
- Statut : FAITE (avec un écart)
- Demande : `arche` / `arche_app` partout où les outils sont énumérés (droits par défaut, contraintes du schéma `droits`, `droits.verifier()`) ; colonnes sensibles `users.email`, `users.entra_object_id`, `signatures.ip_hash`.
- Justification : Matrix lit les tables d'Arche sans les données d'identité ni de sécurité.
- Détails techniques : `init/03-droits.sql`. Écart : `users.email` n'est pas protégée, parce que `arche.pub_capex` publie `sponsor_email` et `chef_projet_email` (une vue `pub_` ne peut pas lire une colonne sensible). La protéger demanderait une `pub_capex_v2` sans ces colonnes.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Arche → Matrix — M-4 · Fichier de partage `70-arche.sql`
- Statut : FAITE
- Demande : copie qualifiée des vues `pub_` d'Arche, rejouable.
- Justification : convention de partage (règle P-02 : l'outil crée ses vues, Matrix en garde la copie).
- Détails techniques : `partage/70-arche.sql` : `arche.pub_journal`, `arche.pub_capex`. `pub_besoins_machines` et `pub_rampup` viendront avec les livraisons d'Arche qui les créent.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Arche → Matrix — M-5 · Droits des lecteurs
- Statut : FAITE
- Demande : Arche lit les vues `pub_` de Keystone (projets, livrables, parc machines, puis les vues R-186 à R-191), de Codex (documents, révisions, validations, types) et de Matrix (pays, sites, organigramme) ; Keystone et Matrix lisent `arche.pub_capex`, `pub_besoins_machines`, `pub_rampup`, Matrix `arche.pub_journal`.
- Justification : liens d'Arche avec les projets de l'entreprise et les documents.
- Détails techniques : `partage/90-droits.sql`. Les vues pas encore publiées sont signalées sans erreur.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Arche → Matrix — M-6 · Journal unifié
- Statut : FAITE
- Demande : ajouter `arche.pub_journal` à `matrix.journal_unifie`.
- Justification : décision D18 (journaux consultés ensemble par Matrix).
- Détails techniques : `partage/95-matrix-journal-unifie.sql`.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Arche → Matrix — M-7 · Sauvegardes et vérifications
- Statut : FAITE
- Demande : schéma `arche` dans la sauvegarde ; cas d'essai d'`arche_app` dans le contrôle des droits.
- Justification : même niveau de garantie que les autres outils.
- Détails techniques : `sauvegarde/sauvegarder.sh` ; `verifier-droits.sql`, cas 160 à 165.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Arche → Matrix — M-8 · Déclaration des tables
- Statut : FAITE
- Demande : accepter `app: 'arche'` sur `/api/declarations` ; Arche dans le collecteur et le catalogue.
- Justification : Arche déclarera ses tables avec son connecteur Matrix.
- Détails techniques : `serveur.mjs`, `outils/collecteur.mjs`, `data/catalogue.json`.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Arche → Matrix — M-9 · Filiales dans le référentiel d'organisation
- Statut : FAITE
- Demande : zones, filiales (code à 3 lettres, pays, zone, devise) et leurs sites publiés par Matrix.
- Justification : Arche pilote les CAPEX par filiale ; la filiale est aussi le client des projets de l'entreprise dans Keystone.
- Détails techniques : décision D21 (option A, Matrix fait foi) : `matrix.zones`, `matrix.filiales`, `matrix.sites.filiale_code` ; vues `pub_zones`, `pub_filiales`, `pub_sites`. Listes encore vides, en attente de la liste réelle des filiales. Côté Arche, ses tables `zones`, `subsidiaries` et `sites` deviennent des miroirs.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Crucible → Matrix — M-1 · Rôle `crucible_app`
- Statut : FAITE
- Demande : rôle de connexion `crucible_app` (`CRUCIBLE_APP_PASSWORD`, SCRAM), accordé à `matrix_admin`, `CONNECT` sur `atrium`.
- Justification : Crucible tourne sur PostgreSQL uniquement, sur le serveur commun.
- Détails techniques : `init/01-base-et-roles.sql`. Fait dans Yhumiii27/Matrix#14.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Crucible → Matrix — M-2 · Schéma `crucible`
- Statut : FAITE
- Demande : schéma `crucible` propriété de `crucible_app`, `search_path` et délai d'inactivité en transaction.
- Justification : les tables de Crucible sont déclarées dans son schéma (`crucible.table(…)`).
- Détails techniques : `init/02-schemas.sql`. Fait dans Yhumiii27/Matrix#14.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Crucible → Matrix — M-3 · Droits de base et colonnes sensibles
- Statut : FAITE
- Demande : `crucible` / `crucible_app` partout où les outils sont énumérés ; colonnes sensibles `crucible.users.email` et `crucible.users.entra_object_id`.
- Justification : Matrix lit les tables de Crucible sans les données d'identité.
- Détails techniques : `init/03-droits.sql` ; les deux colonnes sont fermées à `matrix_lecture` ; cas 170 à 175 de `verifier-droits.sql`.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Crucible → Matrix — M-4 · Partage et droits des lecteurs
- Statut : FAITE
- Demande : fichier `partage/80-crucible.sql` ; Crucible lit `keystone.pub_projets` (puis les jalons), `cursus.pub_salaries`, `pub_titres`, `pub_titres_detenus` (puis `pub_absences`), `codex.pub_documents`, `pub_revisions_document`, `matrix.pub_sites`, `pub_organigramme` ; Keystone et Vigie lisent `crucible.pub_reservations` et `pub_moyens`.
- Justification : planifier les essais à partir des projets, des opérateurs habilités et des documents ; publier les réservations pour le planning des projets et la coactivité.
- Détails techniques : `partage/80-crucible.sql` (copie de `crucible.pub_journal`) et `partage/90-droits.sql`. Complété par Yhumiii27/Matrix#15 : `matrix.pub_filiales` (D21), `vigie.pub_controles` et `pub_suspensions_essais` (D23) accordées à `crucible_app`.
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Crucible → Matrix — M-5 · Journal unifié, déclaration et catalogue
- Statut : FAITE
- Demande : `crucible.pub_journal` dans le journal unifié ; application `crucible` acceptée par `/api/declarations`, le catalogue et le collecteur.
- Justification : décision D18 ; Crucible visible dans la bibliothèque et le graphe de Matrix.
- Détails techniques : `partage/95-matrix-journal-unifie.sql`, `serveur.mjs`, `outils/collecteur.mjs`, `data/catalogue.json` (11 tables), flux F22 à F27, doublons (D23 nouveau).
- Validé par Guillaume le : 2026-10-22

## [2026-10-22] Crucible → Matrix — M-6 · Sites du laboratoire 67 et du PDE, entité partenaire
- Statut : FAITE (04/11/2026, réponse de Guillaume, (reformulé, 27/11/2026) le laboratoire 67, le PDE et la filiale partenaire relèvent tous trois du code SMC ; SMC = Saint-Martin-de-Crau. Filiale `SMC` « Filiale partenaire » (FR, EUR) et site `smc` « Saint-Martin-de-Crau — Filiale partenaire (laboratoire 67, PDE) » rattaché à cette filiale, dans `data/referentiels.json` et l'amorçage de `partage/10-matrix-referentiels.sql` ; publiés par `matrix.pub_filiales` et `matrix.pub_sites`. Le laboratoire 67 et le PDE ne sont pas des sites mais des moyens d'essai de Crucible sur le site `smc`. Sur le serveur en service : rejouer `partage/10` en `matrix_app`, ou les saisir dans l'écran « Référentiels » si la liste des sites y a déjà été modifiée)
- Demande : ajouter au référentiel des sites de Matrix le site du laboratoire 67 et celui du PDE, s'ils ne sont pas Lyon, Le Havre ou Marseille ; ajouter la filiale partenaire à la liste des filiales (D21).
- Justification : `crucible.sites` et `crucible.entities` doivent reprendre les codes de Matrix (décisions D14 et D21) au lieu de tenir leur propre liste.
- Détails techniques : saisie dans l'écran « Référentiels » de Matrix (`data/referentiels.json`, tables `matrix.sites` et `matrix.filiales`). Il manque la localisation des deux sites (question P-1 de Crucible) et le code à 3 lettres de la filiale partenaire.
- Validé par Guillaume le : 2026-11-04

## [2026-10-22] Vigie → Matrix — Déclarer sensibles les colonnes de santé des maladies professionnelles
- Statut : FAITE
- Demande : ajouter à la liste des colonnes sensibles de Matrix les 6 colonnes de `vigie.events` créées par la migration 0010 de Vigie pour les maladies professionnelles (type d'événement `MP`) : `mp_table`, `mp_disease`, `mp_certificate_on`, `mp_informed_on`, `mp_questionnaire_received_on`, `mp_questionnaire_returned_on` ; puis rejouer `infra/postgres/init/03-droits.sql` et `infra/postgres/partage/90-droits.sql` et contrôler par `droits.verifier()`.
- Justification : ce sont des données de santé (Vigie : `HEALTH_LABELS` de `src/components/events/shared.ts`, réservées à l'animateur QHSE et à la direction). Une colonne absente de la liste est lisible par `matrix_lecture` dès sa création (`infra/postgres/README.md`, § colonnes sensibles) : sur tout serveur où Vigie a passé sa migration 0010, Matrix peut lire la maladie déclarée, le tableau de maladie professionnelle et les dates du certificat médical. Vigie ne peut pas s'en protéger seul (droits posés par Matrix) ; sa procédure de déploiement (`docs/EXPLOITATION.md` § 2) interdit de passer 0010 sur le serveur commun avant cette correction.
- Détails techniques :
  - `init/03-droits.sql`, bloc des colonnes sensibles de la convention (à la suite des colonnes santé des accidents du travail) :
    `('vigie', 'events', 'mp_table', 'Santé : tableau de maladie professionnelle', 'convention')`,
    `('vigie', 'events', 'mp_disease', 'Santé : maladie professionnelle déclarée', 'convention')`,
    `('vigie', 'events', 'mp_certificate_on', 'Santé : date du certificat médical initial (maladie professionnelle)', 'convention')`,
    `('vigie', 'events', 'mp_informed_on', 'Santé : date d''information par la CPAM (maladie professionnelle)', 'convention')`,
    `('vigie', 'events', 'mp_questionnaire_received_on', 'Santé : questionnaire employeur reçu le (maladie professionnelle)', 'convention')`,
    `('vigie', 'events', 'mp_questionnaire_returned_on', 'Santé : questionnaire employeur retourné le (maladie professionnelle)', 'convention')`.
  - Mêmes entrées dans `v_sensibles` de `partage/90-droits.sql`.
  - Documentation : « 10 colonnes de santé » devient 16 (`docs/architecture-postgres.md`, `docs/convergence-des-donnees.md`, README de `infra/postgres`).
  - Point lié, hors de cette demande (à arbitrer, avis du DPO) : la ligne entière d'une maladie professionnelle (victime, date, description) reste lisible tant que la protection est par colonne.
- Validé par Guillaume le : 2026-10-22
- Traitement (23/10/2026) : les 6 colonnes `mp_*` sont dans `droits.colonnes_sensibles` (convention) et dans le contrôle de `90-droits.sql` ; `matrix_lecture` refusé sur chacune (contrôle des droits : 168 cas conformes, dont 42 sur Vigie, le 23/10/2026). Au passage, la copie de `pub_journal` et `pub_hse_projet` dans `50-vigie.sql` reprend les filtres des migrations 0010 et 0013 de Vigie (journal et projets d'une maladie professionnelle exclus), qu'un rejeu aurait sinon défaits. Reste à arbitrer avec le DPO : la ligne entière d'une maladie professionnelle.


## [2026-10-22] Arche → Matrix — M-10 · Partager `arche.pub_besoins_machines` dans `70-arche.sql`
- Statut : FAITE
- Demande : ajouter à `partage/70-arche.sql` la copie qualifiée de la vue `arche.pub_besoins_machines`, créée par la migration `drizzle/0009_share_needs.sql` d'Arche (livraison 4, fusionnée le 22 oct. 2026).
- Justification : les droits de lecture sont déjà posés dans `90-droits.sql` (lecteurs `keystone_app`, `matrix_app`) mais la vue n'est pas dans le fichier de partage que Matrix rejoue : elle n'existe sur le serveur que tant qu'Arche l'a créée.
- Détails techniques : prérequis supplémentaire `to_regclass('arche.machine_needs')`. Définition (contrat v1, brouillons non publiés) :
  ```sql
  CREATE OR REPLACE VIEW "arche"."pub_besoins_machines" WITH (security_barrier) AS
  SELECT c.code || '/B' || lpad(n.number::text, 2, '0') AS besoin_ref, c.code AS capex_code,
         'B' || lpad(n.number::text, 2, '0') AS ligne, n.catalogue_code, n.catalogue_version, n.free_label AS libelle_libre,
         n.quantity AS quantite, n.options, n.target_capacity AS capacite_visee, n.capacity_unit AS unite_capacite,
         n.need_date AS date_besoin, si.name AS site, n.status AS statut, n.comment AS commentaire,
         n.submitted_at AS soumis_le, n.ordered_on AS commande_le, n.updated_at AS maj_le
  FROM "arche"."machine_needs" n JOIN "arche"."capex" c ON c.id = n.capex_id LEFT JOIN "arche"."sites" si ON si.id = c.site_id
  WHERE n.status <> 'draft';
  COMMENT ON VIEW "arche"."pub_besoins_machines" IS 'Contrat v1 : besoins machines soumis à l'entreprise (hors brouillons). Lecteurs : keystone_app, matrix_app.';
  ```
- Validé par Guillaume le : 2026-10-22
- Traitement (23/10/2026) : copie ajoutée à `70-arche.sql`, prérequis `arche.machine_needs` ; identique à la migration 0009 (vérifié le 23/10/2026).


## [2026-10-22] Arche → Matrix — M-11 · Coordonnées des sites dans `pub_sites`
- Statut : FAITE
- Demande : ajouter à `matrix.sites` deux colonnes `latitude` et `longitude` (numeric, degrés décimaux WGS 84, facultatives) et les publier **en fin de vue** `matrix.pub_sites` (après `filiale_code`).
- Justification : Arche ajoute une carte interactive des CAPEX (reprise de la carte des projets de Keystone). Depuis D21, les sites d'Arche sont un miroir de `matrix.pub_sites` : sans coordonnées publiées par Matrix, aucun CAPEX ne peut être placé sur la carte en production (en attendant, Arche garde des coordonnées de démonstration dans sa propre table).
- Détails techniques : `latitude numeric(9,6)` entre −90 et 90, `longitude numeric(9,6)` entre −180 et 180 (contrôles `CHECK`), nulles tant qu'elles ne sont pas saisies. Exemples : usine de Kénitra 34.261 / −6.580 ; site de Thiès 14.791 / −16.926. Arche lit `code`, `libelle`, `ville`, `pays_iso2`, `filiale_code`, `latitude`, `longitude`. Contrat D14 inchangé pour les lecteurs actuels (colonnes en fin de vue).
- Validé par Guillaume le : 2026-10-22
- Traitement (23/10/2026) : `matrix.sites.latitude` et `longitude` (`numeric(9,6)`, contrôles de bornes, saisies ensemble), en fin de `pub_sites` ; colonnes Latitude et Longitude dans l'écran « Référentiels » de Matrix (contrôlées aussi à l'enregistrement).


## [2026-10-22] Arche → Matrix — M-12 · Cadre géographique des zones dans `pub_zones`
- Statut : FAITE
- Demande : ajouter à `matrix.zones` le cadre de chaque zone, `ouest`, `nord`, `est`, `sud` (numeric, degrés), publié **en fin de vue** `matrix.pub_zones`.
- Justification : le bouton « Zone » de la carte d'Arche cadre la vue sur la zone sélectionnée, comme `ZONE_BOUNDS` dans Keystone. Sans ce cadre, Arche le calcule à partir des sites de la zone (moins net, aucun blocage).
- Détails techniques : quatre colonnes `numeric(6,2)` facultatives, `ouest < est`, `sud < nord`. Exemples : AFN −18 / 38 / 12 / 18 ; AFO −20 / 26 / 16 / 2 ; EUR −12 / 62 / 34 / 34.
- Validé par Guillaume le : 2026-10-22
- Traitement (23/10/2026) : `matrix.zones.ouest`, `nord`, `est`, `sud` (`numeric(6,2)`, les quatre ou aucune, `ouest < est`, `sud < nord`), en fin de `pub_zones` ; colonnes dans l'écran « Référentiels ».


## [2026-10-22] Vigie → Matrix — Droit de lecture de `vigie.pub_controles` pour Crucible et copie de la vue
- Statut : FAITE
- Demande : (1) accorder la lecture de la nouvelle vue `vigie.pub_controles` au lecteur `crucible_app` dans `infra/postgres/partage/90-droits.sql` (même forme que les autres vues `pub_` de Vigie, contrôle compris dans `droits.verifier()`), puis rejouer le script ; (2) ajouter la définition de la vue et son `COMMENT`, à l'identique de la migration 0014 de Vigie (`drizzle/0014_controls_share.sql`), à la copie de contrôle `infra/postgres/partage/50-vigie.sql`.
- Justification : réponse de Vigie à la demande de Crucible (« Publier les contrôles périodiques avec un code d'équipement commun », `REQUESTS.md` de Vigie, faite le 22/10/2026). Crucible bloque la réservation d'un moyen d'essai dont un contrôle réglementaire arrive à échéance ; sans ce droit, la vue existe dans Vigie mais Crucible ne peut pas la lire et continue de ressaisir les contrôles (risque d'un moyen réservable alors que son contrôle est échu). Sans la copie, un rejeu de `50-vigie.sql` n'efface pas la vue mais la copie de contrôle reste incomplète.
- Détails techniques : vue `vigie.pub_controles` (`WITH (security_barrier)`, contrat Crucible v1, colonnes ajoutées en fin seulement) : `vigie_ref` (text), `site_code` (text, `site_id` de Vigie, écart É8 de format avec `matrix.sites.code` connu), `equipement` (text), `equipement_code` (text, `controls.equipment_code`), `type_controle` (text), `organisme` (text), `periodicite_mois` (integer), `dernier_le` (date), `prochain_le` (date), `reserves` (text), `archive` (boolean), `maj_le` (timestamptz). Ni personne ni donnée de santé ; `controls.equipment_code` n'est pas une colonne sensible (rien à ajouter à `droits.colonnes_sensibles`). Lecteurs : `crucible_app` (et `matrix_app` si Matrix publie ses vues `pub_` à son journal ou catalogue, à son choix).
- Validé par Guillaume le : 2026-10-22
- Traitement (23/10/2026) : droit de `crucible_app` posé depuis Yhumiii27/Matrix#15 ; copie de la vue ajoutée à `50-vigie.sql`, prérequis `controls.equipment_code` ; identique à la migration 0014 (vérifié le 23/10/2026).


## [2026-10-22] Crucible → Matrix — M-7 · Copie de pub_moyens et pub_reservations dans partage/80-crucible.sql
- Statut : FAITE
- Demande : recopier à l'identique dans `infra/postgres/partage/80-crucible.sql` les deux vues créées par la migration `drizzle/0005_share_resources.sql` de Crucible (livraison 3, fusionnée dans Yhumiii27/Crucible#5) : `crucible.pub_moyens` et `crucible.pub_reservations`, avec leurs commentaires ; compléter le prérequis du fichier (`to_regclass('crucible.bookings')`, migrations 0000 à 0005). Aucun nouveau droit : `90-droits.sql` accorde déjà ces deux vues à `keystone_app`, `vigie_app` et `matrix_app`.
- Justification : règle P-02 de Matrix (le fichier de partage recrée à l'identique les vues `pub_` de chaque outil). Sans la copie, les vues existent quand même sur le serveur (la migration de Crucible les crée), mais `80-crucible.sql` ne les connaît pas : un rejeu ou un contrôle du partage les ignore.
- Détails techniques : `pub_moyens` (`code`, `nom`, `nature`, `installation_code`, `installation`, `site_code`, `entite_exploitante`, `capacite`, `granularite`, `etat`, `maj_le`) ; `pub_reservations` (`ref`, `moyen_code`, `installation_code`, `site_code`, `entite_code`, `projet_code`, `projet_keystone`, `objet`, `confidentiel`, `statut`, `debut`, `fin`, `debut_reel`, `fin_reel`, `maj_le`) — réservations confirmées, en cours ou terminées ; projet, projet Keystone et objet nuls pour un projet confidentiel (décision S-7 de Crucible). Les deux vues `WITH (security_barrier)`, propriétaire `crucible_app`, aucune colonne sensible, aucune dépendance hors du schéma `crucible`. Source exacte : `drizzle/0005_share_resources.sql` du dépôt Crucible.
- Validé par Guillaume le : 2026-10-22
- Traitement (23/10/2026) : copie ajoutée à `80-crucible.sql`, prérequis `crucible.bookings` ; identique à la migration 0005 (vérifié le 23/10/2026).


## [2026-10-23] Crucible → Matrix — M-8 · Copie de pub_occupation_hebdo dans partage/80-crucible.sql
- Statut : FAITE
- Demande : recopier à l'identique dans `infra/postgres/partage/80-crucible.sql` la vue `crucible.pub_occupation_hebdo` créée par la migration `drizzle/0009_share_weekly.sql` de Crucible (livraison 5, fusionnée dans Yhumiii27/Crucible#8), avec son commentaire ; compléter le prérequis du fichier (`to_regclass('crucible.weekly_snapshots')`, migrations 0000 à 0009) ; accorder `SELECT` sur la vue à `matrix_app` dans `partage/90-droits.sql`.
- Justification : règle P-02 de Matrix (le fichier de partage recrée à l'identique les vues `pub_` de chaque outil) ; Matrix lit l'historique hebdomadaire d'occupation des moyens d'essais (dont le PDE, ≈ 3 M€ occupé à ≈ 30 %), décision X-4 de Crucible. Sans la copie et le droit, la vue existe sur le serveur (la migration de Crucible la crée) mais Matrix ne peut pas la lire et un rejeu du partage l'ignore.
- Détails techniques : une ligne par semaine terminée et par moyen, calculée une seule fois puis jamais recalculée. Taux en % des heures ouvertes nettes (décision P-5), nul sans heures ouvertes. Aucune colonne sensible, aucune dépendance hors du schéma `crucible`. Définition (contrat v1) :
  ```sql
  CREATE OR REPLACE VIEW "crucible"."pub_occupation_hebdo" WITH (security_barrier) AS
  SELECT s.monday AS semaine, r.code AS moyen_code, r.facility_code AS installation_code,
         s.net_open_hours AS heures_ouvertes_nettes, s.booked_hours AS heures_reservees, s.realised_hours AS heures_realisees,
         s.realised_with_prep_hours AS heures_realisees_preparation, s.blocked_hours AS heures_bloquees,
         s.no_shows AS reservations_non_tenues,
         CASE WHEN s.net_open_hours > 0 THEN round((100 * s.realised_with_prep_hours / s.net_open_hours)::numeric, 1) END AS taux_realise_pct,
         s.computed_at AS maj_le
  FROM "crucible"."weekly_snapshots" s JOIN "crucible"."resources" r ON r.id = s.resource_id;
  COMMENT ON VIEW "crucible"."pub_occupation_hebdo" IS 'Contrat v1 : occupation hebdomadaire par moyen (instantanés X-4). Lecteurs : matrix_app.';
  ```
- Validé par Guillaume le : 2026-10-23
- Traitement (23/10/2026) : copie ajoutée à `80-crucible.sql`, prérequis `crucible.weekly_snapshots`, lecture accordée à `matrix_app` dans `90-droits.sql` ; identique à la migration 0009 (vérifié le 23/10/2026).


## [2026-10-23] Arche → Matrix — M-13 · Partager `arche.pub_rampup` et `arche.pub_rex_v2`, réunir le REX (D22)
- Statut : FAITE
- Demande : (1) déclarer dans `infra/postgres/partage/70-arche.sql` les vues publiées par Arche en livraison 6 (annoncées « à venir » en ligne 7) : `arche.pub_rampup` (lecteurs `keystone_app`, `matrix_app`) et `arche.pub_rex_v2` (lecteur `matrix_app`) ; (2) accorder `arche.pub_rampup` (`keystone_app`, `matrix_app`) et `arche.pub_rex_v2` (`matrix_app`) dans `90-droits.sql` ; (3) réunir `arche.pub_rex_v2` et `keystone.pub_rex` dans la vue commune de Matrix (`UNION ALL`, sur le modèle du journal unifié D18).
- Justification : les vues existent dans Arche (migrations `0014_share_rampup_rex` et `0016_share_rex_v2`) ; seul Matrix accorde leur lecture sur le serveur commun. Arche a adopté le contrat commun du REX demandé par Matrix (« Matrix → Arche — Aligner arche.pub_rex sur le contrat commun du REX (D22) », FAITE) dans une nouvelle vue `pub_rex_v2`, une vue `pub_` ne changeant jamais en place ; `arche.pub_rex` (v1, proposition à 9 colonnes) reste en place mais n'est plus à lire. Sans cela, Keystone ne peut pas lire la montée en puissance de son parc installé (sa demande K-09) et le REX groupe reste en deux registres séparés ; Arche fonctionne sans (ses vues restent non lues).
- Détails techniques : `arche.pub_rampup` (`WITH (security_barrier)`, une ligne par machine d'une ligne de production en MES) : `machine_numero`, `capex_code`, `ligne_production`, `debut_mes_le` (date), `capacite_nominale` (numeric, par jour), `unite_capacite`, `capacite_atteinte_pct`, `trs_reception_pct`, `rebuts_reception_pct` (numeric), `trente_jours_le` (date), `statut` (`en_cours` / `atteint` / `hors_delai`), `maj_le` (timestamptz). `arche.pub_rex_v2` (`WITH (security_barrier)`, entrées publiées seulement), contrat commun de Matrix : `ref_source` (`'rex_entries:' || id`), `outil` (`'arche'`), `projet_code` (null), `capex_code`, `numero` (`REX-nn`), `categorie`, `titre`, `constat`, `impact` (null), `recommandation` (facultative), `portee` (null), `statut` (`'publie'`), `auteur`, `cree_le` et `maj_le` (timestamptz) ; colonne propre à Arche en fin de vue : `phase`. Aucune colonne sensible (l'auteur est un nom affiché, comme dans `pub_journal`). Définitions : `drizzle/0014_share_rampup_rex.sql` et `drizzle/0016_share_rex_v2.sql` d'Arche ; contrats : `docs/CONTRATS.md` §3 d'Arche.
- Validé par Guillaume le : 2026-10-23
- Traitement (23/10/2026) : `pub_rampup`, `pub_rex` (v1) et `pub_rex_v2` copiées dans `70-arche.sql` (prérequis `production_lines` et `rex_entries`, migrations 0000 à 0016), identiques aux migrations 0014 et 0016 ; `pub_rex_v2` accordée à `matrix_app` dans `90-droits.sql` (`pub_rampup` l'était déjà à `keystone_app` et `matrix_app`) ; nouvelle vue `matrix.rex_unifie` (`partage/96-matrix-rex-unifie.sql`), qui réunit `arche.pub_rex_v2` et, dès sa publication, `keystone.pub_rex`.


## [2026-10-23] Keystone → Matrix — Recopier dans `30-keystone.sql` les vues de partage des migrations 0037 et 0038
- Statut : FAITE (25/10/2026, `30-keystone.sql` : 5 vues ajoutées, colonnes en fin de `pub_projets` et `pub_livrables`, prérequis de 0037 contrôlés en tête de fichier comme ceux de 0034 (le fichier ne crée ni colonne ni table) ; `pub_parc_machines` de 0040 recopiée avec, sans quoi le fichier échouait encore ; vues identiques à celles des migrations, PostgreSQL 16 neuf)
- Demande : mettre à jour `infra/postgres/partage/30-keystone.sql` (copie qualifiée `keystone.` des vues `pub_` de Keystone) avec les définitions de la migration Keystone `drizzle/0038_share_followup.sql` : nouvelles vues `pub_jalons` (demande Crucible), `pub_jalons_projets`, `pub_avancement_projets`, `pub_avenants`, `pub_reserves` (demandes Arche K-04), et nouvelles définitions de `pub_projets` (+ `capex_code`, `besoin_ref` en fin) et `pub_livrables` (+ `type`, `accepte_le`, `maj_le` en fin) ; ajouter en tête les prérequis de `drizzle/0037_share_followup_columns.sql` (colonnes `projects.capex_code`, `projects.besoin_ref` et leurs contraintes de forme, `milestones.updated_at`, table `share_project_progress`) ; passer l'en-tête de 12 à 17 vues.
- Justification : Keystone a publié ces vues le 23/10/2026 (PR Keystone #26, fusionnée) pour Arche et Crucible ; les droits de lecture sont déjà prévus dans `90-droits.sql`. Sans la recopie, rejouer la version actuelle de `30-keystone.sql` sur le serveur échoue (« cannot drop columns from view » sur `pub_projets` et `pub_livrables`, qui ont désormais des colonnes de plus) et la copie de référence de Matrix ne décrit plus les vues réelles.
- Détails techniques : source de vérité = dépôt Keystone, `drizzle/0037_share_followup_columns.sql` et `drizzle/0038_share_followup.sql` (noms non qualifiés, `WITH (security_barrier)`, `COMMENT ON VIEW`), contrat colonne par colonne dans `src/server/db/share-contracts.ts` et `docs/delivery-9/notes-share-views.md` (§ 3 correspondance des jalons, § 6 ce que Matrix doit faire). `pub_avancement_projets` ne publie aucun coût interne, taux, CPI, EAC ni marge (AC-2). Une migration suivante de Keystone ajoutera en fin de `pub_parc_machines` les colonnes `type_machine_code`, `livree_le`, `maj_le` (demande Arche K-07) : une entrée séparée suivra à sa fusion.
- Validé par Guillaume le : 2026-10-23

## [2026-10-24] Keystone → Matrix — Recopier dans `30-keystone.sql` la vue `pub_catalogue_machines` (migrations 0045 et 0046)
- Statut : FAITE (25/10/2026, vue et commentaire recopiés ; table, colonne et déclencheur `machine_catalogue_entries_frozen` contrôlés en tête de fichier, sans les recréer ; droit déjà dans 90, contrôlé par `droits.verifier()` ; en-tête à 18 vues)
- Demande : ajouter à `infra/postgres/partage/30-keystone.sql` (copie qualifiée `keystone.` des vues `pub_` de Keystone) la nouvelle vue `keystone.pub_catalogue_machines` et son `COMMENT`, à l'identique de la migration Keystone `drizzle/0046_catalogue_share.sql`, précédée de ses prérequis de `drizzle/0045_machine_catalogue.sql` (table `machine_catalogue_entries`, colonne `project_equipments.catalogue_code`) et du déclencheur `machine_catalogue_entries_frozen` de 0046 ; passer l'en-tête de 17 à 18 vues. Le droit de lecture est déjà prévu dans `90-droits.sql` (`keystone.pub_catalogue_machines` → `arche_app`, `matrix_app`) : rien à y changer, sinon vérifier que `droits.verifier()` le contrôle.
- Justification : réponse de Keystone à la demande K-01 d'Arche (catalogue machines de l'entreprise, R-186). Arche fait choisir les machines de ses besoins dans ce catalogue et garde la version choisie. Sans la recopie, la copie de référence de Matrix ne décrit plus les vues réelles de Keystone (la vue existe sur le serveur dès la migration de Keystone).
- Détails techniques : source de vérité = dépôt Keystone, `drizzle/0045_machine_catalogue.sql`, `drizzle/0046_catalogue_share.sql`, contrat dans `src/server/db/share-contracts.ts` et `docs/delivery-9/notes-r186-catalogue.md`. Vue `WITH (security_barrier)`, une ligne par fiche et version publiée ou retirée (jamais les brouillons) : `code` text, `version` integer, `type_code` text, `type_libelle` text, `variante` text, `libelle` text, `description` text, `options` jsonb `[{code, libelle, prix_indicatif_keur}]`, `capacite_nominale` numeric, `unite_capacite` text, `prix_indicatif_keur` numeric, `delai_type_semaines` integer, `statut` text (`publie` / `retire`), `maj_le` timestamptz (index sur `machine_catalogue_entries.updated_at`, K-11). Ni personne ni coût interne.
- Validé par Guillaume le : 2026-10-24

## [2026-10-24] Codex → Matrix — Recopier et accorder la vue `codex.pub_programmes_recherche` (migration 0002)
- Statut : FAITE (25/10/2026, vue recopiée dans `40-codex.sql`, lecture accordée à `crucible_app` et `matrix_app` dans `90-droits.sql`)
- Demande : (1) ajouter à `infra/postgres/partage/40-codex.sql` (copie qualifiée `codex.` des vues `pub_` de Codex) la nouvelle vue `codex.pub_programmes_recherche` et son `COMMENT`, à l'identique de la migration Codex `drizzle/0002_pub_programmes_recherche.sql` ; passer l'en-tête de 7 à 8 vues ; (2) accorder sa lecture dans `partage/90-droits.sql` : `('codex.pub_programmes_recherche', ARRAY['crucible_app', 'matrix_app'])`.
- Justification : demande CX-2 de Crucible (`docs/DEMANDES-CODEX.md` de son dépôt) : relier ses projets d'essais aux programmes de recherche de Codex. Codex publie la vue (PR Codex « Vue pub_programmes_recherche pour Crucible ») ; seul le socle accorde la lecture entre schémas. Sans cela, la vue existe sur le serveur mais Crucible ne peut pas la lire (saisie libre des codes de programme), et un rejeu de `40-codex.sql` après une restauration ne la recrée pas.
- Détails techniques : vue `WITH (security_barrier)`, une ligne par programme, clos compris : `code` text (`research_programs.code`, la valeur de `documents.program_code`), `libelle` text, `responsable_matricule` text (`users.matricule` du responsable, nul s'il n'en a pas, D01), `actif` boolean. Définition : `codex.research_programs` jointe à `codex.users` sur `manager_id`. Aucune colonne sensible, aucune donnée d'un autre schéma. Source de vérité : dépôt Codex, `drizzle/0002_pub_programmes_recherche.sql` ; contrat figé par `tests/integration/partage.test.ts`.
- Validé par Guillaume le : 2026-10-24

## [2026-10-24] Keystone → Matrix — Recopier dans `30-keystone.sql` la vue `pub_reponses_besoins` (migrations 0049 et 0050)
- Statut : FAITE (25/10/2026, vue et commentaire recopiés ; table `need_answers` et index `need_answers_updated_at_idx` contrôlés en tête de fichier, sans les recréer ; droits déjà dans 90)
- Demande : ajouter à `infra/postgres/partage/30-keystone.sql` la nouvelle vue `keystone.pub_reponses_besoins` et son `COMMENT`, à l'identique de la migration Keystone `drizzle/0050_capex_needs_share.sql`, précédée de ses prérequis de `drizzle/0049_capex_needs.sql` (tables `capex_mirror`, `capex_needs`, `capex_sync_runs`, `need_answers`, index `need_answers_updated_at_idx`) ; passer l'en-tête de 18 à 19 vues. Les droits sont déjà prévus dans `90-droits.sql` (`keystone.pub_reponses_besoins` → `arche_app`, `matrix_app` ; `arche.pub_capex` et `arche.pub_besoins_machines` → `keystone_app`) : rien à y changer, sinon vérifier que `droits.verifier()` contrôle ces trois lignes.
- Justification : réponse de Keystone aux demandes K-02 et K-10 d'Arche (R-187). Arche lit cette vue pour les réponses chiffrées de l'entreprise à ses besoins machines (classe d'estimation, fourchette, offre ferme, projet créé à la commande) et en tire son critère G2 « offre ferme de l'entreprise pour chaque besoin soumis » ; Keystone lit `arche.pub_capex` et `arche.pub_besoins_machines` (lecture directe sur le serveur commun) pour sa corbeille « Besoins machines des filiales ». Sans la recopie, la copie de référence de Matrix ne décrit plus les vues réelles de Keystone ; sans les droits, la corbeille reste vide en production ou Arche ne voit pas les réponses.
- Détails techniques : source de vérité = dépôt Keystone, `drizzle/0049_capex_needs.sql`, `drizzle/0050_capex_needs_share.sql`, contrat dans `src/server/db/share-contracts.ts` et `docs/delivery-9/notes-r187-capex-needs.md`. Vue `WITH (security_barrier)`, une ligne par réponse (la plus récente fait foi) : `besoin_ref` text, `capex_code` text, `numero` text, `nature` text (`qualification` / `indicatif` / `devis` / `offre_ferme`), `qualification` text (`faisable` / `a_etudier` / `refuse`), `motif` text, `classe_estimation` text (`E50` / `E30` / `E10`), `montant_central_keur`, `montant_bas_keur`, `montant_haut_keur` numeric, `delai_semaines` integer, `valide_jusqu_au` date, `document_ref` text, `projet_code` text, `statut` text (`en_cours` / `remise` / `acceptee` / `caduque`), `repondu_le` timestamptz, `maj_le` timestamptz. Aucun coût interne ni donnée personnelle.
- Validé par Guillaume le : 2026-10-24

## [2026-10-25] Keystone → Matrix — Recopier dans `30-keystone.sql` les vues `pub_projets`, `pub_clients` et `pub_rex` (migrations 0051 à 0054)
- Statut : FAITE (25/10/2026, `pub_projets` et `pub_clients` complétées en fin de vue, `pub_rex` recopiée ; `clients.is_internal`, `subsidiary_code`, `lessons_learned` et l'index `lessons_learned_updated_at_idx` contrôlés ; en-tête à 20 vues ; 96 vérifié : `keystone.pub_rex` conforme au contrat commun. Restent au serveur : rejouer 90 et 96. La saisie de la liste réelle des filiales dans `matrix.filiales` attend la liste du propriétaire)
- Demande : mettre à jour `infra/postgres/partage/30-keystone.sql` à l'identique des migrations Keystone : (1) nouvelle définition de `pub_projets` (`drizzle/0052_internal_client_share.sql`, colonnes `client_interne` et `filiale_code` ajoutées en fin) ; (2) nouvelle définition de `pub_clients` (`drizzle/0054_matrix_rex_clients_share.sql`, colonne `filiale_code` ajoutée en fin) ; (3) nouvelle vue `pub_rex` (même migration, réponse à la demande D22 de Matrix) ; ajouter à son contrôle des prérequis `clients.is_internal`, `clients.subsidiary_code` (`drizzle/0051_internal_clients.sql`), `lessons_learned` et l'index `lessons_learned_updated_at_idx` (`drizzle/0053_matrix_subsidiaries.sql`) ; passer l'en-tête à 20 vues ; puis rejouer `90-droits.sql` et `96-matrix-rex-unifie.sql`. Matrix peut aussi saisir la liste réelle de ses filiales dans `matrix.pub_filiales` : Keystone la lit désormais pour ses clients filiales (demande D21).
- Justification : réponses de Keystone aux demandes D21 et D22 de Matrix et à la demande K-05 d'Arche (client interne, R-190). Sans la recopie, rejouer la version actuelle de `30-keystone.sql` sur le serveur échoue (« cannot drop columns from view » sur `pub_projets` et `pub_clients`, qui ont des colonnes de plus), la vue commune du REX ne contient pas le REX de Keystone, et la copie de référence de Matrix ne décrit plus les vues réelles.
- Détails techniques : source de vérité = dépôt Keystone, migrations 0051 à 0054, contrat colonne par colonne dans `src/server/db/share-contracts.ts`, notes `docs/delivery-9/notes-r190-internal-client.md` et `docs/delivery-9/notes-matrix-d21-d22.md` (§ 8). `pub_projets` : `client_interne` boolean (jamais nul), `filiale_code` text ; `pub_clients` : `filiale_code` text (null pour un client externe) ; `pub_rex` : les 15 colonnes du contrat commun (`ref_source`, `outil`, `projet_code`, `capex_code`, `numero`, `categorie`, `titre`, `constat`, `impact`, `recommandation`, `portee`, `statut`, `auteur`, `cree_le`, `maj_le`), leçons validées ou appliquées seulement, lecteur `matrix_app`. Toutes les vues `WITH (security_barrier)`, colonnes ajoutées en fin seulement.
- Validé par Guillaume le : 2026-10-25

## [2026-10-25] Keystone → Matrix — Recopier dans `30-keystone.sql` la nouvelle définition de `pub_jalons_projets` (migrations 0055 à 0057)
- Statut : FAITE (29/10/2026, définition recopiée à l'identique de la dernière migration qui la touche, `0064_shipments_share` (après `0057`) : les jalons expedition et arrivee_site suivent aussi les expéditions ; `milestones.capex_milestone_code` contrôlée en tête de fichier. Avec elle : `pub_pack_ingenierie` (0060) et `pub_expeditions` (0064), cette dernière accordée à `arche_app` et `matrix_app` dans 90)
- Demande : mettre à jour la définition de `keystone.pub_jalons_projets` dans `infra/postgres/partage/30-keystone.sql` à l'identique de la migration Keystone `drizzle/0057_capex_milestone_share.sql` (mêmes 6 colonnes, même ordre, mêmes types ; seule la façon de calculer `reference_le`, `prevu_le` et `reel_le` change) et ajouter à son contrôle des prérequis la colonne `milestones.capex_milestone_code` (`drizzle/0055_capex_milestone_code.sql`).
- Justification : réponse de Keystone à la demande K-04 d'Arche (R-189) : `reference_le`, la date du jalon dans la BL1 du projet, n'était jamais renseignée ; Arche s'en sert pour mesurer le glissement des jalons des projets de l'entreprise (critères K3 et G3). Sans la recopie, un rejeu de la version actuelle de `30-keystone.sql` réécrirait silencieusement l'ancienne définition (aucune erreur, colonnes identiques) et `reference_le` redeviendrait nulle.
- Détails techniques : source de vérité = dépôt Keystone, migrations 0055 à 0057, notes `docs/delivery-9/notes-r189-reference-dates.md`. Code de jalon CAPEX porté par `milestones.capex_milestone_code` (8 codes : `commande`, `fin_etudes`, `fat`, `expedition`, `arrivee_site`, `sat`, `pv_reception`, `fin_garantie`) ; `reference_le` = fin de l'activité du jalon dans l'instantané BL1 (`baseline_activities`), sinon position de référence du jalon ; nulle sans BL1 approuvée. Vue `WITH (security_barrier)`, lecteur `arche_app` (droit déjà prévu).
- Validé par Guillaume le : 2026-10-25

## [2026-10-31] Arche → Matrix — M-14 · Rôle de lecture `bi_reader` pour Power BI (AR-042)
- Statut : ACCEPTÉE (02/11/2026, à la demande de Guillaume dans la session de Matrix. Fait : rôle `bi_reader` dans le socle (`init/01` à `03` : connexion si `BI_READER_PASSWORD` est fourni, transactions en lecture seule, requête bornée à 2 minutes, aucun héritage) ; lecteur admis par le registre des liens, `90-droits.sql` et `droits.verifier()` (rien d'autre que `SELECT` sur les vues `pub_` accordées, `USAGE` seulement là où il lit) ; liens vers `arche.pub_capex`, `pub_besoins_machines`, `pub_rampup`, `pub_rex_v2` et `pub_journal` préparés dans `data/publications-depot.json` et décidés dans l'écran « Publications » (pas `arche.pub_rex`). Reste : exposer le serveur à Power BI en TLS (question P-06, configuration du serveur) et ranger `BI_READER_PASSWORD` dans le coffre de la DSI ; la demande passera à FAITE une fois les liens autorisés sur le serveur en service)
- Demande : (1) créer un rôle de connexion `bi_reader` (LOGIN, SCRAM, mot de passe dans le coffre de la DSI, `CONNECT` sur `atrium`, `default_transaction_read_only = on`, délai de requête borné) ; (2) lui accorder `USAGE` sur les schémas des outils et `SELECT` sur leurs **seules vues `pub_`**, aucune table, aucune séquence, aucune colonne sensible : pour Arche `arche.pub_capex`, `arche.pub_besoins_machines`, `arche.pub_rampup`, `arche.pub_rex_v2` et `arche.pub_journal` (pas `arche.pub_rex`, v1 conservée mais à ne plus lire) ; les vues des autres outils selon ce que Matrix et leurs responsables retiennent ; (3) faire accepter ce lecteur par `droits.verifier()` et `90-droits.sql` (lecteur des vues `pub_` seulement), avec ses cas d'essai dans `verifier-droits.sql`.
- Justification : AR-042 (exports et décisionnel, livraison 7 d'Arche) : le contrôle de gestion du groupe veut ses tableaux Power BI sur les données des CAPEX. Les vues `pub_` sont déjà les contrats publiés (colonnes jamais retirées ni renommées) ; un lecteur dédié évite de prêter `matrix_app` ou un rôle d'outil à Power BI et laisse les tables hors de portée. Sans ce rôle, Power BI passe par l'API métier d'Arche (`docs/API.md` §7, clé de client d'API) : cela fonctionne, mais outil par outil et sans requête SQL directe.
- Détails techniques : Power BI se connecte avec son connecteur PostgreSQL (TLS) ; lecture seule, aucune écriture attendue. Contrats des vues d'Arche : `docs/CONTRATS.md` d'Arche ; définitions : migrations `0014_share_rampup_rex`, `0016_share_rex_v2` et suivantes, copies dans `partage/70-arche.sql` (les vues de M-13 doivent y être d'abord). Un rôle membre de `matrix_lecture` ne convient pas : ce groupe lit aussi les tables. Fiche côté Arche : `docs/DEMANDES-MATRIX.md` § M-14.
- Validé par Guillaume le : 2026-10-31

## [2026-11-01] Arche → Matrix — M-15 · Publication `vigie.pub_etudes_securite` et lien de lecture d'`arche_app` (AR-033)
- Statut : ACCEPTÉE (01/11/2026 ; 02/11/2026 : traitée par l'écran « Publications » plutôt que par la convention de `90-droits.sql`. (1) la publication `vigie.pub_etudes_securite` figure dans `data/publications-depot.json` comme « attendue », avec son contrat (`data/contrats/vigie.pub_etudes_securite.json`) ; sa définition s'écrira dans l'écran quand Vigie tiendra les études (VG-01 à VG-05). (2) le lien `arche_app` → `vigie.pub_etudes_securite` est préparé dans le même dépôt : demande inscrite au registre depuis l'écran tant que la vue n'existe pas, autorisée dès qu'elle existe. La demande passera alors à FAITE)
- Demande : (1) une fois les études de sécurité des procédés tenues dans Vigie (demande VG-01 à VG-05 d'Arche à Vigie, déposée le 1er nov. 2026 dans le `REQUESTS.md` de Vigie), définir dans Matrix (décision M-18, écran « Publications ») la publication `vigie.pub_etudes_securite` sur les tables de Vigie, avec le contrat ci-dessous ; (2) autoriser le lien `arche_app` → `vigie.pub_etudes_securite`, nature `lecture` (registre `matrix.liens`).
- Justification : la méthode DIG-PRODI bloque les jalons G1, G2, K3 et G3 d'un CAPEX par les jalons de sécurité HS 2, HS 3, HS 4, PSSR et HS 6. Le responsable produit a décidé le 1er nov. 2026 (AR-033, réponse à AC-3) que les études sont tenues dans Vigie. Arche lit déjà cette publication quand elle existe (connecteur Vigie, mode `ARCHE_VIGIE=views`, Yhumiii27/Arche#43) : un jalon qui a des études dans Vigie en prend le statut, et une recommandation en retard lève une alerte sur le CAPEX. Sans la publication et le lien, les jalons restent déclarés à la main dans Arche par la SSE groupe.
- Détails techniques : une ligne par étude ; aucune donnée de santé ; contrat (colonnes jamais supprimées ni renommées, ajouts en fin), dans cet ordre : `etude_ref` (text, clé), `capex_code` (text), `projet_code` (text), `jalon` (text : `HS2`, `HS3`, `HS4`, `PSSR`, `HS6`), `type` (text : `hazid`, `hazop`, `amdec`, `controle_chantier`, `pssr`, `rspdi`, `aspd`), `statut` (text : `planifiee`, `realisee`, `validee`, `annulee`), `seance_le` (date), `conclue_le` (date), `conclusion` (text : `favorable`, `reserves`, `defavorable`, ou null), `animateur` (text, nom affiché), `rapport_ref` (text, référence Codex), `recommandations`, `recommandations_ouvertes`, `recommandations_en_retard`, `reserves_bloquantes` (integer), `lien` (text, lien profond vers l'étude dans Vigie), `maj_le` (timestamptz). Arche lit la vue avec `to_jsonb` (types indifférents) et ne lit rien d'autre de Vigie. Lecteur suivant possible : `keystone_app` (son R-192, « PSSR obtenu »). Contrat détaillé : `docs/CONTRATS.md` §2.5 du dépôt Arche.
- Validé par Guillaume le : 2026-11-01

## [2026-11-01] Keystone → Matrix — Lecture Power BI des vues de Keystone (M-14) et recopie de `pub_projets` (colonne `categorie`, migrations 0070-0071)
- Statut : ACCEPTÉE (01/11/2026 ; 02/11/2026 : traitée par l'écran « Publications ». (2) `keystone.pub_projets` avec `categorie` est préparée dans `data/publications-depot.json` (définition identique à `0071_project_category_share`) et s'enregistre au registre des publications depuis l'écran ; plus de copie dans `30-keystone.sql` (lot M17-3), qui contrôle toujours `projects.category`. (1) les liens `bi_reader` vers les 9 vues demandées sont préparés dans le même dépôt et s'autorisent depuis l'écran (rôle `bi_reader` créé, demande M-14 d'Arche). La demande passera à FAITE une fois les liens autorisés sur le serveur en service)
- Demande : (1) dans la demande M-14 d'Arche (rôle de lecture `bi_reader` pour Power BI), accorder aussi à `bi_reader` le `SELECT` sur ces vues de Keystone, et rien d'autre du schéma `keystone` : `keystone.pub_projets`, `keystone.pub_avancement_projets`, `keystone.pub_jalons_projets`, `keystone.pub_avenants`, `keystone.pub_reserves`, `keystone.pub_livrables`, `keystone.pub_catalogue_machines`, `keystone.pub_reponses_besoins`, `keystone.pub_expeditions` (et `USAGE` sur le schéma `keystone`), contrôlés par `droits.verifier()` ; (2) mettre à jour la définition de `keystone.pub_projets` dans `infra/postgres/partage/30-keystone.sql` à l'identique de la migration Keystone `drizzle/0071_project_category_share.sql` (colonne `categorie` text ajoutée en fin de vue, après `filiale_code`) et ajouter à son contrôle des prérequis la colonne `projects.category` (`drizzle/0070_project_category_task_recurrence.sql`).
- Justification : décisions du responsable produit du 1er nov. 2026 (cadrage des lots de Keystone, K-203b et K-196). (1) Le contrôle de gestion veut ses tableaux Power BI aussi sur les projets de l'entreprise : sans le droit, Power BI ne voit rien de Keystone. (2) Crucible filtre les projets R&D par cette colonne (sa demande K-3 à Keystone, R-196) ; sans la recopie, un rejeu de la version actuelle de `30-keystone.sql` échouerait (« cannot drop columns from view ») et la copie de référence ne décrirait plus la vue réelle.
- Détails techniques : source de vérité = dépôt Keystone, contrats colonne par colonne dans `src/server/db/share-contracts.ts`, notes `docs/delivery-9/notes-r196-r201.md`. `categorie` : `client` (défaut) ou `rd`, jamais nulle. Les vues listées ne portent ni coût interne, ni taux, ni marge, ni donnée personnelle hors noms de projet et de client (`pub_avancement_projets` : côté vente seulement). Toutes `WITH (security_barrier)`, colonnes ajoutées en fin seulement. Lecteurs existants de `pub_projets` inchangés.
- Validé par Guillaume le : 2026-11-01

## [2026-11-04] Vigie → Matrix — Liens de lecture de vigie_app utilisés depuis le 03/11/2026 (M-02, lots 0 et 1)
- Statut : FAITE (05/11/2026, accord de Guillaume dans la session de Matrix. Les quatre liens figurent déjà dans la convention de partage, amorcée au registre `matrix.liens` avec le statut « autorise » : `partage/90-droits.sql`, lignes de `matrix.pub_sites`, `keystone.pub_projets`, `keystone.pub_affectations` et `keystone.pub_fournisseurs` ; droits posés par `90-droits.sql` et `appliquer-liens.sh`, état visible dans « Liens entre outils ». Évolution des contrats : depuis M-18, Matrix définit ces vues dans son registre des publications, qui refuse tout retrait, renommage ou changement de type de colonne (ajouts en fin seulement, `CREATE OR REPLACE VIEW`) ; une rupture passe par une vue `…_v2` et une nouvelle demande. Les vues de Keystone ne passent au registre de Matrix qu'à sa reprise (`partage/14`), une fois la demande M-18 de Keystone FAITE)
- Demande : confirmer dans le registre matrix.liens les liens de nature lecture, lecteur vigie_app, sur les quatre vues
  que Vigie lit depuis sa migration 0024 (convention du 15/10/2026, partage/90-droits.sql:199, 212, 214, 216) :
  1. matrix.pub_sites (code, libelle, ville, pays_iso2, ordre, actif, filiale_code, latitude, longitude) — sites suivis
     (cache vigie.sites, identifiant = code, décision CV-09 de Vigie) ;
  2. keystone.pub_projets (contrat D02 v1 + capex_code, besoin_ref, client_interne, filiale_code, categorie) — choix et
     affichage des projets (lecture directe, plus de table keystone_projects) ;
  3. keystone.pub_affectations (contrat D04 v1) — cache vigie.keystone_assignments (jointure par matricule) ;
  4. keystone.pub_fournisseurs (contrat D16 v1) — vigie.contractors.supplier_id.
  Et prévenir Vigie de toute évolution du contrat de ces quatre publications (Vigie fige leur forme dans
  test/fixtures/contracts/*.json et en tire ses substituts de démonstration).
- Justification : décision M-02 (D14, D02, D04, D16) ; lecture par SELECT seulement depuis src/lib/foreign/ de Vigie,
  aucune écriture (M-17). Sans le lien, Vigie affiche « source indisponible » et refuse la saisie qui en dépend.
- Détails techniques : vérification en vigie_app : select count(*) from matrix.pub_sites (idem pour les trois vues de
  Keystone) ; Vigie ne crée jamais de schéma ni de vue hors du schéma vigie sur le serveur commun.
- Validé par Guillaume le : 2026-11-04

## [2026-11-04] Vigie → Matrix — Publications et liens de lecture pour les personnes (D01) et les présences prévues sur site
- Statut : ACCEPTÉE (05/11/2026, accord de Guillaume dans la session de Matrix. Préparé dans `data/publications-depot.json`, bloc « Demandes à traiter » de l'écran Publications : (1) `cursus.pub_salaries` D01 v2, contrat `data/contrats/cursus.pub_salaries-d01-v2.json`, colonnes `categorie`, `entreprise`, `email` ajoutées en fin quand Cursus les aura créées et validées ; (2) `cursus.pub_presences_prevues` « attendue », contrat de 9 colonnes `data/contrats/cursus.pub_presences_prevues.json` ; (3) lien `vigie_app` → `cursus.pub_presences_prevues` (demande inscrite tant que la vue n'existe pas) ; le lien `vigie_app` → `cursus.pub_salaries` existe déjà (convention). Passera à FAITE une fois les deux publications appliquées sur le serveur en service)
- Demande :
  1. Ajouter en fin de `cursus.pub_salaries` (après validation de Cursus) : `categorie` (`salarie` | `interimaire` | `exterieur`), `entreprise` (raison sociale de l'agence ou de l'entreprise extérieure, nulle pour un salarié), `email` (adresse professionnelle vérifiée, ou null).
  2. Définir une publication `cursus.pub_presences_prevues` : `declaration_ref`, `matricule`, `site_code` (code de `matrix.sites`), `entreprise`, `du` (date), `au` (date), `objet`, `statut` (`validee` | `annulee`), `maj_le` — déclarations validées par les RH seulement ; aucune donnée de santé.
  3. Liens de lecture de `vigie_app` sur `cursus.pub_salaries` et `cursus.pub_presences_prevues`.
- Justification : décision CV-10 du 03/11/2026 (personnes de Vigie = celles de Cursus, intérimaires et extérieurs compris, matricule `I` / `E` permanent) ; liste des mouvements à venir pour le poste de garde produite par Vigie (décision du 03/11/2026).
- Détails techniques : contrat « D01 v2 » (colonnes ajoutées en fin seulement) ; lecture par Vigie en cache rafraîchi par son planificateur (socle du lot 0, `sync_runs`).
- Validé par Guillaume le : 2026-11-04

## [2026-11-05] Vigie → Matrix — Liens de lecture de vigie_app sur les titres de Cursus (M-02, lot 2 : D08, D09)
- Statut : FAITE (05/11/2026, accord de Guillaume dans la session de Matrix. Les deux liens figurent déjà dans la convention de partage, amorcée au registre `matrix.liens` avec le statut « autorise » : `partage/90-droits.sql`, lignes de `cursus.pub_titres` et `cursus.pub_titres_detenus` (lecteurs keystone_app, vigie_app, crucible_app, matrix_app) ; droits posés par `90-droits.sql` et `appliquer-liens.sh`, état visible dans « Liens entre outils ». Évolution des contrats : depuis M-18, Matrix définit les vues `pub_` dans son registre des publications, qui refuse tout retrait, renommage ou changement de type de colonne (ajouts en fin seulement) ; une rupture passe par une vue `…_v2` et une nouvelle demande. Les vues de Cursus ne passent au registre de Matrix qu'à sa reprise (`partage/14`), une fois la demande M-18 de Cursus FAITE ; d'ici là, les colonnes `utilisable_jusqu_au`, `prerequis_manquant`, `mesure` et `mesure_le` relèvent de la migration de Cursus)
- Demande : liens de nature `lecture`, lecteur `vigie_app`, sur `cursus.pub_titres` (catalogue des titres) et `cursus.pub_titres_detenus` (titres détenus, avec `utilisable_jusqu_au`, `prerequis_manquant`, `mesure`, `mesure_le`) ; prévenir Vigie de toute évolution du contrat de ces deux publications (Vigie fige leur forme dans `test/fixtures/contracts/cursus.pub_titres.json` et `cursus.pub_titres_detenus.json`).
- Justification : décision CV-01 du 04/11/2026 (responsable produit) — Vigie consulte les formations et habilitations tenues par Cursus, sans les saisir (lot 2 de la convergence M-02, migration 0025 de Vigie, fusionné le 04/11/2026). Sans le lien, l'écran Habilitations de Vigie affiche « donnée indisponible » sur le serveur commun et n'émet aucune alerte d'habilitation (une seule échéance au QHSE).
- Détails techniques : lecture par SELECT seulement depuis `src/lib/foreign/cursus.ts` de Vigie, jointure par `people.matricule` (D01) et `titre_id` ; aucune écriture (M-17) ; vérification en `vigie_app` : `select count(*) from cursus.pub_titres_detenus`.
- Validé par Guillaume le : 2026-11-05

## [2026-11-05] Vigie → Matrix — Lien d'exécution de keystone_app sur vigie.pub_signaler_avancement_nc (D13, CV-08)
- Statut : ACCEPTÉE (06/11/2026, accord de Guillaume dans la session de Matrix. Lien `execution` keystone_app → `vigie.pub_signaler_avancement_nc` préparé dans `data/publications-depot.json` : bloc « Demandes à traiter » de l'écran Publications, bouton « Autoriser », qui l'inscrit au registre `matrix.liens` et l'applique par `droits.accorder_execution`. Essayé sur un PostgreSQL 16 avec la migration 0026 de Vigie : keystone_app dépose une demande (appel répété : même numéro), n'écrit jamais dans `vigie.inbound_requests`, et un rôle sans lien est refusé. Passera à FAITE une fois autorisé sur le serveur en service, après la migration 0026)
- Demande : inscrire au registre matrix.liens un lien de nature execution : lecteur keystone_app, objet
  vigie.pub_signaler_avancement_nc (signature : text, text, text, text, text, text, text, text, text, timestamptz, text,
  text, text, text ; retour integer), et l'appliquer (droits.accorder_execution). La fonction est créée par la migration
  0026_convergence_m02_nc_inbox de Vigie : propriétaire vigie_app, SECURITY DEFINER, search_path = vigie, pg_temp, sans SQL
  dynamique, REVOKE EXECUTE … FROM PUBLIC dans la même migration ; nom unique (une nouvelle version prendra un autre nom).
- Justification : décisions M-17 (règle R4) et M-18 ; décision CV-08 de Vigie (04/11/2026) : Keystone signale l'avancement
  d'une NC de projet en déposant une demande, que Vigie traite avec ses règles et son journal. La fonction n'écrit que
  dans vigie.inbound_requests (appelant contrôlé par session_user, table vigie.inbound_callers).
- Détails techniques : vérification par select has_function_privilege('keystone_app',
  'vigie.pub_signaler_avancement_nc(text, text, text, text, text, text, text, text, text, timestamptz, text, text, text, text)',
  'EXECUTE') ; erreurs de la fonction : SQLSTATE P0V01 (appelant non admis), P0V02 (argument invalide). codex_app (D12)
  fera l'objet d'une demande distincte avec le lot 5.
- Validé par Guillaume le : 2026-11-05

## [2026-11-05] Vigie → Matrix — Publication de l'état des demandes reçues (D13, CV-08)
- Statut : ACCEPTÉE (06/11/2026, accord de Guillaume dans la session de Matrix. Publication `vigie.pub_demandes_recues` définie dans `data/publications-depot.json` (mode SQL, 11 colonnes du contrat « Demandes reçues v1 », `data/contrats/vigie.pub_demandes_recues.json`, filtre `caller = session_user`, ni payload ni `acknowledged_*`) et lien de lecture keystone_app ; l'écran Publications les enregistre et les applique. Essayé avec la migration 0026 : Keystone ne voit que ses demandes, un autre lecteur autorisé n'en voit aucune. Passera à FAITE une fois appliquée sur le serveur en service, après le lien d'exécution)
- Demande : publier, dans le schéma vigie, une vue de l'état des demandes déposées par un outil (nom proposé
  vigie.pub_demandes_recues, contrat « Demandes reçues v1 »), lecteur keystone_app, d'après la table vigie.inbound_requests,
  chaque outil ne voyant que ses propres demandes (filtre caller = session_user) :
  id (integer, numéro rendu par la fonction), id_externe (external_id, text : keystoneId), nature (kind, text :
  nc_step | nc_verification | nc_references), numero (target_ref, text : EV-…), projet_code (project_code, text),
  statut (status, text : received | applied | rejected), recu_le (received_at, timestamptz), traite_le (processed_at,
  timestamptz), code_resultat (result_code, text : stale | refused | not_found | invalid, nul si appliquée), resultat (result,
  text : message du traitement), vigie_ref (event_id, text : NC rattachée, nulle si introuvable).
  Ni payload (nom de la personne déclarée par l'outil, commentaire), ni prise en compte du refus par le QHSE
  (acknowledged_*), ni donnée de santé (le message d'une demande visant un autre élément qu'une NC de projet est
  toujours « introuvable »).
- Justification : décision CV-08 (réponse asynchrone, état lu dans une vue) ; Vigie ne crée plus de vue pub_ (M-18). Vigie
  tient ces colonnes et ne les modifie qu'après évolution de la publication.
- Validé par Guillaume le : 2026-11-05

## [2026-11-05] Vigie → Matrix — Liens de lecture de vigie_app sur les quatre vues de Codex (D10, lot 4 livré le 05/11/2026)
- Statut : FAITE (07/11/2026, accord de Guillaume dans la session de Matrix. Les quatre liens `lecture` vigie_app → `codex.pub_documents`, `pub_revisions_document`, `pub_validations` et `pub_types_document` figurent dans la convention (`partage/90-droits.sql`), amorcée au registre avec le statut « autorise » ; droits posés par `90-droits.sql` et `appliquer-liens.sh`. Contrats confirmés : les migrations 0000 à 0004 de Codex rejouées sur un PostgreSQL 16 donnent, pour les quatre vues, exactement les colonnes, l'ordre et les types relevés par Vigie (`test/fixtures/contracts/codex.*.json`). Toute évolution de ces contrats passera par le registre des publications de Matrix, après la reprise des vues de Codex, avec ajouts en fin seulement ; Vigie sera prévenu par son `REQUESTS.md`)
- Demande : confirmer dans le registre matrix.liens les liens de nature lecture, lecteur vigie_app, sur
  codex.pub_documents, codex.pub_revisions_document, codex.pub_validations et codex.pub_types_document (convention du
  15/10/2026, partage/90-droits.sql:225-228, déjà inscrits) ; prévenir Vigie de toute évolution de leur contrat (Vigie en
  fige la forme dans test/fixtures/contracts/codex.*.json et en tire ses substituts de démonstration).
- Justification : décision M-02 (D10) et décision CV-05 de Vigie ; lecture par SELECT seulement depuis
  src/lib/foreign/codex.ts, aucune écriture (M-17). Sans le lien, le registre des documents de Vigie affiche « source
  indisponible » et refuse les nouveaux rattachements à un document.
- Détails techniques : vérification en vigie_app : select count(*) from codex.pub_documents (idem pour les trois autres).

## [2026-11-05] Crucible → Matrix — M-21 · Publication `vigie.pub_suspensions_essais` et lien de lecture de `crucible_app` (V-2, R-7)
- Statut : ACCEPTÉE (07/11/2026, accord de Guillaume dans la session de Matrix. Publication définie dans `data/publications-depot.json`, en mode SQL, avec le contrat demandé (11 colonnes, dans l'ordre : `data/contrats/vigie.pub_suspensions_essais.json`) et le lien de lecture `crucible_app`, déjà dans la convention. `maj_le` vaut la création de l'activité ou la dernière entrée de son journal, car `site_activities` n'a pas de date de modification. `WITH (security_barrier)` : posé désormais sur toutes les publications appliquées par Matrix. Essayée sur la chaîne 0000 à 0029 de Vigie. Seules les activités extérieures non annulées dans une zone `essais` ou `atex` sont publiées : une activité interne, annulée, ou dans une autre zone n'y figure pas. crucible_app la lit, mais pas `vigie.site_activities`. Limite : seule une activité rattachée à une zone (`zone_id`) est publiée ; une activité tracée sur la carte sans zone choisie n'apparaît pas. Passera à FAITE une fois appliquée sur le serveur en service : « Enregistrer », « Appliquer » et « Autoriser » dans l'écran Publications)
- Demande : (1) définir dans Matrix (décision M-18, écran « Publications ») la publication `vigie.pub_suspensions_essais` sur les activités de coactivité de Vigie (`site_activities`) menées par une équipe extérieure (`team = 'externe'`) dans une zone de type « essais » ou « atex » (`map_zones.kind`), activités annulées exclues (`cancelled_at` nul), avec le contrat ci-dessous ; (2) autoriser le lien `crucible_app` → `vigie.pub_suspensions_essais`, nature `lecture` (registre `matrix.liens` ; le droit figure déjà dans `partage/90-droits.sql`).
- Justification : au PDE (site `smc`), aucun essai pyrotechnique n'est autorisé pendant une intervention extérieure dans une zone d'essais (pas de coactivité, réponse P-2 du responsable produit à Crucible). Crucible bloquera automatiquement les moyens de la zone sur ces dates (la correspondance zone de Vigie → moyens de Crucible est tenue dans Crucible). Sans la publication et le lien, chaque intervention doit être ressaisie à la main en indisponibilité dans Crucible ; un oubli laisse confirmer un essai pendant qu'une entreprise extérieure occupe la zone (risque de sécurité).
- Détails techniques : une ligne par activité ; aucune donnée de santé ni personne nommée ; contrat (colonnes jamais supprimées ni renommées, ajouts en fin), dans cet ordre : `activite_id` (integer, `site_activities.id`, clé), `site_code` (text, code de `matrix.sites`), `zone_id` (integer, `map_zones.id`), `zone_nom` (text), `zone_type` (text : `essais` | `atex`), `du` (date, `start_on`), `au` (date, `end_on`), `plage_horaire` (text, `hours`, libre), `entreprise` (text, nom du sous-traitant `contractors`, sinon null), `motif` (text, `title`), `maj_le` (timestamptz). `WITH (security_barrier)`. Crucible lit par `site_code` et période, toutes les heures (tâche `connectors-read`), en `SELECT` seulement (M-17). Vérification en `crucible_app` : `select count(*) from vigie.pub_suspensions_essais`.
- Validé par Guillaume le : 2026-11-05

## [2026-11-06] Vigie → Matrix — Liens d'exécution des fonctions de D12 (lot 5 livré le 05/11/2026, CV-06, CV-08)
- Statut : ACCEPTÉE (07/11/2026, accord de Guillaume dans la session de Matrix. Les deux liens `execution` sont préparés dans `data/publications-depot.json`, bloc « Demandes à traiter » de l'écran Publications : bouton « Autoriser », qui les inscrit au registre `matrix.liens` et les applique par `droits.accorder_execution`. Essayé sur un PostgreSQL 16 avec la chaîne de migrations 0000 à 0029 de Vigie : codex_app obtient le numéro ECR-2026-001, rendu à l'identique si la demande est répétée ; keystone_app dépose un avancement d'ECO ; chaque rôle est refusé sur la fonction de l'autre et sur `vigie.inbound_requests`. Passera à FAITE une fois autorisé sur le serveur en service, après la migration 0029)
- Demande : inscrire au registre matrix.liens deux liens de nature execution et les appliquer (droits.accorder_execution) :
  1. lecteur codex_app, objet vigie.pub_creer_demande_modification (signature : text, text, text, text, text, text, text,
     text, text, timestamptz ; retour text : numéro ECR-AAAA-NNN réservé) — Codex crée une demande de modification d'un de
     ses documents ;
  2. lecteur keystone_app, objet vigie.pub_signaler_avancement_eco (signature : text, text, text, text, text, text, text,
     text, text, timestamptz, text ; retour integer) — Keystone signale l'avancement d'un ordre ou la décision d'une clé.
  Fonctions créées par la migration 0029_convergence_m02_ecr_eco de Vigie : propriétaire vigie_app, SECURITY DEFINER,
  search_path = vigie, pg_temp, sans SQL dynamique, REVOKE EXECUTE … FROM PUBLIC ; appelant contrôlé par session_user
  (vigie.inbound_callers : codex_app pour la première, keystone_app pour la seconde) ; erreurs P0V01 (appelant non admis),
  P0V02 (argument invalide) ; noms uniques.
- Justification : décisions M-17 (R4), M-18 ; CV-06 et CV-08 de Vigie. Les fonctions n'écrivent que dans
  vigie.inbound_requests (et, pour la première, le compteur de numérotation vigie.action_counters).
- Détails techniques : has_function_privilege('codex_app', 'vigie.pub_creer_demande_modification(text, text, text, text,
  text, text, text, text, text, timestamptz)', 'EXECUTE') ; has_function_privilege('keystone_app',
  'vigie.pub_signaler_avancement_eco(text, text, text, text, text, text, text, text, text, timestamptz, text)', 'EXECUTE').
- Validé par Guillaume le : 2026-11-06

## [2026-11-06] Vigie → Matrix — Appliquer les quatre publications de D12 sur les tables de Vigie (lot 5 livré le 05/11/2026)
- Statut : ACCEPTÉE (07/11/2026, accord de Guillaume dans la session de Matrix. Les quatre définitions de `data/publications-depot.json` restent inchangées ; elles ont été enregistrées puis appliquées par le code de Matrix sur la chaîne 0000 à 0029 de Vigie, sans erreur : 21, 7, 10 et 21 colonnes, lecteurs de la convention keystone_app et matrix_app, plus codex_app pour `pub_demandes_modification`. Notes du dépôt mises à jour. Le bandeau « À NE PAS JOUER » de `partage/60-vigie-ecr-eco.sql` est remplacé par « NE PLUS JOUER », et non retiré : rejoué après la migration 0029, ce fichier créerait `vigie.external_progress`, inconnue de Vigie ; il reste comme trace de la spécification. Passera à FAITE une fois appliquée sur le serveur en service, après la migration 0029 : « Enregistrer » puis « Appliquer » dans l'écran Publications)
- Demande : appliquer vigie.pub_ordres_modification, pub_eco_approbations, pub_eco_effectivite et pub_demandes_modification
  (data/publications-depot.json, contrat D12 v1, définitions inchangées) : les tables vigie.ecos, ecrs, eco_approvals,
  eco_parts, eco_projects, eco_effectivity, eco_documents existent avec exactement les colonnes lues par ces définitions
  (requêtes de référence exécutées par les tests de Vigie : docs/specs/modifications-techniques.md § 8). Lecteurs de la
  convention : keystone_app, matrix_app (et codex_app pour pub_demandes_modification). Retirer le bandeau « À NE PAS
  JOUER » de partage/60-vigie-ecr-eco.sql : vigie.external_progress n'est pas créée (écritures reçues par
  vigie.inbound_requests, CV-08), et les colonnes propres de Vigie sont en fin de table (jamais publiées).
- Justification : M-18 (Matrix définit et applique les vues pub_ du schéma vigie) ; D12.
- Validé par Guillaume le : 2026-11-06

## [2026-11-06] Vigie → Matrix — Liens de lecture de vigie_app sur les vues de Keystone de D12 (lot 5 livré le 05/11/2026)
- Statut : FAITE (07/11/2026, accord de Guillaume dans la session de Matrix. Les trois liens `lecture` vigie_app → `keystone.pub_articles`, `keystone.pub_nomenclatures` et `keystone.pub_parc_machines` figurent dans la convention, `partage/90-droits.sql`, amorcée au registre avec le statut « autorise » ; droits posés par `90-droits.sql` et `appliquer-liens.sh`. Contrats confirmés : les colonnes et leur ordre relevés par Vigie (`test/fixtures/contracts/keystone.*.json`) sont exactement ceux des vues des migrations 0035 et 0040 de Keystone, y compris `type_machine_code`, `livree_le` et `maj_le` en fin de `pub_parc_machines`. Toute évolution de ces contrats passera par le registre des publications de Matrix, après la reprise des vues de Keystone, avec ajouts en fin seulement ; Vigie sera prévenu par son `REQUESTS.md`)
- Demande : confirmer les liens de nature lecture, lecteur vigie_app, sur keystone.pub_articles, keystone.pub_nomenclatures
  et keystone.pub_parc_machines (convention, partage/90-droits.sql ; déjà demandés en bloc par la deuxième demande de cette
  liste) ; confirmer leurs contrats (Vigie les a relevés dans les migrations 0035 et 0040 de Keystone :
  test/fixtures/contracts/keystone.pub_articles.json, pub_nomenclatures.json, pub_parc_machines.json).
- Justification : effectivité proposée d'un ordre de modification (projets qui emploient un article, machines qui le
  portent), contrôle des articles saisis ; lecture par SELECT depuis src/lib/foreign/keystone.ts seulement.
- Validé par Guillaume le : 2026-11-06

## [2026-11-09] Codex → Matrix — Lien de lecture de codex_app sur arche.pub_capex (CX-01 d'Arche, D-29 de Codex)
- Statut : ACCEPTÉE (09/11/2026, accord de Guillaume dans la session de Matrix. Lien `lecture` codex_app → `arche.pub_capex` préparé dans `data/publications-depot.json` : bouton « Autoriser » du bloc « Demandes à traiter » de l'écran Publications, ligne 6.11 de `docs/mise-en-service.md`. Les sept colonnes lues par Codex existent dans la vue (migrations 0005 et 0024 d'Arche). Le droit porte sur toute la vue : Codex peut aussi lire `sponsor_nom`, `sponsor_email`, `chef_projet_nom` et `chef_projet_email`, déjà lues par keystone_app, matrix_app et bi_reader et non classées sensibles ; Guillaume l'a accepté le 09/11/2026. Tant qu'Arche n'est pas reprise par Matrix, le droit est posé par `90-droits.sql`, dans les 15 minutes par `appliquer-liens.sh`. Passera à FAITE une fois autorisé sur le serveur en service : `has_table_privilege('codex_app', 'arche.pub_capex', 'SELECT')`)
- Demande : inscrire au registre matrix.liens un lien de nature lecture, lecteur codex_app, objet arche.pub_capex, et
  l'appliquer (USAGE sur le schéma arche, SELECT sur la seule vue).
- Justification : demande CX-01 d'Arche (4ᵉ rattachement « capex » des documents, décision D-29 de Codex du 1er novembre
  2026). Codex garde un miroir des CAPEX (table codex.capex), rafraîchi toutes les 15 minutes par sa tâche « capex »
  (CODEX_SCHEDULE_CAPEX), pour rattacher un document à un CAPEX et lui donner l'identifiant TYPE-<CAPEX>-SEQ. Sans ce lien,
  la synchronisation reste « en attente » (no_source) : un document ne se rattache qu'aux CAPEX déjà présents dans le
  miroir, et les nouveaux CAPEX d'Arche n'apparaissent pas dans Codex. Codex n'écrit rien chez Arche (M-17).
- Détails techniques : colonnes lues : code, intitule, filiale_code, filiale, site, statut, phase_code (requête
  `select code, intitule, filiale_code, filiale, site, statut, phase_code from arche.pub_capex`, src/lib/capex.ts de Codex,
  après `to_regclass('arche.pub_capex')` et `has_table_privilege(current_user, 'arche.pub_capex', 'select')`) ; contrôle :
  has_table_privilege('codex_app', 'arche.pub_capex', 'SELECT'). Rien à redéployer chez Codex : la lecture commence au
  passage suivant de la tâche.
- Validé par Guillaume le : 2026-11-09

## [2026-11-10] Cursus → Matrix — Liens de lecture de cursus_app sur codex.pub_types_document et codex.pub_documents (lot 16 de Cursus : documents stockés dans Codex)
- Statut : ACCEPTÉE (12/11/2026, accord de Guillaume dans la session de Matrix. Les deux liens `lecture` cursus_app → `codex.pub_types_document` et `codex.pub_documents` sont préparés dans `data/publications-depot.json` : bouton « Autoriser » du bloc « Demandes à traiter » de l'écran Publications, lignes 6.12 et 6.13 de `docs/mise-en-service.md`. Ces liens ne figuraient pas dans la convention. Le droit porte sur toute la vue : Cursus peut lire toutes les colonnes de `pub_documents` (titre, propriétaire, mots-clés…), pas seulement l'identifiant et l'état ; les documents « Très confidentiel » n'y figurent pas. Tant que Codex n'est pas repris par Matrix, le droit est posé par `90-droits.sql`, dans les 15 minutes par `appliquer-liens.sh`. Passera à FAITE une fois autorisés sur le serveur en service)
- Demande : inscrire au registre matrix.liens deux liens de nature lecture, lecteur cursus_app : objet
  `codex.pub_types_document` et objet `codex.pub_documents`, et les appliquer (USAGE sur le schéma codex, SELECT sur ces
  deux vues seulement). Rien d'autre : aucune publication nouvelle de Cursus, aucune colonne sensible nouvelle ; le lien
  codex_app → `cursus.pub_salaries` (D01) est déjà inscrit et suffit à Codex pour la conservation déclenchée par le départ.
- Justification : décision de Guillaume du 10/11/2026, tous les documents de la suite sont stockés dans Codex ; Cursus y
  déposera ses pièces justificatives (demande à Codex du même jour). `pub_types_document` : vérifier, avant d'activer le
  stockage dans Codex, que chaque catégorie de pièce de Cursus existe dans le registre (contrôle de démarrage, écran
  Paramètres → Pièces justificatives). `pub_documents` : suivre l'état des documents déposés par Cursus (gel juridique,
  archivage) pour refuser un retrait que Codex refuserait ; les documents « Très confidentiel » n'y figurent pas, Cursus
  n'en lit que l'identifiant et l'état. Les catégories elles-mêmes relèvent du registre de Codex (Matrix ne tient aucune
  typologie de documents) : rien à créer dans Matrix.
- Détails techniques : note dans le dépôt de Cursus, `docs/demandes/matrix-lot16-documents.md`. Lecture par SELECT
  seulement, après `to_regclass` et `has_table_privilege` (vue absente ou non lisible = « source indisponible », jamais
  une erreur). Contrôles : `has_table_privilege('cursus_app', 'codex.pub_types_document', 'SELECT')` et
  `has_table_privilege('cursus_app', 'codex.pub_documents', 'SELECT')`.
- Validé par Guillaume le : 2026-11-10

## [2026-11-24] Clavis → Matrix — DM-1 · `clavis.pub_acces` : colonnes `roles` et `perimetre` en fin de vue (lot B)
- Statut : FAITE (24/11/2026, côté dépôt : définition de `clavis.pub_acces` de `data/publications-depot.json` remplacée par la requête de référence `PUB_ACCES` de Clavis ; reste « Appliquer » dans l'écran Publications du serveur en service, après la migration `0004_person_roles` de Clavis)
- Demande : ajouter en fin de vue `roles` (`text[]`, tous les rôles en vigueur de la personne sur l'outil, triés `COLLATE "C"`) et `perimetre` (`jsonb`, par rôle : domaine, sites, entités, échéance) ; les huit colonnes existantes sont inchangées.
- Justification : plusieurs rôles par personne et par outil, avec périmètre et échéance (`docs/PROPOSITION-DROITS.md` de Clavis) ; `role` reste le rôle principal, aucun lecteur ne casse.
- Détails techniques : requête de référence `src/server/publications/definitions.ts` de Clavis (testée par `definitions.test.ts`), demande `docs/DEMANDES-MATRIX.md` (DM-1) de Clavis ; lit en plus `clavis.person_roles` (aucune donnée personnelle). Lecteurs inchangés.
- Validé par Guillaume le : 2026-11-24 (lancement du lot B de Clavis)

## [2026-11-26] Codex → Matrix — Lot 16 · Enregistrements du dossier du personnel hors des vues `pub_` de Codex
- Statut : FAITE côté dépôt (26/11/2026 : points 1 et 2 ; définitions de `codex.pub_documents`, `pub_revisions_document`, `pub_validations` et `pub_journal` ajoutées à `data/publications-depot.json`, reprises de la migration `0001_partage` de Codex avec les filtres demandés, colonnes inchangées, vérifiées sur PostgreSQL 16 avec les migrations 0000 à 0006 de Codex et par `test/publications.test.mjs` ; point 3 non retenu, Cursus ne l'a pas demandé. Reste « Appliquer » dans l'écran Publications du serveur en service, ligne 6.14 de `docs/mise-en-service.md` : après la reprise des vues de Codex par Matrix et, pour `pub_journal` qui lit `codex.destroyed_documents`, après la migration `0006_lot16_dossier_personnel` de Codex — avant, l'application échoue sans rien changer)
- Demande :
  1. `codex.pub_journal` : ne plus publier les entrées des enregistrements du dossier du personnel (type `DPE`), avant comme après leur destruction. Filtre proposé, aucune colonne ne change :
     `WHERE a.doc_id IS NULL OR NOT (a.doc_id IN (SELECT x.id FROM codex.documents x WHERE x.type_code = 'DPE') OR a.doc_id IN (SELECT y.id FROM codex.destroyed_documents y))`.
  2. `codex.pub_documents`, `codex.pub_revisions_document`, `codex.pub_validations` : exclure aussi les enregistrements `DPE` (`AND d.type_code <> 'DPE'`) ; aucune colonne ne change.
  3. Seulement si Cursus le demande : une publication propre lue par `cursus_app` seul (par exemple `codex.pub_enregistrements_personnel`) plutôt que les vues communes ; aujourd'hui Cursus a tout ce qu'il lui faut par l'API de Codex.
- Justification : depuis Codex#38 (lot 16 de Cursus, décision D-32 de Codex), Codex reçoit les pièces du dossier du personnel déposées par Cursus (justificatifs d'absence, vaccination, frais de santé…), Confidentiel ou Très confidentiel, au titre portant le matricule du salarié, et Cursus peut les détruire. `pub_journal` ne filtre aucun document : l'existence, la date et la référence `cursus:piece/<id>` des enregistrements Très confidentiel y sont lisibles, et les enregistrements Confidentiel figurent dans `pub_documents`, que lisent Keystone, Vigie, Arche et Matrix. Sans cette demande, ces métadonnées restent publiées (jamais le fichier).
- Détails techniques : note complète `docs/demandes/matrix-lot16-enregistrements.md` du dépôt de Codex (tableau de ce que chaque vue expose). Tables lues : `codex.documents.type_code`, `codex.destroyed_documents.id` (migration `0006_lot16_dossier_personnel` de Codex). Seules des lignes sortent des vues ; contrats de colonnes inchangés.
- Validé par Guillaume le : 2026-11-26

## [2026-11-27] Ingenium → Matrix — DI-M1 · Rôle `ingenium_app`, schéma `ingenium`, liens de lecture de base, journal
- Statut : ACCEPTÉE (27/11/2026, « validé pour DI-M1 et les demandes DM-1 à DM-3 » du propriétaire, décision M-29 ; en cours de traitement. Côté dépôt : rôle et schéma dans le socle comme Modulus et Vector (`infra/postgres/init/01` à `03`, registres des liens et des publications, convention, sauvegardes, `verifier-droits.sql` cas 210 à 215, copie de Norma 3.1.1) ; `infra/postgres/ajouts/ingenium.sql` pour le serveur en service ; 16 liens préparés dans `data/publications-depot.json` ; publication `ingenium.pub_journal` (contrat D18) au dépôt, lue par matrix_app (convention de `partage/90-droits.sql`). Passera à FAITE une fois appliqué sur le serveur en service : lignes 1.6 et 6.18 de `docs/mise-en-service.md`)
- Demande :
  1. rôle `ingenium_app` (NOLOGIN jusqu'à la pose du mot de passe), schéma `ingenium` dans la base commune (`atrium`, ou `epc2i` tant que le serveur n'est pas renommé), comme `modulus_app` et `vector_app` ;
  2. liens de lecture (lecteur `ingenium_app`, nature `lecture`) — préparés, à autoriser : `keystone.pub_projets`, `pub_affectations`, `pub_jalons_projets`, `pub_activites`, `pub_articles`, `pub_nomenclatures`, `pub_pack_ingenierie`, `codex.pub_documents`, `vigie.pub_ordres_modification`, `pub_eco_approbations`, `pub_eco_effectivite`, `pub_demandes_recues`, `clavis.pub_acces`, `clavis.pub_personnes`, `matrix.pub_sites`, `matrix.pub_filiales` ; **en attente de la publication** (aucun lien préparé tant que la vue n'existe pas dans Matrix) : `vigie.pub_etudes_securite` (publication « attendue », M-15 d'Arche), `modulus.pub_catalogue_machines` (requête de référence de Modulus pas encore demandée à Matrix), `matrix.pub_taches` et `matrix.pub_taches_sources` (« Mes tâches », « Mes approbations », contrat `norma/contrats/taches-v1.md` § 4, pas encore construites par Matrix) ;
  3. complément de la livraison 1 d'Ingenium (Ingenium#2) : publication `ingenium.pub_journal` au contrat D18 v1, à appliquer une fois le schéma créé et la table `ingenium.audit_entries` migrée.
- Justification : Matrix décide de tout accès entre outils (M-17, M-18) ; sans ces droits, Ingenium ne fonctionne que sur son jeu de démonstration (sources « indisponibles »). Raison commune des liens : affichage et contrôle des données d'ingénierie, jamais de copie durable hors des miroirs en lecture.
- Détails techniques : demande `docs/DEMANDES.md` § DI-M1 du dépôt d'Ingenium ; requête de référence du journal `src/server/publications/definitions.ts` d'Ingenium (`PUB_JOURNAL`, motif du code projet `^[A-Z]{3}-[0-9]{3}$` recopié). Contrôles : `SELECT nspname, pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname = 'ingenium'` ; `has_table_privilege('ingenium_app', '<vue>', 'SELECT')` pour chaque lien.
- Validé par Guillaume le : 2026-11-27

## [2026-11-27] Clavis → Matrix — DM-2 et DM-3 · `clavis.pub_personnes` (`type`, `proprietaire_id`) et lien `clavis_app` → `cursus.pub_salaries`
- Statut : ACCEPTÉE (27/11/2026, « validé pour DI-M1 et les demandes DM-1 à DM-3 » du propriétaire, décision M-29 ; en cours de traitement. Côté dépôt : définition de `clavis.pub_personnes` de `data/publications-depot.json` remplacée par la requête de référence `PUB_PERSONNES` de Clavis, les treize colonnes existantes inchangées, `type` et `proprietaire_id` en fin de vue ; lien `lecture` clavis_app → `cursus.pub_salaries` préparé. DM-1 (`roles`, `perimetre` de `clavis.pub_acces`) était déjà fait côté dépôt (entrée du 24/11/2026, #97) et reste à appliquer. Passera à FAITE une fois appliqué sur le serveur en service : lignes 6.15 à 6.17 de `docs/mise-en-service.md`)
- Demande : DM-2, ajouter en fin de `clavis.pub_personnes` `type` (`person` | `service`) et `proprietaire_id` (`uuid`, personne qui répond d'un compte de service) ; DM-3, lien du registre `matrix.liens` — lecteur `clavis_app`, objet `cursus.pub_salaries`, nature `lecture`.
- Justification : DM-2, ne pas compter les comptes de service (lot D de Clavis) comme des salariés ; DM-3, écran « Arrivées et départs » de Clavis (arrivées des 60 prochains jours, départs des 30 derniers, rapprochés par le matricule ; rien n'est copié). Sans elles : un compte de service apparaît comme une personne ; `CLAVIS_CURSUS` reste à `off` et la DSI pose le jour d'activation à la main.
- Détails techniques : `docs/DEMANDES-MATRIX.md` (DM-1 à DM-3) et `src/server/publications/definitions.ts` de Clavis. DM-2 lit `clavis.people.kind` et `owner_person_id` (migration `0007_lot_d_settings` de Clavis, à passer avant « Appliquer ») ; aucun nouveau lecteur. DM-3 lit `matricule`, `nom`, `poste`, `site_code`, `entree`, `sortie` (contrat D01 v1) ; contrôle `has_table_privilege('clavis_app', 'cursus.pub_salaries', 'SELECT')`.
- Validé par Guillaume le : 2026-11-27

## [2026-11-27] Keystone → Matrix — Confidentialité des projets (`pub_projets.confidentialite`) et équipe des projets (`pub_equipes_projets`)
- Statut : ACCEPTÉE (27/11/2026, décisions du propriétaire ci-dessous ; préparée dans `data/publications-depot.json`, rien n'est appliqué sur le serveur en service. À appliquer après le déploiement de la migration `0086_project_confidentiality` de Keystone ; passera à FAITE une fois appliquée.)
- Demande : (1) `keystone.pub_projets` : colonne `confidentialite` en fin de vue (`normal` | `confidentiel`), les 22 colonnes existantes inchangées ; (2) nouvelle vue `keystone.pub_equipes_projets` (contrat v1 : `projet_code`, `matricule`, `personne_nom`, `email`, `origine` = `equipe` | `affectation` | `partie_prenante`, `activite`, `personne_clavis_id`, `role`, `maj_le`) ; (3) liens `lecture` de `keystone.pub_equipes_projets` pour `ingenium_app`, `codex_app`, `crucible_app`, `vigie_app`, `arche_app`, `vector_app`, `modulus_app`, `matrix_app`.
- Justification : décisions du propriétaire du 27/11/2026 — « Quand une personne de l'ingénierie est appelée dans l'équipe projet (que ce soit affectée à une tâche ou ajoutée à la liste des parties prenantes) alors le projet apparaît dans Ingenium. Keystone publie qui fait partie de l'équipe des projets et les autres outils peuvent s'en servir. » ; « Tous les projets industriels ou R&D doivent être dans Keystone ; c'est donc Keystone qui donnera le niveau de confidentialité à Ingenium et aux autres softs (valable aussi pour les documents dans Codex par exemple). » ; ING-29 : un projet confidentiel n'est accessible qu'aux personnes de son équipe. Sans elles : Ingenium ne sait ni quels projets montrer à une personne de l'ingénierie ni lesquels cacher, et Codex ne peut pas restreindre les documents d'un projet confidentiel.
- Détails techniques : requêtes de référence de Keystone `src/server/publications/definitions.ts` (`pubProjetsDefinition`, `pubEquipesProjetsDefinition`, exécutées par `definitions.test.ts` sur une base migrée et semée) ; contrat et règles `docs/delivery-9/notes-confidentiality.md` de Keystone. `pub_projets` lit la nouvelle colonne `projects.confidentiality` (migration 0086) ; `pub_equipes_projets` lit `projects`, `project_members`, `tasks`, `activities`, `activity_assignments`, `stakeholders`, `persons`, `users` (tables existantes). Projets confidentiels compris dans `pub_equipes_projets` : chaque lecteur filtre sur l'appartenance. Annuaire interne seulement, jamais un contact externe.
- Validé par Guillaume le : 2026-11-27 (décisions citées)

## [2026-11-30] Modulus → Matrix — M-3 · Publication `modulus.pub_clients` et liens de lecture des clients (CRM, D-16)
- Statut : FAITE côté dépôt (30/11/2026, « validé pour traiter les demandes dans chaque outil » du propriétaire, décision M-30, PR #114 : requête de référence `PUB_CLIENTS` de Modulus recopiée telle quelle dans `data/publications-depot.json`, 13 colonnes contrôlées par `test/publications.test.mjs` ; liens `lecture` keystone_app → `modulus.pub_clients` et modulus_app → `keystone.pub_clients` préparés. Point 3 non traité : demande séparée le moment venu. Reste à appliquer sur le serveur en service après la migration du registre des clients de Modulus : ligne 6.19 de `docs/mise-en-service.md`)
- Demande :
  1. publier `modulus.pub_clients` d'après la requête de référence `PUB_CLIENTS` de `src/server/publications/definitions.ts` de Modulus (13 colonnes ; les quatre premières sont celles de `keystone.pub_clients` : `id`, `name`, `code3`, `filiale_code` ; puis `code`, `type`, `statut`, `segment`, `pays`, `ville`, `sites`, `archive_le`, `maj_le` ; jamais de contact, de prix ni de coût) ;
  2. liens du registre `matrix.liens` : lecteur `keystone_app`, objet `modulus.pub_clients`, nature `lecture` (Keystone lit ses clients dans Modulus, demande K-4 de Modulus à Keystone) ; lecteur `modulus_app`, objet `keystone.pub_clients`, nature `lecture` (reprise unique des clients de Keystone dans le registre de Modulus, spec 07 § 6 de Modulus) ;
  3. plus tard, quand Codex, Cursus, Vigie et Matrix liront `modulus.pub_clients`, retirer `keystone.pub_clients` (à reprendre dans une demande séparée le moment venu).
- Justification : réponse D-16 du propriétaire (30/11/2026) : « Modulus doit être notre CRM, il tient donc toute la partie commerciale et la liste des clients qu'il fournit à Keystone ». Une seule source par objet : la liste des clients passe de Keystone à Modulus. Sans cette demande, Keystone garde sa propre liste de clients, saisie deux fois et divergente de celle de Modulus, et la reprise des clients existants se fait à la main.
- Détails techniques : brouillon M-3 de `docs/DEMANDES.md` du dépôt de Modulus ; contrat `docs/spec/07-crm.md` § 5 de Modulus ; colonnes dans l'ordre `PUB_CLIENTS_COLUMNS` (une colonne ne se retire ni ne se renomme ; une nouvelle va en fin). Une ligne par client, prospects et clients archivés compris (`statut`, `archive_le`). Prérequis : schéma `modulus` et migrations du registre des clients de Modulus (livraison 1, CRM). Contrôles : `has_table_privilege('keystone_app', 'modulus.pub_clients', 'SELECT')` et `has_table_privilege('modulus_app', 'keystone.pub_clients', 'SELECT')`.
- Validé par Guillaume le : 2026-11-30

## [2026-11-30] Arche → Matrix — M-20 · Sites des filiales fictives (`kenitra`, `thies`, `kaolack`) dans le référentiel de démonstration
- Statut : FAITE côté dépôt (30/11/2026, « validé pour traiter les demandes dans chaque outil » du propriétaire, décision M-30, PR #114 : zones `AFN`, `AFO`, filiales `APM` « Atlas Process Maroc » (MA, MAD) et `SAI` « Sahel Agro Industries » (SN, XOF), sites `kenitra`, `thies`, `kaolack` avec leurs coordonnées, repris du jeu de démonstration d'Arche, dans `data/referentiels.json` et l'amorçage de `partage/10-matrix-referentiels.sql` ; `SMC` inchangée, sans zone. Reste à rejouer `partage/10` en matrix_app sur le serveur en service, ou à saisir ces lignes dans l'écran « Référentiels » : ligne 3.1 de `docs/mise-en-service.md`)
- Demande : ajouter au référentiel **de démonstration** de Matrix (publié par `matrix.pub_sites` et `matrix.pub_filiales`) les sites `kenitra` (filiale APM, Maroc), `thies` et `kaolack` (filiale SAI, Sénégal), et les filiales APM et SAI (pays, zone, devise) si elles n'y sont pas ; le site `smc` (filiale SMC) existe déjà.
- Justification : la bêta d'Arche ne tient que des données fictives (décisions D-1 à D-8 du 30/11/2026, groupe fictif « Orvane Industries ») ; ses sites portent désormais un code au format de Matrix (`arche.sites.matrix_code`, `^[a-z][a-z0-9_]{1,31}$`) pour que le futur miroir de `matrix.pub_sites` (D21) les retrouve par leur code. Sans cette demande, ces trois sites restent tenus par l'administrateur d'Arche, hors du référentiel commun.
- Détails techniques : brouillon M-20 de `docs/DEMANDES-MATRIX.md` du dépôt d'Arche ; données fictives seulement (jamais un site réel). Contrôle : `SELECT code, filiale_code FROM matrix.pub_sites WHERE code IN ('smc', 'kenitra', 'thies', 'kaolack')`.
- Validé par Guillaume le : 2026-11-30

## [2026-11-30] Vector → Matrix — DM-3 · Publications de Vector (`pub_expeditions`, `pub_colis`, `pub_demandes`, `pub_couts_expeditions`) et lecteur `modulus_app` de `pub_demandes`
- Statut : FAITE côté dépôt (30/11/2026, « validé pour traiter les demandes dans chaque outil » du propriétaire, décision M-30, PR #114 : requêtes de référence `PUB_EXPEDITIONS` (gabarit `KEYSTONE_STATUS` déplié), `PUB_COLIS`, `PUB_DEMANDES`, `PUB_COUTS_EXPEDITIONS` de Vector recopiées dans `data/publications-depot.json`, contrats de colonnes contrôlés par `test/publications.test.mjs` ; 7 liens `lecture` préparés, lecteurs de la spec 05 § 1 de Vector : `pub_expeditions` → keystone_app, arche_app ; `pub_colis` → keystone_app ; `pub_demandes` → keystone_app, modulus_app ; `pub_couts_expeditions` → keystone_app, matrix_app. Reste à appliquer sur le serveur en service après la migration du schéma vector : ligne 6.20 de `docs/mise-en-service.md`)
- Demande :
  1. publier, d'après les requêtes de référence de `src/server/publications/definitions.ts` de Vector : `vector.pub_expeditions` (contrat R-158 v1 de `keystone.pub_expeditions` repris colonne pour colonne, `R158_COLUMNS` ; `projet_code` = projet Keystone seulement), `vector.pub_colis` (un colis et une ligne de contenu par ligne, sans valeur), `vector.pub_demandes` (avec, en fin, `projet_source`, `affaire_modulus`, `offre_modulus`, `commande_ref` : réponse D-3), `vector.pub_couts_expeditions` (avec `projet_source` en fin) ;
  2. lecteurs : ceux de `docs/spec/05-echanges.md` § 1 de Vector, plus un lien du registre `matrix.liens` — lecteur `modulus_app`, objet `vector.pub_demandes`, nature `lecture` (Modulus suit l'expédition de ses commandes de pièces de rechange, demande DMO-1 de Vector à Modulus).
- Justification : transition des expéditions de Keystone vers Vector (une seule source par expédition) ; réponse D-3 du propriétaire (30/11/2026) : une pièce de rechange vient d'une offre de Modulus et porte un numéro du chrono des projets sans projet Keystone. Sans cette demande, Arche et Keystone ne voient pas les expéditions de Vector, et Modulus ne voit pas l'état de ses commandes de pièces.
- Détails techniques : brouillon DM-3 (version du 30/11/2026) de `docs/DEMANDES.md` du dépôt de Vector ; requêtes `PUB_EXPEDITIONS`, `PUB_COLIS`, `PUB_DEMANDES`, `PUB_COUTS_EXPEDITIONS` (aucune vue dans une migration de Vector, M-18). Prérequis : schéma `vector` et rôle `vector_app` (déjà au socle, comme `modulus_app`), migrations de Vector appliquées. Ensuite Arche bascule sa lecture de `keystone.pub_expeditions` vers `vector.pub_expeditions` (DA-1 de Vector). Contrôle : `has_table_privilege('modulus_app', 'vector.pub_demandes', 'SELECT')`.
- Validé par Guillaume le : 2026-11-30

## [2026-12-01] Modulus → Matrix — M-4 · Publication `modulus.pub_commandes_pieces`, lecteur `vector_app`, filtre de `modulus.pub_configurations_vendues` (pièces de rechange, DMO-1)
- Statut : FAITE côté dépôt (01/12/2026, « validé pour traiter M-4, pub_numeros_projets et DV-1 » du propriétaire, décision M-31, PR #116 : requêtes de référence `PUB_COMMANDES_PIECES` et `PUB_CONFIGURATIONS_VENDUES` de Modulus recopiées telles quelles dans `data/publications-depot.json` — `modulus.pub_configurations_vendues` n'y figurait pas encore : première définition, avec le filtre `d.kind = 'machines'`, 15 colonnes inchangées —, contrats de colonnes contrôlés par `test/publications.test.mjs` ; lien `lecture` vector_app → `modulus.pub_commandes_pieces` préparé. Reste à appliquer sur le serveur en service après la migration des pièces de rechange de Modulus : ligne 6.21 de `docs/mise-en-service.md`)
- Demande :
  1. publier `modulus.pub_commandes_pieces` d'après la requête de référence `PUB_COMMANDES_PIECES` de `src/server/publications/definitions.ts` de Modulus (21 colonnes, dans l'ordre `PUB_COMMANDES_PIECES_COLUMNS` : `affaire_ref`, `offre`, `commande_ref`, `ref_commande_client`, `numero_projet`, `client_code`, `client`, `site_livraison_code`, `site_livraison`, `pays_livraison`, `ville_livraison`, `date_souhaitee`, `commandee_le`, `ligne`, `article`, `designation`, `quantite`, `unite`, `statut`, `demande_vector_ref`, `maj_le` ; une ligne par article d'une commande de pièces de rechange, **sans prix, coût, marge ni remise**) ;
  2. lien du registre `matrix.liens` : lecteur `vector_app`, objet `modulus.pub_commandes_pieces`, nature `lecture` ;
  3. reprendre `modulus.pub_configurations_vendues` d'après sa requête de référence `PUB_CONFIGURATIONS_VENDUES`, qui porte désormais le filtre `WHERE d.kind = 'machines'` (mêmes colonnes, même ordre : seules les affaires de machines y figurent).
- Justification : demande DMO-1 de Vector à Modulus et réponse D-3 du propriétaire (30/11/2026) : une pièce de rechange passe par une offre de Modulus, la commande porte un numéro du chrono des projets sans projet Keystone, puis l'expédition est faite par Vector. Vector rapproche ses demandes d'expédition de pièces de rechange des commandes faites dans Modulus et contrôle l'affaire, l'offre et le numéro de projet. Sans cette demande, Vector ne contrôle l'affaire et l'offre que par leur forme, et une commande de pièces resterait visible de Keystone comme une configuration vendue (sans le filtre du point 3).
- Détails techniques : brouillon M-4 de `docs/DEMANDES.md` du dépôt de Modulus ; requêtes `PUB_COMMANDES_PIECES` et `PUB_CONFIGURATIONS_VENDUES` (aucune vue dans une migration de Modulus, M-18) ; contrat et file d'envoi décrits dans `docs/DELIVERY-1.md` § 7 de Modulus (`deals.kind`, `deal_parts`). Une colonne publiée ne se retire ni ne se renomme ; une nouvelle va en fin. Prérequis : schéma `modulus` et migrations des pièces de rechange de Modulus appliqués. Contrôles : `has_table_privilege('vector_app', 'modulus.pub_commandes_pieces', 'SELECT')` ; `SELECT count(*) FROM modulus.pub_configurations_vendues` ne compte que des affaires de machines.
- Validé par Guillaume le : 2026-12-01

## [2026-12-01] Keystone → Matrix — DK-3 · Publication `keystone.pub_numeros_projets` (numéros du chrono réservés sans projet) et liens de lecture
- Statut : FAITE côté dépôt (01/12/2026, « validé pour traiter M-4, pub_numeros_projets et DV-1 » du propriétaire, décision M-31, PR #116 : requête de référence `pubNumerosProjetsDefinition` de Keystone (schéma `keystone.`) recopiée dans `data/publications-depot.json`, 8 colonnes contrôlées par `test/publications.test.mjs` ; liens `lecture` vector_app, modulus_app, matrix_app → `keystone.pub_numeros_projets` préparés. Reste à appliquer sur le serveur en service après la migration `0087` de Keystone : ligne 6.22 de `docs/mise-en-service.md`)
- Demande :
  1. publier `keystone.pub_numeros_projets` d'après la requête de référence `pubNumerosProjetsDefinition` de `src/server/publications/definitions.ts` de Keystone (8 colonnes, dans l'ordre `PUB_NUMEROS_PROJETS_COLUMNS` : `numero`, `code`, `client_code3`, `client`, `outil`, `reference`, `objet`, `reserve_le` ; une ligne par numéro du chrono réservé sans projet ; jamais une personne) ;
  2. liens du registre `matrix.liens`, nature `lecture`, objet `keystone.pub_numeros_projets`, pour les lecteurs `PUBLICATION_READERS.pub_numeros_projets` : `vector_app`, `modulus_app`, `matrix_app`.
- Justification : demande DK-3 de Vector à Keystone et réponse D-3 du propriétaire (30/11/2026) : une pièce de rechange vendue par une offre de Modulus porte un numéro du chrono des projets, réservé dans Keystone (`POST /api/v1/project-numbers`) sans projet Keystone ; Keystone garde le chrono. Vector et Modulus lisent les numéros réservés pour les rapprocher de leurs demandes et commandes, Matrix pour son inventaire. Sans cette demande, les numéros réservés ne se lisent que par l'API de Keystone (`GET /api/v1/project-numbers`), outil par outil, et Matrix ne les voit pas.
- Détails techniques : note `docs/delivery-9/notes-k4-dk3.md` de Keystone (§ 2 : API, table `project_number_reservations` de la migration `0087`, numéro et code uniques, une réservation par outil et référence, jamais modifiée ni supprimée) ; requête exécutée par `definitions.test.ts` sur une base migrée (aucune vue dans une migration de Keystone, M-18). Un numéro réservé n'est jamais celui d'un projet (`pub_projets.numero`), ni l'inverse. Prérequis : migration `0087` de Keystone appliquée. Contrôles : `has_table_privilege('vector_app', 'keystone.pub_numeros_projets', 'SELECT')`, idem `modulus_app`, `matrix_app`.
- Validé par Guillaume le : 2026-12-01

## [2026-12-01] Ingenium → Matrix — DI-M2 · Vues de reprise `keystone.pub_reprise_*` et vue durable `keystone.pub_equipements_projet`, liens de lecture `ingenium_app`
- Statut : FAITE côté dépôt (01/12/2026, « validé » du propriétaire du 01/12/2026, décision M-32, PR #PRNUM : requêtes de référence `REPRISE_DEFINITIONS` et `pubEquipementsProjetDefinition` de Keystone (schéma `keystone.`, branche `claude/di-k2-k3` au commit `4fe87d3`, PR Keystone#97) recopiées telles quelles dans `data/publications-depot.json` — huit vues `keystone.pub_reprise_*` marquées temporaires dans leur description, `keystone.pub_equipements_projet` durable —, contrats de colonnes contrôlés par `test/publications.test.mjs` ; 9 liens `lecture` → `ingenium_app` préparés. Reste à appliquer sur le serveur en service : lignes 6.23 et 6.24 de `docs/mise-en-service.md` ; retrait de chaque vue de reprise et de son lien à la demande d'Ingenium après l'import)
- Demande :
  1. définir et appliquer, d'après les requêtes de référence de Keystone (`src/server/publications/definitions.ts`, `REPRISE_DEFINITIONS`, schéma `keystone.` ; demande DI-K2 faite par Keystone, PR Keystone#97), les huit vues **temporaires** de reprise de l'ingénierie : `keystone.pub_reprise_registre_ingenierie`, `keystone.pub_reprise_pid`, `keystone.pub_reprise_articles`, `keystone.pub_reprise_nomenclatures`, `keystone.pub_reprise_plans`, `keystone.pub_reprise_pack`, `keystone.pub_reprise_interfaces`, `keystone.pub_reprise_ce` — mêmes colonnes, dans l'ordre `PUB_REPRISE_COLUMNS` : `nature`, `projet_code`, `keystone_id`, `donnees` (jsonb), `confidentialite` ; marquées temporaires dans le registre des publications, **retirées à la demande d'Ingenium après l'import de chaque objet** ;
  2. définir et appliquer la vue **durable** `keystone.pub_equipements_projet` d'après `pubEquipementsProjetDefinition` (demande DI-K3, R-185 ; `code_catalogue` = code machine de Modulus qui relie l'équipement à la BOM vendue, ING-53 ; 11 colonnes dans l'ordre `PUB_EQUIPEMENTS_PROJET_COLUMNS` : `projet_code`, `ref`, `type_machine`, `quantite`, `libelle`, `position`, `code_catalogue`, `maj_le`, `version_catalogue`, `besoin_ref`, `confidentialite`) ;
  3. liens du registre `matrix.liens`, nature `lecture`, lecteur `ingenium_app`, pour chacune des neuf vues (`INGENIUM_PUBLICATION_READERS` de Keystone : un seul lecteur pour les vues de reprise).
- Justification : décision du propriétaire du 27/11/2026 (Ingenium reprend l'ingénierie de Keystone, transition objet par objet, `docs/spec/06-transition.md` d'Ingenium) ; Ingenium ne lit Keystone que par des vues `pub_` (ING-26, M-17, M-18), ses connecteurs lisent déjà ces noms (`src/server/integrations/keystone/register.ts`, `pid.ts`, `drawings.ts`, et depuis sa livraison 3 (PR Ingenium#10) `parts.ts` pour `pub_reprise_articles`, `bom.ts` pour `pub_reprise_nomenclatures`, `equipments.ts` pour `pub_equipements_projet`, et depuis sa livraison 4 (PR Ingenium#11) `delivery4.ts` pour `pub_reprise_pack`, `pub_reprise_interfaces` et `pub_reprise_ce` ; `select nature, projet_code, keystone_id, donnees from keystone.pub_reprise_…` ; équipements `select * from keystone.pub_equipements_projet`). Sans cette demande, Ingenium reste sur son jeu de démonstration : pas de reprise des projets en cours, et aucune ligne de nomenclature, repère ou livrable rattaché à un équipement d'un projet à plusieurs machines.
- Détails techniques : note `docs/delivery-9/notes-di-k2-k3.md` de Keystone (formes de `donnees` par nature, tables lues, écarts) ; requêtes exécutées par `src/server/publications/reprise.test.ts` de Keystone sur une base migrée et remplie (aucune vue dans une migration de Keystone, M-18). Tables lues, toutes existantes : `eng_consistency_rules`, `eng_inputs`, `eng_outputs`, `eng_checks`, `eng_changes`, `documents`, `document_types`, `pid_sheets`, `pid_tags`, `pid_validation_steps`, `parts`, `suppliers`, `part_equivalents`, `assembly_links`, `spare_list_lines`, `project_bom_lines`, `project_assembly_roots`, `revision_diffs`, `revision_diff_lines`, `activities`, `project_equipments`, `drawings`, `drawing_revisions`, `machine_type_pack_families`, `project_interfaces`, `persons`, `ce_checklist_items`, `ce_files`, `projects`. Aucune migration de Keystone n'est requise. Confidentialité (ING-29) : les projets confidentiels sont publiés avec `confidentialite = 'confidentiel'`, Ingenium filtre sur l'équipe (`keystone.pub_equipes_projets`) comme les autres lecteurs ; jamais de prix (articles). Contrôles : `has_table_privilege('ingenium_app', 'keystone.pub_reprise_pid', 'SELECT')`, idem pour chaque vue. Retrait d'une vue de reprise : à la demande d'Ingenium (entrée dans cette boîte), après l'import de l'objet ; les tables de Keystone restent en place.
- Validé par Guillaume le : 2026-12-01
