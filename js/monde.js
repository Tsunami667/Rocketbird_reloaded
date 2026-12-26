// Environnement : ciel, lumières, sol défilant, nuages et décor des bas-côtés.
import * as THREE from 'three';
import { MONDE } from './config.js';
import { MODELES } from './modeles.js';
import { hasard, materiauDecor, materiauToon } from './outils.js';

const HORIZON = '#d3f2ff';
const TAILLE_MOTIF = 16; // longueur au sol couverte par une répétition de la texture

/** Pelouse à petits triangles, avec deux bandes de tonte pour sentir la vitesse. */
function textureGazon() {
  const t = 512;
  const toile = document.createElement('canvas');
  toile.width = toile.height = t;
  const ctx = toile.getContext('2d');
  ctx.fillStyle = '#78d14e'; ctx.fillRect(0, 0, t, t);
  ctx.fillStyle = '#70ca48'; ctx.fillRect(0, 0, t, t / 2);
  const pas = t / 8;
  for (let l = 0; l < 8; l++) {
    for (let c = 0; c < 8; c++) {
      const x = c * pas + (l % 2 ? pas / 2 : 0) + pas / 4, y = l * pas + pas / 2;
      ctx.fillStyle = (l + c) % 3 ? '#66bf41' : '#8bdc60';
      ctx.beginPath();
      ctx.moveTo(x, y - 9); ctx.lineTo(x + 10, y + 8); ctx.lineTo(x - 10, y + 8);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function creerCiel() {
  const ciel = new THREE.Mesh(
    new THREE.SphereGeometry(300, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: {
        haut: { value: new THREE.Color('#2c93e6') },
        bas: { value: new THREE.Color(HORIZON) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 haut; uniform vec3 bas; varying vec3 vDir;
        void main() {
          float h = normalize(vDir).y;
          gl_FragColor = vec4(mix(bas, haut, smoothstep(-0.12, 0.5, h)), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  ciel.renderOrder = -1;
  ciel.frustumCulled = false;
  return ciel;
}

/**
 * Groupe d'objets identiques dessinés en un seul appel. Ils défilent
 * et réapparaissent à l'horizon lorsqu'ils dépassent la caméra.
 */
class Bande {
  constructor(scene, geometrie, nombre, placer, { vitesse = 1, materiau = materiauDecor, zMin = -170, zMax = MONDE.zDisparition } = {}) {
    Object.assign(this, { vitesse, zMax, longueur: zMax - zMin });
    this.mesh = new THREE.InstancedMesh(geometrie, materiau, nombre);
    // La courbure déplace les sommets : le tri par volume englobant serait faux.
    this.mesh.frustumCulled = false;
    const repere = new THREE.Object3D();
    for (let i = 0; i < nombre; i++) {
      repere.rotation.set(0, 0, 0);
      const teinte = placer(repere);
      repere.position.z = zMin + ((i + Math.random()) / nombre) * this.longueur;
      repere.updateMatrix();
      this.mesh.setMatrixAt(i, repere.matrix);
      if (teinte) this.mesh.setColorAt(i, new THREE.Color(teinte));
    }
    scene.add(this.mesh);
  }

  avancer(d) {
    const m = this.mesh.instanceMatrix.array;
    for (let i = 14; i < m.length; i += 16) { // élément 14 = translation en z
      m[i] += d * this.vitesse;
      if (m[i] > this.zMax) m[i] -= this.longueur;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Position latérale hors de la piste, à gauche ou à droite. */
const basCote = (min, max) => (Math.random() < 0.5 ? -1 : 1) * hasard(min, max);

export class Monde {
  constructor(scene) {
    scene.fog = new THREE.Fog(HORIZON, 60, 175);
    this.ciel = creerCiel();
    scene.add(this.ciel);

    // Lumière chaude venant de derrière la caméra + rebond vert du gazon
    scene.add(new THREE.HemisphereLight('#e4f5ff', '#a5d878', 1.7));
    const soleil = new THREE.DirectionalLight('#ffe3ae', 2.3);
    soleil.position.set(-6, 12, 9);
    scene.add(soleil);

    // Sol : assez subdivisé pour que la courbure reste lisse
    this.gazon = textureGazon();
    this.gazon.repeat.set(256 / TAILLE_MOTIF, 256 / TAILLE_MOTIF);
    const sol = new THREE.Mesh(
      new THREE.PlaneGeometry(256, 256, 64, 128).rotateX(-Math.PI / 2),
      materiauToon({ map: this.gazon }),
    );
    sol.position.z = -100;
    sol.frustumCulled = false;
    scene.add(sol);

    // Légèrement lumineux et bleuté, sinon le reflet du gazon verdit les nuages
    const materiauNuage = materiauToon({ color: '#c3cbe0', emissive: '#a9b4cc', emissiveIntensity: 1 });
    const poser = (min, max, eMin, eMax) => (o) => {
      o.position.set(basCote(min, max), 0, 0);
      o.rotation.y = hasard(-0.6, 0.6);
      o.scale.setScalar(hasard(eMin, eMax));
    };
    this.bandes = [
      new Bande(scene, MODELES.arbreRond, 40, poser(14, 60, 0.9, 1.6)),
      new Bande(scene, MODELES.sapin, 40, poser(14, 60, 0.9, 1.7)),
      new Bande(scene, MODELES.buisson, 40, poser(12, 40, 0.7, 1.4)),
      new Bande(scene, MODELES.vache, 8, poser(15, 32, 0.9, 1.1)),
      new Bande(scene, MODELES.ferme, 3, poser(20, 36, 1.2, 1.5)),
      new Bande(scene, MODELES.colline, 14, (o) => {
        o.position.set(basCote(44, 80), -1, 0);
        o.scale.set(hasard(12, 20), hasard(5, 11), hasard(12, 20));
      }),
      new Bande(scene, MODELES.fleur, 170, (o) => {
        o.position.set(hasard(-24, 24), 0, 0);
        o.scale.setScalar(hasard(0.7, 1.2));
        return ['#ffffff', '#ff9ec4', '#ffe066', '#c9a5ff'][Math.floor(Math.random() * 4)];
      }),
      new Bande(scene, MODELES.nuage, 22, (o) => {
        o.position.set(hasard(-95, 95), hasard(17, 34), 0);
        const e = hasard(1, 2.2);
        o.scale.set(e, e * 0.7, e);
      }, { vitesse: 0.3, materiau: materiauNuage, zMin: -200, zMax: 20 }),
    ];
  }

  avancer(d) {
    this.gazon.offset.y = (this.gazon.offset.y + d / TAILLE_MOTIF) % 1;
    for (const b of this.bandes) b.avancer(d);
  }
}
