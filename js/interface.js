// Tout ce qui touche au DOM : écrans, compteurs, jauge, messages, classements.
import { CARBURANT, CONFIG } from './config.js';
import { DEFIS } from './defis.js';
import { lireTop } from './scores.js';
import {
  acheter, aDesNouveautes, CATALOGUE, lireDebloques, lireSkin, lireSolde, lireStats, oublierNouveautes, tirerSkin,
} from './skins.js';

const $ = (id) => document.getElementById(id);
const metres = (n) => `${Math.floor(n).toLocaleString('fr-FR')} m`;

/** Deux noms au plus, puis le nombre restant : une première partie peut tout débloquer d'un coup. */
const enumerer = (noms) => noms.slice(0, 2).join(', ') + (noms.length > 2 ? ` et ${pluriel(noms.length - 2, 'autre')}` : '');

const nombre = (n) => n.toLocaleString('fr-FR');
const pluriel = (n, mot) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`;

/** N'écrit dans la page que si le texte a changé (appelé à chaque image). */
function ecrire(element, texte) {
  if (element.textContent !== texte) element.textContent = texte;
}

/** Vert au-dessus de 75 %, orange dès 45 %, et rouge franc sous le seuil bas. */
function teinteCarburant(carburant) {
  if (carburant <= CARBURANT.seuilBas) return 4;
  const t = Math.min(Math.max((carburant - 45) / 30, 0), 1);
  return Math.round(28 + t * 80);
}

/** Boutons radio, un par mode de jeu. */
function creerChoixModes(conteneur, groupe, choisi, surChoix) {
  conteneur.replaceChildren(...Object.entries(CONFIG).map(([id, { nom }]) => {
    const etiquette = document.createElement('label');
    etiquette.className = `choix-mode ${id}`;
    const radio = document.createElement('input');
    Object.assign(radio, { type: 'radio', name: groupe, value: id, checked: id === choisi });
    radio.addEventListener('change', () => surChoix(id));
    const texte = document.createElement('span');
    texte.textContent = nom;
    etiquette.append(radio, texte);
    return etiquette;
  }));
}

/** Remplit une liste avec le Top 10 d'un mode ; `rang` met en valeur la partie qui vient de finir. */
function remplirTop(liste, mode, rang = 0) {
  const top = lireTop(mode);
  liste.replaceChildren(...top.map(({ distance, date }, i) => {
    const ligne = document.createElement('li');
    ligne.classList.toggle('actuel', i + 1 === rang);
    const d = document.createElement('strong');
    d.textContent = metres(distance);
    const jour = document.createElement('span');
    jour.textContent = date ? new Date(date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) : '';
    ligne.append(d, jour);
    return ligne;
  }));
  if (!top.length) {
    const vide = document.createElement('li');
    vide.className = 'vide';
    vide.textContent = 'Aucune partie pour le moment.';
    liste.append(vide);
  }
}

export class Interface {
  constructor(defis) {
    this.defis = defis;
    this.toasts = []; // trophées en attente d'annonce
    $('toast').addEventListener('animationend', () => this.toastSuivant());
    $('btn-trophees').addEventListener('click', () => this.ouvrirTrophees());
    $('btn-trophees-retour').addEventListener('click', () => {
      this.changerEtat('accueil');
      $('btn-trophees').focus({ preventScroll: true });
    });
    this.boutonJouer = $('btn-jouer');
    this.boutonRejouer = $('btn-rejouer');
    this.boutonMenu = $('btn-menu');
    $('btn-hasard').addEventListener('click', () => this.tirerTenue());
    $('btn-acheter').addEventListener('click', () => this.acheterApercu());
    $('btn-hangar').addEventListener('click', () => this.ouvrirHangar());
    $('btn-hangar-retour').addEventListener('click', () => {
      this.presenterRayon(null);
      this.essayerSkin(this.skin); // un simple aperçu ne quitte pas le Hangar
      this.changerEtat('accueil');
      $('btn-hangar').focus({ preventScroll: true });
    });
    this.boutonPause = $('btn-pause');
    this.boutonReprendre = $('btn-reprendre');
    this.boutonRecommencer = $('btn-recommencer');
    this.boutonAccueil = $('btn-accueil');
    this.proposerPleinEcran();
    $('btn-top').addEventListener('click', () => this.ouvrirTop());
    $('btn-retour').addEventListener('click', () => {
      this.changerEtat('accueil');
      $('btn-top').focus({ preventScroll: true });
    });
  }

  /** Safari sur iPhone n'offre pas le plein écran aux sites : on passe par l'écran d'accueil. */
  proposerPleinEcran() {
    const enAppli = navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
    if (!/iPhone|iPod/.test(navigator.userAgent) || enAppli) return;
    $('aide-accueil').textContent = 'Plein écran : Partager, puis « Sur l’écran d’accueil ».';
  }

  // ---------- Réglages de l'accueil ----------

  surMode(choisi, surChoix) {
    creerChoixModes($('modes'), 'mode', choisi, surChoix);
  }

  surSensibilite(valeur, surChangement) {
    // Deux curseurs synchronisés : l'accueil et la pause
    const curseurs = [...document.querySelectorAll('.reglage input')];
    const afficher = (v) => curseurs.forEach((c) => {
      c.value = v;
      ecrire(c.parentElement.querySelector('output'), `${Math.round(v * 100)} %`);
    });
    afficher(valeur);
    for (const c of curseurs) {
      c.addEventListener('input', () => {
        afficher(c.value);
        surChangement(Number(c.value));
      });
    }
  }

  surMuet(muet, surChangement) {
    const boutons = [...document.querySelectorAll('.btn-son')];
    const afficher = () => boutons.forEach((b) => {
      b.setAttribute('aria-pressed', muet);
      b.setAttribute('aria-label', muet ? 'Activer le son' : 'Couper le son');
    });
    afficher();
    for (const b of boutons) {
      b.addEventListener('click', () => {
        muet = !muet;
        afficher();
        surChangement(muet);
      });
    }
  }

  afficherRecord(mode) {
    this.mode = mode;
    ecrire($('record-nom'), `Record ${CONFIG[mode].nom}`);
    ecrire($('record'), metres(lireTop(mode)[0]?.distance ?? 0));
  }

  // ---------- Trophées ----------

  /** `surChoix` est appelé à chaque récompense versée. */
  surReclamation(surChoix) { this.feterRecompense = surChoix; }

  ouvrirTrophees() {
    // Les récompenses à réclamer d'abord, puis les défis en cours ; ceux déjà réclamés à la fin
    const ordre = ['areclamer', 'encours', 'reclame'];
    const defis = [...DEFIS].sort((a, b) => ordre.indexOf(this.defis.etat(a.id)) - ordre.indexOf(this.defis.etat(b.id)));
    $('trophees-liste').replaceChildren(...defis.map((defi) => this.creerTrophee(defi)));
    this.actualiserBilan();
    this.changerEtat('trophees');
    $('trophees-liste').scrollTop = 0;
    $('btn-trophees-retour').focus({ preventScroll: true });
  }

  actualiserBilan() {
    ecrire($('trophees-bilan'), `${this.defis.acquis.size} sur ${DEFIS.length} réussis`);
    ecrire($('trophees-solde'), nombre(lireSolde()));
  }

  creerTrophee(defi) {
    const { id, palier, recompense, nom, texte, but, unite = '' } = defi;
    const etat = this.defis.etat(id);
    const valeur = Math.min(Math.floor(this.defis.valeurs[id]), but);
    const element = (balise, classe, contenu = '') => {
      const e = document.createElement(balise);
      e.className = classe;
      e.textContent = contenu;
      return e;
    };
    const carte = element('li', `trophee ${etat} ${palier}`);
    const coupe = $('btn-trophees').querySelector('svg').cloneNode(true);
    const barre = element('span', 'progression');
    barre.append(element('i', ''));
    barre.firstChild.style.width = `${etat === 'encours' ? (valeur / but) * 100 : 100}%`;
    const statut = element('small', 'statut', etat === 'reclame' ? 'Réclamé'
      : etat === 'areclamer' ? 'Réussi' : `${nombre(valeur)} / ${nombre(but)} ${unite}`.trim());
    carte.append(coupe, element('b', '', nom), element('span', 'prime', `+${recompense} ★`), element('span', 'consigne', texte), barre, statut);
    if (etat === 'areclamer') {
      const bouton = element('button', 'reclamer', `Réclamer +${recompense} ★`);
      bouton.setAttribute('aria-label', `${nom} : réclamer ${recompense} étoiles`);
      bouton.addEventListener('click', () => this.reclamer(defi, carte));
      carte.append(bouton);
    }
    return carte;
  }

  /** La carte passe à « Réclamé » sur place, et les étoiles rejoignent le solde. */
  reclamer(defi, carte) {
    if (!this.defis.reclamer(defi.id)) return;
    const nouvelle = this.creerTrophee(defi);
    nouvelle.classList.add('versee');
    carte.replaceWith(nouvelle);
    this.actualiserBilan();
    const bourse = $('trophees-bourse'), gain = document.createElement('i');
    gain.className = 'gain';
    gain.textContent = `+${defi.recompense} ★`;
    gain.addEventListener('animationend', () => gain.remove());
    bourse.append(gain);
    // Le bouton vient de disparaître : le clavier passe à la récompense suivante
    ($('trophees-liste').querySelector('.reclamer') ?? $('btn-trophees-retour')).focus({ preventScroll: true });
    this.feterRecompense();
  }

  /** Petite annonce en haut de l'écran ; plusieurs trophées passent l'un après l'autre. */
  annoncerTrophee(defi) {
    this.toasts.push(defi);
    if (!$('toast').classList.contains('visible')) this.toastSuivant();
  }

  toastSuivant() {
    const toast = $('toast'), defi = this.toasts.shift();
    toast.classList.remove('visible');
    if (!defi) return;
    ecrire($('toast-nom'), defi.nom);
    ecrire($('toast-prime'), `Défi réussi : +${defi.recompense} ★ à réclamer`);
    void toast.offsetWidth; // relance l'animation
    toast.classList.add('visible');
  }

  // ---------- Hangar ----------

  /** `essayer` habille l'oiseau ; `choisir` l'habille et enregistre la tenue ; `feter` salue un achat. */
  surSkin({ essayer, choisir, feter }) {
    this.essayerSkin = essayer;
    this.choisirSkin = choisir;
    this.feterAchat = feter;
  }
  surRayon(surChoix) { this.presenterRayon = surChoix; }

  ouvrirHangar() {
    oublierNouveautes();
    this.skin = lireSkin();
    ecrire($('hangar-stats'), `Record ${metres(lireStats().distance)}`);
    $('hangar-onglets').replaceChildren(...Object.entries(CATALOGUE).map(([type, { titre }]) => {
      const onglet = document.createElement('button');
      onglet.dataset.type = type;
      onglet.append(titre, document.createElement('small'));
      onglet.addEventListener('click', () => {
        this.montrerRayon(type);
        this.presenterRayon(type);
      });
      return onglet;
    }));
    const rayon = this.rayon ?? 'couleur'; // on retrouve le dernier rayon consulté
    this.montrerRayon(rayon);
    this.presenterRayon(rayon);
    this.changerEtat('hangar');
    $('btn-hangar-retour').focus({ preventScroll: true });
  }

  /** Affiche le solde et les cartes d'une catégorie ; efface l'aperçu éventuel. */
  montrerRayon(type) {
    this.rayon = type;
    this.solde = lireSolde();
    this.debloques = lireDebloques();
    ecrire($('hangar-solde'), nombre(this.solde));
    for (const o of $('hangar-onglets').children) {
      const ids = Object.keys(CATALOGUE[o.dataset.type].options);
      o.setAttribute('aria-pressed', o.dataset.type === type);
      o.lastChild.textContent = `${ids.filter((id) => this.debloques.has(`${o.dataset.type}/${id}`)).length}/${ids.length}`;
    }
    const { titre, options } = CATALOGUE[type];
    const grille = $('hangar-grille');
    grille.setAttribute('aria-label', titre);
    grille.replaceChildren(...Object.entries(options).map(([id, option]) => this.creerCarte(type, id, option)));
    grille.scrollTop = 0;
    this.essayerSkin(this.skin);
    this.proposer(null);
  }

  /** Une carte possédée équipe l'élément ; les autres le montrent seulement sur l'oiseau. */
  creerCarte(type, id, option) {
    const possede = this.debloques.has(`${type}/${id}`);
    const etiquette = document.createElement('label');
    etiquette.className = 'choix-skin';
    etiquette.classList.toggle('verrouille', !possede);
    etiquette.classList.toggle('equipe', this.skin[type] === id);
    const radio = document.createElement('input');
    Object.assign(radio, { type: 'radio', name: `skin-${type}`, value: id, checked: this.skin[type] === id });
    radio.addEventListener('change', () => {
      if (possede) this.equiper(type, id);
      else {
        this.essayerSkin({ ...this.skin, [type]: id });
        this.proposer({ type, id });
      }
    });
    const carte = document.createElement('span');
    const pastille = document.createElement('i');
    pastille.style.background = option.pastille;
    const nom = document.createElement('b');
    nom.textContent = option.nom;
    carte.append(pastille, nom);
    if (!possede) {
      const condition = document.createElement('small');
      condition.textContent = option.prix ? `${option.prix} ★` : metres(option.distance);
      condition.classList.toggle('abordable', option.prix <= this.solde);
      etiquette.title = option.prix ? `${option.prix} étoiles` : `Prestige : parcourir ${metres(option.distance)} en une partie`;
      carte.append(condition);
    }
    etiquette.append(radio, carte);
    return etiquette;
  }

  equiper(type, id) {
    this.skin = { ...this.skin, [type]: id };
    this.choisirSkin(this.skin);
    this.proposer(null);
    for (const c of $('hangar-grille').children) c.classList.toggle('equipe', c.firstChild.value === id);
  }

  /** Sous l'oiseau : bouton d'achat de l'élément essayé, ou ce qu'il manque pour l'obtenir. */
  proposer(apercu) {
    this.apercu = apercu;
    const { nom, prix, distance } = apercu ? CATALOGUE[apercu.type].options[apercu.id] : {};
    const achetable = prix <= this.solde;
    $('btn-acheter').hidden = !achetable;
    if (achetable) ecrire($('btn-acheter'), `Acheter (${nombre(prix)} ★)`);
    ecrire($('hangar-info'), !apercu ? "Glissez pour tourner l'oiseau"
      : achetable ? nom
        : prix ? `${nom} : il manque ${nombre(prix - this.solde)} ★`
          : `${nom} : record de ${metres(distance)} à atteindre`);
  }

  /** L'élément acheté est équipé aussitôt. */
  acheterApercu() {
    if (!this.apercu) return;
    const { type, id } = this.apercu;
    if (!acheter(type, id)) return;
    this.skin = { ...this.skin, [type]: id };
    this.choisirSkin(this.skin);
    this.montrerRayon(type);
    $('hangar-grille').querySelector('input:checked')?.focus({ preventScroll: true }); // le bouton vient de disparaître
    this.feterAchat();
  }

  tirerTenue() {
    this.skin = tirerSkin(this.skin);
    this.choisirSkin(this.skin);
    this.montrerRayon(this.rayon);
  }

  ouvrirTop() {
    creerChoixModes($('top-modes'), 'top-mode', this.mode, (id) => remplirTop($('top-liste'), id));
    remplirTop($('top-liste'), this.mode);
    this.changerEtat('scores');
    $('btn-retour').focus({ preventScroll: true });
  }

  pret() {
    this.boutonJouer.disabled = false;
    this.boutonJouer.textContent = 'Jouer';
    $('btn-top').disabled = $('btn-hangar').disabled = $('btn-trophees').disabled = false;
    this.boutonJouer.focus({ preventScroll: true });
  }

  /** Les écrans visibles dépendent uniquement de cet attribut (voir style.css). */
  changerEtat(etat) {
    document.body.dataset.etat = etat;
    // Pastilles jaunes de l'accueil
    for (const [id, nom, nouveau] of [['btn-hangar', 'Hangar', aDesNouveautes()], ['btn-trophees', 'Trophées', this.defis.resteAReclamer]]) {
      $(id).classList.toggle('nouveautes', nouveau);
      $(id).setAttribute('aria-label', !nouveau ? nom : id === 'btn-hangar' ? `${nom}, nouveautés à découvrir` : `${nom}, récompenses à réclamer`);
    }
  }

  // ---------- En jeu ----------

  actualiser(distance, carburant) {
    ecrire($('distance'), metres(distance));
    $('jauge-niveau').style.transform = `scaleX(${carburant / CARBURANT.max})`;
    const jauge = $('carburant');
    jauge.classList.toggle('bas', carburant <= CARBURANT.seuilBas);
    jauge.classList.toggle('presque-vide', carburant < CARBURANT.seuilToux);
    jauge.style.setProperty('--teinte', teinteCarburant(carburant));
    jauge.setAttribute('aria-valuenow', Math.round(carburant));
  }

  /** Chiffre du décompte de reprise, ou rien. */
  afficherDecompte(chiffre) { ecrire($('decompte'), chiffre ? String(chiffre) : ''); }

  /** Bandeau de fête ; l'animation CSS le retire toute seule et se fige pendant la pause. */
  feterRecord() {
    const b = $('bandeau-record');
    b.classList.remove('visible');
    void b.offsetWidth; // relance l'animation
    b.classList.add('visible');
  }

  masquerBandeau() { $('bandeau-record').classList.remove('visible'); }

  message(texte, duree = 2000) {
    const m = $('message');
    m.textContent = texte;
    m.classList.add('visible');
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.masquerMessage(), duree);
  }

  masquerMessage() {
    clearTimeout(this.minuterie);
    $('message').classList.remove('visible');
  }

  /** Petit sursaut de la jauge à chaque étoile attrapée. */
  signalerEtoile() {
    $('carburant').animate?.(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
      { duration: 260, easing: 'ease-out' },
    );
  }

  afficherFin({ choc, distance, rang, mode, etoiles, debloques }) {
    ecrire($('fin-cause'), choc ? 'Vous avez percuté un obstacle.' : 'Plus une goutte de carburant.');
    ecrire($('fin-distance'), metres(distance));
    ecrire($('fin-detail'), rang === 1 ? 'Nouveau record !'
      : rang ? `${rang}e de votre Top 10` : 'Pas dans le Top 10 cette fois.');
    ecrire($('fin-etoiles'), debloques.length ? `Débloqué au Hangar : ${enumerer(debloques)}`
      : `${pluriel(etoiles, 'étoile')} (solde : ${nombre(lireSolde())} ★)`);
    $('fin-etoiles').classList.toggle('deblocage', debloques.length > 0);
    ecrire($('fin-top-titre'), `Top 10 ${CONFIG[mode].nom}`);
    remplirTop($('fin-liste'), mode, rang);
    this.afficherRecord(mode);
    this.changerEtat('fin');
    this.boutonRejouer.focus({ preventScroll: true });
  }
}
