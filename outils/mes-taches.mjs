// « Mes tâches » et « Mes approbations » de Matrix (Norma 2.4, norma/charte/COQUE.md § 2 bis, contrat
// norma/contrats/taches-v1.md § 4). Matrix est la source : il lit sa propre vue matrix.pub_taches (table
// matrix.taches_reunies, remplie par outils/taches.mjs) filtrée sur la personne connectée — identifiant Clavis (`oid` de la
// session, outils/entra.mjs) dans `personne_id`, et dans `pour_le_compte_de` pour ses suppléances — et
// matrix.pub_taches_sources pour le bandeau « <outil> : source indisponible ». Il n'y a donc pas de variable
// MATRIX_SUITE_TASKS (off | simulation | views) : Matrix lit toujours sa base quand MATRIX_DATABASE_URL est posée, et la
// maquette publiée (sans serveur) montre des lignes fictives (tachesSimulees).
// Jamais d'exception : une lecture impossible donne le bandeau « Matrix : source indisponible » et une liste vide.

import { CONTRAT } from './taches.mjs';
import { rowProblems, dedupe, addDays } from './taches-regles.mjs';

export const COLONNES_TACHES = CONTRAT.map(c => c.split(':')[0]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Jour métier de Matrix (AAAA-MM-JJ, heure de Paris) : la seule horloge des tâches. */
export function jourMetier(maintenant = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(maintenant);
}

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

const PERSONNE_DEMO = '00000000-0000-4000-8000-000000000001';
const CODES_DEMO = 'https://{outil}.example';

/** Lignes fictives de la maquette publiée (aucune personne, entreprise ni projet réels), datées du jour métier. */
export function tachesSimulees(today, maintenant = new Date()) {
  const le = maintenant.toISOString();
  const base = { personne_id: PERSONNE_DEMO, pour_le_compte_de: null, resultat: null, sensible: false, decision_a_distance: false, site: null, filiale: null, cree_le: le, maj_le: le };
  const lien = (outil, chemin) => CODES_DEMO.replace('{outil}', outil) + chemin;
  return [
    { ...base, outil: 'keystone', tache_id: 'activity:HLT-026-ENG-12', nature: 'tache', type: 'activity', type_libelle: 'Activité du planning', type_libelle_en: 'Planning activity', objet_ref: 'HLT-026', titre: 'Note de calcul de la charpente, révision B', etat: 'en_cours', echeance: addDays(today, 3), priorite: 'haute', actions: ['ouvrir', 'commenter'], projet: 'HLT-026', lien: lien('keystone', '/projects/HLT-026/schedule'), version: '4' },
    { ...base, outil: 'keystone', tache_id: 'activity:NDC-031-ENG-04', nature: 'tache', type: 'activity', type_libelle: 'Activité du planning', type_libelle_en: 'Planning activity', objet_ref: 'NDC-031', titre: 'Schémas électriques du tableau TGBT', etat: 'a_faire', echeance: addDays(today, -2), priorite: 'normale', actions: ['ouvrir'], projet: 'NDC-031', lien: lien('keystone', '/projects/NDC-031/schedule'), version: '2' },
    { ...base, outil: 'codex', tache_id: 'step:PLA-HLT-0042-B-2', nature: 'approbation', type: 'circuit_step', type_libelle: 'Étape de circuit', type_libelle_en: 'Approval step', objet_ref: 'PLA-HLT-0042', titre: 'Plan d’implantation, révision B — vérification', etat: 'a_faire', echeance: addDays(today, 1), priorite: 'normale', actions: ['ouvrir', 'approuver', 'refuser'], projet: 'HLT-026', lien: lien('codex', '/documents/PLA-HLT-0042'), version: '7' },
    { ...base, outil: 'clavis', tache_id: 'request:AR-0012', nature: 'approbation', type: 'access_request', type_libelle: 'Demande d’accès', type_libelle_en: 'Access request', objet_ref: 'AR-0012', titre: 'Accès en lecture à Matrix', etat: 'a_faire', echeance: null, priorite: 'normale', actions: ['ouvrir', 'approuver', 'refuser'], projet: null, lien: lien('clavis', '/requests'), version: '1' },
    { ...base, outil: 'vigie', tache_id: 'action:AC-260140', nature: 'tache', type: 'action', type_libelle: 'Action QSE', type_libelle_en: 'QHSE action', objet_ref: 'AC-260140', titre: 'Mettre à jour l’analyse de risques du poste de remplissage', etat: 'en_attente', echeance: addDays(today, 12), priorite: 'normale', actions: ['ouvrir'], projet: null, lien: lien('vigie', '/actions?sel=AC-260140'), version: '5' },
    { ...base, outil: 'arche', tache_id: 'gate:CPX-APM-2026-03:G2', nature: 'approbation', type: 'gate', type_libelle: 'Décision de jalon', type_libelle_en: 'Gate decision', objet_ref: 'CPX-APM-2026-03', titre: 'Jalon G2 — ligne de conditionnement', etat: 'faite', resultat: 'approuvee', echeance: addDays(today, -3), priorite: 'haute', actions: ['ouvrir'], projet: null, lien: lien('arche', '/capex/CPX-APM-2026-03'), version: '3' },
  ];
}
