// « Mes tâches » et « Mes approbations » de Matrix (Norma 2.4, norma/charte/COQUE.md § 2 bis, contrat
// norma/contrats/taches-v1.md § 4). Matrix est la source : il lit sa propre vue matrix.pub_taches (table
// matrix.taches_reunies, remplie par outils/taches.mjs) filtrée sur la personne connectée — identifiant Clavis (`oid` de la
// session, outils/entra.mjs) dans `personne_id`, et dans `pour_le_compte_de` pour ses suppléances — et
// matrix.pub_taches_sources pour le bandeau « <outil> : source indisponible ». Il n'y a donc pas de variable
// MATRIX_SUITE_TASKS (off | simulation | views) : Matrix lit toujours sa base quand MATRIX_DATABASE_URL est posée, et la
// maquette publiée (sans serveur) montre des lignes fictives (tachesSimulees).
// Jamais d'exception : une lecture impossible donne le bandeau « Matrix : source indisponible » et une liste vide.

import { CONTRAT } from './taches.mjs';
import { rowProblems, dedupe, jourMetier } from './taches-regles.mjs';

// Jour métier et lignes fictives : dans taches-regles.mjs, recopié dans la page (la maquette publiée les calcule à
// l'ouverture, jamais à la construction).
export { jourMetier, tachesSimulees } from './taches-regles.mjs';

export const COLONNES_TACHES = CONTRAT.map(c => c.split(':')[0]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


const iso = v => (v instanceof Date ? v.toISOString() : typeof v === 'string' ? v : null);
const jour = v => (v instanceof Date ? jourMetier(v) : typeof v === 'string' ? v.slice(0, 10) : null);

/** Ligne de matrix.pub_taches telle que la page la lit ; null si elle sort du contrat. */
export function ligneTache(r) {
  const l = {
    ...r,
    echeance: r.echeance == null ? null : jour(r.echeance),
    cree_le: iso(r.cree_le) ?? undefined,
    maj_le: iso(r.maj_le) ?? '',
    personne_id: r.personne_id == null ? '' : String(r.personne_id),
    pour_le_compte_de: r.pour_le_compte_de == null ? null : String(r.pour_le_compte_de),
    actions: Array.isArray(r.actions) ? r.actions : [],
    version: r.version == null ? '' : String(r.version),
  };
  return rowProblems(l).length ? null : l;
}

/**
 * Tâches et approbations de la personne dans toute la suite : { lignes, indisponibles }. `personneId` : identifiant
 * Clavis (uuid) ; sans lui, rien n'est lu. Une source est « indisponible » quand Matrix n'a pas pu la lire (illisible)
 * ou qu'elle sort du contrat (hors_contrat) ; un outil qui ne publie pas encore (absente) n'a simplement pas de tâche.
 */
export async function lireMesTaches(db, personneId) {
  if (!UUID.test(String(personneId ?? ''))) return { lignes: [], indisponibles: [] };
  try {
    const { rows } = await db.query(
      `SELECT ${COLONNES_TACHES.map(c => `"${c}"`).join(', ')} FROM matrix.pub_taches
        WHERE personne_id = $1::uuid OR pour_le_compte_de = $1::uuid`, [personneId]);
    const lignes = dedupe(rows.map(ligneTache).filter(Boolean));
    let indisponibles = [];
    try {
      const s = await db.query(`SELECT outil FROM matrix.pub_taches_sources WHERE etat IN ('illisible', 'hors_contrat') ORDER BY outil`);
      indisponibles = s.rows.map(x => x.outil);
    } catch { indisponibles = []; }
    return { lignes, indisponibles };
  } catch (e) {
    console.warn(`[${new Date().toISOString()}] matrix.pub_taches non lue : ${e.message}`);
    return { lignes: [], indisponibles: ['matrix'] };
  }
}

