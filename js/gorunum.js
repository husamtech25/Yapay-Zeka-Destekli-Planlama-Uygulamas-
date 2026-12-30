// Sayfa gezinmesi, veri değişikliği ve takvim gezinmesi ayrı akışlardır.
// Form seçenekleri ve üst çubuk birden çok sayfada kullanılır.
function veriDegisti() {
  if (!S) return;
  otomatikBildirimler();
  kaydet();
  ciz();
}

function ciz() {
  if (!S) return;
  if ($("uname")) $("uname").textContent = S.name;
  avatarUygula();
  bildirimRozetiGuncelle();
  if (S.mode === "work") projeSecenekleriDoldur();
  else dersAdListesiCiz();
  miniTakvimCiz();
  aktifSayfaCiz();
}

function aktifSayfaCiz() {
  if (!S) return;
  switch (aktifView) {
    case "home": anaSayfaCiz(); break;
    case "cal": buyukTakvimCiz(); break;
    case "tasks": gecikenSeritCiz(); gorevlerCiz(); break;
    case "ders": haftalikGridCiz(); break;
    case "ac": akademikSayfaCiz(); break;
    case "ca": kariyerSayfaCiz(); break;
    case "istatistik": istatistikCiz(); break;
    case "proje": projelerCiz(); break;
    case "sprint": sprintCiz(); planHaftalikCiz(); planPerformansCiz(); break;
    case "toplanti": planToplantilarCiz(); toplantiHaftaCiz(); break;
  }
}

function anaSayfaCiz() {
  const gorunur = anaDuzenUygula();
  avatarKutuCiz($("avatarXL"), typeof S.avatar === "number" ? S.avatar : 0, S.avatarResim);
  const k = karsilamaMetni();
  const ilkAd = S.name.split(" ")[0];
  if ($("hello")) $("hello").textContent = `${k.metin}, ${ilkAd}! ${k.emoji}`;
  const bugun = new Date();
  if ($("welcomeDate")) $("welcomeDate").textContent = `${gunlerKisa[bugun.getDay()]}, ${bugun.getDate()} ${aylar[bugun.getMonth()]} ${bugun.getFullYear()}`;

  ozetCiz();
  rozetCiz();
  bugunCiz(gorunur("akis"));
  gecikenSeritCiz();
  if (gorunur("ozet")) {
    haftalikOzetCiz();
    if (S.mode === "student") geriSayimCiz();
  }
  if (gorunur("gorev")) kanbanCiz();
  if (gorunur("odak")) { pomoRender(); hedeflerCiz(); }
  if (gorunur("is")) { sprintMiniCiz(); oncelikCiz(); }
  if (gorunur("ders")) miniDersGridCiz();
  dunya.ciz();
}

// Düzen kullanıcı verisine eklenmez. Aynı cihazdaki hesaplar ve modlar ayrı tutulur.
const anaDuzenUygula = (() => {
  const ana = $("v-home"), dlg = $("anaDuzenDlg"), liste = $("anaDuzenListe");
  const bolumler = new Map([...ana.querySelectorAll("[data-ana]")].map(el => [el.dataset.ana, el]));
  const anahtar = () => "ayvex-ana-v1:" + db.aktif + ":" + S.mode;
  const varsayilan = () => ["akis", ...(S.mode === "work" ? ["is"] : []), "ozet", "gorev", "odak",
    ...(S.mode === "student" ? ["ders"] : [])];
  let hesap, duzen, taslak;

  function oku() {
    let veri;
    try { veri = JSON.parse(localStorage.getItem(anahtar())); } catch (e) {}
    const tum = varsayilan();
    const sira = Array.isArray(veri?.sira) ? veri.sira.filter(k => tum.includes(k)) : [];
    return {
      sira: [...new Set([...sira, ...tum])],
      gizli: Array.isArray(veri?.gizli) ? tum.filter(k => veri.gizli.includes(k)) : [],
    };
  }

  function uygula() {
    if (hesap !== anahtar()) {
      if (dlg.open) dlg.close();
      hesap = anahtar();
      duzen = oku();
      // DOM sırası, klavyeyle gezinme sırasıyla aynı kalsın.
      for (const [id, el] of bolumler) el.hidden = !duzen.sira.includes(id) || duzen.gizli.includes(id);
      for (const id of duzen.sira) ana.append(bolumler.get(id));
    }
    return id => !bolumler.get(id).hidden;
  }

  function satirlariCiz() {
    const adlar = {
      akis: ceviri("s.bugunun_akisi", null, "Bugünün akışı"),
      is: ceviri("ana.is", null, "Öncelikler ve sprint"),
      ozet: S.mode === "work" ? ceviri("s.bu_haftanin_ozeti", null, "Bu haftanın özeti")
        : ceviri("ana.ozet", null, "Haftalık özet ve sınav"),
      gorev: ceviri("s.gorevler", null, "Görevler"),
      odak: ceviri("ana.odak", null, "Pomodoro ve hedefler"),
      ders: ceviri("s.haftalik_ders_programi", null, "Haftalık ders programı"),
    };
    liste.innerHTML = taslak.sira.map((id, i) => {
      const ad = adlar[id];
      const ok = (yon, sinir, metin) => `<button type="button" data-yon="${yon}" aria-label="${esc(metin)}" ${sinir ? "disabled" : ""}>
        <svg width="18" height="18" aria-hidden="true"><use href="#i-chevron-down"/></svg></button>`;
      return `<li data-bolum="${id}">
        <label><input type="checkbox" ${taslak.gizli.includes(id) ? "" : "checked"}><span>${esc(ad)}</span></label>
        ${ok(-1, i === 0, ceviri("ana.yukari", { ad }, "{ad} bölümünü yukarı taşı"))}
        ${ok(1, i === taslak.sira.length - 1, ceviri("ana.asagi", { ad }, "{ad} bölümünü aşağı taşı"))}
      </li>`;
    }).join("");
  }

  $("anaDuzenAc").onclick = () => {
    taslak = { sira: [...duzen.sira], gizli: [...duzen.gizli] };
    $("anaDuzenBilgi").textContent = "";
    satirlariCiz();
    guvenliAc(dlg);
  };
  liste.onchange = () => {
    taslak.gizli = [...liste.querySelectorAll("input:not(:checked)")].map(el => el.closest("li").dataset.bolum);
  };
  liste.onclick = e => {
    const btn = e.target.closest("[data-yon]");
    if (!btn || btn.disabled) return;
    const satir = btn.closest("li"), i = taslak.sira.indexOf(satir.dataset.bolum);
    const j = i + Number(btn.dataset.yon);
    const ad = satir.querySelector("span").textContent;
    [taslak.sira[i], taslak.sira[j]] = [taslak.sira[j], taslak.sira[i]];
    satirlariCiz();
    const hedef = liste.children[j];
    (hedef.querySelector(`[data-yon="${btn.dataset.yon}"]:enabled`) || hedef.querySelector("button:enabled")).focus();
    $("anaDuzenBilgi").textContent = ceviri("ana.konum", { ad, n: j + 1 }, "{ad} artık {n}. sırada.");
  };
  $("anaDuzenSifirla").onclick = () => {
    taslak = { sira: varsayilan(), gizli: [] };
    satirlariCiz();
    $("anaDuzenBilgi").textContent = ceviri("ana.sifirlandi", null, "Varsayılan düzen seçildi. Uygulamak için kaydet.");
  };
  $("anaDuzenKaydet").onclick = () => {
    if (!S || hesap !== anahtar()) return dlg.close();
    try { localStorage.setItem(hesap, JSON.stringify(taslak)); }
    catch (e) {
      $("anaDuzenBilgi").textContent = ceviri("ana.hata", null, "Düzen kaydedilemedi. Tarayıcı depolama alanını kontrol et.");
      return;
    }
    dlg.close();
    hesap = null;
    anaSayfaCiz();
    bilgiGoster(ceviri("ana.kayit", null, "Ana sayfa düzeni kaydedildi."));
  };
  return uygula;
})();

function takvimleriCiz() {
  if (!S) return;
  miniTakvimCiz();
  if (aktifView === "cal") buyukTakvimCiz();
}

function miniTakvimCiz() {
  if ($("calTitle")) $("calTitle").textContent = `${aylar[view.m]} ${view.y}`;
  const cal = $("calendar");
  if (cal) {
    // Tek seferde yaz: her gün için ayrı insertAdjacentHTML çağrısı ~40 kez DOM'u yeniden düzenliyordu
    let h = [1, 2, 3, 4, 5, 6, 0].map(i => GUNLER_KISA[i].charAt(0)).map(g => `<span class="dow">${g}</span>`).join("");
    const bosluk = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
    const gunler = new Date(view.y, view.m + 1, 0).getDate();
    const onceki = new Date(view.y, view.m, 0).getDate();
    for (let i = bosluk - 1; i >= 0; i--) h += `<span class="dim">${onceki - i}</span>`;
    for (let g = 1; g <= gunler; g++) {
      const kk = key(view.y, view.m, g);
      const cls = ["d", kk === todayKey && "today", kk === sel && "sel", (S.events[kk] || []).length && "has"].filter(Boolean).join(" ");
      h += `<button type="button" class="${cls}" data-act="mini" data-date="${kk}">${g}</button>`;
    }
    cal.innerHTML = h;
  }
}

function buyukTakvimCiz() {
  if ($("bigTitle")) $("bigTitle").textContent = `${aylar[view.m]} ${view.y}`;
  const bigGrid = $("bigGrid");
  if (bigGrid) {
    const bosluk = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
    const gunler = new Date(view.y, view.m + 1, 0).getDate();
    const onceki = new Date(view.y, view.m, 0).getDate();
    let h = [1, 2, 3, 4, 5, 6, 0].map(i => GUNLER_KISA[i]).map(g => `<div class="dow">${g}</div>`).join("");
    for (let i = bosluk - 1; i >= 0; i--) h += `<div class="cell dim"><span class="n">${onceki - i}</span></div>`;
    for (let g = 1; g <= gunler; g++) {
      const kk = key(view.y, view.m, g);
      const ev = gunEvents(kk);
      h += `<button type="button" class="cell ${kk === todayKey ? "today" : ""} ${kk === sel ? "sel" : ""} ${ev.length ? "has" : ""}" data-act="big" data-date="${kk}"><span class="n">${g}</span>` +
        ev.slice(0, 3).map(e => `<span class="ce ${sinif[e.type] || "event"}">${esc(e.time)} ${esc(e.t)}</span>`).join("") +
        (ev.length > 3 ? `<small>+${ev.length - 3} ${ceviri("m.daha", null, "daha")}</small>` : "") + `</button>`;
    }
    for (let i = (bosluk + gunler) % 7; i && i < 7; i++) h += `<div class="cell dim"></div>`;
    bigGrid.innerHTML = h;
  }

  if ($("dayTitle")) $("dayTitle").textContent = gunEtiket(sel);
  gunListesi($("dayList"), sel);
}

function akademikSayfaCiz() {
  if ($("bars")) {
    $("bars").innerHTML = S.courses.length
      ? S.courses.map((c, i) => `<span title="${esc(c.n)}: ${c.g}" style="background:${renkler[i % renkler.length]};height:${Math.max(c.g, 3)}%"></span>`).join("")
      : `<div class="bars-empty">${ceviri("m.ekleyince_grafik_burada_gorunur", null, "Ekleyince grafik burada görünür.")}</div>`;
  }
  const ort = S.courses.length ? S.courses.reduce((t, c) => t + c.g, 0) / S.courses.length : 0;
  if ($("gpa")) {
    $("gpa").textContent = !S.courses.length ? ceviri("m.henuz_kayit_yok", null, "Henüz kayıt yok")
      : S.mode === "work" ? `${ceviri("m.ortalama_ilerleme", null, "Ortalama ilerleme: %")}${ort.toFixed(0)}`
      : `${ceviri("m.ortalama_2", null, "Ortalama:")} ${ort.toFixed(0)} ${ceviri("m.100_gp", null, "/ 100  (GP:")} ${(ort / 25).toFixed(2)})`;
  }
  notHesapCiz();
  if ($("courses")) {
    $("courses").innerHTML = S.courses.map(c =>
      `<li>${ad("courses", c.id, "n", c.n)}<input type="number" min="0" max="100" value="${c.g}" data-act="grade" data-id="${c.id}">${delBtn("courses", c.id)}</li>`
    ).join("") || `<li class="empty">${ceviri("m.henuz_kayit_yok_2", null, "Henüz kayıt yok.")}</li>`;
  }
  if ($("deadlines")) {
    $("deadlines").innerHTML = [...S.deadlines].sort((a, b) => a.d.localeCompare(b.d)).map(d =>
      `<li>${ad("deadlines", d.id, "t", d.t)}<span>${gunEtiket(d.d)}</span>${delBtn("deadlines", d.id)}</li>`
    ).join("") || `<li class="empty">${ceviri("m.teslim_yok", null, "Teslim yok.")}</li>`;
  }
  sinavlarCiz();
  odevlerCiz();
  yksGrafikCiz();
  yksListeCiz();
  yksOzetCiz();
  yksKonuCiz();
  acOzetCiz();
}

function kariyerSayfaCiz() {
  const durumlar = ["Beklemede", "Mülakat", "Kabul", "Red"];
  if ($("jobs")) {
    $("jobs").innerHTML = S.jobs.filter(j => eslesir(j.n)).map(j =>
      `<li>${ad("jobs", j.id, "n", j.n)}` +
      (j.st ? `<select data-act="status" data-id="${j.id}">${durumlar.map(s => `<option value="${s}" ${s === j.st ? "selected" : ""}>${esc(ceviri("isdurum." + s, null, s))}</option>`).join("")}</select>`
            : `<button type="button" class="apply" data-act="apply" data-id="${j.id}">${ceviri("m.basvur", null, "Başvur")}</button>`) +
      delBtn("jobs", j.id) + `</li>`
    ).join("") || `<li class="empty">${ceviri("m.henuz_kayit_yok_2", null, "Henüz kayıt yok.")}</li>`;
  }
  if ($("skills")) {
    $("skills").innerHTML = S.skills.map((s, i) =>
      `<li>${ad("skills", s.id, "n", s.n)}<input type="range" min="0" max="100" value="${s.p}" data-act="skill" data-id="${s.id}" style="accent-color:${renkler[(i + 4) % renkler.length]}"><span class="pct">%${s.p}</span>${delBtn("skills", s.id)}</li>`
    ).join("") || `<li class="empty">${ceviri("m.henuz_beceri_yok", null, "Henüz beceri yok.")}</li>`;
  }
  kariyerCiz();
}
