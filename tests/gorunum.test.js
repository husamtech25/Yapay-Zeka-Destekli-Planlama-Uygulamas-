const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

for (const mod of ["student", "work"]) {
  test(mod + " takvim ve sayfa gezinmesi kayıt planlamaz, kapalı listeleri çizmez", () => {
    const { js, w, belge, hatalar } = uygulamaYukle({ mod });
    js('let kayitSayisi = 0; kaydet = () => kayitSayisi++');
    const izleyici = new w.MutationObserver(() => {});
    izleyici.observe(belge.body, { childList: true, subtree: true });
    const baslik = belge.getElementById("calTitle").textContent;
    belge.getElementById("next").click();
    assert.notEqual(belge.getElementById("calTitle").textContent, baslik);
    assert.equal(izleyici.takeRecords().filter(r => r.target.closest(".view")).length, 0);
    belge.querySelector("#calendar button").click();
    assert.equal(js("aktifView"), "cal");
    assert.equal(belge.getElementById("bigTitle").textContent, belge.getElementById("calTitle").textContent);
    belge.querySelector("#bigGrid button").click();
    assert.equal(izleyici.takeRecords().filter(r => r.target.closest(".view:not(.on)")).length, 0);
    belge.querySelector('.mobile-nav-item[data-view="tasks"]').click();
    assert.equal(js("aktifView"), "tasks");
    assert.equal(js("kayitSayisi"), 0);
    assert.deepEqual(hatalar, []);
  });
}

test("görev değişikliği kaydedilir, Kanban ana sayfaya dönüldüğünde yenilenir", () => {
  const { js, belge } = uygulamaYukle();
  js('S.tasks = [{id:"g", t:"Oku", done:false, p:"mid"}]; ciz(); goView("tasks");');
  const kart = belge.querySelector('#kanbanTodo [data-kanban-id="g"]');
  assert.ok(kart);
  js("let kayitSayisi = 0; kaydet = () => kayitSayisi++");
  belge.querySelector('#tasksListFull [data-act="task-toggle"]').click();
  assert.equal(js("S.tasks[0].done"), true);
  assert.equal(js("kayitSayisi"), 1);
  assert.ok(kart.isConnected);
  js('goView("home")');
  assert.ok(belge.querySelector('#kanbanDone [data-kanban-id="g"]'));
});

test("proje özeti ve paylaşımı diğer projelerin kayıtlarını içermez", () => {
  const { js } = uygulamaYukle({ mod: "work" });
  js(`S.projeler = [{ id:"a", ad:"Alfa" }, { id:"b", ad:"Beta" }];
    S.tasks = [{proje:"a", t:"A", done:true}, {proje:"b", t:"B"}];
    S.sprintIsleri = [{proje:"a", baslik:"Eski", puan:2, durum:"done", arsiv:true},
      {proje:"a", baslik:"Açık", puan:1, durum:"todo"}];
    S.toplantilar = [{proje:"b", baslik:"Gizli"}];
    goView("proje")`);
  const ozet = JSON.parse(js("projePaylasimVerisi(S.projeler[0])"));
  assert.equal(ozet.ilerleme, 75);
  assert.deepEqual(ozet.gorevler.map(t => t.t), ["A"]);
  assert.deepEqual(ozet.isler.map(t => t.baslik), ["Açık"]);
  assert.deepEqual(ozet.toplantilar, []);
});

test("3D sayaçta önce açık görevler gelir, ilk beş kaydın sırası korunur", () => {
  const { js } = uygulamaYukle();
  js('S.tasks = [true,false,true,false,false,true].map((done,i)=>({done,t:String(i)}))');
  assert.equal(js('odak3dDurumVerisi().gorevler.map(x=>x.t).join()'), "1,3,4,0,2");
  assert.equal(js('S.tasks.map(x=>x.t).join()'), "0,1,2,3,4,5");
});

test("her iki modda sayfalar gezinme sırasında güncel veriyi kayıtsız gösterir", () => {
  for (const mod of ["student", "work"]) {
    const { js, belge, hatalar } = uygulamaYukle({ mod });
    js('S = demoVeriUret(' + JSON.stringify(mod) + '); let yazma = 0; kaydet = () => yazma++');
    const sayfalar = mod === "student" ? ["ders", "ac", "ca"] : ["proje", "sprint", "toplanti"];
    for (const sayfa of [...sayfalar, "cal", "tasks", "istatistik", "home"]) {
      belge.querySelector('.side-nav [data-view="' + sayfa + '"]').click();
      assert.equal(belge.querySelector(".view.on").id, "v-" + sayfa);
      assert.equal(js("yazma"), 0);
    }
    assert.deepEqual(hatalar, []);
  }
});
