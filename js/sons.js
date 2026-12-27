// Petits sons synthétisés avec Web Audio : aucun fichier à télécharger.

export class Sons {
  constructor(muet) {
    this.muet = muet;
    this.contexte = null; // créé au premier clic, comme l'exigent les navigateurs
  }

  /** À appeler depuis un geste de l'utilisateur (clic ou touche). */
  debloquer() {
    const Contexte = window.AudioContext ?? window.webkitAudioContext;
    if (!Contexte) return;
    if (!this.contexte) {
      this.contexte = new Contexte();
      this.sortie = this.contexte.createGain();
      this.sortie.gain.value = this.muet ? 0 : 0.6;
      this.sortie.connect(this.contexte.destination);
      this.creerBruit();
      this.fusee = this.creerSouffle('lowpass', 380);
      this.pluie = this.creerSouffle('highpass', 2600);
    }
    if (this.contexte.state !== 'running') this.contexte.resume().catch(() => {});
  }

  suspendre() { this.contexte?.suspend().catch(() => {}); }

  reglerMuet(muet) {
    this.muet = muet;
    this.sortie?.gain.setTargetAtTime(muet ? 0 : 0.6, this.contexte.currentTime, 0.02);
  }

  // ---------- Fond continu ----------

  creerBruit() {
    const c = this.contexte;
    this.bruit = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const donnees = this.bruit.getChannelData(0);
    for (let i = 0; i < donnees.length; i++) donnees[i] = Math.random() * 2 - 1;
  }

  creerSouffle(type, frequence) {
    const c = this.contexte;
    const source = c.createBufferSource();
    source.buffer = this.bruit;
    source.loop = true;
    const filtre = c.createBiquadFilter();
    filtre.type = type;
    filtre.frequency.value = frequence;
    const volume = c.createGain();
    volume.gain.value = 0;
    source.connect(filtre).connect(volume).connect(this.sortie);
    source.start();
    return { filtre, volume };
  }

  /** @param elan de 0 à 1 : la fusée gronde plus fort et plus aigu avec la vitesse */
  ambiance(enVol, elan, pluie) {
    if (!this.contexte) return;
    const t = this.contexte.currentTime;
    this.fusee.volume.gain.setTargetAtTime(enVol ? 0.13 + elan * 0.1 : 0, t, 0.08);
    this.fusee.filtre.frequency.setTargetAtTime(340 + elan * 520, t, 0.2);
    this.pluie.volume.gain.setTargetAtTime(pluie ? 0.035 : 0, t, 0.1);
  }

  // ---------- Effets ----------

  note(frequence, delai, duree, { forme = 'triangle', volume = 0.25, vers = frequence } = {}) {
    if (!this.contexte) return;
    const t = this.contexte.currentTime + delai;
    const oscillateur = this.contexte.createOscillator();
    const enveloppe = this.contexte.createGain();
    oscillateur.type = forme;
    oscillateur.frequency.setValueAtTime(frequence, t);
    oscillateur.frequency.exponentialRampToValueAtTime(vers, t + duree);
    enveloppe.gain.setValueAtTime(0.0001, t);
    enveloppe.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    enveloppe.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    oscillateur.connect(enveloppe).connect(this.sortie);
    oscillateur.start(t);
    oscillateur.stop(t + duree + 0.02);
  }

  etoile() {
    this.note(988, 0, 0.12);
    this.note(1480, 0.07, 0.22);
  }

  choc() {
    this.note(190, 0, 0.35, { forme: 'square', volume: 0.3, vers: 45 });
    this.note(620, 0.03, 0.3, { volume: 0.18, vers: 180 });
  }

  toux() { this.note(130, 0, 0.09, { forme: 'square', volume: 0.12, vers: 60 }); }

  panne() { this.note(420, 0, 0.8, { volume: 0.22, vers: 90 }); }

  record() { [659, 784, 988, 1319].forEach((f, i) => this.note(f, i * 0.09, 0.25, { volume: 0.2 })); }

  achat() { [988, 1319].forEach((f, i) => this.note(f, i * 0.08, 0.22, { volume: 0.18 })); }

  recompense() { [784, 988, 1175, 1568, 1976].forEach((f, i) => this.note(f, i * 0.07, 0.28, { volume: 0.17 })); }

  trophee() { [784, 1047, 1568].forEach((f, i) => this.note(f, i * 0.11, 0.3, { volume: 0.16 })); }

  decompte() { this.note(520, 0, 0.12, { volume: 0.2 }); }

  depart() { this.note(880, 0, 0.25, { volume: 0.22 }); }
}
