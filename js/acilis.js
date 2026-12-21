// ================= Giriş / çıkış =================
// Not: Eski yerel hesaplar (kullanıcı adı + şifre) silinmez; Google ya da e-posta ile ilk
// girişte açılan aktarma penceresinden buluta taşınabilirler.

// Giriş ekranının rengini ve tanıtım içeriğini moda göre ayarlar (kayıt formundaki seçimle senkron)
function girisModu(tur) {
  if (!MODLAR[tur]) tur = "student";
  const auth = $("auth");
  if (auth) auth.dataset.tur = tur;
  document.querySelectorAll("[data-ob-tur]").forEach(b => {
    b.classList.toggle("on", b.dataset.obTur === tur);
    b.setAttribute("aria-pressed", String(b.dataset.obTur === tur));
  });
  document.querySelectorAll(`#authForm input[name=tur][value="${tur}"], #epostaForm input[name=eTur][value="${tur}"]`).forEach(r => { r.checked = true; });
}

function authCiz() {
  document.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("cur", b.dataset.tab === sekme));
  if ($("authBaslik")) $("authBaslik").textContent = sekme === "reg" ? ceviri("auth.katil", null, "AYVEX'e katıl") : ceviri("f.tekrar_hos_geldin", null, "Tekrar hoş geldin");
  if ($("authAlt")) $("authAlt").textContent = sekme === "reg"
    ? ceviri("auth.katilAlt", null, "Hesabını oluştur, sana uygun modu seç.")
    : ceviri("f.hesabina_giris_yap_ve_kaldigin_yerde", null, "Hesabına giriş yap ve kaldığın yerden devam et.");
  if ($("regOnly")) $("regOnly").hidden = sekme !== "reg";
  if ($("authBtn")) $("authBtn").textContent = sekme === "reg" ? ceviri("f.hesap_olustur", null, "Hesap oluştur") : ceviri("f.giris_yap", null, "Giriş yap");
  if ($("aPass")) $("aPass").autocomplete = sekme === "reg" ? "new-password" : "current-password";
  // E-posta formu: kayıtta ad, şifre tekrarı, şifre gücü ve mod seçimi; girişte "Şifremi unuttum"
  document.querySelectorAll("#epostaForm .kayit-alan").forEach(el => { el.hidden = sekme !== "reg"; });
  document.querySelectorAll("#epostaForm .giris-alan").forEach(el => { el.hidden = sekme === "reg"; });
  if ($("epostaBtn")) $("epostaBtn").textContent = sekme === "reg" ? ceviri("f.hesap_olustur", null, "Hesap oluştur") : ceviri("f.giris_yap", null, "Giriş yap");
  if ($("eSifre")) {
    $("eSifre").autocomplete = sekme === "reg" ? "new-password" : "current-password";
    $("eSifre").placeholder = sekme === "reg"
      ? ceviri("auth.sifreKural", null, "Güçlü bir şifre belirle")
      : ceviri("f.sifre", null, "Şifre");
    if (sekme === "reg") sifreGucCiz($("sifreGuc"), $("eSifre").value);
  }
  // Bulut hesaplarının önbellek kopyaları ve geçici demo hesabı listede gösterilmez
  const ids = Object.keys(db.users).filter(id => !bulutHesabiMi(id) && !demoHesabiMi(id));
  if ($("yerelGiris")) $("yerelGiris").hidden = !YEREL_GIRIS_AKTIF;
  if ($("accList")) {
    $("accList").innerHTML = ids.length
      ? `<p class="lbl">${ceviri("m.bu_cihazdaki_hesaplar", null, "Bu cihazdaki hesaplar")}</p><div class="acc">` +
        ids.map(id => `<button type="button" data-acc="${esc(id)}">${db.users[id].tur === "work" ? ceviri("m.is", null, "İş") : ceviri("m.ogrenci", null, "Öğrenci")} · ${esc(db.users[id].ad)}</button>`).join("") + `</div>`
      : "";
  }
}
if ($("authForm")) {
  $("authForm").addEventListener("submit", async e => {
    e.preventDefault();
    if (!YEREL_GIRIS_AKTIF) return;
    const ad = $("aUser").value.trim();
    const id = ad.toLowerCase();
    const sifre = $("aPass").value;
    const msg = t => ($("authMsg").textContent = t);
    if (!ad || sifre.length < 4) return msg(ceviri("m.kullanici_adini_yaz_sifre_en_az_4_ka", null, "Kullanıcı adını yaz, şifre en az 4 karakter olsun."));
    if (ad.includes(":")) return msg(ceviri("m.kullanici_adi_iki_nokta", null, "Kullanıcı adında \":\" karakteri kullanılamaz."));
    if (sekme === "reg") {
      if (db.users[id]) return msg(ceviri("m.bu_kullanici_adi_zaten_var", null, "Bu kullanıcı adı zaten var."));
      const turEl = document.querySelector("#authForm input[name=tur]:checked");
      const tur = turEl && MODLAR[turEl.value] ? turEl.value : "student";
      const tuz = uid() + uid();
      db.users[id] = { ad, tur, tuz, hash: await hashle(sifre, tuz), data: yeniVeri(tur, ad) };
    } else {
      const h = db.users[id];
      if (!h || h.hash !== await hashle(sifre, h.tuz)) return msg(ceviri("m.kullanici_adi_veya_sifre_yanlis", null, "Kullanıcı adı veya şifre yanlış."));
    }
    db.aktif = id; dbYaz(); msg(""); $("aPass").value = ""; basla();
  });
}

// ================= Demo modu (giriş yapmadan örnek verilerle önizleme) =================
function demoTarih(gunFark) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + gunFark);
  return tarihKey(d);
}
function demoVeriUret(tur) {
  const en = DIL === "en";
  const v = yeniVeri(tur, ceviri("demo.kullanici", null, "Misafir"));
  const dun = demoTarih(-1), ikiGunOnce = demoTarih(-2);
  v.pomo.stats[ikiGunOnce] = { sayi: 2, dk: 50 };
  v.pomo.stats[dun] = { sayi: 3, dk: 75 };
  v.pomo.stats[todayKey] = { sayi: 2, dk: 50 };
  const saat = (gunFark, h) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + gunFark, h, 30).toISOString();
  if (tur === "work") {
    v.projeler = [
      { id: "dm_p1", ad: en ? "AYVEX Mobile App" : "AYVEX Mobil Uygulama", durum: "aktif", oncelik: "high", bas: demoTarih(-14), bitis: demoTarih(12), ekip: en ? "Product & Frontend" : "Ürün & Arayüz" },
      { id: "dm_p2", ad: en ? "Q4 Analytics Dashboard" : "4. Çeyrek Analitik Paneli", durum: "aktif", oncelik: "mid", bas: demoTarih(-7), bitis: demoTarih(21), ekip: en ? "Data Team" : "Veri Ekibi" },
    ];
    v.tasks = [
      { id: "dm_t1", t: en ? "Finalize onboarding wireframes" : "Giriş ekranı tasarımlarını tamamla", done: false, doing: true, p: "high", son: todayKey, proje: "dm_p1", odakDk: 50, alt: [
        { id: "dm_a1", t: en ? "Review mobile spacing" : "Mobil boşlukları kontrol et", done: true },
        { id: "dm_a2", t: en ? "Share with frontend team" : "Geliştirme ekibiyle paylaş", done: false },
      ] },
      { id: "dm_t2", t: en ? "Prepare weekly sprint review slides" : "Haftalık sprint sunumunu hazırla", done: false, doing: false, p: "mid", son: demoTarih(2), proje: "dm_p1" },
      { id: "dm_t3", t: en ? "Audit Firestore security rules" : "Firestore güvenlik kurallarını gözden geçir", done: true, doing: false, p: "high", son: todayKey, proje: "dm_p2", bitis: Date.now() },
    ];
    v.sprint = { ...yeniSprint(4), hedef: en ? "Ship beta release & analytics v1" : "Beta sürümü ve analitik panelini yayınla", kapasite: 20 };
    v.sprintIsleri = [
      { id: "dm_s1", baslik: en ? "Push notification settings" : "Bildirim ayarları ekranı", durum: "done", puan: 5, proje: "dm_p1", bitis: Date.now() },
      { id: "dm_s2", baslik: en ? "Offline sync conflict check" : "Çevrimdışı senkron çakışma kontrolü", durum: "doing", puan: 5, proje: "dm_p1" },
      { id: "dm_s3", baslik: en ? "Export monthly KPI report" : "Aylık KPI raporu dışa aktarımı", durum: "todo", puan: 3, proje: "dm_p2" },
    ];
    v.toplantilar = [
      { id: "dm_m1", baslik: en ? "Daily Standup" : "Günlük Senkronizasyon", tarih: todayKey, saat: "10:00", sure: 15, proje: "dm_p1", link: "" },
      { id: "dm_m2", baslik: en ? "Design Review" : "Tasarım Değerlendirmesi", tarih: demoTarih(1), saat: "14:30", sure: 45, proje: "dm_p1", link: "" },
    ];
    v.hedefler = [
      { id: "dm_h1", baslik: en ? "Deep work blocks" : "Derin çalışma blokları", hedef: 10, mevcut: 6, hafta: todayKey },
    ];
    v.pomo.oturumlar = [
      { z: saat(-1, 11), dk: 50, tip: "proje", id: "dm_p1" },
      { z: saat(0, 10), dk: 50, tip: "gorev", id: "dm_t1" },
    ];
  } else {
    const bugun = String(bugunGunNo);
    const ertesi = String((bugunGunNo + 1) % 7);
    v.dersler = [
      { id: "dm_d1", ad: en ? "Algorithms & Data Structures" : "Algoritmalar ve Veri Yapıları", kod: "CS102", hoca: en ? "Dr. A. Kaya" : "Dr. Ahmet Kaya", sinif: "B-204", gun: bugun, renk: "blue", bas: "09:30", bit: "11:00", notlar: "" },
      { id: "dm_d2", ad: en ? "Linear Algebra" : "Lineer Cebir", kod: "MAT104", hoca: en ? "Prof. S. Demir" : "Prof. Selin Demir", sinif: "A-108", gun: bugun, renk: "purple", bas: "13:30", bit: "15:00", notlar: "" },
      { id: "dm_d3", ad: en ? "Software Engineering" : "Yazılım Mühendisliği", kod: "SE101", hoca: en ? "Dr. M. Yilmaz" : "Dr. Mert Yılmaz", sinif: "Lab-2", gun: ertesi, renk: "green", bas: "10:00", bit: "11:30", notlar: "" },
    ];
    v.sinavlar = [
      { id: "dm_sn1", ad: en ? "Algorithms & Data Structures" : "Algoritmalar ve Veri Yapıları", tur: "Vize", tarih: demoTarih(5), saat: "10:00", yer: "B-204" },
      { id: "dm_sn2", ad: en ? "Linear Algebra" : "Lineer Cebir", tur: "Quiz", tarih: demoTarih(9), saat: "14:00", yer: "A-108" },
    ];
    v.odevler = [
      { id: "dm_od1", ad: en ? "Linked List Lab Assignment" : "Bağlı Liste Laboratuvar Ödevi", ders: en ? "Algorithms & Data Structures" : "Algoritmalar ve Veri Yapıları", tarih: demoTarih(2), done: false },
    ];
    v.tasks = [
      { id: "dm_t1", t: en ? "Solve 15 recursion practice problems" : "15 özyineleme (recursion) sorusu çöz", done: false, doing: true, p: "high", son: todayKey, odakDk: 50, alt: [
        { id: "dm_a1", t: en ? "Review base cases" : "Temel durumları tekrar et", done: true },
        { id: "dm_a2", t: en ? "Implement merge sort in C" : "C ile merge sort yaz", done: false },
      ] },
      { id: "dm_t2", t: en ? "Summarize lecture notes for Linear Algebra" : "Lineer Cebir ders notlarını özetle", done: false, doing: false, p: "mid", son: demoTarih(1) },
      { id: "dm_t3", t: en ? "Submit Git workflow exercise" : "Git akış alıştırmasını teslim et", done: true, doing: false, p: "low", son: todayKey, bitis: Date.now() },
    ];
    v.notHesap = [
      { id: "dm_n1", ad: en ? "Algorithms" : "Algoritmalar", kredi: 4, vize: 85, final: 90 },
      { id: "dm_n2", ad: en ? "Linear Algebra" : "Lineer Cebir", kredi: 3, vize: 78, final: 84 },
    ];
    v.hedefler = [
      { id: "dm_h1", baslik: en ? "Weekly study hours" : "Haftalık odak saati", hedef: 12, mevcut: 7, hafta: todayKey },
    ];
    v.pomo.oturumlar = [
      { z: saat(-1, 15), dk: 50, tip: "ders", id: "dm_d1" },
      { z: saat(0, 11), dk: 50, tip: "gorev", id: "dm_t1" },
    ];
  }
  v.events[todayKey] = [{ id: "dm_e1", t: en ? "Study group check-in" : "Çalışma grubu buluşması", time: "17:00", type: "Etkinlik" }];
  return v;
}
function demoSeritCiz() {
  const aktif = demoHesabiMi(db.aktif);
  document.body.toggleAttribute("data-demo", aktif);
  if ($("demoSerit")) $("demoSerit").hidden = !aktif;
  if (aktif && $("demoModBtn") && S) {
    $("demoModBtn").textContent = S.mode === "work"
      ? ceviri("demo.modOgrenci", null, "Öğrenci modunu dene")
      : ceviri("demo.modCalisan", null, "Çalışan modunu dene");
  }
}
function demoBaslat(tur) {
  if (!MODLAR[tur]) tur = "student";
  db.users[DEMO_ID] = { ad: ceviri("demo.kullanici", null, "Misafir"), tur, demo: true, data: demoVeriUret(tur) };
  db.aktif = DEMO_ID;
  dbYaz();
  basla();
}

function basla() {
  document.body.setAttribute("data-logged-in", "true");
  const h = db.users[db.aktif];
  if (!h) { db.aktif = null; dbYaz(); if ($("auth")) $("auth").hidden = false; document.body.removeAttribute("data-logged-in"); return; }
  h.data = veriOnar(h.data, h.tur, h.ad);
  if (!gecerli(h.data)) h.data = yeniVeri(h.tur, h.ad);
  S = h.data;
  if (bulutHesabiMi(db.aktif) && !h.senkronTaban && h.senkronOzet && !yerelDegisiklikVar()) {
    h.senkronTaban = JSON.parse(JSON.stringify(S));
  }

  pomo.mod = "focus";
  pomo.toplam = pomoSure("focus");
  pomo.kalan = pomo.toplam;
  pomo.tur = 0;
  pomo.calisiyor = false;
  if (pomo.interval) clearInterval(pomo.interval);
  pomo.interval = null;

  sel = todayKey;
  view = { y: now.getFullYear(), m: now.getMonth() };
  q = "";
  if ($("q")) $("q").value = "";
  if ($("auth")) $("auth").hidden = true;
  modUygula();
  demoSeritCiz();
  gorunumSec("home");
  otomatikBildirimler();
  ciz();
}

async function cikis(mesaj) {
  const bulutId = bulutHesabiMi(db.aktif) ? db.aktif : null;
  const demo = demoHesabiMi(db.aktif);
  if (bulutId && S) {
    // Önce bekleyen değişiklikleri buluta gönder; oturum kapandıktan sonra gönderilemezler
    dbYaz();
    const kayit = bulutKaydetHemen();
    if (!mesaj) {
      const gitti = bulutHazir() && await Promise.race([
        kayit.then(() => window.AYVEX_BULUT.bekleyenleriGonder()),
        new Promise(coz => setTimeout(() => coz(false), 4000))
      ]) && !yerelDegisiklikVar();
      if (!gitti && !await onayIste({ baslik: ceviri("m.yine_de_cikilsin_mi", null, "Yine de çıkılsın mı?"), mesaj: ceviri("m.bazi_degisiklikler_henuz_buluta_gond", null, "Bazı değişiklikler henüz buluta gönderilemedi (internet bağlantısı olmayabilir). Gönderilmemiş değişiklikler kaybolabilir."), onay: ceviri("m.cikis_yap", null, "Çıkış yap"), tehlikeli: true })) return;
    }
  }
  document.body.removeAttribute("data-logged-in");
  document.body.removeAttribute("data-demo");
  clearTimeout(kaydetZamani);
  clearTimeout(bulutZamani);
  if (pomo.interval) clearInterval(pomo.interval);
  S = null;
  if (bulutId) {
    // Bulut hesabının bu cihazdaki kopyasını sil (veriler bulutta duruyor)
    delete db.users[bulutId];
    try { if (bulutHazir()) await window.AYVEX_BULUT.cikisYap(); } catch (e) {}
  } else if (demo) {
    delete db.users[DEMO_ID];
  }
  db.aktif = null; dbYaz();
  if (mesaj) { try { sessionStorage.setItem("ayvex-giris-mesaji", mesaj); } catch (e) {} }
  location.reload();
}

async function bulutHesabiSil() {
  const id = db.aktif;
  if (!bulutHazir()) { bilgiGoster(ceviri("m.bulut_baglantisi_yok_internet_baglan", null, "Bulut bağlantısı yok. İnternet bağlantını kontrol edip tekrar dene.")); return; }
  try {
    clearTimeout(bulutZamani); bulutZamani = null;
    const paylasimlar = aktifPaylasimIdleri();
    S = null;
    await window.AYVEX_BULUT.verimiSil(bulutUid(id), paylasimlar);
    delete db.users[id];
    db.aktif = null; dbYaz();
    location.reload();
  } catch (e) {
    bilgiGoster(ceviri("m.bulut_verilerin_silinemedi", null, "Bulut verilerin silinemedi: ") + (e.message || e));
    location.reload();
  }
}

// Favicon: logo dosyasındaki işareti (A + takvim) kare olarak kırpıp sekme simgesi yap
(function faviconUret() {
  const img = new Image();
  img.onload = () => {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      c.getContext("2d").drawImage(img, 512, 165, 500, 500, 0, 0, 64, 64);
      const link = $("favicon");
      if (link) { link.type = "image/png"; link.href = c.toDataURL("image/png"); }
    } catch (e) {}
  };
  img.src = "assets/ayvex-logo.webp";
})();

try {
  try {
    const hedefSekme = sessionStorage.getItem("ayvex-giris-sekme");
    if (hedefSekme === "reg" || hedefSekme === "login") { sekme = hedefSekme; sessionStorage.removeItem("ayvex-giris-sekme"); }
  } catch (e) {}
  girisModu("student");
  authCiz();
  // Google'dan yönlendirmeyle dönüldüyse giriş tamamlanana kadar düğmede "Giriş yapılıyor…" göster
  try { if (sessionStorage.getItem("ayvex-giris-yonlendirme") === "1") googleBekliyor(true); } catch (e) {}
  try {
    const m = sessionStorage.getItem("ayvex-giris-mesaji");
    if (m) { girisMesaji(m); sessionStorage.removeItem("ayvex-giris-mesaji"); }
  } catch (e) {}
  // Yerel giriş kapalıyken açık kalmış eski bir yerel oturumu kapat (geçici demo oturumu hariç)
  if (!YEREL_GIRIS_AKTIF && db.aktif && !bulutHesabiMi(db.aktif) && !demoHesabiMi(db.aktif)) {
    db.aktif = null;
    dbYaz();
    girisMesaji(ceviri("m.yerel_giris_kapali", null, "Yerel hesaplarla giriş güvenlik nedeniyle geçici olarak kapatıldı. Lütfen Google ile devam et; verilerin silinmedi."));
  }
  if (PAYLASIM_ID) {
    paylasimSayfasiAc(PAYLASIM_ID);
  } else if (db.aktif && db.users[db.aktif]) {
    basla();
  } else {
    if ($("auth")) $("auth").hidden = false;
    document.body.removeAttribute("data-logged-in");
  }
  console.log("[AYVEX] başlatıldı");
} catch (err) {
  console.error("[AYVEX] başlatma hatası:", err);
}
