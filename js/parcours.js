// Génération procédurale du parcours : rangées d'obstacles et chapelets d'étoiles.
//
// Un « couloir » invisible serpente sur la piste. Il ne se décale jamais plus vite
// que l'oiseau, et aucun obstacle n'y est posé : le parcours est donc toujours faisable.
import * as THREE from 'three';
import { MONDE, PARCOURS, VOL } from './config.js';
import { MODELES, geometrieEtoile } from './modeles.js';
import { borner, hasard, materiauDecor, materiauToon } from './outils.js';

// Demi-dimensions de collision (dx, dz) et fréquence d'apparition
const TYPES = {
  arbreRond: { dx: 1.15, dz: 1.1, poids: 4 },
  sapin: { dx: 1.05, dz: 1, poids: 3 },
  cloture: { dx: 2.7, dz: 0.2, poids: 3 },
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
    this.matiereEtoile = materiauToon({ color: '#ffc91f', emissive: '#c97f00', emissiveIntensity: 0.55 });
    this.reserve = {}; // objets inactifs, classés par type
    this.actifs = [];
    this.temps = 0;
  }

  vider() {
    for (const o of this.actifs) this.ranger(o);
    this.actifs = [];
  }

  reinitialiser() {
    this.vider();
    this.zDerniere = PARCOURS.premiereRangee;
    this.couloir = 0;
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
      const mesh = new THREE.Mesh(etoile ? geometrieEtoile : MODELES[type], etoile ? this.matiereEtoile : materiauDecor);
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
    objet.mesh.position.set(x, etoileHauteur(type), z);
    objet.mesh.visible = true;
    objet.phase = z * 0.25;
    this.actifs.push(objet);
  }

  // ---------- Génération ----------

  /** @param difficulte de 0 (départ) à 1 (vitesse maximale) */
  genererRangee(vitesse, difficulte) {
    const duree = THREE.MathUtils.lerp(PARCOURS.intervalleDepart, PARCOURS.intervalleMin, difficulte);
    const ecart = vitesse * duree * hasard(0.9, 1.15);
    const z = this.zDerniere - ecart;

    const ancien = this.couloir;
    const decalageMax = VOL.vitesseLaterale * (ecart / vitesse) * 0.55;
    const nouveau = borner(ancien + hasard(-1, 1) * decalageMax, -MONDE.demiLargeur + 1, MONDE.demiLargeur - 1);

    this.poserObstacles(z, ancien, nouveau, 2 + Math.round(difficulte * 1.5 + Math.random()));
    if (Math.random() < 0.8) this.poserEtoiles(z, ecart, ancien, nouveau);

    this.zDerniere = z;
    this.couloir = nouveau;
  }

  poserObstacles(z, ancien, nouveau, nombre) {
    const poses = [];
    const libre = VOL.rayon + PARCOURS.margeCouloir;
    for (let essai = 0; essai < 14 && poses.length < nombre; essai++) {
      const type = tirerType(), { dx } = TYPES[type];
      // Les premiers essais visent l'ancien couloir, pour obliger le joueur à bouger
      const x = essai < 3 ? ancien + hasard(-3, 3) : hasard(-10.5, 10.5);
      if (Math.abs(x - nouveau) < dx + libre) continue;
      if (poses.some((p) => Math.abs(p.x - x) < p.dx + dx + 0.3)) continue;
      poses.push({ x, dx });
      this.sortir(type, x, z);
    }
  }

  /** Chapelet d'étoiles qui suit le couloir entre deux rangées. */
  poserEtoiles(z, ecart, ancien, nouveau) {
    const nombre = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < nombre; i++) {
      const t = 0.25 + (i / nombre) * 0.65;
      this.sortir('etoile', THREE.MathUtils.lerp(ancien, nouveau, THREE.MathUtils.smoothstep(t, 0, 1)), z + ecart * (1 - t));
    }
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
