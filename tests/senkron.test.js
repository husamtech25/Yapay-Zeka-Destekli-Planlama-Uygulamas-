// Cihazlar arası senkronizasyon: açılışta eski yerel kopya buluttakini ezmemeli,
// sadece kayıt zamanlayıcısı kurulu diye başka cihazdan gelen veri yok sayılmamalı.
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

const gorev = (id, t) => ({ id, t, done: false, doing: false, p: "mid" });

// Bulut hesabıyla açılmış bir uygulama; Firebase yerine yazmaları kaydeden sahte bir köprü
function bulutluAc({ yerelGorevler, senkronlu = true }) {
  const app = uygulamaYukle();
  const { js, w } = app;
  js(`db.users["g:u1"] = { ad: "X", tur: "student", bulut: true, data: null }; db.aktif = "g:u1"; basla();
      S.tasks = ${JSON.stringify(yerelGorevler)}; db.users["g:u1"].data = S;
      ${senkronlu ? `db.users["g:u1"].senkronOzet = metinOzeti(JSON.stringify(S));` : ""}
      sonBulutVerisi = null; clearTimeout(bulutZamani); bulutZamani = null;`);
  const yazilan = [];
  w.AYVEX_BULUT = { kaydet: (uid, o) => yazilan.push(JSON.parse(o.veri).tasks.map(t => t.id)), dinle: () => {}, bekleyenleriGonder: async () => true };
  const uzakGonder = gorevler => {
    const uzak = JSON.parse(js(`JSON.stringify(S)`));
    uzak.tasks = gorevler;
    js(`window.AYVEX.uzakVeriGeldi(${JSON.stringify(JSON.stringify(uzak))})`);
  };
  const gorevler = () => JSON.parse(js(`JSON.stringify(S.tasks.map(t => t.id))`));
  return { ...app, yazilan, uzakGonder, gorevler };
}

test("açılış: yerelde değişiklik yokken buluttaki (telefonda eklenen) görev gelir ve ezilmez", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "PC görevi")] });
  js(`window.AYVEX.authDegisti({ uid: "u1" })`); // açılışta kayıt zamanlayıcısı kurulur
  uzakGonder([gorev("A", "PC görevi"), gorev("B", "Telefon görevi")]);
  assert.deepEqual(gorevler(), ["A", "B"], "Telefondan eklenen görev bilgisayarda görünmeli");
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [], "Eski yerel kopya buluta yazılmamalı");
});

test("açılış: buluttan veri gelmeden zamanlayıcı dolarsa eski kopya yazılmaz", () => {
  const { js, yazilan } = bulutluAc({ yerelGorevler: [gorev("A", "PC")] });
  js(`window.AYVEX.authDegisti({ uid: "u1" }); ciz(); bulutKaydetHemen();`);
  assert.deepEqual(yazilan, []);
});

test("açılış: çevrimdışıyken yapılmış yerel değişiklik bulut okunana kadar bekler, sonra birleşip gönderilir", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "PC")] });
  js(`S.tasks.push(${JSON.stringify(gorev("C", "Çevrimdışı eklenen"))}); window.AYVEX.authDegisti({ uid: "u1" }); bulutKaydetHemen();`);
  assert.deepEqual(yazilan, [], "Buluttaki durum bilinmeden yazılmaz");
  assert.match(js(`(bulutDurumCiz(), $("bulutDurum").textContent)`), /eşitleniyor/);
  uzakGonder([gorev("A", "PC"), gorev("T", "Telefondan")]);
  assert.deepEqual(gorevler(), ["A", "T", "C"], "Telefondaki de, çevrimdışı eklenen de korunur");
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [["A", "T", "C"]]);
});

test("açılış: buluttan ilk veri gelmeden telefonda eklenen görev kaybolmaz", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A")] });
  js(`window.AYVEX.authDegisti({ uid: "u1" }); S.tasks.push(${JSON.stringify(gorev("Y", "Hemen eklenen"))}); kaydet(); bulutKaydetHemen();`);
  assert.deepEqual(yazilan, []);
  uzakGonder([gorev("A", "A"), gorev("B", "Diğer cihazdan")]);
  assert.deepEqual(gorevler(), ["A", "B", "Y"]);
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [["A", "B", "Y"]]);
  assert.match(js(`(bulutDurumCiz(), $("bulutDurum").textContent)`), /kaydedildi|kaydediliyor/);
});

test("açık uygulama: sadece ekran çizildi diye (gerçek değişiklik yok) gelen veri yok sayılmaz", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A")] });
  uzakGonder([gorev("A", "A"), gorev("B", "B")]);
  assert.deepEqual(gorevler(), ["A", "B"]);
  js(`ciz(); kaydet();`);
  uzakGonder([gorev("A", "A"), gorev("B", "B"), gorev("D", "D")]);
  assert.deepEqual(gorevler(), ["A", "B", "D"], "İkinci telefon görevi de gelmeli");
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [], "Aynı veriyi geri yazmaya gerek yok");
});

test("açık uygulama: iki cihazın eklediği farklı görevler korunur", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A")] });
  uzakGonder([gorev("A", "A")]);
  js(`S.tasks.push(${JSON.stringify(gorev("P", "PC'de yeni"))}); kaydet();`);
  uzakGonder([gorev("A", "A"), gorev("T", "Telefonda yeni")]);
  assert.deepEqual(gorevler(), ["A", "T", "P"]);
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [["A", "T", "P"]]);
});

test("eski sürümden kalan hesap (senkron özeti yok): açılışta eski kopya yazılmaz, bulut beklenir", () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A")], senkronlu: false });
  js(`window.AYVEX.authDegisti({ uid: "u1" })`);
  uzakGonder([gorev("A", "A"), gorev("B", "B")]);
  assert.deepEqual(gorevler(), ["A", "B"]);
  js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, []);
  assert.ok(js(`!!db.users["g:u1"].senkronOzet`), "Buluttan veri gelince özet saklanır");
});

test("eski sürümden kalan hesap: ilk senkronda bulutta olmayan yerel görevler kaybolmaz, buluta gönderilir", async () => {
  const { js, yazilan, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [gorev("A", "A"), gorev("X", "Telefonda kalan")], senkronlu: false });
  js(`window.AYVEX.authDegisti({ uid: "u1" })`);
  uzakGonder([gorev("A", "A"), gorev("B", "Bilgisayardan")]);
  assert.deepEqual(gorevler(), ["A", "B", "X"], "Bulut + bulutta olmayan yerel görev");
  await js(`bulutKaydetHemen()`);
  assert.deepEqual(yazilan, [["A", "B", "X"]], "Birleşmiş hali buluta gider");
  // İkinci senkron artık normal: bulut geçerli, birleştirme yok
  uzakGonder([gorev("A", "A")]);
  assert.deepEqual(gorevler(), ["A"]);
});

test("yeniden açılışta çevrimdışı düzenleme, silme ve uzak ekleme korunur", () => {
  const { js, uzakGonder, gorevler } = bulutluAc({ yerelGorevler: [] });
  uzakGonder([gorev("A","eski"), gorev("B","sil")]);
  js('S.tasks[0].t="yeni"; S.tasks.pop(); dbYaz(); sonBulutVerisi=null;');
  uzakGonder([gorev("A","eski"), gorev("B","sil"), gorev("C","telefon")]);
  assert.deepEqual(gorevler(), ["A","C"]);
  assert.equal(js("S.tasks[0].t"), "yeni");
});

test("onay beklerken kayıt başarılı görünmez, ret sonrası tekrar gönderilebilir", async () => {
  const { js, w, uzakGonder } = bulutluAc({ yerelGorevler: [] });
  uzakGonder([gorev("A","eski")]);
  let reddet;
  w.AYVEX_BULUT.kaydet = () => new Promise((_, reject) => { reddet = reject; });
  const islem = js('S.tasks[0].t="yeni"; bulutKaydetHemen()');
  assert.match(js('$("bulutDurum").textContent'), /kaydediliyor/);
  reddet(new Error("ret"));
  await islem;
  assert.ok(js("yerelDegisiklikVar()"));
  assert.match(js('$("bulutDurum").textContent'), /kaydedilemedi/);
  w.AYVEX_BULUT.kaydet = async () => true;
  await js("bulutKaydetHemen()");
  assert.equal(js("yerelDegisiklikVar()"), false);
});

test("duraklatılmış Pomodoro uzak görev gelince sıfırlanmaz", () => {
  const { js, uzakGonder } = bulutluAc({ yerelGorevler: [] });
  js("pomo.kalan=420");
  uzakGonder([gorev("A","telefon")]);
  assert.equal(js("pomo.kalan"), 420);
});

test("yerel depolama hatası kullanıcıya gösterilir", () => {
  const { js } = uygulamaYukle();
  js('Storage.prototype.setItem=()=>{throw Error("kota")}; dbYaz()');
  assert.match(js('$("toastMetin").textContent'), /cihaza kaydedilemedi/);
});

test("paylaşım silinemezse proje korunur, başarılı silmeyi geri almak bağlantıyı açmaz", async () => {
  const { js, w } = bulutluAc({ yerelGorevler: [] });
  js('S.projeler=[{id:"P",ad:"Proje",paylasimId:"link"}]');
  w.AYVEX_BULUT.paylasimSil = async () => { throw Error("ret"); };
  await js('kayitSilGeriAl("projeler","P")');
  assert.equal(js("S.projeler.length"), 1);
  let silinen;
  w.AYVEX_BULUT.paylasimSil = async id => { silinen=id; };
  await js('kayitSilGeriAl("projeler","P")');
  assert.equal(silinen,"link");
  assert.equal(js("S.projeler.length"), 0);
  assert.equal(js("geriAlVerisi.yedek.kayit.paylasimId"), undefined);
});

test("işlem çakışmasında aynı görevin farklı alanları korunur ve yeni tabanla gönderilir", async () => {
  const { js, w, uzakGonder } = bulutluAc({ yerelGorevler: [] });
  uzakGonder([gorev("A","ilk")]);
  const uzak = JSON.parse(js("JSON.stringify(S)"));
  uzak.tasks[0].p = "high";
  const cakisma = JSON.stringify(uzak);
  w.AYVEX_BULUT.kaydet = async () => ({ cakisma });
  await js('S.tasks[0].t="yerel"; bulutKaydetHemen()');
  assert.equal(js('S.tasks[0].p'), "high");
  assert.equal(js('S.tasks[0].t'), "yerel");
  let yazilan;
  w.AYVEX_BULUT.kaydet = async (_, o) => { yazilan = o; };
  await js('bulutKaydetHemen()');
  assert.equal(yazilan.beklenen, cakisma);
  assert.equal(JSON.parse(yazilan.veri).tasks[0].t, "yerel");
  assert.equal(js('yerelDegisiklikVar()'), false);
});

test("kayıt sürerken yapılan ikinci düzenleme ilk onayla kaydedilmiş sayılmaz", async () => {
  const { js, w, uzakGonder } = bulutluAc({ yerelGorevler: [] });
  uzakGonder([gorev("A","ilk")]);
  let onay;
  w.AYVEX_BULUT.kaydet = () => new Promise(coz => { onay = coz; });
  const islem = js('S.tasks[0].t="ikinci"; bulutKaydetHemen()');
  js('S.tasks[0].t="son"; kaydet()');
  onay();
  await islem;
  assert.ok(js('yerelDegisiklikVar()'));
  assert.equal(js('db.users[db.aktif].senkronTaban.tasks[0].t'), "ikinci");
  assert.equal(js('S.tasks[0].t'), "son");
});

test("kayıt reddedilince çıkış iptali yerel veriyi korur", async () => {
  const { js, w, uzakGonder } = bulutluAc({ yerelGorevler: [] });
  uzakGonder([gorev("A","ilk")]);
  w.AYVEX_BULUT.kaydet = async () => { throw Error("ret"); };
  await js('let soruldu=false; onayIste=async()=>{soruldu=true; return false}; S.tasks[0].t="son"; cikis()');
  assert.ok(js("soruldu"));
  assert.equal(js("S.tasks[0].t"), "son");
});

test("yedek yükleme bağlantı kapatma iptaline uyar ve eski bağlantıyı canlandırmaz", async () => {
  const { js, w } = bulutluAc({ yerelGorevler: [] });
  js('S.projeler=[{id:"P",ad:"Proje",paylasimId:"aktif"}]; const kopya=JSON.parse(JSON.stringify(S)); kopya.projeler[0].paylasimId="eski"');
  let silinen;
  w.AYVEX_BULUT.paylasimSil = async ids => { silinen = Array.from(ids); };
  assert.equal(await js('onayIste=async()=>false; veriyiGeriYukle(kopya)'), false);
  assert.equal(silinen, undefined);
  assert.equal(await js('onayIste=async()=>true; veriyiGeriYukle(kopya)'), true);
  assert.deepEqual(silinen, ["aktif"]);
  assert.equal(js("S.projeler[0].paylasimId"), undefined);
});

test("aynı Firestore bildirimi tekrar gelirse tekrar onarma, çizim veya kayıt yapılmaz", () => {
  const {js, uzakGonder} = bulutluAc({ yerelGorevler: [] });
  uzakGonder([gorev("A","Plan")]);
  js(`let onarim = 0, cizim = 0, planlama = 0;
      const onar = veriOnar;
      veriOnar = (...a) => { onarim++; return onar(...a); };
      ciz = () => cizim++;
      bulutKaydetPlanla = () => planlama++;
      window.AYVEX.uzakVeriGeldi(sunucuMetni);`);
  assert.equal(js("onarim + cizim + planlama"), 0);
});
