// Défis et trophées : définition, suivi pendant la partie et sauvegarde.
import { CARBURANT, CONFIG, STOCKAGE } from './config.js';
import { ecrire, lireJson, lireTop } from './scores.js';
import { CATALOGUE, lireDebloques, lireStats } from './skins.js';

const DISTANCE_TOUR = 300; // à atteindre dans chaque mode pour « Globe-trotteur »

/**
 * `mesure` donne la valeur atteinte, comparée à `but`. Elle reçoit la partie en cours `p`
 * ({ mode, distance, etoiles, sauvetages }) et le bilan `b` d'avant cette partie.
 */
export const DEFIS = [
  { id: 'premier', nom: 'Premier vol', texte: 'Atteindre 250 m, tous modes', but: 250, unite: 'm', mesure: (p, b) => Math.max(p.distance, ...Object.values(b.records)) },
  { id: 'chasseur', nom: "Chasseur d'étoiles", texte: 'Attraper 10 étoiles en une partie', but: 10, mesure: (p) => p.etoiles },
  { id: 'panne', nom: 'Panne sèche évitée', texte: `Attraper une étoile sous ${CARBURANT.seuilSauvetage} % de carburant`, but: 1, mesure: (p) => p.sauvetages },
  { id: 'tempete', nom: 'Dans la tempête', texte: 'Atteindre 300 m en Turbo Rocket', but: 300, unite: 'm', mesure: (p, b) => dans('turbo', p, b) },
  { id: 'polaire', nom: 'Pilote polaire', texte: 'Atteindre 500 m en Difficile', but: 500, unite: 'm', mesure: (p, b) => dans('difficile', p, b) },
  { id: 'globe', nom: 'Globe-trotteur', texte: `Atteindre ${DISTANCE_TOUR} m dans les 4 modes`, but: 4, mesure: (p, b) => Object.keys(CONFIG).filter((m) => dans(m, p, b) >= DISTANCE_TOUR).length },
  { id: 'collection', nom: 'Collectionneur', texte: 'Obtenir 5 éléments au Hangar', but: 5, mesure: (p, b) => b.elements },
  { id: 'legende', nom: 'Légende du ciel', texte: 'Cumuler 100 étoiles au total', but: 100, mesure: (p, b) => b.etoiles + p.etoiles },
  { id: 'veteran', nom: 'Vétéran', texte: 'Parcourir 1 500 m en Normal', but: 1500, unite: 'm', mesure: (p, b) => dans('normal', p, b) },
  { id: 'marathon', nom: 'Marathonien', texte: 'Voler 10 000 m au total', but: 10000, unite: 'm', mesure: (p, b) => b.cumul + p.distance },
];

/** Meilleure distance dans un mode, partie en cours comprise. */
const dans = (mode, p, b) => Math.max(b.records[mode], p.mode === mode ? p.distance : 0);

/** Éléments gagnés au Hangar, sans compter ceux offerts au départ. */
const compterElements = () => lireDebloques().size - Object.keys(CATALOGUE).length;

export class Defis {
  constructor() {
    const { valeurs, acquis, nouveau } = lireJson(STOCKAGE.defis, {});
    this.valeurs = { ...valeurs }; // meilleure valeur atteinte, par défi
    this.acquis = new Set(Array.isArray(acquis) ? acquis : []);
    this.nouveau = nouveau === true; // pastille sur le bouton de l'accueil
    // Les exploits d'avant les trophées comptent : ils sont validés dès la première ouverture
    this.commencer();
    this.suivre({ mode: null, distance: 0, etoiles: 0, sauvetages: 0 });
  }

  /** Relève le bilan au départ d'une partie : rien n'est relu dans le stockage pendant le vol. */
  commencer() {
    const tops = Object.keys(CONFIG).map((mode) => [mode, lireTop(mode)]);
    this.bilan = {
      records: Object.fromEntries(tops.map(([mode, top]) => [mode, top[0]?.distance ?? 0])),
      etoiles: lireStats().etoiles,
      elements: compterElements(),
      // Avant les trophées, le total n'était pas suivi : on part de la somme des Top 10
      cumul: this.valeurs.marathon ?? tops.flatMap(([, top]) => top).reduce((s, { distance }) => s + distance, 0),
    };
  }

  /** @returns {string[]} noms des défis qui viennent d'être réussis */
  suivre(partie) {
    const reussis = [];
    for (const { id, nom, but, mesure } of DEFIS) {
      const valeur = this.valeurs[id] = Math.max(Number(this.valeurs[id]) || 0, mesure(partie, this.bilan));
      if (valeur < but || this.acquis.has(id)) continue;
      this.acquis.add(id);
      reussis.push(nom);
    }
    if (reussis.length) {
      this.nouveau = true;
      this.enregistrer();
    }
    return reussis;
  }

  /** Fin de partie, une fois les étoiles et la distance ajoutées au Hangar. */
  terminer(partie) {
    this.bilan.elements = compterElements();
    const reussis = this.suivre(partie);
    this.enregistrer();
    return reussis;
  }

  /** Après un achat au Hangar, hors de toute partie. */
  verifier() {
    this.commencer();
    return this.suivre({ mode: null, distance: 0, etoiles: 0, sauvetages: 0 });
  }

  oublierNouveau() {
    this.nouveau = false;
    this.enregistrer();
  }

  enregistrer() {
    ecrire(STOCKAGE.defis, JSON.stringify({ valeurs: this.valeurs, acquis: [...this.acquis], nouveau: this.nouveau }));
  }
}
