// Environnement : ciel, lumières, sol défilant, nuages et décor des bas-côtés.
import * as THREE from 'three';
import { MONDE } from './config.js';
import { MODELES, MODELES_HIVER } from './modeles.js';
import { MOTIF, creerTextureSol } from './sol.js';
import { autour, hasard, materiauDecor, materiauToon } from './outils.js';

// Le bas du ciel est repris par le brouillard : l'horizon se fond sans cassure.
// `astre` : position de la lumière principale ; plus elle est basse, plus les ombres s'allongent.
const AMBIANCES = {
  jour: { // Facile : plein soleil
    haut: '#2b8fe8', milieu: '#93d3f8', bas: '#dff4fb', lune: 0, brouillard: [45, 270],
    ciel: ['#dcefff', '#b4dc70', 2.05], soleil: ['#fff3d2', 3.1], astre: [-16, 38, 4], ombre: 0.85,
    nuages: ['#d8d8d8', '#cfd4dc'], sol: 'herbe', ballons: true,
  },
  doree: { // Normal : fin d'après-midi, lumière rasante et ombres douces
    haut: '#5a9fd6', milieu: '#c3dbe0', bas: '#ffd9a6', lune: 0, brouillard: [35, 220],
    ciel: ['#cbdcf5', '#c4bd70', 1.85], soleil: ['#ffc67c', 3.1], astre: [-31, 25, 2], ombre: 0.66,
    nuages: ['#d6c4b8', '#cdb6b2'], sol: 'herbe', ballons: true,
  },
  hiver: { // Difficile : crépuscule sur la neige
    haut: '#6c5fb4', milieu: '#bb93cf', bas: '#f7cddb', lune: 0, brouillard: [32, 210],
    ciel: ['#e6edff', '#d2dcf0', 2.1], soleil: ['#fff0ee', 2.1], astre: [-26, 27, 4], ombre: 0.75,
    nuages: ['#c9aecb', '#a78dbd'], sol: 'neige', ballons: true,
  },
  nuit: { // Turbo Rocket : nuit et pluie
    haut: '#0c1430', milieu: '#1f2d58', bas: '#41528a', lune: 1, brouillard: [30, 190],
    ciel: ['#7f9be0', '#39506a', 1.7], soleil: ['#a9c0ff', 1.5], astre: [-24, 30, 4], ombre: 1,
    nuages: ['#39446b', '#2c375c'], sol: 'herbe', ballons: false,
  },
};

function creerCiel() {
  const ciel = new THREE.Mesh(
    new THREE.SphereGeometry(300, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: {
        haut: { value: new THREE.Color() },
        milieu: { value: new THREE.Color() },
        bas: { value: new THREE.Color() },
        lune: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 haut; uniform vec3 milieu; uniform vec3 bas; uniform float lune; varying vec3 vDir;
        void main() {
          float h = normalize(vDir).y;
          gl_FragColor = vec4(mix(mix(bas, milieu, smoothstep(-0.16, 0.12, h)), haut, smoothstep(0.05, 0.55, h)), 1.0);
          float versLune = dot(normalize(vDir), normalize(vec3(0.3, 0.13, -1.0)));
          gl_FragColor.rgb += lune * vec3(0.95, 0.93, 0.8)
            * (smoothstep(0.9988, 0.9991, versLune) * 0.75 + pow(max(versLune, 0.0), 90.0) * 0.22);
          #include <colorspace_fragment>
        }`,
    }),
  );
  ciel.renderOrder = -1;
  ciel.frustumCulled = false;
  return ciel;
}

/**
 * Groupe d'objets identiques dessinés en un seul appel. Ils défilent et réapparaissent
 * à l'horizon lorsqu'ils dépassent la caméra, ou de l'autre côté quand l'oiseau s'éloigne :
 * la bande reste centrée sur lui, sur `demi` mètres de part et d'autre.
 */
class Bande {
  /** @param modele nom du modèle, pour pouvoir passer à sa version enneigée */
  constructor(scene, modele, nombre, placer, { demi, vitesse = 1, ombres = false, materiau = materiauDecor, zMin = -170, zMax = MONDE.zDisparition } = {}) {
    Object.assign(this, { modele, demi, vitesse, zMax, longueur: zMax - zMin });
    this.mesh = new THREE.InstancedMesh(MODELES[modele], materiau, nombre);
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

  /** @param dx déplacement latéral de l'oiseau, arrivé en `x`. Au loin (`vitesse` < 1), le décor le suit en partie. */
  avancer(d, x, dx) {
    const m = this.mesh.instanceMatrix.array;
    for (let i = 0; i < m.length; i += 16) { // éléments 12 et 14 = translations en x et en z
      m[i + 12] = autour(m[i + 12] + dx * (1 - this.vitesse), x, this.demi);
      m[i + 14] += d * this.vitesse;
      if (m[i + 14] > this.zMax) m[i + 14] -= this.longueur;
      if (this.hauteurs) { // les collines s'aplanissent devant l'oiseau, qui ne doit pas les traverser
        m[i + 5] = this.hauteurs[i / 16] * THREE.MathUtils.smoothstep(Math.abs(m[i + 12] - x), 26, 58);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class Monde {
  constructor(scene) {
    this.scene = scene;
    this.x = 0; // abscisse suivie par le sol, les lumières et le décor
    scene.fog = new THREE.Fog('#ffffff', 35, 230);
    this.ciel = creerCiel();
    scene.add(this.ciel);

    this.creerLumieres(scene);

    // Sol : assez subdivisé pour que la courbure reste lisse
    this.textures = {}; // créées à la demande, une par type de sol
    const sol = new THREE.Mesh(
      new THREE.PlaneGeometry(256, 256, 64, 128).rotateX(-Math.PI / 2),
      materiauToon({ map: this.textureSol('herbe') }),
    );
    this.sol = sol;
    sol.position.z = -100;
    sol.frustumCulled = false;
    sol.receiveShadow = true;
    scene.add(sol);

    // Légèrement lumineux et bleuté, sinon le reflet du gazon assombrit les nuages
    const materiauNuage = this.materiauNuage = materiauToon({});
    const DEMI = { sol: 45, colline: 120, nuage: 130, ballon: 150 }; // au-delà, tout est sous l'horizon
    // Arbres, vaches et fermes sont dans parcours.js : ici, rien que l'on puisse percuter
    this.bandes = [
      new Bande(scene, 'buisson', 26, (o) => {
        o.position.set(hasard(-DEMI.sol, DEMI.sol), 0, 0);
        o.rotation.y = hasard(-0.6, 0.6);
        o.scale.setScalar(hasard(0.35, 0.5)); // assez bas pour être survolés
        return ['#ffffff', '#fff3d0', '#ffe9b8', '#e9f5e0'][Math.floor(Math.random() * 4)];
      }, { demi: DEMI.sol, ombres: true }),
      new Bande(scene, 'colline', 20, (o) => {
        o.position.set(hasard(-DEMI.colline, DEMI.colline), -1, 0);
        o.scale.set(hasard(12, 20), hasard(5, 11), hasard(12, 20));
      }, { demi: DEMI.colline }),
      new Bande(scene, 'touffe', 420, (o) => {
        o.position.set(hasard(-DEMI.sol, DEMI.sol), 0, 0);
        o.scale.setScalar(hasard(0.6, 1.3));
      }, { demi: DEMI.sol }),
      new Bande(scene, 'fleur', 190, (o) => {
        o.position.set(hasard(-DEMI.sol, DEMI.sol), 0, 0);
        o.scale.setScalar(hasard(0.7, 1.2));
        return ['#ffffff', '#ff9ec4', '#ffe066', '#c9a5ff'][Math.floor(Math.random() * 4)];
      }, { demi: DEMI.sol }),
      new Bande(scene, 'nuage', 28, (o) => {
        o.position.set(hasard(-DEMI.nuage, DEMI.nuage), hasard(17, 34), 0);
        const e = hasard(1, 2.2);
        o.scale.set(e, e * 0.7, e);
      }, { demi: DEMI.nuage, vitesse: 0.3, materiau: materiauNuage, zMin: -200, zMax: 20 }),
    ];
    const collines = this.bandes[1];
    collines.hauteurs = Array.from({ length: collines.mesh.count }, (_, i) => collines.mesh.instanceMatrix.array[i * 16 + 5]);

    // Montgolfières : elles montent de l'horizon très loin, puis sortent par le haut de l'écran
    const TOILES = ['#ff6b57', '#ffc53d', '#58b7f0', '#ff8fc0', '#8bd45a', '#b48cf2'];
    this.ballons = new Bande(scene, 'montgolfiere', 11, (o) => {
      o.position.set(hasard(-DEMI.ballon, DEMI.ballon), hasard(37, 47), 0);
      o.rotation.y = hasard(0, 6);
      o.scale.setScalar(hasard(1, 1.5));
      return TOILES[Math.floor(Math.random() * TOILES.length)];
    }, { demi: DEMI.ballon, vitesse: 0.05, zMin: -150, zMax: -48 });
    this.bandes.push(this.ballons);
    this.avancer(0, 0);
  }

  textureSol(nom) { return (this.textures[nom] ??= creerTextureSol(nom)); }

  /** Ciel, lumière, sol et modèles d'un mode, sans recompiler les matériaux. */
  changerAmbiance(nom) {
    const a = AMBIANCES[nom], u = this.ciel.material.uniforms;
    for (const cle of ['haut', 'milieu', 'bas']) u[cle].value.set(a[cle]);
    u.lune.value = a.lune;
    Object.assign(this.scene.fog, { near: a.brouillard[0], far: a.brouillard[1] });
    this.scene.fog.color.set(a.bas);
    this.hemisphere.color.set(a.ciel[0]);
    this.hemisphere.groundColor.set(a.ciel[1]);
    this.hemisphere.intensity = a.ciel[2];
    this.soleil.color.set(a.soleil[0]);
    this.soleil.intensity = a.soleil[1];
    this.astre = a.astre;
    this.suivreLumiere();
    this.soleil.shadow.intensity = a.ombre;
    this.cadrerOmbres();

    const hiver = a.sol === 'neige';
    const texture = this.textureSol(a.sol);
    texture.offset.copy(this.sol.material.map.offset);
    this.sol.material.map = texture;
    const modeles = hiver ? MODELES_HIVER : MODELES;
    for (const b of this.bandes) {
      b.mesh.geometry = modeles[b.modele];
      if (b.modele === 'fleur') b.mesh.visible = !hiver;
    }
    this.ballons.mesh.visible = a.ballons;
    this.materiauNuage.color.set(a.nuages[0]);
    this.materiauNuage.emissive.set(a.nuages[1]);
  }

  /** Un astre assez bas (soleil doré ou lune) et le ciel ; les couleurs viennent de AMBIANCES. */
  creerLumieres(scene) {
    this.hemisphere = new THREE.HemisphereLight();
    scene.add(this.hemisphere);
    const soleil = this.soleil = new THREE.DirectionalLight();
    soleil.castShadow = true;
    soleil.shadow.mapSize.set(2048, 2048);
    soleil.shadow.normalBias = 0.06;
    soleil.shadow.radius = 3;
    scene.add(soleil, soleil.target);
  }

  /** Le soleil accompagne l'oiseau : la zone d'ombres reste centrée sur lui. */
  suivreLumiere() {
    const [x, y, z] = this.astre;
    this.soleil.position.set(this.x + x, y, z);
    this.soleil.target.position.set(this.x, 0, -24);
  }

  /** Ajuste la carte d'ombres à la zone visible (au-delà, l'horizon cache le sol). */
  cadrerOmbres() {
    const { soleil } = this;
    const camera = soleil.shadow.camera;
    camera.position.copy(soleil.position);
    camera.lookAt(soleil.target.position);
    camera.updateMatrixWorld();
    const zone = new THREE.Box3();
    for (const x of [-24, 24]) for (const y of [0, 9]) for (const z of [-62, 8]) {
      zone.expandByPoint(new THREE.Vector3(this.x + x, y, z).applyMatrix4(camera.matrixWorldInverse));
    }
    Object.assign(camera, {
      left: zone.min.x, right: zone.max.x, bottom: zone.min.y, top: zone.max.y,
      near: -zone.max.z - 10, far: -zone.min.z + 5,
    });
    camera.updateProjectionMatrix();
  }

  /** Dérive des montgolfières, même quand l'oiseau n'avance pas. */
  animer(dt) {
    const m = this.ballons.mesh.instanceMatrix.array;
    for (let i = 12; i < m.length; i += 16) { // élément 12 = translation en x
      m[i] += dt * 0.7; // `avancer` les replace autour de l'oiseau
    }
    this.ballons.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Fait défiler le décor de `d` mètres ; le sol et la lumière suivent l'oiseau, arrivé en `x`. */
  avancer(d, x) {
    const dx = x - this.x;
    this.x = x;
    const { offset } = this.sol.material.map;
    offset.y = (offset.y + d / MOTIF.longueur) % 1;
    // Le plan se déplace avec l'oiseau, sa texture glisse d'autant en sens inverse : l'herbe reste en place
    this.sol.position.x = x;
    offset.x = (x / MOTIF.largeur) % 1;
    if (this.astre) this.suivreLumiere();
    for (const b of this.bandes) b.avancer(d, x, dx);
  }
}
