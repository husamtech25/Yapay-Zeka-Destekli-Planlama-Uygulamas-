// Görsel tercihler ve ödüller cihazda, hesap başına ayrı tutulur.
const dunya = (() => {
  const tr = (a,b) => DIL === "en" ? b : a;
  const alan = $("dunya"), dlg = $("dunyaDlg"), ic = $("dunyaIcerik"), menu = $("dunyaMenu");
  const baslik = tr("Dünyam","My world");
  $("dunyaBaslik").textContent = baslik;
  const adlar = {
    sky:tr("Günün ışığı","Daylight cycle"), pet:tr("Kedi · Misket","Misket the cat"),
    island:tr("Uçan ada","Floating island"), xp:tr("XP ve seviyeler","XP & levels"),
    gift:tr("Günlük kutu","Daily gift"), medals:tr("Madalyalar","Medals"),
    weather:tr("Hava efektleri","Weather effects"), space:tr("Galaksim","Galaxy"),
    theme:tr("Temalar","Themes"), motion:tr("Hareket ve konfeti","Motion & confetti")
  };
  const temalar = [tr("Orman","Forest"),tr("Japon bahçesi","Japanese garden"),tr("Uzay","Space"),tr("Loş kafe","Cozy café"),tr("Neon şehir","Neon city"),tr("Kutup ışıkları","Aurora")];
  const hava = [tr("Ateş böcekleri","Fireflies"),tr("Yağmur","Rain"),tr("Kar","Snow"),tr("Yapraklar","Leaves")];
  const oduller = [tr("Altın taç","Golden crown"),temalar[5],tr("Kırmızı fular","Red scarf"),tr("Yıldız gözlük","Star glasses")];
  const dekor = [tr("Sade","Simple"),tr("Çiçeklik","Flower bed"),tr("Fenerler","Lanterns"),tr("Rüzgâr değirmeni","Windmill")];
  const sekmeler = {style:tr("Manzara","Scenery"),gift:adlar.gift, medals:adlar.medals,space:adlar.space,options:tr("Ayarlar","Settings")};
  let hesap, p, sayfa, seviye, zaman, onceki, durum, hedefImzasi;
  const gun = () => tarihKey(new Date());
  const hesapAnahtari = () => "ayvex-world-v1:" + db.aktif;
  function oku(tazele=false) {
    const key = hesapAnahtari();
    const ayni = key === hesap;
    if (ayni && !tazele) return;
    if (!ayni) {
      hesap = key;
      if (dlg.open) dlg.close();
      seviye = onceki = hedefImzasi = null;
    }
    let s;
    try { s = JSON.parse(localStorage.getItem(key)); } catch { if (ayni) return; }
    p = { off:[], tema:0, hava:0, dekor:0, hediye:0, tak:-1, gezegen:[], ...s };
    for (const k of ["off","gezegen"]) if (!Array.isArray(p[k])) p[k] = [];
    for (const k of ["tema","hava","dekor","hediye","tak"]) if (!Number.isInteger(p[k])) p[k] = 0;
  }
  // storage olayı gecikebilir. Kilit içindeyken en son kaydı okuyup sadece
  // bu işlemin alanlarını değiştir. Hesap değiştiyse sıradaki işlemi bırak.
  function degistir(uygula, sonra) {
    const key = hesap;
    function kaydiGuncelle() {
      if (!S || key !== hesapAnahtari()) return;
      oku(true);
      const degisti = uygula() !== false;
      if (degisti) {
        try { localStorage.setItem(key, JSON.stringify(p)); }
        catch { bilgiGoster(tr("Dünya tercihleri kaydedilemedi.","World preferences could not be saved.")); }
      }
      ciz();
      if (degisti) sonra?.();
    }
    if (navigator.locks?.request) return navigator.locks.request(key, kaydiGuncelle);
    kaydiGuncelle();
  }
  function acik(k) { oku(); return !p.off.includes(k); }
  const hareket = () => acik("motion") && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  function veriler() {
    const n = S.tasks.filter(t=>t.done).length;
    const hafta = haftaBasiKey();
    const tamam = (S.hedefler || []).filter(h=>(!h.hafta || h.hafta===hafta) && h.mevcut>=h.hedef);
    const yeni = tamam.map(h=>hafta+"|"+h.id);
    // Diğer sekmeden gelen kayıt, buradaki eski hedeflerle tekrar yazılmasın.
    const imza = JSON.stringify([hafta, yeni]);
    if (hedefImzasi !== imza) {
      hedefImzasi = imza;
      const birlestir = () => p.gezegen.filter(id=>typeof id==="string" && !id.startsWith(hafta+"|")).concat(yeni);
      const liste = birlestir();
      if (JSON.stringify(liste)!==JSON.stringify(p.gezegen)) {
        p.gezegen = liste;
        degistir(() => { p.gezegen = birlestir(); });
      }
    }
    const xp = n*20 + p.gezegen.length*50;
    return { n, xp, lv:1+Math.floor(xp/100), bugun:S.tasks.filter(t=>t.done && t.bitis && tarihKey(new Date(t.bitis))===gun()).length };
  }
  function seviyeKontrol(artti, veri) {
    if (!S) return;
    oku();
    const {lv,xp} = veri || veriler();
    if (acik("xp") && ((seviye && lv>seviye) || (!seviye && artti && lv>1 && xp%100<20))) {
      const not = document.createElement("div");
      not.className="dw-level";
      not.setAttribute("role","status");
      not.textContent="✦ "+tr("Seviye ","Level ")+lv+"!";
      if (hareket()) not.classList.add("dw-pop");
      document.body.append(not);
      setTimeout(()=>not.remove(),2200);
    }
    seviye=lv;
  }
  const dizi = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
  const palet = [
    ["#256976","#8ed8bd","#3e9b77","#175a59"],["#98609b","#ffc7b1","#ff99ba","#a94977"],
    ["#171445","#685bc0","#9890ff","#534096"],["#734246","#ffbc78","#e89b4f","#783e33"],
    ["#391567","#e166cc","#22eddf","#5031a5"],["#173564","#37d4b2","#b5edff","#327f9c"]
  ];
  function sahne(onizleme=false) {
    const {n,bugun,xp} = durum, saat = new Date().getHours();
    const tema = acik("theme") && palet[p.tema] ? p.tema : 0;
    const gece = acik("sky") && (saat<6 || saat>=21);
    const aksam = acik("sky") && saat>=17 && saat<21;
    const sabah = acik("sky") && saat>=6 && saat<10;
    const [ust,alt,yaprak,koyu]=palet[tema];
    const renk = gece ? ["#112044",tema===5?"#32bca6":"#514783"] : aksam ? ["#704284","#ffab70"] : sabah ? ["#5d87bd","#ffe3a6"] : [ust,alt];
    const isik=gece || [2,3,4,5].includes(tema);
    const agac=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><ellipse rx="18" ry="5" fill="#123657" opacity=".22"/><path d="M0 0V-34" stroke="#724359" stroke-width="6"/><path fill="${koyu}" d="M0-79Q-43-17 0-13Q43-17 0-79"/><path fill="${yaprak}" d="M0-79Q-40-22 0-18Z"/><path d="M-9-49l8 7 8-11" stroke="white" stroke-width="3" fill="none" opacity=".32"/></g>`;
    const ev=`<g transform="translate(343 63)"><path fill="#ffdeaa" d="M0 25L30 0L60 25V59L30 67L0 59Z"/><path fill="#db9475" d="M60 25L89 17V50L60 59"/><path fill="#733954" d="M70 2V-18H80V7"/><path fill="#ed6957" d="M-9 29L29-7L61-14L98 20L59 29L29 1L-3 34Z"/><path fill="#a54454" d="M29-7L61-14L98 20L59 29Z"/><path fill="#6a4050" d="M22 65V43Q30 34 38 43V65Z"/><g fill="${isik?"#ffec82":"#427c8b"}"><circle cx="30" cy="22" r="7"/><rect x="6" y="37" width="11" height="13" rx="2"/><rect x="43" y="37" width="11" height="13" rx="2"/><rect x="68" y="31" width="13" height="13" rx="2"/></g></g>`;
    const duzen = xp>=p.dekor*20 ? p.dekor : 0;
    const ada=`<g>
      <ellipse cx="320" cy="194" rx="115" ry="9" fill="#112044" opacity=".17"/>
      <path fill="#65455a" d="M139 118L240 164L335 180L496 120L450 166L363 186L288 199L194 170Z"/>
      <path fill="#9b6362" d="M139 118L320 163L288 199L235 162L194 170Z"/>
      <path fill="#bd826a" d="M150 112L320 143L486 114L470 144L324 183L163 145Z"/>
      <path fill="${koyu}" d="M134 110L327 62L505 109L505 122L322 171L134 124Z"/>
      <path fill="${tema===2?"#aa95e7":tema===5?"#daf7ff":"#92cf7d"}" d="M134 110L327 60L505 109L322 158Z"/>
      <path d="M183 106Q255 141 306 117T407 94" fill="none" stroke="#ffe3a0" stroke-width="9"/>
      <path fill="#40cbd8" d="M263 82Q349 95 299 111T275 146V192H234V136Q210 116 273 105T232 91Z"/>
      <path class="dw-water" stroke="#c5faff" stroke-width="4" stroke-linecap="round" stroke-dasharray="15 11" d="M241 138v54M256 152v43M268 145v43"/>
      <ellipse cx="255" cy="192" rx="31" ry="5" fill="#c6fbff"/>
      ${agac(208,107,.94)}${agac(236,98,.68)}${n>=1?agac(448,108,.94)+agac(470,114,.53):""}
      ${n>=3?ev:agac(391,106,.7)}
      ${n>=5?'<g fill="#fff6de"><ellipse cx="416" cy="127" rx="12" ry="8"/><circle cx="427" cy="124" r="6" fill="#543548"/><ellipse cx="446" cy="120" rx="8" ry="6"/></g>':""}
      <g transform="translate(187 124)"><path stroke="#205442" stroke-width="3" d="M0 0v-17"/><path fill="#226e4a" d="M0-4Q-18-2-15-15Q0-15 0-4M0-6Q16-4 14-17Q0-16 0-6"/><path fill="#ff9061" d="M-10-2H10L7 11H-7Z"/>${bugun>=3?'<circle cy="-19" r="8" fill="#ff92b6"/><circle cy="-19" r="4" fill="gold"/>':""}</g>
      ${duzen===1?dizi(9,i=>`<circle cx="${350+i*7}" cy="${141-i*1.6+(i%2)*5}" r="4" fill="${i%2?"#fc638d":"#fff4aa"}"/>`):""}
      ${duzen===2?dizi(5,i=>`<path stroke="#513461" stroke-width="2" d="M${334+i*25} ${146-i*6}v-22"/><circle cx="${334+i*25}" cy="${124-i*6}" r="6" fill="#ffda57" stroke="#fa7754" stroke-width="3"/>`):""}
      ${duzen===3?'<path fill="#ffedd0" d="M265 87L273 37H286L294 87Z"/><g class="dw-mill" fill="#fff" stroke="#9e4f4e" stroke-width="2"><path d="M280 38l-7-32h11zM280 38l32-7v11zM280 38l7 32h-11zM280 38l-32 7V34z"/><circle cx="280" cy="38" r="5" fill="#ed6f4d"/></g>':""}
    </g>`;
    const sehir=tema===4||tema===3;
    const katman=sehir?dizi(35,i=>`<g transform="translate(${i*34-258} ${38+i*43%77})"><rect width="37" height="180" fill="${koyu}"/><path d="M6 9h25M6 25h25M6 42h25M6 58h25" stroke="${tema===4?"#37ffe2":"#ffde8c"}" stroke-width="5" stroke-dasharray="4 5"/></g>`):
      dizi(12,i=>`<path d="M${i*120-390} 210l150 -${95+i*37%70} 150 ${95+i*37%70}" fill="${i%2?ust:koyu}"/>`);
    const havaTip=acik("weather")?p.hava:-1;
    const efekt=havaTip<0?"":dizi(havaTip===1?54:23,i=>`<i class="dw-fx fx${havaTip}" style="left:${i*37%100}%;top:${(i*i*17+i*7+11)%97}%;animation-delay:-${i*.39}s"></i>`);
    const giy=p.tak<p.hediye?p.tak:-1;
    const kedi=`<button type="button" id="dwCat" aria-label="${tr("Misket’i sev","Pet Misket")}">
      <svg viewBox="0 0 80 78" aria-hidden="true"><ellipse cx="40" cy="72" rx="33" ry="4" fill="#102142" opacity=".3"/>
      <path stroke="#f59951" stroke-width="10" stroke-linecap="round" fill="none" d="M49 65Q80 69 70 46"/>
      <rect x="20" y="40" width="40" height="34" rx="15" fill="#ffb45d"/><ellipse cx="40" cy="62" rx="12" ry="11" fill="#fff1d5"/>
      <path d="M13 42L16 12L31 23Q40 20 49 23L64 12L67 42Q65 57 40 57T13 42" fill="#ffbf72" stroke="#71425a" stroke-width="2"/>
      <path d="M19 28L20 19L27 25M53 25L60 19L61 28" fill="#ec8071"/>
      <g class="dw-eyes" fill="#43304a"><circle cx="28" cy="39" r="3"/><circle cx="52" cy="39" r="3"/></g>
      <path d="M34 45q3 5 6 0q3 5 6 0" stroke="#633844" fill="none" stroke-width="2"/>
      <path d="M37 42h6l-3 4" fill="#c95858"/>
      ${giy===0?'<path fill="#ffda56" stroke="#a65728" d="M27 23L23 8L34 14L40 3L46 14L57 8L53 23Z"/>':giy===2?'<path d="M20 55Q40 62 59 54L63 70" stroke="#df374a" stroke-width="7" fill="none"/>':giy===3?'<text x="13" y="48" font-size="30" fill="#683c8e">★★</text>':""}
      </svg><span>♥</span></button>`;
    return `<div class="dw-scene" style="background:linear-gradient(${renk[0]},${renk[1]})">
      <svg class="dw-art" viewBox="0 0 640 210" aria-hidden="true">
      ${isik?dizi(68,i=>`<circle cx="${i*97%1100-230}" cy="${i*67%132}" r="${i%3+.7}" fill="white" opacity=".65"/>`):""}
      ${acik("sky")?`<circle cx="100" cy="${aksam?92:54}" r="28" fill="${gece?"#f4f3ff":"#ffe29b"}"/>${gece?'<circle cx="112" cy="46" r="24" fill="#29305c"/><path class="dw-shoot" stroke="white" stroke-width="2" d="M470 30l53-20"/>':""}`:""}
      <g opacity=".47">${katman}</g>
      ${tema===1?'<path d="M72 161V77M126 161V77M59 92H139M47 69Q98 78 151 69" stroke="#b52e40" stroke-width="10" fill="none"/>':""}
      <g class="dw-cloud" fill="white" opacity=".6">${dizi(4,i=>`<g transform="translate(${i*275-156} ${i%2?93:48})"><ellipse rx="63" ry="8"/><circle cx="-21" cy="-8" r="13"/><circle cy="-11" r="21"/><circle cx="24" cy="-6" r="15"/></g>`)}</g>
      <path class="dw-birds" stroke="#212249" stroke-width="3" fill="none" d="M490 41q6-3 12 4q5-9 13-8M526 56q6-3 12 4q5-9 13-8"/>
      ${acik("island")?ada:""}</svg>${efekt}${!onizleme&&acik("pet")?kedi:""}
      ${onizleme?"":'<output id="dwPurr" hidden></output>'}</div>`;
  }
  const btn=(key,txt,extra="")=>`<button type="button" data-world="${key}" ${extra}>${txt}</button>`;
  function ciz() {
    if (!S) return;
    oku();
    durum=veriler();
    if (seviye!==durum.lv) seviyeKontrol(false,durum);
    const {xp,lv,n,bugun}=durum;
    const ana=$("v-home");
    ana.classList.toggle("dw-motion",hareket());
    dlg.classList.toggle("dw-motion",hareket());
    ana.dataset.dw=acik("theme")?p.tema:"";
    const imza=JSON.stringify([hesap,p,xp,n,bugun,new Date().getHours(),gun()]);
    if (imza===onceki) return;
    onceki=imza;
    const goster=["island","pet","sky","weather","theme"].some(acik);
    alan.innerHTML=`${goster?sahne():""}<div class="dw-bar">
      ${acik("xp")?`<div class="dw-progress"><strong>✦ ${tr("Seviye","Level")} ${lv}</strong> <span>${xp} XP</span><progress value="${xp%100}" max="100" aria-label="XP"></progress></div>`:""}
      ${acik("gift")?btn("gift","🎁 "+(p.gun===gun()?tr("Koleksiyon","Collection"):tr("Kutuyu aç","Open gift"))):""}
      ${acik("medals")?btn("medals","🏅",`aria-label="${adlar.medals}" title="${adlar.medals}"`):""}
      ${acik("space")?btn("space","🪐",`aria-label="${adlar.space}" title="${adlar.space}"`):""}
      ${btn("options","✧ "+baslik)} </div>`;
    if ($("dwCat")) $("dwCat").onclick=()=>{
      const cat=$("dwCat"), not=$("dwPurr");
      cat.classList.add("sev"); not.hidden=false;
      not.textContent=[tr("Mırrr…","Purr…"),tr("Bir pati de benden!","High paw!"),tr("Mola arkadaşı arayan?","Break buddy?")][Math.floor(Math.random()*3)];
      clearTimeout(zaman);
      zaman=setTimeout(()=>{cat.classList.remove("sev");not.hidden=true;},1900);
    };
    if (dlg.open) panel();
    else ic.replaceChildren();
  }
  function panel() {
    const {xp,n}=durum;
    const aktif=k=>k==="options" || (k==="style"?["theme","weather","island"].some(acik):acik(k));
    if (!aktif(sayfa)) sayfa="options";
    menu.innerHTML=Object.keys(sekmeler).filter(aktif).map(k=>btn(k,sekmeler[k],`aria-pressed="${sayfa===k}"`)).join("");
    const sec=(key,i,txt,kilit=false)=>btn(key+"-"+i,txt,`aria-pressed="${p[key]===i}" ${kilit?"disabled":""}`);
    const grup=(ad,liste)=>`<h3>${ad}</h3><div class="dw-choices">${liste.join("")}</div>`;
    if(sayfa==="options") {
      ic.innerHTML=`<p>${tr("Her özelliği ayrı deneyebilirsin. Tercihler ve koleksiyon bu tarayıcıda hesabına özel saklanır.","Try each feature separately. Preferences and collectibles are saved for this account in this browser.")}</p>
        <div class="dw-options">${Object.entries(adlar).map(([k,v])=>`<label>${v}<input type="checkbox" data-switch="${k}" ${acik(k)?"checked":""}></label>`).join("")}</div>
        ${btn("all",p.off.length?tr("Tümünü aç","Enable all"):tr("Tümünü kapat","Disable all"))}
        ${aktif("style")?btn("style",tr("Manzarayı düzenle →","Customize scenery →")):""}`;
    } else if(sayfa==="style") {
      ic.innerHTML=sahne(true)+(acik("theme")?grup(adlar.theme,temalar.map((v,i)=>sec("tema",i,`<i style="background:linear-gradient(130deg,${palet[i][0]},${palet[i][1]})"></i>${v}${i===5&&p.hediye<2?" 🔒":""}`,i===5&&p.hediye<2))):"")+
        (acik("weather")?grup(adlar.weather,hava.map((v,i)=>sec("hava",i,["✨ ","🌧️ ","❄️ ","🍂 "][i]+v))):"")+
        (acik("island")?grup(tr("Ada süsleri","Island decorations"),dekor.map((v,i)=>sec("dekor",i,v+(xp<i*20?" 🔒 "+i*20+" XP":""),xp<i*20)))+
        `<p>${tr("İlk görevde yeni ağaçlar, üçüncüde ev, beşincide koyunlar gelir. Filiz de burada!","New trees at one task, a cottage at three, sheep at five. Filiz lives here too!")}</p>`:"")+
        `<p>${tr("Görev başına 20 XP, haftalık hedef başına 50 XP. Her 100 XP bir seviye. Geri aldığın işler puandan düşer.","20 XP per task, 50 per weekly goal. Level up every 100 XP. Undoing work removes its points.")}</p>`;
    } else if(sayfa==="gift") {
      const alindi=p.gun===gun();
      ic.innerHTML=`<div class="dw-present"><span>${alindi?"✨":"🎁"}</span><strong>${alindi?esc(oduller[(p.hediye-1)%4]||"") : tr("Bugünün sürprizi","Today’s surprise")}</strong>
        ${alindi?tr("Yeni kutu yarın!","Another gift tomorrow!"):btn("open",tr("Kutuyu aç","Open gift"))}</div>`+
        grup(tr("Koleksiyon","Collection"),oduller.map((v,i)=>i===1 ? btn("tema-5",v+(p.hediye<2?" 🔒":""),p.hediye<2||!acik("theme")?"disabled":`aria-pressed="${p.tema===5}"`):sec("tak",i,v+(i>=p.hediye?" 🔒":""),i>=p.hediye||!acik("pet"))).concat(sec("tak",-1,tr("Aksesuarı çıkar","Remove accessory"))))+
        `<p>${tr("Aksesuarlar Misket’e, kutup ışıkları manzaraya uygulanır. Dört hediyeden sonra sıra başa döner.","Accessories are for Misket and Aurora is a theme. Gifts cycle every four days.")}</p>`;
    } else if(sayfa==="medals") {
      const madalya=[
        ["✓",tr("İlk adım","First step"),n,1],["✿",tr("Bahçıvan","Gardener"),n,3],["♜",tr("Usta","Master"),n,10],
        ["✦",tr("Kâşif","Explorer"),p.gezegen.length,1],["☄",tr("Gezgin","Voyager"),p.gezegen.length,5],["♛",tr("Efsane","Legend"),n,50]
      ];
      ic.innerHTML=`<div class="dw-medals">${madalya.map(([ikon,ad,sayi,hedef],i)=>`<div class="${sayi<hedef?"locked":""}"><i>${ikon}</i><b>${ad}</b><small>${sayi<hedef?"🔒 ":""}${Math.min(sayi,hedef)}/${hedef} ${[3,4].includes(i)?tr("gezegen","planets"):tr("görev","tasks")}</small></div>`).join("")}</div>`;
    } else {
      ic.innerHTML=`<p>${tr("Tamamladığın her haftalık hedef yeni bir gezegen olur. Keşfetmek için bir gezegene dokun.","Each weekly goal you reach becomes a planet. Tap one to explore.")}</p>
      <div class="dw-cosmos">${p.gezegen.map((id,i)=>btn("planet-"+i,`<i style="--h:${(i*89+185)%360}"></i>AY–${i+1}`)).join("")||`<span>✧<br>${tr("İlk gezegenin için haftalık bir hedef tamamla.","Complete a weekly goal to create your first planet.")}</span>`}</div><p id="dwPlanet" role="status"></p>`;
    }
  }
  dlg.addEventListener("close",()=>ic.replaceChildren());
  function islem(e) {
    const dugme=e.target.closest("[data-world]");
    if (!dugme || !S) return;
    const k=dugme.dataset.world;
    if (Object.hasOwn(sekmeler,k)) {
      sayfa=k; panel();
      if(!dlg.open) guvenliAc(dlg);
      else menu.querySelector('[aria-pressed="true"]')?.focus();
      dlg.scrollTop=0;
      return;
    }
    const tur=k.split("-")[0], i=Number(k.slice(tur.length+1));
    if (tur==="planet") {
      const [hafta,id]=p.gezegen[i].split("|");
      const h=S.hedefler?.find(h=>String(h.id)===id);
      $("dwPlanet").textContent="AY–"+(i+1)+" · "+(h?.baslik||tr("Haftalık hedef","Weekly goal"))+" · "+tr("Hafta başlangıcı ","Week of ")+hafta;
      return;
    }
    const tumunuAc = p.off.length>0;
    degistir(() => {
      if (k==="open") {
        const bugun = gun();
        if (p.gun===bugun) return false;
        p.gun=bugun; p.tak=p.hediye%4;
        if(p.tak===1) {p.tema=5;p.tak=-1;}
        p.hediye++;
      } else if(k==="all") p.off=tumunuAc?[]:Object.keys(adlar);
      else if(["tema","hava","tak","dekor"].includes(tur)) p[tur]=i;
      else return false;
    }, () => {
      if(k==="open" && hareket()) ic.querySelector(".dw-present span")?.classList.add("dw-pop");
      ic.querySelector('[data-world="'+k+'"]')?.focus({preventScroll:true});
    });
  }
  ic.onchange=e=>{
    const k=e.target.dataset.switch;
    if (!k) return;
    const ac = e.target.checked;
    degistir(() => {
      p.off=p.off.filter(t=>t!==k);
      if (!ac) p.off.push(k);
    }, () => ic.querySelector('[data-switch="'+k+'"]')?.focus({preventScroll:true}));
  };
  alan.onclick=dlg.onclick=islem;
  window.addEventListener("storage", e => {
    if (!S || e.storageArea !== localStorage || e.key !== hesapAnahtari()) return;
    oku(true);
    ciz();
  });
  return {ciz,acik,seviyeKontrol};
})();
