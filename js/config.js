// Tous les réglages du jeu sont réunis ici pour faciliter l'équilibrage.
// Repère : l'oiseau reste en z = 0 et regarde vers -z ; c'est le monde qui défile vers +z.

export const MONDE = {
  courbure: 0.0023,     // force de l'effet « petite planète »
  zApparition: -150,    // les objets naissent ici, cachés sous l'horizon
  zDisparition: 14,     // et sont recyclés ici, derrière la caméra
  demiLargeur: 8.5,     // limite latérale de l'oiseau
};

export const VOL = {
  altitude: 1.7,
  vitesseDepart: 18,    // unités (= mètres) par seconde
  vitesseMax: 46,
  tempsAcceleration: 70, // plus c'est grand, plus l'accélération est douce
  vitesseLaterale: 13,
  reactivite: 11,       // rapidité avec laquelle l'oiseau rejoint sa cible
  rayon: 0.5,           // rayon de collision, un peu plus petit que le visuel
};

export const CARBURANT = {
  max: 100,
  consoDepart: 3,       // unités par seconde au début…
  consoMax: 6,          // …et à la vitesse maximale
  parEtoile: 8,
  seuilMoyen: 50,
  seuilBas: 25,
};

// Nouvelle clé : l'ancienne (« rocketbird.record ») mélangeait distance et bonus d'étoiles.
export const CLE_RECORD = 'rocketbird.distance';

export const PARCOURS = {
  premiereRangee: -55,
  intervalleDepart: 1.4, // secondes entre deux rangées d'obstacles
  intervalleMin: 0.75,
  margeCouloir: 1.1,     // espace libre garanti de chaque côté de l'oiseau
  rayonEtoile: 1.4,
  chanceEtoile: 0.85,    // probabilité d'avoir une étoile entre deux rangées
  chanceDouble: 0.4,     // probabilité d'en ajouter une seconde
  chanceRisque: 0.4,     // part des étoiles posées tout près d'un obstacle
  ecartEtoile: 3.5,      // distance maximale des autres au couloir libre
};

export const CONTROLES = {
  gyroZoneMorte: 2.5,    // degrés ignorés autour de l'horizontale
  gyroAngleMax: 24,      // degrés pour braquer à fond
  gyroLissage: 12,
  clavierLissage: 14,
  glisseLargeur: 0.45,   // fraction d'écran à parcourir pour traverser la piste
};
