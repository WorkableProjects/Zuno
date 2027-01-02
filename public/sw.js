/* Zuno service worker. Cache-first app shell, runtime cache for same-origin assets, network-first navigations. */
const VERSION = "6.0.0";
const CACHE_NAME = `zuno-cache-v${VERSION}`;
const SHELL = ["./", "./index.html", "./manifest.webmanifest"];
const RUNTIME_PATHS = /\/(assets|scenes|covers|gifs|Fonts|samples|music|ZunoLogosv1|ZunoLogosv2)\//;
const NEVER = /(firebase|googleapis|gstatic|firebaseio)/i;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("zuno-cache-") && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (NEVER.test(req.url)) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put("./index.html", copy));
          return res;
        })
        .catch(() => caches.match("./index.html").then((r) => r || caches.match("./"))),
    );
    return;
  }

  if (RUNTIME_PATHS.test(url.pathname) || SHELL.some((p) => url.pathname.endsWith(p.replace("./", "/")))) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && res.type === "basic") {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
