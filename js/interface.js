// Tout ce qui touche au DOM : écrans, compteurs, jauge, messages, record.
import { CARBURANT, CLE_RECORD } from './config.js';

const $ = (id) => document.getElementById(id);
const metres = (n) => `${Math.floor(n).toLocaleString('fr-FR')} m`;

/** N'écrit dans la page que si le texte a changé (appelé à chaque image). */
function ecrire(element, texte) {
  if (element.textContent !== texte) element.textContent = texte;
}

export class Interface {
  constructor() {
    this.boutonJouer = $('btn-jouer');
    this.boutonRejouer = $('btn-rejouer');
    this.record = this.lireRecord();
    this.afficherRecord();
    this.proposerPleinEcran();
  }

  /** Safari sur iPhone n'offre pas le plein écran aux sites : on passe par l'écran d'accueil. */
  proposerPleinEcran() {
    const enAppli = navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
    if (!/iPhone|iPod/.test(navigator.userAgent) || enAppli) return;
    $('aide-accueil').textContent = 'Pour jouer en plein écran : Partager, puis « Sur l’écran d’accueil ».';
  }

  // Le stockage peut être bloqué (navigation privée) : le jeu continue sans record persistant.
  lireRecord() {
    try { return Number(localStorage.getItem(CLE_RECORD)) || 0; } catch { return 0; }
  }

  enregistrerRecord(distance) {
    this.record = distance;
    try { localStorage.setItem(CLE_RECORD, String(distance)); } catch { /* ignoré */ }
    this.afficherRecord();
  }

  afficherRecord() {
    ecrire($('record'), metres(this.record));
    ecrire($('record-accueil'), this.record ? `Votre record : ${metres(this.record)}` : '');
  }

  pret() {
    this.boutonJouer.disabled = false;
    this.boutonJouer.textContent = 'Jouer';
    this.boutonJouer.focus({ preventScroll: true });
  }

  /** Les écrans visibles dépendent uniquement de cet attribut (voir style.css). */
  changerEtat(etat) { document.body.dataset.etat = etat; }

  actualiser(distance, carburant) {
    ecrire($('distance'), metres(distance));
    $('jauge-niveau').style.transform = `scaleX(${carburant / CARBURANT.max})`;
    const jauge = $('carburant');
    jauge.classList.toggle('bas', carburant <= CARBURANT.seuilBas);
    jauge.classList.toggle('moyen', carburant > CARBURANT.seuilBas && carburant <= CARBURANT.seuilMoyen);
    jauge.setAttribute('aria-valuenow', Math.round(carburant));
  }

  message(texte, duree = 3000) {
    const m = $('message');
    m.textContent = texte;
    m.classList.add('visible');
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => m.classList.remove('visible'), duree);
  }

  afficherFin({ choc, distance }) {
    const nouveauRecord = distance > this.record;
    if (nouveauRecord) this.enregistrerRecord(distance);
    $('fin-cause').textContent = choc ? 'Vous avez percuté un obstacle.' : 'Plus une goutte de carburant.';
    $('fin-distance').textContent = metres(distance);
    $('fin-detail').textContent = nouveauRecord ? 'Nouveau record !' : `Record : ${metres(this.record)}`;
    this.changerEtat('fin');
    this.boutonRejouer.focus({ preventScroll: true });
  }
}
