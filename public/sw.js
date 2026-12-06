const SHELL_CACHE = "rehbar-shell-v1";
const STATIC_CACHE = "rehbar-static-v1";
const SHELL_URLS = [
  "/",
  "/manifest.webmanifest",
  "/fonts/noto-naskh-arabic.woff2",
  "/fonts/noto-sans-latin.woff2",
  "/icons/brand-192.png",
  "/icons/brand-512.png",
  "/icons/brand-maskable-512.png",
  "/icons/apple-touch-icon.png",
];
const STATIC_PREFIXES = ["/_next/static/", "/fonts/", "/icons/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("rehbar-") &&
                key !== SHELL_CACHE &&
                key !== STATIC_CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE_UPDATE") {
    event.waitUntil(self.skipWaiting());
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request));
    return;
  }

  if (request.method !== "GET") return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && url.pathname === "/") {
            const copy = response.clone();
            void caches.open(SHELL_CACHE).then((cache) => cache.put("/", copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedHome = await caches.match("/");
          if (cachedHome) return cachedHome;
          return Response.redirect("/", 302);
        }),
    );
    return;
  }

  if (!STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return;
  }

  const refresh = caches.open(STATIC_CACHE).then((cache) =>
    fetch(request).then((response) => {
      if (response.ok) {
        return cache.put(request, response.clone()).then(() => response);
      }
      return response;
    }),
  );
  event.waitUntil(
    refresh.then(
      () => undefined,
      () => undefined,
    ),
  );
  event.respondWith(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        cache
          .match(request)
          .then((cachedResponse) => cachedResponse ?? refresh),
      ),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let notificationUrl = new URL("/alarms", self.location.origin);
  try {
    if (typeof event.notification.data?.url === "string") {
      notificationUrl = new URL(
        event.notification.data.url,
        self.location.origin,
      );
    }
  } catch {
    notificationUrl = new URL("/alarms", self.location.origin);
  }
  const targetUrl =
    notificationUrl.origin === self.location.origin &&
    (notificationUrl.pathname === "/alarms" ||
      notificationUrl.pathname === "/alarms/ring" ||
      notificationUrl.pathname.startsWith("/alarm/"))
      ? `${notificationUrl.pathname}${notificationUrl.search}`
      : "/alarms";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        const client = clients.find(
          (existingClient) => "focus" in existingClient,
        );
        if (client && "focus" in client) {
          void client.navigate(targetUrl);
          return client.focus();
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});
