/**
 * Helper checking proximity to player-drivable vehicles for `[E] Enter / Exit Vehicle`.
 */
export class VehicleInteraction {
  constructor(enterDistance = 3.8) {
    this.enterDistance = enterDistance;
  }

  findNearestVehicle(playerPos, vehicles) {
    let best = null;
    let bestDist = this.enterDistance;
    for (const v of vehicles) {
      const d = playerPos.distanceTo(v.position);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }
}
