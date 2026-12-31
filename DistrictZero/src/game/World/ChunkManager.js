import { EVENTS } from '../Core/Config.js';
import { AssetManager } from '../Core/AssetManager.js';

/**
 * Manages spatial world chunks so additional districts can be streamed in Phase 4.
 * Phase 1 loads chunk (0, 0) via a registered builder callback.
 */
export class ChunkManager {
  constructor(scene, physicsWorld, eventBus) {
    this._scene = scene;
    this._physicsWorld = physicsWorld;
    this._eventBus = eventBus;
    this._chunks = new Map();
  }

  loadChunk(chunkId, buildFn) {
    if (this._chunks.has(chunkId)) {
      return this._chunks.get(chunkId);
    }

    const result = buildFn(this._scene, this._physicsWorld);
    this._chunks.set(chunkId, result);
    this._eventBus.emit(EVENTS.CHUNK_LOADED, { chunkId });
    return result;
  }

  unloadChunk(chunkId) {
    const chunk = this._chunks.get(chunkId);
    if (!chunk) return;

    if (chunk.group) {
      this._scene.remove(chunk.group);
      AssetManager.disposeObjectTree(chunk.group);
    }
    if (Array.isArray(chunk.bodies)) {
      for (const body of chunk.bodies) {
        this._physicsWorld.removeRigidBody(body);
      }
    }
    this._chunks.delete(chunkId);
    this._eventBus.emit(EVENTS.CHUNK_UNLOADED, { chunkId });
  }

  getLoadedChunkIds() {
    return [...this._chunks.keys()];
  }

  dispose() {
    for (const chunkId of [...this._chunks.keys()]) {
      this.unloadChunk(chunkId);
    }
  }
}
