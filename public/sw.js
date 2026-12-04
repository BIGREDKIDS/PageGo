/* PageGo V5.0.0 — Service Worker เคลียร์ cache เก่าของแอป localStorage (V3/V4)
   เมื่อ browser อัปเดต SW ตัวนี้แล้ว cache เดิมจะถูกลบทั้งหมด แล้วโหลดแอปใหม่จากเซิร์ฟเวอร์ */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
