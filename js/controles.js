// Les trois modes de pilotage, actifs en parallèle : gyroscope, glissement, clavier.
import { CONTROLES, MONDE } from './config.js';
import { amortir, borner } from './outils.js';

const RAD = Math.PI / 180;

const TOUCHES = {
  arrowleft: 'gauche', q: 'gauche', a: 'gauche',  // Q en AZERTY, A en QWERTY
  arrowright: 'droite', d: 'droite',
};

/** Orientation de l'écran en degrés : 0 = portrait, 90 = haut du téléphone à gauche, 270 = à droite. */
function angleEcran() {
  return window.orientation ?? screen.orientation?.angle ?? 0;
}

/**
 * Inclinaison gauche/droite en degrés, positive quand le bord DROIT de l'écran est plus bas.
 *
 * En paysage c'est `beta` qui porte l'information, mais on ne peut pas l'utiliser brut :
 *  - son signe s'inverse selon le côté vers lequel le téléphone a été tourné ;
 *  - il saute vers ±180° dès que l'écran dépasse la verticale.
 * On calcule donc la part de la gravité dirigée vers la droite de l'écran.
 * En paysage la formule se réduit à ±sin(beta), insensible à ces sauts.
 */
export function inclinaisonLaterale(beta, gamma, angle) {
  const b = beta * RAD, g = gamma * RAD, a = angle * RAD;
  const s = Math.cos(b) * Math.sin(g) * Math.cos(a) + Math.sin(b) * Math.sin(a);
  return Math.asin(borner(s, -1, 1)) / RAD;
}

/** Zone morte puis montée progressive, sans à-coup à la sortie de la zone. */
export function axeDepuisInclinaison(degres, sensibilite = 1) {
  const { gyroZoneMorte: zone, gyroAngleMax: max } = CONTROLES;
  const force = borner(((Math.abs(degres) - zone) / (max - zone)) * sensibilite, 0, 1);
  return Math.sign(degres) * force;
}

export class Controles {
  constructor(surface) {
    this.surface = surface;
    this.sensibilite = 1;     // réglée depuis l'accueil ; agit sur le gyroscope et le tactile
    this.touches = new Set();
    this.axeClavier = 0;
    this.gyroActif = false;   // passe à vrai dès qu'une mesure valide arrive
    this.gyroRefuse = false;
    this.gyroEcoute = false;
    this.cibleGyro = 0;
    this.axeGyro = 0;
    this.pointeur = null;     // doigt (ou souris) en cours de glissement
    this.glisse = 0;
    this.ecouterClavier();
    this.ecouterGlissement();
  }

  reinitialiser() {
    this.axeClavier = this.axeGyro = this.glisse = 0;
  }

  // ---------- 1. Gyroscope ----------

  /**
   * À appeler UNIQUEMENT depuis un gestionnaire de clic : iOS n'ouvre la demande
   * d'autorisation que si elle découle directement d'un geste de l'utilisateur.
   */
  async demanderGyroscope() {
    if (this.gyroEcoute || this.gyroRefuse || typeof DeviceOrientationEvent === 'undefined') return;
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        // Aucun `await` avant cette ligne, sinon Safari considère le geste comme expiré.
        const reponse = await DeviceOrientationEvent.requestPermission();
        if (reponse !== 'granted') { this.gyroRefuse = true; return; }
      } catch {
        return; // page non sécurisée ou geste non reconnu : nouvel essai au prochain clic
      }
    }
    this.gyroEcoute = true;
    window.addEventListener('deviceorientation', (e) => {
      // Les ordinateurs sans capteur envoient parfois un événement vide
      if (e.beta === null || e.gamma === null) return;
      this.gyroActif = true;
      this.cibleGyro = axeDepuisInclinaison(inclinaisonLaterale(e.beta, e.gamma, angleEcran()), this.sensibilite);
    });
  }

  // ---------- 2. Glissement tactile (fonctionne aussi à la souris) ----------

  ecouterGlissement() {
    const s = this.surface;
    s.addEventListener('pointerdown', (e) => {
      if (this.pointeur) return;
      this.pointeur = { id: e.pointerId, x: e.clientX };
      s.setPointerCapture(e.pointerId);
    });
    s.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pointeur?.id) return;
      const metresParPixel = (MONDE.demiLargeur * 2) / (window.innerWidth * CONTROLES.glisseLargeur);
      this.glisse += (e.clientX - this.pointeur.x) * metresParPixel * this.sensibilite;
      this.pointeur.x = e.clientX;
    });
    const lacher = (e) => { if (e.pointerId === this.pointeur?.id) this.pointeur = null; };
    s.addEventListener('pointerup', lacher);
    s.addEventListener('pointercancel', lacher);
  }

  // ---------- 3. Clavier ----------

  ecouterClavier() {
    window.addEventListener('keydown', (e) => {
      const sens = TOUCHES[e.key.toLowerCase()];
      if (e.target instanceof HTMLInputElement) return; // curseur et choix du mode gardent leurs flèches
      if (!sens || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.touches.add(sens);
    });
    window.addEventListener('keyup', (e) => this.touches.delete(TOUCHES[e.key.toLowerCase()]));
    window.addEventListener('blur', () => this.touches.clear());
  }

  // ---------- Synthèse ----------

  /** @returns {{axe: number, glisse: number}} vitesse (-1 à 1) et déplacement direct en mètres */
  lire(dt) {
    const clavier = this.touches.has('droite') - this.touches.has('gauche');
    this.axeClavier = amortir(this.axeClavier, clavier, CONTROLES.clavierLissage, dt);
    // Doigt posé : le gyroscope se met en retrait pour ne pas contrarier le geste
    this.axeGyro = amortir(this.axeGyro, this.pointeur ? 0 : this.cibleGyro, CONTROLES.gyroLissage, dt);
    const glisse = this.glisse;
    this.glisse = 0;
    return { axe: borner(this.axeClavier + this.axeGyro, -1, 1), glisse };
  }
}
