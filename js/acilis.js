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
      ? ceviri("auth.sifreKural", null, "Şifre (en az 8 karakter, büyük/küçük harf ve rakam)")
      : ceviri("f.sifre", null, "Şifre");
    if (sekme === "reg") sifreGucCiz($("sifreGuc"), $("eSifre").value);
  }
  // Bulut hesaplarının önbellek kopyaları listede gösterilmez; onlar Google ile açılır
  const ids = Object.keys(db.users).filter(id => !bulutHesabiMi(id));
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

function basla() {
  document.body.setAttribute("data-logged-in", "true");
  const h = db.users[db.aktif];
  if (!h) { db.aktif = null; dbYaz(); if ($("auth")) $("auth").hidden = false; document.body.removeAttribute("data-logged-in"); return; }
  h.data = veriOnar(h.data, h.tur, h.ad);
  if (!gecerli(h.data)) h.data = yeniVeri(h.tur, h.ad);
  S = h.data;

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
  goView("home");
  ciz();
  otomatikBildirimler();
  bildirimRozetiGuncelle();
}

async function cikis(mesaj) {
  const bulutId = bulutHesabiMi(db.aktif) ? db.aktif : null;
  if (bulutId && S) {
    // Önce bekleyen değişiklikleri buluta gönder; oturum kapandıktan sonra gönderilemezler
    dbYaz();
    bulutKaydetHemen();
    if (bulutHazir() && !mesaj) {
      const gitti = await window.AYVEX_BULUT.bekleyenleriGonder();
      if (!gitti && !await onayIste({ baslik: ceviri("m.yine_de_cikilsin_mi", null, "Yine de çıkılsın mı?"), mesaj: ceviri("m.bazi_degisiklikler_henuz_buluta_gond", null, "Bazı değişiklikler henüz buluta gönderilemedi (internet bağlantısı olmayabilir). Gönderilmemiş değişiklikler kaybolabilir."), onay: ceviri("m.cikis_yap", null, "Çıkış yap"), tehlikeli: true })) return;
    }
  }
  document.body.removeAttribute("data-logged-in");
  clearTimeout(kaydetZamani);
  clearTimeout(bulutZamani);
  if (pomo.interval) clearInterval(pomo.interval);
  S = null;
  if (bulutId) {
    // Bulut hesabının bu cihazdaki kopyasını sil (veriler bulutta duruyor)
    delete db.users[bulutId];
    try { if (bulutHazir()) await window.AYVEX_BULUT.cikisYap(); } catch (e) {}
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
    S = null;
    await window.AYVEX_BULUT.verimiSil(bulutUid(id));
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
  girisModu("student");
  authCiz();
  // Google'dan yönlendirmeyle dönüldüyse giriş tamamlanana kadar düğmede "Giriş yapılıyor…" göster
  try { if (sessionStorage.getItem("ayvex-giris-yonlendirme") === "1") googleBekliyor(true); } catch (e) {}
  try {
    const m = sessionStorage.getItem("ayvex-giris-mesaji");
    if (m) { girisMesaji(m); sessionStorage.removeItem("ayvex-giris-mesaji"); }
  } catch (e) {}
  // Yerel giriş kapalıyken açık kalmış bir yerel oturumu kapat
  if (!YEREL_GIRIS_AKTIF && db.aktif && !bulutHesabiMi(db.aktif)) {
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
