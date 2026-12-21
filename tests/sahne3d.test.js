const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { oku } = require("./yardimci");

function sahne() {
  const kareler = new Map();
  const document = new EventTarget();
  let id = 0;
  document.getElementById = ad => ad === "auth" ? null : { hidden: false };
  const ortam = vm.createContext({
    document, window: {}, performance,
    requestAnimationFrame: fn => { kareler.set(++id, fn); return id; },
    cancelAnimationFrame: no => kareler.delete(no),
  });
  vm.runInContext(oku("sahne3d.js"), ortam);
  return { ortam, kareler, document };
}

test("3D odak sekme geri geldiğinde tek çizim döngüsüyle devam eder", () => {
  const { ortam, kareler, document } = sahne();
  const dongu = ortam.odakDongusu(() => {});
  const gizle = hidden => {
    document.hidden = hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  };
  dongu(true);
  assert.equal(kareler.size, 1);
  gizle(true);
  assert.equal(kareler.size, 0);
  gizle(false);
  gizle(false);
  assert.equal(kareler.size, 1);
  dongu(false);
  gizle(true);
  gizle(false);
  assert.equal(kareler.size, 0);
});

test("yüklenirken kapatılan oda açılmaz, ikinci istek aynı kurulumu kullanır", async () => {
  const { ortam } = sahne();
  let kurulum = 0, tamamla;
  const gorunen = [];
  ortam.odakSahneKur = () => {
    kurulum++;
    return new Promise(coz => { tamamla = coz; });
  };
  const ilk = ortam.odakAc("ilk");
  ortam.odakKapat();
  const son = ortam.odakAc("son");
  assert.equal(kurulum, 1);
  tamamla({ goster: ad => gorunen.push(ad) });
  assert.equal(await ilk, false);
  assert.equal(await son, true);
  assert.deepEqual(gorunen, ["son"]);
});
