const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { readFileSync } = require("node:fs");

// Ağdan SDK indirmeden gerçek köprüyü çalıştır. Sunucu ve yerel önbellek ayrı tutulur.
function kopru() {
  const belgeler = new Map();
  const F = {
    doc: (_, yol, id) => yol + "/" + id,
    serverTimestamp: () => 42,
    runTransaction: async (_, calistir) => calistir({
      get: async ref => ({ ref, exists: () => belgeler.has(ref), data: () => belgeler.get(ref) }),
      set: (ref, veri) => belgeler.set(ref, veri),
      delete: ref => belgeler.delete(ref),
    }),
    updateDoc: async (ref, veri) => {
      if (!belgeler.has(ref)) throw Error("not-found");
      belgeler.set(ref, veri);
    },
    setDoc: async (ref, veri) => belgeler.set(ref, veri),
  };
  const ortam = {
    window: new EventTarget(), Event, location: {}, document: {}, addEventListener() {},
    initializeApp() {}, getAuth: () => ({ currentUser: { uid: "u" } }),
    getRedirectResult: async () => null, onAuthStateChanged() {}, F,
  };
  const kaynak = readFileSync(require.resolve("../bulut.js"), "utf8")
    .replace(/^import \{[^}]+\} from "[^"]+";/gm, "");
  vm.runInNewContext(kaynak + "\nfirestoreSozu = Promise.resolve({ F, fs: {} });", ortam);
  return { api: ortam.window.AYVEX_BULUT, belgeler, F };
}

test("köprü güncel olmayan sürümle sunucu verisinin üzerine yazmaz", async () => {
  const { api, belgeler } = kopru();
  const veri = { veri: "yerel", tur: "work", ad: "Ali", beklenen: "ilk" };
  belgeler.set("users/u", { veri: "telefon" });
  assert.equal((await api.kaydet("u", veri)).cakisma, "telefon");
  assert.equal(belgeler.get("users/u").veri, "telefon");
  await api.kaydet("u", { ...veri, beklenen: "telefon" });
  assert.equal(belgeler.get("users/u").veri, "yerel");
  belgeler.clear();
  await assert.rejects(api.kaydet("u", veri));
  assert.equal(belgeler.size, 0);
});

test("köprü kapatılan paylaşımı otomatik güncellemede yeniden oluşturmaz", async () => {
  const { api, belgeler } = kopru();
  const id = "abcdefghijklmnopqrstuvwx";
  const ozet = { baslik: "Plan", veri: "{}" };
  await api.paylasimYaz(id, ozet);
  assert.equal(belgeler.size, 1);
  await api.paylasimSil(id);
  await api.paylasimSil(id);
  await assert.rejects(api.paylasimYaz(id, ozet, true), /not-found/);
  assert.equal(belgeler.size, 0);
});
