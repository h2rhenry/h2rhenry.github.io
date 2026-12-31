/**
 * Distance-based World Streaming / LOD coordinator for the 4 city districts.
 * Keeps far districts rendered cheaply by disabling unnecessary shadow casting on distant meshes.
 */
export class WorldStreaming {
  constructor(districtGroups) {
    this._groups = districtGroups || [];
    this._accum = 0;
  }

  update(dt, focusPos) {
    this._accum += dt;
    if (this._accum < 0.4) return;
    this._accum = 0;

    for (const grp of this._groups) {
      const center = grp.userData.center;
      if (!center) continue;
      const dist = focusPos.distanceTo(center);
      const castShadows = dist < 115;

      if (grp.userData._shadowsOn !== castShadows) {
        grp.userData._shadowsOn = castShadows;
        grp.traverse((obj) => {
          if (obj.isMesh && obj.userData.surfaceType !== 'dirt') {
            obj.castShadow = castShadows;
          }
        });
      }
    }
  }
}
