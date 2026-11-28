const CACHE = "whpc-v3";

function scopeUrl(path) {
  return new URL(path, self.location).href;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll([scopeUrl("./"), scopeUrl("./manifest.webmanifest"), scopeUrl("./favicon.svg")])),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("push", (event) => {
  const payload = event.data ? event.data.json() : {};
  const nested = payload.data && typeof payload.data === "object" ? payload.data : {};
  const title = typeof payload.title === "string" && payload.title ? payload.title : "What's Happening Park City";
  const body = typeof payload.body === "string" ? payload.body : "";
  const url = typeof nested.url === "string" ? nested.url : typeof payload.url === "string" ? payload.url : "./";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: new URL("icons/icon-192.png", self.location).href,
      badge: new URL("icons/icon-192.png", self.location).href,
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./", self.location).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const scope = self.registration.scope;
      const open = windows.find((client) => client.url.startsWith(scope));
      if (open) {
        await open.focus();
        if ("navigate" in open) await open.navigate(target);
        return;
      }
      await self.clients.openWindow(target);
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => (await caches.match(request)) || (request.mode === "navigate" ? caches.match(scopeUrl("./")) : Response.error())),
  );
});
