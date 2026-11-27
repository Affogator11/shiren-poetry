const cacheName = "poet-shell-v1";
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.add("/"))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});
self.addEventListener("message", (e) => {
  if (e.data?.type === "assets")
    e.waitUntil(
      caches
        .open(cacheName)
        .then((c) =>
          Promise.allSettled(
            e.data.urls
              .filter(
                (s) =>
                  new URL(s, self.location).origin === self.location.origin &&
                  new URL(s, self.location).pathname.startsWith(
                    "/_next/static/",
                  ),
              )
              .map((s) => c.add(s)),
          ),
        ),
    );
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== self.location.origin ||
    !(
      u.pathname === "/" ||
      u.pathname.startsWith("/_next/static/") ||
      u.pathname.startsWith("/art/")
    )
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then(async (r) => {
        if (r.ok) {
          const c = await caches.open(cacheName);
          await c.put(e.request, r.clone());
        }
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r || Response.error())),
  );
});
