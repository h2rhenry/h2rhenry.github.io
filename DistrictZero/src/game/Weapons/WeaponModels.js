import * as THREE from 'three';

/**
 * Builds stylized-realism First-Person Viewmodel meshes:
 * - Dedicated left & right FPS arms (jacket sleeves matching protagonist + tactical gloves)
 * - AKM placeholder mesh (wood stock, receiver, curved mag, gas tube, barrel, iron sights)
 * - M700 placeholder mesh (composite stock, receiver, bolt handle, scope rail, long barrel)
 *
 * Every mesh is tagged `userData.isViewmodel = true` so raycasts ignore it cleanly.
 */
export function buildFirstPersonArms(isRifleMode = true) {
  const arms = new THREE.Group();
  arms.name = 'fps_arms';

  const sleeveMat = new THREE.MeshStandardMaterial({ color: '#1f4e79', roughness: 0.72, metalness: 0.05 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: '#162f49', roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#e2b99b', roughness: 0.62 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: '#1e242b', roughness: 0.75, metalness: 0.1 });

  // Right arm (trigger hand)
  const rightArm = new THREE.Group();
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.082, 0.36), sleeveMat);
  rSleeve.position.set(0.075, -0.095, 0.25);
  rSleeve.rotation.set(0.28, -0.22, 0.06);
  rightArm.add(rSleeve);

  const rCuff = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.045), cuffMat);
  rCuff.position.set(0.038, -0.058, 0.09);
  rCuff.rotation.set(0.28, -0.22, 0.06);
  rightArm.add(rCuff);

  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.072, 0.095), gloveMat);
  rHand.position.set(0.008, -0.058, 0.032);
  rightArm.add(rHand);

  const rThumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.048), skinMat);
  rThumb.position.set(-0.026, -0.035, 0.028);
  rightArm.add(rThumb);

  // Left arm (support hand gripping foregrip/handguard)
  const leftArm = new THREE.Group();
  const lReachZ = isRifleMode ? -0.21 : -0.18;
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.082, 0.42), sleeveMat);
  lSleeve.position.set(-0.155, -0.105, 0.06);
  lSleeve.rotation.set(0.22, 0.52, -0.08);
  leftArm.add(lSleeve);

  const lCuff = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.045), cuffMat);
  lCuff.position.set(-0.07, -0.068, lReachZ + 0.11);
  lCuff.rotation.set(0.22, 0.52, -0.08);
  leftArm.add(lCuff);

  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.062, 0.1), gloveMat);
  lHand.position.set(-0.015, -0.048, lReachZ);
  lHand.rotation.set(0, 0.2, 0.12);
  leftArm.add(lHand);

  arms.add(rightArm, leftArm);
  tagViewmodel(arms);
  return { root: arms, rightArm, leftArm };
}

export function buildAKMModel() {
  const gun = new THREE.Group();
  gun.name = 'weapon_akm';

  const steelMat = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.42, metalness: 0.78 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1b1f24', roughness: 0.38, metalness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#7c4524', roughness: 0.68, metalness: 0.05 });

  // Receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.082, 0.28), steelMat);
  receiver.position.set(0, 0.01, -0.05);
  gun.add(receiver);

  // Dust cover (slightly rounded top feel)
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.25), darkMetalMat);
  cover.position.set(0, 0.055, -0.04);
  gun.add(cover);

  // Wooden stock
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.086, 0.22), woodMat);
  stock.position.set(0, -0.012, 0.18);
  stock.rotation.x = -0.09;
  gun.add(stock);

  // Pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.095, 0.046), woodMat);
  grip.position.set(0, -0.068, 0.042);
  grip.rotation.x = 0.28;
  gun.add(grip);

  // Curved magazine
  const magUpper = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095, 0.056), darkMetalMat);
  magUpper.position.set(0, -0.065, -0.105);
  magUpper.rotation.x = -0.2;
  gun.add(magUpper);

  const magLower = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.085, 0.052), darkMetalMat);
  magLower.position.set(0, -0.13, -0.135);
  magLower.rotation.x = -0.45;
  gun.add(magLower);

  // Handguard (wood)
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.056, 0.175), woodMat);
  handguard.position.set(0, 0.008, -0.265);
  gun.add(handguard);

  // Gas tube
  const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.19, 10), steelMat);
  gasTube.rotation.x = Math.PI / 2;
  gasTube.position.set(0, 0.052, -0.28);
  gun.add(gasTube);

  // Barrel + slant brake
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.34, 12), darkMetalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.025, -0.42);
  gun.add(barrel);

  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzle_point';
  muzzle.position.set(0, 0.025, -0.6);
  gun.add(muzzle);

  // Front & rear iron sights
  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.045), darkMetalMat);
  rearSight.position.set(0, 0.072, -0.17);
  gun.add(rearSight);

  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.038, 0.02), darkMetalMat);
  frontSight.position.set(0, 0.055, -0.53);
  gun.add(frontSight);

  tagViewmodel(gun);
  return { root: gun, muzzlePoint: muzzle };
}

export function buildM700Model() {
  const gun = new THREE.Group();
  gun.name = 'weapon_m700';

  const polymerMat = new THREE.MeshStandardMaterial({ color: '#394149', roughness: 0.78, metalness: 0.08 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: '#1d2228', roughness: 0.34, metalness: 0.85 });
  const metalAccent = new THREE.MeshStandardMaterial({ color: '#4c5661', roughness: 0.4, metalness: 0.72 });

  // Matte tactical rifle stock & forend
  const stockRear = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.086, 0.28), polymerMat);
  stockRear.position.set(0, -0.022, 0.2);
  stockRear.rotation.x = -0.06;
  gun.add(stockRear);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.062, 0.42), polymerMat);
  body.position.set(0, -0.008, -0.11);
  gun.add(body);

  // Receiver
  const receiver = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), barrelMat);
  receiver.rotation.x = Math.PI / 2;
  receiver.position.set(0, 0.032, -0.06);
  gun.add(receiver);

  // Bolt handle (signature bolt-action detail)
  const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.045, 8), metalAccent);
  boltStem.rotation.z = Math.PI / 2;
  boltStem.position.set(0.034, 0.026, -0.01);
  gun.add(boltStem);

  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), barrelMat);
  boltKnob.position.set(0.056, 0.022, -0.01);
  gun.add(boltKnob);

  // Heavy fluted barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.56, 14), barrelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.034, -0.44);
  gun.add(barrel);

  // Scope rail + optic housing
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.16), metalAccent);
  rail.position.set(0, 0.06, -0.08);
  gun.add(rail);

  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 14), barrelMat);
  scopeTube.rotation.x = Math.PI / 2;
  scopeTube.position.set(0, 0.088, -0.085);
  gun.add(scopeTube);

  const scopeLensFront = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.019, 0.065, 14), barrelMat);
  scopeLensFront.rotation.x = Math.PI / 2;
  scopeLensFront.position.set(0, 0.088, -0.22);
  gun.add(scopeLensFront);

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#60a5fa',
    emissive: '#1d4ed8',
    emissiveIntensity: 0.2,
    roughness: 0.1,
    metalness: 0.9
  });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.016, 12), glassMat);
  lens.position.set(0, 0.088, 0.036);
  gun.add(lens);

  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzle_point';
  muzzle.position.set(0, 0.034, -0.74);
  gun.add(muzzle);

  tagViewmodel(gun);
  return { root: gun, muzzlePoint: muzzle };
}

function tagViewmodel(obj) {
  obj.traverse((child) => {
    child.userData.isViewmodel = true;
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
      child.frustumCulled = false;
    }
  });
}
