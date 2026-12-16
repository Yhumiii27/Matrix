// Barre à un niveau (Norma 3.4, norma/charte/COQUE.md § 2 quater) : modèle du menu de Matrix et règle des 12 lignes.
// RAIL_MAX_ROWS, railRows et railProblem sont ceux de norma/charte/ds/coque-rules.ts, sans TypeScript (mêmes noms, mêmes
// règles ; test/barre.test.mjs compare la constante). Recopié dans la page par outils/page.mjs (marque BARRE de maquette/source.html).
//   tronc commun (5 entrées, COQUE.md § 2 bis), puis une icône par section (Catalogue, Échanges, Suivi ; Administration,
//   qui n'a qu'une page, devient une entrée), puis la personne seule au pied ; les onze applications reliées sont dans
//   le menu de la personne. Rôles « admin » et « lecture » : même menu (le rôle ne joue que sur les modifications).

/** Lignes que le rail peut tenir sur un écran de 1366 × 768 sans défiler (réponse Q3 du propriétaire, 16 déc. 2026). */
export const RAIL_MAX_ROWS = 12;

/** Lignes du rail : tronc commun + une par section + sélecteurs + la personne au pied. */
export function railRows({ base, sections, selectors = 0 }) {
  return base + sections + selectors + 1;
}

/** Pourquoi une barre ne suit pas le § 2 quater, ou null : 5 sections au plus et RAIL_MAX_ROWS lignes. */
export function railProblem(shape, max = RAIL_MAX_ROWS) {
  if (shape.sections > 5) return `${shape.sections} sections (5 at most)`;
  const rows = railRows(shape);
  return rows > max ? `${rows} rows (${max} at most)` : null;
}

/** Tronc commun : Accueil, Mes tâches, Mes approbations, Publications, Liens entre outils (identifiants d'écran). */
export const MENU_BASE = ['accueil', 'mes-taches', 'mes-approbations', 'publications', 'liens'];

/** Sections par thème : clé, libellé source (anglais, traduit par tr()), icône de outils/icones.mjs, écrans. */
export const MENU_SECTIONS = [
  { key: 'catalogue', label: 'Catalogue', icon: 'books', pages: ['bibliotheque', 'glossaire', 'donnees', 'graphe'] },
  { key: 'echanges', label: 'Exchanges', icon: 'flux', pages: ['flux', 'doublons', 'referentiels', 'correspondances'] },
  { key: 'suivi', label: 'Monitoring', icon: 'gauge', pages: ['qualite', 'sante', 'journal', 'rex'] },
  { key: 'administration', label: 'Administration', icon: 'shield', pages: ['administration'] },
];

/** Forme du rail de Matrix pour railRows / railProblem (aucun sélecteur dans la barre). */
export function formeBarre(sections = MENU_SECTIONS) {
  return { base: MENU_BASE.length, sections: sections.filter(s => s.pages.length).length, selectors: 0 };
}

/** Section d'un écran (clé), ou null pour le tronc commun. */
export function sectionDe(ecran, sections = MENU_SECTIONS) {
  return sections.find(s => s.pages.includes(ecran))?.key ?? null;
}
