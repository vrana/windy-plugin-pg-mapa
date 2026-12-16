import broadcast from '@windy/broadcast';
import {getLatLonInterpolator as getLatLonInterpolatorAsync, getLatLonInterpolatorSync} from '@windy/interpolator';
import {map} from '@windy/map';
import store from '@windy/store';
import utils from '@windy/utils';
import windyFetch from '@windy/fetch';
import {estimateGround} from './ground.js';
import {getLatLon} from './windy-pgmapa.js';

export {broadcast, map, store, utils};

/** Gets the interpolator of the displayed overlay.
 * Windy replaced getLatLonInterpolator() by getLatLonInterpolatorSync() in December 2026 (client 52); the returned function still returns a Promise. Older clients (e.g. the mobile app before its update) have only getLatLonInterpolator().
 * @return {Promise<?function({lat: number, lon: number}): Promise<?Array<number>>>}
 */
export async function getLatLonInterpolator() {
	return getLatLonInterpolatorSync ? getLatLonInterpolatorSync() : getLatLonInterpolatorAsync();
}

/** Whether to load forecast of all displayed takeoffs to color them when the overlay is not wind. */
export const colorByForecast = true;

/** Used in API version. */
export function onLaunchLoad() {
}

/** Loads forecast of a point.
 * @param {string} model
 * @param {string} latLon
 * @return {Promise<{header: Object, data: Object<string, Array>}>}
 */
export function fetchForecast(model, latLon) {
	// https://docs.windy-plugins.com/api/modules/fetch.html#getpointforecastdata
	return windyFetch.getDetailPointForecastData(Object.assign({model, step: 1, days: 15}, getLatLon(latLon))).then(forecast => forecast.data);
}

/** Loads airData of a point.
 * @param {string} model The displayed product.
 * @param {string} latLon
 * @return {Promise<{header: Object, data: Object<string, Array>}>}
 */
export function fetchAirData(model, latLon) {
	const end = store.get('calendar').end; // The timeline of the model.
	// https://docs.windy-plugins.com/api/modules/fetch.html#getmeteogramforecastdata
	return windyFetch.getMeteogramForecastData(model, Object.assign({step: 1}, getLatLon(latLon))).then(({data: airData}) => {
		// modelElevation is missing for some models and 0 also outside of the model area.
		airData.header.modelElevation = airData.header.modelElevation || estimateGround(airData.data, getLatLon(latLon).lon, end);
		return airData;
	});
}

export function getLaunchAttrs(site) {
	return ' href="' + site.url + '" target="_blank"';
}

/** Gets URL of the takeoffs.
 * @param {string} locale 'en' or 'cs'
 * @return {string}
 */
export function getApiUrl(locale) {
	return 'https://pg.vrana.cz/windy/json.php?locale=' + locale;
//~ 	return 'https://pg.vrana.cz/xcontest/pgearth.php';
//~ 	return 'https://www.paragliding-mapa.cz/api/v0.1/launch?locale=' + locale;
//~ 	return 'https://pg.vrana.cz/xcontest/takeoffs.php?season=2021&country=CZ';
//~ 	return 'https://pg.vrana.cz/xcontest/dhv.php';
}

export function getLaunchExtra(site) {
	return '';
}

/** Gets the icon linking to a source of the takeoff.
 * @param {string} url
 * @param {string} name HTML, the name of the takeoff at the source if different
 * @return {string} HTML
 */
export function getUrlLink(url, name) {
	const title = (name ? ': ' + name : '');
	if (/paragliding-mapa\.cz/.test(url)) {
		return ' <a href="' + url + '" target="_blank"><img src="https://pg.vrana.cz/windy/paragliding-mapa.svg" width="12" height="12" alt="" title="Paragliding Mapa' + title + '"></a>';
	} else if (/startovacky\.antik\.sk/.test(url)) {
		return ' <a href="' + url + '" target="_blank"><img src="https://pg.vrana.cz/windy/antik.png" width="12" height="12" alt="" title="Antik' + title + '"></a>';
	} else if (/dhv\.de/.test(url)) {
		return ' <a href="' + url + '" target="_blank"><img src="https://pg.vrana.cz/windy/dhv.ico" width="12" height="12" alt="" title="DHV' + title + '"></a>';
	} else if (/paraglidingearth\.com/.test(url)) {
		return ' <a href="' + url + '" target="_blank"><img src="https://pg.vrana.cz/windy/paraglidingearth.ico" width="12" height="12" alt="" title="Paragliding Earth' + title + '"></a>';
	}
	return ''; // No icon for XContest because there's already an XContest icon below.
}

/** Gets icon of a link.
 * @param {string} name 'parking', 'navigate', 'mapy' or 'xcontest'
 * @param {string} title HTML
 * @return {string} HTML
 */
export function getIcon(name, title) {
	if (name == 'xcontest') {
		return '<img src="https://pg.vrana.cz/windy/xcontest.gif" width="25" height="12" alt="' + title + '" style="vertical-align: middle;">';
	}
	const file = (name == 'mapy' ? 'mapy.png' : 'gmaps.ico');
	return '<img src="https://pg.vrana.cz/windy/' + file + '" width="12" height="12" alt="" title="' + title + '">';
}

export function getWindAttrs(latLon) {
	return ' href=\'javascript:W.broadcast.fire("rqstOpen", "detail", ' + JSON.stringify(Object.assign(getLatLon(latLon), {'display': 'wind'})) + ');\''; // Recommended at https://community.windy.com/topic/28899 but it doesn't work.
}

export function getForecastAttrs(latLon) {
	return ' href=\'javascript:W.broadcast.fire("rqstOpen", "detail", ' + JSON.stringify(Object.assign(getLatLon(latLon), {'display': 'meteogram'})) + ');\'';
}
