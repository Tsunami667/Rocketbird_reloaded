// Séquences scriptées : couloir de barrières, allée d'arbres et grange à traverser.
//
// Chacune est décrite dans son propre repère : `x` par rapport à l'axe d'entrée,
// `s` en mètres depuis le début de la séquence, dans le sens du vol.
import { VOL } from './config.js';
import { borner, hasard } from './outils.js';

const QUART = Math.PI / 2;
const choisir = (liste) => liste[Math.floor(Math.random() * liste.length)];

/** Passage un peu plus large dans les modes faciles. */
const demiPassage = (mode) => 2.9 + mode.corridorMargin * 0.9;

const SEQUENCES = {
  /** Deux rangées parallèles de clôtures en bois, dans le sens du vol. */
  couloir({ mode }) {
    const type = Math.random() < 0.7 ? 'barriere' : 'cloture';
    const pas = type === 'barriere' ? 4.65 : 5.3;
    const pans = Math.round(hasard(40, 60) / pas), longueur = pans * pas;
    const demi = demiPassage(mode), objets = [];
    for (let i = 0; i < pans; i++) {
      for (const cote of [-1, 1]) objets.push({ type, x: cote * demi, s: (i + 0.5) * pas, rot: QUART });
    }
    const etoiles = choisir([0, 1, 1, 2]);
    for (let i = 0; i < etoiles; i++) {
      objets.push({ type: 'etoile', x: hasard(-1, 1) * (demi - 2.2), s: longueur * (etoiles === 1 ? hasard(0.4, 0.75) : 0.35 + i * 0.4) });
    }
    return { objets, longueur, demi: demi + 6 };
  },

  /** Chemin droit ou en S entre deux haies d'arbres serrés. */
  allee({ mode, vitesse }) {
    const droite = Math.random() < 0.3, demi = demiPassage(mode) + 1.3, objets = [];
    // Un S s'allonge avec la vitesse, pour laisser le temps d'enchaîner les deux virages
    const longueur = droite ? hasard(50, 70) : borner(vitesse * 3.2, 75, 125) * hasard(0.95, 1.1);
    // Le virage le plus serré demande 75 % de ce que l'oiseau peut tourner
    const pente = (VOL.vitesseLaterale / vitesse) * 0.75;
    const ampleur = droite ? 0 : choisir([-1, 1]) * Math.min((pente * longueur) / (Math.PI * 2), 7);
    const centre = (s) => Math.sin((s / longueur) * Math.PI * 2) * ampleur;
    const essences = choisir([['arbreRond'], ['sapin'], ['arbreRond', 'sapin']]);
    const pas = 3.7, arbres = Math.round(longueur / pas);
    for (let i = 0; i <= arbres; i++) {
      const s = (i / arbres) * longueur;
      for (const cote of [-1, 1]) {
        objets.push({ type: choisir(essences), x: centre(s) + cote * (demi + hasard(0, 0.4)), s, ech: hasard(0.95, 1.15) });
        // Seconde haie en quinconce, un arbre sur deux
        if (i % 2) objets.push({ type: choisir(essences), x: centre(s) + cote * (demi + hasard(3.2, 4)), s: s + pas / 2, ech: hasard(1.05, 1.3) });
      }
    }
    const etoiles = choisir([1, 1, 2]);
    for (let i = 0; i < etoiles; i++) {
      const s = longueur * (etoiles === 1 ? hasard(0.35, 0.75) : 0.3 + i * 0.42);
      objets.push({ type: 'etoile', x: centre(s) + hasard(-1.2, 1.2), s });
    }
    return { objets, longueur, demi: demi + Math.abs(ampleur) + 6.5, axe: centre };
  },

  /** Grange ouverte de part en part ; l'étoile à l'intérieur récompense la traversée. */
  grange() {
    const approche = 14, milieu = approche + 5.5, objets = [{ type: 'grange', x: 0, s: milieu }];
    // Deux clôtures en entonnoir annoncent la porte
    for (const cote of [-1, 1]) {
      for (let i = 0; i < 3; i++) objets.push({ type: 'barriere', x: cote * (4.4 + (2 - i) * 0.5), s: 2.4 + i * 4.65, rot: QUART });
      objets.push({ type: 'foin', x: cote * 8, s: milieu - 3 + cote });
    }
    objets.push({ type: 'etoile', x: 0, s: milieu });
    return { objets, longueur: milieu + 5, demi: 11 };
  },
};

/** Tire une séquence au hasard, jamais deux fois la même d'affilée. */
export const tirerSequence = (precedente) => choisir(Object.keys(SEQUENCES).filter((nom) => nom !== precedente));

/**
 * @param options.vitesse vitesse prévue quand le joueur traversera la séquence
 * @returns {{objets: object[], longueur: number, demi: number, axe?: (s: number) => number}}
 *   `demi` : demi-largeur du terrain à réserver ; `axe` : milieu du passage, s'il serpente
 */
export const creerSequence = (nom, options) => SEQUENCES[nom](options);
