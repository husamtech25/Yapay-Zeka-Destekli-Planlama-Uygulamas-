# AYVEX — Geliştirici Rehberi

Bu belge, projeyi hiç bilmeyen birinin uygulamayı anlaması, çalıştırması, değiştirmesi ve yayınlaması için gereken her şeyi anlatır. Baştan sona bir kez okumak yaklaşık 20 dakika sürer; sonra başvuru kaynağı olarak kullanılabilir.

> Güncel tutun: Mimariyi, veri modelini ya da yayın sürecini değiştiren her PR bu belgeyi de güncellemeli.

---

## İçindekiler

1. [Uygulama nedir?](#1-uygulama-nedir)
2. [Hızlı başlangıç](#2-hızlı-başlangıç)
3. [Mimari genel bakış](#3-mimari-genel-bakış)
4. [Dosyalar](#4-dosyalar)
5. [Veri modeli ve veri nerede saklanır?](#5-veri-modeli-ve-veri-nerede-saklanır)
6. [Giriş ve bulut senkronizasyonu](#6-giriş-ve-bulut-senkronizasyonu)
7. [Uygulama kodu (js/) nasıl çalışır?](#7-uygulama-kodu-js-nasıl-çalışır)
8. [Özellik haritası: hangi kod nerede?](#8-özellik-haritası-hangi-kod-nerede)
9. [Görünüm: CSS, tema, mobil](#9-görünüm-css-tema-mobil)
10. [Service worker, kurulum, bildirimler](#10-service-worker-kurulum-bildirimler)
11. [Güvenlik ve Firestore kuralları](#11-güvenlik-ve-firestore-kuralları)
12. [Testler ve CI](#12-testler-ve-ci)
13. [Yayın süreci](#13-yayın-süreci)
14. [Tarifler: sık yapılan değişiklikler](#14-tarifler-sık-yapılan-değişiklikler)
15. [Tuzaklar: bunlara dikkat](#15-tuzaklar-bunlara-dikkat)
16. [Bilinen sınırlamalar ve olası sonraki adımlar](#16-bilinen-sınırlamalar-ve-olası-sonraki-adımlar)

---

## 1. Uygulama nedir?

**AYVEX**, öğrenciler ve çalışanlar için Türkçe bir web planlama uygulamasıdır. Telefona "uygulama" olarak da kurulabilir (PWA).

- **İki mod:** *Öğrenci* (ders programı, sınavlar, ödevler, not ortalaması, YKS, kariyer) ve *Çalışan* (projeler, sprint panosu, toplantılar, iş planı). Mod, kayıt sırasında seçilir; menüler ve bazı kartlar moda göre değişir.
- **Ortak:** Bugün ekranı, görevler (son tarih, tekrar, alt görev, Kanban), takvim, Pomodoro, haftalık hedefler, bildirimler, seri (🔥), aylık rapor, hızlı ekle (+), koyu mod.
- **Hesap:** Google ya da e-posta/şifre ile giriş (Firebase Authentication). Veriler Firebase Firestore'da saklanır ve cihazlar arasında eşitlenir.
- **İsim notu:** "Yapay Zeka Destekli" ifadesi, uygulamanın yapay zekâ yardımıyla *geliştirildiğini* anlatır. Uygulamada yapay zekâ özelliği yoktur.

| | |
|---|---|
| Canlı adres | https://ayvex-7697a.firebaseapp.com |
| Yönlendirilen eski adresler | `ayvex-7697a.web.app`, `husamtech25.github.io/Yapay-Zeka-Destekli-Planlama-Uygulamas-/` |
| Repo | https://github.com/husamtech25/Yapay-Zeka-Destekli-Planlama-Uygulamas- |
| Firebase projesi | `ayvex-7697a` (Spark / ücretsiz plan) |
| Dil | Arayüz, kod içi isimler ve yorumlar Türkçe |

---

## 2. Hızlı başlangıç

**Gerekenler:** Git, Node.js 20+ (sadece testler ve yayın için; uygulamanın kendisi derleme gerektirmez), bir tarayıcı.

```bash
git clone https://github.com/husamtech25/Yapay-Zeka-Destekli-Planlama-Uygulamas-.git
cd Yapay-Zeka-Destekli-Planlama-Uygulamas-

# Yerelde çalıştır (bulut.js bir ES modülü olduğu için file:// ile açılmaz, sunucu gerekir)
npx serve .                 # ya da: python -m http.server 8000

# Testler
npm install
npm test                    # 134 test, ~8 sn

# Firebase'e yayın (önce bir kez: npx firebase-tools login)
npx firebase-tools deploy --only hosting --project ayvex-7697a
```

**Giriş yapmadan deneme:** Giriş ekranındaki **"Hesap açmadan dene (Demo)"** düğmesi, seçili modda (Öğrenci / Çalışan) örnek verilerle geçici bir tarayıcı içi oturum açar; üst şeritten iki mod arasında geçiş yapılabilir. Yerel (cihaza özel) kalıcı hesaplar kapalıdır (`YEREL_GIRIS_AKTIF = false`). Konsoldan manuel denemek için:

```js
db.users["deneme"] = { ad: "Deneme", tur: "student", data: null }; db.aktif = "deneme"; basla();
// İş modu için: S.mode = "work"; modUygula(); ciz();
// Sayfa değiştirmek için: goView("tasks")  // home, tasks, ac, cal, ders, ca, proje, sprint, toplanti
```

Bu profil sadece o tarayıcının `localStorage`'ında durur, buluta gitmez. Sayfa yenilenince oturum kapanır; komutu yeniden çalıştırmak gerekir.

---

## 3. Mimari genel bakış

Çerçeve (framework) ya da derleme adımı yoktur: düz HTML + CSS + JavaScript.

```
index.html ──► dashboard.css      (tüm stiller)
     │
     ├──► js/*.js (14 klasik betik, defer,      Uygulamanın tamamı: veri, çizim, olaylar
     │          index.html'deki sırayla)
     │         ▲  window.AYVEX (geri çağrılar)
     │         │
     └──► bulut.js (ES modülü)                 Firebase köprüsü: giriş, Firestore okuma/yazma, paylaşım
               │  window.AYVEX_BULUT (işlevler)
               ▼
          Firebase Auth + Firestore (CDN'den: www.gstatic.com/firebasejs/12.6.0)

sw.js        Service worker: çevrimdışı açılma, bildirime tıklama
manifest.webmanifest   Telefona / masaüstüne kurulum
```

**Temel döngü:** Tüm uygulama durumu tek bir nesnede, `S`'de durur. Kullanıcı bir şey değiştirince kod `S`'yi günceller, sonra:

1. `kaydet()` çağrılır: 150 ms sonra `localStorage`'a yazar, 1,5 sn sonra buluta gönderir (ikisi de debounce'lu).
2. `ciz()` üst çubuğu, ortak form seçeneklerini, küçük takvimi ve açık sayfayı günceller.

Genel veri değişikliklerinde `veriDegisti()` bildirimleri kontrol eder ve bu iki adımı çalıştırır. Sayfa geçişlerinde `goView()`, arama sırasında `aktifSayfaCiz()` kullanılır. Ay değişince yalnızca görünür takvimler çizilir. Bu gezinme işlemleri kaydı tetiklemez.

Sanal DOM yoktur; çizim, şablon metinleriyle `innerHTML` üzerinden yapılır. Bu yüzden kullanıcıdan gelen her metin `esc()` ile kaçışlanmalıdır (bkz. [Güvenlik](#11-güvenlik-ve-firestore-kuralları)).

---

## 4. Dosyalar

| Dosya | Satır | Görevi |
|---|---|---|
| `index.html` | ~1.580 | Tüm sayfalar (`.view`), pencereler (`<dialog>`), giriş ekranı, SVG simge tanımları. `<head>`'de iki küçük satır içi betik: eski adreslerden yönlendirme ve temanın çizimden önce uygulanması. |
| `js/*.js` | ~6.050 (14 dosya) | Uygulamanın tüm mantığı, sırayla yüklenen 14 klasik betik. Hangi dosyada ne var: [7.4](#74-dosyalar-ve-bölümler); özellik haritası: [8](#8-özellik-haritası-hangi-kod-nerede). |
| `dashboard.css` | ~1.850 | Stiller. Renk değişkenleri en üstte; sonradan eklenen özelliklerin stilleri dosyanın sonuna bloklar halinde eklendi. |
| `bulut.js` | ~315 | Firebase Auth + Firestore. Firestore kütüphanesi tembel yüklenir (bkz. [6](#6-giriş-ve-bulut-senkronizasyonu)). |
| `sw.js` | ~70 | Service worker. |
| `manifest.webmanifest`, `assets/` | | PWA bilgileri, simgeler (`icon-192`, `icon-512`, `icon-maskable-512`, `apple-touch-icon`), logo (`ayvex-logo.webp`). |
| `firestore.rules` | ~60 | Firestore güvenlik kuralları. **Repoya yazmak yetmez, konsola yayınlanmalı** (bkz. [11](#11-güvenlik-ve-firestore-kuralları)). |
| `firebase.json`, `.firebaserc` | | Firebase Hosting ayarları (hangi dosyalar yüklenir, önbellek başlıkları), proje kimliği. |
| `tests/` | | `sozdizimi.test.js` (söz dizimi + HTML), `islevler.test.js` (uygulama işlevleri), `yardimci.js` (uygulamayı jsdom'da açar). |
| `.github/workflows/` | | `testler.yml` (her PR ve main'de testler), `firebase-yayin.yml` (main'de test + Firebase'e yayın; anahtar eklenmediği için yayın adımı şu an atlanır). |
| `package.json` | | Sadece test bağımlılığı (`jsdom`). Uygulama bunu kullanmaz. |
| `logo.png` | | Eski, kullanılmayan logo ("PlanPulse"). Yayına yüklenmez; silinebilir. |

---

## 5. Veri modeli ve veri nerede saklanır?

### 5.1 Üç saklama yeri

| Yer | Anahtar | İçerik |
|---|---|---|
| `localStorage` | `planla-v3` | `db = { users: { <hesapId>: { ad, email, saglayici, tur, bulut, data: S } }, aktif: <hesapId> }`. Bulut hesaplarının kimliği `g:` ile başlar (`BULUT_ONEK`). Çevrimdışı çalışmayı ve anında açılışı sağlar. |
| Firestore | `users/{uid}` | `{ veri: <S'nin JSON metni>, ad, tur, surum: 1, guncelleme }`. `S`, alan alan değil **tek bir JSON metni** olarak saklanır (Firestore'un iç içe dizi kısıtlarına takılmamak için; sınır ~900 KB). |
| Firestore | `paylasimlar/{id}` | Salt okunur proje paylaşımları: `{ sahip, tur: "proje", baslik, veri, guncelleme }`. |
| IndexedDB `ayvex-yedek` / `yedekler` | `{ id, hesap, zaman, tur, ozet, sayilar, veri }` | Otomatik yedekler (cihaza özel, buluta gitmez). `tur`: saatlik / gunluk (7 gün) / senkron (başka cihazdan gelen veri kayıt silecekse önce) / geri-yukleme-oncesi / elle. Budama: `yedekBudanacaklar`. IndexedDB yoksa bellekte tutulur (testler). |
| `localStorage` (cihaza özel tercihler) | `ayvex-tema`, `ayvex-sistem-bildirim` | Tema ve cihaz bildirimi tercihi. Buluta gitmez. |

### 5.2 `S` (bir kullanıcının tüm verisi)

`yeniVeri(mod, ad)` boş bir `S` üretir. Önemli alanlar:

| Alan | Tip | Açıklama |
|---|---|---|
| `mode` | `"student"` \| `"work"` | Hesap modu. |
| `name`, `avatar`, `avatarResim` | | Görünen ad, hazır avatar sırası; isteğe bağlı profil resmi (160×160 JPEG, `data:image/...;base64` metni, en fazla ~60 bin karakter; `avatarResimGecerli` doğrular, `src`e yazıldığı için başka biçim kabul edilmez). |
| `tasks` | dizi | Görevler: `{ id, t, done, doing, p: "low"\|"mid"\|"high", son: "YYYY-MM-DD", tekrar: ""\|"gunluk"\|"haftalik"\|"aylik", tekrarGun, sonraki, alt: [{id,t,done}], odakDk, pomo, proje, zaman, bitis }` |
| `events` | nesne | Takvim etkinlikleri, **güne göre**: `{ "YYYY-MM-DD": [{ id, t, time, type }] }` |
| `dersler` | dizi | Haftalık ders programı: `{ id, ad, kod, hoca, sinif, gun: "0".."6", renk, bas, bit, notlar }` |
| `sinavlar`, `odevler`, `yksDenemeleri` | dizi | Akademik kayıtlar (tarih alanı zorunlu). |
| `notHesap`, `vizeOrani` | | Not ortalaması hesaplayıcı satırları ve vize ağırlığı (%). |
| `yksKonu`, `yksAlan` | nesne, metin | YKS konu durumları: `{ "tyt\|Matematik\|Kümeler": "calisiyor"\|"bitti"\|"tekrar" }`; AYT alanı `say`/`ea`/`soz`. |
| `projeler`, `sprint`, `sprintIsleri`, `sprintGecmis`, `toplantilar`, `planItems` | | İş modu verileri. Projelerde `paylasimId` varsa proje paylaşılmıştır. |
| `hedefler`, `courses`, `deadlines`, `jobs`, `skills`, `notes`, `links`, `basvurular`, `kurslar`, `kariyerHedefler` | dizi | Diğer kartların verileri (bazıları eski sürümlerden kalma). |
| `pomo` | nesne | Pomodoro ayarları + `stats: { "YYYY-MM-DD": { sayi, dk } }` + `bind` (bağlı görev/ders) + `oturumlar: [{ z: bitiş ISO, dk, kismi?, tip?, id? }]` (son 400 oturum; istatistiklerde günün saatleri ve neye odaklanıldığı için). |
| `notifications` | dizi | Uygulama içi bildirimler (en fazla 50). |

### 5.3 `veriOnar()`: veriye asla güvenme

`veriOnar(v, tur, ad)` her yüklemede (yerelden, buluttan, yedekten) çalışır ve bozuk veriyi onarır: eksik dizileri oluşturur, geçersiz tarihleri ve kayıtları atar, metin alanlarını metne çevirir, kimlikleri `guvenliId()` ile kontrol eder. **Yeni bir alan eklediğinizde onu burada da doğrulayın** (bkz. [Tarif 14.1](#141-bir-kayda-yeni-alan-eklemek)). `DIZI` sabiti, dizi olması gereken üst düzey alanların listesidir.

---

## 6. Giriş ve bulut senkronizasyonu

### 6.1 Giriş yolları

- **Google:** `bulut.js > girisYap()` önce `signInWithPopup` dener. Açılır pencere engellenirse (bazı telefon tarayıcıları, kurulu uygulama) `signInWithRedirect`'e geçer. Bu yalnızca site `ayvex-7697a.firebaseapp.com`'dayken çalışır, çünkü giriş işleyicisi (`/__/auth/handler`) siteyle aynı alan adında olmalı ve Google'ın izinli dönüş adresi bu alan adıdır. `web.app` adresinin buraya yönlendirilmesinin sebebi budur.
- **E-posta/şifre:** Kayıt sonrası e-posta doğrulaması zorunludur; doğrulanmadan uygulamaya ve Firestore'a erişilemez.
- **İlk giriş:** Bulutta veri yoksa `aktarmaSec()` mod seçtirir (ya da varsa yerel hesabı aktarır).
- **Bekleme göstergesi:** `googleBekliyor(true/false)` düğmede "Giriş yapılıyor…" gösterir.

### 6.2 Senkronizasyon

- **Yazma** 1,5 saniye sonra veya sayfa kapanırken denenir. Firestore işlemi sunucudaki ham metni beklenen sürümle karşılaştırır. Fark varsa güncel veri birleştirilir ve gerekirse tekrar yazılır. Yalnızca onaylanan sürüm kaydedildi sayılır.
- **Çevrimdışı kullanım** sırasında güncel veri ve son onaylı kopya (`senkronTaban`) yerel depolamada tutulur. Sunucuya yeniden bağlanınca iki sürüm arasındaki farklar uzak veriye uygulanır. Tabanı olmayan eski hesaplarda ilk birleştirme yalnızca eksik kayıtları ekler.
- **Çakışmalar** kimlikli listelerde kayıt ve alan düzeyinde çözülür. Silme düzenlemeye göre, aynı alandaki yerel düzenleme uzak düzenlemeye göre önceliklidir. Kimliksiz diziler bir bütün olarak ele alınır. Testler `tests/senkron.test.js` dosyasındadır.
- **Paylaşım** proje silinmeden önce kapatılır. Geri alma eski bağlantıyı açmaz. Hesabı sıfırlamak veya yedek yüklemek mevcut bağlantıları kapatır. Otomatik güncellemeler silinmiş paylaşımı yeniden oluşturamaz.
- **Tembel yükleme:** Firestore kütüphanesi (~440 KB) ilk ekranı yavaşlatmasın diye `firestore()` ile dinamik `import()` edilir. Ama girişte bekletmesin diye: cihazda bulut hesabı açıksa ya da yönlendirmeli girişten dönülüyorsa hemen; değilse giriş ekranı çizildikten sonra tarayıcı boştayken (`veritabaniOnYukle`) ve "Google ile devam et"e basılınca indirilir.

### 6.3 İki dosya arasındaki köprü

- Uygulama kodu (`js/`) → `bulut.js`: `window.AYVEX_BULUT.{ girisYap, kullaniciVerisi, dinle, kaydet, bekleyenleriGonder, cikisYap, verimiSil, epostaKayit, epostaGiris, dogrulamaGonder, dogrulamaKontrol, sifreSifirla, sifreDegistir, hesabiTamamenSil, paylasimIdUret, paylasimYaz, paylasimSil, paylasimOku, mevcutKullanici }`
- `bulut.js` → uygulama kodu (`js/`): `window.AYVEX.{ authDegisti, googleGirisSonucu, googleBeklemeBitti, uzakVeriGeldi, bulutDurum }`
- `bulut.js` hazır olunca `ayvex-bulut-hazir` olayını yayar.

---

## 7. Uygulama kodu (js/) nasıl çalışır?

### 7.1 Açılış

Dosyanın en sonundaki `try { ... }` bloğu: giriş ekranını hazırlar; `?paylasim=` varsa salt okunur paylaşım sayfasını açar; `db.aktif` varsa `basla()` ile uygulamayı açar, yoksa giriş ekranını gösterir. `basla()` → `S`'yi yükler/onarır, `modUygula()`, `gorunumSec("home")`, `otomatikBildirimler()`, `ciz()`.

### 7.2 Önemli global değişkenler ve yardımcılar

| İsim | Ne işe yarar |
|---|---|
| `S` | Aktif kullanıcının verisi. |
| `db` | `localStorage`'daki tüm hesaplar (`dbYaz()` ile yazılır). |
| `todayKey`, `yarinKey`, `now`, `bugunGunNo` | `gunBilgileriniAyarla` yerel gün değiştiğinde tarihleri ve haftanın gününü birlikte günceller. |
| `$("id")` | `document.getElementById`. |
| `esc(metin)` | HTML kaçışı. `innerHTML`'e giden **her** kullanıcı metninde kullanılmalı. |
| `uid()`, `guvenliId(id)` | Kimlik üretme ve doğrulama (`[A-Za-z0-9_-]`). |
| `tarihKey(Date)`, `tarihOku("YYYY-MM-DD")`, `gunFarki(k)`, `gunEtiket(k)`, `saatDk("HH:MM")` | Tarih yardımcıları (yerel saatle). |
| `bul(liste, id)` | `S[liste]` içinde kimliğe göre kayıt bulur. |
| `veriDegisti()` | Bildirimleri denetle, kaydı planla ve görünümü yenile. |
| `kaydet()`, `ciz()` | İlki kaydı planlar. İkincisi yalnızca ekranı günceller. |
| `goView(v)`, `modUygula()` | Sayfa değiştir; moda göre etiketleri ayarla. |
| `bilgiGoster(mesaj)`, `geriAlGoster(...)` | Alttaki kısa bildirim (toast); silmede "Geri al". Uzun mesaj daha uzun kalır. |
| `kayitSilGeriAl(liste, id)` | Kaydı siler ve "Geri al" bildirimini gösterir. Tek kayıt silmede onay yerine bunu kullanın. |
| `await onayIste({ baslik, mesaj, onay, tehlikeli })` | Uygulama içi onay penceresi (`#dlgOnay`); `true`/`false` döner. `confirm()` yerine. |
| `tarihGecerli(k)`, `dersRenk(d)` | Tarih biçimi kontrolü; ders rengini izinli listeden (`DERS_RENKLERI`) verir. |
| `alanHatasi(form, alanAdi, mesaj)` | Form hatasını alanın altında gösterir (`alert()` kullanılmaz). |
| `guvenliAc(dialog)` | `<dialog>`'u güvenle açar. |
| `bildirimEkle(tip, baslik, mesaj, ozelId)` | Uygulama içi bildirim (+ açıksa cihaz bildirimi); `ozelId` aynı bildirimi tekrarlamaz. |

### 7.3 Olay sistemi (en önemli kısım)

Olaylar tek tek düğmelere değil, `document`'a bağlanır (event delegation). HTML'deki `data-*` nitelikleri neyin olacağını söyler:

| Nitelik | Ne olur | İşleyen kod |
|---|---|---|
| `data-view="tasks"` | Sayfa değişir. | "Tıklama olayları" bölümü → `goView()` |
| `data-open="dlgX"` | `dlgX` penceresinin formu sıfırlanıp açılır. Bazı pencereler için ek hazırlık yapılır (başlık, tarih vb.). | "Tıklama olayları", `opener` dalı |
| `data-dlg="settingsDlg"` | Ayarlar/Pomodoro gibi pencereleri açar (formu sıfırlamadan). | aynı bölüm |
| `data-form="task"` (form) | Gönderilince `S`'ye kayıt eklenir. Her form tipinin bir `case`'i var. | `document.addEventListener("submit", ...)` içindeki `switch (f.dataset.form)` |
| `data-act="del"` + `data-list` + `data-id` | Silme (+ Geri al). Diğer `data-act` değerleri: `task-toggle`, `task-start`, `task-done`, `ders-edit`, `proje-edit` ... | Genel `[data-act]` tıklama işleyicisi |
| `data-rename` + `data-list` + `data-id` + `data-field` | Çift tıklayınca yerinde düzenleme. | `adDegistir()` |

Genel `[data-act]` işleyicisi yalnızca `mini`, `big`, `del` ve `apply` eylemlerini işler. Diğer eylemler kendi işleyicilerinde kalır.

**Düzenleme pencereleri:** Proje, plan, toplantı, başvuru, kurs, kariyer hedefi için ortak düzenleme altyapısı `DUZENLE_DLG` sabitindedir (`kayitDuzenleAc(tip, id)`, `kayitGuncelle(liste, kayit)`). Yeni bir düzenlenebilir kayıt türü eklemek için oraya bir satır eklemek çoğu zaman yeterlidir.

### 7.4 Dosyalar ve bölümler

Kod `js/` altında 14 dosyadadır. Hepsi **klasik betik** (modül değil) ve aynı genel kapsamı paylaşır: bir dosyada tanımlanan işlev ya da sabit diğerlerinde doğrudan kullanılır. `index.html` onları `defer` ile bu sırayla yükler:

| Dosya | İçerik (`// ===== BÖLÜM =====` başlıkları) |
|---|---|
| `dil.js` | **En başta.** Dil (Türkçe/English): `DIL`, `DIL_YEREL`, İngilizce sözlük `CEVIRI.en`, `ceviri()`, `dilUygula()`, dil seçici. Bkz. [14.7](#147-çevrilebilir-metin-eklemek-türkçe--english) |
| `temel.js` | Sabitler, yardımcılar (`$`, `esc`, tarih), avatarlar, veri modeli (`yeniVeri`, `DIZI`), `veriOnar`, `db`, `kaydet` |
| `bulut-giris.js` | BULUT (senkron), PROJE PAYLAŞIMI, E-POSTA İLE GİRİŞ |
| `arayuz.js` | Silme → geri al, onay penceresi, telefonda arama, mobil menü, görünüm (`goView`), karşılama, bildirimler, kısayol kartı |
| `pomodoro.js` | POMODORO |
| `ogrenci.js` | DERS PROGRAMI, AKADEMİK, KARİYER |
| `is-modu.js` | İŞ PLANI, PROJELER, SPRINT, TOPLANTI, ÖNCELİKLİ İŞLER, İŞ MODU ÖZETİ |
| `gorevler.js` | GÖREVLER (tekrar, alt görevler, Kanban) |
| `ekranlar.js` | Not ortalaması, YKS, seri, Bugün ekranı, aylık rapor, hızlı ekle, haftalık özet, sınav geri sayımı |
| `kolayliklar.js` | Otomatik yedek, genel arama, ders bağlantıları, geciken şeridi, hatırlatıcı, görev adından tarih, klavye kısayolları |
| `istatistik.js` | İSTATİSTİKLER sayfası (`istatistikCiz`, kütüphanesiz çubuk grafikler) |
| `gorunum.js` | Sayfa yönlendirme ve çizimi, takvimler, veri değişikliği sonrasında yenileme |
| `olaylar.js` | Tıklama ve form olayları, ay gezinme, tema, yedekle/geri yükle, takvime aktar |
| `acilis.js` | Giriş / çıkış ve açılış bloğu (`basla()`). **Her zaman en sonda.** |

**Yükleme sırası kuralı:** Tek dosyadayken bütün işlevler baştan tanımlıydı. Artık bir dosya **yüklenirken** (en üst düzeyde, bir işlevin ya da `{ }` bloğunun dışında) yalnızca kendisinde ya da **önceki** dosyalarda tanımlı işlevleri çağırabilir. İşlev gövdeleri, olay işleyicileri ve `setInterval` geri çağrıları sayfa açıldıktan sonra çalıştığı için her dosyadaki işlevi kullanabilir. `tests/yukleme-sirasi.test.js` bunu kaynak kodu tarayarak kontrol eder.

**Yeni dosya eklemek:** `js/` altına koyun, `index.html`'deki listeye doğru sıraya (`acilis.js`'ten önce) `?v=` ile ekleyin ve `sw.js > KABUK` listesine ekleyin. Testler üçünün eşleştiğini kontrol eder.

---

## 8. Özellik haritası: hangi kod nerede?

| Özellik | HTML | JS (bölüm / işlev) | CSS |
|---|---|---|---|
| Ana sayfa düzeni | `#anaDuzenAc`, `#anaDuzenDlg`, `[data-ana]` | `gorunum.js` içinde `anaDuzenUygula`. Tercihler `localStorage` içinde `ayvex-ana-v1:<hesap>:<mod>` anahtarıyla saklanır. | `#anaDuzenListe` |
| Bugün kartı, seri, akış | `#v-home .bugun-kart`, `.akis-kart` | BUGÜN EKRANI: `bugunCiz`, `bugunAkisi`; SERİ: `seriHesapla`, `aktifGunler` | `.bugun-*`, `.seri-chip` |
| Hızlı ekle (+) | `.topbar #hizliEkle`, `#dlgGorev` | HIZLI EKLE: `hizliMenuAc`; menü öğeleri `data-open` kullanır | `.hizli-*` |
| Aylık rapor | `#dlgRapor`, `#aylikRaporBtn` | AYLIK RAPOR: `aylikRaporCiz` | `.rapor-*` |
| Görev listesi | `#v-tasks` | GÖREVLER: `gorevlerCiz`, `gorevSonEtiketi` | `.task-*` |
| Tekrarlayan görev | form `select[name=tekrar]` | `gorevTamamla` → `tekrarUret`, `tekrarIleri`, `tekrarGeriAl` | |
| Alt görevler | (JS üretir) | `altGorevHtml`, `altGorevEkle` | `.alt-*` |
| Kanban + sürükle-bırak | `#kanban` | `kanbanCiz`; "Kanban sürükle-bırak" (Pointer Events, dokunmatikte `.ki-tasi` tutamacı) | `.kanban-*`, `.ki-*` |
| Pomodoro | `#pomodoroCard` | POMODORO: `pomoBaslat`, `pomoBitti`, `pomoKaydet` (bağlı göreve `odakDk` yazar). `pomoSifirla` yalnızca geçen tam odak dakikalarını `kismi: true` ile kaydeder. Bu kayıtlar tur sayısını artırmaz. | `.pomo-*` |
| Ders programı | `#v-ders`, `#dlgDers` | DERS PROGRAMI; ana sayfadaki küçük tablo `miniDersGridCiz` | `.ders-*`, `.mdg-*` |
| Sınav / ödev / geri sayım | `#v-ac`, `#dlgSinav`, `#dlgOdev` | AKADEMİK; SINAV GERİ SAYIMI: `geriSayimCiz` | `.sinav-*`, `.gs-*` |
| Not ortalaması | `.nh-card` | NOT ORTALAMASI: `notHesapCiz`, `nhDersNotu`, `nhHarf`, `HARF_TABLOSU` | `.nh-*` |
| YKS konu takibi | `.yks-konu-card` | YKS KONU TAKİBİ: `YKS_KONULAR`, `yksKonuCiz`, `ykIlerleme` | `.yk-*` |
| Haftalık özet | `.haftalik-ozet-card` | HAFTALIK ÖZET: `haftalikOzetCiz` | `.ozet-*` |
| Projeler + paylaşım | `#v-proje`, `#dlgProje`, `#paylasimSayfa` | İŞ MODU: PROJELER; PROJE PAYLAŞIMI: `projePaylasimVerisi`, `paylasimSayfasiAc` | `.proje-*`, `.paylasim-*` |
| Sprint, toplantılar, iş planı | `#v-sprint`, `#v-toplanti` | İŞ MODU bölümleri | |
| Takvim | `#v-cal` | `miniTakvimCiz()`, `buyukTakvimCiz()`, `gunListesi` | `.cal-*`, `.big-grid` |
| Takvime aktar (.ics) | Ayarlar `#takvimAktar` | TAKVİME AKTAR: `takvimDosyasi` | |
| Tema | Ayarlar `[data-tema-sec]` | TEMA: `temaUygula`; ayrıca `<head>`'deki satır içi betik | `:root[data-tema="koyu"]` blokları |
| Cihaz bildirimleri | Ayarlar `#sistemBildirimBtn` | SİSTEM BİLDİRİMLERİ: `sistemBildirimiGoster` | |
| Yedekle / geri yükle | Ayarlar | YEDEKLE / GERİ YÜKLE | |
| Ders ↔ sınav/ödev bağlantısı | `#dersAdlari` (datalist), `#dersIliski` (ders penceresi) | DERS BAĞLANTILARI: `dersAdlari`, `derseAitMi` (ada göre, kelime olarak), `dersIliskileri`, `dersIliskiCiz`, kartta rozet `dersYakinSinav` | `.ders-iliski`, `.mdg-sinav` |
| Dersi birden çok güne ekleme | `#dersEkGunler` (`name=ekGun`, sadece yeni derste) | submit `case "ders"` | `.ek-gun*` |
| Geciken görevler şeridi | `[data-geciken]` (ana sayfa, Görevler) | GECİKEN GÖREVLER ŞERİDİ: `gecikenSeritCiz`, `gecikenleriTasi`; geri al `geriAl` içinde `tip: "toplu-son"` | `.geciken-serit` |
| İstatistikler | `#v-istatistik` (menüde iki modda da) | İSTATİSTİKLER: `istatistikCiz` (sadece sayfa açıkken, `aktifSayfaCiz()` içinden), `istDonemVerisi`, `istOturumlar`; dönem tercihi `localStorage` `ayvex-ist-donem` | `.ist-*` |
| Otomatik yedekler | Ayarlar `#yedeklerBtn`, `#dlgYedekler` | OTOMATİK YEDEK: `otomatikYedekAl` (kaydet → `otomatikYedekPlanla`, en fazla saatte bir), senkron öncesi `kaldirilacakKayitSayisi`, geri yükleme `veriyiGeriYukle` (elle yedekten yüklemeyle ortak; önce şimdiki hali yedekler) | `.yedek-*`, `.yo-*` |
| Genel arama (üst çubuk) | `#q` (combobox), `#aramaSonuc` | GENEL ARAMA: `aramaSonuclari` (görev, ders, sınav, ödev, etkinlik; iş modunda proje, toplantı, sprint işi, plan), `aramaPaneliCiz`, `aramaSec` (sonucu açar, aramayı temizler). `q` ayrıca açık sayfadaki listeleri süzer. | `.arama-sonuc`, `.as-*` |
| Profil resmi | `#profileDlg`: `#profilResimDosya`, `#profilResimGoogle`, `#profilResimKaldir` | `resimKucult` (canvas, kare kırpma), `avatarKutuCiz`, `profilResimBekleyen` (Kaydet'e kadar bekler), `googleFotografi` (`bulut.js` `kullaniciBilgi.foto`) | `.avatar-resim`, `.resimli` |
| Ders/toplantı hatırlatıcı | Ayarlar `#dersHatirlat` | DERS / TOPLANTI HATIRLATICI: `yaklasanHatirlat` (dakikada bir; 10 dk kala), tercih `localStorage` `ayvex-ders-hatirlat` | |
| Görev adından tarih | görev formları (`data-form="task"`, `"task-quick"`) | GÖREV ADINDAN TARİH: `dogalTarihAyikla` ("yarın", "cuma", "3 gün sonra", "haftaya pazartesi", "5 Aralık", "30.11"), yazarken ipucu `dogalTarihIpucu` | `.dogal-ipucu` |
| Klavye kısayolları | `#dlgKisayol`, Ayarlar `#kisayolBtn` | KLAVYE KISAYOLLARI: N yeni görev, / ara, 1–9 menü sayfaları, ? liste (`kisayolAktifMi`: yazarken, pencere açıkken, Ctrl/Alt/Cmd ile çalışmaz) | `.kisayol-*`, `kbd` |
| Giriş ekranı | `#auth` | E-POSTA İLE GİRİŞ, BULUT, Giriş / çıkış | `.onboard-*`, `#auth ...` |
| Demo (misafir) modu | `#demoBaslatBtn`, `#demoSerit` | `demoVeriUret`, `demoBaslat`, `demoSeritCiz` (`js/acilis.js`) | `.ob-demo*`, `.demo-*` |

---

## 9. Görünüm: CSS, tema, mobil

- **Renk değişkenleri:** `dashboard.css`'in başındaki `:root` (ör. `--bg`, `--surface`, `--ink`, `--ink-2`, `--ink-3`, `--teal`, `--coral`). Bileşenlerde sabit renk yerine bunları kullanın.
- **Koyu mod:** `<html data-tema="koyu">` ile açılır. Seçim `localStorage`'da `ayvex-tema` (`sistem`/`acik`/`koyu`). Koyu renkler `:root[data-tema="koyu"]{...}` blokları içindedir. Yeni bir bileşende açık zemin + `var(--ink)` gibi bir kombinasyon koyu modda okunmaz hale gelebilir; iki temada da kontrol edin. Pastel zeminler (`--*-soft`) bilerek açık kalır ve üzerlerinde koyu yazı kullanılır.
- **Moda özel öğeler:** `class="menu-ogrenci"` sadece öğrenci modunda, `class="menu-is"` sadece iş modunda görünür (`body[data-mode]` ile).
- **İş modu renkleri:** `body[data-mode="work"]` bazı değişkenleri (ör. `--teal` → turuncu) değiştirir.
- **Mobil:** Kırılım noktaları 900 / 760 / 560 px. Mobil düzeltmeler dosyanın sonundaki "MOBİL DÜZELTMELERİ" bloğundadır: form alanları 16 px (iPhone yakınlaştırmasın diye), pencerelerde yapışkan başlık ve Kaydet çubuğu, en az ~40 px dokunma alanı.
- **Katman sırası:** `<dialog>` tarayıcının üst katmanında (top layer) açılır ve `z-index` onu geçemez. Bildirim (toast) bu yüzden `popover="manual"` ile açılır (`toastAc`/`toastKapat`).
- **`hidden` niteliği:** Bir sınıf `display:flex` gibi bir değer veriyorsa `hidden` işe yaramaz. Bu durumda `.sinif[hidden]{display:none}` kuralı ekleyin. Bu hata birkaç kez yaşandı.

---

## 10. Service worker, kurulum, bildirimler

- **`sw.js`:** "Önce ağ, yoksa önbellek" stratejisi. Kendi dosyalarımız `cache: "no-cache"` ile sunucuya sorularak alınır (yeni sürüm hemen görünsün diye). Firebase ve font dosyaları normal önbellekten gelir. Firestore/Auth API çağrıları asla önbelleğe alınmaz. Önbellek adı `ayvex-v5`; yapıyı değiştirirseniz artırın, eski önbellek silinir.
- **Kurulum:** `manifest.webmanifest` + `assets/icon-*`.
- **Cihaz bildirimleri:** Yalnızca uygulama açıkken ya da arka planda çalışırken gelir (`setInterval` ile 30 dakikada bir kontrol; ders/toplantı hatırlatıcısı dakikada bir). Uygulama kapalıyken bildirim için bir sunucu (ör. Firebase Cloud Functions + FCM) gerekir; bu yok.
- **Bilinen:** Service worker `localhost`'ta bazı tarayıcı panellerinde kaydolmaz. Canlı sitede çalışır.

---

## 11. Güvenlik ve Firestore kuralları

- **Firestore kuralları (`firestore.rules`):** Herkes yalnızca kendi `users/{uid}` belgesini okuyup yazabilir; e-posta hesapları için doğrulama zorunludur; belge şeması ve boyutu doğrulanır. `paylasimlar/{id}` belgesini bağlantıyı (uzun, rastgele kimlik) bilen herkes okuyabilir ama listeleyemez; yalnızca sahibi yazıp silebilir.
- **Kuralları yayınlamak:** Repoyu değiştirmek yetmez. `npx firebase-tools deploy --only firestore:rules --project ayvex-7697a` komutuyla (yapılandırma `firebase.json` içinde tanımlıdır) ya da Firebase konsolu → Firestore → Rules sekmesinden yayınlayın.
- **XSS:** Ekrana giden kullanıcı metinleri `esc()` ile kaçışlanır. Kayıt kimlikleri nitelik içinde kaçışsız kullanıldığı için `veriOnar` kimlikleri `guvenliId()` ile doğrular. Yeni şablonlarda da `${esc(...)}` kullanın.
- **`bulut.js`'deki `apiKey` gizli değildir:** Her Firebase web uygulamasında istemci kodunda bulunur; güvenliği kurallar sağlar.
- **İçerik Güvenlik Politikası (CSP) yok:** Google girişi Google'ın betik ve iframe'lerini kullandığı için bilinçli olarak eklenmedi. Eklenecekse giriş akışıyla birlikte dikkatle test edilmeli.

---

## 12. Testler ve CI

```bash
npm install
npm test              # node --test tests/
```

- **`tests/sozdizimi.test.js`:** Üç JS dosyasının söz dizimi (aynı isimle iki kez tanımlanan bir sabit tüm uygulamayı durdurur; bu bir kez yaşandı). `index.html`'de tekrar eden `id`, `data-open` ile açılan pencerelerin varlığı, `?v=` sürümlerinin aynı olması, manifest ve service worker dosyaları.
- **`tests/islevler.test.js`:** Uygulama jsdom içinde yerel bir test profiliyle açılır (`tests/yardimci.js > uygulamaYukle()`); Firebase yüklenmez. Örnekler: tekrar tarihleri, not/harf hesabı, `.ics` dosyası, seri, akış sıralaması, veri onarma, kimlik temizleme, görev formu.
- **Yeni test yazmak:** `const { js, belge, gunEkle } = uygulamaYukle();` ile uygulamanın global değişkenlerine `js("S.tasks.length")` gibi erişilir. Uygulama kodu `vm.runInContext` ile çalıştırılır (`eval` kullanılmaz; `eval` içindeki `let/const` tanımları dışarıdan görünmez).
- **CI:** `.github/workflows/testler.yml` her PR'da ve `main`'e her gönderimde testleri çalıştırır.

---

## 13. Yayın süreci

1. Değişikliği bir dalda yapın, PR açın, testlerin geçtiğini görün, `main`'e birleştirin.
2. **Sürüm numarası:** `dashboard.css`, `js/*.js` ya da `bulut.js` değiştiyse `index.html`'deki bütün `?v=` değerlerini birlikte artırın (biçim: `YYYYMMDD.sıra`, ör. `20261123.3`). Test bunu kontrol eder. Artırılmazsa bazı tarayıcılar eski dosyayı kullanır.
3. **Firebase'e yayın:** `npx firebase-tools deploy --only hosting --project ayvex-7697a`. Yaklaşık 11 dosya yüklenmeli; daha fazlaysa `firebase.json > ignore` listesini kontrol edin (`.git` bir kez yanlışlıkla yüklenmişti).
4. **Denemek için:** `npx firebase-tools hosting:channel:deploy deneme --expires 2d` geçici bir önizleme adresi verir. Önizleme alan adında Google girişi çalışmaz (izinli dönüş adresi değil); diğer her şey çalışır.
5. **GitHub Pages:** `main`'e her birleştirmede eski GitHub Pages adresi de güncellenir. Oradaki sayfa ziyaretçiyi hemen yeni adrese yönlendirir.
6. **Otomatik yayın (henüz kapalı):** `firebase-yayin.yml` hazır ama GitHub'a `FIREBASE_SERVICE_ACCOUNT_AYVEX_7697A` gizli anahtarı eklenmedi. En kolay kurulum: `npx firebase-tools init hosting:github` (anahtarı kendisi oluşturup GitHub'a ekler).

---

## 14. Tarifler: sık yapılan değişiklikler

### 14.1 Bir kayda yeni alan eklemek
Örnek: görevlere `etiket` eklemek.
1. Formu güncelleyin: `index.html` içinde `data-form="task-quick"` / `data-form="task"` formlarına `<input name="etiket">` ekleyin.
2. Kaydedin: `submit` işleyicisindeki `case "task": case "task-quick":` içinde `etiket: (v.etiket || "").trim()` ekleyin.
3. Doğrulayın: `veriOnar` içinde görev döngüsüne kontrol ekleyin (ör. `metin(t, "etiket")`).
4. Gösterin: `gorevlerCiz` şablonuna `${esc(t.etiket)}` ekleyin.
5. Gerekirse `.ics` (`takvimDosyasi`), paylaşım (`projePaylasimVerisi`) ve testleri güncelleyin.

### 14.2 Yeni bir sayfa (view) eklemek
1. `index.html` → `<main class="content">` içine `<div class="view" id="v-yeni">…</div>` ekleyin (moda özelse `menu-ogrenci`/`menu-is` sınıfını ekleyin).
2. Yan menüye (`.side-nav`) ve gerekirse alt menüye (`.mobile-nav`) `data-view="yeni"` bağlantısı ekleyin.
3. Çizim işlevini yazın ve `gorunum.js` içinde `aktifSayfaCiz()` yönlendirmesine ekleyin.

### 14.3 Yeni bir pencere (dialog) eklemek
1. `index.html` → `<dialog id="dlgYeni">` içinde `.dlg-head` (başlık + `data-dialog-close` X düğmesi) ve `<form data-form="yeni" class="dialog-form">…<div class="dialog-actions">…</div></form>` oluşturun.
2. Açmak için bir düğmeye `data-open="dlgYeni"` verin.
3. `submit` işleyicisine `case "yeni":` ekleyin; gönderimden sonra otomatik kapanması için `AUTOCLOSE` listesine `"dlgYeni"` ekleyin.

### 14.4 Kendi tıklama işleyicisi olan bir düğme eklemek
`document.addEventListener("click", e => { const b = e.target.closest('[data-act="benim-eylem"]'); ... })` yazın. Kullanıcı verisi değiştiyse `veriDegisti()` çağırın. Odak korunacaksa `kaydet()` çağırıp yalnızca ilgili alanı güncelleyin.

### 14.5 Kısa bir bildirim göstermek, onay istemek
`bilgiGoster("Kaydedildi.")`. Form hatası için `alanHatasi(form, "alanAdi", "Mesaj")` kullanın.

- **Tek kayıt silme:** Onay sormayın; `kayitSilGeriAl(liste, id)` ile silin, kullanıcı "Geri al" ile geri getirebilir. Yeni liste eklerseniz `SILME_ADI`'na adını yazın.
- **Geri alınamayan işlemler** (toplu silme, sıfırlama, hesap silme, yedekten geri yükleme): `if (!await onayIste({ baslik: "…silinsin mi?", mesaj: "…", onay: "Sil", tehlikeli: true })) return;`. Beklerken veri değişmiş olabilir; devam etmeden önce `S` ve `db.aktif`'in hâlâ aynı olduğunu kontrol edin.
- `alert()` / `confirm()` / `prompt()` **kullanmayın**: bazı ortamlarda (uygulama içi tarayıcılar, kurulu uygulama) engellenip hemen "hayır" döner ve işlem sessizce durur. `tests/onay.test.js` kodda bunların olmadığını kontrol eder.

### 14.6 Renk ya da stil değiştirmek
Önce `:root` değişkenlerine bakın. Değişkeni değiştirmek tüm uygulamayı etkiler; tek bir bileşen için sınıfına kural yazın. Koyu modu ve mobil genişliği (375 ve 320 px) de kontrol edin.


### 14.7 Çevrilebilir metin eklemek (Türkçe / English)
Uygulama Türkçe ve İngilizce destekler (Ayarlar > Dil; tercih cihaza özel, `localStorage` `ayvex-dil`). Türkçe asıl dildir ve olduğu yerde kalır; İngilizce karşılıklar `js/dil.js` içindeki `CEVIRI.en` sözlüğündedir. Bir anahtarın İngilizcesi yoksa Türkçesi görünür.

- **HTML'de sabit metin:** öğeye `data-i18n="bolum.anahtar"` ekleyin (Türkçe metin içerikte kalır). Simge + metin olan öğelerde metni bir `<span data-i18n="…">` içine alın; yoksa simge silinir. Nitelikler için `data-i18n-attr="placeholder:anahtar;aria-label:anahtar"`.
- **Koddaki metin:** `ceviri("bolum.anahtar", { sayi: 3 }, "{sayi} gün kaldı")`. Üçüncü parametre Türkçe metindir. İşlevin adı `t` değil, çünkü kodda `t` görev değişkeni olarak çok yerde kullanılıyor.
- **Sözlüğe ekleyin:** `CEVIRI.en` içine aynı anahtarla İngilizcesini yazın. `tests/dil.test.js`, HTML'deki ve koddaki her anahtarın sözlükte olup olmadığını kontrol eder.
- **Tarihler:** `GUNLER`, `GUNLER_KISA`, `aylar` dile göre seçilir; `toLocale…String` için `DIL_YEREL` kullanın (`"tr-TR"` yazmayın).
- **Veri olarak saklanan metinler** (ör. etkinlik türü "Ders", "Etkinlik", "Ödev") çevrilmez; görünen etiket ile kayıtlı değer ayrılmalıdır.
- Dil değişince sayfa yenilenir (sabitler yeni dille yüklenir).

**Çeviri durumu:** 1. aşama (menüler, sayfa başlıkları, üst çubuk, Ayarlar, Profil, tarihler) ve 2. aşama (tüm pencereler, formlar, giriş ekranı, kodun yazdığı pencere başlıkları) tamam. 3. aşama (sayfaların sabit içeriği, koddaki mesajlar, bildirimler, rozetler, raporlar, birimler "dk/sa/puan") de tamam; uygulamanın tamamı İngilizce kullanılabilir.

**Kodda çeviri:** Kullanıcıya görünen her metin `ceviri("m.anahtar", null, "Türkçe")` ile yazılır. Sayı ya da ad içeren cümlelerde sözcükleri parça parça birleştirmeyin, yer tutucu kullanın: `ceviri("m.bld_teslim", { ad: d.t }, "Teslim: {ad}")` (İngilizcede sözcük sırası farklıdır). Şablondaki nitelikler `title="${esc(ceviri(…))}"` biçiminde yazılır. **Kayıtlı değerler çevrilmez:** etkinlik türü ("Ders"…), sınav türü ("Vize"…), başvuru durumu ("Beklemede"…), yedek özetindeki sayı adları ve YKS konu adları Türkçe saklanır; ekranda yalnız etiketleri çevrilir (`ceviri("tur." + tip)`, `sinavTurAdi(tur)`, `ceviri("isdurum." + durum)`). `tests/dil.test.js` her sayfayı İngilizce örnek verilerle çizip ekranda Türkçe metin kalmadığını denetler.

**Toplu işaretleme:** 2. aşamadaki 287 anahtar Türkçe metinden otomatik üretildi (`f.` ön eki, ör. `f.ders_adi`). Aynı Türkçe metin her yerde aynı anahtarı kullanır. Yeni bir pencere ya da form eklerken anahtarı elle verin; `<option>` öğelerinde her zaman `value` bulunsun (görünen metin çevrilir, kayıtlı değer değişmez).
---

## 15. Tuzaklar: bunlara dikkat

1. **Satır sonları (CRLF):** `index.html`, `js/*.js`, `dashboard.css` repoda **CRLF** satır sonlarıyla, `bulut.js`, `README.md` ve testler **LF** ile saklanıyor. Bazı araçlar (ör. Git Bash `sed -i`) bunu değiştirip tüm dosyayı "değişmiş" gösterir. Commit'ten önce `git diff --stat`'ın beklediğiniz kadar satır gösterdiğini kontrol edin.
2. **Türkçe karakter kodlaması:** Windows PowerShell 5.1'de `Get-Content` / `Set-Content` UTF-8 dosyaları bozabilir ("masaüstü" → "masaÃ¼stÃ¼") ve dosyanın başına BOM ekler. Dosyaları düzenleyiciyle ya da UTF-8'i doğru işleyen araçlarla değiştirin.
3. **Global isim çakışması ve yükleme sırası:** `js/` altındaki dosyalar aynı genel kapsamı paylaşır; iki dosyada aynı isimde üst düzey `const`/`let` ikinci dosyayı hiç çalıştırmaz (bir kez `YKS_ALAN` ile yaşandı). Ayrıca bir dosya yüklenirken sonraki bir dosyanın işlevini çağıramaz (bkz. [7.4](#74-dosyalar-ve-bölümler)). Testler ikisini de yakalar; yine de yeni sabitlere özgün isimler verin.
4. **Sürüm numarası:** `?v=` değerini artırmayı unutmayın (bkz. [13](#13-yayın-süreci)).
5. **Firestore kuralları:** Repoyu değiştirmek yetmez, konsola da yayınlanmalı.
6. **Gün değişimi** — `gunuYenile` her dakika, sekme görünür olduğunda ve `pageshow` olayında yerel tarihi denetler. Yeni günde ekranı Pomodoro’yu durdurmadan yeniler. Tarayıcı arka planda zamanlayıcıları geciktirebildiği için kayıt anında `tarihKey(new Date())` kullanın.
7. **Ekranı yeniden çizmek odağı kaybettirir:** Bir giriş kutusu yazılırken `ciz()` çağırmayın; sadece ilgili kısmı güncelleyin (not hesaplayıcı ve alt görevler böyle yapar).
8. **Genel tıklama işleyicisinin desteklediği eylemler:** Bkz. [7.3](#73-olay-sistemi-en-önemli-kısım).
9. **Yerel hesaplar kapalı:** `YEREL_GIRIS_AKTIF = false`. Açık kalmış eski yerel oturumlar açılışta kapatılır.
10. **Alan adları:** Google girişi yalnızca `ayvex-7697a.firebaseapp.com`'da yönlendirmeyle çalışır. Yeni bir alan adı eklenirse Google Cloud Console'daki OAuth istemcisinin izinli dönüş adreslerine `https://<alan>/__/auth/handler` eklenmeli ve Firebase Authentication'ın yetkili alan adlarına eklenmeli.

---

## 16. Bilinen sınırlamalar ve olası sonraki adımlar

- **Mimari:** Kod 14 dosyaya bölündü ama hâlâ genel kapsamda klasik betikler. İleride ES modüllerine (import/export) geçmek bağımlılıkları açık hale getirir; bunun için önce genel değişkenlerin (`S`, `db`, `q`, `view`…) bir yerde toplanması gerekir.
- **Senkronizasyon** aynı alan için iki farklı değeri birlikte tutmaz. Yerel taban ek tarayıcı alanı, Firestore işlemleri ek belge okuması gerektirir.
- **Bildirimler:** Uygulama kapalıyken bildirim yok (sunucu gerekir).
- **Otomatik yayın:** GitHub Actions ile Firebase'e otomatik yayın için anahtar eklenmedi.
- **Güvenlik başlığı:** CSP yok.
- **İngilizce:** tamam (bkz. [14.7](#147-çevrilebilir-metin-eklemek-türkçe--english)). YKS konu adları Türk müfredatına özgü olduğu için Türkçe kalır.
- **Henüz yapılmamış fikirler:** Çalışma grupları (birlikte düzenlenen proje panosu), otomatik çalışma planı (konuları günlere dağıtma), yapay zekâ ile doğal dilde görev ekleme (ücretli API gerektirir).
- **Eski veri alanları:** `courses`, `jobs`, `skills`, `notes`, `links`, `deadlines` gibi bazı alanlar eski sürümlerden kalma; bazıları arayüzde hâlâ kullanılıyor. Silmeden önce kullanıldıkları yerleri arayın.
