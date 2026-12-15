// Comportement de la barre latérale (Norma 3.3, norma/charte/COQUE.md § 2 ter) : équivalent sans TypeScript de
// norma/charte/ds/nav-mode.ts (mêmes noms, mêmes règles ; test/nav-mode.test.mjs compare les constantes). Lu par le
// serveur (classes is-rail / is-narrow posées au rendu, pas de saut) et recopié dans la page par outils/page.mjs.
//   auto : rail d'icônes ; une souris arrêtée sur la barre pendant le délai la déploie par-dessus la page, elle se replie
//          quand la souris la quitte ; un clic direct sur une icône ouvre la page sans déployer (défaut) ;
//   open : toujours déployée ;
//   rail : toujours réduite en rail d'icônes.
export const NAV_MODES = ['auto', 'open', 'rail'];
export const DEFAULT_NAV_MODE = 'auto';
/** Délais avant déploiement au survol, en millisecondes : court, moyen (défaut), long. */
export const NAV_DELAYS = { short: 250, medium: 450, long: 800 };
export const DEFAULT_NAV_DELAY = NAV_DELAYS.medium;
export const DEFAULT_NAV_PREF = { mode: DEFAULT_NAV_MODE, delay: DEFAULT_NAV_DELAY };
/** Même nom dans tous les outils de la suite (écrit et lu). Valeur : `<mode>.<délai>`, ex. `auto.450`. */
export const NAV_COOKIE = 'atrium-nav';

/** Valeur du cookie → préférence. Mode ou délai inconnu : sa valeur par défaut (l'autre partie est gardée). */
export function navPrefOf(value) {
  const [m, d] = String(value ?? '').trim().split('.');
  const mode = NAV_MODES.includes(m) ? m : DEFAULT_NAV_MODE;
  const n = Number(d);
  const delay = d != null && d !== '' && Object.values(NAV_DELAYS).includes(n) ? n : DEFAULT_NAV_DELAY;
  return { mode, delay };
}

/** Préférence → valeur du cookie. */
export function navPrefValue(pref) {
  return `${pref.mode}.${pref.delay}`;
}

/** Préférence d'après un en-tête `Cookie` brut (`a=1; atrium-nav=rail.250`), ou `document.cookie`. */
export function navPrefFromCookieHeader(header) {
  for (const part of String(header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === NAV_COOKIE) return navPrefOf(part.slice(i + 1));
  }
  return DEFAULT_NAV_PREF;
}

/** Cookie à écrire côté navigateur (un an, tout le site). */
export function navPrefCookie(pref) {
  return `${NAV_COOKIE}=${navPrefValue(navPrefOf(navPrefValue(pref)))}; path=/; max-age=31536000; samesite=lax`;
}

/** La grille réserve la colonne du rail (`.coque.is-rail`) : tout mode sauf « toujours déployée ». */
export function isRail(pref) {
  return pref.mode !== 'open';
}

/** La barre est réduite (`.coque-side.is-narrow`) : mode « toujours réduite », ou automatique sans déploiement en cours. */
export function isNarrow(pref, peek) {
  return pref.mode === 'rail' || (pref.mode === 'auto' && !peek);
}

/** Classes de la coque au premier rendu (serveur) : la page source porte celles du défaut (`coque is-rail`,
 * `coque-side is-narrow`) ; on les retire selon la préférence de la personne. */
export function avecNav(page, pref) {
  const p = navPrefOf(navPrefValue(pref ?? DEFAULT_NAV_PREF));
  let html = String(page);
  if (!isRail(p)) html = html.replace('<div class="coque is-rail"', '<div class="coque"');
  if (!isNarrow(p, false)) html = html.replace('<aside class="coque-side is-narrow"', '<aside class="coque-side"');
  return html;
}
