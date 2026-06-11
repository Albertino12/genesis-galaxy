import * as THREE from "three";

/**
 * A shader-painted deep-space backdrop rendered on the inside of a huge sphere.
 * Uses value-noise fbm to produce slowly drifting nebula clouds plus a field
 * of fine background stars. This sits behind everything and never writes depth.
 */

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uColorA; // deep space
  uniform vec3 uColorB; // nebula mid
  uniform vec3 uColorC; // nebula highlight
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 6; i++) {
      v += a * noise(p);
      p *= 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);

    // slowly drifting clouds
    float n = fbm(dir * 2.4 + vec3(uTime * 0.015, uTime * 0.01, 0.0));
    float n2 = fbm(dir * 5.0 - vec3(0.0, uTime * 0.02, uTime * 0.012));
    float clouds = pow(clamp(n * 0.6 + n2 * 0.4, 0.0, 1.0), 1.7);

    vec3 color = mix(uColorA, uColorB, clouds);
    color = mix(color, uColorC, smoothstep(0.55, 0.95, clouds) * 0.7);

    // faint distant star dust from sharp high-frequency noise
    float star = fbm(dir * 60.0);
    float speck = smoothstep(0.86, 0.92, star);
    color += vec3(speck) * 0.5;

    // gentle gradient so the "down" of the disc reads darker
    color *= 0.85 + 0.15 * smoothstep(-1.0, 1.0, dir.y);

    gl_FragColor = vec4(color, 1.0);
  }
`;

export class Nebula {
  constructor() {
    this.geometry = new THREE.SphereGeometry(120, 64, 64);
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color("#04030f") },
        uColorB: { value: new THREE.Color("#1a0b3d") },
        uColorC: { value: new THREE.Color("#7a2b6b") },
      },
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.renderOrder = -1;
  }

  update(elapsed) {
    this.material.uniforms.uTime.value = elapsed;
    this.mesh.rotation.y = elapsed * 0.005;
  }
}
