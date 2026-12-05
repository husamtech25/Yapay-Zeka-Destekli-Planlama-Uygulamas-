// ================= DİL (Türkçe / English) =================
// Bu dosya EN BAŞTA yüklenir: diğer dosyalar yüklenirken (ör. ay ve gün adları) DIL'e bakar.
//
// Nasıl çalışır:
//  - Türkçe asıl dildir ve olduğu yerde kalır: HTML'deki metinler ve koddaki ceviri(anahtar, değişkenler,
//    "Türkçe varsayılan") çağrılarının üçüncü parametresi. Türkçe için sözlük yoktur.
//  - İngilizce karşılıklar aşağıdaki CEVIRI.en sözlüğündedir. Bir anahtarın İngilizcesi yoksa
//    Türkçesi gösterilir (çeviri aşamalı ilerlerken uygulama bozulmaz).
//  - HTML: data-i18n="anahtar" öğenin metnini, data-i18n-attr="placeholder:anahtar;aria-label:anahtar"
//    niteliklerini çevirir (dilUygula). Simge + metin olan öğelerde metin bir <span>'a alınır.
//  - Dil cihaza özel tercihtir (localStorage "ayvex-dil"); değişince sayfa yenilenir.
const DILLER = { tr: "Türkçe", en: "English" };
const DIL = (() => {
  try { const d = localStorage.getItem("ayvex-dil"); if (d && DILLER[d]) return d; } catch (e) {}
  return "tr";
})();
// Tarih/sayı biçimlendirme için yerel ayar
const DIL_YEREL = DIL === "en" ? "en-GB" : "tr-TR";

const CEVIRI = {
  en: {
    // ---- Ana menü ----
    "nav.home": "Home",
    "nav.ac": "Academic",
    "nav.ca": "Career",
    "nav.proje": "Projects",
    "nav.sprint": "Sprint Plan",
    "nav.toplanti": "Meetings",
    "nav.cal": "Calendar",
    "nav.tasks": "Tasks",
    "nav.ders": "Timetable",
    "nav.istatistik": "Statistics",
    "nav.cikis": "Log out",
    "nav.anaMenu": "Main menu",
    "nav.menuKapat": "Close menu",
    // ---- Telefon alt menüsü ----
    "mnav.ders": "Classes",
    "mnav.sprint": "Sprint",
    "mnav.gorev": "Tasks",
    "mnav.daha": "More",
    "mnav.aria": "Mobile navigation",
    // ---- Üst çubuk ----
    "ust.ara": "Search",
    "ust.araOgrenci": "Search… (events, classes, tasks)",
    "ust.araIs": "Search… (tasks, projects, meetings)",
    "ust.bildirimler": "Notifications",
    "ust.ayarlar": "Settings",
    "ust.profil": "Profile",
    // ---- Modlar ----
    "mod.ogrenci": "Student",
    "mod.calisan": "Employee",
    "mod.ac.ogrenci": "Academic",
    "mod.ac.calisan": "Projects",
    "mod.altBaslik": "Today is going to be a great day!",
    // ---- Sayfa başlıkları ----
    "sayfa.proje": "Projects",
    "sayfa.projeAlt": "Track your projects, deadlines and progress",
    "sayfa.sprint": "Sprint Plan",
    "sayfa.sprintAlt": "Plan your weekly sprint and move work across the board",
    "sayfa.toplanti": "Meeting Calendar",
    "sayfa.toplantiAlt": "See your weekly meetings and plan new ones",
    "sayfa.ders": "Timetable",
    "sayfa.dersAlt": "Manage your weekly timetable here",
    "sayfa.istatistik": "Statistics",
    "sayfa.istatistikAlt": "Your focus time, tasks and study habits",
    "sayfa.gorevler": "Tasks",
    "sayfa.gorevlerAlt": "Manage all your tasks in one place",
    // ---- Ayarlar ----
    "ayar.baslik": "Settings",
    "ayar.kapat": "Close",
    "ayar.adin": "Your name",
    "ayar.gorunum": "Appearance",
    "ayar.tema": "Theme",
    "ayar.temaSistem": "🖥️ System",
    "ayar.temaAcik": "☀️ Light",
    "ayar.temaKoyu": "🌙 Dark",
    "ayar.dil": "Language",
    "ayar.dilNot": "The English translation is being completed in stages; some parts are still in Turkish.",
    "ayar.bildirimler": "Notifications",
    "ayar.bildirimAc": "🔔 Turn on device notifications",
    "ayar.bildirimNot": "While the app is open or running in the background, it notifies you about upcoming tasks, exams and meetings.",
    "ayar.dersHatirlat": "Remind me 10 min before classes and meetings",
    "ayar.klavye": "Keyboard",
    "ayar.kisayollar": "⌨️ Keyboard shortcuts",
    "ayar.takvim": "Calendar",
    "ayar.takvimAktar": "📅 Export to Google / Outlook calendar (.ics)",
    "ayar.takvimNot": "Downloads exams, homework, meetings, events and tasks with a due date as a calendar file. Add it with \"Import\" in Google Calendar or by opening it in Outlook.",
    "ayar.hesap": "Account",
    "ayar.yedekleme": "Backup",
    "ayar.yedekIndir": "⬇️ Download my data",
    "ayar.yedekYukle": "⬆️ Restore from backup",
    "ayar.otomatikYedek": "🕘 Automatic backups",
    "ayar.otomatikYedekNot": "As your data changes, a backup is taken on this device at most once an hour (last 24 hours and 7 days). If something gets deleted, you can go back from here.",
    "ayar.sifreDegistir": "🔑 Change my password",
    "ayar.sifirla": "Reset my data",
    "ayar.cikis": "Log out / switch account",
    "ayar.hesapSil": "Delete my account",
    // ---- Profil ----
    "profil.baslik": "Profile",
    "profil.adin": "Your name",
    "profil.resim": "Profile photo",
    "profil.yukle": "📷 Upload photo",
    "profil.google": "Use my Google photo",
    "profil.kaldir": "Remove",
    "profil.avatarSec": "Or pick an avatar",
    "profil.kaydet": "Save",
  },
};

// Çeviri: ceviri("anahtar", { ad: "x" }, "Türkçe {ad}") → seçili dilde metin; {ad} yer tutucuları doldurulur.
// (Adı t değil: kodda t, görev değişkeni olarak çok yerde kullanılıyor.)
function ceviri(anahtar, degiskenler, varsayilan) {
  const sozluk = CEVIRI[DIL];
  let s = sozluk && sozluk[anahtar] != null ? sozluk[anahtar] : (varsayilan != null ? varsayilan : anahtar);
  if (degiskenler) s = String(s).replace(/\{(\w+)\}/g, (_, k) => (degiskenler[k] != null ? degiskenler[k] : ""));
  return s;
}
// Sayfadaki data-i18n / data-i18n-attr işaretli öğeleri seçili dile çevirir (Türkçe zaten HTML'de)
function dilUygula(kok = document) {
  document.documentElement.lang = DIL;
  const sozluk = CEVIRI[DIL];
  if (!sozluk) return;
  kok.querySelectorAll("[data-i18n]").forEach(el => {
    const s = sozluk[el.dataset.i18n];
    if (s != null) el.textContent = s;
  });
  kok.querySelectorAll("[data-i18n-attr]").forEach(el => {
    el.dataset.i18nAttr.split(";").forEach(cift => {
      const [nitelik, anahtar] = cift.split(":").map(x => x && x.trim());
      if (nitelik && anahtar && sozluk[anahtar] != null) el.setAttribute(nitelik, sozluk[anahtar]);
    });
  });
}
dilUygula();
// Dil seçici (Ayarlar): tercihi kaydet, verileri yaz ve sayfayı yenile (sabitler yeni dille yüklensin)
function dilSeciciCiz() {
  document.querySelectorAll("[data-dil-sec]").forEach(b => {
    const on = b.dataset.dilSec === DIL;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
}
dilSeciciCiz();
document.addEventListener("click", e => {
  const b = e.target.closest("[data-dil-sec]");
  if (!b || !DILLER[b.dataset.dilSec]) return;
  e.preventDefault();
  if (b.dataset.dilSec === DIL) return;
  try { localStorage.setItem("ayvex-dil", b.dataset.dilSec); } catch (_) {}
  // Bekleyen kayıtlar sayfa kapanırken (pagehide) yazılır; yenile
  location.reload();
});

