// Üst çubuktaki genel arama: kutunun altında tüm uygulamadan sonuçlar, seçince ilgili yer açılır.
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

function kur(mod = "student") {
  const app = uygulamaYukle({ mod });
  const { js, belge, w, gunEkle } = app;
  js(`S.tasks = [{ id: "t1", t: "Fizik ödevini bitir", done: false, p: "mid", son: "${gunEkle(2)}" }, { id: "t2", t: "Market", done: false, p: "mid" }];
      S.dersler = [{ id: "d1", ad: "Fizik", kod: "FIZ101", hoca: "Dr. Ayşe", sinif: "Lab-2", gun: "1", renk: "blue", bas: "09:00", bit: "10:00", notlar: "" }];
      S.sinavlar = [{ id: "s1", ad: "Fizik Vize", tur: "Vize", tarih: "${gunEkle(5)}", saat: "", yer: "", notlar: "" }];
      S.odevler = [{ id: "o1", ad: "Lab raporu", ders: "Fizik", tarih: "${gunEkle(1)}", aciklama: "", done: false }];
      S.events = { "${gunEkle(3)}": [{ id: "e1", t: "Fizik kulübü", time: "18:00", type: "Etkinlik" }] };
      goView("home"); ciz();`);
  const girdi = belge.getElementById("q");
  const yaz = m => { girdi.focus(); girdi.value = m; girdi.dispatchEvent(new w.Event("input", { bubbles: true })); };
  const tus = key => girdi.dispatchEvent(new w.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  const panel = () => belge.getElementById("aramaSonuc");
  return { ...app, girdi, yaz, tus, panel };
}

test("arama: yazınca tüm uygulamadan gruplu sonuçlar çıkar, eşleşen kısım vurgulanır", () => {
  const { yaz, panel } = kur();
  yaz("fiz");
  assert.ok(!panel().hidden);
  const basliklar = [...panel().querySelectorAll(".as-baslik")].map(b => b.textContent.trim());
  assert.deepEqual(basliklar, ["Görevler", "Dersler", "Sınavlar", "Ödevler", "Etkinlikler"]);
  assert.match(panel().textContent, /Fizik ödevini bitir/);
  assert.match(panel().textContent, /Lab raporu/, "Ödev ders adından da bulunur");
  assert.equal(panel().querySelector(".as-oge mark").textContent, "Fiz");
  assert.doesNotMatch(panel().textContent, /Market/);
  yaz("");
  assert.ok(panel().hidden, "Boşken kapanır");
});

test("arama: hoca ve sınıf adıyla da bulur; sonuç yoksa mesaj", () => {
  const { yaz, panel } = kur();
  yaz("ayşe");
  assert.match(panel().textContent, /Dersler/);
  yaz("lab-2");
  assert.match(panel().textContent, /Fizik/);
  yaz("zzz");
  assert.match(panel().querySelector(".as-bos").textContent, /"zzz" için sonuç yok/);
});

test("arama: ↓ ve Enter ile seçince ilgili pencere açılır, arama temizlenir", () => {
  const { js, belge, yaz, tus, panel, girdi } = kur();
  yaz("fizik vize");
  tus("Enter");
  assert.ok(belge.getElementById("dlgSinav").hasAttribute("open"), "Sınav düzenleme penceresi açılmalı");
  assert.equal(belge.querySelector("#dlgSinav [name=id]").value, "s1");
  assert.equal(js("aktifView"), "ac");
  assert.equal(girdi.value, "");
  assert.equal(js("q"), "", "Listeler süzülü kalmamalı");
  assert.ok(panel().hidden);
  belge.getElementById("dlgSinav").close();
  yaz("fizik");
  tus("ArrowDown"); // 2. sonuç: ders
  tus("Enter");
  assert.ok(belge.getElementById("dlgDers").hasAttribute("open"));
  assert.equal(belge.querySelector("#dlgDers [name=id]").value, "d1");
});

test("arama: etkinliğe tıklayınca takvimde o gün seçilir; göreve tıklayınca Görevler açılır", () => {
  const { js, belge, w, yaz, panel, gunEkle } = kur();
  yaz("kulüb");
  panel().querySelector(".as-oge").dispatchEvent(new w.MouseEvent("mousedown", { bubbles: true, cancelable: true }));
  assert.equal(js("aktifView"), "cal");
  assert.equal(js("sel"), gunEkle(3));
  yaz("market");
  panel().querySelector(".as-oge").dispatchEvent(new w.MouseEvent("mousedown", { bubbles: true, cancelable: true }));
  assert.equal(js("aktifView"), "tasks");
});

test("arama: iş modunda proje ve toplantılar aranır; HTML kaçışlı", () => {
  const { js, belge, w, yaz, panel, gunEkle } = kur("work");
  js(`S.projeler = [{ id: "p1", ad: "<b>Web</b> sitesi", durum: "aktif" }];
      S.toplantilar = [{ id: "m1", baslik: "Web toplantısı", tarih: "${gunEkle(1)}", saat: "10:00" }]; ciz();`);
  yaz("web");
  assert.match(panel().textContent, /Projeler/);
  assert.match(panel().textContent, /Toplantılar/);
  assert.equal(panel().querySelector(".as-oge b b"), null, "Proje adındaki HTML çalışmamalı");
  assert.match(panel().textContent, /<b>Web<\/b> sitesi/);
});
