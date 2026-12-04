// Profil resmi: doğrulama, kaydetme, gösterme, kaldırma. (Küçültme canvas istediği için tarayıcıda denenir.)
const test = require("node:test");
const assert = require("node:assert/strict");
const { uygulamaYukle, hepsiniKapat } = require("./yardimci");

test.afterEach(hepsiniKapat);

const tikla = (w, el) => el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
// 1×1 piksellik geçerli JPEG data URL'si
const RESIM = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";

test("profil resmi doğrulaması: sadece küçük resim data URL'si kabul edilir", () => {
  const { js } = uygulamaYukle();
  const g = s => js(`avatarResimGecerli(${JSON.stringify(s)})`);
  assert.equal(g(RESIM), true);
  assert.equal(g("data:image/png;base64,iVBORw0KGgo="), true);
  assert.equal(g("https://ornek.com/a.jpg"), false, "Dış adres değil");
  assert.equal(g('data:image/jpeg;base64,AAA" onerror="alert(1)'), false, "Nitelikten taşan metin");
  assert.equal(g("data:image/svg+xml;base64,PHN2Zz4="), false, "SVG (betik içerebilir) değil");
  assert.equal(g("data:image/jpeg;base64," + "A".repeat(70000)), false, "Çok büyük");
  const o = JSON.parse(js(`JSON.stringify(veriOnar({ mode: "student", name: "X", events: {}, avatarResim: "javascript:alert(1)" }, "student", "X"))`));
  assert.equal(o.avatarResim, undefined, "Bozuk resim veri onarmada silinir");
  const o2 = JSON.parse(js(`JSON.stringify(veriOnar({ mode: "student", name: "X", events: {}, avatarResim: ${JSON.stringify(RESIM)} }, "student", "X"))`));
  assert.equal(o2.avatarResim, RESIM);
});

test("profil resmi: seç, Kaydet ile her yerde görünür; Kaldır ile hazır avatara döner", () => {
  const { js, belge, w } = uygulamaYukle();
  js(`S.avatar = 2; delete S.avatarResim; ciz(); acProfil();`);
  assert.ok(belge.getElementById("profilResimKaldir").hidden, "Resim yokken Kaldır gizli");
  js(`profilResimGoster(${JSON.stringify(RESIM)}, "")`);
  assert.ok(belge.querySelector("#profileAvatar img.avatar-resim"), "Önizleme pencerede görünür");
  assert.equal(js("S.avatarResim"), undefined, "Kaydet'e basılmadan kaydedilmez");
  tikla(w, belge.getElementById("profileSave"));
  assert.equal(js("S.avatarResim"), RESIM);
  for (const id of ["avatar", "avatarXL"]) {
    const img = belge.querySelector(`#${id} img.avatar-resim`);
    assert.ok(img && img.getAttribute("src") === RESIM, `#${id} resmi göstermeli`);
  }
  // Kaldır → Kaydet
  js(`acProfil()`);
  assert.ok(!belge.getElementById("profilResimKaldir").hidden);
  tikla(w, belge.getElementById("profilResimKaldir"));
  tikla(w, belge.getElementById("profileSave"));
  assert.equal(js("S.avatarResim"), undefined);
  assert.equal(belge.querySelector("#avatar img"), null);
  assert.ok(belge.getElementById("avatar").classList.contains("a2"), "Seçili hazır avatar (renk a2) geri gelir");
});

test("profil resmi: pencere kapatılırsa (Kaydet yok) değişiklik uygulanmaz; hazır avatar seçmek resmi kaldırır", () => {
  const { js, belge, w } = uygulamaYukle();
  js(`S.avatarResim = ${JSON.stringify(RESIM)}; S.avatar = 0; ciz(); acProfil(); profilResimGoster("", ""); $("profileDlg").close(); acProfil();`);
  assert.ok(belge.querySelector("#profileAvatar img"), "Kaydedilmeyen kaldırma uygulanmadı");
  tikla(w, belge.querySelector('.avatar-option[data-avatar="5"]'));
  assert.equal(belge.querySelector("#profileAvatar img"), null);
  tikla(w, belge.getElementById("profileSave"));
  assert.equal(js("S.avatarResim"), undefined);
  assert.equal(js("S.avatar"), 5);
});

test("profil resmi: resim olmayan dosya reddedilir", () => {
  const { js, belge, w } = uygulamaYukle();
  js(`acProfil()`);
  const girdi = belge.getElementById("profilResimDosya");
  const dosya = new w.File(["merhaba"], "not.txt", { type: "text/plain" });
  Object.defineProperty(girdi, "files", { value: [dosya], configurable: true });
  girdi.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.match(belge.getElementById("profilResimNot").textContent, /resim dosyası seç/);
});
