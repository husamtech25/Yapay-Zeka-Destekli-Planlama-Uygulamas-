# AYVEX — Planlama Uygulaması

Öğrenciler ve çalışanlar için web tabanlı bir planlama uygulaması: görevler, takvim, ders programı, sınavlar, projeler, sprint panosu, toplantılar, kariyer takibi ve Pomodoro sayacı tek ekranda.

**Canlı site:** https://ayvex-7697a.firebaseapp.com (Firebase Hosting). Eski GitHub Pages adresi ve ayvex-7697a.web.app buraya yönlendirilir.

**Projeye yeni mi katılıyorsun?** Mimari, veri modeli, kodun nerede ne yaptığı, yayın süreci ve dikkat edilmesi gerekenler için: [docs/GELISTIRICI-REHBERI.md](docs/GELISTIRICI-REHBERI.md)

> **Not:** "Yapay Zeka Destekli" ifadesi, bu uygulamanın yapay zeka yardımıyla **geliştirildiğini** anlatır. Uygulamanın içinde bir yapay zeka özelliği veya yapay zeka servisine bağlantı yoktur.

## Özellikler

- **Dünyam** panelinde uçan adayı, Misket’i, ışığı, hava efektlerini, temaları, animasyonları, XP’yi, kutuyu, madalyaları ve galaksiyi ayrı ayrı açıp kapatabilirsin. Tamamlanan görevler 20 XP, haftalık hedefler 50 XP verir. Her 100 XP bir seviye kazandırır. Tercihler, günlük hediyeler ve önceki haftaların gezegenleri bu tarayıcıda hesap başına saklanır.

- **İki mod:** Öğrenci (akademik, ders programı, kariyer) ve İş (projeler, sprint planı, toplantılar)
- **Görevler:** öncelik, isteğe bağlı son tarih (geciken ve yaklaşan görevler renkli gösterilir, bildirim gelir), tekrarlama (her gün / hafta / ay; tamamlanınca bir sonraki otomatik eklenir), proje bağlantısı, Kanban görünümü, silinen kaydı "Geri al"
- **Ana sayfayı düzenle** ile günlük akışı, haftalık özeti, görevleri ve diğer bölümleri gizleyebilir veya sıralayabilirsin. Tarayıcı her hesap ve mod için ayrı bir düzen saklar.
- **Hızlı ekle** üst çubuktaki + düğmesiyle görev, etkinlik ve moda özel kayıtları açar.
- **Pomodoro** odak sayacını sıfırladığında çalıştığın tam dakikaları toplam süreye ve varsa bağlı göreve ekler. Duraklamalar ve molalar hariç tutulur. Yarım kalan oturum tamamlanan tur sayısını değiştirmez. “Bugünün oturumları” her kaydın bitiş saatini, konusunu, süresini ve tamamlanma durumunu gösterir.
- **Not ortalaması hesaplayıcı** (Akademik): kredi, vize, final ve vize ağırlığına göre ders notu, harf notu ve 4'lük ortalama
- **Takvime aktar:** sınav, ödev, toplantı, etkinlik, ders programı ve son tarihli görevler `.ics` dosyası olarak (Google / Outlook / Apple Takvim)
- **Proje paylaşımı:** bir projenin salt okunur özetini bağlantıyla paylaşma (İş modu, bulut hesabı gerekir)
- **Görünüm:** açık / koyu / sistem teması (Ayarlar > Görünüm)
- **Uygulama olarak kurulum ve çevrimdışı açılma:** telefonda ve masaüstünde ana ekrana eklenebilir (`manifest.webmanifest`); `sw.js` uygulama dosyalarını önbelleğe alır
- **Cihaz bildirimleri:** Ayarlar > Bildirimler'den açılır; uygulama açıkken ya da arka planda çalışırken bildirim gösterir (sunucu olmadığı için uygulama tamamen kapalıyken bildirim gelmez)
- **Takvim, sınav ve ödev takibi**, bildirimler
- **Giriş:** Google hesabı, e-posta + şifre (e-posta doğrulaması zorunlu) veya hesap açmadan **Demo modu** (örnek verilerle tarayıcı içi önizleme)
- **Dil desteği:** Türkçe ve İngilizce (Ayarlar > Dil)
- **Bulut senkronizasyonu:** veriler Firebase Firestore'da saklanır, cihazlar arasında eşitlenir; çevrimdışıyken tarayıcıda (localStorage) tutulur

## Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html` | Sayfa yapısı, giriş ekranı ve tüm görünümler |
| `js/*.js` | Uygulamanın tüm mantığı (veri, çizim, formlar); 14 dosya, `index.html`'deki sırayla yüklenir. Ayrıntı: `docs/GELISTIRICI-REHBERI.md` §7.4 |
| `dashboard.css` | Stiller |
| `bulut.js` | Firebase Auth + Firestore köprüsü |
| `firestore.rules` | Firestore güvenlik kuralları (kullanıcı verisi + paylaşım bağlantıları); değişiklikte `npx firebase-tools deploy --only firestore:rules` ile ya da Firebase konsolundan yayınlanmalı |
| `sw.js` | Service worker: çevrimdışı açılma ve bildirime tıklayınca uygulamayı açma |
| `manifest.webmanifest` | Uygulama olarak kurulum bilgileri ve simgeler |

Derleme adımı veya `npm` bağımlılığı yoktur; Firebase kütüphaneleri doğrudan CDN'den yüklenir.

## Yerelde çalıştırma

`bulut.js` bir ES modülü olduğu için dosyayı çift tıklayarak (`file://`) açmak yerine küçük bir yerel sunucu kullanın. Proje klasöründe şunlardan biri yeterli:

```bash
# Python yüklüyse
python -m http.server 8000

# Node.js yüklüyse
npx serve .
```

Ardından tarayıcıda `http://localhost:8000` adresini açın.

## Firebase ayarları

1. [Firebase konsolunda](https://console.firebase.google.com) bir proje oluşturun ve bir **Web uygulaması** ekleyin.
2. Verilen yapılandırmayı `bulut.js` içindeki `firebaseConfig` nesnesine yazın. Bu değerler gizli değildir; her Firebase web uygulamasında istemci kodunda bulunur. Güvenliği `firestore.rules` sağlar.
3. **Authentication** bölümünde **Google** ve **E-posta/Şifre** giriş yöntemlerini açın.
4. **Authentication > Settings > Authorized domains** listesine uygulamayı yayınladığınız alan adını ve yerel test için `localhost` adresini ekleyin.
5. **Firestore Database** oluşturun, `firestore.rules` dosyasının içeriğini **Rules** sekmesine yapıştırıp yayınlayın.

## Test hesabı

Gerçek hesabınızı kullanmak yerine test için ayrı bir e-posta adresiyle kayıt olun. E-posta/şifre hesaplarında doğrulama e-postasındaki bağlantıya tıklamadan veriler buluta kaydedilmez.

## Sürüm / önbellek

`index.html` içindeki `dashboard.css`, `js/*.js` ve `bulut.js` bağlantılarının sonundaki `?v=...` değeri, her değişiklikte artırılmalıdır; böylece tarayıcılar eski dosyayı önbellekten kullanmaz.

## Testler ve yayın

- `npm install` sonra `npm test`: söz dizimi, HTML ve uygulama işlevleri testleri (Node 20+). Her PR'da ve `main`'e her gönderimde GitHub Actions'ta da çalışır.
- Firebase Hosting'e yayın: `npx firebase-tools deploy --only hosting --project ayvex-7697a` (önce `firebase login`). `firebase.json` hangi dosyaların yükleneceğini belirler; testler, `.git`, `node_modules` ve yapılandırma dosyaları yüklenmez.
- `main`'e her gönderimde otomatik yayın için GitHub'a `FIREBASE_SERVICE_ACCOUNT_AYVEX_7697A` gizli anahtarı eklenmelidir (`.github/workflows/firebase-yayin.yml`); eklenmezse o adım uyarıyla atlanır.
