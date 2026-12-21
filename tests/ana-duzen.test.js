const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

function hazirla(ayarlar) {
  const app = uygulamaYukle(ayarlar);
  const sec = s => app.belge.querySelector(s);
  const tikla = s => sec(s).click();
  const sira = () => [...app.belge.querySelectorAll("#v-home [data-ana]:not([hidden])")].map(el => el.dataset.ana);
  return { ...app, sec, tikla, sira };
}

test("bölüm sırası ve görünürlüğü hesaba ve moda özeldir, buluta yazılmaz", () => {
  const { js, tikla, sira, sec } = hazirla();
  const ilk = sira();
  js("let yazma = 0; kaydet = () => yazma++");
  tikla("#anaDuzenAc");
  tikla('[data-bolum="ozet"] input');
  tikla('[data-bolum="gorev"] [data-yon="-1"]');
  tikla('[data-bolum="gorev"] [data-yon="-1"]');
  assert.ok(sec('[data-bolum="gorev"] [data-yon="-1"]').disabled);
  assert.deepEqual(sira(), ilk);
  tikla("#anaDuzenKaydet");
  const yeni = ["gorev", "akis", "odak", "ders"];
  assert.deepEqual(sira(), yeni);
  assert.equal(js("yazma"), 0);
  js('S.mode="work"; modUygula(); ciz()');
  assert.deepEqual(sira(), ["akis", "is", "ozet", "gorev", "odak"]);
  js('S.mode="student"; modUygula(); ciz()');
  assert.deepEqual(sira(), yeni);
  js('db.users.baska = { ad: "B", tur: "student", data: null }; db.aktif = "baska"; basla()');
  assert.deepEqual(sira(), ilk);
  js('db.aktif = "test"; basla()');
  assert.deepEqual(sira(), yeni);
});

test("varsayılan düzene dönüş onaylanana dek taslakta kalır", () => {
  const { sec, tikla, sira } = hazirla({ dil: "en" });
  const ilk = sira();
  tikla("#anaDuzenAc");
  assert.equal(sec("#anaDuzenBaslik").textContent, "Customize home");
  tikla('[data-bolum="akis"] input');
  tikla("#anaDuzenKaydet");
  assert.deepEqual(sira(), ilk.slice(1));
  tikla("#anaDuzenAc");
  tikla("#anaDuzenSifirla");
  tikla("#anaDuzenDlg [data-dialog-close]");
  assert.deepEqual(sira(), ilk.slice(1));
  tikla("#anaDuzenAc");
  tikla("#anaDuzenSifirla");
  tikla("#anaDuzenKaydet");
  assert.deepEqual(sira(), ilk);
});

test("depoya yazılamayınca mevcut düzen korunur ve hata açıklanır", () => {
  const { sec, tikla, sira, js } = hazirla();
  const ilk = sira();
  tikla("#anaDuzenAc");
  tikla('[data-bolum="odak"] input');
  js('Storage.prototype.setItem = () => { throw Error("kota"); }');
  tikla("#anaDuzenKaydet");
  assert.ok(sec("#anaDuzenDlg").open);
  assert.match(sec("#anaDuzenBilgi").textContent, /kaydedilemedi/);
  assert.deepEqual(sira(), ilk);
});

test("mobil menü ve hızlı ekleme Escape ile odağı açan düğmeye geri verir", () => {
  const { sec, tikla, w, belge } = hazirla();
  const esc = () => belge.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  tikla("#mobileMoreBtn");
  assert.equal(sec("#menuBtn").getAttribute("aria-expanded"), "true");
  assert.equal(belge.activeElement.id, "sidebarClose");
  assert.equal(sec(".main").inert, true);
  esc();
  assert.equal(belge.activeElement.id, "mobileMoreBtn");
  assert.equal(sec(".main").inert, false);
  tikla("#menuBtn");
  tikla('.side-nav [data-view="tasks"]');
  assert.equal(sec("#menuBtn").getAttribute("aria-expanded"), "false");
  assert.equal(sec('.mobile-nav-item[aria-current="page"]').dataset.view, "tasks");
  tikla("#hizliBtn");
  sec("#hizliMenu button").focus();
  esc();
  assert.equal(belge.activeElement.id, "hizliBtn");
  assert.equal(sec("#hizliBtn").getAttribute("aria-expanded"), "false");
});
