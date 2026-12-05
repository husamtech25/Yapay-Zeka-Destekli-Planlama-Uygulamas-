// İstatistikler sayfası: özet sayılar, dönem karşılaştırması, grafikler, Pomodoro tur kayıtları.
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

const tikla = (w, el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
const metin = (belge, id) => belge.getElementById(id).textContent.replace(/\s+/g, " ").trim();

function kur() {
  const app = uygulamaYukle();
  const { js, gunEkle } = app;
  // Bu dönem (son 7 gün): 3 aktif gün, 125 dk odak, 3 tamamlanan görev
  // Önceki 7 gün: 50 dk odak, 1 tamamlanan görev
  const iso = (n, saat) => js(`(() => { const d = new Date(); d.setDate(d.getDate() + (${n})); d.setHours(${saat}, 0, 0, 0); return d.toISOString(); })()`);
  js(`try { localStorage.removeItem("ayvex-ist-donem"); } catch (e) {} istDonem = 7;
      S.dersler = [{ id: "d1", ad: "Fizik", kod: "", hoca: "", sinif: "", gun: "1", renk: "blue", bas: "09:00", bit: "10:00", notlar: "" }];
      S.pomo.stats = { "${gunEkle(0)}": { sayi: 2, dk: 50 }, "${gunEkle(-1)}": { sayi: 1, dk: 25 }, "${gunEkle(-3)}": { sayi: 2, dk: 50 }, "${gunEkle(-9)}": { sayi: 2, dk: 50 } };
      S.pomo.oturumlar = [
        { z: "${iso(0, 10)}", dk: 25, tip: "ders", id: "d1" }, { z: "${iso(0, 11)}", dk: 25, tip: "ders", id: "d1" },
        { z: "${iso(-1, 21)}", dk: 25 }, { z: "${iso(-20, 10)}", dk: 25 }];
      S.tasks = [
        { id: "a", t: "Biten 1", done: true, p: "mid", bitis: "${iso(0, 12)}", zaman: "${iso(-2, 9)}" },
        { id: "b", t: "Biten 2", done: true, p: "mid", bitis: "${iso(-1, 12)}" },
        { id: "c", t: "Biten 3", done: true, p: "mid", bitis: "${iso(-3, 12)}" },
        { id: "d", t: "Eski biten", done: true, p: "mid", bitis: "${iso(-8, 12)}" },
        { id: "e", t: "Geciken", done: false, p: "high", son: "${gunEkle(-2)}" },
        { id: "f", t: "Bekleyen", done: false, p: "low" }];
      goView("istatistik"); ciz();`);
  return app;
}

test("istatistikler: özet sayılar ve önceki dönemle karşılaştırma", () => {
  const { belge } = kur();
  const kpi = metin(belge, "istKpi");
  assert.match(kpi, /Odak süresi\s*2 sa 5 dk\s*▲ %150/, kpi);
  assert.match(kpi, /Tamamlanan görev\s*3\s*▲ %200/);
  assert.match(kpi, /Aktif gün\s*3\/7/);
  assert.match(kpi, /Seri\s*\d+ gün/);
  assert.match(metin(belge, "istKarsilastirma"), /önceki 7 gün/);
});

test("istatistikler: günlük grafikler 7 çubuk, bugün vurgulu; veri yoksa açıklama", () => {
  const { js, belge } = kur();
  assert.equal(belge.querySelectorAll("#istOdakGrafik .ist-cubuk").length, 7);
  assert.ok(belge.querySelector("#istOdakGrafik .ist-cubuk:last-child").classList.contains("vurgu"), "Bugün vurgulu");
  assert.match(belge.querySelector("#istOdakGrafik .ist-cubuk:last-child").getAttribute("title"), /50 dk/);
  js(`S.pomo.stats = {}; S.pomo.oturumlar = []; S.tasks = []; ciz();`);
  assert.match(metin(belge, "istOdakGrafik"), /odak kaydı yok/);
  assert.match(metin(belge, "istSaat"), /Henüz tur kaydı yok/);
  assert.match(metin(belge, "istGorevDurum"), /Bekleyen görev yok/);
});

test("istatistikler: günün saatleri ve neye odaklanıldığı tur kayıtlarından", () => {
  const { belge } = kur();
  // 25 dk'lık turlar 10:00 ve 11:00'da bitti: biri 09:35'te, biri 10:35'te başladı; eşitlikte erken saat
  assert.match(metin(belge, "istSaatNot"), /En çok 09:00 – 10:00/);
  const konu = metin(belge, "istKonu");
  assert.match(konu, /Fizik 50 dk · 2 tur/);
  assert.match(konu, /Serbest çalışma 25 dk · 1 tur/);
  assert.doesNotMatch(konu, /4 tur/, "20 gün önceki tur 7 günlük dönemde sayılmaz");
});

test("istatistikler: görev durumu ve dönem değiştirme (90 gün, tercih saklanır)", () => {
  const { js, belge, w } = kur();
  const durum = metin(belge, "istGorevDurum");
  assert.match(durum, /2\s*bekleyen\s*1\s*geciken\s*1\s*bu dönem eklenen\s*3\s*bu dönem biten/);
  assert.match(durum, /Yüksek öncelik 1/);
  tikla(w, belge.querySelector('[data-ist-donem="90"]'));
  assert.equal(belge.querySelectorAll("#istOdakGrafik .ist-cubuk").length, 90);
  assert.match(metin(belge, "istKpi"), /Tamamlanan görev\s*4/, "90 günde eski biten de sayılır");
  assert.equal(belge.querySelector('[data-ist-donem="90"]').getAttribute("aria-pressed"), "true");
  assert.equal(w.localStorage.getItem("ayvex-ist-donem"), "90");
});

test("istatistikler: menüde iki modda da var; görev adları HTML olarak çalışmaz", () => {
  const { js, belge } = kur();
  assert.ok(belge.querySelector('.side-nav [data-view="istatistik"]'));
  assert.ok(!belge.querySelector('.side-nav [data-view="istatistik"]').classList.contains("menu-ogrenci"));
  js(`S.pomo.bind = null; S.tasks.push({ id: "x", t: "<img src=x id=kotu>", done: false, p: "mid" });
      S.pomo.oturumlar.push({ z: new Date().toISOString(), dk: 25, tip: "gorev", id: "x" }); ciz();`);
  assert.equal(belge.querySelector("#v-istatistik #kotu"), null);
});

test("Pomodoro turu bitince tur kaydı eklenir (bağlı ders ile); veri onarma bozuk kayıtları atar", () => {
  const { js } = uygulamaYukle();
  js(`S.dersler = [{ id: "d1", ad: "Fizik", kod: "", hoca: "", sinif: "", gun: "1", renk: "blue", bas: "09:00", bit: "09:50", notlar: "" }];
      S.pomo.oturumlar = []; S.pomo.bind = { tip: "ders", id: "d1" }; pomo.toplam = 50 * 60; pomoKaydet("focus");
      S.pomo.bind = null; pomo.toplam = 25 * 60; pomoKaydet("focus");`);
  const o = JSON.parse(js(`JSON.stringify(S.pomo.oturumlar.map(o => [o.dk, o.tip || "", o.id || ""]))`));
  assert.deepEqual(o, [[50, "ders", "d1"], [25, "", ""]]);
  const v = JSON.parse(js(`JSON.stringify(veriOnar({ mode: "student", name: "X", events: {}, pomo: { stats: {}, oturumlar: [
    { z: "2026-12-01T10:00:00.000Z", dk: 25, tip: "ders", id: "d1" }, { z: "bozuk", dk: 25 }, { z: "2026-12-01T11:00:00.000Z", dk: "x" },
    { z: "2026-12-01T12:00:00.000Z", dk: 25, tip: "kotu", id: "a\\" b" }, null ] } }, "student", "X").pomo.oturumlar)`));
  assert.deepEqual(v, [{ z: "2026-12-01T10:00:00.000Z", dk: 25, tip: "ders", id: "d1" }, { z: "2026-12-01T12:00:00.000Z", dk: 25 }]);
});
