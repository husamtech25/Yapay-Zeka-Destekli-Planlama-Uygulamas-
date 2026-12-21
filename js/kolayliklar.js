// ================= OTOMATİK YEDEK =================
// Bu cihazda, hesabın verisinin anlık kopyaları IndexedDB'de saklanır (localStorage'a sığmaz;
// buluta gitmez). Ne zaman alınır:
//  - "saatlik": veri değiştikçe en fazla saatte bir (son 24 saat için saat başına bir tane kalır)
//  - "gunluk": her günün ilk kopyası 7 gün saklanır
//  - "senkron": başka cihazdan gelen veri bu cihazdaki kayıtları SİLECEKSE, uygulanmadan hemen önce
//    (eski senkron hatası gibi bir durumda kaybolan görevler buradan geri alınabilir); son 10 tane
//  - "geri-yukleme-oncesi" / "elle": geri yüklemeden önce ve "Şimdi yedekle" ile; son 10 tane
// Ayarlar > Yedekleme > "Otomatik yedekler" penceresinden geri yüklenir ya da dosya olarak indirilir.
const YEDEK_DB = "ayvex-yedek", YEDEK_DEPO = "yedekler";
const YEDEK_SAATLIK_MS = 60 * 60 * 1000;
const YEDEK_TUR_ADI = { saatlik: ceviri("m.otomatik", null, "Otomatik"), gunluk: ceviri("m.gunluk", null, "Günlük"), senkron: ceviri("m.senkron_oncesi", null, "Senkron öncesi"), "geri-yukleme-oncesi": ceviri("m.geri_yukleme_oncesi", null, "Geri yükleme öncesi"), elle: ceviri("m.elle", null, "Elle") };
// IndexedDB yoksa (eski tarayıcı, gizli mod kısıtı, testler) bellekte tutulur
// Yedek özetindeki sayı adları (anahtarlar yedeğin içinde Türkçe saklanır; yalnız gösterimde çevrilir)
const YEDEK_SAYI_ADI = { "görev": ceviri("m.ys_gorev", null, "görev"), proje: ceviri("m.ys_proje", null, "proje"), "toplantı": ceviri("m.ys_toplanti", null, "toplantı"), etkinlik: ceviri("m.ys_etkinlik", null, "etkinlik"), ders: ceviri("m.ys_ders", null, "ders"), "sınav": ceviri("m.ys_sinav", null, "sınav"), "ödev": ceviri("m.ys_odev", null, "ödev") };
const yedekBellek = [];
let yedekDbSozu = null;
function yedekDb() {
  if (typeof indexedDB === "undefined" || !indexedDB) return Promise.resolve(null);
  if (!yedekDbSozu) {
    yedekDbSozu = new Promise(coz => {
      try {
        const r = indexedDB.open(YEDEK_DB, 1);
        r.onupgradeneeded = () => {
          const d = r.result.createObjectStore(YEDEK_DEPO, { keyPath: "id" });
          d.createIndex("hesap", "hesap");
        };
        r.onsuccess = () => coz(r.result);
        r.onerror = () => coz(null);
        r.onblocked = () => coz(null);
      } catch (e) { coz(null); }
    });
  }
  return yedekDbSozu;
}
const idbIstek = r => new Promise((coz, reddet) => { r.onsuccess = () => coz(r.result); r.onerror = () => reddet(r.error); });
async function yedekleriListele(hesap) {
  const d = await yedekDb();
  let liste;
  if (!d) liste = yedekBellek.filter(y => y.hesap === hesap);
  else {
    try { liste = await idbIstek(d.transaction(YEDEK_DEPO).objectStore(YEDEK_DEPO).index("hesap").getAll(hesap)); }
    catch (e) { liste = []; }
  }
  return liste.sort((a, b) => b.zaman - a.zaman);
}
async function yedekKaydet(y) {
  const d = await yedekDb();
  if (!d) { yedekBellek.push(y); return; }
  await idbIstek(d.transaction(YEDEK_DEPO, "readwrite").objectStore(YEDEK_DEPO).put(y));
}
async function yedekSil(id) {
  const d = await yedekDb();
  if (!d) { const i = yedekBellek.findIndex(y => y.id === id); if (i >= 0) yedekBellek.splice(i, 1); return; }
  await idbIstek(d.transaction(YEDEK_DEPO, "readwrite").objectStore(YEDEK_DEPO).delete(id));
}
async function yedekGetir(id) {
  const d = await yedekDb();
  if (!d) return yedekBellek.find(y => y.id === id) || null;
  return (await idbIstek(d.transaction(YEDEK_DEPO).objectStore(YEDEK_DEPO).get(id))) || null;
}
// Listede göstermek için kısa özet
function yedekOzeti(v) {
  const say = k => (Array.isArray(v[k]) ? v[k].length : 0);
  const etk = Object.values(v.events || {}).reduce((t, l) => t + (Array.isArray(l) ? l.length : 0), 0);
  return v.mode === "work"
    ? { "görev": say("tasks"), proje: say("projeler"), "toplantı": say("toplantilar"), etkinlik: etk }
    : { "görev": say("tasks"), ders: say("dersler"), "sınav": say("sinavlar"), "ödev": say("odevler"), etkinlik: etk };
}
// Saklama kuralı: son 24 saatte saat başına 1, son 7 günde gün başına 1 (günlük), korumalılardan son 10
function yedekBudanacaklar(liste, simdi = Date.now()) {
  const kalan = new Set(), saatler = new Set(), gunler = new Set();
  const korumali = { senkron: 0, "geri-yukleme-oncesi": 0, elle: 0 };
  liste.slice().sort((a, b) => b.zaman - a.zaman).forEach(y => {
    const yas = simdi - y.zaman;
    if (y.tur in korumali) { if (korumali[y.tur]++ < 10 && yas < 30 * 864e5) kalan.add(y.id); return; }
    const gun = tarihKey(new Date(y.zaman)), saat = gun + "T" + new Date(y.zaman).getHours();
    if (y.tur === "gunluk") { if (yas < 7 * 864e5 && !gunler.has(gun)) { gunler.add(gun); kalan.add(y.id); } return; }
    if (yas < 864e5 && !saatler.has(saat)) { saatler.add(saat); kalan.add(y.id); }
  });
  return liste.filter(y => !kalan.has(y.id)).map(y => y.id);
}
let yedekSonOzet = null, yedekSonZaman = 0, yedekCalisiyor = false;
// Yedek al. tur "saatlik" ise veri değişmediyse ya da son yedekten bu yana 1 saat geçmediyse atlanır.
// veri verilmezse S kullanılır. Alındıysa yedeği döner.
async function otomatikYedekAl(tur = "saatlik", veri = S, simdi = Date.now()) {
  const hesap = db.aktif;
  if (!veri || !hesap) return null;
  // Veri, çağrıldığı andaki haliyle alınır (ör. senkron öncesi S birazdan değişecek)
  const metin = JSON.stringify(veri);
  // Saatlik yedek, başka bir yedek sürerken atlanır; koruma yedekleri her zaman alınır
  if (tur === "saatlik" && yedekCalisiyor) return null;
  yedekCalisiyor = true;
  try {
    const ozet = metinOzeti(metin);
    const liste = await yedekleriListele(hesap);
    if (tur === "saatlik") {
      const son = liste[0];
      if (son && son.ozet === ozet) return null; // değişiklik yok
      if (son && simdi - son.zaman < YEDEK_SAATLIK_MS && !["senkron", "geri-yukleme-oncesi", "elle"].includes(son.tur)) return null;
      // Bugünün ilk yedeği "günlük" olarak işaretlenir (7 gün saklanır)
      if (!liste.some(y => y.tur === "gunluk" && tarihKey(new Date(y.zaman)) === tarihKey(new Date(simdi)))) tur = "gunluk";
    }
    const y = { id: `${hesap}|${simdi}|${uid()}`, hesap, zaman: simdi, tur, ozet, sayilar: yedekOzeti(veri), veri: metin };
    await yedekKaydet(y);
    for (const id of yedekBudanacaklar([y, ...liste], simdi)) await yedekSil(id);
    yedekSonOzet = ozet; yedekSonZaman = simdi;
    return y;
  } catch (e) {
    console.warn("[AYVEX] otomatik yedek alınamadı:", e);
    return null;
  } finally { yedekCalisiyor = false; }
}
// kaydet() çağrıldıkça: en fazla 10 sn'de bir kontrol, gerçekten saatte bir yedek
let yedekZamani = null;
function otomatikYedekPlanla() {
  if (yedekZamani || !S) return;
  yedekZamani = setTimeout(() => { yedekZamani = null; otomatikYedekAl("saatlik"); }, 10000);
}
// Uzaktan gelen veri bu cihazdaki kayıtları kaldıracak mı? (kimliğe göre)
function kaldirilacakKayitSayisi(yerel, uzak) {
  if (!yerel || !uzak) return 0;
  let n = 0;
  DIZI.forEach(k => {
    if (!Array.isArray(yerel[k]) || !Array.isArray(uzak[k])) return;
    const var_ = new Set(uzak[k].map(x => x && x.id));
    yerel[k].forEach(x => { if (x && x.id && !var_.has(x.id)) n++; });
  });
  const uzakEtk = new Set(Object.values(uzak.events || {}).flat().map(e => e && e.id));
  Object.values(yerel.events || {}).flat().forEach(e => { if (e && e.id && !uzakEtk.has(e.id)) n++; });
  return n;
}

// ---- Otomatik yedekler penceresi ----
async function yedeklerPenceresiCiz() {
  const el = $("yedekListe");
  if (!el || !db.aktif) return;
  const liste = await yedekleriListele(db.aktif);
  if (!liste.length) {
    el.innerHTML = `<p class="yedek-bos">${ceviri("m.yedek_yok", null, "Henüz otomatik yedek yok. Veriler değiştikçe saatte bir yedek alınır; \"Şimdi yedekle\" ile hemen alabilirsin.")}</p>`;
    return;
  }
  el.innerHTML = liste.map(y => {
    const t = new Date(y.zaman);
    const zaman = `${gunEtiket(tarihKey(t))} ${pad(t.getHours())}:${pad(t.getMinutes())}`;
    const sayi = Object.entries(y.sayilar || {}).filter(([, n]) => n).map(([k, n]) => `${n} ${YEDEK_SAYI_ADI[k] || k}`).join(" · ") || ceviri("m.bos", null, "boş");
    return `<li class="yedek-oge" data-yedek-id="${esc(y.id)}">
      <div class="yo-bilgi"><b>${esc(zaman)}</b><small><span class="yo-tur">${esc(YEDEK_TUR_ADI[y.tur] || y.tur)}</span> ${esc(sayi)}</small></div>
      <div class="yo-dugmeler">
        <button type="button" class="chip light-chip" data-yedek-indir>${ceviri("m.indir", null, "İndir")}</button>
        <button type="button" class="chip light-chip" data-yedek-geri>${ceviri("m.geri_yukle", null, "Geri yükle")}</button>
      </div>
    </li>`;
  }).join("");
}
async function yedeklerPenceresiAc() {
  const d = $("dlgYedekler");
  if (!d) return;
  $("yedekListe").innerHTML = `<p class="yedek-bos">${ceviri("m.yukleniyor", null, "Yükleniyor…")}</p>`;
  guvenliAc(d);
  await yedeklerPenceresiCiz();
}
function yedekDosyaIndir(y) {
  let veri;
  try { veri = JSON.parse(y.veri); } catch (e) { return; }
  const icerik = { uygulama: "AYVEX", surum: 1, tarih: new Date(y.zaman).toISOString(), hesap: { ad: veri.name, tur: veri.mode }, veri };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(icerik, null, 2)], { type: "application/json" }));
  a.download = `ayvex-yedek-${tarihKey(new Date(y.zaman))}-${pad(new Date(y.zaman).getHours())}${pad(new Date(y.zaman).getMinutes())}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
document.addEventListener("click", async e => {
  if (e.target.closest("#yedeklerBtn")) { e.preventDefault(); yedeklerPenceresiAc(); return; }
  if (e.target.closest("#yedekSimdi")) {
    e.preventDefault();
    const y = await otomatikYedekAl("elle");
    bilgiGoster(y ? ceviri("m.yedek_alindi", null, "Yedek alındı.") : ceviri("m.yedek_alinamadi", null, "Yedek alınamadı."));
    yedeklerPenceresiCiz();
    return;
  }
  const oge = e.target.closest("[data-yedek-id]");
  if (!oge || !S) return;
  const indir = e.target.closest("[data-yedek-indir]"), geri = e.target.closest("[data-yedek-geri]");
  if (!indir && !geri) return;
  e.preventDefault();
  const y = await yedekGetir(oge.dataset.yedekId);
  if (!y) { bilgiGoster(ceviri("m.yedek_bulunamadi", null, "Yedek bulunamadı.")); yedeklerPenceresiCiz(); return; }
  if (indir) { yedekDosyaIndir(y); return; }
  let v;
  try { v = veriOnar(JSON.parse(y.veri), S.mode, S.name); } catch (err) { v = null; }
  if (!gecerli(v)) { bilgiGoster(ceviri("m.bu_yedek_okunamadi", null, "Bu yedek okunamadı.")); return; }
  const t = new Date(y.zaman);
  const hesap = db.aktif;
  const sayi = Object.entries(y.sayilar || {}).filter(([, n]) => n).map(([k, n]) => `${n} ${YEDEK_SAYI_ADI[k] || k}`).join(", ");
  if (!await onayIste({ baslik: ceviri("m.bu_yedege_donulsun_mu", null, "Bu yedeğe dönülsün mü?"), mesaj: ceviri("m.yedek_geri_mesaj", { zaman: `${gunEtiket(tarihKey(t))} ${pad(t.getHours())}:${pad(t.getMinutes())}`, sayi: sayi ? ` (${sayi})` : "" }, "{zaman} yedeği{sayi}.\n\nMevcut verilerin bu yedektekilerle değiştirilecek. Şu anki halin de önce yedeklenir, istersen ona geri dönebilirsin."), onay: ceviri("m.geri_yukle", null, "Geri yükle"), tehlikeli: true })) return;
  if (!S || db.aktif !== hesap) return;
  $("dlgYedekler").close();
  if ($("settingsDlg").open) $("settingsDlg").close();
  if (await veriyiGeriYukle(v)) bilgiGoster(ceviri("m.yedege_donuldu", null, "Yedeğe dönüldü."));
});

// ================= GENEL ARAMA (üst çubuk) =================
// Yazdıkça kutunun altında tüm uygulamadan sonuçlar listelenir (görev, ders, sınav, ödev,
// etkinlik; iş modunda proje, toplantı, sprint işi, plan). Sonuca tıklayınca ilgili sayfa ya da
// düzenleme penceresi açılır. Klavye: ↑/↓ seç, Enter aç, Esc kapat.
// (Eskiden arama sadece açık sayfadaki listeleri süzüyordu; ana sayfada hiçbir şey olmuyormuş gibi görünüyordu.)
const ARAMA_GRUP_MAKS = 5;
function aramaVurgula(metin, aranan) {
  const m = String(metin ?? "");
  const i = aranan ? aramaNorm(m).indexOf(aranan) : -1;
  if (i < 0 || aramaNorm(m).length !== m.length) return esc(m);
  return esc(m.slice(0, i)) + "<mark>" + esc(m.slice(i, i + aranan.length)) + "</mark>" + esc(m.slice(i + aranan.length));
}
// Verilen düzenleme eylemini, listedeki öğeye tıklanmış gibi çalıştırır (mevcut açma kodunu kullanır)
function aramaEylemTikla(act, id) {
  const b = document.createElement("button");
  b.type = "button"; b.hidden = true; b.dataset.act = act; b.dataset.id = id;
  document.body.appendChild(b);
  b.click();
  b.remove();
}
function aramaSonuclari(aranan) {
  if (!S || !aranan) return [];
  const uyar = (...alanlar) => alanlar.some(a => aramaNorm(a).includes(aranan));
  const gruplar = [];
  const grup = (ad, liste) => { if (liste.length) gruplar.push({ ad, liste: liste.slice(0, ARAMA_GRUP_MAKS), fazla: liste.length - ARAMA_GRUP_MAKS }); };
  const tarihAlt = k => tarihGecerli(k) ? gunEtiket(k) : "";
  grup(ceviri("m.gorevler", null, "Görevler"), (S.tasks || []).filter(t => uyar(t.t)).sort((a, b) => a.done - b.done).map(t => ({
    ikon: t.done ? "✅" : "☑️", baslik: t.t, alt: [t.done ? ceviri("m.tamamlandi_3", null, "Tamamlandı") : "", t.son ? ceviri("m.son_2", null, "Son: ") + tarihAlt(t.son) : ""].filter(Boolean).join(" · "),
    ac: () => { goView("tasks"); aramaVurgulaOge(`#v-tasks [data-task-id="${t.id}"]`); },
  })));
  if (S.mode === "student") {
    grup(ceviri("m.dersler", null, "Dersler"), (S.dersler || []).filter(d => uyar(d.ad, d.kod, d.hoca, d.sinif)).sort(dersSirala).map(d => ({
      ikon: "🎓", baslik: d.ad, alt: [`${GUNLER[+d.gun] || ""} ${d.bas}–${d.bit}`, d.sinif, d.hoca].filter(Boolean).join(" · "),
      ac: () => aramaEylemTikla("ders-edit", d.id),
    })));
    grup(ceviri("m.sinavlar", null, "Sınavlar"), (S.sinavlar || []).filter(s => uyar(s.ad, s.tur, sinavTurAdi(s.tur))).sort((a, b) => a.tarih.localeCompare(b.tarih)).map(s => ({
      ikon: "📝", baslik: `${s.ad} (${sinavTurAdi(s.tur)})`, alt: `${tarihAlt(s.tarih)} · ${sinavGeriSayim(s.tarih)}`,
      ac: () => { goView("ac"); aramaEylemTikla("sinav-edit", s.id); },
    })));
    grup(ceviri("m.odevler", null, "Ödevler"), (S.odevler || []).filter(o => uyar(o.ad, o.ders)).sort((a, b) => a.done - b.done || a.tarih.localeCompare(b.tarih)).map(o => ({
      ikon: o.done ? "✅" : "📚", baslik: o.ad, alt: [o.ders, tarihAlt(o.tarih)].filter(Boolean).join(" · "),
      ac: () => { goView("ac"); aramaEylemTikla("odev-edit", o.id); },
    })));
  } else {
    grup(ceviri("m.projeler", null, "Projeler"), (S.projeler || []).filter(p => uyar(p.ad, p.ekip)).map(p => ({
      ikon: "📁", baslik: p.ad, alt: p.bitis ? ceviri("m.teslim_3", null, "Teslim: ") + tarihAlt(p.bitis) : "",
      ac: () => { goView("proje"); kayitDuzenleAc("proje", p.id); },
    })));
    grup(ceviri("m.toplantilar", null, "Toplantılar"), (S.toplantilar || []).filter(t => uyar(t.baslik, t.katilimcilar)).sort((a, b) => a.tarih.localeCompare(b.tarih)).map(t => ({
      ikon: "👥", baslik: t.baslik, alt: [tarihAlt(t.tarih), t.saat].filter(Boolean).join(" · "),
      ac: () => { goView("toplanti"); kayitDuzenleAc("toplanti", t.id); },
    })));
    grup(ceviri("m.sprint_isleri", null, "Sprint işleri"), (S.sprintIsleri || []).filter(s => !s.arsiv && uyar(s.baslik)).map(s => ({
      ikon: "⚡", baslik: s.baslik, alt: s.durum === "done" ? ceviri("m.bitti", null, "Bitti") : s.durum === "doing" ? ceviri("m.yapiliyor", null, "Yapılıyor") : ceviri("m.yapilacak", null, "Yapılacak"),
      ac: () => { goView("sprint"); },
    })));
    grup(ceviri("m.haftalik_plan", null, "Haftalık plan"), (S.planItems || []).filter(p => uyar(p.baslik)).map(p => ({
      ikon: "🗂️", baslik: p.baslik, alt: [GUNLER[+p.gun] || "", p.saat].filter(Boolean).join(" "),
      ac: () => kayitDuzenleAc("plan", p.id),
    })));
  }
  const etkinlikler = [];
  Object.entries(S.events || {}).forEach(([gun, liste]) => (liste || []).forEach(e => { if (uyar(e.t, e.type)) etkinlikler.push({ gun, e }); }));
  etkinlikler.sort((a, b) => a.gun.localeCompare(b.gun) || String(a.e.time).localeCompare(String(b.e.time)));
  grup(ceviri("m.etkinlikler", null, "Etkinlikler"), etkinlikler.map(({ gun, e }) => ({
    ikon: "📅", baslik: e.t, alt: `${tarihAlt(gun)} · ${e.time}`,
    ac: () => { const [y, m] = gun.split("-"); view = { y: +y, m: +m - 1 }; sel = gun; miniTakvimCiz(); goView("cal"); },
  })));
  return gruplar;
}
let aramaSecenekler = [], aramaAktif = -1;
function aramaPaneliCiz() {
  const el = $("aramaSonuc"), girdi = $("q");
  if (!el || !girdi) return;
  const aranan = aramaNorm(girdi.value.trim());
  if (!aranan || document.activeElement !== girdi) { aramaPaneliKapat(); return; }
  const gruplar = aramaSonuclari(aranan);
  aramaSecenekler = gruplar.flatMap(g => g.liste);
  aramaAktif = aramaSecenekler.length ? 0 : -1;
  let n = 0;
  el.innerHTML = gruplar.length ? gruplar.map(g => `<div class="as-grup">
      <p class="as-baslik">${esc(g.ad)}${g.fazla > 0 ? ` <small>+${g.fazla} ${ceviri("m.daha", null, "daha")}</small>` : ""}</p>
      ${g.liste.map(s => `<button type="button" class="as-oge" role="option" id="as-${n}" data-arama-no="${n++}" tabindex="-1">
        <span class="as-ikon" aria-hidden="true">${s.ikon}</span>
        <span class="as-metin"><b>${aramaVurgula(s.baslik, aranan)}</b>${s.alt ? `<small>${esc(s.alt)}</small>` : ""}</span>
      </button>`).join("")}
    </div>`).join("")
    : `<p class="as-bos">${ceviri("m.sonuc_yok", { q: esc(girdi.value.trim()) }, '"{q}" için sonuç yok.')}</p>`;
  el.hidden = false;
  girdi.setAttribute("aria-expanded", "true");
  aramaAktifIsaretle();
}
function aramaAktifIsaretle() {
  const el = $("aramaSonuc");
  if (!el) return;
  el.querySelectorAll(".as-oge").forEach(b => b.classList.toggle("aktif", +b.dataset.aramaNo === aramaAktif));
  const a = el.querySelector(".as-oge.aktif");
  if (a) { a.scrollIntoView({ block: "nearest" }); $("q").setAttribute("aria-activedescendant", a.id); }
  else $("q").removeAttribute("aria-activedescendant");
}
function aramaPaneliKapat() {
  const el = $("aramaSonuc");
  if (el) { el.hidden = true; el.innerHTML = ""; }
  if ($("q")) { $("q").setAttribute("aria-expanded", "false"); $("q").removeAttribute("aria-activedescendant"); }
  aramaSecenekler = []; aramaAktif = -1;
}
// Sonuç seçildi: aramayı temizle (listeler süzülü kalmasın), paneli kapat, ilgili yeri aç
function aramaSec(no) {
  const s = aramaSecenekler[no];
  if (!s) return;
  const girdi = $("q");
  girdi.value = "";
  clearTimeout(aramaZamani);
  q = "";
  if ($("mobilAraBtn")) $("mobilAraBtn").classList.remove("aktif");
  aramaPaneliKapat();
  girdi.blur();
  if (document.body.classList.contains("arama-acik")) mobilAramaAc(false);
  s.ac();
}
// Bulunan öğeyi kısa süre vurgula ve göster
function aramaVurgulaOge(secici) {
  setTimeout(() => {
    const el = document.querySelector(secici);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("arama-bulundu");
    setTimeout(() => el.classList.remove("arama-bulundu"), 1800);
  }, 60);
}
document.addEventListener("keydown", e => {
  if (!e.target || e.target.id !== "q" || !aramaSecenekler.length) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const n = aramaSecenekler.length;
    aramaAktif = (aramaAktif + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
    aramaAktifIsaretle();
  } else if (e.key === "Enter") {
    e.preventDefault();
    aramaSec(Math.max(0, aramaAktif));
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && e.target && e.target.id === "q" && !$("aramaSonuc").hidden) { e.preventDefault(); aramaPaneliKapat(); }
});
// Paneldeki tıklama: odak kutudan gitmeden seç (mousedown, blur'dan önce gelir)
document.addEventListener("mousedown", e => {
  const b = e.target.closest && e.target.closest("#aramaSonuc .as-oge");
  if (b) { e.preventDefault(); aramaSec(+b.dataset.aramaNo); }
});
document.addEventListener("click", e => {
  const b = e.target.closest("#aramaSonuc .as-oge");
  if (b) { e.preventDefault(); aramaSec(+b.dataset.aramaNo); }
});
document.addEventListener("focusout", e => {
  if (e.target && e.target.id === "q") setTimeout(() => { if (document.activeElement !== $("q")) aramaPaneliKapat(); }, 120);
});
document.addEventListener("focusin", e => { if (e.target && e.target.id === "q" && e.target.value.trim()) aramaPaneliCiz(); });

// ================= DERS BAĞLANTILARI (sınav / ödev) =================
// Ödev ve sınav eklerken ders programındaki ders adları öneri olarak çıkar (datalist #dersAdlari).
// Ders penceresinde o derse ait yaklaşan sınav ve ödevler görünür; ders kartlarında yaklaşan
// sınav rozeti çıkar. Eşleştirme ada göre: "Fizik" dersi "Fizik Vize" sınavını ve ders alanı
// "Fizik" olan ödevleri kapsar (kelime olarak, büyük/küçük harf ve ı/i farkı gözetilmez).
function dersAdlari() {
  const gorulen = new Set();
  return (S && S.dersler || []).map(d => (d.ad || "").trim()).filter(a => {
    const k = aramaNorm(a);
    if (!a || gorulen.has(k)) return false;
    gorulen.add(k);
    return true;
  }).sort((a, b) => a.localeCompare(b, "tr"));
}
function dersAdListesiCiz() {
  const dl = $("dersAdlari");
  if (dl) dl.innerHTML = dersAdlari().map(a => `<option value="${esc(a)}"></option>`).join("");
}
function derseAitMi(dersAd, metin) {
  const a = aramaNorm(dersAd).trim(), m = aramaNorm(metin).trim();
  return !!a && !!m && (` ${m} `).includes(` ${a} `);
}
function dersIliskileri(d) {
  const sinavlar = (S.sinavlar || []).filter(s => s.tarih >= todayKey && derseAitMi(d.ad, s.ad))
    .sort((a, b) => a.tarih.localeCompare(b.tarih));
  const odevler = (S.odevler || []).filter(o => !o.done && (derseAitMi(d.ad, o.ders) || derseAitMi(d.ad, o.ad)))
    .sort((a, b) => a.tarih.localeCompare(b.tarih));
  return { sinavlar, odevler };
}
// 7 gün içindeki ilk sınav: ders kartlarındaki rozet için
function dersYakinSinav(d) {
  const s = dersIliskileri(d).sinavlar[0];
  return s && gunFarki(s.tarih) <= 7 ? s : null;
}
function dersIliskiCiz(d) {
  const el = $("dersIliski");
  if (!el) return;
  if (!d) { el.hidden = true; el.innerHTML = ""; return; }
  const { sinavlar, odevler } = dersIliskileri(d);
  const satir = (ikon, ad, tarih, geri) => `<li><span>${ikon}</span><b>${esc(ad)}</b><small>${gunEtiket(tarih)} · ${geri}</small></li>`;
  const liste = [
    ...sinavlar.slice(0, 3).map(s => satir("📝", `${s.ad} (${sinavTurAdi(s.tur)})`, s.tarih, sinavGeriSayim(s.tarih))),
    ...odevler.slice(0, 3).map(o => satir("📚", o.ad, o.tarih, teslimGeriSayim(o.tarih))),
  ].join("");
  el.innerHTML = `<p class="lbl">${ceviri("m.bu_derse_ait", null, "Bu derse ait")}</p>
    ${liste ? `<ul>${liste}</ul>` : `<p class="ders-iliski-bos">${ceviri("m.yaklasan_sinav_ya_da_teslim_edilmemi", null, "Yaklaşan sınav ya da teslim edilmemiş ödev yok.")}</p>`}
    <div class="ders-iliski-dugmeler">
      <button type="button" class="chip light-chip" data-act="ders-sinav-ekle" data-id="${d.id}">+ ${ceviri("m.ys_sinav_tek", null, "Sınav")}</button>
      <button type="button" class="chip light-chip" data-act="ders-odev-ekle" data-id="${d.id}">+ ${ceviri("m.ys_odev_tek", null, "Ödev")}</button>
    </div>`;
  el.hidden = false;
}
// Ders penceresinden "+ Sınav" / "+ Ödev": ders adı doldurulmuş olarak ilgili pencereyi açar
document.addEventListener("click", e => {
  const b = e.target.closest('[data-act="ders-sinav-ekle"], [data-act="ders-odev-ekle"]');
  if (!b || !S) return;
  e.preventDefault();
  const d = bul("dersler", b.dataset.id);
  if (!d) return;
  const sinav = b.dataset.act === "ders-sinav-ekle";
  $("dlgDers").close();
  const opener = document.querySelector(`[data-open="${sinav ? "dlgSinav" : "dlgOdev"}"]`);
  if (opener) opener.click();
  const f = $(sinav ? "dlgSinav" : "dlgOdev").querySelector("form");
  const alan = f.querySelector(sinav ? "[name=ad]" : "[name=ders]");
  alan.value = sinav ? d.ad + " " : d.ad;
  if (sinav) alan.focus(); else f.querySelector("[name=ad]").focus();
});

// ================= GECİKEN GÖREVLER ŞERİDİ =================
// Ana sayfada ve Görevler'de: "3 görevin gecikti · Bugüne al / Yarına ertele". Toplu tarih
// değişikliği "Geri al" ile eski tarihlere döner.
function gecikenGorevler() {
  return (S && S.tasks || []).filter(t => !t.done && tarihGecerli(t.son) && t.son < todayKey);
}
function gecikenSeritCiz() {
  const g = gecikenGorevler();
  document.querySelectorAll(".view.on [data-geciken]").forEach(el => {
    if (!g.length) { el.hidden = true; el.innerHTML = ""; return; }
    const adlar = g.length <= 2 ? `: ${g.map(t => esc(t.t)).join(", ")}` : "";
    const gorevSayfasi = el.closest("#v-tasks");
    el.innerHTML = `<span class="gs-metin">⏰ <b>${g.length}</b> ${ceviri("m.gorevin_gecikti", null, "görevin gecikti")}${adlar}</span>
      <span class="gs-dugmeler">
        <button type="button" class="chip" data-act="geciken-bugun">${ceviri("m.bugune_al", null, "Bugüne al")}</button>
        <button type="button" class="chip" data-act="geciken-yarin">${ceviri("m.yarina_ertele", null, "Yarına ertele")}</button>
        ${gorevSayfasi ? "" : `<button type="button" class="chip" data-act="geciken-goster">${ceviri("m.goster", null, "Göster")}</button>`}
      </span>`;
    el.hidden = false;
  });
}
function gecikenleriTasi(gunSonra) {
  const g = gecikenGorevler();
  if (!g.length) return 0;
  const d = tarihOku(todayKey); d.setDate(d.getDate() + gunSonra);
  const yeni = tarihKey(d);
  const yedek = { tip: "toplu-son", eski: g.map(t => ({ id: t.id, son: t.son })) };
  g.forEach(t => { t.son = yeni; });
  veriDegisti();
  geriAlGoster(`${g.length} ${ceviri("m.gorev", null, "görev")} ${gunSonra ? ceviri("m.yarina_ertelendi", null, "yarına ertelendi") : ceviri("m.bugune_alindi", null, "bugüne alındı")}`, yedek, null);
  return g.length;
}
document.addEventListener("click", e => {
  const b = e.target.closest('[data-act="geciken-bugun"], [data-act="geciken-yarin"], [data-act="geciken-goster"]');
  if (!b || !S) return;
  e.preventDefault();
  if (b.dataset.act === "geciken-goster") {
    S.taskFilter = "pending";
    kaydet();
    goView("tasks");
    return;
  }
  gecikenleriTasi(b.dataset.act === "geciken-yarin" ? 1 : 0);
});

// ================= DERS / TOPLANTI HATIRLATICI =================
// Ders ya da toplantı başlamadan 10 dk önce uygulama içi bildirim (+ açıksa cihaz bildirimi).
// Uygulama açıkken (ya da arka plan sekmesinde) dakikada bir bakılır. Ayarlardan kapatılabilir;
// tercih cihaza özeldir (localStorage "ayvex-ders-hatirlat").
const HATIRLAT_DK = 10;
function dersHatirlatAcik() {
  try { return localStorage.getItem("ayvex-ders-hatirlat") !== "kapali"; } catch (e) { return true; }
}
function yaklasanHatirlat(simdi = new Date()) {
  if (!S || !dersHatirlatAcik()) return 0;
  const gun = tarihKey(simdi);
  const dk = simdi.getHours() * 60 + simdi.getMinutes();
  const saatMi = s => typeof s === "string" && /^\d{1,2}:\d{2}$/.test(s);
  let sayi = 0;
  const hatirlat = (bas, baslik, mesaj, anahtar) => {
    const kalan = saatDk(bas) - dk;
    if (kalan <= 0 || kalan > HATIRLAT_DK) return;
    bildirimEkle("info", ceviri("m.dk_sonra_baslik", { dk: kalan, baslik }, "{dk} dk sonra {baslik}"), mesaj, `${anahtar}::${gun}`);
    sayi++;
  };
  if (S.mode === "student") {
    (S.dersler || []).filter(d => +d.gun === simdi.getDay() && saatMi(d.bas)).forEach(d =>
      hatirlat(d.bas, `${ceviri("m.ders_iki_nokta", null, "ders:")} ${d.ad}`, [`${d.bas}–${d.bit}`, d.sinif, d.hoca].filter(Boolean).join(" · "), `dh::${d.id}`));
  }
  (S.toplantilar || []).filter(t => t.tarih === gun && saatMi(t.saat)).forEach(t =>
    hatirlat(t.saat, `${ceviri("m.toplanti_3", null, "toplantı:")} ${t.baslik}`, [t.saat, t.sure ? t.sure + " dk" : "", t.link ? ceviri("m.cevrimici", null, "Çevrimiçi") : ""].filter(Boolean).join(" · "), `th::${t.id}`));
  if (sayi && typeof bildirimRozetiGuncelle === "function") { bildirimRozetiGuncelle(); bildirimCiz(); }
  return sayi;
}
setInterval(() => yaklasanHatirlat(), 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) yaklasanHatirlat(); });
document.addEventListener("change", e => {
  if (!e.target || e.target.id !== "dersHatirlat") return;
  try { localStorage.setItem("ayvex-ders-hatirlat", e.target.checked ? "acik" : "kapali"); } catch (_) {}
  bilgiGoster(e.target.checked ? ceviri("m.ders_ve_toplantilardan_10_dk_once_ha", null, "Ders ve toplantılardan 10 dk önce hatırlatılacak.") : ceviri("m.ders_ve_toplanti_hatirlatmalari_kapa", null, "Ders ve toplantı hatırlatmaları kapatıldı."));
});
function dersHatirlatAyarCiz() { const c = $("dersHatirlat"); if (c) c.checked = dersHatirlatAcik(); }

// ================= GÖREV ADINDAN TARİH ("yarın", "cuma", "3 gün sonra") =================
// Görev adının başında ya da sonunda yazılan tarih ifadesini bulur: { metin, son } döner, yoksa null.
// Örn: "Rapor yaz yarın" → { metin: "Rapor yaz", son: <yarın> }. Ad sadece tarihten oluşuyorsa
// (ör. "Cuma") tarih sayılmaz, ad olarak kalır.
const TR_GUNLER = ["pazar", "pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"];
const TR_AYLAR = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
function dogalTarihAyikla(metin, bugun = new Date()) {
  if (typeof metin !== "string") return null;
  const asil = metin.trim();
  const kucuk = asil.toLocaleLowerCase("tr");
  if (kucuk.length !== asil.length) return null; // büyük/küçük harf dönüşümü uzunluğu değiştirdiyse güvenle kesemeyiz
  const gunSonra = n => { const d = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() + n); return tarihKey(d); };
  const ek = "(?:'?(?:ya|ye|a|e|na|ne))?"; // "yarına", "cumaya", "pazartesiye"
  const gunAdi = "(cumartesi|pazartesi|pazar|salı|sali|çarşamba|carsamba|perşembe|persembe|cuma)";
  const gunNo = ad => TR_GUNLER.indexOf(ad.replace("sali", "salı").replace("carsamba", "çarşamba").replace("persembe", "perşembe"));
  // Bu hafta içindeki (bugün dahil) ya da sonraki ilk o gün
  const sonrakiGun = (no, haftaya) => {
    let fark = (no - bugun.getDay() + 7) % 7;
    if (haftaya) {
      // "haftaya cuma": gelecek haftanın (Pazartesi başlangıçlı) o günü
      const buPzt = (bugun.getDay() + 6) % 7;
      fark = 7 - buPzt + ((no + 6) % 7);
    }
    return gunSonra(fark);
  };
  const yilDuzelt = (g, a) => {
    for (const y of [bugun.getFullYear(), bugun.getFullYear() + 1]) {
      const k = `${y}-${pad(a)}-${pad(g)}`;
      if (tarihGecerli(k) && k >= tarihKey(bugun)) return k;
    }
    return null;
  };
  const kaliplar = [
    [`(?:bugün|bugun)${ek}`, () => gunSonra(0)],
    [`(?:yarın|yarin)${ek}`, () => gunSonra(1)],
    [`(?:öbür gün|öbürgün|ertesi gün)${ek}`, () => gunSonra(2)],
    [`(\\d{1,2}) gün (?:sonra|içinde)`, m => +m[1] > 0 && +m[1] <= 365 ? gunSonra(+m[1]) : null],
    [`(\\d{1,2}) hafta (?:sonra|içinde)`, m => +m[1] > 0 && +m[1] <= 52 ? gunSonra(+m[1] * 7) : null],
    [`(?:haftaya|gelecek hafta|önümüzdeki hafta) ${gunAdi}${ek}(?: günü)?`, m => sonrakiGun(gunNo(m[1]), true)],
    [`(?:haftaya|gelecek hafta|önümüzdeki hafta)`, () => gunSonra(7)],
    [`${gunAdi}${ek}(?: günü)?`, m => sonrakiGun(gunNo(m[1]), false)],
    [`(\\d{1,2})[./](\\d{1,2})`, m => yilDuzelt(+m[1], +m[2])],
    [`(\\d{1,2}) (${TR_AYLAR.join("|")})${ek}`, m => yilDuzelt(+m[1], TR_AYLAR.indexOf(m[2]) + 1)],
  ];
  for (const [kalip, hesapla] of kaliplar) {
    for (const re of [new RegExp(`(?:^|\\s)${kalip}$`), new RegExp(`^${kalip}(?=\\s|$)`)]) {
      const m = kucuk.match(re);
      if (!m) continue;
      const son = hesapla(m);
      if (!son) continue;
      const kalan = (asil.slice(0, m.index) + asil.slice(m.index + m[0].length)).replace(/\s+/g, " ").replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, "").trim();
      if (!kalan) return null;
      return { metin: kalan, son };
    }
  }
  return null;
}
// Görev kutusuna yazarken altta "📅 Yarın, 28 Kasım olarak eklenecek" ipucu
function dogalTarihIpucu(input) {
  const f = input.form;
  if (!f) return;
  let ip = f.querySelector(".dogal-ipucu") || (f.nextElementSibling && f.nextElementSibling.classList.contains("dogal-ipucu") ? f.nextElementSibling : null);
  const sonAlan = f.querySelector("[name=son]");
  const sonuc = (!sonAlan || !sonAlan.value) ? dogalTarihAyikla(input.value) : null;
  if (!sonuc) { if (ip) ip.hidden = true; return; }
  if (!ip) {
    ip = document.createElement("p");
    ip.className = "dogal-ipucu";
    ip.setAttribute("aria-live", "polite");
    // Dialog formunda alanın altına, satır içi formlarda formun hemen altına
    if (f.classList.contains("dialog-form")) input.closest(".fld").after(ip); else f.after(ip);
  }
  const fark = gunFarki(sonuc.son);
  const gunMetni = fark === 0 ? ceviri("m.bugun", null, "Bugün") : fark === 1 ? ceviri("m.yarin", null, "Yarın") : GUNLER[tarihOku(sonuc.son).getDay()];
  ip.textContent = ceviri("m.dogal_tarih_ipucu", { metin: sonuc.metin, gun: gunMetni, tarih: gunEtiket(sonuc.son) }, '📅 "{metin}" · son tarih {gun}, {tarih}');
  ip.hidden = false;
}
document.addEventListener("input", e => {
  const i = e.target;
  if (i && i.name === "t" && i.form && /^task/.test(i.form.dataset.form || "")) dogalTarihIpucu(i);
});
document.addEventListener("submit", () => document.querySelectorAll(".dogal-ipucu").forEach(p => { p.hidden = true; }), true);

// ================= KLAVYE KISAYOLLARI =================
// N: yeni görev · /: ara · 1–7: menüdeki sayfalar · ?: kısayol listesi. Yazı yazılırken,
// bir pencere açıkken ya da Ctrl/Cmd/Alt basılıyken çalışmaz.
function kisayolAktifMi(e) {
  if (!S || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
  if (document.body.dataset.paylasim === "true" || !document.body.hasAttribute("data-logged-in")) return false;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return false;
  if (document.querySelector("dialog[open], #sidebar.open")) return false;
  return true;
}
function menuSayfalari() {
  return [...document.querySelectorAll(".side-nav [data-view]")].filter(a => a.offsetParent !== null || getComputedStyle(a).display !== "none")
    .map(a => a.dataset.view).filter((v, i, d) => d.indexOf(v) === i);
}
document.addEventListener("keydown", e => {
  if (!kisayolAktifMi(e)) return;
  const k = e.key;
  if (k === "n" || k === "N") {
    const b = document.querySelector('[data-open="dlgGorev"]');
    if (b) { e.preventDefault(); b.click(); }
  } else if (k === "/") {
    const q = $("q");
    if (!q) return;
    e.preventDefault();
    if (getComputedStyle(q).display === "none" || !q.offsetParent) mobilAramaAc(true);
    q.focus();
  } else if (/^[1-9]$/.test(k)) {
    const v = menuSayfalari()[+k - 1];
    if (v) { e.preventDefault(); goView(v); }
  } else if (k === "?") {
    e.preventDefault();
    kisayolPenceresi();
  }
});
function kisayolPenceresi() {
  const d = $("dlgKisayol");
  if (!d) return;
  const liste = $("kisayolSayfalar");
  if (liste) {
    const adlar = Object.fromEntries([...document.querySelectorAll(".side-nav [data-view]")].map(a => [a.dataset.view, a.textContent.trim()]));
    liste.innerHTML = menuSayfalari().slice(0, 9).map((v, i) => `<li><kbd>${i + 1}</kbd> ${esc(adlar[v] || v)}</li>`).join("");
  }
  guvenliAc(d);
}
document.addEventListener("click", e => { if (e.target.closest("#kisayolBtn")) { e.preventDefault(); kisayolPenceresi(); } });

