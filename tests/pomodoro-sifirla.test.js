const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

test("Bugünün oturumları son kaydı önce gösterir ve erken biten turu ayırır", () => {
  const { js, belge, tikla } = kur();
  js(`S.tasks[0].t = "<b>Matematik</b>";
    pomoKaydet("focus");
    S.pomo.oturumlar[0].z = new Date(new Date().setHours(0,0,0,0)).toISOString();
    S.pomo.oturumlar.push({z: new Date(Date.now()-86400000).toISOString(), dk: 30})`);
  tikla("pomoStart");
  js("simdi += 7 * 60000");
  tikla("pomoReset");
  belge.querySelector('[data-dlg="pomoGecmisDlg"]').click();
  const alan = belge.getElementById("pomoGecmis");
  assert.match(alan.textContent, /67 dk odak · 1 tamamlanan tur/);
  const satir = alan.querySelectorAll("li");
  assert.equal(satir.length, 2);
  assert.match(satir[0].textContent, /<b>Matematik<\/b>Erken bitirildi7 dk/);
  assert.equal(alan.querySelector("b"), null);
  assert.match(satir[1].textContent, /Tamamlandı60 dk/);
});

test("Boş geçmiş ile ayrıntısı eksik günlük toplam ayrı gösterilir", () => {
  const { js, belge } = kur();
  js("pomoGecmisCiz()");
  const alan = belge.getElementById("pomoGecmis");
  assert.match(alan.textContent, /henüz/);
  js("S.pomo.stats[todayKey] = { dk: 25, sayi: 1 }; pomoGecmisCiz()");
  assert.match(alan.textContent, /25 dk için oturum ayrıntısı yok/);
});

function kur() {
  const app = uygulamaYukle();
  app.js(`let simdi = Date.now(); Date.now = () => simdi;
    S.pomo.focus = 60; S.pomo.sound = "off"; S.pomo.auto = "off";
    S.pomo.stats = {}; S.pomo.oturumlar = [];
    S.tasks = [{ id: "g", t: "Matematik", p: "mid", done: false }];
    S.pomo.bind = { tip: "gorev", id: "g" };
    pomoModDegistir("focus");`);
  return { ...app, tikla: id => app.belge.getElementById(id).click() };
}

test("60 dakikalık odağı 15. dakikada sıfırlamak süreyi bir kez ekler, turu tamamlamaz", () => {
  const { js, tikla, belge } = kur();
  tikla("pomoStart");
  js("simdi += 15 * 60000");
  tikla("pomoReset");
  assert.equal(belge.getElementById("pomoTime").textContent, "60:00");
  assert.equal(belge.getElementById("pomoBugunDk").textContent, "15");
  assert.equal(js("pomo.calisiyor"), false);
  assert.equal(js("pomo.tur"), 0);
  assert.equal(js("pomoBugun().sayi"), 0);
  assert.equal(js("S.tasks[0].odakDk"), 15);
  assert.equal(js("S.tasks[0].pomo || 0"), 0);
  assert.equal(js("pomoHaftaToplam('dk')"), 15);
  assert.equal(js("S.notifications.some(n => n.uid.startsWith('pomo-'))"), false);
  tikla("pomoReset");
  assert.equal(js("pomoBugun().dk"), 15);
  assert.equal(js("S.pomo.oturumlar.length"), 1);
  js('S = veriOnar(JSON.parse(JSON.stringify(S))); goView("istatistik")');
  assert.equal(js("istDonemVerisi(istGunler(7)).toplamOdak"), 15);
  assert.match(belge.getElementById("istKonu").textContent, /Matematik\s*15 dk/);
  assert.doesNotMatch(belge.getElementById("istKonu").textContent, /1 tur/);
});

test("3D sayaçta duraklatma, devam ve sıfırlama sadece aktif süreyi toplar", () => {
  const { js, tikla, belge } = kur();
  belge.getElementById("odak3dOverlay").hidden = false;
  tikla("odak3dBaslatBtn");
  js("simdi += 5 * 60000 + 250");
  tikla("odak3dBaslatBtn");
  js("simdi += 30 * 60000");
  tikla("odak3dBaslatBtn");
  js("simdi += 10 * 60000 - 250");
  tikla("odak3dBaslatBtn");
  js("simdi += 3 * 60000");
  tikla("odak3dSifirlaBtn");
  assert.equal(js("pomoBugun().dk"), 15);
  assert.match(belge.getElementById("odak3dBildiri").textContent, /15 dk/);
});

test("ilk dakika dolmadan sıfırlama, mola ve atlama odak kaydı oluşturmaz", () => {
  const { js } = kur();
  js(`pomoBaslat(); simdi += 59999; pomoSifirla();
      pomoBaslat(); simdi += 120000; pomoBitti(false);
      for (const mod of ["short", "long"]) {
        pomoModDegistir(mod); pomoBaslat(); simdi += 120000; pomoSifirla();
      }`);
  assert.equal(js("S.pomo.oturumlar.length"), 0);
  assert.equal(js("pomoBugun().dk"), 0);
});

test("tamamlanan ve sıfırlanan odaklar birlikte toplanır, yalnızca tam tur sayılır", () => {
  const { js } = kur();
  js(`pomoBaslat(); simdi += 60 * 60000; pomoBitti(true);
      pomoModDegistir("focus"); pomoBaslat(); simdi += 15 * 60000 + 59999; pomoSifirla();`);
  assert.equal(js("pomoBugun().dk"), 75);
  assert.equal(js("pomoBugun().sayi"), 1);
  assert.equal(js("pomo.tur"), 1);
  assert.equal(js("S.tasks[0].pomo"), 1);
  assert.equal(js("S.tasks[0].odakDk"), 75);
});
