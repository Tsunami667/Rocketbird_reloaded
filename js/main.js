// Point d'entrée : assemble les modules et gère la boucle de jeu.
import * as THREE from 'three';
import { CARBURANT, MONDE, VOL } from './config.js';
import { Controles } from './controles.js';
import { Interface } from './interface.js';
import { Monde } from './monde.js';
import { Oiseau } from './oiseau.js';
import { amortir } from './outils.js';
import { Parcours } from './parcours.js';
import { Particules } from './particules.js';

const FOV_MAX = 58;      // champ de vision vertical, en degrés
const DISTANCE_CAMERA = 8.3; // entre la caméra et l'oiseau en vol
const MARGE_BORD = 1.7;  // place gardée à l'écran pour l'aile, en mètres
const DUREE_CHUTE = 1.3; // secondes entre l'accident et l'écran de Game Over

class Jeu {
  constructor(toile) {
    this.rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
    this.rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.rendu.shadowMap.enabled = true;
    this.rendu.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV_MAX, 1, 0.3, 400);
    this.viseeCamera = new THREE.Vector3();

    this.interface = new Interface();
    this.controles = new Controles(toile);
    this.monde = new Monde(this.scene);
    this.particules = new Particules(this.scene);
    this.oiseau = new Oiseau(this.scene, this.particules);
    this.parcours = new Parcours(this.scene);

    // Même condition que l'écran « tournez votre téléphone » dans style.css
    this.portraitMobile = window.matchMedia('(orientation: portrait) and (pointer: coarse)');

    this.changerEtat('accueil');
    this.redimensionner();
    this.cadrer(0, true);
    window.addEventListener('resize', () => this.redimensionner());
    this.interface.boutonJouer.addEventListener('click', () => this.lancer());
    this.interface.boutonRejouer.addEventListener('click', () => this.lancer());

    this.horloge = new THREE.Clock();
    this.rendu.setAnimationLoop(() => this.boucle());
    this.interface.pret();
  }

  changerEtat(etat) {
    this.etat = etat;
    this.interface.changerEtat(etat);
  }

  redimensionner() {
    const l = window.innerWidth, h = window.innerHeight;
    this.rendu.setSize(l, h, false);
    this.camera.aspect = l / h;
    // Écran très large (barre de Safari affichée…) : on resserre le champ de vision,
    // sinon les bords de l'écran seraient plus loin que les limites de la piste.
    const pente = (MONDE.demiLargeur + MARGE_BORD) / (DISTANCE_CAMERA * this.camera.aspect);
    this.camera.fov = Math.min(FOV_MAX, 2 * THREE.MathUtils.radToDeg(Math.atan(pente)));
    this.camera.updateProjectionMatrix();

    // La caméra suit juste assez pour que l'oiseau, en bout de piste, frôle le bord de l'écran
    const demiVue = DISTANCE_CAMERA * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect;
    const ecartMax = Math.max(demiVue - MARGE_BORD, 0);
    this.suiviCamera = THREE.MathUtils.clamp(1 - ecartMax / MONDE.demiLargeur, 0, 1);
  }

  // ---------- Déroulement d'une partie ----------

  /** Gestionnaire de clic de « Jouer » et « Rejouer ». */
  async lancer() {
    if (this.lancement) return; // évite un double départ pendant la demande d'autorisation
    this.lancement = true;
    // En premier, pour rester dans le geste utilisateur exigé par iOS.
    const gyroscope = this.controles.demanderGyroscope();
    this.passerEnPaysage();
    await gyroscope;
    this.lancement = false;
    this.demarrer();
  }

  /** Plein écran paysage là où le navigateur le permet ; sur iPhone, voir proposerPleinEcran(). */
  async passerEnPaysage() {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
      await screen.orientation?.lock?.('landscape');
    } catch { /* refusé : l'écran de rotation prendra le relais */ }
  }

  demarrer() {
    this.temps = 0;
    this.distance = 0;
    this.carburant = CARBURANT.max;
    this.vitesse = VOL.vitesseDepart;
    this.oiseau.reinitialiser();
    this.controles.reinitialiser();
    this.parcours.reinitialiser();
    this.changerEtat('jeu');
    document.activeElement?.blur(); // Espace ne doit pas réactiver un bouton masqué
    this.annoncerControles();
  }

  /** Indique le mode de pilotage disponible, une fois le capteur interrogé. */
  annoncerControles() {
    clearTimeout(this.annonce);
    this.annonce = setTimeout(() => {
      if (this.etat !== 'jeu') return;
      const tactile = window.matchMedia('(pointer: coarse)').matches;
      if (this.controles.gyroActif) this.interface.message('Inclinez le téléphone pour diriger');
      else if (tactile) this.interface.message('Glissez le doigt à gauche ou à droite pour diriger');
      else this.interface.message('Flèches ← → ou Q / D pour diriger');
    }, 500);
  }

  perdre(choc) {
    this.choc = choc;
    this.tempsChute = 0;
    this.oiseau.debuterChute(choc);
    if (choc) this.particules.eclater(this.oiseau.groupe.position, 34, ['#ffd02e', '#ffffff', '#ff8a1f'], 8);
    this.changerEtat('chute');
  }

  // ---------- Boucle ----------

  boucle() {
    // dt plafonné : pas de bond en avant au retour d'un onglet en arrière-plan
    const ecoule = this.horloge.getDelta();
    const dt = Math.min(ecoule, 0.05);
    if (this.portraitMobile.matches) return; // en pause tant que l'écran est vertical

    if (this.etat === 'jeu') this.actualiserJeu(dt);
    else if (this.etat === 'accueil') this.oiseau.planer(dt);
    else this.actualiserChute(dt);

    this.particules.actualiser(dt);
    this.cadrer(dt);
    this.monde.ciel.position.copy(this.camera.position);
    this.rendu.render(this.scene, this.camera);
    this.surveillerFluidite(ecoule);
  }

  /** Téléphone trop lent : on réduit la définition par paliers plutôt que de laisser saccader. */
  surveillerFluidite(ecoule) {
    if (ecoule > 0.25) return; // retour d'arrière-plan, non représentatif
    this.moyenneImage = amortir(this.moyenneImage ?? 1 / 60, ecoule, 1, ecoule);
    this.depuisReglage = (this.depuisReglage ?? 0) + ecoule;
    const definition = this.rendu.getPixelRatio();
    if (this.depuisReglage < 3 || this.moyenneImage < 1 / 42 || definition <= 1) return;
    this.rendu.setPixelRatio(Math.max(1, definition - 0.35));
    this.depuisReglage = 0;
  }

  actualiserJeu(dt) {
    this.temps += dt;
    // Accélération progressive qui tend vers la vitesse maximale
    const difficulte = 1 - Math.exp(-this.temps / VOL.tempsAcceleration);
    this.vitesse = THREE.MathUtils.lerp(VOL.vitesseDepart, VOL.vitesseMax, difficulte);
    const d = this.vitesse * dt;
    this.distance += d;

    const { axe, glisse } = this.controles.lire(dt);
    this.oiseau.voler(dt, axe, glisse, MONDE.demiLargeur, this.vitesse);
    this.monde.avancer(d);
    const { etoiles, choc } = this.parcours.avancer(d, dt, this.oiseau.x, this.vitesse, difficulte);

    this.carburant -= THREE.MathUtils.lerp(CARBURANT.consoDepart, CARBURANT.consoMax, difficulte) * dt;
    for (const position of etoiles) {
      this.carburant += CARBURANT.parEtoile;
      this.particules.eclater(position, 9, ['#ffe36b', '#ffc91f', '#ffffff']);
    }
    this.carburant = THREE.MathUtils.clamp(this.carburant, 0, CARBURANT.max);
    this.interface.actualiser(this.distance, this.carburant);

    if (choc) this.perdre(true);
    else if (this.carburant <= 0) this.perdre(false);
  }

  actualiserChute(dt) {
    this.oiseau.tomber(dt);
    // Après un choc le monde s'arrête net ; en panne sèche il ralentit
    this.vitesse = this.choc ? 0 : amortir(this.vitesse, 0, 3, dt);
    this.monde.avancer(this.vitesse * dt);
    this.parcours.avancer(this.vitesse * dt, dt, Infinity, VOL.vitesseDepart, 0);
    this.tempsChute += dt;
    if (this.etat === 'chute' && this.tempsChute > DUREE_CHUTE) {
      this.interface.afficherFin({ choc: this.choc, distance: Math.floor(this.distance) });
      this.etat = 'fin';
    }
  }

  /** Caméra à la troisième personne ; plus proche et décalée derrière les menus. */
  cadrer(dt, immediat = false) {
    const x = this.oiseau.x;
    const menu = this.etat === 'accueil' || this.etat === 'fin';
    const position = menu ? [x - 0.6, 2.7, 5.6] : [x * this.suiviCamera, 4.5, 8];
    const visee = menu ? [x - 1.7, 1.75, 0] : [x * this.suiviCamera, 1.9, -8];
    ['x', 'y', 'z'].forEach((axe, i) => {
      const p = this.camera.position, v = this.viseeCamera;
      p[axe] = immediat ? position[i] : amortir(p[axe], position[i], menu ? 3 : 7, dt);
      v[axe] = immediat ? visee[i] : amortir(v[axe], visee[i], menu ? 3 : 7, dt);
    });
    this.camera.lookAt(this.viseeCamera);
  }
}

try {
  new Jeu(document.getElementById('scene'));
} catch (erreur) {
  console.error(erreur);
  window.afficherErreur("Impossible d'afficher la 3D : WebGL semble désactivé dans ce navigateur.");
}
