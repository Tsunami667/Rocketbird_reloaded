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
 * Les ombres portées sont calculées dans le monde plat, elles restent donc justes.
 * @param retouche modification supplémentaire du shader, identifiée par `cle`
 */
export function courber(materiau, cle = '', retouche = null) {
  materiau.customProgramCacheKey = () => `courbe-${cle}`;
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
    retouche?.(shader);
  };
  return materiau;
}

// Dégradé à 3 tons (ombre, demi-teinte, lumière) : c'est lui qui donne le cel-shading.
const paliers = new THREE.DataTexture(new Uint8Array([70, 165, 255]), 3, 1, THREE.RedFormat);
paliers.needsUpdate = true;

export const materiauToon = (options) =>
  courber(new THREE.MeshToonMaterial({ gradientMap: paliers, ...options }));

/** Variante avec un liseré doré sur les contours, comme un contre-jour de fin d'après-midi. */
export const materiauLisere = (options) => courber(
  new THREE.MeshToonMaterial({ gradientMap: paliers, ...options }), 'lisere', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
      float contour = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
      outgoingLight += vec3(1.0, 0.72, 0.36) * smoothstep(0.62, 0.72, contour) * 0.3;
      #include <opaque_fragment>`);
  });

/** Matériau unique du décor : la couleur est stockée dans les sommets. */
export const materiauDecor = materiauToon({ vertexColors: true });

/** Prépare un morceau de modèle. `lisse` garde des normales arrondies au lieu de facettes. */
export function piece(geometrie, couleur, { pos = [0, 0, 0], rot = [0, 0, 0], ech = [1, 1, 1], lisse = false } = {}) {
  const g = geometrie.index ? geometrie.toNonIndexed() : geometrie.clone();
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...ech),
  ));
  if (!lisse) g.computeVertexNormals(); // sans index, chaque face garde sa propre normale
  const c = new THREE.Color(couleur);
  const n = g.attributes.position.count;
  const couleurs = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(couleurs, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(couleurs, 3));
  return g;
}

/** Fusionne les morceaux : un modèle complet = un seul appel de rendu. */
export const fusionner = (...morceaux) => mergeGeometries(morceaux.flat(2));

/** Replace `x` dans la fenêtre [centre - demi, centre + demi], comme un papier peint sans fin. */
export function autour(x, centre, demi) {
  const l = demi * 2;
  return centre - demi + ((((x - centre + demi) % l) + l) % l);
}
