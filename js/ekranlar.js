// ================= Çizim =================
// ================= NOT ORTALAMASI HESAPLAYICI =================
// Ders notu = vize × oran + final × (1 − oran). Harf notu yaygın 4'lük tabloya göre;
// ortalama (GANO) = Σ(katsayı × kredi) / Σ kredi. Notu girilmemiş dersler hesaba katılmaz.
const HARF_TABLOSU = [[90, "AA", 4], [85, "BA", 3.5], [80, "BB", 3], [75, "CB", 2.5], [65, "CC", 2], [58, "DC", 1.5], [50, "DD", 1], [40, "FD", 0.5], [0, "FF", 0]];
function nhDersNotu(n) {
  const oran = (S.vizeOrani ?? 40) / 100;
  if (n.final === "" && n.vize === "") return null;
  // Vize ağırlığı %100 ise final notu etkisiz: not vizeden belli olur (eskiden final boşken not çıkmıyordu)
  if (oran >= 1) return n.vize === "" ? null : +n.vize;
  if (n.final === "") return null; // final yoksa ders notu henüz belli değil
  return (n.vize === "" ? 0 : +n.vize) * oran + (+n.final) * (1 - oran);
}
const nhHarf = not => HARF_TABLOSU.find(([alt]) => not >= alt - 0.0001);
// Not hesaplayıcıdaki kredili ve final notu girilmiş derslerden 4'lük ağırlıklı ortalama
function nhOrtalama() {
  let krediTop = 0, puanTop = 0, sayi = 0;
  ((S && S.notHesap) || []).forEach(n => {
    const not = nhDersNotu(n);
    if (not == null || !(n.kredi > 0)) return;
    krediTop += n.kredi; puanTop += nhHarf(Math.round(not))[2] * n.kredi; sayi++;
  });
  return { krediTop, puanTop, sayi, gpa: sayi ? puanTop / krediTop : null };
}
// Akademik sayfanın üstündeki "Dönem Ortalaması". Önce not hesaplayıcı (kredili, 4'lük);
// orada hesaplanabilir ders yoksa "Ders Notları" kartındaki notların basit ortalaması (100'lük).
// (Eskiden sadece "Ders Notları"na bakıyordu; hesaplayıcıya not giren "Henüz not girilmedi" görüyordu.)
function acOrtalamaCiz() {
  const ortEl = $("acOrtalama"), altEl = $("acOrtalamaSub");
  if (!S || (!ortEl && !altEl)) return;
  const nh = nhOrtalama();
  const courses = S.courses || [];
  let deger = "—", alt = ceviri("m.henuz_not_girilmedi", null, "Henüz not girilmedi");
  if (nh.sayi) {
    deger = nh.gpa.toFixed(2);
    alt = ceviri("m.ort_4luk", { n: nh.sayi, kredi: nh.krediTop }, "4'lük · {n} ders, {kredi} kredi");
  } else if (courses.length) {
    deger = (courses.reduce((t, c) => t + (+c.g || 0), 0) / courses.length).toFixed(1);
    alt = ceviri("m.ort_100luk", { n: courses.length }, "100'lük · {n} ders üzerinden");
  }
  if (ortEl) ortEl.textContent = deger;
  if (altEl) altEl.textContent = alt;
}
function nhSonucCiz() {
  const el = $("nhSonuc");
  if (!el || !S) return;
  const { krediTop, puanTop, sayi } = nhOrtalama();
  (S.notHesap || []).forEach(n => {
    const not = nhDersNotu(n);
    const satir = document.querySelector(`#nhSatirlar tr[data-id="${n.id}"]`);
    if (satir) {
      const h = not == null ? null : nhHarf(Math.round(not));
      satir.querySelector(".nh-not").textContent = not == null ? "–" : not.toFixed(1);
      const harfEl = satir.querySelector(".nh-harf");
      harfEl.textContent = h ? h[1] : "–";
      harfEl.className = "nh-harf" + (h ? (h[2] >= 2 ? " gecti" : h[2] >= 1 ? " sartli" : " kaldi") : "");
    }
  });
  acOrtalamaCiz(); // Akademik sayfanın üstündeki "Dönem Ortalaması" da yazarken güncellensin
  el.innerHTML = sayi
    ? `<div><span>${ceviri("m.donem_ortalamasi", null, "Dönem ortalaması")}</span><b>${(puanTop / krediTop).toFixed(2)}</b><small>/ 4.00</small></div>
       <div><span>${ceviri("m.hesaba_katilan", null, "Hesaba katılan")}</span><b>${sayi}</b><small>${ceviri("m.nh_ders_kredi", { kredi: krediTop }, "ders · {kredi} kredi")}</small></div>`
    : `<p class="nh-bos">${ceviri("m.nh_bos", null, "Ders ekleyip kredi ve final notunu girince ortalaman burada hesaplanır.")}</p>`;
}
function notHesapCiz() {
  const govde = $("nhSatirlar");
  if (!govde || !S) return;
  const oranEl = document.querySelector('[data-act="nh-oran"]');
  if (oranEl && document.activeElement !== oranEl) oranEl.value = S.vizeOrani ?? 40;
  const sayiAlani = (n, alan, ust) => `<input type="number" inputmode="decimal" min="0" max="${ust}" value="${n[alan] === "" ? "" : n[alan]}" data-act="nh" data-id="${n.id}" data-alan="${alan}" aria-label="${esc(ceviri("nhalan." + alan, null, alan))}">`;
  govde.innerHTML = (S.notHesap || []).map(n => `<tr data-id="${n.id}">
      <td><input type="text" maxlength="40" value="${esc(n.ad)}" placeholder="${esc(ceviri("m.ders_adi", null, "Ders adı"))}" data-act="nh" data-id="${n.id}" data-alan="ad" aria-label="${esc(ceviri("m.ders_adi", null, "Ders adı"))}"></td>
      <td>${sayiAlani(n, "kredi", 30)}</td>
      <td>${sayiAlani(n, "vize", 100)}</td>
      <td>${sayiAlani(n, "final", 100)}</td>
      <td class="nh-not">–</td>
      <td class="nh-harf">–</td>
      <td><button type="button" class="task-del" data-act="nh-sil" data-id="${n.id}" aria-label="${esc(ceviri("m.dersi_sil", null, "Dersi sil"))}"><svg width="14" height="14"><use href="#i-trash"/></svg></button></td>
    </tr>`).join("") || `<tr><td colspan="7" class="nh-bos">${ceviri("m.nh_ders_yok", null, 'Henüz ders yok. "+ Ders ekle" ile başla.')}</td></tr>`;
  nhSonucCiz();
}
// Yazarken tabloyu yeniden çizme (odak kaybolmasın); sadece veriyi ve sonuçları güncelle
document.addEventListener("input", e => {
  const a = e.target.dataset && e.target.dataset.act;
  if (!S || (a !== "nh" && a !== "nh-oran")) return;
  if (a === "nh-oran") { S.vizeOrani = Math.min(100, Math.max(0, +e.target.value || 0)); }
  else {
    const n = (S.notHesap || []).find(x => x.id === e.target.dataset.id);
    if (!n) return;
    const alan = e.target.dataset.alan;
    if (alan === "ad") n.ad = e.target.value.slice(0, 40);
    else if (e.target.value === "") n[alan] = alan === "kredi" ? 0 : "";
    else n[alan] = Math.min(alan === "kredi" ? 30 : 100, Math.max(0, +e.target.value || 0));
  }
  nhSonucCiz();
  kaydet();
});
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest('[data-act="nh-ekle"], [data-act="nh-sil"]');
  if (!b || !S) return;
  e.preventDefault();
  if (b.dataset.act === "nh-ekle") {
    const yeni = { id: uid(), ad: "", kredi: 3, vize: "", final: "" };
    S.notHesap.push(yeni);
    notHesapCiz();
    const ilk = document.querySelector(`#nhSatirlar tr[data-id="${yeni.id}"] input`);
    if (ilk) ilk.focus();
  } else {
    S.notHesap = S.notHesap.filter(x => x.id !== b.dataset.id);
    notHesapCiz();
  }
  kaydet();
});

// ================= YKS KONU TAKİBİ =================
// Konu durumları S.yksKonu içinde "sinav|ders|konu" anahtarıyla tutulur:
// "" (başlanmadı) → "calisiyor" → "bitti" → "tekrar" → "" ...
// Konu listesi genel YKS müfredatına göre hazırlanmıştır (arayüzde not olarak belirtilir).
const YKS_KONULAR = {
  tyt: {
    "Türkçe": ["Sözcükte Anlam", "Cümlede Anlam", "Paragraf", "Ses Bilgisi", "Yazım Kuralları", "Noktalama İşaretleri", "Sözcük Yapısı", "İsimler", "Sıfatlar", "Zamirler", "Zarflar", "Edat, Bağlaç, Ünlem", "Fiiller ve Ek Fiil", "Fiilimsiler", "Cümlenin Ögeleri", "Cümle Türleri", "Anlatım Bozuklukları"],
    "Matematik": ["Temel Kavramlar", "Sayı Basamakları", "Bölme ve Bölünebilme", "EBOB - EKOK", "Rasyonel Sayılar", "Basit Eşitsizlikler", "Mutlak Değer", "Üslü Sayılar", "Köklü Sayılar", "Çarpanlara Ayırma", "Oran - Orantı", "Denklem Çözme", "Problemler", "Kümeler", "Mantık", "Fonksiyonlar", "Permütasyon - Kombinasyon", "Olasılık", "Veri ve İstatistik", "Polinomlar"],
    "Geometri": ["Doğruda ve Üçgende Açılar", "Özel Üçgenler", "Açıortay - Kenarortay", "Üçgende Alan", "Benzerlik", "Çokgenler", "Dörtgenler", "Çember ve Daire", "Analitik Geometri", "Katı Cisimler"],
    "Fizik": ["Fizik Bilimine Giriş", "Madde ve Özellikleri", "Hareket ve Kuvvet", "İş, Güç ve Enerji", "Isı ve Sıcaklık", "Basınç", "Kaldırma Kuvveti", "Elektrostatik", "Elektrik Akımı", "Manyetizma", "Dalgalar", "Optik"],
    "Kimya": ["Kimya Bilimi", "Atom ve Periyodik Sistem", "Kimyasal Türler Arası Etkileşimler", "Maddenin Halleri", "Doğa ve Kimya", "Kimyanın Temel Kanunları", "Mol Kavramı", "Kimyasal Tepkimeler", "Karışımlar", "Asitler, Bazlar ve Tuzlar", "Kimya Her Yerde"],
    "Biyoloji": ["Canlıların Ortak Özellikleri", "Canlıların Temel Bileşenleri", "Hücre", "Canlıların Sınıflandırılması", "Hücre Bölünmeleri", "Kalıtım", "Ekosistem Ekolojisi"],
    "Tarih": ["Tarih Bilimi", "İlk Çağ Uygarlıkları", "İlk Türk Devletleri", "İslam Tarihi", "Türk - İslam Devletleri", "Osmanlı Kuruluş ve Yükselme", "Osmanlı Duraklama ve Gerileme", "Osmanlı Dağılma Dönemi", "I. Dünya Savaşı", "Kurtuluş Savaşı", "Atatürk İlke ve İnkılapları"],
    "Coğrafya": ["Doğa ve İnsan", "Dünya'nın Şekli ve Hareketleri", "Harita Bilgisi", "İklim Bilgisi", "Yer Şekilleri", "Nüfus ve Yerleşme", "Ekonomik Faaliyetler", "Bölgeler", "Doğal Afetler"],
    "Felsefe": ["Felsefeye Giriş", "Bilgi Felsefesi", "Varlık Felsefesi", "Ahlak Felsefesi", "Sanat Felsefesi", "Din Felsefesi", "Siyaset Felsefesi", "Bilim Felsefesi"],
    "Din Kültürü": ["Bilgi ve İnanç", "İbadet", "Ahlak ve Değerler", "Hz. Muhammed", "Vahiy ve Akıl", "İslam Düşüncesinde Yorumlar"],
  },
  ayt: {
    "Matematik": ["Fonksiyonlar", "Polinomlar", "İkinci Dereceden Denklemler", "Eşitsizlikler", "Parabol", "Trigonometri", "Logaritma", "Diziler", "Limit ve Süreklilik", "Türev", "İntegral", "Permütasyon, Kombinasyon, Olasılık", "Karmaşık Sayılar"],
    "Geometri": ["Üçgenler", "Dörtgenler", "Çember ve Daire", "Analitik Geometri", "Dönüşümler", "Katı Cisimler", "Çemberin Analitiği"],
    "Fizik": ["Vektörler", "Kuvvet ve Tork", "Denge", "Newton'un Hareket Yasaları", "Atışlar", "İş, Enerji ve Momentum", "Çembersel Hareket", "Basit Harmonik Hareket", "Elektrik ve Manyetizma", "Dalga Mekaniği", "Modern Fizik"],
    "Kimya": ["Modern Atom Teorisi", "Gazlar", "Sıvı Çözeltiler", "Kimyasal Tepkimelerde Enerji", "Tepkime Hızı", "Kimyasal Denge", "Asit - Baz Dengesi", "Çözünürlük Dengesi", "Elektrokimya", "Organik Kimya"],
    "Biyoloji": ["Sinir Sistemi", "Endokrin Sistem", "Duyu Organları", "Destek ve Hareket Sistemi", "Sindirim Sistemi", "Dolaşım Sistemi", "Solunum Sistemi", "Boşaltım Sistemi", "Üreme Sistemi", "Genden Proteine", "Fotosentez ve Kemosentez", "Hücresel Solunum", "Bitki Biyolojisi", "Ekoloji"],
    "Edebiyat": ["Şiir Bilgisi", "Edebi Sanatlar", "İslamiyet Öncesi Türk Edebiyatı", "Divan Edebiyatı", "Halk Edebiyatı", "Tanzimat Edebiyatı", "Servet-i Fünun", "Milli Edebiyat", "Cumhuriyet Dönemi", "Edebi Akımlar"],
    "Tarih": ["Osmanlı Kültür ve Medeniyeti", "XX. Yüzyıl Başlarında Osmanlı", "Milli Mücadele", "Atatürk Dönemi", "II. Dünya Savaşı", "Soğuk Savaş", "Yumuşama Dönemi", "Küreselleşen Dünya"],
    "Coğrafya": ["Ekosistem", "Nüfus Politikaları", "Türkiye Ekonomisi", "Küresel Ortam", "Çevre ve Toplum"],
    "Felsefe Grubu": ["Mantık", "Psikoloji", "Sosyoloji"],
  },
};
// AYT'de alana göre görünen dersler
const YK_ALAN_DERSLER = {
  say: ["Matematik", "Geometri", "Fizik", "Kimya", "Biyoloji"],
  ea: ["Matematik", "Geometri", "Edebiyat", "Tarih", "Coğrafya"],
  soz: ["Edebiyat", "Tarih", "Coğrafya", "Felsefe Grubu"],
};
const YK_SIRA = ["", "calisiyor", "bitti", "tekrar"];
const YK_ETIKET = { "": ceviri("m.baslanmadi", null, "Başlanmadı"), calisiyor: ceviri("m.calisiliyor", null, "Çalışılıyor"), bitti: ceviri("m.bitti", null, "Bitti"), tekrar: ceviri("m.tekrar_gerekli", null, "Tekrar gerekli") };
let ykSinav = "tyt";
const ykAcikDersler = new Set();
const ykAnahtar = (sinav, ders, konu) => `${sinav}|${ders}|${konu}`;
function ykDersler(sinav) {
  const hepsi = Object.keys(YKS_KONULAR[sinav]);
  return sinav === "ayt" ? hepsi.filter(d => (YK_ALAN_DERSLER[S.yksAlan] || YK_ALAN_DERSLER.say).includes(d)) : hepsi;
}
function ykIlerleme(sinav, ders) {
  const konular = YKS_KONULAR[sinav][ders];
  const d = konular.map(k => (S.yksKonu || {})[ykAnahtar(sinav, ders, k)] || "");
  return { toplam: konular.length, bitti: d.filter(x => x === "bitti").length, tekrar: d.filter(x => x === "tekrar").length, calisiyor: d.filter(x => x === "calisiyor").length };
}
function yksKonuCiz() {
  const el = $("ykDersler");
  if (!el || !S) return;
  document.querySelectorAll("[data-yk-sinav]").forEach(b => { b.classList.toggle("on", b.dataset.ykSinav === ykSinav); b.setAttribute("aria-selected", String(b.dataset.ykSinav === ykSinav)); });
  if ($("ykAlan")) $("ykAlan").value = S.yksAlan || "say";
  if ($("ykAlanKutu")) $("ykAlanKutu").hidden = ykSinav !== "ayt";
  const dersler = ykDersler(ykSinav);
  // Genel ilerleme (bitti = tam, çalışılıyor = yarım sayılır)
  let toplam = 0, puan = 0, tekrarListe = [];
  dersler.forEach(d => {
    const i = ykIlerleme(ykSinav, d); toplam += i.toplam; puan += i.bitti + i.calisiyor * 0.5;
    YKS_KONULAR[ykSinav][d].forEach(k => { if ((S.yksKonu || {})[ykAnahtar(ykSinav, d, k)] === "tekrar") tekrarListe.push({ d, k }); });
  });
  const genelYuzde = toplam ? Math.round(puan / toplam * 100) : 0;
  if ($("ykGenel")) $("ykGenel").innerHTML = `<div class="yk-genel-bar"><span style="width:${genelYuzde}%"></span></div><b>%${genelYuzde}</b><small>${ykSinav.toUpperCase()} ${ceviri("m.genel_ilerleme", null, "genel ilerleme")}</small>`;
  const tk = $("ykTekrar");
  if (tk) {
    tk.hidden = !tekrarListe.length;
    tk.innerHTML = tekrarListe.length ? `<b>${ceviri("m.yk_tekrar_gereken", { n: tekrarListe.length }, "🔁 Tekrar gereken {n} konu:")}</b> ${tekrarListe.slice(0, 8).map(x => `<span>${esc(x.k)} <small>${esc(x.d)}</small></span>`).join("")}${tekrarListe.length > 8 ? `<span>+${tekrarListe.length - 8} ${ceviri("m.daha", null, "daha")}</span>` : ""}` : "";
  }
  el.innerHTML = dersler.map(d => {
    const i = ykIlerleme(ykSinav, d);
    const yuzde = Math.round(i.bitti / i.toplam * 100);
    const acik = ykAcikDersler.has(ykSinav + "|" + d);
    return `<div class="yk-ders ${acik ? "acik" : ""}">
      <button type="button" class="yk-ders-bas" data-yk-ders="${esc(d)}" aria-expanded="${acik}">
        <span class="yk-ders-ad">${esc(d)}</span>
        <span class="yk-ders-bar"><span style="width:${yuzde}%"></span></span>
        <span class="yk-ders-sayi">${i.bitti}/${i.toplam}${i.tekrar ? ` <em>· ${i.tekrar} ${ceviri("m.tekrar_birim", null, "tekrar")}</em>` : ""}</span>
        <span class="yk-ok" aria-hidden="true">›</span>
      </button>
      ${acik ? `<div class="yk-konular">${YKS_KONULAR[ykSinav][d].map(k => {
        const durum = (S.yksKonu || {})[ykAnahtar(ykSinav, d, k)] || "";
        return `<button type="button" class="yk-konu yk-${durum || "bos"}" data-yk-konu="${esc(k)}" data-yk-d="${esc(d)}" title="${esc(ceviri("m.yk_dokun_degisir", { durum: YK_ETIKET[durum] }, "{durum}: dokununca değişir"))}" aria-label="${esc(k)}: ${YK_ETIKET[durum]}">${esc(k)}</button>`;
      }).join("")}</div>` : ""}
    </div>`;
  }).join("");
}
document.addEventListener("click", e => {
  if (!S || !e.target.closest) return;
  const sekme = e.target.closest("[data-yk-sinav]");
  if (sekme) { ykSinav = sekme.dataset.ykSinav; yksKonuCiz(); return; }
  const ders = e.target.closest("[data-yk-ders]");
  if (ders) {
    const k = ykSinav + "|" + ders.dataset.ykDers;
    if (ykAcikDersler.has(k)) ykAcikDersler.delete(k); else ykAcikDersler.add(k);
    yksKonuCiz(); return;
  }
  const konu = e.target.closest("[data-yk-konu]");
  if (konu) {
    if (!S.yksKonu || typeof S.yksKonu !== "object") S.yksKonu = {};
    const anahtar = ykAnahtar(ykSinav, konu.dataset.ykD, konu.dataset.ykKonu);
    const simdiki = S.yksKonu[anahtar] || "";
    const sonraki = YK_SIRA[(YK_SIRA.indexOf(simdiki) + 1) % YK_SIRA.length];
    if (sonraki) S.yksKonu[anahtar] = sonraki; else delete S.yksKonu[anahtar];
    kaydet(); yksKonuCiz();
  }
});
document.addEventListener("change", e => {
  if (e.target.id !== "ykAlan" || !S) return;
  S.yksAlan = YK_ALAN_DERSLER[e.target.value] ? e.target.value : "say";
  kaydet(); yksKonuCiz();
});

// ================= SERİ (STREAK) =================
// "Aktif gün": en az bir görev tamamlanan ya da en az bir Pomodoro yapılan gün.
// Seri bugünden geriye kesintisiz aktif gün sayısıdır; bugün henüz bir şey yapılmadıysa
// dünden itibaren sayılır (gün bitmeden seri "kırılmış" görünmesin).
function aktifGunler() {
  const gunler = new Set();
  (S.tasks || []).forEach(t => { if (t.done && t.bitis) gunler.add(tarihKey(new Date(t.bitis))); });
  Object.entries((S.pomo && S.pomo.stats) || {}).forEach(([k, v]) => { if (v && +v.sayi > 0) gunler.add(k); });
  return gunler;
}
function seriHesapla() {
  const gunler = aktifGunler();
  const onceki = k => { const d = tarihOku(k); d.setDate(d.getDate() - 1); return tarihKey(d); };
  let k = gunler.has(todayKey) ? todayKey : onceki(todayKey);
  let seri = 0;
  while (gunler.has(k)) { seri++; k = onceki(k); }
  // En uzun seri
  let enUzun = 0, sayac = 0, son = null;
  [...gunler].sort().forEach(g => { sayac = son && onceki(g) === son ? sayac + 1 : 1; enUzun = Math.max(enUzun, sayac); son = g; });
  return { seri, enUzun, bugunAktif: gunler.has(todayKey) };
}

// ================= BUGÜN EKRANI =================
// Bugünün dersleri, toplantıları, etkinlikleri, sınav/ödevleri ve son günü gelmiş görevleri
// tek bir zaman akışında gösterir.
function bugunAkisi() {
  const ogeler = [];
  const ekle = o => ogeler.push(o);
  if (S.mode === "student") {
    bugunDersler().forEach(d => ekle({ saat: d.bas, bitis: d.bit, ikon: "🎓", baslik: d.ad, alt: [d.sinif, d.hoca].filter(Boolean).join(" · "), tur: "ders" }));
    (S.sinavlar || []).filter(s => s.tarih === todayKey).forEach(s => ekle({ saat: s.saat || "", ikon: "📝", baslik: s.ad, alt: sinavTurAdi(s.tur) + (s.yer ? " · " + s.yer : ""), tur: "sinav", vurgu: true }));
    (S.odevler || []).filter(o => !o.done && o.tarih === todayKey).forEach(o => ekle({ saat: "", ikon: "📚", baslik: o.ad, alt: (o.ders ? o.ders + " · " : "") + ceviri("m.bugun_teslim_2", null, "bugün teslim"), tur: "odev", vurgu: true }));
  } else {
    (S.toplantilar || []).filter(t => t.tarih === todayKey).forEach(t => ekle({ saat: t.saat || "", ikon: "👥", baslik: t.baslik, alt: t.sure ? t.sure + " " + ceviri("m.dk_birim", null, "dk") : "", tur: "toplanti" }));
    (S.planItems || []).filter(p => +p.gun === bugunGunNo).forEach(p => ekle({ saat: p.saat || "", ikon: "🗂️", baslik: p.baslik, alt: planKategoriEtiket(p.kategori), tur: "plan" }));
  }
  (S.events[todayKey] || []).forEach(e => ekle({ saat: e.time && e.time !== "00:00" ? e.time : "", ikon: "📅", baslik: e.t, alt: ceviri("tur." + e.type, null, e.type), tur: "etkinlik" }));
  (S.tasks || []).filter(t => !t.done && t.son && t.son <= todayKey).forEach(t => ekle({
    saat: "", ikon: "", baslik: t.t, alt: t.son < todayKey ? `${ceviri("m.gecikti_3", null, "Gecikti ·")} ${gunEtiket(t.son)}` : ceviri("m.son_gun_bugun_2", null, "Son gün bugün"),
    tur: "gorev", gorev: t, gecikti: t.son < todayKey,
  }));
  // Saatliler saat sırasıyla önce (dakikaya çevrilerek: "9:00" metin olarak "10:00"dan sonra gelirdi),
  // saatsizler sonra; görevlerde en eski son tarih (en çok gecikmiş) önce
  return ogeler.sort((a, b) => (a.saat ? 0 : 1) - (b.saat ? 0 : 1)
    || (a.saat && b.saat ? saatDk(a.saat) - saatDk(b.saat) : 0)
    || ((a.gorev && a.gorev.son) || "").localeCompare((b.gorev && b.gorev.son) || ""));
}
function bugunCiz() {
  const akisEl = $("bugunAkis");
  if (!akisEl || !S) return;
  const { seri, enUzun, bugunAktif } = seriHesapla();
  const chip = $("seriChip");
  if (chip) {
    chip.hidden = seri === 0;
    chip.textContent = ceviri("m.seri_chip", { n: seri }, "🔥 {n} gün seri");
    chip.title = ceviri("m.seri_en_uzun", { n: enUzun }, "En uzun serin: {n} gün") + (bugunAktif ? "" : ceviri("m.seriyi_surdurmek_icin_bugun_bir_gore", null, " · Seriyi sürdürmek için bugün bir görev tamamla ya da bir Pomodoro yap"));
    chip.classList.toggle("bekliyor", !bugunAktif);
  }
  const akis = bugunAkisi();
  const tamamBugun = (S.tasks || []).filter(t => t.done && t.bitis && tarihKey(new Date(t.bitis)) === todayKey).length;
  const odakDk = (S.pomo && S.pomo.stats && S.pomo.stats[todayKey] && +S.pomo.stats[todayKey].dk) || 0;
  const bekleyen = (S.tasks || []).filter(t => !t.done).length;
  const stat = (sayi, etiket, ikon, view) => `<button type="button" class="bugun-stat" ${view ? `data-view="${view}"` : ""}><span class="bs-ikon">${ikon}</span><b>${sayi}</b><span>${etiket}</span></button>`;
  if ($("bugunStatlar")) $("bugunStatlar").innerHTML =
    stat(akis.length, ceviri("m.bugunun_akisi", null, "bugünün akışı"), "🗓️", "") +
    stat(tamamBugun, ceviri("m.bugun_tamamlanan", null, "bugün tamamlanan"), "✅", "tasks") +
    stat((odakDk || 0) + " " + ceviri("m.dk_birim", null, "dk"), ceviri("m.bugun_odak", null, "bugün odak"), "⏱️", "") +
    stat(bekleyen, ceviri("m.bekleyen_gorev", null, "bekleyen görev"), "📋", "tasks");
  if ($("bugunAkisSayi")) $("bugunAkisSayi").textContent = akis.length ? ceviri("m.akis_oge", { n: akis.length }, "{n} öğe") : ceviri("m.bos_2", null, "Boş");
  if (!akis.length) {
    akisEl.innerHTML = `<li class="bugun-bos"><span>🎉</span><div><b>${ceviri("m.bugun_plan_yok", null, "Bugün için planlanmış bir şey yok.")}</b><small>${S.mode === "work" ? ceviri("m.bugun_bos_ipucu_is", null, "Sağ alttaki + ile görev, etkinlik ya da toplantı ekleyebilirsin.") : ceviri("m.bugun_bos_ipucu_ogr", null, "Sağ alttaki + ile görev, etkinlik ya da sınav ekleyebilirsin.")}</small></div></li>`;
    return;
  }
  const simdi = new Date(); const simdiDk = simdi.getHours() * 60 + simdi.getMinutes();
  akisEl.innerHTML = akis.map(o => {
    const gecti = o.saat && (o.bitis ? saatDk(o.bitis) : saatDk(o.saat) + 60) < simdiDk;
    const suAn = o.saat && o.bitis && saatDk(o.saat) <= simdiDk && simdiDk < saatDk(o.bitis);
    const sol = o.tur === "gorev"
      ? `<input type="checkbox" data-act="task-toggle" data-id="${o.gorev.id}" aria-label="${esc(ceviri("m.tamamla_x", { ad: o.baslik }, "Tamamla: {ad}"))}">`
      : `<span class="ba-ikon">${o.ikon}</span>`;
    return `<li class="bugun-oge tur-${o.tur} ${o.vurgu ? "vurgu" : ""} ${o.gecikti ? "gecikti" : ""} ${gecti ? "gecti" : ""} ${suAn ? "su-an" : ""}">
      <span class="ba-saat">${o.saat ? esc(o.saat) + (o.bitis ? `<small>${esc(o.bitis)}</small>` : "") : "—"}</span>
      ${sol}
      <div class="ba-metin"><b>${esc(o.baslik)}</b>${o.alt ? `<small>${esc(o.alt)}</small>` : ""}</div>
      ${suAn ? `<span class="ba-etiket">${ceviri("m.su_an_2", null, "Şu an")}</span>` : ""}
    </li>`;
  }).join("");
}

// ================= AYLIK RAPOR =================
let raporAy = null; // { y, m }
function aylikRaporCiz() {
  const el = $("raporIcerik");
  if (!el || !S) return;
  const { y, m } = raporAy;
  const gunSayisi = new Date(y, m + 1, 0).getDate();
  const gunler = [...Array(gunSayisi)].map((_, i) => key(y, m, i + 1));
  const ayAnahtari = (yy, mm) => `${yy}-${String(mm + 1).padStart(2, "0")}`;
  const buAy = ayAnahtari(y, m);
  const oncekiTarih = new Date(y, m - 1, 1), oncekiAy = ayAnahtari(oncekiTarih.getFullYear(), oncekiTarih.getMonth());
  const tamamlanan = ay => (S.tasks || []).filter(t => t.done && t.bitis && tarihKey(new Date(t.bitis)).startsWith(ay));
  const odak = ay => Object.entries((S.pomo && S.pomo.stats) || {}).filter(([k]) => k.startsWith(ay)).reduce((a, [, v]) => a + ((v && +v.dk) || 0), 0);
  const bu = tamamlanan(buAy), once = tamamlanan(oncekiAy);
  const odakBu = odak(buAy), odakOnce = odak(oncekiAy);
  const gunGorev = gunler.map(k => bu.filter(t => tarihKey(new Date(t.bitis)) === k).length);
  const gunOdak = gunler.map(k => (S.pomo.stats[k] && +S.pomo.stats[k].dk) || 0);
  const aktif = aktifGunler();
  const aktifSayi = gunler.filter(k => aktif.has(k)).length;
  const puan = gunler.map((_, i) => gunGorev[i] * 25 + gunOdak[i]);
  const enIyi = puan.some(p => p > 0) ? puan.indexOf(Math.max(...puan)) : -1;
  // Haftanın günlerine göre dağılım (Pzt..Paz)
  const haftaGunu = [0, 0, 0, 0, 0, 0, 0];
  gunler.forEach((k, i) => { haftaGunu[(tarihOku(k).getDay() + 6) % 7] += puan[i]; });
  const enCokHaftaGunu = haftaGunu.some(v => v > 0) ? GUNLER[(haftaGunu.indexOf(Math.max(...haftaGunu)) + 1) % 7] : "—";
  const sinavSayi = (S.sinavlar || []).filter(s => s.tarih.startsWith(buAy)).length;
  const fark = (a, b) => b === 0 ? (a ? ceviri("m.rapor_yeni", null, "yeni") : "") : `${a >= b ? "▲" : "▼"} %${Math.round(Math.abs(a - b) / b * 100)}`;
  const saat = dk => dk >= 60 ? `${Math.floor(dk / 60)} ${ceviri("m.sa_birim", null, "sa")} ${dk % 60 ? (dk % 60) + " " + ceviri("m.dk_birim", null, "dk") : ""}`.trim() : `${dk} ${ceviri("m.dk_birim", null, "dk")}`;
  if ($("raporBaslik")) $("raporBaslik").textContent = `${aylar[m]} ${y} ${ceviri("m.raporu", null, "Raporu")}`;
  const enCok = Math.max(...puan, 1);
  el.innerHTML = `
    <div class="rapor-kartlar">
      <div><span>${ceviri("m.tamamlanan_gorev", null, "Tamamlanan görev")}</span><b>${bu.length}</b><small class="${bu.length >= once.length ? "artis" : "azalis"}">${fark(bu.length, once.length)}</small></div>
      <div><span>${ceviri("m.odak_suresi", null, "Odak süresi")}</span><b>${saat(odakBu)}</b><small class="${odakBu >= odakOnce ? "artis" : "azalis"}">${fark(odakBu, odakOnce)}</small></div>
      <div><span>${ceviri("m.aktif_gun", null, "Aktif gün")}</span><b>${aktifSayi}<em>/${gunSayisi}</em></b></div>
      <div><span>${S.mode === "work" ? ceviri("m.toplanti_2", null, "Toplantı") : ceviri("m.sinav_2", null, "Sınav")}</span><b>${S.mode === "work" ? (S.toplantilar || []).filter(t => t.tarih.startsWith(buAy)).length : sinavSayi}</b></div>
    </div>
    <div class="rapor-grafik" aria-label="${esc(ceviri("m.gunlere_gore_etkinlik", null, "Günlere göre etkinlik"))}">
      ${gunler.map((k, i) => `<span title="${esc(ceviri("m.gun_ozet_title", { gun: `${i + 1} ${aylar[m]}`, gorev: gunGorev[i], dk: gunOdak[i] }, "{gun}: {gorev} görev, {dk} dk odak"))}" style="height:${puan[i] ? Math.max(6, Math.round(puan[i] / enCok * 100)) : 2}%" class="${k === todayKey ? "bugun" : ""}"></span>`).join("")}
    </div>
    <ul class="rapor-notlar">
      <li>${ceviri("m.rapor_en_verimli", null, "📈 En verimli gün:")} <b>${enIyi >= 0 ? `${enIyi + 1} ${aylar[m]}` : "—"}</b>${enIyi >= 0 ? " " + ceviri("m.gorev_dk_parantez", { gorev: gunGorev[enIyi], dk: gunOdak[enIyi] }, "({gorev} görev, {dk} dk odak)") : ""}</li>
      <li>${ceviri("m.en_cok_calistigin_gun", null, "📆 En çok çalıştığın gün:")} <b>${enCokHaftaGunu}</b></li>
      <li>${ceviri("m.en_uzun_serin", null, "🔥 En uzun serin:")} <b>${seriHesapla().enUzun} ${ceviri("m.gun_2", null, "gün")}</b></li>
      ${bu.length || odakBu ? "" : `<li>${ceviri("m.rapor_bos", null, "Bu ay için henüz kayıt yok. Görev tamamladıkça ve Pomodoro yaptıkça rapor dolacak.")}</li>`}
    </ul>`;
  document.querySelector('[data-rapor-ay="1"]').disabled = y > now.getFullYear() || (y === now.getFullYear() && m >= now.getMonth());
}
document.addEventListener("click", e => {
  if (!S || !e.target.closest) return;
  if (e.target.closest("#aylikRaporBtn")) {
    raporAy = { y: now.getFullYear(), m: now.getMonth() };
    aylikRaporCiz();
    guvenliAc($("dlgRapor"));
    return;
  }
  const ay = e.target.closest("[data-rapor-ay]");
  if (ay && raporAy) {
    const d = new Date(raporAy.y, raporAy.m + +ay.dataset.raporAy, 1);
    raporAy = { y: d.getFullYear(), m: d.getMonth() };
    aylikRaporCiz();
  }
});

// ================= HIZLI EKLE (+) =================
function hizliMenuAc(acik) {
  const menu = $("hizliMenu"), btn = $("hizliBtn");
  if (!menu || !btn) return;
  menu.hidden = !acik;
  btn.setAttribute("aria-expanded", String(acik));
  btn.classList.toggle("acik", acik);
}
document.addEventListener("click", e => {
  if (!e.target.closest) return;
  if (e.target.closest("#hizliBtn")) { hizliMenuAc($("hizliMenu").hidden); return; }
  // Menüden bir şey seçilince ya da dışarı tıklanınca kapat (seçim, data-open ile pencereyi açar)
  if (!e.target.closest("#hizliMenu") || e.target.closest("[data-open]")) hizliMenuAc(false);
});
document.addEventListener("keydown", e => { if (e.key === "Escape") hizliMenuAc(false); });

// ================= HAFTALIK ÖZET =================
// Bu hafta (Pzt–Paz) tamamlanan görevler ve Pomodoro odak dakikaları, gün gün.
function haftalikOzetCiz() {
  const el = $("ozetSayilar");
  if (!el || !S) return;
  const gunler = haftaGunleriKey();
  const gorevSay = gunler.map(k => (S.tasks || []).filter(t => t.done && gorevBitisGunu(t) === k).length);
  const odakDk = gunler.map(k => (S.pomo && S.pomo.stats && S.pomo.stats[k] && +S.pomo.stats[k].dk) || 0);
  const toplamGorev = gorevSay.reduce((a, b) => a + b, 0);
  const toplamDk = odakDk.reduce((a, b) => a + b, 0);
  const gecikmis = (S.tasks || []).filter(t => !t.done && t.son && gunFarki(t.son) < 0).length;
  const ilk = tarihOku(gunler[0]), son = tarihOku(gunler[6]);
  if ($("ozetAralik")) $("ozetAralik").textContent = `${ilk.getDate()} ${aylar[ilk.getMonth()].slice(0, 3)} – ${son.getDate()} ${aylar[son.getMonth()].slice(0, 3)}`;
  const saatMetni = dk => dk >= 60 ? `${Math.floor(dk / 60)} ${ceviri("m.sa_birim", null, "sa")} ${dk % 60 ? (dk % 60) + " " + ceviri("m.dk_birim", null, "dk") : ""}`.trim() : `${dk} ${ceviri("m.dk_birim", null, "dk")}`;
  el.innerHTML = `
    <div class="ozet-sayi"><b>${toplamGorev}</b><span>${ceviri("m.tamamlanan_gorev_2", null, "tamamlanan görev")}</span></div>
    <div class="ozet-sayi"><b>${saatMetni(toplamDk)}</b><span>${ceviri("m.odak_suresi_2", null, "odak süresi")}</span></div>
    <div class="ozet-sayi ${gecikmis ? "uyari" : ""}"><b>${gecikmis}</b><span>${ceviri("m.gecikmis_gorev", null, "gecikmiş görev")}</span></div>`;
  // Günlük çubuk grafik: yükseklik o günün "puanı" (1 görev = 25 dk odak sayılır)
  const puan = gunler.map((_, i) => gorevSay[i] * 25 + odakDk[i]);
  const enCok = Math.max(...puan, 1);
  if ($("ozetGrafik")) $("ozetGrafik").innerHTML = gunler.map((k, i) => {
    const gelecek = k > todayKey;
    const yuzde = Math.round(puan[i] / enCok * 100);
    return `<div class="ozet-gun ${k === todayKey ? "bugun" : ""} ${gelecek ? "gelecek" : ""}" title="${esc(ceviri("m.gun_ozet_title", { gun: GUNLER_KISA[tarihOku(k).getDay()], gorev: gorevSay[i], dk: odakDk[i] }, "{gun}: {gorev} görev, {dk} dk odak"))}">
      <div class="ozet-cubuk"><span style="height:${puan[i] ? Math.max(6, yuzde) : 0}%"></span></div>
      <small>${GUNLER_KISA[tarihOku(k).getDay()]}</small>
    </div>`;
  }).join("");
  let not = "";
  if (puan.some(p => p > 0)) {
    const enIyi = puan.indexOf(Math.max(...puan));
    not = `${ceviri("m.en_verimli_gunun", null, "En verimli günün:")} <b>${GUNLER_KISA[tarihOku(gunler[enIyi]).getDay()]}</b> ${ceviri("m.gorev_dk_parantez", { gorev: gorevSay[enIyi], dk: odakDk[enIyi] }, "({gorev} görev, {dk} dk odak)")}.`;
  } else {
    not = ceviri("m.bu_hafta_henuz_tamamlanan_gorev_ya_d", null, "Bu hafta henüz tamamlanan görev ya da Pomodoro yok. Küçük bir görevle başla!");
  }
  if ($("ozetNot")) $("ozetNot").innerHTML = not;
}

// ================= SINAV GERİ SAYIMI =================
function geriSayimCiz() {
  const kart = $("geriSayimKart"), el = $("geriSayim");
  if (!kart || !el || !S) return;
  const sinav = (S.sinavlar || []).filter(s => gunFarki(s.tarih) >= 0)
    .sort((a, b) => (a.tarih + (a.saat || "")).localeCompare(b.tarih + (b.saat || "")))[0];
  kart.hidden = !sinav;
  if (!sinav) return;
  const fark = gunFarki(sinav.tarih);
  const sayi = fark === 0 ? ceviri("m.bugun", null, "Bugün") : fark === 1 ? ceviri("m.yarin", null, "Yarın") : fark;
  el.innerHTML = `
    <div class="gs-sayi ${fark <= 3 ? "yakin" : ""}">${sayi}${fark > 1 ? `<small>${ceviri("m.gun_kaldi_kisa", null, "gün kaldı")}</small>` : ""}</div>
    <div class="gs-bilgi">
      <b>${esc(sinav.ad)}</b>
      <span>${esc(sinavTurAdi(sinav.tur) || ceviri("m.sinav_2", null, "Sınav"))} · ${gunEtiket(sinav.tarih)}${sinav.saat ? " · " + esc(sinav.saat) : ""}${sinav.yer ? " · " + esc(sinav.yer) : ""}</span>
    </div>`;
}

function ciz() {
  if (!S) return;
  // Bildirimleri her çizimde güncelle (yinelenenleri bildirimEkle zaten eliyor);
  // eskiden sadece girişte ve zil açılınca üretildiği için rozet geç güncelleniyordu
  otomatikBildirimler();

  const k = karsilamaMetni();
  const ilkAd = S.name.split(" ")[0];
  if ($("hello")) $("hello").textContent = `${k.metin}, ${ilkAd}! ${k.emoji}`;
  if ($("uname")) $("uname").textContent = S.name;
  const bugun = new Date();
  if ($("welcomeDate")) $("welcomeDate").textContent = `${gunlerKisa[bugun.getDay()]}, ${bugun.getDate()} ${aylar[bugun.getMonth()]} ${bugun.getFullYear()}`;

  avatarUygula();
  ozetCiz();
  rozetCiz();
  haftalikOzetCiz();
  geriSayimCiz();
  bugunCiz();
  yksKonuCiz();

  if ($("calTitle")) $("calTitle").textContent = `${aylar[view.m]} ${view.y}`;
  const cal = $("calendar");
  if (cal) {
    // Tek seferde yaz: her gün için ayrı insertAdjacentHTML çağrısı ~40 kez DOM'u yeniden düzenliyordu
    let h = [1, 2, 3, 4, 5, 6, 0].map(i => GUNLER_KISA[i].charAt(0)).map(g => `<span class="dow">${g}</span>`).join("");
    const bosluk = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
    const gunler = new Date(view.y, view.m + 1, 0).getDate();
    const onceki = new Date(view.y, view.m, 0).getDate();
    for (let i = bosluk - 1; i >= 0; i--) h += `<span class="dim">${onceki - i}</span>`;
    for (let g = 1; g <= gunler; g++) {
      const kk = key(view.y, view.m, g);
      const cls = ["d", kk === todayKey && "today", kk === sel && "sel", (S.events[kk] || []).length && "has"].filter(Boolean).join(" ");
      h += `<button type="button" class="${cls}" data-act="mini" data-date="${kk}">${g}</button>`;
    }
    cal.innerHTML = h;
  }

  if ($("bigTitle")) $("bigTitle").textContent = `${aylar[view.m]} ${view.y}`;
  const bigGrid = $("bigGrid");
  if (bigGrid) {
    const bosluk = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
    const gunler = new Date(view.y, view.m + 1, 0).getDate();
    const onceki = new Date(view.y, view.m, 0).getDate();
    let h = [1, 2, 3, 4, 5, 6, 0].map(i => GUNLER_KISA[i]).map(g => `<div class="dow">${g}</div>`).join("");
    for (let i = bosluk - 1; i >= 0; i--) h += `<div class="cell dim"><span class="n">${onceki - i}</span></div>`;
    for (let g = 1; g <= gunler; g++) {
      const kk = key(view.y, view.m, g);
      const ev = gunEvents(kk);
      h += `<button type="button" class="cell ${kk === todayKey ? "today" : ""} ${kk === sel ? "sel" : ""} ${ev.length ? "has" : ""}" data-act="big" data-date="${kk}"><span class="n">${g}</span>` +
        ev.slice(0, 3).map(e => `<span class="ce ${sinif[e.type] || "event"}">${esc(e.time)} ${esc(e.t)}</span>`).join("") +
        (ev.length > 3 ? `<small>+${ev.length - 3} ${ceviri("m.daha", null, "daha")}</small>` : "") + `</button>`;
    }
    for (let i = (bosluk + gunler) % 7; i && i < 7; i++) h += `<div class="cell dim"></div>`;
    bigGrid.innerHTML = h;
  }

  if ($("dayTitle")) $("dayTitle").textContent = gunEtiket(sel);
  gunListesi($("dayList"), sel);
  gunListesi($("timeline"), todayKey);

  if ($("bars")) {
    $("bars").innerHTML = S.courses.length
      ? S.courses.map((c, i) => `<span title="${esc(c.n)}: ${c.g}" style="background:${renkler[i % renkler.length]};height:${Math.max(c.g, 3)}%"></span>`).join("")
      : `<div class="bars-empty">${ceviri("m.ekleyince_grafik_burada_gorunur", null, "Ekleyince grafik burada görünür.")}</div>`;
  }
  const ort = S.courses.length ? S.courses.reduce((t, c) => t + c.g, 0) / S.courses.length : 0;
  if ($("gpa")) {
    $("gpa").textContent = !S.courses.length ? ceviri("m.henuz_kayit_yok", null, "Henüz kayıt yok")
      : S.mode === "work" ? `${ceviri("m.ortalama_ilerleme", null, "Ortalama ilerleme: %")}${ort.toFixed(0)}`
      : `${ceviri("m.ortalama_2", null, "Ortalama:")} ${ort.toFixed(0)} ${ceviri("m.100_gp", null, "/ 100  (GP:")} ${(ort / 25).toFixed(2)})`;
  }
  notHesapCiz();
  if ($("courses")) {
    $("courses").innerHTML = S.courses.map(c =>
      `<li>${ad("courses", c.id, "n", c.n)}<input type="number" min="0" max="100" value="${c.g}" data-act="grade" data-id="${c.id}">${delBtn("courses", c.id)}</li>`
    ).join("") || `<li class="empty">${ceviri("m.henuz_kayit_yok_2", null, "Henüz kayıt yok.")}</li>`;
  }
  if ($("deadlines")) {
    $("deadlines").innerHTML = [...S.deadlines].sort((a, b) => a.d.localeCompare(b.d)).map(d =>
      `<li>${ad("deadlines", d.id, "t", d.t)}<span>${gunEtiket(d.d)}</span>${delBtn("deadlines", d.id)}</li>`
    ).join("") || `<li class="empty">${ceviri("m.teslim_yok", null, "Teslim yok.")}</li>`;
  }

  const durumlar = ["Beklemede", "Mülakat", "Kabul", "Red"];
  if ($("jobs")) {
    $("jobs").innerHTML = S.jobs.filter(j => eslesir(j.n)).map(j =>
      `<li>${ad("jobs", j.id, "n", j.n)}` +
      (j.st ? `<select data-act="status" data-id="${j.id}">${durumlar.map(s => `<option value="${s}" ${s === j.st ? "selected" : ""}>${esc(ceviri("isdurum." + s, null, s))}</option>`).join("")}</select>`
            : `<button type="button" class="apply" data-act="apply" data-id="${j.id}">${ceviri("m.basvur", null, "Başvur")}</button>`) +
      delBtn("jobs", j.id) + `</li>`
    ).join("") || `<li class="empty">${ceviri("m.henuz_kayit_yok_2", null, "Henüz kayıt yok.")}</li>`;
  }
  if ($("skills")) {
    $("skills").innerHTML = S.skills.map((s, i) =>
      `<li>${ad("skills", s.id, "n", s.n)}<input type="range" min="0" max="100" value="${s.p}" data-act="skill" data-id="${s.id}" style="accent-color:${renkler[(i + 4) % renkler.length]}"><span class="pct">%${s.p}</span>${delBtn("skills", s.id)}</li>`
    ).join("") || `<li class="empty">${ceviri("m.henuz_beceri_yok", null, "Henüz beceri yok.")}</li>`;
  }

  bildirimRozetiGuncelle();
  kanbanCiz();
  hedeflerCiz();
  kisayolCiz();
  miniDersGridCiz();
  dersAdListesiCiz();
  gecikenSeritCiz();
  miniPlanCiz();
  isBugunCiz();
  pomoRender();
  gorevlerCiz();
  haftalikGridCiz();
  // İstatistikler sadece o sayfa açıkken hesaplanır (90 günlük grafikler her çizimde gereksiz)
  if (aktifView === "istatistik") istatistikCiz();
  planHaftalikCiz();
  planPerformansCiz();
  planToplantilarCiz();
  sinavlarCiz();
  odevlerCiz();
  yksGrafikCiz();
  yksListeCiz();
  yksOzetCiz();
  acOzetCiz();
  kariyerCiz();
  if (S.mode === "work") {
    projeSecenekleriDoldur();
    projelerCiz();
    sprintCiz();
    sprintMiniCiz();
    toplantiHaftaCiz();
    oncelikCiz();
  }
  kaydet();
}

