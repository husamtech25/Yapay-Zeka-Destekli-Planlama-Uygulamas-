// =====================================================================
// AYVEX — Gerçek Three.js (WebGL) 3D Sahne Motoru
// 1) Giriş ekranı arka planı: GPU ışıklandırmalı 3D kristal + torus heykelleri
//    ve derinlikli yıldız alanı (Öğrenci/Çalışan renk geçişli, sıfır kart eğmesi).
// 2) 3D Odak Uzayı (Pomodoro): 360° döndürülebilir 3D odak gezegeni, canlı
//    enerji ilerleme halkası ve tamamlanan her Pomodoro için yörüngede 3D uydu.
//
// Three.js yalnızca ihtiyaç duyulduğunda dinamik import() ile yüklenir.
// =====================================================================
const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js";

let threeSozu = null;
function threeYukle() {
  if (!threeSozu) {
    threeSozu = import(THREE_URL).catch(e => {
      threeSozu = null;
      console.warn("[AYVEX 3D] Three.js yüklenemedi:", e);
      throw e;
    });
  }
  return threeSozu;
}

const azHareketMi = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

// Yumuşak radyal parıltılı parçacık dokusu (harici görsel gerektirmez)
function pariltiDokusu(THREE) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.28, "rgba(255,255,255,0.75)");
  g.addColorStop(0.65, "rgba(255,255,255,0.18)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// WebGL bağlamını güvenli kur
function rendererKur(THREE, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  return renderer;
}

// =====================================================================
// 1) GİRİŞ EKRANI 3D WEBGL ARKA PLANI
// =====================================================================
let girisSahne = null;

async function girisArkaPlanBaslat() {
  const auth = document.getElementById("auth");
  const canvas = document.getElementById("auth3dCanvas");
  if (!auth || !canvas || girisSahne) return;

  let THREE;
  try { THREE = await threeYukle(); } catch (e) { return; }
  if (!document.body.contains(canvas)) return;

  let renderer;
  try { renderer = rendererKur(THREE, canvas); } catch (e) { return; }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  camera.position.set(0, 0, 12.5);

  // Işıklar
  const ambient = new THREE.AmbientLight(0xdff7f2, 0.65);
  const keyLight = new THREE.PointLight(0x2bb8a8, 42, 40, 1.4);
  keyLight.position.set(-7, 5, 8);
  const rimLight = new THREE.PointLight(0x6ee7b7, 36, 40, 1.4);
  rimLight.position.set(8, -4, 7);
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.9);
  fillLight.position.set(0, 8, 10);
  scene.add(ambient, keyLight, rimLight, fillLight);

  // Sol heykel: çokyüzlü cam kristal + çift yörünge halkası + uydu
  const solGrup = new THREE.Group();
  const kristalMat = new THREE.MeshPhysicalMaterial({
    color: 0x18804a,
    emissive: 0x0b3b28,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0.88,
    flatShading: true,
  });
  const kristal = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 0), kristalMat);
  const kafesMat = new THREE.MeshBasicMaterial({ color: 0x6ee7b7, wireframe: true, transparent: true, opacity: 0.34 });
  const kafes = new THREE.Mesh(new THREE.IcosahedronGeometry(1.88, 1), kafesMat);
  const halkaMat = new THREE.MeshStandardMaterial({
    color: 0x2bb8a8, emissive: 0x18804a, emissiveIntensity: 0.55,
    roughness: 0.25, metalness: 0.75, transparent: true, opacity: 0.72,
  });
  const halka1 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.035, 16, 96), halkaMat);
  halka1.rotation.set(1.15, 0.35, 0);
  const halka2 = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.022, 12, 96), halkaMat);
  halka2.rotation.set(-0.85, 0.7, 0.3);
  const solUydu = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x6ee7b7, emissiveIntensity: 0.9, roughness: 0.2 })
  );
  solGrup.add(kristal, kafes, halka1, halka2, solUydu);
  scene.add(solGrup);

  // Sağ heykel: akışkan TorusKnot + yörünge halkası
  const sagGrup = new THREE.Group();
  const knotMat = new THREE.MeshPhysicalMaterial({
    color: 0x2bb8a8,
    emissive: 0x0d4f3d,
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.6,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  });
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.28, 128, 24), knotMat);
  const sagHalka = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.028, 14, 96), halkaMat);
  sagHalka.rotation.set(0.9, -0.5, 0);
  sagGrup.add(knot, sagHalka);
  scene.add(sagGrup);

  // Derinlikli 3D yıldız / enerji parçacıkları
  const ADET = 320;
  const pos = new Float32Array(ADET * 3);
  for (let i = 0; i < ADET; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 30;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 18;
    pos[i * 3 + 2] = -10 + Math.random() * 14;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0x6ee7b7,
    size: 0.22,
    map: pariltiDokusu(THREE),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Renk paletleri (Öğrenci ↔ Çalışan)
  const PALET = {
    student: {
      ana: new THREE.Color(0x18804a),
      vurgu: new THREE.Color(0x2bb8a8),
      acik: new THREE.Color(0x6ee7b7),
      koyu: new THREE.Color(0x0b3b28),
    },
    work: {
      ana: new THREE.Color(0xb45309),
      vurgu: new THREE.Color(0xf59e0b),
      acik: new THREE.Color(0xfde68a),
      koyu: new THREE.Color(0x522106),
    },
  };
  const aktifAna = PALET.student.ana.clone();
  const aktifVurgu = PALET.student.vurgu.clone();
  const aktifAcik = PALET.student.acik.clone();
  const aktifKoyu = PALET.student.koyu.clone();

  let fareX = 0, fareY = 0, yumX = 0, yumY = 0;
  let raf = 0, zaman = 0;

  const boyutla = () => {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 800;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    // Heykelleri ekran genişliğine göre giriş kartının yan boşluklarına yerleştir
    const kenar = Math.max(5.8, Math.min(8.4, camera.aspect * 4.55));
    solGrup.position.set(-kenar, 0.35, -1.2);
    sagGrup.position.set(kenar, -0.35, -1.4);
    const olcek = w < 900 ? 0.65 : 1;
    solGrup.scale.setScalar(olcek);
    sagGrup.scale.setScalar(olcek);
  };
  boyutla();
  window.addEventListener("resize", boyutla);
  auth.addEventListener("pointermove", e => {
    fareX = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
    fareY = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
  });

  const azHareket = azHareketMi();
  let sonAn = performance.now();

  const dongu = simdi => {
    raf = 0;
    if (auth.hidden || document.hidden) return;
    const dt = Math.min(0.05, (simdi - sonAn) / 1000);
    sonAn = simdi;
    if (!azHareket) zaman += dt;

    // Mod rengine yumuşak geçiş
    const hedef = auth.dataset.tur === "work" ? PALET.work : PALET.student;
    const karis = Math.min(1, dt * 4.5);
    aktifAna.lerp(hedef.ana, karis);
    aktifVurgu.lerp(hedef.vurgu, karis);
    aktifAcik.lerp(hedef.acik, karis);
    aktifKoyu.lerp(hedef.koyu, karis);

    kristalMat.color.copy(aktifAna);
    kristalMat.emissive.copy(aktifKoyu);
    kafesMat.color.copy(aktifAcik);
    halkaMat.color.copy(aktifVurgu);
    halkaMat.emissive.copy(aktifAna);
    knotMat.color.copy(aktifVurgu);
    knotMat.emissive.copy(aktifKoyu);
    solUydu.material.emissive.copy(aktifAcik);
    keyLight.color.copy(aktifVurgu);
    rimLight.color.copy(aktifAcik);
    starMat.color.copy(aktifAcik);

    // Pürüzsüz kamera paralaksı
    yumX += (fareX - yumX) * 0.04;
    yumY += (fareY - yumY) * 0.04;
    camera.position.x = yumX * 0.85;
    camera.position.y = -yumY * 0.55;
    camera.lookAt(0, 0, -1);

    // Şekillerin akıcı dönüşü
    kristal.rotation.set(zaman * 0.28, zaman * 0.42, 0);
    kafes.rotation.set(-zaman * 0.16, zaman * 0.24, zaman * 0.1);
    halka1.rotation.z = zaman * 0.35;
    halka2.rotation.z = -zaman * 0.25;
    solUydu.position.set(Math.cos(zaman * 0.9) * 2.35, Math.sin(zaman * 0.9) * 0.9, Math.sin(zaman * 0.9) * 2.1);

    knot.rotation.set(zaman * 0.24, zaman * 0.36, zaman * 0.12);
    sagHalka.rotation.z = -zaman * 0.3;
    stars.rotation.y = zaman * 0.025;
    stars.rotation.x = zaman * 0.01;

    renderer.render(scene, camera);
    if (!azHareket) raf = requestAnimationFrame(dongu);
  };

  const devamEt = () => {
    if (!raf && !auth.hidden && !document.hidden) {
      sonAn = performance.now();
      raf = requestAnimationFrame(dongu);
    }
  };
  document.addEventListener("visibilitychange", devamEt);
  if (typeof MutationObserver === "function") {
    new MutationObserver(devamEt).observe(auth, { attributes: true, attributeFilter: ["hidden"] });
  }
  girisSahne = { devamEt };
  devamEt();
}

// =====================================================================
// 2) 3D ODAK UZAYI (POMODORO TAM EKRAN WEBGL SAHNESİ)
// =====================================================================
let odakSahne = null;

async function odakSahneKur(canvas) {
  const THREE = await threeYukle();
  const renderer = rendererKur(THREE, canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050e14, 0.022);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 150);

  // Küresel yörünge kamera kontrolü (sürükle = 360° döndür, tekerlek = yakınlaştır)
  const kam = {
    theta: 0.4, phi: 1.28, r: 9.2,
    hTheta: 0.4, hPhi: 1.28, hR: 9.2,
    surukle: false, px: 0, py: 0,
  };
  const kameraGuncelle = () => {
    camera.position.set(
      kam.r * Math.sin(kam.phi) * Math.sin(kam.theta),
      kam.r * Math.cos(kam.phi),
      kam.r * Math.sin(kam.phi) * Math.cos(kam.theta)
    );
    camera.lookAt(0, 0, 0);
  };
  kameraGuncelle();

  canvas.addEventListener("pointerdown", e => {
    kam.surukle = true; kam.px = e.clientX; kam.py = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  });
  canvas.addEventListener("pointermove", e => {
    if (!kam.surukle) return;
    const dx = e.clientX - kam.px, dy = e.clientY - kam.py;
    kam.px = e.clientX; kam.py = e.clientY;
    kam.hTheta -= dx * 0.0075;
    kam.hPhi = Math.max(0.32, Math.min(Math.PI - 0.32, kam.hPhi - dy * 0.0075));
  });
  const birak = () => { kam.surukle = false; };
  canvas.addEventListener("pointerup", birak);
  canvas.addEventListener("pointercancel", birak);
  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    kam.hR = Math.max(5.2, Math.min(16.5, kam.hR + e.deltaY * 0.006));
  }, { passive: false });

  // Işıklandırma
  const ambient = new THREE.AmbientLight(0x9bd6e2, 0.55);
  const coreLight = new THREE.PointLight(0x2bb8a8, 38, 35, 1.3);
  coreLight.position.set(0, 0, 0);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
  keyLight.position.set(6, 9, 8);
  const backLight = new THREE.PointLight(0x7c5cf0, 26, 40, 1.4);
  backLight.position.set(-8, -5, -7);
  scene.add(ambient, coreLight, keyLight, backLight);

  // Merkez Odak Gezegeni (çekirdek + atmosfer kabuğu + enerji kafesi)
  const gezegenGrup = new THREE.Group();
  const cekirdekMat = new THREE.MeshPhysicalMaterial({
    color: 0x18804a,
    emissive: 0x0e4d3a,
    emissiveIntensity: 0.75,
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.14,
    flatShading: true,
  });
  const cekirdek = new THREE.Mesh(new THREE.IcosahedronGeometry(1.65, 2), cekirdekMat);
  const kafesMat = new THREE.MeshBasicMaterial({ color: 0x6ee7b7, wireframe: true, transparent: true, opacity: 0.26 });
  const kafes = new THREE.Mesh(new THREE.IcosahedronGeometry(1.92, 1), kafesMat);
  const atmoMat = new THREE.MeshBasicMaterial({
    color: 0x2bb8a8, transparent: true, opacity: 0.12, side: THREE.BackSide, blending: THREE.AdditiveBlending,
  });
  const atmosfer = new THREE.Mesh(new THREE.SphereGeometry(2.22, 32, 32), atmoMat);
  gezegenGrup.add(cekirdek, kafes, atmosfer);
  scene.add(gezegenGrup);

  // Dış dekoratif halka + Canlı ilerleme enerji halkası
  const ekvatorMat = new THREE.MeshStandardMaterial({
    color: 0x2bb8a8, emissive: 0x18804a, emissiveIntensity: 0.4,
    roughness: 0.3, metalness: 0.7, transparent: true, opacity: 0.35,
  });
  const tabanHalka = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.032, 16, 128), ekvatorMat);
  tabanHalka.rotation.x = Math.PI / 2;
  scene.add(tabanHalka);

  const ilerlemeMat = new THREE.MeshStandardMaterial({
    color: 0x6ee7b7, emissive: 0x2bb8a8, emissiveIntensity: 1.4,
    roughness: 0.15, metalness: 0.4,
  });
  let ilerlemeMesh = null;
  let sonOran = -1;
  function ilerlemeHalkasiCiz(oran) {
    const k = Math.max(0.015, Math.min(1, oran));
    if (Math.abs(k - sonOran) < 0.004 && ilerlemeMesh) return;
    sonOran = k;
    if (ilerlemeMesh) {
      scene.remove(ilerlemeMesh);
      ilerlemeMesh.geometry.dispose();
    }
    ilerlemeMesh = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.072, 16, 128, Math.PI * 2 * k), ilerlemeMat);
    ilerlemeMesh.rotation.x = Math.PI / 2;
    scene.add(ilerlemeMesh);
  }
  ilerlemeHalkasiCiz(0.05);

  // Tamamlanan Pomodoro uyduları (her tamamlanan tur = 1 yörüngedeki 3D uydu)
  const uyduGrup = new THREE.Group();
  scene.add(uyduGrup);
  const uydular = [];
  const UYDU_RENKLER = [0x6ee7b7, 0x38bdf8, 0xfbbf24, 0xc084fc, 0xfb7185, 0x2dd4bf];

  function uydulariEsitle(adet) {
    const hedef = Math.max(0, Math.min(16, +adet || 0));
    while (uydular.length > hedef) {
      const u = uydular.pop();
      uyduGrup.remove(u.kok);
    }
    while (uydular.length < hedef) {
      const i = uydular.length;
      const renk = UYDU_RENKLER[i % UYDU_RENKLER.length];
      const yorungeR = 3.55 + (i % 4) * 0.62 + Math.floor(i / 4) * 0.3;
      const egimX = ((i * 37) % 100 - 50) * 0.015;
      const egimZ = ((i * 53) % 100 - 50) * 0.015;

      const kok = new THREE.Group();
      kok.rotation.set(egimX, 0, egimZ);

      const iz = new THREE.Mesh(
        new THREE.TorusGeometry(yorungeR, 0.01, 8, 96),
        new THREE.MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.22 })
      );
      iz.rotation.x = Math.PI / 2;

      const kure = new THREE.Mesh(
        new THREE.SphereGeometry(0.16 + (i % 3) * 0.035, 20, 20),
        new THREE.MeshStandardMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.85, roughness: 0.2, metalness: 0.3 })
      );
      kok.add(iz, kure);
      uyduGrup.add(kok);
      uydular.push({ kok, kure, r: yorungeR, aci: i * 1.37, hiz: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 5) * 0.07) });
    }
  }

  // Derin uzay yıldız alanı (~900 yıldız)
  const YILDIZ = 900;
  const yPos = new Float32Array(YILDIZ * 3);
  const yCol = new Float32Array(YILDIZ * 3);
  const yRenk = [new THREE.Color(0xffffff), new THREE.Color(0x99f6e4), new THREE.Color(0xbae6fd), new THREE.Color(0xfde68a)];
  for (let i = 0; i < YILDIZ; i++) {
    const u = Math.random(), v = Math.random();
    const th = 2 * Math.PI * u, ph = Math.acos(2 * v - 1);
    const rr = 14 + Math.random() * 44;
    yPos[i * 3] = rr * Math.sin(ph) * Math.cos(th);
    yPos[i * 3 + 1] = rr * Math.cos(ph);
    yPos[i * 3 + 2] = rr * Math.sin(ph) * Math.sin(th);
    const c = yRenk[i % yRenk.length];
    yCol[i * 3] = c.r; yCol[i * 3 + 1] = c.g; yCol[i * 3 + 2] = c.b;
  }
  const yGeo = new THREE.BufferGeometry();
  yGeo.setAttribute("position", new THREE.BufferAttribute(yPos, 3));
  yGeo.setAttribute("color", new THREE.BufferAttribute(yCol, 3));
  const yildizlar = new THREE.Points(yGeo, new THREE.PointsMaterial({
    size: 0.34, map: pariltiDokusu(THREE), vertexColors: true, transparent: true, opacity: 0.88,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  scene.add(yildizlar);

  // Mod paletleri
  const MOD_PALET = {
    focusStudent: { ana: new THREE.Color(0x18804a), vurgu: new THREE.Color(0x2bb8a8), acik: new THREE.Color(0x6ee7b7) },
    focusWork:    { ana: new THREE.Color(0xb45309), vurgu: new THREE.Color(0xf59e0b), acik: new THREE.Color(0xfde68a) },
    short:        { ana: new THREE.Color(0x5b21b6), vurgu: new THREE.Color(0x8b5cf6), acik: new THREE.Color(0xc4b5fd) },
    long:         { ana: new THREE.Color(0x0369a1), vurgu: new THREE.Color(0x38bdf8), acik: new THREE.Color(0xbae6fd) },
  };
  const aAna = MOD_PALET.focusStudent.ana.clone();
  const aVurgu = MOD_PALET.focusStudent.vurgu.clone();
  const aAcik = MOD_PALET.focusStudent.acik.clone();

  let acik = false, raf = 0, zaman = 0, kutlama = 0, sonAn = performance.now();
  let durum = { mod: "focus", isModu: false, oran: 0, calisiyor: false, uydu: 0 };

  const boyutla = () => {
    const w = window.innerWidth || 1280, h = window.innerHeight || 800;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", () => { if (acik) boyutla(); });

  const dongu = simdi => {
    raf = 0;
    if (!acik || document.hidden) return;
    const dt = Math.min(0.05, (simdi - sonAn) / 1000);
    sonAn = simdi;
    const hiz = durum.calisiyor ? 1 : 0.32;
    if (!azHareketMi()) zaman += dt * hiz;

    const palet = durum.mod === "short" ? MOD_PALET.short
      : durum.mod === "long" ? MOD_PALET.long
      : durum.isModu ? MOD_PALET.focusWork : MOD_PALET.focusStudent;
    const k = Math.min(1, dt * 4);
    aAna.lerp(palet.ana, k);
    aVurgu.lerp(palet.vurgu, k);
    aAcik.lerp(palet.acik, k);

    cekirdekMat.color.copy(aAna);
    cekirdekMat.emissive.copy(aAna);
    kafesMat.color.copy(aAcik);
    atmoMat.color.copy(aVurgu);
    ekvatorMat.color.copy(aVurgu);
    ilerlemeMat.color.copy(aAcik);
    ilerlemeMat.emissive.copy(aVurgu);
    coreLight.color.copy(aVurgu);

    // Kutlama darbesi (Pomodoro bitince)
    if (kutlama > 0) kutlama = Math.max(0, kutlama - dt * 1.4);
    const nabiz = 1 + (durum.calisiyor ? Math.sin(zaman * 2.2) * 0.025 : 0) + kutlama * 0.18;
    gezegenGrup.scale.setScalar(nabiz);
    cekirdek.rotation.set(zaman * 0.18, zaman * 0.3, 0);
    kafes.rotation.set(-zaman * 0.12, -zaman * 0.2, 0);
    yildizlar.rotation.y += dt * 0.014;

    for (const u of uydular) {
      u.aci += dt * u.hiz * (durum.calisiyor ? 1.15 : 0.45);
      u.kure.position.set(Math.cos(u.aci) * u.r, 0, Math.sin(u.aci) * u.r);
    }

    // Sürüklenmiyorsa kamera çok hafif süzülsün
    if (!kam.surukle && !azHareketMi()) kam.hTheta += dt * 0.045;
    kam.theta += (kam.hTheta - kam.theta) * 0.09;
    kam.phi += (kam.hPhi - kam.phi) * 0.09;
    kam.r += (kam.hR - kam.r) * 0.09;
    kameraGuncelle();

    renderer.render(scene, camera);
    raf = requestAnimationFrame(dongu);
  };

  return {
    goster(yeniDurum) {
      acik = true;
      boyutla();
      this.guncelle(yeniDurum);
      if (!raf) { sonAn = performance.now(); raf = requestAnimationFrame(dongu); }
    },
    gizle() {
      acik = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    },
    guncelle(d) {
      if (!d) return;
      const oncekiUydu = durum.uydu;
      durum = { ...durum, ...d };
      if (durum.uydu > oncekiUydu && oncekiUydu >= 0 && acik) kutlama = 1;
      ilerlemeHalkasiCiz(durum.oran);
      uydulariEsitle(durum.uydu);
    },
    kameraSifirla() {
      kam.hTheta = 0.4; kam.hPhi = 1.28; kam.hR = 9.2;
    },
  };
}

async function odakAc(durum) {
  const overlay = document.getElementById("odak3dOverlay");
  const canvas = document.getElementById("odak3dCanvas");
  if (!overlay || !canvas) return false;
  try {
    if (!odakSahne) odakSahne = await odakSahneKur(canvas);
    odakSahne.goster(durum);
    return true;
  } catch (e) {
    console.warn("[AYVEX 3D] 3D Odak açılamadı:", e);
    return false;
  }
}

function odakKapat() {
  if (odakSahne) odakSahne.gizle();
}

function odakGuncelle(durum) {
  if (odakSahne) odakSahne.guncelle(durum);
}

function odakKameraSifirla() {
  if (odakSahne) odakSahne.kameraSifirla();
}

window.AYVEX_3D = { girisArkaPlanBaslat, odakAc, odakKapat, odakGuncelle, odakKameraSifirla };

// Giriş ekranı açıksa WebGL arka planını başlat (tarayıcı boşta kalınca, ilk çizimi bekletmeden)
const authEl = document.getElementById("auth");
if (authEl && !authEl.hidden) {
  const baslat = () => girisArkaPlanBaslat();
  if (document.readyState === "complete") setTimeout(baslat, 60);
  else addEventListener("load", () => setTimeout(baslat, 60), { once: true });
}
