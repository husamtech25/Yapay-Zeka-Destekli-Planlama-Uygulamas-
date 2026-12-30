// =====================================================================
// AYVEX — Service worker
// 1) Çevrimdışı açılma: uygulama dosyaları önbelleğe alınır. Strateji "önce ağ":
//    internet varken her zaman en güncel dosya gelir (eski sürüm takılı kalmaz),
//    yoksa önbellekteki kopya kullanılır.
// 2) Bildirime tıklanınca açık uygulama sekmesine geçilir (yoksa yeni sekme açılır).
// Kullanıcı verisi burada tutulmaz; veri tarayıcıda (localStorage) ve Firestore'da.
// =====================================================================
const ONBELLEK = "ayvex-v8"; // v3: dashboard.js js/ altına bölündü; v4: istatistik.js; v5: dil.js; v6: sahne3d.js (Three.js); v7: gorunum.js
// Uygulama kodu index.html'deki sırayla js/ altında; yeni dosya eklenirse buraya da eklenmeli (test kontrol eder)
const KABUK = ["./", "index.html", "dashboard.css", "bulut.js", "sahne3d.js", "manifest.webmanifest",
  "js/dil.js", "js/temel.js", "js/bulut-giris.js", "js/arayuz.js", "js/pomodoro.js", "js/ogrenci.js", "js/is-modu.js",
  "js/gorevler.js", "js/ekranlar.js", "js/kolayliklar.js", "js/istatistik.js", "js/dunya.js", "js/gorunum.js", "js/olaylar.js", "js/acilis.js",
  "assets/ayvex-logo.webp", "assets/icon-192.png"];

self.addEventListener("install", e => {
  // cache: "reload": kurulumda HTTP önbelleğindeki eski kopyayı değil sunucudakini al
  e.waitUntil(caches.open(ONBELLEK).then(c => c.addAll(KABUK.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(adlar => Promise.all(adlar.filter(a => a !== ONBELLEK).map(a => caches.delete(a))))
      .then(() => self.clients.claim())
  );
});

// Önbelleğe alınabilecek istekler: kendi dosyalarımız, Firebase kütüphaneleri ve fontlar.
// Firestore/Auth API çağrıları (googleapis.com) asla önbelleğe alınmaz.
function onbellekUygun(url) {
  if (url.origin === self.location.origin) return true;
  return url.hostname === "www.gstatic.com" || url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com" || url.hostname === "cdn.jsdelivr.net";
}

self.addEventListener("fetch", e => {
  const istek = e.request;
  if (istek.method !== "GET") return;
  const url = new URL(istek.url);
  if (!onbellekUygun(url)) return;
  // Kendi dosyalarımızda tarayıcının HTTP önbelleğini atla, sunucuya "değişti mi?" diye sor
  // (değişmediyse 304 döner, ucuzdur). Yoksa GitHub Pages'in 10 dakikalık önbellek süresi
  // boyunca yeni yayın, sayfa yenilense bile görünmüyordu. Sürüm ekli dış dosyalar (Firebase,
  // fontlar) değişmediği için normal önbellekle alınır.
  const ayar = url.origin === self.location.origin ? { cache: "no-cache" } : undefined;
  e.respondWith(
    fetch(istek, ayar)
      .then(cevap => {
        if (cevap && (cevap.ok || cevap.type === "opaque")) {
          const kopya = cevap.clone();
          caches.open(ONBELLEK).then(c => c.put(istek, kopya));
        }
        return cevap;
      })
      .catch(async () => {
        // ?v=... sürüm eki farklı olsa da önbellekteki kopyayı kullan
        const c = await caches.open(ONBELLEK);
        return (await c.match(istek)) || (await c.match(istek, { ignoreSearch: true })) ||
          (istek.mode === "navigate" ? c.match("index.html") : Response.error());
      })
  );
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const pencereler = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const acik = pencereler.find(p => new URL(p.url).pathname.startsWith(new URL(self.registration.scope).pathname));
    if (acik) return acik.focus();
    return self.clients.openWindow(self.registration.scope);
  })());
});
