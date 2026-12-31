import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Loads, caches, clones, and safely disposes 3D assets (GLB/glTF, textures, HDRIs).
 */
export class AssetManager {
  constructor() {
    this._gltfLoader = new GLTFLoader();
    this._textureLoader = new THREE.TextureLoader();
    this._rgbeLoader = new RGBELoader();

    this._gltfCache = new Map();
    this._textureCache = new Map();
    this._hdriCache = new Map();
  }

  async loadGLTF(url) {
    if (this._gltfCache.has(url)) {
      return this._gltfCache.get(url);
    }

    const gltf = await this._gltfLoader.loadAsync(url);
    this._gltfCache.set(url, gltf);
    return gltf;
  }

  async loadGLTFInstance(url) {
    const gltf = await this.loadGLTF(url);
    const clonedScene = cloneSkinned(gltf.scene);
    return {
      scene: clonedScene,
      animations: gltf.animations || []
    };
  }

  async loadTexture(url, { isColor = true, repeat = [1, 1] } = {}) {
    const key = `${url}|${isColor}|${repeat[0]}x${repeat[1]}`;
    if (this._textureCache.has(key)) {
      return this._textureCache.get(key);
    }

    const texture = await this._textureLoader.loadAsync(url);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    if (isColor) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }
    texture.anisotropy = 4;

    this._textureCache.set(key, texture);
    return texture;
  }

  async loadHDRI(url) {
    if (this._hdriCache.has(url)) {
      return this._hdriCache.get(url);
    }

    const texture = await this._rgbeLoader.loadAsync(url);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    this._hdriCache.set(url, texture);
    return texture;
  }

  /**
   * Check whether a local asset exists before invoking GLTF/RGBE loaders
   * to avoid noisy console errors when optional external packs are absent.
   */
  async exists(url) {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      return response.ok;
    } catch {
      return false;
    }
  }

  static disposeObjectTree(root) {
    if (!root) return;
    root.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of materials) {
          if (!mat) continue;
          for (const key of Object.keys(mat)) {
            const value = mat[key];
            if (value && value.isTexture && typeof value.dispose === 'function') {
              value.dispose();
            }
          }
          if (typeof mat.dispose === 'function') {
            mat.dispose();
          }
        }
      }
    });
  }

  dispose() {
    for (const gltf of this._gltfCache.values()) {
      AssetManager.disposeObjectTree(gltf.scene);
    }
    for (const tex of this._textureCache.values()) {
      tex.dispose();
    }
    for (const hdr of this._hdriCache.values()) {
      hdr.dispose();
    }
    this._gltfCache.clear();
    this._textureCache.clear();
    this._hdriCache.clear();
  }
}
