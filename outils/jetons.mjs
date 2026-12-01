// Jetons des outils (audit du 01/12/2026) : chaque outil de la suite a son propre jeton (MATRIX_TOKENS, paires
// outil=jeton), qui l'identifie quand il déclare son schéma ou demande un lien. Il n'agit que pour lui-même : une
// déclaration ou une demande au nom d'un autre outil est refusée. L'ancien jeton unique MATRIX_TOKEN reste accepté tant
// que MATRIX_TOKENS n'est pas posée (l'outil appelant n'est alors pas identifié ; avertissement au démarrage).

import { timingSafeEqual } from 'node:crypto';
import { AUTRES_OUTILS } from './registre.mjs';

export const JETON_MIN = 32;

/**
 * Lit MATRIX_TOKENS : « keystone=…, codex=… » (séparateurs virgule, point-virgule, espace ou retour à la ligne).
 * Renvoie { jetons: Map(outil → jeton), erreurs } ; un outil hors du registre de Norma (Matrix exclu), un outil ou un
 * jeton répété, un jeton de moins de 32 caractères sont des erreurs. Les jetons ne figurent jamais dans les messages.
 */
export function lireJetons(texte) {
  const jetons = new Map(), erreurs = [], vus = new Set();
  for (const paire of String(texte ?? '').split(/[,;\s]+/).filter(Boolean)) {
    const i = paire.indexOf('=');
    const outil = i > 0 ? paire.slice(0, i).trim().toLowerCase() : '', jeton = i > 0 ? paire.slice(i + 1).trim() : '';
    if (!outil || !jeton) { erreurs.push('MATRIX_TOKENS : paires outil=jeton attendues'); continue; }
    if (!AUTRES_OUTILS.includes(outil)) { erreurs.push(`MATRIX_TOKENS : outil inconnu « ${outil} » (registre de Norma, Matrix exclu)`); continue; }
    if (jetons.has(outil)) { erreurs.push(`MATRIX_TOKENS : ${outil} a deux jetons`); continue; }
    if (jeton.length < JETON_MIN) { erreurs.push(`MATRIX_TOKENS : le jeton de ${outil} doit avoir ${JETON_MIN} caractères au moins`); continue; }
    if (vus.has(jeton)) { erreurs.push(`MATRIX_TOKENS : le jeton de ${outil} est déjà celui d’un autre outil`); continue; }
    vus.add(jeton); jetons.set(outil, jeton);
  }
  return { jetons, erreurs };
}

const egal = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

/** Jeton reçu d'une requête : en-tête X-Matrix-Token, sinon Authorization: Bearer. */
export const jetonRecu = entetes => String(entetes['x-matrix-token'] ?? String(entetes.authorization ?? '').replace(/^Bearer /, ''));

/** true si Matrix accepte des jetons d'outils (MATRIX_TOKENS, ou l'ancien MATRIX_TOKEN). */
export const jetonsActifs = ({ jetons, token }) => jetons.size > 0 || Boolean(token);

/**
 * Identifie l'appelant. Avec MATRIX_TOKENS : { outil } pour le jeton d'un outil, sinon null (MATRIX_TOKEN n'est plus
 * accepté). Sans MATRIX_TOKENS : { outil: null } pour l'ancien jeton unique (appelant non identifié), sinon null.
 * Chaque comparaison est en temps constant et toutes sont faites.
 */
export function identifierOutil(recu, { jetons, token }) {
  if (!recu) return null;
  if (jetons.size) {
    let trouve = null;
    for (const [outil, jeton] of jetons) if (egal(recu, jeton) && !trouve) trouve = outil;
    return trouve ? { outil: trouve } : null;
  }
  return token && egal(recu, token) ? { outil: null } : null;
}

/**
 * Contrôle qu'un appelant agit pour lui-même : `demande` est l'outil nommé dans la requête. Renvoie l'outil retenu, ou
 * lève une erreur (code 403) quand un outil identifié nomme un autre outil.
 */
export function outilAutorise(appelant, demande) {
  const nomme = String(demande ?? '').trim();
  if (appelant.outil === null) return nomme;   // ancien jeton unique : comme avant, l'outil nommé fait foi
  if (nomme && nomme !== appelant.outil) {
    const e = new Error(`le jeton de ${appelant.outil} n’agit que pour ${appelant.outil} (reçu « ${nomme} »)`);
    e.code = 403; throw e;
  }
  return appelant.outil;
}
