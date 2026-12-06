// ================= DERS PROGRAMI =================
function dersSirala(a, b) { return saatDk(a.bas) - saatDk(b.bas); }
function bugunDersler() { return ((S && S.dersler) || []).filter(d => +d.gun === bugunGunNo).sort(dersSirala); }
// Tablo varsayılan olarak 08:00-20:00 arasını gösterir; daha erken/geç başlayan ya da biten
// ders varsa aralık genişletilir (eskiden bu dersler tabloda hiç görünmüyordu).
function dersSaatleri(dersler) {
  let ilk = 8, son = 20;
  dersler.forEach(d => {
    const b = Math.floor(saatDk(d.bas) / 60);
    const e = Math.ceil(saatDk(d.bit) / 60) - 1;
    if (b >= 0 && b < ilk) ilk = b;
    if (e > son) son = Math.min(23, e);
    if (b > son) son = Math.min(23, b);
  });
  return Array.from({ length: son - ilk + 1 }, (_, i) => ilk + i);
}

// Aynı gün çakışan dersleri yan yana şeritlere dağıtır: { id: { serit, seritSayi } }
function dersSeritleri(gunDersleri) {
  const sonuc = {};
  let grup = [], grupBit = -1;
  const grubuKapat = () => {
    const seritBit = [];
    grup.forEach(d => {
      let s = seritBit.findIndex(b => b <= saatDk(d.bas));
      if (s < 0) { s = seritBit.length; seritBit.push(0); }
      seritBit[s] = saatDk(d.bit);
      sonuc[d.id] = { serit: s };
    });
    grup.forEach(d => { sonuc[d.id].seritSayi = seritBit.length; });
    grup = []; grupBit = -1;
  };
  gunDersleri.slice().sort(dersSirala).forEach(d => {
    if (grup.length && saatDk(d.bas) >= grupBit) grubuKapat();
    grup.push(d);
    grupBit = Math.max(grupBit, saatDk(d.bit));
  });
  if (grup.length) grubuKapat();
  return sonuc;
}

// Tablodaki her satır 5 dakika: dersler dakikası dakikasına yerleşir. (Eskiden tam saate
// yuvarlanıyordu; 13:30 dersi 13:00'te başlıyor, 09:50 dersi 09:00 dersinin üstüne biniyordu.)
const DERS_SATIR_DK = 5;

function haftalikGridCiz() {
  const grid = $("haftalikGrid");
  if (!grid || !S) return;
  const empty = $("dersEmpty");
  const dersler = S.dersler || [];
  const simdi = new Date();
  const simdiGun = simdi.getDay();
  const simdiDk = simdi.getHours() * 60 + simdi.getMinutes();
  // İstatistikler: farklı ders sayısı (haftada iki kez olan ders bir kez), bugünkü ders, haftalık ders süresi
  // (eskiden "Toplam Ders" ile "Bu Hafta" her zaman aynı sayıydı)
  const farkliDers = new Set(dersler.map(d => (d.ad || "").trim().toLocaleLowerCase("tr"))).size;
  const haftalikDk = dersler.reduce((t, d) => t + dersSuresi(d), 0);
  if ($("statDersSayi")) $("statDersSayi").textContent = farkliDers;
  if ($("statDersBugun")) $("statDersBugun").textContent = dersler.filter(d => +d.gun === simdiGun).length;
  if ($("statDersHafta")) $("statDersHafta").textContent = dersSureMetni(haftalikDk);
  const cerceve = grid.closest(".haftalik-grid-wrap");
  if (!dersler.length) {
    grid.innerHTML = "";
    grid.style.gridTemplateRows = "";
    if (empty) empty.hidden = false;
    if (cerceve) cerceve.hidden = true;
    return;
  }
  if (empty) empty.hidden = true;
  if (cerceve) cerceve.hidden = false;
  const gunSirasi = [1, 2, 3, 4, 5, 6, 0];
  const SAATLER = dersSaatleri(dersler);
  const ilkDk = SAATLER[0] * 60;
  const sonDk = (SAATLER[SAATLER.length - 1] + 1) * 60;
  const saatSatir = 60 / DERS_SATIR_DK;
  const satir = dk => 2 + Math.round((Math.min(sonDk, Math.max(ilkDk, dk)) - ilkDk) / DERS_SATIR_DK);
  grid.style.gridTemplateRows = `52px repeat(${SAATLER.length * saatSatir}, 5px)`;
  // Bu haftanın Pazartesisi (başlıklarda tarih göstermek için)
  const pazartesi = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() - (simdiGun + 6) % 7);
  let html = `<div class="hg-bos" style="grid-row:1;grid-column:1"></div>`;
  gunSirasi.forEach((g, idx) => {
    const tarih = new Date(pazartesi.getFullYear(), pazartesi.getMonth(), pazartesi.getDate() + idx);
    const gunDk = dersler.filter(d => +d.gun === g).reduce((t, d) => t + dersSuresi(d), 0);
    html += `<div class="hg-gun-head ${g === simdiGun ? "bugun" : ""}" style="grid-row:1;grid-column:${idx + 2}">
      <span>${GUNLER_KISA[g]} <b>${tarih.getDate()}</b></span>
      <small>${gunDk ? dersSureMetni(gunDk) : "&nbsp;"}</small>
    </div>`;
  });
  SAATLER.forEach((saat, i) => {
    const row = 2 + i * saatSatir;
    html += `<div class="hg-saat" style="grid-row:${row} / span ${saatSatir};grid-column:1">${pad(saat)}:00</div>`;
    gunSirasi.forEach((g, gunIdx) => {
      html += `<div class="hg-hucre${g === simdiGun ? " bugun" : ""}" style="grid-row:${row} / span ${saatSatir};grid-column:${gunIdx + 2}"></div>`;
    });
  });
  // Arama yapılıyorsa sadece eşleşen dersler çizilir (istatistikler tüm dersleri sayar)
  const gorunen = dersler.filter(d => eslesir(d.ad) || eslesir(d.kod) || eslesir(d.hoca) || eslesir(d.sinif));
  gunSirasi.forEach((g, gunIdx) => {
    const gunDersleri = gorunen.filter(d => +d.gun === g);
    const seritler = dersSeritleri(gunDersleri);
    gunDersleri.forEach(d => {
      const bas = saatDk(d.bas), bit = saatDk(d.bit), sure = dersSuresi(d);
      const r1 = satir(bas);
      const span = Math.max(4, satir(Math.max(bit, bas + 20)) - r1); // çok kısa ders de okunabilsin
      const { serit = 0, seritSayi = 1 } = seritler[d.id] || {};
      const boy = (sure < 45 ? " kisa" : sure < 80 ? " orta" : "") + (seritSayi > 1 ? " dar" : "");
      const durum = g !== simdiGun ? "" : bit <= simdiDk ? " gecti" : bas <= simdiDk ? " simdi" : "";
      const baslik = [`${d.ad}${d.kod ? " (" + d.kod + ")" : ""}`, `${GUNLER[g]} ${d.bas}–${d.bit} · ${dersSureMetni(sure)}`,
        d.sinif && `${ceviri("m.yer", null, "Yer:")} ${d.sinif}`, d.hoca && `${ceviri("m.hoca", null, "Hoca:")} ${d.hoca}`, d.notlar && `${ceviri("m.not", null, "Not:")} ${d.notlar}`].filter(Boolean).join("\n");
      html += `<div class="hg-ders ${dersRenk(d)}${boy}${durum}" role="button" tabindex="0" data-act="ders-edit" data-id="${d.id}"
        style="grid-row:${r1} / span ${span};grid-column:${gunIdx + 2};--serit:${serit};--serit-sayi:${seritSayi}"
        title="${esc(baslik)}">
        <div class="hg-ders-saat">${esc(d.bas)}–${esc(d.bit)}</div>
        <div class="hg-ders-ad">${esc(d.ad)}</div>
        ${d.kod ? `<div class="hg-ders-kod">${esc(d.kod)}</div>` : ""}
        ${d.sinif || d.hoca ? `<div class="hg-ders-yer">${d.sinif ? `<svg width="10" height="10"><use href="#i-map-pin"/></svg> ${esc(d.sinif)}` : ""}${d.sinif && d.hoca ? " · " : ""}${d.hoca ? esc(d.hoca) : ""}</div>` : ""}
      </div>`;
    });
  });
  // Bugünün sütununda şimdiki zamanı gösteren çizgi
  if (simdiDk >= ilkDk && simdiDk < sonDk) {
    html += `<div class="hg-simdi" style="grid-row:${satir(simdiDk)};grid-column:${gunSirasi.indexOf(simdiGun) + 2}" aria-hidden="true"></div>`;
  }
  grid.innerHTML = html;
}
// Ders programı açıkken "şimdi" çizgisi dakikada bir tazelenir
setInterval(() => { if (S && aktifView === "ders" && !document.hidden) haftalikGridCiz(); }, 60 * 1000);

// "1 sa 40 dk" biçiminde süre metni
function dersSureMetni(dk) {
  if (dk < 60) return `${dk} ${ceviri("m.dk_birim", null, "dk")}`;
  return `${Math.floor(dk / 60)} ${ceviri("m.sa_birim", null, "sa")}${dk % 60 ? " " + (dk % 60) + " " + ceviri("m.dk_birim", null, "dk") : ""}`;
}
// Bir dersin dakika cinsinden süresi (bitiş başlangıçtan önceyse 0)
function dersSuresi(d) { return Math.max(0, saatDk(d.bit) - saatDk(d.bas)); }

// Şu anki ya da sıradaki ders (bugünden başlayıp bir hafta ileriye bakar)
function siradakiDers(dersler, simdi) {
  const simdiDk = simdi.getHours() * 60 + simdi.getMinutes();
  for (let ileri = 0; ileri < 8; ileri++) {
    const gun = (simdi.getDay() + ileri) % 7;
    const aday = dersler.filter(d => +d.gun === gun).sort(dersSirala)
      .find(d => ileri > 0 || saatDk(d.bit) > simdiDk);
    if (aday) return { ders: aday, ileri, devam: ileri === 0 && saatDk(aday.bas) <= simdiDk };
  }
  return null;
}

// Ana sayfadaki haftalık ders programı kartı: üstte şu anki / sıradaki ders,
// altında her gün için saatleri, yeri ve hocasıyla ders listesi.
function miniDersGridCiz() {
  const el = $("miniDersGrid");
  if (!el || !S) return;
  const tumDersler = S.dersler || [];
  el.classList.toggle("mdg-bos", !tumDersler.length);
  // Hiç ders yoksa boş gri tablo yerine ne yapılacağını söyleyen bir mesaj göster
  if (!tumDersler.length) {
    el.innerHTML = `<div class="mdg-bos-mesaj">
      <p>${ceviri("m.henuz_ders_eklemedin_haftalik_progra", null, "Henüz ders eklemedin. Haftalık programın burada görünecek.")}</p>
      <button type="button" class="btn-primary" data-open="dlgDers"><svg width="16" height="16"><use href="#i-plus"/></svg> ${ceviri("m.ilk_dersini_ekle", null, "İlk dersini ekle")}</button>
    </div>`;
    return;
  }
  const simdi = new Date();
  const simdiGun = simdi.getDay();
  const simdiDk = simdi.getHours() * 60 + simdi.getMinutes();
  // Hafta içi her zaman; Cumartesi/Pazar sadece o güne ders varsa gösterilir.
  const gunSirasi = [1, 2, 3, 4, 5, 6, 0].filter(g => g >= 1 && g <= 5 || tumDersler.some(d => +d.gun === g));
  // Arama yapılıyorsa sadece eşleşen dersler listelenir
  const gorunen = tumDersler.filter(d => eslesir(d.ad) || eslesir(d.kod) || eslesir(d.hoca) || eslesir(d.sinif));
  const pazartesi = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() - (simdiGun + 6) % 7);

  // Üst şerit: şu an derste miyiz, değilse sıradaki ders ne zaman?
  let sira = "";
  const s = siradakiDers(tumDersler, simdi);
  if (s) {
    const d = s.ders;
    let etiket;
    if (s.devam) etiket = `${ceviri("m.su_an", null, "Şu an ·")} ${dersSureMetni(saatDk(d.bit) - simdiDk)} ${ceviri("m.kaldi", null, "kaldı")}`;
    else if (s.ileri === 0) etiket = `${ceviri("m.siradaki", null, "Sıradaki ·")} ${dersSureMetni(saatDk(d.bas) - simdiDk)} sonra`;
    else etiket = `${ceviri("m.siradaki", null, "Sıradaki ·")} ${s.ileri === 1 ? ceviri("m.yarin", null, "Yarın") : GUNLER[+d.gun]}`;
    const yuzde = s.devam ? Math.round((simdiDk - saatDk(d.bas)) / Math.max(1, dersSuresi(d)) * 100) : 0;
    const detay = [`${esc(d.bas)}–${esc(d.bit)}`, d.sinif ? esc(d.sinif) : "", d.hoca ? esc(d.hoca) : ""].filter(Boolean).join(" · ");
    sira = `<div class="mdg-sira ${dersRenk(d)}${s.devam ? " simdi" : ""}" data-act="ders-edit" data-id="${d.id}" role="button" tabindex="0">
      <span class="mdg-sira-etiket">${etiket}</span>
      <span class="mdg-sira-ad">${esc(d.ad)}</span>
      <span class="mdg-sira-detay">${detay}</span>
      ${s.devam ? `<span class="mdg-sira-bar"><span style="width:${Math.min(100, Math.max(0, yuzde))}%"></span></span>` : ""}
    </div>`;
  }

  const gunler = gunSirasi.map((g, i) => {
    const tarih = new Date(pazartesi.getFullYear(), pazartesi.getMonth(), pazartesi.getDate() + (g + 6) % 7);
    const liste = gorunen.filter(d => +d.gun === g).sort(dersSirala);
    const bugun = g === simdiGun;
    const toplam = tumDersler.filter(d => +d.gun === g).reduce((t, d) => t + dersSuresi(d), 0);
    const dersHtml = liste.map(d => {
      const durum = !bugun ? "" : saatDk(d.bit) <= simdiDk ? " gecti" : saatDk(d.bas) <= simdiDk ? " simdi" : "";
      const baslik = [`${d.ad}${d.kod ? " (" + d.kod + ")" : ""}`, `${d.bas}–${d.bit} · ${dersSureMetni(dersSuresi(d))}`,
        d.sinif && `${ceviri("m.yer", null, "Yer:")} ${d.sinif}`, d.hoca && `${ceviri("m.hoca", null, "Hoca:")} ${d.hoca}`, d.notlar && `${ceviri("m.not", null, "Not:")} ${d.notlar}`].filter(Boolean).join("\n");
      return `<div class="mdg-ders ${dersRenk(d)}${durum}" data-act="ders-edit" data-id="${d.id}" role="button" tabindex="0" title="${esc(baslik)}">
        <span class="mdg-saat">${esc(d.bas)}–${esc(d.bit)}${durum === " simdi" ? ` <em>${ceviri("m.simdi", null, "Şimdi")}</em>` : ""}</span>
        <span class="mdg-ad">${esc(d.ad)}${d.notlar ? ` <span class="mdg-not" aria-label="${esc(ceviri("m.notu_var", null, "Notu var"))}">📝</span>` : ""}</span>
        ${(ys => ys ? `<span class="mdg-sinav">📝 ${esc(sinavTurAdi(ys.tur))} · ${sinavGeriSayim(ys.tarih)}</span>` : "")(dersYakinSinav(d))}
        ${d.sinif || d.hoca ? `<span class="mdg-yer">${d.sinif ? `<svg width="10" height="10"><use href="#i-map-pin"/></svg> ${esc(d.sinif)}` : ""}${d.sinif && d.hoca ? " · " : ""}${d.hoca ? esc(d.hoca) : ""}</span>` : ""}
      </div>`;
    }).join("");
    return `<div class="mdg-gun${bugun ? " bugun" : ""}">
      <div class="mdg-head"><span>${GUNLER_KISA[g]}</span> <b>${tarih.getDate()}</b>${toplam ? `<small>${dersSureMetni(toplam)}</small>` : ""}</div>
      ${dersHtml || `<div class="mdg-gun-bos">${ceviri("m.ders_yok", null, "Ders yok")}</div>`}
    </div>`;
  }).join("");

  const haftalikDk = tumDersler.reduce((t, d) => t + dersSuresi(d), 0);
  el.innerHTML = `${sira}
    <div class="mdg-hafta" style="--gun-sayi:${gunSirasi.length}">${gunler}</div>
    <div class="mdg-alt">${ceviri("m.bu_hafta", null, "Bu hafta")} <b>${ceviri("m.n_ders", { n: tumDersler.length }, "{n} ders")}</b> · <b>${dersSureMetni(haftalikDk)}</b></div>`;
}
// Ana sayfa açıkken "şu an / sıradaki ders" bilgisi dakikada bir tazelenir
setInterval(() => { if (S && aktifView === "home" && !document.hidden) miniDersGridCiz(); }, 60 * 1000);

// ================= AKADEMİK =================
function sinavRenkSinif(tarih) {
  const fark = gunFarki(tarih);
  if (!(fark >= 0)) return "sinav-uzak";
  if (fark <= 3) return "sinav-acil";
  if (fark <= 7) return "sinav-yakin";
  return "sinav-uzak";
}
function sinavGeriSayim(tarih) {
  const fark = gunFarki(tarih);
  if (isNaN(fark)) return "";
  if (fark === -1) return ceviri("m.dun", null, "Dün");
  if (fark < 0) return `${-fark} ${ceviri("m.gun_once", null, "gün önce")}`;
  if (fark === 0) return ceviri("m.bugun_3", null, "Bugün!");
  if (fark === 1) return ceviri("m.yarin", null, "Yarın");
  return `${fark} ${ceviri("m.gun_kaldi", null, "gün kaldı")}`;
}
// Teslim tarihi olan işler (ödev, kariyer hedefi) için: geçtiyse ne kadar geciktiği
// (eskiden sadece "Geçti" yazıyordu; 1 gün mü 3 hafta mı belli değildi)
function teslimGeriSayim(tarih) {
  const fark = gunFarki(tarih);
  if (fark < 0) return `${-fark} ${ceviri("m.gun_gecikti", null, "gün gecikti")}`;
  return sinavGeriSayim(tarih);
}

function sinavlarCiz() {
  const el = $("sinavList");
  if (!el || !S) return;
  const tum = (S.sinavlar || []).filter(s => eslesir(s.ad));
  // Yaklaşanlar önce; ardından son 3 geçmiş sınav soluk gösterilir ki düzenlenip silinebilsin
  // (eskiden tarihi geçen sınav listeden kayboluyor, bir daha erişilemiyordu)
  const yaklasan = tum.filter(s => s.tarih >= todayKey).sort((a, b) => a.tarih.localeCompare(b.tarih)).slice(0, 6);
  const gecmis = tum.filter(s => s.tarih < todayKey).sort((a, b) => b.tarih.localeCompare(a.tarih)).slice(0, 3);
  if (!yaklasan.length && !gecmis.length) {
    el.innerHTML = `<li class="sinav-empty">${q && (S.sinavlar || []).length ? ceviri("m.aramaya_uyan_sinav_yok", null, "Aramaya uyan sınav yok.") : ceviri("m.yaklasan_sinav_yok_butonuyla_ekle", null, "Yaklaşan sınav yok. + butonuyla ekle.")}</li>`;
    return;
  }
  // Geçmiş sınavlar "Yaklaşan" başlığının altında karışık durmasın: ayrı bir başlık altında gösterilir
  const satir = s => {
    const [, m, d] = s.tarih.split("-");
    const ayKisa = aylar[+m - 1].slice(0, 3);
    const renkSinif = s.tarih < todayKey ? "sinav-gecmis" : sinavRenkSinif(s.tarih);
    return `<li class="sinav-item ${renkSinif}" data-act="sinav-edit" data-id="${s.id}">
      <div class="sinav-tarih">
        <span class="st-gun">${ayKisa}</span>
        <span class="st-sayi">${+d}</span>
      </div>
      <div class="sinav-body">
        <div class="sb-ad">${esc(s.ad)}</div>
        <div class="sb-meta">
          <span class="sinav-tur">${esc(sinavTurAdi(s.tur))}</span>
          ${s.saat ? `<span><svg width="11" height="11"><use href="#i-clock"/></svg> ${esc(s.saat)}</span>` : ""}
          ${s.yer ? `<span><svg width="11" height="11"><use href="#i-map-pin"/></svg> ${esc(s.yer)}</span>` : ""}
        </div>
      </div>
      <span class="sinav-geri">${sinavGeriSayim(s.tarih)}</span>
    </li>`;
  };
  el.innerHTML = (yaklasan.length ? yaklasan.map(satir).join("") : `<li class="sinav-empty">${ceviri("m.yaklasan_sinav_yok", null, "Yaklaşan sınav yok.")}</li>`)
    + (gecmis.length ? `<li class="sinav-ayrac" aria-hidden="true">${ceviri("m.gecmis_sinavlar", null, "Geçmiş sınavlar")}</li>${gecmis.map(satir).join("")}` : "");
}

function odevlerCiz() {
  const el = $("odevList");
  if (!el || !S) return;
  const odevler = (S.odevler || [])
    .filter(o => eslesir(o.ad) || eslesir(o.ders))
    .sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return a.tarih.localeCompare(b.tarih);
    });
  if (!odevler.length) {
    el.innerHTML = `<li class="odev-empty">${q && (S.odevler || []).length ? ceviri("m.aramaya_uyan_odev_yok", null, "Aramaya uyan ödev yok.") : ceviri("m.henuz_odev_yok_butonuyla_ekle", null, "Henüz ödev yok. + butonuyla ekle.")}</li>`;
    return;
  }
  el.innerHTML = odevler.slice(0, 8).map(o => {
    // Teslim tarihi geçmiş, bitmemiş ödev acil (kırmızı) görünsün
    // (CSS'teki adlar odev-acil/yakin/uzak; eskiden sinav-* verildiği için ödevler hiç renklenmiyordu)
    const renkSinif = o.done ? "" : (o.tarih < todayKey ? "sinav-acil" : sinavRenkSinif(o.tarih)).replace("sinav-", "odev-");
    return `<li class="odev-item ${o.done ? "odev-done" : renkSinif}" data-act="odev-edit" data-id="${o.id}">
      <input type="checkbox" class="odev-check" data-act="odev-toggle" data-id="${o.id}" ${o.done ? "checked" : ""} onclick="event.stopPropagation()">
      <div class="odev-body">
        <div class="odev-ad">${esc(o.ad)}</div>
        <div class="odev-meta">
          ${o.ders ? `<span>${esc(o.ders)}</span>` : ""}
          <span><svg width="11" height="11"><use href="#i-clock"/></svg> ${gunEtiket(o.tarih)}</span>
        </div>
      </div>
      ${!o.done ? `<span class="sinav-geri">${teslimGeriSayim(o.tarih)}</span>` : ""}
    </li>`;
  }).join("");
}

function yksGrafikCiz() {
  const el = $("yksGrafik");
  if (!el || !S) return;
  const liste = (S.yksDenemeleri || []).slice().sort((a, b) => a.tarih.localeCompare(b.tarih));
  if (!liste.length) {
    el.innerHTML = `<div class="yks-grafik-empty">${ceviri("m.henuz_deneme_yok_ile_ekle", null, "Henüz deneme yok. + ile ekle.")}</div>`;
    return;
  }
  const son = liste.slice(-8);
  const TYT_MAX = 120;
  const AYT_MAX = 80;
  el.innerHTML = son.map(d => {
    const tyt = +d.tyt || 0;
    const ayt = +d.ayt || 0;
    const tytYuzde = Math.max(4, (tyt / TYT_MAX) * 100);
    const aytYuzde = Math.max(4, (ayt / AYT_MAX) * 100);
    const [, m, gun] = d.tarih.split("-");
    const ayKisa = aylar[+m - 1].slice(0, 3);
    return `<div class="yks-bar-wrap" data-act="yks-edit" data-id="${d.id}" title="${esc(d.ad)} — TYT: ${tyt} / AYT: ${ayt} (${esc(ceviri("m.duzenlemek_icin_tikla_k", null, "düzenlemek için tıkla"))})">
      <span class="yks-bar-num">${tyt}${ayt ? ` / ${ayt}` : ""}</span>
      <div class="yks-bar-inner-wrap">
        ${tyt ? `<div class="yks-bar yks-bar-tyt" style="height:${tytYuzde}%"></div>` : ""}
        ${ayt ? `<div class="yks-bar yks-bar-ayt" style="height:${aytYuzde}%"></div>` : ""}
      </div>
      <span class="yks-bar-label">${ayKisa} ${+gun}</span>
    </div>`;
  }).join("");
}

const YKS_ALAN = { sayisal: ceviri("m.sayisal", null, "Sayısal"), ea: ceviri("m.esit_agirlik", null, "Eşit Ağırlık"), sozel: ceviri("m.sozel", null, "Sözel"), dil: ceviri("m.dil", null, "Dil") };
function yksListeCiz() {
  const el = $("yksListe");
  if (!el || !S) return;
  const liste = (S.yksDenemeleri || []).slice().sort((a, b) => b.tarih.localeCompare(a.tarih));
  if (!liste.length) {
    el.innerHTML = `<li class="yks-liste-empty">${ceviri("m.henuz_deneme_eklenmedi", null, "Henüz deneme eklenmedi.")}</li>`;
    return;
  }
  el.innerHTML = liste.slice(0, 6).map(d => {
    const [, m, gun] = d.tarih.split("-");
    const ayKisa = aylar[+m - 1].slice(0, 3);
    return `<li class="yks-item" data-act="yks-edit" data-id="${d.id}" title="${esc(ceviri("m.duzenlemek_icin_tikla", null, "Düzenlemek için tıkla"))}">
      <div class="yks-item-tarih">
        <span class="yt-gun">${ayKisa}</span>
        <span class="yt-ay">${+gun}</span>
      </div>
      <div class="yks-item-body">
        <div class="yks-item-ad">${esc(d.ad)}</div>
        <div class="yks-item-meta">${esc(YKS_ALAN[d.alan] || d.alan || "")}</div>
        <div class="yks-item-nets">
          ${d.tyt ? `<span class="yks-net-badge tyt">TYT ${d.tyt}</span>` : ""}
          ${d.ayt ? `<span class="yks-net-badge ayt">AYT ${d.ayt}</span>` : ""}
        </div>
      </div>
      <button type="button" class="yks-item-del" data-act="del" data-list="yksDenemeleri" data-id="${d.id}" aria-label="${esc(ceviri("m.sil_etiket", null, "Sil"))}">
        <svg width="14" height="14"><use href="#i-trash"/></svg>
      </button>
    </li>`;
  }).join("");
}

function yksOzetCiz() {
  if (!S) return;
  const liste = (S.yksDenemeleri || []).slice().sort((a, b) => b.tarih.localeCompare(a.tarih));
  // TYT ve AYT kartları ayrı ayrı, o netin girildiği en son denemeyi gösterir
  // (eskiden son denemede AYT yoksa önceki AYT'ler varken "Henüz deneme yok" yazıyordu)
  const sonTyt = liste.find(d => +d.tyt > 0);
  const sonAyt = liste.find(d => +d.ayt > 0);
  const tytEl = $("yksTytNet");
  const aytEl = $("yksAytNet");
  const tytTarihEl = $("yksTytTarih");
  const aytTarihEl = $("yksAytTarih");
  if (tytEl) tytEl.textContent = sonTyt ? sonTyt.tyt + " net" : "—";
  if (aytEl) aytEl.textContent = sonAyt ? sonAyt.ayt + " net" : "—";
  if (tytTarihEl) tytTarihEl.textContent = sonTyt ? gunEtiket(sonTyt.tarih) : ceviri("m.henuz_deneme_yok", null, "Henüz deneme yok");
  if (aytTarihEl) aytTarihEl.textContent = sonAyt ? gunEtiket(sonAyt.tarih) : ceviri("m.henuz_deneme_yok", null, "Henüz deneme yok");
}

function acOzetCiz() {
  if (!S) return;
  const courses = S.courses || [];
  acOrtalamaCiz();

  // Ders sayısı: ders programındaki ve not girilen derslerin (aynı adlar bir kez) toplamı.
  // Eskiden sadece not girilenleri sayıyordu; programda 4 ders varken 0 görünüyordu.
  if ($("acDersSayi")) {
    const adlar = new Set([...courses.map(c => aramaNorm(c.n)), ...(S.dersler || []).map(d => aramaNorm(d.ad))].filter(Boolean));
    $("acDersSayi").textContent = adlar.size;
  }
  if ($("acSınavSayi")) {
    $("acSınavSayi").textContent = (S.sinavlar || []).filter(s => s.tarih >= todayKey).length;
  }
  if ($("acOdevSayi")) {
    $("acOdevSayi").textContent = (S.odevler || []).filter(o => !o.done).length;
  }
}

// ================= KARİYER =================
const BASVURU_TUR = { staj: ceviri("m.staj", null, "Staj"), ilkis: ceviri("m.ilk_is", null, "İlk İş"), parttime: ceviri("m.yari_zamanli", null, "Yarı Zamanlı"), gonullu: ceviri("m.gonullu", null, "Gönüllü") };
const BASVURU_DURUM = { beklemede: ceviri("m.beklemede", null, "Beklemede"), mulakat: ceviri("m.mulakat", null, "Mülakat"), kabul: ceviri("m.kabul", null, "Kabul"), red: ceviri("m.red", null, "Red") };
const KURS_PLATFORM = { udemy: ceviri("m.udemy", null, "Udemy"), coursera: ceviri("m.coursera", null, "Coursera"), btk: ceviri("m.btk_akademi", null, "BTK Akademi"), youtube: ceviri("m.youtube", null, "YouTube"), okul: ceviri("m.okul", null, "Okul"), diger: ceviri("m.diger", null, "Diğer") };
const KH_KATEGORI = { beceri: ceviri("m.beceri", null, "Beceri"), basvuru: ceviri("m.basvuru_2", null, "Başvuru"), network: ceviri("m.network", null, "Network"), egitim: ceviri("m.egitim", null, "Eğitim"), diger: ceviri("m.diger", null, "Diğer") };
// Kullanıcının girdiği linki yalnızca http(s) ise kabul et ("javascript:" gibi şemaları engeller).
const guvenliLink = u => {
  const s = String(u || "").trim();
  if (!s) return "";
  const tam = /^https?:\/\//i.test(s) ? s : "https://" + s;
  try { const x = new URL(tam); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch (e) { return ""; }
};

function kariyerCiz() {
  if (!S) return;
  const bv = S.basvurular, kr = S.kurslar, kh = S.kariyerHedefler;

  const sayi = d => bv.filter(b => b.durum === d).length;
  if ($("caStat1")) $("caStat1").textContent = bv.filter(b => b.tur === "staj").length;
  if ($("caStat2")) $("caStat2").textContent = sayi("mulakat");
  if ($("caStat3")) $("caStat3").textContent = sayi("kabul");
  if ($("caStat4")) $("caStat4").textContent = S.skills.length;
  if ($("caHeroVal")) $("caHeroVal").textContent = bv.length;
  if ($("caHeroSub")) {
    const tamamKurs = kr.filter(k => +k.yuzde >= 100).length;
    $("caHeroSub").textContent = bv.length || kr.length
      ? `${bv.length} ${ceviri("m.basvuru", null, "başvuru ·")} ${sayi("beklemede")} ${ceviri("m.beklemede_2", null, "beklemede ·")} ${tamamKurs}/${kr.length} ${ceviri("m.kurs_tamamlandi", null, "kurs tamamlandı")}`
      : ceviri("m.henuz_kayit_yok", null, "Henüz kayıt yok");
  }

  const bl = $("basvuruList");
  if (bl) {
    const liste = bv.slice().sort((a, b) => (b.tarih || "").localeCompare(a.tarih || ""));
    bl.innerHTML = liste.length ? liste.map(b => {
      const durum = BASVURU_DURUM[b.durum] ? b.durum : "beklemede";
      const kalan = b.sontarih ? gunFarki(b.sontarih) : NaN;
      return `<li class="basvuru-item durum-${durum}" data-act="basvuru-edit" data-id="${b.id}" title="${esc(ceviri("m.duzenlemek_icin_tikla", null, "Düzenlemek için tıkla"))}">
        <div class="basvuru-body">
          <div class="basvuru-sirket">${esc(b.sirket)}</div>
          <div class="basvuru-pozisyon">${esc(b.pozisyon)}</div>
          <div class="basvuru-meta">
            <span class="basvuru-tur">${BASVURU_TUR[b.tur] || ceviri("m.diger", null, "Diğer")}</span>
            ${b.tarih ? `<span><svg width="11" height="11"><use href="#i-calendar"/></svg> ${gunEtiket(b.tarih)}</span>` : ""}
            ${kalan >= 0 && durum === "beklemede" ? `<span><svg width="11" height="11"><use href="#i-clock"/></svg> ${ceviri("m.son", null, "Son:")} ${kalan === 0 ? ceviri("m.bugun_2", null, "bugün") : kalan + ceviri("m.gun_3", null, " gün")}</span>` : ""}
          </div>
        </div>
        <span class="basvuru-durum durum-${durum}">${BASVURU_DURUM[durum]}</span>
      </li>`;
    }).join("") : `<li class="ca-empty">${ceviri("m.henuz_basvuru_yok_butonuyla_ekle", null, "Henüz başvuru yok. + butonuyla ekle.")}</li>`;
  }

  const kl = $("kursList");
  if (kl) {
    kl.innerHTML = kr.length ? kr.map(k => {
      const y = Math.min(100, Math.max(0, +k.yuzde || 0));
      const link = guvenliLink(k.link);
      return `<li class="kurs-item" data-act="kurs-edit" data-id="${k.id}" title="${esc(ceviri("m.duzenlemek_icin_tikla", null, "Düzenlemek için tıkla"))}">
        <div class="kurs-head"><span class="kurs-ad">${esc(k.ad)}</span><span class="kurs-yuzde">%${y}</span></div>
        <div class="kurs-bar"><span style="width:${y}%"></span></div>
        <div class="kurs-meta">
          <span class="kurs-platform">${KURS_PLATFORM[k.platform] || ceviri("m.diger", null, "Diğer")}</span>
          ${link ? `<a class="kurs-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" data-stop>${ceviri("m.kursa_git", null, "Kursa git")} →</a>` : ""}
        </div>
      </li>`;
    }).join("") : `<li class="ca-empty">${ceviri("m.henuz_kurs_yok_butonuyla_ekle", null, "Henüz kurs yok. + butonuyla ekle.")}</li>`;
  }

  const hl = $("kariyerHedefList");
  if (hl) {
    const liste = kh.slice().sort((a, b) => (a.done === b.done ? (a.tarih || "9").localeCompare(b.tarih || "9") : a.done ? 1 : -1));
    hl.innerHTML = liste.length ? liste.map(h => `
      <li class="kh-item ${h.done ? "done" : ""}" data-act="kh-edit" data-id="${h.id}" title="${esc(ceviri("m.duzenlemek_icin_tikla", null, "Düzenlemek için tıkla"))}">
        <input type="checkbox" class="kh-check" data-act="kh-toggle" data-id="${h.id}" ${h.done ? "checked" : ""} aria-label="${esc(ceviri("m.tamamlandi_etiket", null, "Tamamlandı"))}">
        <div class="kh-body">
          <div class="kh-baslik">${esc(h.baslik)}</div>
          <div class="kh-meta">
            <span class="kh-kategori">${KH_KATEGORI[h.kategori] || ceviri("m.diger", null, "Diğer")}</span>
            ${h.tarih ? `<span>${gunEtiket(h.tarih)}${!h.done ? " · " + teslimGeriSayim(h.tarih) : ""}</span>` : ""}
          </div>
        </div>
        <button type="button" class="kh-del" data-act="del" data-list="kariyerHedefler" data-id="${h.id}" aria-label="${esc(ceviri("m.sil_etiket", null, "Sil"))}"><svg width="14" height="14"><use href="#i-trash"/></svg></button>
      </li>`).join("") : `<li class="ca-empty">${ceviri("m.henuz_kariyer_hedefi_yok_butonuyla_e", null, "Henüz kariyer hedefi yok. + butonuyla ekle.")}</li>`;
  }
}

// Düzenlenebilir kayıt diyaloglarının tanımı: liste adı, alanlar ve başlıklar.
// Anahtar, listedeki öğenin data-act değerinin önekidir (ör. "proje" → data-act="proje-edit").
const DUZENLE_DLG = {
  proje:    { dlg: "dlgProje",        list: "projeler",        sil: "silProje",        baslik: "dlgProjeTitle",        ekle: "Proje Ekle", duzenle: "Projeyi Düzenle",
              alanlar: ["ad", "ekip", "durum", "oncelik", "bas", "bitis", "ilerleme", "notlar"] },
  plan:     { dlg: "dlgPlanItem",     list: "planItems",       sil: "silPlanItem",     baslik: "dlgPlanItemTitle",     ekle: "Haftalık Plana Ekle", duzenle: "Plan İşini Düzenle",
              alanlar: ["baslik", "gun", "saat", "kategori"] },
  toplanti: { dlg: "dlgToplanti",     list: "toplantilar",     sil: "silToplanti",     baslik: "dlgToplantiTitle",     ekle: "Toplantı Ekle", duzenle: "Toplantıyı Düzenle",
              alanlar: ["baslik", "tarih", "saat", "sure", "proje", "katilimcilar", "link", "notlar"] },
  basvuru:  { dlg: "dlgBasvuru",      list: "basvurular",      sil: "silBasvuru",      baslik: "dlgBasvuruTitle",      ekle: "Başvuru Ekle", duzenle: "Başvuruyu Düzenle",
              alanlar: ["sirket", "pozisyon", "tur", "tarih", "durum", "sontarih", "link", "notlar"] },
  kurs:     { dlg: "dlgKurs",         list: "kurslar",         sil: "silKurs",         baslik: "dlgKursTitle",         ekle: "Kurs Ekle", duzenle: "Kursu Düzenle",
              alanlar: ["ad", "platform", "yuzde", "link", "notlar"] },
  kh:       { dlg: "dlgKariyerHedef", list: "kariyerHedefler", sil: "silKariyerHedef", baslik: "dlgKariyerHedefTitle", ekle: "Kariyer Hedefi Ekle", duzenle: "Kariyer Hedefini Düzenle",
              alanlar: ["baslik", "kategori", "tarih", "notlar"] },
};
function kayitDuzenleAc(tip, id) {
  const c = DUZENLE_DLG[tip];
  const it = bul(c.list, id);
  if (!it) return;
  const form = $(c.dlg).querySelector("form");
  form.reset();
  projeSecenekleriDoldur();
  form.querySelector("[name=id]").value = it.id;
  c.alanlar.forEach(a => {
    const el = form.querySelector(`[name=${a}]`);
    if (!el || it[a] == null) return;
    // Tamamlanmış bir projeye bağlı kayıtta o proje listede olmayabilir: seçeneği ekle
    if (el.tagName === "SELECT" && it[a] && ![...el.options].some(o => o.value === String(it[a]))) {
      const p = a === "proje" && bul("projeler", it[a]);
      if (p) el.insertAdjacentHTML("beforeend", `<option value="${p.id}">${esc(p.ad)}</option>`);
    }
    el.value = it[a];
  });
  $(c.baslik).textContent = ceviri("dlg." + tip + ".duzenle", null, c.duzenle);
  $(c.sil).hidden = false;
  if (tip === "proje") paylasimKutusu(it);
  guvenliAc($(c.dlg));
}
const DUZENLE_SECICI = Object.keys(DUZENLE_DLG).map(k => `[data-act='${k}-edit']`).join(",");
function kayitGuncelle(list, kayit) {
  const idx = S[list].findIndex(x => x.id === kayit.id);
  if (idx >= 0) S[list][idx] = { ...S[list][idx], ...kayit };
  else S[list].push(kayit);
}

