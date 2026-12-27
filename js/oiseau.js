// Le héros : un oiseau tout rond, sa fusée rouge et ses cosmétiques.
import * as THREE from 'three';
import { VOL } from './config.js';
import { Particules } from './particules.js';
import { CATALOGUE } from './skins.js';
import { amortir, borner, courber, fusionner, hasard, materiauLisere, piece } from './outils.js';

const sphere = new THREE.SphereGeometry(1, 24, 18);
const CUIR = '#7a4526', CUIR_FONCE = '#56301b', CUIVRE = '#c9793a', COUTURE = '#e3b57c';
const COUCHE = [Math.PI / 2, 0, 0]; // couche un cylindre dans l'axe de la fusée
const FACE = 2.5;                   // orientation à l'accueil, de trois quarts face

/**
 * Traînées : couleurs des deux cônes de flamme, puis des particules (début, fin de vie).
 * `eclats` remplace la fumée par de petites formes ; `fumee` change sa couleur.
 */
const TRAINEES = {
  classique: { flammes: ['#ff7a1a', '#ffe36b'], jets: ['#fff07a', '#ff6a1a'] },
  bleue: { flammes: ['#3b8dff', '#e6fbff'], jets: ['#d9f6ff', '#2f7dff'] },
  arcenciel: { flammes: ['#ff7a1a', '#ffe36b'], jets: ['#ffffff', '#ffffff'], arcEnCiel: true },
  rose: { flammes: ['#ff5fae', '#ffe3f1'], jets: ['#ffe3f1', '#ff5fae'], fumee: ['#ff7fc0', '#ffb8dc'], partFumee: 0.5, volume: 1.45 },
  etincelles: {
    flammes: ['#ffae1a', '#fff5c4'], jets: ['#fff6c0', '#ffae1a'],
    eclats: { forme: 'etincelle', couleurs: [['#fffbe0', '#ffc21f'], ['#ffd84d', '#f08a00']], gravite: 6, duree: [0.45, 0.9], taille: [0.12, 0.23], dispersion: 2.2 },
  },
  flocons: {
    flammes: ['#7cc4ff', '#f2fbff'], jets: ['#ffffff', '#8fd0ff'],
    eclats: { forme: 'flocon', couleurs: [['#ffffff', '#e4f4ff'], ['#a9d8ff', '#7dbdff']], gravite: 1.5, duree: [0.6, 1], taille: [0.1, 0.17], dispersion: 1.5 },
  },
};

/** Formes plates, tournées vers la caméra de jeu. */
const FORMES = {
  etincelle: fusionner([0, Math.PI / 2].map((a) => piece(new THREE.OctahedronGeometry(1), '#ffffff', { ech: [1, 0.24, 0.24], rot: [0, 0, a] }))),
  flocon: fusionner([0, 1, 2].map((i) => piece(new THREE.BoxGeometry(2, 0.3, 0.3), '#ffffff', { rot: [0, 0, i * Math.PI / 3] }))),
};

/** Disque sombre au bord légèrement fondu. */
function textureOmbre() {
  const toile = document.createElement('canvas');
  toile.width = toile.height = 128;
  const ctx = toile.getContext('2d');
  const d = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  d.addColorStop(0, 'rgba(36,38,40,.72)');
  d.addColorStop(0.72, 'rgba(36,38,40,.62)');
  d.addColorStop(1, 'rgba(36,38,40,0)');
  ctx.fillStyle = d;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Halo qui s'éteint vers les bords, pour un mélange additif. */
function textureLueur() {
  const toile = document.createElement('canvas');
  toile.width = toile.height = 128;
  const ctx = toile.getContext('2d');
  const d = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  d.addColorStop(0, '#ffffff');
  d.addColorStop(0.4, '#5a5a5a');
  d.addColorStop(1, '#000000');
  ctx.fillStyle = d;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class Oiseau {
  constructor(scene, particules) {
    this.particules = particules;
    this.eclats = new Particules(scene, 110, FORMES.etincelle); // étincelles ou flocons de la traînée
    this.angleAccueil = FACE;
    this.elanRotation = 0; // radians par seconde
    this.groupe = new THREE.Group();   // position dans le monde
    this.corps = new THREE.Group();    // inclinaisons et animations
    this.groupe.add(this.corps);
    scene.add(this.groupe);
    this.morceaux = new Map();
    this.matiere = materiauLisere({ vertexColors: true });
    this.temps = 0;
    this.turbo = false;
    this.fumee = ['#fff1dc', '#ffffff'];
    this.tousse = false;     // carburant presque épuisé
    this.prochaineToux = 0;
    this.rate = 0;           // durée restante du raté en cours

    // Repère de position : juste à la verticale, contrairement aux ombres du soleil.
    // L'oiseau ne projette donc pas d'ombre réelle, qui ferait double emploi.
    this.ombre = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2),
      courber(new THREE.MeshBasicMaterial({
        map: textureOmbre(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      })),
    );
    this.ombre.position.y = 0.07;
    this.ombre.renderOrder = 1; // dessinée après la lueur, pour rester nette
    scene.add(this.ombre);

    // Lueur de la fusée sur l'herbe, visible la nuit seulement
    this.lueur = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 9, 12, 12).rotateX(-Math.PI / 2),
      courber(new THREE.MeshBasicMaterial({
        map: textureLueur(), color: '#4f8dff', transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -1,
      })),
    );
    this.lueur.position.set(0, 0.06, 1);
    scene.add(this.lueur);
    this.habiller({ couleur: 'jaune', fusee: 'classique', trainee: 'classique', casque: 'aviateur' });

    this.virage = 0; // -1 (gauche) à 1 (droite)
    this.reserveParticules = 0;
    this.reinitialiser();
    this.corps.rotation.y = FACE;
  }

  ajouter(parent, geometrie, couleur, pos, ech = [1, 1, 1], rot = [0, 0, 0]) {
    if (!this.morceaux.has(parent)) this.morceaux.set(parent, []);
    this.morceaux.get(parent).push(piece(geometrie, couleur, { pos, ech, rot, lisse: true }));
  }

  /** Fusionne les morceaux de chaque groupe : l'oiseau entier tient en quelques appels de rendu. */
  figer() {
    for (const [parent, morceaux] of this.morceaux) parent.add(new THREE.Mesh(fusionner(morceaux), this.matiere));
    this.morceaux.clear();
  }

  /** Reconstruit l'oiseau avec une sélection du Hangar. */
  habiller(skin) {
    this.corps.traverse((o) => {
      if (!o.isMesh || o.geometry === sphere) return;
      o.geometry.dispose();
    });
    this.corps.clear();
    this.skin = skin;
    this.plumage = CATALOGUE.couleur.options[skin.couleur];
    this.construire();
    ({
      aviateur: () => this.construireCasque(),
      soleil: () => this.construireLunettesNoires(),
      spatial: () => this.construireCasqueSpatial(),
      bonnet: () => this.construireBonnet(),
      couronne: () => this.construireCouronne(),
      bandana: () => this.construireBandana(),
      chantier: () => this.construireCasqueChantier(),
    })[skin.casque]();
    this.construireFusee();
    this.figer();
    this.corps.traverse((o) => { o.frustumCulled = false; });
    this.reglerApparence();
  }

  /** Corps ; l'avant de l'oiseau est orienté vers -z. */
  construire() {
    const c = this.corps, { corps, ventre, plumes, bec } = this.plumage, ORANGE = bec[0];
    this.ajouter(c, sphere, corps, [0, 0, 0], [0.8, 0.76, 0.8]);
    this.ajouter(c, sphere, ventre, [0, -0.17, -0.15], [0.6, 0.55, 0.64]);
    // Bec en deux parties
    this.ajouter(c, new THREE.ConeGeometry(0.21, 0.46, 12), ORANGE, [0, 0.05, -0.96], [1.15, 1, 0.75], [-Math.PI / 2, 0, 0]);
    this.ajouter(c, new THREE.ConeGeometry(0.15, 0.3, 12), bec[1], [0, -0.08, -0.88], [1.1, 1, 0.6], [-Math.PI / 2 - 0.15, 0, 0]);
    for (const s of [-1, 1]) {
      this.ajouter(c, sphere, '#ffffff', [s * 0.36, 0.25, -0.6], [0.2, 0.23, 0.15], [0, s * -0.5, 0]);
      this.ajouter(c, sphere, '#2b2230', [s * 0.39, 0.25, -0.71], [0.11, 0.14, 0.08], [0, s * -0.5, 0]);
      this.ajouter(c, sphere, '#ffffff', [s * 0.36, 0.31, -0.78], [0.04, 0.04, 0.03]);
      this.ajouter(c, sphere, '#ff9d7a', [s * 0.57, 0, -0.53], [0.12, 0.08, 0.07], [0, s * -0.8, 0]);
      this.ajouter(c, sphere, ORANGE, [s * 0.27, -0.74, 0.12], [0.13, 0.08, 0.2]);
    }
    // Queue
    for (const a of [-0.45, 0, 0.45]) {
      this.ajouter(c, sphere, plumes, [a * 0.55, -0.02, 0.88], [0.13, 0.08, 0.32], [0.35, a, 0]);
    }
    // Ailes : le pivot est à l'épaule pour un battement naturel
    this.ailes = [-1, 1].map((cote) => {
      const pivot = new THREE.Group();
      pivot.position.set(cote * 0.7, 0.08, 0);
      c.add(pivot);
      this.ajouter(pivot, sphere, plumes, [cote * 0.36, 0, 0.06], [0.45, 0.09, 0.3], [0, cote * -0.25, 0]);
      return { pivot, cote };
    });
  }

  construireFusee() {
    const f = this.fusee = new THREE.Group();
    f.position.set(0, 0.8, 0.52);
    f.rotation.x = 0.6; // nez relevé : la fusée et sa flamme restent visibles de derrière
    this.corps.add(f);
    const { corps, nez, ailerons, tuyere } = CATALOGUE.fusee.options[this.skin.fusee];
    this.ajouter(f, new THREE.CylinderGeometry(0.27, 0.27, 0.95, 16), corps, [0, 0, 0], [1, 1, 1], COUCHE);
    this.ajouter(f, new THREE.ConeGeometry(0.27, 0.45, 16), nez, [0, 0, -0.7], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    this.ajouter(f, new THREE.CylinderGeometry(0.17, 0.25, 0.2, 16), tuyere, [0, 0, 0.56], [1, 1, 1], [-Math.PI / 2, 0, 0]);
    for (const a of [0, 2.1, -2.1]) this.surFusee(new THREE.BoxGeometry(0.06, 0.3, 0.36), ailerons, a, 0.38, 0.34);
    this.decorerFusee();
    this.construireSangles();

    const flamme = (r, h) => {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 10).rotateX(Math.PI / 2).translate(0, 0, h / 2),
        courber(new THREE.MeshBasicMaterial()),
      );
      m.position.z = 0.64;
      f.add(m);
      return m;
    };
    this.flammes = [flamme(0.21, 0.8), flamme(0.12, 0.56)];
  }

  /** Pose un élément sur le fuselage, à l'angle `a` (0 = dessus), au rayon `r`. */
  surFusee(geometrie, couleur, a, r, z, ech = [1, 1, 1]) {
    this.ajouter(this.fusee, geometrie, couleur, [-Math.sin(a) * r, Math.cos(a) * r, z], ech, [0, 0, a]);
  }

  /** Motifs propres à chaque fusée. */
  decorerFusee() {
    const f = this.fusee;
    const bague = (couleur, z, largeur, r = 0.28) => this.ajouter(
      f, new THREE.CylinderGeometry(r, r, largeur, 16), couleur, [0, 0, z], [1, 1, 1], COUCHE);
    ({
      classique: () => bague('#ffffff', -0.22, 0.16),
      retro: () => {
        for (const z of [-0.33, -0.1, 0.13, 0.36]) bague('#2f6fd6', z, 0.11);
        this.ajouter(f, sphere, '#ffffff', [0, 0, -0.9], [0.075, 0.075, 0.09]);
      },
      requin: () => {
        // Gueule rouge sombre bordée de deux rangées de dents, sous le nez
        bague('#5a1420', -0.36, 0.2, 0.276);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          for (const s of [-1, 1]) {
            this.ajouter(f, new THREE.ConeGeometry(0.058, 0.13, 4), '#ffffff',
              [-Math.sin(a) * 0.272, Math.cos(a) * 0.272, -0.36 + s * 0.055], [1, 1, 0.45], [s * -Math.PI / 2, 0, 0]);
          }
        }
        for (const s of [-1, 1]) {
          this.surFusee(sphere, '#ffffff', s * 1.05, 0.265, 0.01, [0.085, 0.035, 0.085]);
          this.surFusee(sphere, '#1d1b26', s * 1.05, 0.29, -0.01, [0.045, 0.03, 0.045]);
        }
        // Grand aileron dorsal incliné vers l'arrière
        this.ajouter(f, new THREE.ConeGeometry(0.27, 0.52, 4), '#66788b', [0, 0.42, 0.24], [0.2, 1, 1], [0.45, 0, 0]);
      },
      chrome: () => {
        // Reflets peints : bandes claires et sombres dans la longueur
        for (const [a, l, c] of [[0.55, 0.1, '#ffffff'], [0.95, 0.035, '#ffffff'], [-0.75, 0.07, '#ffffff'], [1.6, 0.13, '#76869a'], [-1.6, 0.13, '#76869a']]) {
          this.surFusee(new THREE.BoxGeometry(l, 0.02, 0.92), c, a, 0.266, 0);
        }
        bague('#5f6e80', -0.45, 0.05);
        bague('#5f6e80', 0.44, 0.07);
      },
      or: () => {
        bague('#f0b62c', -0.24, 0.07);
        bague('#f0b62c', -0.12, 0.03);
        bague('#f0b62c', 0.44, 0.09);
      },
    })[this.skin.fusee]();
  }

  /** Deux sangles passent sous la fusée et se croisent sur le ventre, sous le bec. */
  construireSangles() {
    const inclinaison = new THREE.Matrix4().makeRotationX(0.75);
    for (const s of [-1, 1]) {
      const m = inclinaison.clone().multiply(new THREE.Matrix4().makeRotationY(s * 0.62));
      const { x, y, z } = new THREE.Euler().setFromRotationMatrix(m);
      this.ajouter(this.corps, new THREE.TorusGeometry(0.805, 0.05, 8, 48), CUIR, [0, 0, 0], [1, 1, 1.9], [x, y, z]);
      // Bagues qui tiennent la fusée
      this.ajouter(this.corps, new THREE.TorusGeometry(0.285, 0.035, 8, 20), CUIR_FONCE,
        [0, 0.8 + s * 0.09, 0.52 - s * 0.13], [1, 1, 1.8], [0.6, 0, 0]);
    }
    this.ajouter(this.corps, new THREE.BoxGeometry(0.22, 0.22, 0.07), '#f0b63a', [0, -0.61, -0.57], [1, 1, 1], [-0.82, 0, Math.PI / 4]);
  }

  /** Casque d'aviateur en cuir et lunettes teintées. */
  construireCasque() {
    const c = this.corps;
    this.ajouter(c, new THREE.SphereGeometry(0.825, 28, 12, 0, Math.PI * 2, 0, 1.2), CUIR, [0, 0.01, 0], [1, 0.97, 1], [0.12, 0, 0]);
    // Bourrelet du bord, puis couture centrale d'avant en arrière
    this.ajouter(c, new THREE.TorusGeometry(0.755, 0.035, 8, 36), CUIR_FONCE, [0, 0.3, 0.035], [1, 1, 1.3], [Math.PI / 2 + 0.12, 0, 0]);
    this.ajouter(c, new THREE.TorusGeometry(0.822, 0.018, 6, 28, 2.1), COUTURE, [0, 0.01, 0], [1, 0.97, 1.6], [0, Math.PI / 2, 0.52]);
    for (const s of [-1, 1]) {
      this.ajouter(c, new THREE.TorusGeometry(0.822, 0.012, 6, 28, 2.1), CUIR_FONCE, [s * 0.05, 0.01, 0], [1, 0.97, 1.6], [0, Math.PI / 2, 0.52]);
      // Rabats sur les joues, avec bouton
      this.ajouter(c, sphere, CUIR, [s * 0.72, 0.13, -0.22], [0.13, 0.34, 0.22], [0, 0, s * 0.12]);
      this.ajouter(c, sphere, CUIVRE, [s * 0.84, 0, -0.24], [0.035, 0.06, 0.06]);
      // Monture en cuivre
      this.ajouter(c, new THREE.TorusGeometry(0.245, 0.055, 10, 28), CUIVRE, [s * 0.36, 0.27, -0.73], [1, 1, 1.3], [0.2, s * -0.45, 0]);
      this.ajouter(c, new THREE.TorusGeometry(0.29, 0.03, 8, 28), CUIR_FONCE, [s * 0.35, 0.265, -0.7], [1, 1, 1.5], [0.2, s * -0.45, 0]);
    }
    this.ajouter(c, sphere, CUIVRE, [0, 0.29, -0.86], [0.1, 0.045, 0.05]);
    // Jugulaire sous le menton et élastique des lunettes
    this.ajouter(c, new THREE.TorusGeometry(0.765, 0.028, 8, 28, Math.PI), CUIR_FONCE, [0, 0, -0.27], [1, 0.97, 1.8], [0, 0, Math.PI]);
    this.ajouter(c, new THREE.TorusGeometry(0.7, 0.028, 8, 40), '#33241d', [0, 0.43, 0.05], [1, 1, 2], [Math.PI / 2 + 0.16, 0, 0]);

    // Verres bleutés transparents : le regard reste visible
    const verre = materiauLisere({ color: '#8fdcff', emissive: '#4bb4e6', emissiveIntensity: 0.35, transparent: true, opacity: 0.42, depthWrite: false });
    const reflet = courber(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }));
    for (const s of [-1, 1]) {
      const lunette = new THREE.Group();
      lunette.position.set(s * 0.365, 0.275, -0.75);
      lunette.rotation.set(0.2, s * -0.45, 0);
      const v = new THREE.Mesh(sphere, verre);
      v.scale.set(0.235, 0.235, 0.1);
      const r = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.11, 3, 8), reflet);
      r.position.set(-0.1, 0.1, -0.09);
      r.rotation.z = -0.8;
      r.renderOrder = 1;
      lunette.add(v, r);
      c.add(lunette);
    }
  }

  /** Trois plumes ébouriffées, quand aucun casque ne les cache. */
  construireHouppette() {
    for (const a of [-0.5, 0, 0.5]) {
      this.ajouter(this.corps, new THREE.ConeGeometry(0.09, 0.4, 7), this.plumage.plumes,
        [a * 0.24, 0.86, -0.25], [1, 1, 1], [-0.35, 0, -a]);
    }
  }

  construireLunettesNoires() {
    const c = this.corps, NOIR = '#201e28';
    this.construireHouppette();
    for (const s of [-1, 1]) {
      const rot = [0.15, s * -0.45, 0];
      this.ajouter(c, sphere, NOIR, [s * 0.37, 0.27, -0.77], [0.275, 0.225, 0.09], rot);
      this.ajouter(c, sphere, '#4c5a86', [s * 0.37 - 0.06, 0.34, -0.845], [0.12, 0.055, 0.03], [0.15, s * -0.45, 0.35]);
      // Branche qui file sur le côté de la tête
      this.ajouter(c, new THREE.TorusGeometry(0.79, 0.03, 6, 20, 1.25), NOIR, [0, 0.3, 0.02], [0.99, 1, 1.6],
        [Math.PI / 2, 0, s > 0 ? -1.1 : Math.PI - 0.15]);
    }
    this.ajouter(c, sphere, NOIR, [0, 0.31, -0.83], [0.14, 0.035, 0.04]);
  }

  /** Calotte posée sur le crâne, avec son bord. Base du bonnet, du bandana et du casque de chantier. */
  construireCalotte(r, ouverture, couleur, bord, epaisseur) {
    this.ajouter(this.corps, new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, ouverture), couleur, [0, 0.01, 0], [1, 0.98, 1], [0.12, 0, 0]);
    const h = Math.cos(ouverture) * r;
    this.ajouter(this.corps, new THREE.TorusGeometry(Math.sin(ouverture) * r, epaisseur, 8, 36), bord,
      [0, h, h * 0.12], [1, 1, 1.4], [Math.PI / 2 + 0.12, 0, 0]);
  }

  /** Bonnet de laine : côtes, revers épais et pompon penché, pour laisser passer la fusée. */
  construireBonnet() {
    const c = this.corps;
    this.construireCalotte(0.86, 0.98, '#d8433f', '#fff6ea', 0.1);
    for (let i = 0; i < 5; i++) {
      this.ajouter(c, new THREE.TorusGeometry(0.86, 0.022, 6, 28, 1.9), '#b32f33', [0, 0.01, 0], [1, 0.98, 1.3], [0.12, (i / 5) * Math.PI, 0.62]);
    }
    this.ajouter(c, new THREE.IcosahedronGeometry(0.2, 2), '#fff6ea', [0.34, 0.93, -0.36]);
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Vector3().setFromSphericalCoords(0.13, Math.acos(1 - (2 * i + 1) / 9), i * 2.4);
      this.ajouter(c, new THREE.IcosahedronGeometry(0.095, 1), i % 2 ? '#ffffff' : '#ffe9d4', [0.34 + p.x, 0.93 + p.y, -0.36 + p.z]);
    }
  }

  construireBandana() {
    const c = this.corps, ROUGE = '#dc3636', FONCE = '#a92430';
    this.construireCalotte(0.83, 1, ROUGE, FONCE, 0.055);
    // Pois blancs
    for (const [haut, tour] of [[0.8, -1.57], [0.78, -0.75], [0.78, -2.39], [0.8, 0.1], [0.8, 3.04], [0.45, -1.1], [0.45, -2.05], [0.78, 0.9], [0.78, 2.24]]) {
      const n = new THREE.Vector3(Math.sin(haut) * Math.cos(tour), Math.cos(haut), Math.sin(haut) * Math.sin(tour));
      const { x, y, z } = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
      this.ajouter(c, sphere, '#ffffff', n.multiplyScalar(0.825).toArray(), [0.065, 0.02, 0.065], [x, y, z]);
    }
    // Petit nœud sur le côté de la tête
    this.ajouter(c, sphere, FONCE, [0.74, 0.42, 0.22], [0.1, 0.1, 0.1]);
    this.ajouter(c, new THREE.ConeGeometry(0.13, 0.34, 4), ROUGE, [0.88, 0.52, 0.38], [1, 1, 0.4], [-0.6, -0.8, 1.9]);
    this.ajouter(c, new THREE.ConeGeometry(0.12, 0.32, 4), ROUGE, [0.86, 0.3, 0.36], [1, 1, 0.4], [-0.6, -0.8, 1.1]);
  }

  /** Casque de chantier : coque nervurée, rebord et visière. */
  construireCasqueChantier() {
    const c = this.corps, JAUNE = '#ffb60a', FONCE = '#dc8f00';
    this.construireCalotte(0.88, 1.02, JAUNE, FONCE, 0.045);
    this.ajouter(c, sphere, FONCE, [0, 0.52, -0.76], [0.52, 0.045, 0.3], [-0.12, 0, 0]);
    for (const x of [-0.2, 0, 0.2]) {
      this.ajouter(c, new THREE.TorusGeometry(Math.sqrt(0.88 ** 2 - x * x), 0.04, 6, 28, 1.75), '#ffcf52', [x, 0.01, 0], [1, 0.98, 1.3], [0, Math.PI / 2, 0.8]);
    }
    // Écusson blanc au front
    this.ajouter(c, sphere, '#ffffff', [0, 0.65, -0.63], [0.13, 0.11, 0.04], [0.75, 0, 0]);
  }

  /** Couronne à sept pointes, posée en avant de la fusée. */
  construireCouronne() {
    const g = new THREE.Group(), OR = '#ffc21f', R = 0.36;
    g.position.set(0, 0.76, -0.4);
    g.rotation.x = -0.42;
    this.corps.add(g);
    this.ajouter(g, new THREE.CylinderGeometry(R + 0.03, R, 0.2, 21), OR, [0, 0, 0]);
    this.ajouter(g, sphere, '#b3263f', [0, 0.09, 0], [R * 0.92, 0.09, R * 0.92]); // velours
    for (const y of [-0.09, 0.09]) this.ajouter(g, new THREE.TorusGeometry(R + (y > 0 ? 0.03 : 0.005), 0.028, 6, 28), '#e39a00', [0, y, 0], [1, 1, 1], COUCHE);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, x = -Math.sin(a), z = -Math.cos(a);
      this.ajouter(g, new THREE.ConeGeometry(0.1, 0.24, 4), OR, [x * R, 0.2, z * R], [1, 1, 0.5], [0, a, 0]);
      this.ajouter(g, sphere, '#fff3c0', [x * R, 0.33, z * R], [0.045, 0.045, 0.045]);
      this.ajouter(g, sphere, i % 2 ? '#3f9bff' : '#e2304e', [x * (R + 0.02), 0, z * (R + 0.02)], [0.05, 0.05, 0.05]);
    }
  }

  /** Casque blanc ouvert devant, visière bleutée, écouteurs et antenne. */
  construireCasqueSpatial() {
    const c = this.corps, BLANC = '#f4f6fb', BLEU = '#3f8fe0';
    const inclinaison = 0.5, ouverture = 1.38, R = 0.87;
    this.ajouter(c, new THREE.SphereGeometry(R, 30, 14, 0, Math.PI * 2, 0, ouverture), BLANC, [0, 0, 0], [1, 1, 1], [inclinaison, 0, 0]);
    const h = Math.cos(ouverture) * R;
    this.ajouter(c, new THREE.TorusGeometry(Math.sin(ouverture) * R, 0.05, 8, 40), BLEU,
      [0, Math.cos(inclinaison) * h, Math.sin(inclinaison) * h], [1, 1, 1], [Math.PI / 2 + inclinaison, 0, 0]);
    for (const s of [-1, 1]) {
      this.ajouter(c, new THREE.TorusGeometry(R + 0.005, 0.025, 6, 30, 2), BLEU, [s * 0.16, 0, 0], [1, 0.985, 1.4], [0, Math.PI / 2, 0.25]);
      this.ajouter(c, new THREE.CylinderGeometry(0.17, 0.19, 0.12, 16), '#c3cad8', [s * 0.84, 0.24, -0.12], [1, 1, 1], [0, 0, Math.PI / 2]);
      this.ajouter(c, new THREE.CylinderGeometry(0.09, 0.09, 0.15, 12), '#ff6b4a', [s * 0.85, 0.24, -0.12], [1, 1, 1], [0, 0, Math.PI / 2]);
    }
    this.ajouter(c, new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), '#9aa3b5', [0.52, 0.88, -0.05], [1, 1, 1], [0, 0, -0.35]);
    this.ajouter(c, sphere, '#ff4f3d', [0.6, 1.1, -0.05], [0.07, 0.07, 0.07]);

    const visiere = new THREE.Mesh(
      new THREE.SphereGeometry(0.93, 26, 12, 0, Math.PI * 2, 0, 0.86),
      materiauLisere({ color: '#a8e4ff', emissive: '#5abcf0', emissiveIntensity: 0.3, transparent: true, opacity: 0.34, depthWrite: false }),
    );
    visiere.rotation.x = -1.22;
    c.add(visiere);
    this.ajouter(c, new THREE.CapsuleGeometry(0.022, 0.2, 3, 8), '#ffffff', [-0.38, 0.62, -0.62], [1, 1, 1], [-0.6, 0.3, -0.9]);
  }

  /** Mode Turbo Rocket : fusée plus puissante. En hiver, la fumée est teintée pour rester visible. */
  reglerMode({ turbo = false, ambiance }) {
    this.turbo = turbo;
    this.fumee = ambiance === 'hiver' ? ['#c9b8dc', '#a9a6cf'] : ['#fff1dc', '#ffffff'];
    this.reglerApparence();
  }

  /** Flamme et éclat selon le mode et la traînée choisie ; en Turbo, la traînée classique est bleue. */
  reglerApparence() {
    const { turbo } = this;
    const nom = turbo && this.skin.trainee === 'classique' ? 'bleue' : this.skin.trainee;
    this.trainee = { fumee: this.fumee, partFumee: 0.32, volume: 1, ...TRAINEES[nom] };
    this.couleursFlamme = this.trainee.jets;
    this.flammes.forEach((f, i) => f.material.color.set(this.trainee.flammes[i]));
    if (this.trainee.eclats) this.eclats.forme = FORMES[this.trainee.eclats.forme];
    this.puissance = turbo ? 1.55 : 1;
    this.lueur.visible = turbo;
    // Éclairci la nuit pour rester bien visible malgré la lumière tamisée
    if (turbo) this.matiere.color.setRGB(2, 1.75, 1.35); else this.matiere.color.set('#ffffff');
  }

  get x() { return this.groupe.position.x; }

  /** Prêt à voler, là où il se trouve : le monde n'a pas de centre. */
  reinitialiser() {
    this.cibleX = this.x;
    this.vitesseChute = 0;
    this.virage = 0;
    this.tousse = false;
    this.rate = 0;
    this.groupe.position.set(this.x, VOL.altitude, 0);
    this.corps.rotation.set(0, this.corps.rotation.y, 0);
    for (const f of this.flammes) f.visible = true;
  }

  animer(dt, battement, poussee, vitesseMonde) {
    this.temps += dt;
    poussee *= this.puissance;
    this.phase = (this.phase || 0) + dt * battement;
    for (const { pivot, cote } of this.ailes) pivot.rotation.z = cote * (0.15 + Math.sin(this.phase) * 0.6) + this.virage * 0.35;
    if (this.trainee.arcEnCiel) {
      this.couleursFlamme = [this.teinteArc(0.68), this.teinteArc(0.55, 0.12)];
      this.flammes[0].material.color.copy(this.couleursFlamme[1]);
    }
    if (poussee > 0) this.toussoter(dt);
    if (this.rate > 0) poussee *= 0.25;
    this.flammes.forEach((f, i) => f.scale.set(1, 1, poussee * hasard(0.7, 1.15) * (i ? 0.9 : 1)));
    this.ombre.position.x = this.lueur.position.x = this.x;
    this.lueur.material.opacity = Math.min(poussee, 1) * hasard(0.5, 0.62);
    const hauteur = this.groupe.position.y;
    this.ombre.scale.setScalar(borner(1.25 - hauteur * 0.15, 0.5, 1.2));
    if (poussee > 0) this.emettreTrainee(dt, poussee, vitesseMonde);
    this.eclats.actualiser(dt);
  }

  teinteArc(clarte, avance = 0) {
    return new THREE.Color().setHSL((this.temps * 0.55 + avance) % 1, 1, clarte);
  }

  /** Point de sortie et direction des gaz, dans le monde. */
  tuyere() {
    this.corps.updateWorldMatrix(true, true);
    return {
      point: this.flammes[0].localToWorld(new THREE.Vector3(0, 0, 0.25)),
      direction: this.flammes[0].getWorldDirection(new THREE.Vector3()),
    };
  }

  /** Réservoir presque vide : ratés irréguliers, chacun avec une bouffée de fumée sombre. */
  toussoter(dt) {
    this.rate = Math.max(this.rate - dt, 0);
    if (!this.tousse) { this.prochaineToux = 0; return; }
    this.prochaineToux -= dt;
    if (this.prochaineToux > 0) return;
    this.prochaineToux = hasard(0.45, 1.1);
    this.rate = 0.16;
    this.surToux?.();
    const { point, direction } = this.tuyere();
    for (let i = 0; i < 7; i++) {
      const v = direction.clone().multiplyScalar(hasard(1, 3));
      v.x += hasard(-0.9, 0.9);
      v.y += hasard(0.6, 1.9);
      this.particules.emettre(point, v, {
        de: i % 2 ? '#2e2b30' : '#5a565c', vers: '#8d8990',
        taille: hasard(0.09, 0.15), duree: hasard(0.5, 0.9), croissance: 2.4, opacite: 0.85,
      });
    }
  }

  /** Flammes et fumée, avec un débit indépendant du nombre d'images par seconde. */
  emettreTrainee(dt, poussee, vitesseMonde) {
    this.reserveParticules += dt * 85 * poussee;
    if (this.plumage.paillettes && Math.random() < dt * 9) {
      const p = this.groupe.position.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.95));
      this.particules.emettre(p, new THREE.Vector3(0, 0.6, 1), { de: '#fff6c0', vers: '#ffb81f', taille: 0.075, duree: 0.5 });
    }
    const { point, direction } = this.tuyere();
    const { eclats, partFumee, volume, arcEnCiel } = this.trainee;
    const [de, vers] = arcEnCiel ? [this.teinteArc(0.75), this.teinteArc(0.8)] : this.trainee.fumee;
    while (this.reserveParticules > 1) {
      this.reserveParticules--;
      const secondaire = Math.random() < partFumee; // fumée ou éclats, plutôt que flamme
      const v = direction.clone().multiplyScalar(secondaire ? 3 : 5);
      v.x += hasard(-0.7, 0.7);
      v.y += hasard(-0.4, 0.4) + (secondaire ? 1 : 0);
      v.z += vitesseMonde * 0.12;
      if (!secondaire) {
        this.particules.emettre(point, v, { de: this.couleursFlamme[0], vers: this.couleursFlamme[1], taille: hasard(0.06, 0.12), duree: hasard(0.15, 0.32) });
      } else if (eclats) {
        const [debut, fin] = eclats.couleurs[Math.random() < 0.5 ? 0 : 1];
        v.x += hasard(-1, 1) * eclats.dispersion;
        v.y += hasard(-0.3, 1) * eclats.dispersion;
        this.eclats.emettre(point, v, { de: debut, vers: fin, taille: hasard(...eclats.taille), duree: hasard(...eclats.duree), gravite: eclats.gravite });
      } else {
        this.particules.emettre(point, v, { de, vers, taille: hasard(0.07, 0.11) * volume, duree: hasard(0.5, 0.85), croissance: 3, opacite: 0.75 });
      }
    }
  }

  /** Oriente l'aperçu : de côté pour la fusée, de dos pour la traînée, sinon de trois quarts face. */
  presenter(type) {
    this.angleAccueil = { fusee: 1.25, trainee: -0.5 }[type] ?? FACE;
    this.elanRotation = 0;
    // Après plusieurs tours à la main, il revient par le plus court chemin
    const tour = Math.PI * 2, r = this.corps.rotation;
    r.y -= Math.round((r.y - this.angleAccueil) / tour) * tour;
  }

  /** Rotation à la main, au Hangar. L'animation d'attente continue autour du nouvel angle. */
  tourner(angle) {
    this.angleAccueil += angle;
    this.corps.rotation.y += angle;
  }

  /** Vol stationnaire de l'écran d'accueil. */
  planer(dt) {
    // Lancé d'un geste vif, il continue un instant sur son élan
    if (Math.abs(this.elanRotation) > 0.01) {
      this.tourner(this.elanRotation * dt);
      this.elanRotation = amortir(this.elanRotation, 0, 3.5, dt);
    }
    this.groupe.position.y = VOL.altitude + Math.sin(this.temps * 2) * 0.14;
    this.corps.rotation.y = amortir(this.corps.rotation.y, this.angleAccueil + Math.sin(this.temps * 0.7) * 0.35, 3, dt);
    this.animer(dt, 16, 0.6, 0);
  }

  /** Pilotage : `axe` (-1 à 1) règle une vitesse, `glisse` un déplacement direct. */
  voler(dt, axe, glisse, vitesseMonde) {
    this.cibleX += axe * VOL.vitesseLaterale * dt + glisse;
    const p = this.groupe.position, avant = p.x;
    p.x = amortir(p.x, this.cibleX, VOL.reactivite, dt);
    p.y = VOL.altitude + Math.sin(this.temps * 3) * 0.1;
    const vx = dt > 0 ? (p.x - avant) / dt : 0;
    const penche = borner(vx / VOL.vitesseLaterale, -1.3, 1.3);
    const r = this.corps.rotation;
    this.virage = amortir(this.virage, penche, 9, dt);
    // Roulis dans le virage, plus un léger dandinement permanent
    r.z = amortir(r.z, -penche * 0.7 + Math.sin(this.temps * 2.3) * 0.05, 10, dt);
    r.y = amortir(r.y, -penche * 0.3, 8, dt);
    r.x = amortir(r.x, -0.06, 8, dt);
    this.animer(dt, 20 + Math.abs(this.virage) * 14, 1, vitesseMonde); // il bat plus vite pour tourner
  }

  /** Fin de partie : culbute après un choc, ou piqué en cas de panne sèche. */
  debuterChute(choc) {
    this.vitesseChute = choc ? 6 : 1;
    this.tournoiement = choc ? 9 : 1.2;
    for (const f of this.flammes) f.visible = false;
  }

  tomber(dt) {
    const p = this.groupe.position;
    this.vitesseChute -= 20 * dt;
    p.y += this.vitesseChute * dt;
    if (p.y < 0.75) { // rebond amorti sur l'herbe
      p.y = 0.75;
      this.vitesseChute = Math.abs(this.vitesseChute) > 2 ? -this.vitesseChute * 0.4 : 0;
      this.tournoiement *= 0.5;
    }
    this.corps.rotation.x -= this.tournoiement * dt;
    this.animer(dt, 26, 0, 0);
  }
}
