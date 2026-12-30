// ================= POMODORO =================
let pomo = { mod: "focus", kalan: 25*60, toplam: 25*60, calisiyor: false, interval: null, tur: 0 };

function pomoAyarlari() { return (S && S.pomo) ? S.pomo : POMO_DEFAULTS; }
// Veri dışarıdan değiştiğinde (yedekten geri yükleme, başka cihazdan senkron) çalışmayan
// pomodoro sayacını yeni ayarlardaki süreye getir (eskiden eski süreyle devam ediyordu)
function pomoAyarlaraGoreSifirla() {
  if (pomo.calisiyor) return;
  pomo.toplam = pomoSure(pomo.mod);
  pomo.kalan = pomo.toplam;
}
function pomoAyarFormDoldur() {
  const form = $("pomodoroAyarDlg") && $("pomodoroAyarDlg").querySelector("form");
  if (!form) return;
  const a = pomoAyarlari();
  ["focus", "short", "long", "cycle", "sound", "auto"].forEach(k => {
    const el = form.querySelector(`[name=${k}]`);
    if (el && a[k] != null) el.value = a[k];
  });
}
// Pomodoro'ya ders bağlıysa odak süresi o dersin süresidir (ör. 09:00–09:50 → 50 dk).
// 5 dk'dan kısa ya da 4 saatten uzun (hatalı) dersler için ayardaki odak süresi kullanılır.
function pomoDersDk() {
  const b = S && S.pomo && S.pomo.bind;
  if (!b || b.tip !== "ders") return null;
  const d = bul("dersler", b.id);
  const dk = d ? dersSuresi(d) : 0;
  return dk >= 5 && dk <= 240 ? dk : null;
}
function pomoSure(mod) {
  const a = pomoAyarlari();
  if (mod === "focus") return (pomoDersDk() || +a.focus || 25) * 60;
  if (mod === "short") return (+a.short || 5) * 60;
  if (mod === "long") return (+a.long || 15) * 60;
  return 25 * 60;
}
// Ders seçilince / seçim kaldırılınca sayaç o dersin süresine (ya da ayardaki süreye) geçer.
// Sayaç çalışıyorsa dokunulmaz; yeni süre bir sonraki odak turunda geçerli olur.
function pomoSureyiBagaGoreAyarla() {
  const dk = pomoDersDk();
  if (pomo.calisiyor) {
    if (dk) bilgiGoster(`${ceviri("m.sayac_calisiyor", null, "Sayaç çalışıyor:")} ${dersSureMetni(dk)} ${ceviri("m.bir_sonraki_odak_turunda_uygulanacak", null, "bir sonraki odak turunda uygulanacak.")}`);
    return;
  }
  // Molada ders seçildiyse odağa geç; aksi halde sadece odak süresini güncelle
  if (dk && pomo.mod !== "focus") { pomoModDegistir("focus"); return; }
  if (pomo.mod === "focus") {
    pomo.toplam = pomoSure("focus");
    pomo.kalan = pomo.toplam;
    pomoRender();
  }
}
function pomoModEtiket(mod) { return mod === "focus" ? ceviri("m.odak", null, "Odak") : mod === "short" ? ceviri("m.kisa_mola", null, "Kısa Mola") : ceviri("m.uzun_mola", null, "Uzun Mola"); }
function pomoBugun() {
  if (!S || !S.pomo || !S.pomo.stats) return { sayi: 0, dk: 0 };
  return S.pomo.stats[todayKey] || { sayi: 0, dk: 0 };
}
// Bu haftanın (Pazartesi başlangıçlı) gün anahtarları ve Pazartesi'nin anahtarı
function haftaGunleriKey() {
  const pzt = tarihOku(todayKey);
  pzt.setDate(pzt.getDate() + (pzt.getDay() === 0 ? -6 : 1 - pzt.getDay()));
  return [...Array(7)].map((_, i) => { const d = new Date(pzt); d.setDate(pzt.getDate() + i); return tarihKey(d); });
}
const haftaBasiKey = () => haftaGunleriKey()[0];
function pomoHaftaToplam(alan = "sayi") {
  if (!S || !S.pomo || !S.pomo.stats) return 0;
  return haftaGunleriKey().reduce((t, k) => t + ((S.pomo.stats[k] && +S.pomo.stats[k][alan]) || 0), 0);
}
function pomoStatsGuncelle() {
  const b = pomoBugun(); const hafta = pomoHaftaToplam();
  if ($("pomoBugun")) $("pomoBugun").textContent = b.sayi;
  if ($("pomoBugunDk")) $("pomoBugunDk").textContent = b.dk;
  if ($("pomoHafta")) $("pomoHafta").textContent = hafta;
  if ($("pomoGecmisDlg")?.open) pomoGecmisCiz();
}
function pomoGecmisCiz() {
  const alan = $("pomoGecmis");
  if (!alan || !S) return;
  const gun = tarihKey(new Date());
  const { dk = 0, sayi: tur = 0 } = S.pomo?.stats?.[gun] || {};
  const kayitlar = istOturumlar([gun]).sort((a, b) => Date.parse(b.z) - Date.parse(a.z));
  const ozet = ceviri("m.odak_ozet", { dk, tur }, "{dk} dk odak · {tur} tamamlanan tur");
  const satirlar = kayitlar.map(o => {
    const bitis = new Date(o.z);
    const durum = o.kismi ? ceviri("m.odak_kismi", null, "Erken bitirildi") : ceviri("m.odak_tam", null, "Tamamlandı");
    const sure = ceviri("m.odak_dk", { dk: o.dk }, "{dk} dk");
    return `<li><time datetime="${bitis.toISOString()}">${pad(bitis.getHours())}:${pad(bitis.getMinutes())}</time>
      <span>${esc(istKonuAdi(o).ad)}<small>${esc(durum)}</small></span><strong>${esc(sure)}</strong></li>`;
  }).join("");
  // Eski yedeklerde veya 400 kayıt sınırında günlük toplam ayrıntılardan fazla olabilir.
  const eksik = dk - kayitlar.reduce((toplam, o) => toplam + Number(o.dk), 0);
  const not = eksik > 0 ? ceviri("m.odak_eksik", { dk: eksik }, "{dk} dk için oturum ayrıntısı yok.")
    : !satirlar ? ceviri("m.odak_bos", null, "Bugün henüz odak oturumu kaydedilmedi.") : "";
  alan.innerHTML = `<strong>${esc(ozet)}</strong>${satirlar ? `<ol>${satirlar}</ol>` : ""}${not ? `<p>${esc(not)}</p>` : ""}`;
}
function pomoKaydet(mod, kismiDk = null) {
  if (!S) return;
  if (!S.pomo) S.pomo = { ...POMO_DEFAULTS, stats: {}, bind: null };
  if (!S.pomo.stats) S.pomo.stats = {};
  if (mod === "focus") {
    // Turun bittiği günün anahtarı (sayfa gece yarısından önce açıldıysa todayKey eski kalır)
    const gun = tarihKey(new Date());
    const b = S.pomo.stats[gun] || { sayi: 0, dk: 0 };
    const tamTur = kismiDk === null;
    // Tam turda başlangıçtaki süreyi, sıfırlamada yalnızca çalışılan dakikaları ekle.
    const dk = kismiDk ?? Math.max(1, Math.round(pomo.toplam / 60));
    if (tamTur) b.sayi += 1;
    b.dk += dk;
    S.pomo.stats[gun] = b;
    // İstatistikler için tur kaydı: ne zaman bitti, kaç dk, neye bağlıydı (son 400 tur)
    const bag = S.pomo.bind && ["gorev", "ders", "proje"].includes(S.pomo.bind.tip) ? S.pomo.bind : null;
    if (!Array.isArray(S.pomo.oturumlar)) S.pomo.oturumlar = [];
    S.pomo.oturumlar.push({ z: new Date().toISOString(), dk, ...(!tamTur && { kismi: true }), ...(bag ? { tip: bag.tip, id: bag.id } : {}) });
    if (S.pomo.oturumlar.length > 400) S.pomo.oturumlar.splice(0, S.pomo.oturumlar.length - 400);
    // Pomodoro bir göreve bağlıysa, odak süresini o göreve de yaz (görev başına toplam çalışma)
    if (S.pomo.bind && S.pomo.bind.tip === "gorev") {
      const g = (S.tasks || []).find(t => t.id === S.pomo.bind.id);
      if (g) {
        g.odakDk = (+g.odakDk || 0) + dk;
        if (tamTur) g.pomo = (+g.pomo || 0) + 1;
      }
    }
    if (tamTur) {
      pomo.tur += 1;
      bildirimEkle("success", ceviri("m.pomodoro_tamamlandi", null, "Pomodoro tamamlandı 🍅"), `${ceviri("m.bir_odak_turu_bitti_toplam", null, "Bir odak turu bitti. Toplam:")} ${b.sayi}`, "pomo-" + gun + "-" + b.sayi);
    }
  }
  kaydet();
}
function cevresiHesapla(cevre, oran) { return cevre * (1 - oran); }
const SAYFA_BASLIGI = document.title;
const POMO_CEVRE = 2 * Math.PI * 88;
function pomoKalanMetni() {
  const sn = Math.ceil(pomo.kalan);
  return `${pad(Math.floor(sn / 60))}:${pad(sn % 60)}`;
}
// Saniyede bir çalışan hafif güncelleme: sadece süre, halka ve sekme başlığı.
// (Eskiden her saniye tüm kart, düğmeler ve istatistikler yeniden çiziliyordu.)
function pomoTick() {
  const timeEl = $("pomoTime");
  const sure = pomoKalanMetni();
  if (timeEl) timeEl.textContent = sure;
  const ring = $("pomoRingFg");
  if (ring) {
    const oran = pomo.toplam > 0 ? (pomo.kalan / pomo.toplam) : 1;
    ring.style.strokeDashoffset = cevresiHesapla(POMO_CEVRE, oran);
  }
  document.title = pomo.calisiyor ? `${sure} · ${pomoModEtiket(pomo.mod)} — AYVEX` : SAYFA_BASLIGI;
  odak3dHudGuncelle(sure);
}
function pomoRender() {
  const card = $("pomodoroCard"); const timeEl = $("pomoTime");
  const labelEl = $("pomoModeLabel"); const ring = $("pomoRingFg");
  if (!card || !timeEl) return;
  card.classList.remove("mode-focus", "mode-short", "mode-long");
  card.classList.add("mode-" + pomo.mod);
  if (labelEl) labelEl.textContent = pomoModEtiket(pomo.mod);
  if (ring) ring.style.strokeDasharray = POMO_CEVRE;
  pomoBindRender();
  pomoTick();
  const startBtn = $("pomoStart");
  if (startBtn) {
    startBtn.innerHTML = pomo.calisiyor
      ? `<svg width="18" height="18"><use href="#i-pause"/></svg><span id="pomoStartLabel">${ceviri("m.duraklat", null, "Duraklat")}</span>`
      : `<svg width="18" height="18"><use href="#i-play"/></svg><span id="pomoStartLabel">${ceviri("m.baslat", null, "Başlat")}</span>`;
  }
  pomoStatsGuncelle();
}
function pomoModDegistir(mod) {
  pomoSayaciDurdur();
  pomo.mod = mod;
  pomo.toplam = pomoSure(mod);
  pomo.kalan = pomo.toplam;
  document.querySelectorAll(".pomo-tab").forEach(t => t.classList.toggle("on", t.dataset.mode === mod));
  pomoRender();
}
function pomoBaslat() {
  if (pomo.calisiyor) return;
  pomo.calisiyor = true;
  // Bitiş anını sakla; kalan süre her tikte saatten hesaplanır. Tarayıcı arka plandaki
  // sekmelerde setInterval'i yavaşlattığı için eski "her saniye -1" yöntemi geri kalıyordu.
  pomo.bitis = Date.now() + Math.round(pomo.kalan * 1000);
  pomoRender();
  pomo.interval = setInterval(() => {
    pomo.kalan = pomoKalanSaniye();
    if (pomo.kalan <= 0) { pomoBitti(true); return; }
    pomoTick();
  }, 250);
}
function pomoKalanSaniye() {
  return Math.min(pomo.toplam, Math.max(0, (pomo.bitis - Date.now()) / 1000));
}
function pomoSayaciDurdur() {
  // Son ekran güncellemesi gecikmiş olabilir. Duraklarken kesirli saniyeyi de koru.
  if (pomo.calisiyor) pomo.kalan = pomoKalanSaniye();
  pomo.calisiyor = false;
  if (pomo.interval) clearInterval(pomo.interval);
  pomo.interval = null;
}
function pomoDurdur() {
  pomoSayaciDurdur();
  pomoRender();
}
function pomoSifirla() {
  pomoSayaciDurdur();
  const dk = Math.floor((pomo.toplam - pomo.kalan) / 60);
  pomo.kalan = pomo.toplam;
  if (S && pomo.mod === "focus" && dk > 0) {
    pomoKaydet("focus", dk);
    const mesaj = ceviri("m.odak_eklendi", { dk }, "Toplam odak sürene {dk} dk eklendi.");
    if ($("odak3dOverlay") && !$("odak3dOverlay").hidden) odak3dBildir(mesaj);
    else bilgiGoster(mesaj);
    ciz();
  } else pomoRender();
}
let sesCtx = null; // Tek bir AudioContext kullan; her seferinde yenisini açmak kaynak sızdırıyordu
function pomoSesCal() {
  try {
    if (!sesCtx) sesCtx = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = sesCtx;
    if (ctx.state === "suspended") ctx.resume();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = "sine"; o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.8);
    setTimeout(() => {
      const o2 = ctx.createOscillator(); const g2 = ctx.createGain();
      o2.connect(g2); g2.connect(ctx.destination);
      o2.type = "sine"; o2.frequency.value = 1100;
      g2.gain.setValueAtTime(0.15, ctx.currentTime);
      g2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      o2.start(ctx.currentTime); o2.stop(ctx.currentTime + 0.6);
    }, 250);
  } catch (e) {}
}
// tamamlandi=false ise kullanıcı "Atla"ya basmıştır: tur istatistiğe sayılmaz, ses çalmaz.
function pomoBitti(tamamlandi) {
  pomoSayaciDurdur();
  const a = pomoAyarlari();
  if (tamamlandi && a.sound === "on") pomoSesCal();
  if (tamamlandi && pomo.mod === "focus") pomoKaydet("focus");
  if (pomo.mod === "focus") {
    const turSayi = +a.cycle || 4;
    if (pomo.tur > 0 && pomo.tur % turSayi === 0) pomoModDegistir("long");
    else pomoModDegistir("short");
  } else {
    pomoModDegistir("focus");
  }
  if (tamamlandi && a.auto === "on") setTimeout(() => pomoBaslat(), 600);
  document.title = SAYFA_BASLIGI;
  // Odak süresi, görevin ⏱️ süresi, seri ve aylık rapor hemen güncellensin
  if (tamamlandi && S) ciz();
}
function pomoBindRender() {
  const btn = document.querySelector(".pomo-bind-btn");
  if (!btn) return;
  const label = $("pomoBindLabel");
  if (!label) return;
  if (S && S.pomo && S.pomo.bind) {
    const { tip, id } = S.pomo.bind;
    let ad2 = "";
    if (tip === "gorev") { const t = bul("tasks", id); ad2 = t ? t.t : ""; }
    else if (tip === "ders") { const d = bul("dersler", id); ad2 = d ? d.ad + (pomoDersDk() ? ` · ${dersSureMetni(pomoDersDk())}` : "") : ""; }
    else if (tip === "proje") ad2 = projeAdi(id);
    if (!ad2) {
      // Bağlı kayıt silinmiş (ör. başka cihazdan): seçimi bırak, "Seçili" yazısı asılı kalmasın
      S.pomo.bind = null;
      label.textContent = ceviri("m.gorev_ders_sec", null, "Görev/Ders seç");
      btn.classList.remove("active");
      return;
    }
    label.textContent = ad2;
    btn.classList.add("active");
  } else {
    label.textContent = ceviri("m.gorev_ders_sec", null, "Görev/Ders seç");
    btn.classList.remove("active");
  }
}
function pomoBindAc() {
  const list = $("pomoBindList");
  if (!list || !S) return;
  let aktifTab = document.querySelector(".pomo-bind-tab.on");
  // Moda ait olmayan sekme seçili kaldıysa (ör. iş modunda "Dersler") Görevler'e dön
  const yanlisSekme = aktifTab && aktifTab.classList.contains(S.mode === "work" ? "menu-ogrenci" : "menu-is");
  if (!aktifTab || yanlisSekme) {
    document.querySelectorAll(".pomo-bind-tab").forEach(t => t.classList.toggle("on", t.dataset.bindTab === "gorev"));
    aktifTab = document.querySelector(".pomo-bind-tab.on");
  }
  const tip = aktifTab ? aktifTab.dataset.bindTab : "gorev";
  if (tip === "proje") {
    const items = S.projeler.filter(p => p.durum !== "tamam");
    list.innerHTML = items.length
      ? items.map(p => `<button type="button" class="pomo-bind-item ders" data-pomo-bind="proje" data-id="${p.id}"><span class="pbi-dot"></span><span>${esc(p.ad)}</span></button>`).join("")
      : `<p class="pomo-bind-empty">${ceviri("m.acik_proje_yok", null, "Açık proje yok.")}</p>`;
    return;
  }
  if (tip === "gorev") {
    const items = (S.tasks || []).filter(t => !t.done);
    list.innerHTML = items.length
      ? items.map(t => `<button type="button" class="pomo-bind-item" data-pomo-bind="gorev" data-id="${t.id}"><span class="pbi-dot"></span><span>${esc(t.t)}</span></button>`).join("")
      : `<p class="pomo-bind-empty">${ceviri("m.bekleyen_gorev_yok", null, "Bekleyen görev yok.")}</p>`;
  } else {
    const items = (S.dersler || []);
    list.innerHTML = items.length
      ? items.slice().sort((a, b) => ((+a.gun + 6) % 7) - ((+b.gun + 6) % 7) || dersSirala(a, b)).map(d => `<button type="button" class="pomo-bind-item ders" data-pomo-bind="ders" data-id="${d.id}"><span class="pbi-dot"></span><span>${esc(d.ad)}${d.kod ? ` · ${esc(d.kod)}` : ""}<small class="pbi-sure">${GUNLER_KISA[+d.gun] || ""} ${esc(d.bas)}–${esc(d.bit)} · ${dersSureMetni(dersSuresi(d))}</small></span></button>`).join("")
      : `<p class="pomo-bind-empty">${ceviri("m.henuz_ders_yok", null, "Henüz ders yok.")}</p>`;
  }
}

// ================= 3D ODAK UZAYI (sahne3d.js köprüsü + etkileşimli masa + ortam sesi) =================
function o3dOku(anahtar, varsayilan) {
  try { const v = localStorage.getItem(anahtar); return v != null ? v : varsayilan; } catch (_) { return varsayilan; }
}
function o3dYaz(anahtar, deger) {
  try { if (deger) localStorage.setItem(anahtar, deger); else localStorage.removeItem(anahtar); } catch (_) {}
}
let odak3dSahneTur = (() => { const s = o3dOku("ayvex-odak3d-sahne", "masa"); return (s === "masa" || s === "saat") ? s : "masa"; })();
let odak3dEkranMod = (() => { const s = o3dOku("ayvex-odak3d-ekran", "gorev"); return ["gorev", "kod", "foto"].includes(s) ? s : "gorev"; })();
let odak3dLambaMod = (() => { const s = o3dOku("ayvex-odak3d-lamba", "sicak"); return ["sicak", "net", "mor", "kapali"].includes(s) ? s : "sicak"; })();
let odak3dPcFoto = o3dOku("ayvex-odak3d-pcfoto", "");
let odak3dCerceveFoto = o3dOku("ayvex-odak3d-cerceve", "");
let odak3dPcYakin = false;
let odak3dSesMod = "kapali"; // kapali | yagmur | kahve
let odak3dBildiriZaman = null;

function odak3dBildir(metin) {
  const el = $("odak3dBildiri");
  if (!el) return;
  el.textContent = metin;
  el.hidden = false;
  clearTimeout(odak3dBildiriZaman);
  odak3dBildiriZaman = setTimeout(() => { el.hidden = true; }, 2200);
}

// Sıfır dış dosyalı Web Audio ortam sesi (Yağmur / Derin Odak kahverengi gürültüsü)
let o3dSesKaynak = null, o3dSesKazanc = null;
function odak3dSesDurdur() {
  try {
    if (o3dSesKaynak) { o3dSesKaynak.stop(); o3dSesKaynak.disconnect(); }
    if (o3dSesKazanc) o3dSesKazanc.disconnect();
  } catch (_) {}
  o3dSesKaynak = null;
  o3dSesKazanc = null;
}
function odak3dSesUygula(mod) {
  odak3dSesDurdur();
  odak3dSesMod = ["yagmur", "kahve"].includes(mod) ? mod : "kapali";
  if (odak3dSesMod === "kapali") { odak3dHudGuncelle(); return; }
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sesCtx) sesCtx = new AudioCtx();
    if (sesCtx.state === "suspended") sesCtx.resume();
    const sr = sesCtx.sampleRate || 44100;
    const buf = sesCtx.createBuffer(1, sr * 3, sr);
    const data = buf.getChannelData(0);
    let son = 0;
    for (let i = 0; i < data.length; i++) {
      const beyaz = Math.random() * 2 - 1;
      son = (son + 0.04 * beyaz) / 1.04;
      data[i] = odak3dSesMod === "yagmur" ? (beyaz * 0.25 + son * 1.4) : (son * 2.8);
    }
    const src = sesCtx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filtre = sesCtx.createBiquadFilter();
    filtre.type = odak3dSesMod === "yagmur" ? "bandpass" : "lowpass";
    filtre.frequency.value = odak3dSesMod === "yagmur" ? 950 : 260;
    filtre.Q.value = odak3dSesMod === "yagmur" ? 0.55 : 0.7;
    const gain = sesCtx.createGain();
    gain.gain.value = odak3dSesMod === "yagmur" ? 0.09 : 0.14;
    src.connect(filtre);
    filtre.connect(gain);
    gain.connect(sesCtx.destination);
    src.start();
    o3dSesKaynak = src;
    o3dSesKazanc = gain;
  } catch (_) {}
  odak3dHudGuncelle();
}
function odak3dSesDegistir() {
  const sira = ["kapali", "yagmur", "kahve"];
  const yeni = sira[(sira.indexOf(odak3dSesMod) + 1) % sira.length];
  odak3dSesUygula(yeni);
  const etiket = yeni === "yagmur" ? ceviri("o3d.sesYagmur", null, "🌧️ Yağmur")
    : yeni === "kahve" ? ceviri("o3d.sesKahve", null, "🌊 Derin Odak")
    : ceviri("o3d.sesKapali", null, "🔇 Ses");
  odak3dBildir(etiket);
}

// Fotoğrafı tarayıcıda küçültüp JPEG data URL olarak hazırla (kotayı şişirmez)
function odak3dResimKucult(dosya, maksW, maksH) {
  return new Promise((coz, reddet) => {
    if (!dosya || !String(dosya.type || "").startsWith("image/")) { reddet(new Error("resim değil")); return; }
    const adres = URL.createObjectURL(dosya);
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = maksW; c.height = maksH;
        const ctx = c.getContext("2d");
        const ir = img.naturalWidth / (img.naturalHeight || 1);
        const cr = maksW / maksH;
        let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
        if (ir > cr) { sw = img.naturalHeight * cr; sx = (img.naturalWidth - sw) / 2; }
        else { sh = img.naturalWidth / cr; sy = (img.naturalHeight - sh) / 2; }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, maksW, maksH);
        coz(c.toDataURL("image/jpeg", 0.82));
      } catch (e) { reddet(e); }
      finally { URL.revokeObjectURL(adres); }
    };
    img.onerror = () => { URL.revokeObjectURL(adres); reddet(new Error("okunamadı")); };
    img.src = adres;
  });
}

function odak3dSahneDegistir(tur) {
  if (tur !== "masa" && tur !== "saat") return;
  odak3dSahneTur = tur;
  odak3dPcYakin = false;
  o3dYaz("ayvex-odak3d-sahne", tur);
  odak3dHudGuncelle();
}
function odak3dEkranDegistir(mod) {
  if (!["gorev", "kod", "foto"].includes(mod)) return;
  odak3dEkranMod = mod;
  o3dYaz("ayvex-odak3d-ekran", mod);
  odak3dHudGuncelle();
}
function odak3dLambaDegistir() {
  const sira = ["sicak", "net", "mor", "kapali"];
  odak3dLambaMod = sira[(sira.indexOf(odak3dLambaMod) + 1) % sira.length];
  o3dYaz("ayvex-odak3d-lamba", odak3dLambaMod);
  odak3dHudGuncelle();
  const etiket = {
    sicak: ceviri("o3d.lambaSicak", null, "💡 Sıcak"),
    net: ceviri("o3d.lambaNet", null, "💡 Net"),
    mor: ceviri("o3d.lambaMor", null, "💡 Gece"),
    kapali: ceviri("o3d.lambaKapali", null, "💡 Kapalı"),
  }[odak3dLambaMod];
  odak3dBildir(etiket);
}
function odak3dPcYakinDegistir(deger) {
  odak3dPcYakin = typeof deger === "boolean" ? deger : !odak3dPcYakin;
  odak3dHudGuncelle();
}

// 3D nesneye tıklanınca (sahne3d.js Raycaster'dan çağrılır)
window.AYVEX_3D_TIK = nesne => {
  if (nesne === "laptop") {
    odak3dPcYakinDegistir();
    odak3dBildir(odak3dPcYakin ? ceviri("o3d.pcYakinMesaj", null, "🖥️ PC ekranına odaklanıldı") : ceviri("o3d.masaGorunum", null, "🪑 Masa görünümüne dönüldü"));
  } else if (nesne === "lamba") {
    odak3dLambaDegistir();
  } else if (nesne === "sayac") {
    if (pomo.calisiyor) { pomoDurdur(); odak3dBildir(ceviri("o3d.sayacDurdu", null, "⏸️ Sayaç duraklatıldı")); }
    else { pomoBaslat(); odak3dBildir(ceviri("o3d.sayacBasladi", null, "▶️ Odak sayacı başladı")); }
  } else if (nesne === "kupa") {
    odak3dBildir(ceviri("o3d.kahveTaze", null, "☕ Kahve tazelendi, iyi odaklanmalar!"));
  } else if (nesne === "cerceve") {
    if ($("odak3dCerceveIn")) $("odak3dCerceveIn").click();
  }
};

function odak3dDurumVerisi() {
  const sure = pomoKalanMetni();
  // Her saniye tüm listeyi sıralamadan önce açık, sonra biten ilk beş görev.
  const gorevler = [];
  for (const done of [false, true]) {
    for (const g of S?.tasks || []) {
      if (gorevler.length === 5) break;
      if (!!g.done === done) gorevler.push({ t: g.t, done });
    }
  }
  return {
    mod: pomo.mod,
    isModu: !!(S && S.mode === "work"),
    oran: pomo.toplam > 0 ? (1 - pomo.kalan / pomo.toplam) : 0,
    calisiyor: !!pomo.calisiyor,
    uydu: pomoBugun().sayi,
    sahne: odak3dSahneTur,
    ekranMod: odak3dEkranMod,
    lambaMod: odak3dLambaMod,
    pcYakin: odak3dPcYakin,
    pcFoto: odak3dPcFoto,
    cerceveFoto: odak3dCerceveFoto,
    gorevler,
    sure,
    fotoIpucu: ceviri("o3d.fotoIpucu", null, "Alttaki PC Foto düğmesinden fotoğraf yükle"),
    bosGorev: ceviri("o3d.bosGorev", null, "Odaklanmaya hazırsın!"),
  };
}
function odak3dHudGuncelle(sureMetni) {
  const ov = $("odak3dOverlay");
  if (!ov || ov.hidden) return;
  const sure = sureMetni || pomoKalanMetni();
  if ($("odak3dSure")) $("odak3dSure").textContent = sure;
  if ($("odak3dMod")) $("odak3dMod").textContent = pomoModEtiket(pomo.mod);
  const bagEl = $("odak3dBag");
  if (bagEl) {
    const bindText = $("pomoBindLabel") && document.querySelector(".pomo-bind-btn.active") ? $("pomoBindLabel").textContent : "";
    bagEl.textContent = bindText;
    bagEl.hidden = !bindText;
  }
  if ($("odak3dUydu")) {
    const sayi = pomoBugun().sayi;
    $("odak3dUydu").textContent = odak3dSahneTur === "saat"
      ? ceviri("o3d.saatTur", { sayi }, "⚙️ {sayi} tur tamamlandı")
      : ceviri("o3d.masaOdul", { sayi }, "📚 {sayi} kitap masada");
  }
  if ($("odak3dMasaBar")) $("odak3dMasaBar").hidden = odak3dSahneTur !== "masa";
  document.querySelectorAll("[data-o3d-sahne]").forEach(b => {
    const on = b.dataset.o3dSahne === odak3dSahneTur;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
  document.querySelectorAll("[data-o3d-ekran]").forEach(b => {
    const on = b.dataset.o3dEkran === odak3dEkranMod;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
  if ($("odak3dPcFotoSil")) $("odak3dPcFotoSil").hidden = !odak3dPcFoto;
  if ($("odak3dCerceveSil")) $("odak3dCerceveSil").hidden = !odak3dCerceveFoto;
  if ($("odak3dLambaBtn")) {
    $("odak3dLambaBtn").textContent = {
      sicak: ceviri("o3d.lambaSicak", null, "💡 Sıcak"),
      net: ceviri("o3d.lambaNet", null, "💡 Net"),
      mor: ceviri("o3d.lambaMor", null, "💡 Gece"),
      kapali: ceviri("o3d.lambaKapali", null, "💡 Kapalı"),
    }[odak3dLambaMod];
  }
  if ($("odak3dSesBtn")) {
    $("odak3dSesBtn").textContent = odak3dSesMod === "yagmur" ? ceviri("o3d.sesYagmur", null, "🌧️ Yağmur")
      : odak3dSesMod === "kahve" ? ceviri("o3d.sesKahve", null, "🌊 Derin Odak")
      : ceviri("o3d.sesKapali", null, "🔇 Ses");
    $("odak3dSesBtn").classList.toggle("on", odak3dSesMod !== "kapali");
  }
  if ($("odak3dPcYakinBtn")) {
    $("odak3dPcYakinBtn").classList.toggle("on", odak3dPcYakin);
    $("odak3dPcYakinBtn").textContent = odak3dPcYakin ? ceviri("o3d.pcUzak", null, "🪑 Masa") : ceviri("o3d.pcYakin", null, "🔍 PC");
  }
  document.querySelectorAll("[data-o3d-mode]").forEach(b => b.classList.toggle("on", b.dataset.o3dMode === pomo.mod));
  const btn = $("odak3dBaslatBtn");
  if (btn) {
    btn.innerHTML = pomo.calisiyor
      ? `<svg width="18" height="18"><use href="#i-pause"/></svg><span>${ceviri("m.duraklat", null, "Duraklat")}</span>`
      : `<svg width="18" height="18"><use href="#i-play"/></svg><span>${ceviri("m.baslat", null, "Başlat")}</span>`;
  }
  if (window.AYVEX_3D && window.AYVEX_3D.odakGuncelle) window.AYVEX_3D.odakGuncelle(odak3dDurumVerisi());
}
async function odak3dAc() {
  const ov = $("odak3dOverlay");
  if (!ov) return;
  ov.hidden = false;
  document.body.setAttribute("data-odak3d", "true");
  const durumEl = $("odak3dDurum");
  if (durumEl) { durumEl.textContent = ceviri("o3d.yukleniyor", null, "3D uzay hazırlanıyor…"); durumEl.hidden = false; }
  odak3dHudGuncelle();
  if (!window.AYVEX_3D || !window.AYVEX_3D.odakAc) {
    if (durumEl) durumEl.textContent = ceviri("o3d.hata", null, "3D sahne yüklenemedi (internet veya WebGL desteği gerekli).");
    return;
  }
  const ok = await window.AYVEX_3D.odakAc(odak3dDurumVerisi());
  if (durumEl) {
    if (ok) durumEl.hidden = true;
    else durumEl.textContent = ceviri("o3d.hata", null, "3D sahne yüklenemedi (internet veya WebGL desteği gerekli).");
  }
}
function odak3dKapat() {
  const ov = $("odak3dOverlay");
  if (!ov || ov.hidden) return;
  ov.hidden = true;
  odak3dPcYakin = false;
  odak3dSesUygula("kapali");
  document.body.removeAttribute("data-odak3d");
  if (window.AYVEX_3D && window.AYVEX_3D.odakKapat) window.AYVEX_3D.odakKapat();
}
document.addEventListener("keydown", e => { if (e.key === "Escape") odak3dKapat(); });
if ($("odak3dPcFotoIn")) $("odak3dPcFotoIn").addEventListener("change", async e => {
  const dosya = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!dosya) return;
  try {
    odak3dPcFoto = await odak3dResimKucult(dosya, 640, 400);
    o3dYaz("ayvex-odak3d-pcfoto", odak3dPcFoto);
    odak3dEkranMod = "foto";
    o3dYaz("ayvex-odak3d-ekran", "foto");
    odak3dHudGuncelle();
    odak3dBildir(ceviri("o3d.fotoYuklendi", null, "Fotoğraf uygulandı!"));
  } catch (_) {
    odak3dBildir(ceviri("o3d.fotoHata", null, "Resim dosyası okunamadı."));
  }
});
if ($("odak3dCerceveIn")) $("odak3dCerceveIn").addEventListener("change", async e => {
  const dosya = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!dosya) return;
  try {
    odak3dCerceveFoto = await odak3dResimKucult(dosya, 360, 450);
    o3dYaz("ayvex-odak3d-cerceve", odak3dCerceveFoto);
    odak3dHudGuncelle();
    odak3dBildir(ceviri("o3d.fotoYuklendi", null, "Fotoğraf uygulandı!"));
  } catch (_) {
    odak3dBildir(ceviri("o3d.fotoHata", null, "Resim dosyası okunamadı."));
  }
});

