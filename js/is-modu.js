// ================= İŞ PLANI =================
function planKategoriEtiket(k) {
  return k === "toplanti" ? "Toplantı" : k === "gorev" ? "Görev" : k === "odak" ? "Odak" : k === "mola" ? "Mola" : "Diğer";
}
function planItemSirala(a, b) { return (+a.gun) - (+b.gun) || saatDk(a.saat) - saatDk(b.saat); }

function planHaftalikCiz() {
  const el = $("haftalikPlanList");
  if (!el || !S) return;
  const items = (S.planItems || []).slice().sort(planItemSirala);
  if (!items.length) {
    el.innerHTML = `<p class="plan-empty">Henüz plan yok. Aşağıdaki "Yeni İş Ekle" butonuna bas.</p>`;
    return;
  }
  const gunler = [1, 2, 3, 4, 5, 6, 0];
  const bugunDt = new Date();
  let html = "";
  gunler.forEach(gunNo => {
    const gunItems = items.filter(it => +it.gun === gunNo);
    if (!gunItems.length) return;
    // Haftanın Pazartesi'sinden say: eskiden bugün Pazar iken tarihler bir hafta ileri kayıyordu
    const tarih = tarihOku(haftaGunleriKey()[(gunNo + 6) % 7]);
    const tarihMetni = `${tarih.getDate()} ${aylar[tarih.getMonth()]}`;
    html += `<div class="plan-gun">
      <div class="plan-gun-head">
        <span class="plan-gun-title">${GUNLER[gunNo]}</span>
        <span class="plan-gun-tarih">${tarihMetni}</span>
      </div>
      <ul class="plan-gun-items">` +
      gunItems.map(it => `
        <li class="plan-item ${it.kategori || "gorev"}" data-act="plan-edit" data-id="${it.id}" title="Düzenlemek için tıkla">
          <span class="pi-saat">${esc(it.saat)}</span>
          <span class="pi-baslik">${esc(it.baslik)}</span>
          <span class="pi-kategori">${planKategoriEtiket(it.kategori)}</span>
          <button type="button" class="pi-del" data-act="del" data-list="planItems" data-id="${it.id}" aria-label="Sil">
            <svg width="14" height="14"><use href="#i-x"/></svg>
          </button>
        </li>`).join("") +
      `</ul></div>`;
  });
  el.innerHTML = html || `<p class="plan-empty">Bu hafta için plan yok.</p>`;
}

function planPerformansCiz() {
  if (!S) return;
  const bugunDt = new Date();
  const gunNo = bugunDt.getDay();
  const pazartesiFark = (gunNo === 0 ? -6 : 1 - gunNo);
  let haftaGorev = 0, ayGorev = 0;
  const gunSayilari = { 0:0, 1:0, 2:0, 3:0, 4:0, 5:0, 6:0 };

  // Haftanın günlerini bir kez hesapla (eskiden her görev için 7 Date nesnesi oluşturuluyordu)
  const haftaGunleri = new Map();
  for (let i = 0; i < 7; i++) {
    const d = new Date(bugunDt);
    d.setDate(bugunDt.getDate() + pazartesiFark + i);
    haftaGunleri.set(tarihKey(d), d.getDay());
  }
  const buAy = todayKey.slice(0, 7);
  (S.tasks || []).forEach(t => {
    if (!t.done) return;
    const k = gorevBitisGunu(t);
    if (!k) return;
    if (haftaGunleri.has(k)) { haftaGorev++; gunSayilari[haftaGunleri.get(k)]++; }
    if (k.slice(0, 7) === buAy) ayGorev++;
  });

  if ($("perfHaftaGorev")) $("perfHaftaGorev").textContent = haftaGorev;
  // Odak süresi: kaydedilen gerçek dakikalardan (eskiden tur sayısı × güncel odak süresiydi;
  // ayar değişince geçmiş turlar da yeni süreyle hesaplanıyordu)
  if ($("perfHaftaSaat")) $("perfHaftaSaat").textContent = String(Math.round(pomoHaftaToplam("dk") / 6) / 10).replace(".", ",");
  if ($("perfAyGorev")) $("perfAyGorev").textContent = ayGorev;
  if ($("perfProje")) $("perfProje").textContent = S.projeler.filter(p => p.durum === "aktif").length;

  const chart = $("perfChart");
  if (!chart) return;
  const gunSirasi = [1, 2, 3, 4, 5, 6, 0];
  const maks = Math.max(1, ...Object.values(gunSayilari));
  chart.innerHTML = gunSirasi.map(g => {
    const sayi = gunSayilari[g] || 0;
    const yuzde = (sayi / maks) * 100;
    return `<div class="perf-bar">
      <span class="perf-bar-num">${sayi}</span>
      <div class="perf-bar-inner" style="height:${yuzde}%"></div>
      <span class="perf-bar-label">${GUNLER_KISA[g]}</span>
    </div>`;
  }).join("");
}

function planToplantilarCiz() {
  const yakEl = $("toplantiYaklasan");
  const gecEl = $("toplantiGecmis");
  if (!yakEl || !gecEl || !S) return;
  const now2 = new Date();
  const toplantilar = S.toplantilar || [];
  const yaklasan = []; const gecmis = [];
  toplantilar.forEach(t => {
    if (!eslesir(t.baslik)) return;
    // Toplantı bitene kadar "yaklaşan" listesinde kalsın
    const dt = tarihOku(t.tarih);
    dt.setMinutes(saatDk(t.saat) + (+t.sure || 30));
    if (dt >= now2) yaklasan.push({ ...t, _dt: dt });
    else gecmis.push({ ...t, _dt: dt });
  });
  yaklasan.sort((a, b) => a._dt - b._dt);
  gecmis.sort((a, b) => b._dt - a._dt);
  const renderItem = t => {
    const [, m, d] = t.tarih.split("-");
    const gun = +d;
    const ay = aylar[+m - 1].slice(0, 3);
    const pa = projeAdi(t.proje);
    const link = guvenliLink(t.link);
    return `<li class="toplanti-item" data-act="toplanti-edit" data-id="${t.id}" title="Düzenlemek için tıkla">
      <div class="toplanti-tarih">
        <span class="tt-gun">${gun} ${ay}</span>
        <span class="tt-saat">${esc(t.saat)}</span>
      </div>
      <div class="toplanti-body">
        <div class="tb-baslik">${esc(t.baslik)}</div>
        <div class="tb-meta">
          ${t.sure ? `<span><svg width="11" height="11"><use href="#i-clock"/></svg> ${t.sure} dk</span>` : ""}
          ${t.katilimcilar ? `<span><svg width="11" height="11"><use href="#i-users"/></svg> ${esc(t.katilimcilar)}</span>` : ""}
          ${pa ? `<span><svg width="11" height="11"><use href="#i-briefcase"/></svg> ${esc(pa)}</span>` : ""}
          ${link ? `<a class="kurs-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-stop>Katıl →</a>` : ""}
        </div>
      </div>
      <button type="button" class="toplanti-del" data-act="del" data-list="toplantilar" data-id="${t.id}" aria-label="Sil">
        <svg width="14" height="14"><use href="#i-trash"/></svg>
      </button>
    </li>`;
  };
  yakEl.innerHTML = yaklasan.length ? yaklasan.map(renderItem).join("") : `<li class="toplanti-empty">Yaklaşan toplantı yok.</li>`;
  gecEl.innerHTML = gecmis.length ? gecmis.slice(0, 10).map(renderItem).join("") : `<li class="toplanti-empty">Geçmiş toplantı yok.</li>`;
}

function planSekmeDegistir(s) {
  planSekme = s;
  document.querySelectorAll(".plan-tab").forEach(t => t.classList.toggle("on", t.dataset.planTab === s));
  document.querySelectorAll(".plan-panel").forEach(p => p.classList.toggle("on", p.dataset.planPanel === s));
  if (s === "sprint") sprintCiz();
  if (s === "haftalik") planHaftalikCiz();
  if (s === "performans") { planPerformansCiz(); velocityCiz(); }
}

function miniPlanCiz() {
  const el = $("miniPlanList");
  if (!el || !S) return;
  const items = (S.planItems || []).slice().sort(planItemSirala).slice(0, 5);
  if (!items.length) {
    el.innerHTML = `<li class="mini-plan-empty">Bu hafta plan yok.</li>`;
    return;
  }
  el.innerHTML = items.map(it => {
    const gunKisa = GUNLER_KISA[+it.gun];
    return `<li class="mini-plan-item ${it.kategori || "gorev"}">
      <span class="mp-gun">${gunKisa}</span>
      <span class="mp-saat">${esc(it.saat)}</span>
      <span class="mp-baslik">${esc(it.baslik)}</span>
    </li>`;
  }).join("");
}

// ================= İŞ MODU: PROJELER =================
const PROJE_DURUM = { planlama: "Planlama", aktif: "Aktif", beklemede: "Beklemede", tamam: "Tamamlandı" };
let projeFiltre = "acik";

// Proje seçim kutularını (görev formu, sprint formu, toplantı formu) güncel listeyle doldurur
function projeSecenekleriDoldur() {
  if (!S) return;
  const acik = S.projeler.filter(p => p.durum !== "tamam");
  const html = `<option value="">Proje yok</option>` + acik.map(p => `<option value="${p.id}">${esc(p.ad)}</option>`).join("");
  document.querySelectorAll("select.proje-secim").forEach(sel => {
    const onceki = sel.value;
    sel.innerHTML = html;
    // Düzenlenen kayıt tamamlanmış bir projeye bağlıysa o seçeneği de ekle
    if (onceki && !acik.some(p => p.id === onceki)) {
      const p = bul("projeler", onceki);
      if (p) sel.insertAdjacentHTML("beforeend", `<option value="${p.id}">${esc(p.ad)}</option>`);
    }
    sel.value = onceki;
  });
}
const projeAdi = id => { const p = id && bul("projeler", id); return p ? p.ad : ""; };

// Projeye bağlı görev + sprint işlerinden ilerleme; bağlı iş yoksa manuel değer
function projeIlerleme(p) {
  const gorevler = S.tasks.filter(t => t.proje === p.id);
  const isler = S.sprintIsleri.filter(s => s.proje === p.id);
  const puanToplam = isler.reduce((t, s) => t + (+s.puan || 1), 0);
  const toplam = gorevler.length + puanToplam;
  // Açıklama metni: her görev 1 birim, her sprint işi puanı kadar birim sayılır
  const ozet = [gorevler.length && `${gorevler.length} görev`, isler.length && `${isler.length} sprint işi (${puanToplam} puan)`].filter(Boolean).join(" + ");
  const aciklama = "İlerleme = tamamlanan birim / toplam birim. Her görev 1 birim, her sprint işi puanı kadar birim sayılır.";
  if (p.durum === "tamam") return { yuzde: 100, otomatik: toplam > 0, toplam: gorevler.length + isler.length, ozet, aciklama };
  if (!toplam) return { yuzde: Math.min(100, Math.max(0, +p.ilerleme || 0)), otomatik: false, toplam: 0, ozet: "", aciklama: "Projeye bağlı görev ya da sprint işi yok; ilerleme elle giriliyor." };
  const biten = gorevler.filter(t => t.done).length + isler.filter(s => s.durum === "done").reduce((t, s) => t + (+s.puan || 1), 0);
  return { yuzde: Math.round(biten / toplam * 100), otomatik: true, toplam: gorevler.length + isler.length, ozet, aciklama };
}
const projeGecikti = p => p.durum !== "tamam" && p.bitis && gunFarki(p.bitis) < 0;

function projelerCiz() {
  const el = $("projeList");
  if (!el || !S) return;
  const tum = S.projeler;
  if ($("prjToplam")) $("prjToplam").textContent = tum.length;
  if ($("prjAktif")) $("prjAktif").textContent = tum.filter(p => p.durum === "aktif").length;
  if ($("prjGeciken")) $("prjGeciken").textContent = tum.filter(projeGecikti).length;
  if ($("prjTamam")) $("prjTamam").textContent = tum.filter(p => p.durum === "tamam").length;
  document.querySelectorAll("[data-proje-filtre]").forEach(b => b.classList.toggle("on", b.dataset.projeFiltre === projeFiltre));

  const oncelikSira = { high: 0, mid: 1, low: 2 };
  const liste = tum
    .filter(p => projeFiltre === "hepsi" || (projeFiltre === "tamam" ? p.durum === "tamam" : p.durum !== "tamam"))
    .filter(p => eslesir(p.ad))
    // Geciken projeler, önceliğinden bağımsız olarak en üstte; sonra öncelik, sonra teslim tarihi
    .sort((a, b) => (projeGecikti(b) ? 1 : 0) - (projeGecikti(a) ? 1 : 0)
      || (oncelikSira[a.oncelik] ?? 1) - (oncelikSira[b.oncelik] ?? 1)
      || (a.bitis || "9").localeCompare(b.bitis || "9"));
  if (!liste.length) {
    el.innerHTML = `<p class="plan-empty">${tum.length ? "Bu filtreye uyan proje yok." : "Henüz proje yok. Sağ üstteki \"Proje Ekle\" butonuna bas."}</p>`;
    return;
  }
  el.innerHTML = liste.map(p => {
    const il = projeIlerleme(p);
    const gecikti = projeGecikti(p);
    const kalan = p.bitis ? gunFarki(p.bitis) : NaN;
    const kalanMetin = !p.bitis ? "Teslim tarihi yok" : p.durum === "tamam" ? gunEtiket(p.bitis)
      : gecikti ? `${-kalan} gün gecikti` : kalan === 0 ? "Bugün teslim" : `${kalan} gün kaldı`;
    const oncelik = ONCELIK[p.oncelik] ? p.oncelik : "mid";
    return `<article class="proje-card durum-${PROJE_DURUM[p.durum] ? p.durum : "aktif"} ${gecikti ? "gecikti" : ""}" data-act="proje-edit" data-id="${p.id}" tabindex="0" title="Düzenlemek için tıkla">
      <div class="proje-ust">
        <span class="proje-durum">${PROJE_DURUM[p.durum] || "Aktif"}</span>
        <span class="task-pri-badge pri-${oncelik}"><svg width="10" height="10"><use href="#i-flag"/></svg> ${ONCELIK[oncelik]}</span>
      </div>
      <h3 class="proje-ad">${esc(p.ad)}</h3>
      ${p.ekip ? `<div class="proje-ekip"><svg width="12" height="12"><use href="#i-users"/></svg> ${esc(p.ekip)}</div>` : ""}
      <div class="proje-ilerleme">
        <div class="kurs-bar"><span style="width:${il.yuzde}%"></span></div>
        <span class="proje-yuzde">%${il.yuzde}</span>
      </div>
      <div class="proje-alt">
        <span class="${gecikti ? "proje-gecikme" : ""}"><svg width="11" height="11"><use href="#i-clock"/></svg> ${kalanMetin}</span>
        <span title="${esc(il.aciklama)}">${il.otomatik ? esc(il.ozet) : "Manuel ilerleme"} ⓘ</span>
      </div>
    </article>`;
  }).join("");
}

// ================= İŞ MODU: SPRINT =================
const sprintKalanGun = () => S && S.sprint ? gunFarki(S.sprint.bit) : NaN;
// Bitmiş sprintlerin tamamlanan işleri silinmez, "arsiv" alanıyla saklanır: panoda görünmezler
// ama projelerin ilerleme hesabında kalırlar (eskiden silindikleri için ilerleme düşüyordu).
const aktifSprintIsleri = () => S.sprintIsleri.filter(s => !s.arsiv);
function sprintPuanlari() {
  const isler = aktifSprintIsleri();
  const puan = s => +s.puan || 1;
  const toplam = isler.reduce((t, s) => t + puan(s), 0);
  const biten = isler.filter(s => s.durum === "done").reduce((t, s) => t + puan(s), 0);
  return { toplam, biten, yuzde: toplam ? Math.round(biten / toplam * 100) : 0 };
}

function sprintCiz() {
  if (!S || !$("sprintOzet")) return;
  const sp = S.sprint;
  const p = sprintPuanlari();
  const kalan = sprintKalanGun();
  const kapasite = +sp.kapasite || 20;
  const kalanMetin = kalan < 0 ? `Süresi ${-kalan} gün önce doldu` : kalan === 0 ? "Bugün bitiyor" : `${kalan} gün kaldı`;
  $("sprintOzet").innerHTML = `
    <div class="sprint-ozet-sol">
      <div class="sprint-ad">${esc(sp.ad)}</div>
      <div class="sprint-tarih">${gunEtiket(sp.bas)} – ${gunEtiket(sp.bit)} · <b class="${kalan < 0 ? "proje-gecikme" : ""}">${kalanMetin}</b></div>
      ${sp.hedef ? `<div class="sprint-hedef"><svg width="12" height="12"><use href="#i-target"/></svg> ${esc(sp.hedef)}</div>` : ""}
    </div>
    <div class="sprint-ozet-sag">
      <div class="sprint-puan"><b>${p.biten}</b> / ${p.toplam} puan</div>
      <div class="kurs-bar"><span style="width:${p.yuzde}%"></span></div>
      <div class="sprint-kapasite ${p.toplam > kapasite ? "asim" : ""}">Kapasite: ${kapasite} puan${p.toplam > kapasite ? ` · ${p.toplam - kapasite} puan fazla yük` : ""}</div>
    </div>`;

  const kolonlar = { todo: [], doing: [], done: [] };
  aktifSprintIsleri().filter(s => eslesir(s.baslik)).forEach(s => (kolonlar[s.durum] || kolonlar.todo).push(s));
  const item = s => {
    const pa = projeAdi(s.proje);
    const btn = (to, label, cls) => `<button type="button" class="ki-btn ${cls}" data-act="sprint-move" data-to="${to}" data-id="${s.id}">${label}</button>`;
    const aksiyon = s.durum === "done" ? btn("doing", "Geri", "undo")
      : s.durum === "doing" ? btn("done", "Bitti", "done-btn") + btn("todo", "Geri", "undo")
      : btn("doing", "Başla", "start");
    return `<li class="kanban-item ${s.durum === "done" ? "done" : ""}">
      <div class="ki-text">${esc(s.baslik)}</div>
      ${pa ? `<div class="sp-proje"><svg width="10" height="10"><use href="#i-briefcase"/></svg> ${esc(pa)}</div>` : ""}
      <div class="ki-meta">
        <span class="sp-puan" title="Efor puanı">${+s.puan || 1} p</span>
        <span class="ki-actions">${aksiyon}<button type="button" class="ki-btn x-btn" data-act="del" data-list="sprintIsleri" data-id="${s.id}" aria-label="Sil"><svg width="12" height="12"><use href="#i-x"/></svg></button></span>
      </div>
    </li>`;
  };
  const yaz = (id, liste, bos) => {
    if ($(id)) $(id).innerHTML = liste.length ? liste.map(item).join("") : `<li class="kanban-empty">${bos}</li>`;
    if ($(id + "Count")) $(id + "Count").textContent = liste.length;
  };
  yaz("spTodo", kolonlar.todo, "Yapılacak iş yok");
  yaz("spDoing", kolonlar.doing, "Devam eden yok");
  yaz("spDone", kolonlar.done, "Tamamlanan yok");
  velocityCiz();
}

function sprintMiniCiz() {
  const el = $("sprintMini");
  if (!el || !S) return;
  const p = sprintPuanlari();
  const kalan = sprintKalanGun();
  const devam = aktifSprintIsleri().filter(s => s.durum === "doing");
  el.innerHTML = `
    <div class="sprint-mini-ust"><b>${esc(S.sprint.ad)}</b><span>${kalan < 0 ? "Süresi doldu" : kalan === 0 ? "Bugün bitiyor" : kalan + " gün kaldı"}</span></div>
    <div class="kurs-bar"><span style="width:${p.yuzde}%"></span></div>
    <div class="sprint-mini-alt">%${p.yuzde} tamamlandı · ${p.biten}/${p.toplam} puan</div>
    <ul class="mini-plan-list">${devam.length
      ? devam.slice(0, 4).map(s => `<li class="mini-plan-item odak"><span class="mp-saat">${+s.puan || 1}p</span><span class="mp-baslik">${esc(s.baslik)}</span></li>`).join("")
      : `<li class="mini-plan-empty">Şu an devam eden sprint işi yok.</li>`}</ul>`;
}

function velocityCiz() {
  const el = $("velocityChart");
  if (!el || !S) return;
  const son = S.sprintGecmis.slice(-6);
  if (!son.length) { el.innerHTML = `<p class="plan-empty" style="width:100%">Bir sprinti bitirdiğinde tamamlanan puanlar burada görünür.</p>`; return; }
  const maks = Math.max(1, ...son.map(s => s.toplam || 0));
  el.innerHTML = son.map(s => `<div class="perf-bar" title="${esc(s.ad)}: ${s.biten}/${s.toplam} puan">
      <span class="perf-bar-num">${s.biten}</span>
      <div class="perf-bar-inner" style="height:${(s.biten / maks) * 100}%"></div>
      <span class="perf-bar-label">${esc(s.ad.replace("Sprint ", "S"))}</span>
    </div>`).join("");
}

// Sprinti kapatır: tamamlanan puanı geçmişe yazar, bitmeyen işleri yeni sprinte taşır
async function sprintBitir() {
  const sp = S.sprint;
  const p = sprintPuanlari();
  const bitmeyen = aktifSprintIsleri().filter(s => s.durum !== "done").length;
  if (!await onayIste({ baslik: `"${sp.ad}" bitirilsin mi?`, mesaj: `Tamamlanan: ${p.biten}/${p.toplam} puan\n${bitmeyen} bitmemiş iş yeni sprinte taşınacak.`, onay: "Sprinti bitir" })) return;
  if (S.sprint !== sp) return; // beklerken başka cihazdan değişmiş
  S.sprintGecmis.push({ ad: sp.ad, bas: sp.bas, bit: sp.bit, biten: p.biten, toplam: p.toplam });
  if (S.sprintGecmis.length > 20) S.sprintGecmis.splice(0, S.sprintGecmis.length - 20);
  S.sprintIsleri.forEach(s => { if (!s.arsiv && s.durum === "done") s.arsiv = sp.ad; });
  const sure = Math.max(1, Math.round((tarihOku(sp.bit) - tarihOku(sp.bas)) / GUN_MS) + 1);
  // Erken bitirildiyse yeni sprint bugün başlar; son gününde bitirildiyse yarın;
  // süresi geçtikten sonra bitirildiyse yine bugün (arada sprintsiz boşluk kalmasın).
  const bugun = tarihOku(todayKey);
  const ertesi = tarihOku(sp.bit); ertesi.setDate(ertesi.getDate() + 1);
  const bas = sp.bit === todayKey ? ertesi : bugun;
  const bit = new Date(bas); bit.setDate(bas.getDate() + sure - 1);
  const no = (+sp.no || S.sprintGecmis.length) + 1;
  S.sprint = { no, ad: `Sprint ${no}`, bas: tarihKey(bas), bit: tarihKey(bit), hedef: "", kapasite: sp.kapasite || 20 };
  bildirimEkle("success", `${sp.ad} tamamlandı`, `${p.biten}/${p.toplam} puan bitirildi`, "sprint-bitti-" + sp.ad + sp.bit);
  ciz();
}

// ================= İŞ MODU: TOPLANTI TAKVİMİ =================
let tkHaftaOfset = 0;
function toplantiHaftaCiz() {
  const el = $("tkHafta");
  if (!el || !S) return;
  const bugun = tarihOku(todayKey);
  const pzt = new Date(bugun);
  pzt.setDate(bugun.getDate() + (bugun.getDay() === 0 ? -6 : 1 - bugun.getDay()) + tkHaftaOfset * 7);
  const gunler = [...Array(7)].map((_, i) => { const d = new Date(pzt); d.setDate(pzt.getDate() + i); return d; });
  const son = gunler[6];
  if ($("tkHaftaBaslik")) {
    $("tkHaftaBaslik").textContent = `${pzt.getDate()} ${aylar[pzt.getMonth()]} – ${son.getDate()} ${aylar[son.getMonth()]} ${son.getFullYear()}`;
  }
  // Toplantıları güne göre bir kez grupla
  const gunGrup = {};
  S.toplantilar.forEach(t => { (gunGrup[t.tarih] = gunGrup[t.tarih] || []).push(t); });
  el.innerHTML = gunler.map(d => {
    const k = tarihKey(d);
    const liste = (gunGrup[k] || []).filter(t => eslesir(t.baslik)).sort((a, b) => (a.saat || "").localeCompare(b.saat || ""));
    return `<div class="tk-gun ${k === todayKey ? "bugun" : ""} ${k < todayKey ? "gecmis" : ""}">
      <div class="tk-gun-head"><span>${GUNLER_KISA[d.getDay()]}</span><b>${d.getDate()}</b></div>
      <div class="tk-gun-body">
        ${liste.map(t => `<button type="button" class="tk-toplanti" data-act="toplanti-edit" data-id="${t.id}" title="${esc(t.baslik)}">
            <span class="tk-saat">${esc(t.saat || "")}</span>
            <span class="tk-baslik">${esc(t.baslik)}</span>
          </button>`).join("")}
        <button type="button" class="tk-ekle" data-open="dlgToplanti" data-tarih="${k}" aria-label="${gunEtiket(k)} için toplantı ekle">+</button>
      </div>
    </div>`;
  }).join("");
}

// ================= İŞ MODU: ÖNCELİKLİ İŞLER =================
// Farklı kaynaklardan aciliyete göre sıralanmış tek bir "şimdi neye bakmalıyım" listesi
function oncelikCiz() {
  const el = $("oncelikListe");
  if (!el || !S) return;
  const simdiDk = new Date().getHours() * 60 + new Date().getMinutes();
  const items = [];
  S.projeler.forEach(p => {
    if (p.durum === "tamam" || !p.bitis) return;
    const f = gunFarki(p.bitis);
    if (f < 0) items.push({ skor: 0, tip: "kritik", etiket: "Gecikti", baslik: p.ad, alt: `${-f} gün gecikti`, view: "proje" });
    else if (f <= 3) items.push({ skor: 2 + f / 10, tip: "uyari", etiket: "Teslim", baslik: p.ad, alt: f === 0 ? "Bugün teslim" : `${f} gün kaldı`, view: "proje" });
  });
  S.toplantilar.filter(t => t.tarih === todayKey && saatDk(t.saat) + (+t.sure || 30) >= simdiDk).forEach(t => {
    items.push({ skor: 1 + saatDk(t.saat) / 10000, tip: "toplanti", etiket: "Toplantı", baslik: t.baslik, alt: `Bugün ${t.saat}`, view: "toplanti" });
  });
  S.tasks.filter(t => !t.done && t.p === "high").forEach(t => {
    items.push({ skor: t.doing ? 3 : 3.5, tip: "yuksek", etiket: "Yüksek", baslik: t.t, alt: (t.doing ? "Devam ediyor" : "Bekliyor") + (projeAdi(t.proje) ? " · " + projeAdi(t.proje) : ""), view: "tasks" });
  });
  aktifSprintIsleri().filter(s => s.durum === "doing").forEach(s => {
    items.push({ skor: 4, tip: "sprint", etiket: "Sprint", baslik: s.baslik, alt: `${+s.puan || 1} puan · devam ediyor`, view: "sprint" });
  });
  items.sort((a, b) => a.skor - b.skor);
  el.innerHTML = items.length ? items.slice(0, 6).map(it => `
    <li class="oncelik-item ${it.tip}">
      <button type="button" data-view="${it.view}">
        <span class="oncelik-etiket">${it.etiket}</span>
        <span class="oncelik-body"><b>${esc(it.baslik)}</b><small>${esc(it.alt)}</small></span>
        <svg width="14" height="14"><use href="#i-chevron-right"/></svg>
      </button>
    </li>`).join("")
    : `<li class="is-bugun-empty">Acil bir iş yok. Yüksek öncelikli görevler, yaklaşan teslimler ve bugünkü toplantılar burada görünür.</li>`;
}

// ============ İŞ MODU: BUGÜNÜN ÖZETİ ============
function isBugunCiz() {
  const grid = $("isBugunGrid");
  const liste = $("isBugunListe");
  const tarihEl = $("isBugunTarih");
  if (!grid || !liste || !S) return;

  if (tarihEl) {
    const d = new Date();
    tarihEl.textContent = `${GUNLER[d.getDay()]}, ${d.getDate()} ${aylar[d.getMonth()]}`;
  }

  const bugunToplantilar = (S.toplantilar || [])
    .filter(t => t.tarih === todayKey)
    .sort((a, b) => (a.saat || "").localeCompare(b.saat || ""));

  const bugunPlan = (S.planItems || [])
    .filter(p => +p.gun === bugunGunNo)
    .sort((a, b) => saatDk(a.saat) - saatDk(b.saat));

  // Teslimler: eski "deadlines" kayıtları + 3 gün içinde teslimi olan açık projeler
  // (eskiden sadece arayüzden eklenemeyen deadlines sayıldığı için sayaç hep 0'dı)
  const yaklasanTeslim = [
    ...(S.deadlines || []),
    ...(S.projeler || []).filter(p => p.durum !== "tamam" && p.bitis).map(p => ({ t: p.ad, d: p.bitis })),
  ]
    .filter(d => { const fark = gunFarki(d.d); return fark >= 0 && fark <= 3; })
    .sort((a, b) => a.d.localeCompare(b.d));

  const bekleyenGorev = (S.tasks || []).filter(t => !t.done).length;

  grid.innerHTML = `
    <div class="is-bugun-stat">
      <span class="is-bugun-stat-num">${bugunToplantilar.length}</span>
      <span class="is-bugun-stat-lbl">Toplantı</span>
    </div>
    <div class="is-bugun-stat">
      <span class="is-bugun-stat-num bekleyen">${bekleyenGorev}</span>
      <span class="is-bugun-stat-lbl">Görev</span>
    </div>
    <div class="is-bugun-stat">
      <span class="is-bugun-stat-num ${yaklasanTeslim.length ? 'uyari' : ''}">${yaklasanTeslim.length}</span>
      <span class="is-bugun-stat-lbl">Teslim</span>
    </div>
  `;

  const items = [];

  bugunToplantilar.forEach(t => {
    items.push({
      tip: "toplanti",
      saat: t.saat || "--:--",
      baslik: t.baslik,
      tur: "Toplantı",
      _sort: saatDk(t.saat || "00:00"),
    });
  });

  bugunPlan.forEach(p => {
    items.push({
      tip: p.kategori === "toplanti" ? "toplanti" : "gorev",
      saat: p.saat,
      baslik: p.baslik,
      tur: planKategoriEtiket(p.kategori),
      _sort: saatDk(p.saat),
    });
  });

  yaklasanTeslim.forEach(d => {
    const fark = gunFarki(d.d);
    items.push({
      tip: "teslim",
      saat: fark === 0 ? "Bugün" : `${fark}g`,
      baslik: d.t,
      tur: "Teslim",
      _sort: fark === 0 ? -1 : 10000 + fark,
    });
  });

  items.sort((a, b) => a._sort - b._sort);

  if (!items.length) {
    liste.innerHTML = `<li class="is-bugun-empty">Bugün için planlanmış bir şey yok 😌</li>`;
  } else {
    liste.innerHTML = items.slice(0, 6).map(it => `
      <li class="${it.tip}">
        <span class="ib-saat">${esc(it.saat)}</span>
        <span class="ib-baslik">${esc(it.baslik)}</span>
        <span class="ib-tur">${esc(it.tur)}</span>
      </li>
    `).join("");
  }
}

