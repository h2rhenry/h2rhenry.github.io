import * as THREE from 'three';
import { createProceduralTextures } from './ProceduralTextures.js';

/**
 * Builds the 4-district District Zero city (240m x 240m):
 * - Downtown (skyscrapers, billboards, offices)
 * - Commercial District (stores, gas station canopy, mall)
 * - Residential Area (suburban houses, apartment, park)
 * - Industrial Zone (warehouses, shipping containers, shootable target range)
 *
 * Exposes shared materials (roadMat, lampMat) for Time/Weather upgrades,
 * traffic light controller state for VehicleAI, and district groups for WorldStreaming.
 */
export function buildCityWorld(layout, scene, physicsWorld) {
  const root = new THREE.Group();
  root.name = 'city_root';
  const bodies = [];
  const textures = createProceduralTextures();

  // Base terrain plane + physics floor
  const half = layout.halfSize;
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.grassMap,
    color: '#51694b',
    roughness: 0.94,
    metalness: 0.0
  });
  textures.grassMap.repeat.set(16, 16);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(layout.size, layout.size), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.userData.surfaceType = 'dirt';
  root.add(ground);

  bodies.push(physicsWorld.createFixedBox({ x: 0, y: -0.5, z: 0 }, { x: half, y: 0.5, z: half }).body);

  // Asphalt road network (shared material so rain can make roads wet!)
  textures.asphaltMap.repeat.set(1, 14);
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughness: 0.86,
    metalness: 0.05
  });

  for (const r of layout.roads) {
    const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.l), roadMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.rotation.z = r.rotY || 0;
    rMesh.position.set(r.x, 0.03, r.z);
    rMesh.receiveShadow = true;
    rMesh.userData.surfaceType = 'concrete';
    root.add(rMesh);
  }

  // Central intersection patch
  const centerPatch = new THREE.Mesh(
    new THREE.PlaneGeometry(14.6, 14.6),
    new THREE.MeshStandardMaterial({ color: '#383d45', roughness: 0.88 })
  );
  centerPatch.rotation.x = -Math.PI / 2;
  centerPatch.position.set(0, 0.035, 0);
  centerPatch.receiveShadow = true;
  centerPatch.userData.surfaceType = 'concrete';
  root.add(centerPatch);

  // Instanced crosswalk stripes at central intersection
  const stripeGeo = new THREE.PlaneGeometry(0.65, 2.8);
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#e5e9f0', roughness: 0.78 });
  const stripes = new THREE.InstancedMesh(stripeGeo, stripeMat, 24);
  stripes.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (let i = -2; i <= 3; i += 1) {
    const offset = i * 1.9 - 0.95;
    for (const z of [-8.8, 8.8]) {
      dummy.position.set(offset, 0.04, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      stripes.setMatrixAt(sIdx++, dummy.matrix);
    }
    for (const x of [-8.8, 8.8]) {
      dummy.position.set(x, 0.04, offset);
      dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      dummy.updateMatrix();
      stripes.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  stripes.instanceMatrix.needsUpdate = true;
  root.add(stripes);

  // Shared sidewalk & concrete material
  textures.concreteMap.repeat.set(8, 8);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    roughness: 0.88,
    metalness: 0.02
  });

  // Build district pads & architecture
  const districtGroups = [];
  const rangeTargets = new Map();

  for (const dist of layout.districts) {
    const dGroup = new THREE.Group();
    dGroup.name = `district_${dist.id}`;
    const b = dist.bounds;
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;

    // Concrete plaza pad inside main block away from center road
    const padX = Math.sign(cx) * 48;
    const padZ = Math.sign(cz) * 48;
    const padMesh = new THREE.Mesh(
      new THREE.BoxGeometry(78, 0.16, 78),
      dist.id === 'industrial'
        ? new THREE.MeshStandardMaterial({ color: '#4d5459', roughness: 0.92 })
        : sidewalkMat
    );
    padMesh.position.set(padX, 0.08, padZ);
    padMesh.receiveShadow = true;
    padMesh.userData.surfaceType = 'concrete';
    dGroup.add(padMesh);

    for (const bldg of dist.buildings || []) {
      if (bldg.type === 'gas_station') {
        buildGasStation(bldg, dGroup, physicsWorld, bodies);
      } else if (bldg.type === 'warehouse') {
        buildWarehouse(bldg, dGroup, physicsWorld, bodies);
      } else {
        buildBuilding(bldg, textures.facadeMap, dGroup, physicsWorld, bodies);
      }
    }

    // Billboards (Downtown & Commercial)
    for (const bb of dist.billboards || []) {
      buildBillboard(bb, dGroup);
    }

    // Shipping containers (Industrial)
    for (const c of dist.containers || []) {
      buildContainer(c, dGroup, physicsWorld, bodies);
    }

    // Residential Park
    if (dist.park) {
      buildPark(dist.park, dGroup, physicsWorld, bodies);
    }

    // Shootable Target Practice Range (Industrial — Mission 05)
    if (dist.targetRange) {
      buildTargetRange(dist.targetRange, dGroup, rangeTargets);
    }

    dGroup.userData.center = new THREE.Vector3(padX, 0, padZ);
    dGroup.userData.districtId = dist.id;
    districtGroups.push(dGroup);
    root.add(dGroup);
  }

  // Instanced city streetlights along main avenues
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#fff6d6',
    emissive: '#ffd27d',
    emissiveIntensity: 0.25,
    roughness: 0.25
  });
  const { lampPositions: streetLightPositions, streetlightDefs } = buildStreetLights(root, lampMat, physicsWorld, bodies);
  const breakableDefs = buildBreakableProps(root, physicsWorld, bodies);

  // Traffic lights at main intersection
  const trafficLightState = buildTrafficLights(layout.trafficLights || [], root);

  scene.add(root);
  return {
    root,
    bodies,
    districtGroups,
    roadMat,
    lampMat,
    trafficLightState,
    rangeTargets,
    streetLightPositions,
    streetlightDefs,
    breakableDefs
  };
}

function buildBuilding(b, baseFacadeMap, group, physicsWorld, bodies) {
  const bGroup = new THREE.Group();
  bGroup.position.set(b.x, 0.16, b.z);

  const tex = baseFacadeMap.clone();
  tex.needsUpdate = true;
  tex.repeat.set(Math.max(1, Math.round(b.w / 6)), Math.max(1, Math.round(b.h / 6.5)));

  const wallMat = new THREE.MeshStandardMaterial({
    map: tex,
    color: b.color || '#d8dee4',
    roughness: b.type === 'skyscraper' ? 0.42 : 0.72,
    metalness: b.type === 'skyscraper' ? 0.35 : 0.08
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: b.trimColor || '#334155',
    roughness: 0.6,
    metalness: 0.25
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: b.accentColor || '#f59e0b',
    roughness: 0.5,
    metalness: 0.15
  });

  const mainMesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
  mainMesh.position.y = b.h * 0.5;
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  mainMesh.userData.surfaceType = 'concrete';
  bGroup.add(mainMesh);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.6, 0.75, b.d + 0.6), trimMat);
  parapet.position.y = b.h + 0.38;
  parapet.castShadow = true;
  parapet.userData.surfaceType = 'metal';
  bGroup.add(parapet);
  bodies.push(physicsWorld.createFixedBox(
    { x: b.x, y: 0.16 + b.h + 0.38, z: b.z },
    { x: (b.w + 0.6) * 0.5, y: 0.375, z: (b.d + 0.6) * 0.5 }
  ).body);

  if (b.type === 'skyscraper') {
    const crown = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.65, 3.4, b.d * 0.65), trimMat);
    crown.position.y = b.h + 2.4;
    crown.castShadow = true;
    crown.userData.surfaceType = 'metal';
    bGroup.add(crown);

    const band = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.6, b.d + 0.3), accentMat);
    band.position.y = b.h - 2.0;
    bGroup.add(band);
  } else if (b.type === 'commercial') {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.82, 0.36, 2.0), accentMat);
    awning.position.set(0, 3.1, b.d * 0.5 + 0.9);
    awning.castShadow = true;
    awning.userData.surfaceType = 'metal';
    awning.userData.colliderRole = 'architectural';
    bGroup.add(awning);
    bodies.push(physicsWorld.createFixedBox(
      { x: b.x, y: 0.16 + 3.1, z: b.z + b.d * 0.5 + 0.9 },
      { x: b.w * 0.41, y: 0.18, z: 1.0 }
    ).body);
  } else if (b.type === 'suburban') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.76, 3.2, 4), trimMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = b.h + 2.0;
    roof.castShadow = true;
    roof.userData.surfaceType = 'concrete';
    bGroup.add(roof);
  }

  group.add(bGroup);
  bodies.push(physicsWorld.createFixedBox(
    { x: b.x, y: 0.16 + b.h * 0.5, z: b.z },
    { x: b.w * 0.5, y: b.h * 0.5, z: b.d * 0.5 }
  ).body);
}

function buildWarehouse(b, group, physicsWorld, bodies) {
  const g = new THREE.Group();
  g.position.set(b.x, 0.16, b.z);

  const wallMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.68, metalness: 0.42 });
  const trimMat = new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.55, metalness: 0.6 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.5, metalness: 0.25 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
  body.position.y = b.h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData.surfaceType = 'metal';
  g.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.8, 0.65, b.d + 0.8), trimMat);
  roof.position.y = b.h + 0.32;
  roof.castShadow = true;
  roof.userData.surfaceType = 'metal';
  g.add(roof);

  // Loading bay shutter door visual
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(b.w * 0.28, b.h * 0.58, 0.25),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.7 })
  );
  door.position.set(-b.w * 0.18, b.h * 0.29, b.d * 0.5 + 0.08);
  door.userData.surfaceType = 'metal';
  g.add(door);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.2, 0.55, b.d + 0.2), stripeMat);
  stripe.position.y = b.h - 1.1;
  g.add(stripe);

  group.add(g);
  bodies.push(physicsWorld.createFixedBox(
    { x: b.x, y: 0.16 + b.h * 0.5, z: b.z },
    { x: b.w * 0.5, y: b.h * 0.5, z: b.d * 0.5 }
  ).body);
}

function buildGasStation(b, group, physicsWorld, bodies) {
  const g = new THREE.Group();
  g.position.set(b.x, 0.16, b.z);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(b.w, 0.75, b.d),
    new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.45, metalness: 0.28 })
  );
  roof.position.y = b.h;
  roof.castShadow = true;
  roof.userData.surfaceType = 'metal';
  g.add(roof);

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(b.w + 0.15, 0.3, b.d + 0.15),
    new THREE.MeshStandardMaterial({ color: b.trimColor, roughness: 0.4, metalness: 0.2 })
  );
  fascia.position.y = b.h - 0.1;
  g.add(fascia);

  const pillarMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.5, metalness: 0.65 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * b.w * 0.38;
      const lz = sz * b.d * 0.32;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, b.h, 0.55), pillarMat);
      pillar.position.set(lx, b.h * 0.5, lz);
      pillar.castShadow = true;
      pillar.userData.surfaceType = 'metal';
      g.add(pillar);
      bodies.push(physicsWorld.createFixedBox(
        { x: b.x + lx, y: 0.16 + b.h * 0.5, z: b.z + lz },
        { x: 0.28, y: b.h * 0.5, z: 0.28 }
      ).body);
    }
  }
  group.add(g);
}

function buildContainer(c, group, physicsWorld, bodies) {
  const yCenter = (c.y || 0) + 0.16 + c.h * 0.5;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(c.w, c.h, c.d),
    new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.62, metalness: 0.45 })
  );
  mesh.position.set(c.x, yCenter, c.z);
  mesh.rotation.y = c.rotY || 0;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.surfaceType = 'metal';
  group.add(mesh);

  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, c.rotY || 0, 0));
  bodies.push(physicsWorld.createFixedBox(
    { x: c.x, y: yCenter, z: c.z },
    { x: c.w * 0.5, y: c.h * 0.5, z: c.d * 0.5 },
    { x: quat.x, y: quat.y, z: quat.z, w: quat.w }
  ).body);
}

function buildBillboard(bb, group) {
  const g = new THREE.Group();
  g.position.set(bb.x, 0.16, bb.z);
  g.rotation.y = bb.rotY || 0;
  const poleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.7 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, bb.y, 8), poleMat);
  pole.position.y = bb.y * 0.5;
  pole.castShadow = true;
  g.add(pole);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 3.6, 0.4),
    new THREE.MeshStandardMaterial({
      color: bb.color || '#0284c7',
      emissive: bb.color || '#0284c7',
      emissiveIntensity: 0.25,
      roughness: 0.35
    })
  );
  board.position.y = bb.y;
  board.castShadow = true;
  board.userData.surfaceType = 'metal';
  g.add(board);
  group.add(g);
}

function buildPark(park, group, physicsWorld, bodies) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.95 });
  const leafDark = new THREE.MeshStandardMaterial({ color: '#3b6b3c', roughness: 0.85 });
  const treeOffsets = [
    [-6, -14], [4, -10], [-5, -1], [5, 8], [-4, 15], [6, 16]
  ];
  for (const [ox, oz] of treeOffsets) {
    const tx = park.x + ox;
    const tz = park.z + oz;
    const tree = new THREE.Group();
    tree.position.set(tx, 0.16, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3.0, 8), trunkMat);
    trunk.position.y = 1.5;
    trunk.castShadow = true;
    trunk.userData.surfaceType = 'dirt';
    tree.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), leafDark);
    crown.position.y = 4.0;
    crown.castShadow = true;
    crown.userData.surfaceType = 'dirt';
    tree.add(crown);
    group.add(tree);
    bodies.push(physicsWorld.createFixedBox({ x: tx, y: 1.5, z: tz }, { x: 0.3, y: 1.5, z: 0.3 }).body);
  }
}

function buildTargetRange(range, group, rangeTargets) {
  const standMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.7 });
  for (const t of range.targets) {
    const g = new THREE.Group();
    g.position.set(t.x, t.y, t.z);

    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 0.12), standMat);
    pole.position.y = -0.6;
    g.add(pole);

    const plateMat = new THREE.MeshStandardMaterial({
      color: '#f97316',
      emissive: '#f97316',
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.5
    });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 16), plateMat);
    plate.rotation.x = Math.PI / 2;
    plate.castShadow = true;
    plate.userData.surfaceType = 'metal';
    plate.userData.rangeTargetId = t.id;
    g.add(plate);

    group.add(g);
    rangeTargets.set(t.id, { group: g, plate, hit: false });
  }
}

function buildStreetLights(root, lampMat, physicsWorld, bodies) {
  const coords = [];
  for (let z = -76; z <= 76; z += 28) {
    coords.push([-8.5, z, 0]);
    coords.push([8.5, z, Math.PI]);
  }
  for (let x = -76; x <= 76; x += 28) {
    if (Math.abs(x) < 12) continue;
    coords.push([x, -8.5, Math.PI / 2]);
    coords.push([x, 8.5, -Math.PI / 2]);
  }

  const poleMat = new THREE.MeshStandardMaterial({ color: '#2f3a47', roughness: 0.45, metalness: 0.75 });
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8);
  const armGeo = new THREE.BoxGeometry(1.4, 0.12, 0.12);
  const lampGeo = new THREE.BoxGeometry(0.68, 0.14, 0.34);

  const lampPositions = [];
  const streetlightDefs = [];

  coords.forEach(([x, z, rotY], i) => {
    const id = `streetlight_${i}`;
    const g = new THREE.Group();
    g.name = id;
    g.position.set(x, 0.16, z);
    g.rotation.y = rotY;

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 3.1;
    pole.castShadow = true;
    pole.userData.surfaceType = 'metal';
    g.add(pole);

    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(0.65, 6.1, 0);
    arm.userData.surfaceType = 'metal';
    g.add(arm);

    const headMat = lampMat.clone();
    const head = new THREE.Mesh(lampGeo, headMat);
    head.position.set(1.1, 6.0, 0);
    head.userData.surfaceType = 'metal';
    g.add(head);

    g.traverse((o) => {
      o.userData.breakableId = id;
      o.userData.breakableType = 'streetlight';
    });

    root.add(g);
    const body = physicsWorld.createFixedBox({ x, y: 3.1, z }, { x: 0.16, y: 3.1, z: 0.16 }).body;
    bodies.push(body);

    const lx = x + Math.cos(rotY) * 1.1;
    const lz = z - Math.sin(rotY) * 1.1;
    const lightPos = new THREE.Vector3(lx, 5.75, lz);
    lampPositions.push({ id, position: lightPos });
    streetlightDefs.push({ id, group: g, headMat, body, position: lightPos });
  });

  return { lampPositions, streetlightDefs };
}

function buildBreakableProps(root, physicsWorld, bodies) {
  const defs = [];
  const specs = [
    { id: 'bin_1', type: 'trash_bin', x: -7.5, z: 12, w: 0.6, h: 0.9, d: 0.6, color: '#334155' },
    { id: 'bin_2', type: 'trash_bin', x: 7.5, z: 14, w: 0.6, h: 0.9, d: 0.6, color: '#334155' },
    { id: 'bin_3', type: 'trash_bin', x: -7.5, z: -12, w: 0.6, h: 0.9, d: 0.6, color: '#334155' },
    { id: 'box_1', type: 'wooden_box', x: 11.5, z: 10, w: 0.9, h: 0.9, d: 0.9, color: '#b45309' },
    { id: 'box_2', type: 'wooden_box', x: 12.6, z: 10.2, w: 0.85, h: 0.85, d: 0.85, color: '#92400e' },
    { id: 'box_3', type: 'wooden_box', x: -12.5, z: 8.5, w: 0.9, h: 0.9, d: 0.9, color: '#b45309' },
    { id: 'sign_1', type: 'road_sign', x: 7.8, z: 22, w: 0.65, h: 2.3, d: 0.14, color: '#f59e0b' },
    { id: 'sign_2', type: 'road_sign', x: -7.8, z: -22, w: 0.65, h: 2.3, d: 0.14, color: '#ef4444' },
    { id: 'glass_1', type: 'glass', x: 14.5, z: -13.5, w: 2.2, h: 1.8, d: 0.12, color: '#7dd3fc' },
    { id: 'glass_2', type: 'glass', x: 17.0, z: -13.5, w: 2.2, h: 1.8, d: 0.12, color: '#7dd3fc' },
    { id: 'decor_1', type: 'store_decor', x: 16.0, z: -15.5, w: 0.7, h: 1.2, d: 0.7, color: '#cbd5e1' }
  ];

  for (const s of specs) {
    const mat = new THREE.MeshStandardMaterial({
      color: s.color,
      roughness: s.type === 'glass' ? 0.12 : 0.72,
      metalness: s.type === 'glass' ? 0.25 : 0.2,
      transparent: s.type === 'glass',
      opacity: s.type === 'glass' ? 0.52 : 1.0
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), mat);
    mesh.position.set(s.x, 0.16 + s.h * 0.5, s.z);
    mesh.castShadow = s.type !== 'glass';
    mesh.receiveShadow = true;
    mesh.userData.surfaceType = s.type === 'wooden_box' ? 'wood' : 'metal';
    mesh.userData.breakableId = s.id;
    mesh.userData.breakableType = s.type;
    root.add(mesh);
    const body = physicsWorld.createFixedBox(
      { x: s.x, y: 0.16 + s.h * 0.5, z: s.z },
      { x: s.w * 0.5, y: s.h * 0.5, z: s.d * 0.5 }
    ).body;
    bodies.push(body);
    defs.push({ id: s.id, type: s.type, group: mesh, body });
  }

  return defs;
}

function buildTrafficLights(defs, root) {
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.5, metalness: 0.7 });
  const nsRedMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const nsGreenMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
  const ewRedMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const ewGreenMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });

  for (const tl of defs) {
    const g = new THREE.Group();
    g.position.set(tl.x, 0, tl.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.4, 8), poleMat);
    pole.position.y = 2.7;
    g.add(pole);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.0, 0.45), poleMat);
    box.position.y = 4.9;
    g.add(box);

    const rLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      tl.axis === 'ns' ? nsRedMat : ewRedMat
    );
    rLamp.position.set(0, 5.12, 0.24);
    g.add(rLamp);

    const gLamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      tl.axis === 'ns' ? nsGreenMat : ewGreenMat
    );
    gLamp.position.set(0, 4.68, 0.24);
    g.add(gLamp);

    root.add(g);
  }

  const state = {
    timer: 0,
    cycleDuration: 14,
    nsGo: true,
    update(dt) {
      this.timer = (this.timer + dt) % this.cycleDuration;
      this.nsGo = this.timer < this.cycleDuration * 0.5;
      nsGreenMat.color.set(this.nsGo ? '#22c55e' : '#14331f');
      nsRedMat.color.set(this.nsGo ? '#3d1616' : '#ef4444');
      ewGreenMat.color.set(this.nsGo ? '#14331f' : '#22c55e');
      ewRedMat.color.set(this.nsGo ? '#ef4444' : '#3d1616');
    }
  };
  return state;
}
