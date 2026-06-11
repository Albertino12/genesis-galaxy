import * as THREE from "three";

/**
 * A field of crisp foreground stars scattered on a large sphere shell.
 * These sit between the nebula and the galaxy to add depth and parallax,
 * each twinkling subtly on its own phase.
 */

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aScale;
  attribute float aSeed;
  varying float vSeed;
  varying float vScale;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aScale * uPixelRatio * (300.0 / -mvPosition.z);
    vSeed = aSeed;
    vScale = aScale;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  varying float vSeed;
  varying float vScale;

  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    float core = 1.0 - smoothstep(0.0, 0.5, d);
    core = pow(core, 3.0);

    float twinkle = 0.55 + 0.45 * sin(uTime * 1.6 + vSeed * 50.0);

    // slight color variation: cool whites to faint blue / warm
    vec3 tint = mix(vec3(0.8, 0.86, 1.0), vec3(1.0, 0.92, 0.82), fract(vSeed * 7.0));
    gl_FragColor = vec4(tint * core * twinkle, core);
  }
`;

export class Starfield {
  constructor(count = 4500) {
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const seeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      // random point on a sphere shell (radius 40-90)
      const r = 40 + Math.random() * 50;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = r * Math.cos(phi);
      positions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      scales[i] = 0.6 + Math.pow(Math.random(), 3.0) * 3.5;
      seeds[i] = Math.random();
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
    this.geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
    });

    this.points = new THREE.Points(this.geometry, this.material);
  }

  update(elapsed) {
    this.material.uniforms.uTime.value = elapsed;
    this.points.rotation.y = elapsed * 0.008;
  }
}
