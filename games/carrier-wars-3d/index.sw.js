/* Carrier Wars chunk-loader + cache-bust worker. VERSION: 3dv1
 * GitHub web uploader caps files at 25 MB, so index.wasm (43 MB) is stored
 * as two chunks and reassembled here. v4.5: version bump forces returning
 * browsers off stale builds — skipWaiting + clients.claim + purge every
 * cache, and html/pck/js are network-first with no-store so a new deploy
 * is never masked by HTTP/SW cache. Pck itself is version-named
 * (index-3dv1.pck) in GODOT_CONFIG mainPack. */
var VERSION = '3dv1';
var CHUNKS = ['index.wasm.aa', 'index.wasm.ab'];

self.addEventListener('install', function () {
	self.skipWaiting();
});

self.addEventListener('activate', function (event) {
	event.waitUntil((async function () {
		var keys = await caches.keys();
		await Promise.all(keys.map(function (k) { return caches.delete(k); }));
		await self.clients.claim();
	})());
});

self.addEventListener('fetch', function (event) {
	var url = new URL(event.request.url);
	if (url.pathname.endsWith('/index.wasm')) {
		event.respondWith((async function () {
			var bufs = await Promise.all(CHUNKS.map(function (c) {
				return fetch(c, { cache: 'no-store' }).then(function (r) {
					if (!r.ok) { throw new Error('missing chunk: ' + c); }
					return r.arrayBuffer();
				});
			}));
			var total = bufs.reduce(function (n, b) { return n + b.byteLength; }, 0);
			var out = new Uint8Array(total);
			var off = 0;
			bufs.forEach(function (b) { out.set(new Uint8Array(b), off); off += b.byteLength; });
			return new Response(out, { headers: { 'Content-Type': 'application/wasm', 'Cache-Control': 'no-store' } });
		})());
		return;
	}
	if (/\/(index\.html|index\.js|index(-v\d+)?\.pck)?$/.test(url.pathname) || url.pathname.endsWith('/')) {
		// network-first, bypass HTTP cache entirely; fall back to cache only offline
		event.respondWith(fetch(event.request, { cache: 'no-store' }).catch(function () {
			return caches.match(event.request);
		}));
	}
});
