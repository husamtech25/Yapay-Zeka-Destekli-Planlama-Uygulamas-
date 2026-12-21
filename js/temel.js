console.log("[AYVEX] v23 bulut senkronizasyonu + yedekleme");

const MODLAR = {
  student: { rol: "Öğrenci", ac: "Akademik", acSub: ceviri("m.dersler_sinavlar", null, "Dersler  Sınavlar"), caSub: ceviri("m.stajlar_isler", null, "Stajlar  İşler"), acBaslik: ceviri("m.akademik_genel_bakis", null, "Akademik Genel Bakış"),
    tur: ["Ders", "Etkinlik", "Ödev"], isim: ceviri("m.ders_adi", null, "Ders adı"), deger: ceviri("m.not_0_100", null, "Not (0-100)"), jobs: ceviri("m.onerilen_stajlar", null, "Önerilen Stajlar"), sub: "Bugün harika bir gün olacak!" },
  work: { rol: "Çalışan", ac: "Projeler", acSub: ceviri("m.projeler_teslimler", null, "Projeler  Teslimler"), caSub: ceviri("m.hedefler_firsatlar", null, "Hedefler  Fırsatlar"), acBaslik: ceviri("m.projelerim", null, "Projelerim"),
    tur: ["Toplantı", "Etkinlik", "Görev"], isim: ceviri("m.proje_adi", null, "Proje adı"), deger: ceviri("m.ilerleme", null, "İlerleme (%)"), jobs: ceviri("m.firsatlar_basvurular", null, "Fırsatlar & Başvurular"), sub: "Bugün harika bir gün olacak!" },
};
const sinif = { Ders: "course", Toplantı: "course", Etkinlik: "event", Ödev: "hw", Görev: "hw" };
const ONCELIK = { low: ceviri("m.dusuk", null, "Düşük"), mid: ceviri("m.orta", null, "Orta"), high: ceviri("m.yuksek", null, "Yüksek") };
// Gün ve ay adları seçili dile göre (DIL: js/dil.js)
const GUNLER = DIL === "en"
  ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  : ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const GUNLER_KISA = DIL === "en"
  ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  : ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

const aylar = DIL === "en"
  ? ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  : ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const gunlerKisa = GUNLER;
const renkler = ["#2bb8a8","#f0b840","#7c5cf0","#ff6b5b","#2fbf7f","#1d5e72","#d97706","#e8585a"];
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");
const key = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// "YYYY-MM-DD" biçiminde mi? (Tarihler HTML'e kaçışsız yazılıyor; başka bir şey asla geçmemeli.)
// Takvimde gerçekten var olan bir gün olmalı: "2026-02-29" ya da "2026-13-45" kabul edilmez
// (eskiden sadece biçime bakılıyordu; 29 Şubat sessizce 1 Mart'a kayıyordu).
const tarihGecerli = k => {
  if (typeof k !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(k)) return false;
  const [y, m, d] = k.split("-").map(Number);
  const t = new Date(y, m - 1, d);
  return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d;
};
// Geçersiz tarih için boş metin döner: paylaşılan projede başkasının yazdığı bir "tarih"
// eskiden sayfaya HTML olarak ekleniyordu.
const gunEtiket = k => { if (!tarihGecerli(k)) return ""; const [y, m, d] = k.split("-"); return `${+d} ${aylar[+m - 1] || ""} ${y}`; };
// Ders renkleri ve bildirim türleri CSS sınıfı olarak niteliğe yazılır: sadece bilinen değerler kullanılır
const DERS_RENKLERI = ["blue", "green", "yellow", "purple", "red", "orange", "pink", "teal"];
const dersRenk = d => DERS_RENKLERI.includes(d.renk) ? d.renk : "teal";
const BILDIRIM_TIPLERI = ["warn", "info", "success", "purple"];
const saatDk = s => { const [h, m] = (s || "00:00").split(":"); return (+h || 0) * 60 + (+m || 0); };
// Kayıt kimliği: sadece harf, rakam, - ve _ (HTML niteliklerine güvenle yazılabilsin)
const guvenliId = id => typeof id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(id);
// "YYYY-MM-DD" metnini YEREL gece yarısı olarak okur. (new Date("2026-01-05") UTC olarak okunur
// ve bazı saat dilimlerinde bir gün kaymaya yol açar.)
const tarihOku = s => {
  const [y, m, d] = String(s || "").split("-").map(Number);
  return (y && m && d) ? new Date(y, m - 1, d) : new Date(NaN);
};
const GUN_MS = 864e5;
// Bugünden hedef tarihe kaç gün kaldığı (negatif = geçmiş). Geçersiz tarihte NaN döner.
const gunFarki = s => {
  const b = new Date(); b.setHours(0, 0, 0, 0);
  return Math.round((tarihOku(s) - b) / GUN_MS);
};
const tarihKey = dt => key(dt.getFullYear(), dt.getMonth(), dt.getDate());

const now = new Date();
const todayKey = key(now.getFullYear(), now.getMonth(), now.getDate());
const yarin = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
const yarinKey = key(yarin.getFullYear(), yarin.getMonth(), yarin.getDate());
const bugunGunNo = now.getDay();

const AVATARLAR = [
  { ikon: "av-book",      renk: "a0" },
  { ikon: "av-star",      renk: "a1" },
  { ikon: "av-heart",     renk: "a2" },
  { ikon: "av-lightning", renk: "a3" },
  { ikon: "av-moon",      renk: "a4" },
  { ikon: "av-mountain",  renk: "a5" },
  { ikon: "av-target",    renk: "a6" },
  { ikon: "av-code",      renk: "a7" },
];
function avatarHTML(i) {
  const a = AVATARLAR[i] || AVATARLAR[0];
  return `<svg width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><use href="#${a.ikon}"/></svg>`;
}
function avatarRenkUygula(el, i) {
  if (!el) return;
  el.classList.remove("a0","a1","a2","a3","a4","a5","a6","a7");
  el.classList.add(AVATARLAR[i] ? AVATARLAR[i].renk : "a0");
}
// Profil resmi: tarayıcıda küçültülmüş JPEG, data URL olarak S.avatarResim'de durur (bulutla eşitlenir).
// src niteliğine yazıldığı için sadece bu biçim kabul edilir (veriOnar da doğrular).
const AVATAR_RESIM_BOYUT = 160;
const AVATAR_RESIM_MAKS = 60000; // karakter (~45 KB); 160×160 JPEG çoğunlukla 8–20 KB
const avatarResimGecerli = s => typeof s === "string" && s.length <= AVATAR_RESIM_MAKS &&
  /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(s);
// Bir avatar kutusunu çiz: resim varsa resim, yoksa seçili hazır avatar
function avatarKutuCiz(el, i, resim) {
  if (!el) return;
  if (avatarResimGecerli(resim)) {
    el.classList.remove("a0","a1","a2","a3","a4","a5","a6","a7");
    el.classList.add("resimli");
    el.innerHTML = `<img class="avatar-resim" src="${resim}" alt="">`;
  } else {
    el.classList.remove("resimli");
    el.innerHTML = avatarHTML(i);
    avatarRenkUygula(el, i);
  }
}
// Bir resmi (dosya ya da adres) kare kırpıp küçültür, JPEG data URL döner
function resimKucult(kaynak) {
  return new Promise((coz, reddet) => {
    const img = new Image();
    let adres = kaynak;
    if (typeof kaynak !== "string") adres = URL.createObjectURL(kaynak);
    else img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const k = Math.min(img.naturalWidth, img.naturalHeight);
        if (!k) throw new Error("boş resim");
        const c = document.createElement("canvas");
        c.width = c.height = AVATAR_RESIM_BOYUT;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; // saydam PNG'ler siyah görünmesin
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, (img.naturalWidth - k) / 2, (img.naturalHeight - k) / 2, k, k, 0, 0, c.width, c.height);
        let q = 0.85, veri = c.toDataURL("image/jpeg", q);
        while (veri.length > AVATAR_RESIM_MAKS && q > 0.4) { q -= 0.15; veri = c.toDataURL("image/jpeg", q); }
        if (!avatarResimGecerli(veri)) throw new Error("dönüştürülemedi");
        coz(veri);
      } catch (e) { reddet(e); }
      finally { if (adres !== kaynak) URL.revokeObjectURL(adres); }
    };
    img.onerror = () => { if (adres !== kaynak) URL.revokeObjectURL(adres); reddet(new Error("okunamadı")); };
    img.src = adres;
  });
}

const POMO_DEFAULTS = { focus: 25, short: 5, long: 15, cycle: 4, sound: "on", auto: "off" };

function yeniVeri(mod, name) {
  return {
    mode: mod,
    name: name || (mod === "work" ? "Kullanıcı" : "Öğrenci"),
    avatar: 0,
    events: {}, courses: [], deadlines: [], jobs: [], skills: [], tasks: [], notes: [], links: [],
    notifications: [],
    taskFilter: "all",
    dersler: [],
    hedefler: [],
    planItems: [],
    toplantilar: [],
    sinavlar: [],
    odevler: [],
    yksDenemeleri: [],
    basvurular: [],
    kurslar: [],
    kariyerHedefler: [],
    notHesap: [], // not ortalaması hesaplayıcı: { id, ad, kredi, vize, final } (notlar boş olabilir)
    vizeOrani: 40,
    // İş modu
    projeler: [],
    sprintIsleri: [],
    sprintGecmis: [],
    sprint: yeniSprint(1),
    pomo: { ...POMO_DEFAULTS, stats: {}, bind: null },
  };
}
// Bu haftanın pazartesisinden başlayan 2 haftalık varsayılan sprint
function yeniSprint(no, basTarih) {
  const bas = basTarih ? tarihOku(basTarih) : (() => {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + (d.getDay() === 0 ? -6 : 1 - d.getDay()));
    return d;
  })();
  const bit = new Date(bas); bit.setDate(bas.getDate() + 13);
  return { no, ad: `Sprint ${no}`, bas: tarihKey(bas), bit: tarihKey(bit), hedef: "", kapasite: 20 };
}
const DB_KEY = "planla-v3";
const DIZI = ["notHesap", "courses", "deadlines", "jobs", "skills", "tasks", "links", "notes", "notifications", "dersler", "hedefler", "planItems", "toplantilar", "sinavlar", "odevler", "yksDenemeleri", "basvurular", "kurslar", "kariyerHedefler", "projeler", "sprintIsleri", "sprintGecmis"];
const gecerli = v => v && MODLAR[v.mode] && typeof v.name === "string" && v.events && typeof v.events === "object" && DIZI.every(k => Array.isArray(v[k]));
// Eski sürümlerden kalan veride eksik alanları tamamlar. Doğrulamadan ÖNCE çalışmalı;
// aksi halde yeni eklenen bir dizi alanı yüzünden eski kullanıcının tüm verisi silinir.
function veriOnar(v, tur, ad) {
  if (!v || typeof v !== "object") return null;
  if (!MODLAR[v.mode]) v.mode = MODLAR[tur] ? tur : "student";
  if (typeof v.name !== "string" || !v.name) v.name = ad || "Öğrenci";
  if (!v.events || typeof v.events !== "object" || Array.isArray(v.events)) v.events = {};
  // Dizileri ve içlerindeki kayıtları onar: bozuk bir yedek (ör. tasks:[null] ya da tarihi
  // eksik sınav) çizimi çökertip hesabı kalıcı olarak bozuyordu.
  DIZI.forEach(k => {
    v[k] = Array.isArray(v[k]) ? v[k].filter(x => x && typeof x === "object" && !Array.isArray(x)) : [];
    if (k !== "notifications") v[k].forEach(x => { if (!guvenliId(x.id)) x.id = uid(); });
  });
  // Kayıtlar arası bağlantılar da güvenli kimlik olmalı (kimlikler HTML niteliklerine kaçışsız yazılıyor;
  // elle değiştirilmiş bir yedekteki tırnak işaretli bir kimlik sayfaya kod sızdırabilirdi)
  ["tasks", "sprintIsleri", "toplantilar"].forEach(k => v[k].forEach(x => { if (x.proje && !guvenliId(x.proje)) x.proje = ""; }));
  v.tasks.forEach(t => { if (t.sonraki != null && !guvenliId(t.sonraki)) delete t.sonraki; });
  if (v.pomo && v.pomo.bind && !guvenliId(v.pomo.bind.id)) v.pomo.bind = null;
  const tarihMi = tarihGecerli;
  const saatMi = s => typeof s === "string" && /^\d{1,2}:\d{2}$/.test(s);
  const metin = (x, alan) => { if (typeof x[alan] !== "string") x[alan] = x[alan] == null ? "" : String(x[alan]); };
  ["sinavlar", "odevler", "yksDenemeleri", "toplantilar"].forEach(k => { v[k] = v[k].filter(x => tarihMi(x.tarih)); });
  v.deadlines = v.deadlines.filter(x => tarihMi(x.d));
  v.dersler = v.dersler.filter(x => saatMi(x.bas) && saatMi(x.bit));
  // Sayı ve seçenek alanları HTML'e kaçışsız yazılıyor: elle değiştirilmiş bir yedekte metin olsa
  // sayfaya HTML olarak eklenirdi. Sadece geçerli değerler kalır.
  const sayi = (x, alan, min, max, varsayilan) => { const n = +x[alan]; x[alan] = x[alan] !== "" && x[alan] != null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : varsayilan; };
  v.dersler.forEach(d => {
    if (!DERS_RENKLERI.includes(d.renk)) d.renk = "blue";
    if (!/^[0-6]$/.test(String(d.gun))) d.gun = "1";
  });
  v.notifications.forEach(n => { if (!BILDIRIM_TIPLERI.includes(n.tip)) n.tip = "info"; });
  v.hedefler.forEach(h => {
    sayi(h, "hedef", 1, 1e6, 1);
    sayi(h, "mevcut", 0, h.hedef, 0);
    if (h.gecen != null) sayi(h, "gecen", 0, 1e6, 0);
  });
  v.skills.forEach(s => sayi(s, "p", 0, 100, 50));
  v.yksDenemeleri.forEach(d => { sayi(d, "tyt", -1000, 1000, 0); sayi(d, "ayt", -1000, 1000, 0); });
  // Ekranda gösterilen metin alanları eksikse "undefined" yazmasın
  const METIN_ALANLARI = {
    tasks: ["t"], courses: ["n"], deadlines: ["t"], jobs: ["n"], skills: ["n"], dersler: ["ad"],
    hedefler: ["baslik"], planItems: ["baslik"], toplantilar: ["baslik"], sinavlar: ["ad"], odevler: ["ad"],
    yksDenemeleri: ["ad"], basvurular: ["sirket", "pozisyon"], kurslar: ["ad"], kariyerHedefler: ["baslik"],
    projeler: ["ad"], sprintIsleri: ["baslik"],
  };
  Object.entries(METIN_ALANLARI).forEach(([k, alanlar]) => v[k].forEach(x => alanlar.forEach(a => metin(x, a))));
  v.sinavlar.forEach(s => { if (!s.tur) s.tur = "Vize"; });
  v.projeler.forEach(p => { if (p.bitis && !tarihMi(p.bitis)) p.bitis = ""; });
  v.planItems.forEach(p => { if (!saatMi(p.saat)) p.saat = "09:00"; });
  Object.keys(v.events).forEach(gun => {
    if (!tarihMi(gun) || !Array.isArray(v.events[gun])) { delete v.events[gun]; return; }
    v.events[gun] = v.events[gun].filter(e => e && typeof e === "object");
    v.events[gun].forEach(e => {
      metin(e, "t");
      if (!saatMi(e.time)) e.time = "00:00";
      if (typeof e.type !== "string" || !e.type) e.type = "Etkinlik";
      if (!guvenliId(e.id)) e.id = uid();
    });
  });
  if (typeof v.avatar !== "number") v.avatar = 0;
  // Profil resmi sadece küçük bir resim data URL'si olabilir (src niteliğine yazılıyor)
  if (v.avatarResim != null && !avatarResimGecerli(v.avatarResim)) delete v.avatarResim;
  if (typeof v.vizeOrani !== "number" || !(v.vizeOrani >= 0 && v.vizeOrani <= 100)) v.vizeOrani = 40;
  // YKS konu takibi: { "sinav|ders|konu": "calisiyor" | "bitti" | "tekrar" }
  if (!v.yksKonu || typeof v.yksKonu !== "object" || Array.isArray(v.yksKonu)) v.yksKonu = {};
  Object.keys(v.yksKonu).forEach(k => { if (!["calisiyor", "bitti", "tekrar"].includes(v.yksKonu[k])) delete v.yksKonu[k]; });
  if (!["say", "ea", "soz"].includes(v.yksAlan)) v.yksAlan = "say";
  v.notHesap.forEach(n => {
    metin(n, "ad");
    n.kredi = Math.min(30, Math.max(0, +n.kredi || 0));
    ["vize", "final"].forEach(a => { n[a] = n[a] === "" || n[a] == null || isNaN(+n[a]) ? "" : Math.min(100, Math.max(0, +n[a])); });
  });
  if (!v.taskFilter) v.taskFilter = "all";
  if (!v.pomo || typeof v.pomo !== "object") v.pomo = { ...POMO_DEFAULTS, stats: {}, bind: null };
  if (!v.pomo.stats || typeof v.pomo.stats !== "object") v.pomo.stats = {};
  v.tasks.forEach(t => {
    if (typeof t.doing !== "boolean") t.doing = false;
    if (t.son && !tarihMi(t.son)) t.son = "";
    if (t.tekrar && !["gunluk", "haftalik", "aylik"].includes(t.tekrar)) t.tekrar = "";
    if (t.tekrarGun != null && !(+t.tekrarGun >= 1 && +t.tekrarGun <= 31)) delete t.tekrarGun;
    if (t.alt != null) {
      t.alt = Array.isArray(t.alt) ? t.alt.filter(a => a && typeof a === "object") : [];
      t.alt.forEach(a => { metin(a, "t"); a.done = !!a.done; if (!guvenliId(a.id)) a.id = uid(); });
    }
    if (t.odakDk != null && !(+t.odakDk >= 0)) delete t.odakDk;
  });
  // Zaman damgaları: bozuksa ekranda "Invalid Date", seri hesabında "NaN-NaN-NaN" diye bir gün oluşuyordu
  const zamanMi = z => (typeof z === "string" || typeof z === "number") && !isNaN(new Date(z).getTime());
  ["tasks", "sprintIsleri"].forEach(k => v[k].forEach(x => ["bitis", "zaman"].forEach(a => { if (x[a] != null && !zamanMi(x[a])) delete x[a]; })));
  // Pomodoro ayarları ve günlük istatistikler: formdaki sınırlar içinde sayı
  sayi(v.pomo, "focus", 1, 120, POMO_DEFAULTS.focus);
  sayi(v.pomo, "short", 1, 60, POMO_DEFAULTS.short);
  sayi(v.pomo, "long", 1, 120, POMO_DEFAULTS.long);
  sayi(v.pomo, "cycle", 2, 10, POMO_DEFAULTS.cycle);
  if (!["on", "off"].includes(v.pomo.sound)) v.pomo.sound = POMO_DEFAULTS.sound;
  if (!["on", "off"].includes(v.pomo.auto)) v.pomo.auto = POMO_DEFAULTS.auto;
  Object.keys(v.pomo.stats).forEach(gun => {
    const g = v.pomo.stats[gun];
    if (!tarihMi(gun) || !g || typeof g !== "object") { delete v.pomo.stats[gun]; return; }
    sayi(g, "sayi", 0, 1e4, 0);
    sayi(g, "dk", 0, 1e5, 0);
  });
  // Pomodoro tur kayıtları (istatistikler): geçerli zaman, sayı dk, bilinen bağ türü; en fazla 400
  v.pomo.oturumlar = (Array.isArray(v.pomo.oturumlar) ? v.pomo.oturumlar : [])
    .filter(o => o && typeof o === "object" && zamanMi(o.z) && +o.dk > 0 && +o.dk <= 240)
    .map(o => ({ z: String(o.z), dk: +o.dk,
      ...(o.kismi === true && { kismi: true }),
      ...(["gorev", "ders", "proje"].includes(o.tip) && guvenliId(o.id) ? { tip: o.tip, id: o.id } : {}) }))
    .slice(-400);
  // Haftalık hedefin haftası bozuksa boş say: çizimde bu haftaya atanır ve ilerleme silinmez
  v.hedefler.forEach(h => { if (h.hafta != null && !tarihMi(h.hafta)) h.hafta = ""; });
  // Sprint: tarihler geçerli olmalı (yoksa "NaN gün kaldı"); geçmiş kayıtlarda ad ve puanlar
  // (adı olmayan eski bir kayıt iş modunda uygulamanın hiç açılmamasına yol açıyordu)
  if (!v.sprint || typeof v.sprint !== "object" || Array.isArray(v.sprint) || !tarihMi(v.sprint.bas) || !tarihMi(v.sprint.bit)) v.sprint = yeniSprint(1);
  metin(v.sprint, "ad");
  if (!v.sprint.ad) v.sprint.ad = `Sprint ${+v.sprint.no || 1}`;
  metin(v.sprint, "hedef");
  sayi(v.sprint, "kapasite", 1, 1000, 20);
  v.sprintGecmis.forEach((s, i) => {
    metin(s, "ad");
    if (!s.ad) s.ad = `Sprint ${i + 1}`;
    sayi(s, "biten", 0, 1e6, 0);
    sayi(s, "toplam", 0, 1e6, 0);
  });
  return v;
}
function dbOku() {
  try {
    const v = JSON.parse(localStorage.getItem(DB_KEY));
    if (v && v.users && typeof v.users === "object") return v;
  } catch (e) {}
  return { users: {}, aktif: null };
}
let db = dbOku();
let S = null;
let yerelKayitHatasi = false;
function dbYaz() {
  clearTimeout(kaydetZamani);
  kaydetZamani = null;
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    yerelKayitHatasi = false;
    return true;
  } catch (e) {
    if (!yerelKayitHatasi) bilgiGoster(ceviri("m.yerel_hata", null, "Değişiklikler bu cihaza kaydedilemedi. Yedek indir ve depolama alanını kontrol et."));
    yerelKayitHatasi = true;
    return false;
  }
}
let kaydetZamani;
function kaydet() {
  if (!S) return;
  clearTimeout(kaydetZamani);
  kaydetZamani = setTimeout(dbYaz, 150);
  bulutKaydetPlanla();
  otomatikYedekPlanla(); // en fazla saatte bir, sadece veri değiştiyse
}
addEventListener("pagehide", () => { if (S) { dbYaz(); bulutKaydetHemen(); } });

