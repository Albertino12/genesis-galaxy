import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import GUI from "lil-gui";

import { Galaxy } from "./Galaxy.js";
import { Nebula } from "./Nebula.js";
import { Starfield } from "./Starfield.js";

class Experience {
  constructor() {
    this.canvas = document.getElementById("scene");
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.sizes = { width: window.innerWidth, height: window.innerHeight };
    this.pointer = new THREE.Vector2(0, 0);
    this.pointerTarget = new THREE.Vector2(0, 0);
    this.parallaxOffset = new THREE.Vector3();

    this._initRenderer();
    this._initScene();
    this._initCamera();
    this._initControls();
    this._initWorld();
    this._initPostFX();
    this._initGUI();
    this._initEvents();
    this._initUI();

    this._tick();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(this.sizes.width, this.sizes.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2("#04030f", 0.012);
  }

  _initCamera() {
    this.camera = new THREE.PerspectiveCamera(
      55,
      this.sizes.width / this.sizes.height,
      0.1,
      400
    );
    // cinematic opening position: high and far, eases in later
    this.camera.position.set(0, 18, 26);
    this.scene.add(this.camera);
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.35;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 60;
    this.controls.maxPolarAngle = Math.PI * 0.92;
    this.controls.enablePan = false;
  }

  _initWorld() {
    this.nebula = new Nebula();
    this.scene.add(this.nebula.mesh);

    this.starfield = new Starfield(4800);
    this.scene.add(this.starfield.points);

    this.galaxy = new Galaxy();
    this.galaxy.group.rotation.x = 0.18;
    this.scene.add(this.galaxy.group);
  }

  _initPostFX() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.setSize(this.sizes.width, this.sizes.height);

    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(this.sizes.width, this.sizes.height),
      0.85, // strength
      0.6, // radius
      0.04 // threshold
    );
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  _initGUI() {
    this.gui = new GUI({ title: "Genesis · controls" });
    this.gui.close();

    const galaxyFolder = this.gui.addFolder("Galaxy");
    galaxyFolder
      .add(this.galaxy.material.uniforms.uSpin, "value", 0, 0.6, 0.01)
      .name("spin speed");
    galaxyFolder
      .add(this.galaxy.material.uniforms.uSize, "value", 5, 60, 1)
      .name("star size");

    const fxFolder = this.gui.addFolder("Bloom");
    fxFolder.add(this.bloom, "strength", 0, 2, 0.01).name("strength");
    fxFolder.add(this.bloom, "radius", 0, 1.5, 0.01).name("radius");
    fxFolder.add(this.bloom, "threshold", 0, 0.6, 0.01).name("threshold");

    const camFolder = this.gui.addFolder("Camera");
    camFolder.add(this.controls, "autoRotate").name("auto-orbit");
    camFolder.add(this.controls, "autoRotateSpeed", 0, 2, 0.05).name("orbit speed");

    // colors
    const colors = {
      nebula: "#7a2b6b",
      mid: "#1a0b3d",
    };
    const colFolder = this.gui.addFolder("Nebula");
    colFolder.addColor(colors, "nebula").name("highlight").onChange((v) =>
      this.nebula.material.uniforms.uColorC.value.set(v)
    );
    colFolder.addColor(colors, "mid").name("clouds").onChange((v) =>
      this.nebula.material.uniforms.uColorB.value.set(v)
    );

    // hidden until the user enters
    this.gui.hide();
  }

  _initEvents() {
    window.addEventListener("resize", () => this._onResize());

    window.addEventListener("pointermove", (e) => {
      this.pointerTarget.x = (e.clientX / this.sizes.width) * 2 - 1;
      this.pointerTarget.y = -(e.clientY / this.sizes.height) * 2 + 1;
    });

    window.addEventListener("keydown", (e) => {
      if (e.key.toLowerCase() === "h") {
        this.gui._hidden ? this.gui.show() : this.gui.hide();
      }
    });
  }

  _onResize() {
    this.sizes.width = window.innerWidth;
    this.sizes.height = window.innerHeight;

    this.camera.aspect = this.sizes.width / this.sizes.height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(this.sizes.width, this.sizes.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.setSize(this.sizes.width, this.sizes.height);

    const pr = Math.min(window.devicePixelRatio, 2);
    this.galaxy.material.uniforms.uPixelRatio.value = pr;
    this.starfield.material.uniforms.uPixelRatio.value = pr;
  }

  /* ---------------- UI / intro flow ---------------- */
  _initUI() {
    this.loader = document.getElementById("loader");
    this.loaderPct = document.querySelector(".loader__pct");
    this.intro = document.getElementById("intro");
    this.hud = document.getElementById("hud");
    this.enterBtn = document.getElementById("enter");

    this.hasEntered = false;

    // simulate the heavy "forging" with a smooth progress sweep
    let pct = 0;
    const sweep = setInterval(() => {
      pct = Math.min(100, pct + Math.random() * 12);
      this.loaderPct.textContent = `${Math.floor(pct)}%`;
      if (pct >= 100) {
        clearInterval(sweep);
        setTimeout(() => this._revealIntro(), 350);
      }
    }, 120);

    this.enterBtn.addEventListener("click", () => this._enter());
  }

  _revealIntro() {
    this.loader.classList.add("is-done");
    this.intro.classList.remove("hidden");
    requestAnimationFrame(() => this.intro.classList.add("is-visible"));
  }

  _enter() {
    if (this.hasEntered) return;
    this.hasEntered = true;

    this.intro.classList.add("is-leaving");
    this.hud.classList.remove("hidden");
    requestAnimationFrame(() => this.hud.classList.add("is-visible"));
    this.gui.show();

    // cinematic camera dive toward the disc
    this._flyTo = { active: true, t: 0 };
  }

  _updateCameraIntro(dt) {
    if (!this._flyTo || !this._flyTo.active) return;
    this._flyTo.t = Math.min(1, this._flyTo.t + dt * 0.28);
    const e = this._easeInOut(this._flyTo.t);
    // ease from far/high to a closer cinematic angle
    const startR = 32;
    const endR = 15;
    const r = startR + (endR - startR) * e;
    const y = 18 + (6.5 - 18) * e;
    const a = this.controls.getAzimuthalAngle();
    this.camera.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    if (this._flyTo.t >= 1) this._flyTo.active = false;
  }

  _easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  /* ---------------- render loop ---------------- */
  _tick() {
    const dt = this.clock.getDelta();
    this.elapsed += dt;
    const elapsed = this.elapsed;

    // smooth pointer for parallax
    this.pointer.x += (this.pointerTarget.x - this.pointer.x) * 0.04;
    this.pointer.y += (this.pointerTarget.y - this.pointer.y) * 0.04;

    this.galaxy.update(elapsed);
    this.nebula.update(elapsed);
    this.starfield.update(elapsed);

    // Restore the clean (controls-owned) position before letting OrbitControls
    // recompute, so our parallax nudge never accumulates or fights damping.
    this.camera.position.sub(this.parallaxOffset);

    this._updateCameraIntro(dt);

    this.controls.update();

    // Re-apply a subtle parallax in the camera's own view plane.
    const offset = new THREE.Vector3(
      this.pointer.x * 0.7,
      this.pointer.y * 0.5,
      0
    ).applyQuaternion(this.camera.quaternion);
    this.camera.position.add(offset);
    this.parallaxOffset.copy(offset);

    this.composer.render();

    requestAnimationFrame(() => this._tick());
  }
}

// boot once the DOM is ready
window.addEventListener("DOMContentLoaded", () => new Experience());
