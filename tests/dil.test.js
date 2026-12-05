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
  assert.deepEqual([...new Set(cagrilar)].filter(k => en[k] == null), []);
});

test("İngilizce: menü, ayarlar, sayfa başlıkları ve tarihler İngilizce; html lang=en", () => {
  const { js, belge } = uygulamaYukle({ dil: "en" });
  assert.equal(js("DIL"), "en");
  assert.equal(belge.documentElement.lang, "en");
  const menu = [...belge.querySelectorAll(".side-nav [data-i18n]")].map(e => e.textContent);
  assert.ok(menu.includes("Home") && menu.includes("Tasks") && menu.includes("Statistics") && menu.includes("Log out"), menu.join(", "));
  assert.equal(belge.querySelector('.side-nav [data-view="home"] svg') !== null, true, "Menü simgesi korunmalı");
  assert.equal(belge.querySelector('#settingsDlg [data-i18n="ayar.dil"]').textContent, "Language");
  assert.match(belge.getElementById("dilNot").textContent, /stages/);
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
