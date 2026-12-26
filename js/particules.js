// Particules low-poly recyclées dans une réserve fixe (aucune allocation de mesh en jeu).
import * as THREE from 'three';
import { courber, hasard } from './outils.js';

const repere = new THREE.Object3D();
const teinte = new THREE.Color();

/** Three.js ne gère pas l'opacité par instance : on l'ajoute au shader. */
function ajouterOpacite(shader) {
  shader.vertexShader = 'attribute float aOpacite;\nvarying float vOpacite;\n'
    + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOpacite = aOpacite;');
  shader.fragmentShader = 'varying float vOpacite;\n'
    + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vOpacite;');
}

export class Particules {
  constructor(scene, max = 260, geometrie = new THREE.IcosahedronGeometry(1, 1)) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(
      geometrie,
      courber(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 'particules', ajouterOpacite), max);
    this.opacites = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.mesh.geometry.setAttribute('aOpacite', this.opacites);
    this.mesh.frustumCulled = false;
    this.liste = Array.from({ length: max }, () => ({
      pos: new THREE.Vector3(), vit: new THREE.Vector3(),
      de: new THREE.Color(), vers: new THREE.Color(),
      age: 1, duree: 0, taille: 0, croissance: 0, gravite: 0, opacite: 0,
    }));
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, teinte);
    this.suivante = 0;
    scene.add(this.mesh);
  }

  /** Change la forme de toutes les particules. */
  set forme(geometrie) {
    geometrie.setAttribute('aOpacite', this.opacites);
    this.mesh.geometry = geometrie;
  }

  /** Avec `opacite`, la particule grossit et s'estompe (fumée) ; sinon elle rétrécit (flamme, éclat). */
  emettre(pos, vit, { de, vers = de, taille, duree, croissance = 0, gravite = 0, opacite = 0 }) {
    const p = this.liste[this.suivante];
    this.suivante = (this.suivante + 1) % this.max;
    p.pos.copy(pos); p.vit.copy(vit);
    p.de.set(de); p.vers.set(vers);
    Object.assign(p, { age: 0, taille, duree, croissance, gravite, opacite });
  }

  /** Gerbe de particules dans toutes les directions. */
  eclater(pos, nombre, couleurs, force = 5) {
    for (let i = 0; i < nombre; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(hasard(0.4, 1) * force);
      v.y += force * 0.4;
      this.emettre(pos, v, {
        de: couleurs[i % couleurs.length], taille: hasard(0.09, 0.2), duree: hasard(0.35, 0.7), gravite: 9,
      });
    }
  }

  actualiser(dt) {
    this.liste.forEach((p, i) => {
      p.age += dt;
      const t = p.duree ? p.age / p.duree : 1;
      if (t < 1) {
        p.vit.y -= p.gravite * dt;
        p.pos.addScaledVector(p.vit, dt);
        repere.scale.setScalar(p.taille * (1 + p.croissance * t) * (p.opacite ? 1 : 1 - t * t));
        this.opacites.array[i] = p.opacite ? p.opacite * (1 - t) ** 1.5 : 1;
        repere.position.copy(p.pos);
        this.mesh.setColorAt(i, teinte.lerpColors(p.de, p.vers, t));
      } else {
        repere.scale.setScalar(0);
      }
      repere.updateMatrix();
      this.mesh.setMatrixAt(i, repere.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.opacites.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}
