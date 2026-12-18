// Söz dizimi ve HTML kontrolleri: yayına çıkmadan önce sayfayı tamamen bozan hataları yakalar
// (ör. aynı isimle iki kez tanımlanan sabit — bir keresinde tüm uygulamayı durdurmuştu).
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const os = require("node:os");
const { oku, KOK, uygulamaDosyalari, uygulamaKodu } = require("./yardimci");

test("uygulama kodu dosyaları index.html'de ve js/ klasöründe aynı", () => {
  const sayfada = uygulamaDosyalari();
  assert.ok(sayfada.length >= 2, "index.html'de js/ betikleri bulunamadı");
  assert.equal(sayfada[sayfada.length - 1], "js/acilis.js", "Açılış kodu en sonda yüklenmeli");
  const klasorde = fs.readdirSync(path.join(KOK, "js")).filter(f => f.endsWith(".js")).map(f => "js/" + f);
  assert.deepEqual([...klasorde].sort(), [...sayfada].sort(), "js/ klasöründeki her dosya index.html'de yüklenmeli");
  assert.ok(!fs.existsSync(path.join(KOK, "dashboard.js")), "Eski dashboard.js kalmamalı");
});

for (const dosya of uygulamaDosyalari()) {
  test(`${dosya} söz dizimi geçerli`, () => {
    assert.doesNotThrow(() => new vm.Script(oku(dosya), { filename: dosya }));
  });
}

test("uygulama kodunda aynı isimle iki üst düzey tanım yok (dosyalar arası dahil)", () => {
  // Hepsi aynı genel kapsamı paylaşır: başka dosyada aynı adla const/let tüm o dosyayı durdurur
  assert.doesNotThrow(() => new vm.Script(uygulamaKodu(), { filename: "uygulama (birleşik)" }));
  const adlar = [];
  for (const dosya of uygulamaDosyalari())
    for (const m of oku(dosya).matchAll(/^(?:async\s+)?(?:function|const|let|var|class)\s+([\p{L}_$][\p{L}\p{N}_$]*)/gmu)) adlar.push(`${m[1]} (${dosya})`);
  const sade = adlar.map(a => a.split(" ")[0]);
  const tekrar = adlar.filter((a, i) => sade.indexOf(sade[i]) !== i);
  assert.deepEqual(tekrar, []);
});

for (const dosya of ["bulut.js", "sahne3d.js", "sw.js"]) {
  test(`${dosya} söz dizimi geçerli`, () => {
    // bulut.js bir ES modülü: .mjs kopyası üzerinden node --check ile kontrol et
    const gecici = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ayvex-")), dosya.replace(/\.js$/, ".mjs"));
    fs.writeFileSync(gecici, oku(dosya));
    assert.doesNotThrow(() => execFileSync(process.execPath, ["--check", gecici], { stdio: "pipe" }));
  });
}

test("index.html'de aynı id iki kez kullanılmıyor", () => {
  const idler = [...oku("index.html").matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const tekrar = idler.filter((id, i) => idler.indexOf(id) !== i);
  assert.deepEqual([...new Set(tekrar)], []);
});

test("data-open ile açılan her pencere index.html'de var", () => {
  const html = oku("index.html");
  const hedefler = new Set([...html.matchAll(/data-open="([^"]+)"/g)].map(m => m[1]));
  const eksik = [...hedefler].filter(id => !new RegExp(`<dialog[^>]*\\sid="${id}"`).test(html));
  assert.deepEqual(eksik, []);
});

test("CSS ve JS dosyalarının sürüm numaraları (?v=) aynı", () => {
  const eslesen = [...oku("index.html").matchAll(/(?:dashboard\.css|js\/[\w-]+\.js|bulut\.js)\?v=([\d.]+)/g)];
  assert.ok(eslesen.length >= 3);
  const surumler = new Set(eslesen.map(m => m[1]));
  assert.equal(surumler.size, 1, `Farklı sürümler: ${[...surumler].join(", ")}`);
  // Sürümsüz yüklenen uygulama dosyası olmasın (eski kopya önbellekte kalırdı)
  assert.deepEqual([...oku("index.html").matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]).filter(s => !s.includes("?v=")), []);
});

test("manifest ve simge dosyaları mevcut", () => {
  const manifest = JSON.parse(oku("manifest.webmanifest"));
  for (const ikon of manifest.icons) assert.ok(fs.existsSync(path.join(KOK, ikon.src)), `${ikon.src} yok`);
});

test("service worker'ın önbelleğe aldığı dosyalar mevcut", () => {
  const kabuk = JSON.parse(oku("sw.js").match(/const KABUK = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, "]"));
  for (const d of kabuk) if (d !== "./") assert.ok(fs.existsSync(path.join(KOK, d)), `${d} yok`);
  // Çevrimdışı açılabilsin diye her uygulama dosyası önbellekte olmalı
  const eksik = uygulamaDosyalari().filter(d => !kabuk.includes(d));
  assert.deepEqual(eksik, [], "sw.js > KABUK listesine eklenmeli");
});
