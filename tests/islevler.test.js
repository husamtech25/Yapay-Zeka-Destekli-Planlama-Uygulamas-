// Uygulama işlevlerinin testleri: uygulama jsdom içinde yerel bir test hesabıyla açılır.
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

test("uygulama hatasız açılıyor ve ana ekran çiziliyor", () => {
  const { js, belge, hatalar } = uygulamaYukle();
  assert.equal(js("typeof S"), "object");
  assert.ok(belge.getElementById("bugunStatlar").children.length >= 4, "Bugün kartındaki sayılar çizilmedi");
  assert.deepEqual(hatalar, []);
});

test("İş modunda da uygulama hatasız açılıyor", () => {
  const { js, hatalar } = uygulamaYukle({ mod: "work" });
  assert.equal(js("S.mode"), "work");
  assert.deepEqual(hatalar, []);
});

test("tekrarlayan görev tarihleri: günlük, haftalık, aylık (ayın günü korunur)", () => {
  const { js } = uygulamaYukle();
  assert.equal(js(`tekrarIleri("2026-03-10", "gunluk")`), "2026-03-11");
  assert.equal(js(`tekrarIleri("2026-12-28", "haftalik")`), "2027-01-04");
  assert.equal(js(`tekrarIleri("2026-01-31", "aylik", 31)`), "2026-02-28");
  assert.equal(js(`tekrarIleri("2026-02-28", "aylik", 31)`), "2026-03-31");
  assert.equal(js(`tekrarIleri("2024-01-31", "aylik", 31)`), "2024-02-29"); // artık yıl
});

test("tekrarlayan görev tamamlanınca sıradaki eklenir, geri alınınca silinir", () => {
  const { js, gunEkle } = uygulamaYukle();
  js(`S.tasks.push({ id: "r1", t: "Haftalık rapor", done: false, doing: false, p: "mid", son: "${gunEkle(-10)}", tekrar: "haftalik",
       alt: [{ id: "a", t: "Veri topla", done: true }] }); gorevTamamla(S.tasks.find(t => t.id === "r1"), true);`);
  const kopya = JSON.parse(js(`JSON.stringify(S.tasks.find(t => t.id === S.tasks.find(x => x.id === "r1").sonraki))`));
  assert.ok(kopya.son >= js("todayKey"), "Sıradaki tarih geçmişte olmamalı");
  assert.equal(kopya.tekrar, "haftalik");
  assert.deepEqual(kopya.alt.map(a => [a.t, a.done]), [["Veri topla", false]], "Alt görevler işaretsiz taşınmalı");
  js(`gorevTamamla(S.tasks.find(t => t.id === "r1"), false)`);
  assert.equal(js(`S.tasks.filter(t => t.t === "Haftalık rapor").length`), 1);
});

test("not hesaplayıcı: ders notu ve harf notu", () => {
  const { js } = uygulamaYukle();
  js(`S.vizeOrani = 40`);
  assert.equal(js(`nhDersNotu({ vize: 70, final: 90 })`), 82);
  assert.equal(js(`nhDersNotu({ vize: "", final: 50 })`), 30);
  assert.equal(js(`nhDersNotu({ vize: 80, final: "" })`), null, "Final yoksa not belli değil");
  const harf = n => js(`nhHarf(${n})[1]`);
  assert.equal(harf(90), "AA"); assert.equal(harf(89), "BA"); assert.equal(harf(80), "BB");
  assert.equal(harf(65), "CC"); assert.equal(harf(50), "DD"); assert.equal(harf(40), "FD"); assert.equal(harf(39), "FF");
});

test("takvim dosyası (.ics) geçerli ve satırlar 75 baytı aşmıyor", () => {
  const { js, gunEkle } = uygulamaYukle();
  js(`S.sinavlar.push({ id: "s1", ad: "Kimya; Final, bölüm 1", tur: "Final", tarih: "${gunEkle(5)}", saat: "10:00", yer: "B-201", notlar: "" });
      S.tasks.push({ id: "t1", t: "Tarihli iş", done: false, p: "mid", son: "${gunEkle(2)}" });
      S.dersler.push({ id: "d1", ad: "Matematik", kod: "MAT101", hoca: "", sinif: "A-1", gun: "1", renk: "blue", bas: "09:00", bit: "10:50", notlar: "" });
      S.tasks.push({ id: "t2", t: "${"Çok uzun görev adı ".repeat(12)}", done: false, p: "mid", son: "${gunEkle(3)}" });`);
  const { metin, sayi } = JSON.parse(js(`JSON.stringify(takvimDosyasi())`));
  assert.equal(sayi, 4);
  assert.ok(metin.startsWith("BEGIN:VCALENDAR\r\n") && metin.trimEnd().endsWith("END:VCALENDAR"));
  assert.ok(metin.includes("Kimya\\; Final\\, bölüm 1"), "Özel karakterler kaçırılmalı");
  assert.ok(/RRULE:FREQ=WEEKLY;BYDAY=MO/.test(metin), "Ders haftalık tekrarlanmalı");
  assert.ok(metin.includes("SUMMARY:📌 Tarihli iş"));
  const uzun = metin.split("\r\n").filter(s => Buffer.byteLength(s, "utf8") > 75);
  assert.deepEqual(uzun, []);
});

test("seri: ardışık aktif günler sayılır, bugün boşsa dünden başlar", () => {
  const { js, gunEkle } = uygulamaYukle();
  js(`[1, 2, 3].forEach(n => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(12);
        S.tasks.push({ id: "b" + n, t: "Bitti " + n, done: true, p: "mid", bitis: d.toISOString() }); });`);
  let s = JSON.parse(js("JSON.stringify(seriHesapla())"));
  assert.equal(s.seri, 3); assert.equal(s.bugunAktif, false);
  js(`S.pomo.stats[todayKey] = { sayi: 1, dk: 25 }`);
  s = JSON.parse(js("JSON.stringify(seriHesapla())"));
  assert.equal(s.seri, 4); assert.equal(s.bugunAktif, true);
  assert.ok(gunEkle(0));
});

test("Akış toplantının gerçek süresini kullanır ve yalnızca saati olan kaydı ayırır", () => {
  const { js, belge } = uygulamaYukle();
  js(`S.mode = "work";
    S.toplantilar = [{ tarih: todayKey, saat: "09:00", sure: 20, baslik: "Ekip" }];
    S.events[todayKey] = [{time:"09:05", t:"Ara", type:"event"}];
    bugunCiz(); akisSaatGuncelle(new Date(2026, 0, 1, 9, 4))`);
  const toplanti = belge.querySelector("#bugunAkis .tur-toplanti");
  const etkinlik = belge.querySelector("#bugunAkis .tur-etkinlik");
  assert.ok(toplanti.classList.contains("su-an"));
  assert.ok(etkinlik.querySelector(".ba-etiket").hidden);
  js("akisSaatGuncelle(new Date(2026, 0, 1, 9, 20))");
  assert.ok(toplanti.classList.contains("gecti"));
  assert.match(toplanti.textContent, /Bitti/);
  assert.match(etkinlik.textContent, /Saati geçti/);
});

test("Filiz sadece bugünkü tamamlamalarla büyür ve görev geri alınırsa küçülür", () => {
  const { js, belge } = uygulamaYukle();
  js(`S.tasks = [{id:"dun",done:true,bitis:"2020-01-01T12:00:00Z"}]; bugunCiz()`);
  const filiz = belge.getElementById("filiz");
  assert.equal(filiz.dataset.adim, "0");
  filiz.click();
  assert.equal(filiz.getAttribute("aria-expanded"), "true");
  for (let i = 1; i <= 4; i++) {
    js(`S.tasks.push({id:"g${i}",done:true,bitis:new Date().toISOString()}); bugunCiz()`);
    assert.equal(filiz.dataset.adim, String(Math.min(i, 3)));
  }
  assert.match(belge.getElementById("filizNot").textContent, /çiçek açtım/);
  js("S.tasks.slice(-2).forEach(t => gorevTamamla(t,false)); bugunCiz()");
  assert.equal(filiz.dataset.adim, "2");
  filiz.click();
  assert.ok(belge.getElementById("filizNot").hidden);
});

test("Bugün tamamlanan görev akışta kalır ve tekrar açılabilir", () => {
  const { js, belge } = uygulamaYukle();
  js('S.tasks = [{ id:"g", t:"Oku", son:todayKey, done:false }]; bugunCiz()');
  const kutu = () => belge.querySelector("#bugunAkis .tur-gorev input");
  kutu().click();
  assert.ok(kutu().checked);
  assert.match(belge.querySelector("#bugunAkis .tamam").textContent, /Tamamlandı/);
  kutu().click();
  assert.equal(js("S.tasks[0].done"), false);
  assert.equal(belge.querySelector("#bugunAkis .tamam"), null);
});

test("bugünün akışı: saatliler saat sırasıyla önce, gecikmiş görevler sonra", () => {
  const { js, gunEkle } = uygulamaYukle();
  js(`S.dersler.push({ id: "x1", ad: "Fizik", gun: String(bugunGunNo), bas: "13:00", bit: "14:00", renk: "blue" },
                     { id: "x2", ad: "Matematik", gun: String(bugunGunNo), bas: "09:00", bit: "10:00", renk: "blue" });
      S.tasks.push({ id: "g1", t: "Gecikmiş iş", done: false, p: "mid", son: "${gunEkle(-2)}" },
                   { id: "g2", t: "Yarınki iş", done: false, p: "mid", son: "${gunEkle(1)}" });`);
  const akis = JSON.parse(js(`JSON.stringify(bugunAkisi().map(o => o.baslik))`));
  assert.deepEqual(akis, ["Matematik", "Fizik", "Gecikmiş iş"]);
});

test("son tarih rozeti: gecikti / bugün / yarın / ileri tarih", () => {
  const { js, gunEkle } = uygulamaYukle();
  const rozet = son => js(`gorevSonEtiketi({ son: "${son}", done: false })`);
  assert.match(rozet(gunEkle(-1)), /gecikti/);
  assert.match(rozet(gunEkle(0)), /Son gün: bugün/);
  assert.match(rozet(gunEkle(1)), /Son gün: yarın/);
  assert.match(rozet(gunEkle(10)), /Son: /);
});

test("veri onarma: bozuk alanlar temizlenir", () => {
  const { js } = uygulamaYukle();
  const v = JSON.parse(js(`JSON.stringify(veriOnar({
    mode: "student", events: {}, tasks: [{ t: "a", son: "yanlış", tekrar: "her saniye", alt: "x", odakDk: -5 }, null],
    notHesap: [{ ad: 5, kredi: 99, vize: 150, final: "abc" }],
    yksKonu: { "tyt|Matematik|Kümeler": "bitti", "tyt|Matematik|Mantık": "uydurma" }, yksAlan: "yok"
  }, "student", "Test"))`));
  assert.equal(v.tasks.length, 1);
  assert.equal(v.tasks[0].son, ""); assert.equal(v.tasks[0].tekrar, "");
  assert.deepEqual(v.tasks[0].alt, []); assert.equal(v.tasks[0].odakDk, undefined);
  assert.deepEqual(v.notHesap[0], { ad: "5", kredi: 30, vize: 100, final: "", id: v.notHesap[0].id });
  assert.deepEqual(v.yksKonu, { "tyt|Matematik|Kümeler": "bitti" });
  assert.equal(v.yksAlan, "say");
});

test("YKS konu takibi: ilerleme ve alan filtresi", () => {
  const { js } = uygulamaYukle();
  js(`S.yksKonu = { "tyt|Matematik|Kümeler": "bitti", "tyt|Matematik|Mantık": "tekrar", "tyt|Matematik|Problemler": "calisiyor" }`);
  const i = JSON.parse(js(`JSON.stringify(ykIlerleme("tyt", "Matematik"))`));
  assert.deepEqual({ bitti: i.bitti, tekrar: i.tekrar, calisiyor: i.calisiyor }, { bitti: 1, tekrar: 1, calisiyor: 1 });
  js(`S.yksAlan = "soz"`);
  assert.deepEqual(JSON.parse(js(`JSON.stringify(ykDersler("ayt"))`)), ["Edebiyat", "Tarih", "Coğrafya", "Felsefe Grubu"]);
});

test("görev formu: boş ad eklenmez, dolu ad eklenir", () => {
  const { js, belge } = uygulamaYukle();
  const form = [...belge.querySelectorAll('form[data-form="task-quick"]')][1];
  const once = js("S.tasks.length");
  form.querySelector("[name=t]").value = "   ";
  form.dispatchEvent(new belge.defaultView.Event("submit", { cancelable: true, bubbles: true }));
  assert.equal(js("S.tasks.length"), once, "Sadece boşluktan oluşan görev eklenmemeli");
  form.querySelector("[name=t]").value = "Yeni görev ğüşıöç";
  form.querySelector("[name=son]").value = "2030-01-01";
  form.dispatchEvent(new belge.defaultView.Event("submit", { cancelable: true, bubbles: true }));
  assert.equal(js("S.tasks.length"), once + 1);
  assert.equal(js("S.tasks[S.tasks.length - 1].t"), "Yeni görev ğüşıöç");
  assert.equal(js("S.tasks[S.tasks.length - 1].son"), "2030-01-01");
});

test("güvenlik: tırnak içeren kimlikler veri onarmada yenisiyle değiştirilir", () => {
  const { js } = uygulamaYukle();
  const v = JSON.parse(js(`JSON.stringify(veriOnar({
    mode: "student", events: { "2030-01-01": [{ id: 'x" onmouseover="alert(1)', t: "e", time: "10:00", type: "Etkinlik" }] },
    tasks: [{ id: 'k"><img src=x onerror=alert(1)>', t: "a", proje: 'p"x', alt: [{ id: '"', t: "s" }] }],
    projeler: [{ id: "temiz_id-1", ad: "P" }]
  }, "student", "Test"))`));
  const guvenli = id => /^[A-Za-z0-9_-]+$/.test(id);
  assert.ok(guvenli(v.tasks[0].id)); assert.ok(guvenli(v.tasks[0].alt[0].id)); assert.ok(guvenli(v.events["2030-01-01"][0].id));
  assert.equal(v.tasks[0].proje, "");
  assert.equal(v.projeler[0].id, "temiz_id-1", "Geçerli kimlik değişmemeli");
});

test("bugünün akışı: saatler dakikaya göre, gecikmiş görevler en eskiden sıralanır", () => {
  const { js, gunEkle } = uygulamaYukle();
  js(`S.events[todayKey] = [{ id: "e1", t: "Onda", time: "10:00", type: "Etkinlik" }, { id: "e2", t: "Dokuzda", time: "9:00", type: "Etkinlik" }];
      S.tasks.push({ id: "y1", t: "Yeni gecikme", done: false, p: "mid", son: "${gunEkle(-1)}" },
                   { id: "y2", t: "Eski gecikme", done: false, p: "mid", son: "${gunEkle(-20)}" });`);
  assert.deepEqual(JSON.parse(js(`JSON.stringify(bugunAkisi().map(o => o.baslik))`)), ["Dokuzda", "Onda", "Eski gecikme", "Yeni gecikme"]);
});

test("Pomodoro: turun gerçek süresi kaydedilir ve göreve yazılır", () => {
  const { js } = uygulamaYukle();
  js(`S.tasks.push({ id: "pg", t: "Odak görevi", done: false, p: "mid" }); S.pomo.bind = { tip: "gorev", id: "pg" };
      S.pomo.focus = 25; pomo.toplam = 50 * 60; pomoKaydet("focus");`);
  assert.equal(js(`S.tasks.find(t => t.id === "pg").odakDk`), 50, "Ayardaki 25 değil, turun 50 dakikası yazılmalı");
  assert.equal(js(`S.pomo.stats[tarihKey(new Date())].dk`), 50);
});

test("hızlı etkinlik: seçilen tarihe ve 'Etkinlik' türüyle eklenir", () => {
  const { js, belge, gunEkle } = uygulamaYukle();
  const w = belge.defaultView;
  belge.querySelector('#hizliMenu [data-open="dlgEvent"]').dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  const f = belge.querySelector("#dlgEvent form");
  const alan = ad => f.querySelector(`[name="${ad}"]`);
  assert.ok(alan("gun"), "Etkinlik penceresinde tarih alanı olmalı");
  assert.equal(alan("gun").value, js("todayKey"), "Hızlı eklemeden açılınca tarih bugün olmalı");
  assert.equal(alan("type").value, "Etkinlik");
  alan("t").value = "Konser"; alan("time").value = "20:00"; alan("gun").value = gunEkle(3);
  f.dispatchEvent(new w.Event("submit", { cancelable: true, bubbles: true }));
  assert.equal(js(`(S.events["${gunEkle(3)}"] || []).map(e => e.t + "/" + e.type).join()`), "Konser/Etkinlik");
});
