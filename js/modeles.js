// Modèles low-poly du décor. L'origine de chacun est au sol, au centre.
import * as THREE from 'three';
import { fusionner, piece } from './outils.js';

const boite = (l, h, p) => new THREE.BoxGeometry(l, h, p);
const cyl = (haut, bas, h, cotes = 7) => new THREE.CylinderGeometry(haut, bas, h, cotes);
const boule = (r, detail = 2) => new THREE.IcosahedronGeometry(r, detail);

/** Volume arrondi : feuillages, nuages, collines. */
const rond = (r, couleur, options = {}, detail) => piece(boule(r, detail), couleur, { ...options, lisse: true });

const BOIS = '#9a6238', BOIS_FONCE = '#6e4023', CREME = '#fff3d6', ROUGE = '#e2513f', NOIR = '#4a3a3a';

// Neige : chaque modèle reçoit un paramètre `neige` pour sa version hivernale.
const NEIGE = '#f4f7ff', NEIGE_OMBRE = '#dfe6fa';

/** Capuchon blanc sur la pointe d'un cône (sapin, toit de moulin). */
const calotte = (r, h, y, cotes, part = 0.55) => piece(
  new THREE.ConeGeometry(r * part * 1.1, h * part * 1.04, cotes), NEIGE,
  { pos: [0, y + (h / 2) * (1 - part) + 0.05, 0] });

const arbreRond = (neige) => fusionner(
  piece(cyl(0.28, 0.42, 2), BOIS, { pos: [0, 1, 0] }),
  rond(1.5, neige ? '#5b8f6b' : '#4fa546', { pos: [0, 2.7, 0] }),
  rond(1, neige ? '#7aa780' : '#7cbc4c', { pos: [0.5, 3.8, 0.1] }),
  neige ? [
    rond(1.4, NEIGE_OMBRE, { pos: [-0.1, 2.95, 0] }),
    rond(0.95, NEIGE, { pos: [0.48, 4, 0.06] }),
  ] : [],
  rond(0.22, ROUGE, { pos: [-0.8, 2.5, 1.27] }, 1),
  rond(0.22, ROUGE, { pos: [0.7, 2.25, 1.27] }, 1),
  rond(0.22, ROUGE, { pos: [neige ? 0 : 0.3, neige ? 2.1 : 3.5, neige ? 1.38 : 1.05] }, 1),
);

const sapin = (neige) => fusionner(
  piece(cyl(0.25, 0.35, 1), BOIS, { pos: [0, 0.5, 0] }),
  [[1.6, 2, 1.8, '#3b8a52'], [1.25, 1.8, 3, '#4b9c56'], [0.85, 1.6, 4.1, '#67ae58']].flatMap(([r, h, y, vert], i) => [
    piece(new THREE.ConeGeometry(r, h, 8), neige ? ['#2f7565', '#3a8470', '#46927b'][i] : vert, { pos: [0, y, 0] }),
    ...(neige ? [calotte(r, h, y, 8, i === 2 ? 0.62 : 0.72)] : []),
  ]),
);

/** Palissade en bois chaud à chapeaux foncés, lisible sur l'horizon doré comme sur la neige. */
function cloture(neige) {
  const morceaux = [], planches = ['#b06a35', '#9c5a2b', '#bd7840'];
  for (const y of [0.8, 1.6]) morceaux.push(piece(boite(5.4, 0.26, 0.14), BOIS_FONCE, { pos: [0, y, 0] }));
  for (let i = -2; i <= 2; i++) {
    morceaux.push(piece(boite(0.4, 2.1, 0.24), planches[(i + 2) % 3], { pos: [i * 1.25, 1.05, 0.05] }));
    morceaux.push(piece(new THREE.ConeGeometry(0.31, 0.38, 4), BOIS_FONCE, { pos: [i * 1.25, 2.27, 0.05], rot: [0, Math.PI / 4, 0] }));
    if (neige) morceaux.push(rond(0.27, NEIGE, { pos: [i * 1.25, 2.32, 0.05], ech: [1, 0.65, 0.9] }, 1));
  }
  return fusionner(morceaux);
}

/** Barrière de ranch en rondins croisés. */
function barriere(neige) {
  const morceaux = [];
  for (const x of [-2.2, 0, 2.2]) {
    morceaux.push(piece(cyl(0.17, 0.2, 2.2), BOIS_FONCE, { pos: [x, 1.1, 0] }));
    if (neige) morceaux.push(rond(0.24, NEIGE, { pos: [x, 2.22, 0], ech: [1, 0.6, 1] }, 1));
  }
  for (const x of [-1.1, 1.1]) {
    for (const s of [-1, 1]) morceaux.push(piece(cyl(0.09, 0.09, 2.5, 6), BOIS, { pos: [x, 1.1, 0.03 * s], rot: [0, 0, s * 1.05] }));
  }
  morceaux.push(piece(cyl(0.11, 0.11, 4.7, 6), BOIS, { pos: [0, 1.85, 0.12], rot: [0, 0, Math.PI / 2] }));
  if (neige) morceaux.push(piece(boite(4.3, 0.1, 0.2), NEIGE, { pos: [0, 1.98, 0.12] }));
  return fusionner(morceaux);
}

/** Meule de foin ronde, posée face au joueur. */
function foin(neige) {
  const PAILLE = '#e3b448', SOMBRE = '#bd8a2c', R = 1.15;
  const couche = [Math.PI / 2, 0, 0];
  return fusionner(
    piece(cyl(R, R, 1.5, 18), PAILLE, { pos: [0, R, 0], rot: couche, lisse: true }),
    piece(new THREE.CircleGeometry(R * 0.97, 18), '#eec765', { pos: [0, R, 0.77] }),
    // Spirale de paille sur la face, et deux ficelles autour
    [0.88, 0.6, 0.32].map((r) => piece(new THREE.TorusGeometry(r, 0.045, 4, 18), SOMBRE, { pos: [0, R, 0.78] })),
    [-0.35, 0.35].map((z) => piece(new THREE.TorusGeometry(R + 0.01, 0.035, 4, 20), '#a8752a', { pos: [0, R, z] })),
    neige ? [
      rond(1, NEIGE, { pos: [0, R * 1.72, 0], ech: [0.98, 0.45, 0.86] }),
      rond(0.5, NEIGE_OMBRE, { pos: [-0.9, 0.12, 0.6], ech: [1.2, 0.5, 0.7] }, 1),
    ] : [],
  );
}

/** Épouvantail : `habit` et `pantalon` donnent deux variantes. */
function epouvantail(neige, habit, pantalon) {
  const PAILLE = '#e8c25a', TOILE = '#e9cf9c', CHAPEAU = '#8b5a2e';
  return fusionner(
    piece(cyl(0.09, 0.11, 2.4, 6), BOIS_FONCE, { pos: [0, 0.9, -0.12] }),
    piece(cyl(0.08, 0.08, 2.7, 6), BOIS_FONCE, { pos: [0, 1.72, -0.12], rot: [0, 0, Math.PI / 2] }),
    piece(cyl(0.34, 0.44, 1, 9), habit, { pos: [0, 1.45, 0], lisse: true }),
    piece(cyl(0.42, 0.36, 0.55, 9), pantalon, { pos: [0, 0.75, 0], lisse: true }),
    piece(boite(0.24, 0.24, 0.05), '#f3d27a', { pos: [0.12, 1.3, 0.4], rot: [0, 0, 0.2] }),
    [-1, 1].flatMap((s) => [
      piece(cyl(0.17, 0.2, 0.85, 8), habit, { pos: [s * 0.68, 1.73, 0], rot: [0, 0, s * 1.5], lisse: true }),
      piece(new THREE.ConeGeometry(0.2, 0.36, 6), PAILLE, { pos: [s * 1.24, 1.72, 0], rot: [0, 0, s * 1.57] }),
      piece(new THREE.ConeGeometry(0.17, 0.4, 6), PAILLE, { pos: [s * 0.17, 0.36, 0], rot: [0, 0, 0] }),
      rond(0.055, NOIR, { pos: [s * 0.15, 2.3, 0.35] }, 1),
    ]),
    rond(0.39, TOILE, { pos: [0, 2.24, 0] }),
    piece(new THREE.ConeGeometry(0.06, 0.2, 5), '#ef7f35', { pos: [0, 2.2, 0.45], rot: [Math.PI / 2, 0, 0] }),
    piece(cyl(0.62, 0.66, 0.08, 12), CHAPEAU, { pos: [0, 2.5, 0], rot: [0.06, 0, 0.08] }),
    piece(new THREE.ConeGeometry(0.36, 0.62, 10), CHAPEAU, { pos: [0.02, 2.82, 0], rot: [0, 0, 0.12] }),
    neige ? [
      rond(0.5, NEIGE, { pos: [0, 2.56, 0], ech: [1.15, 0.24, 1.15] }, 1),
      rond(0.2, NEIGE, { pos: [-0.06, 3.05, 0], ech: [1, 0.9, 1] }, 1),
    ] : [],
  );
}

const moulin = (neige) => fusionner(
  piece(cyl(1.05, 1.6, 6, 8), neige ? '#f0dcc0' : CREME, { pos: [0, 3, 0] }),
  piece(cyl(1.5, 1.68, 0.8, 8), '#b9a58c', { pos: [0, 0.4, 0] }),
  piece(new THREE.ConeGeometry(1.5, 1.6, 8), ROUGE, { pos: [0, 6.8, 0] }),
  neige ? [calotte(1.5, 1.6, 6.8, 8, 0.75)] : [],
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

function ferme(neige) {
  // Pignon triangulaire extrudé qui sert de comble
  const profil = new THREE.Shape([[-2.3, 0], [2.3, 0], [0, 1.7]].map((p) => new THREE.Vector2(...p)));
  const comble = new THREE.ExtrudeGeometry(profil, { depth: 3.6, bevelEnabled: false });
  const pente = Math.atan2(1.7, 2.3);
  return fusionner(
    piece(boite(4.6, 2.6, 3.6), ROUGE, { pos: [0, 1.3, 0] }),
    piece(comble, ROUGE, { pos: [0, 2.6, -1.8] }),
    piece(boite(3.2, 0.24, 4.2), '#7b5a4a', { pos: [-1.3, 3.55, 0], rot: [0, 0, pente] }),
    piece(boite(3.2, 0.24, 4.2), '#7b5a4a', { pos: [1.3, 3.55, 0], rot: [0, 0, -pente] }),
    // Couche de neige un peu plus courte que le toit, qui reste visible au bord
    neige ? [-1, 1].map((s) => piece(boite(2.75, 0.2, 3.95), NEIGE,
      { pos: [s * 1.3 + s * Math.sin(pente) * 0.18, 3.62 + Math.cos(pente) * 0.18, 0], rot: [0, 0, -s * pente] })) : [],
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

/**
 * Grande grange ouverte de part en part : la porte mesure 7 m de large sur 5,5 m de haut,
 * pour l'oiseau comme pour la caméra qui le suit. Les murs vont de 3,5 à 6 m de l'axe.
 */
function grange(neige) {
  const P = 9, TOIT = '#7b5a4a', FONCE = '#b93c2e';
  const profil = new THREE.Shape([[-6, 0], [6, 0], [3.6, 2.5], [0, 3.6], [-3.6, 2.5]].map((p) => new THREE.Vector2(...p)));
  // Toit brisé : deux pans raides en bas, deux pans doux en haut
  const pans = [[6.4, -0.4, 3.5, 2.65], [3.7, 2.55, -0.05, 3.72]];
  const pan = (couleur, dessus, retrait, prof) => [-1, 1].flatMap((c) => pans.map(([x1, y1, x2, y2]) => {
    const l = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x1 - x2);
    return piece(boite(l - retrait, 0.24, prof), couleur, {
      pos: [c * ((x1 + x2) / 2 + Math.sin(a) * dessus), 6.2 + (y1 + y2) / 2 + Math.cos(a) * dessus, 0], rot: [0, 0, -c * a] });
  }));
  return fusionner(
    piece(new THREE.ExtrudeGeometry(profil, { depth: P, bevelEnabled: false }), ROUGE, { pos: [0, 6.2, -P / 2] }),
    pan(TOIT, 0.05, 0, P + 1),
    neige ? pan(NEIGE, 0.22, 0.5, P + 0.7) : [],
    [-1, 1].flatMap((c) => [
      piece(boite(2.5, 6.2, P), ROUGE, { pos: [c * 4.75, 3.1, 0] }),
      piece(boite(2.7, 0.5, P + 0.2), '#b9a58c', { pos: [c * 4.75, 0.25, 0] }),
      // Poteaux intérieurs
      ...[-2.6, 0, 2.6].map((z) => piece(boite(0.16, 5.9, 0.35), FONCE, { pos: [c * 3.46, 3, z] })),
    ]),
    // Les deux façades : encadrement blanc, vantaux ouverts contre le mur et lucarne
    [-1, 1].flatMap((f) => [
      piece(boite(7.4, 0.7, 0.3), CREME, { pos: [0, 5.85, f * (P / 2 + 0.05)] }),
      ...[-1, 1].flatMap((c) => [
        piece(boite(0.4, 5.7, 0.3), CREME, { pos: [c * 3.55, 2.85, f * (P / 2 + 0.05)] }),
        piece(boite(1.9, 4.4, 0.14), CREME, { pos: [c * 4.85, 2.5, f * (P / 2 + 0.08)] }),
        piece(boite(1.6, 4.1, 0.14), FONCE, { pos: [c * 4.85, 2.5, f * (P / 2 + 0.12)] }),
        piece(boite(0.18, 4.2, 0.12), CREME, { pos: [c * 4.85, 2.5, f * (P / 2 + 0.17)], rot: [0, 0, 0.36] }),
        piece(boite(0.18, 4.2, 0.12), CREME, { pos: [c * 4.85, 2.5, f * (P / 2 + 0.17)], rot: [0, 0, -0.36] }),
      ]),
      piece(boite(1.9, 1.7, 0.2), CREME, { pos: [0, 7.6, f * (P / 2 + 0.05)] }),
      piece(boite(1.5, 1.3, 0.2), '#5a2f25', { pos: [0, 7.6, f * (P / 2 + 0.1)] }),
      piece(boite(1.5, 0.45, 0.22), '#e3b448', { pos: [0, 7.15, f * (P / 2 + 0.12)] }),
    ]),
  );
}

const buisson = (neige) => fusionner(
  rond(0.8, neige ? '#5b8f6b' : '#57a347', { pos: [0, 0.5, 0] }),
  rond(0.55, neige ? '#7aa780' : '#7fb950', { pos: [0.7, 0.35, 0.1] }),
  neige ? [rond(0.74, NEIGE, { pos: [-0.02, 0.68, -0.02] }), rond(0.5, NEIGE_OMBRE, { pos: [0.7, 0.47, 0.08] })] : [],
);

const touffe = (couleurs) => fusionner([-0.5, 0, 0.45].map((a, i) => piece(
  new THREE.ConeGeometry(0.07, 0.5 + (i % 2) * 0.2, 3), couleurs[i],
  { pos: [a * 0.28, 0.25, 0], rot: [0, 0, -a] },
)));

/** Montgolfière : les fuseaux clairs prennent la teinte de chaque exemplaire. */
function montgolfiere() {
  const morceaux = [], fuseaux = 10;
  for (let i = 0; i < fuseaux; i++) {
    const a = (i / fuseaux) * Math.PI * 2, l = Math.PI * 2 / fuseaux, couleur = i % 2 ? '#ffffff' : '#c9c4c0';
    morceaux.push(piece(new THREE.SphereGeometry(2, 2, 7, a, l, 0, Math.PI * 0.62), couleur, { pos: [0, 4.4, 0], lisse: true }));
    morceaux.push(piece(new THREE.CylinderGeometry(1.86, 0.55, 1.7, 2, 1, true, a - Math.PI / 2, l), couleur,
      { pos: [0, 2.82, 0], lisse: true }));
  }
  morceaux.push(piece(boite(0.8, 0.6, 0.8), '#8a5a34', { pos: [0, 0.9, 0] }));
  for (const x of [-0.35, 0.35]) morceaux.push(piece(boite(0.05, 0.9, 0.05), '#6e4023', { pos: [x, 1.6, 0.3] }));
  return fusionner(morceaux);
}

/** Géométries partagées par toutes les copies d'un même modèle. */
export const MODELES = {
  arbreRond: arbreRond(false),
  sapin: sapin(false),
  cloture: cloture(false),
  barriere: barriere(false),
  foin: foin(false),
  epouvantail: epouvantail(false, '#4f7fc4', '#7a5a3c'),
  epouvantailRouge: epouvantail(false, '#cf4b3e', '#4c5f8c'),
  moulin: moulin(false),
  ailesMoulin: ailesMoulin(),
  ferme: ferme(false),
  grange: grange(false),
  vache: vache(),

  // Éléments purement décoratifs
  montgolfiere: montgolfiere(),
  colline: fusionner(rond(1, '#8cc45a', {}, 2)),
  buisson: buisson(false),
  touffe: touffe(['#6fae46', '#8cc455', '#7ab84c']),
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

/** Mêmes modèles sous la neige ; ceux qui ne changent pas sont repris tels quels. */
export const MODELES_HIVER = {
  ...MODELES,
  arbreRond: arbreRond(true),
  sapin: sapin(true),
  cloture: cloture(true),
  barriere: barriere(true),
  foin: foin(true),
  epouvantail: epouvantail(true, '#4f7fc4', '#7a5a3c'),
  epouvantailRouge: epouvantail(true, '#cf4b3e', '#4c5f8c'),
  moulin: moulin(true),
  ferme: ferme(true),
  grange: grange(true),
  colline: fusionner(rond(1, '#cfd8ef', {}, 2)),
  buisson: buisson(true),
  touffe: touffe(['#a99f86', '#c3b897', '#9aa58f']),
};

/** Étoile dorée à cinq branches. */
/** Étoile extrudée, élargie de `marge` tout autour (y compris devant et derrière). */
const formeEtoile = (marge = 0) => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 0.34 : 0.7, a = Math.PI / 2 + i * Math.PI / 5;
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  });
  return new THREE.ExtrudeGeometry(new THREE.Shape(points), {
    depth: 0.14, bevelEnabled: true, bevelThickness: 0.09 + marge, bevelSize: 0.07 + marge, bevelSegments: 1,
  }).translate(0, 0, -0.07);
};

/** Dégradé du jaune d'or, en haut, à l'orangé, en bas. */
export const geometrieEtoile = (() => {
  const g = formeEtoile(), { position } = g.attributes;
  const haut = new THREE.Color('#ffd400'), bas = new THREE.Color('#ff8a00'), c = new THREE.Color();
  const couleurs = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    c.lerpColors(bas, haut, THREE.MathUtils.smoothstep(position.getY(i), -0.7, 0.45)).toArray(couleurs, i * 3);
  }
  return g.setAttribute('color', new THREE.BufferAttribute(couleurs, 3));
})();

/** Même forme en plus grand : seules ses faces arrière sont dessinées, elles cernent l'étoile. */
export const geometrieContourEtoile = formeEtoile(0.085);
