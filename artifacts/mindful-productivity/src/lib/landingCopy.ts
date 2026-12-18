/**
 * Public marketing landing copy only.
 * Arabic is also a first-class in-app language; this file stays separate so
 * marketing strings can evolve independently of app UI dictionaries.
 */

export const LANDING_LANGUAGES = {
  en: "English",
  id: "Bahasa Indonesia",
  ar: "العربية",
  ja: "日本語",
} as const;

export type LandingLanguage = keyof typeof LANDING_LANGUAGES;

export const LANDING_LANGUAGE_OPTIONS: {
  code: LandingLanguage;
  label: string;
}[] = [
  { code: "en", label: LANDING_LANGUAGES.en },
  { code: "id", label: LANDING_LANGUAGES.id },
  { code: "ar", label: LANDING_LANGUAGES.ar },
  { code: "ja", label: LANDING_LANGUAGES.ja },
];

export const LANDING_LANGUAGE_STORAGE_KEY = "mindful_landing_language";

export function isLandingLanguage(value: unknown): value is LandingLanguage {
  return typeof value === "string" && value in LANDING_LANGUAGES;
}

export function isLandingRtl(lang: LandingLanguage): boolean {
  return lang === "ar";
}

const copy = {
  en: {
    "meta.title": "KindEase — a calmer place to begin",
    "meta.description":
      "KindEase is a quiet app for mood, intentions, journaling, short practices, sleep, and a companion that is not a therapist. Available on the web, the App Store, and Google Play.",
    "nav.skip": "Skip to content",
    "nav.features": "Features",
    "nav.how": "How it works",
    "nav.download": "Download",
    "nav.login": "Log in",
    "nav.language": "Language",
    "hero.eyebrow": "KindEase",
    "hero.title": "A quieter way through busy days",
    "hero.lead":
      "For people who feel crowded by tasks, worry, or restlessness. Check in with how you feel, set a small intention, write a little, and practice in short steps — in your browser.",
    "hero.cta": "Get started",
    "hero.secondary": "Log in",
    "hero.visualLabel": "Sunlit path through a quiet forest",
    "hero.stores": "Also available on the App Store and Google Play.",
    "download.eyebrow": "Available to download",
    "download.title": "KindEase on iOS and Android",
    "download.body":
      "The same calm space for breathing, focus, reflection, and daily support. Download KindEase for iPhone and Android, or keep using it here in your browser.",
    "download.apple.kicker": "Download on the",
    "download.apple.name": "App Store",
    "download.google.kicker": "Get it on",
    "download.google.name": "Google Play",
    "download.appStore": "Download KindEase on the App Store",
    "download.googlePlay": "Get KindEase on Google Play",
    "who.photoAlt": "Sunrise over a quiet grassy hillside with a few trees",
    "who.title": "Made for ordinary, overloaded days",
    "who.body":
      "KindEase is a personal practice space. It is not therapy, diagnosis, or a substitute for professional care. If you are in crisis, please reach someone who can help.",
    "features.title": "What you can do here",
    "features.lead":
      "These tools already live in the app. Nothing extra is promised.",
    "features.mood.title": "Mood check-in",
    "features.mood.body":
      "Name how the day feels, then see simple trends over time.",
    "features.intentions.title": "Intentions",
    "features.intentions.body":
      "Write what you want to hold today, with an optional reminder.",
    "features.journal.title": "Journal",
    "features.journal.body":
      "Slow prompts that help you look at a thought without rushing it.",
    "features.practice.title": "Short practices",
    "features.practice.body":
      "Breathing, gentle movement, daily insights, and a focus timer.",
    "features.sleep.title": "Sleep",
    "features.sleep.body":
      "A wind-down check-in, a simple routine, and space to note the night.",
    "features.programs.title": "Programs and a daily plan",
    "features.programs.body":
      "Short guided paths and a plan for today, with progress you can review.",
    "features.companion.title": "KindEase Companion",
    "features.companion.body":
      "An AI companion that talks with you in the app. It is not medical advice, and monthly message limits apply.",
    "how.title": "Start in three quiet steps",
    "how.1.title": "Open the app",
    "how.1.body":
      "Log in or create an account. The same web app is waiting at this address.",
    "how.2.title": "Take one small action",
    "how.2.body":
      "A mood, an intention, a journal line, or a short practice is enough for today.",
    "how.3.title": "Return when you can",
    "how.3.body":
      "Your notes stay with your account so you can come back without starting over.",
    "close.title": "Begin when you are ready",
    "close.body":
      "No rush. When you want a calmer place to practice, the door is the login page.",
    "close.cta": "Get started",
    disclaimer:
      "KindEase does not diagnose, treat, or replace professional mental-health care. If you need urgent help, use the crisis resources linked below.",
    "footer.nav": "Legal and account",
    "footer.privacy": "Privacy Policy",
    "footer.terms": "Terms",
    "footer.crisis": "Crisis help",
    "footer.account": "Delete Account",
    "footer.open": "Open app",
    "footer.tagline": "A quieter way through the day.",
    "footer.description":
      "A mindfulness and wellbeing app for calm, breathing, focus, reflection, and daily support. A personal practice space — not therapy, and not a substitute for professional care.",
    "footer.explore": "Explore",
    "footer.featuresHeading": "Features",
    "footer.contact": "Contact",
    "footer.home": "Home",
    "footer.download": "Download app",
    "footer.feature.breathing": "Breathing exercises",
    "footer.feature.focus": "Focus timer & nature sounds",
    "footer.feature.mood": "Mood & anxiety check-ins",
    "footer.feature.journal": "Guided journal",
    "footer.feature.companion": "AI companion — Talk it out",
    "footer.feature.crisis": "Crisis helplines",
    "footer.instagram": "KindEase on Instagram",
    "footer.tiktok": "KindEase on TikTok",
    "footer.copyright": "© 2026 KindEase",
  },
  id: {
    "meta.title": "KindEase — tempat yang lebih tenang untuk memulai",
    "meta.description":
      "KindEase adalah aplikasi yang tenang untuk suasana hati, niat, jurnal, latihan singkat, tidur, dan pendamping yang bukan terapis. Tersedia di web, App Store, dan Google Play.",
    "nav.skip": "Lewati ke konten",
    "nav.features": "Fitur",
    "nav.how": "Cara kerja",
    "nav.download": "Unduh",
    "nav.login": "Masuk",
    "nav.language": "Bahasa",
    "hero.eyebrow": "KindEase",
    "hero.title": "Cara yang lebih tenang melewati hari yang penuh",
    "hero.lead":
      "Untuk orang yang merasa sesak oleh tugas, khawatir, atau gelisah. Cek perasaanmu, tulis niat kecil, mencatat sebentar, dan berlatih dalam langkah singkat — di peramban.",
    "hero.cta": "Mulai",
    "hero.secondary": "Masuk",
    "hero.visualLabel": "Jalur yang disinari matahari di hutan yang tenang",
    "hero.stores": "Juga tersedia di App Store dan Google Play.",
    "download.eyebrow": "Siap diunduh",
    "download.title": "KindEase di iOS dan Android",
    "download.body":
      "Ruang tenang yang sama untuk napas, fokus, refleksi, dan dukungan harian. Unduh KindEase untuk iPhone dan Android, atau tetap gunakan di sini, di peramban.",
    "download.apple.kicker": "Unduh di",
    "download.apple.name": "App Store",
    "download.google.kicker": "Dapatkan di",
    "download.google.name": "Google Play",
    "download.appStore": "Unduh KindEase di App Store",
    "download.googlePlay": "Dapatkan KindEase di Google Play",
    "who.photoAlt":
      "Matahari terbit di lereng berumput yang tenang dengan beberapa pohon",
    "who.title": "Untuk hari biasa yang terasa terlalu banyak",
    "who.body":
      "KindEase adalah ruang latihan pribadi. Ini bukan terapi, diagnosis, atau pengganti bantuan profesional. Jika kamu dalam krisis, mintalah bantuan orang yang bisa menolong.",
    "features.title": "Yang bisa kamu lakukan di sini",
    "features.lead":
      "Semua ini sudah ada di aplikasi. Tidak ada janji di luar itu.",
    "features.mood.title": "Cek suasana hati",
    "features.mood.body":
      "Namai bagaimana harimu terasa, lalu lihat tren sederhana dari waktu ke waktu.",
    "features.intentions.title": "Niat",
    "features.intentions.body":
      "Tulis apa yang ingin kamu jaga hari ini, dengan pengingat jika perlu.",
    "features.journal.title": "Jurnal",
    "features.journal.body":
      "Pertanyaan yang pelan, membantu melihat pikiran tanpa terburu-buru.",
    "features.practice.title": "Latihan singkat",
    "features.practice.body":
      "Pernapasan, gerakan lembut, wawasan harian, dan pengatur fokus.",
    "features.sleep.title": "Tidur",
    "features.sleep.body":
      "Cek sebelum istirahat, rutinitas sederhana, dan ruang untuk mencatat malam.",
    "features.programs.title": "Program dan rencana harian",
    "features.programs.body":
      "Jalur singkat yang terpandu dan rencana untuk hari ini, dengan progres yang bisa ditinjau.",
    "features.companion.title": "Pendamping KindEase",
    "features.companion.body":
      "Pendamping AI yang berbicara denganmu di aplikasi. Ini bukan saran medis, dan ada batas pesan bulanan.",
    "how.title": "Mulai dalam tiga langkah yang tenang",
    "how.1.title": "Buka aplikasinya",
    "how.1.body":
      "Masuk atau buat akun. Aplikasi web yang sama menunggu di alamat ini.",
    "how.2.title": "Lakukan satu hal kecil",
    "how.2.body":
      "Suasana hati, niat, sebaris jurnal, atau latihan singkat sudah cukup untuk hari ini.",
    "how.3.title": "Kembali kapan kamu bisa",
    "how.3.body":
      "Catatanmu tersimpan di akun, jadi kamu tidak perlu mulai dari nol.",
    "close.title": "Mulai ketika kamu siap",
    "close.body":
      "Tidak perlu terburu-buru. Jika kamu ingin ruang yang lebih tenang untuk berlatih, pintunya adalah halaman masuk.",
    "close.cta": "Mulai",
    disclaimer:
      "KindEase tidak mendiagnosis, mengobati, atau menggantikan perawatan kesehatan mental profesional. Jika kamu butuh bantuan segera, gunakan sumber krisis di tautan bawah.",
    "footer.nav": "Hukum dan akun",
    "footer.privacy": "Kebijakan Privasi",
    "footer.terms": "Ketentuan",
    "footer.crisis": "Bantuan krisis",
    "footer.account": "Hapus akun",
    "footer.open": "Buka aplikasi",
    "footer.tagline": "Cara yang lebih tenang melewati hari.",
    "footer.description":
      "Aplikasi mindfulness dan kesejahteraan untuk ketenangan, napas, fokus, refleksi, dan dukungan harian. Ruang latihan pribadi — bukan terapi, dan bukan pengganti bantuan profesional.",
    "footer.explore": "Jelajahi",
    "footer.featuresHeading": "Fitur",
    "footer.contact": "Kontak",
    "footer.home": "Beranda",
    "footer.download": "Unduh aplikasi",
    "footer.feature.breathing": "Latihan napas",
    "footer.feature.focus": "Timer fokus & suara alam",
    "footer.feature.mood": "Cek suasana hati & kecemasan",
    "footer.feature.journal": "Jurnal terpandu",
    "footer.feature.companion": "Pendamping KindEase — Teman Curhat",
    "footer.feature.crisis": "Saluran bantuan krisis",
    "footer.instagram": "KindEase di Instagram",
    "footer.tiktok": "KindEase di TikTok",
    "footer.copyright": "© 2026 KindEase",
  },
  ar: {
    "meta.title": "KindEase — مكان أهدأ للبداية",
    "meta.description":
      "KindEase تطبيق هادئ للمزاج والنوايا واليوميات وتمارين قصيرة والنوم، مع رفيق ليس معالجًا نفسيًا. متاح على الويب وApp Store وGoogle Play.",
    "nav.skip": "تخطَّ إلى المحتوى",
    "nav.features": "الميزات",
    "nav.how": "كيف يعمل",
    "nav.download": "تنزيل",
    "nav.login": "تسجيل الدخول",
    "nav.language": "اللغة",
    "hero.eyebrow": "KindEase",
    "hero.title": "طريقة أهدأ لأيام مزدحمة",
    "hero.lead":
      "للأشخاص الذين يثقلهم العمل أو القلق أو التململ. راقب شعورك، ضع نية صغيرة، اكتب قليلًا، وتدرّب بخطوات قصيرة — في المتصفح.",
    "hero.cta": "ابدأ",
    "hero.secondary": "تسجيل الدخول",
    "hero.visualLabel": "مسار مشمس في غابة هادئة",
    "hero.stores": "متاح أيضًا على App Store وGoogle Play.",
    "download.eyebrow": "متاح للتنزيل",
    "download.title": "KindEase على iOS وAndroid",
    "download.body":
      "المساحة الهادئة نفسها للتنفس والتركيز والتأمل والدعم اليومي. نزّل KindEase لـ iPhone وAndroid، أو تابع استخدامه هنا في المتصفح.",
    "download.apple.kicker": "نزّل من",
    "download.apple.name": "App Store",
    "download.google.kicker": "احصل عليه من",
    "download.google.name": "Google Play",
    "download.appStore": "نزّل KindEase من App Store",
    "download.googlePlay": "احصل على KindEase من Google Play",
    "who.photoAlt": "شروق الشمس فوق تلة عشبية هادئة فيها بعض الأشجار",
    "who.title": "لأيام عادية تشعر بأنها فوق الطاقة",
    "who.body":
      "KindEase مساحة تمرين شخصية. ليست علاجًا ولا تشخيصًا ولا بديلًا عن الرعاية المهنية. إن كنت في أزمة، فاطلب مساعدة ممن يستطيع العون.",
    "features.title": "ما يمكنك فعله هنا",
    "features.lead": "هذه الأدوات موجودة فعلًا في التطبيق. لا وعود إضافية.",
    "features.mood.title": "تسجيل المزاج",
    "features.mood.body": "سمِّ شعور اليوم، ثم تابع اتجاهات بسيطة مع الوقت.",
    "features.intentions.title": "النوايا",
    "features.intentions.body":
      "اكتب ما تريد أن تتمسك به اليوم، مع تذكير اختياري.",
    "features.journal.title": "اليوميات",
    "features.journal.body":
      "أسئلة هادئة تساعدك على النظر إلى فكرة دون استعجال.",
    "features.practice.title": "تمارين قصيرة",
    "features.practice.body": "تنفس، حركة لطيفة، ومضات يومية، ومؤقت للتركيز.",
    "features.sleep.title": "النوم",
    "features.sleep.body": "تحقق قبل الراحة، وروتين بسيط، ومساحة لتدوين الليل.",
    "features.programs.title": "برامج وخطة يومية",
    "features.programs.body":
      "مسارات قصيرة موجَّهة وخطة لليوم، مع تقدم يمكنك مراجعته.",
    "features.companion.title": "الرفيق الهادئ",
    "features.companion.body":
      "رفيق بالذكاء الاصطناعي يتحدث معك داخل التطبيق. ليس نصيحة طبية، وتسري حدود شهرية على الرسائل.",
    "how.title": "ابدأ بثلاث خطوات هادئة",
    "how.1.title": "افتح التطبيق",
    "how.1.body":
      "سجّل الدخول أو أنشئ حسابًا. التطبيق نفسه ينتظرك على هذا العنوان.",
    "how.2.title": "افعل شيئًا صغيرًا",
    "how.2.body":
      "مزاج، أو نية، أو سطر في اليوميات، أو تمرين قصير يكفي لهذا اليوم.",
    "how.3.title": "عد حين تستطيع",
    "how.3.body": "ملاحظاتك تبقى مع حسابك حتى تعود دون أن تبدأ من الصفر.",
    "close.title": "ابدأ عندما تكون مستعدًا",
    "close.body":
      "لا عجلة. إذا أردت مكانًا أهدأ للتدرّب، فالباب هو صفحة تسجيل الدخول.",
    "close.cta": "ابدأ",
    disclaimer:
      "KindEase لا يشخص ولا يعالج ولا يحل محل الرعاية النفسية المهنية. إن احتجت مساعدة عاجلة، استخدم موارد الأزمة في الروابط أدناه.",
    "footer.nav": "قانوني والحساب",
    "footer.privacy": "سياسة الخصوصية",
    "footer.terms": "الشروط",
    "footer.crisis": "مساعدة في الأزمة",
    "footer.account": "حذف الحساب",
    "footer.open": "فتح التطبيق",
    "footer.tagline": "طريقة أهدأ ليومك.",
    "footer.description":
      "تطبيق لليقظة والرفاه من أجل الهدوء والتنفس والتركيز والتأمل والدعم اليومي. مساحة تمرين شخصية — ليس علاجًا ولا بديلًا عن الرعاية المهنية.",
    "footer.explore": "استكشف",
    "footer.featuresHeading": "الميزات",
    "footer.contact": "تواصل",
    "footer.home": "الرئيسية",
    "footer.download": "تنزيل التطبيق",
    "footer.feature.breathing": "تمارين التنفس",
    "footer.feature.focus": "مؤقت التركيز وأصوات الطبيعة",
    "footer.feature.mood": "تسجيل المزاج والقلق",
    "footer.feature.journal": "يوميات موجَّهة",
    "footer.feature.companion": "الرفيق الهادئ — فضفض قليلاً",
    "footer.feature.crisis": "خطوط مساعدة في الأزمة",
    "footer.instagram": "KindEase على Instagram",
    "footer.tiktok": "KindEase على TikTok",
    "footer.copyright": "© 2026 KindEase",
  },
  ja: {
    "meta.title": "KindEase — 静かに始められる場所",
    "meta.description":
      "KindEaseは、気分・意図・ジャーナル・短い実践・睡眠、そしてセラピストではないコンパニオンのための静かなアプリです。ウェブ、App Store、Google Playで使えます。",
    "nav.skip": "本文へスキップ",
    "nav.features": "できること",
    "nav.how": "使い方",
    "nav.download": "ダウンロード",
    "nav.login": "ログイン",
    "nav.language": "言語",
    "hero.eyebrow": "KindEase",
    "hero.title": "忙しい日を、もう少し静かに",
    "hero.lead":
      "やることに追われたり、不安や落ち着かなさを感じる人のための場所です。気分を確かめ、小さな意図を置き、少し書いて、短い実践をする。ブラウザで使えます。",
    "hero.cta": "始める",
    "hero.secondary": "ログイン",
    "hero.visualLabel": "静かな森の中の陽だまりの道",
    "hero.stores": "App Store と Google Play でも利用できます。",
    "download.eyebrow": "ダウンロードできます",
    "download.title": "iOS と Android の KindEase",
    "download.body":
      "呼吸、集中、内省、日々の支えのための、同じ静かな場所です。iPhone と Android にダウンロードするか、このブラウザでそのまま使えます。",
    "download.apple.kicker": "ダウンロード",
    "download.apple.name": "App Store",
    "download.google.kicker": "入手する",
    "download.google.name": "Google Play",
    "download.appStore": "App Store で KindEase をダウンロード",
    "download.googlePlay": "Google Play で KindEase を入手",
    "who.photoAlt": "木の立つ静かな丘に差し込む朝日",
    "who.title": "普通の、でも荷が重い日のために",
    "who.body":
      "KindEaseは個人の実践の場です。治療でも診断でも、専門的なケアの代わりでもありません。危機にあるときは、助けてくれる人に連絡してください。",
    "features.title": "ここでできること",
    "features.lead":
      "いずれもアプリに既にある機能です。それ以上は約束しません。",
    "features.mood.title": "気分のチェックイン",
    "features.mood.body":
      "今日の感じ方に名前をつけ、シンプルな変化を見ていきます。",
    "features.intentions.title": "意図",
    "features.intentions.body":
      "今日大切にしたいことを書き、必要ならリマインダーをつけます。",
    "features.journal.title": "ジャーナル",
    "features.journal.body": "急がせず、考えを眺めるための静かな問いです。",
    "features.practice.title": "短い実践",
    "features.practice.body":
      "呼吸、やさしい動き、デイリーインサイト、フォーカスタイマー。",
    "features.sleep.title": "睡眠",
    "features.sleep.body": "休み前のチェックイン、簡単なルーティン、夜のメモ。",
    "features.programs.title": "プログラムと今日の計画",
    "features.programs.body":
      "短いガイド付きの道のりと、振り返れる今日のプラン。",
    "features.companion.title": "KindEase コンパニオン",
    "features.companion.body":
      "アプリ内で話せるAIコンパニオンです。医療助言ではなく、月ごとのメッセージ上限があります。",
    "how.title": "静かな三つのステップ",
    "how.1.title": "アプリを開く",
    "how.1.body":
      "ログインするか、アカウントを作ります。同じウェブアプリがこの住所で待っています。",
    "how.2.title": "小さなひとつをする",
    "how.2.body":
      "気分、意図、ジャーナルの一行、短い実践。今日はそれで十分です。",
    "how.3.title": "戻れるときに戻る",
    "how.3.body":
      "記録はアカウントに残るので、いちからやり直さなくてよいです。",
    "close.title": "準備ができたら、始めてください",
    "close.body":
      "急がなくて大丈夫です。静かに実践したいとき、入口はログインページです。",
    "close.cta": "始める",
    disclaimer:
      "KindEaseは診断・治療を行わず、専門的なメンタルヘルスケアの代わりにもなりません。緊急の助けが必要なときは、下の危機リソースを使ってください。",
    "footer.nav": "法務とアカウント",
    "footer.privacy": "プライバシーポリシー",
    "footer.terms": "利用規約",
    "footer.crisis": "危機のときの助け",
    "footer.account": "アカウント削除",
    "footer.open": "アプリを開く",
    "footer.tagline": "一日を、もう少し静かに。",
    "footer.description":
      "落ち着き、呼吸、集中、内省、日々の支えのためのマインドフルネスとウェルビーイングのアプリです。個人の実践の場であり、治療でも専門的なケアの代わりでもありません。",
    "footer.explore": "探す",
    "footer.featuresHeading": "できること",
    "footer.contact": "連絡先",
    "footer.home": "ホーム",
    "footer.download": "アプリを入手",
    "footer.feature.breathing": "呼吸の練習",
    "footer.feature.focus": "フォーカスタイマーと自然音",
    "footer.feature.mood": "気分と不安のチェックイン",
    "footer.feature.journal": "ガイド付きジャーナル",
    "footer.feature.companion": "KindEase コンパニオン — 話してみる",
    "footer.feature.crisis": "危機の相談窓口",
    "footer.instagram": "Instagram の KindEase",
    "footer.tiktok": "TikTok の KindEase",
    "footer.copyright": "© 2026 KindEase",
  },
} as const;

export type LandingCopyKey = keyof typeof copy.en;

export function landingText(
  lang: LandingLanguage,
  key: LandingCopyKey,
): string {
  return copy[lang][key] ?? copy.en[key];
}

export function landingKeys(): LandingCopyKey[] {
  return Object.keys(copy.en) as LandingCopyKey[];
}

export function getStoredLandingLanguage(
  fallback: LandingLanguage = "en",
): LandingLanguage {
  try {
    const stored = localStorage.getItem(LANDING_LANGUAGE_STORAGE_KEY);
    if (isLandingLanguage(stored)) return stored;
  } catch {
    // storage denied
  }
  return fallback;
}

export function storeLandingLanguage(lang: LandingLanguage): void {
  try {
    localStorage.setItem(LANDING_LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // storage denied
  }
}
