/* SIMAD Service Worker - Native Cache API & Web Push */
const CACHE_VERSION = "v3";
const CACHE_PREFIX = `simad-${CACHE_VERSION}-`;

const STATIC_CACHE = `${CACHE_PREFIX}static`;
const PAGE_CACHE = `${CACHE_PREFIX}pages`;
const IMAGE_CACHE = `${CACHE_PREFIX}images`;
const FONT_CACHE = `${CACHE_PREFIX}fonts`;
const API_CACHE = `${CACHE_PREFIX}api`;

const CURRENT_CACHES = new Set([
  STATIC_CACHE,
  PAGE_CACHE,
  IMAGE_CACHE,
  FONT_CACHE,
  API_CACHE,
]);

const LEGACY_CACHE_PREFIXES = [
  "simad-",
  "html-cache",
  "api-cache",
  "static-cache",
  "image-cache",
  "font-cache",
];

const DEFAULT_NOTIFICATION_ICON = "/images/logo.png";
const DEFAULT_NOTIFICATION_BADGE = "/favicon/favicon-96x96.png";
const APP_ROUTE_PATTERN =
  /\/(notifications|intern|hr_admin|supervisor|receptionist|dashboard|home|verify)/;

async function purgeAllSimadCaches() {
  const keys = await caches.keys();
  const targets = keys.filter((key) =>
    LEGACY_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix)),
  );
  await Promise.all(targets.map((key) => caches.delete(key)));
}

async function cleanupOutdatedCaches() {
  const keys = await caches.keys();
  const targets = keys.filter((key) => !CURRENT_CACHES.has(key));
  await Promise.all(targets.map((key) => caches.delete(key)));
}

async function networkFirst(request, cacheName, requestInit) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(requestInit ? new Request(request, requestInit) : request);
    if (response && response.status === 200 && (response.type === "basic" || response.type === "cors")) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw error;
  }
}

async function staleWhileRevalidate(event, request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.status === 200 && (response.type === "basic" || response.type === "cors")) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(networkPromise);
    return cached;
  }

  const fresh = await networkPromise;
  if (fresh) return fresh;
  return Response.error();
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.status === 200) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener("install", (event) => {
  // Sengaja tidak memanggil self.skipWaiting() otomatis agar update menunggu konfirmasi pengguna.
  event.waitUntil(Promise.resolve());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    cleanupOutdatedCaches().then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  const payload = event.data;
  if (!payload || typeof payload !== "object") return;

  if (payload.type === "SKIP_WAITING") {
    event.waitUntil(
      self.skipWaiting().then(() => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ ok: true });
        }
      }),
    );
    return;
  }

  if (payload.type === "SKIP_WAITING_AND_PURGE") {
    event.waitUntil(
      purgeAllSimadCaches()
        .then(() => self.skipWaiting())
        .then(() => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok: true });
          }
        }),
    );
    return;
  }

  if (payload.type === "PURGE_PWA_CACHES") {
    event.waitUntil(
      purgeAllSimadCaches().then(() => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ ok: true });
        }
      }),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;

  if (
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com"
  ) {
    event.respondWith(cacheFirst(request, FONT_CACHE));
    return;
  }

  if (!isSameOrigin) return;

  // Jangan pernah cache SW script, manifest, favicon, versi aplikasi, atau endpoint auth
  if (
    url.pathname === "/sw.js" ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname.startsWith("/favicon/") ||
    url.pathname === "/api/app-version" ||
    url.pathname.startsWith("/api/auth/") ||
    url.pathname.startsWith("/api/files/")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      networkFirst(request, PAGE_CACHE).catch(
        () =>
          new Response(
            "<!doctype html><html lang='id'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>SIMAD Offline</title></head><body style='font-family:system-ui,sans-serif;padding:2rem;text-align:center'><h1>Koneksi Terputus</h1><p>Halaman SIMAD belum tersedia offline. Periksa koneksi internet lalu muat ulang.</p></body></html>",
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            },
          ),
      ),
    );
    return;
  }

  if (url.pathname === "/images/logo.png") {
    event.respondWith(networkFirst(request, IMAGE_CACHE, { cache: "no-cache" }));
    return;
  }

  if (
    url.pathname.startsWith("/_next/static/") ||
    request.destination === "script" ||
    request.destination === "style"
  ) {
    event.respondWith(staleWhileRevalidate(event, request, STATIC_CACHE));
    return;
  }

  if (url.pathname.startsWith("/images/") || request.destination === "image") {
    event.respondWith(staleWhileRevalidate(event, request, IMAGE_CACHE));
    return;
  }

  if (request.destination === "font") {
    event.respondWith(cacheFirst(request, FONT_CACHE));
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    event.respondWith(networkFirst(request, API_CACHE));
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = {
      title: "SIMAD - Notifikasi Baru",
      message: event.data.text(),
    };
  }

  const typeCode = String(data.typeCode || data.type || "").toUpperCase();
  const isAppUpdate = typeCode === "APP_UPDATE";
  const targetUrl =
    data.url || (isAppUpdate ? "/notifications?pwaUpdate=1" : "/notifications");

  const title = data.title || (isAppUpdate ? "Pembaruan Aplikasi SIMAD" : "SIMAD PLN Persero");
  const options = {
    body:
      data.message ||
      data.body ||
      (isAppUpdate
        ? "Versi terbaru aplikasi SIMAD telah tersedia. Klik untuk memperbarui aplikasi dan ikon terbaru."
        : "Anda memiliki notifikasi baru."),
    icon: data.icon || DEFAULT_NOTIFICATION_ICON,
    badge: data.badge || DEFAULT_NOTIFICATION_BADGE,
    tag: data.tag || (isAppUpdate ? "simad-app-update" : "simad-notif-general"),
    renotify: true,
    requireInteraction: isAppUpdate,
    data: {
      url: targetUrl,
      notificationId: data.notificationId || null,
      typeCode: typeCode || null,
    },
  };

  if (isAppUpdate) {
    options.actions = [
      { action: "update-app", title: "Perbarui Sekarang" },
      { action: "dismiss", title: "Nanti" },
    ];
  }

  const notifyAllOpenTabs = isAppUpdate
    ? Promise.all([
        self.registration.update().catch(() => {}),
        self.clients
          .matchAll({ type: "window", includeUncontrolled: true })
          .then((clientList) => {
            for (const client of clientList) {
              client.postMessage({
                type: "PWA_UPDATE_PUSH",
                payload: {
                  title,
                  message: options.body,
                  url: targetUrl,
                  typeCode: "APP_UPDATE",
                },
              });
            }
          }),
      ])
    : Promise.resolve();

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      notifyAllOpenTabs,
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;

  const notificationData = event.notification.data || {};
  const rawUrl = notificationData.url || "/";
  const resolvedUrl = new URL(rawUrl, self.location.origin);

  if (
    event.action === "update-app" ||
    String(notificationData.typeCode || "").toUpperCase() === "APP_UPDATE"
  ) {
    resolvedUrl.searchParams.set("pwaUpdate", "1");
  }

  const targetHref = resolvedUrl.href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (clientList) => {
        const sameOriginClients = clientList.filter((client) => {
          try {
            return new URL(client.url).origin === self.location.origin;
          } catch {
            return false;
          }
        });

        const preferredClient =
          sameOriginClients.find((client) => APP_ROUTE_PATTERN.test(client.url)) ||
          sameOriginClients[0];

        if (preferredClient) {
          if (event.action === "update-app") {
            preferredClient.postMessage({
              type: "PWA_UPDATE_PUSH",
              payload: {
                action: "update-app",
                url: targetHref,
                typeCode: "APP_UPDATE",
              },
            });
          }

          if (preferredClient.url !== targetHref && "navigate" in preferredClient) {
            try {
              await preferredClient.navigate(targetHref);
            } catch {
              // fallback ke focus saja bila navigate ditolak
            }
          }

          if ("focus" in preferredClient) {
            return preferredClient.focus();
          }
          return preferredClient;
        }

        if (self.clients.openWindow) {
          return self.clients.openWindow(targetHref);
        }
        return undefined;
      }),
  );
});
