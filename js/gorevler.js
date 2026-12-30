// ================= GÖREVLER =================
function gorevOncelik(p) { return ONCELIK[p] ? p : "mid"; }
function gorevKutla() {
  if (!document.body.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const hedef = document.activeElement;
  const kutu = hedef?.closest("input,button")?.getBoundingClientRect();
  const x = kutu ? kutu.left + kutu.width / 2 : innerWidth / 2;
  const y = kutu ? kutu.top + kutu.height / 2 : innerHeight / 2;
  const renkler = ["#ff8670", "#ffd25f", "#40d3ad", "#b194ff", "#64bcff"];
  for (let i = 0; i < 16; i++) {
    const parca = document.createElement("i");
    parca.setAttribute("aria-hidden", "true");
    parca.style.cssText = `position:fixed;pointer-events:none;z-index:9999;left:${x}px;top:${y}px;width:6px;height:10px;border-radius:2px;background:${renkler[i % renkler.length]}`;
    document.body.append(parca);
    const dx = (Math.random() - .5) * 200;
    const h = 30 + Math.random() * 65;
    const anim = parca.animate([
      { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx * .65}px,-${h}px) rotate(160deg)`, opacity: 1, offset: .4 },
      { transform: `translate(${dx}px,36px) rotate(400deg)`, opacity: 0 }
    ], { duration: 650 + Math.random() * 250, easing: "ease-out" });
    anim.onfinish = anim.oncancel = () => parca.remove();
  }
}
// Görevin tamamlanma durumunu değiştirir ve tamamlanma zamanını kaydeder.
// (İstatistikler eskiden görevin OLUŞTURULMA tarihine bakıyordu.)
function gorevTamamla(t, done) {
  const once = !!t.done;
  t.done = !!done;
  t.doing = false;
  if (t.done) t.bitis = new Date().toISOString();
  else delete t.bitis;
  if (t.done && !once) {
    tekrarUret(t);
    if (dunya.acik("motion")) gorevKutla();
  }
  if (!t.done && once) tekrarGeriAl(t);
  if (t.done !== once) dunya.seviyeKontrol(t.done);
}

// ---- Alt görevler ----
// t.alt = [{ id, t, done }]. Görev listesinde açılıp kapanan bir kontrol listesi olarak gösterilir.
const acikAltlar = new Set(); // hangi görevin alt listesi açık (sadece bu oturum)
const odakMetni = dk => dk >= 60 ? `${Math.floor(dk / 60)} ${ceviri("m.sa_birim", null, "sa")}${dk % 60 ? " " + (dk % 60) + " " + ceviri("m.dk_birim", null, "dk") : ""}` : `${dk} ${ceviri("m.dk_birim", null, "dk")}`;
function altGorevDurum(t) {
  const alt = Array.isArray(t.alt) ? t.alt : [];
  return { toplam: alt.length, biten: alt.filter(a => a.done).length };
}
function altGorevHtml(t) {
  const alt = Array.isArray(t.alt) ? t.alt : [];
  const { toplam, biten } = altGorevDurum(t);
  const acik = acikAltlar.has(t.id);
  const yuzde = toplam ? Math.round(biten / toplam * 100) : 0;
  const dugme = `<button type="button" class="alt-ac" data-act="alt-ac" data-id="${t.id}" aria-expanded="${acik}">
      ${toplam ? `<span class="alt-bar"><span style="width:${yuzde}%"></span></span> ${biten}/${toplam} ${ceviri("m.alt_gorev", null, "alt görev")}` : ceviri("m.alt_gorev_ekle", null, "+ Alt görev ekle")}
    </button>`;
  if (!acik) return `<div class="alt-gorevler">${dugme}</div>`;
  return `<div class="alt-gorevler acik">${dugme}
    <ul class="alt-liste">${alt.map(a => `<li class="${a.done ? "bitti" : ""}">
        <input type="checkbox" ${a.done ? "checked" : ""} data-act="alt-toggle" data-id="${t.id}" data-alt="${a.id}" aria-label="${esc(ceviri("m.alt_gorevi_tamamla", null, "Alt görevi tamamla"))}">
        <span>${esc(a.t)}</span>
        <button type="button" class="alt-sil" data-act="alt-sil" data-id="${t.id}" data-alt="${a.id}" aria-label="${esc(ceviri("m.alt_gorevi_sil", null, "Alt görevi sil"))}">×</button>
      </li>`).join("")}</ul>
    <div class="alt-ekle-satir"><input type="text" class="alt-yeni" data-id="${t.id}" maxlength="120" placeholder="${esc(ceviri("m.alt_gorev_yaz", null, "Alt görev yaz, Enter'a bas"))}" aria-label="${esc(ceviri("m.yeni_alt_gorev", null, "Yeni alt görev"))}"><button type="button" class="alt-ekle" data-act="alt-ekle" data-id="${t.id}" aria-label="${esc(ceviri("m.alt_gorev_ekle", null, "Alt görev ekle"))}">+</button></div>
  </div>`;
}
function altGorevEkle(gorevId, metin) {
  const t = bul("tasks", gorevId);
  metin = (metin || "").trim();
  if (!t || !metin) return false;
  if (!Array.isArray(t.alt)) t.alt = [];
  t.alt.push({ id: uid(), t: metin.slice(0, 120), done: false });
  return true;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest('[data-act="alt-ac"], [data-act="alt-sil"], [data-act="alt-ekle"]');
  if (!b || !S) return;
  e.preventDefault();
  const t = bul("tasks", b.dataset.id);
  if (!t) return;
  if (b.dataset.act === "alt-ac") {
    if (acikAltlar.has(t.id)) acikAltlar.delete(t.id); else acikAltlar.add(t.id);
    gorevlerCiz();
    if (acikAltlar.has(t.id)) { const i = document.querySelector(`.alt-yeni[data-id="${t.id}"]`); if (i && !(t.alt || []).length) i.focus(); }
    return;
  }
  if (b.dataset.act === "alt-sil") t.alt = (t.alt || []).filter(a => a.id !== b.dataset.alt);
  if (b.dataset.act === "alt-ekle") {
    const i = document.querySelector(`.alt-yeni[data-id="${t.id}"]`);
    if (!altGorevEkle(t.id, i && i.value)) return;
  }
  veriDegisti();
  if (b.dataset.act === "alt-ekle") { const i = document.querySelector(`.alt-yeni[data-id="${t.id}"]`); if (i) i.focus(); }
});
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || !e.target.classList || !e.target.classList.contains("alt-yeni") || !S) return;
  e.preventDefault();
  const id = e.target.dataset.id;
  if (!altGorevEkle(id, e.target.value)) return;
  veriDegisti();
  const i = document.querySelector(`.alt-yeni[data-id="${id}"]`); if (i) i.focus();
});
document.addEventListener("change", e => {
  if (!e.target.dataset || e.target.dataset.act !== "alt-toggle" || !S) return;
  const t = bul("tasks", e.target.dataset.id);
  const a = t && (t.alt || []).find(x => x.id === e.target.dataset.alt);
  if (!a) return;
  a.done = e.target.checked;
  veriDegisti();
});

// ---- Kanban sürükle-bırak ----
// Fare ve dokunmatik için Pointer Events. Farede kartın her yerinden sürüklenir (6px hareketten sonra).
// Dokunmatikte sayfa kaydırmasıyla karışmasın diye sadece kartın sol üstündeki ⋮⋮ tutamacından
// sürüklenir (tutamaçta touch-action:none var, kart üzerinde parmakla kaydırma normal çalışır).
let surukle = null;
const KANBAN_KOLON = { kanbanTodo: "todo", kanbanDoing: "doing", kanbanDone: "done" };
function kanbanTasi(t, kolon) {
  if (kolon === "done") { if (!t.done) gorevTamamla(t, true); }
  else {
    if (t.done) gorevTamamla(t, false);
    t.doing = kolon === "doing";
  }
}
document.addEventListener("pointerdown", e => {
  const kart = e.target.closest && e.target.closest("[data-kanban-id]");
  if (!kart || !S || e.button > 0 || e.target.closest("button, input, a")) return;
  const baslangic = { x: e.clientX, y: e.clientY };
  const dokunmatik = e.pointerType !== "mouse";
  if (dokunmatik && !e.target.closest(".ki-tasi")) return;
  surukle = { kart, id: kart.dataset.kanbanId, baslangic, aktif: false, hayalet: null, zamanlayici: null, pointerId: e.pointerId };
  const baslat = () => {
    if (!surukle || surukle.aktif) return;
    surukle.aktif = true;
    const r = kart.getBoundingClientRect();
    const h = kart.cloneNode(true);
    h.classList.add("kanban-hayalet");
    h.style.width = r.width + "px";
    h.style.left = r.left + "px"; h.style.top = r.top + "px";
    surukle.fark = { x: baslangic.x - r.left, y: baslangic.y - r.top };
    document.body.appendChild(h);
    surukle.hayalet = h;
    kart.classList.add("surukleniyor");
    document.body.classList.add("kanban-surukle");
    if (navigator.vibrate && dokunmatik) navigator.vibrate(15);
  };
  if (dokunmatik) baslat();
  else surukle.baslat = baslat;
});
document.addEventListener("pointermove", e => {
  if (!surukle) return;
  const dx = e.clientX - surukle.baslangic.x, dy = e.clientY - surukle.baslangic.y;
  if (!surukle.aktif) {
    // Fare: 6px hareket edince başla (sadece tıklamada sürükleme başlamasın)
    if (Math.hypot(dx, dy) > 6 && surukle.baslat) surukle.baslat(); else return;
  }
  e.preventDefault();
  surukle.hayalet.style.left = (e.clientX - surukle.fark.x) + "px";
  surukle.hayalet.style.top = (e.clientY - surukle.fark.y) + "px";
  document.querySelectorAll(".kanban-col.hedef").forEach(c => c.classList.remove("hedef"));
  surukle.hayalet.style.visibility = "hidden";
  const altta = document.elementFromPoint(e.clientX, e.clientY);
  surukle.hayalet.style.visibility = "";
  const kolon = altta && altta.closest(".kanban-col");
  if (kolon) kolon.classList.add("hedef");
}, { passive: false });
function surukleBitir(e) {
  if (!surukle) return;
  clearTimeout(surukle.zamanlayici);
  const s = surukle; surukle = null;
  if (!s.aktif) return;
  document.querySelectorAll(".kanban-col.hedef").forEach(c => c.classList.remove("hedef"));
  s.hayalet.remove();
  s.kart.classList.remove("surukleniyor");
  document.body.classList.remove("kanban-surukle");
  if (!e || e.type === "pointercancel") return;
  const altta = document.elementFromPoint(e.clientX, e.clientY);
  const liste = altta && altta.closest(".kanban-col") && altta.closest(".kanban-col").querySelector(".kanban-list");
  const hedef = liste && KANBAN_KOLON[liste.id];
  const t = bul("tasks", s.id);
  if (!t || !hedef) return;
  kanbanTasi(t, hedef);
  veriDegisti();
  // Sürüklemeden sonra gelen tıklama kartın düğmelerini tetiklemesin
  const engelle = ev => { ev.stopPropagation(); ev.preventDefault(); };
  document.addEventListener("click", engelle, { capture: true, once: true });
  setTimeout(() => document.removeEventListener("click", engelle, { capture: true }), 50);
}
document.addEventListener("pointerup", surukleBitir);
document.addEventListener("pointercancel", surukleBitir);
// Dokunmatikte basılı tutarken açılan bağlam menüsünü engelle
document.addEventListener("contextmenu", e => { if (e.target.closest && e.target.closest("[data-kanban-id]")) e.preventDefault(); });

// ---- Tekrarlayan görevler ----
// Tekrarlayan bir görev tamamlanınca bir sonraki tarihli kopyası oluşturulur.
// Tamamlama geri alınırsa (henüz bitirilmemişse) o kopya da silinir.
const TEKRAR = { gunluk: ceviri("m.her_gun", null, "Her gün"), haftalik: ceviri("m.her_hafta", null, "Her hafta"), aylik: ceviri("m.her_ay", null, "Her ay") };
// aylik için "gun": ayın asıl günü (31 Ocak → 28 Şubat → 31 Mart; 28'de takılı kalmasın)
function tekrarIleri(k, tekrar, gun) {
  const d = tarihOku(k);
  if (tekrar === "gunluk") d.setDate(d.getDate() + 1);
  else if (tekrar === "haftalik") d.setDate(d.getDate() + 7);
  else if (tekrar === "aylik") {
    gun = gun || d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + 1);
    d.setDate(Math.min(gun, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); // 31 Ocak → 28/29 Şubat
  }
  return tarihKey(d);
}
function tekrarUret(t) {
  if (!TEKRAR[t.tekrar] || (t.sonraki && S.tasks.some(x => x.id === t.sonraki))) return;
  const tekrarGun = t.tekrarGun || tarihOku(t.son || todayKey).getDate();
  let son = tekrarIleri(t.son || todayKey, t.tekrar, tekrarGun);
  while (son < todayKey) son = tekrarIleri(son, t.tekrar, tekrarGun); // uzun süre beklemiş görevde geçmiş tarih üretme
  const yeni = { id: uid(), t: t.t, done: false, doing: false, p: t.p, proje: t.proje || "", son, tekrar: t.tekrar, zaman: new Date().toISOString() };
  if (t.tekrar === "aylik") yeni.tekrarGun = tekrarGun;
  // Alt görevler bir sonraki tekrara işaretsiz olarak taşınır (ör. her hafta aynı kontrol listesi)
  if (Array.isArray(t.alt) && t.alt.length) yeni.alt = t.alt.map(a => ({ id: uid(), t: a.t, done: false }));
  t.sonraki = yeni.id;
  S.tasks.push(yeni);
}
function tekrarGeriAl(t) {
  if (!t.sonraki) return;
  const i = S.tasks.findIndex(x => x.id === t.sonraki && !x.done);
  if (i >= 0) S.tasks.splice(i, 1);
  delete t.sonraki;
}
const gorevBitisGunu = t => {
  const z = t.bitis || t.zaman;
  return z ? tarihKey(new Date(z)) : "";
};

// Görevin son tarihi için rozet: geçmişse kırmızı, bugün/yarınsa sarı
function gorevSonEtiketi(t) {
  if (!t.son) return "";
  const f = gunFarki(t.son);
  if (isNaN(f)) return "";
  let metin = `${ceviri("m.son", null, "Son:")} ${gunEtiket(t.son)}`, sinif = "";
  if (!t.done) {
    if (f < 0) { metin = `${ceviri("m.gecikti", null, "Gecikti:")} ${gunEtiket(t.son)}`; sinif = "gecikti"; }
    else if (f === 0) { metin = ceviri("m.son_gun_bugun", null, "Son gün: bugün"); sinif = "yakin"; }
    else if (f === 1) { metin = ceviri("m.son_gun_yarin", null, "Son gün: yarın"); sinif = "yakin"; }
  }
  return `<span class="task-son ${sinif}"><svg width="10" height="10"><use href="#i-calendar"/></svg> ${metin}</span>`;
}

function gorevlerCiz() {
  if (!S) return;
  const liste = $("tasksListFull"); const bos = $("tasksEmpty");
  if (!liste) return;
  const tum = S.tasks || [];
  const toplam = tum.length;
  const tamamlanan = tum.filter(t => t.done).length;
  const bekleyen = toplam - tamamlanan;
  if ($("statTotal")) $("statTotal").textContent = toplam;
  if ($("statPending")) $("statPending").textContent = bekleyen;
  if ($("statDone")) $("statDone").textContent = tamamlanan;
  const filtre = S.taskFilter || "all";
  // Kayıtlı filtreyi düğmelere de yansıt (yenilemeden sonra "Tümü" seçili görünüyordu)
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.toggle("on", b.dataset.filter === filtre));
  let gosterilecek = tum.slice().filter(t => !q || eslesir(t.t));
  if (filtre === "pending") gosterilecek = gosterilecek.filter(t => !t.done);
  else if (filtre === "done") gosterilecek = gosterilecek.filter(t => t.done);
  const priSirala = { high: 0, mid: 1, low: 2 };
  gosterilecek.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    // "?? 1" kullanılmalı: "|| 1" yüksek önceliğin 0 değerini 1'e çevirip sıralamayı bozuyordu
    const pf = (priSirala[gorevOncelik(a.p)] ?? 1) - (priSirala[gorevOncelik(b.p)] ?? 1);
    if (pf) return pf;
    // Aynı öncelikte son tarihi yakın olan önce; tarihi olmayanlar sona
    return (a.son || "9999") < (b.son || "9999") ? -1 : (a.son || "9999") > (b.son || "9999") ? 1 : 0;
  });
  if (!gosterilecek.length) {
    liste.innerHTML = "";
    if (bos) {
      bos.hidden = false;
      bos.textContent = toplam === 0 ? ceviri("m.henuz_gorev_yok", null, "Henüz görev yok.") : ceviri("m.bu_filtreye_uyan_gorev_yok", null, "Bu filtreye uyan görev yok.");
    }
  } else {
    if (bos) bos.hidden = true;
    liste.innerHTML = gosterilecek.map(t => {
      const p = gorevOncelik(t.p);
      return `<li class="task-item pri-${p} ${t.done ? "done" : ""}" data-task-id="${t.id}">
        <input type="checkbox" ${t.done ? "checked" : ""} data-act="task-toggle" data-id="${t.id}" aria-label="${esc(t.done ? ceviri("m.tamamlanmadi_olarak_isaretle", null, "Tamamlanmadı olarak işaretle: ") : ceviri("m.tamamla", null, "Tamamla: "))}${esc(t.t)}">
        <div class="task-body">
          <div class="task-text" data-rename data-list="tasks" data-id="${t.id}" data-field="t" title="${esc(ceviri("m.cift_tikla_duzenle", null, "Çift tıkla: düzenle"))}">${esc(t.t)}</div>
          <div class="task-meta">
            <span class="task-pri-badge pri-${p}"><svg width="10" height="10"><use href="#i-flag"/></svg> ${ONCELIK[p]}</span>
            ${gorevSonEtiketi(t)}
            ${TEKRAR[t.tekrar] ? `<span class="task-son" title="${esc(ceviri("m.tamamlayinca_bir_sonraki_otomatik_ek", null, "Tamamlayınca bir sonraki otomatik eklenir"))}">🔁 ${TEKRAR[t.tekrar]}</span>` : ""}
            ${t.zaman ? `<span>${new Date(t.zaman).toLocaleDateString(DIL_YEREL)}</span>` : ""}
            ${S.mode === "work" && projeAdi(t.proje) ? `<span class="task-proje"><svg width="10" height="10"><use href="#i-briefcase"/></svg> ${esc(projeAdi(t.proje))}</span>` : ""}
            ${t.odakDk ? `<span class="task-son" title="${esc(ceviri("m.bu_goreve_bagli_pomodoro_suresi", null, "Bu göreve bağlı Pomodoro süresi"))}">⏱️ ${odakMetni(t.odakDk)}</span>` : ""}
          </div>
          ${altGorevHtml(t)}
        </div>
        <button type="button" class="task-del" data-act="del" data-list="tasks" data-id="${t.id}" aria-label="${esc(ceviri("m.sil_etiket", null, "Sil"))}">
          <svg width="16" height="16"><use href="#i-trash"/></svg>
        </button>
      </li>`;
    }).join("");
  }
}

function kanbanCiz() {
  const todoEl = $("kanbanTodo"); const doingEl = $("kanbanDoing"); const doneEl = $("kanbanDone");
  if (!todoEl || !S) return;
  const tum = S.tasks || [];
  const bulunan = tum.filter(t => eslesir(t.t));
  const todo = bulunan.filter(t => !t.done && !t.doing);
  const doing = bulunan.filter(t => !t.done && t.doing);
  const done = bulunan.filter(t => t.done);
  if ($("kanbanTodoCount")) $("kanbanTodoCount").textContent = todo.length;
  if ($("kanbanDoingCount")) $("kanbanDoingCount").textContent = doing.length;
  if ($("kanbanDoneCount")) $("kanbanDoneCount").textContent = done.length;
  const renderItem = (t, kolon) => {
    const p = gorevOncelik(t.p);
    let aksiyonlar = "";
    if (kolon === "todo") {
      aksiyonlar = `<button type="button" class="ki-btn start" data-act="task-start" data-id="${t.id}">${ceviri("m.basla", null, "Başla")}</button>
        <button type="button" class="ki-btn x-btn" data-act="del" data-list="tasks" data-id="${t.id}"><svg width="12" height="12"><use href="#i-x"/></svg></button>`;
    } else if (kolon === "doing") {
      aksiyonlar = `<button type="button" class="ki-btn done-btn" data-act="task-done" data-id="${t.id}">${ceviri("m.bitti", null, "Bitti")}</button>
        <button type="button" class="ki-btn undo" data-act="task-undo" data-id="${t.id}">${ceviri("m.geri", null, "Geri")}</button>`;
    } else {
      aksiyonlar = `<button type="button" class="ki-btn undo" data-act="task-undo" data-id="${t.id}">${ceviri("m.geri_al_dugme", null, "Geri Al")}</button>
        <button type="button" class="ki-btn x-btn" data-act="del" data-list="tasks" data-id="${t.id}"><svg width="12" height="12"><use href="#i-x"/></svg></button>`;
    }
    const alt = altGorevDurum(t);
    return `<li class="kanban-item ${t.done ? "done" : ""}" data-kanban-id="${t.id}" title="${esc(ceviri("m.surukle_birak", null, "Sürükleyip başka sütuna bırakabilirsin"))}">
      <span class="ki-tasi" aria-hidden="true">⋮⋮</span>
      <div class="ki-text">${esc(t.t)}</div>
      ${alt.toplam || t.odakDk ? `<div class="ki-ek">${alt.toplam ? `<span>☑ ${alt.biten}/${alt.toplam}</span>` : ""}${t.odakDk ? `<span>⏱️ ${odakMetni(t.odakDk)}</span>` : ""}</div>` : ""}
      <div class="ki-meta">
        <span class="ki-pri pri-${p}">${ONCELIK[p]}</span>
        <span class="ki-actions">${aksiyonlar}</span>
      </div>
    </li>`;
  };
  // Her sütunda en fazla 5 kart; fazlası için Görevler sayfasına giden "+N daha" bağlantısı
  const kolon = (liste, tur, bos) => {
    if (!liste.length) return `<li class="kanban-empty">${bos}</li>`;
    const fazla = liste.length - 5;
    return liste.slice(0, 5).map(t => renderItem(t, tur)).join("") +
      (fazla > 0 ? `<li class="kanban-more"><button type="button" data-view="tasks">+${fazla} ${ceviri("m.daha_tumunu_gor", null, "daha · Tümünü gör")}</button></li>` : "");
  };
  todoEl.innerHTML = kolon(todo, "todo", ceviri("m.gorev_yok", null, "Görev yok"));
  doingEl.innerHTML = kolon(doing, "doing", ceviri("m.devam_eden_yok", null, "Devam eden yok"));
  doneEl.innerHTML = kolon(done, "done", ceviri("m.tamamlanan_yok", null, "Tamamlanan yok"));
}

function hedeflerCiz() {
  const el = $("hedefList");
  if (!el || !S) return;
  const liste = S.hedefler || [];
  if (!liste.length) {
    el.innerHTML = `<li class="hedef-empty">${ceviri("m.henuz_hedef_yok_butonuyla_ekle", null, "Henüz hedef yok. + butonuyla ekle.")}</li>`;
    return;
  }
  // "Haftalık" hedefler her Pazartesi sıfırlanır; geçen haftanın sonucu ayrıca gösterilir.
  // Hafta bilgisi olmayan eski hedefler bu haftaya atanır (ilerlemeleri silinmez).
  const buHafta = haftaBasiKey();
  const gecenHafta = (() => { const d = tarihOku(buHafta); d.setDate(d.getDate() - 7); return tarihKey(d); })();
  liste.forEach(h => {
    if (!h.hafta) h.hafta = buHafta;
    else if (h.hafta !== buHafta) {
      // Hedef en son geçen hafta kullanıldıysa o sonucu sakla; daha eskiyse geçen hafta 0'dır
      // (eskiden haftalarca dokunulmamış hedefte 5 hafta önceki sonuç "geçen hafta" görünüyordu)
      h.gecen = h.hafta === gecenHafta ? h.mevcut : 0;
      h.mevcut = 0;
      h.hafta = buHafta;
    }
  });
  el.innerHTML = liste.map(h => {
    const yuzde = Math.min(100, Math.round((h.mevcut / h.hedef) * 100));
    return `<li class="hedef-item" data-id="${h.id}">
      <div class="hedef-head">
        <span class="hedef-baslik">${esc(h.baslik)}</span>
        <span class="hedef-sayi">${h.mevcut}/${h.hedef} ${esc(h.birim || "")}</span>
      </div>
      <div class="hedef-bar"><span style="width:${yuzde}%"></span></div>
      ${h.gecen != null ? `<div class="hedef-gecen">${ceviri("m.gecen_hafta", null, "Geçen hafta:")} ${h.gecen}/${h.hedef}${h.gecen >= h.hedef ? " ✓" : ""}</div>` : ""}
      <div class="hedef-actions">
        <button type="button" class="hedef-btn minus" data-act="hedef-minus" data-id="${h.id}">−1</button>
        <button type="button" class="hedef-btn" data-act="hedef-plus" data-id="${h.id}">+1</button>
        <button type="button" class="hedef-btn del" data-act="del" data-list="hedefler" data-id="${h.id}">
          <svg width="12" height="12"><use href="#i-trash"/></svg>
        </button>
      </div>
    </li>`;
  }).join("");
}

function ozetCiz() {
  const el = $("welcomeSummary");
  if (!el || !S) return;
  const bugunEtkinlik = (S.events[todayKey] || []).length;
  const bekleyen = (S.tasks || []).filter(t => !t.done);
  // Bugüne düşen ya da gecikmiş görevler önce; yoksa tüm bekleyenler ("12 görev" bugünle ilgili sanılmasın)
  const bugunGorev = bekleyen.filter(t => t.son && t.son <= todayKey).length;
  const bugunDers = bugunDersler().length;
  const bugunPlan = (S.planItems || []).filter(p => +p.gun === bugunGunNo).length;
  const parcalar = [];
  if (S.mode === "student") {
    // Sınav ve teslim günü gelen ödevler de sayılır (eskiden sınav günü "Bugün için plan yok" yazıyordu)
    const bugunSinav = (S.sinavlar || []).filter(s => s.tarih === todayKey).length;
    const bugunOdev = (S.odevler || []).filter(o => !o.done && o.tarih === todayKey).length;
    if (bugunSinav) parcalar.push(`<div class="ws-item"><b>${bugunSinav}</b> ${ceviri("m.sinav", null, "sınav")}</div>`);
    if (bugunDers) parcalar.push(`<div class="ws-item"><b>${bugunDers}</b> ${ceviri("m.ws_ders", null, "ders")}</div>`);
    if (bugunOdev) parcalar.push(`<div class="ws-item"><b>${bugunOdev}</b> ${ceviri("m.odev_teslimi", null, "ödev teslimi")}</div>`);
  } else {
    const bugunToplanti = (S.toplantilar || []).filter(t => t.tarih === todayKey).length;
    if (bugunToplanti) parcalar.push(`<div class="ws-item"><b>${bugunToplanti}</b> ${ceviri("m.toplanti", null, "toplantı")}</div>`);
    if (bugunPlan) parcalar.push(`<div class="ws-item"><b>${bugunPlan}</b> ${ceviri("m.is_2", null, "iş")}</div>`);
  }
  if (bugunEtkinlik) parcalar.push(`<div class="ws-item"><b>${bugunEtkinlik}</b> ${ceviri("m.ws_etkinlik", null, "etkinlik")}</div>`);
  if (bugunGorev) parcalar.push(`<div class="ws-item"><b>${bugunGorev}</b> ${ceviri("m.gorev_bugun", null, "görev bugün")}</div>`);
  else if (bekleyen.length) parcalar.push(`<div class="ws-item"><b>${bekleyen.length}</b> ${ceviri("m.bekleyen_gorev", null, "bekleyen görev")}</div>`);
  el.innerHTML = parcalar.length ? parcalar.join("") : `<div class="ws-item">${ceviri("m.bugun_icin_plan_yok", null, "Bugün için plan yok 😌")}</div>`;
}

