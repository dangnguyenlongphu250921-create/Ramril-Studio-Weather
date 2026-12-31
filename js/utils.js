/**
 * RAMRIL WEATHER — Utility Module
 * RAMRIL STUDIO
 * Shared helpers: formatting, timezone (Asia/Ho_Chi_Minh), WMO weather mapping,
 * geometric SVG icons, safe DOM sanitization, and numeric validation.
 */

export const TIMEZONE = "Asia/Ho_Chi_Minh";

/**
 * Safely check whether a value is a finite number (never coerces null/""/undefined to 0).
 * @param {unknown} value
 * @returns {value is number}
 */
export function isValidNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Format a numeric temperature without turning missing values into 0.
 * @param {unknown} value
 * @param {number} decimals
 * @returns {string}
 */
export function formatTemp(value, decimals = 0) {
  if (!isValidNumber(value)) return "--";
  return value.toFixed(decimals);
}

/**
 * Format a numeric value with unit, returning "--" if invalid.
 * @param {unknown} value
 * @param {string} unit
 * @param {number} decimals
 * @returns {string}
 */
export function formatMetric(value, unit = "", decimals = 0) {
  if (!isValidNumber(value)) return "--";
  return `${value.toFixed(decimals)}${unit}`;
}

/**
 * Convert wind bearing degrees to 16-point compass code + Vietnamese label.
 * @param {unknown} deg
 * @returns {{ code: string, label: string, deg: number | null }}
 */
export function formatWindDirection(deg) {
  if (!isValidNumber(deg)) {
    return { code: "--", label: "Không rõ", deg: null };
  }
  const normalized = ((deg % 360) + 360) % 360;
  const dirs = [
    { code: "N", label: "Bắc" },
    { code: "NNE", label: "Bắc Đông Bắc" },
    { code: "NE", label: "Đông Bắc" },
    { code: "ENE", label: "Đông Đông Bắc" },
    { code: "E", label: "Đông" },
    { code: "ESE", label: "Đông Đông Nam" },
    { code: "SE", label: "Đông Nam" },
    { code: "SSE", label: "Nam Đông Nam" },
    { code: "S", label: "Nam" },
    { code: "SSW", label: "Nam Tây Nam" },
    { code: "SW", label: "Tây Nam" },
    { code: "WSW", label: "Tây Tây Nam" },
    { code: "W", label: "Tây" },
    { code: "WNW", label: "Tây Tây Bắc" },
    { code: "NW", label: "Tây Bắc" },
    { code: "NNW", label: "Bắc Tây Bắc" }
  ];
  const idx = Math.round(normalized / 22.5) % 16;
  return { ...dirs[idx], deg: Math.round(normalized) };
}

/**
 * Return UV Index severity tag & description.
 * @param {unknown} uv
 * @returns {{ level: string, label: string }}
 */
export function classifyUV(uv) {
  if (!isValidNumber(uv)) return { level: "unknown", label: "NO DATA" };
  if (uv < 3) return { level: "low", label: "THẤP" };
  if (uv < 6) return { level: "moderate", label: "TRUNG BÌNH" };
  if (uv < 8) return { level: "high", label: "CAO" };
  if (uv < 11) return { level: "very-high", label: "RẤT CAO" };
  return { level: "extreme", label: "CỰC ĐOAN" };
}

/**
 * Format timestamp (ms or Date) into Asia/Ho_Chi_Minh display string.
 * @param {number|string|Date|null|undefined} input
 * @returns {string}
 */
export function formatTimestampVN(input) {
  if (!input) return "--:-- // --/--/----";
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "--:-- // --/--/----";

  const timeFmt = new Intl.DateTimeFormat("vi-VN", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);

  const dateFmt = new Intl.DateTimeFormat("vi-VN", {
    timeZone: TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(date);

  return `${timeFmt} // ${dateFmt}`;
}

/**
 * Extract HH:mm from an Open-Meteo local ISO timestamp (e.g. "2026-12-31T06:05").
 * @param {string|null|undefined} iso
 * @returns {string}
 */
export function extractHourMinute(iso) {
  if (typeof iso !== "string") return "--:--";
  const match = iso.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : "--:--";
}

/**
 * Parse an Open-Meteo local Asia/Ho_Chi_Minh ISO string into epoch milliseconds.
 * Vietnam observes UTC+07:00 year-round (no DST).
 * @param {string|null|undefined} iso
 * @returns {number|null}
 */
export function parseVNLocalISO(iso) {
  if (typeof iso !== "string") return null;
  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/.test(iso);
  const candidate = hasOffset ? iso : `${iso}+07:00`;
  const ts = Date.parse(candidate);
  return Number.isFinite(ts) ? ts : null;
}

/**
 * Get current wall-clock hour key "YYYY-MM-DDTHH:00" in Asia/Ho_Chi_Minh.
 * @param {number} [nowMs]
 * @returns {string}
 */
export function getCurrentVNHourKey(nowMs = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false
  }).formatToParts(new Date(nowMs));

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:00`;
}

/**
 * Format duration in minutes into concise Vietnamese string (e.g. "11g 42p").
 * @param {number} minutes
 * @returns {string}
 */
export function formatDuration(minutes) {
  if (!isValidNumber(minutes) || minutes < 0) return "--";
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return `${hrs}g ${String(mins).padStart(2, "0")}p`;
}

/**
 * Map WMO weather interpretation code to Vietnamese description + icon key.
 * Reference: Open-Meteo WMO Weather interpretation codes (WW).
 * @param {unknown} code
 * @param {number|boolean} isDay
 * @returns {{ label: string, codeTag: string, icon: string }}
 */
export function mapWeatherCode(code, isDay = 1) {
  const day = Boolean(isDay);
  if (!isValidNumber(code)) {
    return { label: "Không có dữ liệu", codeTag: "UNKNOWN", icon: "unknown" };
  }

  const map = {
    0: { label: "Trời quang", codeTag: "CLEAR", icon: day ? "clear-day" : "clear-night" },
    1: { label: "Ít mây", codeTag: "MAINLY CLEAR", icon: day ? "partly-day" : "partly-night" },
    2: { label: "Mây rải rác", codeTag: "PARTLY CLOUDY", icon: day ? "partly-day" : "partly-night" },
    3: { label: "Nhiều mây", codeTag: "OVERCAST", icon: "cloudy" },
    45: { label: "Sương mù", codeTag: "FOG", icon: "fog" },
    48: { label: "Sương mù dày", codeTag: "RIME FOG", icon: "fog" },
    51: { label: "Mưa phùn nhẹ", codeTag: "DRIZZLE", icon: "rain-light" },
    53: { label: "Mưa phùn vừa", codeTag: "DRIZZLE", icon: "rain-light" },
    55: { label: "Mưa phùn dày", codeTag: "DRIZZLE+", icon: "rain" },
    56: { label: "Mưa phùn lạnh", codeTag: "FREEZING DRIZZLE", icon: "rain-light" },
    57: { label: "Mưa phùn đóng băng", codeTag: "FREEZING DRIZZLE+", icon: "rain" },
    61: { label: "Mưa nhỏ", codeTag: "LIGHT RAIN", icon: "rain-light" },
    63: { label: "Mưa vừa", codeTag: "RAIN", icon: "rain" },
    65: { label: "Mưa to", codeTag: "HEAVY RAIN", icon: "rain-heavy" },
    66: { label: "Mưa lạnh nhẹ", codeTag: "FREEZING RAIN", icon: "rain" },
    67: { label: "Mưa lạnh nặng", codeTag: "FREEZING RAIN+", icon: "rain-heavy" },
    71: { label: "Tuyết nhẹ", codeTag: "SNOW", icon: "cloudy" },
    73: { label: "Tuyết vừa", codeTag: "SNOW", icon: "cloudy" },
    75: { label: "Tuyết dày", codeTag: "HEAVY SNOW", icon: "cloudy" },
    77: { label: "Hạt tuyết", codeTag: "SNOW GRAINS", icon: "cloudy" },
    80: { label: "Mưa rào nhẹ", codeTag: "SHOWER", icon: "rain-light" },
    81: { label: "Mưa rào vừa", codeTag: "SHOWER", icon: "rain" },
    82: { label: "Mưa rào rất to", codeTag: "VIOLENT SHOWER", icon: "rain-heavy" },
    85: { label: "Mưa tuyết nhẹ", codeTag: "SNOW SHOWER", icon: "cloudy" },
    86: { label: "Mưa tuyết nặng", codeTag: "SNOW SHOWER+", icon: "cloudy" },
    95: { label: "Dông bão", codeTag: "THUNDERSTORM", icon: "storm" },
    96: { label: "Dông kèm mưa đá", codeTag: "HAIL STORM", icon: "storm" },
    99: { label: "Dông mưa đá lớn", codeTag: "SEVERE STORM", icon: "storm" }
  };

  return map[code] || { label: `Mã thời tiết ${code}`, codeTag: `WMO-${code}`, icon: "unknown" };
}

/**
 * Angular, Cyber Graphic SVG weather icons (no soft curves, razor-sharp geometry).
 * @param {string} iconName
 * @param {string} className
 * @returns {string} SVG markup string
 */
export function getWeatherIconSVG(iconName, className = "wx-icon") {
  const icons = {
    "clear-day": `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="16,7 25,16 16,25 7,16" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.16"/>
        <path d="M16 1V5M16 27V31M1 16H5M27 16H31M5.4 5.4L8.2 8.2M23.8 23.8L26.6 26.6M26.6 5.4L23.8 8.2M8.2 23.8L5.4 26.6" stroke="currentColor" stroke-width="2.2"/>
      </svg>`,
    "clear-night": `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="18,4 10,12 10,22 19,28 26,23 19,20 19,11 25,6" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.16"/>
        <rect x="24" y="8" width="3" height="3" fill="currentColor"/>
      </svg>`,
    "partly-day": `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="11,5 17,11 11,17 5,11" stroke="#FF007F" stroke-width="2" fill="#FF007F" fill-opacity="0.22"/>
        <path d="M11 1V3.5M1 11H3.5M3.8 3.8L5.6 5.6" stroke="#FF007F" stroke-width="2"/>
        <polygon points="9,24 27,24 29,18 23,14 14,14 8,19" stroke="currentColor" stroke-width="2.2" fill="#000"/>
      </svg>`,
    "partly-night": `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="14,4 9,9 9,16 14,16 14,9 18,6" stroke="#FF007F" stroke-width="2" fill="#FF007F" fill-opacity="0.2"/>
        <polygon points="8,25 27,25 29,19 23,15 13,15 7,20" stroke="currentColor" stroke-width="2.2" fill="#000"/>
      </svg>`,
    cloudy: `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="5,23 27,23 29,16 23,11 12,11 6,16" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.14"/>
        <line x1="7" y1="27" x2="25" y2="27" stroke="currentColor" stroke-width="2"/>
      </svg>`,
    fog: `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <line x1="4" y1="9" x2="24" y2="9" stroke="currentColor" stroke-width="2.4"/>
        <line x1="8" y1="15" x2="28" y2="15" stroke="#FF007F" stroke-width="2.4"/>
        <line x1="4" y1="21" x2="26" y2="21" stroke="currentColor" stroke-width="2.4"/>
        <line x1="10" y1="27" x2="28" y2="27" stroke="currentColor" stroke-width="2"/>
      </svg>`,
    "rain-light": `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="6,18 26,18 28,12 22,7 12,7 6,12" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.1"/>
        <line x1="11" y1="22" x2="8" y2="28" stroke="#FF007F" stroke-width="2.2"/>
        <line x1="20" y1="22" x2="17" y2="28" stroke="#FF007F" stroke-width="2.2"/>
      </svg>`,
    rain: `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="5,17 27,17 29,11 23,6 12,6 6,11" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.12"/>
        <line x1="10" y1="21" x2="7" y2="28" stroke="#FF007F" stroke-width="2.4"/>
        <line x1="17" y1="21" x2="14" y2="28" stroke="#FF007F" stroke-width="2.4"/>
        <line x1="24" y1="21" x2="21" y2="28" stroke="#FF007F" stroke-width="2.4"/>
      </svg>`,
    "rain-heavy": `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="4,16 28,16 30,10 23,5 12,5 5,10" stroke="currentColor" stroke-width="2.4" fill="currentColor" fill-opacity="0.22"/>
        <line x1="9" y1="20" x2="5" y2="29" stroke="#FF007F" stroke-width="2.4"/>
        <line x1="15" y1="20" x2="11" y2="29" stroke="#FF007F" stroke-width="2.4"/>
        <line x1="21" y1="20" x2="17" y2="29" stroke="#FF007F" stroke-width="2.4"/>
        <line x1="27" y1="20" x2="23" y2="29" stroke="#FF007F" stroke-width="2.4"/>
      </svg>`,
    storm: `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="4,16 28,16 29,10 23,5 11,5 5,10" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.18"/>
        <polygon points="18,16 11,23 16,23 13,30 22,21 17,21" fill="#FF007F" stroke="#FF007F" stroke-width="1"/>
      </svg>`,
    unknown: `
      <svg class="${className}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <polygon points="16,4 28,16 16,28 4,16" stroke="currentColor" stroke-width="2.2"/>
        <line x1="16" y1="10" x2="16" y2="18" stroke="#FF007F" stroke-width="2.4"/>
        <rect x="14.6" y="20.5" width="2.8" height="2.8" fill="#FF007F"/>
      </svg>`
  };

  return icons[iconName] || icons.unknown;
}

/**
 * Compute mean temperature from an array of city results.
 * Strictly skips null / undefined / NaN / error entries — never treats missing data as 0.
 * @param {Array<{ temp: unknown, ok: boolean }>} cities
 * @returns {{ average: number | null, validCount: number, totalCount: number }}
 */
export function calculateValidAverage(cities) {
  const totalCount = Array.isArray(cities) ? cities.length : 0;
  let sum = 0;
  let validCount = 0;

  for (const city of cities || []) {
    if (city && city.ok && isValidNumber(city.temp)) {
      sum += city.temp;
      validCount += 1;
    }
  }

  return {
    average: validCount > 0 ? sum / validCount : null,
    validCount,
    totalCount
  };
}
