/*
 * Push-only service worker for the admin panel. It shows publishing reminders
 * and opens the panel when one is tapped. It deliberately has no fetch
 * handler and no cache: stock, prices, sessions and admin data stay live.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = {};
  }
  if (typeof message.title !== "string") return;
  event.waitUntil(
    self.registration.showNotification(message.title, {
      body: typeof message.body === "string" ? message.body : "",
      tag: typeof message.tag === "string" ? message.tag : undefined,
      icon: "/pwa/panel-192.png",
      badge: "/pwa/panel-192.png",
      data: { url: typeof message.url === "string" ? message.url : "/admin" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Only same-origin paths are ever opened.
  const target = new URL(
    (event.notification.data && event.notification.data.url) || "/admin",
    self.location.origin,
  );
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find((client) =>
          new URL(client.url).pathname.startsWith("/admin"),
        );
        if (open) return open.navigate(target.href).then(() => open.focus());
        return self.clients.openWindow(target.href);
      }),
  );
});
