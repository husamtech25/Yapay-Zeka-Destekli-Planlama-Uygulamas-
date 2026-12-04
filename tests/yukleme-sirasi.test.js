// Uygulama kodu birden çok klasik betiğe bölünmüş durumda (js/*.js, index.html'deki sırayla).
// Tek dosyadayken tüm işlevler baştan tanımlıydı; bölününce bir dosya YÜKLENİRKEN (en üst düzeyde,
// bir işlev ya da { } bloğu içinde değil) sonraki bir dosyanın işlevini çağırırsa hata verir.
// Bu test o durumu kaynak kodu tarayarak yakalar.
const test = require("node:test");
const assert = require("node:assert/strict");
const { oku, uygulamaDosyalari } = require("./yardimci");

const AD = /[\p{L}_$][\p{L}\p{N}_$]*/uy;
// Kod dışı kısımları (yorum, metin, şablon metni, regex) atlayıp süslü parantez derinliği 0 olan
// adları satır numarasıyla toplar. Şablon içindeki ${...} ifadeleri kod sayılır.
function ustDuzeyAdlar(src) {
  const adlar = [];
  let i = 0, derinlik = 0, satir = 1, onceki = "";
  const sablon = []; // açık ${ ifadelerinin başladığı derinlikler
  const sablonMetni = () => { // ` ya da } sonrası: şablonun metin kısmını oku
    while (i < src.length && src[i] !== "`") {
      if (src[i] === "\\") { i += 2; continue; }
      if (src[i] === "\n") satir++;
      if (src[i] === "$" && src[i + 1] === "{") { sablon.push(derinlik); i += 2; return; }
      i++;
    }
    i++; onceki = "x";
  };
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === "\n") { satir++; i++; continue; }
    if (c === "/" && d === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && d === "*") { const j = src.indexOf("*/", i + 2); satir += (src.slice(i, j).match(/\n/g) || []).length; i = j + 2; continue; }
    if (c === '"' || c === "'") { i++; while (i < src.length && src[i] !== c) { if (src[i] === "\\") i++; i++; } i++; onceki = "x"; continue; }
    if (c === "`") { i++; sablonMetni(); continue; }
    if (c === "}" && sablon.length && sablon[sablon.length - 1] === derinlik) { sablon.pop(); i++; sablonMetni(); continue; }
    if (c === "/" && /^[(,=:[!&|?{};+\-*%<>~^]?$|^return$|^typeof$/.test(onceki)) {
      i++; let sinif = false;
      while (i < src.length && (src[i] !== "/" || sinif)) { if (src[i] === "\\") i++; else if (src[i] === "[") sinif = true; else if (src[i] === "]") sinif = false; i++; }
      i++; while (/[a-z]/.test(src[i])) i++; onceki = "x"; continue;
    }
    if (c === "{") { derinlik++; i++; onceki = "{"; continue; }
    if (c === "}") { derinlik--; i++; onceki = "}"; continue; }
    AD.lastIndex = i;
    const m = AD.exec(src);
    if (m) {
      if (derinlik === 0 && src[i - 1] !== ".") adlar.push({ ad: m[0], satir });
      onceki = m[0]; i += m[0].length; continue;
    }
    if (!/\s/.test(c)) onceki = c;
    i++;
  }
  return adlar;
}

test("hiçbir dosya yüklenirken sonraki bir dosyanın işlevini kullanmıyor", () => {
  const dosyalar = uygulamaDosyalari();
  const islevler = dosyalar.map(f => new Set([...oku(f).matchAll(/^(?:async\s+)?function\s+([\p{L}_$][\p{L}\p{N}_$]*)/gmu)].map(m => m[1])));
  const sorunlar = [];
  dosyalar.forEach((f, i) => {
    const sonraki = new Map();
    islevler.slice(i + 1).forEach((s, k) => s.forEach(ad => sonraki.set(ad, dosyalar[i + 1 + k])));
    ustDuzeyAdlar(oku(f)).filter(x => sonraki.has(x.ad) && !islevler[i].has(x.ad))
      .forEach(x => sorunlar.push(`${f}:${x.satir} ${x.ad} → ${sonraki.get(x.ad)}`));
  });
  assert.deepEqual(sorunlar, [], "Bu çağrıyı bir işlevin içine taşı ya da işlevi daha önceki bir dosyaya al");
});

test("tarayıcı, yüklenirken yapılan çağrıyı yakalıyor (kendi kendini sınama)", () => {
  const ornek = "a();\nconst t = `x ${b()} y`;\nconst r = /{/;\nfunction f() { c(); }\nx.onclick = () => { d(); };\nconst s = \"e()\";\n";
  const adlar = ustDuzeyAdlar(ornek).map(x => x.ad);
  assert.ok(adlar.includes("a"), "doğrudan çağrı");
  assert.ok(adlar.includes("b"), "şablon içindeki çağrı");
  assert.ok(!adlar.includes("c") && !adlar.includes("d"), "işlev gövdeleri yüklenirken çalışmaz");
  assert.ok(!adlar.includes("e"), "metin içi sayılmaz");
});
