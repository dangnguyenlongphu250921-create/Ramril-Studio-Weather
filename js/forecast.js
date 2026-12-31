/**
 * RAMRIL WEATHER — Hourly Forecast Renderer
 * RAMRIL STUDIO
 * Renders the horizontal scrollable 24-hour forecast strip starting from current VN hour.
 */

import {
  extractHourMinute,
  formatMetric,
  formatTemp,
  getCurrentVNHourKey,
  getWeatherIconSVG,
  isValidNumber,
  mapWeatherCode
} from "./utils.js";

/**
 * Render the next 24 hourly forecast cards into the container element.
 * @param {HTMLElement|null} container
 * @param {object|null} hourlyData
 * @param {number} isDayFallback
 */
export function renderHourlyForecast(container, hourlyData, isDayFallback = 1) {
  if (!container) return;

  if (!hourlyData || !Array.isArray(hourlyData.time) || hourlyData.time.length === 0) {
    container.innerHTML = `
      <div class="module-empty" role="status">
        <span class="tag-mono">NO DATA</span>
        <p>Chưa có dữ liệu dự báo theo giờ.</p>
      </div>
    `;
    return;
  }

  const nowKey = getCurrentVNHourKey();
  let startIndex = hourlyData.time.findIndex((t) => typeof t === "string" && t >= nowKey);
  if (startIndex < 0) startIndex = 0;

  const endIndex = Math.min(startIndex + 24, hourlyData.time.length);
  const fragment = document.createDocumentFragment();

  for (let i = startIndex; i < endIndex; i += 1) {
    const timeStr = hourlyData.time[i];
    const hourNum = Number(String(timeStr).slice(11, 13));
    const slotIsDay = Number.isFinite(hourNum) ? (hourNum >= 6 && hourNum < 18 ? 1 : 0) : isDayFallback;

    const temp = hourlyData.temperature?.[i];
    const rainProb = hourlyData.precipitationProbability?.[i];
    const wind = hourlyData.windSpeed?.[i];
    const wxCode = hourlyData.weatherCode?.[i];
    const wx = mapWeatherCode(wxCode, slotIsDay);
    const isCurrent = i === startIndex;

    const card = document.createElement("article");
    card.className = `hour-card${isCurrent ? " hour-card--now" : ""}`;
    card.setAttribute("role", "listitem");
    card.style.animationDelay = `${Math.min((i - startIndex) * 28, 360)}ms`;

    card.innerHTML = `
      <div class="hour-card__top">
        <span class="hour-card__time">${isCurrent ? "HIỆN TẠI" : extractHourMinute(timeStr)}</span>
        ${isCurrent ? '<span class="hour-card__badge">NOW</span>' : `<span class="hour-card__slot">${String(i - startIndex).padStart(2, "0")}</span>`}
      </div>
      <div class="hour-card__icon" title="${wx.label}">
        ${getWeatherIconSVG(wx.icon, "wx-icon wx-icon--sm")}
      </div>
      <div class="hour-card__temp">
        <span class="hour-card__val">${formatTemp(temp)}</span><span class="hour-card__unit">°</span>
      </div>
      <div class="hour-card__meta">
        <span class="hour-meta-row" title="Khả năng mưa">
          <span class="meta-key">MƯA</span>
          <span class="meta-val${isValidNumber(rainProb) && rainProb >= 50 ? " meta-val--alert" : ""}">${formatMetric(rainProb, "%")}</span>
        </span>
        <span class="hour-meta-row" title="Tốc độ gió">
          <span class="meta-key">GIÓ</span>
          <span class="meta-val">${formatMetric(wind, " km/h")}</span>
        </span>
      </div>
    `;

    fragment.appendChild(card);
  }

  container.innerHTML = "";
  container.appendChild(fragment);
}
