const cacheName = "a1ops-static-v5";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const html = await fetch("/app", { cache: "reload" });
      const assets = [
        ...(await html.clone().text()).matchAll(
          /(?:src|href)="(\/assets\/[^"]+)"/g,
        ),
      ].map((m) => m[1]);
      await cache.addAll([...assets, "/manifest.json", "/icon-192.svg"]);
      await cache.put("/app", html);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("a1ops-") && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const r = event.request,
    url = new URL(r.url);
  if (r.method !== "GET" || url.origin !== location.origin) return;
  if (
    r.mode === "navigate" &&
    ["/", "/admin", "/company", "/manager", "/app", "/landing"].includes(
      url.pathname,
    )
  )
    event.respondWith(fetch(r).catch(() => caches.match("/app")));
  if (url.pathname.startsWith("/assets/"))
    event.respondWith(
      caches.match(r).then(
        (hit) =>
          hit ||
          fetch(r).then(async (res) => {
            if (res.ok)
              await (await caches.open(cacheName)).put(r, res.clone());
            return res;
          }),
      ),
    );
});

self.addEventListener("push", (event) => {
  const msg = event.data?.json();
  if (!msg) return;
  event.waitUntil(
    self.registration.showNotification("A1Ops", {
      body: msg.text,
      icon: "/icon-192.svg",
      tag: msg.tag,
      data: msg.url,
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data || "/app", self.location.origin);
  if (url.origin === self.location.origin)
    event.waitUntil(self.clients.openWindow(url.href));
});
