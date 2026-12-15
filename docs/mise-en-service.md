# Fiche de mise en service sur le serveur commun

État au 09/11/2026. Cette fiche met en service, dans l'ordre, ce qui est livré dans les dépôts mais pas encore appliqué sur le serveur `atrium` :

- le déploiement de Matrix : connexion Entra ID, visionneuse et éditeur, glossaire et règles de qualité, publications en `security_barrier` ;
- les demandes D13 et D12 de Vigie, M-21 de Crucible, CX-01 de Codex et du lot 16 de Cursus ;
- les éditeurs M-19 de Vigie et de Codex.

Chaque étape dit qui la fait, où, et comment vérifier.

Renommage de la suite en Atrium (décision M-26 du 27/11/2026) : cette fiche emploie les nouveaux noms (base `atrium`, hôte `atrium-postgres`, `/opt/atrium/`). Tant que le serveur en service n'est pas renommé, il garde `epc2i` et `epc2i-postgres` ; les fichiers du dépôt acceptent les deux. Le renommage lui-même : `docs/renommage-atrium.md`.

Conventions de la fiche :
- `psql … -f partage/NN.sql` s'exécute depuis `infra/postgres/` du dépôt Matrix, ou dans le conteneur `postgres`, où ces fichiers sont dans `/opt/atrium/`.
- « Écran Publications » désigne l'écran de Matrix, bloc « Demandes à traiter ». Un bouton n'y apparaît que lorsque l'objet visé existe sur le serveur.
- Une étape qui échoue s'arrête sans rien changer : corriger, puis la rejouer. Tous les fichiers sont rejouables.

## 0. Avant de commencer

| | Action | Vérification |
|---|---|---|
| 0.1 | Lancer une sauvegarde : tâche planifiée Coolify du conteneur `postgres`, ou `sh /opt/atrium/sauvegarde/sauvegarder.sh` à la main. | Un dossier daté du jour dans `/sauvegardes`, un fichier par schéma. |
| 0.2 | Noter l'état du socle : `SELECT gravite, objet, constat FROM droits.verifier() WHERE gravite = 'erreur';` (en `postgres`). | Résultat vide. Sinon, régler ces erreurs avant toute autre étape. |

## 1. Socle PostgreSQL

| | Action | Vérification |
|---|---|---|
| 1.1 | Redéployer le service `postgres` dans Coolify, pour que l'image contienne les derniers `init/` et `partage/`. | Le conteneur redémarre sans erreur. |
| 1.2 | Rejouer le socle (`infra/postgres/README.md`, « Rejouer le socle ») : `docker compose exec postgres sh -c 'for f in /docker-entrypoint-initdb.d/*.sql; do psql -v ON_ERROR_STOP=1 -U postgres -d postgres -f "$f" \|\| exit 1; done'`. Il pose `droits.accorder_execution`, indispensable aux liens d'écriture (D13, D12, M-19). | `SELECT to_regprocedure('droits.accorder_execution(text,text)') IS NOT NULL;` renvoie `t`. |
| 1.4 | Purge du journal de Cursus (« ok pour la purge par rôle dédié sur Cursus », décision M-24 du 25/11/2026) : ajouter `CURSUS_PURGE_PASSWORD` à la ressource `postgres` (facultatif ; cochée « Available at Build Time »), redéployer et rejouer 1.2 : le rôle `cursus_purge` est créé (`NOLOGIN` sans la variable). Ses droits ne sont posés qu'une fois la migration `0035_journal_ajout_seul` de Cursus passée (étape 2) : rejouer alors `init/03-droits.sql`, puis poser `CURSUS_PURGE_DATABASE_URL=postgres://cursus_purge:…@atrium-postgres:5432/atrium` dans l'application Cursus et la redémarrer. | `SELECT par, supprimees_un_an FROM cursus.journal_purges ORDER BY id DESC LIMIT 1;` renvoie une ligne `cursus_purge` du jour ; `droits.verifier()` sans erreur ni « attention » sur `cursus_purge`. |
| 1.3 | Modulus (« validé » du 24/11/2026) : le rejeu de 1.2 crée le rôle `modulus_app` et le schéma `modulus`, sans table, publication ni lien. Sans `MODULUS_APP_PASSWORD` (facultatif, comme `CLAVIS_APP_PASSWORD`), le rôle existe en `NOLOGIN` ; le jour du déploiement de Modulus, ajouter la variable à la ressource `postgres` (cochée « Available at Build Time »), redéployer et rejouer 1.2, puis écrire `/etc/atrium/modulus.env` (port 3800, `DATABASE_URL=postgres://modulus_app:…@hôte:5432/atrium`, `docs/installation-directe.md` § 13). | `SELECT nspname, pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname = 'modulus';` renvoie `modulus \| modulus_app` ; `droits.verifier()` sans erreur. |
| 1.5 | Vector (« validé » du 25/11/2026, décision M-25) : le rejeu de 1.2 crée le rôle `vector_app` et le schéma `vector`, sans publication ni lien. Sans `VECTOR_APP_PASSWORD` (facultatif, comme `MODULUS_APP_PASSWORD`), le rôle existe en `NOLOGIN` ; le jour du déploiement de Vector, ajouter la variable à la ressource `postgres` (cochée « Available at Build Time »), redéployer et rejouer 1.2, puis écrire `/etc/atrium/vector.env` (port 3900, `DATABASE_URL=postgres://vector_app:…@hôte:5432/atrium`, `docs/installation-directe.md` § 13). | `SELECT nspname, pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname = 'vector';` renvoie `vector \| vector_app` ; `droits.verifier()` sans erreur. |
| 1.6 | Ingenium (« validé » du 27/11/2026, demande DI-M1, décision M-29), **sur le serveur en service, sans rejouer `01`** : sauvegarde de moins de 24 h (`SAVE_DAILY`, ou `sauvegarder.sh`), puis en `postgres` `psql -v ON_ERROR_STOP=1 -U postgres -d postgres -f /opt/atrium/ajouts/ingenium.sql` (Coolify : dans le conteneur après redéploiement de l'image ; installation directe : `/opt/atrium/matrix/infra/postgres/ajouts/ingenium.sql`), puis `psql -v ON_ERROR_STOP=1 -U postgres -d postgres -f /docker-entrypoint-initdb.d/03-droits.sql` (installation directe : `init/03-droits.sql`). Rôle `ingenium_app` en `NOLOGIN` (sans mot de passe) ; le jour du déploiement d'Ingenium, `INGENIUM_APP_PASSWORD` dans la ressource `postgres` puis rejeu de 1.2, et `/etc/atrium/ingenium.env` (port 4000, `docs/installation-directe.md` § 13). | `SELECT nspname, pg_get_userbyid(nspowner) FROM pg_namespace WHERE nspname = 'ingenium';` renvoie `ingenium \| ingenium_app` ; `verifier-droits.sql` : « Tous les cas sont conformes » (cas 210 à 215) ; `droits.verifier()` sans erreur. |

## 2. Migrations des outils

Chaque outil applique ses migrations au démarrage, ou par `npm run db:migrate` pour Keystone. Redéployer, dans Coolify :

| | Outil | Migrations attendues | Ce qu'elles apportent | Vérification (en `postgres`) |
|---|---|---|---|---|
| 2.1 | Vigie | jusqu'à `0029_convergence_m02_ecr_eco` | `inbound_requests` et `pub_signaler_avancement_nc` (0026), `pub_editer` (0027), tables ECR / ECO, `pub_creer_demande_modification`, `pub_signaler_avancement_eco` (0029) | `SELECT count(*) FROM vigie.__drizzle_migrations;` est 30 ou plus ; `SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE nspname = 'vigie' AND proname LIKE 'pub\_%' ORDER BY 1;` renvoie les quatre fonctions. |
| 2.2 | Codex | jusqu'à `0004_pub_editer` | `codex.pub_editer` (M-19) | `SELECT to_regproc('codex.pub_editer') IS NOT NULL;` |
| 2.3 | Keystone, Cursus, Arche, Crucible | les dernières de leur branche `main` | rien de nouveau requis par cette fiche | démarrage sans erreur |

Un outil qui refuse de migrer l'écrit dans son journal. Le tableau « En cas de problème » d'`infra/postgres/README.md` donne les remèdes connus, `pg_trgm` de Codex compris.

## 3. Fichiers de partage de Matrix

En `matrix_app`, sauf mention contraire (`partage/README.md`, « Fichiers et ordre d'exécution »).

| | Commande | Contenu |
|---|---|---|
| 3.1 | `psql "postgres://matrix_app:…@hôte:5432/atrium" -v ON_ERROR_STOP=1 -1 -f partage/10-matrix-referentiels.sql` | Rejoué pour la filiale `SMC` « Filiale partenaire » et le site `smc` « Saint-Martin-de-Crau » (M-6 de Crucible), puis pour les zones `AFN`, `AFO`, les filiales `APM`, `SAI` et les sites `kenitra`, `thies`, `kaolack`, fictifs, de la démonstration d'Arche (M-20 d'Arche, 30/11/2026 ; `ON CONFLICT DO NOTHING` : une valeur déjà saisie dans Matrix n'est pas écrasée). Si la liste des zones, des filiales ou des sites a déjà été saisie dans l'écran « Référentiels » du serveur, y ajouter ces lignes (zones, puis filiales, puis sites) plutôt que de compter sur le rejeu : une saisie ultérieure sans elles les désactiverait. Contrôle : `SELECT code, filiale_code FROM matrix.pub_sites WHERE code IN ('smc', 'kenitra', 'thies', 'kaolack');` renvoie quatre lignes. |
| 3.2 | Idem avec `12-matrix-liens.sql`, `13-matrix-publications.sql`, `15-matrix-edition.sql` | Registres des liens et des publications, saisies (rejouables, sans effet s'ils sont à jour). |
| 3.3 | Idem avec `16-matrix-historique.sql` | Historique des schémas sur le serveur (`matrix.historique_schemas`). |
| 3.4 | Idem avec `17-matrix-glossaire-qualite.sql` | Glossaire métier et règles de qualité (`matrix.glossaire`, `matrix.regles_qualite`). |
| 3.5 | `20` à `80` avec le rôle de chaque outil, **pas `60`** (« NE PLUS JOUER ») ; pas ceux d'un outil déjà repris par `14-reprise-publications.sql` | Contrôle des prérequis des outils. |
| 3.6 | `psql -h hôte -U postgres -d atrium -v ON_ERROR_STOP=1 -f partage/90-droits.sql` (sans `-1`) | Convention des liens et droits des lecteurs. |
| 3.7 | `95-matrix-journal-unifie.sql`, `96-matrix-rex-unifie.sql` (en `matrix_app`) | Journal et REX unifiés. |
| 3.8 | `97-matrix-taches.sql` (en `matrix_app` : `PGOPTIONS=--role=matrix_app psql -U postgres -d <base> -v ON_ERROR_STOP=1 -1 -f partage/97-matrix-taches.sql`), puis `90-droits.sql` de nouveau (ou le passage suivant d'`appliquer-liens.sh`) | Tâches et approbations de la suite (contrat taches-v1 de Norma 2.4, M-34) : tables `matrix.taches_reunies` et `matrix.taches_sources`, vues `matrix.pub_taches` et `matrix.pub_taches_sources` qui ne lisent qu'elles (aucune dépendance vers un autre schéma : le contrôle de `90-droits.sql` passe) ; l'application Matrix, redéployée, les remplit toutes les `MATRIX_TACHES_MINUTES` (5 par défaut). Le second passage de `90-droits.sql` pose les liens de l'étape 6.27. |

Vérification : `SELECT to_regclass('matrix.historique_schemas'), to_regclass('matrix.glossaire'), to_regclass('matrix.regles_qualite');` ne renvoie aucun nul, et `droits.verifier()` aucune erreur.

## 4. Inscription de Matrix dans Entra ID

À faire par l'administrateur du tenant (README, « Connexion par Microsoft Entra ID ») :

1. Entra ID › Inscriptions d'applications › Nouvelle inscription « Matrix », comptes de l'annuaire seulement. URI de redirection (Web) : `https://<adresse de Matrix>/auth/retour`.
2. Rôles d'application `Matrix.Administrateur` et `Matrix.Lecture`. Dans Applications d'entreprise › Matrix : « Affectation requise » à Oui, puis affecter les personnes ou les groupes. La DSI reçoit le rôle Administrateur (M-04).
3. Certificats et secrets : créer un secret client. Noter l'ID de l'annuaire, l'ID d'application et le secret.
4. Alertes par e-mail (M-14) : dans Autorisations des API, ajouter Microsoft Graph › permission d'application `Mail.Send`, puis « Accorder le consentement administrateur ». Créer ou choisir la boîte d'envoi (par exemple `matrix@…`). Dans Exchange Online, limiter l'application à cette seule boîte : `New-ApplicationAccessPolicy -AppId <ID d'application> -PolicyScopeGroupId <boîte d'envoi> -AccessRight RestrictAccess -Description "Matrix : alertes"`.

## 5. Déploiement de Matrix

Variables à poser dans Coolify, sur le service Matrix :

| Variable | Valeur |
|---|---|
| `MATRIX_DATABASE_URL` | `postgres://matrix_app:<MATRIX_APP_PASSWORD>@atrium-postgres:5432/atrium` (déjà posée si Matrix lit le serveur) |
| `MATRIX_GESTION_DATABASE_URL` | `postgres://matrix_gestion:<MATRIX_GESTION_PASSWORD>@atrium-postgres:5432/atrium`. Sans elle, les publications restent en brouillon. |
| `MATRIX_ENTRA_TENANT_ID`, `MATRIX_ENTRA_CLIENT_ID`, `MATRIX_ENTRA_CLIENT_SECRET` | Valeurs de l'étape 4 |
| `MATRIX_PUBLIC_URL` | `https://<adresse de Matrix>`, sans « / » final |
| `MATRIX_SESSION_SECRET` | 32 caractères au moins, aléatoire : `openssl rand -base64 48`, sans « $ » ou avec l'option « littéral » de Coolify |
| `MATRIX_MOT_DE_PASSE` | Gardé pour les scripts (`Authorization: Basic`, rôle administrateur) |
| `MATRIX_TOKENS` | Un jeton par outil, `keystone=…,codex=…,…` (outils du registre de Norma, 32 caractères au moins, chacun tiré par `openssl rand -hex 32`, option « littéral » de Coolify). Poser **la même valeur** dans la variable `MATRIX_TOKEN` de chaque outil (sa propre paire seulement), puis retirer `MATRIX_TOKEN` du service Matrix : l'ancien jeton commun n'est plus accepté dès que `MATRIX_TOKENS` est posée. |
| `MATRIX_ALERTES_DESTINATAIRES` | Adresses de la DSI, séparées par des virgules : active les alertes par e-mail |
| `MATRIX_ALERTES_EXPEDITEUR` | La boîte d'envoi de l'étape 4, point 4 |

Puis redéployer.

| | Vérification |
|---|---|
| 5.1 | Le journal du conteneur affiche « Connexion par Microsoft Entra ID », sans « configuration Entra incomplète ». |
| 5.2 | `/connexion` propose « Se connecter avec Microsoft ». Une personne du rôle Administrateur arrive dans Matrix, son nom et son rôle dans l'en-tête. Une personne du rôle Lecture voit la visionneuse sans bouton d'édition. Un compte sans rôle voit « Accès non autorisé ». |
| 5.3 | `/api/sante` : le champ `historique` indique le serveur commun. Santé › Qualité affiche les 12 règles reprises de `data/regles-qualite.json`. |
| 5.4 | Le journal du conteneur affiche « Alertes par e-mail actives ». Après la première lecture du serveur, `/api/sante` (champ `alertes`) montre `dernierEnvoi` s'il y avait quelque chose à signaler, sans `derniereErreur`. Une erreur 403 signifie que `Mail.Send` ou la stratégie d'Exchange manque. |
| 5.5 | `/api/sante` : `declarations` vaut « actives (jetons par outil : N) » ; le journal du conteneur n'affiche plus « MATRIX_TOKEN : jeton unique partagé ». Une demande de lien envoyée avec le jeton d'un outil au nom d'un autre répond 403. |

## 6. Écran Publications : demandes à traiter

Connecté en Administrateur, dans l'écran « Publications », bloc « Demandes à traiter ». Faire les lignes dans l'ordre (6.1 à 6.18) : chaque lien d'écriture avant la publication qui lit ses demandes.

| | Ligne du bloc | Bouton | Demande | Vérification (en `postgres`) |
|---|---|---|---|---|
| 6.1 | `vigie.pub_signaler_avancement_nc` → `keystone_app` (écriture) | « Autoriser » | Vigie D13 | `SELECT has_function_privilege('keystone_app', 'vigie.pub_signaler_avancement_nc(text, text, text, text, text, text, text, text, text, timestamptz, text, text, text, text)', 'EXECUTE');` renvoie `t` |
| 6.2 | `vigie.pub_demandes_recues` | « Enregistrer en brouillon », puis « Appliquer » | Vigie D13 | `SELECT count(*) FROM vigie.pub_demandes_recues;` répond sans erreur |
| 6.3 | `vigie.pub_demandes_recues` → `keystone_app` (lecture) | « Autoriser » | Vigie D13 | `SELECT has_table_privilege('keystone_app', 'vigie.pub_demandes_recues', 'SELECT');` renvoie `t` |
| 6.4 | `vigie.pub_creer_demande_modification` → `codex_app` (écriture) | « Autoriser » | Vigie D12 | `has_function_privilege('codex_app', 'vigie.pub_creer_demande_modification(text, text, text, text, text, text, text, text, text, timestamptz)', 'EXECUTE')` renvoie `t` |
| 6.5 | `vigie.pub_signaler_avancement_eco` → `keystone_app` (écriture) | « Autoriser » | Vigie D12 | `has_function_privilege('keystone_app', 'vigie.pub_signaler_avancement_eco(text, text, text, text, text, text, text, text, text, timestamptz, text)', 'EXECUTE')` renvoie `t` |
| 6.6 | `vigie.pub_ordres_modification`, `pub_eco_approbations`, `pub_eco_effectivite`, `pub_demandes_modification` | « Enregistrer en brouillon », puis « Appliquer », pour chacune | Vigie D12 | État « Appliquée » ; lecteurs de la convention posés d'office : keystone_app et matrix_app, plus codex_app pour la quatrième |
| 6.7 | `vigie.pub_suspensions_essais` | « Enregistrer en brouillon », puis « Appliquer » | Crucible M-21 | `SELECT count(*) FROM vigie.pub_suspensions_essais;` répond sans erreur |
| 6.8 | `vigie.pub_suspensions_essais` → `crucible_app` (lecture) | « Autoriser » (déjà autorisé par la convention : la ligne peut l'afficher) | Crucible M-21 | `has_table_privilege('crucible_app', 'vigie.pub_suspensions_essais', 'SELECT')` renvoie `t` |
| 6.9 | `vigie.pub_editer` → `matrix_app` (écriture) | « Autoriser » | M-19 | Visionneuse, une table de Vigie : « Modifiable par l'outil (vigie.pub_editer) » |
| 6.10 | `codex.pub_editer` → `matrix_app` (écriture) | « Autoriser » | M-19 | Visionneuse, une table de Codex : « Modifiable par l'outil (codex.pub_editer) » |
| 6.11 | `arche.pub_capex` → `codex_app` (lecture) | « Autoriser » | Codex CX-01 | `SELECT has_table_privilege('codex_app', 'arche.pub_capex', 'SELECT');` renvoie `t`, au plus tard 15 minutes après si `pub_capex` n'est pas encore reprise par Matrix (droit posé par `appliquer-liens.sh`) |
| 6.12 | `codex.pub_types_document` → `cursus_app` (lecture) | « Autoriser » | Cursus lot 16 | `SELECT has_table_privilege('cursus_app', 'codex.pub_types_document', 'SELECT');` renvoie `t` (dans les 15 minutes si les vues de Codex ne sont pas encore reprises par Matrix) |
| 6.13 | `codex.pub_documents` → `cursus_app` (lecture) | « Autoriser » | Cursus lot 16 | `SELECT has_table_privilege('cursus_app', 'codex.pub_documents', 'SELECT');` renvoie `t` (dans les 15 minutes si les vues de Codex ne sont pas encore reprises par Matrix) |
| 6.14 | `codex.pub_documents`, `pub_revisions_document`, `pub_validations`, `pub_journal` | « Enregistrer en brouillon », puis « Appliquer », pour chacune, une fois les vues de Codex reprises par Matrix (`partage/14-reprise-publications.sql -v outils=codex`) et, pour `pub_journal`, la migration `0006_lot16_dossier_personnel` de Codex passée (sans elle : état « erreur », vue inchangée) | Codex lot 16 | `SELECT count(*) FROM codex.pub_documents WHERE type_code = 'DPE';` renvoie `0` ; `SELECT count(*) FROM codex.pub_journal j JOIN codex.destroyed_documents y ON y.id = j.objet;` renvoie `0` |
| 6.15 | `clavis.pub_personnes` | « Enregistrer en brouillon », puis « Appliquer », une fois la migration `0007_lot_d_settings` de Clavis passée (sans elle : état « erreur », vue inchangée) | Clavis DM-2 | `SELECT type, proprietaire_id FROM clavis.pub_personnes LIMIT 1;` répond sans erreur ; les treize premières colonnes inchangées |
| 6.16 | `clavis.pub_acces` | « Appliquer », si elle n'est pas déjà appliquée avec `roles` et `perimetre` (migration `0004_person_roles` de Clavis passée) | Clavis DM-1 | `SELECT roles, perimetre FROM clavis.pub_acces LIMIT 1;` répond sans erreur |
| 6.17 | `cursus.pub_salaries` → `clavis_app` (lecture) | « Autoriser » | Clavis DM-3 | `SELECT has_table_privilege('clavis_app', 'cursus.pub_salaries', 'SELECT');` renvoie `t` (dans les 15 minutes si les vues de Cursus ne sont pas encore reprises par Matrix) ; puis `CLAVIS_CURSUS=views` dans Clavis |
| 6.18 | Les 16 liens `… → ingenium_app` (lecture) de DI-M1 ; puis `ingenium.pub_journal` (« Enregistrer en brouillon », « Appliquer ») une fois la table `ingenium.audit_entries` migrée par Ingenium | « Autoriser » pour chaque lien | Ingenium DI-M1 | `SELECT count(*) FROM matrix.liens WHERE lecteur = 'ingenium_app' AND statut = 'autorise';` renvoie `16` ; `SELECT has_table_privilege('ingenium_app', 'keystone.pub_projets', 'SELECT');` renvoie `t` (dans les 15 minutes pour une vue non reprise) ; journal : `SELECT count(*) FROM ingenium.pub_journal;` répond, puis rejouer `partage/95-matrix-journal-unifie.sql` |
| 6.19 | `modulus.pub_clients` (« Enregistrer en brouillon », « Appliquer ») une fois le registre des clients migré par Modulus (tables `customers`, `customer_sites`) ; puis `modulus.pub_clients` → `keystone_app` et `keystone.pub_clients` → `modulus_app` (lecture) | « Autoriser » pour chaque lien | Modulus M-3 | `SELECT count(*) FROM modulus.pub_clients;` répond sans erreur ; `has_table_privilege('keystone_app', 'modulus.pub_clients', 'SELECT')` et `has_table_privilege('modulus_app', 'keystone.pub_clients', 'SELECT')` renvoient `t` (dans les 15 minutes pour une vue non reprise) |
| 6.20 | `vector.pub_expeditions`, `pub_colis`, `pub_demandes`, `pub_couts_expeditions` (« Enregistrer en brouillon », « Appliquer », pour chacune) une fois le schéma `vector` migré par Vector ; puis les liens de lecture : `pub_expeditions` → `keystone_app`, `arche_app` ; `pub_colis` → `keystone_app` ; `pub_demandes` → `keystone_app`, `modulus_app` ; `pub_couts_expeditions` → `keystone_app`, `matrix_app` | « Autoriser » pour chaque lien | Vector DM-3 | État « Appliquée » des quatre vues ; `has_table_privilege('modulus_app', 'vector.pub_demandes', 'SELECT')` renvoie `t` ; ensuite Arche bascule sa lecture vers `vector.pub_expeditions` (DA-1 de Vector) |
| 6.21 | `modulus.pub_configurations_vendues` et `modulus.pub_commandes_pieces` (« Enregistrer en brouillon », « Appliquer », pour chacune) une fois le schéma `modulus` migré avec les pièces de rechange (`deals.kind`, `sold_configurations.chrono_number`, `outbox`) ; puis `modulus.pub_commandes_pieces` → `vector_app` (lecture) | « Autoriser » | Modulus M-4 | `SELECT count(*) FROM modulus.pub_configurations_vendues;` ne compte que des affaires de machines ; `has_table_privilege('vector_app', 'modulus.pub_commandes_pieces', 'SELECT')` renvoie `t` (dans les 15 minutes pour une vue non reprise) |
| 6.22 | `keystone.pub_numeros_projets` (« Enregistrer en brouillon », « Appliquer ») une fois la migration `0087` de Keystone (table `project_number_reservations`) déployée ; puis `keystone.pub_numeros_projets` → `vector_app`, `modulus_app`, `matrix_app` (lecture) | « Autoriser » pour chaque lien | Keystone DK-3 | `SELECT count(*) FROM keystone.pub_numeros_projets;` répond sans erreur ; `has_table_privilege('<lecteur>', 'keystone.pub_numeros_projets', 'SELECT')` renvoie `t` pour `vector_app`, `modulus_app` et `matrix_app` |
| 6.23 | Les huit vues temporaires `keystone.pub_reprise_registre_ingenierie`, `pub_reprise_pid`, `pub_reprise_articles`, `pub_reprise_nomenclatures`, `pub_reprise_plans`, `pub_reprise_pack`, `pub_reprise_interfaces`, `pub_reprise_ce` (« Enregistrer en brouillon », puis « Appliquer », pour chacune ; par l'API : `PUT /api/publications/<vue>` puis `POST /api/publications/<vue>/appliquer`) ; puis le lien `… → ingenium_app` (lecture) de chacune | « Autoriser » pour chaque lien | Ingenium DI-M2 | `SELECT count(*) FROM keystone.pub_reprise_pid;` répond sans erreur, idem pour chaque vue ; `has_table_privilege('ingenium_app', 'keystone.pub_reprise_pid', 'SELECT')` renvoie `t` pour chacune (dans les 15 minutes pour une vue non reprise). Vues temporaires : retirées (publication et lien) à la demande d'Ingenium après l'import de chaque objet ; les tables de Keystone restent |
| 6.24 | `keystone.pub_equipements_projet` (« Enregistrer en brouillon », « Appliquer » ; ou `PUT` puis `POST …/appliquer`) ; puis `keystone.pub_equipements_projet` → `ingenium_app` (lecture) | « Autoriser » | Ingenium DI-M2 (DI-K3 de Keystone) | `SELECT count(*) FROM keystone.pub_equipements_projet;` répond sans erreur ; `has_table_privilege('ingenium_app', 'keystone.pub_equipements_projet', 'SELECT')` renvoie `t` |

| 6.25 | `clavis.pub_acces` → `modulus_app` et `clavis.pub_acces` → `vector_app` (lecture) | « Autoriser » pour chaque lien | Audit du 01/12/2026 | `has_table_privilege('modulus_app', 'clavis.pub_acces', 'SELECT')` et `has_table_privilege('vector_app', 'clavis.pub_acces', 'SELECT')` renvoient `t` ; ensuite `MODULUS_ACCESS_FROM_CLAVIS=on` et `VECTOR_ACCESS_FROM_CLAVIS=on` peuvent être posées |
| 6.26 | `arche.pub_editer` → `matrix_app` et `crucible.pub_editer` → `matrix_app` (écriture) | « Autoriser » pour chaque lien | M-19, audit du 01/12/2026 | Visionneuse, une table d'Arche puis de Crucible : « Modifiable par l'outil (arche.pub_editer) », « (crucible.pub_editer) » ; « fonction absente » si la migration `0034_pub_editer` d'Arche ou `0030_pub_editer` de Crucible n'est pas passée |
| 6.27 | `matrix.pub_taches` et `matrix.pub_taches_sources` → chaque `<outil>_app` (lecture, 20 liens), une fois l'étape 3.8 jouée | « Autoriser » pour chaque lien | Contrat taches-v1 (Norma 2.4) | `SELECT outil, etat FROM matrix.pub_taches_sources;` répond (dix lignes) ; `has_table_privilege('keystone_app', 'matrix.pub_taches', 'SELECT')` renvoie `t` (dans les 15 minutes : vue de `matrix_app`, posée par `90-droits.sql`). Pour chaque outil qui publie ensuite sa `pub_taches` : publication (« Enregistrer en brouillon », « Appliquer »), lien `<outil>.pub_taches` → `matrix_app` (lecture) ; à la recopie suivante de Matrix (au plus `MATRIX_TACHES_MINUTES`, ou « relire le serveur commun » : `POST /api/synchro`), sa ligne de `pub_taches_sources` passe à `ok`, sans rejouer `97-matrix-taches.sql` |

Une publication refusée à l'application passe à l'état « erreur », avec le message de PostgreSQL ou du contrôle du serveur. La vue reste alors telle qu'elle était : il suffit de corriger, puis d'appliquer de nouveau. Si la visionneuse affiche « ne suit pas la convention » sur une fonction `pub_editer`, c'est l'outil qui doit la corriger, pas Matrix.

## 7. Contrôle final

| | Vérification |
|---|---|
| 7.1 | `SELECT gravite, objet, constat FROM droits.verifier() WHERE gravite = 'erreur';` renvoie un résultat vide. |
| 7.2 | `SELECT vue, lecteur, statut, nature FROM matrix.liens WHERE vue LIKE 'vigie.%' OR vue = 'codex.pub_editer' OR (vue, lecteur) = ('arche.pub_capex', 'codex_app') OR lecteur = 'cursus_app' AND vue LIKE 'codex.%' OR lecteur = 'ingenium_app' OR (vue, lecteur) = ('cursus.pub_salaries', 'clavis_app') ORDER BY 1, 2;` montre les lignes de l'étape 6 en `autorise`. |
| 7.3 | Toutes les vues `pub_` reprises ou créées par Matrix ont `security_barrier=true` : `SELECT n.nspname, c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'v' AND c.relname LIKE 'pub\_%' AND pg_get_userbyid(c.relowner) = 'matrix_gestion' AND NOT coalesce(c.reloptions @> '{security_barrier=true}', false);` renvoie un résultat vide. Une vue appliquée avant le 08/11/2026 le devient au prochain « Appliquer ». |
| 7.4 | Écran Santé de Matrix : liens « appliqués », aucun « à appliquer ». |

## 8. Après la mise en service

Prévenir la session de Matrix : elle passera à FAITE, dans son `REQUESTS.md`, les demandes de Vigie (D13 : lien d'exécution et publication ; D12 : liens d'exécution et publications) de Crucible (M-21), de Codex (CX-01), de Cursus (lot 16), de Clavis (DM-1 à DM-3) et d'Ingenium (DI-M1). Les outils lecteurs peuvent alors activer leur lecture :
- Keystone : avancement des NC et des ECO, état des demandes ;
- Codex : création d'une demande de modification ;
- Crucible : suspensions des moyens d'essai ;
- Codex : miroir des CAPEX d'Arche (aucun redéploiement, la tâche « capex » lit au passage suivant) ;
- Cursus : stockage de ses pièces justificatives dans Codex ;
- Clavis : arrivées et départs lus dans Cursus (`CLAVIS_CURSUS=views`) ;
- Ingenium : sources lues dans la base (projets, articles, documents, ECO, droits, sites) au lieu de son jeu de démonstration.

Ce qui reste hors de cette fiche :
- Cursus doit corriger ses tests `tests/push.test.ts`, qui échouent en CI ; c'est à faire dans le dépôt Cursus.
- Questions ouvertes : M-03 (Lucca et Cursus), P-06 (TLS pour Power BI).
