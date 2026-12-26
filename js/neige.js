// Flocons du mode Difficile : une chute lente, portée par le vent de la course.
import * as THREE from 'three';
import { autour, hasard } from './outils.js';

const NOMBRE = 230;
const VOLUME = { x: 16, haut: 12, zMin: -34, zMax: 7 };

export class Neige {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, fog: false }),
      NOMBRE,
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.flocons = Array.from({ length: NOMBRE }, () => ({
      x: hasard(-VOLUME.x, VOLUME.x), y: hasard(0, VOLUME.haut), z: hasard(VOLUME.zMin, VOLUME.zMax),
      taille: hasard(0.03, 0.075), chute: hasard(1.2, 2.4), phase: hasard(0, 6.3),
    }));
    this.temps = 0;
    this.repere = new THREE.Object3D();
    scene.add(this.mesh);
  }

  set active(oui) { this.mesh.visible = oui; }

  actualiser(dt, vitesseMonde, xCamera) {
    if (!this.mesh.visible) return;
    this.temps += dt;
    this.flocons.forEach((f, i) => {
      f.y -= f.chute * dt;
      f.z += vitesseMonde * 0.4 * dt; // moins vite que le sol, pour garder une impression de douceur
      if (f.y < 0) f.y += VOLUME.haut;
      if (f.z > VOLUME.zMax) f.z -= VOLUME.zMax - VOLUME.zMin;
      this.repere.position.set(autour(f.x, xCamera, VOLUME.x) + Math.sin(this.temps * 1.3 + f.phase) * 0.5, f.y, f.z);
      this.repere.scale.setScalar(f.taille);
      this.repere.updateMatrix();
      this.mesh.setMatrixAt(i, this.repere.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
