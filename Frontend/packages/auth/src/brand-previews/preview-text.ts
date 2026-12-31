import type { CompanyLanguage } from "@repo/api";

/** The app's frame around every preview (sidebar, top bar), in the draft's default language rather than the viewer's. */
interface FrameText {
  home: string;
  insights: string;
  core: string;
  performance: string;
  learning: string;
  settings: string;
  search: string;
  me: string;
}

export const PREVIEW_FRAME_TEXT: Record<CompanyLanguage, FrameText> = {
  en: { home: "Home", insights: "Insights", core: "Core HR", performance: "Performance", learning: "Learning", settings: "Settings", search: "Search people, teams, anything", me: "Lina Belhadj" },
  fr: { home: "Accueil", insights: "Analyses", core: "RH", performance: "Performance", learning: "Formation", settings: "Paramètres", search: "Chercher des personnes, équipes, tout", me: "Lina Belhadj" },
  ar: { home: "الرئيسية", insights: "التحليلات", core: "الموارد البشرية", performance: "الأداء", learning: "التعلّم", settings: "الإعدادات", search: "ابحث عن أشخاص أو فرق أو أي شيء", me: "لينا بلحاج" },
};

/**
 * Insights' People tab as HR opens it (`people-insights.tsx`), in its own words and with its data, so switching the
 * language changes the whole screen (B-778).
 */
interface InsightsText {
  people: string;
  performance: string;
  reports: string;
  soFar: (year: number) => string;
  headline: [before: string, em: string, after: string];
  figures: { value: number; what: string }[];
  flows: string;
  joined: string;
  left: string;
  places: string;
  placeRows: { name: string; count: number }[];
  faces: string[];
}

export const INSIGHTS_PREVIEW_TEXT: Record<CompanyLanguage, InsightsText> = {
  en: {
    people: "People",
    performance: "Performance",
    reports: "Reports",
    soFar: (year) => `${year} so far`,
    headline: ["248 people today, ", "12 more", " than in January."],
    figures: [
      { value: 31, what: "joined" },
      { value: 19, what: "left" },
      { value: 14, what: "moves, 5 of them a new job" },
      { value: 7, what: "open roles" },
    ],
    flows: "Joined and left",
    joined: "Joined",
    left: "Left",
    places: "Where people are",
    placeRows: [{ name: "Tunis", count: 144 }, { name: "Sfax", count: 67 }, { name: "Sousse", count: 37 }],
    faces: ["Amel Jaziri", "Omar Hamdi", "Rania Mejri", "Sami Trabelsi", "Ines Ayari"],
  },
  fr: {
    people: "Personnes",
    performance: "Performance",
    reports: "Rapports",
    soFar: (year) => `${year} jusqu'ici`,
    headline: ["248 personnes aujourd'hui, ", "12 de plus", " qu'en janvier."],
    figures: [
      { value: 31, what: "arrivées" },
      { value: 19, what: "départs" },
      { value: 14, what: "mouvements, dont 5 nouveaux postes" },
      { value: 7, what: "postes ouverts" },
    ],
    flows: "Arrivées et départs",
    joined: "Arrivées",
    left: "Départs",
    places: "Où sont les équipes",
    placeRows: [{ name: "Tunis", count: 144 }, { name: "Sfax", count: 67 }, { name: "Sousse", count: 37 }],
    faces: ["Amel Jaziri", "Omar Hamdi", "Rania Mejri", "Sami Trabelsi", "Ines Ayari"],
  },
  ar: {
    people: "الأشخاص",
    performance: "الأداء",
    reports: "التقارير",
    soFar: (year) => `${year} حتى الآن`,
    headline: ["248 شخصًا اليوم، ", "12 أكثر", " من يناير."],
    figures: [
      { value: 31, what: "انضموا" },
      { value: 19, what: "غادروا" },
      { value: 14, what: "تنقلات، منها 5 وظائف جديدة" },
      { value: 7, what: "وظائف شاغرة" },
    ],
    flows: "الانضمام والمغادرة",
    joined: "انضموا",
    left: "غادروا",
    places: "أين يعمل الناس",
    placeRows: [{ name: "تونس", count: 144 }, { name: "صفاقس", count: 67 }, { name: "سوسة", count: 37 }],
    faces: ["أمل الجزيري", "عمر الحمدي", "رانية المجري", "سامي الطرابلسي", "إيناس العياري"],
  },
};

/** The welcome as a joiner sees it (B-516), in the draft's default language. */
export const WELCOME_PREVIEW_TEXT: Record<
  CompanyLanguage,
  {
    onFusion: string;
    hello: (company: string, name: string) => string;
    forEveryone: (company: string) => string;
    step: string;
    notNow: string;
    next: string;
    fallback: string;
    week: string;
    today: string;
    around: (company: string) => string;
    me: { first: string; name: string; job: string; place: string; newHere: string };
    moments: { day: number; title: string; when: string }[];
    people: { name: string; title: string; sub: string }[];
    praise: { from: string; to: string; words: string };
  }
> = {
  en: {
    onFusion: "on Fusion",
    hello: (company, name) => `Welcome to ${company}, ${name}`,
    forEveryone: (company) => `For everyone at ${company}`,
    step: "1 of 2",
    notNow: "Not now",
    next: "See your first week",
    fallback: "Your goals, one-on-ones and feedback live here. Start with your photo and a few words about you, so your team knows who they work with.",
    week: "This week",
    today: "Today",
    around: (company) => `Around ${company}`,
    me: { first: "Lina", name: "Lina Belhadj", job: "Product Designer · Digital", place: "Tunis", newHere: "New here" },
    moments: [
      { day: 1, title: "One-on-one with Sami", when: "10:00" },
      { day: 3, title: "Team lunch", when: "12:30" },
    ],
    people: [
      { name: "Amel Jaziri", title: "Amel Jaziri, 3 years", sub: "Friday · Project Manager" },
      { name: "Omar Hamdi", title: "Omar Hamdi joins", sub: "Monday · Site Engineer" },
    ],
    praise: { from: "Sami Trabelsi", to: "Rania Mejri", words: "Thank you for staying late to finish the Sfax drawings." },
  },
  fr: {
    onFusion: "sur Fusion",
    hello: (company, name) => `Bienvenue chez ${company}, ${name}`,
    forEveryone: (company) => `Pour tout le monde chez ${company}`,
    step: "1 sur 2",
    notNow: "Plus tard",
    next: "Voir votre première semaine",
    fallback: "Vos objectifs, vos 1:1 et vos retours sont ici. Commencez par votre photo et quelques mots sur vous, pour que votre équipe sache avec qui elle travaille.",
    week: "Cette semaine",
    today: "Aujourd'hui",
    around: (company) => `Chez ${company}`,
    me: { first: "Lina", name: "Lina Belhadj", job: "Designer produit · Digital", place: "Tunis", newHere: "Nouveau ici" },
    moments: [
      { day: 1, title: "1:1 avec Sami", when: "10:00" },
      { day: 3, title: "Déjeuner d'équipe", when: "12:30" },
    ],
    people: [
      { name: "Amel Jaziri", title: "Amel Jaziri, 3 ans", sub: "Vendredi · Cheffe de projet" },
      { name: "Omar Hamdi", title: "Omar Hamdi arrive", sub: "Lundi · Ingénieur chantier" },
    ],
    praise: { from: "Sami Trabelsi", to: "Rania Mejri", words: "Merci d'être restée tard pour finir les plans de Sfax." },
  },
  ar: {
    onFusion: "على Fusion",
    hello: (company, name) => `مرحبًا بك في ${company}، ${name}`,
    forEveryone: (company) => `للجميع في ${company}`,
    step: "1 من 2",
    notNow: "ليس الآن",
    next: "اطّلع على أسبوعك الأول",
    fallback: "أهدافك ولقاءاتك الفردية وملاحظاتك هنا. ابدأ بصورتك وبضع كلمات عنك، ليعرف فريقك مع من يعمل.",
    week: "هذا الأسبوع",
    today: "اليوم",
    around: (company) => `في ${company}`,
    me: { first: "لينا", name: "لينا بلحاج", job: "مصممة منتجات · الرقمي", place: "تونس", newHere: "جديد هنا" },
    moments: [
      { day: 1, title: "اجتماع ثنائي مع سامي", when: "10:00" },
      { day: 3, title: "غداء الفريق", when: "12:30" },
    ],
    people: [
      { name: "أمل الجزيري", title: "أمل الجزيري، 3 سنوات", sub: "الجمعة · مديرة مشاريع" },
      { name: "عمر الحمدي", title: "عمر الحمدي ينضم", sub: "الاثنين · مهندس موقع" },
    ],
    praise: { from: "سامي الطرابلسي", to: "رانية المجري", words: "شكرًا لبقائك حتى وقت متأخر لإنهاء مخططات صفاقس." },
  },
};

/**
 * Fusion's own words for what Brand lets a company rewrite (B-591), as Identity and the join page say them, with
 * `{first}` and `{company}` still to fill. The invitation's are Identity's workforce invitation (invitation-*.json).
 */
export const BRAND_WORDS: Record<
  CompanyLanguage,
  {
    first: string;
    join: string;
    password: string;
    confirm: string;
    activate: string;
    sender: string;
    subject: string;
    heading: string;
    intro: string;
    button: string;
    reason: string;
    expires: (date: string) => string;
    copyLink: string;
    sentWith: string;
    now: string;
  }
> = {
  en: {
    first: "Lina",
    join: "Join {company}",
    password: "Create password",
    confirm: "Confirm password",
    activate: "Create my account",
    sender: "{company} via Fusion",
    subject: "Welcome to {company}",
    heading: "Welcome to {company}, {first}",
    intro: "Your team is already on Fusion. Set a password to join them.",
    button: "Set up your account",
    reason: "You received an invitation to join {company}.",
    expires: (date) => `This link works until ${date}`,
    copyLink: "Button not working? Use this link:",
    sentWith: "Sent with Fusion",
    now: "9:41",
  },
  fr: {
    first: "Lina",
    join: "Rejoindre {company}",
    password: "Créer un mot de passe",
    confirm: "Confirmer le mot de passe",
    activate: "Créer mon compte",
    sender: "{company} via Fusion",
    subject: "Bienvenue chez {company}",
    heading: "Bienvenue chez {company}, {first}",
    intro: "Votre équipe est déjà sur Fusion. Choisissez un mot de passe pour la rejoindre.",
    button: "Configurer mon compte",
    reason: "Vous avez reçu une invitation à rejoindre {company}.",
    expires: (date) => `Ce lien est valable jusqu'au ${date}`,
    copyLink: "Le bouton ne marche pas ? Utilisez ce lien :",
    sentWith: "Envoyé avec Fusion",
    now: "09:41",
  },
  ar: {
    first: "لينا",
    join: "انضم إلى {company}",
    password: "إنشاء كلمة مرور",
    confirm: "تأكيد كلمة المرور",
    activate: "إنشاء حسابي",
    sender: "{company} عبر Fusion",
    subject: "مرحبًا بك في {company}",
    heading: "مرحبًا بك في {company}، {first}",
    intro: "فريقك موجود بالفعل على Fusion. اختر كلمة مرور للانضمام إليه.",
    button: "إعداد حسابك",
    reason: "تلقيت دعوة للانضمام إلى {company}.",
    expires: (date) => `هذا الرابط صالح حتى ${date}`,
    copyLink: "الزر لا يعمل؟ استخدم هذا الرابط:",
    sentWith: "أُرسل عبر Fusion",
    now: "09:41",
  },
};
