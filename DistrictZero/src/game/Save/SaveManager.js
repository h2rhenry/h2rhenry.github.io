const SAVE_KEY = 'district_zero_save_v7';
const LEGACY_KEYS = ['district_zero_save_v6', 'district_zero_save_v5', 'district_zero_save_v4'];
const SCHEMA_VERSION = 7;

/**
 * localStorage Save/Load system for District Zero (Phase 8 schema v7).
 * Saves campaign mission states, objectives, reputation, side activities,
 * discovered secrets, inventory, economy, vehicles (with paintColor),
 * breakables, and time with legacy migration (v6/v5/v4 -> v7).
 */
export class SaveManager {
  save(payload) {
    try {
      const data = {
        version: SCHEMA_VERSION,
        timestamp: Date.now(),
        player: payload.player || null,
        timeHour: typeof payload.timeHour === 'number' ? payload.timeHour : null,
        vehicles: Array.isArray(payload.vehicles) ? payload.vehicles : [],
        inventory: payload.inventory && typeof payload.inventory === 'object' ? payload.inventory : {},
        brokenObjectIds: Array.isArray(payload.brokenObjectIds) ? payload.brokenObjectIds : [],
        missions: payload.missions || null,
        progression: payload.progression || null,
        completedActivities: Array.isArray(payload.completedActivities) ? payload.completedActivities : [],
        discoveredSecrets: Array.isArray(payload.discoveredSecrets) ? payload.discoveredSecrets : []
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      return { ok: true, timestamp: data.timestamp };
    } catch (err) {
      return { ok: false, error: err?.message || 'Save failed' };
    }
  }

  load() {
    try {
      let raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        for (const legacy of LEGACY_KEYS) {
          const prev = localStorage.getItem(legacy);
          if (prev) {
            raw = prev;
            break;
          }
        }
      }
      if (!raw) return { ok: false, error: 'Chưa có dữ liệu lưu.' };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.version !== 'number') {
        return { ok: false, error: 'Dữ liệu lưu bị lỗi hoặc không hợp lệ.' };
      }
      return {
        ok: true,
        migrated: parsed.version < SCHEMA_VERSION,
        data: {
          version: SCHEMA_VERSION,
          player: parsed.player || null,
          timeHour: typeof parsed.timeHour === 'number' ? parsed.timeHour : null,
          vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : [],
          inventory: parsed.inventory && typeof parsed.inventory === 'object' ? parsed.inventory : {},
          brokenObjectIds: Array.isArray(parsed.brokenObjectIds) ? parsed.brokenObjectIds : [],
          missions: parsed.missions || null,
          progression: parsed.progression || null,
          completedActivities: Array.isArray(parsed.completedActivities) ? parsed.completedActivities : [],
          discoveredSecrets: Array.isArray(parsed.discoveredSecrets) ? parsed.discoveredSecrets : []
        }
      };
    } catch (err) {
      return { ok: false, error: err?.message || 'Load failed' };
    }
  }

  hasSave() {
    try {
      if (localStorage.getItem(SAVE_KEY)) return true;
      return LEGACY_KEYS.some((k) => Boolean(localStorage.getItem(k)));
    } catch {
      return false;
    }
  }
}
