// Règles pures de « Mes tâches » et « Mes approbations » (Norma 2.4, norma/charte/COQUE.md § 2 bis, contrat
// norma/contrats/taches-v1.md) : reprise en JavaScript de norma/charte/ds/task-rules.ts pour Matrix, qui n'a ni React ni
// TypeScript. Module pur, sans import : testé à part (test/mes-taches.test.mjs compare ses résultats à ceux de
// task-rules.ts) et recopié dans la page par outils/page.mjs (les « export » y sont retirés), comme outils/recherche.mjs.
// Aucune date figée : le jour (AAAA-MM-JJ) vient de l'horloge du serveur de Matrix (jourMetier de outils/mes-taches.mjs).

export const TASK_STATES = ['a_faire', 'en_cours', 'en_attente', 'faite', 'annulee'];
export const TASK_ACTIONS = ['ouvrir', 'commenter', 'approuver', 'refuser', 'demarrer', 'suspendre', 'reprendre', 'terminer'];
export const KANBAN_COLUMNS = ['a_faire', 'en_cours', 'en_attente', 'faite'];
export const TASK_VIEWS = ['liste', 'kanban', 'calendrier'];
export const TRANSITIONS = { demarrer: 'en_cours', suspendre: 'en_attente', reprendre: 'en_cours', terminer: 'faite' };
export const DUE_BUCKETS = ['retard', 'aujourdhui', 'semaine', 'plus_tard', 'sans_echeance', 'terminee'];

/** Forme d'une ligne de matrix.pub_taches : problèmes (vide = valide), comme rowProblems de la charte. */
export function rowProblems(r) {
  const p = [];
  for (const c of ['outil', 'tache_id', 'type', 'type_libelle', 'titre', 'personne_id', 'lien', 'version', 'maj_le'])
    if (typeof r[c] !== 'string' || !r[c].trim()) p.push(`${c} vide`);
  if (r.nature !== 'tache' && r.nature !== 'approbation') p.push('nature hors domaine');
  if (!TASK_STATES.includes(r.etat)) p.push('etat hors domaine');
  if (r.priorite !== 'normale' && r.priorite !== 'haute') p.push('priorite hors domaine');
  if (!Array.isArray(r.actions) || !r.actions.every(a => TASK_ACTIONS.includes(a))) p.push('actions hors domaine');
  if (r.echeance != null && !/^\d{4}-\d{2}-\d{2}$/.test(r.echeance)) p.push('echeance : AAAA-MM-JJ');
  if (r.resultat != null && r.resultat !== 'approuvee' && r.resultat !== 'refusee') p.push('resultat hors domaine');
  if (r.resultat != null && r.nature !== 'approbation') p.push('resultat réservé aux approbations');
  if (r.resultat != null && r.etat !== 'faite') p.push('resultat sans etat faite');
  if (typeof r.lien === 'string' && !/^https?:\/\//.test(r.lien)) p.push('lien : adresse absolue');
  if (r.sensible === true && r.decision_a_distance === true) p.push('une tâche sensible ne se décide pas à distance');
  return p;
}

/** Une tâche par (outil, tache_id), la plus récente gardée : une tâche n'est comptée qu'une fois. */
export function dedupe(rows) {
  const m = new Map();
  for (const r of rows) {
    const k = `${r.outil}\u0000${r.tache_id}`;
    const cur = m.get(k);
    if (!cur || cur.maj_le < r.maj_le) m.set(k, r);
  }
  return [...m.values()];
}

export const isOpen = r => r.etat !== 'faite' && r.etat !== 'annulee';
export const isLate = (r, today) => isOpen(r) && !!r.echeance && r.echeance < today;

const toDate = iso => new Date(`${iso}T00:00:00Z`);
const toIso = d => d.toISOString().slice(0, 10);
export const addDays = (iso, n) => { const d = toDate(iso); d.setUTCDate(d.getUTCDate() + n); return toIso(d); };
export const mondayOf = iso => addDays(iso, -((toDate(iso).getUTCDay() + 6) % 7));

export function dueBucket(r, today) {
  if (!isOpen(r)) return 'terminee';
  if (!r.echeance) return 'sans_echeance';
  if (r.echeance < today) return 'retard';
  if (r.echeance === today) return 'aujourdhui';
  return r.echeance <= addDays(mondayOf(today), 6) ? 'semaine' : 'plus_tard';
}

const STATE_RANK = Object.fromEntries(TASK_STATES.map((s, i) => [s, i]));
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Tri stable ; sans échéance, une tâche va à la fin quel que soit le sens. Égalité : échéance, puis identifiant. */
export function sortTasks(rows, key = 'echeance', dir = 'asc') {
  const s = dir === 'asc' ? 1 : -1;
  const val = r => key === 'echeance' ? r.echeance ?? '' : key === 'titre' ? r.titre.toLocaleLowerCase('fr') : key === 'outil' ? r.outil
    : key === 'etat' ? String(STATE_RANK[r.etat]) : r.priorite === 'haute' ? '0' : '1';
  return [...rows].sort((a, b) => {
    const va = val(a), vb = val(b);
    if (key === 'echeance' && va !== vb && (!va || !vb)) return va ? -1 : 1;
    if (va !== vb) return s * cmp(va, vb);
    return cmp(a.echeance ?? '9999', b.echeance ?? '9999') || cmp(`${a.outil}:${a.tache_id}`, `${b.outil}:${b.tache_id}`);
  });
}

/** Groupes de la liste (échéance, outil, état ou type) ; groupes vides omis, ordre fixe. */
export function groupTasks(rows, by, today) {
  const keyOf = r => by === 'echeance' ? dueBucket(r, today) : by === 'outil' ? r.outil : by === 'etat' ? r.etat : r.type;
  const m = new Map();
  for (const r of rows) { const k = keyOf(r); m.set(k, [...(m.get(k) ?? []), r]); }
  const order = by === 'echeance' ? [...DUE_BUCKETS] : by === 'etat' ? [...TASK_STATES] : [...m.keys()].sort();
  return order.filter(k => m.has(k)).map(key => ({ key, items: m.get(key) }));
}

/** Colonnes du tableau kanban et leurs cartes (tâches annulées omises). */
export const kanban = rows => KANBAN_COLUMNS.map(state => ({ state, items: sortTasks(rows.filter(r => r.etat === state)) }));

/** L'outil peut-il agir ici sur la ligne ? La sienne toujours ; une autre seulement en phase 2 et si elle l'ouvre. */
export const canActHere = (r, ctx) => r.outil === ctx.tool || (!r.sensible && r.decision_a_distance && ctx.remote === true);

export function moveAction(r, to, ctx) {
  if (r.etat === to || !canActHere(r, ctx)) return null;
  return r.actions.find(x => TRANSITIONS[x] === to) ?? null;
}

export function decisionsHere(r, ctx) {
  if (r.nature !== 'approbation' || !isOpen(r) || !canActHere(r, ctx)) return [];
  return ['approuver', 'refuser'].filter(a => r.actions.includes(a));
}

/** Titre montré hors de l'outil propriétaire : une ligne sensible ne garde que son type (contrat § 3). */
export const shownTitle = (r, tool) => r.sensible && r.outil !== tool ? r.type_libelle : r.titre;

/** Mes approbations : ouvertes, et décidées depuis `recentDays` jours, filtrées (outil, type outil:type, échéance). */
export function filterApprovals(rows, f, today, recentDays = 7) {
  const since = addDays(today, -recentDays);
  return sortTasks(rows.filter(r => {
    if (r.nature !== 'approbation' || r.etat === 'annulee') return false;
    if (!isOpen(r) && r.maj_le.slice(0, 10) < since) return false;
    if (f.outil && r.outil !== f.outil) return false;
    if (f.type && `${r.outil}:${r.type}` !== f.type) return false;
    const b = dueBucket(r, today);
    if (f.due === 'retard') return b === 'retard';
    if (f.due === 'semaine') return b === 'retard' || b === 'aujourdhui' || b === 'semaine';
    if (f.due === 'sans_echeance') return b === 'sans_echeance';
    return true;
  }));
}

export const toolsOf = rows => [...new Set(rows.map(r => r.outil))].sort();
export const typesOf = rows => {
  const m = new Map();
  for (const r of rows) m.set(`${r.outil}:${r.type}`, r.type_libelle);
  return [...m.entries()].sort((a, b) => cmp(a[1], b[1])).map(([value, label]) => ({ value, label }));
};

/** Pastilles du tronc commun : tâches et approbations ouvertes de la personne, chacune comptée une fois. */
export function baseCounts(rows) {
  const open = dedupe(rows).filter(isOpen);
  return { tasks: open.filter(r => r.nature === 'tache').length, approvals: open.filter(r => r.nature === 'approbation').length };
}

/** Semaines complètes (lundi en tête) du mois qui contient `iso`. */
export function monthWeeks(iso) {
  const first = `${iso.slice(0, 7)}-01`;
  const nextMonth = toDate(first); nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  const last = addDays(toIso(nextMonth), -1);
  const weeks = [];
  for (let d = mondayOf(first); d <= last; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  return weeks;
}
export const weekDays = iso => Array.from({ length: 7 }, (_, i) => addDays(mondayOf(iso), i));

/** Tâches par jour d'échéance (une tâche sans échéance n'est pas au calendrier). */
export function byDay(rows) {
  const m = new Map();
  for (const r of rows) if (r.echeance && r.etat !== 'annulee') m.set(r.echeance, [...(m.get(r.echeance) ?? []), r]);
  return m;
}

export function shiftPeriod(iso, mode, step) {
  if (mode === 'semaine') return addDays(mondayOf(iso), 7 * step);
  const d = toDate(`${iso.slice(0, 7)}-01`); d.setUTCMonth(d.getUTCMonth() + step);
  return toIso(d);
}

/** Jour métier de Matrix (AAAA-MM-JJ, heure de Paris) : la seule horloge des tâches. */
export function jourMetier(maintenant = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(maintenant);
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
