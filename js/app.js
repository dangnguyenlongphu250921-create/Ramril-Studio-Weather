/**
 * RAMRIL WEATHER — Main Application Controller
 * RAMRIL STUDIO
 *
 * Autonomous Operation Lifecycle:
 * 1. Hydrates instantly from localStorage cache (zero blank screen flash).
 * 2. Automatically fetches live Local Weather + Hourly + Sun + Vietnam 3-Region data.
 * 3. Auto-refreshes every 20 minutes while page is active.
 * 4. On tab return (visibilitychange) or network reconnect (online), refreshes only
 *    if data is stale (>= 10 min) or previously failed/offline (prevents redundant calls).
 * 5. Note: GitHub Pages is static hosting; browsers cannot execute JS when a tab is closed.
 *    Reopening the site triggers immediate freshness verification and update.
 */

import { getCacheAgeMs, readCache, writeCache } from "./cache.js";
import { renderHourlyForecast } from "./forecast.js";
import { renderRegions } from "./regions.js";
import {
  API_PROVIDER,
  DEFAULT_LOCATION,
  fetchLocalWeather,
  fetchVietnamRegionsWeather
} from "./weather-api.js";
import {
  classifyUV,
  extractHourMinute,
  formatDuration,
  formatMetric,
  formatTemp,
  formatTimestampVN,
  formatWindDirection,
  getWeatherIconSVG,
  isValidNumber,
  mapWeatherCode,
  parseVNLocalISO
} from "./utils.js";

const AUTO_REFRESH_INTERVAL_MS = 20 * 60 * 1000; // 20 minutes
const STALE_THRESHOLD_MS = 10 * 60 * 1000; // 10 minutes
const MIN_MANUAL_COOLDOWN_MS = 3000; // prevent spam tapping

const state = {
  inFlight: false,
  lastAttemptAt: 0,
  lastUpdatedAt: null,
  status: "LOADING", // LOADING | LIVE | CACHED | OFFLINE | ERROR
  localData: null,
  regionsData: null,
  refreshTimerId: null,
  sunTimerId: null
};

const dom = {};

function cacheDOM() {
  dom.statusPill = document.getElementById("status-pill");
  dom.statusText = document.getElementById("status-text");
  dom.headerUpdated = document.getElementById("header-updated");
  dom.retryBtn = document.getElementById("retry-btn");
  dom.noticeBar = document.getElementById("notice-bar");
  dom.noticeText = document.getElementById("notice-text");

  // Local Hero
  dom.locationName = document.getElementById("location-name");
  dom.locationSub = document.getElementById("location-sub");
  dom.locationCoords = document.getElementById("location-coords");
  dom.heroTemp = document.getElementById("hero-temp");
  dom.heroIcon = document.getElementById("hero-icon");
  dom.heroCondition = document.getElementById("hero-condition");
  dom.heroCodeTag = document.getElementById("hero-code-tag");
  dom.heroFeels = document.getElementById("hero-feels");
  dom.heroHigh = document.getElementById("hero-high");
  dom.heroLow = document.getElementById("hero-low");

  // Weather Details
  dom.detailHumidity = document.getElementById("detail-humidity");
  dom.detailHumidityBar = document.getElementById("detail-humidity-bar");
  dom.detailWind = document.getElementById("detail-wind");
  dom.detailWindDir = document.getElementById("detail-wind-dir");
  dom.detailWindArrow = document.getElementById("detail-wind-arrow");
  dom.detailUV = document.getElementById("detail-uv");
  dom.detailUVLabel = document.getElementById("detail-uv-label");
  dom.detailUVBar = document.getElementById("detail-uv-bar");
  dom.detailRain = document.getElementById("detail-rain");
  dom.detailRainMax = document.getElementById("detail-rain-max");
  dom.detailRainBar = document.getElementById("detail-rain-bar");

  // Hourly & Regions
  dom.hourlyList = document.getElementById("hourly-list");
  dom.regionsGrid = document.getElementById("regions-grid");

  // Sun Info
  dom.sunriseTime = document.getElementById("sunrise-time");
  dom.sunsetTime = document.getElementById("sunset-time");
  dom.daylightProgress = document.getElementById("daylight-progress");
  dom.daylightMarker = document.getElementById("daylight-marker");
  dom.daylightPct = document.getElementById("daylight-pct");
  dom.daylightMeta = document.getElementById("daylight-meta");

  // Footer
  dom.footerSource = document.getElementById("footer-source");
  dom.footerUpdated = document.getElementById("footer-updated");
  dom.footerCycle = document.getElementById("footer-cycle");
}

/**
 * Update header status badge & timestamp.
 * @param {"LOADING"|"LIVE"|"CACHED"|"OFFLINE"|"ERROR"} status
 * @param {string} [customNotice]
 */
function setStatus(status, customNotice = "") {
  state.status = status;
  if (dom.statusPill) {
    dom.statusPill.dataset.status = status.toLowerCase();
  }
  const labels = {
    LOADING: "LOADING",
    LIVE: "LIVE",
    CACHED: "CACHED",
    OFFLINE: "OFFLINE",
    ERROR: "ERROR"
  };
  if (dom.statusText) dom.statusText.textContent = labels[status] || status;

  const tsText = formatTimestampVN(state.lastUpdatedAt);
  if (dom.headerUpdated) dom.headerUpdated.textContent = tsText;
  if (dom.footerUpdated) dom.footerUpdated.textContent = tsText;

  if (dom.noticeBar && dom.noticeText) {
    if (customNotice) {
      dom.noticeText.textContent = customNotice;
      dom.noticeBar.hidden = false;
      dom.noticeBar.dataset.level = status.toLowerCase();
    } else {
      dom.noticeBar.hidden = true;
    }
  }
}

/**
 * Trigger a short geometric pulse animation on updated value elements.
 */
function triggerDataFlash() {
  const targets = document.querySelectorAll("[data-flash]");
  targets.forEach((el) => {
    el.classList.remove("is-updating");
    // Force reflow for re-triggering CSS keyframe cleanly
    void el.offsetWidth;
    el.classList.add("is-updating");
  });
}

/**
 * Render local current weather + metric cards + hourly + sun info.
 * @param {object} data
 */
function renderLocal(data) {
  if (!data || !data.current) return;

  const { location, current, daily, hourly } = data;
  const wx = mapWeatherCode(current.weatherCode, current.isDay);
  const windDir = formatWindDirection(current.windDirection);
  const uvValue = isValidNumber(current.uvIndex) ? current.uvIndex : daily?.uvIndexMax;
  const uvInfo = classifyUV(uvValue);
  const rainVal = isValidNumber(current.rainProbability) ? current.rainProbability : daily?.rainProbMax;

  if (dom.locationName) dom.locationName.textContent = (location?.name || DEFAULT_LOCATION.name).toUpperCase();
  if (dom.locationSub) dom.locationSub.textContent = location?.regionLabel || DEFAULT_LOCATION.regionLabel;
  if (dom.locationCoords) dom.locationCoords.textContent = location?.coordsDisplay || DEFAULT_LOCATION.coordsDisplay;

  if (dom.heroTemp) dom.heroTemp.textContent = formatTemp(current.temperature, 1);
  if (dom.heroIcon) dom.heroIcon.innerHTML = getWeatherIconSVG(wx.icon, "wx-icon wx-icon--hero");
  if (dom.heroCondition) dom.heroCondition.textContent = wx.label;
  if (dom.heroCodeTag) dom.heroCodeTag.textContent = wx.codeTag;
  if (dom.heroFeels) dom.heroFeels.textContent = `${formatTemp(current.apparentTemperature, 1)}°C`;
  if (dom.heroHigh) dom.heroHigh.textContent = `${formatTemp(daily?.tempMax, 1)}°`;
  if (dom.heroLow) dom.heroLow.textContent = `${formatTemp(daily?.tempMin, 1)}°`;

  // Details Grid
  if (dom.detailHumidity) dom.detailHumidity.textContent = formatMetric(current.humidity, "%");
  if (dom.detailHumidityBar) {
    const pct = isValidNumber(current.humidity) ? Math.max(0, Math.min(100, current.humidity)) : 0;
    dom.detailHumidityBar.style.width = `${pct}%`;
  }

  if (dom.detailWind) dom.detailWind.textContent = formatMetric(current.windSpeed, " km/h", 1);
  if (dom.detailWindDir) {
    dom.detailWindDir.textContent =
      windDir.deg !== null ? `${windDir.code} · ${windDir.label} (${windDir.deg}°)` : "Không rõ hướng";
  }
  if (dom.detailWindArrow) {
    dom.detailWindArrow.style.transform = `rotate(${windDir.deg !== null ? windDir.deg : 0}deg)`;
    dom.detailWindArrow.style.opacity = windDir.deg !== null ? "1" : "0.25";
  }

  if (dom.detailUV) dom.detailUV.textContent = isValidNumber(uvValue) ? uvValue.toFixed(1) : "--";
  if (dom.detailUVLabel) {
    dom.detailUVLabel.textContent = uvInfo.label;
    dom.detailUVLabel.dataset.level = uvInfo.level;
  }
  if (dom.detailUVBar) {
    const uvPct = isValidNumber(uvValue) ? Math.max(0, Math.min(100, (uvValue / 12) * 100)) : 0;
    dom.detailUVBar.style.width = `${uvPct}%`;
  }

  if (dom.detailRain) dom.detailRain.textContent = formatMetric(rainVal, "%");
  if (dom.detailRainMax) {
    dom.detailRainMax.textContent = isValidNumber(daily?.rainProbMax)
      ? `MAX NGÀY: ${Math.round(daily.rainProbMax)}%`
      : "MAX NGÀY: --";
  }
  if (dom.detailRainBar) {
    const rainPct = isValidNumber(rainVal) ? Math.max(0, Math.min(100, rainVal)) : 0;
    dom.detailRainBar.style.width = `${rainPct}%`;
  }

  renderHourlyForecast(dom.hourlyList, hourly, current.isDay);
  renderSunInfo(daily);
}

/**
 * Render Sunrise, Sunset, and live daylight progress bar.
 * @param {object|null} daily
 */
function renderSunInfo(daily) {
  if (!daily) return;
  const sunriseStr = extractHourMinute(daily.sunrise);
  const sunsetStr = extractHourMinute(daily.sunset);

  if (dom.sunriseTime) dom.sunriseTime.textContent = sunriseStr;
  if (dom.sunsetTime) dom.sunsetTime.textContent = sunsetStr;

  const sunriseMs = parseVNLocalISO(daily.sunrise);
  const sunsetMs = parseVNLocalISO(daily.sunset);
  if (!sunriseMs || !sunsetMs || sunsetMs <= sunriseMs) {
    if (dom.daylightProgress) dom.daylightProgress.style.width = "0%";
    if (dom.daylightMarker) dom.daylightMarker.style.left = "0%";
    if (dom.daylightPct) dom.daylightPct.textContent = "--";
    if (dom.daylightMeta) dom.daylightMeta.textContent = "Chưa có dữ liệu chu kỳ mặt trời.";
    return;
  }

  const now = Date.now();
  const totalMin = (sunsetMs - sunriseMs) / 60000;
  const rawPct = ((now - sunriseMs) / (sunsetMs - sunriseMs)) * 100;
  const clampedPct = Math.max(0, Math.min(100, rawPct));

  if (dom.daylightProgress) dom.daylightProgress.style.width = `${clampedPct.toFixed(1)}%`;
  if (dom.daylightMarker) dom.daylightMarker.style.left = `${clampedPct.toFixed(1)}%`;
  if (dom.daylightPct) dom.daylightPct.textContent = `${Math.round(clampedPct)}%`;

  if (dom.daylightMeta) {
    if (now < sunriseMs) {
      const waitMin = (sunriseMs - now) / 60000;
      dom.daylightMeta.textContent = `Còn ${formatDuration(waitMin)} đến bình minh · Ban ngày: ${formatDuration(totalMin)}`;
    } else if (now > sunsetMs) {
      dom.daylightMeta.textContent = `Đã qua hoàng hôn · Thời lượng sáng hôm nay: ${formatDuration(totalMin)}`;
    } else {
      const remainMin = (sunsetMs - now) / 60000;
      dom.daylightMeta.textContent = `Còn ${formatDuration(remainMin)} ánh sáng · Tổng ban ngày: ${formatDuration(totalMin)}`;
    }
  }
}

/**
 * Core autonomous refresh routine.
 * Uses Promise.allSettled so failure in local weather or regions never crashes the other.
 * @param {{ force?: boolean, reason?: string }} [options]
 */
async function syncWeather({ force = false, reason = "auto" } = {}) {
  const now = Date.now();

  if (state.inFlight) return;
  if (force && now - state.lastAttemptAt < MIN_MANUAL_COOLDOWN_MS && reason === "manual") {
    return;
  }

  // Browser reports offline
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    if (state.localData || state.regionsData) {
      setStatus("OFFLINE", "Mất kết nối mạng — đang hiển thị dữ liệu cache gần nhất.");
    } else {
      setStatus("OFFLINE", "Không có kết nối mạng và chưa có dữ liệu cache.");
    }
    return;
  }

  // Skip redundant fetches on tab return if cache is still fresh
  if (!force && state.status === "LIVE" && state.lastUpdatedAt && now - state.lastUpdatedAt < STALE_THRESHOLD_MS) {
    return;
  }

  state.inFlight = true;
  state.lastAttemptAt = now;
  setStatus("LOADING");
  if (dom.retryBtn) dom.retryBtn.classList.add("is-spinning");

  const [localRes, regionsRes] = await Promise.allSettled([
    fetchLocalWeather(DEFAULT_LOCATION),
    fetchVietnamRegionsWeather()
  ]);

  let localOk = false;
  let regionsOk = false;
  let partialWarning = "";

  if (localRes.status === "fulfilled") {
    state.localData = localRes.value;
    renderLocal(state.localData);
    localOk = true;
  } else if (state.localData) {
    partialWarning = "Không làm mới được thời tiết địa phương; giữ nguyên bản cache.";
  }

  if (regionsRes.status === "fulfilled") {
    state.regionsData = regionsRes.value.regions;
    renderRegions(dom.regionsGrid, state.regionsData);
    regionsOk = true;
    if (regionsRes.value.hasPartialError) {
      partialWarning = "Một số thành phố tạm thiếu dữ liệu — chỉ tính trung bình trên thành phố hợp lệ.";
    }
  } else if (state.regionsData) {
    partialWarning = "Không làm mới được dữ liệu 3 miền; giữ nguyên bản cache.";
  }

  if (localOk || regionsOk) {
    state.lastUpdatedAt = Date.now();
    writeCache({
      local: localOk ? state.localData : undefined,
      regions: regionsOk ? state.regionsData : undefined,
      updatedAt: state.lastUpdatedAt
    });
    triggerDataFlash();

    if (localOk && regionsOk) {
      setStatus("LIVE", partialWarning);
    } else {
      setStatus("CACHED", partialWarning || "Một phần dữ liệu được giữ từ cache.");
    }
  } else if (state.localData || state.regionsData) {
    setStatus(
      "CACHED",
      `API tạm gián đoạn (${localRes.reason?.code || "ERROR"}). Đang hiển thị cache lưu lúc ${formatTimestampVN(state.lastUpdatedAt)}.`
    );
  } else {
    setStatus(
      "ERROR",
      `Không thể tải dữ liệu thời tiết (${localRes.reason?.message || "Lỗi kết nối"}). Vui lòng nhấn RETRY.`
    );
  }

  state.inFlight = false;
  if (dom.retryBtn) dom.retryBtn.classList.remove("is-spinning");
}

/**
 * Hydrate UI from cached snapshot before the live network request completes.
 */
function hydrateFromCache() {
  const cached = readCache();
  if (!cached) return false;

  if (cached.local) {
    state.localData = cached.local;
    renderLocal(cached.local);
  }
  if (cached.regions) {
    state.regionsData = cached.regions;
    renderRegions(dom.regionsGrid, cached.regions);
  }
  if (cached.updatedAt) {
    state.lastUpdatedAt = cached.updatedAt;
  }

  const ageMin = Math.round(getCacheAgeMs(cached) / 60000);
  if (cached.local || cached.regions) {
    setStatus(
      "CACHED",
      `Hiển thị nhanh từ cache (${ageMin < 1 ? "vừa xong" : `${ageMin} phút trước`}) — đang đồng bộ...`
    );
    return true;
  }
  return false;
}

function setupLifecycleEvents() {
  if (dom.retryBtn) {
    dom.retryBtn.addEventListener("click", () => {
      syncWeather({ force: true, reason: "manual" });
    });
  }

  // Periodic auto-refresh every 20 minutes while page stays open
  state.refreshTimerId = window.setInterval(() => {
    if (document.visibilityState === "visible") {
      syncWeather({ force: false, reason: "interval" });
    }
  }, AUTO_REFRESH_INTERVAL_MS);

  // Update daylight bar every 60 seconds without any API call
  state.sunTimerId = window.setInterval(() => {
    if (state.localData?.daily) {
      renderSunInfo(state.localData.daily);
    }
  }, 60 * 1000);

  // Refresh when returning to tab if stale
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      const age = state.lastUpdatedAt ? Date.now() - state.lastUpdatedAt : Number.POSITIVE_INFINITY;
      if (age >= STALE_THRESHOLD_MS || state.status === "ERROR" || state.status === "OFFLINE") {
        syncWeather({ force: true, reason: "visibility" });
      }
    }
  });

  // Network reconnect / disconnect listeners
  window.addEventListener("online", () => {
    syncWeather({ force: true, reason: "reconnect" });
  });

  window.addEventListener("offline", () => {
    setStatus("OFFLINE", "Mất kết nối mạng — đang giữ dữ liệu cache gần nhất.");
  });
}

function init() {
  cacheDOM();

  if (dom.footerSource) {
    dom.footerSource.textContent = `${API_PROVIDER.name} (${API_PROVIDER.license})`;
    dom.footerSource.href = API_PROVIDER.url;
  }
  if (dom.footerCycle) {
    dom.footerCycle.textContent = "AUTO // 20 MIN";
  }

  hydrateFromCache();
  setupLifecycleEvents();
  syncWeather({ force: true, reason: "startup" });
}

document.addEventListener("DOMContentLoaded", init);
