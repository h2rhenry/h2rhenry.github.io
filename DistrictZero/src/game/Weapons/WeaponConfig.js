import weaponsJson from '../../data/weaponsConfig.json';

export function getWeaponConfig(weaponId) {
  const cfg = weaponsJson.weapons[weaponId];
  if (!cfg) {
    throw new Error(`[WeaponConfig] Unknown weapon id: ${weaponId}`);
  }
  return cfg;
}

export function getAllWeaponIds() {
  return Object.keys(weaponsJson.weapons);
}
