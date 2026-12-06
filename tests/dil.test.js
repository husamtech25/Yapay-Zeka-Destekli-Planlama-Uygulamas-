// İngilizce dil desteği (1. aşama): anahtarların hepsinin karşılığı var mı, İngilizce ve Türkçe
// görünümler doğru mu.
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat, oku, uygulamaKodu } = require("./yardimci");

test.afterEach(hepsiniKapat);

// İngilizce sözlüğü dil.js'ten oku (uygulamayı açmadan)
function ingilizceSozluk() {
  const { js } = uygulamaYukle({ dil: "en" });
  return JSON.parse(js("JSON.stringify(CEVIRI.en)"));
}

test("index.html'deki her data-i18n / data-i18n-attr anahtarının İngilizcesi var", () => {
  const en = ingilizceSozluk();
  const html = oku("index.html");
  const anahtarlar = new Set([...html.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]));
  for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g))
    m[1].split(";").forEach(c => { const k = c.split(":")[1]; if (k) anahtarlar.add(k.trim()); });
  assert.ok(anahtarlar.size > 50, `Beklenenden az anahtar: ${anahtarlar.size}`);
  assert.deepEqual([...anahtarlar].filter(k => en[k] == null), [], "Sözlükte eksik anahtar");
});

test("koddaki her ceviri(\"anahtar\", …) çağrısının İngilizcesi var ve Türkçe varsayılanı verilmiş", () => {
  const en = ingilizceSozluk();
  // Açıklama satırlarındaki örnekler sayılmaz
  const kod = uygulamaKodu().split("\n").filter(s => !s.trim().startsWith("//")).join("\n");
  const cagrilar = [...kod.matchAll(/ceviri\(\s*(?:[^"()]*\?\s*)?"([\w.]+)"(?:\s*:\s*"([\w.]+)")?/g)].flatMap(m => [m[1], m[2]].filter(Boolean));
  assert.ok(cagrilar.length > 0);
  // "dlg." + tip gibi birleştirilen anahtarların ön eki atlanır (aşağıda ayrıca kontrol ediliyor)
  assert.deepEqual([...new Set(cagrilar)].filter(k => !k.endsWith(".") && en[k] == null), []);
});

test("birleştirilerek kurulan anahtarlar: her düzenleme penceresi ve her etkinlik türü çevrilmiş", () => {
  const { js } = uygulamaYukle({ dil: "en" });
  const en = JSON.parse(js("JSON.stringify(CEVIRI.en)"));
  const tipler = JSON.parse(js("JSON.stringify(Object.keys(DUZENLE_DLG))"));
  const eksik = tipler.flatMap(t => [`dlg.${t}.ekle`, `dlg.${t}.duzenle`]).filter(k => en[k] == null);
  const turler = JSON.parse(js("JSON.stringify([...new Set(Object.values(MODLAR).flatMap(m => m.tur))])"));
  eksik.push(...turler.map(t => `tur.${t}`).filter(k => en[k] == null));
  assert.deepEqual(eksik, []);
});

test("İngilizce: etkinlik türü seçeneğinde etiket İngilizce, kaydedilen değer Türkçe kalır", () => {
  const { belge } = uygulamaYukle({ dil: "en" });
  const secenekler = [...belge.querySelectorAll("select[name=type]")[0].options].map(o => [o.value, o.textContent]);
  assert.deepEqual(secenekler, [["Ders", "Class"], ["Etkinlik", "Event"], ["Ödev", "Homework"]]);
});

test("İngilizce: pencereler, formlar ve giriş ekranı çevrilir; kodun yazdığı başlıklar da", () => {
  const { js, belge, w } = uygulamaYukle({ dil: "en" });
  const tikla = el => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
  tikla(belge.querySelector('[data-open="dlgDers"]'));
  assert.equal(belge.getElementById("dlgDersTitle").textContent, "Add Class");
  assert.match(belge.querySelector("#dlgDers").textContent, /Class name/);
  assert.equal(belge.querySelector('#dlgDers [name=ad]').getAttribute("placeholder"), "e.g. Physics");
  assert.equal(belge.querySelector('#dlgDers [name=gun] option[value="1"]').textContent, "Monday");
  assert.equal(belge.querySelector('#dlgDers [name=gun] option[value="1"]').value, "1");
  belge.getElementById("dlgDers").close();
  js(`S.dersler = [{ id: "d1", ad: "X", kod: "", hoca: "", sinif: "", gun: "1", renk: "blue", bas: "09:00", bit: "10:00", notlar: "" }]; ciz();`);
  tikla(belge.querySelector('#miniDersGrid [data-id="d1"]'));
  assert.equal(belge.getElementById("dlgDersTitle").textContent, "Edit Class");
  // Giriş ekranı
  assert.match(belge.getElementById("auth").textContent, /Continue with Google/);
  js(`sekme = "reg"; authCiz();`);
  assert.equal(belge.getElementById("authBaslik").textContent, "Join AYVEX");
});

test("İngilizce: menü, ayarlar, sayfa başlıkları ve tarihler İngilizce; html lang=en", () => {
  const { js, belge } = uygulamaYukle({ dil: "en" });
  assert.equal(js("DIL"), "en");
  assert.equal(belge.documentElement.lang, "en");
  const menu = [...belge.querySelectorAll(".side-nav [data-i18n]")].map(e => e.textContent);
  assert.ok(menu.includes("Home") && menu.includes("Tasks") && menu.includes("Statistics") && menu.includes("Log out"), menu.join(", "));
  assert.equal(belge.querySelector('.side-nav [data-view="home"] svg') !== null, true, "Menü simgesi korunmalı");
  assert.equal(belge.querySelector('#settingsDlg [data-i18n="ayar.dil"]').textContent, "Language");
  assert.match(belge.getElementById("dilNot").textContent, /YKS topic names/);
  assert.equal(belge.querySelector('[data-i18n="sayfa.istatistik"]').textContent, "Statistics");
  assert.equal(belge.getElementById("setName").getAttribute("placeholder"), "Your name");
  assert.equal(belge.getElementById("bellBtn").getAttribute("aria-label"), "Notifications");
  assert.equal(js(`gunEtiket("2026-12-05")`), "5 December 2026");
  assert.equal(js("GUNLER[5]"), "Friday");
  assert.equal(js("GUNLER_KISA[1]"), "Mon");
  assert.equal(belge.getElementById("userRole").textContent, "Student");
  js(`ciz()`);
  assert.equal([...belge.querySelectorAll("#miniCal .dow")].map(e => e.textContent).join(""), "MTWTFSS");
  assert.match(belge.getElementById("q").getAttribute("placeholder"), /^Search/);
  assert.equal(belge.querySelector('[data-dil-sec="en"]').getAttribute("aria-pressed"), "true");
});

test("Türkçe (varsayılan): hiçbir metin değişmez, html lang=tr", () => {
  const { js, belge } = uygulamaYukle();
  assert.equal(js("DIL"), "tr");
  assert.equal(belge.documentElement.lang, "tr");
  assert.equal(belge.querySelector('.side-nav [data-view="home"] span').textContent, "Ana Sayfa");
  assert.equal(belge.getElementById("dilNot").textContent, "", "Türkçede dil notu yok");
  assert.equal(js(`gunEtiket("2026-12-05")`), "5 Aralık 2026");
  assert.equal(belge.getElementById("userRole").textContent, "Öğrenci");
  js(`ciz()`);
  assert.equal([...belge.querySelectorAll("#miniCal .dow")].map(e => e.textContent).join(""), "PSÇPCCP");
  assert.equal(belge.querySelector('[data-dil-sec="tr"]').getAttribute("aria-pressed"), "true");
  assert.equal(js(`ceviri("yok.boyle", null, "Varsayılan {x}")`), "Varsayılan {x}");
  assert.equal(js(`ceviri("yok.boyle", { x: 3 }, "Varsayılan {x}")`), "Varsayılan 3");
});

test("İngilizce: iş modunda rol ve arama ipucu; eksik çeviri Türkçeye düşer", () => {
  const { js, belge } = uygulamaYukle({ dil: "en", mod: "work" });
  assert.equal(belge.getElementById("userRole").textContent, "Employee");
  assert.match(belge.getElementById("q").getAttribute("placeholder"), /projects, meetings/);
  assert.equal(js(`ceviri("yok.boyle", null, "Türkçe metin")`), "Türkçe metin");
  assert.equal(js(`ceviri("nav.home", null, "Ana Sayfa")`), "Home");
});

test("İngilizce: uygulama hatasız açılır ve tüm sayfalar çizilir", () => {
  const { js, hatalar } = uygulamaYukle({ dil: "en" });
  for (const v of ["home", "tasks", "ac", "cal", "ders", "ca", "istatistik"]) js(`goView("${v}"); ciz();`);
  assert.deepEqual(hatalar, []);
});

// 3. aşama: kodun yazdığı mesajlar, birimler ve ipuçları
const ORNEK_VERI = `
  S.tasks = [{ id: "t1", t: "Write report", done: false, son: todayKey, alt: [{ id: "a1", t: "Draft", done: false }] },
             { id: "t2", t: "Old", done: false, son: "2020-01-01" }, { id: "t3", t: "Done one", done: true, bitis: Date.now() }];
  S.events[todayKey] = [{ id: "e1", t: "Party", time: "18:00", type: "Etkinlik" }];
  S.deadlines = [{ id: "dl1", t: "Essay", d: todayKey }];
  S.jobs = [{ id: "j1", n: "Intern", st: "Beklemede" }, { id: "j2", n: "Dev" }];
  S.courses = [{ id: "c1", n: "Math", g: 80 }];
  if (S.mode === "student") {
    S.dersler = [{ id: "d1", ad: "Physics", kod: "", hoca: "Ann", sinif: "A1", gun: String(new Date().getDay()), renk: "blue", bas: "09:00", bit: "10:30", notlar: "" }];
    S.sinavlar = [{ id: "s1", ad: "Physics", tur: "Vize", tarih: todayKey, saat: "10:00", yer: "" }];
    S.odevler = [{ id: "o1", ad: "Lab", ders: "Physics", tarih: todayKey, done: false }];
  } else {
    S.projeler = [{ id: "p1", ad: "Site", durum: "aktif", oncelik: "orta", bitis: todayKey, ekip: "" }];
    S.toplantilar = [{ id: "m1", baslik: "Standup", tarih: todayKey, saat: "09:00", sure: 15, link: "https://x" }];
    S.sprintIsleri = [{ id: "si1", baslik: "Login", durum: "doing", puan: 3 }];
    S.planItems = [{ id: "pi1", baslik: "Review", gun: String(new Date().getDay()), saat: "11:00", kategori: "gorev" }];
  }
  ciz();`;

test("İngilizce (3. aşama): kodun yazdığı metinler ve birimler İngilizce; kayıtlı değerler Türkçe kalır", () => {
  const { js, belge } = uygulamaYukle({ dil: "en" });
  js(ORNEK_VERI);
  assert.equal(js("odakMetni(75)"), "1 h 15 min");
  assert.equal(js("dersSureMetni(45)"), "45 min");
  assert.match(belge.getElementById("bugunStatlar").textContent, /completed today/);
  // Etkinlik türü etiketi çevrilir, kayıtlı değer Türkçe kalır
  assert.equal(js(`S.events[todayKey][0].type`), "Etkinlik");
  assert.match(belge.getElementById("bugunAkis").textContent, /Midterm/);
  assert.equal(js(`S.sinavlar[0].tur`), "Vize");
  assert.equal(js(`ceviri("isdurum.Beklemede", null, "Beklemede")`), "Pending");
  // Silinen kaydın geri al mesajı
  js(`kayitSilGeriAl("deadlines", "dl1")`);
  assert.match(belge.body.textContent, /Deadline deleted/);
});

test("İngilizce (3. aşama): örnek verilerle hiçbir sayfada Türkçe metin ya da açıkta şablon kalmaz", () => {
  const TR = /[çğıöşüÇĞİÖŞÜ]/;
  for (const mod of ["student", "work"]) {
    const { js, belge, hatalar } = uygulamaYukle({ dil: "en", mod });
    js(ORNEK_VERI + "otomatikBildirimler(); ciz();");
    const kalan = new Set();
    for (const v of ["home", "tasks", "ac", "cal", "ders", "ca", "istatistik"]) {
      js(`goView("${v}"); ciz();`);
      // YKS konu adları ve sınav türleri veri olarak Türkçedir; kullanıcı adı test verisidir
      const disarida = el => el.closest("script, style, [data-dil-sec], .yk-ders-ad, .yk-not, #ykAlan, #uname, [placeholder*='TÜBİTAK']");
      const yuru = belge.createTreeWalker(belge.body, 4);
      for (let n; (n = yuru.nextNode());) {
        const t = n.textContent.trim();
        // "Verbal (SÖZ)" gibi sınav kısaltmaları özel addır
        if (t && TR.test(t) && !/\((SÖZ|DİL)\)/.test(t) && !disarida(n.parentElement)) kalan.add(`${v}: ${t.slice(0, 80)}`);
      }
      for (const el of belge.querySelectorAll("[title], [aria-label], [placeholder]"))
        for (const a of ["title", "aria-label", "placeholder"]) {
          const t = el.getAttribute(a);
          if (t && TR.test(t) && !disarida(el)) kalan.add(`${v} @${a}: ${t.slice(0, 80)}`);
        }
      assert.ok(!belge.body.innerHTML.includes("ceviri("), `${mod}/${v}: açıkta kalmış ceviri( çağrısı`);
    }
    assert.deepEqual([...kalan], [], `${mod} modunda Türkçe kalan metinler`);
    assert.deepEqual(hatalar, []);
    hepsiniKapat();
  }
});

test("Türkçe (3. aşama): aynı metinler Türkçe kalır", () => {
  const { js, belge } = uygulamaYukle();
  js(ORNEK_VERI);
  assert.equal(js("odakMetni(75)"), "1 sa 15 dk");
  assert.match(belge.getElementById("bugunStatlar").textContent, /bugün tamamlanan/);
  js(`kayitSilGeriAl("deadlines", "dl1")`);
  assert.match(belge.body.textContent, /Teslim silindi/);
});
