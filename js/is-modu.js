// ================= İŞ PLANI =================
function planKategoriEtiket(k) {
  return k === "toplanti" ? ceviri("m.toplanti_2", null, "Toplantı") : k === "gorev" ? ceviri("m.gorev_2", null, "Görev") : k === "odak" ? ceviri("m.odak", null, "Odak") : k === "mola" ? ceviri("m.mola", null, "Mola") : ceviri("m.diger", null, "Diğer");
}
function planItemSirala(a, b) { return (+a.gun) - (+b.gun) || saatDk(a.saat) - saatDk(b.saat); }

function planHaftalikCiz() {
  const el = $("haftalikPlanList");
  if (!el || !S) return;
  const items = (S.planItems || []).slice().sort(planItemSirala);
  if (!items.length) {
    el.innerHTML = `<p class="plan-empty">${ceviri("m.henuz_plan_yok_asagidaki_yeni_is_ekl", null, "Henüz plan yok. Aşağıdaki \"Yeni İş Ekle\" butonuna bas.")}</p>`;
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
        <li class="plan-item ${it.kategori || "gorev"}" data-act="plan-edit" data-id="${it.id}" title="${esc(ceviri("m.duzenlemek_icin_tikla", null, "Düzenlemek için tıkla"))}">
          <span class="pi-saat">${esc(it.saat)}</span>
          <span class="pi-baslik">${esc(it.baslik)}</span>
          <span class="pi-kategori">${planKategoriEtiket(it.kategori)}</span>
          <button type="button" class="pi-del" data-act="del" data-list="planItems" data-id="${it.id}" aria-label="${esc(ceviri("m.sil_etiket", null, "Sil"))}">
            <svg width="14" height="14"><use href="#i-x"/></svg>
          </button>
        </li>`).join("") +
      `</ul></div>`;
  });
  el.innerHTML = html || `<p class="plan-empty">${ceviri("m.bu_hafta_icin_plan_yok", null, "Bu hafta için plan yok.")}</p>`;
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
    return `<li class="toplanti-item" data-act="toplanti-edit" data-id="${t.id}" title="${esc(ceviri("m.duzenlemek_icin_tikla", null, "Düzenlemek için tıkla"))}">
      <div class="toplanti-tarih">
        <span class="tt-gun">${gun} ${ay}</span>
        <span class="tt-saat">${esc(t.saat)}</span>
      </div>
      <div class="toplanti-body">
        <div class="tb-baslik">${esc(t.baslik)}</div>
        <div class="tb-meta">
          ${t.sure ? `<span><svg width="11" height="11"><use href="#i-clock"/></svg> ${t.sure} ${ceviri("m.dk_birim", null, "dk")}</span>` : ""}
          ${t.katilimcilar ? `<span><svg width="11" height="11"><use href="#i-users"/></svg> ${esc(t.katilimcilar)}</span>` : ""}
          ${pa ? `<span><svg width="11" height="11"><use href="#i-briefcase"/></svg> ${esc(pa)}</span>` : ""}
          ${link ? `<a class="kurs-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-stop>${ceviri("m.katil", null, "Katıl")} →</a>` : ""}
        </div>
      </div>
      <button type="button" class="toplanti-del" data-act="del" data-list="toplantilar" data-id="${t.id}" aria-label="${esc(ceviri("m.sil_etiket", null, "Sil"))}">
        <svg width="14" height="14"><use href="#i-trash"/></svg>
      </button>
    </li>`;
  };
  yakEl.innerHTML = yaklasan.length ? yaklasan.map(renderItem).join("") : `<li class="toplanti-empty">${ceviri("m.yaklasan_toplanti_yok", null, "Yaklaşan toplantı yok.")}</li>`;
  gecEl.innerHTML = gecmis.length ? gecmis.slice(0, 10).map(renderItem).join("") : `<li class="toplanti-empty">${ceviri("m.gecmis_toplanti_yok", null, "Geçmiş toplantı yok.")}</li>`;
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
    el.innerHTML = `<li class="mini-plan-empty">${ceviri("m.bu_hafta_plan_yok", null, "Bu hafta plan yok.")}</li>`;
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
const PROJE_DURUM = { planlama: ceviri("m.planlama", null, "Planlama"), aktif: ceviri("m.aktif", null, "Aktif"), beklemede: ceviri("m.beklemede", null, "Beklemede"), tamam: ceviri("m.tamamlandi_3", null, "Tamamlandı") };
let projeFiltre = "acik";

// Proje seçim kutularını (görev formu, sprint formu, toplantı formu) güncel listeyle doldurur
function projeSecenekleriDoldur() {
  if (!S) return;
  const acik = S.projeler.filter(p => p.durum !== "tamam");
  const html = `<option value="">${ceviri("m.proje_yok", null, "Proje yok")}</option>` + acik.map(p => `<option value="${p.id}">${esc(p.ad)}</option>`).join("");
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
function projeKayitlariniGrupla(toplantilarDahil = false) {
  // Her çizim veya paylaşım turunda bir kez oluşturulur. Değişen S için önbellek tutulmaz.
  const gruplar = new Map();
  function grup(id) {
    if (!gruplar.has(id)) gruplar.set(id, { gorevler: [], isler: [], toplantilar: [] });
    return gruplar.get(id);
  }
  for (const t of S.tasks) if (t.proje) grup(t.proje).gorevler.push(t);
  for (const s of S.sprintIsleri) if (s.proje) grup(s.proje).isler.push(s);
  if (toplantilarDahil) {
    for (const t of S.toplantilar) if (t.proje) grup(t.proje).toplantilar.push(t);
  }
  return grup;
}

function projeIlerleme(p, { gorevler, isler } = projeKayitlariniGrupla()(p.id)) {
  const puanToplam = isler.reduce((t, s) => t + (+s.puan || 1), 0);
  const toplam = gorevler.length + puanToplam;
  // Açıklama metni: her görev 1 birim, her sprint işi puanı kadar birim sayılır
  const ozet = [gorevler.length && `${gorevler.length} ${ceviri("m.gorev", null, "görev")}`, isler.length && `${isler.length} ${ceviri("m.sprint_isi", null, "sprint işi (")}${puanToplam} ${ceviri("m.puan_birim", null, "puan")})`].filter(Boolean).join(" + ");
  const aciklama = ceviri("m.ilerleme_aciklama", null, "İlerleme = tamamlanan birim / toplam birim. Her görev 1 birim, her sprint işi puanı kadar birim sayılır.");
  if (p.durum === "tamam") return { yuzde: 100, otomatik: toplam > 0, toplam: gorevler.length + isler.length, ozet, aciklama };
  if (!toplam) return { yuzde: Math.min(100, Math.max(0, +p.ilerleme || 0)), otomatik: false, toplam: 0, ozet: "", aciklama: ceviri("m.ilerleme_elle", null, "Projeye bağlı görev ya da sprint işi yok; ilerleme elle giriliyor.") };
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
    el.innerHTML = `<p class="plan-empty">${tum.length ? ceviri("m.bu_filtreye_uyan_proje_yok", null, "Bu filtreye uyan proje yok.") : ceviri("m.henuz_proje_yok", null, "Henüz proje yok. Sağ üstteki \"Proje Ekle\" butonuna bas.")}</p>`;
    return;
  }
  const grup = projeKayitlariniGrupla();
  el.innerHTML = liste.map(p => {
    const il = projeIlerleme(p, grup(p.id));
    const gecikti = projeGecikti(p);
    const kalan = p.bitis ? gunFarki(p.bitis) : NaN;
    const kalanMetin = !p.bitis ? ceviri("m.teslim_tarihi_yok", null, "Teslim tarihi yok") : p.durum === "tamam" ? gunEtiket(p.bitis)
      : gecikti ? `${-kalan} ${ceviri("m.gun_gecikti", null, "gün gecikti")}` : kalan === 0 ? ceviri("m.bugun_teslim", null, "Bugün teslim") : `${kalan} ${ceviri("m.gun_kaldi", null, "gün kaldı")}`;
    const oncelik = ONCELIK[p.oncelik] ? p.oncelik : "mid";
    return `<article class="proje-card durum-${PROJE_DURUM[p.durum] ? p.durum : "aktif"} ${gecikti ? "gecikti" : ""}" data-act="proje-edit" data-id="${p.id}" tabindex="0" title="${esc(ceviri("m.duzenlemek_icin_tikla", null, "Düzenlemek için tıkla"))}">
      <div class="proje-ust">
        <span class="proje-durum">${PROJE_DURUM[p.durum] || ceviri("m.aktif", null, "Aktif")}</span>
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
        <span title="${esc(il.aciklama)}">${il.otomatik ? esc(il.ozet) : ceviri("m.manuel_ilerleme", null, "Manuel ilerleme")} ⓘ</span>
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
  const kalanMetin = kalan < 0 ? `${ceviri("m.suresi", null, "Süresi")} ${-kalan} ${ceviri("m.gun_once_doldu", null, "gün önce doldu")}` : kalan === 0 ? ceviri("m.bugun_bitiyor", null, "Bugün bitiyor") : `${kalan} ${ceviri("m.gun_kaldi", null, "gün kaldı")}`;
  $("sprintOzet").innerHTML = `
    <div class="sprint-ozet-sol">
      <div class="sprint-ad">${esc(sp.ad)}</div>
      <div class="sprint-tarih">${gunEtiket(sp.bas)} – ${gunEtiket(sp.bit)} · <b class="${kalan < 0 ? "proje-gecikme" : ""}">${kalanMetin}</b></div>
      ${sp.hedef ? `<div class="sprint-hedef"><svg width="12" height="12"><use href="#i-target"/></svg> ${esc(sp.hedef)}</div>` : ""}
    </div>
    <div class="sprint-ozet-sag">
      <div class="sprint-puan"><b>${p.biten}</b> / ${p.toplam} ${ceviri("m.puan_birim", null, "puan")}</div>
      <div class="kurs-bar"><span style="width:${p.yuzde}%"></span></div>
      <div class="sprint-kapasite ${p.toplam > kapasite ? "asim" : ""}">${ceviri("m.kapasite", null, "Kapasite:")} ${kapasite} ${ceviri("m.puan_birim", null, "puan")}${p.toplam > kapasite ? ` · ${p.toplam - kapasite} ${ceviri("m.puan_fazla_yuk", null, "puan fazla yük")}` : ""}</div>
    </div>`;

  const kolonlar = { todo: [], doing: [], done: [] };
  aktifSprintIsleri().filter(s => eslesir(s.baslik)).forEach(s => (kolonlar[s.durum] || kolonlar.todo).push(s));
  const item = s => {
    const pa = projeAdi(s.proje);
    const btn = (to, label, cls) => `<button type="button" class="ki-btn ${cls}" data-act="sprint-move" data-to="${to}" data-id="${s.id}">${label}</button>`;
    const aksiyon = s.durum === "done" ? btn("doing", ceviri("m.geri", null, "Geri"), "undo")
      : s.durum === "doing" ? btn("done", ceviri("m.bitti", null, "Bitti"), "done-btn") + btn("todo", ceviri("m.geri", null, "Geri"), "undo")
      : btn("doing", ceviri("m.basla", null, "Başla"), "start");
    return `<li class="kanban-item ${s.durum === "done" ? "done" : ""}">
      <div class="ki-text">${esc(s.baslik)}</div>
      ${pa ? `<div class="sp-proje"><svg width="10" height="10"><use href="#i-briefcase"/></svg> ${esc(pa)}</div>` : ""}
      <div class="ki-meta">
        <span class="sp-puan" title="${esc(ceviri("m.efor_puani", null, "Efor puanı"))}">${+s.puan || 1} p</span>
        <span class="ki-actions">${aksiyon}<button type="button" class="ki-btn x-btn" data-act="del" data-list="sprintIsleri" data-id="${s.id}" aria-label="${esc(ceviri("m.sil_etiket", null, "Sil"))}"><svg width="12" height="12"><use href="#i-x"/></svg></button></span>
      </div>
    </li>`;
  };
  const yaz = (id, liste, bos) => {
    if ($(id)) $(id).innerHTML = liste.length ? liste.map(item).join("") : `<li class="kanban-empty">${bos}</li>`;
    if ($(id + "Count")) $(id + "Count").textContent = liste.length;
  };
  yaz("spTodo", kolonlar.todo, ceviri("m.yapilacak_is_yok", null, "Yapılacak iş yok"));
  yaz("spDoing", kolonlar.doing, ceviri("m.devam_eden_yok", null, "Devam eden yok"));
  yaz("spDone", kolonlar.done, ceviri("m.tamamlanan_yok", null, "Tamamlanan yok"));
  velocityCiz();
}

function sprintMiniCiz() {
  const el = $("sprintMini");
  if (!el || !S) return;
  const p = sprintPuanlari();
  const kalan = sprintKalanGun();
  const devam = aktifSprintIsleri().filter(s => s.durum === "doing");
  el.innerHTML = `
    <div class="sprint-mini-ust"><b>${esc(S.sprint.ad)}</b><span>${kalan < 0 ? ceviri("m.suresi_doldu", null, "Süresi doldu") : kalan === 0 ? ceviri("m.bugun_bitiyor", null, "Bugün bitiyor") : kalan + ceviri("m.gun_kaldi_2", null, " gün kaldı")}</span></div>
    <div class="kurs-bar"><span style="width:${p.yuzde}%"></span></div>
    <div class="sprint-mini-alt">%${p.yuzde} ${ceviri("m.tamamlandi_2", null, "tamamlandı ·")} ${p.biten}/${p.toplam} ${ceviri("m.puan_birim", null, "puan")}</div>
    <ul class="mini-plan-list">${devam.length
      ? devam.slice(0, 4).map(s => `<li class="mini-plan-item odak"><span class="mp-saat">${+s.puan || 1}p</span><span class="mp-baslik">${esc(s.baslik)}</span></li>`).join("")
      : `<li class="mini-plan-empty">${ceviri("m.su_an_devam_eden_sprint_isi_yok", null, "Şu an devam eden sprint işi yok.")}</li>`}</ul>`;
}

function velocityCiz() {
  const el = $("velocityChart");
  if (!el || !S) return;
  const son = S.sprintGecmis.slice(-6);
  if (!son.length) { el.innerHTML = `<p class="plan-empty" style="width:100%">${ceviri("m.bir_sprinti_bitirdiginde_tamamlanan", null, "Bir sprinti bitirdiğinde tamamlanan puanlar burada görünür.")}</p>`; return; }
  const maks = Math.max(1, ...son.map(s => s.toplam || 0));
  el.innerHTML = son.map(s => `<div class="perf-bar" title="${esc(s.ad)}: ${s.biten}/${s.toplam} ${esc(ceviri("m.puan_birim", null, "puan"))}">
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
  if (!await onayIste({ baslik: `"${sp.ad}${ceviri("m.bitirilsin_mi", null, "\" bitirilsin mi?")}`, mesaj: `${ceviri("m.tamamlanan", null, "Tamamlanan:")} ${p.biten}/${p.toplam} ${ceviri("m.puan_birim", null, "puan")}\n${bitmeyen} ${ceviri("m.bitmemis_is_yeni_sprinte_tasinacak", null, "bitmemiş iş yeni sprinte taşınacak.")}`, onay: ceviri("m.sprinti_bitir", null, "Sprinti bitir") })) return;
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
  bildirimEkle("success", `${sp.ad} ${ceviri("m.tamamlandi", null, "tamamlandı")}`, `${p.biten}/${p.toplam} ${ceviri("m.puan_bitirildi", null, "puan bitirildi")}`, "sprint-bitti-" + sp.ad + sp.bit);
  veriDegisti();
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
        <button type="button" class="tk-ekle" data-open="dlgToplanti" data-tarih="${k}" aria-label="${esc(ceviri("m.gun_icin_toplanti_ekle", { gun: gunEtiket(k) }, "{gun} için toplantı ekle"))}">+</button>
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
    if (f < 0) items.push({ skor: 0, tip: "kritik", etiket: ceviri("m.gecikti_2", null, "Gecikti"), baslik: p.ad, alt: `${-f} ${ceviri("m.gun_gecikti", null, "gün gecikti")}`, view: "proje" });
    else if (f <= 3) items.push({ skor: 2 + f / 10, tip: "uyari", etiket: ceviri("m.teslim", null, "Teslim"), baslik: p.ad, alt: f === 0 ? ceviri("m.bugun_teslim", null, "Bugün teslim") : `${f} ${ceviri("m.gun_kaldi", null, "gün kaldı")}`, view: "proje" });
  });
  S.toplantilar.filter(t => t.tarih === todayKey && saatDk(t.saat) + (+t.sure || 30) >= simdiDk).forEach(t => {
    items.push({ skor: 1 + saatDk(t.saat) / 10000, tip: "toplanti", etiket: ceviri("m.toplanti_2", null, "Toplantı"), baslik: t.baslik, alt: `${ceviri("m.bugun", null, "Bugün")} ${t.saat}`, view: "toplanti" });
  });
  S.tasks.filter(t => !t.done && t.p === "high").forEach(t => {
    items.push({ skor: t.doing ? 3 : 3.5, tip: "yuksek", etiket: ceviri("m.yuksek", null, "Yüksek"), baslik: t.t, alt: (t.doing ? ceviri("m.devam_ediyor", null, "Devam ediyor") : ceviri("m.bekliyor", null, "Bekliyor")) + (projeAdi(t.proje) ? " · " + projeAdi(t.proje) : ""), view: "tasks" });
  });
  aktifSprintIsleri().filter(s => s.durum === "doing").forEach(s => {
    items.push({ skor: 4, tip: "sprint", etiket: ceviri("m.sprint", null, "Sprint"), baslik: s.baslik, alt: `${+s.puan || 1} ${ceviri("m.puan_devam_ediyor", null, "puan · devam ediyor")}`, view: "sprint" });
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
    : `<li class="is-bugun-empty">${ceviri("m.acil_bir_is_yok_yuksek_oncelikli_gor", null, "Acil bir iş yok. Yüksek öncelikli görevler, yaklaşan teslimler ve bugünkü toplantılar burada görünür.")}</li>`;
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
      <span class="is-bugun-stat-lbl">${ceviri("m.toplanti_2", null, "Toplantı")}</span>
    </div>
    <div class="is-bugun-stat">
      <span class="is-bugun-stat-num bekleyen">${bekleyenGorev}</span>
      <span class="is-bugun-stat-lbl">${ceviri("m.gorev_2", null, "Görev")}</span>
    </div>
    <div class="is-bugun-stat">
      <span class="is-bugun-stat-num ${yaklasanTeslim.length ? 'uyari' : ''}">${yaklasanTeslim.length}</span>
      <span class="is-bugun-stat-lbl">${ceviri("m.teslim", null, "Teslim")}</span>
    </div>
  `;

  const items = [];

  bugunToplantilar.forEach(t => {
    items.push({
      tip: "toplanti",
      saat: t.saat || "--:--",
      baslik: t.baslik,
      tur: ceviri("m.toplanti_2", null, "Toplantı"),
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
      saat: fark === 0 ? ceviri("m.bugun", null, "Bugün") : `${fark}g`,
      baslik: d.t,
      tur: ceviri("m.teslim", null, "Teslim"),
      _sort: fark === 0 ? -1 : 10000 + fark,
    });
  });

  items.sort((a, b) => a._sort - b._sort);

  if (!items.length) {
    liste.innerHTML = `<li class="is-bugun-empty">${ceviri("m.bugun_icin_planlanmis_bir_sey_yok", null, "Bugün için planlanmış bir şey yok 😌")}</li>`;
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

