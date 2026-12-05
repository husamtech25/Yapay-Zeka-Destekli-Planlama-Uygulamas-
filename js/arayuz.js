// ================= SİLME → GERİ AL =================
const SILME_ADI = {
  tasks: "Görev", events: "Etkinlik", courses: "Kayıt", deadlines: "Teslim", jobs: "İş ilanı", skills: "Beceri",
  hedefler: "Hedef", planItems: "Plan işi", toplantilar: "Toplantı", sprintIsleri: "Sprint işi",
  kariyerHedefler: "Kariyer hedefi", yksDenemeleri: "Deneme", projeler: "Proje",
  dersler: "Ders", sinavlar: "Sınav", odevler: "Ödev", basvurular: "Başvuru", kurslar: "Kurs",
};
let geriAlZamani = null;
let geriAlVerisi = null;
// Silinecek kaydın ve bağlantılarının kopyası. "Geri al" sadece bunu geri koyar; böylece
// silmeden sonra yapılan diğer değişiklikler kaybolmaz (eskiden tüm veri geri sarılıyordu).
function silmeYedegi(list, id) {
  const kopya = x => JSON.parse(JSON.stringify(x));
  const yedek = { list, id, pomoBind: S.pomo && S.pomo.bind && S.pomo.bind.id === id ? kopya(S.pomo.bind) : null };
  if (list === "events") {
    for (const gun in S.events) {
      const i = S.events[gun].findIndex(e => e.id === id);
      if (i >= 0) return { ...yedek, gun, index: i, kayit: kopya(S.events[gun][i]) };
    }
    return null;
  }
  const i = (S[list] || []).findIndex(e => e.id === id);
  if (i < 0) return null;
  yedek.index = i;
  yedek.kayit = kopya(S[list][i]);
  if (list === "projeler") {
    yedek.baglar = {};
    ["tasks", "sprintIsleri", "toplantilar"].forEach(l => { yedek.baglar[l] = (S[l] || []).filter(x => x.proje === id).map(x => x.id); });
  }
  return yedek;
}
// Bildirimi göster ve ekranın en üst katmanına al: açık bir pencere (dialog) varken bile onun
// üstünde görünsün (eskiden pencerenin arkasında kalıyordu). popover desteklenmeyen eski
// tarayıcılarda normal sabit konumlu kutu olarak kalır.
function toastAc(t) {
  t.hidden = false;
  if (t.showPopover) {
    try { if (t.matches(":popover-open")) t.hidePopover(); t.showPopover(); } catch (e) {}
  }
}
function toastKapat(t) {
  if (t.hidePopover) { try { if (t.matches(":popover-open")) t.hidePopover(); } catch (e) {} }
  t.hidden = true;
}
function geriAlGoster(mesaj, yedek, kayit) {
  const t = $("toast");
  if (!t || !yedek) return;
  geriAlVerisi = { yedek, hesap: db.aktif };
  const ad = kayit && (kayit.t || kayit.baslik || kayit.ad || kayit.n);
  $("toastMetin").textContent = ad ? `${mesaj}: ${String(ad).slice(0, 40)}` : mesaj;
  if ($("toastGeriAl")) $("toastGeriAl").hidden = false;
  toastAc(t);
  clearTimeout(geriAlZamani);
  geriAlZamani = setTimeout(geriAlKapat, 6000);
}
function geriAlKapat() {
  clearTimeout(geriAlZamani);
  geriAlVerisi = null;
  if ($("toast")) toastKapat($("toast"));
}
// Geri al düğmesi olmadan kısa bilgi mesajı (ör. "Görev eklendi", "Görev adı boş olamaz")
function bilgiGoster(mesaj) {
  const t = $("toast");
  if (!t) return;
  geriAlVerisi = null;
  $("toastMetin").textContent = mesaj;
  if ($("toastGeriAl")) $("toastGeriAl").hidden = true;
  toastAc(t);
  clearTimeout(geriAlZamani);
  // Uzun mesajlar (ör. hata açıklamaları) okunabilsin diye daha uzun kalır
  geriAlZamani = setTimeout(geriAlKapat, Math.min(8000, 3000 + String(mesaj).length * 40));
}
// Bir kaydı siler ve "Geri al" bildirimini gösterir. Tek kayıt silmede onay sorulmaz: yanlışlıkla
// silineni geri almak, her seferinde onay vermekten kolay (görevler zaten böyle çalışıyordu).
function kayitSilGeriAl(list, id) {
  const yedek = silmeYedegi(list, id);
  if (!yedek) return false;
  sil(list, id);
  geriAlGoster(SILME_ADI[list] ? `${SILME_ADI[list]} silindi` : "Silindi", yedek, yedek.kayit);
  return true;
}

// ================= ONAY PENCERESİ =================
// confirm() yerine uygulama içi pencere. confirm() bazı ortamlarda (uygulama içi tarayıcılar,
// kurulu uygulama) engellenip hemen "hayır" döndüğü için silme/sıfırlama sessizce çalışmıyordu.
// Kullanım: if (await onayIste({ baslik, mesaj, onay: "Sil", tehlikeli: true })) { ... }
let onayCoz = null;
function onayIste({ baslik = "Emin misin?", mesaj = "", onay = "Devam et", tehlikeli = false } = {}) {
  const d = $("dlgOnay");
  if (!d) return Promise.resolve(false);
  if (onayCoz) onayCoz(false); // açık kalmış eski bir soru varsa "hayır" say
  $("onayBaslik").textContent = baslik;
  $("onayMesaj").textContent = mesaj;
  $("onayMesaj").hidden = !mesaj;
  const evet = $("onayEvet");
  evet.textContent = onay;
  evet.className = tehlikeli ? "btn-danger" : "btn-primary";
  return new Promise(coz => {
    onayCoz = sonuc => { onayCoz = null; if (d.open) d.close(); coz(sonuc); };
    guvenliAc(d);
    // Tehlikeli işlemde odak "Vazgeç"te: yanlışlıkla Enter'a basmak bir şey silmesin
    setTimeout(() => (tehlikeli ? $("onayIptal") : evet).focus(), 0);
  });
}
document.addEventListener("click", e => {
  if (!onayCoz) return;
  if (e.target.closest("#onayEvet")) { e.preventDefault(); onayCoz(true); }
  else if (e.target.closest("#onayIptal")) { e.preventDefault(); onayCoz(false); }
});
// Esc ile ya da başka bir yolla kapanırsa "hayır"
if ($("dlgOnay")) $("dlgOnay").addEventListener("close", () => { if (onayCoz) onayCoz(false); });

// Boş görev gönderilince tarayıcının kendi uyarısına ek olarak açık bir mesaj göster
document.addEventListener("invalid", e => {
  const f = e.target.closest && e.target.closest('form[data-form="task"], form[data-form="task-quick"]');
  if (f && e.target.name === "t") bilgiGoster("Görev adı boş olamaz.");
}, true);
function geriAl() {
  const g = geriAlVerisi;
  geriAlKapat();
  if (!g || !S || g.hesap !== db.aktif) return;
  const y = g.yedek;
  // Toplu tarih değişikliği (geciken görevleri bugüne al / ertele): eski tarihlere dön
  if (y.tip === "toplu-son") {
    y.eski.forEach(({ id, son }) => { const t = bul("tasks", id); if (t) t.son = son; });
    ciz();
    return;
  }
  const yerine = (dizi, kayit, index) => {
    if (dizi.some(x => x.id === kayit.id)) return; // zaten geri gelmiş
    dizi.splice(Math.min(index, dizi.length), 0, kayit);
  };
  if (y.list === "events") {
    yerine(S.events[y.gun] = S.events[y.gun] || [], y.kayit, y.index);
  } else {
    yerine(S[y.list] = S[y.list] || [], y.kayit, y.index);
    // Silinen projeye bağlı kayıtların bağlantısını geri kur (o arada silinmemişlerse)
    if (y.baglar) Object.entries(y.baglar).forEach(([l, idler]) => (S[l] || []).forEach(x => { if (idler.includes(x.id) && !x.proje) x.proje = y.id; }));
  }
  if (y.pomoBind && S.pomo && !S.pomo.bind) S.pomo.bind = y.pomoBind;
  ciz();
}
document.addEventListener("click", e => { if (e.target.closest("#toastGeriAl")) { e.preventDefault(); geriAl(); } });

// ================= TELEFONDA ARAMA =================
function mobilAramaAc(acik) {
  document.body.classList.toggle("arama-acik", acik);
  const btn = $("mobilAraBtn");
  if (btn) btn.setAttribute("aria-expanded", String(acik));
  if (acik) { setTimeout(() => $("q") && $("q").focus(), 0); return; }
  // Kapatınca aramayı temizle; gizli bir filtre listeleri boş gösterip kafa karıştırmasın
  if ($("q") && $("q").value) { $("q").value = ""; $("q").dispatchEvent(new Event("input")); }
}
document.addEventListener("click", e => {
  if (e.target.closest("#mobilAraBtn")) { e.preventDefault(); mobilAramaAc(!document.body.classList.contains("arama-acik")); }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && document.body.classList.contains("arama-acik") && e.target.id === "q") mobilAramaAc(false);
});

const delBtn = (list, id) =>
  `<button type="button" class="x" data-act="del" data-list="${list}" data-id="${id}" aria-label="Sil"><svg width="14" height="14"><use href="#i-x"/></svg></button>`;
const ad = (list, id, field, text) =>
  `<span data-rename data-list="${list}" data-id="${id}" data-field="${field}" title="Çift tıkla: düzenle">${esc(text)}</span>`;
const gunEvents = k => ((S && S.events[k]) || []).slice().sort((a, b) => a.time.localeCompare(b.time));

// ============ MOBİL MENÜ ============
function mobilMenuAc() {
  const sb = $("sidebar"); const ov = $("mobileOverlay");
  if (sb) sb.classList.add("open");
  if (ov) ov.classList.add("on");
  document.body.style.overflow = "hidden";
}
function mobilMenuKapat() {
  const sb = $("sidebar"); const ov = $("mobileOverlay");
  if (sb) sb.classList.remove("open");
  if (ov) ov.classList.remove("on");
  document.body.style.overflow = "";
}

// ============ GÖRÜNÜM ============
function goView(v) {
  // Var olmayan ya da bu moda ait olmayan bir sayfaya gidilirse ana sayfaya dön
  // (aksi halde tüm görünümler gizlenip ekran boş kalıyor).
  const hedefEl = $("v-" + v);
  const mod = S ? S.mode : "student";
  if (!hedefEl || (mod === "work" && hedefEl.classList.contains("menu-ogrenci")) ||
      (mod !== "work" && hedefEl.classList.contains("menu-is"))) v = "home";
  aktifView = v;
  document.querySelectorAll(".view").forEach(el => el.classList.toggle("on", el.id === "v-" + v));
  document.querySelectorAll(".side-nav [data-view]").forEach(a => a.classList.toggle("active", a.dataset.view === v));
  document.querySelectorAll(".mobile-nav-item").forEach(a => a.classList.toggle("active", a.dataset.view === v));
  document.body.dataset.page = v;
  mobilMenuKapat();
  window.scrollTo({ top: 0 });
}

function modUygula() {
  if (!S) return;
  const m = M();
  document.body.dataset.mode = S.mode || "student";
  const is = S.mode === "work";
  const ur = $("userRole"); if (ur) ur.textContent = ceviri(is ? "mod.calisan" : "mod.ogrenci", null, m.rol);
  const na = $("navAc"); if (na) na.textContent = ceviri(is ? "mod.ac.calisan" : "mod.ac.ogrenci", null, m.ac);
  const at = $("acTitle"); if (at) at.textContent = m.acBaslik;
  const jt = $("jobsTitle"); if (jt) jt.textContent = m.jobs;
  const hs = $("helloSub"); if (hs) hs.textContent = ceviri("mod.altBaslik", null, m.sub);
  document.querySelectorAll("select[name=type]").forEach(s => {
    // Kaydedilen değer Türkçe tür adı (veri), görünen etiket seçili dilde
    s.innerHTML = m.tur.map(t => `<option value="${esc(t)}">${esc(ceviri("tur." + t, null, t))}</option>`).join("");
  });
  // Moda özel öğeler CSS ile gizleniyor (body[data-mode] + .menu-ogrenci / .menu-is)
  const qEl = $("q");
  if (qEl) qEl.placeholder = is ? ceviri("ust.araIs", null, "Ara... (görev, proje, toplantı)") : ceviri("ust.araOgrenci", null, "Ara... (etkinlik, ders, görev)");
}

function avatarUygula() {
  const el = $("avatar");
  if (!el || !S) return;
  const i = (typeof S.avatar === "number") ? S.avatar : 0;
  avatarKutuCiz(el, i, S.avatarResim);
  avatarKutuCiz($("avatarXL"), i, S.avatarResim);
}

function guvenliAc(dlg) {
  if (!dlg) return;
  try { dlg.showModal(); }
  catch (e) { try { dlg.setAttribute("open", ""); } catch (_) {} }
}

function acProfil() {
  if (!S) return;
  const i = (typeof S.avatar === "number") ? S.avatar : 0;
  const pa = $("profileAvatar");
  if (!pa) return;
  profilResimBekleyen = undefined; // bu pencerede resimle ilgili bir değişiklik yok
  avatarKutuCiz(pa, i, S.avatarResim);
  pa.dataset.pending = i;
  profilResimDugmeleri();
  const pn = $("profileName"); if (pn) pn.textContent = S.name;
  const pr = $("profileRole"); if (pr) pr.textContent = M().rol;
  const pni = $("profileNameInput"); if (pni) pni.value = S.name;
  const ag = $("avatarGrid");
  if (ag) ag.innerHTML = AVATARLAR.map((a, idx) =>
    `<button type="button" class="avatar-option ${a.renk} ${idx === i && !S.avatarResim ? "cur" : ""}" data-avatar="${idx}" aria-label="Avatar ${idx + 1}">
      <svg width="24" height="24"><use href="#${a.ikon}"/></svg>
    </button>`
  ).join("");
  guvenliAc($("profileDlg"));
}

// ---- Profil resmi (yükle / Google fotoğrafı / kaldır) ----
// Pencerede seçilen resim "Kaydet"e basılana kadar burada bekler:
// undefined = değişiklik yok, "" = resim kaldırılacak, data URL = yeni resim
let profilResimBekleyen;
const profilResimSimdiki = () => profilResimBekleyen === undefined ? (S && S.avatarResim) || "" : profilResimBekleyen;
function profilResimDugmeleri() {
  const kaldir = $("profilResimKaldir");
  if (kaldir) kaldir.hidden = !profilResimSimdiki();
  const g = $("profilResimGoogle");
  if (g) g.hidden = !googleFotografi();
}
// Açık olan bulut hesabının Google profil fotoğrafı (başka bir hesabın oturumu değil)
function googleFotografi() {
  const k = window.AYVEX_BULUT && window.AYVEX_BULUT.mevcutKullanici && window.AYVEX_BULUT.mevcutKullanici();
  return k && k.foto && bulutHesabiMi(db.aktif) && BULUT_ONEK + k.uid === db.aktif ? k.foto : "";
}
function profilResimGoster(resim, mesaj = "") {
  profilResimBekleyen = resim;
  const pa = $("profileAvatar");
  avatarKutuCiz(pa, +(pa.dataset.pending || 0), resim);
  document.querySelectorAll(".avatar-option").forEach(b => b.classList.toggle("cur", !resim && +b.dataset.avatar === +(pa.dataset.pending || 0)));
  const not = $("profilResimNot");
  if (not) not.textContent = mesaj;
  profilResimDugmeleri();
}
async function profilResimYukle(kaynak) {
  const not = $("profilResimNot");
  if (not) not.textContent = "Resim hazırlanıyor…";
  try {
    profilResimGoster(await resimKucult(kaynak), "Kaydet'e basınca profil resmin olacak.");
  } catch (e) {
    if (not) not.textContent = typeof kaynak === "string"
      ? "Google fotoğrafı alınamadı. Resmi dosya olarak yükleyebilirsin."
      : "Bu dosya okunamadı. JPG, PNG ya da WebP bir resim seç.";
  }
}
document.addEventListener("change", e => {
  if (!e.target || e.target.id !== "profilResimDosya") return;
  const dosya = e.target.files && e.target.files[0];
  e.target.value = ""; // aynı dosya tekrar seçilebilsin
  if (!dosya) return;
  if (!/^image\//.test(dosya.type)) { $("profilResimNot").textContent = "Lütfen bir resim dosyası seç (JPG, PNG, WebP)."; return; }
  if (dosya.size > 20 * 1024 * 1024) { $("profilResimNot").textContent = "Dosya çok büyük (en fazla 20 MB)."; return; }
  profilResimYukle(dosya);
});
document.addEventListener("click", e => {
  if (e.target.closest("#profilResimKaldir")) { e.preventDefault(); profilResimGoster("", "Kaydet'e basınca resim kaldırılacak."); return; }
  if (e.target.closest("#profilResimGoogle")) {
    e.preventDefault();
    const foto = googleFotografi();
    // Google küçük resim verir (=s96-c); daha net olsun diye 320 px iste
    if (foto) profilResimYukle(foto.replace(/=s\d+(-c)?$/, "=s320-c"));
  }
});

// ================= KARŞILAMA VE ROZET =================
function karsilamaMetni() {
  const saat = new Date().getHours();
  if (saat >= 5 && saat < 12) return { metin: "Günaydın", emoji: "☀️" };
  if (saat >= 12 && saat < 17) return { metin: "İyi öğlenler", emoji: "🌤️" };
  if (saat >= 17 && saat < 22) return { metin: "İyi akşamlar", emoji: "🌆" };
  return { metin: "İyi geceler", emoji: "🌙" };
}

function bugunRozet() {
  if (!S) return { emoji: "✨", baslik: "Güzel Bir Gün", desc: "Bugün güzel şeyler yapabilirsin.", stil: "rozet-standart" };
  const saat = new Date().getHours();
  const bugunGorev = (S.tasks || []).filter(t => t.done && gorevBitisGunu(t) === todayKey).length;
  const bugunPomo = (S.pomo && S.pomo.stats && S.pomo.stats[todayKey]) ? S.pomo.stats[todayKey].sayi : 0;
  const bugunDers = bugunDersler().length;
  const bugunPlan = (S.planItems || []).filter(p => +p.gun === bugunGunNo).length;
  const bugunToplanti = (S.toplantilar || []).filter(t => t.tarih === todayKey).length;
  const bugunSinav = (S.sinavlar || []).filter(s => s.tarih === todayKey).length;

  if (saat >= 5 && saat < 8) return { emoji: "🌅", baslik: "Erken Kuş", desc: "Sabahın erken saatlerinde başladın!", stil: "rozet-saat" };
  if (saat >= 22 || saat < 2) return { emoji: "🌙", baslik: "Gece Kuşu", desc: "Gece geç saatlerde çalışıyorsun.", stil: "rozet-saat" };
  if (bugunSinav > 0) return { emoji: "📝", baslik: "Sınav Günü", desc: `Bugün ${bugunSinav} sınavın var!`, stil: "rozet-odul" };
  if (bugunGorev >= 5) return { emoji: "🏆", baslik: "Görev Avcısı", desc: `Bugün ${bugunGorev} görev tamamladın!`, stil: "rozet-odul" };
  if (bugunPomo >= 4) return { emoji: "⚡", baslik: "Süper Odak", desc: `Bugün ${bugunPomo} pomodoro tamamladın!`, stil: "rozet-odul" };
  if (bugunGorev >= 3) return { emoji: "🐝", baslik: "Üretken Arı", desc: `Bugün ${bugunGorev} görev tamamladın.`, stil: "rozet-odul" };
  if (bugunPomo >= 2) return { emoji: "🎯", baslik: "Odaklanmış", desc: `Bugün ${bugunPomo} pomodoro tamamladın.`, stil: "rozet-odul" };
  if (bugunDers >= 3) return { emoji: "📚", baslik: "Kitap Kurdu", desc: `Bugün ${bugunDers} dersin var.`, stil: "rozet-odul" };
  if (bugunPlan >= 1) return { emoji: "📋", baslik: "Planlı", desc: `Bugün ${bugunPlan} planlı işin var.`, stil: "rozet-odul" };
  if (bugunToplanti >= 1) return { emoji: "👥", baslik: "Toplantıcı", desc: `Bugün ${bugunToplanti} toplantın var.`, stil: "rozet-odul" };
  return { emoji: "✨", baslik: "Güzel Bir Gün", desc: "Bugün güzel şeyler yapabilirsin.", stil: "rozet-standart" };
}

function rozetCiz() {
  const el = $("welcomeRozet");
  if (!el) return;
  const r = bugunRozet();
  el.innerHTML = `<div class="rozet-badge ${r.stil}">
    <span class="rozet-emoji">${r.emoji}</span>
    <div class="rozet-body">
      <span class="rozet-title">${r.baslik}</span>
      <span class="rozet-desc">${r.desc}</span>
    </div>
  </div>`;
}

// ================= Bildirimler =================
function bildirimEkle(tip, baslik, mesaj, ozelId) {
  if (!S) return;
  S.notifications = S.notifications || [];
  const benzersizId = ozelId || (tip + "::" + baslik + "::" + mesaj);
  if (S.notifications.some(n => n.uid === benzersizId)) return;
  S.notifications.unshift({
    uid: benzersizId, tip, baslik, mesaj,
    zaman: new Date().toISOString(),
    okundu: false,
  });
  if (S.notifications.length > 50) S.notifications.length = 50;
  kaydet();
  sistemBildirimiGoster(baslik, mesaj, benzersizId);
}

// ================= SİSTEM BİLDİRİMLERİ (telefon / masaüstü) =================
// Kullanıcı Ayarlar'dan açarsa yeni uygulama bildirimleri işletim sistemi bildirimi olarak da
// gösterilir. Not: Sunucu olmadığı için bildirimler uygulama açıkken (arka planda bir sekmede
// ya da kurulu uygulama olarak) üretilir; uygulama tamamen kapalıyken bildirim gelmez.
let swKayit = null;
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").then(k => { swKayit = k; }).catch(e => console.warn("[AYVEX] service worker kaydedilemedi:", e));
  });
}
function sistemBildirimiAcik() {
  try { return "Notification" in window && Notification.permission === "granted" && localStorage.getItem("ayvex-sistem-bildirim") === "acik"; }
  catch (e) { return false; }
}
function sistemBildirimiGoster(baslik, mesaj, etiket) {
  if (!sistemBildirimiAcik()) return;
  const secenek = { body: mesaj || "", tag: etiket, icon: "assets/icon-192.png", badge: "assets/icon-192.png", lang: "tr" };
  try {
    if (swKayit && swKayit.showNotification) swKayit.showNotification(baslik, secenek);
    else new Notification(baslik, secenek);
  } catch (e) {}
}
function sistemBildirimDugmesi() {
  const b = $("sistemBildirimBtn");
  if (!b) return;
  if (!("Notification" in window)) { b.textContent = "🔕 Bu tarayıcı bildirimleri desteklemiyor"; b.disabled = true; return; }
  if (Notification.permission === "denied") { b.textContent = "🔕 Bildirimler tarayıcı ayarlarından engellenmiş"; b.disabled = true; return; }
  b.disabled = false;
  b.textContent = sistemBildirimiAcik() ? "🔔 Cihaz bildirimleri açık (kapatmak için dokun)" : "🔔 Cihaz bildirimlerini aç";
}
document.addEventListener("click", async e => {
  if (!e.target.closest || !e.target.closest("#sistemBildirimBtn")) return;
  if (sistemBildirimiAcik()) {
    try { localStorage.setItem("ayvex-sistem-bildirim", "kapali"); } catch (err) {}
  } else {
    const izin = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (izin === "granted") {
      try { localStorage.setItem("ayvex-sistem-bildirim", "acik"); } catch (err) {}
      sistemBildirimiGoster("Bildirimler açıldı", "Yaklaşan görev, sınav ve toplantılar için haber vereceğiz.", "ayvex-test");
    }
  }
  sistemBildirimDugmesi();
});
// Uygulama uzun süre açık kalırsa (ör. kurulu uygulama) yaklaşan işleri yarım saatte bir yeniden kontrol et
setInterval(() => { if (S) otomatikBildirimler(); }, 30 * 60 * 1000);

function otomatikBildirimler() {
  if (!S) return;
  [todayKey, yarinKey].forEach(gun => {
    const evler = S.events[gun] || [];
    evler.forEach(ev => {
      const zamanMetni = gun === todayKey ? "Bugün" : "Yarın";
      bildirimEkle(gun === todayKey ? "warn" : "info", `${zamanMetni}: ${ev.t}`, `${ev.time} · ${ev.type}`, "ev::" + ev.id + "::" + gun);
    });
  });
  (S.deadlines || []).forEach(d => {
    const fark = gunFarki(d.d);
    if (fark >= 0 && fark <= 3) {
      bildirimEkle(fark === 0 ? "warn" : "info", `Teslim: ${d.t}`, fark === 0 ? "Bugün teslim!" : `${fark} gün kaldı (${gunEtiket(d.d)})`, "dl::" + d.id + "::" + fark);
    }
  });
  const bekleyenSayisi = (S.jobs || []).filter(j => j.st === "Beklemede").length;
  if (bekleyenSayisi > 0) {
    bildirimEkle("purple", "Başvurular", `${bekleyenSayisi} başvurun hâlâ beklemede`, "jobs-beklemede-" + todayKey);
  }
  const bugunSinav = (S.sinavlar || []).filter(s => s.tarih === todayKey || s.tarih === yarinKey);
  bugunSinav.forEach(s => {
    const zamanMetni = s.tarih === todayKey ? "Bugün" : "Yarın";
    bildirimEkle(s.tarih === todayKey ? "warn" : "info", `${zamanMetni}: ${s.ad}`, `${s.tur}${s.saat ? " · " + s.saat : ""}`, "sn::" + s.id + "::" + s.tarih);
  });
  // İş modu: bugünkü/yarınki toplantılar, yaklaşan proje teslimleri, biten sprint
  (S.toplantilar || []).filter(t => t.tarih === todayKey || t.tarih === yarinKey).forEach(t => {
    const bugunMu = t.tarih === todayKey;
    bildirimEkle(bugunMu ? "warn" : "info", `${bugunMu ? "Bugün" : "Yarın"} toplantı: ${t.baslik}`, `${t.saat || ""}${t.sure ? " · " + t.sure + " dk" : ""}`, "tp::" + t.id + "::" + t.tarih + t.saat);
  });
  (S.projeler || []).filter(p => p.durum !== "tamam" && p.bitis).forEach(p => {
    const f = gunFarki(p.bitis);
    if (f >= 0 && f <= 3) bildirimEkle(f === 0 ? "warn" : "info", `Proje teslimi: ${p.ad}`, f === 0 ? "Bugün teslim!" : `${f} gün kaldı (${gunEtiket(p.bitis)})`, "pj::" + p.id + "::" + f);
    else if (f < 0) bildirimEkle("warn", `Gecikmiş proje: ${p.ad}`, `Teslim tarihi ${gunEtiket(p.bitis)} idi`, "pjg::" + p.id + "::" + todayKey);
  });
  if (S.mode === "work" && S.sprint && gunFarki(S.sprint.bit) <= 1 && gunFarki(S.sprint.bit) >= 0) {
    bildirimEkle("purple", `${S.sprint.ad} bitiyor`, gunFarki(S.sprint.bit) === 0 ? "Sprint bugün bitiyor" : "Sprint yarın bitiyor", "sp::" + S.sprint.ad + "::" + S.sprint.bit);
  }
  (S.tasks || []).filter(t => !t.done && t.son).forEach(t => {
    const f = gunFarki(t.son);
    if (f === 0 || f === 1) bildirimEkle(f === 0 ? "warn" : "info", `${f === 0 ? "Bugün" : "Yarın"} son gün: ${t.t}`, "Görev", "gs::" + t.id + "::" + t.son);
    else if (f < 0) bildirimEkle("warn", `Gecikmiş görev: ${t.t}`, `Son tarih ${gunEtiket(t.son)} idi`, "gsg::" + t.id + "::" + todayKey);
  });
  const bugunOdev = (S.odevler || []).filter(o => !o.done && (o.tarih === todayKey || o.tarih === yarinKey));
  bugunOdev.forEach(o => {
    const zamanMetni = o.tarih === todayKey ? "Bugün" : "Yarın";
    bildirimEkle(o.tarih === todayKey ? "warn" : "info", `${zamanMetni} ödev: ${o.ad}`, `${o.ders || ""} teslim`, "od::" + o.id + "::" + o.tarih);
  });
}

function okunmamisSayisi() {
  if (!S || !S.notifications) return 0;
  return S.notifications.filter(n => !n.okundu).length;
}

function bildirimCiz() {
  if (!S) return;
  const list = $("notifList");
  if (!list) return;
  const items = (S.notifications || []).slice(0, 30);
  list.innerHTML = items.length
    ? items.map(n => {
        const zaman = new Date(n.zaman);
        const saat = `${pad(zaman.getHours())}:${pad(zaman.getMinutes())}`;
        const ikonMap = { warn: "#i-bell", info: "#i-clock", success: "#i-check", purple: "#i-target" };
        return `<div class="notif-item ${n.okundu ? "read" : "unread"}">
          <span class="notif-dot"></span>
          <div class="notif-icon ${BILDIRIM_TIPLERI.includes(n.tip) ? n.tip : "info"}"><svg width="16" height="16"><use href="${ikonMap[n.tip] || "#i-bell"}"/></svg></div>
          <div class="notif-body">
            <div class="notif-title">${esc(n.baslik)}</div>
            <div class="notif-meta">${esc(n.mesaj)} · ${saat}</div>
          </div>
        </div>`;
      }).join("")
    : "";
}

function bildirimRozetiGuncelle() {
  const sayi = okunmamisSayisi();
  const bell = $("bell");
  // Okunmamış yoksa rozeti gizle; çok sayıda bildirimde "9+" göster
  if (bell) { bell.textContent = sayi > 9 ? "9+" : sayi; bell.hidden = sayi === 0; }
  const bellBtn = $("bellBtn");
  if (bellBtn) bellBtn.classList.toggle("has-new", sayi > 0);
}

function panelAc() {
  const panel = $("notifPanel");
  if (!panel || !S) return;
  otomatikBildirimler();
  (S.notifications || []).forEach(n => n.okundu = true);
  bildirimCiz();
  bildirimRozetiGuncelle();
  panel.classList.add("on");
  panel.setAttribute("aria-hidden", "false");
  kaydet();
}

function panelKapat() {
  const panel = $("notifPanel");
  if (!panel) return;
  panel.classList.remove("on");
  panel.setAttribute("aria-hidden", "true");
}

function gunListesi(el, k) {
  if (!el || !S) return;
  const l = gunEvents(k).filter(e => eslesir(e.t));
  el.innerHTML = l.length
    ? l.map(e =>
        `<li><span>${esc(e.time)}</span><div class="ev ${sinif[e.type] || "event"}">${ad("events", e.id, "t", e.t)}${delBtn("events", e.id)}<small>${esc(e.type)}</small></div></li>`
      ).join("")
    : `<li class="empty">Kayıt yok. + butonuyla ekleyebilirsin.</li>`;
}

// ================= KISAYOLLAR =================
function kisayolCiz() {
  const el = $("kisayolGrid");
  if (!el || !S) return;
  let items = [];
  if (S.mode === "student") {
    items = [
      { view: "ders",  ikon: "#i-graduation",   label: "Ders Programı" },
      { view: "ac",    ikon: "#i-book-open",    label: "Akademik" },
      { view: "tasks", ikon: "#i-check-circle", label: "Görevler" },
      { view: "cal",   ikon: "#i-calendar",     label: "Takvim" },
    ];
  } else {
    items = [
      { view: "proje",    ikon: "#i-briefcase",    label: "Projeler" },
      { view: "sprint",   ikon: "#i-zap",          label: "Sprint" },
      { view: "toplanti", ikon: "#i-users",        label: "Toplantılar" },
      { view: "tasks",    ikon: "#i-check-circle", label: "Görevler" },
    ];
  }
  el.innerHTML = items.map(it =>
    `<button type="button" class="kısayol" data-view="${it.view}">
      <svg width="28" height="28"><use href="${it.ikon}"/></svg>
      <span>${it.label}</span>
    </button>`
  ).join("");
}

