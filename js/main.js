// Point d'entrée : assemble les modules et gère la boucle de jeu.
import * as THREE from 'three';
import { CARBURANT, CONFIG } from './config.js';
import { Controles } from './controles.js';
import { Defis } from './defis.js';
import { Interface } from './interface.js';
import { Monde } from './monde.js';
import { Oiseau } from './oiseau.js';
import { amortir } from './outils.js';
import { Parcours } from './parcours.js';
import { Particules } from './particules.js';
import { Neige } from './neige.js';
import { Pluie } from './pluie.js';
import { Vent } from './vent.js';
import {
  ajouterAuTop, enregistrerMode, enregistrerMuet, enregistrerSensibilite, lireMode, lireMuet, lireSensibilite, lireTop,
} from './scores.js';
import { crediterEtoile, cumuler, enregistrerSkin, lireSkin } from './skins.js';
import { Sons } from './sons.js';

const FOV_MAX = 58;      // champ de vision vertical, en degrés
const ELAN_FOV = 9;      // degrés ajoutés progressivement jusqu'à la vitesse maximale
const DISTANCE_CAMERA = 8.3; // entre la caméra et l'oiseau en vol
const DEMI_VUE = 10.2;   // demi-largeur maximale visible à hauteur de l'oiseau, en mètres
const ECART_VIRAGE = 0.45; // l'oiseau file vers le bord de l'écran dans les virages, jusqu'à cette fraction
const PAS_DECOMPTE = 0.6;   // durée de chaque chiffre du 3 - 2 - 1, en secondes
const DUREE_SECOUSSE = 0.45;
const DUREE_CHUTE = 1.3; // secondes entre l'accident et l'écran de Game Over

const demiTangente = (fov) => Math.tan(THREE.MathUtils.degToRad(fov / 2));

class Jeu {
  constructor(toile) {
    this.rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' });
    this.rendu.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.rendu.shadowMap.enabled = true;
    this.rendu.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV_MAX, 1, 0.3, 400);
    this.viseeCamera = new THREE.Vector3();
    this.positionCamera = new THREE.Vector3(); // sans la secousse, qui s'ajoute au dernier moment
    this.secousse = 0;

    this.defis = new Defis();
    this.interface = new Interface(this.defis);
    this.controles = new Controles(toile);
    this.monde = new Monde(this.scene);
    this.particules = new Particules(this.scene);
    this.oiseau = new Oiseau(this.scene, this.particules);
    this.parcours = new Parcours(this.scene);
    this.pluie = new Pluie(this.scene);
    this.neige = new Neige(this.scene);
    this.vent = new Vent(this.scene);
    this.vitesse = 0;
    this.elan = 0;      // de 0 (vitesse de départ) à 1 (vitesse maximale)

    // Même condition que l'écran « tournez votre téléphone » dans style.css
    this.mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.portraitMobile = window.matchMedia('(orientation: portrait) and (pointer: coarse)');

    this.changerEtat('accueil');
    this.redimensionner();
    this.cadrer(0, true);
    window.addEventListener('resize', () => this.redimensionner());
    this.interface.boutonJouer.addEventListener('click', () => this.lancer());
    this.interface.boutonRejouer.addEventListener('click', () => this.lancer());
    this.interface.boutonMenu.addEventListener('click', () => this.revenirAuMenu());

    this.interface.boutonPause.addEventListener('click', () => this.mettreEnPause());
    this.interface.boutonReprendre.addEventListener('click', () => this.reprendre());
    this.interface.boutonRecommencer.addEventListener('click', () => { this.classer(); this.lancer(); });
    this.interface.boutonAccueil.addEventListener('click', () => { this.classer(); this.revenirAuMenu(); });
    this.ecouterPauseAutomatique();

    this.sons = new Sons(lireMuet());
    this.interface.surMuet(this.sons.muet, (muet) => {
      this.sons.debloquer();
      this.sons.reglerMuet(muet);
      enregistrerMuet(muet);
    });
    this.oiseau.surToux = () => this.sons.toux();
    this.oiseau.habiller(lireSkin());
    // L'oiseau de l'accueil sert d'aperçu : il change dès le choix
    this.interface.surSkin({
      essayer: (skin) => this.oiseau.habiller(skin),
      choisir: (skin) => {
        this.oiseau.habiller(skin);
        enregistrerSkin(skin);
      },
      feter: () => {
        this.sons.debloquer();
        this.sons.achat();
        this.particules.eclater(this.oiseau.groupe.position, 26, ['#ffd84a', '#ff6b57', '#7fd6ff', '#ffffff'], 5);
        this.annoncerTrophees(this.defis.verifier()); // « Collectionneur »
      },
    });
    this.ecouterRotation(toile);
    this.interface.surReclamation(() => {
      this.sons.debloquer();
      this.sons.recompense();
      this.particules.eclater(this.oiseau.groupe.position, 34, ['#ffd84a', '#ffbf1f', '#fff3b0'], 6);
    });
    this.interface.surRayon((type) => this.oiseau.presenter(type));
    this.controles.sensibilite = lireSensibilite();
    this.interface.surSensibilite(this.controles.sensibilite, (s) => {
      this.controles.sensibilite = s;
      enregistrerSensibilite(s);
    });
    this.choisirMode(lireMode());
    this.interface.surMode(this.idMode, (id) => {
      this.choisirMode(id);
      enregistrerMode(id);
    });

    this.horloge = new THREE.Clock();
    this.rendu.setAnimationLoop(() => this.boucle());
    this.interface.pret();
  }

  changerEtat(etat) {
    this.etat = etat;
    this.interface.changerEtat(etat);
  }

  /** Au Hangar, le doigt ou la souris fait tourner l'oiseau. */
  ecouterRotation(toile) {
    let doigt = null;
    const RADIANS_PAR_PIXEL = 0.011;
    toile.addEventListener('pointerdown', (e) => {
      if (doigt || document.body.dataset.etat !== 'hangar') return;
      doigt = { id: e.pointerId, x: e.clientX, date: e.timeStamp, elan: 0 };
      this.oiseau.elanRotation = 0;
      toile.classList.add('saisie');
    });
    toile.addEventListener('pointermove', (e) => {
      if (e.pointerId !== doigt?.id) return;
      const angle = (e.clientX - doigt.x) * RADIANS_PAR_PIXEL, duree = Math.max(e.timeStamp - doigt.date, 1) / 1000;
      this.oiseau.tourner(angle);
      Object.assign(doigt, { x: e.clientX, date: e.timeStamp, elan: doigt.elan * 0.5 + (angle / duree) * 0.5 });
    });
    const lacher = (e) => {
      if (e.pointerId !== doigt?.id) return;
      // Pas d'élan si le doigt s'est arrêté avant de se lever
      const vif = e.type === 'pointerup' && e.timeStamp - doigt.date < 80;
      this.oiseau.elanRotation = vif ? THREE.MathUtils.clamp(doigt.elan, -9, 9) : 0;
      doigt = null;
      toile.classList.remove('saisie');
    };
    toile.addEventListener('pointerup', lacher);
    toile.addEventListener('pointercancel', lacher);
  }

  redimensionner() {
    const l = window.innerWidth, h = window.innerHeight;
    this.rendu.setSize(l, h, false);
    this.camera.aspect = l / h;
    // Écran très large (barre de Safari affichée…) : on resserre le champ de vision,
    // sinon l'oiseau paraîtrait minuscule au milieu du paysage.
    const pente = DEMI_VUE / (DISTANCE_CAMERA * this.camera.aspect);
    this.fovBase = Math.min(FOV_MAX, 2 * THREE.MathUtils.radToDeg(Math.atan(pente)));
    this.demiVue = DISTANCE_CAMERA * demiTangente(this.fovBase) * this.camera.aspect;
  }

  // ---------- Déroulement d'une partie ----------

  /** L'ambiance change dès la sélection : l'accueil sert d'aperçu. */
  choisirMode(id) {
    this.idMode = id;
    this.mode = CONFIG[id];
    this.monde.changerAmbiance(this.mode.ambiance);
    this.pluie.active = this.mode.precipitation === 'pluie';
    this.neige.active = this.mode.precipitation === 'neige';
    this.oiseau.reglerMode(this.mode);
    this.parcours.preparer(this.mode, this.oiseau.x);
    this.interface.afficherRecord(id);
  }

  revenirAuMenu() {
    this.oiseau.reinitialiser();
    this.parcours.preparer(this.mode, this.oiseau.x);
    this.vitesse = 0;
    this.changerEtat('accueil');
    this.interface.boutonJouer.focus({ preventScroll: true });
  }

  /** Gestionnaire de clic de « Jouer » et « Rejouer ». */
  async lancer() {
    if (this.lancement) return; // évite un double départ pendant la demande d'autorisation
    this.lancement = true;
    // En premier, pour rester dans le geste utilisateur exigé par iOS.
    const gyroscope = this.controles.demanderGyroscope();
    this.sons.debloquer();
    this.passerEnPaysage();
    await gyroscope;
    this.controles.calibrer();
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
    this.distance = 0;
    this.carburant = CARBURANT.max;
    this.vitesse = this.mode.baseSpeed;
    this.elan = 0;
    this.aBouge = false;
    this.xDepart = this.oiseau.x;
    this.etoiles = 0;
    this.granges = 0; // traversées de part en part
    this.sauvetages = 0; // étoiles prises juste avant la panne sèche
    this.defis.commencer();
    this.secousse = 0;
    this.recordABattre = lireTop(this.idMode)[0]?.distance ?? 0;
    this.interface.masquerBandeau();
    this.interface.afficherDecompte(0);
    this.oiseau.reinitialiser();
    this.controles.reinitialiser();
    if (!this.parcours.neuf) this.parcours.preparer(this.mode, this.oiseau.x); // sinon, on part du décor de l'accueil
    this.changerEtat('jeu');
    document.activeElement?.blur(); // Espace ne doit pas réactiver un bouton masqué
    this.annoncerControles();
  }

  // ---------- Pause ----------

  ecouterPauseAutomatique() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'Escape' && e.key.toLowerCase() !== 'p') return;
      if (this.etat === 'pause') this.reprendre();
      else this.mettreEnPause();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      this.mettreEnPause();
      this.sons.suspendre();
    });
    // Téléphone passé à la verticale : on retrouve la partie en pause, pas en plein vol
    this.portraitMobile.addEventListener('change', (e) => { if (e.matches) this.mettreEnPause(); });
  }

  mettreEnPause() {
    if (this.etat !== 'jeu' && this.etat !== 'decompte') return;
    this.interface.afficherDecompte(0);
    this.interface.masquerMessage();
    this.changerEtat('pause');
    this.sons.ambiance(false, 0, false);
    this.interface.boutonReprendre.focus({ preventScroll: true });
  }

  /** La tenue du téléphone au moment du clic devient la nouvelle position neutre. */
  reprendre() {
    if (this.etat !== 'pause') return;
    this.sons.debloquer();
    this.controles.calibrer();
    this.tempsDecompte = 3 * PAS_DECOMPTE;
    this.chiffre = 0;
    this.changerEtat('decompte');
    document.activeElement?.blur();
  }

  actualiserDecompte(dt) {
    this.tempsDecompte -= dt;
    if (this.tempsDecompte <= 0) {
      this.interface.afficherDecompte(0);
      this.controles.glisse = 0; // oublie les gestes faits pendant l'attente
      this.sons.depart();
      this.changerEtat('jeu');
      return;
    }
    const chiffre = Math.ceil(this.tempsDecompte / PAS_DECOMPTE);
    if (chiffre === this.chiffre) return;
    this.chiffre = chiffre;
    this.interface.afficherDecompte(chiffre);
    this.sons.decompte();
  }

  /** Une partie abandonnée depuis la pause compte aussi pour le Top 10. */
  classer() {
    const distance = Math.floor(this.distance);
    cumuler(this.etoiles, distance);
    ajouterAuTop(this.idMode, distance);
    this.annoncerTrophees(this.defis.terminer(this.partie));
    this.interface.afficherRecord(this.idMode);
  }

  /** Indique le mode de pilotage disponible, une fois le capteur interrogé. */
  annoncerControles() {
    clearTimeout(this.annonce);
    this.annonce = setTimeout(() => {
      if (this.etat !== 'jeu' || this.aBouge) return;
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
    this.sons.ambiance(false, 0, false);
    if (choc) {
      this.sons.choc();
      this.particules.eclater(this.oiseau.groupe.position, 34, ['#ffd02e', '#ffffff', '#ff8a1f'], 8);
      if (!this.mouvementReduit.matches) this.secousse = 1;
    } else {
      this.sons.panne();
    }
    this.changerEtat('chute');
  }

  // ---------- Boucle ----------

  boucle() {
    // dt plafonné : pas de bond en avant au retour d'un onglet en arrière-plan
    const ecoule = this.horloge.getDelta();
    const dt = Math.min(ecoule, 0.05);
    if (this.portraitMobile.matches) return; // en pause tant que l'écran est vertical

    // En pause, plus rien n'avance : on se contente de redessiner la même image
    if (this.etat === 'pause' || this.etat === 'decompte') {
      if (this.etat === 'decompte') this.actualiserDecompte(Math.min(ecoule, 0.25));
      this.cadrer(0);
      this.rendu.render(this.scene, this.camera);
      return;
    }

    if (this.etat === 'jeu') this.actualiserJeu(dt);
    else if (this.etat === 'accueil') {
      this.oiseau.planer(dt);
      this.monde.avancer(0, this.oiseau.x);
      this.parcours.avancer(0, dt, this.oiseau.x, this.mode.baseSpeed, 0, false);
    }
    else this.actualiserChute(dt);

    this.particules.actualiser(dt);
    this.vent.actualiser(dt, this.vitesse, this.etat === 'jeu' ? 0.35 + this.elan * 0.65 : 0, this.camera.position.x);
    this.pluie.actualiser(dt, this.vitesse, this.camera.position.x);
    this.neige.actualiser(dt, this.vitesse, this.camera.position.x);
    this.monde.animer(dt);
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
    // Accélération continue avec la distance, plafonnée à maxSpeed
    const { baseSpeed, maxSpeed, accelerationRate, fuelDrainRate, starFuelGain } = this.mode;
    this.vitesse = Math.min(baseSpeed + accelerationRate * (this.distance / 100), maxSpeed);
    const difficulte = (this.vitesse - baseSpeed) / (maxSpeed - baseSpeed);
    this.elan = difficulte;
    const d = this.vitesse * dt;
    this.distance += d;
    this.sons.ambiance(true, difficulte, this.mode.precipitation === 'pluie');
    if (this.recordABattre && this.distance > this.recordABattre) this.feterRecord();

    const { axe, glisse } = this.controles.lire(dt);
    this.oiseau.voler(dt, axe, glisse, this.vitesse);
    if (!this.aBouge && Math.abs(this.oiseau.cibleX - this.xDepart) > 0.6) { // le joueur a compris : l'aide s'efface
      this.aBouge = true;
      this.interface.masquerMessage();
    }
    this.monde.avancer(d, this.oiseau.x);
    const { etoiles, choc, granges } = this.parcours.avancer(d, dt, this.oiseau.x, this.vitesse, difficulte);

    this.carburant -= fuelDrainRate * THREE.MathUtils.lerp(1, CARBURANT.facteurVitesseMax, difficulte) * dt;
    for (const position of etoiles) {
      if (this.carburant < CARBURANT.seuilSauvetage) this.sauvetages++;
      this.carburant += starFuelGain;
      this.particules.eclater(position, 20, ['#ffd84a', '#ffbf1f', '#fff3b0'], 7);
      this.etoiles++;
      crediterEtoile();
      this.interface.signalerEtoile();
      this.sons.etoile();
    }
    this.carburant = THREE.MathUtils.clamp(this.carburant, 0, CARBURANT.max);
    this.oiseau.tousse = this.carburant < CARBURANT.seuilToux;
    this.interface.actualiser(this.distance, this.carburant);

    this.granges += granges;
    this.annoncerTrophees(this.defis.suivre(this.partie));

    if (choc) this.perdre(true);
    else if (this.carburant <= 0) this.perdre(false);
  }

  /** Partie en cours, telle que les défis la mesurent. */
  get partie() {
    const { idMode: mode, etoiles, sauvetages, granges } = this;
    return { mode, distance: Math.floor(this.distance), etoiles, sauvetages, granges };
  }

  /** @param defis entrées de DEFIS qui viennent d'être réussies */
  annoncerTrophees(defis) {
    if (!defis.length) return;
    for (const defi of defis) this.interface.annoncerTrophee(defi);
    this.sons.trophee();
  }

  /** Une seule fois par partie, et seulement s'il y avait un record à battre. */
  feterRecord() {
    this.recordABattre = 0;
    this.interface.feterRecord();
    this.sons.record();
    this.particules.eclater(this.oiseau.groupe.position, 26, ['#ffd84a', '#ff6b57', '#7fd6ff', '#ffffff'], 8);
  }

  actualiserChute(dt) {
    this.oiseau.tomber(dt);
    // Après un choc le monde s'arrête net ; en panne sèche il ralentit
    this.vitesse = this.choc ? 0 : amortir(this.vitesse, 0, 3, dt);
    this.monde.avancer(this.vitesse * dt, this.oiseau.x);
    this.parcours.avancer(this.vitesse * dt, dt, this.oiseau.x, this.mode.baseSpeed, 0, false);
    this.tempsChute += dt;
    if (this.etat === 'chute' && this.tempsChute > DUREE_CHUTE) {
      const distance = Math.floor(this.distance);
      // Avant le classement : les déblocages se jugent par rapport à l'ancien record
      const debloques = cumuler(this.etoiles, distance);
      const rang = ajouterAuTop(this.idMode, distance);
      this.interface.afficherFin({ choc: this.choc, distance, rang, mode: this.idMode, etoiles: this.etoiles, debloques });
      this.annoncerTrophees(this.defis.terminer(this.partie));
      this.etat = 'fin';
    }
  }

  /** Caméra à la troisième personne ; plus proche et décalée derrière les menus. */
  cadrer(dt, immediat = false) {
    const x = this.oiseau.x;

    // Le champ s'élargit avec la vitesse et la caméra se rapproche d'autant : le décor file
    // davantage, mais l'oiseau garde sa taille à l'écran.
    this.elanCamera = immediat ? 0 : amortir(this.elanCamera, this.etat === 'jeu' ? this.elan : 0, 2.5, dt);
    this.camera.fov = this.fovBase + ELAN_FOV * this.elanCamera;
    this.camera.updateProjectionMatrix();
    const recul = demiTangente(this.fovBase) / demiTangente(this.camera.fov);
    const menu = this.etat === 'accueil' || this.etat === 'fin';
    // Derrière un menu, l'oiseau est cadré dans la partie droite restée libre
    const demiVue = 5.6 * demiTangente(this.fovBase) * this.camera.aspect;
    const decalage = demiVue * (this.etat === 'fin' ? 0.77 : 0.6);
    // En vol, la caméra suit l'oiseau sans fin, avec un retard dans les virages : il glisse vers
    // le bord de l'écran puis revient au centre. Abscisses relatives à l'oiseau.
    let ecart = -THREE.MathUtils.clamp(this.oiseau.virage, -1, 1) * ECART_VIRAGE * this.demiVue;
    // Près d'une grange, la caméra prend le même chemin que l'oiseau, sans couper à travers les murs
    const { grange } = this.parcours, libre = ecart;
    if (grange && !menu) {
      if (grange.cote === 0) ecart = THREE.MathUtils.clamp(x + ecart, grange.x - 2.4, grange.x + 2.4) - x;
      else ecart = Math.max((x + ecart - grange.x) * grange.cote, 7.2) * grange.cote + grange.x - x;
    }
    const position = menu ? [-decalage * 0.8, 2.7, 5.6] : [ecart, 1.7 + 2.8 * recul, 8 * recul];
    const visee = menu ? [-decalage, 1.75, 0] : [ecart, 1.9, -8];
    ['x', 'y', 'z'].forEach((axe, i) => {
      const p = this.positionCamera, v = this.viseeCamera;
      const vivacite = axe === 'x' && ecart === libre ? 4 : 9;
      p[axe] = immediat ? position[i] : amortir(p[axe], position[i], menu ? 3 : vivacite, dt);
      v[axe] = immediat ? visee[i] : amortir(v[axe], visee[i], menu ? 3 : vivacite, dt);
    });
    this.camera.position.copy(this.positionCamera);
    this.camera.position.x += x;
    this.camera.lookAt(this.viseeCamera.x + x, this.viseeCamera.y, this.viseeCamera.z);

    if (this.secousse > 0) {
      this.secousse = Math.max(this.secousse - dt / DUREE_SECOUSSE, 0);
      const force = this.secousse ** 2, t = this.secousse * 34;
      this.camera.position.x += Math.sin(t) * 0.3 * force;
      this.camera.position.y += Math.sin(t * 1.4 + 1) * 0.22 * force;
      this.camera.rotateZ(Math.sin(t * 0.9) * 0.025 * force);
    }
  }
}

try {
  new Jeu(document.getElementById('scene'));
} catch (erreur) {
  console.error(erreur);
  window.afficherErreur("Impossible d'afficher la 3D : WebGL semble désactivé dans ce navigateur.");
}
