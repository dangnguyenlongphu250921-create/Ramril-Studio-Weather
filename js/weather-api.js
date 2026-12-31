/**
 * RAMRIL WEATHER — Weather API Provider Module
 * RAMRIL STUDIO
 * Isolated data layer backed by Open-Meteo (free, no API key, CORS-enabled).
 * To swap providers in the future, replace only the fetch/normalize functions here.
 *
 * Verified Coordinates Source:
 * - Default Local: Tân Long, Cần Thơ, Việt Nam
 *   9°31'29"N, 105°40'17"E => 9.5247, 105.6714 (vi.wikipedia.org/wiki/Tân_Long,_Cần_Thơ)
 * - Representative Vietnam Cities: countrycoordinate.com/country-vietnam
 */

import { TIMEZONE, isValidNumber } from "./utils.js";

export const API_PROVIDER = {
  name: "Open-Meteo",
  url: "https://open-meteo.com/",
  license: "CC BY 4.0",
  endpoint: "https://api.open-meteo.com/v1/forecast",
  geocodingEndpoint: "https://geocoding-api.open-meteo.com/v1/search",
  timeoutMs: 10000
};

export const DEFAULT_LOCATION = {
  name: "Tân Long",
  regionLabel: "Cần Thơ, Việt Nam",
  latitude: 9.5247,
  longitude: 105.6714,
  coordsDisplay: "9°31′29″N · 105°40′17″E",
  timezone: TIMEZONE
};

/**
 * Representative cities for Northern, Central, and Southern Vietnam.
 * All coordinates are verified geographic coordinates.
 */
export const REGION_DEFINITIONS = [
  {
    id: "north",
    code: "VN-N",
    name: "NORTHERN VIETNAM",
    nameVi: "Miền Bắc",
    cities: [
      { id: "hanoi", name: "Hà Nội", latitude: 21.0278, longitude: 105.8342 },
      { id: "haiphong", name: "Hải Phòng", latitude: 20.8449, longitude: 106.6881 },
      { id: "halong", name: "Hạ Long", latitude: 20.9101, longitude: 107.1839 }
    ]
  },
  {
    id: "central",
    code: "VN-C",
    name: "CENTRAL VIETNAM",
    nameVi: "Miền Trung",
    cities: [
      { id: "hue", name: "Huế", latitude: 16.4498, longitude: 107.5624 },
      { id: "danang", name: "Đà Nẵng", latitude: 16.0544, longitude: 108.2022 },
      { id: "nhatrang", name: "Nha Trang", latitude: 12.2388, longitude: 109.1967 }
    ]
  },
  {
    id: "south",
    code: "VN-S",
    name: "SOUTHERN VIETNAM",
    nameVi: "Miền Nam",
    cities: [
      { id: "hcmc", name: "TP. Hồ Chí Minh", latitude: 10.8231, longitude: 106.6297 },
      { id: "cantho", name: "Cần Thơ", latitude: 10.0452, longitude: 105.7469 },
      { id: "vungtau", name: "Vũng Tàu", latitude: 10.4114, longitude: 107.1362 }
    ]
  }
];

/**
 * Fetch wrapper with AbortController timeout and structured error classification.
 * @param {string} url
 * @param {number} [timeoutMs]
 * @returns {Promise<any>}
 */
async function fetchJSONWithTimeout(url, timeoutMs = API_PROVIDER.timeoutMs) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const err = new Error("Thiết bị đang ngoại tuyến (Offline).");
    err.code = "OFFLINE";
    throw err;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      const err = new Error(`API phản hồi lỗi HTTP ${response.status}`);
      err.code = "HTTP_ERROR";
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    if (!data || typeof data !== "object") {
      const err = new Error("Dữ liệu trả về không hợp lệ.");
      err.code = "INVALID_DATA";
      throw err;
    }
    return data;
  } catch (err) {
    if (err && err.name === "AbortError") {
      const timeoutErr = new Error("Hết thời gian chờ phản hồi API (Timeout).");
      timeoutErr.code = "TIMEOUT";
      throw timeoutErr;
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Fetch & normalize complete local weather, hourly forecast, UV, and sun times.
 * @param {{ latitude: number, longitude: number, name?: string, regionLabel?: string }} location
 * @returns {Promise<object>}
 */
export async function fetchLocalWeather(location = DEFAULT_LOCATION) {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "wind_speed_10m",
      "wind_direction_10m"
    ].join(","),
    hourly: [
      "temperature_2m",
      "precipitation_probability",
      "weather_code",
      "wind_speed_10m",
      "uv_index"
    ].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "sunrise",
      "sunset",
      "uv_index_max",
      "precipitation_probability_max"
    ].join(","),
    wind_speed_unit: "kmh",
    timezone: TIMEZONE,
    forecast_days: "2"
  });

  const url = `${API_PROVIDER.endpoint}?${params.toString()}`;
  const raw = await fetchJSONWithTimeout(url);

  if (!raw.current || !raw.hourly || !raw.daily) {
    const err = new Error("Thiếu khối dữ liệu thời tiết bắt buộc từ API.");
    err.code = "MISSING_DATA";
    throw err;
  }

  const c = raw.current;
  const d = raw.daily;
  const h = raw.hourly;

  if (!isValidNumber(c.temperature_2m)) {
    const err = new Error("Nhiệt độ hiện tại không hợp lệ hoặc bị thiếu.");
    err.code = "INVALID_DATA";
    throw err;
  }

  // Extract current UV & current rain probability from matching hourly slot when available
  const currentSlotTime = typeof c.time === "string" ? c.time.slice(0, 13) + ":00" : "";
  const slotIdx = Array.isArray(h.time) ? h.time.indexOf(currentSlotTime) : -1;
  const safeIdx = slotIdx >= 0 ? slotIdx : 0;

  const currentUv = Array.isArray(h.uv_index) && isValidNumber(h.uv_index[safeIdx]) ? h.uv_index[safeIdx] : null;
  const currentRainProb =
    Array.isArray(h.precipitation_probability) && isValidNumber(h.precipitation_probability[safeIdx])
      ? h.precipitation_probability[safeIdx]
      : null;

  return {
    location: {
      name: location.name || DEFAULT_LOCATION.name,
      regionLabel: location.regionLabel || DEFAULT_LOCATION.regionLabel,
      latitude: location.latitude,
      longitude: location.longitude,
      coordsDisplay: location.coordsDisplay || `${location.latitude.toFixed(4)}°N · ${location.longitude.toFixed(4)}°E`,
      timezone: raw.timezone || TIMEZONE
    },
    current: {
      time: c.time || null,
      temperature: isValidNumber(c.temperature_2m) ? c.temperature_2m : null,
      apparentTemperature: isValidNumber(c.apparent_temperature) ? c.apparent_temperature : null,
      humidity: isValidNumber(c.relative_humidity_2m) ? c.relative_humidity_2m : null,
      windSpeed: isValidNumber(c.wind_speed_10m) ? c.wind_speed_10m : null,
      windDirection: isValidNumber(c.wind_direction_10m) ? c.wind_direction_10m : null,
      weatherCode: isValidNumber(c.weather_code) ? c.weather_code : null,
      isDay: isValidNumber(c.is_day) ? c.is_day : 1,
      precipitation: isValidNumber(c.precipitation) ? c.precipitation : null,
      uvIndex: currentUv,
      rainProbability: currentRainProb
    },
    daily: {
      tempMax: Array.isArray(d.temperature_2m_max) && isValidNumber(d.temperature_2m_max[0]) ? d.temperature_2m_max[0] : null,
      tempMin: Array.isArray(d.temperature_2m_min) && isValidNumber(d.temperature_2m_min[0]) ? d.temperature_2m_min[0] : null,
      sunrise: Array.isArray(d.sunrise) ? d.sunrise[0] || null : null,
      sunset: Array.isArray(d.sunset) ? d.sunset[0] || null : null,
      uvIndexMax: Array.isArray(d.uv_index_max) && isValidNumber(d.uv_index_max[0]) ? d.uv_index_max[0] : null,
      rainProbMax:
        Array.isArray(d.precipitation_probability_max) && isValidNumber(d.precipitation_probability_max[0])
          ? d.precipitation_probability_max[0]
          : null
    },
    hourly: {
      time: Array.isArray(h.time) ? h.time : [],
      temperature: Array.isArray(h.temperature_2m) ? h.temperature_2m : [],
      precipitationProbability: Array.isArray(h.precipitation_probability) ? h.precipitation_probability : [],
      weatherCode: Array.isArray(h.weather_code) ? h.weather_code : [],
      windSpeed: Array.isArray(h.wind_speed_10m) ? h.wind_speed_10m : [],
      uvIndex: Array.isArray(h.uv_index) ? h.uv_index : []
    },
    fetchedAt: Date.now()
  };
}

/**
 * Fetch current weather for all 9 representative Vietnamese cities.
 * Uses Open-Meteo's batch multi-coordinate endpoint (1 request instead of 9).
 * If the batch request fails, automatically falls back to individual parallel requests
 * so one failing city cannot crash the entire regions panel.
 * @returns {Promise<{ regions: Array<object>, fetchedAt: number, hasPartialError: boolean }>}
 */
export async function fetchVietnamRegionsWeather() {
  const flatCities = REGION_DEFINITIONS.flatMap((region) =>
    region.cities.map((city) => ({ ...city, regionId: region.id }))
  );

  const cityResults = new Map();

  // Attempt 1: Single batch request (zero redundant HTTP calls)
  try {
    const lats = flatCities.map((c) => c.latitude).join(",");
    const lons = flatCities.map((c) => c.longitude).join(",");
    const params = new URLSearchParams({
      latitude: lats,
      longitude: lons,
      current: "temperature_2m,weather_code,is_day",
      timezone: TIMEZONE
    });
    const payload = await fetchJSONWithTimeout(`${API_PROVIDER.endpoint}?${params.toString()}`);
    const list = Array.isArray(payload) ? payload : [payload];

    flatCities.forEach((city, idx) => {
      const entry = list[idx];
      const temp = entry && entry.current ? entry.current.temperature_2m : null;
      const code = entry && entry.current ? entry.current.weather_code : null;
      const isDay = entry && entry.current ? entry.current.is_day : 1;

      if (isValidNumber(temp)) {
        cityResults.set(city.id, {
          ...city,
          temp,
          weatherCode: isValidNumber(code) ? code : null,
          isDay: isValidNumber(isDay) ? isDay : 1,
          ok: true,
          error: null
        });
      } else {
        cityResults.set(city.id, {
          ...city,
          temp: null,
          weatherCode: null,
          isDay: 1,
          ok: false,
          error: "MISSING"
        });
      }
    });
  } catch {
    // Attempt 2: Per-city isolated fallback (one failed city never breaks others)
    const settled = await Promise.allSettled(
      flatCities.map(async (city) => {
        const params = new URLSearchParams({
          latitude: String(city.latitude),
          longitude: String(city.longitude),
          current: "temperature_2m,weather_code,is_day",
          timezone: TIMEZONE
        });
        const entry = await fetchJSONWithTimeout(`${API_PROVIDER.endpoint}?${params.toString()}`, 8000);
        const temp = entry && entry.current ? entry.current.temperature_2m : null;
        if (!isValidNumber(temp)) {
          throw new Error("INVALID_TEMP");
        }
        return {
          ...city,
          temp,
          weatherCode: entry.current && isValidNumber(entry.current.weather_code) ? entry.current.weather_code : null,
          isDay: entry.current && isValidNumber(entry.current.is_day) ? entry.current.is_day : 1,
          ok: true,
          error: null
        };
      })
    );

    settled.forEach((res, idx) => {
      const city = flatCities[idx];
      if (res.status === "fulfilled") {
        cityResults.set(city.id, res.value);
      } else {
        cityResults.set(city.id, {
          ...city,
          temp: null,
          weatherCode: null,
          isDay: 1,
          ok: false,
          error: res.reason?.code || "FETCH_FAIL"
        });
      }
    });
  }

  let hasPartialError = false;
  const regions = REGION_DEFINITIONS.map((region) => {
    const cities = region.cities.map((c) => {
      const res = cityResults.get(c.id);
      if (!res || !res.ok) hasPartialError = true;
      return res || { ...c, temp: null, weatherCode: null, isDay: 1, ok: false, error: "MISSING" };
    });
    return {
      id: region.id,
      code: region.code,
      name: region.name,
      nameVi: region.nameVi,
      cities
    };
  });

  return {
    regions,
    fetchedAt: Date.now(),
    hasPartialError
  };
}

/**
 * Optional Geocoding helper (kept ready for future search expansion & error handling).
 * @param {string} query
 * @returns {Promise<{ name: string, latitude: number, longitude: number, regionLabel: string } | null>}
 */
export async function geocodeCity(query) {
  const clean = typeof query === "string" ? query.trim() : "";
  if (!clean) return null;
  try {
    const params = new URLSearchParams({
      name: clean,
      count: "1",
      language: "vi",
      format: "json"
    });
    const data = await fetchJSONWithTimeout(`${API_PROVIDER.geocodingEndpoint}?${params.toString()}`, 8000);
    const first = Array.isArray(data.results) ? data.results[0] : null;
    if (!first || !isValidNumber(first.latitude) || !isValidNumber(first.longitude)) {
      return null;
    }
    return {
      name: first.name,
      latitude: first.latitude,
      longitude: first.longitude,
      regionLabel: [first.admin1, first.country].filter(Boolean).join(", ")
    };
  } catch (err) {
    const geoErr = new Error(err?.message || "Lỗi định vị geocoding.");
    geoErr.code = "GEOCODING_ERROR";
    throw geoErr;
  }
}
