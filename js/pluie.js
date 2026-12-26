// Pluie du mode Turbo Rocket : des traits qui tombent et filent vers la caméra.
import * as THREE from 'three';
import { autour, hasard } from './outils.js';

const NOMBRE = 420;
const VOLUME = { x: 15, haut: 13, zMin: -36, zMax: 9 };
const CHUTE = 24; // mètres par seconde

export class Pluie {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.022, 1, 0.022),
      new THREE.MeshBasicMaterial({ color: '#b9ccff', transparent: true, opacity: 0.42, depthWrite: false, fog: false }),
      NOMBRE,
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.gouttes = Array.from({ length: NOMBRE }, () => new THREE.Vector3(
      hasard(-VOLUME.x, VOLUME.x), hasard(0, VOLUME.haut), hasard(VOLUME.zMin, VOLUME.zMax)));
    this.repere = new THREE.Object3D();
    this.mouvement = new THREE.Vector3();
    scene.add(this.mesh);
  }

  set active(oui) { this.mesh.visible = oui; }

  actualiser(dt, vitesseMonde, xCamera) {
    if (!this.mesh.visible) return;
    // Plus on va vite, plus les gouttes s'allongent et se couchent vers le joueur
    this.mouvement.set(1.5, -CHUTE, vitesseMonde);
    this.repere.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.mouvement.clone().normalize());
    this.repere.scale.set(1, 0.5 + this.mouvement.length() * 0.016, 1);
    const profondeur = VOLUME.zMax - VOLUME.zMin;
    this.gouttes.forEach((g, i) => {
      g.addScaledVector(this.mouvement, dt);
      if (g.y < 0) { g.y += VOLUME.haut; g.x = hasard(-VOLUME.x, VOLUME.x); }
      if (g.z > VOLUME.zMax) g.z -= profondeur;
      this.repere.position.set(autour(g.x, xCamera, VOLUME.x), g.y, g.z);
      this.repere.updateMatrix();
      this.mesh.setMatrixAt(i, this.repere.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
