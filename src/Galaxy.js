import * as THREE from "three";

/**
 * A procedurally generated spiral galaxy made of GPU-animated points.
 * Each star is placed along a logarithmic spiral arm with scattered noise,
 * then rotated in the vertex shader with differential (faster-inner) spin.
 */

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uSpin;
  uniform float uPixelRatio;

  attribute float aScale;
  attribute vec3 aColor;
  attribute float aSeed;

  varying vec3 vColor;
  varying float vSeed;

  void main() {
    vec4 modelPosition = modelMatrix * vec4(position, 1.0);

    // --- Differential rotation: inner stars orbit faster ---
    float distanceToCenter = length(modelPosition.xz);
    float angle = atan(modelPosition.x, modelPosition.z);
    float angleOffset = (1.0 / (distanceToCenter + 0.4)) * uTime * uSpin;
    angle += angleOffset;
    modelPosition.x = sin(angle) * distanceToCenter;
    modelPosition.z = cos(angle) * distanceToCenter;

    // gentle vertical breathing so the disc feels alive
    modelPosition.y += sin(uTime * 0.4 + aSeed * 6.2831) * 0.04 * (distanceToCenter + 0.5);

    vec4 viewPosition = viewMatrix * modelPosition;
    gl_Position = projectionMatrix * viewPosition;

    // perspective size attenuation
    gl_PointSize = uSize * aScale * uPixelRatio;
    gl_PointSize *= (1.0 / -viewPosition.z);

    vColor = aColor;
    vSeed = aSeed;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec3 vColor;
  varying float vSeed;

  void main() {
    // soft radial glow disc
    float d = distance(gl_PointCoord, vec2(0.5));
    float glow = 1.0 - smoothstep(0.0, 0.5, d);
    glow = pow(glow, 2.2);

    // subtle twinkle per-star
    float twinkle = 0.7 + 0.3 * sin(uTime * 2.0 + vSeed * 30.0);

    vec3 color = vColor * glow * twinkle;
    gl_FragColor = vec4(color, glow);
  }
`;

export class Galaxy {
  constructor(params = {}) {
    this.params = Object.assign(
      {
        count: 200000,
        radius: 9,
        branches: 5,
        spin: 0.85,
        randomness: 0.45,
        randomnessPower: 2.6,
        insideColor: "#ffcf8f",
        outsideColor: "#4b6bff",
        size: 26,
      },
      params
    );

    this.points = null;
    this.geometry = null;
    this.material = null;
    this.group = new THREE.Group();

    this._build();
  }

  _build() {
    const p = this.params;

    this.geometry = new THREE.BufferGeometry();

    const positions = new Float32Array(p.count * 3);
    const colors = new Float32Array(p.count * 3);
    const scales = new Float32Array(p.count);
    const seeds = new Float32Array(p.count);

    const inside = new THREE.Color(p.insideColor);
    const outside = new THREE.Color(p.outsideColor);

    for (let i = 0; i < p.count; i++) {
      const i3 = i * 3;

      // distance from the core, biased toward the center for a bright nucleus
      const radius = Math.pow(Math.random(), 1.6) * p.radius;
      const branchAngle = ((i % p.branches) / p.branches) * Math.PI * 2;
      const spinAngle = radius * p.spin;

      // scatter, stronger toward the outer disc, flattened vertically
      const rp = p.randomnessPower;
      const rand = () =>
        Math.pow(Math.random(), rp) * (Math.random() < 0.5 ? 1 : -1);

      const randomX = rand() * p.randomness * radius;
      const randomY = rand() * p.randomness * radius * 0.35;
      const randomZ = rand() * p.randomness * radius;

      positions[i3] = Math.cos(branchAngle + spinAngle) * radius + randomX;
      positions[i3 + 1] = randomY;
      positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * radius + randomZ;

      // color: hot core -> cool rim, with a warm highlight band
      const mixed = inside.clone().lerp(outside, radius / p.radius);
      // brighten the very core
      const coreBoost = Math.max(0, 1.0 - radius / (p.radius * 0.25));
      mixed.r += coreBoost * 0.4;
      mixed.g += coreBoost * 0.3;

      colors[i3] = mixed.r;
      colors[i3 + 1] = mixed.g;
      colors[i3 + 2] = mixed.b;

      scales[i] = 0.4 + Math.random() * Math.random() * 2.2;
      seeds[i] = Math.random();
    }

    this.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    this.geometry.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
    this.geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: p.size },
        uSpin: { value: 0.18 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.group.add(this.points);

    // a bright volumetric-ish core sprite for extra punch
    this._addCoreGlow();
  }

  _addCoreGlow() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(255, 240, 220, 0.95)");
    g.addColorStop(0.2, "rgba(255, 200, 140, 0.55)");
    g.addColorStop(0.5, "rgba(255, 150, 90, 0.18)");
    g.addColorStop(1, "rgba(255, 120, 60, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.core = new THREE.Sprite(mat);
    this.core.scale.set(6, 6, 1);
    this.group.add(this.core);
  }

  update(elapsed) {
    this.material.uniforms.uTime.value = elapsed;
    // slow majestic tilt-spin of the whole disc
    this.group.rotation.y = elapsed * 0.02;
    if (this.core) {
      const pulse = 5.6 + Math.sin(elapsed * 0.8) * 0.5;
      this.core.scale.set(pulse, pulse, 1);
    }
  }

  setSpin(v) {
    this.material.uniforms.uSpin.value = v;
  }
  setSize(v) {
    this.material.uniforms.uSize.value = v;
  }
}
