# Matrix

Outil du service informatique pour gérer les bases de données de la suite Atrium (Keystone, Codex, Cursus, Vigie, Arche, Crucible, Clavis, Modulus, Vector, Ingenium ; liste tirée du registre de Norma, `norma/registre/outils.json`). Il propose :
- une bibliothèque des tables ;
- un graphe des liens entre tables et entre logiciels ;
- la liste des doublons à trancher ;
- le suivi des changements de schéma ;
- une **sonde** qui lit elle-même le serveur PostgreSQL commun : tables, colonnes, clés, liens, commentaires, vues `pub_` et droits de chaque outil, reportés dans la bibliothèque et les graphes sans attendre de déclaration ;
- l'**état de santé** des tables et des liens (écran « Santé des données ») ;
- le **registre des liens entre outils** (écran « Liens entre outils ») : Matrix autorise ou refuse chaque lecture d'une vue `pub_` par un autre outil, et `infra/postgres/partage/90-droits.sql` l'applique.

## À lire

| Fichier | Contenu |
|---|---|
| `docs/proposition.md` | La proposition : constats, écrans, architecture, feuille de route, questions ouvertes. |
| `docs/doublons-a-trancher.md` | Les 20 groupes de tables en double, avec les options et celle qui est proposée. |
| `docs/declaration-des-tables.md` | Comment une table créée dans un outil arrive dans la bibliothèque de Matrix. |
| `docs/architecture-postgres.md` § 8 quinquies | Sonde, état de santé et registre des liens (Matrix « dataverse »). |
| `docs/delegation-claude.md` | Ce que Claude fait seul, ce qu'il fait après un « validé » (serveur commun, Coolify, demandes aux autres outils), ce qu'il ne fait jamais (alignée sur `norma/REGLES.md` § 10 le 24/11/2026). |
| Reste à faire | Tenu dans Norma, pour toute la suite : `reste-a-faire/matrix.json` du dépôt Norma, page globale https://claude.ai/artifact/Rs7kooJdowShdYUqNS8jQf (REGLES § 3). Matrix ne tient plus de liste propre ; les écarts E-01 à E-15 de `docs/proposition.md` § 6 y sont repris. |
| `docs/mise-en-service.md` | Fiche de mise en service sur le serveur commun : socle, migrations des outils, partage, Entra ID, déploiement, demandes à traiter dans l'écran Publications, contrôles SQL. |
| `maquette/matrix.html` | Maquette navigable, à ouvrir dans un navigateur (données réelles des quatre dépôts). |

## Organisation

```
data/catalogue.json        schéma des 4 bases (généré par le collecteur)
data/historique.json       tables et colonnes ajoutées ou supprimées (généré)
data/flux.json             flux entre logiciels, systèmes externes, points d'attention (saisi)
data/usages.json           écrans de chaque outil et tables lues ou écrites (saisi)
data/doublons.json         groupes de doublons et options (saisi)
data/referentiels.json     sites, organigramme, pays de départ (D14, D15, D17)
data/declarations/         schémas lus par la sonde (origine « serveur ») ou déclarés par les outils (/data/declarations en production)
data/references.json       références entre outils contrôlées par la sonde (valeurs orphelines)
data/sante.json            état de santé calculé à chaque lecture du serveur commun (généré ; /data/sante.json en production)
integration/declarer-schema.mjs   module à ajouter dans chaque outil
serveur.mjs                       serveur de Matrix : la page, les API, la lecture périodique du serveur commun
outils/saisies-pg.mjs             glossaire métier et règles de qualité saisis par la DSI sur le serveur commun (M-04)
outils/qualite.mjs                règles de qualité des données : validation, requêtes en lecture seule, incidents (E-09)
outils/historique-pg.mjs          historique des schémas sur le serveur commun (matrix.historique_schemas), aligné avec historique.json
outils/visionneuse.mjs            visionneuse des données : lecture seule, colonnes ouvertes à Matrix seulement, pages, tri, filtre
outils/entra.mjs                  connexion par Microsoft Entra ID (OpenID Connect, rôles Administrateur et Lecture, E-02)
outils/acces.mjs                  accès par mot de passe : page de connexion, session signée, en-tête Basic des scripts
outils/sonde.mjs                  lecture du serveur commun (rôle matrix_app) et registre des liens (matrix.liens)
outils/sante.mjs                  règles et calcul de l'état de santé des tables et des liens
outils/collecteur.mjs             lit les schémas (serveur commun, puis déclaration de l'outil, puis code source lu sans rien exécuter) et compare
outils/recherche.mjs              recherche plein texte du catalogue (recopiée dans la page)
outils/litteral.mjs               lit un objet littéral JavaScript sans l'exécuter (déclaration TABLES de Cursus)
outils/edition.mjs                documentation, décisions, référentiels, journal (/data/edition.json)
outils/referentiels-pg.mjs        référentiels écrits dans le schéma matrix du serveur commun (pays, zones, filiales, sites, organigramme)
outils/consultation.mjs           journal unifié, REX unifié et correspondances d'identifiants lus sur le serveur commun
outils/page.mjs                   construit la page à partir de maquette/source.html et des données
outils/i18n.mjs                   langue de l'interface : chaînes sources anglaises, dictionnaire français, cookie matrix-lang (FR par défaut)
outils/icones.mjs                 icônes Phosphor de la page, tracés tirés de @phosphor-icons/web (aucun CDN)
outils/registre.mjs               listes d'outils tirées du registre de Norma (norma/registre/outils.json)
outils/construire-maquette.mjs    assemble maquette/matrix.html (version publiée comme artefact)
outils/generer-liste-doublons.mjs génère docs/doublons-a-trancher.md
maquette/source.html              source de la maquette
```

## Commandes

Node 22 ou plus récent. Deux dépendances (`cytoscape` pour le graphe, `pg` pour la sonde du serveur commun) : `npm install`.

```bash
npm start                                # serveur Matrix sur http://localhost:3700 (port du registre de Norma)
node outils/collecteur.mjs ..            # relire les schémas dans les dépôts voisins et comparer
node outils/construire-maquette.mjs      # reconstruire maquette/matrix.html
node outils/generer-liste-doublons.mjs   # régénérer docs/doublons-a-trancher.md
npm test                                 # tests (node --test, dossier test/) ; MATRIX_TEST_DATABASE_URL=postgres://matrix_app:…@hôte/atrium
                                         # ajoute ceux du serveur commun (base d'essai seulement)
bash scripts/ci-socle.sh                 # rejoue le socle sur un PostgreSQL d'essai et contrôle les droits (PGHOST, mots de passe)
```

**Intégration continue** (`.github/workflows/ci.yml`, à chaque demande de fusion et sur `main`) :
- job `tests` : `npm test` sans base, puis contrôle que `maquette/matrix.html` est à jour (`npm run maquette`) ;
- job `socle` : l'image `infra/postgres` est construite et démarrée comme en production (`init/` joué au premier démarrage). Ensuite :
  - `scripts/ci-socle.sh` : `10` et `12` en `matrix_app`, `appliquer-liens.sh` deux fois (le second passage ne doit rien appliquer), `96`, `droits.verifier()` sans erreur, `verifier-droits.sql`, rejeu du socle ;
  - les tests qui demandent une base.

Pour relire les schémas, les dépôts `keystone/`, `codex/`, `cursus/`, `vigie/`, `arche/` et `crucible/` doivent être clonés à côté de `Matrix/` (ou dans le dossier passé en argument).

## Mise en ligne (Docker, Coolify)

Le `Dockerfile` à la racine installe la dépendance et lance `node serveur.mjs`. Réglages à donner à l'hébergeur :

| Réglage | Valeur |
| --- | --- |
| Type de construction (Build Pack) | `Dockerfile` |
| Branche | celle qui contient le `Dockerfile` (`main` une fois la demande de fusion acceptée) |
| Port interne (Ports Exposes) | `3000` |
| Volume persistant | `/data` (catalogue à jour, historique des schémas, déclarations reçues) |
| Variable d'environnement | `MATRIX_TOKENS` : un jeton par outil (`outil=jeton,…`) qui identifie l'appelant ; sans jeton, déclarations et demandes refusées. `MATRIX_TOKEN` (ancien jeton commun) n'est accepté que tant que `MATRIX_TOKENS` est vide |
| Variable d'environnement | `MATRIX_MOT_DE_PASSE` : mot de passe d'accès à Matrix (identifiant libre, enregistré dans le journal). Sans lui, la consultation est ouverte et les modifications sont refusées. Évitez « $ » (Coolify peut l'interpréter) |
| Variables d'environnement | Connexion nominative par Microsoft Entra ID (décision M-06, écart E-02), toutes nécessaires : `MATRIX_ENTRA_TENANT_ID`, `MATRIX_ENTRA_CLIENT_ID`, `MATRIX_ENTRA_CLIENT_SECRET`, `MATRIX_PUBLIC_URL` (adresse publique en `https://`, base de l'URI de retour `/auth/retour`), `MATRIX_SESSION_SECRET` (32 caractères au moins, `openssl rand -base64 48`). Facultatives : `MATRIX_ENTRA_ROLE_ADMIN` (défaut `Matrix.Administrateur`), `MATRIX_ENTRA_ROLE_LECTURE` (défaut `Matrix.Lecture`), `MATRIX_ENTRA_ISSUER` (autre émetteur). Une configuration incomplète est signalée au démarrage et laissée inactive |
| Variable d'environnement | `MATRIX_DATABASE_URL` : `postgres://matrix_app:<MATRIX_APP_PASSWORD>@atrium-postgres:5432/atrium`. (Avant le renommage du serveur en service, `docs/renommage-atrium.md` : `epc2i-postgres:5432/epc2i`.) Active la sonde : lecture du serveur commun au démarrage puis toutes les heures, état de santé, registre des liens. Sans elle, Matrix vit des déclarations et du code des dépôts |
| Variable d'environnement | `MATRIX_GESTION_DATABASE_URL` : `postgres://matrix_gestion:<MATRIX_GESTION_PASSWORD>@atrium-postgres:5432/atrium`. Matrix applique lui-même les publications (vues `pub_` des outils) et les décisions sur les liens, tout de suite (décision M-18). Sans elle, les publications restent en brouillon et les liens attendent `appliquer-liens.sh` |
| Variables d'environnement | Alertes de la DSI par e-mail (décision M-14, écart E-05), avec l'inscription Entra ID de Matrix : `MATRIX_ALERTES_DESTINATAIRES` (adresses séparées par des virgules ; les alertes sont actives dès qu'elle est posée) et `MATRIX_ALERTES_EXPEDITEUR` (boîte d'envoi, par exemple `matrix@…`). Une configuration incomplète est signalée au démarrage et laissée inactive |
| Variable d'environnement | `MATRIX_SYNCHRO_MINUTES` (facultative) : intervalle entre deux lectures, 60 par défaut ; 0 : au démarrage et à la demande seulement |
| Contrôle de santé | intégré à l'image (`GET /api/sante`) ; rien à configurer |

- Le catalogue embarqué dans l'image sert de point de départ. À chaque déploiement, il est comparé au catalogue du volume : les écarts vont dans l'historique.
- Avec `MATRIX_MOT_DE_PASSE`, Matrix ouvre sa page de connexion (`/connexion`) : identifiant et mot de passe. L'identifiant saisi signe les modifications dans le journal. Une connexion réussie ouvre une session de 12 heures (cookie signé, lié au mot de passe : le changer ferme toutes les sessions) ; `/deconnexion` la ferme. Un mot de passe refusé est dit sur la page et écrit dans le journal du conteneur (« connexion refusée pour … ») ; 10 échecs par quart d'heure depuis une même adresse bloquent la connexion pour cette adresse. Les scripts et l'API passent l'en-tête `Authorization: Basic` (`curl -u identifiant:mot-de-passe`). Matrix n'envoie jamais `WWW-Authenticate` : la fenêtre d'identification du navigateur, qui revenait en boucle quand le mot de passe ne correspondait pas exactement à la variable, n'apparaît plus. `/api/sante` et la réception des déclarations (`POST /api/declarations`, jeton) restent accessibles sans mot de passe.
- **Le mot de passe est refusé alors qu'il est juste ?** Le journal du conteneur le dit au démarrage quand la variable commence ou finit par des espaces (ignorés), est entourée de guillemets (ils comptent) ou contient « $ » (Coolify, sans l'option « littéral », remplace `$mot` par une valeur vide : choisissez un mot de passe sans « $ » ou cochez cette option).
- **Connexion par Microsoft Entra ID** (décision M-06, écart E-02). Avec les variables `MATRIX_ENTRA_*`, la page `/connexion` propose « Se connecter avec Microsoft » à la place du mot de passe (OpenID Connect, code d'autorisation avec PKCE, state et nonce ; jeton d'identité contrôlé : émetteur, audience, signature, expiration). Le rôle vient des rôles applicatifs de l'application Matrix dans Entra ID : **Administrateur** (la DSI : consultation et modifications, décision M-04) ou **Lecture** (consultation seule, toute modification refusée en 403). Un compte sans l'un de ces rôles, ou non affecté à l'application, voit « Accès non autorisé » et n'ouvre pas de session. Le nom Microsoft signe les modifications dans le journal ; l'en-tête de Matrix affiche la personne connectée, son rôle et « Se déconnecter ». Session de 12 heures, cookie signé par `MATRIX_SESSION_SECRET` (le changer ferme toutes les sessions). `MATRIX_MOT_DE_PASSE` ne sert plus qu'aux scripts (en-tête `Authorization: Basic`, rôle administrateur). Mise en service :
  1. Entra ID › Inscriptions d'applications › Nouvelle inscription « Matrix », comptes de l'annuaire seulement ; URI de redirection (Web) : `https://<adresse de Matrix>/auth/retour`.
  2. Rôles d'application : `Matrix.Administrateur` et `Matrix.Lecture` (membres : utilisateurs et groupes) ; Applications d'entreprise › Matrix : « Affectation requise » à Oui, puis affecter les personnes ou les groupes à leur rôle.
  3. Certificats et secrets : un secret client ; le reporter dans `MATRIX_ENTRA_CLIENT_SECRET` avec l'ID de l'annuaire et l'ID d'application, `MATRIX_PUBLIC_URL` et `MATRIX_SESSION_SECRET` dans Coolify, puis redéployer. Le journal du conteneur doit afficher « Connexion par Microsoft Entra ID ».
  L'authentification HTTP de Coolify, si elle reste active, s'affiche avant la page de Matrix.
- **Avec l'authentification HTTP de Coolify** (activée sur tous les domaines du groupe pour qu'aucun outil ne soit visible de tous) : elle reste devant Matrix et c'est sa fenêtre qui s'affiche en premier, avec ses identifiants. Le navigateur transmet ensuite ces identifiants à Matrix dans l'en-tête `Authorization: Basic`. Avant cette correction, Matrix les comparait à `MATRIX_MOT_DE_PASSE` et, s'ils différaient, redemandait la fenêtre : la boucle. Désormais :
  - `MATRIX_MOT_DE_PASSE` égal au mot de passe de Coolify : une seule fenêtre, celle de Coolify, et Matrix accepte les mêmes identifiants (l'identifiant de Coolify signe alors les modifications dans le journal) ;
  - `MATRIX_MOT_DE_PASSE` différent : la fenêtre de Coolify, puis la page de connexion de Matrix, sans boucle ; chacun y saisit son nom, qui signe ses modifications.
- Ce que le service informatique saisit dans Matrix (documentation des tables, décisions, référentiels, journal) est enregistré dans `/data/edition.json`. **Avec le serveur commun** (écart E-04, `partage/15-matrix-edition.sql` joué), la documentation, les décisions et le journal vivent dans le schéma `matrix` (`documentation`, `decisions_doublons`, `journal` en ajout seul) et `edition.json` n'en est plus que la copie locale. Chaque modification se fait dans une transaction qui verrouille la fiche et écrit son entrée de journal ; une modification préparée sur une version dépassée (quelqu'un a enregistré entre-temps) est refusée (code 409, message « rechargez la fiche ») au lieu d'écraser la précédente. Au premier démarrage qui trouve ces tables vides, le contenu d'`edition.json` y est repris. Le contrôle de version vaut aussi sans serveur commun.
- **Alertes de la DSI par e-mail** (décision M-14, écart E-05, `outils/alertes.mjs`). À chaque lecture du serveur commun, Matrix envoie un seul message aux adresses de `MATRIX_ALERTES_DESTINATAIRES`, par Microsoft Graph, depuis la boîte `MATRIX_ALERTES_EXPEDITEUR`. Il signale ce qui demande une action :
  - tables et colonnes supprimées, ou structure changée sans migration, avec leur impact : vues `pub_` qui les lisent (lignage `pg_depend`) et outils autorisés à lire ces vues. Les ajouts de tables ou de colonnes ne cassent aucun lecteur : ils restent dans l'historique, sans message ;
  - demandes d'accès en attente dans « Liens entre outils » ;
  - incidents de qualité des données ouverts.
  Chaque alerte n'est envoyée qu'une fois (`/data/alertes.json`). Un envoi refusé est retenté à la lecture suivante, et `/api/sante` (champ `alertes`) dit l'état : dernier envoi, dernière erreur. Mise en service : dans Entra ID › Inscriptions d'applications › Matrix › Autorisations des API, ajouter Microsoft Graph › **permission d'application `Mail.Send`** et accorder le consentement administrateur ; puis limiter l'application à la seule boîte d'envoi par une stratégie d'accès d'Exchange Online (`New-ApplicationAccessPolicy -AppId <ID d'application> -PolicyScopeGroupId matrix@… -AccessRight RestrictAccess`). Sans ces variables, rien n'est envoyé : l'écran Santé montre les mêmes éléments.
- **Historique des schémas sur le serveur commun** (suite d'E-04, `partage/16-matrix-historique.sql` joué) : les changements de schéma (tables et colonnes ajoutées, retirées ou modifiées, migrations, changements hors migration) sont enregistrés dans `matrix.historique_schemas`, un événement par ligne, en ajout seul. À chaque lecture du serveur commun, Matrix y envoie les événements de `/data/historique.json` qu'elle n'a pas encore (une empreinte évite les doublons), puis réécrit `historique.json` d'après la table, qui fait foi : un volume perdu ne perd plus l'historique. `/api/sante` (champ `historique`) dit où il est tenu.
- **Référentiels sur le serveur commun** (écart E-01, `docs/proposition.md` § 6). Avec `MATRIX_DATABASE_URL`, chaque enregistrement de l'écran Référentiels est d'abord écrit dans les tables `matrix.pays`, `zones`, `filiales`, `sites` et `organigramme` (rôle `matrix_app`, une transaction par enregistrement), que les outils lisent par les vues `matrix.pub_*`. Une contrainte du schéma qui refuse la liste annule tout : rien n'est écrit, ni en base ni dans `edition.json`. Une ligne retirée de la liste est désactivée en base (`actif = false`), jamais supprimée : les outils gardent son code. Au démarrage, une liste déjà saisie dans Matrix est réécrite sur le serveur si elle en diffère (Matrix fait foi : D14, D15, D17, D21) ; une liste jamais saisie est reprise du serveur (amorçage de `partage/10-matrix-referentiels.sql`). Ensuite, à chaque lecture du serveur, un écart (modification faite en SQL, par exemple) est seulement signalé dans `/api/etat` et `/api/sante`, jusqu'au prochain démarrage ou au prochain enregistrement. Sans `MATRIX_DATABASE_URL`, les référentiels restent dans `edition.json` et n'atteignent pas les outils.
- **Journal unifié, retours d'expérience, correspondances** (écart E-11). Avec `MATRIX_DATABASE_URL`, trois écrans lisent ce que le serveur commun réunit pour Matrix :
  - « Journal unifié » : `matrix.journal_unifie` (D18), du plus récent au plus ancien, par pages de 100. Filtres : outil, recherche, code projet, période en jours de Paris.
  - « Retours d'expérience » : `matrix.rex_unifie` (D22), REX des projets (Keystone) et des CAPEX (Arche). Filtres : outil, catégorie, projet ou CAPEX, recherche.
  - « Correspondances » : `matrix.correspondances`, à décider : valider (clé commune modifiable), rejeter, à créer, abandonner, retirer. Un rejet, un abandon ou un retrait est motivé ; les contraintes de la table contrôlent la forme de la clé.
  - API : `GET /api/journal`, `GET /api/rex`, `GET /api/correspondances`, `POST /api/correspondances`.
- **Sources du catalogue** (écart E-14). Par outil, dans cet ordre :
  1. la lecture du serveur commun par la sonde (`declarations/<outil>.serveur.json`) ;
  2. la déclaration envoyée par l'outil (`declarations/<outil>.json`, qui ne peut jamais se faire passer pour le serveur) ;
  3. le code des dépôts voisins, lu sans rien exécuter : expressions régulières pour les migrations Drizzle, lecteur de données littérales pour `TABLES` de Cursus. Une instruction de migration non reconnue est signalée dans l'écran Administration ;
  4. le catalogue embarqué.
  Les colonnes sensibles viennent de la liste du serveur commun (`droits.colonnes_sensibles`, convention du socle et ajouts du service informatique), lue par la sonde et gardée dans `/data/sensibles.json` ; sans serveur commun, de la liste du socle du dépôt (`init/03-droits.sql`). Une liste changée sur le serveur recalcule le catalogue à la lecture suivante (écart E-08, partie technique). Les colonnes que le serveur ferme à Matrix sont aussi marquées sensibles.
- **Historique des schémas et migrations** (écart E-06). À chaque collecte, l'historique (`data/historique.json`) détaille chaque changement avec avant et après :
  - colonne ajoutée, retirée, ou dont le type, la nullité ou le défaut change ;
  - clé primaire, unicité ou clé étrangère ajoutée ou retirée ;
  - quand la source d'un outil change (code → serveur), un seul événement « source changée », sans comparer les colonnes, dont l'écriture diffère.
  La fiche de chaque table a un onglet « Historique ». La sonde lit aussi le journal des migrations de chaque outil (`__drizzle_migrations` ou `schema_migrations` de son schéma). Une structure qui change sans nouvelle migration appliquée est signalée (« changement hors migration », état attention dans « Santé › Migrations ») jusqu'à la migration suivante.
- **Lignage et flux observés** (écart E-07). Pour chaque vue `pub_`, la sonde lit les colonnes dont elle dépend (`pg_depend`) et sa définition (`pg_get_viewdef`). `outils/lignage.mjs` en tire, pour chaque colonne publiée, sa ou ses colonnes sources : telle quelle, transformée, ou calculée. Une source n'est gardée que si `pg_depend` la confirme. La fiche d'une table montre, dans l'onglet « Liens », les vues qui la publient, colonne par colonne. L'écran « Flux » marque chaque flux saisi « observé » (un lien appliqué lui correspond) ou « non observé », et liste les flux observés sur le serveur qu'aucun flux saisi ne décrit, hors lectures de Matrix.
- **Recherche et tables les plus lues** (écart E-13). La recherche de l'en-tête et de la Bibliothèque porte sur le nom des tables, leurs colonnes et commentaires de colonnes, leur description, la documentation saisie dans Matrix, leur domaine et les flux qui les touchent. Elle ignore accents et majuscules. Chaque mot doit être trouvé ; `"…"` cherche une expression entière. Les résultats sont triés par pertinence, avec la raison sous chaque table ; les flux et doublons qui correspondent sont proposés en plus. Avec le serveur commun, la Bibliothèque montre les lectures de chaque table (parcours séquentiels et par index depuis le dernier redémarrage du serveur), avec un tri « Plus lues » ; l'accueil liste les tables les plus lues.
- **Exports et API de lecture du catalogue** (écart E-12). Le menu « Exporter » de la Bibliothèque exporte la sélection en cours (outil, domaine, recherche). Seule la structure est exportée, jamais les données des tables :
  - tables ou colonnes en CSV (séparateur `;`, UTF-8 avec BOM : s'ouvre tel quel dans Excel ; une cellule commençant par `=`, `+`, `-` ou `@` est neutralisée) ;
  - dictionnaire de données en HTML autonome, imprimable en PDF depuis le navigateur ;
  - diagramme entité-relation Mermaid (`erDiagram`), lisible par GitHub, les wikis ou mermaid.live.
  API, derrière le même mot de passe que l'écran ; paramètres `outil`, `domaine` et `q` (même recherche que la page) :
  - `GET /api/catalogue/tables` : liste des tables ;
  - `GET /api/catalogue/tables/:outil/:table` : fiche complète (colonnes, liens, vues `pub_` qui la publient, état de santé) ;
  - `GET /api/export/tables.csv`, `colonnes.csv`, `dictionnaire.html`, `schema.mmd`.
- **Visionneuse des données** (demande du 05/11/2026). Écran « Visionneuse des données » et bouton « Voir les données » de la fiche d'une table : le contenu d'une table ou d'une vue d'un outil, lu sur le serveur commun, page par page (25 à 200 lignes), tri par colonne, filtre « contient » sur une colonne, nombre de lignes (exact si le comptage tient en 3 s, sinon estimé). Règle du socle « Matrix lit tout, sauf les colonnes sensibles » : seules les colonnes ouvertes à `matrix_app` sont lues (jamais de `SELECT *`) ; une colonne de `droits.colonnes_sensibles` apparaît avec un cadenas, une table entièrement fermée n'est pas lue. Transaction en lecture seule bornée à 10 s ; textes tronqués à 500 caractères, binaires résumés à leur taille. Ouverte aux rôles Administrateur et Lecture (décision M-20 du 05/11/2026 ; l'éditeur reste au rôle Administrateur) ; chaque consultation est écrite dans le journal du conteneur, avec le rôle (« visionneuse : … lit … »). API : `GET /api/donnees?outil=&table=&page=&par=&tri=&sens=&colonne=&contient=`.
- **Éditeur de la visionneuse, par les outils** (demande et choix du 05/11/2026). Ajouter, corriger ou retirer des lignes (les options d'une liste, par exemple) depuis la visionneuse, sans que Matrix écrive lui-même dans les tables d'un outil (M-18) : l'outil fournit une fonction générique `pub_editer(p_table, …)` pour toutes ses tables, ou une fonction `pub_editer_<table>` (convention `docs/edition-par-les-outils.md` : signature, `SECURITY DEFINER`, `search_path` fixé, règles et journal de l'outil, retrait éventuellement par archivage), et le lien d'écriture `matrix_app` → cette fonction est décidé dans « Liens entre outils ». La visionneuse propose alors « Ajouter une ligne », « Corriger » et « Retirer » (clé primaire lisible exigée), avec un motif obligatoire transmis à l'outil avec le nom de la personne ; sinon elle dit pourquoi la table reste en lecture seule. `POST /api/donnees/editer`, rôle Administrateur, journalisé dans Matrix. Décision du 05/11/2026 : l'admin IT peut modifier toutes les données, sauf les données sensibles RGPD, que Matrix ne transmet jamais (colonnes de `droits.colonnes_sensibles` refusées avant l'appel). Les colonnes (structure) ne se modifient pas depuis Matrix : elles appartiennent aux migrations des outils.
- **Glossaire métier** (écart E-08, décision M-04 : tenu par la DSI). Écran « Glossaire métier » : termes, définitions, synonymes, domaine, propriétaire et colonnes des outils qui portent chaque terme (`outil.table.colonne`, contrôlées sur le catalogue). Enregistrés dans `matrix.glossaire` (`partage/17-matrix-glossaire-qualite.sql`), version contrôlée comme la documentation, chaque modification journalisée ; un terme retiré reste lisible (« Afficher les termes retirés »). La fiche d'une table montre les termes de ses colonnes. API : `GET /api/glossaire`, `PUT /api/glossaire`. Sur le serveur commun seulement.
- **Qualité des données** (écart E-09). Règles par table, saisies par la DSI dans l'écran « Santé des données › Qualité des données » (`matrix.regles_qualite`, `partage/17`, reprises de `data/regles-qualite.json` au premier passage ; ajout, modification, retrait, version contrôlée, journal ; `PUT /api/qualite/regles`). Sans serveur commun, les règles de `data/regles-qualite.json` s’appliquent. Types : fraîcheur, valeurs vides, unicité, plage (dont « pas de date future »), valeurs admises, avec une gravité. La sonde les contrôle à chaque lecture du serveur commun (`outils/qualite.mjs`) : une transaction en lecture seule bornée à 15 s par règle, colonnes nommées, jamais une colonne sensible ou fermée (règle « non contrôlable »). Les incidents s'ouvrent au premier constat et se closent au premier contrôle conforme (`/data/incidents-qualite.json`). Écran « Santé des données › Qualité des données », API `GET /api/qualite`. Douze règles de départ (codes projet et CAPEX uniques, révisions de Codex, dates futures dans Vigie et Keystone, matricule de paie…), à compléter avec chaque outil.
- **Demandes d'accès des outils** (écart E-10). Un outil demande lui-même à lire la vue `pub_` d'un autre (ou à écrire par sa fonction `pub_`) : `POST /api/demandes` avec le jeton de l'outil (`MATRIX_TOKENS`, module `integration/demander-acces.mjs`), suivi par `GET /api/demandes?outil=…`. La demande arrive dans « Liens entre outils » (compteur du menu, filtre « À traiter ») et dans le journal ; un lien autorisé n'est jamais rétrogradé, un lien refusé ne repasse en demande que par l'administration. Détail : `docs/declaration-des-tables.md`. Alerte par e-mail ou Teams : attend la décision M-14.
- **Registre des liens.** Une décision prise dans l'écran « Liens entre outils » est écrite dans `matrix.liens` (journalisée dans `matrix.liens_journal`). Avec `MATRIX_GESTION_DATABASE_URL`, Matrix l'applique tout de suite sur une vue qu'il a reprise (M-18) : droit posé pour un lien autorisé, retiré pour un lien refusé. Sinon, ou pour une vue pas encore reprise, elle prend effet au passage suivant de `infra/postgres/partage/90-droits.sql`, rejoué dans les 15 minutes par la tâche planifiée `infra/postgres/partage/appliquer-liens.sh`, qui reste le rattrapage et le contrôle.
- **Demandes à traiter** (`data/publications-depot.json`). Publications et liens préparés dans Matrix pour les demandes des outils (par exemple `keystone.pub_projets` avec `categorie`, `vigie.pub_etudes_securite` attendue avec son contrat, les vues ECR / ECO de Vigie, les liens de Power BI). L'écran « Publications » les montre face au registre du serveur commun et les enregistre, les applique ou les autorise d'un clic ; rien ne s'applique sans cette action. Ce dépôt remplace les copies de vues des fichiers de partage (lot M17-3).
- **Power BI** (demande M-14 d'Arche) : rôle `bi_reader` (`BI_READER_PASSWORD`, facultatif ; sans lui, pas de connexion), transactions en lecture seule, aucune table. Il ne lit que les vues `pub_` que le registre des liens lui accorde (lecteur « Power BI » dans « Liens entre outils »). Reste à exposer le serveur en TLS (question P-06).
- **Écritures entre outils** (décision M-18, lot P4). Un outil écrit chez un autre par une fonction `pub_<verbe>_<objet>` que le propriétaire fournit dans son schéma (`SECURITY DEFINER`, `search_path` fixé, `REVOKE EXECUTE … FROM PUBLIC`) : elle applique ses règles et son journal. Le droit de l'exécuter est un lien du registre, de nature « écriture » (`matrix.liens.nature = 'execution'`), demandé et décidé dans « Liens entre outils » comme une lecture. Matrix l'applique tout de suite par `droits.accorder_execution` (fonction du socle, qui ne pose le droit que pour un lien autorisé et une fonction bien protégée) : `matrix_gestion` ne reçoit jamais le droit d'exécuter une fonction d'un outil. `90-droits.sql` et `appliquer-liens.sh` rattrapent et retirent les droits hors registre ; `droits.verifier()` signale une fonction `pub_` exécutable par tous (erreur) ou mal protégée (attention).
- **Publications des outils** (décision M-18, lot P2, `outils/publications.mjs`). Matrix définit les vues `pub_` des outils, ce que chacun publie, et les applique avec le rôle `matrix_gestion` :
  - un brouillon s'enregistre dans `matrix.publications` : mode « colonnes » (une table de l'outil, des colonnes choisies et leur nom publié, un filtre) ou mode « sql » (requête complète, pour les jointures et les agrégats) ;
  - l'application se fait en une transaction : `CREATE OR REPLACE VIEW` (PostgreSQL refuse de retirer, renommer ou changer de type une colonne publiée ; un changement incompatible passe par une vue `…_v2`), contrôles du socle (`droits.verifier()` : aucune colonne sensible, aucune table d'un autre schéma), droits des lecteurs d'après le registre des liens, journal. Un échec annule tout et la publication passe à l'état « erreur » avec le message ;
  - une publication se retire (vue supprimée, ligne gardée au registre) seulement quand aucun lien autorisé ne la lit ;
  - API : `GET /api/publications`, `GET /api/publications/:vue`, `PUT /api/publications/:vue` (brouillon), `POST /api/publications/:vue/appliquer`, `POST /api/publications/:vue/retirer` (`{ motif }`).
  - Écran « Publications » (lot P3) : liste par outil et par état (appliquée, brouillon, erreur, retirée) avec colonnes et lecteurs ; fiche d'une publication : choix de la table et des colonnes (nom publié, colonnes sensibles grisées, colonnes déjà publiées verrouillées) ou requête SQL, description, boutons « Enregistrer le brouillon », « Appliquer sur le serveur » et « Retirer », contrat publié, lecteurs, journal ; « Nouvelle publication » ; vues pas encore reprises. Une décision dans « Liens entre outils » indique si le droit a été posé tout de suite.
- Si vous préférez l'authentification HTTP de Coolify à `MATRIX_MOT_DE_PASSE`, les outils déclarent leurs tables avec `MATRIX_URL=https://identifiant:mot-de-passe@matrix.votre-domaine` ; le jeton part dans l'en-tête `X-Matrix-Token`. Les deux peuvent se cumuler (voir ci-dessus).
