// Cosmétiques du Hangar : catalogue, solde d'étoiles, achats et sélection.
import { CONFIG, STOCKAGE } from './config.js';
import { ecrire, lire, lireJson, lireTop } from './scores.js';

const BEC = ['#ff8a1f', '#e86d10'];

/**
 * `prix` : coût en étoiles, à payer une fois au Hangar. `distance` : élément de prestige, qui ne
 * s'achète pas et se gagne en atteignant ce record, tous modes. Sans l'un ni l'autre, il est offert.
 * `pastille` est l'aperçu montré sur la carte.
 * Les couleurs de l'oiseau et de la fusée sont ici ; les formes et les effets sont dans oiseau.js.
 */
export const CATALOGUE = {
  couleur: {
    titre: 'Oiseau',
    options: {
      jaune: { nom: 'Jaune', pastille: '#ffd02e', corps: '#ffd02e', ventre: '#fff0b0', plumes: '#f6b61c', bec: BEC },
      bleu: { nom: 'Bleu', prix: 40, pastille: '#4aa8f0', corps: '#4aa8f0', ventre: '#e2f4ff', plumes: '#2f86d4', bec: BEC },
      rose: { nom: 'Rose', prix: 100, pastille: '#ff8cc0', corps: '#ff8cc0', ventre: '#ffe8f2', plumes: '#ea62a2', bec: BEC },
      vert: { nom: 'Vert', prix: 120, pastille: '#1fb583', corps: '#1fb583', ventre: '#dcfbe9', plumes: '#138a68', bec: BEC },
      rouge: { nom: 'Rouge', prix: 200, pastille: '#e2445a', corps: '#e2445a', ventre: '#ffe0d2', plumes: '#bd2c48', bec: BEC },
      noir: { nom: 'Noir', prix: 350, pastille: '#35334a', corps: '#3b394f', ventre: '#5c5a78', plumes: '#26243a', bec: ['#8d8a9c', '#6b687c'] },
      blanc: { nom: 'Blanc', distance: 1500, pastille: 'linear-gradient(135deg, #ffffff 55%, #9fb0c6 55%)', corps: '#f6f8fc', ventre: '#ffffff', plumes: '#93a5bd', bec: ['#ffb52b', '#ee8a1c'] },
      dore: { nom: 'Doré', distance: 3000, pastille: 'linear-gradient(135deg, #fff2a8, #e79a00 60%, #ffd75a)', corps: '#f5a800', ventre: '#fff1a6', plumes: '#d98600', bec: BEC, paillettes: true },
    },
  },
  fusee: {
    titre: 'Fusée',
    options: {
      classique: { nom: 'Classique', pastille: 'linear-gradient(#ffffff 35%, #ea3f33 35%)', corps: '#ea3f33', nez: '#ffffff', ailerons: '#ffc531', tuyere: '#6b7280' },
      retro: { nom: 'Rétro', prix: 80, pastille: 'repeating-linear-gradient(#2f6fd6 0 5px, #ffffff 5px 10px)', corps: '#ffffff', nez: '#2f6fd6', ailerons: '#2f6fd6', tuyere: '#8a93a3' },
      requin: { nom: 'Requin', prix: 180, pastille: 'linear-gradient(#e23b34 38%, #ffffff 38% 52%, #8496a8 52%)', corps: '#8496a8', nez: '#e23b34', ailerons: '#66788b', tuyere: '#4a5360' },
      chrome: { nom: 'Chromée', prix: 280, pastille: 'linear-gradient(135deg, #8f9dad, #ffffff 45%, #7f8d9e 60%, #dfe7ef)', corps: '#b9c6d4', nez: '#e9f0f7', ailerons: '#93a3b5', tuyere: '#4d5866' },
      or: { nom: 'Noire et or', distance: 2500, pastille: 'linear-gradient(#f0b62c 38%, #25232e 38%)', corps: '#2b2936', nez: '#f0b62c', ailerons: '#f0b62c', tuyere: '#a8761a' },
    },
  },
  trainee: {
    titre: 'Traînée',
    options: {
      classique: { nom: 'Classique', pastille: 'linear-gradient(#ffe36b, #ff6a1a)' },
      bleue: { nom: 'Bleue', prix: 80, pastille: 'linear-gradient(#d9f6ff, #2f7dff)' },
      rose: { nom: 'Fumée rose', prix: 140, pastille: 'radial-gradient(#ffd9ec, #ff6fb5)' },
      flocons: { nom: 'Flocons', prix: 220, pastille: 'radial-gradient(#ffffff 25%, #8ccbff)' },
      etincelles: { nom: 'Étincelles', prix: 320, pastille: 'radial-gradient(#fffbe0 20%, #ffb81f 60%, #c97800)' },
      arcenciel: { nom: 'Arc-en-ciel', prix: 450, pastille: 'conic-gradient(#ff5a5a, #ffd23f, #5fd35f, #3fb8ff, #a26bff, #ff5a5a)' },
    },
  },
  casque: {
    titre: 'Casque',
    options: {
      aviateur: { nom: 'Aviateur', pastille: '#7a4526' },
      bandana: { nom: 'Bandana', prix: 60, pastille: 'radial-gradient(#ffffff 22%, #dc3636 26%)' },
      soleil: { nom: 'Lunettes noires', prix: 100, pastille: '#25232e' },
      bonnet: { nom: 'Bonnet', prix: 150, pastille: 'linear-gradient(#ffffff 25%, #d8433f 25% 72%, #ffffff 72%)' },
      chantier: { nom: 'Chantier', prix: 220, pastille: 'linear-gradient(#ffbf1f 68%, #d98f00 68%)' },
      spatial: { nom: 'Spatial', distance: 2000, pastille: 'linear-gradient(135deg, #ffffff 45%, #7fd0ff 45%)' },
      couronne: { nom: 'Couronne', prix: 550, pastille: 'radial-gradient(#e2445a 24%, #f5b81c 28%)' },
    },
  },
};

const nombreEnregistre = (cle) => Math.max(0, Math.floor(Number(lire(cle)) || 0));

export function lireStats() {
  // La meilleure distance tient compte des parties jouées avant l'arrivée du Hangar
  const tops = Object.keys(CONFIG).map((mode) => lireTop(mode)[0]?.distance ?? 0);
  return { etoiles: nombreEnregistre(STOCKAGE.etoiles), distance: Math.max(nombreEnregistre(STOCKAGE.meilleure), ...tops) };
}

// ---------- Étoiles ----------

/** Étoiles à dépenser. À la première lecture, toutes celles attrapées avant la boutique sont créditées. */
export function lireSolde() {
  if (lire(STOCKAGE.solde) === null) ecrire(STOCKAGE.solde, lireStats().etoiles);
  return nombreEnregistre(STOCKAGE.solde);
}

/** Une étoile attrapée est enregistrée aussitôt : elle n'est pas perdue si le jeu est fermé en vol. */
export function crediterEtoile() {
  ecrire(STOCKAGE.solde, lireSolde() + 1);
  ecrire(STOCKAGE.etoiles, lireStats().etoiles + 1);
}

/** Récompense de défi : elle s'ajoute au solde, mais pas au total d'étoiles attrapées en vol. */
export function recevoirEtoiles(nombre) {
  ecrire(STOCKAGE.solde, lireSolde() + nombre);
  if (nouvelAbordable(nombre)) ecrire(STOCKAGE.nouveautes, 'oui');
}

/** Les `gain` dernières étoiles du solde ont-elles mis un nouvel élément à portée ? */
function nouvelAbordable(gain) {
  const solde = lireSolde(), debloques = lireDebloques();
  return Object.entries(CATALOGUE).some(([type, { options }]) => Object.entries(options)
    .some(([id, { prix }]) => prix > solde - gain && prix <= solde && !debloques.has(`${type}/${id}`)));
}

// ---------- Possessions ----------

/** Éléments possédés, sous la forme 'type/id' : offerts, gagnés ou achetés. Rien n'est jamais repris. */
export function lireDebloques() {
  const { distance: record } = lireStats(), acquis = lireJson(STOCKAGE.debloques, []);
  const debloques = new Set(Array.isArray(acquis) ? acquis : []);
  const avant = debloques.size;
  for (const [type, { options }] of Object.entries(CATALOGUE)) {
    for (const [id, { prix, distance = 0 }] of Object.entries(options)) {
      if (!prix && record >= distance) debloques.add(`${type}/${id}`);
    }
  }
  if (debloques.size > avant) ecrire(STOCKAGE.debloques, JSON.stringify([...debloques]));
  return debloques;
}

/** Achète un élément et déduit son prix. @returns {boolean} faux si l'achat est impossible */
export function acheter(type, id) {
  const { prix } = CATALOGUE[type].options[id], solde = lireSolde(), debloques = lireDebloques();
  if (!prix || prix > solde || debloques.has(`${type}/${id}`)) return false;
  ecrire(STOCKAGE.solde, solde - prix);
  ecrire(STOCKAGE.debloques, JSON.stringify([...debloques, `${type}/${id}`]));
  return true;
}

/**
 * Enregistre la distance d'une partie, où `etoiles` ont été attrapées.
 * @returns {string[]} noms des éléments de prestige qui viennent d'être gagnés
 */
export function cumuler(etoiles, distance) {
  const avant = lireDebloques();
  ecrire(STOCKAGE.meilleure, Math.max(lireStats().distance, distance));
  const gagnes = [...lireDebloques()].filter((cle) => !avant.has(cle));
  // Pastille aussi quand cette partie a rendu un nouvel élément abordable
  if (gagnes.length || nouvelAbordable(etoiles)) ecrire(STOCKAGE.nouveautes, 'oui');
  return gagnes.map((cle) => {
    const [type, id] = cle.split('/');
    return `${CATALOGUE[type].options[id].nom} (${CATALOGUE[type].titre.toLowerCase()})`;
  });
}

/** Y a-t-il du nouveau (gagné ou abordable) depuis la dernière visite du Hangar ? */
export const aDesNouveautes = () => lire(STOCKAGE.nouveautes) === 'oui';
export const oublierNouveautes = () => ecrire(STOCKAGE.nouveautes, 'non');

/** Sélection enregistrée ; tout choix inconnu ou verrouillé revient au premier de sa liste. */
export function lireSkin() {
  const choix = lireJson(STOCKAGE.skin, {}), debloques = lireDebloques();
  return Object.fromEntries(Object.entries(CATALOGUE).map(([type, { options }]) => {
    const id = choix[type];
    const valide = Object.hasOwn(options, id ?? '') && debloques.has(`${type}/${id}`);
    return [type, valide ? id : Object.keys(options)[0]];
  }));
}
export const enregistrerSkin = (skin) => ecrire(STOCKAGE.skin, JSON.stringify(skin));

/** Tenue tirée parmi les éléments possédés, différente de `actuelle` dès que c'est possible. */
export function tirerSkin(actuelle) {
  const debloques = lireDebloques();
  const choix = Object.entries(CATALOGUE).map(([type, { options }]) =>
    [type, Object.keys(options).filter((id) => debloques.has(`${type}/${id}`))]);
  const varie = choix.some(([, ids]) => ids.length > 1);
  let skin;
  do {
    skin = Object.fromEntries(choix.map(([type, ids]) => [type, ids[Math.floor(Math.random() * ids.length)]]));
  } while (varie && choix.every(([type]) => skin[type] === actuelle[type]));
  return skin;
}
