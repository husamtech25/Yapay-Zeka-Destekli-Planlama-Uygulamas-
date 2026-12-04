// Cihazlar arası senkronizasyon: açılışta eski yerel kopya buluttakini ezmemeli,
// sadece kayıt zamanlayıcısı kurulu diye başka cihazdan gelen veri yok sayılmamalı.
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

const gorev = (id, t) => ({ id, t, done: false, doing: false, p: "mid" });

// Bulut hesabıyla açılmış bir uygulama; Firebase yerine yazmaları kaydeden sahte bir köprü
function bulutluAc({ yerelGorevler, senkronlu = true }) {
  const app = uygulamaYukle();
  const { js, w } = app;
  js(`db.users["g:u1"] = { ad: "X", tur: "student", bulut: true, data: null }; db.aktif = "g:u1"; basla();
      S.tasks = ${JSON.stringify(yerelGorevler)}; db.users["g:u1"].data = S;
      ${senkronlu ? `db.users["g:u1"].senkronOzet = metinOzeti(JSON.stringify(S));` : ""}
      sonBulutVerisi = null; clearTimeout(bulutZamani); bulutZamani = null;`);
  const yazilan = [];
  w.AYVEX_BULUT = { kaydet: (uid, o) => yazilan.push(JSON.parse(o.veri).tasks.map(t => t.id)), dinle: () => {}, bekleyenleriGonder: async () => true };
  const uzakGonder = gorevler => {
    const uzak = JSON.parse(js(`JSON.stringify(S)`));
    uzak.tasks = gorevler;
    js(`window.AYVEX.uzakVeriGeldi(${JSON.stringify(JSON.stringify(uzak))})`);
  };
  const gorevler = () => JSON.parse(js(`JSON.stringify(S.tasks.map(t => t.id))`));
  return { ...app, yazilan, uzakGonder, gorevler };
}

test("açılış: yerelde değişiklik yokken buluttaki (telefonda eklenen) görev gelir ve ezilmez", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "PC görevi")] });
  js(`window.AYVEX.authDegisti({ uid: "u1" })`); // açılışta kayıt zamanlayıcısı kurulur
  uzakGonder([gorev("A", "PC görevi"), gorev("B", "Telefon görevi")]);
  assert.deepEqual(gorevler(), ["A", "B"], "Telefondan eklenen görev bilgisayarda görünmeli");
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [], "Eski yerel kopya buluta yazılmamalı");
});

test("açılış: buluttan veri gelmeden zamanlayıcı dolarsa eski kopya yazılmaz", () => {
  const { js, yazilan } = bulutluAc({ yerelGorevler: [gorev("A", "PC")] });
  js(`window.AYVEX.authDegisti({ uid: "u1" }); ciz(); bulutKaydetHemen();`);
  assert.deepEqual(yazilan, []);
});

test("açılış: çevrimdışıyken yapılmış yerel değişiklik bulut okunana kadar bekler, sonra birleşip gönderilir", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "PC")] });
  js(`S.tasks.push(${JSON.stringify(gorev("C", "Çevrimdışı eklenen"))}); window.AYVEX.authDegisti({ uid: "u1" }); bulutKaydetHemen();`);
  assert.deepEqual(yazilan, [], "Buluttaki durum bilinmeden yazılmaz");
  assert.match(js(`(bulutDurumCiz(), $("bulutDurum").textContent)`), /eşitleniyor/);
  uzakGonder([gorev("A", "PC"), gorev("T", "Telefondan")]);
  assert.deepEqual(gorevler(), ["A", "T", "C"], "Telefondaki de, çevrimdışı eklenen de korunur");
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [["A", "T", "C"]]);
});

test("açılış: buluttan ilk veri gelmeden telefonda eklenen görev kaybolmaz", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A")] });
  js(`window.AYVEX.authDegisti({ uid: "u1" }); S.tasks.push(${JSON.stringify(gorev("Y", "Hemen eklenen"))}); kaydet(); bulutKaydetHemen();`);
  assert.deepEqual(yazilan, []);
  uzakGonder([gorev("A", "A"), gorev("B", "Diğer cihazdan")]);
  assert.deepEqual(gorevler(), ["A", "B", "Y"]);
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [["A", "B", "Y"]]);
  assert.match(js(`(bulutDurumCiz(), $("bulutDurum").textContent)`), /kaydedildi|kaydediliyor/);
});

test("açık uygulama: sadece ekran çizildi diye (gerçek değişiklik yok) gelen veri yok sayılmaz", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A")] });
  uzakGonder([gorev("A", "A"), gorev("B", "B")]);
  assert.deepEqual(gorevler(), ["A", "B"]);
  js(`ciz(); kaydet();`); // zamanlayıcı kurulur ama değişiklik yok
  uzakGonder([gorev("A", "A"), gorev("B", "B"), gorev("D", "D")]);
  assert.deepEqual(gorevler(), ["A", "B", "D"], "İkinci telefon görevi de gelmeli");
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [], "Aynı veriyi geri yazmaya gerek yok");
});

test("açık uygulama: bu cihazda gönderilmemiş gerçek değişiklik varsa o kazanır (son yazan kazanır)", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A")] });
  uzakGonder([gorev("A", "A")]);
  js(`S.tasks.push(${JSON.stringify(gorev("P", "PC'de yeni"))}); kaydet();`);
  uzakGonder([gorev("A", "A"), gorev("T", "Telefonda yeni")]);
  assert.deepEqual(gorevler(), ["A", "P"], "Yazılmakta olan yerel değişiklik ezilmez");
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [["A", "P"]]);
});

test("eski sürümden kalan hesap (senkron özeti yok): açılışta eski kopya yazılmaz, bulut beklenir", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A")], senkronlu: false });
  js(`window.AYVEX.authDegisti({ uid: "u1" })`);
  uzakGonder([gorev("A", "A"), gorev("B", "B")]);
  assert.deepEqual(gorevler(), ["A", "B"]);
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, []);
  assert.ok(js(`!!db.users["g:u1"].senkronOzet`), "Buluttan veri gelince özet saklanır");
});

test("eski sürümden kalan hesap: ilk senkronda bulutta olmayan yerel görevler kaybolmaz, buluta gönderilir", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A"), gorev("X", "Telefonda kalan")], senkronlu: false });
  js(`window.AYVEX.authDegisti({ uid: "u1" })`);
  uzakGonder([gorev("A", "A"), gorev("B", "Bilgisayardan")]);
  assert.deepEqual(gorevler(), ["A", "B", "X"], "Bulut + bulutta olmayan yerel görev");
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [["A", "B", "X"]], "Birleşmiş hali buluta gider");
  // İkinci senkron artık normal: bulut geçerli, birleştirme yok
  uzakGonder([gorev("A", "A")]);
  assert.deepEqual(gorevler(), ["A"]);
});
