// =====================================================================
// AYVEX — Bulut senkronizasyonu (Firebase Auth + Firestore)
//
// Uygulama kodu (js/*.js) tüm mantığı yürütür ve veriyi localStorage'da
// tutar. Bu modül yalnızca köprüdür: Google ile giriş, veriyi Firestore'a
// yazma ve başka cihazlardan gelen değişiklikleri dinleme.
//   js/*.js      → window.AYVEX_BULUT.*  (bu dosyanın sunduğu işlevler)
//   bu dosya     → window.AYVEX.*        (js/bulut-giris.js'in sunduğu geri çağrılar)
//
// Veri modeli: users/{uid} = { veri: <S nesnesinin JSON metni>, ad, tur,
// surum, guncelleme }. Veri tek bir JSON metni olarak saklanır; böylece
// Firestore'un iç içe dizi / alan adı kısıtlamalarına takılmaz.
// Erişim güvenliği firestore.rules dosyasındaki kurallarla sağlanır.
// =====================================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  getRedirectResult, onAuthStateChanged, signOut,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification,
  sendPasswordResetEmail, updateProfile, reauthenticateWithCredential, EmailAuthProvider,
  updatePassword, deleteUser,
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
// Firestore (en büyük kütüphane) giriş ekranında gerekmiyor: ilk ihtiyaçta yüklenir, bkz. firestore()
const FIRESTORE_URL = "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// Site ayvex-7697a.firebaseapp.com adresindeyken giriş işleyicisi (/__/auth/handler) aynı alan adında
// bulunur ve Google girişinin izinli dönüş adresi de budur (web.app adresi bu yüzden buraya yönlendirilir)
const AYNI_ALAN_ADI_GIRIS = location.hostname === "ayvex-7697a.firebaseapp.com";

// Bu değerler gizli değildir; her Firebase web uygulamasında istemci kodunda durur.
const firebaseConfig = {
  apiKey: "AIzaSyAFLqqEhxe50ZQwwzNRtSdIu-csUDNRfuc",
  // Site de bu adreste yayınlanıyor; giriş işleyicisi siteyle aynı alan adında olunca tarayıcılar
  // depolamayı ayırmaz ve açılır pencere engellendiğinde yönlendirmeli giriş de çalışır.
  authDomain: "ayvex-7697a.firebaseapp.com",
  projectId: "ayvex-7697a",
  storageBucket: "ayvex-7697a.firebasestorage.app",
  messagingSenderId: "49717477149",
  appId: "1:49717477149:web:77188c912ce57de294abf4",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// Doğrulama ve şifre sıfırlama e-postaları kullanıcının seçtiği dilde gönderilsin
function authDiliAyarla() {
  try { auth.languageCode = localStorage.getItem("ayvex-dil") === "en" ? "en" : "tr"; }
  catch (e) { auth.languageCode = "tr"; }
}
authDiliAyarla();
// Firestore'u bir kez yükleyip başlatır; sonraki çağrılar aynı sözü (promise) döndürür.
// Çevrimdışı düzenlemeleri uygulama yerelde tutar. İşlemler sunucu bağlantısı gerektirir.
let firestoreSozu = null;
function firestore() {
  if (!firestoreSozu) {
    firestoreSozu = import(FIRESTORE_URL).then(F => {
      const fs = F.initializeFirestore(app, {
        localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
      });
      return { fs, F };
    }).catch(e => { firestoreSozu = null; throw e; }); // ağ hatasında sonra tekrar denenebilsin
  }
  return firestoreSozu;
}

// saglayici: "google.com" ya da "password" (e-posta/şifre). Google hesapları her zaman
// doğrulanmış sayılır; e-posta hesapları doğrulanana kadar uygulamaya giremez.
const kullaniciBilgi = u => u && {
  uid: u.uid, ad: u.displayName || "", email: u.email || "", foto: u.photoURL || "",
  saglayici: (u.providerData && u.providerData[0] && u.providerData[0].providerId) || "password",
  dogrulandi: !!u.emailVerified,
};
const belge = ({ fs, F }, uid) => F.doc(fs, "users", uid);

let aboneIptal = null;
let dinlenenUid = null;
function durumBildir(durum) {
  if (window.AYVEX && window.AYVEX.bulutDurum) window.AYVEX.bulutDurum(durum);
}

// Giriş yapan kullanıcının buluttaki kaydını getir (yoksa uzak = null)
async function kullaniciVerisi(user) {
  let snap;
  try {
    const db = await firestore();
    snap = await db.F.getDoc(belge(db, user.uid));
  } catch (e) {
    // İnternet yoksa sunucuya ulaşılamaz; önbellekte de yoksa yeni kullanıcı sanılmasın
    if (e && e.code === "unavailable") throw new Error("Bulut sunucusuna ulaşılamadı. İnternet bağlantını kontrol et.");
    throw e;
  }
  return { kullanici: kullaniciBilgi(user), uzak: snap.exists() ? snap.data() : null };
}

async function girisYap() {
  const saglayici = new GoogleAuthProvider();
  saglayici.setCustomParameters({ prompt: "select_account" });
  // Kullanıcı Google penceresindeyken veritabanı kütüphanesini paralel indir (dönüşte beklenmesin)
  firestore().catch(() => {});
  try {
    const sonuc = await signInWithPopup(auth, saglayici);
    return await kullaniciVerisi(sonuc.user);
  } catch (e) {
    if (e && (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request")) return null;
    // Açılır pencere engellendiyse (ör. bazı telefon tarayıcıları, kurulu uygulama) yönlendirmeyle dene.
    // Bu sadece site Firebase Hosting'deyken güvenilir çalışır: giriş işleyicisi aynı alan adında olduğu
    // için tarayıcılar depolamayı ayırmaz. Başka bir alan adında (eski github.io) yönlendirme dönüşünde
    // oturum sessizce kaybolduğu için orada hata çağırana iletilir ve kullanıcıya ne yapacağı söylenir.
    if (AYNI_ALAN_ADI_GIRIS && e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) {
      // Dönüşte sayfa yeniden açılınca "giriş sürüyor" göstermek ve kütüphaneyi hemen indirmek için işaret
      try { sessionStorage.setItem("ayvex-giris-yonlendirme", "1"); } catch (err) {}
      await signInWithRedirect(auth, saglayici);
      return null;
    }
    throw e;
  }
}

// ---------- E-posta / şifre ----------
// Doğrulama bağlantısına tıklandıktan sonra uygulamaya geri dönülsün
const donusAdresi = () => ({ url: location.origin + location.pathname });

async function epostaKayit(ad, email, sifre) {
  authDiliAyarla();
  const sonuc = await createUserWithEmailAndPassword(auth, email, sifre);
  if (ad) await updateProfile(sonuc.user, { displayName: ad });
  await sendEmailVerification(sonuc.user, donusAdresi());
  return kullaniciBilgi(sonuc.user);
}

async function epostaGiris(email, sifre) {
  const sonuc = await signInWithEmailAndPassword(auth, email, sifre);
  return kullaniciBilgi(sonuc.user);
}

function dogrulamaGonder() {
  authDiliAyarla();
  if (!auth.currentUser) return Promise.reject(new Error("Oturum yok"));
  return sendEmailVerification(auth.currentUser, donusAdresi());
}

// Kullanıcıyı sunucudan yeniden yükle; doğrulandıysa kimlik belirtecini yenile ki
// Firestore kuralları email_verified bilgisini görsün
async function dogrulamaKontrol() {
  const u = auth.currentUser;
  if (!u) return null;
  await u.reload();
  if (auth.currentUser.emailVerified) await auth.currentUser.getIdToken(true);
  return kullaniciBilgi(auth.currentUser);
}

// Kayıtlı olmayan e-postada da hata vermeden başarılı döner (hangi e-postanın kayıtlı
// olduğu bu yolla öğrenilemesin)
async function sifreSifirla(email) {
  authDiliAyarla();
  try { await sendPasswordResetEmail(auth, email, donusAdresi()); }
  catch (e) { if (e && e.code !== "auth/user-not-found") throw e; }
}

async function yenidenDogrula(sifre) {
  const u = auth.currentUser;
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, sifre));
}

async function sifreDegistir(eskiSifre, yeniSifre) {
  await yenidenDogrula(eskiSifre);
  await updatePassword(auth.currentUser, yeniSifre);
}

async function paylasimlariTemizle(db, paylasimIdleri) {
  const idler = [...new Set((paylasimIdleri || []).filter(x => typeof x === "string" && x.length >= 20))];
  if (!idler.length) return;
  await db.F.runTransaction(db.fs, async islem => {
    const belgeler = await Promise.all(idler.map(pid => islem.get(paylasimBelge(db, pid))));
    for (const kayit of belgeler) if (kayit.exists()) islem.delete(kayit.ref);
  });
}

// E-posta hesabını tamamen sil: paylaşımlar + buluttaki veri + Firebase'deki kullanıcı kaydı
async function hesabiTamamenSil(uid, sifre, paylasimIdleri = []) {
  await yenidenDogrula(sifre);
  dinlemeyiBirak();
  const db = await firestore();
  await paylasimlariTemizle(db, paylasimIdleri);
  await db.F.deleteDoc(belge(db, uid));
  await deleteUser(auth.currentUser);
}

async function dinle(uid) {
  if (dinlenenUid === uid) return;
  dinlemeyiBirak();
  dinlenenUid = uid;
  let db;
  try { db = await firestore(); } catch (e) {
    if (dinlenenUid === uid) dinlenenUid = null;
    durumBildir({ hata: "Bulut bağlantısında sorun var." });
    return;
  }
  // Yükleme sürerken çıkış yapıldıysa ya da başka hesaba geçildiyse dinlemeye başlama
  if (dinlenenUid !== uid || aboneIptal) return;
  aboneIptal = db.F.onSnapshot(belge(db, uid), { includeMetadataChanges: true }, snap => {
    durumBildir({
      bekleyen: snap.metadata.hasPendingWrites,
      cevrimdisi: snap.metadata.fromCache && !navigator.onLine,
    });
    if (snap.metadata.fromCache || snap.metadata.hasPendingWrites || dinlenenUid !== uid) return;
    if (!snap.exists()) {
      window.AYVEX?.bulutBos?.();
      return;
    }
    const veri = snap.data().veri;
    if (typeof veri !== "string") return;
    if (window.AYVEX && window.AYVEX.uzakVeriGeldi) window.AYVEX.uzakVeriGeldi(veri);
  }, hata => {
    console.error("[AYVEX] bulut dinleme hatası:", hata);
    durumBildir({ hata: hata.code === "permission-denied" ? "Bulut verisine erişim reddedildi." : "Bulut bağlantısında sorun var." });
  });
}

function dinlemeyiBirak() {
  if (aboneIptal) aboneIptal();
  aboneIptal = null;
  dinlenenUid = null;
}

// Okuma ve yazma tek işlemde. Arada başka bir cihaz yazarsa Firestore
// işlemi yeniden çalıştırır, yeni sürüm istemcide birleştirilir.
async function kaydet(uid, { veri, ad, tur, beklenen }) {
  const db = await firestore();
  const ref = belge(db, uid);
  return db.F.runTransaction(db.fs, async islem => {
    const kayit = await islem.get(ref);
    const mevcut = kayit.exists() ? kayit.data().veri : null;
    if (mevcut === veri) return;
    if (mevcut !== beklenen) {
      if (!mevcut) throw new Error("Bulut kaydı artık yok.");
      return { cakisma: mevcut };
    }
    islem.set(ref, { veri, ad: String(ad || "").slice(0, 80), tur, surum: 1, guncelleme: db.F.serverTimestamp() });
  });
}

// Bekleyen yazmaların gönderilmesini en fazla `ms` kadar bekle
async function bekleyenleriGonder(ms = 4000) {
  // Firestore hiç yüklenmediyse gönderilmeyi bekleyen yazma da yoktur
  if (!firestoreSozu) return true;
  try {
    const db = await firestoreSozu;
    await Promise.race([db.F.waitForPendingWrites(db.fs), new Promise((_, r) => setTimeout(() => r(new Error("zaman aşımı")), ms))]);
    return true;
  } catch (e) { return false; }
}

async function cikisYap() {
  dinlemeyiBirak();
  await signOut(auth);
}

async function verimiSil(uid, paylasimIdleri = []) {
  dinlemeyiBirak();
  const db = await firestore();
  await paylasimlariTemizle(db, paylasimIdleri);
  await db.F.deleteDoc(belge(db, uid));
  // Google hesabında Firebase kullanıcı kaydını da silmeyi dene; yakın zamanda giriş
  // yapılmadıysa Firebase izin vermez, o durumda sadece oturum kapatılır (veri zaten silindi)
  try { await deleteUser(auth.currentUser); } catch (e) { await signOut(auth); }
}

// ---- Salt okunur paylaşım bağlantıları ----
// paylasimlar/{id} = { sahip: uid, tur: "proje", baslik, veri: <JSON metni>, guncelleme }.
// Bağlantıyı bilen herkes okuyabilir (giriş gerekmez); sadece sahibi yazıp silebilir (firestore.rules).
// id tahmin edilemeyecek kadar uzun ve rastgeledir.
const paylasimBelge = ({ fs, F }, id) => F.doc(fs, "paylasimlar", id);
function paylasimIdUret() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map(x => x.toString(36).padStart(2, "0")).join("").slice(0, 24);
}
async function paylasimYaz(id, { baslik, veri }, guncelle = false) {
  const u = auth.currentUser;
  if (!u) throw new Error("Oturum yok");
  const db = await firestore();
  const yaz = guncelle ? db.F.updateDoc : db.F.setDoc;
  await yaz(paylasimBelge(db, id), {
    sahip: u.uid, tur: "proje", baslik: String(baslik || "").slice(0, 120), veri, guncelleme: db.F.serverTimestamp(),
  });
}
async function paylasimSil(id) {
  await paylasimlariTemizle(await firestore(), Array.isArray(id) ? id : [id]);
}
async function paylasimOku(id) {
  const db = await firestore();
  const snap = await db.F.getDocFromServer(paylasimBelge(db, id));
  if (!snap.exists()) return null;
  const d = snap.data();
  return { baslik: d.baslik, veri: d.veri, guncelleme: d.guncelleme && d.guncelleme.toDate ? d.guncelleme.toDate() : null };
}

window.AYVEX_BULUT = {
  girisYap, kullaniciVerisi, dinle, kaydet, bekleyenleriGonder, cikisYap, verimiSil,
  epostaKayit, epostaGiris, dogrulamaGonder, dogrulamaKontrol, sifreSifirla, sifreDegistir, hesabiTamamenSil,
  paylasimIdUret, paylasimYaz, paylasimSil, paylasimOku,
  mevcutKullanici: () => kullaniciBilgi(auth.currentUser),
};
window.dispatchEvent(new Event("ayvex-bulut-hazir"));

// Yönlendirmeyle yapılan girişin sonucu (açılır pencere engellendiyse)
const beklemeBitti = () => { if (window.AYVEX && window.AYVEX.googleBeklemeBitti) window.AYVEX.googleBeklemeBitti(); };
getRedirectResult(auth)
  .then(async sonuc => {
    if (sonuc && sonuc.user && window.AYVEX) window.AYVEX.googleGirisSonucu(await kullaniciVerisi(sonuc.user));
    else beklemeBitti();
  })
  .catch(e => { console.error("[AYVEX] yönlendirme sonucu hatası:", e); beklemeBitti(); });

// Veritabanı kütüphanesini (~440 KB) ne zaman indirelim?
// - Yönlendirmeli girişten dönülüyorsa ya da bu cihazda bulut hesabı açıksa: hemen (auth ile paralel).
// - Aksi halde: giriş ekranı çizildikten sonra tarayıcı boşta kalınca. İlk ekranın hızı etkilenmez,
//   ama kullanıcı "Google ile devam et"e bastığında kütüphane çoğunlukla hazır olur (eskiden giriş
//   dönüşünde indirilmeye başlıyordu ve telefonda 2–3 sn bekletiyordu).
(function veritabaniOnYukle() {
  let hemen = false;
  try {
    hemen = sessionStorage.getItem("ayvex-giris-yonlendirme") === "1" ||
      // Uygulamanın (js/temel.js) yerel kaydı (DB_KEY = "planla-v3"); bulut hesapları "g:" ile başlar
      String((JSON.parse(localStorage.getItem("planla-v3") || "{}") || {}).aktif || "").startsWith("g:");
  } catch (e) {}
  if (hemen) { firestore().catch(() => {}); return; }
  const bostaYukle = () => (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => firestore().catch(() => {}), { timeout: 4000 });
  if (document.readyState === "complete") bostaYukle(); else addEventListener("load", bostaYukle, { once: true });
})();

onAuthStateChanged(auth, user => {
  // Oturum açıksa veritabanı kütüphanesini hemen yüklemeye başla (veri okunurken beklenmesin)
  if (user) firestore().catch(() => {});
  if (window.AYVEX && window.AYVEX.authDegisti) window.AYVEX.authDegisti(kullaniciBilgi(user));
});

console.log("[AYVEX] bulut modülü hazır");
