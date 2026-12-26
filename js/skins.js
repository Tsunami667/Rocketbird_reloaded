// Cosmétiques du Hangar : catalogue, conditions de déblocage et sélection.
import { CONFIG, STOCKAGE } from './config.js';
import { ecrire, lire, lireTop } from './scores.js';

/**
 * Condition : `etoiles` = total d'étoiles attrapées, `distance` = meilleure distance, tous modes.
 * Sans condition, l'élément est disponible d'office. `pastille` est la couleur montrée au Hangar.
 */
export const CATALOGUE = {
  couleur: {
    titre: 'Oiseau',
    options: {
      jaune: { nom: 'Jaune', pastille: '#ffd02e', corps: '#ffd02e', ventre: '#fff0b0', plumes: '#f6b61c' },
      bleu: { nom: 'Bleu', etoiles: 20, pastille: '#4aa8f0', corps: '#4aa8f0', ventre: '#e2f4ff', plumes: '#2f86d4' },
      rouge: { nom: 'Rouge', etoiles: 80, pastille: '#e2445a', corps: '#e2445a', ventre: '#ffe0d2', plumes: '#bd2c48' },
      dore: { nom: 'Doré', distance: 3000, pastille: 'linear-gradient(135deg, #fff2a8, #e79a00 60%, #ffd75a)', corps: '#f5a800', ventre: '#fff1a6', plumes: '#d98600', paillettes: true },
    },
  },
  trainee: {
    titre: 'Traînée',
    options: {
      classique: { nom: 'Classique', pastille: 'linear-gradient(#ffe36b, #ff6a1a)' },
      bleue: { nom: 'Bleue', etoiles: 40, pastille: 'linear-gradient(#d9f6ff, #2f7dff)' },
      arcenciel: { nom: 'Arc-en-ciel', etoiles: 150, pastille: 'conic-gradient(#ff5a5a, #ffd23f, #5fd35f, #3fb8ff, #a26bff, #ff5a5a)' },
    },
  },
  casque: {
    titre: 'Casque',
    options: {
      aviateur: { nom: 'Aviateur', pastille: '#7a4526' },
      soleil: { nom: 'Lunettes noires', distance: 800, pastille: '#25232e' },
      spatial: { nom: 'Spatial', distance: 1800, pastille: 'linear-gradient(135deg, #ffffff 45%, #7fd0ff 45%)' },
    },
  },
};

export const estDebloque = ({ etoiles = 0, distance = 0 }, stats) =>
  stats.etoiles >= etoiles && stats.distance >= distance;

export function lireStats() {
  const nombre = (cle) => Math.max(0, Math.floor(Number(lire(cle)) || 0));
  // La meilleure distance tient compte des parties jouées avant l'arrivée du Hangar
  const tops = Object.keys(CONFIG).map((mode) => lireTop(mode)[0]?.distance ?? 0);
  return { etoiles: nombre(STOCKAGE.etoiles), distance: Math.max(nombre(STOCKAGE.meilleure), ...tops) };
}

/** Ajoute le bilan d'une partie. @returns {string[]} noms des éléments qui viennent d'être débloqués */
export function cumuler(etoiles, distance) {
  const avant = lireStats();
  const apres = { etoiles: avant.etoiles + etoiles, distance: Math.max(avant.distance, distance) };
  ecrire(STOCKAGE.etoiles, apres.etoiles);
  ecrire(STOCKAGE.meilleure, apres.distance);
  return Object.values(CATALOGUE).flatMap(({ titre, options }) => Object.values(options)
    .filter((o) => !estDebloque(o, avant) && estDebloque(o, apres))
    .map((o) => `${titre} ${o.nom.toLowerCase()}`));
}

/** Sélection enregistrée ; tout choix inconnu ou verrouillé revient au premier de sa liste. */
export function lireSkin() {
  let choix = {};
  try { choix = JSON.parse(lire(STOCKAGE.skin)) ?? {}; } catch { /* donnée illisible : valeurs par défaut */ }
  const stats = lireStats();
  return Object.fromEntries(Object.entries(CATALOGUE).map(([type, { options }]) => {
    const id = choix[type];
    const valide = Object.hasOwn(options, id ?? '') && estDebloque(options[id], stats);
    return [type, valide ? id : Object.keys(options)[0]];
  }));
}
export const enregistrerSkin = (skin) => ecrire(STOCKAGE.skin, JSON.stringify(skin));
