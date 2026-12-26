// Modèles low-poly du décor. L'origine de chacun est au sol, au centre.
import * as THREE from 'three';
import { fusionner, piece } from './outils.js';

const boite = (l, h, p) => new THREE.BoxGeometry(l, h, p);
const cyl = (haut, bas, h, cotes = 7) => new THREE.CylinderGeometry(haut, bas, h, cotes);
const boule = (r, detail = 2) => new THREE.IcosahedronGeometry(r, detail);

/** Volume arrondi : feuillages, nuages, collines. */
const rond = (r, couleur, options = {}, detail) => piece(boule(r, detail), couleur, { ...options, lisse: true });

const BOIS = '#9a6238', BOIS_FONCE = '#6e4023', CREME = '#fff3d6', ROUGE = '#e2513f', NOIR = '#4a3a3a';

const arbreRond = () => fusionner(
  piece(cyl(0.28, 0.42, 2), BOIS, { pos: [0, 1, 0] }),
  rond(1.5, '#4fa546', { pos: [0, 2.7, 0] }),
  rond(1, '#7cbc4c', { pos: [0.5, 3.8, 0.1] }),
  rond(0.22, ROUGE, { pos: [-0.8, 2.7, 1.2] }),
  rond(0.22, ROUGE, { pos: [0.7, 2.3, 1.25] }),
  rond(0.22, ROUGE, { pos: [0.3, 3.5, 1.05] }),
);

const sapin = () => fusionner(
  piece(cyl(0.25, 0.35, 1), BOIS, { pos: [0, 0.5, 0] }),
  piece(new THREE.ConeGeometry(1.6, 2, 8), '#3b8a52', { pos: [0, 1.8, 0] }),
  piece(new THREE.ConeGeometry(1.25, 1.8, 8), '#4b9c56', { pos: [0, 3, 0] }),
  piece(new THREE.ConeGeometry(0.85, 1.6, 8), '#67ae58', { pos: [0, 4.1, 0] }),
);

function cloture() {
  const morceaux = [];
  for (const y of [0.8, 1.6]) morceaux.push(piece(boite(5.4, 0.26, 0.14), CREME, { pos: [0, y, 0] }));
  for (let i = -2; i <= 2; i++) {
    morceaux.push(piece(boite(0.4, 2.1, 0.24), '#ffffff', { pos: [i * 1.25, 1.05, 0.05] }));
    morceaux.push(piece(new THREE.ConeGeometry(0.29, 0.35, 4), '#ffffff', { pos: [i * 1.25, 2.27, 0.05], rot: [0, Math.PI / 4, 0] }));
  }
  return fusionner(morceaux);
}

const moulin = () => fusionner(
  piece(cyl(1.05, 1.6, 6, 8), CREME, { pos: [0, 3, 0] }),
  piece(cyl(1.5, 1.68, 0.8, 8), '#b9a58c', { pos: [0, 0.4, 0] }),
  piece(new THREE.ConeGeometry(1.5, 1.6, 8), ROUGE, { pos: [0, 6.8, 0] }),
  piece(boite(0.9, 1.6, 0.3), BOIS, { pos: [0, 0.8, 1.5] }),
  piece(boite(0.6, 0.7, 0.3), '#7cc7ea', { pos: [0, 3.7, 1.18] }),
);

function ailesMoulin() {
  const morceaux = [piece(cyl(0.3, 0.3, 0.7), BOIS_FONCE, { rot: [Math.PI / 2, 0, 0] })];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const vers = (r, dec) => [-Math.sin(a) * r + Math.cos(a) * dec, Math.cos(a) * r + Math.sin(a) * dec, 0.2];
    morceaux.push(piece(boite(0.16, 3.1, 0.12), BOIS_FONCE, { pos: vers(1.55, 0), rot: [0, 0, a] }));
    morceaux.push(piece(boite(0.7, 2.2, 0.06), '#ecd3a0', { pos: vers(1.9, 0.4), rot: [0, 0, a] }));
  }
  return fusionner(morceaux);
}

function ferme() {
  // Pignon triangulaire extrudé qui sert de comble
  const profil = new THREE.Shape([[-2.3, 0], [2.3, 0], [0, 1.7]].map((p) => new THREE.Vector2(...p)));
  const comble = new THREE.ExtrudeGeometry(profil, { depth: 3.6, bevelEnabled: false });
  const pente = Math.atan2(1.7, 2.3);
  return fusionner(
    piece(boite(4.6, 2.6, 3.6), ROUGE, { pos: [0, 1.3, 0] }),
    piece(comble, ROUGE, { pos: [0, 2.6, -1.8] }),
    piece(boite(3.2, 0.24, 4.2), '#7b5a4a', { pos: [-1.3, 3.55, 0], rot: [0, 0, pente] }),
    piece(boite(3.2, 0.24, 4.2), '#7b5a4a', { pos: [1.3, 3.55, 0], rot: [0, 0, -pente] }),
    // Porte blanche avec croisillons
    piece(boite(1.8, 1.9, 0.12), CREME, { pos: [0, 0.95, 1.82] }),
    piece(boite(1.5, 1.6, 0.12), '#c43f30', { pos: [0, 0.9, 1.86] }),
    piece(boite(0.16, 2.1, 0.12), CREME, { pos: [0, 0.9, 1.9], rot: [0, 0, 0.75] }),
    piece(boite(0.16, 2.1, 0.12), CREME, { pos: [0, 0.9, 1.9], rot: [0, 0, -0.75] }),
    piece(boite(0.8, 0.7, 0.12), CREME, { pos: [0, 3, 1.84] }),
  );
}

/** Vache toute en rondeurs, de profil, la tête tournée vers le joueur. */
function vache() {
  const BLANC = '#fffaf0', ROSE = '#ffb0a8', SABOT = '#5a4640', CORNE = '#ead7a4';
  const oeuf = (couleur, pos, ech, rot = [0, 0, 0]) => {
    const taille = Math.max(...ech); // moins de facettes sur les petits détails
    const [l, h] = taille < 0.12 ? [6, 4] : taille < 0.3 ? [8, 6] : [12, 8];
    return piece(new THREE.SphereGeometry(1, l, h), couleur, { pos, ech, rot, lisse: true });
  };
  const tube = (points, rayon, couleur) => piece(new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 5, rayon, 5), couleur, { lisse: true });

  const R = 0.7, Y = 1.38; // rayon et hauteur du corps
  // Tache aplatie contre le flanc : son bord s'enfonce dans le corps, seul le bombé dépasse.
  // `a` est l'angle autour du corps : 0 = côté joueur, PI/2 = dessus.
  const tache = (x, a, l, h) => oeuf(NOIR,
    [x, Y + Math.sin(a) * (R - 0.03), Math.cos(a) * (R - 0.03)], [l, h, 0.1], [-a, 0, 0]);

  const pattes = [[-0.72, 0.32], [-0.72, -0.32], [0.62, 0.32], [0.62, -0.32]].flatMap(([x, z]) => [
    piece(new THREE.CapsuleGeometry(0.17, 0.6, 2, 8), BLANC, { pos: [x, 0.55, z], lisse: true }),
    piece(cyl(0.17, 0.2, 0.2, 9), SABOT, { pos: [x, 0.1, z] }),
  ]);
  const tete = [-1, 1].flatMap((s) => [
    oeuf(NOIR, [1.3 + s * 0.2, 2.2, 0.83], [0.065, 0.095, 0.05]),
    oeuf('#ffffff', [1.32 + s * 0.2, 2.24, 0.875], [0.022, 0.028, 0.02]),
    oeuf('#d9807c', [1.3 + s * 0.12, 1.94, 1.06], [0.045, 0.06, 0.03]),
    // Oreilles tombantes, intérieur rose
    oeuf(s < 0 ? NOIR : BLANC, [1.3 + s * 0.56, 2.24, 0.38], [0.27, 0.13, 0.09], [0, 0, s * -0.3]),
    oeuf(ROSE, [1.3 + s * 0.57, 2.23, 0.44], [0.18, 0.075, 0.06], [0, 0, s * -0.3]),
    // Petites cornes recourbées vers le haut
    tube([[1.3 + s * 0.2, 2.5, 0.38], [1.3 + s * 0.37, 2.6, 0.38], [1.3 + s * 0.4, 2.8, 0.4]], 0.06, CORNE),
    oeuf(CORNE, [1.3 + s * 0.4, 2.81, 0.4], [0.06, 0.08, 0.06]),
  ]);
  return fusionner(
    pattes, tete,
    piece(new THREE.CapsuleGeometry(R, 0.95, 5, 14), BLANC, { pos: [-0.05, Y, 0], rot: [0, 0, Math.PI / 2], lisse: true }),
    tache(-0.55, 0.45, 0.4, 0.34), tache(0.38, 0.05, 0.27, 0.23), tache(0.2, 1.25, 0.42, 0.32),
    tache(-0.75, -0.35, 0.18, 0.15), tache(-0.2, 2.6, 0.4, 0.34), tache(0.45, 3, 0.25, 0.22),
    // Encolure, tête et museau
    oeuf(BLANC, [0.95, 1.82, 0.2], [0.45, 0.48, 0.42]),
    oeuf(BLANC, [1.3, 2.18, 0.42], [0.42, 0.44, 0.45]),
    oeuf(NOIR, [1.49, 2.3, 0.47], [0.24, 0.27, 0.37]),
    oeuf(ROSE, [1.3, 1.95, 0.8], [0.33, 0.23, 0.28]),
    // Pis discret
    oeuf(ROSE, [-0.32, 0.72, 0.05], [0.27, 0.18, 0.25]),
    oeuf(ROSE, [-0.42, 0.55, 0.15], [0.05, 0.09, 0.05]),
    oeuf(ROSE, [-0.22, 0.55, 0.15], [0.05, 0.09, 0.05]),
    // Queue fine et son plumeau
    tube([[-1.15, 1.7, 0], [-1.42, 1.75, 0.02], [-1.55, 1.35, 0.06], [-1.5, 0.95, 0.08]], 0.045, BLANC),
    oeuf(NOIR, [-1.5, 0.86, 0.08], [0.09, 0.17, 0.09]),
  );
}

/** Géométries partagées par toutes les copies d'un même modèle. */
export const MODELES = {
  arbreRond: arbreRond(),
  sapin: sapin(),
  cloture: cloture(),
  moulin: moulin(),
  ailesMoulin: ailesMoulin(),
  ferme: ferme(),
  vache: vache(),

  // Éléments purement décoratifs
  colline: fusionner(rond(1, '#8cc45a', {}, 2)),
  buisson: fusionner(
    rond(0.8, '#57a347', { pos: [0, 0.5, 0] }),
    rond(0.55, '#7fb950', { pos: [0.7, 0.35, 0.1] }),
  ),
  touffe: fusionner([-0.5, 0, 0.45].map((a, i) => piece(
    new THREE.ConeGeometry(0.07, 0.5 + (i % 2) * 0.2, 3), ['#6fae46', '#8cc455', '#7ab84c'][i],
    { pos: [a * 0.28, 0.25, 0], rot: [0, 0, -a] },
  ))),
  fleur: fusionner(
    piece(boite(0.05, 0.4, 0.05), '#3b9a3b', { pos: [0, 0.2, 0] }),
    piece(cyl(0.2, 0.1, 0.12, 6), '#ffffff', { pos: [0, 0.44, 0] }),
    rond(0.09, '#ffc93c', { pos: [0, 0.53, 0] }, 0),
  ),
  nuage: fusionner(
    rond(2, '#ffffff'),
    rond(1.5, '#ffffff', { pos: [2.1, -0.3, 0.2] }),
    rond(1.35, '#ffffff', { pos: [-2.1, -0.4, 0] }),
    rond(0.9, '#ffffff', { pos: [3.6, -0.7, 0] }),
  ),
};

/** Étoile dorée à cinq branches. */
export const geometrieEtoile = (() => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 0.34 : 0.7, a = Math.PI / 2 + i * Math.PI / 5;
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  });
  return new THREE.ExtrudeGeometry(new THREE.Shape(points), {
    depth: 0.14, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelSegments: 1,
  }).translate(0, 0, -0.07);
})();
