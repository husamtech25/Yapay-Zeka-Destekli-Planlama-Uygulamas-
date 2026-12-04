// Pomodoro'da ders seçilince odak süresi o dersin süresi olur.
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

const tikla = (w, el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
const ders = (id, bas, bit, ad = "Fizik") => ({ id, ad, kod: "", hoca: "", sinif: "", gun: "1", renk: "blue", bas, bit, notlar: "" });

function kur() {
  const app = uygulamaYukle();
  const { js } = app;
  js(`S.dersler = ${JSON.stringify([ders("d50", "09:00", "09:50"), ders("d110", "13:30", "15:20", "Kimya"), ders("d3", "10:00", "10:03", "Kısa")])};
      S.pomo.focus = 25; S.pomo.bind = null; pomoModDegistir("focus"); ciz();`);
  const sec = id => {
    tikla(app.w, app.belge.querySelector(".pomo-bind-btn"));
    const sekme = app.belge.querySelector('.pomo-bind-tab[data-bind-tab="ders"]');
    if (sekme) tikla(app.w, sekme);
    tikla(app.w, app.belge.querySelector(`[data-pomo-bind="ders"][data-id="${id}"]`));
  };
  return { ...app, sec };
}

test("ders seçilince odak süresi dersin süresi olur, seçim kaldırılınca ayara döner", () => {
  const { js, belge, w, sec } = kur();
  assert.equal(js("pomo.toplam"), 25 * 60);
  tikla(w, belge.querySelector(".pomo-bind-btn"));
  const liste = belge.getElementById("pomoBindList");
  const dersSekme = belge.querySelector('.pomo-bind-tab[data-bind-tab="ders"]');
  if (dersSekme) tikla(w, dersSekme);
  assert.match(liste.textContent, /09:00–09:50 · 50 dk/, "Listede dersin süresi görünür");
  belge.getElementById("dlgPomoBind").close();
  sec("d50");
  assert.equal(js("pomo.toplam"), 50 * 60);
  assert.equal(js("pomo.kalan"), 50 * 60);
  assert.match(belge.getElementById("pomoBindLabel").textContent, /Fizik · 50 dk/);
  sec("d110");
  assert.equal(js("pomo.toplam"), 110 * 60);
  tikla(w, belge.querySelector(".pomo-bind-btn"));
  tikla(w, belge.getElementById("pomoBindFree"));
  assert.equal(js("pomo.toplam"), 25 * 60, "Seçim kalkınca ayardaki süre");
});

test("molada ders seçilirse odağa geçer; çok kısa (hatalı) derste ayardaki süre kullanılır", () => {
  const { js, sec } = kur();
  js(`pomoModDegistir("short")`);
  sec("d50");
  assert.equal(js("pomo.mod"), "focus");
  assert.equal(js("pomo.toplam"), 50 * 60);
  sec("d3");
  assert.equal(js("pomo.toplam"), 25 * 60, "3 dakikalık ders: ayardaki 25 dk");
});

test("sayaç çalışırken ders seçimi süreyi değiştirmez; sonraki odak turunda uygulanır", () => {
  const { js, belge, sec } = kur();
  js(`pomoBaslat()`);
  const once = js("pomo.toplam");
  sec("d110");
  assert.equal(js("pomo.toplam"), once, "Çalışan tur bozulmaz");
  assert.match(belge.getElementById("toastMetin").textContent, /bir sonraki odak turunda/);
  js(`pomoDurdur(); pomoModDegistir("focus")`);
  assert.equal(js("pomo.toplam"), 110 * 60);
});
