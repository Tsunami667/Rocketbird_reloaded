// Environnement : ciel, lumières, sol défilant, nuages et décor des bas-côtés.
import * as THREE from 'three';
import { MONDE } from './config.js';
import { MODELES } from './modeles.js';
import { MOTIF, creerTextureSol } from './sol.js';
import { hasard, materiauDecor, materiauToon } from './outils.js';

const HORIZON = '#ffe2b6'; // bas du ciel, repris par le brouillard

function creerCiel() {
  const ciel = new THREE.Mesh(
    new THREE.SphereGeometry(300, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: {
        haut: { value: new THREE.Color('#4a9ddb') },
        milieu: { value: new THREE.Color('#b5dcec') },
        bas: { value: new THREE.Color(HORIZON) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 haut; uniform vec3 milieu; uniform vec3 bas; varying vec3 vDir;
        void main() {
          float h = normalize(vDir).y;
          gl_FragColor = vec4(mix(mix(bas, milieu, smoothstep(-0.16, 0.12, h)), haut, smoothstep(0.05, 0.55, h)), 1.0);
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
  constructor(scene, geometrie, nombre, placer, { vitesse = 1, ombres = false, materiau = materiauDecor, zMin = -170, zMax = MONDE.zDisparition } = {}) {
    Object.assign(this, { vitesse, zMax, longueur: zMax - zMin });
    this.mesh = new THREE.InstancedMesh(geometrie, materiau, nombre);
    this.mesh.castShadow = ombres;
    this.mesh.receiveShadow = ombres;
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
    scene.fog = new THREE.Fog(HORIZON, 35, 230);
    this.ciel = creerCiel();
    scene.add(this.ciel);

    this.creerLumieres(scene);

    // Sol : assez subdivisé pour que la courbure reste lisse
    this.gazon = creerTextureSol();
    this.gazon.repeat.set(256 / MOTIF.largeur, 256 / MOTIF.longueur);
    const sol = new THREE.Mesh(
      new THREE.PlaneGeometry(256, 256, 64, 128).rotateX(-Math.PI / 2),
      materiauToon({ map: this.gazon }),
    );
    sol.position.z = -100;
    sol.frustumCulled = false;
    sol.receiveShadow = true;
    scene.add(sol);

    // Légèrement lumineux et bleuté, sinon le reflet du gazon assombrit les nuages
    const materiauNuage = materiauToon({ color: '#cfc4c4', emissive: '#c0bccb', emissiveIntensity: 1 });
    const poser = (min, max, eMin, eMax, teintes) => (o) => {
      o.position.set(basCote(min, max), 0, 0);
      o.rotation.y = hasard(-0.6, 0.6);
      o.scale.setScalar(hasard(eMin, eMax));
      return teintes && teintes[Math.floor(Math.random() * teintes.length)];
    };
    // Multipliées à la couleur du feuillage : des arbres tous un peu différents
    const FEUILLAGE = ['#ffffff', '#fff3d0', '#ffe9b8', '#e9f5e0'];
    const ombres = { ombres: true };
    this.bandes = [
      new Bande(scene, MODELES.arbreRond, 40, poser(14, 60, 0.9, 1.6, FEUILLAGE), ombres),
      new Bande(scene, MODELES.sapin, 40, poser(14, 60, 0.9, 1.7, FEUILLAGE), ombres),
      new Bande(scene, MODELES.buisson, 40, poser(12, 40, 0.7, 1.4, FEUILLAGE), ombres),
      new Bande(scene, MODELES.vache, 8, poser(15, 32, 0.9, 1.1), ombres),
      new Bande(scene, MODELES.ferme, 3, poser(20, 36, 1.2, 1.5), ombres),
      new Bande(scene, MODELES.colline, 14, (o) => {
        o.position.set(basCote(44, 80), -1, 0);
        o.scale.set(hasard(12, 20), hasard(5, 11), hasard(12, 20));
      }),
      new Bande(scene, MODELES.touffe, 260, (o) => {
        o.position.set(hasard(-26, 26), 0, 0);
        o.scale.setScalar(hasard(0.6, 1.3));
      }),
      new Bande(scene, MODELES.fleur, 110, (o) => {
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

  /** Fin d'après-midi : soleil doré assez bas, adouci par le bleu du ciel. */
  creerLumieres(scene) {
    scene.add(new THREE.HemisphereLight('#c4e2ff', '#b7c274', 1.9));
    const soleil = new THREE.DirectionalLight('#ffd08c', 3);
    soleil.position.set(-24, 30, 4); // à gauche, derrière le joueur : les façades visibles sont éclairées
    soleil.target.position.set(0, 0, -24);
    soleil.castShadow = true;
    soleil.shadow.mapSize.set(2048, 2048);
    soleil.shadow.normalBias = 0.06;
    soleil.shadow.radius = 3;
    scene.add(soleil, soleil.target);

    // Cadre la carte d'ombres au plus juste sur la zone visible (au-delà, l'horizon cache le sol)
    const camera = soleil.shadow.camera;
    camera.position.copy(soleil.position);
    camera.lookAt(soleil.target.position);
    camera.updateMatrixWorld();
    const zone = new THREE.Box3();
    for (const x of [-24, 24]) for (const y of [0, 9]) for (const z of [-62, 8]) {
      zone.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse));
    }
    Object.assign(camera, {
      left: zone.min.x, right: zone.max.x, bottom: zone.min.y, top: zone.max.y,
      near: -zone.max.z - 10, far: -zone.min.z + 5,
    });
    camera.updateProjectionMatrix();
  }

  avancer(d) {
    this.gazon.offset.y = (this.gazon.offset.y + d / MOTIF.longueur) % 1;
    for (const b of this.bandes) b.avancer(d);
  }
}
