// Génération procédurale du monde : un champ d'obstacles sans fin, dans toutes les directions.
//
// Le terrain est découpé en « voies » parallèles au sens du vol. Seules celles qui entourent
// l'oiseau existent : elles apparaissent et disparaissent, sous l'horizon, quand il se déplace.
// Dans chaque voie, un couloir invisible serpente sans jamais se décaler plus vite que l'oiseau,
// et aucun obstacle n'y est posé : où que l'on aille, il existe toujours un passage.
//
// Des séquences scriptées (voir sequences.js) s'intercalent sur la trajectoire du joueur.
import * as THREE from 'three';
import { MONDE, PARCOURS, SEQUENCES, VOL } from './config.js';
import { MODELES, MODELES_HIVER, geometrieContourEtoile, geometrieEtoile } from './modeles.js';
import { amortir, borner, courber, hasard, materiauDecor, materiauToon } from './outils.js';
import { creerSequence, tirerSequence } from './sequences.js';

// Demi-dimensions de collision (dx, dz) et fréquence d'apparition au hasard.
// `max` : nombre d'exemplaires affichables en même temps.
const TYPES = {
  arbreRond: { dx: 1.15, dz: 1.1, poids: 4, max: 260, feuillage: true },
  sapin: { dx: 1.05, dz: 1, poids: 3, max: 260, feuillage: true },
  cloture: { dx: 2.7, dz: 0.2, poids: 3, max: 140, bois: true },
  barriere: { dx: 2.35, dz: 0.25, poids: 1.5, max: 140, bois: true },
  foin: { dx: 1.1, dz: 0.75, poids: 3, max: 120 },
  epouvantail: { dx: 1.1, dz: 0.35, poids: 1, max: 50 },
  epouvantailRouge: { dx: 1.1, dz: 0.35, poids: 1, max: 50 },
  vache: { dx: 1.4, dz: 0.6, poids: 2.5, max: 90 },
  moulin: { dx: 1.4, dz: 1.4, poids: 1.5, max: 60 },
  ferme: { dx: 2.4, dz: 1.9, poids: 1.5, max: 60 },
  // Traversable : seuls les deux murs arrêtent l'oiseau, pas la porte
  grange: { murs: { x: 4.75, dx: 1.25 }, dz: 4.5, poids: 0, max: 6 },
  etoile: { dx: PARCOURS.rayonEtoile, dz: 0.5, poids: 0, max: 90 },
};
const NOMS = Object.keys(TYPES).filter((n) => TYPES[n].poids > 0);
const POIDS_TOTAL = NOMS.reduce((s, n) => s + TYPES[n].poids, 0);

// Multipliées à la couleur du feuillage : des arbres tous un peu différents
const FEUILLAGE = ['#ffffff', '#fff3d0', '#ffe9b8', '#e9f5e0'].map((c) => new THREE.Color(c));
// De même pour le bois des barrières
const BOIS = ['#ffffff', '#ffe6cf', '#f2d9c4', '#e3d3c8'].map((c) => new THREE.Color(c));
// La nuit, le bois brun se confondrait avec le ciel : il est nettement éclairci
const BOIS_NUIT = BOIS.map((c) => c.clone().multiply(new THREE.Color(3.4, 3.1, 2.3)));
const HAUTEUR_AILES = 5.9; // axe des ailes du moulin

function tirerType() {
  let r = Math.random() * POIDS_TOTAL;
  return NOMS.find((n) => (r -= TYPES[n].poids) < 0) ?? NOMS[0];
}

/** Tous les exemplaires d'un modèle, dessinés en un seul appel. */
class Lot {
  constructor(scene, geometrie, matiere, max, { ombre = true, portee = true, teintes = false } = {}) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(geometrie, matiere, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false; // la courbure déplace les sommets
    this.mesh.castShadow = portee;
    this.mesh.receiveShadow = ombre;
    if (teintes) this.mesh.setColorAt(0, FEUILLAGE[0]);
    scene.add(this.mesh);
  }

  vider() { this.mesh.count = 0; }

  ajouter(matrice, teinte) {
    const i = this.mesh.count;
    if (i >= this.max) return;
    this.mesh.count++;
    this.mesh.setMatrixAt(i, matrice);
    if (teinte) this.mesh.setColorAt(i, teinte);
  }

  envoyer() {
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Parcours {
  constructor(scene) {
    // Ni l'étoile ni son contour ne pâlissent dans la brume : on les repère de loin
    this.matiereEtoile = materiauToon({ vertexColors: true, emissive: '#ff9d00', fog: false });
    const contour = courber(new THREE.MeshBasicMaterial({ color: '#8a4b08', side: THREE.BackSide, fog: false }));
    const pastille = courber(new THREE.MeshBasicMaterial({ color: '#2b1a10', transparent: true, opacity: 0.42, depthWrite: false }));
    this.lots = {};
    for (const [type, { max, feuillage, bois }] of Object.entries(TYPES)) {
      const etoile = type === 'etoile';
      this.lots[type] = new Lot(scene, etoile ? geometrieEtoile : MODELES[type],
        etoile ? this.matiereEtoile : materiauDecor, max, { ombre: !etoile, portee: !etoile, teintes: feuillage || bois });
    }
    const { max } = TYPES.etoile, sansOmbre = { ombre: false, portee: false };
    this.lots.contourEtoile = new Lot(scene, geometrieContourEtoile, contour, max, sansOmbre);
    // Ombre ronde à l'aplomb de l'étoile, et non dans l'axe du soleil : elle indique où passer
    this.lots.ombreEtoile = new Lot(scene, new THREE.CircleGeometry(0.72, 20).rotateX(-Math.PI / 2), pastille, max, sansOmbre);
    this.lots.ombreEtoile.mesh.renderOrder = 1;
    this.lots.ailesMoulin = new Lot(scene, MODELES.ailesMoulin, materiauDecor, TYPES.moulin.max);
    this.repere = new THREE.Object3D();
    this.actifs = [];
    this.voies = new Map(); // indice de voie -> { indice, centre, zDerniere, couloir, sansEtoile }
    this.zones = [];        // terrains réservés aux séquences
    this.temps = 0;
    this.x = 0;
  }

  /**
   * Compose un terrain neuf autour de `x`, avec une piste d'envol dégagée.
   * L'accueil l'affiche déjà : la partie démarre dans ce décor, sans coupure.
   * @param mode entrée de CONFIG
   */
  preparer(mode, x) {
    this.mode = mode;
    this.x = this.xPrecedent = x;
    this.derive = 0; // vitesse latérale moyenne du joueur
    this.matiereEtoile.emissiveIntensity = mode.ambiance === 'nuit' ? 0.75 : 0.5;
    const modeles = mode.ambiance === 'hiver' ? MODELES_HIVER : MODELES;
    for (const type of Object.keys(TYPES)) if (type !== 'etoile') this.lots[type].mesh.geometry = modeles[type];
    this.actifs = [];
    this.zones = [];
    this.voies.clear();
    this.zSequence = MONDE.zApparition - SEQUENCES.premiere;
    this.derniereSequence = null;
    this.depuisEtoile = 0; // mètres parcourus depuis la dernière étoile à portée du joueur
    this.depuisSecours = PARCOURS.ecartSecours; // et depuis la dernière étoile de sécurité
    this.neuf = true;
    this.actualiserVoies(mode.baseSpeed, 0);
    this.dessiner();
  }

  // ---------- Objets ----------

  /** @param rot 0 ou un quart de tour : la boîte de collision tourne avec l'objet */
  sortir(type, x, z, { rot = 0, ech = 1, voie = null } = {}) {
    const { dx, dz, feuillage, bois } = TYPES[type];
    const teintes = feuillage ? FEUILLAGE : !bois ? null : this.mode.ambiance === 'nuit' ? BOIS_NUIT : BOIS;
    this.actifs.push({
      type, x, z, rot, ech, voie,
      dx: (rot ? dz : dx) * ech,
      dz: (rot ? dx : dz) * ech,
      phase: z * 0.25,
      teinte: teintes && teintes[Math.floor(Math.random() * teintes.length)],
    });
  }

  /** Vrai si rien ne doit être posé là : séquence en place, ou piste d'envol. */
  reserve(x, z, dx = 0) {
    if (this.zones.some((s) => z < s.zDebut && z > s.zFin && Math.abs(x - s.x) < s.demi + dx)) return true;
    if (!this.neuf) return false;
    const ecart = Math.abs(x - this.x) - dx;
    return (z > PARCOURS.premiereRangee + 1 && ecart < 11) || (z > -14 && ecart < 22);
  }

  // ---------- Voies ----------

  actualiserVoies(vitesse, difficulte) {
    const { largeurVoie } = PARCOURS;
    const premiere = Math.ceil((this.x - MONDE.demiFenetre) / largeurVoie);
    const derniere = Math.floor((this.x + MONDE.demiFenetre) / largeurVoie);
    let perdues = false;
    for (const indice of this.voies.keys()) {
      // Retirée un peu plus loin qu'elle n'apparaît : les grands arbres ne s'effacent pas à vue
      if (Math.abs(indice * largeurVoie - this.x) < MONDE.demiFenetre + 24) continue;
      this.voies.delete(indice);
      perdues = true;
    }
    if (perdues) this.actifs = this.actifs.filter((o) => o.voie === null || this.voies.has(o.voie));

    for (let indice = premiere; indice <= derniere; indice++) {
      let voie = this.voies.get(indice);
      if (!voie) {
        const centre = indice * largeurVoie;
        voie = { indice, centre, zDerniere: MONDE.zDisparition + hasard(0, 20), couloir: centre + hasard(-5, 5), sansEtoile: 0 };
        // La voie de départ s'ouvre droit devant l'oiseau
        if (this.neuf && Math.abs(this.x - centre) <= largeurVoie / 2) {
          voie.couloir = this.dansVoie(voie, this.x);
          voie.zDerniere = PARCOURS.premiereRangee;
        }
        this.voies.set(indice, voie);
      }
      while (voie.zDerniere > MONDE.zApparition) this.genererRangee(voie, vitesse, difficulte);
    }
  }

  /** Ramène une abscisse dans la partie de la voie où le couloir peut passer. */
  dansVoie(voie, x) {
    const demi = PARCOURS.largeurVoie / 2 - 3;
    return borner(x, voie.centre - demi, voie.centre + demi);
  }

  /** @param difficulte de 0 (départ) à 1 (vitesse maximale) */
  genererRangee(voie, vitesse, difficulte) {
    const duree = THREE.MathUtils.lerp(PARCOURS.intervalleDepart, PARCOURS.intervalleMin, difficulte);
    const { obstacleDensity: densite, corridorShift } = this.mode;
    const ecart = vitesse * (duree / Math.sqrt(densite)) * hasard(0.9, 1.15);
    const z = voie.zDerniere - ecart;

    const ancien = voie.couloir;
    const decalageMax = VOL.vitesseLaterale * (ecart / vitesse) * corridorShift;
    let nouveau = this.dansVoie(voie, ancien + hasard(-1, 1) * decalageMax);
    // Le long d'une séquence, le couloir l'attend à sa sortie
    const zone = this.zones.find((s) => z < s.zDebut && z > s.zFin && Math.abs(s.xSortie - voie.centre) <= PARCOURS.largeurVoie / 2);
    if (zone) nouveau = this.dansVoie(voie, zone.xSortie);

    const obstacles = this.poserObstacles(voie, z, ancien, nouveau, Math.max(1, Math.round((2 + difficulte * 1.5 + Math.random()) * densite)));
    this.poserEtoiles(voie, z, ecart, ancien, nouveau, obstacles);
    voie.zDerniere = z;
    voie.couloir = nouveau;
  }

  poserObstacles(voie, z, ancien, nouveau, nombre) {
    const poses = [];
    const libre = VOL.rayon + this.mode.corridorMargin;
    const demi = PARCOURS.largeurVoie / 2;
    for (let essai = 0; essai < 14 && poses.length < nombre; essai++) {
      const type = tirerType(), ech = TYPES[type].feuillage ? hasard(0.95, 1.2) : 1, dx = TYPES[type].dx * ech;
      // Les premiers essais visent l'ancien couloir, pour obliger le joueur à bouger
      const x = essai < 3 ? ancien + hasard(-3, 3) : voie.centre + hasard(-demi, demi);
      if (Math.abs(x - voie.centre) + dx > demi) continue; // chacun chez soi : pas de chevauchement entre voies
      if (Math.abs(x - nouveau) < dx + libre) continue;
      if (poses.some((p) => Math.abs(p.x - x) < p.dx + dx + 0.3)) continue;
      if (this.reserve(x, z, dx)) continue;
      // Les ailes d'un moulin dépassent l'horizon de plus loin : pas de moulin qui surgit à vue
      if (type === 'moulin' && !this.neuf && Math.hypot(x - this.x, z - 8) < 108) continue;
      poses.push({ x, dx });
      this.sortir(type, x, z, { ech, voie: voie.indice });
    }
    return poses;
  }

  /**
   * Une ou deux étoiles par intervalle au plus. Certaines frôlent un obstacle, les autres
   * s'écartent du couloir libre : elles récompensent un détour au lieu de tracer la route.
   */
  poserEtoiles(voie, z, ecart, ancien, nouveau, obstacles) {
    // Le nombre d'intervalles vides est borné : une panne sèche ne doit pas venir du hasard
    const chance = this.mode.starSpawnRate / 2; // deux tirages indépendants
    let nombre = (Math.random() < chance) + (Math.random() < chance);
    if (!nombre && voie.sansEtoile++ < PARCOURS.rangeesSansEtoileMax) return;
    voie.sansEtoile = 0;
    nombre = Math.max(nombre, 1);
    const poser = (x, zEtoile) => { if (!this.reserve(x, zEtoile)) this.sortir('etoile', x, zEtoile, { voie: voie.indice }); };
    let cote = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < nombre; i++) {
      const risque = i === 0 && Math.random() < this.mode.riskyStars && this.placeRisquee(nouveau, obstacles);
      if (risque) {
        poser(risque.x, z);
        continue;
      }
      // Entre deux rangées ; la seconde étoile part de l'autre côté
      const t = nombre === 2 ? 0.7 - i * 0.35 : hasard(0.35, 0.65);
      const centre = THREE.MathUtils.lerp(ancien, nouveau, t);
      poser(centre + cote * hasard(0.8, PARCOURS.ecartEtoile), z + ecart * (1 - t));
      cote = -cote;
    }
  }

  /** Emplacement au ras de l'obstacle le plus proche du couloir, du côté libre. */
  placeRisquee(couloir, obstacles) {
    const distance = (o) => Math.abs(o.x - couloir) - o.dx;
    const proche = [...obstacles].sort((a, b) => distance(a) - distance(b))[0];
    if (!proche) return null;
    return { x: proche.x + Math.sign(couloir - proche.x) * (proche.dx + 1) };
  }

  /**
   * Filet de sécurité contre la panne sèche : trop longtemps sans étoile à portée, et aucune
   * en vue sur la trajectoire, on en pose une derrière l'horizon. Si le joueur change de cap
   * entre-temps, une autre suit : une étoile que l'on ne croisera pas ne compte pas.
   */
  assurerEtoile(vitesse, d) {
    this.depuisSecours += d;
    if (this.depuisEtoile < this.mode.maxDistanceWithoutStar + PARCOURS.zSecours) return;
    if (this.depuisSecours < PARCOURS.ecartSecours) return;
    const prevu = (z) => this.x + this.derive * (-z / vitesse) * 0.8;
    if (this.actifs.some((o) => o.type === 'etoile' && o.z < 0 && o.z >= PARCOURS.zSecours - 1
      && Math.abs(o.x - prevu(o.z)) < PARCOURS.porteeEtoile)) return;
    const z = PARCOURS.zSecours, vise = prevu(z);
    // Le joueur va entrer dans une séquence : l'étoile se place dans l'axe du passage
    const zone = this.zones.find((s) => z < s.zDebut && z > s.zFin && Math.abs(vise - s.x) < s.demi - 6);
    const centre = zone ? zone.milieu(zone.zDebut - zone.recul - z) : vise;
    const libre = (x) => this.actifs.every((o) => {
      if (o.type === 'etoile' || Math.abs(o.z - z) > o.dz + 2.5) return true;
      const ecart = Math.abs(o.x - x), { murs } = TYPES[o.type];
      return murs ? Math.abs(ecart - murs.x) > murs.dx + 1.4 : ecart > o.dx + 1.4;
    });
    const ecart = [0, 1, -1, 2, -2, 3, -3, 4, -4].find((e) => libre(centre + e));
    if (ecart === undefined) return; // trop encombré : nouvel essai un peu plus loin
    this.sortir('etoile', centre + ecart, z);
    this.depuisSecours = 0;
  }

  // ---------- Séquences ----------

  /** Prépare une séquence, parfois deux de suite, là où le joueur devrait se trouver. */
  lancerSequences(vitesse) {
    // Il met plusieurs secondes à arriver : on prolonge sa dérive moyenne
    const delai = -MONDE.zApparition / vitesse;
    const vise = this.x + borner(this.derive * delai * 0.8, -50, 50);
    const voie = this.voies.get(Math.round(vise / PARCOURS.largeurVoie));
    if (!voie) return;
    // Elle commence après les rangées déjà posées dans les voies qu'elle peut toucher
    const voisines = [...this.voies.values()].filter((v) => Math.abs(v.indice - voie.indice) <= 1);
    let z = Math.min(...voisines.map((v) => v.zDerniere));
    let xPrecedent = voie.couloir;
    const nombre = Math.random() < SEQUENCES.enchainement ? 2 : 1;
    for (let i = 0; i < nombre; i++) {
      const zDebut = z; // la zone libre commence ici
      z -= SEQUENCES.espace;
      // Entrée centrée sur le joueur, mais toujours à portée de la sortie précédente
      const { maxSpeed, accelerationRate } = this.mode;
      const vitesseSurPlace = Math.min(maxSpeed, vitesse + accelerationRate * ((100 - z) / 100));
      const portee = VOL.vitesseLaterale * (SEQUENCES.espace / vitesseSurPlace) * this.mode.corridorShift;
      const x = borner(vise, xPrecedent - portee, xPrecedent + portee);
      this.derniereSequence = tirerSequence(this.derniereSequence);
      const s = creerSequence(this.derniereSequence, { mode: this.mode, vitesse: vitesseSurPlace });
      for (const o of s.objets) this.sortir(o.type, x + o.x, z - o.s, o);
      const zEntree = z;
      z -= s.longueur;
      // Milieu du passage à la profondeur `p` au-delà de l'entrée
      const milieu = (p) => x + (s.axe && p > 0 && p < s.longueur ? s.axe(p) : 0);
      this.zones.push({ nom: this.derniereSequence, x, xSortie: x, demi: s.demi, milieu, recul: zDebut - zEntree, zDebut, zFin: z - SEQUENCES.espace });
      xPrecedent = x;
    }
    this.zSequence = z - SEQUENCES.espace - hasard(...SEQUENCES.intervalle);
  }

  // ---------- Défilement et collisions ----------

  /**
   * Fait défiler le parcours de `d` mètres, l'oiseau étant à l'abscisse `x`.
   * @returns {{etoiles: THREE.Vector3[], choc: boolean, granges: number}} ce que l'oiseau a touché, et les
   *   granges qu'il vient de traverser de part en part
   */
  avancer(d, dt, x, vitesse, difficulte, touchable = true) {
    this.temps += dt;
    this.x = x;
    if (dt > 0) this.derive = amortir(this.derive, (x - this.xPrecedent) / dt, 0.4, dt);
    this.xPrecedent = x;
    if (d > 0) this.neuf = false;

    for (const v of this.voies.values()) v.zDerniere += d;
    for (const s of this.zones) { s.zDebut += d; s.zFin += d; }
    this.zones = this.zones.filter((s) => s.zFin < MONDE.zDisparition);
    this.zSequence += d;
    if (this.zSequence > MONDE.zApparition) this.lancerSequences(vitesse);
    this.actualiserVoies(vitesse, difficulte);
    this.depuisEtoile += d;
    if (touchable) this.assurerEtoile(vitesse, d);

    const resultat = { etoiles: [], choc: false, granges: 0 };
    this.grange = null; // celle que l'oiseau est en train de passer
    this.actifs = this.actifs.filter((o) => {
      const zAvant = o.z;
      o.z += d;
      if (o.type === 'grange' && o.z > -5) {
        // Choix du joueur, fixé à l'arrivée : 0 = par la porte, -1 ou 1 = à gauche ou à droite
        o.cote ??= Math.abs(x - o.x) < TYPES.grange.murs.x ? 0 : Math.sign(x - o.x);
        this.grange = o;
        if (touchable && o.cote === 0 && !o.traversee && o.z - o.dz > VOL.rayon) {
          o.traversee = true;
          resultat.granges++;
        }
      }
      const etoile = o.type === 'etoile';
      const touche = touchable && this.touche(o, zAvant, x, etoile ? 0 : VOL.rayon);
      if (etoile && (touche || (zAvant < 0 && o.z >= 0 && Math.abs(o.x - x) < PARCOURS.porteeEtoile))) this.depuisEtoile = 0;
      if (touche && etoile) resultat.etoiles.push(new THREE.Vector3(o.x, VOL.altitude + 0.1, o.z));
      else if (touche) resultat.choc = true;
      return !(touche && etoile) && o.z < MONDE.zDisparition;
    });
    this.dessiner();
    return resultat;
  }

  /** Test sur tout le trajet parcouru : rien n'est traversé, même à grande vitesse. */
  touche(o, zAvant, x, marge) {
    if (zAvant - o.dz > VOL.rayon || o.z + o.dz < -VOL.rayon) return false;
    const { murs } = TYPES[o.type];
    if (murs) return [-1, 1].some((s) => Math.abs(o.x + s * murs.x - x) < murs.dx + marge);
    return Math.abs(o.x - x) < o.dx + marge;
  }

  dessiner() {
    const r = this.repere, t = this.temps;
    for (const lot of Object.values(this.lots)) lot.vider();
    for (const o of this.actifs) {
      if (o.type === 'etoile') {
        r.position.set(o.x, VOL.altitude + 0.1 + Math.sin(t * 3 + o.phase) * 0.15, o.z);
        r.rotation.set(0, t * 3 + o.phase, 0);
        r.scale.setScalar(1.05 + Math.sin(t * 6 + o.phase) * 0.12);
        r.updateMatrix();
        this.lots.etoile.ajouter(r.matrix);
        this.lots.contourEtoile.ajouter(r.matrix);
        // Plus l'étoile monte, plus son ombre rétrécit
        r.scale.setScalar(1.05 - (r.position.y - VOL.altitude) * 0.6);
        r.position.y = 0.06;
        r.rotation.set(0, 0, 0);
        r.updateMatrix();
        this.lots.ombreEtoile.ajouter(r.matrix);
        continue;
      } else {
        r.position.set(o.x, 0, o.z);
        r.rotation.set(0, o.rot, 0);
        r.scale.setScalar(o.ech);
      }
      r.updateMatrix();
      this.lots[o.type].ajouter(r.matrix, o.teinte);
      if (o.type === 'moulin') {
        r.position.set(o.x, HAUTEUR_AILES, o.z + 1.5);
        r.rotation.set(0, 0, o.phase - t * 1.9);
        r.updateMatrix();
        this.lots.ailesMoulin.ajouter(r.matrix);
      }
    }
    for (const lot of Object.values(this.lots)) lot.envoyer();
  }
}
