Paragliding Mapa
<script>
import {onDestroy} from 'svelte';
import broadcast from '@windy/broadcast';
import plugins from '@windy/plugins';
import {init, destroy} from './windy-pgmapa.js';

const name = 'windy-plugin-pg-mapa';

export const onopen = function () {
	const openInApp = document.getElementById('open-in-app');
	if (openInApp) {
		openInApp.style.display = 'none';
	}
	// On mobile, search and home close all plugins, which would remove the takeoffs.
	// The plugin's own close button still works.
	plugins[name].neverClose = true;
	init();
}

/** Closes the plugin when asked by name, e.g. by uninstalling it, which neverClose would ignore.
 * @param {string} ident
 */
function onRqstClose(ident) {
	if (ident == name) {
		plugins[name].close();
	}
}

broadcast.on('rqstClose', onRqstClose);

onDestroy(() => {
	broadcast.off('rqstClose', onRqstClose);
	delete plugins[name].neverClose;
	destroy();
});
</script>

<style lang="less">
.onwindy-plugin-pg-mapa { }
#windy-plugin-pg-mapa { }
</style>
