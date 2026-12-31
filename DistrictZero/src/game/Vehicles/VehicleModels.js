import * as THREE from 'three';

/**
 * Stylized-realism vehicle mesh builder (chassis, cabin, tinted glass, wheels,
 * controllable headlights and brake lights).
 * Supports types: 'sedan', 'suv', 'pickup', 'van'.
 * Exposes `paintMat` so garages can customize paint color live.
 */
export function buildVehicleModel(bodyColor = '#2563eb', type = 'sedan') {
  const root = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.28,
    metalness: 0.65
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.12,
    metalness: 0.9
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.85 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fff7d6',
    emissive: '#ffe49e',
    emissiveIntensity: 0.3
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: '#7f1d1d',
    emissive: '#ef4444',
    emissiveIntensity: 0.2
  });

  const isSuv = type === 'suv';
  const isPickup = type === 'pickup';
  const isVan = type === 'van';

  const chassisW = isVan ? 2.08 : isPickup ? 2.02 : 1.96;
  const chassisH = isVan ? 0.78 : isSuv || isPickup ? 0.74 : 0.68;
  const chassisL = isPickup ? 4.65 : isVan ? 4.55 : 4.35;

  // Lower chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(chassisW, chassisH, chassisL), paintMat);
  chassis.position.y = chassisH * 0.5 + 0.34;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  chassis.userData.surfaceType = 'metal';
  root.add(chassis);

  // Cabin upper
  const cabinW = isVan ? 1.98 : isPickup ? 1.82 : isSuv ? 1.84 : 1.74;
  const cabinH = isVan ? 1.05 : isSuv ? 0.72 : 0.56;
  const cabinL = isVan ? 3.55 : isPickup ? 1.55 : isSuv ? 2.75 : 2.25;
  const cabinZ = isPickup ? 0.35 : isVan ? -0.1 : isSuv ? -0.22 : -0.15;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabinW, cabinH, cabinL), paintMat);
  cabin.position.set(0, chassis.position.y + chassisH * 0.5 + cabinH * 0.5 - 0.04, cabinZ);
  cabin.castShadow = true;
  cabin.userData.surfaceType = 'metal';
  root.add(cabin);

  // Pickup open cargo bed rim
  if (isPickup) {
    const bedMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9 });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.14, 1.72), bedMat);
    bed.position.set(0, chassis.position.y + chassisH * 0.5 + 0.04, -1.32);
    root.add(bed);
  }

  // Windshield + rear/side glass band
  const glassL = isVan ? 1.35 : cabinL * 0.86;
  const glassZ = isVan ? 0.98 : cabinZ;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(cabinW + 0.04, Math.min(0.48, cabinH * 0.76), glassL), glassMat);
  glass.position.set(0, cabin.position.y + (isVan ? 0.08 : 0), glassZ);
  glass.userData.surfaceType = 'metal';
  root.add(glass);

  // Headlights (front is +Z local forward)
  const frontZ = chassisL * 0.5 + 0.01;
  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), headlightMat);
    hl.position.set(sx, 0.72, frontZ);
    root.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.08), brakeMat);
    tl.position.set(sx, 0.74, -frontZ);
    root.add(tl);
  }

  // Wheels
  const wheels = [];
  const wheelZ = chassisL * 0.31;
  const wheelX = chassisW * 0.49;
  const wheelCoords = [
    [-wheelX, 0.36, wheelZ],
    [wheelX, 0.36, wheelZ],
    [-wheelX, 0.36, -wheelZ],
    [wheelX, 0.36, -wheelZ]
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const wPivot = new THREE.Group();
    wPivot.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14), wheelMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wPivot.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    wPivot.add(rim);
    root.add(wPivot);
    wheels.push(wPivot);
  }

  return { root, wheels, headlightMat, brakeMat, paintMat };
}
