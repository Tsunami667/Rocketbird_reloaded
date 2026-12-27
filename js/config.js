// Tous les réglages du jeu sont réunis ici pour faciliter l'équilibrage.

/**
 * Les 4 modes de jeu.
 *  baseSpeed         vitesse de départ, en mètres par seconde
 *  maxSpeed          plafond de vitesse
 *  accelerationRate  vitesse gagnée tous les 100 m parcourus
 *  fuelDrainRate     carburant perdu par seconde au départ (le double à vitesse maximale)
 *  starFuelGain      carburant rendu par étoile (réservoir : 100)
 *  starSpawnRate     nombre moyen d'étoiles entre deux rangées d'obstacles (0 à 2)
 *  obstacleDensity   1 = normal ; joue sur le nombre d'obstacles et l'écart entre rangées
 *  corridorMargin    espace libre garanti de chaque côté de l'oiseau
 *  corridorShift     ampleur des détours imposés (à garder sous 0.8 pour rester faisable)
 *  maxDistanceWithoutStar  distance de sécurité : au-delà de tant de mètres sans croiser d'étoile
 *                    à sa portée, le joueur en trouve une sur sa trajectoire
 *                    (à pleine vitesse, starFuelGain rembourse au moins cette distance)
 *  ambiance          décor et lumière du mode (voir AMBIANCES dans monde.js)
 *  precipitation     'neige' ou 'pluie' ; turbo : fusée plus puissante à flamme bleue
 *  riskyStars        part des étoiles posées au ras d'un obstacle
 */
export const CONFIG = {
  facile: {
    nom: 'Facile', ambiance: 'jour',
    baseSpeed: 14, maxSpeed: 32, accelerationRate: 0.6,
    fuelDrainRate: 1.6, starFuelGain: 14, starSpawnRate: 0.58,
    obstacleDensity: 0.7, corridorMargin: 1.5, corridorShift: 0.45, riskyStars: 0.2,
    maxDistanceWithoutStar: 110,
  },
  normal: {
    nom: 'Normal', ambiance: 'doree',
    baseSpeed: 18, maxSpeed: 44, accelerationRate: 1,
    fuelDrainRate: 2.5, starFuelGain: 13, starSpawnRate: 0.58,
    obstacleDensity: 1, corridorMargin: 1.1, corridorShift: 0.55, riskyStars: 0.4,
    maxDistanceWithoutStar: 105,
  },
  difficile: {
    nom: 'Difficile', ambiance: 'hiver', precipitation: 'neige',
    baseSpeed: 23, maxSpeed: 53, accelerationRate: 1.5,
    fuelDrainRate: 3, starFuelGain: 13, starSpawnRate: 0.55,
    obstacleDensity: 1.2, corridorMargin: 0.95, corridorShift: 0.6, riskyStars: 0.5,
    maxDistanceWithoutStar: 110,
  },
  turbo: {
    nom: 'Turbo Rocket', ambiance: 'nuit', precipitation: 'pluie', turbo: true,
    baseSpeed: 26, maxSpeed: 60, accelerationRate: 2.4,
    fuelDrainRate: 3.3, starFuelGain: 13, starSpawnRate: 0.58,
    obstacleDensity: 1.35, corridorMargin: 0.85, corridorShift: 0.68, riskyStars: 0.6,
    maxDistanceWithoutStar: 115,
  },
};
export const MODE_DEFAUT = 'normal';

// Repère : l'oiseau reste en z = 0 et regarde vers -z ; c'est le monde qui défile vers +z.

export const MONDE = {
  courbure: 0.0023,     // force de l'effet « petite planète »
  zApparition: -150,    // les objets naissent ici, cachés sous l'horizon
  zDisparition: 14,     // et sont recyclés ici, derrière la caméra
  demiFenetre: 80,      // les voies d'obstacles existent jusqu'à cette distance à gauche et à droite de l'oiseau
};

export const VOL = {
  altitude: 1.7,
  vitesseLaterale: 13,
  reactivite: 11,       // rapidité avec laquelle l'oiseau rejoint sa cible
  rayon: 0.5,           // rayon de collision, un peu plus petit que le visuel
};

export const CARBURANT = {
  max: 100,
  facteurVitesseMax: 2, // la consommation est doublée à la vitesse maximale
  seuilBas: 25,         // la jauge devient rouge
  seuilSauvetage: 10,   // défi « Sur le fil »
  seuilToux: 20,        // la fusée toussote et l'icône clignote
};

export const TAILLE_TOP = 10;
export const STOCKAGE = {
  top: 'rocketbird.top10.',        // suivi de l'identifiant du mode
  mode: 'rocketbird.mode',
  sensibilite: 'rocketbird.sensibilite',
  muet: 'rocketbird.muet',
  solde: 'starBalance',               // étoiles à dépenser au Hangar
  etoiles: 'rocketbird.etoiles',      // total attrapé, toutes parties confondues
  meilleure: 'rocketbird.meilleure',  // meilleure distance, tous modes confondus
  defis: 'rocketbird.defis',          // progression des défis, trophées réussis et réclamés
  skin: 'rocketbird.skin',            // cosmétiques équipés
  debloques: 'rocketbird.debloques',  // cosmétiques acquis
  nouveautes: 'rocketbird.nouveautes', // 'oui' : pastille sur le bouton Hangar
  ancienRecord: 'rocketbird.distance', // record unique des versions précédentes
};

export const PARCOURS = {
  largeurVoie: 21,      // le terrain est découpé en bandes parallèles, chacune avec son passage
  premiereRangee: -55,
  intervalleDepart: 1.4, // secondes entre deux rangées, pour une densité de 1
  intervalleMin: 0.75,
  rayonEtoile: 1.4,
  rangeesSansEtoileMax: 3, // au-delà, une étoile est garantie
  zSecours: -88,         // l'étoile de sécurité naît ici, encore cachée par l'horizon
  ecartSecours: 30,      // au plus une étoile de sécurité tous les tant de mètres
  porteeEtoile: 5,       // une étoile qui passe à moins de tant de mètres compte comme croisée
  ecartEtoile: 3.5,      // distance maximale d'une étoile au couloir libre
};

/** Séquences scriptées, intercalées dans le parcours aléatoire. Distances en mètres. */
export const SEQUENCES = {
  premiere: 40,          // vol aléatoire avant la première, en plus de la distance d'apparition
  intervalle: [90, 170], // vol aléatoire entre deux séquences
  espace: 18,            // terrain libre avant et après chacune
  enchainement: 0.3,     // probabilité d'en enchaîner deux
};

export const CONTROLES = {
  gyroZoneMorte: 2.5,    // degrés ignorés autour de l'horizontale
  gyroAngleMax: 24,      // degrés pour braquer à fond, à sensibilité 1
  gyroLissage: 12,
  gyroNeutreMax: 35,     // degrés ; limite du calibrage automatique
  clavierLissage: 14,
  glisseLargeur: 0.45,   // fraction d'écran à parcourir pour se décaler de glisseMetres
  glisseMetres: 17,
  glisseBord: 0.12,      // doigt amené jusqu'à cette bande au bord de l'écran : le virage continue
};
