// Défis et trophées : définition, suivi pendant la partie et sauvegarde.
import { CARBURANT, CONFIG, STOCKAGE } from './config.js';
import { ecrire, lireJson, lireTop } from './scores.js';
import { CATALOGUE, lireDebloques, lireStats, recevoirEtoiles } from './skins.js';

/**
 * `mesure` donne la valeur atteinte, comparée à `but`. Elle reçoit la partie en cours `p`
 * ({ mode, distance, etoiles, sauvetages, granges }) et le bilan `b` d'avant cette partie.
 * `recompense` : étoiles versées au solde du Hangar. `palier` : couleur de la coupe.
 */
export const DEFIS = [
  { id: 'echauffement', palier: 'bronze', recompense: 10, nom: 'Échauffement', texte: 'Atteindre 1 000 m en Facile', but: 1000, unite: 'm', mesure: (p, b) => dans('facile', p, b) },
  { id: 'habitue', palier: 'bronze', recompense: 20, nom: 'Habitué du ciel', texte: 'Atteindre 1 500 m en Normal', but: 1500, unite: 'm', mesure: (p, b) => dans('normal', p, b) },
  { id: 'glouton', palier: 'bronze', recompense: 20, nom: "Glouton d'étoiles", texte: 'Attraper 15 étoiles en une partie', but: 15, mesure: (p) => p.etoiles },
  { id: 'fil', palier: 'argent', recompense: 25, nom: 'Sur le fil', texte: `Attraper une étoile sous ${CARBURANT.seuilSauvetage} % de carburant`, but: 1, mesure: (p) => p.sauvetages },
  { id: 'precision', palier: 'argent', recompense: 25, nom: 'Pilote de précision', texte: 'Traverser 3 granges en une partie', but: 3, mesure: (p) => p.granges },
  { id: 'collectionneur', palier: 'argent', recompense: 25, nom: 'Collectionneur', texte: 'Obtenir 8 éléments au Hangar', but: 8, mesure: (p, b) => b.elements },
  { id: 'glisse', palier: 'argent', recompense: 30, nom: 'As de la glisse', texte: 'Atteindre 1 000 m en Difficile', but: 1000, unite: 'm', mesure: (p, b) => dans('difficile', p, b) },
  { id: 'acharne', palier: 'argent', recompense: 30, nom: 'Acharné', texte: 'Attraper 250 étoiles au total', but: 250, mesure: (p, b) => b.etoiles + p.etoiles },
  { id: 'dompteur', palier: 'or', recompense: 40, nom: 'Dompteur de tempête', texte: 'Atteindre 750 m en Turbo Rocket', but: 750, unite: 'm', mesure: (p, b) => dans('turbo', p, b) },
  // Deux objectifs au choix : la progression est celle du plus avancé, en pourcentage
  { id: 'rocketbird', palier: 'or', recompense: 75, nom: 'Légende de RocketBird', texte: '2 500 m en Difficile ou 1 500 m en Turbo', but: 100, unite: '%',
    mesure: (p, b) => Math.max(dans('difficile', p, b) / 2500, dans('turbo', p, b) / 1500) * 100 },
];

/** Meilleure distance dans un mode, partie en cours comprise. */
const dans = (mode, p, b) => Math.max(b.records[mode], p.mode === mode ? p.distance : 0);

/** Éléments obtenus au Hangar, sans compter ceux offerts au départ. */
const compterElements = () => lireDebloques().size - Object.keys(CATALOGUE).length;

const AUCUNE_PARTIE = { mode: null, distance: 0, etoiles: 0, sauvetages: 0, granges: 0 };

export class Defis {
  constructor() {
    const { valeurs, acquis, reclames } = lireJson(STOCKAGE.defis, {});
    // Les défis d'une ancienne version du jeu, absents de la liste, sont oubliés
    const connus = (ids) => new Set(DEFIS.map(({ id }) => id).filter((id) => Array.isArray(ids) && ids.includes(id)));
    this.valeurs = Object.fromEntries(DEFIS.map(({ id }) => [id, Number(valeurs?.[id]) || 0])); // meilleure valeur atteinte
    this.acquis = connus(acquis);
    this.reclames = connus(reclames); // récompense déjà versée
    // Les exploits déjà enregistrés comptent : ils sont validés dès la première ouverture
    this.verifier();
  }

  /** Relève le bilan au départ d'une partie : rien n'est relu dans le stockage pendant le vol. */
  commencer() {
    this.bilan = {
      records: Object.fromEntries(Object.keys(CONFIG).map((mode) => [mode, lireTop(mode)[0]?.distance ?? 0])),
      etoiles: lireStats().etoiles,
      elements: compterElements(),
    };
  }

  /** @returns {object[]} défis qui viennent d'être réussis */
  suivre(partie) {
    const reussis = [];
    for (const defi of DEFIS) {
      const { id, but, mesure } = defi;
      const valeur = this.valeurs[id] = Math.max(this.valeurs[id], mesure(partie, this.bilan));
      if (valeur < but || this.acquis.has(id)) continue;
      this.acquis.add(id);
      reussis.push(defi);
    }
    if (reussis.length) this.enregistrer();
    return reussis;
  }

  /** Fin de partie, une fois les étoiles et la distance ajoutées au Hangar. */
  terminer(partie) {
    this.bilan.elements = compterElements();
    const reussis = this.suivre(partie);
    this.enregistrer();
    return reussis;
  }

  /** Hors de toute partie : à l'ouverture du jeu et après un achat au Hangar. */
  verifier() {
    this.commencer();
    return this.suivre(AUCUNE_PARTIE);
  }

  /** @returns {'encours'|'areclamer'|'reclame'} */
  etat(id) {
    if (this.reclames.has(id)) return 'reclame';
    return this.acquis.has(id) ? 'areclamer' : 'encours';
  }

  get resteAReclamer() { return this.acquis.size > this.reclames.size; }

  /** Verse la récompense d'un défi réussi, une seule fois. @returns {boolean} faux s'il n'y a rien à verser */
  reclamer(id) {
    if (this.etat(id) !== 'areclamer') return false;
    this.reclames.add(id);
    this.enregistrer();
    recevoirEtoiles(DEFIS.find((d) => d.id === id).recompense);
    return true;
  }

  enregistrer() {
    ecrire(STOCKAGE.defis, JSON.stringify({ valeurs: this.valeurs, acquis: [...this.acquis], reclames: [...this.reclames] }));
  }
}
