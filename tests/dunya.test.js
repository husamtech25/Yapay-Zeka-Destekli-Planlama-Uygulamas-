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

test("Diğer sekmenin hediyesi, storage olayı gelmeden tema seçilse bile korunur", () => {
  const { js, w, tikla, q } = kur();
  const key = "ayvex-world-v1:test";
  tikla("options");
  tikla("style");
  w.localStorage.setItem(key, JSON.stringify({ gun: js("todayKey"), hediye: 1, tak: 0 }));
  tikla("tema-4");
  const sonuc = JSON.parse(w.localStorage.getItem(key));
  assert.equal(sonuc.tema, 4);
  assert.equal(sonuc.hediye, 1);
  assert.equal(sonuc.tak, 0);
  tikla("gift");
  assert.equal(q('[data-world="open"]'), null);
});

test("Diğer sekme kutuyu açınca açık panel yenilenir ve eski düğme ikinci ödül vermez", () => {
  const { js, w, tikla, q } = kur();
  const key = "ayvex-world-v1:test";
  tikla("gift");
  const yeni = JSON.stringify({ gun: js("todayKey"), hediye: 1, tak: 0 });
  w.localStorage.setItem(key, yeni);
  tikla("open");
  assert.equal(w.localStorage.getItem(key), yeni);
  assert.equal(q('[data-world="open"]'), null);
  w.localStorage.setItem(key, JSON.stringify({ gun: js("todayKey"), hediye: 1, tema: 3 }));
  w.dispatchEvent(new w.StorageEvent("storage", { key, storageArea: w.localStorage }));
  assert.equal(q("#v-home").dataset.dw, "3");
  assert.ok(q("#dunyaDlg").open);
});

function saatKur(js, yerelTarih) {
  js(`let saat = new Date("${yerelTarih}").getTime();
    window.Date = class extends Date {
      constructor(...args) { super(...(args.length ? args : [saat])); }
      static now() { return saat; }
    };
    gunuYenile();`);
}

test("Yıl değişiminde Filiz, günlük süre, takvim ve kutu sayaç kesilmeden yenilenir", () => {
  const { js, q, tikla, hatalar } = kur();
  saatKur(js, "2026-12-31T23:59:30");
  js(`S.tasks = [{id:"a", t:"Test", done:true, bitis:new Date().toISOString()}];
    S.pomo.stats[todayKey] = { dk: 50, sayi: 2 };
    ciz(); pomoBaslat();`);
  const bitis = js("pomo.bitis");
  assert.equal(q("#filizAdim").textContent, "1/3");
  assert.equal(q("#pomoBugunDk").textContent, "50");
  tikla("gift");
  tikla("open");
  js("saat += 60000; window.dispatchEvent(new Event('pageshow'))");
  assert.equal(js("todayKey"), "2027-01-01");
  assert.equal(js("yarinKey"), "2027-01-02");
  assert.equal(js("bugunGunNo"), 5);
  assert.equal(js("sel"), "2027-01-01");
  assert.equal(js("view.m"), 0);
  assert.equal(js("view.y"), 2027);
  assert.equal(q("#filizAdim").textContent, "0/3");
  assert.equal(q("#pomoBugunDk").textContent, "0");
  assert.equal(js("pomo.calisiyor"), true);
  assert.equal(js("pomo.bitis"), bitis);
  assert.ok(q('[data-world="open"]'));
  assert.deepEqual(hatalar, []);
});

test("Sekmeye dönünce haftalık hedef yenilenir, önceki gezegen ve özel takvim seçimi kalır", () => {
  const { js, belge, w, q, hatalar } = kur();
  saatKur(js, "2027-01-03T23:59:00");
  js(`sel = "2027-02-10"; view = {y:2027, m:1};
    S.tasks = [];
    S.hedefler = [{id:"kitap",baslik:"Kitap",mevcut:1,hedef:1,hafta:haftaBasiKey()}];
    ciz(); saat += 120000;`);
  belge.dispatchEvent(new w.Event("visibilitychange"));
  assert.equal(js("todayKey"), "2027-01-04");
  assert.equal(js("sel"), "2027-02-10");
  assert.equal(js("view.m"), 1);
  assert.equal(js("S.hedefler[0].mevcut"), 0);
  assert.equal(js("S.hedefler[0].gecen"), 1);
  assert.match(q(".dw-progress").textContent, /50 XP/);
  assert.deepEqual(hatalar, []);
});
