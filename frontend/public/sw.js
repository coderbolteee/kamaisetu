self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || "KamaiSetu · काम शुरू करें?";
  const body = data.body || "Start or end your shift in one tap. / एक टैप में शिफ्ट दर्ज करें।";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: "kamaisetu-shift-reminder",
      actions: [
        { action: "start", title: "काम शुरू करो / Start" },
        { action: "end", title: "काम खत्म / End" },
      ],
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.action === "end" ? "/dashboard?action=end" : "/dashboard";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
