// Données conservées dans le navigateur : Top 10 par mode et préférences.
import { CONFIG, MODE_DEFAUT, STOCKAGE, TAILLE_TOP } from './config.js';

// Le stockage peut être bloqué (navigation privée) : on garde alors tout en mémoire.
const memoire = new Map();
export function lire(cle) {
  try { return localStorage.getItem(cle) ?? memoire.get(cle) ?? null; } catch { return memoire.get(cle) ?? null; }
}
export function ecrire(cle, valeur) {
  memoire.set(cle, String(valeur));
  try { localStorage.setItem(cle, String(valeur)); } catch { /* ignoré */ }
}

export function lireJson(cle, defaut) {
  try { return JSON.parse(lire(cle)) ?? defaut; } catch { return defaut; } // donnée illisible
}

/** @returns {{distance: number, date: number|null}[]} du meilleur au moins bon */
export function lireTop(mode) {
  const brut = lire(STOCKAGE.top + mode);
  if (brut === null) {
    // Reprend le record unique des versions précédentes, jouées avec l'équivalent du mode Normal
    const ancien = mode === MODE_DEFAUT ? Math.floor(Number(lire(STOCKAGE.ancienRecord))) : 0;
    return ancien > 0 ? [{ distance: ancien, date: null }] : [];
  }
  try {
    const liste = JSON.parse(brut);
    return Array.isArray(liste) ? liste.filter((s) => Number.isFinite(s?.distance)).slice(0, TAILLE_TOP) : [];
  } catch { return []; }
}

/** Classe une distance. @returns {number} son rang (1 à 10), ou 0 si elle n'entre pas dans le Top 10 */
export function ajouterAuTop(mode, distance) {
  const top = lireTop(mode);
  // À égalité, le score le plus ancien garde sa place
  const rang = top.filter((s) => s.distance >= distance).length + 1;
  if (distance <= 0 || rang > TAILLE_TOP) return 0;
  top.splice(rang - 1, 0, { distance, date: Date.now() });
  ecrire(STOCKAGE.top + mode, JSON.stringify(top.slice(0, TAILLE_TOP)));
  return rang;
}

export function lireMode() {
  const mode = lire(STOCKAGE.mode);
  return Object.hasOwn(CONFIG, mode ?? '') ? mode : MODE_DEFAUT;
}
export const enregistrerMode = (mode) => ecrire(STOCKAGE.mode, mode);

export function lireSensibilite() {
  const s = Number(lire(STOCKAGE.sensibilite));
  return s >= 0.5 && s <= 2 ? s : 1;
}
export const enregistrerSensibilite = (s) => ecrire(STOCKAGE.sensibilite, s);

export const lireMuet = () => lire(STOCKAGE.muet) === 'oui';
export const enregistrerMuet = (muet) => ecrire(STOCKAGE.muet, muet ? 'oui' : 'non');
