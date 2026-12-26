// Texture procédurale du sol : herbe nuancée, plaques de terre, chemin et petites touffes.
import * as THREE from 'three';
import { hasard } from './outils.js';

/** Surface au sol (en mètres) couverte par une répétition de la texture. */
export const MOTIF = { largeur: 32, longueur: 64 };

const PALETTES = {
  // Vert volontairement un peu éteint : l'oiseau, la fusée et les étoiles ressortent
  herbe: {
    base: '#8cc45c', nuances: ['112,176,76', '168,208,104', '134,192,92'],
    plaque: ['#a0b862', '#c0a671', '#cdb480'],
    chemin: ['#86b254', '#c2a671', '#cfb580', '#b99b67'],
    touffes: ['#6fa948', '#79b34e', '#a6d06c', '#b4d878'],
  },
  // Neige bleutée : plaques de glace, chemin tassé, quelques brins d'herbe sèche
  neige: {
    base: '#dfe7f5', nuances: ['198,212,236', '240,244,252', '212,222,242'],
    plaque: ['#cbd8ee', '#b7cbe8', '#c6d8f0'],
    chemin: ['#c0cae6', '#a9b3d4', '#b4bedc', '#98a3c8'],
    touffes: ['#b3bfde', '#bcc7e4', '#e2e8f7', '#a9ad9f'],
  },
};

const PX = 32; // pixels par mètre
const L = MOTIF.largeur * PX, H = MOTIF.longueur * PX;

/** Dessine un élément et ses copies de l'autre côté des bords : la texture se répète sans raccord. */
function sansRaccord(ctx, x, y, rayon, dessiner) {
  for (const dx of [-L, 0, L]) {
    for (const dy of [-H, 0, H]) {
      const px = x + dx, py = y + dy;
      if (px < -rayon || px > L + rayon || py < -rayon || py > H + rayon) continue;
      ctx.save();
      ctx.translate(px, py);
      dessiner();
      ctx.restore();
    }
  }
}

/** Contour irrégulier et arrondi, pour les plaques de terre. */
function tracerPlaque(ctx, rayons, echelle) {
  const n = rayons.length;
  const point = (i) => {
    const a = (i / n) * Math.PI * 2, r = rayons[i % n] * echelle;
    return [Math.cos(a) * r * 1.5, Math.sin(a) * r];
  };
  const milieu = ([ax, ay], [bx, by]) => [(ax + bx) / 2, (ay + by) / 2];
  ctx.beginPath();
  ctx.moveTo(...milieu(point(n - 1), point(0)));
  for (let i = 0; i < n; i++) ctx.quadraticCurveTo(...point(i), ...milieu(point(i), point(i + 1)));
  ctx.fill();
}

/** Chemin de terre sinueux qui traverse la piste : un bon repère de vitesse. */
function dessinerChemin(ctx, yBase, [bord, terre, centre, orniere]) {
  const y = (x) => yBase + Math.sin((x / L) * Math.PI * 2) * 60 + Math.sin((x / L) * Math.PI * 6) * 14;
  const trait = (couleur, epaisseur, decalage = 0) => {
    ctx.strokeStyle = couleur;
    ctx.lineWidth = epaisseur;
    ctx.beginPath();
    for (let x = -40; x <= L + 40; x += 16) ctx.lineTo(x, y(x) + decalage);
    ctx.stroke();
  };
  trait(bord, 112);
  trait(terre, 92);
  trait(centre, 66);
  trait(orniere, 9, -20); // ornières
  trait(orniere, 9, 20);
}

/** @param nom 'herbe' ou 'neige' */
export function creerTextureSol(nom) {
  const palette = PALETTES[nom];
  const toile = document.createElement('canvas');
  toile.width = L;
  toile.height = H;
  const ctx = toile.getContext('2d');

  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, L, H);

  // Grandes nuances douces
  for (let i = 0; i < 46; i++) {
    const r = hasard(110, 300), teinte = palette.nuances[i % 3];
    const degrade = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    degrade.addColorStop(0, `rgba(${teinte},.6)`);
    degrade.addColorStop(1, `rgba(${teinte},0)`);
    sansRaccord(ctx, hasard(0, L), hasard(0, H), r, () => {
      ctx.fillStyle = degrade;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    });
  }

  // Plaques de terre (ou de glace)
  for (let i = 0; i < 11; i++) {
    const rayons = Array.from({ length: 9 }, () => hasard(22, 46));
    sansRaccord(ctx, hasard(0, L), hasard(0, H), 120, () => {
      ctx.fillStyle = palette.plaque[0]; tracerPlaque(ctx, rayons, 1.25);
      ctx.fillStyle = palette.plaque[1]; tracerPlaque(ctx, rayons, 1);
      ctx.fillStyle = palette.plaque[2]; tracerPlaque(ctx, rayons, 0.62);
    });
  }

  dessinerChemin(ctx, H * 0.3, palette.chemin);

  // Touffes : trois brins, pointés vers l'horizon
  for (let i = 0; i < 1500; i++) {
    const t = hasard(8, 17);
    const couleur = palette.touffes[i % 4];
    sansRaccord(ctx, hasard(0, L), hasard(0, H), 24, () => {
      ctx.fillStyle = couleur;
      for (const a of [-0.5, 0, 0.5]) {
        ctx.beginPath();
        ctx.moveTo(a * 9 - 3, 0);
        ctx.lineTo(a * t * 1.4, -t * (a ? 0.85 : 1.25));
        ctx.lineTo(a * 9 + 3, 0);
        ctx.fill();
      }
    });
  }

  const texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.repeat.set(256 / MOTIF.largeur, 256 / MOTIF.longueur); // le sol mesure 256 m de côté
  return texture;
}
