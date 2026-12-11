# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

An external plugin for [Windy.com](https://www.windy.com) titled **Paragliding Mapa** (route
`/pgmapa`). It overlays paragliding takeoffs on the Windy map and colors each by whether the
forecast wind is usable there. Takeoff data comes from a remote API
(`https://pg.vrana.cz/windy/json.php`); weather comes from Windy's own store/fetch APIs.
This is essentially the Windy-embedded version of the standalone app at
`https://pg.vrana.cz/mapa/` (the shared [src/windy-pgmapa.js](src/windy-pgmapa.js)).

## Commands

- `npm start` – rollup watch build; serves `dist/` over HTTPS on `localhost:9999` (self-signed
  cert from `dev/`). Load the running plugin from https://www.windy.com/dev.
- `npm run build` – clean production build into `dist/` (`plugin.js` and minified
  `plugin.min.js`), then copies `package.json` in.
- `npm test` (= `npm run prepublishOnly`) – runs `test/prepublish.js`. **These are not unit
  tests**: they only assert that `package.json`/`README.md` were not left at the plugin-template
  defaults. There is no unit/integration test suite.
- Publishing: trigger the **publish-plugin** GitHub Action manually
  ([.github/workflows/publish-plugin.yml](.github/workflows/publish-plugin.yml),
  `workflow_dispatch`); it builds and uploads the archive to Windy using the `WINDY_API_KEY`
  secret. Nothing publishes automatically on push.
- **Windows note:** the `build` script uses POSIX `rm`/`mkdir`/`cp` and `SERVE=false ...`
  env-var syntax, so run it through the Bash tool / a POSIX shell, not PowerShell.
- There is an `.eslintrc.json` but no lint script in `package.json`.

## Architecture

- **The logic lives in [src/windy-pgmapa.js](src/windy-pgmapa.js)** (~820 lines), a plain ES module shared
  as-is with the other places showing the takeoffs on a Windy map: https://pg.vrana.cz/mapa/ and
  https://www.paragliding-mapa.cz/mapa. A change to it must keep working there too, so put
  plugin-only logic into the plugin's files (e.g. [src/ground.js](src/ground.js)). Those places load
  the forecast and the sounding from Windy's point forecast instead of `@windy/fetch`, in practice
  for GFS.
  It imports only `./windy.js`: the Windy modules and the functions that differ per place
  (`getApiUrl`, `getLaunchAttrs`, `getWindAttrs`, …). Every place has its own `windy.js` exporting
  the same names; [src/windy.js](src/windy.js) is the plugin's, re-exporting the `@windy/*`
  imports. It imports `getLatLon` back from `windy-pgmapa.js` (a cycle, fine for
  functions called at run time). [src/plugin.svelte](src/plugin.svelte) only calls `init()` in
  `onopen` and `destroy()` in `onDestroy`. [src/pluginConfig.ts](src/pluginConfig.ts) is only
  plugin metadata (`ExternalPluginConfig`: title, icon, `routerPath`, desktop/mobile UI mode).

- **`@windy/*` imports are runtime-external.** rollup marks any `@windy/` id as external
  ([rollup.config.js:46](rollup.config.js)); Windy provides `store`, `map`, `broadcast`,
  `fetch`, `interpolator`, and `utils` at runtime. Leaflet (`L`) and Windy (`W`) are globals.
  Do not try to bundle these.

- **Lifecycle:** `onopen` → `init()` registers `broadcast.on('redrawFinished', redraw)` and
  `map.on('moveend', redraw)`, and fetches the takeoff list once. `onDestroy(destroy)` removes markers
  and detaches the listeners. `onopen` also sets the undocumented `neverClose` on the plugin's entry
  in `@windy/plugins`: mobile has no `embedded` UI, so search and home (Windy's `closeAllPlugins` /
  `rqstClose`) would otherwise close the plugin and remove the takeoffs. The plugin's close button
  calls `close()` directly, so it still works. Uninstalling (the trash icon in the menu) closes the
  plugin by `rqstClose` with its name, so plugin.svelte calls `close()` on that. `onDestroy` deletes
  `neverClose` again.

- **Data model:** `sites` is keyed by a `"latitude longitude"` string; nearby takeoffs are
  merged into one entry/marker (e.g. "Raná SZ" + "Raná JV"). `markers` and `names` are parallel
  maps of Leaflet markers keyed the same way. `winds`/`forecasts`/`airDatas` are per-model
  caches. `getLatLon(str)` parses a key back into `{lat, lon}`; `getWindsKey()` builds a cache
  key from the current overlay/level/timestamp.

- **Coloring:** `getColor` + `getSpeedIndex` + `getDirIndex` implement the wind-usability color
  scheme documented in the README (green / yellow / silver / red / black / white). Marker icons
  are inline SVG data-URIs from `getIconUrl` / `getCircleSlice`; size scales with zoom and
  flight count in `newIcon`.

- **Weather:** wind comes from the live `wind` overlay interpolator when that overlay is active,
  otherwise from the forecast of `fetchForecast()` (in the plugin
  `windyFetch.getDetailPointForecastData`). `fetchAirData()` (`windyFetch.getMeteogramForecastData`)
  feeds the `computeCeiling` thermal/cloud-base calculation and the interactive
  `showSounding` SVG sounding diagram. Both start at the model ground, `getElevation()`:
  `header.modelElevation`, else `header.elevation`. Some models (CZE-ALADIN, AROME) have no
  `modelElevation`, so the plugin's `fetchAirData()` estimates it in
  [src/ground.js](src/ground.js) (plugin-only, not shared) from the midday surface vs. level
  temperatures. It uses only the hours up to the end of the timeline: the meteogram of a regional
  model continues by another model after it (ICON-D2 by ICON-EU, ALADIN/AROME by ECMWF).

- **i18n:** `translate(english, czech)` selects the language from `store.get('lang')` /
  `usedLang`; only English and Czech exist. Tooltips are assembled as raw HTML strings, so run
  site/user text through `html()` (manual HTML escaping) when interpolating it.

## Conventions

- **The version lives only in [src/pluginConfig.ts](src/pluginConfig.ts)** (`version`), which
  feeds the generated `dist/plugin.json` that Windy reads. `package.json` no longer carries a
  `version` field — the plugin is not distributed via npm.
- The active takeoff data source is `getApiUrl(locale)` in [src/windy.js:46](src/windy.js);
  commented-out alternatives (paragliding-mapa.cz, DHV, Paragliding Earth) sit right below it.
- Indentation is tabs; several eslint rules (`indent`, `no-mixed-spaces-and-tabs`,
  `no-fallthrough`, `no-cond-assign`) are intentionally disabled.
- `dist/` holds build artifacts and is regenerated by `npm run build`.
