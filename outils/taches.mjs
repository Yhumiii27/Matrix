// Tâches et approbations de toute la suite (contrat taches-v1 de Norma 2.4, § 4 ; décision du propriétaire du 03/12/2026,
// M-34) : Matrix recopie chaque <outil>.pub_taches dans sa table matrix.taches_reunies, que lit la vue matrix.pub_taches
// (infra/postgres/partage/97-matrix-taches.sql). Aucune vue pub_ de Matrix ne dépend ainsi d'un autre schéma : le
// contrôle de 90-droits.sql reste entier.
//
// Pour chaque outil, en une transaction : la vue est contrôlée, les lignes de l'outil sont remplacées par celles de sa
// vue (WHERE outil = l'outil qui publie), puis sa ligne de matrix.taches_sources est mise à jour.
//   - absente : lignes de l'outil retirées (il ne publie plus rien) ;
//   - illisible (droit manquant, lecture de la vue en échec) ou hors_contrat (colonnes, ou ligne refusée par une
//     contrainte de la table) : les lignes de la recopie précédente sont gardées, la source est signalée (message ; recopie_le inchangée).
// Seules les 24 colonnes du contrat sont lues et recopiées. Les noms de schéma viennent de OUTILS (registre de Norma),
// contrôlés et cités comme identifiants ; aucune donnée n'entre dans le texte d'une requête.

import { AUTRES_OUTILS } from './registre.mjs';

/** Outils lus : registre de Norma sauf Matrix (même liste que l'amorçage de 97-matrix-taches.sql). */
export const OUTILS = AUTRES_OUTILS;

/** Contrat v1 (taches-v1.md § 2), dans l'ordre : nom:type (format_type de PostgreSQL). */
export const CONTRAT = [
  'outil:text', 'tache_id:text', 'nature:text', 'type:text', 'type_libelle:text', 'type_libelle_en:text',
  'objet_ref:text', 'titre:text', 'personne_id:uuid', 'pour_le_compte_de:uuid', 'etat:text', 'resultat:text',
  'echeance:date', 'priorite:text', 'actions:text[]', 'decision_a_distance:boolean', 'sensible:boolean',
  'projet:text', 'site:text', 'filiale:text', 'lien:text', 'version:text', 'cree_le:timestamp with time zone',
  'maj_le:timestamp with time zone'];

const NOMS = CONTRAT.map(c => c.split(':')[0]);
const COLONNES = NOMS.map(n => `"${n}"`).join(', ');

/** Identifiant SQL cité, pour un code d'outil du registre seulement (lettres minuscules). */
export function identifiant(outil) {
  if (typeof outil !== 'string' || !/^[a-z]+$/.test(outil)) throw new Error(`code d'outil invalide : ${outil}`);
  return `"${outil}"`;
}

/** Contrôle des colonnes d'une vue (liste nom:type dans l'ordre) : null si conforme, sinon le message. */
export function ecartContrat(outil, colonnes) {
  const debut = (colonnes ?? []).slice(0, CONTRAT.length);
  if (debut.length === CONTRAT.length && debut.every((c, i) => c === CONTRAT[i])) return null;
  return `colonnes de ${outil}.pub_taches différentes du contrat taches-v1 : ${(colonnes ?? []).join(', ') || 'aucune'}`;
}

/** Erreur de PostgreSQL pendant la recopie : une ligne refusée par une contrainte de la table (classe 23) est hors
 * contrat ; toute autre erreur (droit, lecture de la vue en échec, connexion) rend la source illisible. */
export function etatErreur(e) {
  return /^23/.test(String(e?.code ?? '')) ? 'hors_contrat' : 'illisible';
}

/** Les tables de 97-matrix-taches.sql existent-elles ? */
export async function tachesDisponibles(db) {
  const { rows: [r] } = await db.query(`SELECT to_regclass('matrix.taches_reunies') IS NOT NULL AND to_regclass('matrix.taches_sources') IS NOT NULL AS ok`);
  return r.ok;
}

async function noterSource(db, outil, etat, message, { recopie = false } = {}) {
  await db.query(
    `INSERT INTO matrix.taches_sources AS s (outil, etat, verifie_le, message, nb_lignes, recopie_le)
     VALUES ($1, $2, now(), $3, (SELECT count(*) FROM matrix.taches_reunies WHERE outil = $1), CASE WHEN $4 THEN now() END)
     ON CONFLICT (outil) DO UPDATE SET etat = excluded.etat, verifie_le = excluded.verifie_le, message = excluded.message,
       nb_lignes = excluded.nb_lignes, recopie_le = CASE WHEN $4 THEN excluded.recopie_le ELSE s.recopie_le END`,
    [outil, etat, message, recopie]);
}

/** Recopie d'un outil : { outil, etat, message, lignes }. */
export async function recopierOutil(db, outil) {
  const vue = `${identifiant(outil)}.pub_taches`;
  let etat, message = null, lignes = null;
  await db.query('BEGIN');
  try {
    // Une recopie à la fois pour un outil (deux instances, ou une recopie manuelle pendant la planifiée).
    await db.query(`SELECT pg_advisory_xact_lock(hashtext('matrix.taches_reunies'), hashtext($1))`, [outil]);
    const { rows: [v] } = await db.query(
      `SELECT c.oid IS NOT NULL AS existe, c.oid IS NOT NULL AND has_table_privilege(c.oid, 'SELECT') AS lisible,
              (SELECT array_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) ORDER BY a.attnum)
                 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped) AS colonnes
         FROM (SELECT to_regclass($1) AS oid) r LEFT JOIN pg_class c ON c.oid = r.oid`, [`${outil}.pub_taches`]);
    if (!v.existe) {
      etat = 'absente';
      message = `${outil}.pub_taches n'est pas publiée`;
      await db.query('DELETE FROM matrix.taches_reunies WHERE outil = $1', [outil]);
    } else if (!v.lisible) {
      etat = 'illisible';
      message = `${outil}.pub_taches n'est pas accordée à matrix_app (lien « ${outil}.pub_taches → matrix_app ») ; lignes précédentes gardées`;
    } else if ((message = ecartContrat(outil, v.colonnes))) {
      etat = 'hors_contrat';
      message += ' ; lignes précédentes gardées';
    } else {
      await db.query('DELETE FROM matrix.taches_reunies WHERE outil = $1', [outil]);
      const r = await db.query(`INSERT INTO matrix.taches_reunies (${COLONNES}) SELECT ${COLONNES} FROM ${vue} WHERE outil = $1`, [outil]);
      etat = 'ok';
      lignes = r.rowCount;
    }
    await noterSource(db, outil, etat, message, { recopie: etat === 'ok' || etat === 'absente' });
    await db.query('COMMIT');
  } catch (e) {
    await db.query('ROLLBACK').catch(() => {});
    etat = etatErreur(e);
    message = `lecture de ${outil}.pub_taches en échec (${e.code ?? 'erreur'} : ${e.message}) ; lignes précédentes gardées`;
    lignes = null;
    await noterSource(db, outil, etat, message);
  }
  return { outil, etat, message, lignes };
}

/** Recopie de tous les outils : { le, sources: [...], ok, lignes }. Une source en échec n'arrête pas les autres. */
export async function recopierTaches(db, outils = OUTILS) {
  if (!await tachesDisponibles(db)) throw new Error('tables absentes : jouez partage/97-matrix-taches.sql (rôle matrix_app)');
  const sources = [];
  for (const o of outils) sources.push(await recopierOutil(db, o));
  const { rows: [t] } = await db.query('SELECT count(*)::int AS n FROM matrix.taches_reunies');
  return { le: new Date().toISOString(), sources, ok: sources.filter(s => s.etat === 'ok').length, lignes: t.n };
}
