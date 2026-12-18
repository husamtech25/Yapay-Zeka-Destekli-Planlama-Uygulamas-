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
}
function pomoKaydet(tamamlananMod) {
  if (!S) return;
  if (!S.pomo) S.pomo = { ...POMO_DEFAULTS, stats: {}, bind: null };
  if (!S.pomo.stats) S.pomo.stats = {};
  if (tamamlananMod === "focus") {
    // Turun bittiği günün anahtarı (sayfa gece yarısından önce açıldıysa todayKey eski kalır)
    const gun = tarihKey(new Date());
    const b = S.pomo.stats[gun] || { sayi: 0, dk: 0 };
    b.sayi += 1;
    // Ayardaki değil, bu turun başladığı andaki gerçek süre (tur sırasında ayar değişebilir)
    const dk = Math.max(1, Math.round((+pomo.toplam || 0) / 60)) || (+pomoAyarlari().focus || 25);
    b.dk += dk;
    S.pomo.stats[gun] = b;
    // İstatistikler için tur kaydı: ne zaman bitti, kaç dk, neye bağlıydı (son 400 tur)
    const bag = S.pomo.bind && ["gorev", "ders", "proje"].includes(S.pomo.bind.tip) ? S.pomo.bind : null;
    if (!Array.isArray(S.pomo.oturumlar)) S.pomo.oturumlar = [];
    S.pomo.oturumlar.push({ z: new Date().toISOString(), dk, ...(bag ? { tip: bag.tip, id: bag.id } : {}) });
    if (S.pomo.oturumlar.length > 400) S.pomo.oturumlar.splice(0, S.pomo.oturumlar.length - 400);
    // Pomodoro bir göreve bağlıysa, odak süresini o göreve de yaz (görev başına toplam çalışma)
    if (S.pomo.bind && S.pomo.bind.tip === "gorev") {
      const g = (S.tasks || []).find(t => t.id === S.pomo.bind.id);
      if (g) { g.odakDk = (+g.odakDk || 0) + dk; g.pomo = (+g.pomo || 0) + 1; }
    }
    pomo.tur += 1;
    bildirimEkle("success", ceviri("m.pomodoro_tamamlandi", null, "Pomodoro tamamlandı 🍅"), `${ceviri("m.bir_odak_turu_bitti_toplam", null, "Bir odak turu bitti. Toplam:")} ${b.sayi}`, "pomo-" + gun + "-" + b.sayi);
  }
  kaydet();
}
function cevresiHesapla(cevre, oran) { return cevre * (1 - oran); }
const SAYFA_BASLIGI = document.title;
const POMO_CEVRE = 2 * Math.PI * 88;
// Saniyede bir çalışan hafif güncelleme: sadece süre, halka ve sekme başlığı.
// (Eskiden her saniye tüm kart, düğmeler ve istatistikler yeniden çiziliyordu.)
function pomoTick() {
  const timeEl = $("pomoTime");
  const sure = `${pad(Math.floor(pomo.kalan / 60))}:${pad(pomo.kalan % 60)}`;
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
  pomoTick();
  const startBtn = $("pomoStart");
  if (startBtn) {
    startBtn.innerHTML = pomo.calisiyor
      ? `<svg width="18" height="18"><use href="#i-pause"/></svg><span id="pomoStartLabel">${ceviri("m.duraklat", null, "Duraklat")}</span>`
      : `<svg width="18" height="18"><use href="#i-play"/></svg><span id="pomoStartLabel">${ceviri("m.baslat", null, "Başlat")}</span>`;
  }
  pomoStatsGuncelle();
  pomoBindRender();
  odak3dHudGuncelle();
}
function pomoModDegistir(mod) {
  pomo.mod = mod;
  pomo.toplam = pomoSure(mod);
  pomo.kalan = pomo.toplam;
  pomoDurdur();
  document.querySelectorAll(".pomo-tab").forEach(t => t.classList.toggle("on", t.dataset.mode === mod));
  pomoRender();
}
function pomoBaslat() {
  if (pomo.calisiyor) return;
  pomo.calisiyor = true;
  // Bitiş anını sakla; kalan süre her tikte saatten hesaplanır. Tarayıcı arka plandaki
  // sekmelerde setInterval'i yavaşlattığı için eski "her saniye -1" yöntemi geri kalıyordu.
  pomo.bitis = Date.now() + pomo.kalan * 1000;
  pomoRender();
  pomo.interval = setInterval(() => {
    pomo.kalan = Math.max(0, Math.round((pomo.bitis - Date.now()) / 1000));
    if (pomo.kalan <= 0) { pomoBitti(true); return; }
    pomoTick();
  }, 250);
}
function pomoDurdur() {
  pomo.calisiyor = false;
  if (pomo.interval) clearInterval(pomo.interval);
  pomo.interval = null;
  pomoRender();
}
function pomoSifirla() { pomoDurdur(); pomo.kalan = pomo.toplam; pomoRender(); }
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
  if (pomo.interval) clearInterval(pomo.interval);
  pomo.interval = null;
  pomo.calisiyor = false;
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

// ================= 3D ODAK UZAYI (sahne3d.js köprüsü) =================
function odak3dDurumVerisi() {
  return {
    mod: pomo.mod,
    isModu: !!(S && S.mode === "work"),
    oran: pomo.toplam > 0 ? (1 - pomo.kalan / pomo.toplam) : 0,
    calisiyor: !!pomo.calisiyor,
    uydu: pomoBugun().sayi,
  };
}
function odak3dHudGuncelle(sureMetni) {
  const ov = $("odak3dOverlay");
  if (!ov || ov.hidden) return;
  const sure = sureMetni || `${pad(Math.floor(pomo.kalan / 60))}:${pad(pomo.kalan % 60)}`;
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
    $("odak3dUydu").textContent = ceviri("o3d.uyduSayi", { sayi }, "🛰️ {sayi} uydu yörüngede");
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
  document.body.removeAttribute("data-odak3d");
  if (window.AYVEX_3D && window.AYVEX_3D.odakKapat) window.AYVEX_3D.odakKapat();
}
document.addEventListener("keydown", e => { if (e.key === "Escape") odak3dKapat(); });

