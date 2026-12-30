const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

function kur(secenek) {
  const app = uygulamaYukle(secenek);
  const q = s => app.belge.querySelector(s);
  const tikla = ad => q('[data-world="'+ad+'"]').click();
  return { ...app, q, tikla };
}

test("Dünya ayarları kapatılıp yeniden açılabiliyor ve hesaplar ayrılıyor", () => {
  const { js, q, tikla, hatalar } = kur();
  tikla("options");
  assert.equal(js('document.querySelectorAll("[data-switch]").length'),10);
  tikla("all");
  assert.equal(q(".dw-scene"),null);
  assert.equal(js('dunya.acik("motion")'),false);
  js('db.aktif="baska"; dunya.ciz()');
  assert.ok(q("#dwCat"));
  js('db.aktif="test"; dunya.ciz()');
  assert.equal(q("#dwCat"),null);
  tikla("options");
  tikla("all");
  assert.ok(q("#dwCat"));
  assert.deepEqual(hatalar, []);
});

test("Günlük kutu bir defa açılır, aksesuar çıkarılabilir", () => {
  const { belge, q, tikla, hatalar } = kur({ dil:"en", mod:"work" });
  tikla("gift");
  tikla("open");
  assert.equal(q('[data-world="open"]'),null);
  assert.match(q("#dunyaIcerik").textContent,/Golden crown/);
  tikla("tak--1");
  assert.equal(q('[data-world="tak--1"]').getAttribute("aria-pressed"),"true");
  belge.getElementById("dunyaDlg").close();
  tikla("gift");
  assert.equal(q('[data-world="open"]'),null);
  assert.deepEqual(hatalar, []);
});

test("Görev ve hedef puanları tekrar sayılmaz, geri alınabilir", () => {
  const { js, q, tikla, hatalar } = kur();
  js('S.tasks=Array.from({length:5},(_,i)=>({id:String(i),done:true})); S.hedefler=[{id:"a",baslik:"<b>Kitap</b>",mevcut:2,hedef:2,hafta:haftaBasiKey()}]; dunya.ciz(); dunya.ciz()');
  assert.match(q(".dw-progress").textContent,/150 XP/);
  assert.match(q(".dw-level").textContent,/Seviye 2/);
  tikla("space");
  tikla("planet-0");
  assert.match(q("#dwPlanet").textContent,/<b>Kitap/);
  assert.equal(q("#dwPlanet b"),null);
  js('S.hedefler[0].mevcut=1; gorevTamamla(S.tasks[0],false); dunya.ciz()');
  assert.match(q(".dw-progress").textContent,/80 XP/);
  assert.equal(q('[data-world="planet-0"]'),null);
  assert.deepEqual(hatalar, []);
});

test("Manzara seçimleri önizlemeye ve ana sayfaya yansır", () => {
  const { q,tikla,belge,hatalar }=kur();
  tikla("options");
  tikla("style");
  tikla("tema-1");
  tikla("hava-3");
  assert.equal(q("#v-home").dataset.dw,"1");
  assert.ok(q("#dunya .fx3"));
  assert.ok(q("#dunyaIcerik .fx3"));
  assert.equal(belge.querySelectorAll("#dwCat").length,1);
  assert.ok(q('[data-world="dekor-3"]').disabled);
  assert.deepEqual(hatalar, []);
});
