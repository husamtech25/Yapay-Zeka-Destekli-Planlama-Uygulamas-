// ================= İSTATİSTİKLER =================
// "İstatistikler" sayfası: seçilen dönemde (7 / 30 / 90 gün) odak süresi, tamamlanan görevler,
// aktif günler ve seri; önceki aynı uzunluktaki dönemle karşılaştırma; günlük grafikler, haftanın
// günleri, günün saatleri ve neye odaklanıldığı (Pomodoro tur kayıtları S.pomo.oturumlar'dan).
// Grafikler kütüphanesiz (HTML/CSS çubuklar): çevrimdışı çalışır, iki temada da okunur.
const IST_DONEMLER = [7, 30, 90];
let istDonem = (() => { try { const d = +localStorage.getItem("ayvex-ist-donem"); return IST_DONEMLER.includes(d) ? d : 7; } catch (e) { return 7; } })();

// Bugün dahil geriye doğru n günün anahtarları (eskiden yeniye)
function istGunler(n, bugun = new Date()) {
  return Array.from({ length: n }, (_, i) => tarihKey(new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() - (n - 1 - i))));
}
// Bir dönemin sayıları: günlük odak dk, günlük tamamlanan görev
function istDonemVerisi(gunler) {
  const kume = new Set(gunler);
  const odak = Object.fromEntries(gunler.map(g => [g, 0]));
  const tamam = Object.fromEntries(gunler.map(g => [g, 0]));
  Object.entries((S.pomo && S.pomo.stats) || {}).forEach(([g, v]) => { if (kume.has(g) && v) odak[g] = +v.dk || 0; });
  (S.tasks || []).forEach(t => {
    if (!t.done || !t.bitis) return;
    const g = tarihKey(new Date(t.bitis));
    if (kume.has(g)) tamam[g]++;
  });
  const toplamOdak = gunler.reduce((t, g) => t + odak[g], 0);
  const toplamTamam = gunler.reduce((t, g) => t + tamam[g], 0);
  const aktif = gunler.filter(g => odak[g] > 0 || tamam[g] > 0).length;
  return { gunler, odak, tamam, toplamOdak, toplamTamam, aktif };
}
// Pomodoro turları: dönem içindekiler, başlangıç saati ve neye bağlı olduğu
function istOturumlar(gunler) {
  const kume = new Set(gunler);
  return ((S.pomo && S.pomo.oturumlar) || []).map(o => {
    const bitis = new Date(o.z);
    const bas = new Date(bitis.getTime() - (+o.dk || 0) * 60000);
    return { ...o, bas, gun: tarihKey(bitis) };
  }).filter(o => kume.has(o.gun));
}
function istKonuAdi(o) {
  if (o.tip === "ders") { const d = bul("dersler", o.id); return d ? { ad: d.ad, ikon: "🎓" } : { ad: "Silinmiş ders", ikon: "🎓" }; }
  if (o.tip === "gorev") { const t = bul("tasks", o.id); return t ? { ad: t.t, ikon: "☑️" } : { ad: "Silinmiş görev", ikon: "☑️" }; }
  if (o.tip === "proje") return { ad: projeAdi(o.id) || "Silinmiş proje", ikon: "📁" };
  return { ad: "Serbest çalışma", ikon: "⏱️" };
}
// Yüzde değişim rozeti
function istFark(simdi, once) {
  if (!once && !simdi) return "";
  if (!once) return `<small class="ist-fark artis">yeni</small>`;
  const y = Math.round((simdi - once) / once * 100);
  if (y === 0) return `<small class="ist-fark">aynı</small>`;
  return `<small class="ist-fark ${y > 0 ? "artis" : "azalis"}">${y > 0 ? "▲" : "▼"} %${Math.abs(y)}</small>`;
}
// Dikey çubuk grafik. veriler: [{ etiket, deger, ipucu, vurgu }]
function istCubuklar(veriler, { birim = "", etiketAraligi = 1, bos = "Bu dönemde veri yok." } = {}) {
  const enCok = Math.max(0, ...veriler.map(v => v.deger));
  if (!enCok) return `<p class="ist-bos">${bos}</p>`;
  return `<div class="ist-cubuklar" style="--adet:${veriler.length}">${veriler.map((v, i) => `
    <div class="ist-cubuk${v.vurgu ? " vurgu" : ""}" title="${esc(v.ipucu || `${v.etiket}: ${v.deger}${birim}`)}">
      <span class="ist-cubuk-dolgu" style="height:${v.deger ? Math.max(3, Math.round(v.deger / enCok * 100)) : 0}%"></span>
      <span class="ist-cubuk-etiket">${i % etiketAraligi === 0 || i === veriler.length - 1 ? esc(v.etiket) : ""}</span>
    </div>`).join("")}</div>`;
}
// Yatay çubuk listesi. satirlar: [{ ad, ikon, deger, metin }]
function istYatay(satirlar, bos) {
  const enCok = Math.max(0, ...satirlar.map(s => s.deger));
  if (!enCok) return `<p class="ist-bos">${bos}</p>`;
  return `<ul class="ist-yatay">${satirlar.map(s => `<li>
      <span class="ist-yatay-ad">${s.ikon ? `<span aria-hidden="true">${s.ikon}</span> ` : ""}${esc(s.ad)}</span>
      <span class="ist-yatay-cubuk"><span style="width:${Math.max(2, Math.round(s.deger / enCok * 100))}%"></span></span>
      <span class="ist-yatay-deger">${esc(s.metin)}</span>
    </li>`).join("")}</ul>`;
}
const istKisaGun = k => { const d = tarihOku(k); return `${d.getDate()} ${aylar[d.getMonth()].slice(0, 3)}`; };

function istatistikCiz() {
  const el = $("v-istatistik");
  if (!el || !S) return;
  document.querySelectorAll("[data-ist-donem]").forEach(b => {
    const on = +b.dataset.istDonem === istDonem;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
  const n = istDonem;
  const bugun = new Date();
  const gunler = istGunler(n, bugun);
  const onceki = istGunler(n, new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() - n));
  const d = istDonemVerisi(gunler), o = istDonemVerisi(onceki);
  const seri = seriHesapla();
  const ortalama = d.aktif ? Math.round(d.toplamOdak / d.aktif) : 0;

  // Özet kutuları
  $("istKpi").innerHTML = [
    ["⏱️", "Odak süresi", d.toplamOdak ? dersSureMetni(d.toplamOdak) : "0 dk", istFark(d.toplamOdak, o.toplamOdak)],
    ["✅", "Tamamlanan görev", String(d.toplamTamam), istFark(d.toplamTamam, o.toplamTamam)],
    ["📅", "Aktif gün", `${d.aktif}/${n}`, istFark(d.aktif, o.aktif)],
    ["🔥", "Seri", `${seri.seri} gün`, `<small class="ist-fark">en uzun ${seri.enUzun}</small>`],
    ["📈", "Aktif gün ortalaması", ortalama ? dersSureMetni(ortalama) : "—", ""],
  ].map(([ikon, ad, deger, fark]) => `<div class="ist-kutu"><span class="ist-kutu-ikon" aria-hidden="true">${ikon}</span><span class="ist-kutu-ad">${ad}</span><b>${deger}</b>${fark}</div>`).join("");
  $("istKarsilastirma").textContent = `Karşılaştırma: önceki ${n} gün (${istKisaGun(onceki[0])} – ${istKisaGun(onceki[onceki.length - 1])})`;

  // Günlük grafikler
  const aralik = n <= 7 ? 1 : n <= 30 ? 5 : 15;
  const etiket = k => n <= 7 ? GUNLER_KISA[tarihOku(k).getDay()] : istKisaGun(k);
  $("istOdakGrafik").innerHTML = istCubuklar(gunler.map(g => ({ etiket: etiket(g), deger: d.odak[g], vurgu: g === tarihKey(bugun), ipucu: `${gunEtiket(g)}: ${d.odak[g] ? dersSureMetni(d.odak[g]) : "odak yok"}` })),
    { etiketAraligi: aralik, bos: "Bu dönemde Pomodoro ile odak kaydı yok." });
  $("istGorevGrafik").innerHTML = istCubuklar(gunler.map(g => ({ etiket: etiket(g), deger: d.tamam[g], vurgu: g === tarihKey(bugun), ipucu: `${gunEtiket(g)}: ${d.tamam[g]} görev` })),
    { etiketAraligi: aralik, bos: "Bu dönemde tamamlanan görev yok." });

  // Haftanın günleri (Pzt–Paz): dönem içindeki ortalama odak
  const gunSira = [1, 2, 3, 4, 5, 6, 0];
  const haftaGunu = gunSira.map(g => {
    const o2 = gunler.filter(k => tarihOku(k).getDay() === g);
    const top = o2.reduce((t, k) => t + d.odak[k], 0);
    return { g, ort: o2.length ? Math.round(top / o2.length) : 0 };
  });
  const enIyiGun = haftaGunu.reduce((a, b) => (b.ort > a.ort ? b : a), { ort: 0 });
  $("istHaftaGunu").innerHTML = istCubuklar(haftaGunu.map(h => ({ etiket: GUNLER_KISA[h.g], deger: h.ort, vurgu: h === enIyiGun && h.ort > 0, ipucu: `${GUNLER[h.g]}: ortalama ${h.ort ? dersSureMetni(h.ort) : "0 dk"}` })),
    { bos: "Bu dönemde odak kaydı yok." });
  $("istHaftaGunuNot").textContent = enIyiGun.ort ? `En verimli günün: ${GUNLER[enIyiGun.g]} (ortalama ${dersSureMetni(enIyiGun.ort)})` : "";

  // Günün saatleri: Pomodoro turlarının başladığı saate göre odak dakikası
  const oturumlar = istOturumlar(gunler);
  const saatler = Array.from({ length: 24 }, () => 0);
  oturumlar.forEach(x => { saatler[x.bas.getHours()] += +x.dk || 0; });
  const enIyiSaat = saatler.indexOf(Math.max(...saatler));
  $("istSaat").innerHTML = istCubuklar(saatler.map((dk, h) => ({ etiket: String(h).padStart(2, "0"), deger: dk, vurgu: dk > 0 && h === enIyiSaat, ipucu: `${pad(h)}:00–${pad(h)}:59: ${dk ? dersSureMetni(dk) : "0 dk"}` })),
    { etiketAraligi: 3, bos: "Henüz tur kaydı yok. Pomodoro turları tamamlandıkça burada günün hangi saatlerinde çalıştığın görünecek." });
  $("istSaatNot").textContent = Math.max(...saatler) ? `En çok ${pad(enIyiSaat)}:00 – ${pad((enIyiSaat + 1) % 24)}:00 arasında odaklanıyorsun.` : "";

  // Neye odaklandın: bağlı ders / görev / proje ya da serbest
  const konular = new Map();
  oturumlar.forEach(x => {
    const anahtar = x.tip ? x.tip + ":" + x.id : "serbest";
    const k = konular.get(anahtar) || { ...istKonuAdi(x), deger: 0, tur: 0 };
    k.deger += +x.dk || 0; k.tur++;
    konular.set(anahtar, k);
  });
  $("istKonu").innerHTML = istYatay([...konular.values()].sort((a, b) => b.deger - a.deger).slice(0, 8)
    .map(k => ({ ...k, metin: `${dersSureMetni(k.deger)} · ${k.tur} tur` })),
    "Henüz tur kaydı yok. Pomodoro'da \"Görev/Ders seç\" ile çalışınca hangi derse ne kadar zaman ayırdığın burada görünür.");

  // Görev durumu: bekleyen, geciken, bu dönemde eklenen/tamamlanan, öncelik dağılımı
  const bekleyen = (S.tasks || []).filter(t => !t.done);
  const geciken = bekleyen.filter(t => tarihGecerli(t.son) && t.son < todayKey).length;
  const eklenen = (S.tasks || []).filter(t => t.zaman && gunler.includes(tarihKey(new Date(t.zaman)))).length;
  const oncelik = { high: 0, mid: 0, low: 0 };
  bekleyen.forEach(t => { if (t.p in oncelik) oncelik[t.p]++; });
  $("istGorevDurum").innerHTML = `
    <div class="ist-gorev-sayilar">
      <div><b>${bekleyen.length}</b><span>bekleyen</span></div>
      <div class="${geciken ? "kotu" : ""}"><b>${geciken}</b><span>geciken</span></div>
      <div><b>${eklenen}</b><span>bu dönem eklenen</span></div>
      <div class="iyi"><b>${d.toplamTamam}</b><span>bu dönem biten</span></div>
    </div>
    ${istYatay([["Yüksek", "🔴", oncelik.high], ["Orta", "🟡", oncelik.mid], ["Düşük", "🟢", oncelik.low]]
      .map(([ad, ikon, deger]) => ({ ad: `${ad} öncelik`, ikon, deger, metin: String(deger) })), "Bekleyen görev yok. 🎉")}`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-ist-donem]");
  if (!b) return;
  e.preventDefault();
  istDonem = IST_DONEMLER.includes(+b.dataset.istDonem) ? +b.dataset.istDonem : 7;
  try { localStorage.setItem("ayvex-ist-donem", String(istDonem)); } catch (_) {}
  istatistikCiz();
});

