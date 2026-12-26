// Génération procédurale du parcours : rangées d'obstacles et étoiles isolées.
//
// Un « couloir » invisible serpente sur la piste. Il ne se décale jamais plus vite
// que l'oiseau, et aucun obstacle n'y est posé : le parcours est donc toujours faisable.
import * as THREE from 'three';
import { MONDE, PARCOURS, VOL } from './config.js';
import { MODELES, MODELES_HIVER, geometrieEtoile } from './modeles.js';
import { borner, hasard, materiauDecor, materiauToon } from './outils.js';

// Demi-dimensions de collision (dx, dz) et fréquence d'apparition
const TYPES = {
  arbreRond: { dx: 1.15, dz: 1.1, poids: 4 },
  sapin: { dx: 1.05, dz: 1, poids: 3 },
  cloture: { dx: 2.7, dz: 0.2, poids: 3 },
  barriere: { dx: 2.35, dz: 0.25, poids: 1.5 },
  foin: { dx: 1.1, dz: 0.75, poids: 3 },
  epouvantail: { dx: 1.1, dz: 0.35, poids: 1 },
  epouvantailRouge: { dx: 1.1, dz: 0.35, poids: 1 },
  vache: { dx: 1.4, dz: 0.6, poids: 2.5 },
  moulin: { dx: 1.4, dz: 1.4, poids: 1.5 },
  ferme: { dx: 2.4, dz: 1.9, poids: 1.5 },
};
const NOMS = Object.keys(TYPES);
const POIDS_TOTAL = NOMS.reduce((s, n) => s + TYPES[n].poids, 0);

function tirerType() {
  let r = Math.random() * POIDS_TOTAL;
  return NOMS.find((n) => (r -= TYPES[n].poids) < 0) ?? NOMS[0];
}

export class Parcours {
  constructor(scene) {
    this.scene = scene;
    this.matiereEtoile = materiauToon({ color: '#ffc91f', emissive: '#d98a00', emissiveIntensity: 0.6 });
    this.reserve = {}; // objets inactifs, classés par type
    this.actifs = [];
    this.temps = 0;
  }

  vider() {
    for (const o of this.actifs) this.ranger(o);
    this.actifs = [];
  }

  /** @param mode entrée de CONFIG */
  reinitialiser(mode) {
    this.mode = mode;
    this.matiereEtoile.emissiveIntensity = mode.ambiance === 'nuit' ? 1.1 : 0.6;
    this.modeles = mode.ambiance === 'hiver' ? MODELES_HIVER : MODELES;
    this.vider();
    this.zDerniere = PARCOURS.premiereRangee;
    this.couloir = 0;
    this.sansEtoile = 0; // rangées consécutives sans étoile
  }

  // ---------- Réserve d'objets ----------

  ranger(objet) {
    objet.mesh.visible = false;
    (this.reserve[objet.type] ??= []).push(objet);
  }

  sortir(type, x, z) {
    let objet = this.reserve[type]?.pop();
    if (!objet) {
      const etoile = type === 'etoile';
      const mesh = new THREE.Mesh(etoile ? geometrieEtoile : this.modeles[type], etoile ? this.matiereEtoile : materiauDecor);
      objet = { type, mesh, etoile };
      if (type === 'moulin') {
        objet.ailes = new THREE.Mesh(MODELES.ailesMoulin, materiauDecor);
        objet.ailes.position.set(0, 5.9, 1.5);
        mesh.add(objet.ailes);
      }
      mesh.traverse((m) => {
        m.frustumCulled = false;
        m.castShadow = true;
        m.receiveShadow = !etoile;
      });
      this.scene.add(mesh);
    }
    // Un objet de la réserve peut venir d'une partie jouée dans une autre ambiance
    if (!objet.etoile) objet.mesh.geometry = this.modeles[type];
    objet.mesh.position.set(x, etoileHauteur(type), z);
    objet.mesh.visible = true;
    objet.phase = z * 0.25;
    this.actifs.push(objet);
  }

  // ---------- Génération ----------

  /** @param difficulte de 0 (départ) à 1 (vitesse maximale) */
  genererRangee(vitesse, difficulte) {
    const duree = THREE.MathUtils.lerp(PARCOURS.intervalleDepart, PARCOURS.intervalleMin, difficulte);
    const { obstacleDensity: densite, corridorShift } = this.mode;
    const ecart = vitesse * (duree / Math.sqrt(densite)) * hasard(0.9, 1.15);
    const z = this.zDerniere - ecart;

    const ancien = this.couloir;
    const decalageMax = VOL.vitesseLaterale * (ecart / vitesse) * corridorShift;
    const nouveau = borner(ancien + hasard(-1, 1) * decalageMax, -MONDE.demiLargeur + 1, MONDE.demiLargeur - 1);

    const obstacles = this.poserObstacles(z, ancien, nouveau, Math.max(1, Math.round((2 + difficulte * 1.5 + Math.random()) * densite)));
    this.poserEtoiles(z, ecart, ancien, nouveau, obstacles);

    this.zDerniere = z;
    this.couloir = nouveau;
  }

  poserObstacles(z, ancien, nouveau, nombre) {
    const poses = [];
    const libre = VOL.rayon + this.mode.corridorMargin;
    for (let essai = 0; essai < 14 && poses.length < nombre; essai++) {
      const type = tirerType(), { dx } = TYPES[type];
      // Les premiers essais visent l'ancien couloir, pour obliger le joueur à bouger
      const x = essai < 3 ? ancien + hasard(-3, 3) : hasard(-10.5, 10.5);
      if (Math.abs(x - nouveau) < dx + libre) continue;
      if (poses.some((p) => Math.abs(p.x - x) < p.dx + dx + 0.3)) continue;
      poses.push({ x, dx });
      this.sortir(type, x, z);
    }
    return poses;
  }

  /**
   * Une ou deux étoiles par intervalle au plus. Certaines frôlent un obstacle, les autres
   * s'écartent du couloir libre : elles récompensent un détour au lieu de tracer la route.
   */
  poserEtoiles(z, ecart, ancien, nouveau, obstacles) {
    // Le nombre d'intervalles vides est borné : une panne sèche ne doit pas venir du hasard
    const chance = this.mode.starSpawnRate / 2; // deux tirages indépendants
    let nombre = (Math.random() < chance) + (Math.random() < chance);
    if (!nombre && this.sansEtoile++ < PARCOURS.rangeesSansEtoileMax) return;
    this.sansEtoile = 0;
    nombre = Math.max(nombre, 1);
    let cote = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < nombre; i++) {
      const risque = i === 0 && Math.random() < this.mode.riskyStars && this.placeRisquee(nouveau, obstacles);
      if (risque) {
        this.sortir('etoile', risque.x, z);
        continue;
      }
      // Entre deux rangées ; la seconde étoile part de l'autre côté
      const t = nombre === 2 ? 0.7 - i * 0.35 : hasard(0.35, 0.65);
      const centre = THREE.MathUtils.lerp(ancien, nouveau, t);
      const x = borner(centre + cote * hasard(0.8, PARCOURS.ecartEtoile), -MONDE.demiLargeur, MONDE.demiLargeur);
      this.sortir('etoile', x, z + ecart * (1 - t));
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

  // ---------- Défilement et collisions ----------

  /**
   * Fait défiler le parcours de `d` mètres.
   * @returns {{etoiles: THREE.Vector3[], choc: boolean}} ce que l'oiseau a touché
   */
  avancer(d, dt, xOiseau, vitesse, difficulte) {
    this.temps += dt;
    this.zDerniere += d;
    while (this.zDerniere > MONDE.zApparition) this.genererRangee(vitesse, difficulte);

    const resultat = { etoiles: [], choc: false };
    this.actifs = this.actifs.filter((o) => {
      const p = o.mesh.position, zAvant = p.z;
      p.z += d;
      if (o.ailes) o.ailes.rotation.z -= dt * 1.9;
      if (o.etoile) {
        o.mesh.rotation.y = this.temps * 3 + o.phase;
        o.mesh.scale.setScalar(1.05 + Math.sin(this.temps * 6 + o.phase) * 0.12);
        p.y = etoileHauteur('etoile') + Math.sin(this.temps * 3 + o.phase) * 0.15;
      }

      // Test sur tout le trajet parcouru : rien n'est traversé, même à grande vitesse
      const { dx, dz, marge } = o.etoile
        ? { dx: PARCOURS.rayonEtoile, dz: 0.5, marge: 0 }
        : { ...TYPES[o.type], marge: VOL.rayon };
      const touche = zAvant - dz <= VOL.rayon && p.z + dz >= -VOL.rayon && Math.abs(p.x - xOiseau) < dx + marge;
      if (touche && o.etoile) resultat.etoiles.push(p.clone());
      else if (touche) resultat.choc = true;

      if ((touche && o.etoile) || p.z > MONDE.zDisparition) {
        this.ranger(o);
        return false;
      }
      return true;
    });
    return resultat;
  }
}

const etoileHauteur = (type) => (type === 'etoile' ? VOL.altitude + 0.1 : 0);
