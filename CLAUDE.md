# Matrix — consignes pour les sessions Claude

@norma/REGLES.md

Les règles ci-dessus sont les règles communes de la suite Atrium : copie versionnée de Norma (`norma/VERSION`), contrôlée
par `npm run norma:check` ; elles se changent dans le dépôt `Yhumiii27/Norma`, jamais ici. Ce qui suit est propre à Matrix.

- Répondre en français.
- L'administration de l'infrastructure Atrium (GitHub, Coolify, serveur PostgreSQL commun) suit
  `docs/delegation-claude.md` : ce que Claude fait seul, ce qu'il fait après un « validé », ce qu'il ne fait jamais.
- Reste à faire de Matrix : tenu dans Norma (`reste-a-faire/matrix.json`, page globale
  https://claude.ai/artifact/Rs7kooJdowShdYUqNS8jQf ; REGLES § 3), plus de liste propre à Matrix.
- Interface : chaînes sources anglaises traduites par `outils/i18n.mjs` (`tr('…')` dans `maquette/source.html`, français
  par défaut, cookie `matrix-lang`, sélecteur FR / EN juste avant le bouton d'affichage ; page de connexion par `t()` de
  `outils/acces.mjs` ; un contexte en fin de source, `tr('Applied#publication')`, départage deux traductions et ne
  s'affiche pas ; contrôle `test/i18n.test.mjs`) ; le texte saisi et les données ne passent jamais par `tr()`. Icônes Phosphor par `outils/icones.mjs` ; formulaires dans le panneau latéral
  (`panneau()` de la page) ; listes d'outils par `outils/registre.mjs`.
- Mise en service sur le serveur commun : `docs/mise-en-service.md` ; installation directe sur le serveur interne (sans
  Docker, répétée le 24 novembre 2026) : `docs/installation-directe.md`. Décisions : `docs/decisions.md`.
- Port de Matrix : 3700 (registre de Norma, défaut de `serveur.mjs`) ; l'image Docker garde le port interne 3000.
- Affichage sombre / clair : cookie `atrium-theme`, attribut `data-theme` posé par `serveur.mjs` (`outils/theme.mjs`) ;
  thèmes et jetons pris dans `norma/charte/nocturne.css`, jamais recopiés.
- Coque commune de Norma 2.0, logo de Norma 2.3 (`norma/charte/COQUE.md`) : `maquette/source.html` écrit le HTML de la coque avec les classes
  de `norma/charte/coque.css` (barre latérale `.coque-side` et recherche de pages ⌘K, un en-tête `.coque-header` par écran,
  paire langue / affichage `.coque-prefs` empilée en dernier, barre supérieure et tiroir ≤ 1024 px, panneau
  `.coque-panel` 640 px) ; `serveur.mjs` sert `/charte/nocturne.css`, `touch.css` et `coque.css`, que la maquette publiée
  (`npm run maquette`) recopie dans la page.
- Barre à un niveau (Norma 3.4, `norma/charte/COQUE.md` § 2 quater) : barre fixe ; tronc commun puis une icône par section
  (Catalogue, Échanges, Suivi ; Administration en entrée), 10 lignes (`outils/barre.mjs` : `MENU_BASE`, `MENU_SECTIONS`,
  `railProblem`, recopié dans la page, `test/barre.test.mjs`) ; rail : volet `.coque-flyout` (clic, arrêt court en « toujours
  réduite »), barre déployée : accordéon d'une section ; pied = la personne seule, les applications reliées dans son menu.
- Logo de Matrix (Norma 2.3.0, `norma/charte/COQUE.md` § 2 et § 8 bis) : `outils/page.mjs` recopie
  `norma/charte/logos/matrix.svg` dans la marque de la barre latérale (`.coque-logo-mark`, 26 px) et de la barre supérieure
  (`.coque-topbar-mark`, 20 px) et en favicon (`<link rel="icon">` en adresse `data:`), dans la page servie comme dans la
  maquette publiée ; marques `<!--LOGO-MARQUE-->`, `<!--LOGO-BARRE-->`, `<!--FAVICON-->` de `maquette/source.html`.
- Tronc commun des menus, Mes tâches et Mes approbations (Norma 2.4, `norma/charte/COQUE.md` § 2 bis) : bloc
  `<nav class="coque-nav coque-base-nav" id="base-nav">` sous la recherche ⌘K (`BASE` de `maquette/source.html` : Accueil,
  Mes tâches `#mes-taches`, Mes approbations `#mes-approbations`, Publications, Liens entre outils), puis les sections par
  thème (`GROUPE`). Matrix lit sa propre vue `matrix.pub_taches` filtrée sur l'identifiant Clavis de la session (`oid`) dans
  `personne_id` ou `pour_le_compte_de`, et `matrix.pub_taches_sources` (illisible, hors contrat) pour le bandeau
  (`outils/mes-taches.mjs`, route `GET /api/taches`) : pas de variable `MATRIX_SUITE_TASKS`. Règles reprises de
  `task-rules.ts` de la charte dans `outils/taches-regles.mjs` (recopié dans la page, comparé à la charte par
  `test/mes-taches.test.mjs`) ; la maquette publiée montre des tâches fictives (`tachesSimulees`). Une décision se prend
  dans l'outil propriétaire (lien profond `lien`).
- Barre latérale en verre (Norma 3.3, `norma/charte/COQUE.md` § 2 ter) : rail d'icônes par défaut, déployé par-dessus la
  page quand la souris s'arrête (250 / 450 / 800 ms), replié à la sortie, clic direct sur une icône sans déploiement,
  bouton épingle `.coque-pin` et son menu ; préférence dans le cookie commun `atrium-nav` (`auto.450`…). Règles de
  `nav-mode.ts` de la charte reprises dans `outils/nav-mode.mjs` (recopié dans la page, constantes comparées par
  `test/nav-mode.test.mjs`) ; `serveur.mjs` pose `is-rail` / `is-narrow` au premier rendu (`avecNav`) ; comportement
  `BarreNav` de `maquette/source.html` ; tiroir ≤ 1024 px inchangé.
