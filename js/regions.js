/**
 * RAMRIL WEATHER — Vietnam 3-Region Weather Module
 * RAMRIL STUDIO
 * Computes and renders valid mean temperature for Northern, Central, and Southern Vietnam.
 * Formula: sum(valid_city_temps) / count(valid_cities). Missing/error entries are NEVER counted as 0.
 */

import {
  calculateValidAverage,
  formatTemp,
  getWeatherIconSVG,
  mapWeatherCode
} from "./utils.js";

/**
 * Render the 3 Vietnam region cards into the target container.
 * @param {HTMLElement|null} container
 * @param {Array<object>|null} regions
 */
export function renderRegions(container, regions) {
  if (!container) return;

  if (!Array.isArray(regions) || regions.length === 0) {
    container.innerHTML = `
      <div class="module-empty" role="status">
        <span class="tag-mono">NO SIGNAL</span>
        <p>Chưa thể tải dữ liệu ba miền.</p>
      </div>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();

  regions.forEach((region, idx) => {
    const stats = calculateValidAverage(region.cities);
    const hasAvg = stats.average !== null;
    const isDegraded = stats.validCount > 0 && stats.validCount < stats.totalCount;
    const isEmpty = stats.validCount === 0;

    const card = document.createElement("article");
    card.className = `region-card${isEmpty ? " region-card--error" : isDegraded ? " region-card--partial" : ""}`;
    card.style.animationDelay = `${idx * 70}ms`;

    const cityRows = (region.cities || [])
      .map((city) => {
        const ok = city && city.ok && typeof city.temp === "number" && Number.isFinite(city.temp);
        const wx = ok ? mapWeatherCode(city.weatherCode, city.isDay) : null;
        return `
          <li class="region-city${ok ? "" : " region-city--err"}">
            <span class="region-city__name">${city.name}</span>
            <span class="region-city__right">
              ${ok ? getWeatherIconSVG(wx.icon, "wx-icon wx-icon--xs") : ""}
              <span class="region-city__temp">${ok ? `${formatTemp(city.temp, 1)}°` : "ERR"}</span>
            </span>
          </li>
        `;
      })
      .join("");

    card.innerHTML = `
      <div class="region-card__head">
        <div>
          <span class="region-card__code">${region.code}</span>
          <h3 class="region-card__title">${region.name}</h3>
          <span class="region-card__subtitle">${region.nameVi}</span>
        </div>
        <div class="region-card__avg">
          <span class="region-avg__val">${hasAvg ? formatTemp(stats.average, 1) : "--"}</span><span class="region-avg__unit">°C</span>
          <span class="region-avg__label">TB (${stats.validCount}/${stats.totalCount})</span>
        </div>
      </div>
      <ul class="region-city-list" aria-label="Thành phố đại diện ${region.nameVi}">
        ${cityRows}
      </ul>
    `;

    fragment.appendChild(card);
  });

  container.innerHTML = "";
  container.appendChild(fragment);
}
