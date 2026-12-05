/* Sri Homoeo Care — Mobile Push Notification Service Worker */

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Sri Homoeo Care · Consultation in 30 Minutes",
    body: "Your 1-on-1 online homoeopathic consultation with Dr. Sriindhuja C starts in 30 minutes.",
    tag: "shc-consultation-reminder",
    url: "/",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        payload = {
          title: typeof parsed.title === "string" ? parsed.title : payload.title,
          body: typeof parsed.body === "string" ? parsed.body : payload.body,
          tag: typeof parsed.tag === "string" ? parsed.tag : payload.tag,
          url: typeof parsed.url === "string" ? parsed.url : payload.url,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/sri-homeo-care-logo.png",
      badge: "/favicon.png",
      tag: payload.tag,
      renotify: true,
      requireInteraction: true,
      vibrate: [180, 90, 180],
      data: { url: payload.url },
      actions: [
        { action: "open", title: "Open Patient Portal" },
        { action: "dismiss", title: "Dismiss" },
      ],
    }),
  );
});

self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== "object" || msg.type !== "SHOW_CONSULTATION_REMINDER") {
    return;
  }

  const title =
    typeof msg.title === "string" ? msg.title : "Sri Homoeo Care · Consultation in 30 Minutes";
  const body =
    typeof msg.body === "string"
      ? msg.body
      : "Your online consultation with Dr. Sriindhuja C begins in 30 minutes.";
  const tag = typeof msg.tag === "string" ? msg.tag : "shc-consultation-reminder";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/sri-homeo-care-logo.png",
      badge: "/favicon.png",
      tag,
      renotify: true,
      vibrate: [160, 80, 160],
      data: { url: "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;

  const targetUrl =
    event.notification.data && typeof event.notification.data.url === "string"
      ? event.notification.data.url
      : "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
