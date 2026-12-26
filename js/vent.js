// Fines lignes de vent sur les côtés de l'écran, de plus en plus visibles avec la vitesse.
import * as THREE from 'three';
import { hasard } from './outils.js';

const NOMBRE = 22;
const Z_MIN = -16, Z_MAX = 6;

export class Vent {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.025, 0.025, 1),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }),
      NOMBRE,
    );
    this.mesh.frustumCulled = false;
    this.lignes = Array.from({ length: NOMBRE }, () => this.placer({ z: hasard(Z_MIN, Z_MAX) }));
    this.repere = new THREE.Object3D();
    scene.add(this.mesh);
  }

  /** Toujours loin de l'axe de vol : le centre de l'écran reste dégagé. */
  placer(ligne) {
    ligne.x = (Math.random() < 0.5 ? -1 : 1) * hasard(9.5, 16);
    ligne.y = hasard(1, 8);
    ligne.longueur = hasard(1.6, 3.6);
    return ligne;
  }

  /** @param force de 0 (invisible) à 1 (vitesse maximale) */
  actualiser(dt, vitesse, force, xCamera) {
    this.mesh.material.opacity = THREE.MathUtils.damp(this.mesh.material.opacity, force * 0.42, 4, dt);
    this.mesh.visible = this.mesh.material.opacity > 0.01;
    if (!this.mesh.visible) return;
    this.lignes.forEach((l, i) => {
      l.z += vitesse * 1.3 * dt; // un peu plus vite que le sol
      if (l.z > Z_MAX) { this.placer(l); l.z = Z_MIN - hasard(0, 8); }
      this.repere.position.set(xCamera + l.x, l.y, l.z);
      this.repere.scale.set(1, 1, l.longueur * (0.7 + force * 0.6));
      this.repere.updateMatrix();
      this.mesh.setMatrixAt(i, this.repere.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
