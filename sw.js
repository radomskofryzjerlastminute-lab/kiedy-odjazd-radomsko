// Praca offline. Po każdej zmianie plików podnieś numer w CACHE i ?v= w index.html.
var CACHE = "radomsko-v8";
var PLIKI = ["./", "dodaj.js", "kotek.webp", "style.css?v=6", "app.js?v=6", "manifest.webmanifest", "ikona.svg", "ikona-192.png", "dojazd.js?v=6", "dojazd.json", "miasto.json", "okolice.json", "ceny.json",
  "font-poppins-latin-500.woff2", "font-poppins-latin-700.woff2", "font-poppins-latin-ext-500.woff2", "font-poppins-latin-ext-700.woff2"];
self.addEventListener("install", function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(PLIKI); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x.indexOf("radomsko-") === 0 && x !== CACHE; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
// Najpierw sieć (świeży rozkład), a bez internetu ostatnia zapisana kopia.
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin || /\.mp4$/.test(e.request.url)) return;
  e.respondWith(fetch(e.request).then(function (r) { if (r.ok) { var k = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, k); }); } return r; })
    .catch(function () { return caches.open(CACHE).then(function (c) { return c.match(e.request); }).then(function (m) { return m || (e.request.mode === "navigate" ? caches.open(CACHE).then(function (c) { return c.match("./"); }) : Response.error()); }); }));
});
