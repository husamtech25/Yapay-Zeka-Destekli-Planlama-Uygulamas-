// Ders bağlantıları (sınav/ödev), dersi birden çok güne ekleme, geciken görevler şeridi.
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

const tikla = (w, el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
const ders = (o = {}) => ({ id: "d1", ad: "Fizik", kod: "", hoca: "", sinif: "", gun: "1", renk: "blue", bas: "09:00", bit: "10:00", notlar: "", ...o });

test("ödev/sınav formlarında ders programındaki dersler öneri olarak çıkar (tekrarsız, sıralı)", () => {
  const { js, belge } = uygulamaYukle();
  js(`S.dersler = ${JSON.stringify([ders({ id: "a", ad: "Matematik" }), ders({ id: "b", ad: "fizik" }), ders({ id: "c", ad: "Matematik", gun: "3" }), ders({ id: "d", ad: "Çevre" })])}; ciz();`);
  const secenekler = [...belge.querySelectorAll("#dersAdlari option")].map(o => o.value);
  assert.deepEqual(secenekler, ["Çevre", "fizik", "Matematik"]);
  assert.equal(belge.querySelector('#dlgOdev [name=ders]').getAttribute("list"), "dersAdlari");
  assert.equal(belge.querySelector('#dlgSinav [name=ad]').getAttribute("list"), "dersAdlari");
});

test("ders penceresi: o derse ait yaklaşan sınav ve ödevleri gösterir, başkalarını göstermez", () => {
  const { js, belge, w, gunEkle } = uygulamaYukle();
  js(`S.dersler = [${JSON.stringify(ders())}];
      S.sinavlar = [{ id: "s1", ad: "Fizik Vize", tur: "Vize", tarih: "${gunEkle(3)}" }, { id: "s2", ad: "Fizik Final", tur: "Final", tarih: "${gunEkle(-3)}" },
                    { id: "s3", ad: "Fizikokimya", tur: "Vize", tarih: "${gunEkle(2)}" }, { id: "s4", ad: "Kimya", tur: "Vize", tarih: "${gunEkle(1)}" }];
      S.odevler = [{ id: "o1", ad: "Lab raporu", ders: "fizik", tarih: "${gunEkle(1)}", done: false }, { id: "o2", ad: "Eski", ders: "Fizik", tarih: "${gunEkle(1)}", done: true }];
      ciz();`);
  tikla(w, belge.querySelector('#miniDersGrid .mdg-ders[data-id="d1"]'));
  const el = belge.getElementById("dersIliski");
  assert.ok(!el.hidden);
  const metin = el.textContent.replace(/\s+/g, " ");
  assert.match(metin, /Fizik Vize \(Vize\)/);
  assert.match(metin, /Lab raporu/);
  assert.doesNotMatch(metin, /Fizik Final|Fizikokimya|Kimya \(|Eski/, "Geçmiş, tamamlanmış ya da başka derse ait olanlar görünmemeli");
  assert.ok(belge.getElementById("dersEkGunler").hidden, "Düzenlerken ek gün seçimi gizli");
  // Yeni ders penceresinde bağlantı kutusu yok, ek gün seçimi var
  belge.getElementById("dlgDers").close();
  tikla(w, belge.querySelector('[data-open="dlgDers"]'));
  assert.ok(el.hidden);
  assert.ok(!belge.getElementById("dersEkGunler").hidden);
});

test("ders penceresinden '+ Sınav' ders adı doldurulmuş sınav penceresini açar", () => {
  const { js, belge, w } = uygulamaYukle();
  js(`S.dersler = [${JSON.stringify(ders())}]; ciz();`);
  tikla(w, belge.querySelector('#miniDersGrid .mdg-ders[data-id="d1"]'));
  tikla(w, belge.querySelector('[data-act="ders-sinav-ekle"]'));
  assert.ok(!belge.getElementById("dlgDers").hasAttribute("open"));
  assert.ok(belge.getElementById("dlgSinav").hasAttribute("open"));
  assert.equal(belge.querySelector('#dlgSinav [name=ad]').value, "Fizik ");
  assert.equal(belge.querySelector('#dlgSinav [name=id]').value, "", "Yeni sınav olmalı");
});

test("ana sayfa ders kartı: 7 gün içindeki sınav rozet olarak görünür", () => {
  const { js, belge, gunEkle } = uygulamaYukle();
  js(`S.dersler = [${JSON.stringify(ders())}, ${JSON.stringify(ders({ id: "d2", ad: "Kimya", gun: "2" }))}];
      S.sinavlar = [{ id: "s1", ad: "Fizik Vize", tur: "Vize", tarih: "${gunEkle(2)}" }, { id: "s2", ad: "Kimya Final", tur: "Final", tarih: "${gunEkle(20)}" }]; ciz();`);
  const rozet = id => belge.querySelector(`#miniDersGrid .mdg-ders[data-id="${id}"] .mdg-sinav`);
  assert.match(rozet("d1").textContent, /Vize · 2 gün kaldı/);
  assert.equal(rozet("d2"), null, "20 gün sonraki sınav rozet olmaz");
});

test("yeni ders: işaretlenen ek günlere aynı saatte kopyalanır, aynısı varsa tekrar eklenmez", () => {
  const { js, belge, w } = uygulamaYukle();
  js(`S.dersler = [${JSON.stringify(ders({ id: "x", ad: "Matematik", gun: "5", bas: "09:00", bit: "10:00" }))}]; ciz();`);
  tikla(w, belge.querySelector('[data-open="dlgDers"]'));
  const f = belge.querySelector('form[data-form="ders"]');
  const doldur = o => Object.entries(o).forEach(([k, v]) => { f.querySelector(`[name=${k}]`).value = v; });
  doldur({ ad: "Matematik", gun: "1", bas: "09:00", bit: "10:00", sinif: "A-1" });
  ["1", "3", "5"].forEach(g => { f.querySelector(`[name=ekGun][value="${g}"]`).checked = true; });
  f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  const d = JSON.parse(js(`JSON.stringify(S.dersler.map(d => [d.gun, d.ad, d.bas, d.sinif]).sort())`));
  assert.deepEqual(d, [["1", "Matematik", "09:00", "A-1"], ["3", "Matematik", "09:00", "A-1"], ["5", "Matematik", "09:00", ""]],
    "Pzt (seçilen) + Çar eklendi; Cuma'da aynısı vardı, eklenmedi");
  assert.equal(new Set(JSON.parse(js(`JSON.stringify(S.dersler.map(d => d.id))`))).size, 3, "Kimlikler farklı");
  assert.match(belge.getElementById("toastMetin").textContent, /2 güne eklendi/);
  // Düzenlerken ek günler dikkate alınmaz
  tikla(w, belge.querySelector('#miniDersGrid .mdg-ders'));
  f.querySelector('[name=ekGun][value="6"]').checked = true;
  f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  assert.equal(js("S.dersler.length"), 3);
});

test("geciken görevler şeridi: sayı, bugüne al, yarına ertele ve geri al", () => {
  const { js, belge, w, gunEkle } = uygulamaYukle();
  js(`S.tasks = [{ id: "a", t: "Rapor", done: false, p: "mid", son: "${gunEkle(-3)}" }, { id: "b", t: "Fatura", done: false, p: "mid", son: "${gunEkle(-1)}" },
                 { id: "c", t: "Biten", done: true, p: "mid", son: "${gunEkle(-5)}" }, { id: "d", t: "İleri", done: false, p: "mid", son: "${gunEkle(2)}" },
                 { id: "e", t: "Tarihsiz", done: false, p: "mid" }]; goView("home"); ciz();`);
  const serit = belge.querySelector("#v-home [data-geciken]");
  assert.ok(!serit.hidden);
  assert.match(serit.textContent.replace(/\s+/g, " "), /2 görevin gecikti: Rapor, Fatura/);
  js('goView("tasks")');
  assert.ok(belge.querySelector('#v-tasks [data-geciken] [data-act="geciken-bugun"]'), "Görevler sayfasında da var");
  assert.equal(belge.querySelector('#v-tasks [data-geciken] [data-act="geciken-goster"]'), null, "Görevler sayfasında 'Göster' yok");
  js('goView("home")');
  const son = () => JSON.parse(js(`JSON.stringify(Object.fromEntries(S.tasks.map(t => [t.id, t.son || ""])))`));
  tikla(w, serit.querySelector('[data-act="geciken-yarin"]'));
  assert.deepEqual(son(), { a: gunEkle(1), b: gunEkle(1), c: gunEkle(-5), d: gunEkle(2), e: "" });
  assert.match(belge.getElementById("toastMetin").textContent, /2 görev yarına ertelendi/);
  assert.ok(belge.querySelector("#v-home [data-geciken]").hidden, "Gecikmiş kalmadı: şerit gizlenir");
  tikla(w, belge.getElementById("toastGeriAl"));
  assert.deepEqual(son(), { a: gunEkle(-3), b: gunEkle(-1), c: gunEkle(-5), d: gunEkle(2), e: "" }, "Geri al eski tarihlere döner");
  tikla(w, belge.querySelector('#v-home [data-geciken] [data-act="geciken-bugun"]'));
  assert.equal(son().a, js("todayKey"));
  // "Göster" görevler sayfasına bekleyen filtresiyle geçer
  js(`S.tasks[0].son = "${gunEkle(-2)}"; ciz();`);
  tikla(w, belge.querySelector('#v-home [data-geciken] [data-act="geciken-goster"]'));
  assert.equal(js("aktifView"), "tasks");
  assert.equal(js("S.taskFilter"), "pending");
});
