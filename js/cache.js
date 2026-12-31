/**
 * RAMRIL WEATHER — Cache Layer (LocalStorage)
 * RAMRIL STUDIO
 * Persists latest valid weather snapshots with schema versioning and corruption safety.
 * Works cleanly on GitHub Pages and degrades gracefully if storage is blocked or full.
 */

const CACHE_KEY = "ramril_weather_cache_v1";
const SCHEMA_VERSION = 1;

/**
 * Safely check if localStorage is accessible.
 * @returns {boolean}
 */
function hasStorage() {
  try {
    const testKey = "__ramril_ls_probe__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Read the full cache envelope.
 * @returns {{ version: number, local: object|null, regions: object|null, updatedAt: number|null } | null}
 */
export function readCache() {
  if (!hasStorage()) return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || parsed.version !== SCHEMA_VERSION) {
      return null;
    }
    return {
      version: SCHEMA_VERSION,
      local: parsed.local && typeof parsed.local === "object" ? parsed.local : null,
      regions: parsed.regions && typeof parsed.regions === "object" ? parsed.regions : null,
      updatedAt: typeof parsed.updatedAt === "number" && Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : null
    };
  } catch {
    return null;
  }
}

/**
 * Write or partially update the cache envelope.
 * @param {{ local?: object|null, regions?: object|null, updatedAt?: number }} patch
 * @returns {boolean} True if persisted successfully
 */
export function writeCache(patch) {
  if (!hasStorage()) return false;
  try {
    const existing = readCache() || {
      version: SCHEMA_VERSION,
      local: null,
      regions: null,
      updatedAt: null
    };
    const next = {
      version: SCHEMA_VERSION,
      local: patch.local !== undefined ? patch.local : existing.local,
      regions: patch.regions !== undefined ? patch.regions : existing.regions,
      updatedAt: typeof patch.updatedAt === "number" ? patch.updatedAt : Date.now()
    };
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/**
 * Return cache age in milliseconds, or Infinity when missing.
 * @param {object|null} cacheData
 * @returns {number}
 */
export function getCacheAgeMs(cacheData) {
  if (!cacheData || typeof cacheData.updatedAt !== "number") return Number.POSITIVE_INFINITY;
  return Math.max(0, Date.now() - cacheData.updatedAt);
}

/**
 * Clear stored weather cache (useful for debugging or hard reset).
 */
export function clearCache() {
  if (!hasStorage()) return;
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore storage errors silently
  }
}
