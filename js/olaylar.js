// ================= Tıklama olayları =================
document.addEventListener("click", async e => {
  const tab = e.target.closest("[data-tab]");
  if (tab) { sekme = tab.dataset.tab; $("authMsg").textContent = ""; if ($("epostaMsg")) $("epostaMsg").textContent = ""; return authCiz(); }
  const acc = e.target.closest("[data-acc]");
  if (acc) {
    const h = db.users[acc.dataset.acc];
    sekme = "login"; $("aUser").value = h.ad; girisModu(h.tur); authCiz();
    return $("aPass").focus();
  }
  const obTur = e.target.closest("[data-ob-tur]");
  if (obTur) { e.preventDefault(); girisModu(obTur.dataset.obTur); return; }

  if (e.target.closest("#demoBaslatBtn")) {
    e.preventDefault();
    const tur = ($("auth") && $("auth").dataset.tur) || "student";
    demoBaslat(tur);
    return;
  }
  if (e.target.closest("#demoModBtn")) {
    e.preventDefault();
    if (!demoHesabiMi(db.aktif) || !S) return;
    demoBaslat(S.mode === "work" ? "student" : "work");
    return;
  }
  if (e.target.closest("#demoKayitBtn")) {
    e.preventDefault();
    try { sessionStorage.setItem("ayvex-giris-sekme", "reg"); } catch (_) {}
    cikis();
    return;
  }

  const gBtn = e.target.closest("#googleGiris");
  if (gBtn) {
    e.preventDefault();
    const msg = girisMesaji;
    if (!bulutHazir()) { msg(ceviri("m.bulut_baglantisi_yuklenemedi_interne", null, "Bulut bağlantısı yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.")); return; }
    msg("");
    googleBekliyor(true);
    window.AYVEX_BULUT.girisYap()
      .then(googleOturumAc)
      .catch(err => { console.warn("[AYVEX] Google girişi:", err); msg(authHataMetni(err)); })
      .finally(() => googleBekliyor(false));
    return;
  }

  if (e.target.closest("#pomo3dBtn")) { e.preventDefault(); odak3dAc(); return; }
  if (e.target.closest("#odak3dKapatBtn")) { e.preventDefault(); odak3dKapat(); return; }
  if (e.target.closest("#odak3dKameraBtn")) { e.preventDefault(); odak3dPcYakinDegistir(false); if (window.AYVEX_3D && window.AYVEX_3D.odakKameraSifirla) window.AYVEX_3D.odakKameraSifirla(); return; }
  const o3dSahne = e.target.closest("[data-o3d-sahne]");
  if (o3dSahne) { e.preventDefault(); odak3dSahneDegistir(o3dSahne.dataset.o3dSahne); return; }
  const o3dEkran = e.target.closest("[data-o3d-ekran]");
  if (o3dEkran) { e.preventDefault(); odak3dEkranDegistir(o3dEkran.dataset.o3dEkran); return; }
  if (e.target.closest("#odak3dPcFotoBtn")) { e.preventDefault(); if ($("odak3dPcFotoIn")) $("odak3dPcFotoIn").click(); return; }
  if (e.target.closest("#odak3dPcFotoSil")) { e.preventDefault(); odak3dPcFoto = ""; o3dYaz("ayvex-odak3d-pcfoto", ""); odak3dHudGuncelle(); odak3dBildir(ceviri("o3d.fotoKaldirildi", null, "Fotoğraf kaldırıldı.")); return; }
  if (e.target.closest("#odak3dCerceveBtn")) { e.preventDefault(); if ($("odak3dCerceveIn")) $("odak3dCerceveIn").click(); return; }
  if (e.target.closest("#odak3dCerceveSil")) { e.preventDefault(); odak3dCerceveFoto = ""; o3dYaz("ayvex-odak3d-cerceve", ""); odak3dHudGuncelle(); odak3dBildir(ceviri("o3d.fotoKaldirildi", null, "Fotoğraf kaldırıldı.")); return; }
  if (e.target.closest("#odak3dLambaBtn")) { e.preventDefault(); odak3dLambaDegistir(); return; }
  if (e.target.closest("#odak3dSesBtn")) { e.preventDefault(); odak3dSesDegistir(); return; }
  if (e.target.closest("#odak3dPcYakinBtn")) { e.preventDefault(); odak3dPcYakinDegistir(); return; }
  const o3dMod = e.target.closest("[data-o3d-mode]");
  if (o3dMod) { e.preventDefault(); pomoModDegistir(o3dMod.dataset.o3dMode); return; }
  if (e.target.closest("#odak3dBaslatBtn")) { e.preventDefault(); if (pomo.calisiyor) pomoDurdur(); else pomoBaslat(); return; }
  if (e.target.closest("#odak3dSifirlaBtn")) { e.preventDefault(); pomoSifirla(); return; }
  if (e.target.closest("#odak3dAtlaBtn")) { e.preventDefault(); pomoBitti(false); return; }

  if (e.target.closest("[data-logout]")) { e.preventDefault(); cikis(); return; }
  if (e.target.closest("[data-delacc]")) {
    if (bulutHesabiMi(db.aktif)) {
      // E-posta hesabı silinirken mevcut şifre istenir (hesap ve Firebase kaydı birlikte silinir)
      if (db.users[db.aktif].saglayici === "password") { sifrePenceresi("sil"); return; }
      onayIste({ baslik: ceviri("m.hesabin_silinsin_mi", null, "Hesabın silinsin mi?"), mesaj: ceviri("m.hesap_sil_mesaj", null, "Buluttaki tüm verilerin kalıcı olarak silinecek ve bu işlem geri alınamaz.\n\nİstersen önce Ayarlar > \"Verilerimi indir\" ile yedek al."), onay: ceviri("m.hesabi_sil", null, "Hesabı sil"), tehlikeli: true })
        .then(ok => { if (ok) bulutHesabiSil(); });
      return;
    }
    const silinecek = db.aktif;
    onayIste({ baslik: ceviri("m.hesabin_silinsin_mi", null, "Hesabın silinsin mi?"), mesaj: ceviri("m.hesabin_ve_tum_verilerin_kalici_olar", null, "Hesabın ve tüm verilerin kalıcı olarak silinecek."), onay: ceviri("m.hesabi_sil", null, "Hesabı sil"), tehlikeli: true })
      .then(ok => { if (ok && db.aktif === silinecek) { delete db.users[db.aktif]; cikis(); } });
    return;
  }

  if (e.target.closest("#menuBtn")) { e.preventDefault(); mobilMenuAc($("menuBtn")); return; }
  if (e.target.closest("#sidebarClose")) { e.preventDefault(); mobilMenuKapat(); return; }
  if (e.target.closest("#mobileOverlay")) { e.preventDefault(); mobilMenuKapat(); return; }
  if (e.target.closest("#mobileMoreBtn")) { e.preventDefault(); mobilMenuAc($("mobileMoreBtn")); return; }
  if (e.target.closest("#backBtn")) { e.preventDefault(); return goView("home"); }

  if (e.target.closest("#notifClose")) { panelKapat(); return; }
  const panel = $("notifPanel");
  if (panel && panel.classList.contains("on")) {
    if (!e.target.closest("#notifPanel") && !e.target.closest("#bellBtn")) panelKapat();
  }
  if (e.target.closest("#bellBtn")) {
    e.preventDefault();
    if (panel && panel.classList.contains("on")) panelKapat();
    else panelAc();
    return;
  }
  if (e.target.closest("#notifClear")) {
    onayIste({ baslik: ceviri("m.tum_bildirimler_silinsin_mi", null, "Tüm bildirimler silinsin mi?"), onay: ceviri("m.temizle", null, "Temizle"), tehlikeli: true }).then(ok => {
      if (ok && S) { S.notifications = []; bildirimCiz(); bildirimRozetiGuncelle(); kaydet(); }
    });
    return;
  }

  // Pomodoro
  const pomoTab = e.target.closest(".pomo-tab");
  if (pomoTab) {
    e.preventDefault();
    const yeniMod = pomoTab.dataset.mode;
    if (!pomo.calisiyor) { pomoModDegistir(yeniMod); return; }
    onayIste({ baslik: ceviri("m.pomodoro_durdurulsun_mu", null, "Pomodoro durdurulsun mu?"), mesaj: ceviri("m.calisan_sayac_durdurulup_sectigin_mo", null, "Çalışan sayaç durdurulup seçtiğin moda geçilecek."), onay: ceviri("m.durdur_ve_gec", null, "Durdur ve geç") })
      .then(ok => { if (ok) pomoModDegistir(yeniMod); });
    return;
  }
  if (e.target.closest("#pomoStart")) {
    e.preventDefault();
    if (pomo.calisiyor) pomoDurdur();
    else pomoBaslat();
    return;
  }
  if (e.target.closest("#pomoReset")) { e.preventDefault(); pomoSifirla(); return; }
  if (e.target.closest("#pomoSkip")) { e.preventDefault(); pomoBitti(false); return; }
  if (e.target.closest(".pomo-bind-btn")) {
    e.preventDefault(); pomoBindAc(); guvenliAc($("dlgPomoBind")); return;
  }
  const bindTab = e.target.closest(".pomo-bind-tab");
  if (bindTab) {
    e.preventDefault();
    document.querySelectorAll(".pomo-bind-tab").forEach(t => t.classList.toggle("on", t === bindTab));
    pomoBindAc();
    return;
  }
  const bindItem = e.target.closest("[data-pomo-bind]");
  if (bindItem) {
    e.preventDefault();
    if (!S.pomo) S.pomo = { ...POMO_DEFAULTS, stats: {}, bind: null };
    S.pomo.bind = { tip: bindItem.dataset.pomoBind, id: bindItem.dataset.id };
    $("dlgPomoBind").close();
    pomoBindRender();
    pomoSureyiBagaGoreAyarla();
    kaydet();
    return;
  }
  if (e.target.closest("#pomoBindFree")) {
    e.preventDefault();
    if (S.pomo) S.pomo.bind = null;
    $("dlgPomoBind").close();
    pomoBindRender();
    pomoSureyiBagaGoreAyarla();
    kaydet();
    return;
  }
  if (e.target.closest("#pomoResetStats")) {
    e.preventDefault();
    onayIste({ baslik: ceviri("m.istatistikler_sifirlansin_mi", null, "İstatistikler sıfırlansın mı?"), mesaj: ceviri("m.tum_pomodoro_istatistikleri_silinece", null, "Tüm pomodoro istatistikleri silinecek."), onay: ceviri("m.sifirla", null, "Sıfırla"), tehlikeli: true }).then(ok => {
      if (!ok || !S) return;
      if (S.pomo) S.pomo.stats = {};
      pomoStatsGuncelle();
      kaydet();
    });
    return;
  }

  // Plan tab
  const planTab = e.target.closest(".plan-tab");
  if (planTab) {
    e.preventDefault();
    planSekmeDegistir(planTab.dataset.planTab);
    return;
  }

  // Ders Sil
  if (e.target.closest("#silDers")) {
    e.preventDefault();
    const form = $("dlgDers").querySelector("form");
    const id = form.querySelector("[name=id]").value;
    if (!id) { $("dlgDers").close(); return; }
    const d = bul("dersler", id);
    if (!d) { $("dlgDers").close(); return; }
    kayitSilGeriAl("dersler", id);
    $("dlgDers").close();
    veriDegisti();
    return;
  }

  // Sınav Sil
  if (e.target.closest("#silSinav")) {
    e.preventDefault();
    const form = $("dlgSinav").querySelector("form");
    const id = form.querySelector("[name=id]").value;
    if (!id) { $("dlgSinav").close(); return; }
    const s = bul("sinavlar", id);
    if (!s) { $("dlgSinav").close(); return; }
    kayitSilGeriAl("sinavlar", id);
    $("dlgSinav").close();
    veriDegisti();
    return;
  }

  // Ödev Sil
  if (e.target.closest("#silOdev")) {
    e.preventDefault();
    const form = $("dlgOdev").querySelector("form");
    const id = form.querySelector("[name=id]").value;
    if (!id) { $("dlgOdev").close(); return; }
    const o = bul("odevler", id);
    if (!o) { $("dlgOdev").close(); return; }
    kayitSilGeriAl("odevler", id);
    $("dlgOdev").close();
    veriDegisti();
    return;
  }

  // YKS Sil (modal içinden)
  if (e.target.closest("#silYks")) {
    e.preventDefault();
    const form = $("dlgYks").querySelector("form");
    const id = form.querySelector("[name=id]").value;
    if (!id) { $("dlgYks").close(); return; }
    const d = bul("yksDenemeleri", id);
    if (!d) { $("dlgYks").close(); return; }
    kayitSilGeriAl("yksDenemeleri", id);
    $("dlgYks").close();
    veriDegisti();
    return;
  }

  // ---- Düzenlenebilir kayıtlar (Kariyer + İş modu) ----
  if (e.target.closest("a[data-stop]")) return; // kurs/toplantı linki: düzenleme penceresini açmadan linke git
  for (const tip in DUZENLE_DLG) {
    const c = DUZENLE_DLG[tip];
    if (e.target.closest("#" + c.sil)) {
      e.preventDefault();
      const id = $(c.dlg).querySelector("[name=id]").value;
      if (id && bul(c.list, id)) {
        if (!await kayitSilGeriAl(c.list, id)) return;
        $(c.dlg).close();
        veriDegisti();
      }
      return;
    }
  }
  const khToggle = e.target.closest("[data-act='kh-toggle']");
  if (khToggle) {
    const h = bul("kariyerHedefler", khToggle.dataset.id);
    if (h) { h.done = khToggle.checked; kariyerCiz(); kaydet(); }
    return;
  }
  const kayitEdit = e.target.closest(DUZENLE_SECICI);
  if (kayitEdit && !e.target.closest("[data-act='del']")) {
    e.preventDefault();
    kayitDuzenleAc(kayitEdit.dataset.act.replace("-edit", ""), kayitEdit.dataset.id);
    return;
  }

  // ---- İş modu: sprint, proje filtresi, toplantı haftası ----
  const spMove = e.target.closest("[data-act='sprint-move']");
  if (spMove) {
    e.preventDefault();
    const s = bul("sprintIsleri", spMove.dataset.id);
    if (s && ["todo", "doing", "done"].includes(spMove.dataset.to)) {
      s.durum = spMove.dataset.to;
      if (s.durum === "done") s.bitis = new Date().toISOString(); else delete s.bitis;
      veriDegisti();
    }
    return;
  }
  if (e.target.closest("#sprintBitir")) { e.preventDefault(); sprintBitir(); return; }
  const pf = e.target.closest("[data-proje-filtre]");
  if (pf) { e.preventDefault(); projeFiltre = pf.dataset.projeFiltre; projelerCiz(); return; }
  const tkBtn = e.target.closest("[data-tk-hafta]");
  if (tkBtn) {
    e.preventDefault();
    const d = +tkBtn.dataset.tkHafta;
    tkHaftaOfset = d === 0 ? 0 : tkHaftaOfset + d;
    toplantiHaftaCiz();
    return;
  }

  // Ödev Toggle
  if (e.target.closest("[data-act='odev-toggle']")) {
    const cb = e.target.closest("[data-act='odev-toggle']");
    const it = bul("odevler", cb.dataset.id);
    if (it) { it.done = cb.checked; odevlerCiz(); acOzetCiz(); kaydet(); }
    return;
  }

  // YKS Denemesi Sil (liste içindeki çöp kutusu) — EDIT'TEN ÖNCE!
  const yksDel = e.target.closest("[data-act='del'][data-list='yksDenemeleri']");
  if (yksDel) {
    e.preventDefault();
    e.stopPropagation();
    const d = bul("yksDenemeleri", yksDel.dataset.id);
    if (!d) return;
    kayitSilGeriAl("yksDenemeleri", yksDel.dataset.id);
    veriDegisti();
    return;
  }

  // YKS Denemesi Düzenle
  const yksItem = e.target.closest("[data-act='yks-edit']");
  if (yksItem) {
    e.preventDefault();
    const d = bul("yksDenemeleri", yksItem.dataset.id);
    if (!d) return;
    const form = $("dlgYks").querySelector("form");
    form.reset();
    form.querySelector("[name=ad]").value = d.ad || "";
    form.querySelector("[name=tarih]").value = d.tarih || "";
    form.querySelector("[name=alan]").value = d.alan || "sayisal";
    form.querySelector("[name=tyt]").value = d.tyt || "";
    form.querySelector("[name=ayt]").value = d.ayt || "";
    form.querySelector("[name=notlar]").value = d.notlar || "";
    let idInput = form.querySelector("[name=id]");
    if (!idInput) {
      idInput = document.createElement("input");
      idInput.type = "hidden";
      idInput.name = "id";
      form.appendChild(idInput);
    }
    idInput.value = d.id;
    const dlgHead = $("dlgYks").querySelector(".dlg-head h2");
    if (dlgHead) dlgHead.textContent = ceviri("dlg.yks.duzenle", null, "YKS Denemesini Düzenle");
    const silBtn = $("silYks");
    if (silBtn) silBtn.hidden = false;
    guvenliAc($("dlgYks"));
    return;
  }

  // Sınav Düzenle
  const sinavItem = e.target.closest("[data-act='sinav-edit']");
  if (sinavItem) {
    e.preventDefault();
    const s = bul("sinavlar", sinavItem.dataset.id);
    if (!s) return;
    const form = $("dlgSinav").querySelector("form");
    form.reset();
    form.querySelector("[name=id]").value = s.id || "";
    form.querySelector("[name=ad]").value = s.ad || "";
    form.querySelector("[name=tur]").value = s.tur || "Vize";
    form.querySelector("[name=tarih]").value = s.tarih || "";
    form.querySelector("[name=saat]").value = s.saat || "";
    form.querySelector("[name=yer]").value = s.yer || "";
    form.querySelector("[name=notlar]").value = s.notlar || "";
    $("dlgSinavTitle").textContent = ceviri("dlg.sinav.duzenle", null, "Sınavı Düzenle");
    if ($("silSinav")) $("silSinav").hidden = false;
    guvenliAc($("dlgSinav"));
    return;
  }

  // Ödev Düzenle
  const odevItem = e.target.closest("[data-act='odev-edit']");
  if (odevItem) {
    e.preventDefault();
    const o = bul("odevler", odevItem.dataset.id);
    if (!o) return;
    const form = $("dlgOdev").querySelector("form");
    form.reset();
    form.querySelector("[name=id]").value = o.id || "";
    form.querySelector("[name=ad]").value = o.ad || "";
    form.querySelector("[name=ders]").value = o.ders || "";
    form.querySelector("[name=tarih]").value = o.tarih || "";
    form.querySelector("[name=aciklama]").value = o.aciklama || "";
    $("dlgOdevTitle").textContent = ceviri("dlg.odev.duzenle", null, "Ödevi Düzenle");
    if ($("silOdev")) $("silOdev").hidden = false;
    guvenliAc($("dlgOdev"));
    return;
  }

  // Ders Düzenle
  const dersItem = e.target.closest("[data-act='ders-edit']");
  if (dersItem) {
    e.preventDefault();
    const d = bul("dersler", dersItem.dataset.id);
    if (!d) return;
    const form = $("dlgDers").querySelector("form");
    form.reset();
    form.querySelector("[name=id]").value = d.id || "";
    form.querySelector("[name=ad]").value = d.ad || "";
    form.querySelector("[name=kod]").value = d.kod || "";
    form.querySelector("[name=hoca]").value = d.hoca || "";
    form.querySelector("[name=sinif]").value = d.sinif || "";
    form.querySelector("[name=gun]").value = d.gun ?? "1";
    form.querySelector("[name=renk]").value = d.renk || "blue";
    form.querySelector("[name=bas]").value = d.bas || "";
    form.querySelector("[name=bit]").value = d.bit || "";
    form.querySelector("[name=notlar]").value = d.notlar || "";
    $("dlgDersTitle").textContent = ceviri("dlg.ders.duzenle", null, "Dersi Düzenle");
    if ($("silDers")) $("silDers").hidden = false;
    if ($("dersEkGunler")) $("dersEkGunler").hidden = true; // ek günler sadece yeni derste
    dersIliskiCiz(d);
    guvenliAc($("dlgDers"));
    return;
  }

  const filterBtn = e.target.closest(".filter-btn");
  if (filterBtn) {
    S.taskFilter = filterBtn.dataset.filter;
    document.querySelectorAll(".filter-btn").forEach(b => b.classList.toggle("on", b === filterBtn));
    gorevlerCiz();
    kaydet();
    return;
  }
  if (e.target.closest("#btnClearDone")) {
    const sayi = (S.tasks || []).filter(t => t.done).length;
    if (sayi === 0) { bilgiGoster(ceviri("m.silinecek_tamamlanmis_gorev_yok", null, "Silinecek tamamlanmış görev yok.")); return; }
    onayIste({ baslik: ceviri("m.tamamlanan_gorevler_silinsin_mi", null, "Tamamlanan görevler silinsin mi?"), mesaj: `${sayi} ${ceviri("m.tamamlanmis_gorev_silinecek", null, "tamamlanmış görev silinecek.")}`, onay: ceviri("m.sil", null, "Sil"), tehlikeli: true }).then(ok => {
      if (!ok || !S) return;
      S.tasks = S.tasks.filter(t => !t.done);
      veriDegisti();
    });
    return;
  }

  const startBtn = e.target.closest("[data-act='task-start']");
  if (startBtn) {
    e.preventDefault();
    const t = bul("tasks", startBtn.dataset.id);
    if (t) { t.doing = true; kanbanCiz(); kaydet(); }
    return;
  }
  const doneBtn2 = e.target.closest("[data-act='task-done']");
  if (doneBtn2) {
    e.preventDefault();
    const t = bul("tasks", doneBtn2.dataset.id);
    if (t) { gorevTamamla(t, true); veriDegisti(); }
    return;
  }
  const undoBtn = e.target.closest("[data-act='task-undo']");
  if (undoBtn) {
    e.preventDefault();
    const t = bul("tasks", undoBtn.dataset.id);
    if (t) { gorevTamamla(t, false); veriDegisti(); }
    return;
  }

  const hedefPlus = e.target.closest("[data-act='hedef-plus']");
  if (hedefPlus) {
    e.preventDefault();
    const h = bul("hedefler", hedefPlus.dataset.id);
    if (h) { h.mevcut = Math.min(h.hedef, h.mevcut + 1); hedeflerCiz(); dunya.ciz(); kaydet(); }
    return;
  }
  const hedefMinus = e.target.closest("[data-act='hedef-minus']");
  if (hedefMinus) {
    e.preventDefault();
    const h = bul("hedefler", hedefMinus.dataset.id);
    if (h) { h.mevcut = Math.max(0, h.mevcut - 1); hedeflerCiz(); dunya.ciz(); kaydet(); }
    return;
  }

  const closeBtn = e.target.closest("[data-dialog-close]");
  if (closeBtn) { const d = closeBtn.closest("dialog"); if (d) d.close(); return; }

  const avBtn = e.target.closest("[data-avatar]");
  if (avBtn) {
    e.preventDefault();
    const i = +avBtn.dataset.avatar;
    document.querySelectorAll(".avatar-option").forEach(b => b.classList.remove("cur"));
    avBtn.classList.add("cur");
    const pa = $("profileAvatar");
    pa.dataset.pending = i;
    // Hazır avatar seçildi: resim varsa kaldırılır (Kaydet'e basınca)
    profilResimGoster("", "");
    return;
  }

  const opener = e.target.closest("[data-open]");
  if (opener) {
    e.preventDefault();
    const dlg = $(opener.dataset.open);
    if (!dlg) return;
    const form = dlg.querySelector("form");
    if (form) {
      form.reset();
      if (opener.dataset.open === "dlgDers") {
        form.querySelector("[name=id]").value = "";
        $("dlgDersTitle").textContent = ceviri("f.ders_ekle", null, "Ders Ekle");
        if ($("silDers")) $("silDers").hidden = true;
        if ($("dersEkGunler")) $("dersEkGunler").hidden = false;
        dersIliskiCiz(null);
      }
      if (opener.dataset.open === "dlgSinav") {
        form.querySelector("[name=id]").value = "";
        $("dlgSinavTitle").textContent = ceviri("f.sinav_ekle", null, "Sınav Ekle");
        if ($("silSinav")) $("silSinav").hidden = true;
      }
      if (opener.dataset.open === "dlgOdev") {
        form.querySelector("[name=id]").value = "";
        $("dlgOdevTitle").textContent = ceviri("f.odev_ekle", null, "Ödev Ekle");
        if ($("silOdev")) $("silOdev").hidden = true;
      }
      if (opener.dataset.open === "dlgYks") {
        const idInp = form.querySelector("[name=id]");
        if (idInp) idInp.value = "";
        const dlgHead = $("dlgYks").querySelector(".dlg-head h2");
        if (dlgHead) dlgHead.textContent = ceviri("f.yks_denemesi_ekle", null, "YKS Denemesi Ekle");
        const silBtn = $("silYks");
        if (silBtn) silBtn.hidden = true;
      }
      for (const tip in DUZENLE_DLG) {
        const c = DUZENLE_DLG[tip];
        if (opener.dataset.open !== c.dlg) continue;
        form.querySelector("[name=id]").value = "";
        $(c.baslik).textContent = ceviri("dlg." + tip + ".ekle", null, c.ekle);
        $(c.sil).hidden = true;
        const tarihEl = form.querySelector("[name=tarih]");
        if (tip === "basvuru" && tarihEl) tarihEl.value = todayKey;
        if (tip === "toplanti" && tarihEl) tarihEl.value = opener.dataset.tarih || todayKey;
        if (tip === "proje" && form.querySelector("[name=bas]")) form.querySelector("[name=bas]").value = todayKey;
      }
      projeSecenekleriDoldur();
      if (opener.dataset.open === "dlgSprint" && S.sprint) {
        ["ad", "bas", "bit", "hedef", "kapasite"].forEach(a => { const el = form.querySelector(`[name=${a}]`); if (el) el.value = S.sprint[a] ?? ""; });
      }
      if (opener.dataset.open === "dlgEvent") form.dataset.day = opener.dataset.day || "today";
      const selEl = form.querySelector("select[name=type]");
      if (selEl) selEl.innerHTML = M().tur.map(t => `<option>${t}</option>`).join("");
      if (opener.dataset.open === "dlgEvent") {
        // Tarih alanı: takvimden açıldıysa seçili gün, başka yerden (ör. hızlı ekle) açıldıysa bugün
        const gunEl = form.querySelector("[name=gun]");
        if (gunEl) gunEl.value = form.dataset.day === "sel" ? sel : todayKey;
        // Tür varsayılanı "Etkinlik" (eskiden listedeki ilk seçenek "Ders" / "Toplantı" geliyordu)
        if (selEl && [...selEl.options].some(o => o.value === "Etkinlik")) selEl.value = "Etkinlik";
      }
    }
    if (opener.dataset.open === "pomodoroAyarDlg") pomoAyarFormDoldur();
    guvenliAc(dlg);
    return;
  }

  const dlgBtn = e.target.closest("[data-dlg]");
  if (dlgBtn) {
    e.preventDefault();
    // Pomodoro ayar düğmesi data-dlg kullanıyor; kayıtlı ayarları forma burada doldur
    // (eskiden sadece data-open dalında dolduruluyordu, form hep varsayılanları gösteriyordu)
    if (dlgBtn.dataset.dlg === "pomodoroAyarDlg") pomoAyarFormDoldur();
    if (dlgBtn.dataset.dlg === "pomoGecmisDlg") pomoGecmisCiz();
    if (dlgBtn.dataset.dlg === "settingsDlg" && S) {
      $("setName").value = S.name;
      sistemBildirimDugmesi();
      dersHatirlatAyarCiz();
      const h = db.users[db.aktif];
      const modAdi = S.mode === "work" ? ceviri("m.calisan", null, "Çalışan") : ceviri("m.ogrenci", null, "Öğrenci");
      const epostaHesabi = bulutHesabiMi(db.aktif) && h.saglayici === "password";
      const demo = demoHesabiMi(db.aktif);
      $("setAcc").textContent = demo
        ? `${ceviri("demo.ayarEtiket", null, "Demo modu (geçici) ·")} ${modAdi}`
        : !bulutHesabiMi(db.aktif)
          ? `${ceviri("m.yerel_hesap_sadece_bu_tarayici", null, "Yerel hesap (sadece bu tarayıcı) ·")} ${h.ad} · ${modAdi}`
          : `${epostaHesabi ? ceviri("m.e_posta_hesabi", null, "E-posta hesabı") : ceviri("m.google_hesabi", null, "Google hesabı")} · ${h.email || h.ad} · ${modAdi}`;
      if ($("sifreDegistirBtn")) $("sifreDegistirBtn").hidden = !epostaHesabi;
      const delAccBtn = $("settingsDlg").querySelector("[data-delacc]");
      if (delAccBtn) delAccBtn.hidden = demo;
      bulutDurumCiz();
    }
    return guvenliAc($(dlgBtn.dataset.dlg));
  }

  const nav = e.target.closest("[data-view]");
  if (nav) {
    e.preventDefault();
    if (nav.hasAttribute("data-today")) {
      sel = todayKey;
      view = { y: now.getFullYear(), m: now.getMonth() };
      miniTakvimCiz();
    }
    return goView(nav.dataset.view);
  }

  const b = e.target.closest("[data-act]");
  if (!b) return;
  if (!["mini", "big", "del", "apply"].includes(b.dataset.act)) return;
  e.preventDefault();
  const { act, id, list } = b.dataset;
  if (act === "mini") {
    sel = b.dataset.date;
    const [y, m] = sel.split("-");
    view = { y: +y, m: +m - 1 };
    miniTakvimCiz();
    return goView("cal");
  }
  if (act === "big") {
    sel = b.dataset.date;
    return takvimleriCiz();
  }
  if (act === "del") {
    if (!await kayitSilGeriAl(list, id)) return;
  }
  else if (act === "apply") { const j = bul("jobs", id); if (j) j.st = "Beklemede"; }
  veriDegisti();
});

// ================= Ay gezinme =================
const ayGit = d => {
  view.m += d;
  if (view.m < 0) { view.m = 11; view.y--; }
  if (view.m > 11) { view.m = 0; view.y++; }
  takvimleriCiz();
};
if ($("prev")) $("prev").onclick = () => ayGit(-1);
if ($("next")) $("next").onclick = () => ayGit(1);
if ($("bPrev")) $("bPrev").onclick = () => ayGit(-1);
if ($("bNext")) $("bNext").onclick = () => ayGit(1);
if ($("bToday")) $("bToday").onclick = () => { sel = todayKey; view = { y: now.getFullYear(), m: now.getMonth() }; takvimleriCiz(); };
if ($("closeSettings")) $("closeSettings").onclick = () => $("settingsDlg").close();

let aramaZamani;
if ($("q")) {
  $("q").oninput = e => {
    q = aramaNorm(e.target.value.trim());
    // Telefonda büyüteç düğmesi, aktif bir arama olduğunu renkle göstersin
    if ($("mobilAraBtn")) $("mobilAraBtn").classList.toggle("aktif", !!q);
    aramaPaneliCiz(); // kutunun altındaki genel sonuç listesi
    clearTimeout(aramaZamani);
    aramaZamani = setTimeout(aktifSayfaCiz, 150);
  };
}
if ($("miniCalToggle")) {
  $("miniCalToggle").onclick = () => {
    const mc = $("miniCal");
    const collapsed = mc.dataset.collapsed === "true";
    mc.dataset.collapsed = collapsed ? "false" : "true";
    $("miniCalToggle").setAttribute("aria-expanded", String(collapsed));
  };
}
// ================= TEMA (açık / koyu / sistem) =================
// Cihaza özel bir tercih: hesap verisine değil bu tarayıcıya kaydedilir.
function temaSecimi() { try { return localStorage.getItem("ayvex-tema") || "sistem"; } catch (e) { return "sistem"; } }
const koyuSistem = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
function temaUygula() {
  const s = temaSecimi();
  const koyu = s === "koyu" || (s === "sistem" && koyuSistem && koyuSistem.matches);
  document.documentElement.setAttribute("data-tema", koyu ? "koyu" : "acik");
  document.querySelectorAll("[data-tema-sec]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.temaSec === s)));
}
if (koyuSistem && koyuSistem.addEventListener) koyuSistem.addEventListener("change", temaUygula);
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-tema-sec]");
  if (!b) return;
  try { localStorage.setItem("ayvex-tema", b.dataset.temaSec); } catch (err) {}
  temaUygula();
});
temaUygula();

if ($("setName")) $("setName").onchange =e => { const ad = e.target.value.trim().slice(0, 30); if (ad && S) { S.name = ad; veriDegisti(); } };
// Eski yedekler kapatılmış bağlantıları yeniden etkinleştirmemeli.
// Sıfırlama ve geri yükleme öncesinde geçerli paylaşımları kapat.
async function paylasimlariKapat() {
  const veri = S;
  const idler = aktifPaylasimIdleri();
  if (!idler.length || !bulutHesabiMi(db.aktif)) return true;
  if (!await onayIste({
    baslik: ceviri("m.paylasim_kapat_onay", null, "Proje paylaşımları kapatılsın mı?"),
    mesaj: ceviri("m.paylasim_kapat_bilgi", null, "Devam edersen mevcut paylaşım bağlantıları kalıcı olarak kapanacak. Yedeğe dönmek bağlantıları yeniden açmaz."),
    onay: ceviri("m.paylasim_kapat_devam", null, "Kapat ve devam et"), tehlikeli: true
  }) || S !== veri) return false;
  try {
    await window.AYVEX_BULUT.paylasimSil(idler);
    if (S !== veri) return false;
    for (const p of S.projeler) if (idler.includes(p.paylasimId)) delete p.paylasimId;
    kaydet();
    return aktifPaylasimIdleri().length === 0;
  } catch (e) {
    bilgiGoster(ceviri("m.paylasimlar_kapatilamadi", null, "Paylaşımlar kapatılamadı. İşlem iptal edildi."));
    return false;
  }
}

if ($("reset")) $("reset").onclick = async () => {
  const hesap = db.aktif;
  if (!await onayIste({ baslik: ceviri("m.tum_veriler_sifirlansin_mi", null, "Tüm veriler sıfırlansın mı?"), mesaj: ceviri("m.bu_hesabin_tum_verileri_silinecek_bu", null, "Bu hesabın tüm verileri silinecek. Bu işlem geri alınamaz."), onay: ceviri("m.sifirla", null, "Sıfırla"), tehlikeli: true })) return;
  if (!S || db.aktif !== hesap) return;
  if (!await paylasimlariKapat()) return;
  db.users[db.aktif].data = S = yeniVeri(S.mode, S.name);
  $("settingsDlg").close();
  veriDegisti();
};
// ================= YEDEKLE / GERİ YÜKLE =================
// Tüm hesap verisini bir JSON dosyası olarak indirir; aynı dosyadan geri yüklenebilir.
// Bulut hesabında geri yükleme, normal kayıt akışıyla buluta da gönderilir.
if ($("yedekIndir")) $("yedekIndir").onclick = () => {
  if (!S) return;
  const icerik = { uygulama: "AYVEX", surum: 1, tarih: new Date().toISOString(), hesap: { ad: S.name, tur: S.mode }, veri: S };
  const blob = new Blob([JSON.stringify(icerik, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `ayvex-yedek-${todayKey}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
// ================= TAKVİME AKTAR (.ics) =================
// Google Takvim, Outlook ve Apple Takvim'in okuduğu iCalendar dosyası üretir.
// Saatli kayıtlar "yüzen" yerel saatle yazılır (saat dilimi dönüşümü olmasın), saatsizler tüm gün olur.
function icsMetin(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
function icsSatirKatla(satir) {
  // RFC 5545: satırlar 75 bayttan uzun olmamalı; devam satırı bir boşlukla başlar
  const parcalar = []; let kalan = satir;
  while (new TextEncoder().encode(kalan).length > 73) {
    let n = 73; while (new TextEncoder().encode(kalan.slice(0, n)).length > 73) n--;
    parcalar.push(kalan.slice(0, n)); kalan = " " + kalan.slice(n);
  }
  parcalar.push(kalan);
  return parcalar.join("\r\n");
}
function takvimDosyasi() {
  const gunStr = k => k.replace(/-/g, "");
  const saatStr = h => { const [s, d] = (h || "00:00").split(":"); return `${String(+s).padStart(2, "0")}${String(+d || 0).padStart(2, "0")}00`; };
  const dkEkle = (k, h, dk) => { const d = tarihOku(k); const [s, m] = (h || "00:00").split(":"); d.setHours(+s, (+m || 0) + dk); return `${tarihKey(d).replace(/-/g, "")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`; };
  const ertesi = k => { const d = tarihOku(k); d.setDate(d.getDate() + 1); return gunStr(tarihKey(d)); };
  const damga = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const olaylar = [];
  const ekle = (id, baslik, k, saat, sureDk, aciklama, ek = []) => {
    if (!tarihGecerli(k)) return;
    const s = ["BEGIN:VEVENT", `UID:${id}@ayvex`, `DTSTAMP:${damga}`, `SUMMARY:${icsMetin(baslik)}`];
    if (saat) s.push(`DTSTART:${gunStr(k)}T${saatStr(saat)}`, `DTEND:${dkEkle(k, saat, sureDk || 60)}`);
    else s.push(`DTSTART;VALUE=DATE:${gunStr(k)}`, `DTEND;VALUE=DATE:${ertesi(k)}`);
    if (aciklama) s.push(`DESCRIPTION:${icsMetin(aciklama)}`);
    s.push(...ek, "END:VEVENT");
    olaylar.push(...s);
  };
  (S.sinavlar || []).forEach(x => ekle("sinav-" + x.id, `📝 ${x.ad} (${sinavTurAdi(x.tur) || ceviri("m.sinav_2", null, "Sınav")})`, x.tarih, x.saat, 90, x.notlar, x.yer ? [`LOCATION:${icsMetin(x.yer)}`] : []));
  (S.odevler || []).filter(x => !x.done).forEach(x => ekle("odev-" + x.id, `${ceviri("m.odev", null, "📚 Ödev:")} ${x.ad}`, x.tarih, "", 0, [x.ders, x.aciklama].filter(Boolean).join(" · ")));
  (S.toplantilar || []).forEach(x => ekle("toplanti-" + x.id, `👥 ${x.baslik}`, x.tarih, x.saat, x.sure || 30, [x.katilimcilar, x.notlar, x.link].filter(Boolean).join("\n"), x.link ? [`URL:${icsMetin(x.link)}`] : []));
  (S.deadlines || []).forEach(x => ekle("teslim-" + x.id, `${ceviri("m.teslim_2", null, "⏰ Teslim:")} ${x.t}`, x.d, "", 0, ""));
  (S.tasks || []).filter(x => !x.done && x.son).forEach(x => ekle("gorev-" + x.id, `📌 ${x.t}`, x.son, "", 0, `${ceviri("m.oncelik_2", null, "Öncelik:")} ${ONCELIK[gorevOncelik(x.p)]}`));
  (S.projeler || []).filter(x => x.bitis && x.durum !== "tamam").forEach(x => ekle("proje-" + x.id, `${ceviri("m.proje_teslimi", null, "📦 Proje teslimi:")} ${x.ad}`, x.bitis, "", 0, ""));
  Object.entries(S.events || {}).forEach(([k, liste]) => (liste || []).forEach(x => ekle("etkinlik-" + x.id, x.t, k, x.time && x.time !== "00:00" ? x.time : "", 60, x.type)));
  // Ders programı: her hafta tekrarlayan olay (bu haftanın ilgili gününden başlar)
  const RRGUN = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  (S.dersler || []).forEach(x => {
    const gun = haftaGunleriKey().find(k => tarihOku(k).getDay() === +x.gun);
    if (!gun) return;
    const sure = Math.max(15, saatDk(x.bit) - saatDk(x.bas));
    ekle("ders-" + x.id, `🎓 ${x.ad}${x.kod ? " (" + x.kod + ")" : ""}`, gun, x.bas, sure, x.hoca ? ceviri("m.hoca_2", null, "Hoca: ") + x.hoca : "",
      [`RRULE:FREQ=WEEKLY;BYDAY=${RRGUN[+x.gun]}`, ...(x.sinif ? [`LOCATION:${icsMetin(x.sinif)}`] : [])]);
  });
  const satirlar = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AYVEX//Planlama//TR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:AYVEX", ...olaylar, "END:VCALENDAR"];
  return { metin: satirlar.map(icsSatirKatla).join("\r\n") + "\r\n", sayi: olaylar.filter(s => s === "BEGIN:VEVENT").length };
}
if ($("takvimAktar")) $("takvimAktar").onclick = () => {
  if (!S) return;
  const { metin, sayi } = takvimDosyasi();
  if (!sayi) { bilgiGoster(ceviri("m.aktarilacak_tarihli_kayit_yok", null, "Aktarılacak tarihli kayıt yok.")); return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([metin], { type: "text/calendar;charset=utf-8" }));
  a.download = `ayvex-takvim-${todayKey}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  bilgiGoster(`${sayi} ${ceviri("m.kayit_takvim_dosyasina_aktarildi", null, "kayıt takvim dosyasına aktarıldı.")}`);
};
if ($("yedekYukle")) $("yedekYukle").onclick =() => { if ($("yedekDosya")) { $("yedekDosya").value = ""; $("yedekDosya").click(); } };
if ($("yedekDosya")) $("yedekDosya").onchange = async e => {
  const dosya = e.target.files && e.target.files[0];
  if (!dosya || !S) return;
  if (dosya.size > 5 * 1024 * 1024) { bilgiGoster(ceviri("m.dosya_cok_buyuk_yedek", null, "Dosya çok büyük; bu bir AYVEX yedeği değil gibi görünüyor.")); return; }
  let icerik;
  try { icerik = JSON.parse(await dosya.text()); } catch (err) { bilgiGoster(ceviri("m.dosya_okunamadi_gecerli_bir_yedek_do", null, "Dosya okunamadı: geçerli bir yedek dosyası değil.")); return; }
  if (!icerik || icerik.uygulama !== "AYVEX" || !icerik.veri) { bilgiGoster(ceviri("m.bu_dosya_bir_ayvex_yedegi_degil", null, "Bu dosya bir AYVEX yedeği değil.")); return; }
  const v = veriOnar(icerik.veri, S.mode, S.name);
  if (!gecerli(v)) { bilgiGoster(ceviri("m.yedek_dosyasindaki_veri_bozuk_ya_da", null, "Yedek dosyasındaki veri bozuk ya da eksik.")); return; }
  const tarih = icerik.tarih ? new Date(icerik.tarih).toLocaleString(DIL_YEREL) : "bilinmiyor";
  const modUyari = v.mode !== S.mode ? "\n\n" + ceviri("m.yedek_mod_uyari", { mod: v.mode === "work" ? ceviri("m.calisan", null, "Çalışan") : ceviri("m.ogrenci", null, "Öğrenci") }, "Dikkat: yedek {mod} modunda; hesabın bu moda geçecek.") : "";
  const hesap = db.aktif;
  if (!await onayIste({ baslik: ceviri("m.yedek_geri_yuklensin_mi", null, "Yedek geri yüklensin mi?"), mesaj: `${ceviri("m.yedek_tarihi", null, "Yedek tarihi:")} ${tarih}\n\n${ceviri("m.yedek_tum_degisecek", null, "Mevcut tüm verilerin bu yedektekilerle değiştirilecek.")}${modUyari}`, onay: ceviri("m.geri_yukle", null, "Geri yükle"), tehlikeli: true })) return;
  if (!S || db.aktif !== hesap) return;
  $("settingsDlg").close();
  if (await veriyiGeriYukle(v)) bilgiGoster(ceviri("m.yedek_geri_yuklendi", null, "Yedek geri yüklendi."));
};
// Onarılmış bir veriyi hesabın verisi yapar (yedekten geri yükleme). Önce mevcut hali otomatik
// yedeklere "geri yüklemeden önce" olarak kaydedilir, böylece geri yükleme de geri alınabilir.
// Bulut hesabında yeni hal buluta da gönderilir (kaydet).
async function veriyiGeriYukle(v) {
  const h = db.users[db.aktif];
  if (!S || !h || !gecerli(v)) return false;
  await otomatikYedekAl("geri-yukleme-oncesi");
  if (h !== db.users[db.aktif] || !S || !await paylasimlariKapat()) return false;
  for (const p of v.projeler) delete p.paylasimId;
  const eski = h.data, eskiTur = h.tur;
  try {
    h.data = v; h.tur = v.mode;
    S = v;
    pomoAyarlaraGoreSifirla();
    modUygula();
    gorunumSec("home");
    otomatikBildirimler();
    ciz();
  } catch (err) {
    // Beklenmedik bozuk veri: eski hale dön, bozuk veriyi kaydetme
    console.error("[AYVEX] yedek uygulanamadı:", err);
    clearTimeout(kaydetZamani); clearTimeout(bulutZamani); bulutZamani = null;
    h.data = eski; h.tur = eskiTur; S = eski;
    modUygula(); gorunumSec("home"); ciz();
    bilgiGoster(ceviri("m.yedekteki_veri_bozuk_oldugu_icin_yuk", null, "Yedekteki veri bozuk olduğu için yüklenemedi. Mevcut verilerin değişmedi."));
    return false;
  }
  dbYaz();
  kaydet();
  return true;
}

if ($("userBox")) $("userBox").onclick = () => acProfil();
if ($("profileSave")) $("profileSave").onclick = () => {
  if (!S) return;
  const yeniIsim = $("profileNameInput").value.trim();
  if (yeniIsim) S.name = yeniIsim;
  const pending = $("profileAvatar").dataset.pending;
  if (pending !== undefined && pending !== "") S.avatar = +pending;
  if (profilResimBekleyen !== undefined) {
    if (avatarResimGecerli(profilResimBekleyen)) S.avatarResim = profilResimBekleyen;
    else delete S.avatarResim;
    profilResimBekleyen = undefined;
  }
  $("profileDlg").close();
  veriDegisti();
};

document.addEventListener("change", e => {
  if (e.target.matches && e.target.matches("#authForm input[name=tur], #epostaForm input[name=eTur]")) { girisModu(e.target.value); return; }
  const act = e.target.dataset ? e.target.dataset.act : null;
  const id = e.target.dataset ? e.target.dataset.id : null;
  if (!act) return;
  if (act === "grade") { const it = bul("courses", id); if (it) it.g = Math.min(100, Math.max(0, +e.target.value || 0)); }
  else if (act === "status") { const it = bul("jobs", id); if (it) it.st = e.target.value; }
  else if (act === "done" || act === "task-toggle") { const it = bul("tasks", id); if (it) gorevTamamla(it, e.target.checked); }
  else if (act === "odev-toggle") {
    const it = bul("odevler", id);
    if (it) { it.done = e.target.checked; odevlerCiz(); acOzetCiz(); kaydet(); return; }
  }
  else return;
  veriDegisti();
});

document.addEventListener("input", e => {
  if (!e.target.dataset || e.target.dataset.act !== "skill") return;
  const it = bul("skills", e.target.dataset.id);
  if (it) it.p = +e.target.value;
  const pct = e.target.parentElement.querySelector(".pct");
  if (pct) pct.textContent = `%${e.target.value}`;
  kaydet();
});

// Çift tıklayınca yerinde düzenleme: metin bir giriş kutusuna dönüşür. Enter ya da dışarı tıklama
// kaydeder, Esc vazgeçer. (Eskiden tarayıcının prompt() kutusu kullanılıyordu; bazı ortamlarda
// engelleniyor ve telefonda kullanışsızdı.)
function adDegistir(e) {
  const el = e.target.closest && e.target.closest("[data-rename]");
  if (!el || el.querySelector(".yerinde-duzenle")) return;
  const item = bul(el.dataset.list, el.dataset.id);
  if (!item) return;
  const alan = el.dataset.field;
  const giris = document.createElement("input");
  giris.type = "text";
  giris.className = "yerinde-duzenle";
  giris.value = item[alan] || "";
  giris.maxLength = 200;
  giris.setAttribute("aria-label", ceviri("m.yeni_ad", null, "Yeni ad"));
  const eski = el.innerHTML;
  el.innerHTML = "";
  el.appendChild(giris);
  giris.focus();
  giris.select();
  let bitti = false;
  const bitir = kaydetsin => {
    if (bitti) return;
    bitti = true;
    const yeni = giris.value.trim();
    if (kaydetsin && yeni && yeni !== item[alan]) {
      item[alan] = yeni;
      veriDegisti();
    } else {
      el.innerHTML = eski;
    }
  };
  giris.addEventListener("keydown", ev => {
    if (ev.key === "Enter") { ev.preventDefault(); bitir(true); }
    else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); bitir(false); }
  });
  giris.addEventListener("blur", () => bitir(true));
  // Kutunun içindeki tıklamalar satırın kendi davranışlarını (seçme, sürükleme) tetiklemesin
  giris.addEventListener("click", ev => ev.stopPropagation());
}
document.addEventListener("dblclick", adDegistir);

// Form hatasını açılır uyarı kutusu (alert) yerine ilgili alanın yanında göster.
// Alan değiştirilince hata kendiliğinden temizlenir.
function alanHatasi(form, alanAdi, mesaj) {
  const el = form.querySelector(`[name="${alanAdi}"]`);
  if (!el) { bilgiGoster(mesaj); return; }
  el.setCustomValidity(mesaj);
  el.reportValidity();
  el.focus();
  // Tarayıcının balonu birkaç saniyede kaybolur; mesaj alanın altında da kalsın
  const kap = el.closest("label") || el.parentElement;
  let yazi = kap.querySelector(".alan-hata");
  if (!yazi) { yazi = document.createElement("span"); yazi.className = "alan-hata"; yazi.setAttribute("role", "alert"); kap.appendChild(yazi); }
  yazi.textContent = mesaj;
  el.setAttribute("aria-invalid", "true");
  const temizle = () => {
    el.setCustomValidity(""); el.removeAttribute("aria-invalid"); yazi.remove();
    el.removeEventListener("input", temizle); el.removeEventListener("change", temizle);
  };
  el.addEventListener("input", temizle);
  el.addEventListener("change", temizle);
}

// Pencere kapanınca içindeki alan hatalarını temizle (yeniden açıldığında eski hata görünmesin)
document.addEventListener("close", e => {
  if (!e.target || e.target.tagName !== "DIALOG") return;
  e.target.querySelectorAll(".alan-hata").forEach(x => x.remove());
  e.target.querySelectorAll('[aria-invalid="true"]').forEach(x => { x.setCustomValidity(""); x.removeAttribute("aria-invalid"); });
}, true);

const AUTOCLOSE = ["dlgGorev","dlgEvent","dlgLink","dlgCourse","dlgDeadline","dlgJob","dlgSkill","dlgNote","dlgDers","dlgHedef","pomodoroAyarDlg","dlgPlanItem","dlgToplanti","dlgSinav","dlgOdev","dlgYks","dlgBasvuru","dlgKurs","dlgKariyerHedef","dlgProje","dlgSprint"];
document.addEventListener("submit", e => {
  e.preventDefault();
  if (!e.target.dataset || !e.target.dataset.form) return;
  // Oturum yokken yazılanı sessizce kaybetme; kullanıcıya neden eklenmediğini söyle
  if (!S) { bilgiGoster(ceviri("m.kaydetmek_icin_once_giris_yapmalisin", null, "Kaydetmek için önce giriş yapmalısın.")); return; }
  const f = e.target;
  // "required" alanlar sadece boşluktan oluşuyorsa kabul etme (tarayıcı boşluğu geçerli sayıyor)
  const bosAlan = [...f.querySelectorAll("input[required], textarea[required]")]
    .find(el => !["date", "time", "number"].includes(el.type) && !el.value.trim());
  if (bosAlan) { bosAlan.value = ""; f.reportValidity(); bosAlan.focus(); return; }
  const v = Object.fromEntries(new FormData(f));
  const id = v.id || uid();

  switch (f.dataset.form) {
    case "ev": {
      const k = tarihGecerli(v.gun) ? v.gun : (f.dataset.day === "today") ? todayKey : sel;
      (S.events[k] = S.events[k] || []).push({ id, t: v.t.trim(), time: v.time, type: v.type });
      break;
    }
    case "course": S.courses.push({ id, n: v.n.trim(), g: Math.min(100, Math.max(0, +v.g)) }); break;
    case "deadline": S.deadlines.push({ id, t: v.t.trim(), d: v.d }); break;
    case "job": S.jobs.push({ id, n: v.n.trim(), st: "" }); break;
    case "skill": S.skills.push({ id, n: v.n.trim(), p: 50 }); break;
    case "task":
    case "task-quick": {
      // Son tarih seçilmediyse görev adındaki "yarın", "cuma", "3 gün sonra" gibi ifade tarih olur
      const dogal = !v.son ? dogalTarihAyikla(v.t) : null;
      S.tasks.push({ id, t: dogal ? dogal.metin : v.t.trim(), done: false, doing: false, p: v.p || "mid", proje: v.proje || "", son: dogal ? dogal.son : (v.son || ""), tekrar: TEKRAR[v.tekrar] ? v.tekrar : "", zaman: new Date().toISOString() });
      break;
    }
    case "note": S.notes.push({ id, title: v.title.trim(), text: v.text.trim(), color: v.color || "yellow" }); break;
    case "link": S.links.push({ id, n: v.n.trim(), u: /^https?:\/\//.test(v.u) ? v.u.trim() : "https://" + v.u.trim() }); break;
    case "ders": {
      if (saatDk(v.bit) <= saatDk(v.bas)) { alanHatasi(f, "bit", ceviri("m.dersin_bitis_saati_baslangic_saatind", null, "Dersin bitiş saati başlangıç saatinden sonra olmalı.")); return; }
      const ders = { id, ad: v.ad.trim(), kod: (v.kod||"").trim(), hoca: (v.hoca||"").trim(), sinif: (v.sinif||"").trim(), gun: v.gun, renk: v.renk || "blue", bas: v.bas, bit: v.bit, notlar: (v.notlar||"").trim() };
      const idx = S.dersler.findIndex(d => d.id === id);
      if (idx >= 0) S.dersler[idx] = ders;
      else {
        S.dersler.push(ders);
        // "Başka günlerde de var mı?": işaretlenen her güne aynı saatte bir kopya
        // (aynı gün ve saatte aynı adlı ders zaten varsa eklenmez)
        const ekGunler = [...f.querySelectorAll("[name=ekGun]:checked")].map(c => c.value).filter(g => g !== String(ders.gun));
        let ek = 0;
        ekGunler.forEach(g => {
          if (S.dersler.some(d => String(d.gun) === g && d.bas === ders.bas && aramaNorm(d.ad) === aramaNorm(ders.ad))) return;
          S.dersler.push({ ...ders, id: uid(), gun: g });
          ek++;
        });
        if (ek) bilgiGoster(`"${ders.ad}" ${ek + 1} ${ceviri("m.gune_eklendi", null, "güne eklendi.")}`);
      }
      break;
    }
    case "sinav": {
      const sinav = { id, ad: v.ad.trim(), tur: v.tur || "Vize", tarih: v.tarih, saat: (v.saat||"").trim(), yer: (v.yer||"").trim(), notlar: (v.notlar||"").trim() };
      const idx = S.sinavlar.findIndex(s => s.id === id);
      if (idx >= 0) S.sinavlar[idx] = sinav;
      else S.sinavlar.push(sinav);
      break;
    }
    case "odev": {
      const odev = { id, ad: v.ad.trim(), ders: (v.ders||"").trim(), tarih: v.tarih, aciklama: (v.aciklama||"").trim(), done: false };
      const idx = S.odevler.findIndex(o => o.id === id);
      if (idx >= 0) {
        const eski = S.odevler[idx];
        S.odevler[idx] = { ...odev, done: eski.done || false };
      }
      else S.odevler.push(odev);
      break;
    }
    case "yks": {
      const deneme = {
        id,
        ad: v.ad.trim(),
        tarih: v.tarih,
        alan: v.alan || "sayisal",
        tyt: parseFloat(v.tyt) || 0,
        ayt: parseFloat(v.ayt) || 0,
        notlar: (v.notlar || "").trim()
      };
      const idx = S.yksDenemeleri.findIndex(x => x.id === id);
      if (idx >= 0) S.yksDenemeleri[idx] = deneme;
      else S.yksDenemeleri.push(deneme);
      break;
    }
    case "basvuru":
      kayitGuncelle("basvurular", {
        id, sirket: v.sirket.trim(), pozisyon: v.pozisyon.trim(),
        tur: BASVURU_TUR[v.tur] ? v.tur : "staj", durum: BASVURU_DURUM[v.durum] ? v.durum : "beklemede",
        tarih: v.tarih || "", sontarih: v.sontarih || "", link: (v.link || "").trim(), notlar: (v.notlar || "").trim(),
      });
      break;
    case "kurs":
      kayitGuncelle("kurslar", {
        id, ad: v.ad.trim(), platform: KURS_PLATFORM[v.platform] ? v.platform : "diger",
        yuzde: Math.min(100, Math.max(0, Math.round(+v.yuzde || 0))), link: (v.link || "").trim(), notlar: (v.notlar || "").trim(),
      });
      break;
    case "kariyer-hedef": {
      const eski = bul("kariyerHedefler", id);
      kayitGuncelle("kariyerHedefler", {
        id, baslik: v.baslik.trim(), kategori: KH_KATEGORI[v.kategori] ? v.kategori : "diger",
        tarih: v.tarih || "", notlar: (v.notlar || "").trim(), done: eski ? !!eski.done : false,
      });
      break;
    }
    case "hedef":
      S.hedefler.push({ id, baslik: v.baslik.trim(), hedef: Math.max(1, +v.hedef || 1), birim: (v.birim || "kez").trim(), mevcut: 0, hafta: haftaBasiKey(), zaman: new Date().toISOString() });
      break;
    case "plan-item": {
      const eski = bul("planItems", id);
      kayitGuncelle("planItems", { id, baslik: v.baslik.trim(), gun: v.gun, saat: v.saat, kategori: v.kategori || "gorev", zaman: eski ? eski.zaman : new Date().toISOString() });
      break;
    }
    case "toplanti":
      kayitGuncelle("toplantilar", {
        id, baslik: v.baslik.trim(), tarih: v.tarih, saat: v.saat, katilimcilar: (v.katilimcilar || "").trim(),
        sure: Math.max(5, +v.sure || 30), proje: v.proje || "", link: (v.link || "").trim(), notlar: (v.notlar || "").trim(),
      });
      break;
    case "proje": {
      if (v.bas && v.bitis && v.bitis < v.bas) { alanHatasi(f, "bitis", ceviri("m.teslim_tarihi_baslangic_tarihinden_o", null, "Teslim tarihi başlangıç tarihinden önce olamaz.")); return; }
      const eski = bul("projeler", id);
      kayitGuncelle("projeler", {
        id, ad: v.ad.trim(), ekip: (v.ekip || "").trim(),
        durum: PROJE_DURUM[v.durum] ? v.durum : "aktif", oncelik: ONCELIK[v.oncelik] ? v.oncelik : "mid",
        bas: v.bas || "", bitis: v.bitis || "", ilerleme: Math.min(100, Math.max(0, Math.round(+v.ilerleme || 0))),
        notlar: (v.notlar || "").trim(), zaman: eski ? eski.zaman : new Date().toISOString(),
      });
      break;
    }
    case "sprint": {
      if (v.bit < v.bas) { alanHatasi(f, "bit", ceviri("m.bitis_tarihi_baslangictan_once_olama", null, "Bitiş tarihi başlangıçtan önce olamaz.")); return; }
      S.sprint = { ...S.sprint, ad: v.ad.trim() || S.sprint.ad, bas: v.bas, bit: v.bit, hedef: (v.hedef || "").trim(), kapasite: Math.max(1, +v.kapasite || 20) };
      break;
    }
    case "sprint-is":
      S.sprintIsleri.push({ id, baslik: v.baslik.trim(), puan: [1, 2, 3, 5, 8].includes(+v.puan) ? +v.puan : 3, proje: v.proje || "", durum: "todo", zaman: new Date().toISOString() });
      break;
    case "pomo-ayar": {
      if (!S.pomo) S.pomo = { ...POMO_DEFAULTS, stats: {}, bind: null };
      S.pomo.focus = Math.max(1, +v.focus || 25);
      S.pomo.short = Math.max(1, +v.short || 5);
      S.pomo.long = Math.max(1, +v.long || 15);
      S.pomo.cycle = Math.max(2, +v.cycle || 4);
      S.pomo.sound = v.sound || "on";
      S.pomo.auto = v.auto || "off";
      if (!pomo.calisiyor) { pomo.toplam = pomoSure(pomo.mod); pomo.kalan = pomo.toplam; }
      if (aktifView !== "home") pomoRender();
      break;
    }
    default: return;
  }
  if (f.dataset.form === "task" || f.dataset.form === "task-quick") {
    // Adından tarih alındıysa kısaltılmış adı ve tarihi göster
    const yeni = S.tasks[S.tasks.length - 1];
    const dogalMi = yeni && yeni.id === id && yeni.son && yeni.t !== v.t.trim();
    bilgiGoster(`${ceviri("m.gorev_eklendi", null, "Görev eklendi:")} ${(yeni && yeni.id === id ? yeni.t : v.t.trim()).slice(0, 40)}${dogalMi ? ` · ${gunEtiket(yeni.son)}` : ""}`);
  }
  f.reset();
  const parentDlg = f.closest("dialog");
  if (parentDlg && AUTOCLOSE.includes(parentDlg.id)) parentDlg.close();
  veriDegisti();
});

// Sadece gerçekten diyalogun DIŞINA (arka plana) tıklanınca kapat. Eskiden diyalog içindeki
// boşluğa tıklamak da pencereyi kapatıp yazılanları kaybettiriyordu.
document.addEventListener("click", e => {
  if (e.target.tagName !== "DIALOG" || !e.clientX && !e.clientY) return;
  const r = e.target.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
});

// Tek dakika saati: gece yarısında ve uyku dönüşünde sayfayı yeniden yükleme.
// Böylece sayaç, açık pencereler ve kullanıcının seçtiği başka tarihler korunur.
function gunuYenile() {
  const simdi = new Date();
  if (tarihKey(simdi) !== todayKey) {
    const bugunSecili = sel === todayKey;
    const buAyAcik = view.y === now.getFullYear() && view.m === now.getMonth();
    gunBilgileriniAyarla(simdi);
    if (bugunSecili) sel = todayKey;
    if (bugunSecili && buAyAcik) view = { y: now.getFullYear(), m: now.getMonth() };
    if (!S) return;
    otomatikBildirimler();
    ciz();
    pomoStatsGuncelle();
  } else if (S && aktifView === "home" && !document.hidden) {
    akisSaatGuncelle(simdi);
    dunya.ciz();
  }
}
function dakikaTakibi() {
  setTimeout(dakikaTakibi, 60000 - Date.now() % 60000);
  gunuYenile();
}
setTimeout(dakikaTakibi, 60000 - Date.now() % 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) gunuYenile(); });
window.addEventListener("pageshow", gunuYenile);

