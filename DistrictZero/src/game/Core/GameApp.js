import { EVENTS } from './Config.js';
import { EventBus } from './EventBus.js';
import { Engine } from './Engine.js';
import { InputManager } from './InputManager.js';
import { AssetManager } from './AssetManager.js';
import { PhysicsWorld } from '../Physics/PhysicsWorld.js';
import { CollisionManager } from '../Physics/CollisionManager.js';
import { CollisionDebugRenderer } from '../Physics/CollisionDebugRenderer.js';
import { SceneManager } from '../World/SceneManager.js';
import { ChunkManager } from '../World/ChunkManager.js';
import { buildCityWorld } from '../World/CityBuilder.js';
import { buildInteriors } from '../World/InteriorBuilder.js';
import { DistrictManager } from '../World/DistrictManager.js';
import { WorldStreaming } from '../World/WorldStreaming.js';
import { PlayerController } from '../Player/PlayerController.js';
import { ThirdPersonCamera } from '../Player/ThirdPersonCamera.js';
import { AudioManager } from '../Audio/AudioManager.js';
import { AmbientAudio } from '../Audio/AmbientAudio.js';
import { NPCManager } from '../NPC/NPCManager.js';
import { DamageManager } from '../Combat/DamageManager.js';
import { CombatSystem } from '../Combat/CombatSystem.js';
import { ExplosionManager } from '../Combat/ExplosionManager.js';
import { DestructionManager } from '../Destruction/DestructionManager.js';
import { WeaponManager } from '../Weapons/WeaponManager.js';
import { VehicleManager } from '../Vehicles/VehicleManager.js';
import { VehicleImpactSystem } from '../Vehicles/VehicleImpactSystem.js';
import { InteractionSystem } from '../Interaction/InteractionSystem.js';
import { MissionManager } from '../Missions/MissionManager.js';
import { TimeManager } from '../Environment/TimeManager.js';
import { WeatherManager } from '../Environment/WeatherManager.js';
import { StreetLightManager } from '../Environment/StreetLightManager.js';
import { InventoryManager } from '../Inventory/InventoryManager.js';
import { CityServicesManager } from '../Economy/CityServicesManager.js';
import { WantedSystem } from '../City/WantedSystem.js';
import { WorldEventsManager } from '../City/WorldEventsManager.js';
import { SaveManager } from '../Save/SaveManager.js';
import { HUD } from '../UI/HUD.js';
import { MissionHUD } from '../UI/MissionHUD.js';
import { VehicleHUD } from '../UI/VehicleHUD.js';
import { DebugOverlay } from '../UI/DebugOverlay.js';
import { ADSOverlay } from '../UI/ADSOverlay.js';
import { DamageIndicator } from '../UI/DamageIndicator.js';
import { VehicleDamageUI } from '../UI/VehicleDamageUI.js';
import { InventoryUI } from '../UI/InventoryUI.js';
import { AmbientNPCSpawner } from '../NPC/AmbientNPCSpawner.js';
import { DialogueManager } from '../Dialogue/DialogueManager.js';
import { DialogueUI } from '../UI/DialogueUI.js';
import { OpenWorldActivities } from '../Activities/OpenWorldActivities.js';
import { ProgressionManager } from '../Progression/ProgressionManager.js';
import { MinimapHUD } from '../UI/MinimapHUD.js';
import { WorldMapUI } from '../UI/WorldMapUI.js';
import { ExplorationManager } from '../Activities/ExplorationManager.js';
import { ShopGarageUI } from '../UI/ShopGarageUI.js';
import { SettingsUI } from '../UI/SettingsUI.js';
import { CreditsUI } from '../UI/CreditsUI.js';

import playerConfig from '../../data/playerConfig.json';
import cameraConfig from '../../data/cameraConfig.json';
import cityLayout from '../../data/world/cityLayout.json';

/**
 * Top-level composition root connecting all Phase 1–4.7 & Phase 5 subsystems.
 */
export class GameApp {
  constructor(canvas) {
    this.canvas = canvas;
    this.eventBus = new EventBus();
    this.assetManager = new AssetManager();
    this.physicsWorld = new PhysicsWorld();
    this.collisionManager = null;
    this.collisionDebug = null;
    this.audioManager = new AudioManager();
    this.ambientAudio = new AmbientAudio();
    this.inputManager = new InputManager(canvas, this.eventBus);
    this.sceneManager = new SceneManager(canvas, this.assetManager, this.eventBus);
    this.chunkManager = new ChunkManager(
      this.sceneManager.scene,
      this.physicsWorld,
      this.eventBus
    );
    this.districtManager = new DistrictManager(cityLayout, this.eventBus);
    this.saveManager = new SaveManager();
    this.inventoryManager = new InventoryManager(this.eventBus);
    this.wantedSystem = new WantedSystem(this.eventBus);

    this.hud = new HUD(this.eventBus);
    this.missionHUD = new MissionHUD(this.eventBus);
    this.vehicleHUD = new VehicleHUD(this.eventBus);
    this.debugOverlay = new DebugOverlay();
    this.adsOverlay = new ADSOverlay();
    this.damageIndicator = new DamageIndicator();
    this.vehicleDamageUI = new VehicleDamageUI();
    this.inventoryUI = new InventoryUI(this.inventoryManager, this.eventBus);
    this.dialogueUI = new DialogueUI();
    this.dialogueManager = new DialogueManager(this.eventBus, this.dialogueUI);
    this.progressionManager = new ProgressionManager(this.eventBus);
    this.minimapHUD = new MinimapHUD();
    this.worldMapUI = new WorldMapUI();
    this.ambientSpawner = null;
    this.openWorldActivities = null;
    this.explorationManager = null;
    this.shopGarageUI = null;
    this.settingsUI = null;
    this.creditsUI = null;
    this._onKeySettings = null;

    this.cityData = null;
    this.interiorsSystem = null;
    this.worldStreaming = null;
    this.player = null;
    this.cameraRig = null;
    this.vehicleManager = null;
    this.vehicleImpact = null;
    this.npcManager = null;
    this.damageManager = null;
    this.combatSystem = null;
    this.explosionManager = null;
    this.destructionManager = null;
    this.weaponManager = null;
    this.interactionSystem = null;
    this.missionManager = null;
    this.cityServices = null;
    this.worldEvents = null;
    this.timeManager = null;
    this.weatherManager = null;
    this.streetLightManager = null;
    this.engine = null;
  }

  async init() {
    this.debugOverlay.setLoadingMessage('Đang khởi tạo Rapier Physics & Collision…');
    await this.physicsWorld.init(-playerConfig.gravity);
    this.collisionManager = new CollisionManager(this.physicsWorld);
    this.collisionDebug = new CollisionDebugRenderer(this.sceneManager.scene);

    this.debugOverlay.setLoadingMessage('Đang dựng thành phố, nội thất & vật thể phá hủy…');
    await this.sceneManager.loadEnvironmentHDRI();

    this.cityData = this.chunkManager.loadChunk(cityLayout.id, (scene, physics) =>
      buildCityWorld(cityLayout, scene, physics)
    );
    this.interiorsSystem = buildInteriors(
      this.sceneManager.scene,
      this.physicsWorld,
      this.cityData.bodies
    );
    this.worldStreaming = new WorldStreaming(this.cityData.districtGroups);

    this.player = new PlayerController(
      playerConfig,
      this.sceneManager.scene,
      this.physicsWorld,
      this.assetManager,
      this.eventBus
    );
    await this.player.init();

    this.cameraRig = new ThirdPersonCamera(cameraConfig, this.physicsWorld);

    this.debugOverlay.setLoadingMessage('Đang khởi tạo xe, NPC bảo vệ, phá hủy & dịch vụ…');
    this.streetLightManager = new StreetLightManager(
      this.sceneManager.scene,
      this.cityData.streetLightPositions || []
    );
    this.destructionManager = new DestructionManager(
      this.sceneManager.scene,
      this.eventBus,
      this.audioManager
    );
    this._registerBreakables();

    this.vehicleManager = new VehicleManager(
      this.sceneManager.scene,
      this.physicsWorld,
      this.cameraRig.camera,
      this.eventBus,
      this.collisionManager
    );
    this.npcManager = new NPCManager(
      this.sceneManager.scene,
      this.eventBus,
      this.collisionManager,
      this.physicsWorld
    );
    this.damageManager = new DamageManager(
      this.eventBus,
      this.npcManager,
      this.vehicleManager,
      this.player
    );
    this.npcManager.setDamageManager(this.damageManager);

    this.vehicleImpact = new VehicleImpactSystem(this.damageManager);
    this.explosionManager = new ExplosionManager(
      this.sceneManager.scene,
      this.eventBus,
      this.audioManager
    );
    this.explosionManager.bindSystems({
      damageManager: this.damageManager,
      destructionManager: this.destructionManager,
      npcManager: this.npcManager,
      vehicleManager: this.vehicleManager,
      player: this.player,
      cameraRig: this.cameraRig
    });
    this.vehicleManager.setExplosionManager(this.explosionManager);

    this.combatSystem = new CombatSystem(
      this.sceneManager.scene,
      this.eventBus,
      this.audioManager,
      this.npcManager,
      this.cityData.rangeTargets,
      this.damageManager
    );
    this.combatSystem.setDestructionManager(this.destructionManager);

    this.weaponManager = new WeaponManager(
      this.sceneManager.scene,
      this.cameraRig,
      this.eventBus,
      this.audioManager,
      this.combatSystem
    );
    this.interactionSystem = new InteractionSystem(
      this.sceneManager.scene,
      this.eventBus,
      this.audioManager,
      this.player,
      this.npcManager,
      this.vehicleManager
    );
    this.missionManager = new MissionManager(
      this.sceneManager.scene,
      this.eventBus,
      this.player,
      this.audioManager,
      this.interactionSystem
    );
    this.missionManager.bindPhase6({
      progressionManager: this.progressionManager,
      inventoryManager: this.inventoryManager
    });
    this.ambientSpawner = new AmbientNPCSpawner(
      this.sceneManager.scene,
      this.collisionManager,
      this.physicsWorld
    );
    this.openWorldActivities = new OpenWorldActivities(
      this.eventBus,
      this.player,
      this.progressionManager,
      this.inventoryManager
    );
    this.explorationManager = new ExplorationManager(
      this.sceneManager.scene,
      this.eventBus,
      this.player,
      this.progressionManager,
      this.inventoryManager
    );

    this.inventoryManager.bindContext({
      player: this.player,
      vehicleManager: this.vehicleManager
    });
    this.cityServices = new CityServicesManager(
      this.eventBus,
      this.player,
      this.vehicleManager,
      this.inventoryManager
    );
    this.shopGarageUI = new ShopGarageUI(
      this.eventBus,
      this.player,
      this.inventoryManager,
      this.vehicleManager
    );
    this.settingsUI = new SettingsUI(this.sceneManager, this.audioManager, this.ambientAudio);
    this.creditsUI = new CreditsUI();
    this._onKeySettings = (e) => {
      if (e.code === 'KeyO' && !e.repeat) this.settingsUI?.toggle();
    };
    window.addEventListener('keydown', this._onKeySettings);
    this.worldEvents = new WorldEventsManager(
      this.eventBus,
      this.inventoryManager,
      this.player
    );

    this.timeManager = new TimeManager(
      this.sceneManager,
      this.cityData.lampMat,
      this.eventBus
    );
    this.weatherManager = new WeatherManager(
      this.sceneManager.scene,
      this.cityData.roadMat,
      this.eventBus
    );

    this._bindEvents();

    this.engine = new Engine({
      onFixedUpdate: (dt) => this._fixedUpdate(dt),
      onUpdate: (dt) => this._update(dt),
      onRender: () => this._render()
    });
    this.engine.start();

    const startPlay = () => {
      this.audioManager.unlock();
      this.ambientAudio.start();
      this.inputManager.requestPointerLock();
    };
    this.debugOverlay.setReady(startPlay);
    const btnContinue = document.getElementById('btn-continue');
    if (btnContinue) {
      btnContinue.disabled = !this.saveManager.hasSave();
      btnContinue.addEventListener('click', () => {
        this._loadGameState();
        startPlay();
      });
    }
    document.getElementById('btn-menu-settings')?.addEventListener('click', () => {
      this.settingsUI?.open();
    });
    document.getElementById('btn-menu-credits')?.addEventListener('click', () => {
      this.creditsUI?.open();
    });
    this.canvas.addEventListener('click', () => {
      if (!this.inputManager.isLocked && !this.inventoryUI.isOpen && !this.worldMapUI.isOpen && !this.dialogueUI.isOpen && !this.shopGarageUI?.isOpen && !this.settingsUI?.isOpen && !this.creditsUI?.isOpen) {
        this.audioManager.unlock();
        this.ambientAudio.start();
        this.inputManager.requestPointerLock();
      }
    });
  }

  _registerBreakables() {
    // Phase 4.7 breakable street lights linked directly to StreetLightManager
    for (const sl of this.cityData.streetlightDefs || []) {
      this.destructionManager.register({
        id: sl.id,
        type: 'streetlight',
        object3D: sl.group,
        colliderBody: sl.body,
        onBreak: () => {
          sl.headMat.emissiveIntensity = 0;
          sl.headMat.color.set('#334155');
          this.streetLightManager.setLampDestroyed(sl.id, true);
        },
        onRestore: () => {
          sl.headMat.color.set('#fff6d6');
          sl.headMat.emissiveIntensity = this.timeManager?.isNight ? 2.6 : 0.2;
          this.streetLightManager.setLampDestroyed(sl.id, false);
        }
      });
    }

    // Phase 5.1 urban breakable props (trash bins, wooden boxes, road signs, glass, store decor)
    for (const b of this.cityData.breakableDefs || []) {
      this.destructionManager.register({
        id: b.id,
        type: b.type,
        object3D: b.group,
        colliderBody: b.body
      });
    }
  }

  _bindEvents() {
    this.eventBus.on(EVENTS.POINTER_LOCK_CHANGED, ({ locked }) => {
      this.debugOverlay.setPointerLocked(locked);
      this.hud.setPointerLocked(locked);
      if (!locked) {
        this.adsOverlay.update(false, null);
      }
    });
    this.eventBus.on(EVENTS.CAMERA_MODE_TOGGLE, () => {
      if (!this.vehicleManager.activeVehicle) {
        this.cameraRig?.toggleMode();
      }
    });
    this.eventBus.on(EVENTS.DEBUG_TOGGLE, () => {
      this.debugOverlay.toggleDebug();
    });
    this.eventBus.on(EVENTS.COLLISION_DEBUG_TOGGLE, () => {
      const on = this.collisionDebug.toggle();
      this.hud.showToast(on ? 'Collision Debug: BẬT (B)' : 'Collision Debug: TẮT');
    });
    this.eventBus.on(EVENTS.INVENTORY_TOGGLE, () => {
      this.inventoryUI.toggle();
    });
    this.eventBus.on(EVENTS.MAP_TOGGLE, () => {
      this.worldMapUI.toggle();
    });
    this.eventBus.on(EVENTS.NPC_TALKED, ({ npcId }) => {
      const npc = this.npcManager.getNPCById(npcId);
      if (npc) {
        this.dialogueManager.startForNpc(npcId, npc.name, npc.dialogue);
      }
    });
    this.eventBus.on(EVENTS.INTERACT_REQUEST, () => {
      // Phase 5: try interior door or nearby city service first when pressing E
      const door = this.interiorsSystem?.toggleNearestDoor(this.player.position);
      if (door) {
        this.hud.showToast(door.open ? `Đã mở cửa ${door.name}` : `Đã đóng cửa ${door.name}`);
        return;
      }
      // Phase 8.7: rest/heal/save bed at the back of Residential House (interior_house)
      const distBed = Math.hypot(this.player.position.x - (-24), this.player.position.z - (-22));
      if (distBed <= 2.6) {
        this.player.heal(this.player.maxHealth);
        this._saveGameState(true);
        this.hud.showToast('Đã nghỉ ngơi, hồi đầy HP và lưu game.');
        return;
      }
      const svc = this.cityServices?.findNearby(this.player.position);
      if (svc) {
        if (svc.kind === 'store') {
          this.shopGarageUI?.open('shop');
        } else if (svc.kind === 'garage') {
          this.shopGarageUI?.open('garage');
        } else {
          this.cityServices.useService(svc);
        }
      }
    });
    this.eventBus.on(EVENTS.WEATHER_CHANGED, ({ weather }) => {
      this.ambientAudio.setWeather(weather);
    });
    this.eventBus.on(EVENTS.ADS_CHANGED, ({ active, weaponId }) => {
      this.adsOverlay.update(active, weaponId || this.weaponManager?.activeSlotId);
      if (this.hud?.crosshair) {
        this.hud.crosshair.setActive(!active && this.inputManager.isLocked && !this.vehicleManager.activeVehicle);
      }
    });
    this.eventBus.on(EVENTS.PLAYER_DAMAGED, ({ amount }) => {
      this.damageIndicator.triggerDamage(Math.min(0.8, 0.35 + amount * 0.03));
    });
    this.eventBus.on(EVENTS.WEAPON_HIT, ({ isHeadshot, killed, damage }) => {
      if (isHeadshot) {
        this.damageIndicator.showHitLabel(`HEADSHOT! -${damage}`, true);
      } else if (killed) {
        this.damageIndicator.showHitLabel('HẠ GỤC', false);
      }
    });
    this.eventBus.on(EVENTS.COMBAT_GUNFIRE_ALERT, () => {
      this.wantedSystem.addHeat(10);
    });
    this.eventBus.on('combat:explosion', () => {
      this.wantedSystem.addHeat(28);
    });
    this.eventBus.on('world:objectDestroyed', ({ type }) => {
      this.wantedSystem.addHeat(type === 'streetlight' ? 8 : 5);
    });
    this.eventBus.on(EVENTS.MISSION_STARTED, ({ title }) => {
      this.hud.showToast(`Nhiệm vụ mới: ${title}`);
    });
    this.eventBus.on(EVENTS.MISSION_COMPLETED, ({ id, title, rewardMoney }) => {
      if (id === 'm6_district_truth') {
        this.hud.showToast(`Hoàn thành chiến dịch District Zero! (+$${rewardMoney})`);
        this.creditsUI?.open();
      } else {
        this.hud.showToast(`Hoàn thành "${title}" (+$${rewardMoney})`);
      }
      this._saveGameState(true);
    });
    this.eventBus.on(EVENTS.SAVE_GAME, () => this._saveGameState(false));
    this.eventBus.on(EVENTS.LOAD_GAME, () => this._loadGameState());
  }

  _saveGameState(isAuto = false) {
    const res = this.saveManager.save({
      player: {
        position: [this.player.position.x, this.player.position.y, this.player.position.z],
        health: this.player.health,
        money: this.player.money
      },
      timeHour: this.timeManager.hour,
      vehicles: this.vehicleManager.serializeState(),
      inventory: this.inventoryManager.serialize(),
      brokenObjectIds: this.destructionManager.serializeBrokenIds(),
      missions: this.missionManager?.serialize?.() || null,
      progression: this.progressionManager?.serialize?.() || null,
      completedActivities: this.openWorldActivities?.serialize?.() || [],
      discoveredSecrets: this.explorationManager?.serialize?.() || []
    });
    if (res.ok) {
      this.hud.showToast(isAuto ? 'Đã tự động lưu tiến trình.' : 'Đã lưu game (K).');
    } else {
      this.hud.showToast(`Lỗi lưu game: ${res.error}`);
    }
  }

  _loadGameState() {
    const res = this.saveManager.load();
    if (!res.ok) {
      this.hud.showToast(res.error);
      return;
    }
    const { data } = res;
    if (data.player) {
      if (Array.isArray(data.player.position) && data.player.position.length === 3) {
        this.player.teleportTo({
          x: data.player.position[0],
          y: Math.max(0.25, data.player.position[1]),
          z: data.player.position[2]
        });
      }
      if (typeof data.player.health === 'number') this.player.health = data.player.health;
      if (typeof data.player.money === 'number') this.player.money = data.player.money;
      this.player._emitStats?.();
    }
    if (typeof data.timeHour === 'number') {
      this.timeManager.setHour(data.timeHour);
    }
    if (Array.isArray(data.vehicles)) {
      this.vehicleManager.restoreState(data.vehicles);
    }
    if (data.inventory) {
      this.inventoryManager.restore(data.inventory);
    }
    if (Array.isArray(data.brokenObjectIds)) {
      this.destructionManager.restoreBrokenIds(data.brokenObjectIds);
    }
    if (data.progression) {
      this.progressionManager.restore(data.progression);
    }
    if (data.missions) {
      this.missionManager.restore(data.missions);
    }
    if (Array.isArray(data.completedActivities)) {
      this.openWorldActivities?.restore(data.completedActivities);
    }
    if (Array.isArray(data.discoveredSecrets)) {
      this.explorationManager?.restore(data.discoveredSecrets);
    }
    this.hud.showToast(res.migrated ? 'Đã tải & nâng cấp bản lưu cũ (L).' : 'Đã tải bản lưu (L).');
  }

  _applyStandOnVehicleDelta() {
    if (this.vehicleManager.activeVehicle) return;
    const px = this.player.position.x;
    const py = this.player.position.y;
    const pz = this.player.position.z;

    for (const v of this.vehicleManager.getAllVehicles()) {
      const dx = px - v.position.x;
      const dz = pz - v.position.z;
      const horiz = Math.hypot(dx, dz);
      const vert = py - v.position.y;
      if (horiz < 2.15 && vert > 0.72 && vert < 2.2) {
        const mvX = v.position.x - v.prevPosition.x;
        const mvZ = v.position.z - v.prevPosition.z;
        if (Math.abs(mvX) > 0.0001 || Math.abs(mvZ) > 0.0001) {
          this.player.applyPlatformDelta(mvX, mvZ);
        }
        break;
      }
    }
  }

  _fixedUpdate(dt) {
    if (!this.vehicleManager.activeVehicle) {
      this.player.fixedUpdate(
        dt,
        this.inputManager,
        this.cameraRig.yaw,
        this.cameraRig.isFirstPerson
      );
    }
    this.physicsWorld.step();
  }

  _update(dt) {
    const drivingCar = this.vehicleManager.activeVehicle;
    const isDriving = Boolean(drivingCar);

    this.cityData?.trafficLightState?.update(dt);
    this.timeManager.update(dt);
    this.streetLightManager.update(dt, this.player.position, this.timeManager.isNight);
    this.weatherManager.update(dt, this.player.position);
    this.worldStreaming.update(dt, this.player.position);
    this.interiorsSystem?.update(dt, this.player.position);
    this.districtManager.update(this.player.position);

    if (isDriving) {
      this.weaponManager.update(dt, this.inputManager, this.player, true);
      this.hud.crosshair.setActive(false);
    } else {
      this.player.updateVisuals(dt, this.cameraRig.isFirstPerson);
      this.cameraRig.update(dt, this.inputManager, this.player);
      this.weaponManager.update(dt, this.inputManager, this.player, false);
      this.hud.crosshair.setActive(this.inputManager.isLocked && !this.weaponManager.isADS && !this.inventoryUI.isOpen && !this.shopGarageUI?.isOpen && !this.settingsUI?.isOpen && !this.creditsUI?.isOpen);
    }

    this.vehicleManager.update(
      dt,
      this.inputManager,
      this.player,
      this.cityData?.trafficLightState
    );
    this._applyStandOnVehicleDelta();
    this.vehicleImpact.update(
      dt,
      this.vehicleManager.getAllVehicles(),
      this.player,
      drivingCar,
      this.npcManager
    );

    this.vehicleHUD.update(drivingCar);
    this.vehicleDamageUI.update(drivingCar);
    this.damageIndicator.update(dt);
    this.hud.updateMovementStatus?.(this.player);
    this.explosionManager.update(dt);
    this.destructionManager.update(dt);
    this.wantedSystem.update(dt);
    this.worldEvents.update(dt);

    this.combatSystem.update(dt);
    this.npcManager.update(dt, this.player.position, drivingCar);
    this.ambientSpawner?.update(dt, this.player.position, this.timeManager.isNight, this.npcManager._combatAI);
    this.openWorldActivities?.update(this.player.position);
    this.explorationManager?.update(dt, this.player.position);
    this.minimapHUD.update({
      player: this.player,
      yaw: this.cameraRig.yaw,
      objectiveMarker: this.missionManager.currentObjectiveMarker,
      waypoint: this.worldMapUI.waypoint,
      services: this.cityServices?.services || []
    });
    this.worldMapUI.render({
      player: this.player,
      objectiveMarker: this.missionManager.currentObjectiveMarker,
      services: this.cityServices?.services || [],
      activities: this.openWorldActivities?.activities || []
    });
    this.interactionSystem.update(dt, this.cameraRig.camera, this.inputManager.isLocked);
    this.missionManager.update(dt, this.player.position, isDriving);
    this.sceneManager.updateShadowTarget(this.player.position);
    this.collisionDebug.update(this.player, this.vehicleManager.getAllVehicles());

    this.debugOverlay.update(dt, {
      fps: this.engine.fps,
      player: this.player,
      isFirstPerson: !isDriving && this.cameraRig.isFirstPerson,
      chunkId: this.districtManager.currentDistrict?.id || cityLayout.id,
      renderStats: this.sceneManager.getRenderStats(),
      npcCount: (this.npcManager?.npcs?.length || 0) + (this.ambientSpawner?.count || 0),
      vehicleCount: this.vehicleManager?.getAllVehicles()?.length || 0
    });
  }

  _render() {
    this.sceneManager.render(this.cameraRig.camera);
  }

  dispose() {
    this.engine?.dispose();
    this.missionManager?.dispose();
    this.interactionSystem?.dispose();
    this.weaponManager?.dispose();
    this.combatSystem?.dispose();
    this.explosionManager?.dispose();
    this.destructionManager?.dispose();
    this.npcManager?.dispose();
    this.vehicleManager?.dispose();
    this.streetLightManager?.dispose();
    this.weatherManager?.dispose();
    this.ambientAudio?.dispose();
    this.cameraRig?.dispose();
    this.player?.dispose();
    this.chunkManager?.dispose();
    this.sceneManager?.dispose();
    this.collisionDebug?.dispose();
    this.physicsWorld?.dispose();
    this.inputManager?.dispose();
    this.audioManager?.dispose();
    this.assetManager?.dispose();
    this.adsOverlay?.dispose();
    this.damageIndicator?.dispose();
    this.vehicleDamageUI?.dispose();
    this.inventoryUI?.dispose();
    this.wantedSystem?.dispose();
    this.ambientSpawner?.dispose();
    this.dialogueUI?.dispose();
    this.minimapHUD?.dispose();
    this.worldMapUI?.dispose();
    this.shopGarageUI?.dispose();
    this.explorationManager?.dispose();
    this.settingsUI?.dispose();
    this.creditsUI?.dispose();
    if (this._onKeySettings) window.removeEventListener('keydown', this._onKeySettings);
    this.eventBus?.clear();
  }
}
