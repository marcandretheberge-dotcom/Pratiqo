const CACHE_NAME = "pratiqo-static-v2";

const PRECACHE_URLS = [
  "/offline",
  "/manifest.json",
  "/apple-touch-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512.png",
  "/icons/icon-512-maskable.png",
  "/favicon.ico",
];

const AUTHENTICATED_PREFIXES = [
  "/account",
  "/admin",
  "/api",
  "/auth",
  "/booking",
  "/checkout",
  "/dashboard",
  "/legal",
  "/loyalty",
  "/messages",
  "/onboarding",
  "/profile",
  "/resolution",
  "/student",
  "/teacher",
  "/upgrade",
  "/yo/checkout",
  "/yo/mon-parcours",
];

const STATIC_PREFIXES = [
  "/_next/static",
  "/branding",
  "/fonts",
  "/icons",
  "/images",
];

function isSensitivePath(pathname) {
  return AUTHENTICATED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function isStaticAsset(pathname) {
  return (
    STATIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
    pathname === "/manifest.json" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/favicon.ico" ||
    pathname.endsWith(".webmanifest")
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("pratiqo-static-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin || isSensitivePath(url.pathname)) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("/offline")));
    return;
  }

  if (!isStaticAsset(url.pathname)) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});

// Inbox pushes have no payload. Never fetch, store or render a conversation,
// an account identifier or a destination supplied by the sender.
const INBOX_TAG = "pratiqo-inbox";
self.addEventListener("push", (event) => {
  const language = (self.navigator.language || "fr").toLowerCase().split("-")[0];
  const lang = language === "en" || language === "es" ? language : "fr";
  const body = {
    fr: "Tu as un nouveau message de l’équipe Pratiqo.",
    en: "You have a new message from the Pratiqo team.",
    es: "Tienes un mensaje nuevo del equipo de Pratiqo.",
  }[lang];
  event.waitUntil(self.registration.showNotification("Pratiqo", {
    lang,
    body,
    tag: INBOX_TAG,
    icon: "/icons/icon-192.png",
  }));
});

self.addEventListener("notificationclick", (event) => {
  if (event.notification.tag !== INBOX_TAG) return;
  event.notification.close();
  // Open the protected inbox without replacing an in-progress lesson or draft.
  event.waitUntil(self.clients.openWindow("/account/inbox"));
});
