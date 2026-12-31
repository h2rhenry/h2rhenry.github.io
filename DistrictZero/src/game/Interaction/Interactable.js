import * as THREE from 'three';

/**
 * Represents a world object the player can interact with via key `E`.
 */
export class Interactable {
  constructor(cfg, scene) {
    this.id = cfg.id;
    this.type = cfg.type;
    this.label = cfg.label;
    this.actionText = cfg.actionText || 'Tương tác';
    this.value = cfg.value || 0;
    this.active = true;
    this.toggled = false;
    this._scene = scene;

    const geo = this._createGeometry(cfg.type);
    const mat = new THREE.MeshStandardMaterial({
      color: cfg.color || '#f59e0b',
      emissive: cfg.color || '#f59e0b',
      emissiveIntensity: 0.28,
      roughness: 0.4,
      metalness: 0.25
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(...cfg.position);
    this.mesh.castShadow = true;
    this.mesh.userData.interactableId = this.id;
    this._baseY = cfg.position[1];
    this._time = Math.random() * 6;

    scene.add(this.mesh);
  }

  _createGeometry(type) {
    if (type === 'pickup_money') return new THREE.BoxGeometry(0.45, 0.2, 0.28);
    if (type === 'pickup_health') return new THREE.BoxGeometry(0.42, 0.3, 0.34);
    return new THREE.BoxGeometry(0.55, 0.85, 0.35);
  }

  setHighlighted(highlighted) {
    this.mesh.material.emissiveIntensity = highlighted ? 0.85 : 0.28;
  }

  update(dt) {
    if (!this.active) return;
    if (this.type.startsWith('pickup_')) {
      this._time += dt;
      this.mesh.rotation.y += dt * 1.4;
      this.mesh.position.y = this._baseY + Math.sin(this._time * 2.8) * 0.08;
    }
  }

  consume() {
    this.active = false;
    this.mesh.visible = false;
  }

  dispose() {
    this._scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
