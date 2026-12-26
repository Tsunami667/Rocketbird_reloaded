// Texture procédurale du sol : herbe nuancée, plaques de terre, chemin et petites touffes.
import * as THREE from 'three';
import { hasard } from './outils.js';

/** Surface au sol (en mètres) couverte par une répétition de la texture. */
export const MOTIF = { largeur: 32, longueur: 64 };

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
function dessinerChemin(ctx, yBase) {
  const y = (x) => yBase + Math.sin((x / L) * Math.PI * 2) * 60 + Math.sin((x / L) * Math.PI * 6) * 14;
  const trait = (couleur, epaisseur, decalage = 0) => {
    ctx.strokeStyle = couleur;
    ctx.lineWidth = epaisseur;
    ctx.beginPath();
    for (let x = -40; x <= L + 40; x += 16) ctx.lineTo(x, y(x) + decalage);
    ctx.stroke();
  };
  trait('#86b254', 112);
  trait('#c2a671', 92);
  trait('#cfb580', 66);
  trait('#b99b67', 9, -20); // ornières
  trait('#b99b67', 9, 20);
}

export function creerTextureSol() {
  const toile = document.createElement('canvas');
  toile.width = L;
  toile.height = H;
  const ctx = toile.getContext('2d');

  // Vert volontairement un peu éteint : l'oiseau, la fusée et les étoiles ressortent
  ctx.fillStyle = '#8cc45c';
  ctx.fillRect(0, 0, L, H);

  // Grandes nuances douces
  for (let i = 0; i < 46; i++) {
    const r = hasard(110, 300), teinte = ['112,176,76', '168,208,104', '134,192,92'][i % 3];
    const degrade = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    degrade.addColorStop(0, `rgba(${teinte},.6)`);
    degrade.addColorStop(1, `rgba(${teinte},0)`);
    sansRaccord(ctx, hasard(0, L), hasard(0, H), r, () => {
      ctx.fillStyle = degrade;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    });
  }

  // Plaques de terre bordées d'herbe sèche
  for (let i = 0; i < 11; i++) {
    const rayons = Array.from({ length: 9 }, () => hasard(22, 46));
    sansRaccord(ctx, hasard(0, L), hasard(0, H), 120, () => {
      ctx.fillStyle = '#a0b862'; tracerPlaque(ctx, rayons, 1.25);
      ctx.fillStyle = '#c0a671'; tracerPlaque(ctx, rayons, 1);
      ctx.fillStyle = '#cdb480'; tracerPlaque(ctx, rayons, 0.62);
    });
  }

  dessinerChemin(ctx, H * 0.3);

  // Touffes : trois brins, pointés vers l'horizon
  for (let i = 0; i < 1500; i++) {
    const t = hasard(8, 17);
    const couleur = ['#6fa948', '#79b34e', '#a6d06c', '#b4d878'][i % 4];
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
  return texture;
}
