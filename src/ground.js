/* The altitude of the model ground, which the cloud base and the sounding start from.
 *
 * Windy's meteogram has header.modelElevation only for some models, not e.g. for CZE-ALADIN or AROME, and the real
 * terrain (header.elevation) doesn't match their surface temperature. The model ground doesn't change in time, so it is
 * estimated once: it is the altitude where the temperature of the pressure levels matches the surface temperature at
 * midday, when the air near the ground is mixed. Compared to models with modelElevation, the estimate is usually within
 * 60 m, up to 400 m for detailed models at sharp peaks.
 */

/** At midday, the surface temperature is about this much above the temperature of the levels at the model ground. */
const SURFACE_EXCESS = .5;
/** Local solar hours with the mixed air near the ground. */
const MIDDAY_FROM = 11;
const MIDDAY_TO = 17;

/** Estimates the altitude of the model ground from the midday hours.
 * @param {Object<string, Array<?number>>} data of the meteogram
 * @param {number} lon Longitude to get the local solar time.
 * @param {number} end Timestamp of the last hour to use. The meteogram of a regional model continues by another model
 *   (ICON-D2 by ICON-EU, CZE-ALADIN and AROME by ECMWF) after the end of its timeline, with a different ground.
 * @return {?number} Meters.
 */
export function estimateGround(data, lon, end) {
	const samples = [];
	data.hours.forEach((ts, i) => {
		const hour = ((new Date(ts).getUTCHours() + lon / 15) % 24 + 24) % 24;
		if (ts <= end && hour >= MIDDAY_FROM && hour <= MIDDAY_TO && data['temp-surface'][i] != null) {
			const levels = getLevels(data, i);
			if (levels.length >= 2) {
				samples.push({levels, temp: data['temp-surface'][i]});
			}
		}
	});
	if (samples.length < 2) {
		return null;
	}
	let best = {error: Infinity};
	for (let height = 0; height <= 6000; height += 10) {
		const error = samples.reduce((sum, {levels, temp}) => sum + Math.pow(getLevelsTemp(levels, height) - temp + SURFACE_EXCESS, 2), 0);
		if (error < best.error) {
			best = {height, error};
		}
	}
	return best.height;
}

/** Gets the pressure levels of an hour.
 * @param {Object<string, Array<?number>>} data
 * @param {number} i Index of the hour.
 * @return {Array<[number, number]>} [altitude, temperature] sorted by altitude.
 */
function getLevels(data, i) {
	const levels = [];
	for (const key in data) {
		const match = /^gh-(\d+h)$/.exec(key);
		const temps = match && data['temp-' + match[1]];
		if (temps && data[key][i] != null && temps[i] != null) {
			levels.push([data[key][i], temps[i]]);
		}
	}
	return levels.sort((a, b) => a[0] - b[0]);
}

/** Interpolates the temperature of the levels at a height, extrapolates below the lowest level.
 * @param {Array<[number, number]>} levels
 * @param {number} height
 * @return {number}
 */
function getLevelsTemp(levels, height) {
	let i = 0;
	while (i < levels.length - 2 && levels[i + 1][0] <= height) {
		i++;
	}
	const [[gh1, temp1], [gh2, temp2]] = levels.slice(i, i + 2);
	return temp1 + (temp2 - temp1) * (height - gh1) / (gh2 - gh1);
}
