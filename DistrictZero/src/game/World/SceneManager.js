import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ENGINE_CONFIG, GRAPHICS_PRESETS, EVENTS } from '../Core/Config.js';

/**
 * Configures WebGLRenderer, ACESFilmic color grading, atmospheric fog, HDRI/sky dome,
 * texel-snapped directional shadows, and Low/Medium/High graphics presets.
 * Subtle Bloom post-processing is enabled on High preset only to protect mid-range FPS.
 */
export class SceneManager {
  constructor(canvas, assetManager, eventBus = null) {
    this.canvas = canvas;
    this._assetManager = assetManager;
    this._eventBus = eventBus;

    this._presetOrder = ['low', 'medium', 'high'];
    let savedPreset = null;
    try { savedPreset = localStorage.getItem('district_zero_graphics_preset'); } catch {}
    this.currentPresetId = (savedPreset && GRAPHICS_PRESETS[savedPreset]) ? savedPreset : (ENGINE_CONFIG.defaultGraphicsPreset || 'medium');
    this._envRT = null;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#9ec4e6');
    this.scene.fog = new THREE.Fog('#c8dceb', 48, 165);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this._pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this._pmremGenerator.compileEquirectangularShader();

    this._sunOffset = new THREE.Vector3(42, 58, 26);
    this._setupLighting();
    this._setupSkyDome();

    this._composer = null;
    this._bloomPass = null;
    this._renderPass = null;

    this._applyPreset(this.currentPresetId, false);

    this._onResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._onResize);

    if (this._eventBus) {
      this._eventBus.on(EVENTS.GRAPHICS_CYCLE, () => this.cycleGraphicsPreset());
    }
  }

  _setupLighting() {
    this.hemiLight = new THREE.HemisphereLight('#c4e2ff', '#6c6356', 0.95);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff1d6', 2.55);
    this.sunLight.position.copy(this._sunOffset);
    this.sunLight.castShadow = true;

    const d = ENGINE_CONFIG.shadowFrustumSize;
    this.sunLight.shadow.mapSize.set(ENGINE_CONFIG.shadowMapSize, ENGINE_CONFIG.shadowMapSize);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 165;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.028;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  _setupSkyDome() {
    const skyGeo = new THREE.SphereGeometry(225, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#3471b0') },
        horizonColor: { value: new THREE.Color('#cfe2f2') },
        groundColor: { value: new THREE.Color('#8e9ca8') },
        sunDir: { value: this._sunOffset.clone().normalize() }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 groundColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPosition;
        void main() {
          vec3 dir = normalize(vWorldPosition);
          float h = dir.y;
          vec3 col = h >= 0.0
            ? mix(horizonColor, topColor, pow(h, 0.55))
            : mix(horizonColor, groundColor, clamp(-h * 4.0, 0.0, 1.0));
          float sunGlow = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.92, 0.78) * pow(sunGlow, 38.0) * 0.48;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);
  }

  cycleGraphicsPreset() {
    const idx = this._presetOrder.indexOf(this.currentPresetId);
    const nextId = this._presetOrder[(idx + 1) % this._presetOrder.length];
    this._applyPreset(nextId, true);
  }

  setGraphicsPreset(presetId, emit = true) {
    if (!GRAPHICS_PRESETS[presetId]) return;
    this._applyPreset(presetId, emit);
  }

  getRenderStats() {
    const info = this.renderer?.info;
    if (!info) return null;
    return {
      drawCalls: info.render?.calls ?? 0,
      triangles: info.render?.triangles ?? 0,
      geometries: info.memory?.geometries ?? 0,
      textures: info.memory?.textures ?? 0
    };
  }

  _applyPreset(presetId, emit = true) {
    const preset = GRAPHICS_PRESETS[presetId] || GRAPHICS_PRESETS.medium;
    this.currentPresetId = preset.id;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }

    this.scene.fog.far = preset.fogFar;
    this._useBloom = preset.enableBloom;
    try { localStorage.setItem('district_zero_graphics_preset', preset.id); } catch {}

    if (emit && this._eventBus) {
      this._eventBus.emit(EVENTS.GRAPHICS_CHANGED, { id: preset.id, label: preset.label });
    }
  }

  _ensureComposer(camera) {
    if (this._composer) {
      this._renderPass.camera = camera;
      return;
    }
    this._composer = new EffectComposer(this.renderer);
    this._renderPass = new RenderPass(this.scene, camera);
    this._bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.18, // subtle bloom strength
      0.35, // radius
      0.92  // high threshold so only bright muzzle/lamps glow
    );
    const outputPass = new OutputPass();
    this._composer.addPass(this._renderPass);
    this._composer.addPass(this._bloomPass);
    this._composer.addPass(outputPass);
  }

  async loadEnvironmentHDRI() {
    const exists = await this._assetManager.exists(ENGINE_CONFIG.hdriPath);
    if (!exists) return false;

    try {
      const hdr = await this._assetManager.loadHDRI(ENGINE_CONFIG.hdriPath);
      const envRT = this._pmremGenerator.fromEquirectangular(hdr);
      hdr.dispose?.();
      if (this._envRT) this._envRT.dispose();
      this._envRT = envRT;
      this.scene.environment = envRT.texture;
      this.scene.environmentIntensity = 0.78;
      return true;
    } catch {
      return false;
    }
  }

  updateShadowTarget(targetPos) {
    const preset = GRAPHICS_PRESETS[this.currentPresetId] || GRAPHICS_PRESETS.medium;
    const frustumWidth = ENGINE_CONFIG.shadowFrustumSize * 2;
    const worldUnitsPerTexel = frustumWidth / preset.shadowMapSize;

    const snappedX = Math.floor(targetPos.x / worldUnitsPerTexel) * worldUnitsPerTexel;
    const snappedZ = Math.floor(targetPos.z / worldUnitsPerTexel) * worldUnitsPerTexel;

    this.sunLight.target.position.set(snappedX, 0, snappedZ);
    this.sunLight.position.set(
      snappedX + this._sunOffset.x,
      this._sunOffset.y,
      snappedZ + this._sunOffset.z
    );
    this.sunLight.target.updateMatrixWorld();

    if (this.skyDome) {
      this.skyDome.position.set(targetPos.x, 0, targetPos.z);
    }
  }

  render(camera) {
    if (this._useBloom) {
      this._ensureComposer(camera);
      this._composer.render();
    } else {
      this.renderer.render(this.scene, camera);
    }
  }

  _handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const preset = GRAPHICS_PRESETS[this.currentPresetId] || GRAPHICS_PRESETS.medium;
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    if (this._composer) {
      this._composer.setSize(w, h);
    }
    if (this._bloomPass) {
      this._bloomPass.setSize(w, h);
    }
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    if (this._envRT) { this._envRT.dispose(); this._envRT = null; }
    this._pmremGenerator.dispose();
    this._composer?.dispose();
    if (this.skyDome) {
      this.skyDome.geometry.dispose();
      this.skyDome.material.dispose();
    }
    this.renderer.dispose();
  }
}
