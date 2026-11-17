import type { CompanyLanguage } from "@repo/api";

/**
 * What the Home preview says, in the draft's default language rather than the viewer's: the studio shows the
 * company's people what they will see, filled with plainly sample people and work (B-341 reverses B-249).
 */
export const HOME_PREVIEW_TEXT: Record<
  CompanyLanguage,
  {
    morning: (name: string) => string;
    sample: string;
    home: string;
    core: string;
    performance: string;
    learning: string;
    settings: string;
    today: string;
    joins: string;
    welcome: string;
    goals: string;
    goalsDone: string;
    yourTeam: string;
    people: [string, string, string, string];
    comingUp: string;
    upcoming: [[string, string], [string, string], [string, string]];
  }
> = {
  en: {
    morning: (name) => `Good morning, ${name}`,
    sample: "Sample",
    home: "Home",
    core: "Core HR",
    performance: "Performance",
    learning: "Learning",
    settings: "Settings",
    today: "Today",
    joins: "Lina joins your team on Monday",
    welcome: "Say welcome",
    goals: "Your goals",
    goalsDone: "3 of 4 on track",
    yourTeam: "Your team",
    people: ["Sami Haddad", "Lina Masri", "Youssef Amri", "Nadia Ferchichi"],
    comingUp: "Coming up",
    upcoming: [["Youssef's leave starts", "Mon"], ["Quarterly check-ins open", "1 Dec"], ["Nadia's work anniversary", "9 Dec"]],
  },
  fr: {
    morning: (name) => `Bonjour, ${name}`,
    sample: "Exemple",
    home: "Accueil",
    core: "RH",
    performance: "Performance",
    learning: "Formation",
    settings: "Paramètres",
    today: "Aujourd'hui",
    joins: "Lina rejoint votre équipe lundi",
    welcome: "Souhaiter la bienvenue",
    goals: "Vos objectifs",
    goalsDone: "3 sur 4 en bonne voie",
    yourTeam: "Votre équipe",
    people: ["Sami Haddad", "Lina Masri", "Youssef Amri", "Nadia Ferchichi"],
    comingUp: "À venir",
    upcoming: [["Début du congé de Youssef", "lun."], ["Ouverture des entretiens trimestriels", "1 déc."], ["Anniversaire d'embauche de Nadia", "9 déc."]],
  },
  ar: {
    morning: (name) => `صباح الخير، ${name}`,
    sample: "مثال",
    home: "الرئيسية",
    core: "الموارد البشرية",
    performance: "الأداء",
    learning: "التعلّم",
    settings: "الإعدادات",
    today: "اليوم",
    joins: "تنضم لينا إلى فريقك يوم الاثنين",
    welcome: "رحّب بها",
    goals: "أهدافك",
    goalsDone: "3 من 4 على المسار",
    yourTeam: "فريقك",
    people: ["سامي حداد", "لينا مصري", "يوسف عامري", "نادية فرشيشي"],
    comingUp: "قريبًا",
    upcoming: [["تبدأ إجازة يوسف", "الاثنين"], ["تُفتح المراجعات الفصلية", "1 ديسمبر"], ["ذكرى انضمام نادية", "9 ديسمبر"]],
  },
};

/** The welcome as a joiner sees it (B-516), in the draft's default language, with a plainly sample person. */
export const WELCOME_PREVIEW_TEXT: Record<
  CompanyLanguage,
  {
    onFusion: string;
    hello: (name: string) => string;
    forEveryone: (company: string) => string;
    step: string;
    notNow: string;
    next: string;
    fallback: string;
    person: [name: string, job: string, unit: string, place: string, since: string];
  }
> = {
  en: {
    onFusion: "on Fusion",
    hello: (name) => `Welcome to Fusion, ${name}`,
    forEveryone: (company) => `For everyone at ${company}`,
    step: "1 of 3",
    notNow: "Not now",
    next: "Meet your team",
    fallback: "Your goals, 1:1s and feedback live here. Start with your photo and a few words about you, so your team knows who they work with.",
    person: ["Sami Haddad", "Product Designer", "Design, in Product", "Tunis", "2 years here"],
  },
  fr: {
    onFusion: "sur Fusion",
    hello: (name) => `Bienvenue sur Fusion, ${name}`,
    forEveryone: (company) => `Pour tout le monde chez ${company}`,
    step: "1 sur 3",
    notNow: "Plus tard",
    next: "Rencontrer votre équipe",
    fallback: "Vos objectifs, vos 1:1 et vos retours sont ici. Commencez par votre photo et quelques mots sur vous, pour que votre équipe sache avec qui elle travaille.",
    person: ["Sami Haddad", "Designer produit", "Design, dans Produit", "Tunis", "2 ans ici"],
  },
  ar: {
    onFusion: "على Fusion",
    hello: (name) => `مرحبًا بك في Fusion، ${name}`,
    forEveryone: (company) => `للجميع في ${company}`,
    step: "1 من 3",
    notNow: "ليس الآن",
    next: "تعرّف على فريقك",
    fallback: "أهدافك ولقاءاتك الفردية وملاحظاتك هنا. ابدأ بصورتك وبضع كلمات عنك، ليعرف فريقك مع من يعمل.",
    person: ["سامي حداد", "مصمم منتجات", "التصميم، ضمن المنتج", "تونس", "سنتان هنا"],
  },
};
