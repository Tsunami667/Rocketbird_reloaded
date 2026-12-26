// Particules low-poly recyclées dans une réserve fixe (aucune allocation de mesh en jeu).
import * as THREE from 'three';
import { courber, hasard } from './outils.js';

const MAX = 200;
const repere = new THREE.Object3D();
const teinte = new THREE.Color();

export class Particules {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0), courber(new THREE.MeshBasicMaterial()), MAX);
    this.mesh.frustumCulled = false;
    this.liste = Array.from({ length: MAX }, () => ({
      pos: new THREE.Vector3(), vit: new THREE.Vector3(),
      de: new THREE.Color(), vers: new THREE.Color(),
      age: 1, duree: 0, taille: 0, croissance: 0, gravite: 0,
    }));
    for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, teinte);
    this.suivante = 0;
    scene.add(this.mesh);
  }

  emettre(pos, vit, { de, vers = de, taille, duree, croissance = 0, gravite = 0 }) {
    const p = this.liste[this.suivante];
    this.suivante = (this.suivante + 1) % MAX;
    p.pos.copy(pos); p.vit.copy(vit);
    p.de.set(de); p.vers.set(vers);
    Object.assign(p, { age: 0, taille, duree, croissance, gravite });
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
        repere.scale.setScalar(p.taille * (1 + p.croissance * t) * (1 - t * t));
        repere.position.copy(p.pos);
        this.mesh.setColorAt(i, teinte.lerpColors(p.de, p.vers, t));
      } else {
        repere.scale.setScalar(0);
      }
      repere.updateMatrix();
      this.mesh.setMatrixAt(i, repere.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}
