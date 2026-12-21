// ================= BULUT (Google hesabı) =================
// Google ile giriş yapan hesaplar db.users içinde "g:<uid>" anahtarıyla tutulur;
// localStorage'daki kopya önbellektir, asıl kayıt Firestore'dadır (bulut.js).
// Yerel (kullanıcı adı + şifre) hesaplar: veriler tarayıcıda şifrelenmeden durduğu için
// gerçek bir koruma sağlamıyor. Güvenli bir yöntemle değiştirilene kadar kapalı.
// Kapalıyken eski yerel hesaplar silinmez: Google ile ilk girişte buluta aktarılabilir
// ya da giriş ekranından şifreyle yedekleri indirilebilir.
const YEREL_GIRIS_AKTIF = false;
const girisMesaji = t => { if ($("authMsgUst")) $("authMsgUst").textContent = t; };

const BULUT_ONEK = "g:";
const bulutHesabiMi = id => typeof id === "string" && id.startsWith(BULUT_ONEK);
const bulutUid = id => id.slice(BULUT_ONEK.length);
const DEMO_ID = "demo";
const demoHesabiMi = id => id === DEMO_ID;
const bulutHazir = () => !!window.AYVEX_BULUT;
let bulutZamani = null;
// Buluttaki verinin bu cihazın bildiği son hali (JSON metni). Sayfa yeni açıldığında null:
// buluttan ilk veri gelene kadar buluttaki durumu bilmiyoruz.
let sonBulutVerisi = null;

// Ham sunucu değeri işlem sırasında karşılaştırılır. Onarılmış taban birleştirmede kullanılır.
let sunucuMetni = null;
let yazim = null;
let kayitHatasi = "";
let bekleyenUzak = null;

function metinOzeti(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + ":" + s.length;
}
function senkronIsaretle(veri) {
  const h = db.users[db.aktif];
  if (h) {
    h.senkronOzet = metinOzeti(veri);
    h.senkronTaban = JSON.parse(veri);
    dbYaz();
  }
}
// Bu cihazda buluta henüz gönderilmemiş GERÇEK bir değişiklik var mı? (Sadece ekranın yeniden
// çizilmesi ya da kaydet() çağrılması değişiklik sayılmaz.) Buluttaki durum henüz bilinmiyorsa
// (sayfa yeni açıldı) son başarılı senkronda saklanan özetle karşılaştırılır; özet yoksa
// (eski sürümden kalan hesap) değişiklik olabileceği varsayılır.
function yerelDegisiklikVar() {
  if (!S) return false;
  const veri = JSON.stringify(S);
  if (sonBulutVerisi !== null) return veri !== sonBulutVerisi;
  const h = db.users[db.aktif];
  return !h || !h.senkronOzet || h.senkronOzet !== metinOzeti(veri);
}

// Bu cihazın bu sürümdeki İLK senkronu (hesapta senkronOzet yok): yerel kopyada başka cihaza hiç
// gitmemiş kayıtlar olabilir (eski sürümdeki hata yüzünden). Kaybolmasınlar diye buluttaki veriye,
// bulutta olmayan yerel kayıtlar kimliğe göre eklenir; diğer alanlarda bulut geçerlidir.
function ilkSenkronBirlestir(yerel, uzak) {
  if (!yerel || !uzak) return uzak;
  DIZI.forEach(k => {
    if (!Array.isArray(uzak[k]) || !Array.isArray(yerel[k])) return;
    const var_ = new Set(uzak[k].map(x => x && x.id).filter(Boolean));
    yerel[k].forEach(x => { if (x && x.id && !var_.has(x.id)) uzak[k].push(x); });
  });
  if (yerel.events && uzak.events) {
    Object.entries(yerel.events).forEach(([gun, liste]) => {
      if (!Array.isArray(liste)) return;
      const hedef = uzak.events[gun] = Array.isArray(uzak.events[gun]) ? uzak.events[gun] : [];
      const var_ = new Set(hedef.map(e => e && e.id));
      liste.forEach(e => { if (e && e.id && !var_.has(e.id)) hedef.push(e); });
    });
  }
  return uzak;
}

// Ortak tabana göre sadece değişen alanları uygula. Aynı alan çakışırsa
// yerel değer öncelikli. Bir cihazın kaldırdığı paylaşımı geri açma.
function degisiklikleriBirlestir(taban, yerel, uzak) {
  const ayni = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (ayni(yerel, taban)) return uzak;
  if (ayni(uzak, taban) || ayni(yerel, uzak)) return yerel;
  if (Array.isArray(yerel) && Array.isArray(uzak) && Array.isArray(taban ?? [])) {
    const kimlik = x => x?.id || x?.uid;
    const dizin = liste => new Map(liste.map(x => [kimlik(x), x]));
    const once = dizin(taban || []), burasi = dizin(yerel), orasi = dizin(uzak);
    if ([once, burasi, orasi].some(m => m.has(undefined))) return yerel;
    const sonuc = [];
    for (const id of new Set([...orasi.keys(), ...burasi.keys()])) {
      if (once.has(id) && (!burasi.has(id) || !orasi.has(id))) continue;
      const kayit = degisiklikleriBirlestir(once.get(id), burasi.get(id), orasi.get(id));
      if (kayit) sonuc.push(kayit);
    }
    return sonuc;
  }
  const nesne = x => x && typeof x === "object" && !Array.isArray(x);
  if (nesne(yerel) && nesne(uzak) && (taban === undefined || nesne(taban))) {
    const sonuc = {};
    for (const k of new Set([...Object.keys(uzak), ...Object.keys(yerel)])) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      const deger = degisiklikleriBirlestir(taban?.[k], yerel[k], uzak[k]);
      if (deger !== undefined) sonuc[k] = deger;
    }
    return sonuc;
  }
  return yerel;
}

function bulutKaydetPlanla() {
  if (!S || !bulutHesabiMi(db.aktif)) return;
  clearTimeout(bulutZamani);
  bulutZamani = setTimeout(bulutKaydetHemen, 1500);
  bulutDurumCiz();
}
async function bulutKaydetHemen() {
  clearTimeout(bulutZamani);
  bulutZamani = null;
  if (!S || !bulutHesabiMi(db.aktif) || !bulutHazir()) return;
  if (yazim) return yazim;
  const veri = JSON.stringify(S);
  if (veri === sonBulutVerisi) kayitHatasi = "";
  if (veri === sonBulutVerisi || sonBulutVerisi === null) {
    bulutDurumCiz();
    return;
  }
  const hesap = db.aktif, h = db.users[hesap];
  kayitHatasi = "";
  if (kaydetZamani || yerelKayitHatasi) dbYaz();
  const islem = async () => {
    try {
      const sonuc = await window.AYVEX_BULUT.kaydet(bulutUid(hesap), {
        veri, ad: S.name, tur: S.mode, beklenen: sunucuMetni
      });
      if (!S || db.users[db.aktif] !== h) return;
      if (sonuc?.cakisma) {
        bekleyenUzak = sonuc.cakisma;
        return;
      }
      sunucuMetni = sonBulutVerisi = veri;
      h.guncel = Date.now();
      senkronIsaretle(veri);
      if (JSON.stringify(S) === veri) paylasimlariGuncelle();
    } catch (e) {
      kayitHatasi = ceviri("m.kayit_hatasi", null, "Buluta kaydedilemedi. Bağlantını kontrol edip tekrar dene.");
    }
  };
  yazim = islem();
  bulutDurumCiz();
  await yazim;
  yazim = null;
  if (!S || db.users[db.aktif] !== h) return;
  const uzak = bekleyenUzak;
  bekleyenUzak = null;
  if (uzak && uzak !== sunucuMetni) uzakVeriyiUygula(uzak);
  if (yerelDegisiklikVar() && (!kayitHatasi || JSON.stringify(S) !== veri)) bulutKaydetPlanla();
  bulutDurumCiz();
}
window.addEventListener("online", bulutKaydetPlanla);

// ================= PROJE PAYLAŞIMI (salt okunur bağlantı) =================
// Paylaşılan projenin özeti ayrı bir Firestore belgesine yazılır; hesabın geri kalanı paylaşılmaz.
const sonPaylasim = {}; // paylasimId → son yazılan JSON (değişmediyse tekrar yazma)
function projePaylasimVerisi(p, grup) {
  if (!grup) grup = projeKayitlariniGrupla(true)(p.id);
  const il = projeIlerleme(p, grup);
  return JSON.stringify({
    ad: p.ad, durum: p.durum, oncelik: p.oncelik, bas: p.bas || "", bitis: p.bitis || "", ekip: p.ekip || "",
    ilerleme: il.yuzde,
    gorevler: grup.gorevler.map(t => ({ t: t.t, done: !!t.done, son: t.son || "", p: gorevOncelik(t.p) })),
    isler: grup.isler.filter(s => !s.arsiv).map(s => ({ baslik: s.baslik, durum: s.durum, puan: s.puan })),
    toplantilar: grup.toplantilar.map(t => ({ baslik: t.baslik, tarih: t.tarih, saat: t.saat })),
  });
}
function paylasimLinki(id) { return `${location.origin}${location.pathname}?paylasim=${encodeURIComponent(id)}`; }
async function projePaylas(p) {
  const veri = projePaylasimVerisi(p);
  await window.AYVEX_BULUT.paylasimYaz(p.paylasimId, { baslik: p.ad, veri });
  sonPaylasim[p.paylasimId] = veri;
}
function aktifPaylasimIdleri() {
  return S && Array.isArray(S.projeler) ? S.projeler.map(p => p && p.paylasimId).filter(Boolean) : [];
}
function paylasimlariGuncelle() {
  if (!S || !bulutHesabiMi(db.aktif) || !window.AYVEX_BULUT || !window.AYVEX_BULUT.paylasimYaz) return;
  const paylasilan = S.projeler.filter(p => p.paylasimId);
  if (!paylasilan.length) return;
  const grup = projeKayitlariniGrupla(true);
  paylasilan.forEach(p => {
    const veri = projePaylasimVerisi(p, grup(p.id));
    if (sonPaylasim[p.paylasimId] === veri) return;
    const id = p.paylasimId;
    window.AYVEX_BULUT.paylasimYaz(id, { baslik: p.ad, veri }, true)
      .then(() => { sonPaylasim[id] = veri; })
      .catch(() => bilgiGoster(ceviri("m.paylasim_hata", null, "Paylaşım güncellenemedi. Bağlantıyı kontrol et.")));
  });
}
function paylasimKutusu(p) {
  const kutu = $("paylasimKutu");
  if (!kutu) return;
  kutu.hidden = !(p && p.paylasimId);
  if (p && p.paylasimId) $("paylasimLink").value = paylasimLinki(p.paylasimId);
}
function dlgProjesi() {
  const idEl = $("dlgProje") && $("dlgProje").querySelector("[name=id]");
  return idEl && idEl.value ? bul("projeler", idEl.value) : null;
}
document.addEventListener("click", async e => {
  const t = e.target.closest && e.target.closest("#paylasProje, #paylasimKopyala, #paylasimDurdur");
  if (!t || !S) return;
  e.preventDefault();
  const p = dlgProjesi();
  if (!p) return;
  if (t.id === "paylasimKopyala") {
    const link = $("paylasimLink").value;
    try { await navigator.clipboard.writeText(link); bilgiGoster(ceviri("m.baglanti_kopyalandi", null, "Bağlantı kopyalandı.")); }
    catch (err) { $("paylasimLink").select(); bilgiGoster(ceviri("m.baglantiyi_sectim_kopyalayabilirsin", null, "Bağlantıyı seçtim, kopyalayabilirsin.")); }
    return;
  }
  if (!bulutHesabiMi(db.aktif) || !window.AYVEX_BULUT) { bilgiGoster(ceviri("m.paylasim_icin_google_ya_da_e_posta_h", null, "Paylaşım için Google ya da e-posta hesabıyla giriş yapmalısın.")); return; }
  t.disabled = true;
  try {
    if (t.id === "paylasProje") {
      if (p.paylasimId) { paylasimKutusu(p); return; }
      const id = window.AYVEX_BULUT.paylasimIdUret();
      await projePaylas({ ...p, paylasimId: id });
      if (!S || bul("projeler", p.id) !== p) {
        await window.AYVEX_BULUT.paylasimSil(id);
        return;
      }
      p.paylasimId = id;
      kaydet();
      paylasimKutusu(p);
      bilgiGoster(ceviri("m.paylasim_baglantisi_hazir", null, "Paylaşım bağlantısı hazır."));
    } else {
      await window.AYVEX_BULUT.paylasimSil(p.paylasimId);
      delete sonPaylasim[p.paylasimId];
      delete p.paylasimId;
      kaydet();
      paylasimKutusu(null);
      bilgiGoster(ceviri("m.paylasim_durduruldu", null, "Paylaşım durduruldu; bağlantı artık açılmaz."));
    }
  } catch (err) {
    console.error("[AYVEX] paylaşım hatası:", err);
    bilgiGoster(err && err.code === "permission-denied" ? ceviri("m.paylasim_izni_yok_firestore_kurallar", null, "Paylaşım izni yok (Firestore kuralları güncel değil olabilir).") : ceviri("m.paylasim_yapilamadi_tekrar_dene", null, "Paylaşım yapılamadı, tekrar dene."));
  } finally { t.disabled = false; }
});
if ($("dlgProje")) $("dlgProje").addEventListener("close", () => paylasimKutusu(null));

// ---- Paylaşılan projeyi görüntüleme (?paylasim=…) ----
const PAYLASIM_ID = (() => { try { return new URLSearchParams(location.search).get("paylasim"); } catch (e) { return null; } })();
async function paylasimSayfasiAc(id) {
  document.body.setAttribute("data-paylasim", "true");
  if ($("auth")) $("auth").hidden = true;
  const sayfa = $("paylasimSayfa"), el = $("paylasimIcerik");
  sayfa.hidden = false;
  el.innerHTML = `<p class="paylasim-yukleniyor">${ceviri("m.yukleniyor", null, "Yükleniyor…")}</p>`;
  const bulut = () => new Promise(r => window.AYVEX_BULUT ? r() : addEventListener("ayvex-bulut-hazir", r, { once: true }));
  try {
    await bulut();
    const kayit = await window.AYVEX_BULUT.paylasimOku(id);
    if (!kayit) { el.innerHTML = `<h1>${ceviri("m.baglanti_bulunamadi", null, "Bağlantı bulunamadı")}</h1><p>${ceviri("m.bu_paylasim_kaldirilmis_ya_da_baglan", null, "Bu paylaşım kaldırılmış ya da bağlantı hatalı olabilir.")}</p>`; return; }
    const p = JSON.parse(kayit.veri);
    // Paylaşım verisini başkası yazdı: listeler dizi, tarihler gerçek tarih olmalı (aksi halde boş)
    ["gorevler", "isler", "toplantilar"].forEach(k => {
      p[k] = Array.isArray(p[k]) ? p[k].filter(x => x && typeof x === "object") : [];
    });
    if (!tarihGecerli(p.bitis)) p.bitis = "";
    p.gorevler.forEach(g => { if (!tarihGecerli(g.son)) g.son = ""; });
    p.toplantilar.forEach(t => { if (!tarihGecerli(t.tarih)) t.tarih = ""; });
    document.title = `${p.ad} — AYVEX`;
    const kalan = p.bitis ? gunFarki(p.bitis) : NaN;
    const teslim = !p.bitis ? ceviri("m.teslim_tarihi_yok", null, "Teslim tarihi yok") : p.durum === "tamam" ? `${ceviri("m.teslim_4", null, "Teslim:")} ${gunEtiket(p.bitis)}`
      : kalan < 0 ? `${-kalan} ${ceviri("m.gun_gecikti_2", null, "gün gecikti (")}${gunEtiket(p.bitis)})` : kalan === 0 ? ceviri("m.bugun_teslim", null, "Bugün teslim") : `${kalan} ${ceviri("m.gun_kaldi_3", null, "gün kaldı (")}${gunEtiket(p.bitis)})`;
    const liste = (dizi, satir, bos) => dizi.length ? `<ul>${dizi.map(satir).join("")}</ul>` : `<p class="paylasim-bos">${bos}</p>`;
    const ISDURUM = { todo: ceviri("m.yapilacak", null, "Yapılacak"), doing: ceviri("m.devam_ediyor", null, "Devam ediyor"), done: ceviri("m.bitti", null, "Bitti") };
    el.innerHTML = `
      <div class="paylasim-ust">
        <span class="proje-durum">${esc(PROJE_DURUM[p.durum] || ceviri("m.aktif", null, "Aktif"))}</span>
        <span class="task-pri-badge pri-${ONCELIK[p.oncelik] ? p.oncelik : "mid"}">${ONCELIK[p.oncelik] || ceviri("m.orta", null, "Orta")}</span>
      </div>
      <h1>${esc(p.ad)}</h1>
      ${p.ekip ? `<p class="paylasim-ekip">👥 ${esc(p.ekip)}</p>` : ""}
      <div class="paylasim-ilerleme"><div class="kurs-bar"><span style="width:${+p.ilerleme || 0}%"></span></div><b>%${+p.ilerleme || 0}</b></div>
      <p class="paylasim-teslim">⏰ ${teslim}</p>
      <h2>${ceviri("m.gorevler", null, "Görevler")}</h2>
      ${liste(p.gorevler || [], g => `<li class="${g.done ? "bitti" : ""}"><span>${g.done ? "✅" : "⬜"}</span> ${esc(g.t)}${g.son ? ` <small>${gunEtiket(g.son)}</small>` : ""}</li>`, ceviri("m.bu_projeye_bagli_gorev_yok", null, "Bu projeye bağlı görev yok."))}
      ${(p.isler || []).length ? `<h2>${ceviri("m.sprint_isleri", null, "Sprint işleri")}</h2>${liste(p.isler, s => `<li><span>${s.durum === "done" ? "✅" : s.durum === "doing" ? "🔄" : "⬜"}</span> ${esc(s.baslik)} <small>${ISDURUM[s.durum] || ""}</small></li>`, "")}` : ""}
      ${(p.toplantilar || []).length ? `<h2>${ceviri("m.toplantilar", null, "Toplantılar")}</h2>${liste(p.toplantilar, t => `<li><span>👥</span> ${esc(t.baslik)} <small>${gunEtiket(t.tarih)}${t.saat ? " · " + esc(t.saat) : ""}</small></li>`, "")}` : ""}
      ${kayit.guncelleme ? `<p class="paylasim-guncel">${ceviri("m.son_guncelleme", null, "Son güncelleme:")} ${kayit.guncelleme.toLocaleString(DIL_YEREL)}</p>` : ""}`;
  } catch (err) {
    console.error("[AYVEX] paylaşım okunamadı:", err);
    el.innerHTML = `<h1>${ceviri("m.acilamadi", null, "Açılamadı")}</h1><p>${ceviri("m.paylasim_yuklenemedi_internet_baglan", null, "Paylaşım yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.")}</p>`;
  }
}

let bulutDurumu = {};
function bulutDurumCiz() {
  const el = $("bulutDurum");
  if (!el) return;
  const bulutta = bulutHesabiMi(db.aktif);
  el.hidden = !bulutta;
  if (!bulutta) return;
  const d = { ...bulutDurumu, hata: kayitHatasi || bulutDurumu.hata,
    bekleyen: yazim || bulutZamani || bulutDurumu.bekleyen || (sonBulutVerisi !== null && yerelDegisiklikVar()) };
  el.className = "bulut-durum" + (d.hata ? " hata" : d.bekleyen ? " bekliyor" : " tamam");
  el.textContent = d.hata ? `⚠️ ${d.hata}`
    : d.cevrimdisi ? ceviri("m.cevrimdisi_degisiklikler_baglanti_ge", null, "📴 Çevrimdışı: değişiklikler bağlantı gelince gönderilecek")
    : sonBulutVerisi === null ? ceviri("m.bulutla_esitleniyor", null, "⏳ Bulutla eşitleniyor…")
    : d.bekleyen ? ceviri("m.buluta_kaydediliyor", null, "⏳ Buluta kaydediliyor…")
    : ceviri("m.tum_degisiklikler_buluta_kaydedildi", null, "☁️ Tüm değişiklikler buluta kaydedildi");
}

// Uzak veriyi (başka cihazdan gelen) mevcut hesaba uygula
function uzakVeriyiUygula(veriMetni) {
  if (!bulutHesabiMi(db.aktif)) return;
  if (yazim) {
    if (veriMetni !== sunucuMetni) bekleyenUzak = veriMetni;
    return;
  }
  if (veriMetni === sunucuMetni && sonBulutVerisi !== null) {
    if (yerelDegisiklikVar()) bulutKaydetPlanla();
    return;
  }
  let v;
  try { v = JSON.parse(veriMetni); } catch (e) { return; }
  const h = db.users[db.aktif];
  v = veriOnar(v, h.tur, h.ad);
  if (!gecerli(v)) return;
  const birlestir = S && yerelDegisiklikVar();
  clearTimeout(bulutZamani);
  bulutZamani = null;
  const bulutHali = JSON.stringify(v);
  if (birlestir) {
    const taban = h.senkronTaban || (sonBulutVerisi ? JSON.parse(sonBulutVerisi) : null);
    const sonuc = taban ? degisiklikleriBirlestir(taban, S, v) : ilkSenkronBirlestir(S, v);
    v = veriOnar(sonuc, h.tur, h.ad);
  }
  if (S && kaldirilacakKayitSayisi(S, v) > 0) otomatikYedekAl("senkron", S);
  const eskiSure = pomoSure(pomo.mod);
  h.data = S = v;
  h.tur = v.mode;
  sunucuMetni = veriMetni;
  sonBulutVerisi = bulutHali;
  senkronIsaretle(bulutHali);
  if (eskiSure !== pomoSure(pomo.mod)) pomoAyarlaraGoreSifirla();
  modUygula();
  gorunumSec(aktifView);
  otomatikBildirimler();
  ciz();
  if (yerelDegisiklikVar()) bulutKaydetPlanla();
}

// Google girişinden sonra hesabı aç (gerekirse yerel veriyi aktarma seçeneği sun)
// Google ya da e-posta girişinden sonra hesabı aç. E-posta hesabı doğrulanmadıysa
// uygulamaya girilmez, doğrulama ekranı gösterilir (Firestore kuralları da bunu zorunlu kılar).
let oturumAciliyor = false; // aynı anda iki akış (ör. form + onAuthStateChanged) hesabı açmasın
// "Google ile devam et" düğmesinde bekleme durumu: Google penceresi ve veri yüklenirken
// kullanıcı bir şeylerin olduğunu görsün (eskiden 2–3 sn hiçbir şey olmuyormuş gibi duruyordu).
function googleBekliyor(acik) {
  const b = $("googleGiris");
  if (!b) return;
  const yazi = b.querySelector("span");
  if (yazi && !b.dataset.metin) b.dataset.metin = yazi.textContent;
  b.disabled = acik;
  b.classList.toggle("bekliyor", acik);
  b.setAttribute("aria-busy", String(acik));
  if (yazi) yazi.textContent = acik ? ceviri("m.giris_yapiliyor", null, "Giriş yapılıyor…") : b.dataset.metin;
  if (!acik) { try { sessionStorage.removeItem("ayvex-giris-yonlendirme"); } catch (e) {} }
}
async function googleOturumAc(sonuc) {
  if (!sonuc || !sonuc.kullanici || oturumAciliyor || S) return;
  oturumAciliyor = true;
  googleBekliyor(true);
  try { await oturumAcIc(sonuc); } finally { oturumAciliyor = false; googleBekliyor(false); }
}
async function oturumAcIc(sonuc) {
  const { kullanici, uzak } = sonuc;
  if (kullanici.saglayici === "password" && !kullanici.dogrulandi) { dogrulamaEkrani(kullanici); return; }
  dogrulamaEkrani(null);
  const id = BULUT_ONEK + kullanici.uid;
  const msg = girisMesaji;

  let veri;
  if (uzak && typeof uzak.veri === "string") {
    try { veri = JSON.parse(uzak.veri); } catch (e) { veri = null; }
    veri = veriOnar(veri, uzak.tur, uzak.ad || kullanici.ad);
    if (!gecerli(veri)) { msg(ceviri("m.buluttaki_veri_okunamadi_yedekten_ge", null, "Buluttaki veri okunamadı. Yedekten geri yükleyebilirsin.")); veri = yeniVeri(uzak.tur || "student", kullanici.ad); }
    sunucuMetni = uzak.veri;
  } else {
    // İlk giriş: bu cihazdaki yerel hesaplardan biri aktarılabilir ya da sıfırdan başlanır.
    // E-posta ile kayıtta mod zaten seçildiyse ve aktarılacak yerel hesap yoksa tekrar sorulmaz.
    let kayitTuru = null;
    try { kayitTuru = localStorage.getItem("ayvex-kayit-tur:" + kullanici.uid); } catch (e) {}
    const yerelVar = Object.keys(db.users).some(k => !bulutHesabiMi(k) && !demoHesabiMi(k));
    const secim = MODLAR[kayitTuru] && !yerelVar ? { tur: kayitTuru } : await aktarmaSec(kullanici);
    try { localStorage.removeItem("ayvex-kayit-tur:" + kullanici.uid); } catch (e) {}
    if (!secim) { await window.AYVEX_BULUT.cikisYap(); msg(ceviri("m.giris_iptal_edildi", null, "Giriş iptal edildi.")); return; }
    if (secim.yerelId) {
      veri = veriOnar(JSON.parse(JSON.stringify(db.users[secim.yerelId].data)), db.users[secim.yerelId].tur, db.users[secim.yerelId].ad);
    } else {
      veri = yeniVeri(secim.tur, kullanici.ad || "Kullanıcı");
    }
    sunucuMetni = null; sonBulutVerisi = ""; // bulut boş olduğu biliniyor: ilk kayıt hemen gönderilsin
  }
  db.users[id] = { ad: kullanici.ad || veri.name, email: kullanici.email, saglayici: kullanici.saglayici, tur: veri.mode, bulut: true, data: veri };
  db.aktif = id;
  // Buluttan okunan veri bu cihazın bildiği son bulut durumu (onarılmış haliyle)
  if (uzak && typeof uzak.veri === "string") {
    sonBulutVerisi = JSON.stringify(veri);
    senkronIsaretle(sonBulutVerisi);
  } else dbYaz();
  msg("");
  basla();
  bulutKaydetHemen();
  window.AYVEX_BULUT.dinle(kullanici.uid);
}

// İlk Google girişinde: yerel hesaplardan birini aktar ya da mod seçip yeni başla
function aktarmaSec(kullanici) {
  return new Promise(coz => {
    const dlg = $("dlgAktar");
    const yereller = Object.keys(db.users).filter(k => !bulutHesabiMi(k) && !demoHesabiMi(k));
    $("aktarAciklama").textContent = yereller.length
      ? ceviri("m.ilk_giris_yerel", { email: kullanici.email }, "{email} hesabıyla ilk kez giriş yapıyorsun. Bu cihazdaki yerel hesabını buluta aktarabilir ya da sıfırdan başlayabilirsin. Yerel hesabın silinmez.")
      : ceviri("m.ilk_giris_mod", { email: kullanici.email }, "{email} hesabıyla ilk kez giriş yapıyorsun. Hangi modda başlamak istersin?");
    $("aktarListe").innerHTML =
      yereller.map(k => `<button type="button" class="aktar-btn" data-aktar-yerel="${esc(k)}">
          <b>${esc(db.users[k].ad)}</b><small>${db.users[k].tur === "work" ? ceviri("m.calisan", null, "Çalışan") : ceviri("m.ogrenci", null, "Öğrenci")} ${ceviri("m.yerel_hesabi_aktar", null, "· yerel hesabı aktar")}</small></button>`).join("") +
      `<button type="button" class="aktar-btn yeni" data-aktar-yeni="student"><b>${ceviri("m.ogrenci_olarak_yeni_basla", null, "Öğrenci olarak yeni başla")}</b><small>${ceviri("m.dersler_sinavlar_kariyer", null, "Dersler, sınavlar, kariyer")}</small></button>
       <button type="button" class="aktar-btn yeni" data-aktar-yeni="work"><b>${ceviri("m.calisan_olarak_yeni_basla", null, "Çalışan olarak yeni başla")}</b><small>${ceviri("m.projeler_sprint_toplantilar", null, "Projeler, sprint, toplantılar")}</small></button>`;
    const bitir = deger => {
      dlg.removeEventListener("click", tikla);
      dlg.removeEventListener("cancel", iptal);
      if (dlg.open) dlg.close();
      coz(deger);
    };
    const tikla = e => {
      const y = e.target.closest("[data-aktar-yerel]");
      const n = e.target.closest("[data-aktar-yeni]");
      if (y) bitir({ yerelId: y.dataset.aktarYerel });
      else if (n) bitir({ tur: n.dataset.aktarYeni });
      else if (e.target.closest("[data-aktar-iptal]")) bitir(null);
    };
    const iptal = e => { e.preventDefault(); bitir(null); };
    dlg.addEventListener("click", tikla);
    dlg.addEventListener("cancel", iptal);
    guvenliAc(dlg);
  });
}

// bulut.js'in çağırdığı geri çağrılar
window.AYVEX = {
  authDegisti(kullanici) {
    if (PAYLASIM_ID) return; // paylaşılan proje sayfasında uygulama açılmaz
    if (bulutHesabiMi(db.aktif)) {
      if (kullanici && BULUT_ONEK + kullanici.uid === db.aktif) {
        window.AYVEX_BULUT.dinle(kullanici.uid);
        bulutKaydetPlanla();
      } else if (!kullanici) {
        // Oturum sona ermiş (ör. başka yerden çıkış yapıldı): önbellekteki hesabı kapat
        cikis(ceviri("m.oturumun_sona_erdi_lutfen_tekrar_gir", null, "Oturumun sona erdi. Lütfen tekrar giriş yap."));
      }
    } else if (kullanici && !S && kullanici.saglayici === "password") {
      // E-posta hesabı açık ama uygulama açılmamış: doğrulama bağlantısından dönülmüş olabilir.
      // Sunucudan güncel durumu al; doğrulandıysa devam et, değilse doğrulama ekranını göster.
      window.AYVEX_BULUT.dogrulamaKontrol()
        .then(k => k && k.dogrulandi ? window.AYVEX_BULUT.kullaniciVerisi({ uid: k.uid }).then(s => googleOturumAc({ ...s, kullanici: k })) : dogrulamaEkrani(k))
        .catch(() => {});
    } else if (kullanici && !S && db.users[BULUT_ONEK + kullanici.uid]) {
      // Daha önce bu cihazda kullanılmış bir Google hesabı açık: otomatik devam et
      window.AYVEX_BULUT.kullaniciVerisi({ uid: kullanici.uid, displayName: kullanici.ad, email: kullanici.email })
        .then(s => googleOturumAc({ ...s, kullanici })).catch(() => {});
    }
  },
  googleGirisSonucu: sonuc => { if (!PAYLASIM_ID) googleOturumAc(sonuc); },
  // Yönlendirmeli girişten kullanıcı olmadan dönüldüyse (vazgeçti / hata) bekleme göstergesini kapat
  googleBeklemeBitti: () => googleBekliyor(false),
  bulutBos() {
    if (!S || !bulutHesabiMi(db.aktif) || PAYLASIM_ID || yazim) return;
    if (db.users[db.aktif].senkronOzet) {
      kayitHatasi = ceviri("m.bulut_yok", null, "Bulut kaydı bulunamadı. Yerel verilerini yedekle.");
      bulutDurumCiz();
      return;
    }
    sunucuMetni = null;
    sonBulutVerisi = "";
    bulutKaydetPlanla();
  },
  uzakVeriGeldi: veri => { if (!PAYLASIM_ID) uzakVeriyiUygula(veri); },
  bulutDurum(d) { bulutDurumu = d || {}; bulutDurumCiz(); },
};

// ================= E-POSTA İLE GİRİŞ =================
// Şifre kuralları Firebase'deki şifre politikasıyla aynı (sunucu da zorunlu tutuyor)
const SIFRE_KURALLARI = [
  [s => s.length >= 8, ceviri("m.en_az_8_karakter", null, "En az 8 karakter")],
  [s => /[A-ZÇĞİÖŞÜ]/.test(s), ceviri("m.bir_buyuk_harf", null, "Bir büyük harf")],
  [s => /[a-zçğıöşü]/.test(s), ceviri("m.bir_kucuk_harf", null, "Bir küçük harf")],
  [s => /\d/.test(s), ceviri("m.bir_rakam", null, "Bir rakam")],
];
const sifreEksikleri = s => SIFRE_KURALLARI.filter(([kural]) => !kural(s)).map(([, metin]) => metin);
function sifreGucCiz(el, s) {
  if (!el) return;
  el.innerHTML = SIFRE_KURALLARI.map(([kural, metin]) =>
    `<span class="${kural(s) ? "tamam" : ""}">${kural(s) ? "✓" : "○"} ${metin}</span>`).join("");
}
const epostaGecerli = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

// Firebase hata kodlarını Türkçe, ipucu vermeyen mesajlara çevir
// ("bu e-posta kayıtlı değil" gibi hesap varlığını ele veren ayrım yapılmaz)
function authHataMetni(e, baglam) {
  const kod = (e && e.code) || "";
  const yanlis = baglam === "sifre" ? ceviri("m.sifre_hatali", null, "Şifre hatalı.") : ceviri("m.e_posta_veya_sifre_hatali", null, "E-posta veya şifre hatalı.");
  const SIFRE_KURAL = ceviri("m.sifre_kurallara_uymuyor_en_az_8_kara", null, "Şifre kurallara uymuyor: en az 8 karakter, büyük harf, küçük harf ve rakam içermeli.");
  const M = {
    "auth/invalid-credential": yanlis, "auth/invalid-login-credentials": yanlis,
    "auth/wrong-password": yanlis, "auth/user-not-found": yanlis,
    "auth/invalid-email": ceviri("m.gecerli_bir_e_posta_adresi_yaz", null, "Geçerli bir e-posta adresi yaz."),
    "auth/missing-password": ceviri("m.sifreni_yaz", null, "Şifreni yaz."),
    "auth/email-already-in-use": ceviri("m.bu_e_posta_ile_zaten_bir_hesap_var_g", null, "Bu e-posta ile zaten bir hesap var. Giriş yapmayı ya da Google ile devam etmeyi dene."),
    "auth/password-does-not-meet-requirements": SIFRE_KURAL, "auth/weak-password": SIFRE_KURAL,
    "auth/too-many-requests": ceviri("m.cok_fazla_deneme_yapildi_lutfen_birk", null, "Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar dene."),
    "auth/network-request-failed": ceviri("m.internet_baglantisi_yok_gibi_gorunuy", null, "İnternet bağlantısı yok gibi görünüyor. Bağlantını kontrol edip tekrar dene."),
    "auth/user-disabled": ceviri("m.bu_hesap_devre_disi_birakilmis", null, "Bu hesap devre dışı bırakılmış."),
    "auth/requires-recent-login": ceviri("m.guvenlik_icin_cikis_yapip_tekrar_gir", null, "Güvenlik için çıkış yapıp tekrar giriş yapman gerekiyor."),
    "auth/account-exists-with-different-credential": ceviri("m.bu_e_posta_baska_bir_giris_yontemiyl", null, "Bu e-posta başka bir giriş yöntemiyle kayıtlı. Google ile devam etmeyi dene."),
    "auth/operation-not-allowed": ceviri("m.e_posta_ile_giris_su_an_kullanilamiy", null, "E-posta ile giriş şu an kullanılamıyor."),
    "auth/popup-blocked": ceviri("m.google_giris_penceresi_acilamadi_cun", null, "Google giriş penceresi açılamadı çünkü tarayıcın açılır pencereleri engelliyor. Adres çubuğundaki engelleme simgesinden bu siteye izin verip tekrar dene ya da aşağıdan e-posta ile giriş yap."),
    "auth/operation-not-supported-in-this-environment": ceviri("m.bu_tarayici_google_ile_girisi_destek", null, "Bu tarayıcı Google ile girişi desteklemiyor (ör. bir uygulamanın içinde açılan sayfa). Sayfayı Chrome ya da Safari'de açmayı veya aşağıdan e-posta ile girişi dene."),
    "auth/web-storage-unsupported": ceviri("m.tarayicinin_cerez_depolama_ayarlari", null, "Tarayıcının çerez/depolama ayarları girişi engelliyor. Gizli sekme dışında tekrar dene ya da e-posta ile giriş yap."),
  };
  return M[kod] || `${ceviri("m.bir_sorun_olustu", null, "Bir sorun oluştu")}${kod ? ` (${kod})` : ""}${ceviri("m.lutfen_tekrar_dene", null, ". Lütfen tekrar dene.")}`;
}

// Doğrulanmamış e-posta hesabı için doğrulama ekranı (null ile kapatılır)
function dogrulamaEkrani(k) {
  const auth = $("auth");
  if (!auth || !$("dogrulaKutu")) return;
  auth.classList.toggle("dogrulama-modu", !!k);
  $("dogrulaKutu").hidden = !k;
  if (k) {
    $("dogrulaMetin").textContent = ceviri("m.dogrulama_gonderildi", { email: k.email }, "{email} adresine bir doğrulama bağlantısı gönderdik. E-postandaki bağlantıya tıkla, sonra aşağıdaki düğmeye bas. E-postayı göremiyorsan gereksiz (spam) klasörüne de bak.");
    $("dogrulaMsg").textContent = "";
  }
}

const mesgul = async (btn, is) => { if (btn) btn.disabled = true; try { return await is(); } finally { if (btn) btn.disabled = false; } };

if ($("epostaForm")) $("epostaForm").addEventListener("submit", async e => {
  e.preventDefault();
  const msg = t => { $("epostaMsg").textContent = t; };
  if (!bulutHazir()) { msg(ceviri("m.bulut_baglantisi_yuklenemedi_interne", null, "Bulut bağlantısı yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.")); return; }
  const email = $("eEposta").value.trim();
  const sifre = $("eSifre").value;
  if (!epostaGecerli(email)) { msg(ceviri("m.gecerli_bir_e_posta_adresi_yaz", null, "Geçerli bir e-posta adresi yaz.")); return; }
  if (!sifre) { msg(ceviri("m.sifreni_yaz", null, "Şifreni yaz.")); return; }
  msg("");
  await mesgul($("epostaBtn"), async () => {
    try {
      if (sekme === "reg") {
        const ad = $("eAd").value.trim().slice(0, 30);
        if (!ad) { msg(ceviri("m.adini_yaz", null, "Adını yaz.")); return; }
        const eksik = sifreEksikleri(sifre);
        if (eksik.length) { msg(ceviri("m.sifre_sunlari_icermeli", null, "Şifre şunları içermeli: ") + eksik.map(x => x.toLocaleLowerCase("tr")).join(", ") + "."); return; }
        if (sifre !== $("eSifre2").value) { msg(ceviri("m.sifreler_ayni_degil", null, "Şifreler aynı değil.")); return; }
        const tur = (document.querySelector("#epostaForm input[name=eTur]:checked") || {}).value || "student";
        const k = await window.AYVEX_BULUT.epostaKayit(ad, email, sifre);
        try { localStorage.setItem("ayvex-kayit-tur:" + k.uid, tur); } catch (err) {}
        $("epostaForm").reset();
        dogrulamaEkrani(k);
      } else {
        const k = await window.AYVEX_BULUT.epostaGiris(email, sifre);
        $("eSifre").value = "";
        if (!k.dogrulandi) { dogrulamaEkrani(k); return; }
        const s = await window.AYVEX_BULUT.kullaniciVerisi({ uid: k.uid });
        await googleOturumAc({ ...s, kullanici: k });
      }
    } catch (err) { msg(authHataMetni(err)); }
  });
});
if ($("eSifre")) $("eSifre").addEventListener("input", e => { if (sekme === "reg") sifreGucCiz($("sifreGuc"), e.target.value); });

document.addEventListener("click", async e => {
  if (e.target.closest("#sifremiUnuttum")) {
    e.preventDefault();
    const msg = t => { $("epostaMsg").textContent = t; };
    const email = $("eEposta").value.trim();
    if (!epostaGecerli(email)) { msg(ceviri("m.once_eposta_sonra_unuttum", null, "Önce e-posta adresini yaz, sonra \"Şifremi unuttum\"a bas.")); $("eEposta").focus(); return; }
    if (!bulutHazir()) { msg(ceviri("m.bulut_baglantisi_yuklenemedi", null, "Bulut bağlantısı yüklenemedi.")); return; }
    await mesgul($("sifremiUnuttum"), async () => {
      try {
        await window.AYVEX_BULUT.sifreSifirla(email);
        msg(ceviri("m.bu_adrese_kayitli_bir_hesap_varsa_si", null, "Bu adrese kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderildi. Gereksiz (spam) klasörünü de kontrol et."));
      } catch (err) { msg(authHataMetni(err)); }
    });
  }
  if (e.target.closest("#dogruladimBtn")) {
    e.preventDefault();
    const msg = t => { $("dogrulaMsg").textContent = t; };
    await mesgul($("dogruladimBtn"), async () => {
      try {
        const k = await window.AYVEX_BULUT.dogrulamaKontrol();
        if (!k) { dogrulamaEkrani(null); return; }
        if (!k.dogrulandi) { msg(ceviri("m.e_posta_adresin_henuz_dogrulanmamis", null, "E-posta adresin henüz doğrulanmamış görünüyor. Bağlantıya tıkladıktan sonra tekrar dene.")); return; }
        const s = await window.AYVEX_BULUT.kullaniciVerisi({ uid: k.uid });
        await googleOturumAc({ ...s, kullanici: k });
      } catch (err) { msg(authHataMetni(err)); }
    });
  }
  if (e.target.closest("#tekrarGonderBtn")) {
    e.preventDefault();
    const btn = $("tekrarGonderBtn");
    try {
      btn.disabled = true;
      await window.AYVEX_BULUT.dogrulamaGonder();
      $("dogrulaMsg").textContent = ceviri("m.dogrulama_e_postasi_tekrar_gonderild", null, "Doğrulama e-postası tekrar gönderildi.");
      setTimeout(() => { btn.disabled = false; }, 60000); // art arda gönderimi sınırla
    } catch (err) { btn.disabled = false; $("dogrulaMsg").textContent = authHataMetni(err); }
  }
  if (e.target.closest("#dogrulaCikisBtn")) {
    e.preventDefault();
    try { await window.AYVEX_BULUT.cikisYap(); } catch (err) {}
    dogrulamaEkrani(null);
  }
});

// ----- Ayarlar: şifre değiştirme ve e-posta hesabını silme (mevcut şifre ile doğrulanır) -----
function sifrePenceresi(amac) {
  const dlg = $("dlgSifre");
  $("sifreForm").reset();
  $("sifreForm").dataset.amac = amac;
  $("sifreMsg").textContent = "";
  const sil = amac === "sil";
  $("dlgSifreBaslik").textContent = sil ? ceviri("m.hesabimi_sil", null, "Hesabımı sil") : ceviri("m.sifremi_degistir", null, "Şifremi değiştir");
  $("dlgSifreAciklama").textContent = sil
    ? ceviri("m.hesap_sil_aciklama", null, "Hesabın ve buluttaki tüm verilerin kalıcı olarak silinecek; bu işlem geri alınamaz. İstersen önce Ayarlar > \"Verilerimi indir\" ile yedek al. Onaylamak için şifreni yaz.")
    : ceviri("m.guvenlik_icin_once_mevcut_sifreni_ya", null, "Güvenlik için önce mevcut şifreni yaz.");
  dlg.querySelectorAll(".sifre-yeni").forEach(el => { el.hidden = sil; });
  $("sifreOnayBtn").textContent = sil ? ceviri("m.hesabimi_kalici_olarak_sil", null, "Hesabımı kalıcı olarak sil") : ceviri("m.sifreyi_degistir", null, "Şifreyi değiştir");
  $("sifreOnayBtn").classList.toggle("btn-danger", sil);
  $("sifreOnayBtn").classList.toggle("btn-primary", !sil);
  sifreGucCiz($("sifreGuc2"), "");
  if ($("settingsDlg").open) $("settingsDlg").close();
  guvenliAc(dlg);
}
if ($("sYeni")) $("sYeni").addEventListener("input", e => sifreGucCiz($("sifreGuc2"), e.target.value));
if ($("sifreDegistirBtn")) $("sifreDegistirBtn").onclick = () => sifrePenceresi("degistir");
if ($("sifreForm")) $("sifreForm").addEventListener("submit", async e => {
  e.preventDefault();
  e.stopImmediatePropagation();
  const msg = t => { $("sifreMsg").textContent = t; };
  const amac = $("sifreForm").dataset.amac;
  const mevcut = $("sMevcut").value;
  if (!mevcut) { msg(ceviri("m.mevcut_sifreni_yaz", null, "Mevcut şifreni yaz.")); return; }
  if (!bulutHazir()) { msg(ceviri("m.bulut_baglantisi_yok_internet_baglan_2", null, "Bulut bağlantısı yok. İnternet bağlantını kontrol et.")); return; }
  if (amac === "degistir") {
    const yeni = $("sYeni").value;
    const eksik = sifreEksikleri(yeni);
    if (eksik.length) { msg(ceviri("m.yeni_sifre_sunlari_icermeli", null, "Yeni şifre şunları içermeli: ") + eksik.map(x => x.toLocaleLowerCase("tr")).join(", ") + "."); return; }
    if (yeni !== $("sYeni2").value) { msg(ceviri("m.yeni_sifreler_ayni_degil", null, "Yeni şifreler aynı değil.")); return; }
    if (yeni === mevcut) { msg(ceviri("m.yeni_sifre_eskisiyle_ayni_olamaz", null, "Yeni şifre eskisiyle aynı olamaz.")); return; }
    await mesgul($("sifreOnayBtn"), async () => {
      try {
        await window.AYVEX_BULUT.sifreDegistir(mevcut, yeni);
        $("dlgSifre").close();
        bilgiGoster(ceviri("m.sifren_degistirildi", null, "Şifren değiştirildi."));
      } catch (err) { msg(authHataMetni(err, "sifre")); }
    });
  } else if (amac === "sil") {
    const id = db.aktif;
    await mesgul($("sifreOnayBtn"), async () => {
      try {
        clearTimeout(bulutZamani); bulutZamani = null;
        await window.AYVEX_BULUT.hesabiTamamenSil(bulutUid(id), mevcut, aktifPaylasimIdleri());
        S = null;
        delete db.users[id];
        db.aktif = null; dbYaz();
        location.reload();
      } catch (err) { msg(authHataMetni(err, "sifre")); }
    });
  }
}, true);

async function hashle(sifre, tuz) {
  const metin = tuz + ":" + sifre;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(metin));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 5381;
  for (const c of metin) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return "x" + h;
}

let sel = todayKey;
let view = { y: now.getFullYear(), m: now.getMonth() };
let q = "";
let sekme = "login";
let aktifView = "home";
let planSekme = "haftalik";
const M = () => (S && MODLAR[S.mode]) || MODLAR.student;
// Türkçe büyük/küçük harf duyarsız arama: "İstanbul"/"istanbul", "ISPARTA"/"ısparta" eşleşsin.
// Hem "ı" hem "i" aynı harf sayılır, böylece "Istanbul" yazan da bulur.
const aramaNorm = s => String(s ?? "").toLocaleLowerCase("tr").replace(/ı/g, "i");
const eslesir = s => !q || aramaNorm(s).includes(q);

function bul(list, id) {
  if (!S) return null;
  if (list === "events") {
    for (const d in S.events) {
      const e = S.events[d].find(e => e.id === id);
      if (e) return e;
    }
    return null;
  }
  return (S[list] || []).find(e => e.id === id);
}
function sil(list, id) {
  if (!S) return;
  if (list === "events") {
    for (const d in S.events) S.events[d] = S.events[d].filter(e => e.id !== id);
  } else {
    S[list] = (S[list] || []).filter(e => e.id !== id);
  }
  // Silinen projeye bağlı görev, sprint işi ve toplantılardaki bağlantıyı temizle
  if (list === "projeler") {
    ["tasks", "sprintIsleri", "toplantilar"].forEach(l => (S[l] || []).forEach(x => { if (x.proje === id) x.proje = ""; }));
  }
  // Silinen kayda bağlı pomodoro seçimi ve bildirimler de kalkmasın diye temizle
  if (S.pomo && S.pomo.bind && S.pomo.bind.id === id) S.pomo.bind = null;
  if (Array.isArray(S.notifications)) S.notifications = S.notifications.filter(n => !String(n.uid || "").includes("::" + id + "::"));
}
