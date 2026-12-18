// Demo (misafir) modu ve hesap silmede paylaşım temizliği testleri
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

test("demo modu: öğrenci ve çalışan modlarında örnek verilerle açılır, şerit görünür ve mod değiştirilir", () => {
  const { js, belge, w, hatalar } = uygulamaYukle();
  const tikla = el => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));

  js(`demoBaslat("student")`);
  assert.equal(js("db.aktif"), "demo");
  assert.equal(js("demoHesabiMi(db.aktif)"), true);
  assert.equal(js("S.mode"), "student");
  assert.ok(js("S.dersler.length") >= 2, "Örnek dersler eklenmeli");
  assert.ok(js("S.tasks.length") >= 2, "Örnek görevler eklenmeli");
  assert.equal(belge.getElementById("demoSerit").hidden, false);
  assert.equal(belge.body.hasAttribute("data-demo"), true);

  // Üst şeritten çalışan moduna geç
  tikla(belge.getElementById("demoModBtn"));
  assert.equal(js("S.mode"), "work");
  assert.ok(js("S.projeler.length") >= 2, "Örnek projeler eklenmeli");
  assert.ok(js("S.sprintIsleri.length") >= 2, "Örnek sprint işleri eklenmeli");

  // Ayarlarda demo etiketi görünür, hesap silme düğmesi gizlenir
  tikla(belge.querySelector('[data-dlg="settingsDlg"]'));
  assert.match(belge.getElementById("setAcc").textContent, /Demo modu/);
  assert.equal(belge.querySelector("#settingsDlg [data-delacc]").hidden, true);
  assert.deepEqual(hatalar, []);
});

test("demo modu: İngilizce dilde her iki modda da Türkçe karakter kalmaz", () => {
  const TR = /[çğıöşüÇĞİÖŞÜ]/;
  for (const mod of ["student", "work"]) {
    const { js, belge, hatalar } = uygulamaYukle({ dil: "en" });
    js(`demoBaslat("${mod}")`);
    assert.equal(belge.title, "AYVEX — Planning App");
    assert.equal(belge.getElementById("demoSerit").hidden, false);
    assert.equal(TR.test(belge.getElementById("demoSerit").textContent), false, `${mod}: demo şeridinde Türkçe kaldı`);
    assert.equal(TR.test(belge.getElementById("bugunAkis").textContent), false, `${mod}: bugün akışında Türkçe kaldı`);
    assert.deepEqual(hatalar, []);
    hepsiniKapat();
  }
});

test("hesap silme: aktifPaylasimIdleri yalnızca paylaşılmış projelerin kimliklerini toplar", () => {
  const { js } = uygulamaYukle({ mod: "work" });
  js(`S.projeler = [
    { id: "p1", ad: "A", paylasimId: "123456789012345678901234" },
    { id: "p2", ad: "B" },
    { id: "p3", ad: "C", paylasimId: "abcdefghijklmnopqrstuvwx" }
  ];`);
  const idler = JSON.parse(js("JSON.stringify(aktifPaylasimIdleri())"));
  assert.deepEqual(idler, ["123456789012345678901234", "abcdefghijklmnopqrstuvwx"]);
});
