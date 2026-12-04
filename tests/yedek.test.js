// Otomatik yedek: ne zaman alınır, ne kadar saklanır, senkron öncesi koruma, geri yükleme.
// (jsdom'da IndexedDB yok; uygulama bellekteki depoyu kullanır.)
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

const tikla = (w, el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
const bekle = (ms = 0) => new Promise(r => setTimeout(r, ms));
const SAAT = 3600 * 1000;

test("saatlik yedek: günün ilki 'günlük', değişiklik yoksa ya da 1 saat dolmadıysa alınmaz", async () => {
  const { js } = uygulamaYukle();
  const t0 = new Date(2026, 11, 4, 9, 0).getTime();
  const al = async (dk, degistir) => {
    if (degistir) js(`S.tasks.push({ id: uid(), t: "x", done: false, p: "mid" })`);
    const y = await js(`otomatikYedekAl("saatlik", S, ${t0 + dk * 60000})`);
    return y ? y.tur : undefined;
  };
  assert.equal(await al(0, true), "gunluk");
  assert.equal(await al(30, true), undefined, "Yarım saat sonra: alınmaz");
  assert.equal(await al(70, false), "saatlik", "1 saati geçti ve önceki yedekten farklı");
  assert.equal(await al(200, false), undefined, "Değişiklik yok");
  const liste = JSON.parse(js(`JSON.stringify(yedekBellek.map(y => [y.tur, y.sayilar["görev"]]))`));
  assert.equal(liste.length, 2);
});

test("saklama: son 24 saatte saat başına 1, 7 günde gün başına 1 günlük, korumalılardan 10", () => {
  const { js } = uygulamaYukle();
  const simdi = new Date(2026, 11, 10, 12, 0).getTime();
  const liste = [];
  // Son 30 saatte her yarım saatte bir saatlik yedek
  for (let i = 0; i < 60; i++) liste.push({ id: "s" + i, tur: "saatlik", zaman: simdi - i * SAAT / 2 });
  // Son 10 günün günlükleri
  for (let g = 0; g < 10; g++) liste.push({ id: "g" + g, tur: "gunluk", zaman: simdi - g * 24 * SAAT - 1000 });
  // 12 senkron koruma yedeği
  for (let k = 0; k < 12; k++) liste.push({ id: "k" + k, tur: "senkron", zaman: simdi - k * 1000 });
  const silinen = new Set(JSON.parse(js(`JSON.stringify(yedekBudanacaklar(${JSON.stringify(liste)}, ${simdi}))`)));
  const kalan = liste.filter(y => !silinen.has(y.id));
  const say = tur => kalan.filter(y => y.tur === tur).length;
  assert.ok(say("saatlik") <= 25 && say("saatlik") >= 23, `saatlik: ${say("saatlik")}`);
  assert.equal(say("gunluk"), 7);
  assert.equal(say("senkron"), 10);
  assert.ok(kalan.every(y => y.tur !== "saatlik" || simdi - y.zaman < 24 * SAAT));
});

test("senkron: başka cihazdan gelen veri buradaki kayıtları silecekse önce yedek alınır", async () => {
  const { js, w } = uygulamaYukle();
  js(`db.users["g:u1"] = { ad: "X", tur: "student", bulut: true, data: null }; db.aktif = "g:u1"; basla();
      S.tasks = [{ id: "A", t: "A", done: false, p: "mid" }, { id: "B", t: "Sabah eklenen", done: false, p: "mid" }];
      db.users["g:u1"].data = S; sonBulutVerisi = JSON.stringify(S); clearTimeout(bulutZamani); bulutZamani = null;`);
  w.AYVEX_BULUT = { kaydet: () => {}, dinle: () => {}, bekleyenleriGonder: async () => true };
  const uzak = JSON.parse(js(`JSON.stringify(S)`));
  uzak.tasks = [uzak.tasks[0]]; // diğer cihazda B yok
  js(`window.AYVEX.uzakVeriGeldi(${JSON.stringify(JSON.stringify(uzak))})`);
  await bekle(10);
  assert.deepEqual(JSON.parse(js(`JSON.stringify(S.tasks.map(t => t.id))`)), ["A"]);
  const y = JSON.parse(js(`JSON.stringify(yedekBellek.find(y => y.tur === "senkron"))`));
  assert.ok(y, "Senkron öncesi yedek alınmalı");
  assert.deepEqual(JSON.parse(y.veri).tasks.map(t => t.id), ["A", "B"], "Silinen görev yedekte");
  // Silme olmayan senkron yedek almaz
  js(`yedekBellek.length = 0`);
  const uzak2 = JSON.parse(js(`JSON.stringify(S)`)); uzak2.tasks.push({ id: "C", t: "C", done: false, p: "mid" });
  js(`window.AYVEX.uzakVeriGeldi(${JSON.stringify(JSON.stringify(uzak2))})`);
  await bekle(10);
  assert.equal(js(`yedekBellek.length`), 0);
});

test("yedekler penceresi: listeler, yedeğe döner (önce şimdiki hali yedekler)", async () => {
  const { js, belge, w } = uygulamaYukle();
  js(`S.tasks = [{ id: "X", t: "Kaybolan görev", done: false, p: "mid" }]`);
  await js(`otomatikYedekAl("elle")`);
  js(`S.tasks = []; ciz();`);
  tikla(w, belge.getElementById("yedeklerBtn"));
  await bekle(10);
  assert.ok(belge.getElementById("dlgYedekler").hasAttribute("open"));
  const oge = belge.querySelector("#yedekListe .yedek-oge");
  assert.match(oge.textContent, /Elle/);
  assert.match(oge.textContent, /1 görev/);
  tikla(w, oge.querySelector("[data-yedek-geri]"));
  await bekle(10);
  assert.ok(belge.getElementById("dlgOnay").hasAttribute("open"), "Onay sorulmalı");
  tikla(w, belge.getElementById("onayEvet"));
  await bekle(20);
  assert.deepEqual(JSON.parse(js(`JSON.stringify(S.tasks.map(t => t.t))`)), ["Kaybolan görev"]);
  assert.ok(js(`yedekBellek.some(y => y.tur === "geri-yukleme-oncesi")`), "Geri yüklemeden önceki hal yedeklendi");
  assert.match(belge.getElementById("toastMetin").textContent, /Yedeğe dönüldü/);
});

test("yedekler başka hesaplarla karışmaz", async () => {
  const { js } = uygulamaYukle();
  await js(`otomatikYedekAl("elle")`);
  js(`db.users["ikinci"] = { ad: "B", tur: "student", data: null }; db.aktif = "ikinci"; basla();`);
  assert.equal((await js(`yedekleriListele("ikinci")`)).length, 0);
  assert.equal((await js(`yedekleriListele("test")`)).length, 1);
});
