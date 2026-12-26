// Fonctions partagées : matériaux cartoon, courbure du monde, géométries low-poly.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MONDE } from './config.js';

export const hasard = (min, max) => min + Math.random() * (max - min);
export const borner = THREE.MathUtils.clamp;

/** Interpolation exponentielle : même rendu quel que soit le nombre d'images par seconde. */
export const amortir = (actuel, cible, vitesse, dt) => THREE.MathUtils.damp(actuel, cible, vitesse, dt);

/**
 * Remplace l'étape de projection du vertex shader pour abaisser chaque sommet
 * selon le carré de sa distance à la caméra : le sol plat semble sphérique.
 */
export function courber(materiau) {
  materiau.onBeforeCompile = (shader) => {
    shader.uniforms.uCourbure = { value: MONDE.courbure };
    shader.vertexShader = 'uniform float uCourbure;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      /* glsl */`
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      vec4 positionMonde = modelMatrix * mvPosition;
      vec2 ecart = positionMonde.xz - cameraPosition.xz;
      positionMonde.y -= dot(ecart, ecart) * uCourbure;
      mvPosition = viewMatrix * positionMonde;
      gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  return materiau;
}

// Dégradé en paliers : c'est lui qui donne l'ombrage « dessin animé ».
const paliers = new THREE.DataTexture(new Uint8Array([120, 175, 225, 255]), 4, 1, THREE.RedFormat);
paliers.needsUpdate = true;

export const materiauToon = (options) =>
  courber(new THREE.MeshToonMaterial({ gradientMap: paliers, ...options }));

/** Matériau unique du décor : la couleur est stockée dans les sommets. */
export const materiauDecor = materiauToon({ vertexColors: true });

/** Prépare un morceau de modèle : facettes, couleur, position, rotation, échelle. */
export function piece(geometrie, couleur, { pos = [0, 0, 0], rot = [0, 0, 0], ech = [1, 1, 1] } = {}) {
  const g = geometrie.index ? geometrie.toNonIndexed() : geometrie.clone();
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...ech),
  ));
  g.computeVertexNormals(); // sans index, chaque face garde sa propre normale
  const c = new THREE.Color(couleur);
  const n = g.attributes.position.count;
  const couleurs = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(couleurs, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(couleurs, 3));
  return g;
}

/** Fusionne les morceaux : un modèle complet = un seul appel de rendu. */
export const fusionner = (...morceaux) => mergeGeometries(morceaux.flat());

/** Ombre ronde posée au sol, intégrée au modèle (bien moins coûteux qu'une vraie ombre). */
export const ombre = (rx, rz = rx, x = 0.4, z = -0.3) =>
  piece(new THREE.CircleGeometry(1, 14), '#4f9f35', {
    pos: [x, 0.04, z], rot: [-Math.PI / 2, 0, 0], ech: [rx, rz, 1],
  });
