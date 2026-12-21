// =====================================================================
// AYVEX — Gerçek Three.js (WebGL) 3D Sahne Motoru
// 1) Giriş ekranı arka planı: GPU ışıklandırmalı 3D kristal + torus heykelleri
//    ve derinlikli yıldız alanı (Öğrenci/Çalışan renk geçişli, sıfır kart eğmesi).
// 2) 3D Odak Uzayı (Pomodoro) — iki değiştirilebilir 3D sahne:
//    - "masa": Gerçekçi PBR dokulu, yumuşak gölgeli Lo-Fi 3D Çalışma Odası
//      (ahşap akustik duvar, gizli LED ışık, gece penceresi, ceviz masa,
//      mimar lambası, 3D fotoğraf çerçevesi, detaylı laptop + fare, mantar
//      altlıklı kupa, ciltli kitap yığını, botanik saksı; sıfır çakışma).
//    - "saat": 3D Mekanik Saat / Dişli Çarklar (stüdyo ortam yansımalı).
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

const hareketTercihi = window.matchMedia?.("(prefers-reduced-motion: reduce)");
const azHareketMi = () => !!hareketTercihi?.matches;

// Yumuşak radyal parıltılı parçacık dokusu
function pariltiDokusu(THREE) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.28, "rgba(255,255,255,0.72)");
  g.addColorStop(0.65, "rgba(255,255,255,0.16)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Stüdyo yansıma ortam haritası (metal, cam ve seramik yüzeylere gerçekçi parlama verir)
function ortamHaritasiUret(THREE, renderer) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#1c3342");
  g.addColorStop(0.35, "#2a4452");
  g.addColorStop(0.52, "#101e27");
  g.addColorStop(1, "#070e14");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  // Yumuşak sıcak tavan / pencere yansıma şeritleri
  const spot = (x, y, rx, ry, renk) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    rg.addColorStop(0, renk);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  spot(130, 68, 95, 42, "rgba(255,222,168,0.85)");
  spot(370, 74, 110, 48, "rgba(130,220,235,0.55)");
  spot(256, 132, 160, 26, "rgba(255,205,140,0.28)");
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

// Prosedürel yüksek çözünürlüklü ceviz ahşap dokusu (1024×1024 renk + bump)
function ahsapDokulari(THREE, aniso) {
  const w = 1024, h = 1024;
  const col = document.createElement("canvas"); col.width = w; col.height = h;
  const cCtx = col.getContext("2d");
  const bump = document.createElement("canvas"); bump.width = w; bump.height = h;
  const bCtx = bump.getContext("2d");

  cCtx.fillStyle = "#5c3b26";
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 2) {
    const dalga = Math.sin(y * 0.024) * 0.5 + Math.sin(y * 0.07) * 0.3 + Math.cos(y * 0.009) * 0.2;
    const ton = Math.round(dalga * 14);
    const r = Math.max(40, Math.min(130, 92 + ton));
    const g = Math.max(25, Math.min(90, 59 + Math.round(ton * 0.72)));
    const b = Math.max(15, Math.min(62, 38 + Math.round(ton * 0.5)));
    cCtx.fillStyle = `rgb(${r},${g},${b})`;
    cCtx.fillRect(0, y, w, 2);

    const bv = Math.max(85, Math.min(175, 128 + ton * 2));
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, w, 2);
  }
  for (let i = 0; i < 68; i++) {
    const y0 = (i / 68) * h + Math.sin(i * 4.1) * 9;
    cCtx.strokeStyle = i % 3 === 0 ? "rgba(38,20,10,0.32)" : "rgba(132,88,54,0.18)";
    cCtx.lineWidth = 1.2 + (i % 3) * 0.9;
    cCtx.beginPath();
    for (let x = 0; x <= w; x += 32) {
      const yy = y0 + Math.sin(x * 0.011 + i) * 7;
      if (x === 0) cCtx.moveTo(x, yy); else cCtx.lineTo(x, yy);
    }
    cCtx.stroke();
    bCtx.strokeStyle = "rgba(65,65,65,0.34)";
    bCtx.lineWidth = 1.4;
    bCtx.stroke();
  }
  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = aniso;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = aniso;
  return { map, bumpMap };
}

// Dokulu keçe masa pedi + dikiş kenarlığı dokusu
function keceDokusu(THREE, aniso) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 640;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1a252d";
  ctx.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 16000; i++) {
    const x = (i * 131) % 1024, y = (i * 257) % 640;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.032)" : "rgba(0,0,0,0.07)";
    ctx.fillRect(x, y, 2, 1);
  }
  ctx.strokeStyle = "rgba(180,206,216,0.17)";
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 9]);
  ctx.strokeRect(22, 22, 980, 596);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

// Köşeleri yuvarlatılmış 3D levha geometrisi (masa tablası, keçe ped vb.)
function yuvarlakLevhaGeo(THREE, genislik, derinlik, kalinlik, r) {
  const s = new THREE.Shape();
  const hw = genislik / 2, hd = derinlik / 2;
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: kalinlik, bevelEnabled: true, bevelThickness: Math.min(0.018, kalinlik * 0.25), bevelSize: Math.min(0.018, r * 0.25), bevelSegments: 3,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

// WebGL bağlamını güvenli kur
function rendererKur(THREE, canvas, golgeli) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  // Dokunmatik ekranlarda yüksek piksel yoğunluğunun GPU maliyetini sınırla.
  const dokunmatik = window.matchMedia?.("(pointer: coarse)")?.matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dokunmatik ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  if (golgeli) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  return renderer;
}

function etkilesimIsaretle(nesne, ad) {
  nesne.traverse(ch => { if (ch.isMesh) ch.userData.etkilesim = ad; });
}
function golgeAyarla(nesne, dok = true, al = true) {
  nesne.traverse(ch => { if (ch.isMesh) { ch.castShadow = dok; ch.receiveShadow = al; } });
}

function resimYukle(kaynak, cb) {
  if (!kaynak || typeof kaynak !== "string" || !kaynak.startsWith("data:image/")) { cb(null); return; }
  const img = new Image();
  img.onload = () => cb(img);
  img.onerror = () => cb(null);
  img.src = kaynak;
}
function kaplaCiz(ctx, img, w, h) {
  const ir = img.width / (img.height || 1);
  const cr = w / h;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (ir > cr) { sw = img.height * cr; sx = (img.width - sw) / 2; }
  else { sh = img.width / cr; sy = (img.height - sh) / 2; }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

// =====================================================================
// 1) GİRİŞ EKRANI 3D WEBGL ARKA PLANI
// =====================================================================
let girisSahne = null;

async function girisArkaPlanBaslat() {
  const auth = document.getElementById("auth");
  const canvas = document.getElementById("auth3dCanvas");
  if (!auth || auth.hidden || !canvas || girisSahne) return;

  let THREE;
  try { THREE = await threeYukle(); } catch (e) { return; }
  if (auth.hidden || girisSahne || !document.body.contains(canvas)) return;

  let renderer;
  try { renderer = rendererKur(THREE, canvas, false); } catch (e) { return; }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  camera.position.set(0, 0, 12.5);

  const ambient = new THREE.AmbientLight(0xdff7f2, 0.65);
  const keyLight = new THREE.PointLight(0x2bb8a8, 42, 40, 1.4);
  keyLight.position.set(-7, 5, 8);
  const rimLight = new THREE.PointLight(0x6ee7b7, 36, 40, 1.4);
  rimLight.position.set(8, -4, 7);
  const fillLight = new THREE.DirectionalLight(0xffffff, 0.9);
  fillLight.position.set(0, 8, 10);
  scene.add(ambient, keyLight, rimLight, fillLight);

  const solGrup = new THREE.Group();
  const kristalMat = new THREE.MeshPhysicalMaterial({
    color: 0x18804a, emissive: 0x0b3b28, emissiveIntensity: 0.45,
    roughness: 0.18, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12,
    transparent: true, opacity: 0.88, flatShading: true,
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

  const sagGrup = new THREE.Group();
  const knotMat = new THREE.MeshPhysicalMaterial({
    color: 0x2bb8a8, emissive: 0x0d4f3d, emissiveIntensity: 0.42,
    roughness: 0.16, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.1,
  });
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.28, 128, 24), knotMat);
  const sagHalka = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.028, 14, 96), halkaMat);
  sagHalka.rotation.set(0.9, -0.5, 0);
  sagGrup.add(knot, sagHalka);
  scene.add(sagGrup);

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
    color: 0x6ee7b7, size: 0.22, map: pariltiDokusu(THREE),
    transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  const PALET = {
    student: { ana: new THREE.Color(0x18804a), vurgu: new THREE.Color(0x2bb8a8), acik: new THREE.Color(0x6ee7b7), koyu: new THREE.Color(0x0b3b28) },
    work:    { ana: new THREE.Color(0xb45309), vurgu: new THREE.Color(0xf59e0b), acik: new THREE.Color(0xfde68a), koyu: new THREE.Color(0x522106) },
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
    const kenar = Math.max(5.8, Math.min(8.4, camera.aspect * 4.55));
    solGrup.position.set(-kenar, 0.35, -1.2);
    sagGrup.position.set(kenar, -0.35, -1.4);
    const olcek = w < 900 ? 0.65 : 1;
    solGrup.scale.setScalar(olcek);
    sagGrup.scale.setScalar(olcek);
  };
  boyutla();
  window.addEventListener("resize", () => { if (!auth.hidden) { boyutla(); devamEt(); } });
  auth.addEventListener("pointermove", e => {
    fareX = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
    fareY = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
  });


  let sonAn = performance.now();

  const dongu = simdi => {
    raf = 0;
    if (auth.hidden || document.hidden) return;
    const dt = Math.min(0.05, (simdi - sonAn) / 1000);
    sonAn = simdi;
    const azHareket = azHareketMi();
    if (!azHareket) zaman += dt;

    const hedef = auth.dataset.tur === "work" ? PALET.work : PALET.student;
    const karis = azHareket ? 1 : Math.min(1, dt * 4.5);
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

    yumX += (fareX - yumX) * 0.04;
    yumY += (fareY - yumY) * 0.04;
    camera.position.x = yumX * 0.85;
    camera.position.y = -yumY * 0.55;
    camera.lookAt(0, 0, -1);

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
  hareketTercihi?.addEventListener?.("change", devamEt);
  if (typeof MutationObserver === "function") {
    new MutationObserver(devamEt).observe(auth, { attributes: true, attributeFilter: ["hidden", "data-tur"] });
  }
  girisSahne = { devamEt };
  devamEt();
}

// =====================================================================
// 2A) GERÇEKÇİ 3D ÇALIŞMA ODASI + MASA DİORAMASI ("masa")
// Masa üst yüzeyi y = 0.00 (6.4 × 3.2 birim: x ∈ [-3.2, 3.2], z ∈ [-1.6, 1.6])
// Her nesne ayrı bir bölgede, sıfır çakışma ile yerleştirilmiştir.
// =====================================================================
function masaSahnesiKur(THREE, parilti, aniso) {
  const kok = new THREE.Group();
  kok.position.set(0, 0.35, 0);

  const ahsap = ahsapDokulari(THREE, aniso);
  const ahsapMat = new THREE.MeshStandardMaterial({
    map: ahsap.map, bumpMap: ahsap.bumpMap, bumpScale: 0.018,
    roughness: 0.44, metalness: 0.06,
  });
  const koyuAhsapMat = new THREE.MeshStandardMaterial({
    map: ahsap.map, bumpMap: ahsap.bumpMap, bumpScale: 0.015,
    color: 0xb88b6d, roughness: 0.56, metalness: 0.05,
  });
  const celikKoyuMat = new THREE.MeshStandardMaterial({ color: 0x1a2229, roughness: 0.34, metalness: 0.84 });
  const pirincMat = new THREE.MeshStandardMaterial({ color: 0xd9ae62, roughness: 0.24, metalness: 0.88 });

  // ---- ODA ORTAMI: zemin + halı + arka duvar + dikey akustik çıtalar + gece penceresi ----
  const odaGrup = new THREE.Group();
  const zemin = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 18),
    new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.78, metalness: 0.06 })
  );
  zemin.rotation.x = -Math.PI / 2;
  zemin.position.y = -1.78;
  zemin.receiveShadow = true;

  const hali = new THREE.Mesh(
    yuvarlakLevhaGeo(THREE, 7.6, 4.6, 0.04, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x18252e, roughness: 0.94, metalness: 0.02 })
  );
  hali.position.set(0, -1.76, 0.1);
  hali.receiveShadow = true;

  const arkaDuvar = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 12),
    new THREE.MeshStandardMaterial({ color: 0x141f27, roughness: 0.88, metalness: 0.04 })
  );
  arkaDuvar.position.set(0, 3.2, -2.05);
  arkaDuvar.receiveShadow = true;

  // Süpürgelik
  const supurgelik = new THREE.Mesh(new THREE.BoxGeometry(24, 0.22, 0.08), koyuAhsapMat);
  supurgelik.position.set(0, -1.67, -2.01);

  // Dikey akustik ceviz duvar çıtaları (sağ ve sol bloklar)
  const citaGeo = new THREE.BoxGeometry(0.11, 5.4, 0.06);
  for (let i = 0; i < 12; i++) {
    const citaSag = new THREE.Mesh(citaGeo, koyuAhsapMat);
    citaSag.position.set(1.55 + i * 0.19, 1.15, -2.01);
    citaSag.castShadow = true; citaSag.receiveShadow = true;
    odaGrup.add(citaSag);
  }
  for (let i = 0; i < 6; i++) {
    const citaSol = new THREE.Mesh(citaGeo, koyuAhsapMat);
    citaSol.position.set(-4.15 + i * 0.19, 1.15, -2.01);
    citaSol.castShadow = true; citaSol.receiveShadow = true;
    odaGrup.add(citaSol);
  }

  // Gece manzaralı modern duvar penceresi (arka sol-orta: x = -1.1)
  const pencereGrup = new THREE.Group();
  pencereGrup.position.set(-1.15, 2.05, -2.0);
  const pCanvas = document.createElement("canvas"); pCanvas.width = 256; pCanvas.height = 192;
  const pCtx = pCanvas.getContext("2d");
  const pg = pCtx.createLinearGradient(0, 0, 0, 192);
  pg.addColorStop(0, "#071320"); pg.addColorStop(0.65, "#10283c"); pg.addColorStop(1, "#1b3d4e");
  pCtx.fillStyle = pg; pCtx.fillRect(0, 0, 256, 192);
  // Ay ışığı + yıldızlar + uzak şehir silueti
  const ayG = pCtx.createRadialGradient(192, 48, 4, 192, 48, 52);
  ayG.addColorStop(0, "rgba(255,248,225,0.95)"); ayG.addColorStop(0.28, "rgba(180,225,245,0.32)"); ayG.addColorStop(1, "rgba(0,0,0,0)");
  pCtx.fillStyle = ayG; pCtx.fillRect(130, 0, 126, 110);
  pCtx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 28; i++) pCtx.fillRect((i * 47 + 13) % 244, (i * 29 + 9) % 120, 1.8, 1.8);
  pCtx.fillStyle = "#08141e";
  [18, 34, 24, 48, 30, 42, 22, 36, 26].forEach((bh, i) => {
    pCtx.fillRect(i * 28, 192 - bh, 26, bh);
    pCtx.fillStyle = "rgba(255,214,135,0.55)";
    if (i % 2 === 0) pCtx.fillRect(i * 28 + 6, 192 - bh + 8, 4, 4);
    if (i % 3 === 1) pCtx.fillRect(i * 28 + 14, 192 - bh + 14, 4, 4);
    pCtx.fillStyle = "#08141e";
  });
  const pTex = new THREE.CanvasTexture(pCanvas); pTex.colorSpace = THREE.SRGBColorSpace;
  const pCam = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshBasicMaterial({ map: pTex }));
  const pKasaMat = new THREE.MeshStandardMaterial({ color: 0x162028, roughness: 0.4, metalness: 0.7 });
  const pUst = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.1, 0.12), pKasaMat); pUst.position.y = 1.15;
  const pAlt = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.12, 0.18), pKasaMat); pAlt.position.set(0, -1.15, 0.03);
  const pSol = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.12), pKasaMat); pSol.position.x = -1.64;
  const pSag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.12), pKasaMat); pSag.position.x = 1.64;
  const pOrta = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.24, 0.08), pKasaMat); pOrta.position.z = 0.02;
  pencereGrup.add(pCam, pUst, pAlt, pSol, pSag, pOrta);

  // Masa arkası gizli LED duvar şeridi (sıcak/vurgu rengi duvarı yıkar)
  const ledSeritMat = new THREE.MeshBasicMaterial({ color: 0x2bb8a8 });
  const ledSerit = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.035, 0.03), ledSeritMat);
  ledSerit.position.set(0, -0.02, -1.64);
  const duvarLedIsik = new THREE.PointLight(0x2bb8a8, 12, 7.5, 1.5);
  duvarLedIsik.position.set(0, 0.55, -1.72);

  odaGrup.add(zemin, hali, arkaDuvar, supurgelik, pencereGrup, ledSerit, duvarLedIsik);
  kok.add(odaGrup);

  // ---- CEVİZ ÇALIŞMA MASASI (6.4 × 3.2, üst yüzey tam y = 0.00) ----
  const masaGrup = new THREE.Group();
  const tabla = new THREE.Mesh(yuvarlakLevhaGeo(THREE, 6.4, 3.2, 0.16, 0.14), ahsapMat);
  tabla.position.y = -0.095;
  tabla.castShadow = true; tabla.receiveShadow = true;

  // Sağlam endüstriyel çelik kızak ayaklar + arka travers
  const kizakAyak = x => {
    const g = new THREE.Group(); g.position.x = x;
    const on = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.62, 0.085), celikKoyuMat); on.position.set(0, -0.97, 1.15);
    const arka = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.62, 0.085), celikKoyuMat); arka.position.set(0, -0.97, -1.15);
    const alt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 2.42), celikKoyuMat); alt.position.set(0, -1.75, 0);
    const ust = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 2.42), celikKoyuMat); ust.position.set(0, -0.2, 0);
    g.add(on, arka, alt, ust);
    return g;
  };
  const travers = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.07, 0.07), celikKoyuMat);
  travers.position.set(0, -0.32, -1.15);
  masaGrup.add(tabla, kizakAyak(-2.65), kizakAyak(2.65), travers);
  golgeAyarla(masaGrup, true, true);
  kok.add(masaGrup);

  // ---- DOKULU KEÇE MASA PEDİ (ortada: x ∈ [-1.36, 1.38], z ∈ [-0.88, 0.88]) ----
  const pedMat = new THREE.MeshStandardMaterial({ map: keceDokusu(THREE, aniso), roughness: 0.92, metalness: 0.02 });
  const ped = new THREE.Mesh(yuvarlakLevhaGeo(THREE, 2.74, 1.76, 0.018, 0.09), pedMat);
  ped.position.set(0.01, 0.012, 0.02);
  ped.receiveShadow = true;
  kok.add(ped);

  // ---- 1) MİMAR MASA LAMBASI (Sol arka köşe: x = -2.44, z = -1.02 — tıklanabilir: "lamba") ----
  const lambaGrup = new THREE.Group();
  lambaGrup.position.set(-2.44, 0, -1.02);
  const lambaMat = new THREE.MeshStandardMaterial({ color: 0x1d2d37, roughness: 0.3, metalness: 0.65 });
  const tabanAlt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.39, 0.065, 32), lambaMat); tabanAlt.position.y = 0.032;
  const tabanUst = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.04, 32), pirincMat); tabanUst.position.y = 0.082;
  // Çift paralel pirinç alt kol
  for (const dz of [-0.035, 0.035]) {
    const kol = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 1.34, 12), pirincMat);
    kol.position.set(-0.08, 0.72, dz);
    kol.rotation.z = 0.16;
    lambaGrup.add(kol);
  }
  const eklem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 18), pirincMat);
  eklem.rotation.x = Math.PI / 2;
  eklem.position.set(-0.2, 1.36, 0);
  const ustKol = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.06, 14), pirincMat);
  ustKol.position.set(0.26, 1.62, 0.12);
  ustKol.rotation.z = -1.06;
  ustKol.rotation.y = -0.22;
  const boyun = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.16, 20), pirincMat);
  boyun.position.set(0.75, 1.82, 0.25);
  boyun.rotation.set(0.18, 0, 0.42);
  // Şekillendirilmiş metal abajur (LatheGeometry — pürüzsüz çan formu)
  const abajurPts = [
    new THREE.Vector2(0.08, 0.26), new THREE.Vector2(0.15, 0.22),
    new THREE.Vector2(0.28, 0.06), new THREE.Vector2(0.39, -0.16),
  ];
  const abajur = new THREE.Mesh(
    new THREE.LatheGeometry(abajurPts, 32),
    new THREE.MeshStandardMaterial({ color: 0x1b2c36, roughness: 0.28, metalness: 0.62, side: THREE.DoubleSide })
  );
  abajur.position.set(0.84, 1.66, 0.28);
  abajur.rotation.set(0.2, 0, 0.42);
  const ampulMat = new THREE.MeshBasicMaterial({ color: 0xffe4aa });
  const ampul = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 20), ampulMat);
  ampul.position.set(0.87, 1.56, 0.29);

  // Gerçek gölge atan SpotLight (abajurdan masaya sıcak koni ışığı!)
  const lambaHedef = new THREE.Object3D();
  lambaHedef.position.set(2.1, 0, 1.15);
  const lambaIsik = new THREE.SpotLight(0xffcf7a, 28, 12, Math.PI * 0.36, 0.58, 1.35);
  lambaIsik.position.set(0.88, 1.54, 0.3);
  lambaIsik.target = lambaHedef;
  lambaIsik.castShadow = true;
  lambaIsik.shadow.mapSize.set(2048, 2048);
  lambaIsik.shadow.bias = -0.0004;
  lambaIsik.shadow.radius = 3.5;
  lambaGrup.add(tabanAlt, tabanUst, eklem, ustKol, boyun, abajur, ampul, lambaIsik, lambaHedef);
  golgeAyarla(lambaGrup, true, true);
  ampul.castShadow = false;
  etkilesimIsaretle(lambaGrup, "lamba");
  kok.add(lambaGrup);

  // ---- 2) GERÇEKÇİ 3D FOTOĞRAF ÇERÇEVESİ (Sol orta: x = -2.26, z = 0.22 — sıfır çakışma, tıklanabilir: "cerceve") ----
  const cerceveGrup = new THREE.Group();
  cerceveGrup.position.set(-2.26, 0, 0.22);
  cerceveGrup.rotation.y = 0.52;
  const cKasa = new THREE.Group();
  cKasa.position.set(0, 0.41, 0);
  cKasa.rotation.x = -0.16;
  const cArka = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.03), koyuAhsapMat);
  const cUst = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.045, 0.055), pirincMat); cUst.position.set(0, 0.39, 0.01);
  const cAlt = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.045, 0.055), pirincMat); cAlt.position.set(0, -0.39, 0.01);
  const cSol = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.78, 0.055), pirincMat); cSol.position.set(-0.31, 0, 0.01);
  const cSag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.78, 0.055), pirincMat); cSag.position.set(0.31, 0, 0.01);
  const cAyak = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.025), koyuAhsapMat);
  cAyak.position.set(0, 0.21, -0.15);
  cAyak.rotation.x = 0.35;

  const cerceveCanvas = document.createElement("canvas");
  cerceveCanvas.width = 256; cerceveCanvas.height = 320;
  const cCtx = cerceveCanvas.getContext("2d");
  const cerceveDoku = new THREE.CanvasTexture(cerceveCanvas);
  cerceveDoku.colorSpace = THREE.SRGBColorSpace;
  cerceveDoku.anisotropy = aniso;
  let cerceveResimObj = null, sonCerceveKaynak = "";

  function cerceveCiz() {
    if (cerceveResimObj) {
      kaplaCiz(cCtx, cerceveResimObj, 256, 320);
    } else {
      const g = cCtx.createLinearGradient(0, 0, 0, 320);
      g.addColorStop(0, "#0b2230"); g.addColorStop(0.58, "#164e5c"); g.addColorStop(1, "#2bb8a8");
      cCtx.fillStyle = g; cCtx.fillRect(0, 0, 256, 320);
      cCtx.fillStyle = "rgba(255,244,210,0.92)";
      cCtx.beginPath(); cCtx.arc(185, 76, 22, 0, Math.PI * 2); cCtx.fill();
      cCtx.fillStyle = "#0b1d26";
      cCtx.beginPath(); cCtx.moveTo(0, 320); cCtx.lineTo(88, 178); cCtx.lineTo(165, 256); cCtx.lineTo(256, 162); cCtx.lineTo(256, 320); cCtx.closePath(); cCtx.fill();
      cCtx.fillStyle = "rgba(255,255,255,0.82)";
      cCtx.font = "600 18px sans-serif"; cCtx.textAlign = "center"; cCtx.fillText("AYVEX", 128, 292);
    }
    cCtx.strokeStyle = "rgba(248,245,238,0.92)";
    cCtx.lineWidth = 14;
    cCtx.strokeRect(7, 7, 242, 306);
    cerceveDoku.needsUpdate = true;
  }
  cerceveCiz();

  const cFoto = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.72), new THREE.MeshStandardMaterial({
    map: cerceveDoku, roughness: 0.16, metalness: 0.05,
  }));
  cFoto.position.z = 0.018;
  cKasa.add(cArka, cUst, cAlt, cSol, cSag, cFoto);
  cerceveGrup.add(cKasa, cAyak);
  golgeAyarla(cerceveGrup, true, true);
  etkilesimIsaretle(cerceveGrup, "cerceve");
  kok.add(cerceveGrup);

  // ---- 3) MİNİ MASA POMODORO SAYACI (Sol ön: x = -2.02, z = 1.02 — sıfır çakışma, tıklanabilir: "sayac") ----
  const sayacGrup = new THREE.Group();
  sayacGrup.position.set(-2.02, 0, 1.02);
  sayacGrup.rotation.y = 0.42;
  const sStand = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.04, 28), celikKoyuMat);
  sStand.position.y = 0.02;
  const sKasa = new THREE.Group();
  sKasa.position.set(0, 0.24, 0);
  sKasa.rotation.x = -0.34;
  const sGovde = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.11, 32), celikKoyuMat);
  sGovde.rotation.x = Math.PI / 2;
  const sCerceve = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 12, 48), pirincMat);
  sCerceve.position.z = 0.055;
  const sKadran = new THREE.Mesh(new THREE.CircleGeometry(0.24, 32), new THREE.MeshStandardMaterial({ color: 0x0a161e, roughness: 0.2 }));
  sKadran.position.z = 0.057;
  const sayacHalkaMat = new THREE.MeshBasicMaterial({ color: 0x2bb8a8 });
  const sayacHalka = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.018, 10, 48), sayacHalkaMat);
  sayacHalka.position.z = 0.062;
  const sayacNokta = new THREE.Mesh(new THREE.CircleGeometry(0.032, 16), sayacHalkaMat);
  sayacNokta.position.z = 0.064;
  sKasa.add(sGovde, sCerceve, sKadran, sayacHalka, sayacNokta);
  sayacGrup.add(sStand, sKasa);
  golgeAyarla(sayacGrup, true, true);
  etkilesimIsaretle(sayacGrup, "sayac");
  kok.add(sayacGrup);

  // ---- 4) DETAYLI ALÜMİNYUM LAPTOP + GERÇEK 3D TUŞLAR (Ortada ped üstünde: x = -0.18, z = -0.06 — tıklanabilir: "laptop") ----
  const laptopGrup = new THREE.Group();
  laptopGrup.position.set(-0.18, 0.028, -0.06);
  const aluMat = new THREE.MeshStandardMaterial({ color: 0xc2d0d8, roughness: 0.24, metalness: 0.85 });
  // Taban üst yüzeyi y = 0.066; klavye tepsisi ve touchpad temizce bunun üzerinde (sıfır Z-fighting!)
  const laptopAlt = new THREE.Mesh(yuvarlakLevhaGeo(THREE, 1.92, 1.26, 0.048, 0.07), aluMat);
  laptopAlt.position.y = 0.03;

  // Klavye yatağı + hafif arka aydınlatma zemini
  const klavyeYatak = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.008, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x0d141a, roughness: 0.72, metalness: 0.25 })
  );
  klavyeYatak.position.set(0, 0.070, -0.12);
  const klavyeIsikMat = new THREE.MeshBasicMaterial({ color: 0x2bb8a8, transparent: true, opacity: 0.24 });
  const klavyeIsikPlaka = new THREE.Mesh(new THREE.PlaneGeometry(1.50, 0.56), klavyeIsikMat);
  klavyeIsikPlaka.rotation.x = -Math.PI / 2;
  klavyeIsikPlaka.position.set(0, 0.0748, -0.12);

  // Gerçek fiziksel 3D tuşlar (5 sıra, 62 tuş, tek InstancedMesh — 60 FPS!)
  const tusVeri = [];
  const satirDuzeni = [
    { adet: 14, h: 0.066 }, // Esc / F1..F12
    { adet: 14, h: 0.088 }, // 1..0 Backspace
    { adet: 13, h: 0.088 }, // Tab Q..P
    { adet: 12, h: 0.088 }, // Caps A..Enter
    { adet: 7,  h: 0.094 }, // Ctrl Alt Space Alt Ctrl
  ];
  const kGenis = 1.48, kBoslukX = 0.014, kBoslukZ = 0.016;
  let zCur = -0.12 - 0.54 / 2;
  satirDuzeni.forEach((satir, r) => {
    const zMid = zCur + satir.h / 2;
    const netW = kGenis - kBoslukX * (satir.adet - 1);
    let xCur = -kGenis / 2;
    for (let k = 0; k < satir.adet; k++) {
      let w = netW / satir.adet;
      if (r === 4 && k === 3) w = netW * 0.42;
      else if (r === 4) w = (netW * 0.58) / (satir.adet - 1);
      else if (r === 2 && k === 0) w = (netW / satir.adet) * 1.25;
      else if (r === 2 && k > 0) w = (netW - (netW / satir.adet) * 1.25) / (satir.adet - 1);
      else if (r === 3 && (k === 0 || k === satir.adet - 1)) w = (netW / satir.adet) * 1.35;
      else if (r === 3) w = (netW - (netW / satir.adet) * 2.7) / (satir.adet - 2);
      tusVeri.push({ x: xCur + w / 2, z: zMid, w: w * 0.96, d: satir.h * 0.92, y: 0.082 });
      xCur += w + kBoslukX;
    }
    zCur += satir.h + kBoslukZ;
  });

  const tusGeo = new THREE.BoxGeometry(1, 0.016, 1);
  const tusMat = new THREE.MeshStandardMaterial({ color: 0x1c252d, roughness: 0.42, metalness: 0.18 });
  const tuslarMesh = new THREE.InstancedMesh(tusGeo, tusMat, tusVeri.length);
  tuslarMesh.castShadow = true;
  tuslarMesh.receiveShadow = true;
  const tusDummy = new THREE.Object3D();
  function tuslariYerlestir(basiliIdx) {
    for (let i = 0; i < tusVeri.length; i++) {
      const t = tusVeri[i];
      tusDummy.position.set(t.x, i === basiliIdx ? t.y - 0.007 : t.y, t.z);
      tusDummy.scale.set(t.w, 1, t.d);
      tusDummy.updateMatrix();
      tuslarMesh.setMatrixAt(i, tusDummy.matrix);
    }
    tuslarMesh.instanceMatrix.needsUpdate = true;
  }
  tuslariYerlestir(-1);

  // Yan hoparlör ızgaraları (Z-fighting olmadan kasanın 2mm üzerinde)
  const izgaraMat = new THREE.MeshStandardMaterial({ color: 0x3b4954, roughness: 0.8, metalness: 0.4 });
  const solIzgara = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.003, 0.56), izgaraMat); solIzgara.position.set(-0.855, 0.068, -0.12);
  const sagIzgara = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.003, 0.56), izgaraMat); sagIzgara.position.set(0.855, 0.068, -0.12);

  // Cam Touchpad (kasanın temizce üzerinde — sıfır Z-fighting)
  const touchPad = new THREE.Mesh(
    yuvarlakLevhaGeo(THREE, 0.58, 0.34, 0.004, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x9eb0bc, roughness: 0.18, metalness: 0.72 })
  );
  touchPad.position.set(0, 0.070, 0.39);

  const mentese = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.48, 20), celikKoyuMat);
  mentese.rotation.z = Math.PI / 2;
  mentese.position.set(0, 0.072, -0.61);

  // 1024×640 Retina HD Laptop Ekranı
  const ekranCanvas = document.createElement("canvas");
  ekranCanvas.width = 1024; ekranCanvas.height = 640;
  const eCtx = ekranCanvas.getContext("2d");
  eCtx.scale(2, 2);
  const ekranDoku = new THREE.CanvasTexture(ekranCanvas);
  ekranDoku.colorSpace = THREE.SRGBColorSpace;
  ekranDoku.anisotropy = aniso;
  let pcResimObj = null, sonPcKaynak = "", sonEkranImza = "";

  const KOD_SATIRLAR = [
    "const focus = new AYVEX.Session(25);",
    "async function solve(problem) {",
    "  const plan = decompose(problem);",
    "  for (const step of plan.steps) {",
    "    await focus.execute(step);",
    "    metrics.record(step.duration);",
    "  }",
    "  return { status: 'SHIPPED', xp: +120 };",
    "}",
    "if (timer.remaining === 0) spawnReward();",
    "// Deep work mode: zero distractions",
    "git commit -m 'feat: level up skills'",
  ];

  function ekranCiz(durum, renkHex, zaman) {
    const mod = durum.ekranMod || "gorev";
    const kodKare = mod === "kod" ? Math.floor(zaman * (durum.calisiyor ? 3.5 : 0.4)) : 0;
    const gorevMetni = (durum.gorevler || []).map(g => (g.done ? "1" : "0") + g.t).join("|");
    const imza = `${mod}|${Math.round(durum.oran * 100)}|${durum.sure || ""}|${renkHex}|${kodKare}|${gorevMetni}|${pcResimObj ? 1 : 0}`;
    if (imza === sonEkranImza) return;
    sonEkranImza = imza;

    const W = 512, H = 320;
    eCtx.clearRect(0, 0, W, H);
    if (mod === "foto" && pcResimObj) {
      kaplaCiz(eCtx, pcResimObj, W, H);
      const grad = eCtx.createLinearGradient(0, H - 86, 0, H);
      grad.addColorStop(0, "rgba(5,14,20,0)"); grad.addColorStop(1, "rgba(5,14,20,0.86)");
      eCtx.fillStyle = grad; eCtx.fillRect(0, H - 86, W, 86);
    } else {
      eCtx.fillStyle = "#081720"; eCtx.fillRect(0, 0, W, H);
      eCtx.fillStyle = "rgba(255,255,255,0.05)"; eCtx.fillRect(0, 0, W, 38);
      ["#ff6b5b", "#f0b840", renkHex].forEach((c, i) => {
        eCtx.fillStyle = c; eCtx.beginPath(); eCtx.arc(24 + i * 18, 19, 5.5, 0, Math.PI * 2); eCtx.fill();
      });
      eCtx.fillStyle = "rgba(215,238,244,0.78)"; eCtx.font = "700 15px sans-serif"; eCtx.textAlign = "right";
      eCtx.fillText(`AYVEX · ${durum.sure || "25:00"}`, W - 20, 24);
      eCtx.textAlign = "left";

      if (mod === "kod") {
        eCtx.font = "600 16px monospace";
        for (let i = 0; i < 9; i++) {
          const idx = (i + kodKare) % KOD_SATIRLAR.length;
          const satir = KOD_SATIRLAR[idx];
          eCtx.fillStyle = "rgba(120,160,175,0.45)"; eCtx.fillText(String(idx + 1).padStart(2, "0"), 18, 68 + i * 24);
          eCtx.fillStyle = i === 4 ? renkHex : satir.startsWith("//") ? "rgba(130,175,185,0.55)" : "#d6eef2";
          eCtx.fillText(satir, 50, 68 + i * 24);
        }
      } else if (mod === "foto") {
        eCtx.strokeStyle = "rgba(255,255,255,0.22)"; eCtx.setLineDash([8, 6]); eCtx.lineWidth = 2;
        eCtx.strokeRect(42, 64, W - 84, 178); eCtx.setLineDash([]);
        eCtx.fillStyle = renkHex; eCtx.font = "700 22px sans-serif"; eCtx.textAlign = "center";
        eCtx.fillText("PC Duvar Kağıdı", W / 2, 146);
        eCtx.fillStyle = "rgba(210,234,240,0.72)"; eCtx.font = "500 15px sans-serif";
        eCtx.fillText(durum.fotoIpucu || "Alttaki PC Foto düğmesinden fotoğraf yükle", W / 2, 178);
        eCtx.textAlign = "left";
      } else {
        const liste = (durum.gorevler || []).slice(0, 5);
        if (!liste.length) {
          eCtx.fillStyle = "rgba(210,234,240,0.72)"; eCtx.font = "600 18px sans-serif"; eCtx.textAlign = "center";
          eCtx.fillText(durum.bosGorev || "Odaklanmaya hazırsın!", W / 2, 158); eCtx.textAlign = "left";
        } else {
          liste.forEach((g, i) => {
            const y = 58 + i * 40;
            eCtx.fillStyle = i === 0 && !g.done ? "rgba(43,184,168,0.16)" : "rgba(255,255,255,0.045)";
            eCtx.fillRect(20, y, W - 40, 32);
            eCtx.fillStyle = g.done ? "#22c55e" : renkHex; eCtx.font = "700 16px sans-serif";
            eCtx.fillText(g.done ? "✓" : "○", 32, y + 22);
            eCtx.fillStyle = g.done ? "rgba(180,210,218,0.5)" : "#e8f6f8"; eCtx.font = "600 15px sans-serif";
            const metin = String(g.t || "").slice(0, 38) + (String(g.t || "").length > 38 ? "…" : "");
            eCtx.fillText(metin, 58, y + 22);
          });
        }
      }
    }
    eCtx.fillStyle = "rgba(255,255,255,0.16)"; eCtx.fillRect(24, H - 30, W - 48, 10);
    eCtx.fillStyle = renkHex; eCtx.fillRect(24, H - 30, Math.max(10, Math.round((W - 48) * Math.max(0, Math.min(1, durum.oran)))), 10);
    if (mod === "foto" && pcResimObj) {
      eCtx.fillStyle = "#ffffff"; eCtx.font = "700 18px sans-serif"; eCtx.fillText(durum.sure || "25:00", 24, H - 40);
    }
    ekranDoku.needsUpdate = true;
  }

  const kapakGrup = new THREE.Group();
  kapakGrup.position.set(0, 0.068, -0.61);
  kapakGrup.rotation.x = -0.22;
  const kapakDis = new THREE.Mesh(yuvarlakLevhaGeo(THREE, 1.92, 1.22, 0.036, 0.06), aluMat);
  kapakDis.rotation.x = Math.PI / 2;
  kapakDis.position.y = 0.61;
  const ekranCerceve = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 1.13), new THREE.MeshStandardMaterial({ color: 0x0a1014, roughness: 0.25 }));
  ekranCerceve.position.set(0, 0.61, 0.030);
  const ekran = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.04), new THREE.MeshBasicMaterial({ map: ekranDoku }));
  ekran.position.set(0, 0.60, 0.033);
  const kameraNokta = new THREE.Mesh(new THREE.CircleGeometry(0.015, 12), new THREE.MeshBasicMaterial({ color: 0x3b6070 }));
  kameraNokta.position.set(0, 1.15, 0.034);
  const ekranIsik = new THREE.PointLight(0x2bb8a8, 3.2, 3.8, 1.8);
  ekranIsik.position.set(0, 0.56, 0.42);
  kapakGrup.add(kapakDis, ekranCerceve, ekran, kameraNokta, ekranIsik);
  laptopGrup.add(laptopAlt, klavyeYatak, klavyeIsikPlaka, tuslarMesh, solIzgara, sagIzgara, touchPad, mentese, kapakGrup);
  golgeAyarla(laptopGrup, true, true);
  ekran.castShadow = false;
  klavyeIsikPlaka.castShadow = false;
  etkilesimIsaretle(laptopGrup, "laptop");
  kok.add(laptopGrup);
  let sonBasiliTus = -1;

  // ---- 5) KABLOSUZ ERGONOMİK FARE (Pedin sağında: x = 1.08, z = 0.24 — sıfır çakışma) ----
  const fareGrup = new THREE.Group();
  fareGrup.position.set(1.08, 0.028, 0.24);
  fareGrup.rotation.y = -0.14;
  const fareGovde = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), celikKoyuMat);
  fareGovde.scale.set(0.84, 0.62, 1.38);
  const fareTeker = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.045, 12), pirincMat);
  fareTeker.rotation.z = Math.PI / 2;
  fareTeker.position.set(0, 0.088, -0.075);
  fareGrup.add(fareGovde, fareTeker);
  golgeAyarla(fareGrup, true, true);
  kok.add(fareGrup);

  // ---- 6) MANTAR ALTLIK + SERAMİK KAHVE KUPASI (Sağ ön: x = 1.88, z = 0.98 — sıfır çakışma, tıklanabilir: "kupa") ----
  const kupaGrup = new THREE.Group();
  kupaGrup.position.set(1.88, 0, 0.98);
  const altlik = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.29, 0.028, 28),
    new THREE.MeshStandardMaterial({ color: 0x9c7248, roughness: 0.88, metalness: 0.02 })
  );
  altlik.position.y = 0.014;
  // LatheGeometry yumuşak kavisli seramik kupa
  const kupaPts = [
    new THREE.Vector2(0.0, 0.03), new THREE.Vector2(0.175, 0.03),
    new THREE.Vector2(0.205, 0.14), new THREE.Vector2(0.215, 0.36),
    new THREE.Vector2(0.205, 0.44), new THREE.Vector2(0.185, 0.44),
    new THREE.Vector2(0.18, 0.38),
  ];
  const seramikMat = new THREE.MeshPhysicalMaterial({ color: 0xeee9df, roughness: 0.18, metalness: 0.02, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const kupaGovde = new THREE.Mesh(new THREE.LatheGeometry(kupaPts, 32), seramikMat);
  const kulp = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 14, 28, Math.PI), seramikMat);
  kulp.position.set(0.20, 0.24, 0);
  kulp.rotation.z = -Math.PI / 2;
  // Latte köpüklü kahve yüzeyi
  const kahveC = document.createElement("canvas"); kahveC.width = kahveC.height = 128;
  const kCtx = kahveC.getContext("2d");
  const kg = kCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  kg.addColorStop(0, "#6d4227"); kg.addColorStop(0.65, "#422413"); kg.addColorStop(1, "#2a150a");
  kCtx.fillStyle = kg; kCtx.fillRect(0, 0, 128, 128);
  kCtx.fillStyle = "rgba(242,226,204,0.65)";
  kCtx.beginPath(); kCtx.arc(64, 58, 18, 0, Math.PI * 2); kCtx.fill();
  const kahveTex = new THREE.CanvasTexture(kahveC); kahveTex.colorSpace = THREE.SRGBColorSpace;
  const kahve = new THREE.Mesh(new THREE.CircleGeometry(0.182, 28), new THREE.MeshStandardMaterial({ map: kahveTex, roughness: 0.14 }));
  kahve.rotation.x = -Math.PI / 2;
  kahve.position.y = 0.395;
  kupaGrup.add(altlik, kupaGovde, kulp, kahve);
  golgeAyarla(kupaGrup, true, true);
  etkilesimIsaretle(kupaGrup, "kupa");

  let buharBoost = 0;
  const buharlar = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: parilti, color: 0xf4ede4, transparent: true, opacity: 0.22, depthWrite: false,
    }));
    sp.scale.setScalar(0.24);
    kupaGrup.add(sp);
    buharlar.push({ sp, faz: i / 8 });
  }
  kok.add(kupaGrup);

  // ---- 7) BOTANİK SAKSI BİTKİSİ (Sağ arka köşe: x = 2.66, z = -1.08 — sıfır çakışma) ----
  const saksiGrup = new THREE.Group();
  saksiGrup.position.set(2.66, 0, -1.08);
  const saksiPts = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.24, 0.16), new THREE.Vector2(0.23, 0.36),
    new THREE.Vector2(0.25, 0.39), new THREE.Vector2(0.21, 0.39),
  ];
  const saksi = new THREE.Mesh(
    new THREE.LatheGeometry(saksiPts, 24),
    new THREE.MeshStandardMaterial({ color: 0xbe6d4c, roughness: 0.68, metalness: 0.04 })
  );
  const toprak = new THREE.Mesh(new THREE.CircleGeometry(0.205, 20), new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.96 }));
  toprak.rotation.x = -Math.PI / 2; toprak.position.y = 0.35;
  const yaprakMat = new THREE.MeshStandardMaterial({ color: 0x26794c, roughness: 0.48, metalness: 0.04, side: THREE.DoubleSide });
  const yaprakKoyuMat = new THREE.MeshStandardMaterial({ color: 0x1a5937, roughness: 0.52, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const ic = i < 4;
    const aci = (i / (ic ? 4 : 5)) * Math.PI * 2 + (ic ? 0.35 : 0);
    const yaprakG = new THREE.Group();
    yaprakG.position.set(Math.cos(aci) * (ic ? 0.04 : 0.08), 0.34, Math.sin(aci) * (ic ? 0.04 : 0.08));
    yaprakG.rotation.y = -aci;
    const sap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, ic ? 0.28 : 0.34, 6), yaprakKoyuMat);
    sap.position.set(0.05, ic ? 0.14 : 0.15, 0);
    sap.rotation.z = ic ? -0.25 : -0.52;
    const yaprak = new THREE.Mesh(new THREE.SphereGeometry(ic ? 0.105 : 0.125, 10, 8), ic ? yaprakMat : yaprakKoyuMat);
    yaprak.scale.set(1.45, 0.16, 0.68);
    yaprak.position.set(ic ? 0.14 : 0.24, ic ? 0.29 : 0.28, 0);
    yaprak.rotation.z = ic ? -0.35 : -0.72;
    yaprakG.add(sap, yaprak);
    saksiGrup.add(yaprakG);
  }
  saksiGrup.add(saksi, toprak);
  golgeAyarla(saksiGrup, true, true);
  kok.add(saksiGrup);

  // ---- 8) TAMAMLANAN POMODORO CİLTLİ KİTAP YIĞINI (Sağ orta: x = 1.96, z = -0.36 — sıfır çakışma) ----
  const odulGrup = new THREE.Group();
  odulGrup.position.set(1.96, 0, -0.36);
  kok.add(odulGrup);
  const oduller = [];
  const KITAP_RENK = [0x1f7a6e, 0xc77d24, 0x4c3f91, 0xa8383b, 0x266387, 0x2d6a4f];

  function odulEsitle(adet) {
    const hedef = Math.max(0, Math.min(16, +adet || 0));
    while (oduller.length > hedef) { odulGrup.remove(oduller.pop()); }
    while (oduller.length < hedef) {
      const i = oduller.length;
      const renk = KITAP_RENK[i % KITAP_RENK.length];
      let parca;
      if (i < 8) {
        parca = new THREE.Group();
        const kw = 0.88 - (i % 3) * 0.045;
        const kd = 0.62 - (i % 2) * 0.035;
        const kh = 0.115;
        const kapakMat = new THREE.MeshStandardMaterial({ color: renk, roughness: 0.62, metalness: 0.08 });
        const sayfaMat = new THREE.MeshStandardMaterial({ color: 0xede6d8, roughness: 0.88 });
        const ustKapak = new THREE.Mesh(new THREE.BoxGeometry(kw, 0.018, kd), kapakMat); ustKapak.position.y = kh / 2 - 0.009;
        const altKapak = new THREE.Mesh(new THREE.BoxGeometry(kw, 0.018, kd), kapakMat); altKapak.position.y = -kh / 2 + 0.009;
        const sirt = new THREE.Mesh(new THREE.CylinderGeometry(kh / 2, kh / 2, kd, 12, 1, false, Math.PI, Math.PI), kapakMat);
        sirt.rotation.x = Math.PI / 2; sirt.position.x = -kw / 2;
        const altinBant = new THREE.Mesh(new THREE.BoxGeometry(0.012, kh * 0.68, 0.03), pirincMat);
        altinBant.position.set(-kw / 2 - kh / 2 + 0.004, 0, kd * 0.25);
        const sayfalar = new THREE.Mesh(new THREE.BoxGeometry(kw - 0.03, kh - 0.034, kd - 0.035), sayfaMat);
        sayfalar.position.x = 0.015;
        parca.add(ustKapak, altKapak, sirt, altinBant, sayfalar);
        parca.position.set(0, kh / 2 + i * (kh + 0.002), 0);
        parca.rotation.y = ((i % 2 === 0 ? 1 : -1) * (0.04 + (i % 4) * 0.035));
        golgeAyarla(parca, true, true);
      } else {
        const k = i - 8;
        parca = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.11, 0),
          new THREE.MeshStandardMaterial({ color: renk, emissive: renk, emissiveIntensity: 0.7, roughness: 0.18, metalness: 0.45 })
        );
        const aci = (k / 8) * Math.PI * 2;
        parca.position.set(-2.02 + Math.cos(aci) * 3.1, 1.45 + (k % 2) * 0.3, 0.18 + Math.sin(aci) * 1.8);
      }
      odulGrup.add(parca);
      oduller.push(parca);
    }
  }

  const LAMBA_MOD = {
    sicak:  { renk: new THREE.Color(0xffcc75), guc: 30 },
    net:    { renk: new THREE.Color(0xedf7ff), guc: 34 },
    mor:    { renk: new THREE.Color(0xc084fc), guc: 26 },
    kapali: { renk: new THREE.Color(0x22333d), guc: 0 },
  };

  return {
    kok,
    varsayilanKam: { theta: 0.36, phi: 1.16, r: 9.2, tx: 0, ty: 0.38, tz: -0.1 },
    pcKam: { theta: 0.02, phi: 1.38, r: 3.05, tx: -0.18, ty: 1.0, tz: -0.52 },
    kahveTazele() { buharBoost = 1; },
    resimleriEsitle(pcFoto, cerceveFoto) {
      if (pcFoto !== sonPcKaynak) {
        sonPcKaynak = pcFoto || "";
        resimYukle(sonPcKaynak, img => { pcResimObj = img; sonEkranImza = ""; });
      }
      if (cerceveFoto !== sonCerceveKaynak) {
        sonCerceveKaynak = cerceveFoto || "";
        resimYukle(sonCerceveKaynak, img => { cerceveResimObj = img; cerceveCiz(); });
      }
    },
    guncelle(dt, zaman, durum, renkler, kutlama) {
      const lm = LAMBA_MOD[durum.lambaMod] || LAMBA_MOD.sicak;
      lambaIsik.color.lerp(lm.renk, Math.min(1, dt * 6));
      const hedefGuc = lm.guc === 0 ? 0 : (lm.guc * (durum.calisiyor ? 1.08 : 0.84) + kutlama * 12);
      lambaIsik.intensity += (hedefGuc - lambaIsik.intensity) * Math.min(1, dt * 6);
      ampulMat.color.copy(lm.guc === 0 ? new THREE.Color(0x24343e) : lambaIsik.color);

      ekranIsik.color.copy(renkler.vurgu);
      klavyeIsikMat.color.copy(renkler.vurgu);
      ledSeritMat.color.copy(renkler.vurgu);
      duvarLedIsik.color.copy(renkler.vurgu);
      sayacHalkaMat.color.copy(durum.calisiyor ? renkler.acik : renkler.vurgu);
      ekranCiz(durum, "#" + renkler.vurgu.getHexString(), zaman);

      // Kod modunda sayaç çalışırken gerçek 3D tuşlar hafifçe basılıp kalkar
      const basili = (durum.calisiyor && durum.ekranMod === "kod")
        ? Math.floor(zaman * 7.5) * 17 % tusVeri.length
        : -1;
      if (basili !== sonBasiliTus) { sonBasiliTus = basili; tuslariYerlestir(basili); }

      if (buharBoost > 0) buharBoost = Math.max(0, buharBoost - dt * 0.35);
      for (const b of buharlar) {
        const t = (b.faz + zaman * (0.2 + buharBoost * 0.25)) % 1;
        b.sp.position.set(Math.sin(t * 5 + b.faz * 6) * 0.06, 0.45 + t * (0.68 + buharBoost * 0.35), Math.cos(t * 4) * 0.045);
        b.sp.material.opacity = Math.sin(t * Math.PI) * (0.22 + buharBoost * 0.32);
        b.sp.scale.setScalar(0.14 + t * (0.22 + buharBoost * 0.14));
      }

      for (let i = 8; i < oduller.length; i++) oduller[i].rotation.y = zaman * 0.9 + i;
    },
    odulEsitle,
  };
}

// =====================================================================
// 2B) 3D MEKANİK SAAT / DİŞLİ ÇARKLAR ("saat")
// =====================================================================
function disliGeometri(THREE, disSayisi, icYaricap, disYaricap, kalinlik, delikYaricap) {
  const s = new THREE.Shape();
  const adim = (Math.PI * 2) / disSayisi;
  for (let i = 0; i < disSayisi; i++) {
    const a0 = i * adim, a1 = a0 + adim * 0.18, a2 = a0 + adim * 0.30, a3 = a0 + adim * 0.62, a4 = a0 + adim * 0.74;
    const pts = [
      [Math.cos(a0) * icYaricap, Math.sin(a0) * icYaricap],
      [Math.cos(a1) * icYaricap, Math.sin(a1) * icYaricap],
      [Math.cos(a2) * disYaricap, Math.sin(a2) * disYaricap],
      [Math.cos(a3) * disYaricap, Math.sin(a3) * disYaricap],
      [Math.cos(a4) * icYaricap, Math.sin(a4) * icYaricap],
    ];
    if (i === 0) s.moveTo(pts[0][0], pts[0][1]); else s.lineTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) s.lineTo(pts[k][0], pts[k][1]);
  }
  s.closePath();

  const merkezDelik = new THREE.Path();
  merkezDelik.absarc(0, 0, delikYaricap, 0, Math.PI * 2, true);
  s.holes.push(merkezDelik);

  if (icYaricap > 0.72) {
    const bR = icYaricap * 0.21, bUzak = icYaricap * 0.56;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = new THREE.Path();
      p.absarc(Math.cos(a) * bUzak, Math.sin(a) * bUzak, bR, 0, Math.PI * 2, true);
      s.holes.push(p);
    }
  }
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: kalinlik, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function saatSahnesiKur(THREE) {
  const kok = new THREE.Group();
  kok.position.set(0, 0.72, 0);

  const cerceveMat = new THREE.MeshStandardMaterial({ color: 0x355060, emissive: 0x0c1a22, emissiveIntensity: 0.35, roughness: 0.24, metalness: 0.88 });
  const disHalka = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.14, 20, 96), cerceveMat);
  const icHalka = new THREE.Mesh(new THREE.TorusGeometry(2.74, 0.032, 14, 96), new THREE.MeshStandardMaterial({
    color: 0xd9ae62, roughness: 0.22, metalness: 0.9,
  }));
  const arkaPlaka = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 2.95, 64),
    new THREE.MeshStandardMaterial({ color: 0x09161e, roughness: 0.55, metalness: 0.4, transparent: true, opacity: 0.62, side: THREE.DoubleSide })
  );
  arkaPlaka.position.z = -0.32;
  kok.add(disHalka, icHalka, arkaPlaka);

  const anaIsaretMat = new THREE.MeshStandardMaterial({ color: 0xe6f4f6, emissive: 0x2bb8a8, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.7 });
  const inceIsaretMat = new THREE.MeshStandardMaterial({ color: 0x7b98a6, roughness: 0.4, metalness: 0.6 });
  for (let i = 0; i < 60; i++) {
    const ana = i % 5 === 0, aci = (i / 60) * Math.PI * 2;
    const cubuk = new THREE.Mesh(new THREE.BoxGeometry(ana ? 0.055 : 0.022, ana ? 0.24 : 0.11, 0.04), ana ? anaIsaretMat : inceIsaretMat);
    const r = ana ? 2.66 : 2.72;
    cubuk.position.set(Math.sin(aci) * r, Math.cos(aci) * r, 0.12);
    cubuk.rotation.z = -aci;
    kok.add(cubuk);
  }

  const pirincMat = new THREE.MeshStandardMaterial({ color: 0xe6b96e, emissive: 0x3d280b, emissiveIntensity: 0.28, roughness: 0.22, metalness: 0.88 });
  const celikMat = new THREE.MeshStandardMaterial({ color: 0xd0e4ee, emissive: 0x203b4a, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.88 });
  const vurguCarkMat = new THREE.MeshStandardMaterial({ color: 0x2bb8a8, emissive: 0x0e4d3a, emissiveIntensity: 0.42, roughness: 0.22, metalness: 0.76 });

  const carklar = [
    { mesh: new THREE.Mesh(disliGeometri(THREE, 18, 1.08, 1.24, 0.14, 0.22), vurguCarkMat), x: 0, y: 0, z: -0.04, oran: 1.0, faz: 0 },
    { mesh: new THREE.Mesh(disliGeometri(THREE, 12, 0.72, 0.86, 0.13, 0.16), pirincMat), x: 1.38, y: 1.34, z: -0.04, oran: -1.5, faz: 0.26 },
    { mesh: new THREE.Mesh(disliGeometri(THREE, 10, 0.60, 0.74, 0.13, 0.14), celikMat), x: -1.28, y: -1.24, z: -0.04, oran: -1.8, faz: 0.12 },
    { mesh: new THREE.Mesh(disliGeometri(THREE, 14, 0.80, 0.94, 0.11, 0.18), pirincMat), x: -1.36, y: 1.22, z: -0.18, oran: 1.28, faz: 0.4 },
    { mesh: new THREE.Mesh(disliGeometri(THREE, 8, 0.46, 0.60, 0.12, 0.12), celikMat), x: 1.32, y: -1.16, z: -0.16, oran: 2.25, faz: 0.2 },
  ];
  for (const c of carklar) {
    c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.z = c.faz;
    const percin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 16), celikMat);
    percin.rotation.x = Math.PI / 2; percin.position.set(c.x, c.y, c.z + 0.03);
    kok.add(c.mesh, percin);
  }

  const yayMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x2bb8a8, emissiveIntensity: 1.25, roughness: 0.2, metalness: 0.4 });
  let yayMesh = null, sonOran = -1;
  function yayCiz(oran) {
    const k = Math.max(0.012, Math.min(1, oran));
    if (Math.abs(k - sonOran) < 0.004 && yayMesh) return;
    sonOran = k;
    if (yayMesh) { kok.remove(yayMesh); yayMesh.geometry.dispose(); }
    yayMesh = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.058, 14, 128, Math.PI * 2 * k), yayMat);
    yayMesh.position.z = 0.15; yayMesh.rotation.z = Math.PI / 2; yayMesh.scale.x = -1;
    kok.add(yayMesh);
  }
  yayCiz(0.05);

  const ibreGrup = new THREE.Group(); ibreGrup.position.z = 0.22;
  const ibreGovde = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.95, 0.045), pirincMat); ibreGovde.position.y = 0.82;
  ibreGrup.add(ibreGovde);

  const saniyeGrup = new THREE.Group(); saniyeGrup.position.z = 0.28;
  const saniyeMat = new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x2bb8a8, emissiveIntensity: 1.1, roughness: 0.2 });
  const saniyeGovde = new THREE.Mesh(new THREE.BoxGeometry(0.032, 2.55, 0.03), saniyeMat); saniyeGovde.position.y = 0.92;
  const merkezKapak = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.14, 24), celikMat);
  merkezKapak.rotation.x = Math.PI / 2; merkezKapak.position.z = 0.26;
  saniyeGrup.add(saniyeGovde);
  kok.add(ibreGrup, saniyeGrup, merkezKapak);

  const tasGrup = new THREE.Group(); kok.add(tasGrup);
  const taslar = [];
  function odulEsitle(adet) {
    const hedef = Math.max(0, Math.min(16, +adet || 0));
    while (taslar.length > hedef) { tasGrup.remove(taslar.pop()); }
    while (taslar.length < hedef) {
      const i = taslar.length, aci = (i / 16) * Math.PI * 2;
      const tas = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.13, 0),
        new THREE.MeshStandardMaterial({ color: 0x6ee7b7, emissive: 0x2bb8a8, emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.35 })
      );
      tas.position.set(Math.sin(aci) * 3.55, Math.cos(aci) * 3.55, 0.08);
      tasGrup.add(tas); taslar.push(tas);
    }
  }

  let mekanikHiz = 0, carkAci = 0, saniyeAci = 0;

  return {
    kok,
    varsayilanKam: { theta: 0.18, phi: 1.48, r: 12.2, tx: 0, ty: 0.1, tz: 0 },
    guncelle(dt, zaman, durum, renkler, kutlama) {
      vurguCarkMat.color.copy(renkler.vurgu); vurguCarkMat.emissive.copy(renkler.ana);
      yayMat.color.copy(renkler.acik); yayMat.emissive.copy(renkler.vurgu);
      saniyeMat.color.copy(renkler.acik); saniyeMat.emissive.copy(renkler.vurgu);
      anaIsaretMat.emissive.copy(renkler.vurgu);

      const hedefHiz = durum.calisiyor ? 1 : 0;
      mekanikHiz += (hedefHiz - mekanikHiz) * Math.min(1, dt * 5);
      carkAci += dt * 0.55 * mekanikHiz;
      saniyeAci += dt * ((Math.PI * 2) / 60) * mekanikHiz;

      for (const c of carklar) c.mesh.rotation.z = c.faz + carkAci * c.oran;
      ibreGrup.rotation.z = -durum.oran * Math.PI * 2;
      saniyeGrup.rotation.z = -saniyeAci;
      yayCiz(durum.oran);

      kok.scale.setScalar(1 + kutlama * 0.1);
      for (let i = 0; i < taslar.length; i++) {
        taslar[i].rotation.y = zaman * 1.1 + i;
        taslar[i].material.color.copy(renkler.acik);
        taslar[i].material.emissive.copy(renkler.vurgu);
      }
    },
    odulEsitle,
  };
}

// =====================================================================
// 2) 3D ODAK UZAYI ORTAK KONTROLCÜ ("masa" ↔ "saat" + Raycaster)
// =====================================================================
let odakSahne = null;
let odakKurulum = null;
let odakIstek = 0;

// Sekme arka plandayken bekleyen kareyi iptal et. Yeniden görünür olduğunda
// yalnızca açık sahneyi başlat ve gizli geçen süreyi animasyona ekleme.
function odakDongusu(cizKare) {
  let acik = false, raf = null, sonAn = 0;
  function kare(simdi) {
    raf = null;
    if (!acik || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0, (simdi - sonAn) / 1000));
    sonAn = simdi;
    cizKare(dt);
    if (acik && !document.hidden) raf = requestAnimationFrame(kare);
  }
  function esitle() {
    if (!acik || document.hidden) {
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
    } else if (raf === null) {
      sonAn = performance.now();
      raf = requestAnimationFrame(kare);
    }
  }
  document.addEventListener("visibilitychange", esitle);
  return goster => { acik = goster; esitle(); };
}

async function odakSahneKur(canvas) {
  const THREE = await threeYukle();
  const renderer = rendererKur(THREE, canvas, true);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x09131a, 0.028);
  scene.environment = ortamHaritasiUret(THREE, renderer);
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 150);

  const kam = {
    theta: 0.36, phi: 1.16, r: 9.2, tx: 0, ty: 0.38, tz: -0.1,
    hTheta: 0.36, hPhi: 1.16, hR: 9.2, hTx: 0, hTy: 0.38, hTz: -0.1,
    surukle: false, px: 0, py: 0, basX: 0, basY: 0,
  };
  const kameraGuncelle = () => {
    camera.position.set(
      kam.tx + kam.r * Math.sin(kam.phi) * Math.sin(kam.theta),
      kam.ty + kam.r * Math.cos(kam.phi),
      kam.tz + kam.r * Math.sin(kam.phi) * Math.cos(kam.theta)
    );
    camera.lookAt(kam.tx, kam.ty, kam.tz);
  };
  kameraGuncelle();

  const raycaster = new THREE.Raycaster();
  const fareNdc = new THREE.Vector2();

  // Gerçekçi çoklu ışıklandırma (gölgeli tavan ışığı + serin pencere dolgu ışığı)
  const hemi = new THREE.HemisphereLight(0x88b8d0, 0x241810, 0.62);
  const keyLight = new THREE.DirectionalLight(0xeef6ff, 0.95);
  keyLight.position.set(5, 8.5, 6.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 24;
  keyLight.shadow.camera.left = -6; keyLight.shadow.camera.right = 6;
  keyLight.shadow.camera.top = 6; keyLight.shadow.camera.bottom = -6;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.radius = 3;
  const frontFill = new THREE.PointLight(0xaad6ec, 14, 28, 1.5);
  frontFill.position.set(-2.5, 2.2, 6.5);
  const rimLight = new THREE.PointLight(0x2bb8a8, 14, 30, 1.5);
  rimLight.position.set(6, 3.5, -4);
  scene.add(hemi, keyLight, frontFill, rimLight);

  const parilti = pariltiDokusu(THREE);
  const YILDIZ = 340;
  const yPos = new Float32Array(YILDIZ * 3);
  for (let i = 0; i < YILDIZ; i++) {
    const u = Math.random(), v = Math.random();
    const th = 2 * Math.PI * u, ph = Math.acos(2 * v - 1);
    const rr = 14 + Math.random() * 34;
    yPos[i * 3] = rr * Math.sin(ph) * Math.cos(th);
    yPos[i * 3 + 1] = rr * Math.cos(ph);
    yPos[i * 3 + 2] = rr * Math.sin(ph) * Math.sin(th);
  }
  const yGeo = new THREE.BufferGeometry();
  yGeo.setAttribute("position", new THREE.BufferAttribute(yPos, 3));
  const yildizMat = new THREE.PointsMaterial({
    color: 0xb8ece8, size: 0.24, map: parilti, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const yildizlar = new THREE.Points(yGeo, yildizMat);
  scene.add(yildizlar);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
  const sahneler = {
    masa: masaSahnesiKur(THREE, parilti, maxAniso),
    saat: saatSahnesiKur(THREE),
  };
  scene.add(sahneler.masa.kok, sahneler.saat.kok);
  sahneler.saat.kok.visible = false;

  const MOD_PALET = {
    focusStudent: { ana: new THREE.Color(0x18804a), vurgu: new THREE.Color(0x2bb8a8), acik: new THREE.Color(0x6ee7b7) },
    focusWork:    { ana: new THREE.Color(0xb45309), vurgu: new THREE.Color(0xf59e0b), acik: new THREE.Color(0xfde68a) },
    short:        { ana: new THREE.Color(0x5b21b6), vurgu: new THREE.Color(0x8b5cf6), acik: new THREE.Color(0xc4b5fd) },
    long:         { ana: new THREE.Color(0x0369a1), vurgu: new THREE.Color(0x38bdf8), acik: new THREE.Color(0xbae6fd) },
  };
  const renkler = {
    ana: MOD_PALET.focusStudent.ana.clone(),
    vurgu: MOD_PALET.focusStudent.vurgu.clone(),
    acik: MOD_PALET.focusStudent.acik.clone(),
  };

  let acik = false, zaman = 0, kutlama = 0;
  let aktifTur = "masa";
  let durum = {
    mod: "focus", isModu: false, oran: 0, calisiyor: false, uydu: 0,
    sahne: "masa", ekranMod: "gorev", lambaMod: "sicak", pcYakin: false,
    gorevler: [], sure: "25:00", pcFoto: "", cerceveFoto: "",
  };

  function kameraHedef(k) {
    kam.hTheta = k.theta; kam.hPhi = k.phi; kam.hR = k.r;
    kam.hTx = k.tx || 0; kam.hTy = k.ty || 0; kam.hTz = k.tz || 0;
  }

  function sahneSec(tur, kameraTasi) {
    if (!sahneler[tur]) tur = "masa";
    const degisti = tur !== aktifTur;
    aktifTur = tur;
    sahneler.masa.kok.visible = tur === "masa";
    sahneler.saat.kok.visible = tur === "saat";
    yildizlar.visible = tur === "saat";
    if (degisti || kameraTasi) kameraHedef(sahneler[tur].varsayilanKam);
  }

  function raycastNesne(clientX, clientY) {
    if (aktifTur !== "masa") return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    fareNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    fareNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(fareNdc, camera);
    const carpan = raycaster.intersectObjects(sahneler.masa.kok.children, true);
    for (const hit of carpan) {
      if (hit.object && hit.object.userData && hit.object.userData.etkilesim) return hit.object.userData.etkilesim;
    }
    return null;
  }

  canvas.addEventListener("pointerdown", e => {
    kam.surukle = true; kam.px = kam.basX = e.clientX; kam.py = kam.basY = e.clientY;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  });
  canvas.addEventListener("pointermove", e => {
    if (kam.surukle) {
      const dx = e.clientX - kam.px, dy = e.clientY - kam.py;
      kam.px = e.clientX; kam.py = e.clientY;
      kam.hTheta -= dx * 0.0075;
      // Oda duvarının arkasına geçmemesi için masa sahnesinde yatay açıyı makul aralıkta tut
      if (aktifTur === "masa") kam.hTheta = Math.max(-1.15, Math.min(1.15, kam.hTheta));
      kam.hPhi = Math.max(0.45, Math.min(aktifTur === "masa" ? 1.52 : Math.PI - 0.32, kam.hPhi - dy * 0.0075));
      return;
    }
    const hedef = raycastNesne(e.clientX, e.clientY);
    canvas.style.cursor = hedef ? "pointer" : "grab";
  });
  canvas.addEventListener("pointerup", e => {
    if (!kam.surukle) return;
    kam.surukle = false;
    if (e && Math.hypot(e.clientX - kam.basX, e.clientY - kam.basY) < 6) {
      const nesne = raycastNesne(e.clientX, e.clientY);
      if (nesne) {
        if (nesne === "kupa") sahneler.masa.kahveTazele();
        if (typeof window.AYVEX_3D_TIK === "function") window.AYVEX_3D_TIK(nesne);
      }
    }
  });
  canvas.addEventListener("pointercancel", () => { kam.surukle = false; });
  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    kam.hR = Math.max(2.6, Math.min(14.5, kam.hR + e.deltaY * 0.006));
  }, { passive: false });

  const boyutla = () => {
    const w = window.innerWidth || 1280, h = window.innerHeight || 800;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", () => { if (acik) boyutla(); });

  const dongu = odakDongusu(dt => {
    if (!azHareketMi()) zaman += dt;

    const palet = durum.mod === "short" ? MOD_PALET.short
      : durum.mod === "long" ? MOD_PALET.long
      : durum.isModu ? MOD_PALET.focusWork : MOD_PALET.focusStudent;
    const k = Math.min(1, dt * 4);
    renkler.ana.lerp(palet.ana, k);
    renkler.vurgu.lerp(palet.vurgu, k);
    renkler.acik.lerp(palet.acik, k);
    rimLight.color.copy(renkler.vurgu);
    yildizMat.color.copy(renkler.acik);

    if (kutlama > 0) kutlama = Math.max(0, kutlama - dt * 1.4);
    sahneler[aktifTur].guncelle(dt, zaman, durum, renkler, kutlama);
    if (yildizlar.visible) yildizlar.rotation.y += dt * 0.01;

    if (!kam.surukle && !azHareketMi() && aktifTur === "masa" && !durum.pcYakin) {
      kam.hTheta = Math.max(-1.15, Math.min(1.15, kam.hTheta + Math.sin(zaman * 0.35) * dt * 0.025));
    }
    kam.theta += (kam.hTheta - kam.theta) * 0.1;
    kam.phi += (kam.hPhi - kam.phi) * 0.1;
    kam.r += (kam.hR - kam.r) * 0.1;
    kam.tx += (kam.hTx - kam.tx) * 0.1;
    kam.ty += (kam.hTy - kam.ty) * 0.1;
    kam.tz += (kam.hTz - kam.tz) * 0.1;
    kameraGuncelle();

    renderer.render(scene, camera);
  });

  return {
    goster(yeniDurum) {
      acik = true;
      boyutla();
      sahneSec(yeniDurum && yeniDurum.sahne, true);
      this.guncelle(yeniDurum);
      dongu(true);
    },
    gizle() {
      acik = false;
      dongu(false);
    },
    guncelle(d) {
      if (!d) return;
      const oncekiUydu = durum.uydu;
      const oncekiYakin = durum.pcYakin;
      durum = { ...durum, ...d };
      if (d.sahne && d.sahne !== aktifTur) sahneSec(d.sahne, true);
      if (aktifTur === "masa" && typeof d.pcYakin === "boolean" && d.pcYakin !== oncekiYakin) {
        kameraHedef(d.pcYakin ? sahneler.masa.pcKam : sahneler.masa.varsayilanKam);
      }
      if (durum.uydu > oncekiUydu && oncekiUydu >= 0 && acik) kutlama = 1;
      sahneler.masa.resimleriEsitle(durum.pcFoto, durum.cerceveFoto);
      sahneler.masa.odulEsitle(durum.uydu);
      sahneler.saat.odulEsitle(durum.uydu);
    },
    kameraSifirla() {
      durum.pcYakin = false;
      kameraHedef(sahneler[aktifTur].varsayilanKam);
    },
  };
}

async function odakAc(durum) {
  const overlay = document.getElementById("odak3dOverlay");
  const canvas = document.getElementById("odak3dCanvas");
  if (!overlay || !canvas) return false;
  try {
    const istek = ++odakIstek;
    if (!odakSahne) {
      if (!odakKurulum) odakKurulum = odakSahneKur(canvas).finally(() => { odakKurulum = null; });
      odakSahne = await odakKurulum;
    }
    if (istek !== odakIstek || overlay.hidden) return false;
    odakSahne.goster(durum);
    return true;
  } catch (e) {
    console.warn("[AYVEX 3D] 3D Odak açılamadı:", e);
    return false;
  }
}

function odakKapat() { odakIstek++; if (odakSahne) odakSahne.gizle(); }
function odakGuncelle(durum) { if (odakSahne) odakSahne.guncelle(durum); }
function odakKameraSifirla() { if (odakSahne) odakSahne.kameraSifirla(); }

window.AYVEX_3D = { girisArkaPlanBaslat, odakAc, odakKapat, odakGuncelle, odakKameraSifirla };

const authEl = document.getElementById("auth");
if (authEl && !authEl.hidden) {
  const baslat = () => girisArkaPlanBaslat();
  if (document.readyState === "complete") setTimeout(baslat, 60);
  else addEventListener("load", () => setTimeout(baslat, 60), { once: true });
}
