import * as THREE from 'three';
import { createProceduralTextures } from './ProceduralTextures.js';

/**
 * Builds the Phase 1/2 neighborhood chunk from data-driven JSON.
 * Phase 2 additions:
 * - `userData.surfaceType` tagging ('dirt', 'concrete', 'metal') for combat impact FX.
 * - Selective urban storytelling props (stop signs, trash bins, bollards).
 */
export function buildNeighborhoodChunk(data, scene, physicsWorld) {
  const group = new THREE.Group();
  group.name = `chunk_${data.id}`;
  const bodies = [];
  const textures = createProceduralTextures();

  const half = data.size * 0.5;
  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.grassMap,
    color: data.groundColor || '#5c7a52',
    roughness: 0.92,
    metalness: 0.0
  });
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(data.size, data.size), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  groundMesh.userData.surfaceType = 'dirt';
  group.add(groundMesh);

  const floorBody = physicsWorld.createFixedBox(
    { x: 0, y: -0.5, z: 0 },
    { x: half, y: 0.5, z: half }
  );
  bodies.push(floorBody.body);

  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughness: 0.84,
    metalness: 0.06
  });
  for (const road of data.roads) {
    const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(road.width, road.length), roadMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.rotation.z = road.rotationY || 0;
    rMesh.position.set(road.x, 0.025, road.z);
    rMesh.receiveShadow = true;
    rMesh.userData.surfaceType = 'concrete';
    group.add(rMesh);
  }

  const centerPatch = new THREE.Mesh(
    new THREE.PlaneGeometry(14.2, 14.2),
    new THREE.MeshStandardMaterial({ color: '#383d45', roughness: 0.88 })
  );
  centerPatch.rotation.x = -Math.PI / 2;
  centerPatch.position.set(0, 0.03, 0);
  centerPatch.receiveShadow = true;
  centerPatch.userData.surfaceType = 'concrete';
  group.add(centerPatch);

  // Crosswalk stripes (InstancedMesh)
  const stripeGeo = new THREE.PlaneGeometry(0.65, 2.8);
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#e5e9f0', roughness: 0.78 });
  const stripes = new THREE.InstancedMesh(stripeGeo, stripeMat, 24);
  stripes.receiveShadow = true;
  stripes.userData.surfaceType = 'concrete';
  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (let i = -2; i <= 3; i += 1) {
    const offset = i * 1.9 - 0.95;
    for (const z of [-8.8, 8.8]) {
      dummy.position.set(offset, 0.035, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stripes.setMatrixAt(sIdx++, dummy.matrix);
    }
    for (const x of [-8.8, 8.8]) {
      dummy.position.set(x, 0.035, offset);
      dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      stripes.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  stripes.instanceMatrix.needsUpdate = true;
  group.add(stripes);

  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.concreteMap,
    roughness: 0.88,
    metalness: 0.02
  });
  for (const sw of data.sidewalks) {
    const swMesh = new THREE.Mesh(new THREE.BoxGeometry(sw.w, sw.h, sw.d), sidewalkMat);
    swMesh.position.set(sw.x, sw.h * 0.5, sw.z);
    swMesh.receiveShadow = true;
    swMesh.castShadow = true;
    swMesh.userData.surfaceType = 'concrete';
    group.add(swMesh);

    const body = physicsWorld.createFixedBox(
      { x: sw.x, y: sw.h * 0.5, z: sw.z },
      { x: sw.w * 0.5, y: sw.h * 0.5, z: sw.d * 0.5 }
    );
    bodies.push(body.body);
  }

  for (const b of data.buildings) {
    if (b.type === 'gas_station') {
      buildGasStationCanopy(b, group, physicsWorld, bodies);
    } else {
      buildStylizedBuilding(b, textures.facadeMap, group, physicsWorld, bodies);
    }
  }

  if (data.park) {
    buildPark(data.park, textures.concreteMap, group, physicsWorld, bodies);
  }

  if (data.parkingLot) {
    buildParkingLot(data.parkingLot, group);
  }

  if (data.streetLights?.length) {
    buildInstancedStreetLights(data.streetLights, group, physicsWorld, bodies);
  }

  buildUrbanProps(group, physicsWorld, bodies);

  scene.add(group);
  return { group, bodies };
}

function buildStylizedBuilding(b, baseFacadeMap, group, physicsWorld, bodies) {
  const bGroup = new THREE.Group();
  bGroup.position.set(b.x, 0.2, b.z);

  const facadeTex = baseFacadeMap.clone();
  facadeTex.needsUpdate = true;
  facadeTex.repeat.set(Math.max(1, Math.round(b.w / 6)), Math.max(1, Math.round(b.h / 6.5)));

  const wallMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    color: b.color || '#d8dee4',
    roughness: 0.72,
    metalness: 0.08
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: b.trimColor || '#475569',
    roughness: 0.65,
    metalness: 0.22
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: b.accentColor || '#d97706',
    roughness: 0.52,
    metalness: 0.14
  });

  const mainMesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
  mainMesh.position.y = b.h * 0.5;
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  mainMesh.userData.surfaceType = 'concrete';
  bGroup.add(mainMesh);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.5, 0.65, b.d + 0.5), trimMat);
  roofTrim.position.y = b.h + 0.32;
  roofTrim.castShadow = true;
  roofTrim.receiveShadow = true;
  roofTrim.userData.surfaceType = 'metal';
  bGroup.add(roofTrim);

  if (b.type === 'commercial') {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.78, 0.32, 1.8), accentMat);
    awning.position.set(0, 3.0, b.d * 0.5 + 0.85);
    awning.castShadow = true;
    awning.receiveShadow = true;
    awning.userData.surfaceType = 'metal';
    bGroup.add(awning);
  }

  if (b.type === 'apartment') {
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 2.4), trimMat);
    hvac.position.set(-2.5, b.h + 1.45, -1.5);
    hvac.castShadow = true;
    hvac.userData.surfaceType = 'metal';
    bGroup.add(hvac);
  }

  group.add(bGroup);

  const body = physicsWorld.createFixedBox(
    { x: b.x, y: 0.2 + b.h * 0.5, z: b.z },
    { x: b.w * 0.5, y: b.h * 0.5, z: b.d * 0.5 }
  );
  bodies.push(body.body);
}

function buildGasStationCanopy(b, group, physicsWorld, bodies) {
  const gGroup = new THREE.Group();
  gGroup.position.set(b.x, 0.2, b.z);

  const roofMat = new THREE.MeshStandardMaterial({ color: b.color || '#edf2f7', roughness: 0.45, metalness: 0.3 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: b.trimColor || '#dc2626', roughness: 0.4, metalness: 0.22 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.5, metalness: 0.65 });

  const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.7, b.d), roofMat);
  roof.position.y = b.h;
  roof.castShadow = true;
  roof.receiveShadow = true;
  roof.userData.surfaceType = 'metal';
  gGroup.add(roof);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.12, 0.28, b.d + 0.12), stripeMat);
  fascia.position.y = b.h - 0.1;
  fascia.userData.surfaceType = 'metal';
  gGroup.add(fascia);

  const pxOff = b.w * 0.38;
  const pzOff = b.d * 0.32;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * pxOff;
      const lz = sz * pzOff;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, b.h, 0.55), pillarMat);
      pillar.position.set(lx, b.h * 0.5, lz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      pillar.userData.surfaceType = 'metal';
      gGroup.add(pillar);

      const pBody = physicsWorld.createFixedBox(
        { x: b.x + lx, y: 0.2 + b.h * 0.5, z: b.z + lz },
        { x: 0.275, y: b.h * 0.5, z: 0.275 }
      );
      bodies.push(pBody.body);
    }
  }

  const pumpMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.38, metalness: 0.45 });
  for (const lx of [-2.8, 2.8]) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.55, 0.55), pumpMat);
    pump.position.set(lx, 0.775, 0);
    pump.castShadow = true;
    pump.userData.surfaceType = 'metal';
    gGroup.add(pump);

    const pBody = physicsWorld.createFixedBox(
      { x: b.x + lx, y: 0.2 + 0.775, z: b.z },
      { x: 0.45, y: 0.775, z: 0.275 }
    );
    bodies.push(pBody.body);
  }

  group.add(gGroup);
}

function buildPark(park, concreteMap, group, physicsWorld, bodies) {
  const pathMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.08, park.d),
    new THREE.MeshStandardMaterial({ map: concreteMap, color: '#cfc8ba', roughness: 0.9 })
  );
  pathMesh.position.set(park.x + 2, 0.04, park.z);
  pathMesh.receiveShadow = true;
  pathMesh.userData.surfaceType = 'concrete';
  group.add(pathMesh);

  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.95 });
  const leafDark = new THREE.MeshStandardMaterial({ color: '#3b6b3c', roughness: 0.85 });
  const leafLight = new THREE.MeshStandardMaterial({ color: '#558b4c', roughness: 0.82 });

  for (const [tx, tz, scale] of park.trees) {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.9, 8), trunkMat);
    trunk.position.y = 1.45;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    trunk.userData.surfaceType = 'dirt';
    tree.add(trunk);

    const crown1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), leafDark);
    crown1.position.set(0, 3.85, 0);
    crown1.castShadow = true;
    crown1.receiveShadow = true;
    crown1.userData.surfaceType = 'dirt';
    tree.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 1), leafLight);
    crown2.position.set(0.65, 4.7, 0.45);
    crown2.castShadow = true;
    crown2.userData.surfaceType = 'dirt';
    tree.add(crown2);

    group.add(tree);

    const trunkBody = physicsWorld.createFixedBox(
      { x: tx, y: 1.4 * scale, z: tz },
      { x: 0.3 * scale, y: 1.4 * scale, z: 0.3 * scale }
    );
    bodies.push(trunkBody.body);
  }

  const woodMat = new THREE.MeshStandardMaterial({ color: '#8f5d38', roughness: 0.8 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#2d3748', roughness: 0.5, metalness: 0.6 });
  for (const [bx, bz, rotY] of park.benches) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = rotY;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.55), woodMat);
    seat.position.y = 0.46;
    seat.castShadow = true;
    seat.userData.surfaceType = 'dirt';
    bench.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.48, 0.08), woodMat);
    back.position.set(0, 0.78, -0.24);
    back.castShadow = true;
    back.userData.surfaceType = 'dirt';
    bench.add(back);

    for (const lx of [-0.75, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.48), metalMat);
      leg.position.set(lx, 0.23, 0);
      leg.userData.surfaceType = 'metal';
      bench.add(leg);
    }

    group.add(bench);
  }
}

function buildParkingLot(lot, group) {
  const lotMat = new THREE.MeshStandardMaterial({ color: '#3b424c', roughness: 0.9 });
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(lot.w, lot.d), lotMat);
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(lot.x, 0.025, lot.z);
  surface.receiveShadow = true;
  surface.userData.surfaceType = 'concrete';
  group.add(surface);

  const lineMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.8 });
  const spacing = 3.2;
  for (let i = 0; i <= lot.slots; i += 1) {
    const zPos = lot.z - (lot.slots * spacing) * 0.5 + i * spacing;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 0.14), lineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(lot.x - 5.2, 0.032, zPos);
    line.userData.surfaceType = 'concrete';
    group.add(line);
  }
}

function buildInstancedStreetLights(lights, group, physicsWorld, bodies) {
  const count = lights.length;
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2f3a47', roughness: 0.45, metalness: 0.75 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, count);
  poles.castShadow = true;
  poles.receiveShadow = true;
  poles.userData.surfaceType = 'metal';

  const armGeo = new THREE.BoxGeometry(1.4, 0.12, 0.12);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, count);
  arms.userData.surfaceType = 'metal';

  const lampGeo = new THREE.BoxGeometry(0.65, 0.14, 0.34);
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#fff6d6',
    emissive: '#ffd27d',
    emissiveIntensity: 1.05,
    roughness: 0.3
  });
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, count);
  lamps.userData.surfaceType = 'metal';

  const dummy = new THREE.Object3D();
  lights.forEach(([x, z, rotY], idx) => {
    dummy.position.set(x, 3.1, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    poles.setMatrixAt(idx, dummy.matrix);

    const armOffsetX = Math.cos(rotY) * 0.65;
    const armOffsetZ = -Math.sin(rotY) * 0.65;
    dummy.position.set(x + armOffsetX, 6.1, z + armOffsetZ);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    arms.setMatrixAt(idx, dummy.matrix);

    const lampOffsetX = Math.cos(rotY) * 1.1;
    const lampOffsetZ = -Math.sin(rotY) * 1.1;
    dummy.position.set(x + lampOffsetX, 6.0, z + lampOffsetZ);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    lamps.setMatrixAt(idx, dummy.matrix);

    const body = physicsWorld.createFixedBox({ x, y: 3.1, z }, { x: 0.14, y: 3.1, z: 0.14 });
    bodies.push(body.body);
  });

  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  lamps.instanceMatrix.needsUpdate = true;
  group.add(poles, arms, lamps);
}

/**
 * Selective urban storytelling props (stop signs, trash bins, metal bollards)
 * giving players great targets to test metal/concrete impact sparks & decals.
 */
function buildUrbanProps(group, physicsWorld, bodies) {
  const metalMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.8 });
  const signRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42, metalness: 0.25 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.4, metalness: 0.5 });

  // 2 Metal trash bins at corners
  const binCoords = [[-9.2, -9.8], [9.2, 9.8]];
  for (const [x, z] of binCoords) {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.92, 10), metalMat);
    bin.position.set(x, 0.66, z);
    bin.castShadow = true;
    bin.userData.surfaceType = 'metal';
    group.add(bin);
    bodies.push(physicsWorld.createFixedBox({ x, y: 0.66, z }, { x: 0.32, y: 0.46, z: 0.32 }).body);
  }

  // 2 Stop signs facing main intersection
  const signCoords = [[7.8, 10.6, 0], [-7.8, -10.6, Math.PI]];
  for (const [x, z, rotY] of signCoords) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), metalMat);
    pole.position.set(x, 1.45, z);
    pole.castShadow = true;
    pole.userData.surfaceType = 'metal';
    group.add(pole);

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 8), signRedMat);
    plate.rotation.x = Math.PI / 2;
    plate.rotation.z = rotY;
    plate.position.set(x, 2.65, z);
    plate.castShadow = true;
    plate.userData.surfaceType = 'metal';
    group.add(plate);
  }

  // Instanced safety bollards along commercial corner
  const bollardPositions = [
    [10.2, -7.8], [12.4, -7.8], [14.6, -7.8],
    [-10.2, 7.8], [-12.4, 7.8], [-14.6, 7.8]
  ];
  const bollards = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.12, 0.85, 8),
    bollardMat,
    bollardPositions.length
  );
  bollards.castShadow = true;
  bollards.userData.surfaceType = 'metal';
  const dummy = new THREE.Object3D();
  bollardPositions.forEach(([x, z], idx) => {
    dummy.position.set(x, 0.625, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bollards.setMatrixAt(idx, dummy.matrix);
  });
  bollards.instanceMatrix.needsUpdate = true;
  group.add(bollards);
}
