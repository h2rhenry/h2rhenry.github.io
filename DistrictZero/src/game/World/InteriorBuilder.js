import * as THREE from 'three';

/**
 * Phase 5 Interior Builder creating 3 enterable buildings with real floors,
 * walls, ceilings, interior lights, props, Rapier colliders, and toggleable doors:
 * 1. Convenience Store
 * 2. Auto Garage
 * 3. Residential House
 * Includes distance-based interior visibility culling for performance.
 */
export function buildInteriors(scene, physicsWorld, bodies) {
  const specs = [
    { id: 'interior_store', name: 'Cửa hàng tiện lợi', x: 18, z: -18, w: 9, d: 8, h: 3.6, wallColor: '#e2e8f0', trimColor: '#0f766e', lightColor: '#fff7ed' },
    { id: 'interior_garage', name: 'Gara sửa xe', x: 26, z: -26, w: 10, d: 9, h: 4.2, wallColor: '#cbd5e1', trimColor: '#d97706', lightColor: '#e0f2fe' },
    { id: 'interior_house', name: 'Nhà dân', x: -24, z: -20, w: 8, d: 7, h: 3.3, wallColor: '#f5f0e6', trimColor: '#7c2d12', lightColor: '#fef3c7' }
  ];

  const interiors = [];
  const doors = [];

  for (const s of specs) {
    const g = new THREE.Group();
    g.name = s.id;
    g.position.set(s.x, 0.16, s.z);

    const wallMat = new THREE.MeshStandardMaterial({ color: s.wallColor, roughness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({ color: s.trimColor, roughness: 0.55 });
    const floorMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.82 });

    // Floor & ceiling with colliders
    const floor = new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.16, s.d), floorMat);
    floor.position.y = 0.08;
    floor.receiveShadow = true;
    g.add(floor);
    bodies.push(physicsWorld.createFixedBox(
      { x: s.x, y: 0.24, z: s.z },
      { x: s.w * 0.5, y: 0.08, z: s.d * 0.5 }
    ).body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.4, 0.22, s.d + 0.4), trimMat);
    roof.position.y = s.h + 0.11;
    roof.castShadow = true;
    g.add(roof);
    bodies.push(physicsWorld.createFixedBox(
      { x: s.x, y: 0.16 + s.h + 0.11, z: s.z },
      { x: (s.w + 0.4) * 0.5, y: 0.11, z: (s.d + 0.4) * 0.5 }
    ).body);

    // Back wall, Left wall, Right wall (solid colliders)
    const t = 0.24;
    const addWall = (lx, ly, lz, ww, wh, wd) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), wallMat);
      m.position.set(lx, ly, lz);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.surfaceType = 'concrete';
      g.add(m);
      bodies.push(physicsWorld.createFixedBox(
        { x: s.x + lx, y: 0.16 + ly, z: s.z + lz },
        { x: ww * 0.5, y: wh * 0.5, z: wd * 0.5 }
      ).body);
    };

    addWall(0, s.h * 0.5, -s.d * 0.5, s.w, s.h, t); // back
    addWall(-s.w * 0.5, s.h * 0.5, 0, t, s.h, s.d); // left
    addWall(s.w * 0.5, s.h * 0.5, 0, t, s.h, s.d); // right

    // Front wall split around doorway opening (width 2.2m)
    const sideW = (s.w - 2.2) * 0.5;
    addWall(-(1.1 + sideW * 0.5), s.h * 0.5, s.d * 0.5, sideW, s.h, t);
    addWall(1.1 + sideW * 0.5, s.h * 0.5, s.d * 0.5, sideW, s.h, t);

    // Hinged interactive door
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-1.1, 0.16, s.d * 0.5);
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.5, 0.12),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.4 })
    );
    doorMesh.position.set(1.05, 1.25, 0);
    doorMesh.userData.doorId = s.id;
    doorPivot.add(doorMesh);
    g.add(doorPivot);
    doors.push({ id: s.id, name: s.name, pivot: doorPivot, open: false, worldPos: new THREE.Vector3(s.x, 1.2, s.z + s.d * 0.5) });

    // Interior furniture & prop counter + warm interior point light (culled by distance)
    const detailGroup = new THREE.Group();
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(s.w * 0.48, 1.0, 0.9),
      new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.6 })
    );
    counter.position.set(0, 0.58, -s.d * 0.25);
    detailGroup.add(counter);

    const interiorLight = new THREE.PointLight(s.lightColor, 14, 14, 2);
    interiorLight.position.set(0, s.h - 0.35, 0);
    detailGroup.add(interiorLight);

    g.add(detailGroup);
    scene.add(g);

    interiors.push({
      id: s.id,
      name: s.name,
      center: new THREE.Vector3(s.x, 0.5, s.z),
      detailGroup
    });
  }

  return {
    interiors,
    doors,
    toggleNearestDoor(playerPos) {
      for (const d of doors) {
        if (playerPos.distanceTo(d.worldPos) <= 3.6) {
          d.open = !d.open;
          return d;
        }
      }
      return null;
    },
    update(dt, playerPos) {
      for (const d of doors) {
        const target = d.open ? -Math.PI * 0.52 : 0;
        d.pivot.rotation.y += (target - d.pivot.rotation.y) * (1 - Math.exp(-8 * dt));
      }
      for (const intr of interiors) {
        const visible = playerPos.distanceTo(intr.center) < 55;
        intr.detailGroup.visible = visible;
      }
    }
  };
}
